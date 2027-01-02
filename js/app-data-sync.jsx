// Chargement Supabase, synchronisation quotidienne et file hors ligne.
function createAppDataSyncActions(context) {
  const { sb, setLoading, setAuthError, setCurrentUser, setNotifPrefs, setMyDogs, setLinkedGoddess, setTaskInstances, setPayments, setNotifications, setPaymentLinks, setWishlist, setTaskTemplates, setRewards, setRedemptions, setPunishmentPresets, setRandomTaskRules, setRandomTaskInstances, setWheels, setPendingSpins, setPunishmentLogs, setImportantDates, setOfflineQueue, setIsFlushingQueue, setRefreshing, loadInFlightRef, loadQueuedRef, syncLock, signedUrlCacheRef, selectedWheelIdRef, selectWheel, flushingQueueRef, authBusyRef, syncNotifPrefsToSw, checkPushStatus, DEFAULT_NOTIF_PREFS, NOTIF_PREFS_KEY, loadBootCache, saveBootCache, todayIso, shouldGenerateOnDate, getTemplateTargetDogs, formatFrequency, notify, getSignedProofUrl, showToast, loadOfflineQueue, saveOfflineQueue, navigator } = context;

      // Charge d'abord les données essentielles, puis complète le cache de l'application.
      const loadAllData = async (runDailySync = false, passedSession = undefined, preferredWheelId = null, force = false) => {
        if (!sb) { setLoading(false); return; }
        if (loadInFlightRef.current) {
          loadQueuedRef.current = true;
          if (!force) return;
          let guard = 0;
          while (loadInFlightRef.current && guard < 60) {
            await new Promise((r) => setTimeout(r, 80));
            guard += 1;
          }
          if (loadInFlightRef.current) return;
        }
        loadInFlightRef.current = true;
        try {
          let session = passedSession;
          if (session === undefined) {
            const { data: sData, error: sErr } = await sb.auth.getSession();
            if (sErr) {
              setAuthError('Session invalide : ' + sErr.message);
              setCurrentUser(null);
              setLoading(false);
              return;
            }
            session = sData.session;
          }
          if (!session) {
            setCurrentUser(null);
            setLoading(false);
            return;
          }

          setAuthError('');

          let { data: prof, error: profErr } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
          if (profErr) {
            setAuthError('Erreur lecture profil (RLS/SQL) : ' + profErr.message);
            setLoading(false);
            return;
          }
          if (!prof) {
            const meta = session.user.user_metadata || {};
            const uRole = meta.role === 'goddess' ? 'goddess' : 'dog';
            const uName = (meta.username || session.user.email.split('@')[0] || 'Utilisateur').trim();
            const suffix = `${Date.now().toString(36).slice(-3)}${Math.floor(10 + Math.random() * 89)}`;
            const uCode = uRole === 'goddess'
              ? (uName.slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'X') || 'DEES') + '-' + suffix
              : null;
            const { data: upserted, error: insErr } = await sb
              .from('profiles')
              .upsert({
                id: session.user.id,
                email: session.user.email,
                username: uName,
                role: uRole,
                invite_code: uCode,
                points: 0,
              }, { onConflict: 'id' })
              .select()
              .single();
            if (insErr) {
              setAuthError('Création profil refusée (vérifiez RLS INSERT sur profiles) : ' + insErr.message);
              setLoading(false);
              return;
            }
            prof = upserted;
            if (uRole === 'goddess') {
              await sb.from('punishment_wheels').insert({
                goddess_id: prof.id, name: 'Roue des Punitions Classique', is_default: true,
                segments: [
                  { id: 's1', label: 'Tribut 20€', color: '#0d0d10' },
                  { id: 's2', label: '50 lignes d’excuses', color: '#d4af37' },
                  { id: 's3', label: 'Silence 24h', color: '#1b1a17' },
                  { id: 's4', label: 'Tribut 50€', color: '#b89230' }
                ]
              });
            }
          }
          setCurrentUser(prof);
          if (prof?.notif_prefs && typeof prof.notif_prefs === 'object') {
            const mergedPrefs = { ...DEFAULT_NOTIF_PREFS, ...prof.notif_prefs };
            setNotifPrefs(mergedPrefs);
            try { localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(mergedPrefs)); } catch (_) {}
            syncNotifPrefsToSw(mergedPrefs);
          }
          checkPushStatus();
          const isG = prof.role === 'goddess';
          const gId = isG ? prof.id : prof.linked_goddess_id;
          if (!gId) { setLoading(false); return; }

          const cachedBoot = loadBootCache(prof.id);
          if (cachedBoot) {
            if (Array.isArray(cachedBoot.myDogs)) setMyDogs(cachedBoot.myDogs);
            if (cachedBoot.linkedGoddess) setLinkedGoddess(cachedBoot.linkedGoddess);
            if (Array.isArray(cachedBoot.taskInstances)) setTaskInstances(cachedBoot.taskInstances);
            if (Array.isArray(cachedBoot.payments)) setPayments(cachedBoot.payments);
            if (Array.isArray(cachedBoot.notifications)) setNotifications(cachedBoot.notifications);
            setLoading(false);
          }

          const [pRes, tiRes, payRes, nRes] = await Promise.all([
            sb.from('profiles').select('id, username, role, linked_goddess_id, invite_code, points'),
            sb.from('task_instances').select('*').eq('goddess_id', gId).order('date_label', { ascending: false }).order('created_at', { ascending: false }).limit(200),
            sb.from('payments').select('*').eq('goddess_id', gId).order('paid_at', { ascending: false }).order('created_at', { ascending: false }).limit(200),
            sb.from('notifications').select('*').eq('target_user_id', prof.id).is('archived_at', null).order('created_at', { ascending: false }).limit(50)
          ]);

          const firstQueryError = [
            ['profils', pRes],
            ['tâches', tiRes],
            ['paiements', payRes],
            ['notifications', nRes],
          ].find(([, result]) => result.error);
          if (firstQueryError) {
            throw new Error(`Chargement ${firstQueryError[0]} : ${firstQueryError[1].error.message}`);
          }

          const p1Profiles = pRes.data || [];
          const p1Dogs = p1Profiles.filter((u) => u.role === 'dog' && u.linked_goddess_id === gId);
          const p1Goddess = p1Profiles.find((u) => u.id === gId) || null;
          const p1Instances = tiRes.data || [];
          const p1Payments = Array.isArray(payRes.data) ? payRes.data : [];
          const p1Notifs = nRes.data || [];
          setLinkedGoddess(p1Goddess);
          setMyDogs(p1Dogs);
          setTaskInstances(p1Instances);
          setPayments(p1Payments);
          setNotifications(p1Notifs);
          saveBootCache(prof.id, {
            myDogs: p1Dogs,
            linkedGoddess: p1Goddess,
            taskInstances: p1Instances.slice(0, 80),
            payments: p1Payments.slice(0, 80),
            notifications: p1Notifs.slice(0, 30)
          });
          setLoading(false);

          const [lRes, wRes, tRes, rRes, rdRes, whRes, psRes, plRes, dRes, prRes, rrRes, riRes] = await Promise.all([
            sb.from('payment_links').select('*').eq('goddess_id', gId).order('created_at'),
            sb.from('wishlist_items').select('*').eq('goddess_id', gId).order('created_at'),
            sb.from('task_templates').select('*').eq('goddess_id', gId).order('created_at'),
            sb.from('rewards').select('*').eq('goddess_id', gId).order('cost'),
            sb.from('reward_redemptions').select('*').eq('goddess_id', gId).order('created_at', { ascending: false }).limit(200),
            sb.from('punishment_wheels').select('*').eq('goddess_id', gId).order('created_at'),
            isG ? sb.from('pending_wheel_spins').select('*').eq('goddess_id', gId).order('created_at') : Promise.resolve({ data: [] }),
            sb.from('punishment_logs').select('*').eq('goddess_id', gId).order('created_at', { ascending: false }).limit(200),
            sb.from('important_dates').select('*').eq('goddess_id', gId).order('event_date'),
            sb.from('punishment_presets').select('*').eq('goddess_id', gId).order('created_at'),
            sb.from('random_task_rules').select('*').order('created_at', { ascending: false }),
            sb.from('random_task_instances').select('*').order('created_at', { ascending: false })
          ]);

          const dataQueryError = [
            ['liens de paiement', lRes],
            ['liste de souhaits', wRes],
            ['modèles de tâches', tRes],
            ['récompenses', rRes],
            ['échanges de récompenses', rdRes],
            ['roues', whRes],
            ['tirages en attente', psRes],
            ['historique des punitions', plRes],
            ['dates importantes', dRes],
            ['modèles de punition', prRes],
            ['règles d’ordres surprises', rrRes],
            ['ordres surprises', riRes],
          ].find(([, result]) => result.error);
          if (dataQueryError) {
            throw new Error(`Chargement ${dataQueryError[0]} : ${dataQueryError[1].error.message}`);
          }

          const allProfiles = pRes.data || [];
          const dogsList = allProfiles.filter((u) => u.role === 'dog' && u.linked_goddess_id === gId);
          setLinkedGoddess(allProfiles.find((u) => u.id === gId) || null);
          setMyDogs(dogsList);
          setPaymentLinks(lRes.data || []);
          const prioOrder = { urgent: 0, normal: 1, high: 2 };
          setWishlist((wRes.data || []).sort((a, b) => (a.is_fulfilled !== b.is_fulfilled ? (a.is_fulfilled ? 1 : -1) : ((prioOrder[a.priority] ?? 3) - (prioOrder[b.priority] ?? 3)))));
          const templates = tRes.data || [];
          setTaskTemplates(templates);
          setRewards(rRes.data || []);
          setRedemptions(rdRes.data || []);
          setPunishmentPresets(prRes.data || []);
          setRandomTaskRules(rrRes.data || []);
          setRandomTaskInstances(riRes.data || []);
          const wheelsData = whRes.data || [];
          setWheels(wheelsData);
          const wantedId = preferredWheelId || selectedWheelIdRef.current;
          if (wheelsData.length > 0) {
            if (wantedId && wheelsData.some((w) => w.id === wantedId)) selectWheel(wantedId);
            else selectWheel((wheelsData.find((w) => w.is_default) || wheelsData[0]).id);
          }
          setPendingSpins(psRes.data || []);
          setPunishmentLogs(plRes.data || []);
          setImportantDates(dRes.data || []);
          setPayments(Array.isArray(payRes.data) ? payRes.data : []);

          const instances = tiRes.data || [];
          const cache = signedUrlCacheRef.current;
          const nowMsVal = Date.now();
          const withCachedUrls = instances.map((inst) => {
            if (!inst.proof_path) return inst;
            const cached = cache.get(inst.proof_path);
            return (cached && cached.expiresAt > nowMsVal) ? { ...inst, signedUrl: cached.url } : inst;
          });
          setTaskInstances(withCachedUrls);

          if (isG) {
            const submittedToSign = instances.filter((i) => i.status === 'submitted' && i.proof_path).slice(0, 15);
            if (submittedToSign.length > 0) {
              Promise.all(submittedToSign.map(async (inst) => ({ id: inst.id, url: await getSignedProofUrl(inst.proof_path) }))).then((pairs) => {
                const map = new Map(pairs.filter((x) => x.url).map((x) => [x.id, x.url]));
                if (map.size > 0) {
                  setTaskInstances((prev) => prev.map((t) => (map.has(t.id) ? { ...t, signedUrl: map.get(t.id) } : t)));
                }
              }).catch(() => {});
            }
          }

          const activeTitles = new Set([
            ...templates.map((t) => String(t.title || '').trim().toLowerCase()),
            ...instances.map((i) => String(i.title_snapshot || '').trim().toLowerCase()),
          ].filter(Boolean));
          const rawNotifs = nRes.data || [];
          const orphanIds = rawNotifs
            .filter((n) => !n.is_read && n.type === 'task' && /rappel :|preuve photo|non réalisée à temps/i.test(n.message || ''))
            .filter((n) => {
              const m = String(n.message || '').match(/"([^"]+)"/);
              if (!m) return false;
              return !activeTitles.has(m[1].trim().toLowerCase());
            })
            .map((n) => n.id);
          if (orphanIds.length > 0) {
            await sb.from('notifications').update({ is_read: true }).in('id', orphanIds);
          }
          const cleanedNotifs = rawNotifs.map((n) =>
            orphanIds.includes(n.id) ? { ...n, is_read: true, _orphaned: true } : n
          );
          setNotifications(cleanedNotifs);

          const today = todayIso();
          let lastSyncedDay = '';
          try { lastSyncedDay = localStorage.getItem(DAILY_SYNC_KEY) || ''; } catch (_) {}
          const shouldRunDaily = isG && (runDailySync || lastSyncedDay !== today) && !syncLock.current && dogsList.length > 0;

          if (shouldRunDaily) {
            syncLock.current = true;
            try {
              let changed = false;
              const expiredNextDayInstances = instances.filter((i) => i.status === 'pending' && i.date_label < today);
              const expiredIds = expiredNextDayInstances.map((i) => i.id);
              if (expiredIds.length > 0) {
                const { error: expErr } = await sb.from('task_instances').update({ is_overdue: true }).in('id', expiredIds);
                if (expErr) {
                  console.warn('EXPIRED_UPDATE_ERR:', expErr.message);
                } else {
                  changed = true;
                  for (const inst of expiredNextDayInstances) {
                    const dog = dogsList.find((u) => u.id === inst.dog_id);
                    const alertMsg = `Tâche non réalisée à temps : "${inst.title_snapshot}" (${dog?.username || 'Chien'}, ${inst.date_label}).`;
                    if (!cleanedNotifs.some((n) => !n.is_read && n.type === 'task' && n.message === alertMsg)) {
                      await notify(gId, alertMsg, 'task', `missed-${inst.id}`);
                    }
                  }
                }
              }

              const toInsert = [];
              templates.forEach((tpl) => {
                if (shouldGenerateOnDate(tpl, today)) {
                  const targets = getTemplateTargetDogs(tpl, dogsList);
                  targets.forEach((d) => {
                    const alreadyExists = instances.some(
                      (i) => i.template_id === tpl.id && i.dog_id === d.id && i.date_label === today
                    );
                    if (!alreadyExists) {
                      toInsert.push({
                        template_id: tpl.id,
                        goddess_id: gId,
                        dog_id: d.id,
                        title_snapshot: tpl.title,
                        description_snapshot: tpl.description,
                        points_snapshot: tpl.points_reward,
                        frequency_snapshot: formatFrequency(tpl),
                        date_label: today,
                        deadline_time: tpl.deadline_time,
                        status: 'pending',
                        is_overdue: false,
                      });
                    }
                  });
                }
              });

              let insertOk = true;
              if (toInsert.length > 0) {
                const { error: insErr } = await sb.from('task_instances').insert(toInsert);
                if (insErr) {
                  insertOk = false;
                  console.warn('TASK_GEN_INSERT_ERR:', insErr);
                  showToast('Génération tâches bloquée : ' + insErr.message);
                } else {
                  changed = true;
                }
              }

              if (insertOk) {
                try { localStorage.setItem(DAILY_SYNC_KEY, today); } catch (_) {}
              }
              if (changed) {
                loadInFlightRef.current = false;
                await loadAllData(false, session, preferredWheelId, true);
                return;
              }
            } finally {
              syncLock.current = false;
            }
          }
        } catch (err) {
          setAuthError('Erreur de chargement : ' + (err?.message || 'Vérifiez votre connexion et la configuration Supabase.'));
        } finally {
          setLoading(false);
          loadInFlightRef.current = false;
          if (loadQueuedRef.current) { loadQueuedRef.current = false; loadAllData(false); }
        }
      };

      // Rejoue les opérations en attente lorsque la connexion revient.
      const flushOfflineQueue = async () => {
        if (!sb || flushingQueueRef.current || !navigator.onLine) return;
        const current = loadOfflineQueue();
        if (!current.length) return;

        flushingQueueRef.current = true;
        setIsFlushingQueue(true);
        const remaining = [];
        let processedCount = 0;
        let legacyDeductionCount = 0;

        try {
          for (const item of current) {
            if (item.type === 'deduct_points' && !item.payload?.p_request_id) {
              legacyDeductionCount += 1;
              continue;
            }
            let error = null;
            try {
              if (item.type === 'deduct_points') {
                ({ error } = await sb.rpc('deduct_dog_points_once', item.payload));
                if (!error && item.meta?.dogId && item.meta?.message) {
                  await notify(item.meta.dogId, item.meta.message, 'points', `q-${item.id}`);
                }
              } else if (item.type === 'validate_task') {
                ({ error } = await sb.rpc('validate_task_proof', item.payload));
                if (!error && item.meta?.dogId && item.meta?.message) {
                  await notify(item.meta.dogId, item.meta.message, 'task', `q-${item.id}`);
                }
              } else if (item.type === 'redeem_reward') {
                ({ error } = await sb.rpc('redeem_reward', item.payload));
                if (!error && item.meta?.goddessId && item.meta?.message) {
                  await notify(item.meta.goddessId, item.meta.message, 'reward', `q-${item.id}`);
                }
              }
            } catch (err) {
              error = err;
            }

            if (error) {
              remaining.push(item);
            } else {
              processedCount += 1;
            }
          }

          saveOfflineQueue(remaining);
          setOfflineQueue(remaining);

          if (processedCount > 0) {
            showToast(`${processedCount} action(s) hors ligne synchronisée(s).`);
            await loadAllData(false);
          }
          if (legacyDeductionCount > 0) {
            showToast(
              `${legacyDeductionCount} ancienne(s) sanction(s) sans clé anti-doublon ont été retirées de la file. Vérifie le solde avant de les refaire.`,
              6000
            );
            await loadAllData(false);
          }
        } finally {
          flushingQueueRef.current = false;
          setIsFlushingQueue(false);
        }
      };

      // Rafraîchissement demandé depuis l'en-tête de l'application.
      const handleManualRefresh = async () => {
        setRefreshing(true);
        if (navigator.onLine && loadOfflineQueue().length > 0) {
          await flushOfflineQueue();
        }
        await loadAllData(true, undefined, undefined, true);
        setRefreshing(false);
        showToast('Données actualisées.');
      };

  return { loadAllData, flushOfflineQueue, handleManualRefresh };
}
window.createAppDataSyncActions = createAppDataSyncActions;
