(() => {
  // [REACT] Hooks locaux du composant tâches & ordres surprises
  const { useMemo, useState, useEffect } = window.React || React;

  // ==================== HELPERS DATE & ETATS ====================
  function getParisDateKey(date = new Date()) {
    try {
      const parts = new Intl.DateTimeFormat('fr-CA', {
        timeZone: 'Europe/Paris',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(date);
      const y = parts.find((p) => p.type === 'year')?.value;
      const m = parts.find((p) => p.type === 'month')?.value;
      const d = parts.find((p) => p.type === 'day')?.value;
      if (y && m && d) return `${y}-${m}-${d}`;
    } catch (_) {}
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  }

  function getParisTimeHM(date = new Date()) {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Paris',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(date);
    } catch (_) {
      return '';
    }
  }

  function isDeadlinePassed(inst, todayKey) {
    const dateLabel = String(inst?.date_label || '').slice(0, 10);
    if (!dateLabel || !todayKey) return false;
    if (dateLabel < todayKey) return true;
    if (dateLabel > todayKey) return false;

    const rawDeadline = String(
      inst?.deadline_time || inst?.deadline || inst?.due_time || ''
    ).trim();
    const match = rawDeadline.match(/^(\d{1,2}):(\d{2})/);
    if (!match) return false;

    const deadlineHM = `${String(match[1]).padStart(2, '0')}:${match[2]}`;
    const nowHM = getParisTimeHM();
    if (!nowHM) return false;

    return nowHM > deadlineHM;
  }

  function getDogTaskState(inst, todayKey) {
    const dateLabel = String(inst?.date_label || '').slice(0, 10);
    const isPastDay = Boolean(dateLabel && todayKey && dateLabel < todayKey);
    const status = String(inst?.status || 'pending').toLowerCase();

    if (status === 'validated') {
      return {
        statusLabel: 'Réalisée',
        canSubmit: false,
        isPastDay,
        isOverdue: false,
        isPendingValidation: false,
        isValidated: true,
        isRejected: false,
        isReadOnlyHistory: true,
      };
    }

    if (status === 'rejected') {
      return {
        statusLabel: 'Refusée',
        canSubmit: false,
        isPastDay,
        isOverdue: false,
        isPendingValidation: false,
        isValidated: false,
        isRejected: true,
        isReadOnlyHistory: true,
      };
    }

    if (status === 'submitted' || status === 'pending_validation') {
      return {
        statusLabel: 'En attente',
        canSubmit: false,
        isPastDay,
        isOverdue: false,
        isPendingValidation: true,
        isValidated: false,
        isRejected: false,
        isReadOnlyHistory: false,
      };
    }

    const isPendingStatus = status === 'pending' || status === 'todo';
    const isOverdueByTime = isPendingStatus && isDeadlinePassed(inst, todayKey);
    const isOverdue = Boolean(
      isPastDay || isOverdueByTime || inst?.is_overdue || status === 'missed'
    );

    if (isOverdue) {
      return {
        statusLabel: isPastDay ? 'En retard' : 'Heure dépassée',
        canSubmit: false,
        isPastDay,
        isOverdue: true,
        isPendingValidation: false,
        isValidated: false,
        isRejected: false,
        isReadOnlyHistory: isPastDay,
      };
    }

    return {
      statusLabel: 'À faire',
      canSubmit: true,
      isPastDay: false,
      isOverdue: false,
      isPendingValidation: false,
      isValidated: false,
      isRejected: false,
      isReadOnlyHistory: false,
    };
  }

  function getPausedDogIds(rule) {
    return Array.isArray(rule?.paused_dog_ids) ? rule.paused_dog_ids.filter(Boolean) : [];
  }

  function formatRuleFrequencyFallback(rule) {
    const freq = rule?.frequency || 'daily';
    if (freq === 'weekly') return 'Jours précis';
    if (freq === 'interval') return `Tous les ${rule?.interval_days || rule?.intervalDays || 3}j`;
    if (freq === 'monthly') return `Mensuel (le ${rule?.day_of_month || rule?.dayOfMonth || 18})`;
    if (freq === 'once') return 'Une seule fois';
    return 'Tous les jours';
  }
function formatFrequencyCompact(freqLabel) {
    const raw = String(freqLabel || '').trim();
    if (!raw) return '';
    if (/^tous les jours$/i.test(raw)) return 'Quotidien';
    return raw;
  }

  function formatTaskMeta(inst, freqLabel) {
    const deadline = String(inst?.deadline_time || '').slice(0, 5);
    const pts = Number(inst?.points_reward || 0);
    const freq = formatFrequencyCompact(freqLabel);
    const parts = [];
    if (deadline) parts.push(`Échéance ${deadline}`);
    if (pts > 0) parts.push(`+${pts} pts`);
    if (freq) parts.push(freq);
    return parts.join(' · ');
  }
  
  // ==================== COMPOSANT PRINCIPAL ====================
  const TasksSection = ({
    isGoddess,
    myDogs = [],
    newTask,
    setNewTask,
    daysOfWeek = [],
    allDogsSelected,
    toggleSelectAllDogs,
    toggleDogSelection,
    handleCreateTask,
    taskTemplates = [],
    getTemplateTargetDogs,
    formatFrequency,
    handleDeleteTaskTemplate,
    randomRuleForm,
    setRandomRuleForm,
    handleCreateRandomTaskRule,
    randomTaskRules = [],
    evaluateRandomTasks,
    visibleRandomTasks = [],
    renderRandomTaskCard,
    filteredGoddessTasks = [],
    allGoddessTasks,
    goddessTasks,
    historyGoddessTasks = [],
    activeDogTasks = [],
    historyDogTasks = [],
    taskDogFilter,
    setTaskDogFilter,
    taskStatusFilter,
    setTaskStatusFilter,
    renderGoddessTaskCard,
    renderDogTaskCard,
    CollapsibleHistory,
    historyOpen,
    toggleHistory,
    SectionHeader,
    Icons,
    sb: sbProp,
    runSb,
    loadAllData,
    showToast,
  }) => {
    const [ruleFilterDog, setRuleFilterDog] = useState('all');
    const [showCreateTaskModal, setShowCreateTaskModal] = useState(false);
    const [showSurpriseModal, setShowSurpriseModal] = useState(false);

    // [ANTI-DOUBLON] Verrous locaux
    const [busyCreateTask, setBusyCreateTask] = useState(false);
    const [busyDeleteTemplateId, setBusyDeleteTemplateId] = useState(null);
    const [busyPauseKey, setBusyPauseKey] = useState(null);
    const [busyAddRule, setBusyAddRule] = useState(false);
    const [busyTriggerRuleId, setBusyTriggerRuleId] = useState(null);
    const [busyDeleteRuleId, setBusyDeleteRuleId] = useState(null);

    const sbClient = sbProp || window.sb;
    const todayKey = useMemo(() => getParisDateKey(), []);
    const safeToast = (msg) => { if (typeof showToast === 'function') showToast(msg); };

    const [lastUnfilteredCounts, setLastUnfilteredCounts] = useState(null);

    const hasExplicitSourceList =
      (Array.isArray(allGoddessTasks) && allGoddessTasks.length > 0) ||
      (Array.isArray(goddessTasks) && goddessTasks.length > 0);

    const taskCounts = useMemo(() => {
      const sourceList =
        Array.isArray(allGoddessTasks) && allGoddessTasks.length > 0
          ? allGoddessTasks
          : Array.isArray(goddessTasks) && goddessTasks.length > 0
          ? goddessTasks
          : Array.isArray(filteredGoddessTasks)
          ? filteredGoddessTasks
          : [];

      const scopedList =
        taskDogFilter && taskDogFilter !== 'all'
          ? sourceList.filter(
              (inst) =>
                String(inst?.dog_id || inst?.assigned_dog_id || '') ===
                String(taskDogFilter)
            )
          : sourceList;

      let submitted = 0;
      let missed = 0;
      let todo = 0;

      for (const inst of scopedList) {
        const st = String(inst?.status || '').toLowerCase();
        const dateLabel = String(inst?.date_label || '').slice(0, 10);
        const isPastPending = Boolean(
          dateLabel && todayKey && dateLabel < todayKey && (st === 'pending' || st === 'todo')
        );
        const isOverdueByTime =
          (st === 'pending' || st === 'todo') && isDeadlinePassed(inst, todayKey);

        if (st === 'submitted' || st === 'pending_validation') {
          submitted += 1;
        } else if (
          st === 'missed' ||
          st === 'rejected' ||
          inst?.is_overdue ||
          isPastPending ||
          isOverdueByTime
        ) {
          missed += 1;
        } else if (st === 'pending' || st === 'todo') {
          todo += 1;
        }
      }

      return { submitted, missed, todo, total: scopedList.length };
    }, [allGoddessTasks, goddessTasks, filteredGoddessTasks, taskDogFilter, todayKey]);

    useEffect(() => {
      if (taskStatusFilter === 'all') {
        setLastUnfilteredCounts(taskCounts);
      }
    }, [taskStatusFilter, taskCounts]);

    const displayCounts =
      taskStatusFilter !== 'all' && !hasExplicitSourceList && lastUnfilteredCounts
        ? lastUnfilteredCounts
        : taskCounts;

    const openSurpriseModal = () => {
      const preferredDogId =
        (ruleFilterDog && ruleFilterDog !== 'all' ? ruleFilterDog : null) ||
        (taskDogFilter && taskDogFilter !== 'all' ? taskDogFilter : null) ||
        myDogs[0]?.id ||
        '';
      if (preferredDogId && typeof setRandomRuleForm === 'function') {
        setRandomRuleForm((prev) => ({
          frequency: 'daily',
          daysOfWeek: [],
          intervalDays: 3,
          dayOfMonth: 18,
          ...(prev || {}),
          dog_id: prev?.dog_id || preferredDogId,
        }));
      }
      setShowSurpriseModal(true);
    };

    const toggleRulePause = async ({ table, rule, dogId = null }) => {
      const key = `${table}:${rule.id}:${dogId || 'all'}`;
      if (!sbClient || busyPauseKey === key) return;
      setBusyPauseKey(key);
      try {
        const currentPaused = getPausedDogIds(rule);
        let payload;
        let toastMsg;

        if (dogId) {
          const exists = currentPaused.includes(dogId);
          const nextPaused = exists ? currentPaused.filter((id) => id !== dogId) : [...currentPaused, dogId];
          payload = { paused_dog_ids: nextPaused };
          toastMsg = exists ? 'Règle réactivée pour ce chien.' : 'Règle mise en pause pour ce chien.';
        } else {
          const nextActive = rule.is_active === false ? true : false;
          payload = { is_active: nextActive };
          toastMsg = nextActive ? 'Règle réactivée.' : 'Règle mise en pause.';
        }

        const { error } = await sbClient.from(table).update(payload).eq('id', rule.id);
        if (error) {
          if (dogId && /paused_dog_ids/i.test(error.message || '')) {
            safeToast('Colonne paused_dog_ids absente en base : pause globale utilisée.');
            const fallback = await sbClient.from(table).update({ is_active: rule.is_active === false }).eq('id', rule.id);
            if (fallback.error) return safeToast('Erreur : ' + fallback.error.message);
          } else {
            return safeToast('Erreur : ' + error.message);
          }
        }
        safeToast(toastMsg);
        await loadAllData?.(false);
      } finally {
        setBusyPauseKey((prev) => (prev === key ? null : prev));
      }
    };

    useEffect(() => {
      if (!(showCreateTaskModal || showSurpriseModal)) return;
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const onKeyDown = (e) => {
        if (e.key === 'Escape' && !busyCreateTask && !busyAddRule) {
          setShowCreateTaskModal(false);
          setShowSurpriseModal(false);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener('keydown', onKeyDown);
      };
    }, [showCreateTaskModal, showSurpriseModal, busyCreateTask, busyAddRule]);

    const visibleRules = useMemo(() => {
      if (ruleFilterDog === 'all') return taskTemplates;
      return taskTemplates.filter((tpl) => {
        const targets = typeof getTemplateTargetDogs === 'function' ? getTemplateTargetDogs(tpl, myDogs) : [];
        return targets.some((d) => d.id === ruleFilterDog);
      });
    }, [taskTemplates, ruleFilterDog, getTemplateTargetDogs, myDogs]);

    const { safeActiveDogTasks, safeHistoryDogTasks } = useMemo(() => {
      const activeList = Array.isArray(activeDogTasks) ? activeDogTasks : [];
      const historyList = Array.isArray(historyDogTasks) ? historyDogTasks : [];
      const activeMap = new Map();
      const historyMap = new Map();

      for (const inst of historyList) {
        if (!inst) continue;
        const key = inst.id ?? `${inst.template_id || ''}-${inst.date_label || ''}`;
        historyMap.set(key, { ...inst, _dogTaskState: getDogTaskState(inst, todayKey) });
      }

      for (const inst of activeList) {
        if (!inst) continue;
        const state = getDogTaskState(inst, todayKey);
        const enriched = { ...inst, _dogTaskState: state };
        const key = inst.id ?? `${inst.template_id || ''}-${inst.date_label || ''}`;
        if (state.isPastDay) {
          if (!historyMap.has(key)) historyMap.set(key, enriched);
        } else {
          activeMap.set(key, enriched);
          if (state.isReadOnlyHistory && !historyMap.has(key)) historyMap.set(key, enriched);
        }
      }

      for (const [key, inst] of historyMap.entries()) {
        const dateLabel = String(inst?.date_label || '').slice(0, 10);
        const st = String(inst?.status || '').toLowerCase();
        const isTodayIssue =
          dateLabel === todayKey &&
          (inst?._dogTaskState?.isRejected ||
            inst?._dogTaskState?.isOverdue ||
            st === 'missed' ||
            Boolean(inst?.is_overdue));
        if (isTodayIssue && !activeMap.has(key)) activeMap.set(key, inst);
      }

      const byDateDesc = (a, b) => String(b.date_label || '').localeCompare(String(a.date_label || ''));
      return {
        safeActiveDogTasks: Array.from(activeMap.values()).sort(byDateDesc),
        safeHistoryDogTasks: Array.from(historyMap.values()).sort(byDateDesc),
      };
    }, [activeDogTasks, historyDogTasks, todayKey]);

    const RepeatIcon = Icons?.Repeat;
    const ZapIcon = Icons?.Zap;
    const ClockIcon = Icons?.Clock;
    const TrashIcon = Icons?.Trash;
    const CheckCircleIcon = Icons?.CheckCircle;
    const HelpCircleIcon = Icons?.HelpCircle;
    const XCircleIcon = Icons?.XCircle;
    const AlertCircleIcon = Icons?.AlertCircle;

    const renderSectionHeader = (props) => (typeof SectionHeader === 'function' ? <SectionHeader {...props} /> : null);

    const renderFrequencyFields = (form, setForm, compact = false) => {
      const freq = form?.frequency || 'daily';
      return (
        <div className={`${compact ? 'p-3' : 'p-3.5'} rounded-2xl bg-[#070708] border border-[#2c2518] space-y-2`}>
          <label className="text-xs font-bold text-[#e7c86b] block">Fréquence</label>
          <select
            value={freq}
            onChange={(e) => setForm?.((p) => ({ ...(p || {}), frequency: e.target.value }))}
            className={`w-full bg-[#111114] border border-[#2c2518] rounded-xl px-3 py-2 ${compact ? 'text-xs' : 'text-sm'}`}
          >
            <option value="daily">Tous les jours</option>
            <option value="weekly">Jours précis de la semaine</option>
            <option value="interval">Tous les X jours</option>
            <option value="monthly">Une fois par mois</option>
            <option value="once">Une seule fois (aujourd&apos;hui)</option>
          </select>

          {freq === 'weekly' && (
            <div className="flex flex-wrap gap-1.5">
              {daysOfWeek.map((d) => {
                const active = (form?.daysOfWeek || []).includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() =>
                      setForm?.((p) => {
                        const prev = p || {};
                        const days = prev.daysOfWeek || [];
                        return { ...prev, daysOfWeek: active ? days.filter((x) => x !== d.id) : [...days, d.id] };
                      })
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${active ? 'gold-btn border-transparent' : 'bg-[#111114] border-[#2c2518] text-[#9e947f]'}`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          )}

          {freq === 'interval' && (
            <div className="flex items-center gap-2 text-xs text-[#c7bea9]">
              <span>Tous les</span>
              <input
                type="number"
                min="2"
                max="90"
                value={form?.intervalDays ?? 3}
                onChange={(e) => setForm?.((p) => ({ ...(p || {}), intervalDays: e.target.value }))}
                className="w-16 bg-[#111114] border border-[#2c2518] rounded-lg px-2 py-1 text-center font-bold"
              />
              <span>jours</span>
            </div>
          )}

          {freq === 'monthly' && (
            <div className="flex items-center gap-2 text-xs text-[#c7bea9]">
              <span>Le</span>
              <input
                type="number"
                min="1"
                max="28"
                value={form?.dayOfMonth ?? 18}
                onChange={(e) => setForm?.((p) => ({ ...(p || {}), dayOfMonth: e.target.value }))}
                className="w-16 bg-[#111114] border border-[#2c2518] rounded-lg px-2 py-1 text-center font-bold"
              />
              <span>de chaque mois</span>
            </div>
          )}
        </div>
      );
    };

    const renderDogCardWithState = (inst, isHistory) => {
      const state = inst?._dogTaskState || getDogTaskState(inst, todayKey);
      const card = typeof renderDogTaskCard === 'function' ? renderDogTaskCard(inst, isHistory, state) : null;
      if (!card) return null;

      const StatusIcon = state.isValidated
        ? CheckCircleIcon
        : state.isRejected
        ? XCircleIcon
        : state.isPendingValidation
        ? HelpCircleIcon
        : AlertCircleIcon;

      const showOverlayBadge = !state.isOverdue;

      return (
        <div
          key={inst.id ?? `${inst.template_id}-${inst.date_label}`}
          className={`relative ${!isHistory && !state.canSubmit ? 'pointer-events-none opacity-95' : ''}`}
        >
          {showOverlayBadge && (
            <span
              className={`pointer-events-none absolute top-3.5 right-3.5 z-10 px-2 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${
                state.isValidated
                  ? 'bg-emerald-950/90 border-emerald-700/60 text-emerald-300'
                  : state.isRejected || state.isPastDay
                  ? 'bg-rose-950/90 border-rose-800/60 text-rose-300'
                  : state.isPendingValidation
                  ? 'bg-amber-950/90 border-amber-700/60 text-amber-300'
                  : 'bg-[#1f190c]/95 border-[#d4af37]/50 text-[#e7c86b]'
              }`}
            >
              {StatusIcon && <StatusIcon className="w-3 h-3 shrink-0" />}
              <span>{state.statusLabel}</span>
            </span>
          )}
          <div className="w-full">
            {card}
          </div>
        </div>
      );
    };

    // ==================== VUE CHIEN ====================
    if (!isGoddess) {
      const pendingDogCount = safeActiveDogTasks.filter(
        (t) => t._dogTaskState?.canSubmit && !t._dogTaskState?.isOverdue
      ).length;
      const waitingDogCount = safeActiveDogTasks.filter((t) => t._dogTaskState?.isPendingValidation).length;

      return (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-2">
            <div className="p-3 rounded-2xl bg-[#111114] border border-[#2c2518]">
              <div className="text-[10px] uppercase text-[#9e947f]">À faire</div>
              <div className="text-lg font-extrabold text-[#e7c86b] tabular-nums">{pendingDogCount}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#111114] border border-[#2c2518]">
              <div className="text-[10px] uppercase text-[#9e947f]">En attente</div>
              <div className="text-lg font-extrabold text-amber-300 tabular-nums">{waitingDogCount}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#111114] border border-[#2c2518]">
              <div className="text-[10px] uppercase text-[#9e947f]">Historique</div>
              <div className="text-lg font-extrabold text-emerald-300 tabular-nums">{safeHistoryDogTasks.length}</div>
            </div>
          </div>

         {visibleRandomTasks.length > 0 && (
        <section className="border-t border-[#2c2518]/70 pt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {ZapIcon && <ZapIcon className="w-4 h-4 text-[#e7c86b] shrink-0" />}
              <h3 className="text-sm font-bold text-[#f7f3e8]">Ordres surprises</h3>
            </div>
            <span className="text-xs text-[#9e947f] tabular-nums">{visibleRandomTasks.length}</span>
          </div>
          <div className="space-y-2.5">
            {visibleRandomTasks.map((item) => renderRandomTaskCard?.(item))}
          </div>
        </section>
      )}

      <section className="border-t border-[#2c2518]/70 pt-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {ClockIcon && <ClockIcon className="w-4 h-4 text-[#e5c158] shrink-0" />}
            <h3 className="text-sm font-bold text-[#f7f3e8]">Mes Tâches</h3>
          </div>
          <span className="text-xs text-[#9e947f] tabular-nums">{safeActiveDogTasks.length}</span>
        </div>
        {safeActiveDogTasks.length === 0 ? (
          <div className="p-6 text-center text-sm text-[#9e947f] bg-[#111114] rounded-2xl border border-[#2c2518]">
            Aucune tâche pour le moment.
          </div>
        ) : (
          safeActiveDogTasks.map((inst) => renderDogCardWithState(inst, false))
        )}
      </section>

          {CollapsibleHistory && (
            <CollapsibleHistory
              title="Historique des tâches"
              count={safeHistoryDogTasks.length}
              open={Boolean(historyOpen?.dogTasks)}
              onToggle={() => toggleHistory?.('dogTasks')}
              badgeClass="text-emerald-300"
            >
              {safeHistoryDogTasks.length === 0 ? (
                <p className="text-xs text-[#9e947f]">Aucune tâche dans l&apos;historique.</p>
              ) : (
                safeHistoryDogTasks.map((inst) => renderDogCardWithState(inst, true))
              )}
            </CollapsibleHistory>
          )}
        </div>
      );
    }

    // ==================== VUE DÉESSE ====================
    const hasActiveFilters = taskStatusFilter !== 'all' || (taskDogFilter && taskDogFilter !== 'all');

    return (
      <div className="space-y-5">
        {/* Barre d'actions compacte */}
        <section className="p-3.5 rounded-3xl bg-[#111114] border border-[#2c2518] grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setShowCreateTaskModal(true)}
            className="py-2.5 px-3 rounded-xl gold-btn text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
          >
            {RepeatIcon && <RepeatIcon className="w-4 h-4 shrink-0" />}
            <span className="truncate">Créer une tâche</span>
          </button>
          <button
            type="button"
            onClick={openSurpriseModal}
            className="py-2.5 px-3 rounded-xl bg-[#1f190c] border border-[#d4af37]/50 text-[#e7c86b] text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
          >
            {ZapIcon && <ZapIcon className="w-4 h-4 shrink-0" />}
            <span className="truncate">Ordres surprises ({randomTaskRules.length})</span>
          </button>
        </section>

        {/* Compteurs cliquables de pilotage */}
        <section className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setTaskStatusFilter?.(taskStatusFilter === 'submitted' ? 'all' : 'submitted')}
            className={`p-3 rounded-2xl border text-left transition ${
              taskStatusFilter === 'submitted' ? 'border-amber-400 bg-amber-950/35' : 'border-[#2c2518] bg-[#111114]'
            }`}
          >
            <div className="text-[10px] uppercase text-[#9e947f]">Preuves</div>
            <div className="text-lg font-extrabold text-amber-300 tabular-nums">{displayCounts.submitted}</div>
          </button>
          <button
            type="button"
            onClick={() => setTaskStatusFilter?.(taskStatusFilter === 'missed' ? 'all' : 'missed')}
            className={`p-3 rounded-2xl border text-left transition ${
              taskStatusFilter === 'missed' ? 'border-rose-400 bg-rose-950/35' : 'border-[#2c2518] bg-[#111114]'
            }`}
          >
            <div className="text-[10px] uppercase text-[#9e947f]">Retards</div>
            <div className="text-lg font-extrabold text-rose-300 tabular-nums">{displayCounts.missed}</div>
          </button>
          <button
            type="button"
            onClick={() => setTaskStatusFilter?.(taskStatusFilter === 'todo' ? 'all' : 'todo')}
            className={`p-3 rounded-2xl border text-left transition ${
              taskStatusFilter === 'todo' ? 'border-[#d4af37] bg-[#1f190c]' : 'border-[#2c2518] bg-[#111114]'
            }`}
          >
            <div className="text-[10px] uppercase text-[#9e947f]">À faire</div>
            <div className="text-lg font-extrabold text-[#e7c86b] tabular-nums">{displayCounts.todo}</div>
          </button>
        </section>

        {/* Ordres surprises actifs en priorité */}
        {visibleRandomTasks.length > 0 && (
          <section className="space-y-2.5">
            {renderSectionHeader({ icon: ZapIcon, iconClass: 'text-[#e7c86b]', title: 'Ordres surprises actifs', count: visibleRandomTasks.length })}
            <div className="space-y-2.5">{visibleRandomTasks.map((item) => renderRandomTaskCard?.(item))}</div>
          </section>
        )}

        {/* File de tâches actives */}
        <section className="p-4 sm:p-5 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-editorial font-bold text-xl">Tâches actives ({filteredGoddessTasks.length})</h3>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => { setTaskDogFilter?.('all'); setTaskStatusFilter?.('all'); }}
                  className="px-2 py-0.5 rounded-full bg-[#18181d] border border-[#3d321c] text-[10px] text-[#c7bea9] hover:text-[#f7f3e8]"
                >
                  Réinitialiser
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={taskDogFilter}
                onChange={(e) => setTaskDogFilter?.(e.target.value)}
                className="bg-[#070708] border border-[#2c2518] rounded-xl px-2.5 py-1.5 text-xs"
              >
                <option value="all">Tous</option>
                {myDogs.map((d) => <option key={d.id} value={d.id}>{d.username}</option>)}
              </select>
              <select
                value={taskStatusFilter}
                onChange={(e) => setTaskStatusFilter?.(e.target.value)}
                className="bg-[#070708] border border-[#2c2518] rounded-xl px-2.5 py-1.5 text-xs text-[#e7c86b]"
              >
                <option value="all">Tous statuts</option>
                <option value="todo">À faire</option>
                <option value="submitted">Preuves ({displayCounts.submitted})</option>
                <option value="missed">Retards / Échec</option>
                <option value="validated">Validées</option>
              </select>
            </div>
          </div>
          {filteredGoddessTasks.length === 0 ? (
            <p className="text-xs text-[#9e947f]">Aucune tâche sur ce filtre.</p>
          ) : (
            filteredGoddessTasks.map((inst) => renderGoddessTaskCard?.(inst, false))
          )}
        </section>

        {/* Règles configurées repliées par défaut pour alléger le scroll */}
        {taskTemplates.length > 0 && (
          <details className="rounded-3xl bg-[#111114] border border-[#2c2518] p-4 space-y-3">
            <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-[#d4af37]">
              <span>Règles configurées ({visibleRules.length})</span>
              <span className="text-[11px] font-normal text-[#9e947f]">Afficher / masquer</span>
            </summary>

            <div className="flex justify-end">
              <select
                value={ruleFilterDog}
                onChange={(e) => setRuleFilterDog(e.target.value)}
                className="bg-[#070708] border border-[#2c2518] rounded-xl px-2.5 py-1 text-xs"
              >
                <option value="all">Tous les chiens</option>
                {myDogs.map((d) => <option key={d.id} value={d.id}>{d.username}</option>)}
              </select>
            </div>

            <div className="space-y-2.5">
              {visibleRules.map((tpl) => {
                const targets = getTemplateTargetDogs?.(tpl, myDogs) || [];
                const pausedDogs = getPausedDogIds(tpl);
                const isPausedGlobal = tpl.is_active === false;
                const pausedCount = targets.filter((d) => pausedDogs.includes(d.id)).length;
                const isAllDogsPaused = !isPausedGlobal && targets.length > 0 && pausedCount === targets.length;
                const assignLabel = targets.length === myDogs.length && myDogs.length > 1 ? 'Tous les chiens' : targets.map((d) => d.username).join(', ') || 'Aucun chien';
                const isDeletingTpl = busyDeleteTemplateId === tpl.id;
                const isTogglingGlobal = busyPauseKey === `task_templates:${tpl.id}:all`;

                const statusBadge = isPausedGlobal
                  ? { label: 'Pause globale', cls: 'bg-amber-950/80 border-amber-600/60 text-amber-300' }
                  : isAllDogsPaused
                  ? { label: 'Pause tous', cls: 'bg-amber-950/80 border-amber-600/60 text-amber-300' }
                  : pausedCount > 0
                  ? { label: `Pause ${pausedCount}/${targets.length}`, cls: 'bg-amber-950/70 border-amber-700/50 text-amber-300' }
                  : { label: 'Actif', cls: 'bg-emerald-950/60 border-emerald-700/40 text-emerald-300' };

                return (
                  <div key={tpl.id} className={`p-3.5 rounded-2xl bg-[#070708] border space-y-2.5 ${isPausedGlobal || isAllDogsPaused ? 'border-amber-700/50 opacity-85' : 'border-[#2c2518]'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-sm text-[#f7f3e8] truncate">{tpl.title}</span>
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${statusBadge.cls}`}>{statusBadge.label}</span>
                        </div>
                        <div className="text-[11px] text-[#9e947f]">
                          {formatFrequency?.(tpl)} • {tpl.deadline_time} • +{tpl.points_reward} pts • {assignLabel}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isTogglingGlobal || isDeletingTpl}
                          onClick={() => toggleRulePause({ table: 'task_templates', rule: tpl })}
                          className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold disabled:opacity-50 ${isPausedGlobal ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300' : 'bg-amber-950/60 border-amber-700/50 text-amber-200'}`}
                        >
                          {isTogglingGlobal ? '…' : isPausedGlobal ? 'Réactiver' : 'Pause'}
                        </button>
                        <button
                          type="button"
                          disabled={isDeletingTpl || typeof handleDeleteTaskTemplate !== 'function'}
                          onClick={async () => {
                            setBusyDeleteTemplateId(tpl.id);
                            try { await handleDeleteTaskTemplate(tpl); } finally { setBusyDeleteTemplateId((p) => (p === tpl.id ? null : p)); }
                          }}
                          className="p-2 rounded-lg text-[#9e947f] hover:text-rose-400 disabled:opacity-50"
                        >
                          {isDeletingTpl ? <span className="text-[10px]">…</span> : TrashIcon && <TrashIcon className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {targets.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#241f18]">
                        {targets.map((dog) => {
                          const isDogPaused = pausedDogs.includes(dog.id);
                          const isBusyDog = busyPauseKey === `task_templates:${tpl.id}:${dog.id}`;
                          return (
                            <button
                              key={dog.id}
                              type="button"
                              disabled={isBusyDog || isPausedGlobal}
                              onClick={() => toggleRulePause({ table: 'task_templates', rule: tpl, dogId: dog.id })}
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition disabled:opacity-50 ${isDogPaused ? 'bg-amber-950/80 border-amber-600/60 text-amber-300' : 'bg-[#111114] border-[#2c2518] text-[#c7bea9] hover:border-[#d4af37]/50'}`}
                            >
                              {isBusyDog ? '…' : isDogPaused ? `⏸ ${dog.username}` : `▶ ${dog.username}`}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </details>
        )}

        {/* Historique */}
        {CollapsibleHistory && (
          <CollapsibleHistory
            title="Historique des tâches"
            count={historyGoddessTasks.length}
            open={Boolean(historyOpen?.goddessTasks)}
            onToggle={() => toggleHistory?.('goddessTasks')}
            badgeClass="text-emerald-300"
          >
            {historyGoddessTasks.length === 0 ? (
              <p className="text-xs text-[#9e947f]">Aucune tâche dans l&apos;historique.</p>
            ) : (
              historyGoddessTasks.map((inst) => renderGoddessTaskCard?.(inst, true))
            )}
          </CollapsibleHistory>
        )}

        {/* MODALE CRÉER UNE TÂCHE */}
        {showCreateTaskModal && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => !busyCreateTask && setShowCreateTaskModal(false)}>
            <div role="dialog" aria-modal="true" className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 rounded-3xl bg-[#111114] border border-[#3d321c] space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial font-bold text-xl flex items-center gap-2">
                  {RepeatIcon && <RepeatIcon className="w-5 h-5 text-[#e5c158] shrink-0" />}
                  Créer une tâche
                </h3>
                <button type="button" disabled={busyCreateTask} onClick={() => setShowCreateTaskModal(false)} className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] text-xs text-[#c7bea9]">Fermer</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busyCreateTask || typeof handleCreateTask !== 'function') return;
                  setBusyCreateTask(true);
                  try {
                    const res = await handleCreateTask(e);
                    if (res !== false) setShowCreateTaskModal(false);
                  } finally { setBusyCreateTask(false); }
                }}
                className="space-y-3"
              >
                <input type="text" required placeholder="Titre (ex: Rapport du soir)" value={newTask?.title || ''} onChange={(e) => setNewTask?.((p) => ({ ...(p || {}), title: e.target.value }))} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm" />
                <textarea rows="2" placeholder="Consignes et preuve attendue" value={newTask?.description || ''} onChange={(e) => setNewTask?.((p) => ({ ...(p || {}), description: e.target.value }))} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm" />
                <div className="p-3 rounded-2xl bg-[#070708] border border-[#2c2518] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#d4af37]">Assigner à</span>
                    <button type="button" onClick={toggleSelectAllDogs} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${allDogsSelected ? 'gold-btn border-transparent' : 'bg-[#111114] border-[#3d321c] text-[#e7c86b]'}`}>
                      {allDogsSelected ? 'Tous sélectionnés' : 'Tout sélectionner'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {myDogs.map((d) => {
                      const checked = (newTask?.assignedDogIds || []).includes(d.id);
                      return (
                        <button key={d.id} type="button" onClick={() => toggleDogSelection?.(d.id)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${checked ? 'gold-btn border-transparent' : 'bg-[#111114] border-[#2c2518] text-[#c7bea9]'}`}>
                          {checked ? '✓ ' : '+ '}{d.username}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-[#9e947f] block mb-1">Heure limite</label>
                    <input type="time" value={newTask?.deadlineTime || '18:00'} onChange={(e) => setNewTask?.((p) => ({ ...(p || {}), deadlineTime: e.target.value }))} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#9e947f] block mb-1">Points gagnés</label>
                    <input type="number" min="1" value={newTask?.pointsReward ?? 25} onChange={(e) => setNewTask?.((p) => ({ ...(p || {}), pointsReward: e.target.value }))} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm" />
                  </div>
                </div>
                {renderFrequencyFields(newTask, setNewTask, false)}
                <div className="flex items-center gap-2 pt-1">
                  <button type="button" disabled={busyCreateTask} onClick={() => setShowCreateTaskModal(false)} className="px-4 py-2.5 rounded-xl bg-[#18181d] border border-[#2c2518] text-xs font-semibold text-[#c7bea9]">Annuler</button>
                  <button type="submit" disabled={busyCreateTask} className="flex-1 py-3 rounded-xl gold-btn text-sm font-extrabold disabled:opacity-50">{busyCreateTask ? 'En cours…' : 'Publier la tâche'}</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODALE ORDRES SURPRISES */}
        {showSurpriseModal && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => !busyAddRule && setShowSurpriseModal(false)}>
            <div role="dialog" aria-modal="true" className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 rounded-3xl bg-[#111114] border border-[#3d321c] space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial font-bold text-xl flex items-center gap-2">
                  {ZapIcon && <ZapIcon className="w-5 h-5 text-[#e7c86b] shrink-0" />}
                  Ordres surprises ({randomTaskRules.length})
                </h3>
                <button type="button" disabled={busyAddRule} onClick={() => setShowSurpriseModal(false)} className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] text-xs text-[#c7bea9]">Fermer</button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busyAddRule || typeof handleCreateRandomTaskRule !== 'function') return;
                  setBusyAddRule(true);
                  try {
                    const res = await handleCreateRandomTaskRule(e);
                    if (res !== false) setShowSurpriseModal(false);
                  } finally { setBusyAddRule(false); }
                }}
                className="space-y-2.5"
              >
                <div className="grid grid-cols-2 gap-2">
                  <select disabled={myDogs.length === 0} value={randomRuleForm?.dog_id || myDogs[0]?.id || ''} onChange={(e) => setRandomRuleForm?.((p) => ({ ...(p || {}), dog_id: e.target.value }))} className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-xs">
                    {myDogs.map((d) => <option key={d.id} value={d.id}>{d.username}</option>)}
                  </select>
                  <input type="text" required placeholder="Titre (ex: Photo immédiate)" value={randomRuleForm?.title || ''} onChange={(e) => setRandomRuleForm?.((p) => ({ ...(p || {}), title: e.target.value }))} className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-xs" />
                </div>
                <input type="text" placeholder="Consigne courte" value={randomRuleForm?.description || ''} onChange={(e) => setRandomRuleForm?.((p) => ({ ...(p || {}), description: e.target.value }))} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-xs" />
                <div className="grid grid-cols-4 gap-2">
                  <div><label className="text-[10px] text-[#9e947f] block mb-1">Début</label><input type="time" value={randomRuleForm?.window_start || '09:00'} onChange={(e) => setRandomRuleForm?.((p) => ({ ...(p || {}), window_start: e.target.value }))} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-2 py-1.5 text-xs" /></div>
                  <div><label className="text-[10px] text-[#9e947f] block mb-1">Fin</label><input type="time" value={randomRuleForm?.window_end || '21:00'} onChange={(e) => setRandomRuleForm?.((p) => ({ ...(p || {}), window_end: e.target.value }))} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-2 py-1.5 text-xs" /></div>
                  <div><label className="text-[10px] text-[#9e947f] block mb-1">Durée (m)</label><input type="number" min="1" value={randomRuleForm?.duration_minutes ?? 30} onChange={(e) => setRandomRuleForm?.((p) => ({ ...(p || {}), duration_minutes: e.target.value }))} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-2 py-1.5 text-xs" /></div>
                  <div><label className="text-[10px] text-[#9e947f] block mb-1">Points</label><input type="number" min="0" value={randomRuleForm?.points_reward ?? 10} onChange={(e) => setRandomRuleForm?.((p) => ({ ...(p || {}), points_reward: e.target.value }))} className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-2 py-1.5 text-xs" /></div>
                </div>
                {renderFrequencyFields(randomRuleForm, setRandomRuleForm, true)}
                <label className="flex items-center gap-2 text-xs text-[#c7bea9]">
                  <input type="checkbox" checked={Boolean(randomRuleForm?.require_proof)} onChange={(e) => setRandomRuleForm?.((p) => ({ ...(p || {}), require_proof: e.target.checked }))} className="accent-[#d4af37]" />
                  <span>Preuve photo obligatoire</span>
                </label>
                <div className="flex items-center gap-2 pt-1">
                  <button type="button" disabled={busyAddRule} onClick={() => setShowSurpriseModal(false)} className="px-4 py-2.5 rounded-xl bg-[#18181d] border border-[#2c2518] text-xs font-semibold text-[#c7bea9]">Annuler</button>
                  <button type="submit" disabled={myDogs.length === 0 || busyAddRule} className="flex-1 py-2.5 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50">{busyAddRule ? 'En cours…' : "Ajouter l'ordre surprise"}</button>
                </div>
              </form>

              {randomTaskRules.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-[#2c2518]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#d4af37]">Règles enregistrées</div>
                  {randomTaskRules.map((rule) => {
                    const dog = myDogs.find((d) => d.id === rule.dog_id);
                    const isPausedGlobal = rule.is_active === false;
                    const isDogPaused = rule.dog_id ? getPausedDogIds(rule).includes(rule.dog_id) : false;
                    const isAnyPaused = isPausedGlobal || isDogPaused;
                    const isTriggering = busyTriggerRuleId === rule.id;
                    const isDeleting = busyDeleteRuleId === rule.id;
                    const isTogglingPause = busyPauseKey === `random_task_rules:${rule.id}:all` || busyPauseKey === `random_task_rules:${rule.id}:${rule.dog_id || 'all'}`;
                    const ruleFreqLabel = typeof formatFrequency === 'function' ? formatFrequency(rule) : formatRuleFrequencyFallback(rule);

                    return (
                      <div key={rule.id} className={`p-3 rounded-xl bg-[#070708] border space-y-2 text-xs ${isAnyPaused ? 'border-amber-700/50 opacity-85' : 'border-[#2c2518]'}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-[#f7f3e8] truncate">{rule.title}</span>
                              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${isAnyPaused ? 'bg-amber-950/80 border-amber-600/60 text-amber-300' : 'bg-emerald-950/60 border-emerald-700/40 text-emerald-300'}`}>
                                {isPausedGlobal ? 'Pause globale' : isDogPaused ? `Pause ${dog?.username || ''}` : 'Actif'}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#9e947f]">
                              {dog?.username || 'Chien'} • {ruleFreqLabel} • {rule.window_start}-{rule.window_end} • {rule.duration_minutes}m • +{rule.points_reward} pts{rule.require_proof ? ' • Photo' : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                            <button
                              type="button"
                              disabled={isTogglingPause || isTriggering || isDeleting}
                              onClick={() => toggleRulePause({ table: 'random_task_rules', rule, dogId: rule.dog_id || null })}
                              className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold disabled:opacity-50 ${isAnyPaused ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300' : 'bg-amber-950/60 border-amber-700/50 text-amber-200'}`}
                            >
                              {isTogglingPause ? '…' : isAnyPaused ? 'Réactiver' : 'Pause'}
                            </button>
                            <button
                              type="button"
                              disabled={isTriggering || isDeleting || isPausedGlobal}
                              onClick={async () => {
                                setBusyTriggerRuleId(rule.id);
                                try { await evaluateRandomTasks?.({ forceTriggerRuleId: rule.id }); } finally { setBusyTriggerRuleId((p) => (p === rule.id ? null : p)); }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#1f190c] border border-[#d4af37]/50 text-[#e7c86b] text-[10px] font-bold disabled:opacity-50"
                            >
                              {isTriggering ? '…' : 'Déclencher'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting || isTriggering}
                              onClick={async () => {
                                if (!sbClient || !runSb || !window.confirm('Supprimer cette règle surprise ?')) return;
                                setBusyDeleteRuleId(rule.id);
                                try {
                                  const ok = await runSb(sbClient.from('random_task_rules').delete().eq('id', rule.id), 'Règle supprimée.');
                                  if (ok) loadAllData?.(false);
                                } finally { setBusyDeleteRuleId((p) => (p === rule.id ? null : p)); }
                              }}
                              className="p-1.5 text-[#9e947f] hover:text-rose-400 disabled:opacity-50"
                            >
                              {isDeleting ? <span className="text-[10px]">…</span> : TrashIcon && <TrashIcon className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  window.TasksSection = TasksSection;
})();
