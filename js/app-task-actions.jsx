// Actions des tâches régulières, preuves et conséquences.
function createAppTaskActions(context) {
  const { myDogs, showToast, createRequestId, enqueueOfflineAction, callRpcFast, isNetworkOrOfflineError, flushOfflineQueue, setMyDogs, notify, newTask, allDogsSelected, todayIso, goddessId, sb, formatFrequency, setNewTask, loadAllData, penaltyModal, penaltyBusy, setPenaltyBusy, wheels, markTaskDecisionResolved, setPenaltyModal, removeProofIfUnused, taskInstances, randomTaskInstances, flashTaskVerdict, selectWheel, setWheelTargetDogId, setActiveTab, newPresetLabel, runSb, setNewPresetLabel, draftProofs, canDogSubmitTask, clearProofDraft, setTaskErrorMap, setTaskBusyMap, currentUser, getSignedProofUrl, setTaskInstances, navigator } = context;

      // Déduction de points avec prise en charge de la file hors ligne.
      const handleDeductPoints = async (dogId, amountRaw, reasonText = '') => {
        const pts = Math.floor(Number(amountRaw));
        const dog = myDogs.find((d) => d.id === dogId);
        if (!dog || !pts || pts <= 0) return showToast('Montant invalide.');
        const cleanReason = reasonText.trim() || 'Sanction';
        const payload = {
          p_request_id: createRequestId(),
          p_dog_id: dogId,
          p_points: pts,
          p_reason: cleanReason,
        };
        const fallbackMessage = `La Déesse vous a retiré ${pts} points (${cleanReason}). Solde : ${Math.max(0, (dog.points || 0) - pts)} pts.`;

        if (!navigator.onLine) {
          enqueueOfflineAction({ type: 'deduct_points', payload, meta: { dogId, message: fallbackMessage } });
          return;
        }
        const { data, error } = await callRpcFast('deduct_dog_points_once', payload, 3500);
        if (error) {
          if (isNetworkOrOfflineError(error)) {
            enqueueOfflineAction({ type: 'deduct_points', payload, meta: { dogId, message: fallbackMessage } });
            showToast('Sanction en attente de confirmation réseau ; elle sera rejouée avec une clé anti-doublon.', 6000);
            if (navigator.onLine) flushOfflineQueue();
            return;
          }
          return showToast('Erreur : ' + error.message);
        }
        const newBalance = data?.new_balance ?? Math.max(0, (dog.points || 0) - pts);
        setMyDogs((prev) => prev.map((d) => (d.id === dogId ? { ...d, points: newBalance } : d)));
        showToast(`-${pts} pts retirés à ${dog.username}.`);
        notify(dogId, `La Déesse vous a retiré ${pts} points (${cleanReason}). Solde : ${newBalance} pts.`, 'points').catch((e) => console.warn('NOTIFY_DEDUCT_ERR:', e));
      };

      // Création d'une règle de tâche et de son occurrence du jour.
      const handleCreateTask = async (e) => {
        e.preventDefault();
        if (newTask.frequency === 'weekly' && newTask.daysOfWeek.length === 0) return showToast('Choisissez au moins un jour.');
        if (myDogs.length === 0) return showToast('Aucun chien associé.');
        if (!allDogsSelected && newTask.assignedDogIds.length === 0) return showToast('Sélectionnez au moins un chien ou cliquez sur « Tous ».');

        const today = todayIso();
        const targets = allDogsSelected ? myDogs : myDogs.filter((d) => newTask.assignedDogIds.includes(d.id));
        const selectedIds = targets.map((d) => d.id);
        const assignedId = allDogsSelected ? null : (targets.length === 1 ? targets[0].id : null);

        const basePayload = {
          goddess_id: goddessId, title: newTask.title, description: newTask.description,
          deadline_time: newTask.deadlineTime, points_reward: Number(newTask.pointsReward) || 10,
          assigned_dog_id: assignedId, frequency: newTask.frequency, days_of_week: newTask.daysOfWeek,
          interval_days: Math.max(1, Number(newTask.intervalDays) || 2),
          day_of_month: Math.min(28, Math.max(1, Number(newTask.dayOfMonth) || 1)),
          start_date: today, is_active: true
        };

        let { data: createdTpl, error } = await sb.from('task_templates').insert({ ...basePayload, assigned_dog_ids: allDogsSelected ? null : selectedIds }).select().single();
        if (error && /assigned_dog_ids/i.test(error.message)) {
          const fallback = await sb.from('task_templates').insert(basePayload).select().single();
          createdTpl = fallback.data; error = fallback.error;
        }
        if (error) return showToast('Erreur création tâche : ' + error.message);

        if (createdTpl) {
          const todayObj = new Date(today + 'T12:00:00');
          const createToday = basePayload.frequency === 'once' || basePayload.frequency === 'daily' || basePayload.frequency === 'interval' ||
            (basePayload.frequency === 'weekly' && basePayload.days_of_week.includes(todayObj.getDay())) ||
            (basePayload.frequency === 'monthly' && todayObj.getDate() === basePayload.day_of_month);
          if (createToday && targets.length > 0) {
            const { error: instErr } = await sb.from('task_instances').insert(targets.map((d) => ({
              template_id: createdTpl.id, goddess_id: goddessId, dog_id: d.id,
              title_snapshot: createdTpl.title, description_snapshot: createdTpl.description,
              points_snapshot: createdTpl.points_reward, frequency_snapshot: formatFrequency(createdTpl),
              date_label: today, deadline_time: createdTpl.deadline_time, status: 'pending', is_overdue: false
            })));
            if (instErr) showToast('Tâche créée mais occurrence bloquée : ' + instErr.message);
          }
        }
        setNewTask({ title: '', description: '', deadlineTime: '18:00', pointsReward: 25, assignedDogIds: [], frequency: 'daily', daysOfWeek: [1, 3, 5], intervalDays: 3, dayOfMonth: 18 });
        showToast('Tâche créée !');
        loadAllData(false);
      };

      const openPenaltyModal = (inst, kind) => {
        setPenaltyModal({ inst, kind, reasonLabel: kind === 'reject' ? 'Validation refusée' : `Tâche non réalisée à temps (${inst.date_label})`, showPresetInput: false, presetText: '' });
      };

      // Enregistre le choix de conséquence et prépare l'action suivante.
      const executePenaltyChoice = async (choice, customPresetText = '') => {
        if (!penaltyModal || penaltyBusy) return;
        setPenaltyBusy(true);
        try {
          const { inst, kind, reasonLabel } = penaltyModal;
          const reasonFull = `${reasonLabel} : ${inst.title_snapshot}`;
          const isRandom = Boolean(inst.isRandom);
          const nextStatus = isRandom
            ? (kind === 'reject' ? 'refused' : 'expired')
            : (kind === 'reject' ? 'rejected' : 'missed');
          const cleanPreset = (customPresetText || '').trim();
          if (!['none', 'preset', 'wheel'].includes(choice)) {
            return showToast('Choix de conséquence invalide.');
          }
          if (choice === 'preset' && !cleanPreset) {
            return showToast('Saisissez ou sélectionnez une punition prédéfinie.');
          }

          const defWheel = choice === 'wheel'
            ? (wheels.find((w) => w.is_default) || wheels[0])
            : null;
          const { data, error } = await sb.rpc('resolve_task_consequence', {
            p_instance_kind: isRandom ? 'random' : 'task',
            p_instance_id: inst.id,
            p_outcome: nextStatus,
            p_choice: choice,
            p_reason: reasonFull,
            p_preset_text: choice === 'preset' ? cleanPreset : null,
            p_wheel_id: defWheel?.id || null,
            p_date_label: todayIso(),
          });
          if (error) {
            showToast('Erreur enregistrement de la décision : ' + error.message);
            return;
          }
          if (!data?.ok) {
            showToast('La base n’a pas confirmé la décision.');
            return;
          }

          if (data.already_handled) {
            markTaskDecisionResolved(isRandom ? `rnd_${inst.id}` : inst.id);
            setPenaltyModal(null);
            const previousChoice = data.choice === 'punishment' ? 'preset' : data.choice;
            showToast(
              previousChoice === choice
                ? 'Cette décision était déjà enregistrée.'
                : 'Une décision est déjà enregistrée pour cette tâche.'
            );
            await loadAllData(false);
            return;
          }

          if (data.proof_path) {
            await removeProofIfUnused(
              sb,
              data.proof_path,
              inst.id,
              isRandom ? 'random' : 'task',
              taskInstances,
              randomTaskInstances
            );
          }
          markTaskDecisionResolved(isRandom ? `rnd_${inst.id}` : inst.id);
          flashTaskVerdict(isRandom ? `rnd_${inst.id}` : inst.id, nextStatus, 1800, inst.title_snapshot || inst.title);

          if (choice === 'none') {
            await sb.from('notifications').update({ is_read: true }).eq('target_user_id', goddessId).eq('is_read', false).ilike('message', `%${inst.title_snapshot}%`);
            notify(inst.dog_id, `${reasonFull} — la Déesse a choisi de ne rien faire.`, 'punishment', `pen-none-${inst.id}`).catch((e) => console.warn('NOTIFY_PEN_ERR:', e));
            showToast('Choix enregistré : aucune punition.');
            setPenaltyModal(null);
            loadAllData(false);
            return;
          }
          if (choice === 'preset') {
            notify(inst.dog_id, `${reasonFull} — la Déesse a choisi une punition prédéfinie : ${cleanPreset}.`, 'punishment', `pen-pre-${inst.id}`).catch((e) => console.warn('NOTIFY_PEN_ERR:', e));
            setPenaltyModal(null);
            showToast('Punition prédéfinie envoyée au chien.');
            loadAllData(false);
            return;
          }
          notify(inst.dog_id, `${reasonFull} — la Déesse a choisi de tourner la roue. Résultat à venir.`, 'punishment', `pen-wheel-${inst.id}`).catch((e) => console.warn('NOTIFY_PEN_ERR:', e));
          if (defWheel) selectWheel(defWheel.id);
          setWheelTargetDogId(inst.dog_id);
          setPenaltyModal(null);
          setActiveTab('wheel');
          showToast('Roue prête : lancez le tirage pour notifier le résultat.');
          loadAllData(false);
        } finally {
          setPenaltyBusy(false);
        }
      };

      const handleAddPreset = async (e) => {
        e.preventDefault();
        const label = newPresetLabel.trim();
        if (!label) return;
        const ok = await runSb(sb.from('punishment_presets').insert({ goddess_id: goddessId, label }), 'Modèle ajouté.');
        if (ok) { setNewPresetLabel(''); loadAllData(false); }
      };

      // Téléverse la preuve préparée par le chien.
      const handleSendDraftProof = async (inst) => {
        const draft = draftProofs[inst.id];
        if (!draft?.blob) return;
        if (!canDogSubmitTask(inst)) {
          clearProofDraft(inst.id);
          return setTaskErrorMap((p) => ({
            ...p,
            [inst.id]:
              inst?.status === 'submitted'
                ? 'En attente de validation.'
                : 'Tâche expirée ou hors délai : remplissage impossible.',
          }));
        }
        setTaskErrorMap((p) => ({ ...p, [inst.id]: '' }));
        setTaskBusyMap((p) => ({ ...p, [inst.id]: 'uploading' }));
        try {
          const path = `${currentUser.id}/${inst.id}_${Date.now()}.jpg`;
          const { error: upErr } = await sb.storage.from('proofs').upload(path, draft.blob, { contentType: 'image/jpeg' });
          if (upErr) { setTaskErrorMap((p) => ({ ...p, [inst.id]: 'Erreur upload : ' + upErr.message })); return; }
          const { error: updErr } = await sb.from('task_instances').update({ status: 'submitted', proof_path: path, is_overdue: false }).eq('id', inst.id);
          if (updErr) { setTaskErrorMap((p) => ({ ...p, [inst.id]: 'Erreur : ' + updErr.message })); return; }

          const signedUrl = await getSignedProofUrl(path);
          clearProofDraft(inst.id);
          setTaskInstances((prev) => prev.map((t) => (t.id === inst.id ? { ...t, status: 'submitted', proof_path: path, is_overdue: false, signedUrl } : t)));
          showToast('Preuve envoyée.');
          notify(goddessId, `${currentUser.username} a envoyé une preuve photo pour "${inst.title_snapshot}" à valider.`, 'task', `proof-${inst.id}`).catch((e) => console.warn('NOTIFY_UPLOAD_ERR:', e));
        } finally {
          setTaskBusyMap((p) => { const n = { ...p }; delete n[inst.id]; return n; });
        }
      };

      // Utilitaires de preuves chargés depuis ./js/proofs.js

      const handleValidateTaskProof = async (inst) => {
        setTaskErrorMap((p) => ({ ...p, [inst.id]: '' }));
        setTaskBusyMap((p) => ({ ...p, [inst.id]: 'validating' }));
        try {
          const payload = { p_task_id: inst.id, p_decision: 'validated' };
          const meta = { dogId: inst.dog_id, message: `Tâche validée ! +${inst.points_snapshot} pts reçus.` };

          if (!navigator.onLine) {
            enqueueOfflineAction({ type: 'validate_task', payload, meta });
            return;
          }
          const { data, error } = await callRpcFast('validate_task_proof', payload, 3500);
          if (error) {
            if (isNetworkOrOfflineError(error)) {
              enqueueOfflineAction({ type: 'validate_task', payload, meta });
              return;
            }
            setTaskErrorMap((p) => ({ ...p, [inst.id]: 'Erreur : ' + error.message }));
            return;
          }
          if (!data?.already_done && inst.proof_path) {
            await removeProofIfUnused(sb, inst.proof_path, inst.id, 'task', taskInstances, randomTaskInstances);
          }
          setTaskInstances((prev) => prev.map((t) => (t.id === inst.id ? { ...t, status: 'validated', proof_path: null, signedUrl: null } : t)));
          flashTaskVerdict(inst.id, 'validated', 1800, inst.title_snapshot);
          if (data?.already_done) {
            showToast('Preuve déjà validée.');
          } else {
            if (typeof window.haptic === 'function') window.haptic('success');
            const pts = Number(inst.points_snapshot) || 0;
            setMyDogs((prev) => prev.map((d) => (d.id === inst.dog_id ? { ...d, points: (d.points || 0) + pts } : d)));
            showToast(`Tâche validée (+${pts} pts).`);
            notify(inst.dog_id, meta.message, 'task', `val-${inst.id}`).catch((e) => console.warn('NOTIFY_VALIDATE_ERR:', e));
          }
        } finally {
          setTaskBusyMap((p) => { const n = { ...p }; delete n[inst.id]; return n; });
        }
      };

  return { handleDeductPoints, handleCreateTask, openPenaltyModal, executePenaltyChoice, handleAddPreset, handleSendDraftProof, handleValidateTaskProof };
}
window.createAppTaskActions = createAppTaskActions;
