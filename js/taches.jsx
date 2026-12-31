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
    } catch (_) {
      // Repli local si Intl / fuseau indisponible
    }
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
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
        isPendingValidation: true,
        isValidated: false,
        isRejected: false,
        isReadOnlyHistory: false,
      };
    }

    if (isPastDay || inst?.is_overdue || status === 'missed') {
      return {
        statusLabel: 'En retard',
        canSubmit: false,
        isPastDay: true,
        isPendingValidation: false,
        isValidated: false,
        isRejected: false,
        isReadOnlyHistory: true,
      };
    }

    return {
      statusLabel: 'À faire',
      canSubmit: true,
      isPastDay: false,
      isPendingValidation: false,
      isValidated: false,
      isRejected: false,
      isReadOnlyHistory: false,
    };
  }

  function getPausedDogIds(rule) {
    if (Array.isArray(rule?.paused_dog_ids)) {
      return rule.paused_dog_ids.filter(Boolean);
    }
    return [];
  }

  function formatRuleFrequencyFallback(rule) {
    const freq = rule?.frequency || 'daily';
    if (freq === 'weekly') return 'Jours précis';
    if (freq === 'interval') return `Tous les ${rule?.interval_days || rule?.intervalDays || 3}j`;
    if (freq === 'monthly') return `Mensuel (le ${rule?.day_of_month || rule?.dayOfMonth || 18})`;
    if (freq === 'once') return 'Une seule fois';
    return 'Tous les jours';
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
    // [FILTRES & MODALES]
    const [ruleFilterDog, setRuleFilterDog] = useState('all');
    const [showCreateTaskModal, setShowCreateTaskModal] = useState(false);
    const [showSurpriseModal, setShowSurpriseModal] = useState(false);

    // [ANTI-DOUBLON] Verrous locaux (reset garantis via try / finally)
    const [busyCreateTask, setBusyCreateTask] = useState(false);
    const [busyDeleteTemplateId, setBusyDeleteTemplateId] = useState(null);
    const [busyPauseKey, setBusyPauseKey] = useState(null);
    const [busyAddRule, setBusyAddRule] = useState(false);
    const [busyTriggerRuleId, setBusyTriggerRuleId] = useState(null);
    const [busyDeleteRuleId, setBusyDeleteRuleId] = useState(null);

    const sbClient = sbProp || window.sb;
    const todayKey = useMemo(() => getParisDateKey(), []);

    const safeToast = (msg) => {
      if (typeof showToast === 'function') showToast(msg);
    };

    // [COMPTEUR PREUVES] Nombre de soumissions en attente sur les tâches actives
    const pendingProofCount = useMemo(() => {
      const list = Array.isArray(filteredGoddessTasks) ? filteredGoddessTasks : [];
      return list.filter((inst) => {
        const st = String(inst?.status || '').toLowerCase();
        return st === 'submitted' || st === 'pending_validation';
      }).length;
    }, [filteredGoddessTasks]);

    // [OUVERTURE MODALE ORDRES SURPRISES] Pré-remplit le chien actif selon les filtres en cours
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

    // [PAUSE / REPRISE] Bascule la pause pour un chien précis ou pour toute la règle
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
          const nextPaused = exists
            ? currentPaused.filter((id) => id !== dogId)
            : [...currentPaused, dogId];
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
            const nextActive = rule.is_active === false ? true : false;
            const fallback = await sbClient
              .from(table)
              .update({ is_active: nextActive })
              .eq('id', rule.id);
            if (fallback.error) {
              safeToast('Erreur : ' + fallback.error.message);
              return;
            }
          } else {
            safeToast('Erreur : ' + error.message);
            return;
          }
        }
        safeToast(toastMsg);
        await loadAllData?.(false);
      } finally {
        setBusyPauseKey((prev) => (prev === key ? null : prev));
      }
    };

    // [ACCESSIBILITÉ MODALES] Bloque le scroll arrière-plan et ferme sur Echap
    useEffect(() => {
      const isModalOpen = showCreateTaskModal || showSurpriseModal;
      if (!isModalOpen) return;

      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const onKeyDown = (e) => {
        if (e.key === 'Escape') {
          if (busyCreateTask || busyAddRule) return;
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

    // [FILTRE RÈGLES] Règles de tâches filtrées par chien
    const visibleRules = useMemo(() => {
      if (ruleFilterDog === 'all') return taskTemplates;
      return taskTemplates.filter((tpl) => {
        const targets =
          typeof getTemplateTargetDogs === 'function'
            ? getTemplateTargetDogs(tpl, myDogs)
            : [];
        return targets.some((d) => d.id === ruleFilterDog);
      });
    }, [taskTemplates, ruleFilterDog, getTemplateTargetDogs, myDogs]);

    // [NORMALISATION] Fusionne actifs / historique / refus / hors délai sans doublons
    const { safeActiveDogTasks, safeHistoryDogTasks } = useMemo(() => {
      const activeList = Array.isArray(activeDogTasks) ? activeDogTasks : [];
      const historyList = Array.isArray(historyDogTasks) ? historyDogTasks : [];

      const activeMap = new Map();
      const historyMap = new Map();

      for (const inst of historyList) {
        if (!inst) continue;
        const key = inst.id ?? `${inst.template_id || ''}-${inst.date_label || ''}`;
        historyMap.set(key, {
          ...inst,
          _dogTaskState: getDogTaskState(inst, todayKey),
        });
      }

      for (const inst of activeList) {
        if (!inst) continue;
        const dateLabel = String(inst?.date_label || '').slice(0, 10);
        const state = getDogTaskState(inst, todayKey);
        const enriched = { ...inst, _dogTaskState: state };
        const key = inst.id ?? `${inst.template_id || ''}-${inst.date_label || ''}`;

        if (state.isPastDay) {
          if (!historyMap.has(key)) {
            historyMap.set(key, enriched);
          }
        } else {
          activeMap.set(key, enriched);
          if (state.isReadOnlyHistory && !historyMap.has(key)) {
            historyMap.set(key, enriched);
          }
        }
      }

      for (const [key, inst] of historyMap.entries()) {
        const dateLabel = String(inst?.date_label || '').slice(0, 10);
        if (dateLabel === todayKey && inst?._dogTaskState?.isRejected && !activeMap.has(key)) {
          activeMap.set(key, inst);
        }
        const st = String(inst?.status || '').toLowerCase();
        const isMissedToday =
          dateLabel === todayKey && (st === 'missed' || Boolean(inst?.is_overdue));
        if (isMissedToday && !activeMap.has(key)) {
          activeMap.set(key, inst);
        }
      }

      const active = Array.from(activeMap.values()).sort((a, b) =>
        String(b.date_label || '').localeCompare(String(a.date_label || ''))
      );
      const history = Array.from(historyMap.values()).sort((a, b) =>
        String(b.date_label || '').localeCompare(String(a.date_label || ''))
      );

      return { safeActiveDogTasks: active, safeHistoryDogTasks: history };
    }, [activeDogTasks, historyDogTasks, todayKey]);

    // [ICÔNES]
    const RepeatIcon = Icons?.Repeat;
    const ZapIcon = Icons?.Zap;
    const ClockIcon = Icons?.Clock;
    const TrashIcon = Icons?.Trash;
    const CheckCircleIcon = Icons?.CheckCircle;
    const HelpCircleIcon = Icons?.HelpCircle;
    const XCircleIcon = Icons?.XCircle;
    const AlertCircleIcon = Icons?.AlertCircle;

    const renderSectionHeader = (props) =>
      typeof SectionHeader === 'function' ? <SectionHeader {...props} /> : null;

    const renderDogCardWithState = (inst, isHistory) => {
      const state = inst?._dogTaskState || getDogTaskState(inst, todayKey);
      const card =
        typeof renderDogTaskCard === 'function'
          ? renderDogTaskCard(inst, isHistory, state)
          : null;

      if (!card) return null;

      const StatusIcon = state.isValidated
        ? CheckCircleIcon
        : state.isRejected
        ? XCircleIcon
        : state.isPendingValidation
        ? HelpCircleIcon
        : AlertCircleIcon;

      return (
        <div key={inst.id ?? `${inst.template_id}-${inst.date_label}`} className="space-y-1.5">
          <div className="flex items-center justify-between px-1 text-[11px]">
            <span className="text-[#9e947f] tabular-nums">{inst.date_label || ''}</span>
            <span
              className={`px-2 py-0.5 rounded-full font-bold border inline-flex items-center gap-1 ${
                state.isValidated
                  ? 'bg-emerald-950/70 border-emerald-700/50 text-emerald-300'
                  : state.isRejected || state.isPastDay
                  ? 'bg-rose-950/70 border-rose-800/50 text-rose-300'
                  : state.isPendingValidation
                  ? 'bg-amber-950/70 border-amber-700/50 text-amber-300'
                  : 'bg-[#1f190c] border-[#d4af37]/40 text-[#e7c86b]'
              }`}
            >
              {StatusIcon && <StatusIcon className="w-3 h-3 shrink-0" />}
              <span>{state.statusLabel}</span>
            </span>
          </div>
          <div
            className={
              !isHistory && !state.canSubmit ? 'pointer-events-none opacity-90' : undefined
            }
          >
            {card}
          </div>
        </div>
      );
    };

    // ==================== VUE CHIEN ====================
    if (!isGoddess) {
      return (
        <div className="space-y-6">
          {visibleRandomTasks.length > 0 && (
            <section className="space-y-2.5">
              {renderSectionHeader({
                icon: ZapIcon,
                iconClass: 'text-[#e7c86b]',
                title: 'Ordres surprises',
                count: visibleRandomTasks.length,
              })}
              <div className="space-y-2.5">
                {visibleRandomTasks.map((item) => renderRandomTaskCard?.(item))}
              </div>
            </section>
          )}

          {renderSectionHeader({
            icon: ClockIcon,
            iconClass: 'text-[#e5c158]',
            title: 'Mes Tâches',
            count: safeActiveDogTasks.length,
          })}

          {safeActiveDogTasks.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#9e947f] bg-[#111114] rounded-2xl border border-[#2c2518]">
              Aucune tâche pour le moment.
            </div>
          ) : (
            safeActiveDogTasks.map((inst) => renderDogCardWithState(inst, false))
          )}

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
    const currentFreq = newTask?.frequency || 'daily';
    const currentRuleFreq = randomRuleForm?.frequency || 'daily';

    return (
      <div className="space-y-6">
        {/* [DÉESSE] Barre d'actions compacte (ouvre les modales Tâche / Ordres surprises) */}
        <section className="p-4 rounded-3xl bg-[#111114] border border-[#2c2518] grid grid-cols-2 gap-2.5">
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

        {/* [MODALE DÉESSE] Créer une tâche */}
        {showCreateTaskModal && (
          <div
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
            onClick={() => !busyCreateTask && setShowCreateTaskModal(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 rounded-3xl bg-[#111114] border border-[#3d321c] space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial font-bold text-xl flex items-center gap-2">
                  {RepeatIcon && <RepeatIcon className="w-5 h-5 text-[#e5c158] shrink-0" />}
                  Créer une tâche
                </h3>
                <button
                  type="button"
                  disabled={busyCreateTask}
                  onClick={() => setShowCreateTaskModal(false)}
                  className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] text-xs text-[#c7bea9] disabled:opacity-50"
                >
                  Fermer
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busyCreateTask || typeof handleCreateTask !== 'function') return;
                  setBusyCreateTask(true);
                  try {
                    const res = await handleCreateTask(e);
                    if (res !== false) setShowCreateTaskModal(false);
                  } finally {
                    setBusyCreateTask(false);
                  }
                }}
                className="space-y-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Titre (ex: Rapport du soir)"
                  value={newTask?.title || ''}
                  onChange={(e) => setNewTask?.((p) => ({ ...(p || {}), title: e.target.value }))}
                  className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
                />
                <textarea
                  rows="2"
                  placeholder="Consignes et preuve attendue"
                  value={newTask?.description || ''}
                  onChange={(e) =>
                    setNewTask?.((p) => ({ ...(p || {}), description: e.target.value }))
                  }
                  className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
                />

                <div className="p-3 rounded-2xl bg-[#070708] border border-[#2c2518] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#d4af37]">
                      Assigner à
                    </span>
                    <button
                      type="button"
                      onClick={toggleSelectAllDogs}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                        allDogsSelected
                          ? 'gold-btn border-transparent'
                          : 'bg-[#111114] border-[#3d321c] text-[#e7c86b]'
                      }`}
                    >
                      {allDogsSelected ? 'Tous sélectionnés' : 'Tout sélectionner'}
                    </button>
                  </div>
                  {myDogs.length === 0 ? (
                    <div className="text-xs text-[#9e947f]">Aucun chien associé.</div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {myDogs.map((d) => {
                        const checked = (newTask?.assignedDogIds || []).includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => toggleDogSelection?.(d.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition inline-flex items-center gap-1.5 ${
                              checked
                                ? 'gold-btn border-transparent'
                                : 'bg-[#111114] border-[#2c2518] text-[#c7bea9] hover:border-[#d4af37]/50'
                            }`}
                          >
                            <span>{checked ? '✓' : '+'}</span>
                            <span>{d.username}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-[#9e947f] block mb-1">Heure limite</label>
                    <input
                      type="time"
                      value={newTask?.deadlineTime || '18:00'}
                      onChange={(e) =>
                        setNewTask?.((p) => ({ ...(p || {}), deadlineTime: e.target.value }))
                      }
                      className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#9e947f] block mb-1">Points gagnés</label>
                    <input
                      type="number"
                      min="1"
                      value={newTask?.pointsReward ?? 25}
                      onChange={(e) =>
                        setNewTask?.((p) => ({ ...(p || {}), pointsReward: e.target.value }))
                      }
                      className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#070708] border border-[#2c2518] space-y-2.5">
                  <label className="text-xs font-bold text-[#e7c86b] block">Fréquence</label>
                  <select
                    value={currentFreq}
                    onChange={(e) =>
                      setNewTask?.((p) => ({ ...(p || {}), frequency: e.target.value }))
                    }
                    className="w-full bg-[#111114] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="daily">Tous les jours</option>
                    <option value="weekly">Jours précis de la semaine</option>
                    <option value="interval">Tous les X jours</option>
                    <option value="monthly">Une fois par mois</option>
                    <option value="once">Une seule fois (aujourd&apos;hui)</option>
                  </select>

                  {currentFreq === 'weekly' && (
                    <div className="flex flex-wrap gap-1.5">
                      {daysOfWeek.map((d) => {
                        const active = (newTask?.daysOfWeek || []).includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() =>
                              setNewTask?.((p) => {
                                const prev = p || {};
                                const days = prev.daysOfWeek || [];
                                return {
                                  ...prev,
                                  daysOfWeek: active
                                    ? days.filter((x) => x !== d.id)
                                    : [...days, d.id],
                                };
                              })
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                              active
                                ? 'gold-btn border-transparent'
                                : 'bg-[#111114] border-[#2c2518] text-[#9e947f]'
                            }`}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {currentFreq === 'interval' && (
                    <div className="flex items-center gap-2 text-xs text-[#c7bea9]">
                      <span>Tous les</span>
                      <input
                        type="number"
                        min="2"
                        max="90"
                        value={newTask?.intervalDays ?? 3}
                        onChange={(e) =>
                          setNewTask?.((p) => ({ ...(p || {}), intervalDays: e.target.value }))
                        }
                        className="w-16 bg-[#111114] border border-[#2c2518] rounded-lg px-2 py-1 text-center font-bold"
                      />
                      <span>jours</span>
                    </div>
                  )}

                  {currentFreq === 'monthly' && (
                    <div className="flex items-center gap-2 text-xs text-[#c7bea9]">
                      <span>Le</span>
                      <input
                        type="number"
                        min="1"
                        max="28"
                        value={newTask?.dayOfMonth ?? 18}
                        onChange={(e) =>
                          setNewTask?.((p) => ({ ...(p || {}), dayOfMonth: e.target.value }))
                        }
                        className="w-16 bg-[#111114] border border-[#2c2518] rounded-lg px-2 py-1 text-center font-bold"
                      />
                      <span>de chaque mois</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyCreateTask}
                    onClick={() => setShowCreateTaskModal(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#18181d] border border-[#2c2518] text-xs font-semibold text-[#c7bea9] disabled:opacity-50"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={busyCreateTask}
                    className="flex-1 py-3 rounded-xl gold-btn text-sm font-extrabold disabled:opacity-50"
                  >
                    {busyCreateTask ? 'En cours…' : 'Publier la tâche'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* [MODALE DÉESSE] Ordres surprises */}
        {showSurpriseModal && (
          <div
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
            onClick={() => !busyAddRule && setShowSurpriseModal(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 rounded-3xl bg-[#111114] border border-[#3d321c] space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial font-bold text-xl flex items-center gap-2">
                  {ZapIcon && <ZapIcon className="w-5 h-5 text-[#e7c86b] shrink-0" />}
                  Ordres surprises ({randomTaskRules.length})
                </h3>
                <button
                  type="button"
                  disabled={busyAddRule}
                  onClick={() => setShowSurpriseModal(false)}
                  className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] text-xs text-[#c7bea9] disabled:opacity-50"
                >
                  Fermer
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busyAddRule || typeof handleCreateRandomTaskRule !== 'function') return;
                  setBusyAddRule(true);
                  try {
                    const res = await handleCreateRandomTaskRule(e);
                    if (res !== false) setShowSurpriseModal(false);
                  } finally {
                    setBusyAddRule(false);
                  }
                }}
                className="space-y-2.5"
              >
                <div className="grid grid-cols-2 gap-2">
                  <select
                    disabled={myDogs.length === 0}
                    value={randomRuleForm?.dog_id || myDogs[0]?.id || ''}
                    onChange={(e) =>
                      setRandomRuleForm?.((p) => ({ ...(p || {}), dog_id: e.target.value }))
                    }
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-xs disabled:opacity-50"
                  >
                    {myDogs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.username}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Titre (ex: Photo immédiate)"
                    value={randomRuleForm?.title || ''}
                    onChange={(e) =>
                      setRandomRuleForm?.((p) => ({ ...(p || {}), title: e.target.value }))
                    }
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Consigne courte"
                  value={randomRuleForm?.description || ''}
                  onChange={(e) =>
                    setRandomRuleForm?.((p) => ({ ...(p || {}), description: e.target.value }))
                  }
                  className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="text-[10px] text-[#9e947f] block mb-1">Début</label>
                    <input
                      type="time"
                      value={randomRuleForm?.window_start || '09:00'}
                      onChange={(e) =>
                        setRandomRuleForm?.((p) => ({ ...(p || {}), window_start: e.target.value }))
                      }
                      className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#9e947f] block mb-1">Fin</label>
                    <input
                      type="time"
                      value={randomRuleForm?.window_end || '21:00'}
                      onChange={(e) =>
                        setRandomRuleForm?.((p) => ({ ...(p || {}), window_end: e.target.value }))
                      }
                      className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#9e947f] block mb-1">Durée (m)</label>
                    <input
                      type="number"
                      min="1"
                      value={randomRuleForm?.duration_minutes ?? 30}
                      onChange={(e) =>
                        setRandomRuleForm?.((p) => ({
                          ...(p || {}),
                          duration_minutes: e.target.value,
                        }))
                      }
                      className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-2 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#9e947f] block mb-1">Points</label>
                    <input
                      type="number"
                      min="0"
                      value={randomRuleForm?.points_reward ?? 10}
                      onChange={(e) =>
                        setRandomRuleForm?.((p) => ({
                          ...(p || {}),
                          points_reward: e.target.value,
                        }))
                      }
                      className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-2 py-1.5 text-xs"
                    />
                  </div>
                </div>

                {/* [FRÉQUENCE ORDRES SURPRISES] Identique à la modale Créer une tâche */}
                <div className="p-3 rounded-2xl bg-[#070708] border border-[#2c2518] space-y-2">
                  <label className="text-xs font-bold text-[#e7c86b] block">Fréquence</label>
                  <select
                    value={currentRuleFreq}
                    onChange={(e) =>
                      setRandomRuleForm?.((p) => ({ ...(p || {}), frequency: e.target.value }))
                    }
                    className="w-full bg-[#111114] border border-[#2c2518] rounded-xl px-3 py-2 text-xs"
                  >
                    <option value="daily">Tous les jours</option>
                    <option value="weekly">Jours précis de la semaine</option>
                    <option value="interval">Tous les X jours</option>
                    <option value="monthly">Une fois par mois</option>
                    <option value="once">Une seule fois (aujourd&apos;hui)</option>
                  </select>

                  {currentRuleFreq === 'weekly' && (
                    <div className="flex flex-wrap gap-1.5">
                      {daysOfWeek.map((d) => {
                        const active = (randomRuleForm?.daysOfWeek || []).includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() =>
                              setRandomRuleForm?.((p) => {
                                const prev = p || {};
                                const days = prev.daysOfWeek || [];
                                return {
                                  ...prev,
                                  daysOfWeek: active
                                    ? days.filter((x) => x !== d.id)
                                    : [...days, d.id],
                                };
                              })
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                              active
                                ? 'gold-btn border-transparent'
                                : 'bg-[#111114] border-[#2c2518] text-[#9e947f]'
                            }`}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {currentRuleFreq === 'interval' && (
                    <div className="flex items-center gap-2 text-xs text-[#c7bea9]">
                      <span>Tous les</span>
                      <input
                        type="number"
                        min="2"
                        max="90"
                        value={randomRuleForm?.intervalDays ?? 3}
                        onChange={(e) =>
                          setRandomRuleForm?.((p) => ({
                            ...(p || {}),
                            intervalDays: e.target.value,
                          }))
                        }
                        className="w-16 bg-[#111114] border border-[#2c2518] rounded-lg px-2 py-1 text-center font-bold"
                      />
                      <span>jours</span>
                    </div>
                  )}

                  {currentRuleFreq === 'monthly' && (
                    <div className="flex items-center gap-2 text-xs text-[#c7bea9]">
                      <span>Le</span>
                      <input
                        type="number"
                        min="1"
                        max="28"
                        value={randomRuleForm?.dayOfMonth ?? 18}
                        onChange={(e) =>
                          setRandomRuleForm?.((p) => ({
                            ...(p || {}),
                            dayOfMonth: e.target.value,
                          }))
                        }
                        className="w-16 bg-[#111114] border border-[#2c2518] rounded-lg px-2 py-1 text-center font-bold"
                      />
                      <span>de chaque mois</span>
                    </div>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs text-[#c7bea9]">
                  <input
                    type="checkbox"
                    checked={Boolean(randomRuleForm?.require_proof)}
                    onChange={(e) =>
                      setRandomRuleForm?.((p) => ({
                        ...(p || {}),
                        require_proof: e.target.checked,
                      }))
                    }
                    className="accent-[#d4af37]"
                  />
                  <span>Preuve photo obligatoire</span>
                </label>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyAddRule}
                    onClick={() => setShowSurpriseModal(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#18181d] border border-[#2c2518] text-xs font-semibold text-[#c7bea9] disabled:opacity-50"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={myDogs.length === 0 || busyAddRule}
                    className="flex-1 py-2.5 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                  >
                    {busyAddRule ? 'En cours…' : "Ajouter l'ordre surprise"}
                  </button>
                </div>
              </form>

              {randomTaskRules.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-[#2c2518]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#d4af37]">
                    Règles enregistrées
                  </div>
                  {randomTaskRules.map((rule) => {
                    const dog = myDogs.find((d) => d.id === rule.dog_id);
                    const isPausedGlobal = rule.is_active === false;
                    const pausedDogs = getPausedDogIds(rule);
                    const isDogPaused = rule.dog_id ? pausedDogs.includes(rule.dog_id) : false;
                    const isAnyPaused = isPausedGlobal || isDogPaused;
                    const isTriggering = busyTriggerRuleId === rule.id;
                    const isDeleting = busyDeleteRuleId === rule.id;
                    const isTogglingPause =
                      busyPauseKey === `random_task_rules:${rule.id}:all` ||
                      busyPauseKey === `random_task_rules:${rule.id}:${rule.dog_id || 'all'}`;
                    const ruleFreqLabel =
                      typeof formatFrequency === 'function'
                        ? formatFrequency(rule)
                        : formatRuleFrequencyFallback(rule);

                    return (
                      <div
                        key={rule.id}
                        className={`p-3 rounded-xl bg-[#070708] border space-y-2 text-xs ${
                          isAnyPaused ? 'border-amber-700/50 opacity-85' : 'border-[#2c2518]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-[#f7f3e8] truncate">
                                {rule.title}
                              </span>
                              {isPausedGlobal ? (
                                <span className="px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-600/60 text-amber-300 text-[10px] font-bold">
                                  En pause globale
                                </span>
                              ) : isDogPaused ? (
                                <span className="px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-600/60 text-amber-300 text-[10px] font-bold">
                                  En pause pour {dog?.username || 'ce chien'}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-700/40 text-emerald-300 text-[10px] font-bold">
                                  Actif
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#9e947f]">
                              {dog?.username || 'Chien'} • {ruleFreqLabel} • {rule.window_start}-
                              {rule.window_end} • {rule.duration_minutes}m • +{rule.points_reward}{' '}
                              pts
                              {rule.require_proof ? ' • Photo' : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                            <button
                              type="button"
                              disabled={isTogglingPause || isTriggering || isDeleting}
                              onClick={() =>
                                toggleRulePause({
                                  table: 'random_task_rules',
                                  rule,
                                  dogId: rule.dog_id || null,
                                })
                              }
                              className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold disabled:opacity-50 ${
                                isAnyPaused
                                  ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                                  : 'bg-amber-950/60 border-amber-700/50 text-amber-200'
                              }`}
                            >
                              {isTogglingPause
                                ? '…'
                                : isAnyPaused
                                ? 'Réactiver'
                                : 'Mettre en pause'}
                            </button>
                            <button
                              type="button"
                              disabled={isTriggering || isDeleting || isPausedGlobal}
                              onClick={async () => {
                                if (isTriggering || typeof evaluateRandomTasks !== 'function')
                                  return;
                                setBusyTriggerRuleId(rule.id);
                                try {
                                  await evaluateRandomTasks({ forceTriggerRuleId: rule.id });
                                } finally {
                                  setBusyTriggerRuleId((prev) => (prev === rule.id ? null : prev));
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#1f190c] border border-[#d4af37]/50 text-[#e7c86b] text-[10px] font-bold disabled:opacity-50"
                            >
                              {isTriggering ? 'En cours…' : 'Déclencher'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting || isTriggering}
                              onClick={async () => {
                                if (isDeleting || !sbClient || !runSb) return;
                                if (!window.confirm('Supprimer cette règle surprise ?')) return;
                                setBusyDeleteRuleId(rule.id);
                                try {
                                  const ok = await runSb(
                                    sbClient.from('random_task_rules').delete().eq('id', rule.id),
                                    'Règle supprimée.'
                                  );
                                  if (ok) loadAllData?.(false);
                                } finally {
                                  setBusyDeleteRuleId((prev) => (prev === rule.id ? null : prev));
                                }
                              }}
                              className="p-1.5 text-[#9e947f] hover:text-rose-400 disabled:opacity-50"
                            >
                              {isDeleting ? (
                                <span className="text-[10px]">…</span>
                              ) : (
                                TrashIcon && <TrashIcon className="w-3.5 h-3.5" />
                              )}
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

        {/* [DÉESSE] Règles configurées + pause par chien */}
        {taskTemplates.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4af37]">
                Règles configurées ({visibleRules.length})
              </h3>
              <select
                value={ruleFilterDog}
                onChange={(e) => setRuleFilterDog(e.target.value)}
                className="bg-[#070708] border border-[#2c2518] rounded-xl px-2.5 py-1 text-xs"
              >
                <option value="all">Tous les chiens</option>
                {myDogs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.username}
                  </option>
                ))}
              </select>
            </div>

            {visibleRules.map((tpl) => {
              const targets = getTemplateTargetDogs?.(tpl, myDogs) || [];
              const pausedDogs = getPausedDogIds(tpl);
              const isPausedGlobal = tpl.is_active === false;
              const pausedCount = targets.filter((d) => pausedDogs.includes(d.id)).length;
              const isPartialPause =
                !isPausedGlobal && pausedCount > 0 && pausedCount < targets.length;
              const isAllDogsPaused =
                !isPausedGlobal && targets.length > 0 && pausedCount === targets.length;
              const assignLabel =
                targets.length === myDogs.length && myDogs.length > 1
                  ? 'Tous les chiens'
                  : targets.map((d) => d.username).join(', ') || 'Aucun chien';
              const isDeletingTpl = busyDeleteTemplateId === tpl.id;
              const isTogglingGlobal = busyPauseKey === `task_templates:${tpl.id}:all`;

              return (
                <div
                  key={tpl.id}
                  className={`p-3.5 rounded-2xl bg-[#111114] border space-y-2.5 ${
                    isPausedGlobal || isAllDogsPaused
                      ? 'border-amber-700/50 opacity-85'
                      : isPartialPause
                      ? 'border-amber-700/35'
                      : 'border-[#2c2518]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-sm text-[#f7f3e8] truncate">
                          {tpl.title}
                        </span>
                        {isPausedGlobal ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-600/60 text-amber-300 text-[10px] font-bold">
                            Pause globale
                          </span>
                        ) : isAllDogsPaused ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-600/60 text-amber-300 text-[10px] font-bold">
                            En pause pour tous
                          </span>
                        ) : isPartialPause ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-950/70 border border-amber-700/50 text-amber-300 text-[10px] font-bold">
                            Pause partielle ({pausedCount}/{targets.length})
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-700/40 text-emerald-300 text-[10px] font-bold">
                            Actif
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#9e947f]">
                        {formatFrequency?.(tpl)} • {tpl.deadline_time} • +{tpl.points_reward} pts •{' '}
                        {assignLabel}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isTogglingGlobal || isDeletingTpl}
                        onClick={() => toggleRulePause({ table: 'task_templates', rule: tpl })}
                        className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold disabled:opacity-50 ${
                          isPausedGlobal
                            ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
                            : 'bg-amber-950/60 border-amber-700/50 text-amber-200'
                        }`}
                      >
                        {isTogglingGlobal
                          ? '…'
                          : isPausedGlobal
                          ? 'Réactiver tout'
                          : 'Pause globale'}
                      </button>
                      <button
                        type="button"
                        disabled={isDeletingTpl || typeof handleDeleteTaskTemplate !== 'function'}
                        onClick={async () => {
                          if (isDeletingTpl || typeof handleDeleteTaskTemplate !== 'function')
                            return;
                          setBusyDeleteTemplateId(tpl.id);
                          try {
                            await handleDeleteTaskTemplate(tpl);
                          } finally {
                            setBusyDeleteTemplateId((prev) => (prev === tpl.id ? null : prev));
                          }
                        }}
                        className="p-2 rounded-lg text-[#9e947f] hover:text-rose-400 disabled:opacity-50 shrink-0"
                      >
                        {isDeletingTpl ? (
                          <span className="text-[10px]">…</span>
                        ) : (
                          TrashIcon && <TrashIcon className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {targets.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#241f18]">
                      <div className="text-[10px] text-[#9e947f]">
                        Contrôle par chien (cliquer pour basculer) :
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {targets.map((dog) => {
                          const isDogPaused = pausedDogs.includes(dog.id);
                          const isBusyDog = busyPauseKey === `task_templates:${tpl.id}:${dog.id}`;
                          return (
                            <button
                              key={dog.id}
                              type="button"
                              disabled={isBusyDog || isPausedGlobal}
                              onClick={() =>
                                toggleRulePause({
                                  table: 'task_templates',
                                  rule: tpl,
                                  dogId: dog.id,
                                })
                              }
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition disabled:opacity-50 ${
                                isDogPaused
                                  ? 'bg-amber-950/80 border-amber-600/60 text-amber-300'
                                  : 'bg-[#070708] border-[#2c2518] text-[#c7bea9] hover:border-[#d4af37]/50'
                              }`}
                            >
                              {isBusyDog
                                ? '…'
                                : isDogPaused
                                ? `⏸ ${dog.username} (en pause)`
                                : `▶ ${dog.username} (actif)`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {/* [DÉESSE] Ordres surprises actifs */}
        {visibleRandomTasks.length > 0 && (
          <section className="space-y-2.5">
            {renderSectionHeader({
              icon: ZapIcon,
              iconClass: 'text-[#e7c86b]',
              title: 'Ordres surprises',
              count: visibleRandomTasks.length,
            })}
            <div className="space-y-2.5">
              {visibleRandomTasks.map((item) => renderRandomTaskCard?.(item))}
            </div>
          </section>
        )}

        {/* [DÉESSE] Tâches actives + compteur preuves + filtres */}
        <section className="p-5 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-editorial font-bold text-xl">
                Tâches actives ({filteredGoddessTasks.length})
              </h3>
              {pendingProofCount > 0 && (
                <button
                  type="button"
                  onClick={() => setTaskStatusFilter?.('submitted')}
                  className="px-2.5 py-0.5 rounded-full bg-amber-950/80 border border-amber-600/60 text-amber-300 text-[11px] font-extrabold tabular-nums"
                >
                  {pendingProofCount} preuve{pendingProofCount > 1 ? 's' : ''} à valider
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
                {myDogs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.username}
                  </option>
                ))}
              </select>
              <select
                value={taskStatusFilter}
                onChange={(e) => setTaskStatusFilter?.(e.target.value)}
                className="bg-[#070708] border border-[#2c2518] rounded-xl px-2.5 py-1.5 text-xs text-[#e7c86b]"
              >
                <option value="all">Tous statuts</option>
                <option value="todo">À faire</option>
                <option value="submitted">Preuves à valider ({pendingProofCount})</option>
                <option value="missed">Hors délai / Échec</option>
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

        {/* [DÉESSE] Historique */}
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
      </div>
    );
  };

  window.TasksSection = TasksSection;
})();
