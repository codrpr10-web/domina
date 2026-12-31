(function () {
  // [COMPOSANT] Section Roue & Punitions (Déesse + Chien)
  function WheelSection(props) {
    const { useState } = window.React || React;

    // [PROPS] Entrées fournies par index.html
    const {
      isGoddess,
      goddessId,
      currentUser,
      myDogs = [],
      wheels = [],
      activeWheel,
      selectWheel,
      effectiveWheelDogId,
      setWheelTargetDogId,
      pendingSpins = [],
      taskInstancesById = {},
      onOpenTaskInstance,
      PunishmentWheelSpinner,
      handleGoddessWheelResult,
      newWheelName = '',
      setNewWheelName,
      newSegment = { label: '', color: '#d4af37' },
      setNewSegment,
      newPresetLabel = '',
      setNewPresetLabel,
      handleAddPreset,
      punishmentPresets = [],
      visiblePunishments = [],
      historyOpen = {},
      toggleHistory,
      notify,
      showToast,
      CollapsibleHistory,
      SectionHeader,
      Icons,
      sb: sbProp,
      runSb,
      loadAllData,
    } = props || {};

    // [DATA] Sécurisation des tableaux et accès Supabase
    const sb = sbProp || window.sb;
    const dogs = Array.isArray(myDogs) ? myDogs : [];
    const wheelList = Array.isArray(wheels) ? wheels : [];
    const pendingList = Array.isArray(pendingSpins) ? pendingSpins : [];
    const presets = Array.isArray(punishmentPresets) ? punishmentPresets : [];
    const logs = Array.isArray(visiblePunishments) ? visiblePunishments : [];
    const segments = Array.isArray(activeWheel && activeWheel.segments)
      ? activeWheel.segments
      : [];

    // [STATE-UI] Onglets, filtres et verrous anti-doublon (reset garantis via try / finally)
    const [goddessPanel, setGoddessPanel] = useState('wheel'); // 'wheel' | 'manage' | 'presets'
    const [logDogFilter, setLogDogFilter] = useState('all');
    const [logStatusFilter, setLogStatusFilter] = useState('all');
    const [busyLogId, setBusyLogId] = useState(null); // Valider / Refuser / Marquer faite (par log.id)
    const [busyCreateWheel, setBusyCreateWheel] = useState(false); // Création d'une roue
    const [busyWheelAction, setBusyWheelAction] = useState(false); // Par défaut / Suppression roue
    const [busySegment, setBusySegment] = useState(false); // Ajout / Suppression segment
    const [busyAddPreset, setBusyAddPreset] = useState(false); // Ajout modèle de punition
    const [busyDeletePresetId, setBusyDeletePresetId] = useState(null); // Suppression modèle (par pr.id)

    // [HELPERS] Wrappers sûrs pour toast, notification et rechargement
    const safeToast = (msg) => {
      if (typeof showToast === 'function') showToast(msg);
    };

    const safeNotify = async (targetUserId, message, category, tag) => {
      if (typeof notify !== 'function') return;
      try {
        await notify(targetUserId, message, category, tag);
      } catch (e) {
        console.warn('NOTIFY_PUN_ERR:', e);
      }
    };

    const safeReload = (wheelId) => {
      if (typeof loadAllData !== 'function') return;
      if (wheelId !== undefined) {
        loadAllData(false, undefined, wheelId);
      } else {
        loadAllData(false);
      }
    };

    // [UI-HELPERS] En-tête et historique repliable (avec fallback)
    const renderHeader = (icon, iconClass, title, count) => {
      if (SectionHeader) {
        return (
          <SectionHeader
            icon={icon}
            iconClass={iconClass}
            title={title}
            count={count}
          />
        );
      }
      return (
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#e5c158]">
          {title}
          {typeof count === 'number' ? ` (${count})` : ''}
        </h3>
      );
    };

    const renderHistory = (title, count, open, onToggle, badgeClass, children) => {
      if (CollapsibleHistory) {
        return (
          <CollapsibleHistory
            title={title}
            count={count}
            open={open}
            onToggle={onToggle}
            badgeClass={badgeClass}
          >
            {children}
          </CollapsibleHistory>
        );
      }
      return (
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-rose-300">
            {title} ({count})
          </h3>
          {children}
        </section>
      );
    };

    const DiscIcon = Icons && Icons.Disc ? Icons.Disc : null;
    const ShieldIcon = Icons && Icons.Shield ? Icons.Shield : null;
    const TrashIcon = Icons && Icons.Trash ? Icons.Trash : null;

    // [VUE DÉESSE]
    if (isGoddess) {
      // Séparation stricte : non validées -> "Punitions en cours", validées -> "Historique"
      const activeLogs = logs.filter((l) => l.status !== 'validated');
      const validatedLogs = logs.filter((l) => l.status === 'validated');
      const dogDoneCount = activeLogs.filter((l) => l.status === 'dog_done').length;

      const filteredActiveLogs = activeLogs.filter((log) => {
        if (logDogFilter !== 'all' && log.dog_id !== logDogFilter) return false;
        if (logStatusFilter === 'dog_done' && log.status !== 'dog_done') return false;
        if (logStatusFilter === 'pending' && log.status === 'dog_done') return false;
        return true;
      });

      const filteredHistoryLogs = validatedLogs.filter((log) => {
        if (logDogFilter !== 'all' && log.dog_id !== logDogFilter) return false;
        return true;
      });

      const headSpin = pendingList[0] || null;
      const headDog =
        headSpin && headSpin.dog_id
          ? dogs.find((u) => u.id === headSpin.dog_id)
          : null;
      const linkedTask =
        headSpin && headSpin.task_instance_id && taskInstancesById
          ? taskInstancesById[headSpin.task_instance_id]
          : null;
      const headDogName =
        (headDog && headDog.username) ||
        (headSpin && headSpin.dog_username) ||
        (linkedTask && linkedTask.dog_username) ||
        null;
      const linkedTaskTitle =
        (linkedTask && (linkedTask.title || linkedTask.template_title)) ||
        (headSpin && headSpin.task_title) ||
        null;
      const linkedTaskDate =
        (linkedTask && linkedTask.date_label) ||
        (headSpin && headSpin.task_date_label) ||
        null;
      const linkedTaskStatus =
        (linkedTask && linkedTask.status) ||
        (headSpin && headSpin.task_status) ||
        null;

      return (
        <div className="space-y-5">
          {/* [NAV] Onglets Déesse : Roues / Modifications / Punitions */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#0d0d10] border border-[#2c2518] text-xs font-bold">
            <button
              type="button"
              onClick={() => setGoddessPanel('wheel')}
              className={`py-2 rounded-xl transition ${
                goddessPanel === 'wheel'
                  ? 'gold-btn'
                  : 'text-[#b8afa0] hover:text-[#f7f3e8]'
              }`}
            >
              Roues {pendingList.length > 0 ? `(${pendingList.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setGoddessPanel('manage')}
              className={`py-2 rounded-xl transition ${
                goddessPanel === 'manage'
                  ? 'gold-btn'
                  : 'text-[#b8afa0] hover:text-[#f7f3e8]'
              }`}
            >
              Modifications ({wheelList.length})
            </button>
            <button
              type="button"
              onClick={() => setGoddessPanel('presets')}
              className={`py-2 rounded-xl transition flex items-center justify-center gap-1.5 ${
                goddessPanel === 'presets'
                  ? 'gold-btn'
                  : 'text-[#b8afa0] hover:text-[#f7f3e8]'
              }`}
            >
              <span>Punitions ({presets.length})</span>
              {dogDoneCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] leading-none bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-extrabold">
                  ●{dogDoneCount}
                </span>
              )}
            </button>
          </div>

          {/* [ONGLET: Roues] Sélection roue/chien + tirage */}
          {goddessPanel === 'wheel' && (
            <section className="p-5 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-4">
              {renderHeader(DiscIcon, 'text-[#e5c158]', 'Roue des Punitions')}

              {/* [TIRAGES EN ATTENTE] Bandeau + chien concerné + contexte tâche d'origine + actions */}
              {headSpin && (
                <div className="p-3.5 rounded-2xl bg-[#1c1509] border border-[#d4af37]/50 text-xs text-[#f3e1a6] flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div>
                      <strong>{pendingList.length} tirage(s) en attente.</strong>{' '}
                      {headDogName ? (
                        <span className="text-[#e7c86b] font-semibold">
                          Chien : {headDogName}
                        </span>
                      ) : null}{' '}
                      <span>{headDogName ? `• ${headSpin.reason}` : headSpin.reason}</span>
                    </div>
                    {(linkedTaskTitle || linkedTaskDate || linkedTaskStatus) && (
                      <div className="text-[11px] text-[#d6be7a] truncate">
                        Tâche : {linkedTaskTitle || 'Tâche liée'}
                        {linkedTaskDate ? ` • ${linkedTaskDate}` : ''}
                        {linkedTaskStatus
                          ? ` • ${linkedTaskStatus === 'rejected' ? 'Refusée' : 'Hors délai'}`
                          : ''}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {headSpin.task_instance_id && typeof onOpenTaskInstance === 'function' && (
                      <button
                        type="button"
                        onClick={() => onOpenTaskInstance(headSpin.task_instance_id)}
                        className="px-2.5 py-1 rounded-lg bg-[#111114] border border-[#d4af37]/40 text-[#f3e1a6] font-bold"
                      >
                        Voir tâche
                      </button>
                    )}
                    {headSpin.dog_id && headSpin.dog_id !== effectiveWheelDogId && (
                      <button
                        type="button"
                        onClick={() => setWheelTargetDogId && setWheelTargetDogId(headSpin.dog_id)}
                        className="px-2.5 py-1 rounded-lg bg-[#2a1f0b] border border-[#d4af37]/50 text-[#e7c86b] font-bold"
                      >
                        Cibler
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* [SÉLECTEURS] Roue active et chien cible */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={(activeWheel && activeWheel.id) || ''}
                  onChange={(e) => selectWheel && selectWheel(e.target.value)}
                  className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2.5 text-xs"
                >
                  {wheelList.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                      {w.is_default ? ' (défaut)' : ''}
                    </option>
                  ))}
                </select>

                <select
                  value={effectiveWheelDogId || ''}
                  onChange={(e) => setWheelTargetDogId && setWheelTargetDogId(e.target.value)}
                  className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2.5 text-xs"
                >
                  {dogs.map((d) => (
                    <option key={d.id} value={d.id}>
                      Pour {d.username}
                    </option>
                  ))}
                </select>
              </div>

              {/* [SPINNER] Composant de lancement */}
              {activeWheel && PunishmentWheelSpinner && (
                <PunishmentWheelSpinner
                  wheel={activeWheel}
                  disabled={!effectiveWheelDogId}
                  buttonLabel="Lancer la roue (Déesse)"
                  onResult={handleGoddessWheelResult}
                />
              )}
            </section>
          )}

          {/* [ONGLET: Modifications] Défaut, suppression, création de roue + segments */}
          {goddessPanel === 'manage' && (
            <section className="p-5 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="font-editorial font-bold text-xl">Gérer mes roues</h3>
                  {activeWheel && (
                    <p className="text-[11px] text-[#9e947f]">
                      Roue active : <span className="text-[#e7c86b]">{activeWheel.name}</span> •{' '}
                      {segments.length} segment(s)
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {/* [ACTION ROUE] Définir par défaut (anti-doublon: busyWheelAction) */}
                  {activeWheel && !activeWheel.is_default && (
                    <button
                      type="button"
                      disabled={busyWheelAction}
                      onClick={async () => {
                        if (!sb || !goddessId || busyWheelAction) return;
                        setBusyWheelAction(true);
                        try {
                          const { error: resetErr } = await sb
                            .from('punishment_wheels')
                            .update({ is_default: false })
                            .eq('goddess_id', goddessId);
                          if (resetErr) return safeToast('Erreur : ' + resetErr.message);

                          const { error: setErr } = await sb
                            .from('punishment_wheels')
                            .update({ is_default: true })
                            .eq('id', activeWheel.id);
                          if (setErr) return safeToast('Erreur : ' + setErr.message);

                          safeToast('Définie par défaut !');
                          safeReload(activeWheel.id);
                        } finally {
                          setBusyWheelAction(false);
                        }
                      }}
                      className="text-xs px-3 py-1.5 rounded-lg bg-[#1c160a] border border-[#d4af37]/50 text-[#e7c86b] font-semibold disabled:opacity-50"
                    >
                      {busyWheelAction ? 'En cours…' : 'Par défaut'}
                    </button>
                  )}

                  {/* [ACTION ROUE] Supprimer la roue active (anti-doublon: busyWheelAction) */}
                  {activeWheel && !activeWheel.is_default && wheelList.length > 1 && (
                    <button
                      type="button"
                      disabled={busyWheelAction}
                      onClick={async () => {
                        if (!sb || typeof runSb !== 'function' || busyWheelAction) return;
                        if (
                          typeof window !== 'undefined' &&
                          !window.confirm(`Supprimer la roue "${activeWheel.name}" ?`)
                        ) {
                          return;
                        }
                        setBusyWheelAction(true);
                        try {
                          const ok = await runSb(
                            sb.from('punishment_wheels').delete().eq('id', activeWheel.id),
                            'Roue supprimée.'
                          );
                          if (ok) {
                            if (typeof selectWheel === 'function') selectWheel('');
                            safeReload();
                          }
                        } finally {
                          setBusyWheelAction(false);
                        }
                      }}
                      className="text-xs px-3 py-1.5 rounded-lg bg-rose-950/70 border border-rose-800/60 text-rose-200 font-semibold flex items-center gap-1 disabled:opacity-50"
                    >
                      {TrashIcon ? <TrashIcon className="w-3.5 h-3.5" /> : null}
                      {busyWheelAction ? 'En cours…' : 'Supprimer'}
                    </button>
                  )}
                </div>
              </div>

              {/* [FORM ROUE] Création dans punishment_wheels (anti-doublon: busyCreateWheel) */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cleanName = String(newWheelName || '').trim();
                  if (!sb || !goddessId || !cleanName || busyCreateWheel) return;
                  setBusyCreateWheel(true);
                  try {
                    const { data, error } = await sb
                      .from('punishment_wheels')
                      .insert({
                        goddess_id: goddessId,
                        name: cleanName,
                        is_default: false,
                        segments: [
                          { id: 'a', label: 'Option 1', color: '#0d0d10' },
                          { id: 'b', label: 'Option 2', color: '#d4af37' },
                        ],
                      })
                      .select()
                      .single();
                    if (error) return safeToast('Erreur : ' + error.message);
                    if (typeof setNewWheelName === 'function') setNewWheelName('');
                    safeToast('Roue créée !');
                    safeReload(data && data.id);
                  } finally {
                    setBusyCreateWheel(false);
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  disabled={busyCreateWheel}
                  placeholder="Nouvelle roue..."
                  value={newWheelName}
                  onChange={(e) => setNewWheelName && setNewWheelName(e.target.value)}
                  className="flex-1 bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={busyCreateWheel}
                  className="px-4 py-2 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                >
                  {busyCreateWheel ? 'En cours…' : 'Créer'}
                </button>
              </form>

              {/* [SEGMENTS] Ajout et suppression (anti-doublon: busySegment, min 2 segments) */}
              {activeWheel && (
                <div className="space-y-3 pt-3 border-t border-[#2c2518]">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!sb || typeof runSb !== 'function' || busySegment) return;
                      const label = String((newSegment && newSegment.label) || '').trim();
                      if (!label) return;
                      setBusySegment(true);
                      try {
                        const updated = [
                          ...segments,
                          {
                            id: 's' + Date.now(),
                            label,
                            color: (newSegment && newSegment.color) || '#d4af37',
                          },
                        ];
                        const ok = await runSb(
                          sb
                            .from('punishment_wheels')
                            .update({ segments: updated })
                            .eq('id', activeWheel.id)
                        );
                        if (!ok) return;
                        if (typeof setNewSegment === 'function') {
                          setNewSegment({ label: '', color: '#d4af37' });
                        }
                        safeReload(activeWheel.id);
                      } finally {
                        setBusySegment(false);
                      }
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      disabled={busySegment}
                      placeholder="Ajouter un segment..."
                      value={(newSegment && newSegment.label) || ''}
                      onChange={(e) =>
                        setNewSegment &&
                        setNewSegment((prev) => ({ ...(prev || {}), label: e.target.value }))
                      }
                      className="flex-1 bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={busySegment}
                      className="px-4 py-2 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                    >
                      {busySegment ? '…' : '+'}
                    </button>
                  </form>

                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                    {segments.map((seg) => (
                      <div
                        key={seg.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#070708] border border-[#2c2518] text-sm"
                      >
                        <span className="truncate pr-2">{seg.label}</span>
                        <button
                          type="button"
                          disabled={busySegment}
                          onClick={async () => {
                            if (!sb || typeof runSb !== 'function' || busySegment) return;
                            if (segments.length <= 2) {
                              return safeToast('Minimum 2 segments.');
                            }
                            setBusySegment(true);
                            try {
                              const ok = await runSb(
                                sb
                                  .from('punishment_wheels')
                                  .update({
                                    segments: segments.filter((s) => s.id !== seg.id),
                                  })
                                  .eq('id', activeWheel.id)
                              );
                              if (ok) safeReload(activeWheel.id);
                            } finally {
                              setBusySegment(false);
                            }
                          }}
                          className="text-[#9e947f] hover:text-rose-400 disabled:opacity-50 shrink-0"
                        >
                          {TrashIcon ? <TrashIcon className="w-4 h-4" /> : 'Suppr.'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* [ONGLET: Punitions] Modèles prédéfinis (anti-doublon: busyAddPreset, busyDeletePresetId) */}
          {goddessPanel === 'presets' && (
            <section className="p-5 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-3">
              <h3 className="font-editorial font-bold text-xl">Modèles de punitions</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busyAddPreset || typeof handleAddPreset !== 'function') return;
                  setBusyAddPreset(true);
                  try {
                    await handleAddPreset(e);
                  } finally {
                    setBusyAddPreset(false);
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  disabled={busyAddPreset}
                  placeholder="Ex: Tribut 20€, Silence 24h..."
                  value={newPresetLabel}
                  onChange={(e) => setNewPresetLabel && setNewPresetLabel(e.target.value)}
                  className="flex-1 bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={busyAddPreset}
                  className="px-4 py-2 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                >
                  {busyAddPreset ? 'En cours…' : 'Ajouter'}
                </button>
              </form>

              {presets.length === 0 ? (
                <p className="text-xs text-[#9e947f]">Aucun modèle enregistré.</p>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                  {presets.map((pr) => {
                    const isDeletingPreset = busyDeletePresetId === pr.id;
                    return (
                      <div
                        key={pr.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#070708] border border-[#2c2518] text-sm"
                      >
                        <span className="truncate pr-2">{pr.label}</span>
                        <button
                          type="button"
                          disabled={isDeletingPreset}
                          onClick={async () => {
                            if (!sb || typeof runSb !== 'function' || isDeletingPreset) return;
                            setBusyDeletePresetId(pr.id);
                            try {
                              const ok = await runSb(
                                sb.from('punishment_presets').delete().eq('id', pr.id)
                              );
                              if (ok) safeReload();
                            } finally {
                              setBusyDeletePresetId((prev) => (prev === pr.id ? null : prev));
                            }
                          }}
                          className="text-[#9e947f] hover:text-rose-400 disabled:opacity-50 shrink-0"
                        >
                          {isDeletingPreset ? (
                            <span className="text-[10px]">…</span>
                          ) : TrashIcon ? (
                            <TrashIcon className="w-4 h-4" />
                          ) : (
                            'Suppr.'
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* [PUNITIONS EN COURS] Espace dédié aux punitions non validées (en cours + dog_done) */}
          <section className="p-5 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <h3 className="font-editorial font-bold text-lg text-[#f7f3e8]">
                  Punitions en cours
                </h3>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#1f190c] border border-[#d4af37]/40 text-[#e7c86b] font-bold">
                  {activeLogs.length}
                </span>
                {dogDoneCount > 0 && (
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 font-bold">
                    {dogDoneCount} à valider
                  </span>
                )}
              </div>

              {activeLogs.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <select
                    value={logDogFilter}
                    onChange={(e) => setLogDogFilter(e.target.value)}
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-2.5 py-1.5 text-xs"
                  >
                    <option value="all">Tous les chiens</option>
                    {dogs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.username}
                      </option>
                    ))}
                  </select>
                  <select
                    value={logStatusFilter}
                    onChange={(e) => setLogStatusFilter(e.target.value)}
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-2.5 py-1.5 text-xs"
                  >
                    <option value="all">Tous statuts</option>
                    <option value="dog_done">À valider</option>
                    <option value="pending">En cours</option>
                  </select>
                </div>
              )}
            </div>

            {filteredActiveLogs.length === 0 ? (
              <p className="text-xs text-[#9e947f]">Aucune punition en cours.</p>
            ) : (
              <div className="space-y-2">
                {filteredActiveLogs.map((log) => {
                  const dog = dogs.find((u) => u.id === log.dog_id);
                  const isDogDone = log.status === 'dog_done';
                  const isBusy = busyLogId === log.id;
                  return (
                    <div
                      key={log.id}
                      className={`p-3.5 rounded-2xl bg-[#070708] border flex items-center justify-between gap-2 text-xs ${
                        isDogDone ? 'border-[#d4af37]/50' : 'border-[#2c2518]'
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-rose-300 truncate">{log.result}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${
                              isDogDone
                                ? 'bg-[#1f190c] text-[#e7c86b]'
                                : 'bg-rose-950/70 text-rose-200'
                            }`}
                          >
                            {isDogDone ? 'Déclarée faite' : 'En cours'}
                          </span>
                        </div>
                        <div className="text-[#9e947f] truncate">
                          {dog && dog.username} • {log.reason} • {log.date_label}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* [ACTION] Refuser et renvoyer en pending */}
                        {isDogDone && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              if (!sb || typeof runSb !== 'function' || isBusy) return;
                              setBusyLogId(log.id);
                              try {
                                const ok = await runSb(
                                  sb
                                    .from('punishment_logs')
                                    .update({ status: 'pending' })
                                    .eq('id', log.id),
                                  'Punition renvoyée en cours.'
                                );
                                if (!ok) return;
                                await safeNotify(
                                  log.dog_id,
                                  `Punition "${log.result}" refusée par la Déesse : à refaire.`,
                                  'punishment',
                                  `pun-rej-${log.id}`
                                );
                                safeReload();
                              } finally {
                                setBusyLogId((prev) => (prev === log.id ? null : prev));
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 border border-rose-800/60 text-rose-200 font-bold disabled:opacity-50"
                          >
                            {isBusy ? 'En cours…' : 'Refuser'}
                          </button>
                        )}

                        {/* [ACTION] Valider et archiver dans l'historique */}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            if (!sb || typeof runSb !== 'function' || isBusy) return;
                            setBusyLogId(log.id);
                            try {
                              const ok = await runSb(
                                sb
                                  .from('punishment_logs')
                                  .update({ status: 'validated' })
                                  .eq('id', log.id),
                                'Punition validée et archivée !'
                              );
                              if (!ok) return;
                              await safeNotify(
                                log.dog_id,
                                `Punition "${log.result}" validée par la Déesse.`,
                                'punishment',
                                `pun-val-${log.id}`
                              );
                              safeReload();
                            } finally {
                              setBusyLogId((prev) => (prev === log.id ? null : prev));
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 font-bold disabled:opacity-50"
                        >
                          {isBusy ? 'En cours…' : 'Valider'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* [HISTORIQUE DÉESSE] Uniquement les punitions validées */}
          {renderHistory(
            'Historique des punitions',
            validatedLogs.length,
            historyOpen && historyOpen.goddessPunishments,
            () => toggleHistory && toggleHistory('goddessPunishments'),
            'text-emerald-300',
            <div className="space-y-2.5">
              {validatedLogs.length > 0 && (
                <div className="flex justify-end">
                  <select
                    value={logDogFilter}
                    onChange={(e) => setLogDogFilter(e.target.value)}
                    className="bg-[#111114] border border-[#2c2518] rounded-xl px-2.5 py-1.5 text-xs"
                  >
                    <option value="all">Tous les chiens</option>
                    {dogs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.username}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {filteredHistoryLogs.length === 0 ? (
                <p className="text-xs text-[#9e947f]">Aucune punition validée.</p>
              ) : (
                filteredHistoryLogs.map((log) => {
                  const dog = dogs.find((u) => u.id === log.dog_id);
                  return (
                    <div
                      key={log.id}
                      className="p-3.5 rounded-2xl bg-[#070708] border border-[#2c2518] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-rose-300 truncate">{log.result}</div>
                        <div className="text-[#9e947f] truncate">
                          {dog && dog.username} • {log.reason} • {log.date_label}
                        </div>
                      </div>
                      <span className="text-emerald-400 font-bold shrink-0">Validée</span>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      );
    }

    // [VUE CHIEN] Regroupement À faire / En attente + Validées
    const activeDogLogs = logs.filter((l) => l.status !== 'validated');
    const validatedDogLogs = logs.filter((l) => l.status === 'validated');
    const dogAwaitingCount = activeDogLogs.filter((l) => l.status === 'dog_done').length;

    return (
      <div className="space-y-6">
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {renderHeader(
              ShieldIcon,
              'text-rose-400',
              'Punitions à faire / en attente',
              activeDogLogs.length
            )}
            {dogAwaitingCount > 0 && (
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#1f190c] border border-[#d4af37]/40 text-[#e7c86b] font-bold">
                {dogAwaitingCount} attente Déesse
              </span>
            )}
          </div>

          <p className="text-xs text-[#9e947f]">
            La roue est lancée uniquement par la Déesse. Vos punitions actives et en
            attente de validation apparaissent ici.
          </p>

          {activeDogLogs.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#9e947f] bg-[#111114] rounded-2xl border border-[#2c2518]">
              Aucune punition à faire ou en attente.
            </div>
          ) : (
            activeDogLogs.map((log) => {
              const isBusy = busyLogId === log.id;
              return (
                <div
                  key={log.id}
                  className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm text-rose-300">{log.result}</div>
                      <div className="text-xs text-[#9e947f] mt-0.5">
                        {log.reason} • {log.date_label}
                      </div>
                    </div>
                    <span
                      className={`text-[11px] px-2.5 py-1 rounded-full font-semibold shrink-0 ${
                        log.status === 'dog_done'
                          ? 'bg-[#1f190c] text-[#e7c86b]'
                          : 'bg-rose-950/70 text-rose-200'
                      }`}
                    >
                      {log.status === 'dog_done' ? 'Attente Déesse' : 'En cours'}
                    </span>
                  </div>

                  {log.status !== 'dog_done' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        if (!sb || typeof runSb !== 'function' || isBusy) return;
                        setBusyLogId(log.id);
                        try {
                          const ok = await runSb(
                            sb
                              .from('punishment_logs')
                              .update({ status: 'dog_done' })
                              .eq('id', log.id),
                            'Punition déclarée effectuée.'
                          );
                          if (!ok) return;
                          await safeNotify(
                            goddessId,
                            `${
                              currentUser && currentUser.username
                                ? currentUser.username
                                : 'Un chien'
                            } a déclaré avoir effectué la punition "${log.result}".`,
                            'punishment',
                            `pun-done-${log.id}`
                          );
                          safeReload();
                        } finally {
                          setBusyLogId((prev) => (prev === log.id ? null : prev));
                        }
                      }}
                      className="w-full py-2.5 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                    >
                      {isBusy ? 'Envoi...' : 'Marquer comme effectuée'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </section>

        {renderHistory(
          'Punitions validées',
          validatedDogLogs.length,
          Boolean(historyOpen && historyOpen.dogPunishments),
          () => toggleHistory && toggleHistory('dogPunishments'),
          'text-emerald-300',
          validatedDogLogs.length === 0 ? (
            <p className="text-xs text-[#9e947f]">Aucune punition validée.</p>
          ) : (
            <div className="space-y-2">
              {validatedDogLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-rose-300 truncate">{log.result}</div>
                    <div className="text-[#9e947f] truncate">
                      {log.reason} • {log.date_label}
                    </div>
                  </div>
                  <span className="text-emerald-400 font-bold shrink-0">Validée</span>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    );
  }

  window.WheelSection = WheelSection;
})();
