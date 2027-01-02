// Services de notification, de déduplication et de liens profonds.
function createAppNotificationService(context) {
  const { currentUser, goddessId, sb, todayIso, navigator } = context;

      const syncNotifPrefsToSw = async (prefs) => {
        if (!('serviceWorker' in navigator)) return;
        try {
          const reg = await navigator.serviceWorker.ready;
          const target = reg.active || navigator.serviceWorker.controller;
          target?.postMessage({ type: 'NOTIF_PREFS', prefs });
        } catch (_) {}
      };

      // Associe chaque type de notification à l'onglet correspondant.
      const getDeepLinkMeta = (targetUserId, type, message = '') => {
        const isTargetGoddess = Boolean(goddessId && targetUserId === goddessId);
        if (type === 'task') {
          if (isTargetGoddess) {
            const isMissed = /non réalisée à temps|hors délai|expiré/i.test(message);
            return { tab: 'tasks', filter: isMissed ? 'missed' : 'submitted', subtab: null };
          }
          return { tab: 'tasks', filter: 'all', subtab: null };
        }
        if (type === 'punishment') return { tab: 'wheel', filter: null, subtab: null };
        if (type === 'reward') return { tab: 'rewards', filter: null, subtab: null };
        if (type === 'payment') return { tab: isTargetGoddess ? 'accounting' : 'payments', filter: null, subtab: null };
        if (type === 'points') return { tab: 'home', filter: null, subtab: null };
        return { tab: 'home', filter: null, subtab: null };
      };

      const isDuplicateNotify = (dedupKey) => {
        if (!dedupKey) return false;
        try {
          const map = JSON.parse(localStorage.getItem(NOTIF_SENT_KEY) || '{}');
          const now = Date.now();
          const last = map[dedupKey] || 0;
          if (now - last < 15000) return true;
          map[dedupKey] = now;
          const pruned = Object.fromEntries(Object.entries(map).filter(([, ts]) => now - ts < 86400000).slice(-200));
          localStorage.setItem(NOTIF_SENT_KEY, JSON.stringify(pruned));
        } catch (_) {}
        return false;
      };

      // Envoi serveur d'une notification push avec sa destination dans l'application.
      const sendPushToUser = async (targetUserId, title, body, meta = {}, tag = 'regence-notif', category = 'system') => {
        if (!sb || !targetUserId) return;
        try {
          const { data: sData } = await sb.auth.getSession();
          const token = sData?.session?.access_token;
          if (!token) {
            console.warn('PUSH_NO_TOKEN: session absente ou expirée');
            return;
          }
          const params = new URLSearchParams();
          if (meta.tab) params.set('tab', meta.tab);
          if (meta.subtab) params.set('subtab', meta.subtab);
          if (meta.filter) params.set('filter', meta.filter);
          const url = params.toString() ? `./?${params.toString()}` : (meta.url || './');

          const res = await fetch(`${SUPABASE_URL}/functions/v1/${PUSH_FUNCTION_NAME}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': SUPABASE_KEY,
              'Authorization': `Bearer ${token}`,
            },
            body: JSON.stringify({
              target_user_id: targetUserId,
              title,
              body,
              icon: './icon-notif-v2.png',
              badge: './icon-notif-v2.png',
              url,
              tab: meta.tab || null,
              subtab: meta.subtab || null,
              filter: meta.filter || null,
              tag,
              category,
            }),
          });
          if (!res.ok) {
            const txt = await res.text().catch(() => '');
            console.warn('PUSH_INVOKE_ERR:', res.status, txt);
          }
        } catch (err) {
          console.warn('PUSH_FETCH_ERR:', err);
        }
      };

      const notify = async (targetUserId, message, type, dedupKey = '') => {
        if (dedupKey && isDuplicateNotify(dedupKey)) return;
        await sb.from('notifications').insert({ target_user_id: targetUserId, message, type, date_label: todayIso() });
        const meta = getDeepLinkMeta(targetUserId, type, message);
        await sendPushToUser(targetUserId, 'Régence', message, meta, `regence-${type}`, type);
      };

  return { syncNotifPrefsToSw, getDeepLinkMeta, isDuplicateNotify, sendPushToUser, notify };
}
window.createAppNotificationService = createAppNotificationService;
