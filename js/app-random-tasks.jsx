// Règles d'ordres surprises, évaluations et données affichées.
function useAppRandomTasks(context) {
  const { currentUser, sb, creatingRandomRule, setCreatingRandomRule, randomRuleForm, myDogs, showToast, setRandomRuleForm, loadAllData, evaluatingRandom, setEvaluatingRandom, randomTaskInstances, isGoddess, goddessId, notify, randomTaskRules, randomProofUploading, setRandomProofUploading, compressImageToBlob, getSignedProofUrl, setLightboxUrl, setPenaltyModal, busyRandomActionId, setBusyRandomActionId, runSb, removeProofIfUnused, taskInstances, setRandomTaskInstances, flashTaskVerdict, setMyDogs, nowMs, resolvedTaskIds, Icons, setNowMs } = context;
  const { useMemo, useEffect } = window.React;

      // Création et validation des règles d'ordres surprises.
      const handleCreateRandomTaskRule = async (e) => {
        e?.preventDefault?.();
        if (!currentUser?.id || !sb || creatingRandomRule) return false;
        const targetDogId = randomRuleForm.dog_id || myDogs[0]?.id || '';
        const title = String(randomRuleForm.title || '').trim();
        if (!targetDogId || !title) {
          showToast('Choisis un chien et un titre.');
          return false;
        }

        const frequency = randomRuleForm.frequency || 'daily';
        const daysOfWeekSelected = Array.isArray(randomRuleForm.daysOfWeek)
          ? randomRuleForm.daysOfWeek
          : [];
        const intervalDays = Math.max(2, Math.min(90, Number(randomRuleForm.intervalDays) || 3));
        const dayOfMonth = Math.max(1, Math.min(28, Number(randomRuleForm.dayOfMonth) || 18));

        if (frequency === 'weekly' && daysOfWeekSelected.length === 0) {
          showToast('Sélectionne au moins un jour de la semaine.');
          return false;
        }

        setCreatingRandomRule(true);
        try {
          const payload = {
            goddess_id: currentUser.id,
            dog_id: targetDogId,
            title,
            description: (randomRuleForm.description || '').trim(),
            window_start: randomRuleForm.window_start || '09:00',
            window_end: randomRuleForm.window_end || '21:00',
            duration_minutes: Math.max(1, Number(randomRuleForm.duration_minutes) || 30),
            points_reward: Number(randomRuleForm.points_reward) || 0,
            require_proof: Boolean(randomRuleForm.require_proof),
            is_active: true,
            frequency,
            days_of_week: daysOfWeekSelected,
            interval_days: intervalDays,
            day_of_month: dayOfMonth,
          };

          const { error } = await sb.from('random_task_rules').insert(payload);
          if (error) {
            showToast(error.message || 'Erreur création règle.');
            return false;
          }

          showToast('Ordre surprise enregistré.');
          setRandomRuleForm((prev) => ({
            ...prev,
            title: '',
            description: '',
            require_proof: false,
            frequency: 'daily',
            daysOfWeek: [1, 3, 5],
            intervalDays: 3,
            dayOfMonth: 18,
          }));
          await loadAllData(false);
          return true;
        } finally {
          setCreatingRandomRule(false);
        }
      };

      // Déclenche les règles arrivées à échéance et expire les ordres actifs.
      const evaluateRandomTasks = async ({ forceTriggerRuleId = null } = {}) => {
        if (!sb || !currentUser?.id || evaluatingRandom) return;
        setEvaluatingRandom(true);
        try {
          const now = new Date();
          const nowIso = now.toISOString();
          const today = todayIso();
          const nowMin = now.getHours() * 60 + now.getMinutes();

          const expiredIds = randomTaskInstances
            .filter((inst) => inst.status === 'active' && new Date(inst.expires_at) <= now)
            .map((inst) => inst.id);

          if (expiredIds.length > 0) {
            await sb.from('random_task_instances').update({ status: 'expired' }).in('id', expiredIds);
            if (isGoddess) {
              for (const eid of expiredIds) {
                const expiredInst = randomTaskInstances.find((x) => x.id === eid);
                if (expiredInst) {
                  const dog = myDogs.find((d) => d.id === expiredInst.dog_id);
                  notify(
                    goddessId,
                    `Ordre surprise expiré : "${expiredInst.title}" (${dog?.username || 'Chien'}). Choix de sanction requis.`,
                    'task',
                    `rnd-exp-${expiredInst.id}`
                  ).catch(() => {});
                }
              }
            }
          }

          let changed = expiredIds.length > 0;

          for (const rule of randomTaskRules) {
            const pausedDogIds = Array.isArray(rule.paused_dog_ids) ? rule.paused_dog_ids : [];
            if (rule.id !== forceTriggerRuleId && rule.dog_id && pausedDogIds.includes(rule.dog_id)) continue;
            if (!isRandomRuleDueToday(rule, today, forceTriggerRuleId)) continue;
            if (rule.last_triggered_date === today && rule.id !== forceTriggerRuleId) continue;

            const hasActiveInstance = randomTaskInstances.some(
              (inst) => inst.rule_id === rule.id && ['active', 'submitted'].includes(inst.status)
            );
            if (hasActiveInstance && rule.id !== forceTriggerRuleId) continue;

            const startMin = parseMinutes(rule.window_start);
            const endMin = parseMinutes(rule.window_end);
            const inWindow = nowMin >= startMin && nowMin <= endMin;

            const remainingSlots = Math.max(1, endMin - nowMin + 1);
            const shouldTrigger =
              rule.id === forceTriggerRuleId ||
              (inWindow && Math.random() < Math.min(1, 2 / remainingSlots));

            if (!shouldTrigger) continue;

            const expiresAt = new Date(now.getTime() + (rule.duration_minutes || 30) * 60 * 1000).toISOString();

            const { error: insErr } = await sb.from('random_task_instances').insert({
              rule_id: rule.id,
              goddess_id: rule.goddess_id,
              dog_id: rule.dog_id,
              title: rule.title,
              description: rule.description,
              points_reward: rule.points_reward,
              require_proof: rule.require_proof,
              status: 'active',
              triggered_at: nowIso,
              expires_at: expiresAt,
            });

            if (!insErr) {
              await sb.from('random_task_rules').update({ last_triggered_date: today }).eq('id', rule.id);
              notify(
                rule.dog_id,
                `Ordre surprise : "${rule.title}" (${rule.duration_minutes} min pour agir !)`,
                'task',
                `rnd-${rule.id}-${today}`
              ).catch(() => {});
              changed = true;
            }
          }

          if (changed) {
            if (forceTriggerRuleId) showToast('Ordre surprise déclenché !');
            await loadAllData(false);
          }
        } finally {
          setEvaluatingRandom(false);
        }
      };

      // Envoi d'un ordre terminé et de sa preuve éventuelle.
      const handleSubmitRandomTask = async (inst, file = null) => {
        if (!sb || !inst || randomProofUploading === inst.id) return;
        if (inst.require_proof && !file) {
          showToast('Une preuve photo est obligatoire.');
          return;
        }

        setRandomProofUploading(inst.id);
        try {
          let proofPath = null;

          if (file) {
            const compressed = await compressImageToBlob(file, 800);
            const ext = (file.name?.split('.').pop() || 'jpg').toLowerCase();
            proofPath = `${inst.dog_id}/random-${inst.id}-${Date.now()}.${ext}`;

            const { error: uploadErr } = await sb.storage
              .from('proofs')
              .upload(proofPath, compressed, { contentType: 'image/jpeg', upsert: true });

            if (uploadErr) throw uploadErr;
          }

          const { error: updErr } = await sb
            .from('random_task_instances')
            .update({
              status: 'submitted',
              proof_url: proofPath,
              completed_at: new Date().toISOString(),
            })
            .eq('id', inst.id);

          if (updErr) throw updErr;

          showToast(proofPath ? 'Preuve envoyée ! En attente de validation.' : 'Ordre surprise envoyé pour validation !');
          notify(inst.goddess_id, `${currentUser.username} a soumis l’ordre surprise "${inst.title}".`, 'task', `rnd-sub-${inst.id}`).catch(() => {});
          await loadAllData(false);
        } catch (err) {
          showToast(err?.message || 'Erreur lors de l’envoi de la preuve.');
        } finally {
          setRandomProofUploading(null);
        }
      };

      const handleOpenRandomProof = async (proofValue) => {
        if (!sb || !proofValue) return;
        if (String(proofValue).startsWith('http')) {
          setLightboxUrl(proofValue);
          return;
        }
        const url = await getSignedProofUrl(proofValue);
        if (url) {
          setLightboxUrl(url);
        } else {
          showToast('Impossible d’ouvrir la preuve.');
        }
      };

      const openRandomPenaltyModal = (inst, kind = 'reject') => {
        setPenaltyModal({
          inst: {
            ...inst,
            isRandom: true,
            title_snapshot: inst.title,
            dog_id: inst.dog_id,
          },
          kind,
          reasonLabel: kind === 'reject'
            ? 'Ordre surprise refusé'
            : 'Ordre surprise expiré (temps écoulé)',
          showPresetInput: false,
          presetText: '',
        });
      };

      const handleValidateRandomInstance = async (inst, decision = 'validated') => {
        if (!sb || !inst || busyRandomActionId === inst.id) return;
        if (decision === 'refused' || decision === 'rejected') {
          openRandomPenaltyModal(inst, 'reject');
          return;
        }
        setBusyRandomActionId(inst.id);
        try {
          const oldProof = inst.proof_url;
          const nextProofUrl = decision === 'validated' ? null : inst.proof_url;
          const ok = await runSb(
            sb.from('random_task_instances').update({ status: decision, proof_url: nextProofUrl }).eq('id', inst.id),
            'Ordre surprise validé !'
          );
          if (!ok) return;
          if (decision === 'validated' && oldProof) {
            await removeProofIfUnused(sb, oldProof, inst.id, 'random', taskInstances, randomTaskInstances);
          }
          setRandomTaskInstances((prev) =>
            prev.map((r) => (r.id === inst.id ? { ...r, status: decision, proof_url: nextProofUrl } : r))
          );
          if (decision === 'validated') {
            if (typeof window.haptic === 'function') window.haptic('success');
            flashTaskVerdict(`rnd_${inst.id}`, 'validated', 1800, inst.title);
          }
          if (decision === 'validated' && Number(inst.points_reward) > 0) {
            const dog = myDogs.find((d) => d.id === inst.dog_id);
            if (dog) {
              await sb.from('profiles').update({ points: (dog.points || 0) + Number(inst.points_reward) }).eq('id', dog.id);
            }
          }
          notify(
            inst.dog_id,
            `Ordre surprise "${inst.title}" validé ! +${inst.points_reward || 0} pts.`,
            'task',
            `rnd-val-${inst.id}`
          ).catch(() => {});
          await loadAllData(false);
        } finally {
          setBusyRandomActionId((prev) => (prev === inst.id ? null : prev));
        }
      };

      // Sélection des ordres à afficher par profil et suivi de leur échéance.
      const activeRandomInstancesForDog = useMemo(
        () => randomTaskInstances.filter((inst) => inst.dog_id === currentUser?.id && ['active', 'submitted'].includes(inst.status)),
        [randomTaskInstances, currentUser?.id]
      );
      const pendingRandomForGoddess = useMemo(
        () => randomTaskInstances.filter((inst) =>
          !inst.consequence_handled_at && (
            ['active', 'submitted'].includes(inst.status) ||
            (inst.status === 'expired' && !resolvedTaskIds.includes(`rnd_${inst.id}`))
          )
        ),
        [randomTaskInstances, resolvedTaskIds]
      );

      const renderRandomHabitIconsStreak = (ruleId, dogId, titleFallback = '', daysCount = 10) => {
        const normTitle = String(titleFallback || '').trim().toLowerCase();
        const matching = (randomTaskInstances || [])
          .filter((t) => {
            if (t.dog_id !== dogId) return false;
            if (ruleId && t.rule_id === ruleId) return true;
            return !ruleId && normTitle && String(t.title || '').trim().toLowerCase() === normTitle;
          })
          .sort((a, b) =>
            String(a.triggered_at || a.created_at || '').localeCompare(String(b.triggered_at || b.created_at || ''))
          );

        if (matching.length === 0) return null;

        let streak = 0;
        for (let i = matching.length - 1; i >= 0; i -= 1) {
          const st = matching[i].status;
          if (st === 'validated') streak += 1;
          else if (st === 'submitted' || st === 'active') continue;
          else break;
        }

        const rows = matching.slice(-daysCount).reverse();

        return (
          <div className="flex items-center justify-between gap-2 pt-1.5">
            <div className="flex items-center gap-1 flex-wrap" aria-label="Historique des ordres surprises">
              {rows.map((r) => {
                const isOk = r.status === 'validated';
                const isPendingVal = r.status === 'submitted';
                const isExpired = r.status === 'expired' || (r.status === 'active' && r.expires_at && new Date(r.expires_at).getTime() <= nowMs);
                const isFail = r.status === 'refused' || isExpired;
                const labelDate = String(r.triggered_at || r.created_at || '').slice(0, 10);
                return (
                  <span
                    key={r.id}
                    title={`${labelDate} : ${isOk ? 'Validée' : isPendingVal ? 'En attente de validation' : isFail ? 'Expirée / Refusée' : 'En cours'}`}
                    className={`inline-flex items-center justify-center ${isOk ? 'text-emerald-400' : isPendingVal ? 'text-amber-300' : isFail ? 'text-rose-400' : 'text-white'}`}
                  >
                    {isOk ? (
                      <Icons.CheckCircle className="w-3.5 h-3.5" />
                    ) : isPendingVal ? (
                      <Icons.HelpCircle className="w-3.5 h-3.5" />
                    ) : isFail ? (
                      <Icons.XCircle className="w-3.5 h-3.5" />
                    ) : (
                      <Icons.AlertCircle className="w-3.5 h-3.5" />
                    )}
                  </span>
                );
              })}
            </div>
            {streak > 0 && <span className="text-[10px] font-bold text-[#e7c86b] tabular-nums shrink-0">{streak} j</span>}
          </div>
        );
      };

      const visibleRandomTasks = useMemo(() => {
        const scoped = isGoddess
          ? randomTaskInstances
          : randomTaskInstances.filter((inst) => inst.dog_id === currentUser?.id);

        const groups = new Map();
        for (const inst of scoped) {
          if (!inst || !inst.rule_id) continue;
          const key = `${inst.dog_id || ''}::${inst.rule_id}`;
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(inst);
        }

        return Array.from(groups.values()).map((list) => {
          const needsAction = list.filter((i) =>
            !i.consequence_handled_at && (
              i.status === 'submitted' ||
              (i.status === 'expired' && !resolvedTaskIds.includes(`rnd_${i.id}`)) ||
              i.status === 'active'
            )
          );

          let picked;
          let pendingCount = 0;

          if (isGoddess) {
            const goddessNeedsAction = list.filter((i) =>
              !i.consequence_handled_at && (
                i.status === 'submitted' ||
                (i.status === 'expired' && !resolvedTaskIds.includes(`rnd_${i.id}`))
              )
            );
            pendingCount = goddessNeedsAction.length;
            if (goddessNeedsAction.length > 0) {
              picked = [...goddessNeedsAction].sort((a, b) =>
                String(a.triggered_at || a.created_at || '').localeCompare(String(b.triggered_at || b.created_at || ''))
              )[0];
            }
          } else if (needsAction.length > 0) {
            picked = [...needsAction].sort((a, b) =>
              String(a.triggered_at || a.created_at || '').localeCompare(String(b.triggered_at || b.created_at || ''))
            )[0];
          }

          if (!picked) {
            picked = [...list].sort((a, b) =>
              String(b.triggered_at || b.created_at || '').localeCompare(String(a.triggered_at || a.created_at || ''))
            )[0];
          }

          return { inst: picked, pendingCount };
        });
      }, [randomTaskInstances, isGoddess, currentUser?.id, resolvedTaskIds]);

      useEffect(() => {
        if (activeRandomInstancesForDog.length === 0 && pendingRandomForGoddess.length === 0) return;
        const id = setInterval(() => setNowMs(Date.now()), 1000);
        return () => clearInterval(id);
      }, [activeRandomInstancesForDog.length, pendingRandomForGoddess.length]);

      useEffect(() => {
        if (!currentUser?.id || !sb) return;
        const id = setInterval(() => {
          if (!document.hidden) evaluateRandomTasks();
        }, 60000);
        return () => clearInterval(id);
      }, [currentUser?.id, randomTaskRules, randomTaskInstances]);

  return { handleCreateRandomTaskRule, evaluateRandomTasks, handleSubmitRandomTask, handleOpenRandomProof, openRandomPenaltyModal, handleValidateRandomInstance, activeRandomInstancesForDog, pendingRandomForGoddess, renderRandomHabitIconsStreak, visibleRandomTasks };
}
window.useAppRandomTasks = useAppRandomTasks;
