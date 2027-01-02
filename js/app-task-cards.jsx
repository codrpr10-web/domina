// Adaptateurs de rendu pour les cartes de tâches et d'ordres surprises.
function createAppTaskCardRenderers(context) {
  const { myDogs, isMissedChoicePending, taskBusyMap, taskErrorMap, recentTaskVerdicts, scopedAllTasks, resolvedTaskIds, renderTaskStatusIcon, renderHabitIconsStreak, openProofLightbox, handleValidateTaskProof, openPenaltyModal, isTaskExpiredNextDay, isTaskPastDeadline, draftProofs, handleSendDraftProof, clearProofDraft, prepareProofDraft, nowMs, isGoddess, randomProofUploading, busyRandomActionId, penaltyBusy, formatCountdown, renderRandomHabitIconsStreak, handleOpenRandomProof, handleValidateRandomInstance, openRandomPenaltyModal, handleSubmitRandomTask } = context;

      // Carte de décision côté Déesse.
      const renderGoddessTaskCard = (inst, isHistory = false) => (
        <GoddessTaskCard
          key={inst && recentTaskVerdicts && recentTaskVerdicts[inst.id] ? `task_done_${inst.id}` : inst.id}
          inst={inst}
          isHistory={isHistory}
          myDogs={myDogs}
          isMissedChoicePending={isMissedChoicePending}
          taskBusyMap={taskBusyMap}
          taskErrorMap={taskErrorMap}
          recentTaskVerdicts={recentTaskVerdicts}
          scopedAllTasks={scopedAllTasks}
          resolvedTaskIds={resolvedTaskIds}
          renderTaskStatusIcon={renderTaskStatusIcon}
          renderHabitIconsStreak={renderHabitIconsStreak}
          openProofLightbox={openProofLightbox}
          handleValidateTaskProof={handleValidateTaskProof}
          openPenaltyModal={openPenaltyModal}
        />
      );

      // Carte de tâche et dépôt de preuve côté chien.
      const renderDogTaskCard = (inst, isHistory = false) => {
        const expiredNextDay = isTaskExpiredNextDay(inst);
        const pastDue = !expiredNextDay && isTaskPastDeadline(inst);
        const isUploading = taskBusyMap[inst.id] === 'uploading';
        const canSubmit = inst.status === 'pending' && !expiredNextDay && !pastDue && !isUploading;
        const draft = draftProofs[inst.id];
        const camId = `proof-cam-${inst.id}`;
        const galId = `proof-gal-${inst.id}`;

        const deadlineHM = String(inst?.deadline_time || '').slice(0, 5);
        const pts = Number(inst?.points_snapshot || 0);
        const freqRaw = String(inst?.frequency_snapshot || '').trim();
        const freqCompact = /^tous les jours$/i.test(freqRaw) ? 'Quotidien' : freqRaw;
        const metaLine = [
          deadlineHM && `Échéance ${deadlineHM}`,
          pts > 0 && `+${pts} pts`,
          freqCompact,
        ].filter(Boolean).join(' · ');

        const cardTone = isHistory || expiredNextDay
          ? 'border-[#2c2518] opacity-80'
          : pastDue
            ? 'border-rose-900/60'
            : inst.status === 'validated'
              ? 'border-emerald-900/50'
              : 'border-[#d4af37]/40';

        return (
          <div key={inst.id} className={`p-4 rounded-2xl bg-[#111114] border ${cardTone} space-y-3`}>
            <div className="flex items-start gap-2.5">
              {renderTaskStatusIcon(inst)}
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm flex items-center gap-2 flex-wrap">
                  <span>{inst.title_snapshot}</span>
                  {pastDue && <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-950/70 text-rose-200 font-semibold">Retard</span>}
                  {expiredNextDay && <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#18181d] text-[#9e947f] font-semibold">Expirée</span>}
                </div>
                {inst.description_snapshot && <p className="text-xs text-[#b8afa0] mt-1">{inst.description_snapshot}</p>}
                {metaLine && (
                  <div className="text-[11px] text-[#9e947f] mt-1.5 tabular-nums truncate">{metaLine}</div>
                )}
                {!isHistory && renderHabitIconsStreak(inst.template_id, inst.dog_id, inst.title_snapshot)}
              </div>
            </div>
            {isUploading && <div className="text-xs text-[#e7c86b] bg-[#1f190c] border border-[#d4af37]/40 rounded-xl px-3 py-2 flex items-center gap-2"><Icons.Refresh className="w-3.5 h-3.5 animate-spin shrink-0" /><span>Envoi de la preuve photo en cours...</span></div>}
            {taskErrorMap[inst.id] && <div className="text-xs text-rose-200 bg-rose-950/70 border border-rose-800/60 rounded-xl px-3 py-2">{taskErrorMap[inst.id]}</div>}
            {inst.status === 'pending' && !expiredNextDay && !pastDue && (
              draft ? (
                <div className="p-3 rounded-2xl bg-[#070708] border border-[#d4af37]/45 space-y-2.5">
                  <div className="flex items-center gap-3">
                    <img src={draft.previewUrl} alt="Aperçu preuve" className="w-16 h-16 rounded-xl object-cover border border-[#3d321c] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#f7f3e8]">Aperçu de la preuve</div>
                      <div className="text-[11px] text-[#9e947f] tabular-nums">Compressée : ~{draft.sizeKb} Ko</div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" disabled={isUploading} onClick={() => handleSendDraftProof(inst)} className="flex-1 py-2.5 px-3 rounded-xl gold-btn text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-50">
                      <span>{isUploading ? 'Envoi...' : 'Ajouter une preuve'}</span>
                      {inst.require_proof && <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-black/25">Photo requise</span>}
                    </button>
                    <button type="button" disabled={isUploading} onClick={() => clearProofDraft(inst.id)} className="py-2.5 px-3 rounded-xl bg-[#18181d] border border-[#3d321c] text-xs font-bold text-[#c7bea9] whitespace-nowrap disabled:opacity-50">Changer</button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <label htmlFor={camId} className={`flex-1 py-2.5 px-3 rounded-xl gold-btn text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap ${canSubmit ? 'cursor-pointer' : 'opacity-50 pointer-events-none'}`}><Icons.Camera className="w-4 h-4 shrink-0" />Appareil photo</label>
                  <input id={camId} type="file" accept="image/*" capture="environment" disabled={!canSubmit} className="sr-only" onChange={(e) => prepareProofDraft(inst, e.target.files?.[0], e.target)} />
                  <label htmlFor={galId} className={`flex-1 py-2.5 px-3 rounded-xl bg-[#18181d] border border-[#3d321c] text-[#e7c86b] text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${canSubmit ? 'cursor-pointer' : 'opacity-50 pointer-events-none'}`}><Icons.Image className="w-4 h-4 shrink-0" />Galerie photo</label>
                  <input id={galId} type="file" accept="image/*" disabled={!canSubmit} className="sr-only" onChange={(e) => prepareProofDraft(inst, e.target.files?.[0], e.target)} />
                </div>
              )
            )}
            {pastDue && <div className="text-xs text-rose-200 bg-rose-950/50 rounded-xl px-3 py-2">Heure dépassée — remplissage impossible pour aujourd’hui.</div>}
            {expiredNextDay && <div className="text-xs text-[#9e947f] bg-[#18181d] rounded-xl px-3 py-2">Tâche non réalisée le jour J — expirée.</div>}
            {inst.status === 'submitted' && <div className="text-xs text-[#e7c86b] bg-[#1f190c] rounded-xl px-3 py-2">Preuve envoyée — En attente de validation.</div>}
            {isHistory && inst.status === 'validated' && <div className="text-xs text-emerald-300 bg-emerald-950/60 rounded-xl px-3 py-2 tabular-nums">Validée (+{inst.points_snapshot} pts).</div>}
            {isHistory && inst.status === 'rejected' && <div className="text-xs text-rose-200 bg-rose-950/70 rounded-xl px-3 py-2">Refusée — Consultez vos notifications pour le choix de la Déesse.</div>}
            {isHistory && inst.status === 'missed' && <div className="text-xs text-[#b8afa0] bg-[#18181d] rounded-xl px-3 py-2">Non réalisée à temps — décision de la Déesse en cours ou enregistrée.</div>}
          </div>
        );
      };

      // Carte d'ordre surprise et actions associées.
      const renderRandomTaskCard = ({ inst, pendingCount = 0 }) => {
        const dog = myDogs.find((u) => u.id === inst.dog_id);
        const isExpired = inst.status === 'expired' || (inst.status === 'active' && new Date(inst.expires_at).getTime() <= nowMs);
        const needsDecision = isGoddess && isExpired && !inst.consequence_handled_at && !resolvedTaskIds.includes(`rnd_${inst.id}`);
        const isUploading = randomProofUploading === inst.id;
        const isBusyRandom = busyRandomActionId === inst.id || isUploading;
        const isValidated = inst.status === 'validated';
        const isFailed = inst.status === 'refused' || needsDecision;

        const cardTone = isFailed
          ? 'border-rose-900/60'
          : isValidated
            ? 'border-emerald-900/50 opacity-80'
            : 'border-[#d4af37]/40';

        const rightLabel = inst.status === 'active' && !isExpired
          ? formatCountdown(inst.expires_at, nowMs)
          : inst.status === 'submitted'
            ? 'En attente'
            : isValidated
              ? 'Validé'
              : 'Expiré';

        return (
          <div key={inst.id} className={`p-4 rounded-2xl bg-[#111114] border ${cardTone} space-y-2.5`}>
            <div className="flex items-start justify-between gap-3 min-w-0">
              <div className="flex items-start gap-2 min-w-0">
                <Icons.Zap className="w-4 h-4 text-[#e7c86b] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#f7f3e8] truncate">{inst.title}</div>
                  {inst.description && <p className="text-xs text-[#b8afa0] mt-0.5">{inst.description}</p>}
                  <div className="text-[11px] text-[#9e947f] mt-1 tabular-nums">
                    {[
                      isGoddess ? (dog?.username || 'Chien') : null,
                      Number(inst.points_reward) > 0 ? `+${inst.points_reward} pts` : null,
                      isGoddess && pendingCount > 1 ? `${pendingCount} j en attente` : null,
                    ].filter(Boolean).join(' · ')}
                  </div>
                  {renderRandomHabitIconsStreak(inst.rule_id, inst.dog_id, inst.title)}
                </div>
              </div>
              <span className={`shrink-0 tabular-nums text-right min-w-[3.5rem] text-xs font-semibold ${isFailed ? 'text-rose-300' : isValidated ? 'text-emerald-300' : 'text-[#e7c86b]'}`}>
                {rightLabel}
              </span>
            </div>

            {isGoddess && (
              <>
                {inst.proof_url && (
                  <button type="button" onClick={() => handleOpenRandomProof(inst.proof_url)} className="inline-flex items-center gap-1.5 text-[11px] text-[#e7c86b] font-semibold">
                    <Icons.Eye className="w-3.5 h-3.5" /> Voir la preuve photo en grand
                  </button>
                )}
                {inst.status === 'submitted' && (
                  <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-[#2c2518]">
                    <button type="button" disabled={isBusyRandom} onClick={() => handleValidateRandomInstance(inst, 'validated')} className="py-2 rounded-xl bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-xs font-bold disabled:opacity-50">{isBusyRandom ? 'En cours…' : 'Valider'}</button>
                    <button type="button" disabled={isBusyRandom} onClick={() => openRandomPenaltyModal(inst, 'reject')} className="py-2 rounded-xl bg-rose-950/70 border border-rose-800/60 text-rose-200 text-xs font-bold disabled:opacity-50">Refuser</button>
                  </div>
                )}
                {needsDecision && (
                  <div className="pt-1.5 border-t border-[#2c2518] flex justify-end">
                    <button type="button" disabled={isBusyRandom || penaltyBusy} onClick={() => openRandomPenaltyModal(inst, 'expired')} className="px-3 py-1.5 rounded-lg bg-[#1f190c] border border-[#d4af37]/50 text-[#e7c86b] text-[11px] font-bold disabled:opacity-50">Choisir sanction</button>
                  </div>
                )}
              </>
            )}

            {!isGoddess && inst.status === 'active' && !isExpired && (
              <div className="flex flex-col gap-2 pt-1.5 border-t border-[#2c2518]">
                <label className={`w-full py-2.5 px-3.5 rounded-xl gold-btn text-xs font-extrabold flex items-center justify-center gap-2 ${isUploading ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}>
                  <Icons.Camera className="w-4 h-4 shrink-0" />
                  <span>{isUploading ? 'Envoi...' : 'Ajouter une preuve'}</span>
                  {inst.require_proof && <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-black/25">Photo requise</span>}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={isUploading}
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) handleSubmitRandomTask(inst, file);
                    }}
                  />
                </label>
                {!inst.require_proof && (
                  <button type="button" disabled={isUploading} onClick={() => handleSubmitRandomTask(inst, null)} className="w-full py-2 rounded-xl bg-[#18181d] border border-[#3d321c] text-xs font-bold text-[#e7c86b] disabled:opacity-50">
                    Terminé sans preuve
                  </button>
                )}
              </div>
            )}
          </div>
        );
      };

  return { renderGoddessTaskCard, renderDogTaskCard, renderRandomTaskCard };
}
window.createAppTaskCardRenderers = createAppTaskCardRenderers;
