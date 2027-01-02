// Carte de tâche côté Déesse extraite de index.html
(() => {
  function GoddessTaskCard({
    inst,
    isHistory = false,
    myDogs,
    isMissedChoicePending,
    taskBusyMap,
    taskErrorMap,
    recentTaskVerdicts,
    scopedAllTasks,
    resolvedTaskIds,
    renderTaskStatusIcon,
    renderHabitIconsStreak,
    openProofLightbox,
    handleValidateTaskProof,
    openPenaltyModal,
  }) {
    const dog = myDogs.find((u) => u.id === inst.dog_id);
    const needsDecision = isMissedChoicePending(inst) || (inst.status === 'pending' && isTaskPastDeadline(inst));
    const badge = needsDecision
      ? 'bg-rose-950/70 text-rose-200'
      : ({
          pending: 'bg-[#18181d] text-[#c7bea9]',
          submitted: 'bg-amber-950/70 text-amber-300',
          validated: 'bg-emerald-950/70 text-emerald-300',
          rejected: 'bg-rose-950/70 text-rose-200',
          missed: 'bg-[#18181d] text-[#9e947f]',
        }[inst.status]);
    const isValidating = taskBusyMap[inst.id] === 'validating';

    const rawVerdict = inst && recentTaskVerdicts ? recentTaskVerdicts[inst.id] : null;
    const recentVerdict = typeof rawVerdict === 'string' ? rawVerdict : rawVerdict?.verdict;
    if (recentVerdict) {
      const isOk = recentVerdict === 'validated';
      const verdictTitle = (typeof rawVerdict === 'object' && rawVerdict?.title) || inst.title_snapshot || inst.title || 'Tâche';
      return (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
            isOk
              ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-300'
              : 'bg-rose-950/60 border-rose-800/50 text-rose-200'
          }`}
        >
          <span className="truncate">{verdictTitle}</span>
          <span className="shrink-0">{isOk ? 'Validée ✓' : 'Refusée'}</span>
        </div>
      );
    }

    const pendingDaysCount = isHistory ? 0 : scopedAllTasks.filter((t) =>
      t.dog_id === inst.dog_id &&
      t.template_id === inst.template_id &&
      (
        t.status === 'submitted' ||
        (t.status === 'pending' && t.date_label < todayIso()) ||
        (t.status === 'missed' && t.is_overdue && !resolvedTaskIds.includes(t.id))
      )
    ).length;

    return (
      <div className="p-3.5 rounded-2xl bg-[#070708] border border-[#2c2518] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            {renderTaskStatusIcon(inst)}
            <div className="min-w-0">
              <div className="text-sm font-semibold flex items-center gap-2 flex-wrap">
                {inst.title_snapshot}
                {needsDecision && <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-950/70 text-rose-200">CHOIX EN ATTENTE</span>}
                {pendingDaysCount > 1 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/40 text-amber-300 font-bold tabular-nums">
                    {pendingDaysCount} j en attente
                  </span>
                )}
              </div>
              <div className="text-xs text-[#9e947f]">{dog?.username} • {inst.date_label} avant {inst.deadline_time}</div>
            </div>
          </div>
          {isHistory && (
            <span className={`text-[11px] px-2.5 py-1 rounded-full font-semibold shrink-0 ${badge}`}>{inst.status === 'submitted' ? 'Preuve envoyée' : inst.status === 'validated' ? 'Validée' : inst.status === 'rejected' ? 'Refusée' : needsDecision ? 'Non réalisée' : 'En retard'}</span>
          )}
        </div>
        {!isHistory && renderHabitIconsStreak(inst.template_id, inst.dog_id, inst.title_snapshot)}
        {inst.proof_path && <button type="button" onClick={() => openProofLightbox(inst)} className="inline-flex items-center gap-1.5 text-[11px] text-[#e7c86b] font-semibold"><Icons.Eye className="w-3.5 h-3.5" /> Voir la preuve photo en grand</button>}
        {isValidating && <div className="text-xs text-emerald-300 bg-emerald-950/60 rounded-xl px-3 py-2">Validation en cours...</div>}
        {taskErrorMap[inst.id] && <div className="text-xs text-rose-200 bg-rose-950/70 rounded-xl px-3 py-2">{taskErrorMap[inst.id]}</div>}
        {inst.status === 'submitted' && (
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#2c2518]">
            <button disabled={isValidating} onClick={() => handleValidateTaskProof(inst)} className="py-2 rounded-xl bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-xs font-bold disabled:opacity-50">{isValidating ? 'Validation...' : 'Valider'}</button>
            <button disabled={isValidating} onClick={() => openPenaltyModal(inst, 'reject')} className="py-2 rounded-xl bg-rose-950/70 border border-rose-800/60 text-rose-200 text-xs font-bold disabled:opacity-50">Refuser</button>
          </div>
        )}
        {needsDecision && <div className="pt-1 border-t border-[#2c2518] flex justify-end"><button onClick={() => openPenaltyModal(inst, 'missed')} className="px-3 py-1.5 rounded-lg bg-[#1f190c] border border-[#d4af37]/50 text-[#e7c86b] text-[11px] font-bold">Choisir sanction</button></div>}
      </div>
    );
  }

  window.GoddessTaskCard = GoddessTaskCard;
})();
