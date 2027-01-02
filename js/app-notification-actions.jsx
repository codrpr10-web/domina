// Actions de l'interface liées aux notifications et aux préférences push.
function createAppNotificationActions(context) {
  const { currentUser, sb, isArchivingNotifs, setIsArchivingNotifs, setNotifications, showToast, loadAllData, getDeepLinkMeta, applyDeepLink, setNotifOpen, DEFAULT_NOTIF_PREFS, NOTIF_PREFS_KEY, syncNotifPrefsToSw, setNotifPrefs, notifPrefs, runSb } = context;

      // Archivage des notifications déjà lues.
      const handleArchiveReadNotifications = async (options = {}) => {
        const { olderThanDays = null } = options || {};
        if (!currentUser?.id || !sb || isArchivingNotifs) return;

        setIsArchivingNotifs(true);
        try {
          const archivedAt = new Date().toISOString();

          let query = sb
            .from('notifications')
            .update({ archived_at: archivedAt })
            .eq('target_user_id', currentUser.id)
            .eq('is_read', true)
            .is('archived_at', null);

          if (typeof olderThanDays === 'number' && olderThanDays > 0) {
            const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000).toISOString();
            query = query.lt('created_at', cutoff);
          }

          const { data, error } = await query.select('id');
          if (error) throw error;

          const archivedIds = new Set((data || []).map((row) => row.id));

          setNotifications((prev) => {
            if (!Array.isArray(prev)) return prev;
            if (archivedIds.size > 0) {
              return prev.filter((n) => !archivedIds.has(n.id));
            }
            if (typeof olderThanDays === 'number' && olderThanDays > 0) {
              const cutoffTs = Date.now() - olderThanDays * 24 * 60 * 60 * 1000;
              return prev.filter(
                (n) => !(n.is_read && !n.archived_at && new Date(n.created_at).getTime() < cutoffTs)
              );
            }
            return prev.filter((n) => !(n.is_read && !n.archived_at));
          });

          const count = archivedIds.size;
          showToast(
            count > 0
              ? `${count} notification${count > 1 ? 's' : ''} lue${count > 1 ? 's' : ''} archivée${count > 1 ? 's' : ''}.`
              : 'Aucune notification lue à archiver.'
          );

          if (typeof loadAllData === 'function') {
            await loadAllData(false);
          }
        } catch (err) {
          console.error('[handleArchiveReadNotifications]', err);
          showToast(err?.message || "Erreur lors de l'archivage des notifications.");
        } finally {
          setIsArchivingNotifs(false);
        }
      };

      const handleNotificationClick = async (n) => {
        const meta = getDeepLinkMeta(currentUser?.id, n.type, n.message);
        applyDeepLink(meta, currentUser?.role);
        setNotifOpen(false);
        if (!n.is_read && sb) {
          await sb.from('notifications').update({ is_read: true }).eq('id', n.id);
          loadAllData(false);
        }
      };

      const persistNotifPrefs = async (nextPrefs, userId = currentUser?.id, sbClient = sb) => {
        const merged = { ...DEFAULT_NOTIF_PREFS, ...nextPrefs };
        try { localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(merged)); } catch (_) {}
        syncNotifPrefsToSw(merged);

        if (sbClient && userId) {
          const { error } = await sbClient
            .from('profiles')
            .update({ notif_prefs: merged })
            .eq('id', userId);
          if (error) console.warn('PERSIST_NOTIF_PREFS_ERR:', error.message);
        }
        return merged;
      };

      const toggleNotifPref = async (key) => {
        const next = { ...notifPrefs, [key]: !notifPrefs[key] };
        setNotifPrefs(next);
        await persistNotifPrefs(next, currentUser?.id, sb);
      };

      const checkPushStatus = async () => {
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
        try {
          const reg = await navigator.serviceWorker.ready;
          const sub = await reg.pushManager.getSubscription();
          setPushEnabled(Boolean(sub) && Notification.permission === 'granted');
        } catch (_) {}
      };

      // Demande d'autorisation et enregistrement de l'abonnement push.
      const handleEnablePush = async () => {
        if (!currentUser || !sb) return;
        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
          return showToast('Notifications push non supportées sur ce navigateur.');
        }
        setPushBusy(true);
        try {
          const perm = await Notification.requestPermission();
          if (perm !== 'granted') { showToast('Permission de notification refusée.'); setPushBusy(false); return; }
          const reg = await navigator.serviceWorker.ready;
          let sub = await reg.pushManager.getSubscription();
          if (!sub) {
            sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) });
          }
          const json = sub.toJSON();
          const { error } = await sb.from('push_subscriptions').upsert(
            { user_id: currentUser.id, endpoint: json.endpoint, p256dh: json.keys?.p256dh || '', auth: json.keys?.auth || '', user_agent: navigator.userAgent },
            { onConflict: 'endpoint' }
          );
          if (error) throw error;
          setPushEnabled(true);
          syncNotifPrefsToSw(notifPrefs);
          showToast('Notifications push activées !');
        } catch (err) {
          showToast('Erreur push : ' + (err?.message || err));
        }
        setPushBusy(false);
      };

      const handleMarkAllRead = async () => {
        if (!currentUser) return;
        const ok = await runSb(sb.from('notifications').update({ is_read: true }).eq('target_user_id', currentUser.id).eq('is_read', false), 'Notifications marquées comme lues.');
        if (ok) loadAllData(false);
      };

  return { handleArchiveReadNotifications, handleNotificationClick, persistNotifPrefs, toggleNotifPref, checkPushStatus, handleEnablePush, handleMarkAllRead };
}
window.createAppNotificationActions = createAppNotificationActions;
