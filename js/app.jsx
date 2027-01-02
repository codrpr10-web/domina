    // ==================== HELPERS GLOBAUX ====================
    const ReactGlobal = window.React;
    const ReactDOMGlobal = window.ReactDOM;
    const { useEffect, useMemo, useRef } = ReactGlobal;

    // Utilitaires globaux chargés depuis ./js/utils.js

    // ==================== COMPOSANT APP ====================
    function App() {
      const {
        loading,
        setLoading,
        refreshing,
        setRefreshing,
        authBusy,
        setAuthBusy,
        currentUser,
        setCurrentUser,
        linkedGoddess,
        setLinkedGoddess,
        myDogs,
        setMyDogs,
        paymentLinks,
        setPaymentLinks,
        wishlist,
        setWishlist,
        taskTemplates,
        setTaskTemplates,
        taskInstances,
        setTaskInstances,
        randomTaskRules,
        setRandomTaskRules,
        randomTaskInstances,
        setRandomTaskInstances,
        randomRuleForm,
        setRandomRuleForm,
        randomProofUploading,
        setRandomProofUploading,
        busyRandomActionId,
        setBusyRandomActionId,
        evaluatingRandom,
        setEvaluatingRandom,
        creatingRandomRule,
        setCreatingRandomRule,
        penaltyBusy,
        setPenaltyBusy,
        nowMs,
        setNowMs,
        historyOpen,
        setHistoryOpen,
        draftProofs,
        setDraftProofs,
        taskBusyMap,
        setTaskBusyMap,
        taskErrorMap,
        setTaskErrorMap,
        recentTaskVerdicts,
        setRecentTaskVerdicts,
        resolvedTaskIds,
        setResolvedTaskIds,
        offlineQueue,
        setOfflineQueue,
        isFlushingQueue,
        setIsFlushingQueue,
        rewards,
        setRewards,
        redemptions,
        setRedemptions,
        wheels,
        setWheels,
        punishmentPresets,
        setPunishmentPresets,
        newPresetLabel,
        setNewPresetLabel,
        pendingSpins,
        setPendingSpins,
        punishmentLogs,
        setPunishmentLogs,
        importantDates,
        setImportantDates,
        payments,
        setPayments,
        csvDogFilter,
        setCsvDogFilter,
        csvFromDate,
        setCsvFromDate,
        csvToDate,
        setCsvToDate,
        sanctionDogFilter,
        setSanctionDogFilter,
        sanctionPeriod,
        setSanctionPeriod,
        journalPeriod,
        setJournalPeriod,
        journalModalOpen,
        setJournalModalOpen,
        taskDogFilter,
        setTaskDogFilter,
        taskStatusFilter,
        setTaskStatusFilter,
        priorityTypeFilter,
        setPriorityTypeFilter,
        priorityDogFilter,
        setPriorityDogFilter,
        dogToRemove,
        setDogToRemove,
        removingDog,
        setRemovingDog,
        unlinkError,
        setUnlinkError,
        notifications,
        setNotifications,
        isArchivingNotifs,
        setIsArchivingNotifs,
        pushEnabled,
        setPushEnabled,
        pushBusy,
        setPushBusy,
        activeTab,
        setActiveTab,
        goddessSubTab,
        setGoddessSubTab,
        toast,
        setToast,
        notifOpen,
        setNotifOpen,
        notifSettingsOpen,
        setNotifSettingsOpen,
        notifPrefs,
        setNotifPrefs,
        authTab,
        setAuthTab,
        authError,
        setAuthError,
        authSuccess,
        setAuthSuccess,
        showPassword,
        setShowPassword,
        loginEmail,
        setLoginEmail,
        loginPassword,
        setLoginPassword,
        regEmail,
        setRegEmail,
        regUsername,
        setRegUsername,
        regPassword,
        setRegPassword,
        regRole,
        setRegRole,
        inviteInput,
        setInviteInput,
        newLink,
        setNewLink,
        newWish,
        setNewWish,
        newTask,
        setNewTask,
        penaltyModal,
        setPenaltyModal,
        lightboxUrl,
        setLightboxUrl,
        newReward,
        setNewReward,
        newDate,
        setNewDate,
        newPayment,
        setNewPayment,
        pointsAdjust,
        setPointsAdjust,
        selectedWheelId,
        setSelectedWheelId,
        wheelTargetDogId,
        setWheelTargetDogId,
        newWheelName,
        setNewWheelName,
        newSegment,
        setNewSegment,
        authBusyRef,
        recentVerdictTimersRef,
        flushingQueueRef,
        selectedWheelIdRef,
        syncLock,
        loadInFlightRef,
        loadQueuedRef,
        pendingDeepLinkRef,
        signedUrlCacheRef,
        toggleHistory,
        flashTaskVerdict
      } = window.useAppState();

      // Helpers communs aux formulaires et aux actions hors ligne.
      const setAuthBusyState = (val) => {
        authBusyRef.current = val;
        setAuthBusy(val);
      };

      const markTaskDecisionResolved = (taskId) => {
        if (!taskId) return;
        setResolvedTaskIds((prev) => {
          if (prev.includes(taskId)) return prev;
          const next = [...prev.slice(-299), taskId];
          try { localStorage.setItem('regence_resolved_missed_v1', JSON.stringify(next)); } catch (_) {}
          return next;
        });
      };

      const enqueueOfflineAction = (action) => {
        const item = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: new Date().toISOString(),
          ...action,
        };
        const next = [...loadOfflineQueue(), item];
        saveOfflineQueue(next);
        setOfflineQueue(next);
        showToast('Hors ligne : action mise en file (à renvoyer).', 2600);
      };

      const selectWheel = (id) => { selectedWheelIdRef.current = id; setSelectedWheelId(id); };
      const toastTimerRef = useRef(null);
      const showToast = (msg, durationMs = 3200) => {
        setToast(msg);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToast(null), durationMs);
      };
      const copyInviteCode = () => {
        if (!currentUser?.invite_code) return;
        navigator.clipboard?.writeText(currentUser.invite_code);
        showToast('Code d’invitation copié !');
      };
      const runSb = async (promise, successMsg) => {
        const { error } = await promise;
        if (error) { showToast('Erreur : ' + error.message); return false; }
        if (successMsg) showToast(successMsg);
        return true;
      };

      const isGoddess = currentUser?.role === 'goddess';
      const goddessId = isGoddess ? currentUser?.id : currentUser?.linked_goddess_id;
      const safeAddedBy = isGoddess ? 'goddess' : 'dog';

      // Calcul de l'impact estimé avant confirmation d'une sanction.
      const penaltyImpact = useMemo(() => {
        if (!penaltyModal?.inst) return null;
        const inst = penaltyModal.inst;
        const dog = myDogs.find((d) => d.id === inst.dog_id);
        const currentPoints = Number(dog?.points) || 0;

        const remainingPendingDays = inst.isRandom ? 0 : taskInstances.filter((t) =>
          t.id !== inst.id &&
          t.dog_id === inst.dog_id &&
          t.template_id === inst.template_id &&
          t.status === 'pending'
        ).length;

        const rawPreset = String(penaltyModal.presetText || '');
        const matchPts = rawPreset.match(/(?:^|\s|-)(\d+)\s*(?:pts?|points?)?(?:\s|$)/i);
        const estimatedDeduct = penaltyModal.showPresetInput && matchPts ? Number(matchPts[1]) : 0;
        const remainingPoints = Math.max(0, currentPoints - estimatedDeduct);

        return {
          dogName: dog?.username || 'Chien',
          currentPoints,
          estimatedDeduct,
          remainingPoints,
          remainingPendingDays,
          isRandom: Boolean(inst.isRandom),
        };
      }, [penaltyModal, myDogs, taskInstances]);

      // Preuves photo : URL signée, aperçu et nettoyage des brouillons.
      const getSignedProofUrl = async (proofPath) => {
        if (!proofPath || !sb) return null;
        const cache = signedUrlCacheRef.current;
        const nowMsVal = Date.now();
        const cached = cache.get(proofPath);
        if (cached && cached.expiresAt > nowMsVal) return cached.url;
        const { data: signed } = await sb.storage.from('proofs').createSignedUrl(proofPath, 3600);
        const url = signed?.signedUrl || null;
        if (url) cache.set(proofPath, { url, expiresAt: nowMsVal + 50 * 60 * 1000 });
        return url;
      };

      const openProofLightbox = async (inst) => {
        if (inst?.signedUrl) {
          setLightboxUrl(inst.signedUrl);
          return;
        }
        if (!inst?.proof_path) return;
        showToast('Chargement de la preuve...', 1400);
        const url = await getSignedProofUrl(inst.proof_path);
        if (url) {
          setTaskInstances((prev) => prev.map((t) => (t.id === inst.id ? { ...t, signedUrl: url } : t)));
          setLightboxUrl(url);
        } else {
          showToast('Impossible de charger la preuve.');
        }
      };

      const prepareProofDraft = async (inst, file, inputEl) => {
        if (!file) return;
        if (!canDogSubmitTask(inst)) {
          if (inputEl) inputEl.value = '';
          return setTaskErrorMap((p) => ({
            ...p,
            [inst.id]:
              inst?.status === 'submitted'
                ? 'En attente de validation.'
                : 'Tâche expirée ou hors délai : remplissage impossible.',
          }));
        }
        setTaskErrorMap((p) => ({ ...p, [inst.id]: '' }));
        const blob = await compressImageToBlob(file, 800);
        if (inputEl) inputEl.value = '';
        const previewUrl = URL.createObjectURL(blob);
        const sizeKb = Math.max(1, Math.round((blob.size || 0) / 1024));
        setDraftProofs((prev) => {
          if (prev[inst.id]?.previewUrl) URL.revokeObjectURL(prev[inst.id].previewUrl);
          return { ...prev, [inst.id]: { blob, previewUrl, sizeKb } };
        });
      };

      const clearProofDraft = (taskId) => {
        setDraftProofs((prev) => {
          if (prev[taskId]?.previewUrl) URL.revokeObjectURL(prev[taskId].previewUrl);
          const next = { ...prev };
          delete next[taskId];
          return next;
        });
      };

      // Navigation et prise en charge des liens profonds.
      const normalizeTabForRole = (tab, role) => {
        if (!tab || !VALID_TABS.has(tab)) return null;
        if (role === 'goddess' && tab === 'payments') return 'accounting';
        if (role === 'dog' && tab === 'accounting') return 'payments';
        return tab;
      };

      const applyDeepLink = ({ tab, subtab, filter } = {}, roleOverride = null) => {
        const role = roleOverride || currentUser?.role || null;
        if (!role && (tab || subtab || filter)) {
          pendingDeepLinkRef.current = { tab, subtab, filter };
        }
        if (tab && VALID_TABS.has(tab)) {
          const safeTab = role ? normalizeTabForRole(tab, role) : tab;
          if (safeTab) setActiveTab(safeTab);
        }
        if (subtab && VALID_SUBTABS.has(subtab)) {
          setGoddessSubTab(subtab);
        }
        if (filter && ['all', 'todo', 'submitted', 'missed', 'validated'].includes(filter)) {
          setTaskStatusFilter(filter);
        }
      };

      useEffect(() => {
        if (!currentUser?.role) return;
        if (pendingDeepLinkRef.current) {
          const dl = pendingDeepLinkRef.current;
          pendingDeepLinkRef.current = null;
          applyDeepLink(dl, currentUser.role);
          return;
        }
        if (currentUser.role === 'goddess' && activeTab === 'payments') {
          setActiveTab('accounting');
        } else if (currentUser.role === 'dog' && activeTab === 'accounting') {
          setActiveTab('payments');
        }
      }, [currentUser?.role, activeTab]);

      useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const tab = params.get('tab');
        const subtab = params.get('subtab');
        const filter = params.get('filter');
        if (tab || subtab || filter) {
          applyDeepLink({ tab, subtab, filter });
          window.history.replaceState({}, document.title, window.location.pathname);
        }

        const onSwMessage = (event) => {
          if (event?.data?.type === 'DEEP_LINK') {
            const dl = event.data.payload || event.data;
            applyDeepLink({
              tab: dl.tab,
              subtab: dl.subtab,
              filter: dl.filter,
            });
          }
        };

        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.addEventListener('message', onSwMessage);
        }
        return () => {
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.removeEventListener('message', onSwMessage);
          }
        };
      }, []);

      // Sélection des chiens associés aux règles de tâches.
      const allDogIds = useMemo(() => myDogs.map((d) => d.id), [myDogs]);
      const allDogsSelected = allDogIds.length > 0 && allDogIds.every((id) => newTask.assignedDogIds.includes(id));

      const toggleSelectAllDogs = () => {
        setNewTask((prev) => ({
          ...prev,
          assignedDogIds: allDogsSelected ? [] : [...allDogIds],
        }));
      };

      const toggleDogSelection = (dogId) => {
        setNewTask((prev) => {
          const exists = prev.assignedDogIds.includes(dogId);
          return {
            ...prev,
            assignedDogIds: exists
              ? prev.assignedDogIds.filter((id) => id !== dogId)
              : [...prev.assignedDogIds, dogId],
          };
        });
      };

      // Nettoyage des notifications après suppression d'une règle de tâche.
      const cleanupOrphanNotificationsForTemplate = async (tpl, instancesToDelete = []) => {
        if (!sb || !tpl?.title) return;
        const targetIds = Array.from(new Set([
          goddessId,
          tpl.assigned_dog_id,
          ...(tpl.assigned_dog_ids || []),
          ...instancesToDelete.map((i) => i.dog_id),
          ...myDogs.map((d) => d.id),
        ].filter(Boolean)));
        if (targetIds.length === 0) return;

        const { error } = await sb
          .from('notifications')
          .update({ is_read: true })
          .in('target_user_id', targetIds)
          .ilike('message', `%${tpl.title}%`);

        if (error) console.warn('CLEANUP_ORPHAN_NOTIFS_ERR:', error.message);
        setNotifications((prev) =>
          prev.map((n) =>
            String(n.message || '').toLowerCase().includes(String(tpl.title).toLowerCase())
              ? { ...n, is_read: true, _orphaned: true }
              : n
          )
        );
      };

      const handleDeleteTaskTemplate = async (tpl) => {
        if (!window.confirm('Supprimer cette règle de tâche et les tâches associées chez le chien ?')) return;
        const removedInstances = taskInstances.filter((inst) => inst.template_id === tpl.id);

        const { error: instErr } = await sb.from('task_instances').delete().eq('template_id', tpl.id);
        if (instErr) return showToast('Erreur suppression occurrences : ' + instErr.message);

        const { error: tplErr } = await sb.from('task_templates').delete().eq('id', tpl.id);
        if (tplErr) return showToast('Erreur suppression règle : ' + tplErr.message);

        await cleanupOrphanNotificationsForTemplate(tpl, removedInstances);

        setTaskInstances((prev) => prev.filter((inst) => inst.template_id !== tpl.id));
        setTaskTemplates((prev) => prev.filter((t) => t.id !== tpl.id));

        showToast('Règle, tâches et alertes liées nettoyées.');
        loadAllData(false);
      };

      // Gestion des associations de profils.
      const openRemoveDogModal = (dog) => { setUnlinkError(''); setDogToRemove(dog); };
      const closeRemoveDogModal = () => { if (removingDog) return; setUnlinkError(''); setDogToRemove(null); };

      useEffect(() => {
        if (!dogToRemove) return;
        const onKeyDown = (e) => {
          if (e.key === 'Escape' && !removingDog) { setUnlinkError(''); setDogToRemove(null); }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
      }, [dogToRemove, removingDog]);

      // Services de notification partagés par les modules de l'application.
      const { syncNotifPrefsToSw, getDeepLinkMeta, isDuplicateNotify, sendPushToUser, notify } = window.createAppNotificationService({ currentUser, goddessId, sb, todayIso, navigator });

      // ==================== CHARGEMENT & SYNC ====================
      const { loadAllData, flushOfflineQueue, handleManualRefresh } = window.createAppDataSyncActions({
        sb, setLoading, setAuthError, setCurrentUser, setNotifPrefs, setMyDogs, setLinkedGoddess, setTaskInstances, setPayments, setNotifications, setPaymentLinks, setWishlist, setTaskTemplates, setRewards, setRedemptions, setPunishmentPresets, setRandomTaskRules, setRandomTaskInstances, setWheels, setPendingSpins, setPunishmentLogs, setImportantDates, setOfflineQueue, setIsFlushingQueue, setRefreshing, loadInFlightRef, loadQueuedRef, syncLock, signedUrlCacheRef, selectedWheelIdRef, selectWheel, flushingQueueRef, authBusyRef, syncNotifPrefsToSw, checkPushStatus: (...args) => checkPushStatus(...args), DEFAULT_NOTIF_PREFS, NOTIF_PREFS_KEY, loadBootCache, saveBootCache, todayIso, shouldGenerateOnDate, getTemplateTargetDogs, formatFrequency, notify, getSignedProofUrl, showToast, loadOfflineQueue, saveOfflineQueue, navigator
      });
      const { handleArchiveReadNotifications, handleNotificationClick, persistNotifPrefs, toggleNotifPref, checkPushStatus, handleEnablePush, handleMarkAllRead } = window.createAppNotificationActions({
        currentUser, sb, isArchivingNotifs, setIsArchivingNotifs, setNotifications, showToast, loadAllData, getDeepLinkMeta, applyDeepLink, setNotifOpen, DEFAULT_NOTIF_PREFS, NOTIF_PREFS_KEY, syncNotifPrefsToSw, setNotifPrefs, notifPrefs, runSb
      });
      const { handleRegister, handleLogin, handleLogout, handleLinkDog, handleConfirmUnlinkDog } = window.createAppAuthActions({
        sb, setAuthError, setAuthSuccess, regPassword, setAuthBusyState, regEmail, regUsername, regRole, setAuthTab, setRegEmail, setRegUsername, setRegPassword, loadAllData, showToast, loginEmail, loginPassword, setLoginEmail, setLoginPassword, setCurrentUser, setLoading, setPushEnabled, setNotifOpen, setNotifSettingsOpen, setJournalModalOpen, setActiveTab, inviteInput, setInviteInput, dogToRemove, isGoddess, removingDog, setRemovingDog, setUnlinkError, goddessId, currentUser, notify
      });
      const { handleDeductPoints, handleCreateTask, openPenaltyModal, executePenaltyChoice, handleAddPreset, handleSendDraftProof, handleValidateTaskProof } = window.createAppTaskActions({
        myDogs, showToast, createRequestId, enqueueOfflineAction, callRpcFast, isNetworkOrOfflineError, flushOfflineQueue, setMyDogs, notify, newTask, allDogsSelected, todayIso, goddessId, sb, formatFrequency, setNewTask, loadAllData, penaltyModal, penaltyBusy, setPenaltyBusy, wheels, markTaskDecisionResolved, setPenaltyModal, removeProofIfUnused, taskInstances, randomTaskInstances, flashTaskVerdict, selectWheel, setWheelTargetDogId, setActiveTab, newPresetLabel, runSb, setNewPresetLabel, draftProofs, canDogSubmitTask, clearProofDraft, setTaskErrorMap, setTaskBusyMap, currentUser, getSignedProofUrl, setTaskInstances, navigator
      });

      const { handleCreateRandomTaskRule, evaluateRandomTasks, handleSubmitRandomTask, handleOpenRandomProof, openRandomPenaltyModal, handleValidateRandomInstance, activeRandomInstancesForDog, pendingRandomForGoddess, renderRandomHabitIconsStreak, visibleRandomTasks } = window.useAppRandomTasks({
        currentUser, sb, creatingRandomRule, setCreatingRandomRule, randomRuleForm, myDogs, showToast, setRandomRuleForm, loadAllData, evaluatingRandom, setEvaluatingRandom, randomTaskInstances, isGoddess, goddessId, notify, randomTaskRules, randomProofUploading, setRandomProofUploading, compressImageToBlob, getSignedProofUrl, setLightboxUrl, setPenaltyModal, busyRandomActionId, setBusyRandomActionId, runSb, removeProofIfUnused, taskInstances, setRandomTaskInstances, flashTaskVerdict, setMyDogs, nowMs, resolvedTaskIds, Icons, setNowMs
      });
      // Initialisation de session, reconnexion et synchronisation temps réel.
      useEffect(() => {
        if (!sb) { setLoading(false); return; }
        let mounted = true;
        loadAllData(false, undefined, undefined, true);
        syncNotifPrefsToSw(notifPrefs);
        const onOnline = () => {
          if (!mounted) return;
          if (loadOfflineQueue().length > 0) flushOfflineQueue();
          loadAllData(false);
        };
        const onVisibility = () => {
          if (!document.hidden && mounted && navigator.onLine && loadOfflineQueue().length > 0) {
            flushOfflineQueue();
          }
        };
        window.addEventListener('online', onOnline);
        document.addEventListener('visibilitychange', onVisibility);
        const { data: { subscription } } = sb.auth.onAuthStateChange((event, session) => {
          if (!mounted) return;
          if (event === 'SIGNED_OUT') {
            signedUrlCacheRef.current.clear(); setCurrentUser(null); setPushEnabled(false); setNotifOpen(false); setNotifSettingsOpen(false); setJournalModalOpen(false); setActiveTab('home'); setLoading(false);
          } else if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session) {
            setCurrentUser((prev) => {
              if (event === 'TOKEN_REFRESHED' && prev?.id === session.user.id) return prev;
              return prev || { id: session.user.id, email: session.user.email };
            });
            setLoading(false);
            if (event === 'TOKEN_REFRESHED') return;
            if (!authBusyRef.current) {
              setTimeout(() => {
                if (!mounted) return;
                if (navigator.onLine && loadOfflineQueue().length > 0) flushOfflineQueue();
                loadAllData(false, session, undefined, true);
              }, 0);
            }
          }
        });
        const timer = setInterval(() => {
          if (!document.hidden && mounted) {
            if (navigator.onLine && loadOfflineQueue().length > 0) flushOfflineQueue();
            loadAllData(false);
          }
        }, 60000);
        return () => {
          mounted = false;
          window.removeEventListener('online', onOnline);
          document.removeEventListener('visibilitychange', onVisibility);
          subscription.unsubscribe();
          clearInterval(timer);
          if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        };
      }, []);

      useEffect(() => {
        if (!sb || !currentUser) return;
        const gId = currentUser.role === 'goddess' ? currentUser.id : currentUser.linked_goddess_id;
        if (!gId) return;

        let debounceTimer = null;
        const scheduleReload = () => {
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => loadAllData(false), 500);
        };

        const gTables = ['punishment_logs', 'pending_wheel_spins', 'reward_redemptions', 'payments', 'random_task_rules', 'random_task_instances'];
        const channels = gTables.map((tbl) =>
          sb
            .channel(`rt-${tbl}-${gId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: tbl, filter: `goddess_id=eq.${gId}` }, scheduleReload)
            .subscribe()
        );

        const taskInstancesChannel = sb
          .channel(`rt-task_instances-${gId}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'task_instances' }, (payload) => {
            const row = payload.new || payload.old;
            if (!row?.goddess_id || row.goddess_id === gId) {
              if (payload.eventType === 'DELETE' && payload.old?.id) {
                setTaskInstances((prev) => prev.filter((inst) => inst.id !== payload.old.id));
                return;
              }
              if (payload.eventType === 'UPDATE' && payload.new?.id) {
                setTaskInstances((prev) => prev.map((inst) => (inst.id === payload.new.id ? { ...inst, ...payload.new } : inst)));
                return;
              }
              scheduleReload();
            }
          })
          .subscribe();

        const notifChannel = sb
          .channel(`rt-notifications-${currentUser.id}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `target_user_id=eq.${currentUser.id}` }, scheduleReload)
          .subscribe();

        return () => {
          if (debounceTimer) clearTimeout(debounceTimer);
          channels.forEach((ch) => sb.removeChannel(ch));
          sb.removeChannel(taskInstancesChannel);
          sb.removeChannel(notifChannel);
        };
      }, [currentUser?.id, currentUser?.role, currentUser?.linked_goddess_id]);

      useEffect(() => {
        if (activeTab === 'wheel' && wheels.length > 0) {
          const defWheel = wheels.find((w) => w.is_default) || wheels[0];
          if (defWheel && pendingSpins.length === 0) selectWheel(defWheel.id);
        }
      }, [activeTab, wheels.length]);

      // Valeurs dérivées pour les sélecteurs des onglets.
      const effectivePointsDogId = myDogs.some((d) => d.id === pointsAdjust.dogId) ? pointsAdjust.dogId : (myDogs[0]?.id || '');
      const effectiveWheelDogId = myDogs.some((d) => d.id === wheelTargetDogId) ? wheelTargetDogId : (myDogs[0]?.id || '');
      const effectivePaymentDogId = newPayment.dogId === '__other__'
        ? '__other__'
        : (myDogs.some((d) => d.id === newPayment.dogId) ? newPayment.dogId : (myDogs[0]?.id || (isGoddess ? '__other__' : '')));
      const activeWheel = wheels.find((w) => w.id === selectedWheelId) || wheels.find((w) => w.is_default) || wheels[0];

      const scopedAllTasks = useMemo(
        () => (isGoddess ? taskInstances : taskInstances.filter((t) => t.dog_id === currentUser?.id)),
        [isGoddess, taskInstances, currentUser?.id]
      );

      const visibleTasks = useMemo(() => {
        return deduplicateTasksByTemplate(scopedAllTasks, taskTemplates, isGoddess, resolvedTaskIds);
      }, [scopedAllTasks, taskTemplates, isGoddess, resolvedTaskIds]);

      useEffect(() => {
        if (!currentUser || isGoddess || !notifPrefs.task || !sb) return;
        const checkUpcomingDeadlines = async () => {
          const now = Date.now();
          const threeHoursMs = 3 * 60 * 60 * 1000;
          let sentMap = {};
          try { sentMap = JSON.parse(localStorage.getItem(REMINDER_STORAGE_KEY) || '{}'); } catch (_) {}

          const dueSoon = visibleTasks.filter((inst) => {
            if (inst.status !== 'pending') return false;
            const dl = getDeadlineDateTime(inst);
            if (!dl) return false;
            const diff = dl.getTime() - now;
            return diff > 0 && diff <= threeHoursMs;
          });

          if (dueSoon.length === 0) return;
          let changed = false;
          for (const inst of dueSoon) {
            const deadlineHM = String(inst.deadline_time || '').trim().slice(0, 5);
            const key = `${inst.id}_${deadlineHM || inst.deadline_time}`;
            if (sentMap[key]) continue;
            const reminderMsg = `Rappel : "${inst.title_snapshot}" expire à ${deadlineHM || inst.deadline_time} (dans moins de 3 h).`;
            const today = todayIso();
            const alreadySentByServer = notifications.some(
              (n) =>
                n.type === 'task' &&
                n.message === reminderMsg &&
                (n.date_label === inst.date_label || n.date_label === today)
            );
            if (alreadySentByServer) {
              sentMap[key] = now;
              changed = true;
              continue;
            }
            sentMap[key] = now;
            changed = true;
            await notify(currentUser.id, reminderMsg, 'task', `rem-${key}`);
          }
          if (changed) {
            try { localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(sentMap)); } catch (_) {}
            loadAllData(false);
          }
        };

        checkUpcomingDeadlines();
        const id = setInterval(checkUpcomingDeadlines, 5 * 60 * 1000);
        return () => clearInterval(id);
      }, [currentUser?.id, isGoddess, notifPrefs.task, visibleTasks, notifications]);

      // Données d'affichage spécifiques aux listes de tâches.
      const { isMissedChoicePending, baseGoddessTasks, filteredGoddessTasks, historyGoddessTasks, activeDogTasks, historyDogTasks, renderTaskStatusIcon, renderHabitIconsStreak } = window.useAppTaskData({
        taskInstances, taskDogFilter, taskStatusFilter, scopedAllTasks, visibleTasks, resolvedTaskIds, isTaskPastDeadline, isTaskExpiredNextDay, isTaskOverdueInvalid, sortTasksNewestFirst, taskTemplates, nowMs, Icons
      });

      // Synthèses du journal, des paiements et de la file d'actions.
      const {
        visibleRedemptions,
        pendingRedemptions,
        historyRedemptions,
        visiblePunishments,
        visiblePayments,
        pendingPaymentsList,
        historyPaymentsList,
        activeNotifications,
        unreadNotificationsCount,
        readNotificationsCount,
        pendingPunishmentsToValidate,
        dogDonePunishmentsCount,
        pendingReviewsCount,
        pendingPaymentsCount,
        missedPendingDecisions,
        dogActionableTasks,
        dogPendingTasksCount,
        dogJournal,
        buildDogReceiptText,
        handleCopyDogReceipt,
        handleExportDogReceiptCsv,
        priorityQueue,
        filteredPriorityQueue,
        sanctionStats,
        sortedDates,
        accounting,
        externalContributors,
        filteredValidatedPayments,
        handleExportPaymentsCsv
      } = window.useAppDashboardData({
        isGoddess, redemptions, currentUser, punishmentLogs, payments, notifications, visibleTasks, resolvedTaskIds, taskInstances, journalPeriod, myDogs, linkedGoddess, todayIso, csvEscape, navigator, showToast, pendingRandomForGoddess, nowMs, isMissedChoicePending, isTaskPastDeadline, isTaskExpiredNextDay, priorityTypeFilter, priorityDogFilter, sanctionDogFilter, sanctionPeriod, importantDates, getOccurrenceInfo, csvDogFilter, csvFromDate, csvToDate, normalizeExternalKey
      });

      // Actions du calendrier et de la liste de souhaits.
      const handleCreateImportantDate = async (e) => {
        e.preventDefault();
        const payload = { goddess_id: goddessId, title: newDate.title.trim(), event_date: newDate.date, note: newDate.note.trim(), recurrence: newDate.recurrence || 'none' };
        let { error } = await sb.from('important_dates').insert(payload);
        if (error && /recurrence/i.test(error.message)) {
          const fallback = await sb.from('important_dates').insert({ goddess_id: goddessId, title: payload.title, event_date: payload.event_date, note: payload.note });
          error = fallback.error;
        }
        if (error) return showToast('Erreur : ' + error.message);
        showToast('Date ajoutée.');
        setNewDate({ title: '', date: '', note: '', recurrence: 'none' });
        loadAllData(false);
      };
      const handleUpdateDateRecurrence = async (dateItem, nextRecurrence) => {
        const { error } = await sb.from('important_dates').update({ recurrence: nextRecurrence }).eq('id', dateItem.id);
        if (error) return showToast('Erreur : ' + error.message);
        showToast('Récurrence mise à jour.');
        loadAllData(false);
      };
      const handleUpdateWishlistPriority = async (item, nextPriority) => {
        const { error } = await sb.from('wishlist_items').update({ priority: nextPriority }).eq('id', item.id);
        if (error) return showToast('Erreur : ' + error.message);
        showToast('Priorité mise à jour.');
        loadAllData(false);
      };
      const callRpcFast = (fnName, payload, timeoutMs = 3500) =>
        window.callRpcFastWithClient(sb, fnName, payload, timeoutMs);

      // Actions boutique et attribution des résultats de la roue.
      const handleBuyReward = async (r) => {
        if (!currentUser || !r) return;
        if ((currentUser.points || 0) < r.cost) return showToast('Points insuffisants !');
        const payload = { p_reward_id: r.id };
        const meta = { goddessId, message: `${currentUser.username} a acheté : ${r.title} (${r.cost} pts)` };

        if (!navigator.onLine) {
          enqueueOfflineAction({ type: 'redeem_reward', payload, meta });
          return;
        }
        const { error } = await callRpcFast('redeem_reward', payload, 3500);
        if (error) {
          if (isNetworkOrOfflineError(error)) {
            enqueueOfflineAction({ type: 'redeem_reward', payload, meta });
            return;
          }
          return showToast('Erreur : ' + error.message);
        }
        setCurrentUser((prev) => (prev ? { ...prev, points: Math.max(0, (prev.points || 0) - r.cost) } : prev));
        showToast('Récompense achetée ! La Déesse est notifiée.');
        notify(goddessId, meta.message, 'reward').catch((e) => console.warn('NOTIFY_REWARD_ERR:', e));
        loadAllData(false);
      };

      const handleGoddessWheelResult = async (resultLabel) => {
        const ps = pendingSpins.find((p) => p.dog_id === effectiveWheelDogId) || pendingSpins[0];
        const targetId = ps ? ps.dog_id : effectiveWheelDogId;
        if (!targetId) return showToast('Aucun chien ciblé.');
        const reasonText = ps ? ps.reason : 'Punition décidée par la Déesse';
        const ok = await runSb(sb.from('punishment_logs').insert({ goddess_id: goddessId, dog_id: targetId, wheel_name: activeWheel?.name || 'Roue', result: resultLabel, reason: reasonText, date_label: todayIso(), status: 'pending' }));
        if (!ok) return;
        if (ps) await sb.from('pending_wheel_spins').delete().eq('id', ps.id);
        showToast(`Punition "${resultLabel}" attribuée et notifiée !`);
        notify(targetId, `Tirage de roue terminé (${activeWheel?.name || 'Roue'}) : punition tombée — ${resultLabel}.`, 'punishment').catch((e) => console.warn('NOTIFY_WHEEL_ERR:', e));
        loadAllData(false);
      };
      const renderPriorityBadge = window.renderPriorityBadge;

      // Adaptateurs entre les données de l'application et les cartes de tâche.
      const { renderGoddessTaskCard, renderDogTaskCard, renderRandomTaskCard } = window.createAppTaskCardRenderers({
        myDogs, isMissedChoicePending, taskBusyMap, taskErrorMap, recentTaskVerdicts, scopedAllTasks, resolvedTaskIds, renderTaskStatusIcon, renderHabitIconsStreak, openProofLightbox, handleValidateTaskProof, openPenaltyModal, isTaskExpiredNextDay, isTaskPastDeadline, draftProofs, handleSendDraftProof, clearProofDraft, prepareProofDraft, nowMs, isGoddess, randomProofUploading, busyRandomActionId, penaltyBusy, formatCountdown, renderRandomHabitIconsStreak, handleOpenRandomProof, handleValidateRandomInstance, openRandomPenaltyModal, handleSubmitRandomTask
      });
      // Écrans d'accès, puis affichage de l'interface principale.
      if (!isConfigured) {
        return (
          <div className="min-h-[100dvh] flex items-center justify-center p-5 bg-[#070708] text-[#f5f2eb]">
            <div className="max-w-md w-full p-6 rounded-3xl bg-[#111114] border border-[#d4af37]/45 space-y-3 text-center">
              <Icons.Alert className="w-8 h-8 text-[#e5c158] mx-auto" />
              <h1 className="font-editorial text-2xl font-bold">Configuration Supabase requise</h1>
            </div>
          </div>
        );
      }
      if (loading) return <div className="min-h-[100dvh] flex items-center justify-center bg-[#070708] text-[#a69e8e] text-sm">Chargement...</div>;

      if (!currentUser) {
        return (
          <AuthScreen
            authTab={authTab}
            setAuthTab={setAuthTab}
            authError={authError}
            setAuthError={setAuthError}
            authSuccess={authSuccess}
            authBusy={authBusy}
            showPassword={showPassword}
            setShowPassword={setShowPassword}
            regEmail={regEmail}
            setRegEmail={setRegEmail}
            regUsername={regUsername}
            setRegUsername={setRegUsername}
            regPassword={regPassword}
            setRegPassword={setRegPassword}
            regRole={regRole}
            setRegRole={setRegRole}
            handleRegister={handleRegister}
            loginEmail={loginEmail}
            setLoginEmail={setLoginEmail}
            loginPassword={loginPassword}
            setLoginPassword={setLoginPassword}
            handleLogin={handleLogin}
          />
        );
      }

      if (!isGoddess && !currentUser.linked_goddess_id) {
        return (
          <div className="min-h-[100dvh] ios-safe-top ios-safe-bottom bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#2a200a]/55 via-[#070708] to-[#070708] flex flex-col items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#111114]/95 border border-[#3d321c] rounded-3xl p-6 shadow-2xl">
              <div className="text-center mb-6">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1a150b] border border-[#d4af37]/50 text-[#e7c86b] flex items-center justify-center mb-3"><Icons.Link2 className="w-7 h-7" /></div>
                <h1 className="font-editorial text-2xl font-bold tracking-wide">Lier votre compte</h1>
                <p className="text-xs text-[#a69e8e] mt-1">Bonjour <span className="text-[#f7f3e8] font-semibold">{currentUser.username}</span>. Entrez le code d'invitation de votre Déesse.</p>
              </div>
              <form onSubmit={handleLinkDog} className="space-y-4">
                <input type="text" required value={inviteInput} onChange={(e) => setInviteInput(e.target.value)} placeholder="Code Déesse" className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-4 py-3 text-center tracking-widest font-mono uppercase" />
                <button type="submit" className="w-full py-3.5 rounded-xl gold-btn font-extrabold text-sm">Associer à ma Déesse</button>
              </form>
              <div className="mt-5 text-center"><button onClick={handleLogout} className="text-xs text-[#e5c158] hover:underline">Déconnexion</button></div>
            </div>
          </div>
        );
      }

      const goddessActionCount = pendingReviewsCount + pendingPaymentsCount + pendingRedemptions.length + pendingPunishmentsToValidate.length + missedPendingDecisions.length + pendingRandomForGoddess.length;
      const dogMissedTodayCount = visibleTasks.filter((t) => t.status === 'pending' && isTaskPastDeadline(t)).length;
      const dogActionCount = dogPendingTasksCount + pendingPunishmentsToValidate.length + activeRandomInstancesForDog.length;
      const tabs = isGoddess ? [
        { id: 'home', label: 'Accueil', icon: Icons.Home, badge: goddessActionCount },
        { id: 'tasks', label: 'Tâches', icon: Icons.CheckCircle, badge: pendingReviewsCount + missedPendingDecisions.length + pendingRandomForGoddess.length },
        { id: 'rewards', label: 'Récompenses', icon: Icons.Award, badge: pendingRedemptions.length },
        { id: 'wheel', label: 'Roue', icon: Icons.Disc, badge: pendingSpins.length + dogDonePunishmentsCount, badgeTone: dogDonePunishmentsCount > 0 ? 'emerald' : 'gold' },
        { id: 'goddess_space', label: 'Déesse', icon: Icons.Crown },
        { id: 'accounting', label: 'Compta', icon: Icons.TrendingUp, badge: pendingPaymentsCount },
      ] : [
        { id: 'home', label: 'Accueil', icon: Icons.Home, badge: dogActionCount },
        { id: 'tasks', label: 'Tâches', icon: Icons.Clock, badge: dogPendingTasksCount + activeRandomInstancesForDog.length },
        { id: 'rewards', label: 'Boutique', icon: Icons.Award },
        { id: 'wheel', label: 'Punitions', icon: Icons.Disc, badge: pendingPunishmentsToValidate.length },
        { id: 'goddess_space', label: 'Déesse', icon: Icons.Crown },
        { id: 'payments', label: 'Tributs', icon: Icons.CreditCard, badge: pendingPaymentsCount },
      ];
      const nextImportantDate = sortedDates.find((d) => !getOccurrenceInfo(d.event_date, d.recurrence || 'none').isPast);
      const nextDateInfo = nextImportantDate ? getOccurrenceInfo(nextImportantDate.event_date, nextImportantDate.recurrence || 'none') : null;
      const urgentWishlistCount = wishlist.filter((w) => !w.is_fulfilled && w.priority === 'urgent').length;
      const dogValidatedPaymentsTotal = visiblePayments.filter((p) => p.status === 'validated').reduce((acc, p) => acc + Number(p.amount), 0);

      const renderDogRandomBanner = () => (
        <DogRandomBanner
          isGoddess={isGoddess}
          activeRandomInstancesForDog={activeRandomInstancesForDog}
          nowMs={nowMs}
          randomProofUploading={randomProofUploading}
          handleSubmitRandomTask={handleSubmitRandomTask}
        />
      );

      const renderDogJournalSection = () => (
        <DogJournalSection
          journalPeriod={journalPeriod}
          setJournalPeriod={setJournalPeriod}
          dogJournal={dogJournal}
          historyOpen={historyOpen}
          setHistoryOpen={setHistoryOpen}
          handleCopyDogReceipt={handleCopyDogReceipt}
          handleExportDogReceiptCsv={handleExportDogReceiptCsv}
        />
      );

      return <window.AppLayout {...{
        toast,
        isGoddess,
        journalModalOpen,
        setJournalModalOpen,
        buildDogReceiptText,
        handleCopyDogReceipt,
        handleExportDogReceiptCsv,
        lightboxUrl,
        setLightboxUrl,
        dogToRemove,
        removingDog,
        unlinkError,
        closeRemoveDogModal,
        handleConfirmUnlinkDog,
        penaltyModal,
        setPenaltyModal,
        penaltyImpact,
        punishmentPresets,
        executePenaltyChoice,
        penaltyBusy,
        notifOpen,
        setNotifOpen,
        activeNotifications,
        unreadNotificationsCount,
        readNotificationsCount,
        isArchivingNotifs,
        handleArchiveReadNotifications,
        handleMarkAllRead,
        handleNotificationClick,
        notifSettingsOpen,
        setNotifSettingsOpen,
        pushEnabled,
        pushBusy,
        handleEnablePush,
        notifPrefs,
        toggleNotifPref,
        currentUser,
        offlineQueue,
        isFlushingQueue,
        flushOfflineQueue,
        refreshing,
        handleManualRefresh,
        handleLogout,
        authError,
        activeTab,
        goddessSubTab,
        loadAllData,
        pendingPunishmentsToValidate,
        pendingSpins,
        setWheelTargetDogId,
        linkedGoddess,
        setActiveTab,
        setGoddessSubTab,
        dogPendingTasksCount,
        dogActionableTasks,
        activeRandomInstancesForDog,
        nowMs,
        dogValidatedPaymentsTotal,
        dogMissedTodayCount,
        renderDogJournalSection,
        nextImportantDate,
        nextDateInfo,
        paymentLinks,
        urgentWishlistCount,
        myDogs,
        accounting,
        goddessActionCount,
        priorityQueue,
        filteredPriorityQueue,
        priorityTypeFilter,
        setPriorityTypeFilter,
        priorityDogFilter,
        setPriorityDogFilter,
        missedPendingDecisions,
        pendingReviewsCount,
        pendingRedemptions,
        historyRedemptions,
        pendingPaymentsCount,
        taskBusyMap,
        taskErrorMap,
        recentTaskVerdicts,
        openProofLightbox,
        openPenaltyModal,
        handleValidateTaskProof,
        copyInviteCode,
        sanctionDogFilter,
        setSanctionDogFilter,
        sanctionPeriod,
        setSanctionPeriod,
        sanctionStats,
        openRemoveDogModal,
        notify,
        pendingRandomForGoddess,
        handleValidateRandomInstance,
        openRandomPenaltyModal,
        showToast,
        sb,
        runSb,
        newTask,
        setNewTask,
        allDogsSelected,
        toggleSelectAllDogs,
        toggleDogSelection,
        handleCreateTask,
        taskTemplates,
        getTemplateTargetDogs,
        formatFrequency,
        handleDeleteTaskTemplate,
        randomRuleForm,
        setRandomRuleForm,
        handleCreateRandomTaskRule,
        randomTaskRules,
        evaluateRandomTasks,
        visibleRandomTasks,
        renderRandomTaskCard,
        filteredGoddessTasks,
        historyGoddessTasks,
        activeDogTasks,
        historyDogTasks,
        taskDogFilter,
        setTaskDogFilter,
        taskStatusFilter,
        setTaskStatusFilter,
        renderGoddessTaskCard,
        renderDogTaskCard,
        historyOpen,
        toggleHistory,
        goddessId,
        effectivePointsDogId,
        pointsAdjust,
        setPointsAdjust,
        handleDeductPoints,
        newReward,
        setNewReward,
        rewards,
        handleBuyReward,
        wheels,
        activeWheel,
        selectWheel,
        effectiveWheelDogId,
        handleGoddessWheelResult,
        newWheelName,
        setNewWheelName,
        newSegment,
        setNewSegment,
        newPresetLabel,
        setNewPresetLabel,
        handleAddPreset,
        visiblePunishments,
        payments,
        newLink,
        setNewLink,
        wishlist,
        newWish,
        setNewWish,
        renderPriorityBadge,
        handleUpdateWishlistPriority,
        sortedDates,
        newDate,
        setNewDate,
        handleCreateImportantDate,
        handleUpdateDateRecurrence,
        getOccurrenceInfo,
        formatDateRecurrence,
        normalizeUrl,
        safeAddedBy,
        externalContributors,
        filteredValidatedPayments,
        csvDogFilter,
        setCsvDogFilter,
        csvFromDate,
        setCsvFromDate,
        csvToDate,
        setCsvToDate,
        handleExportPaymentsCsv,
        effectivePaymentDogId,
        newPayment,
        setNewPayment,
        todayIso,
        pendingPaymentsList,
        historyPaymentsList,
        tabs,
        renderDogRandomBanner
      }} />;
    }
    ReactDOMGlobal.createRoot(document.getElementById('root')).render(<App />);
