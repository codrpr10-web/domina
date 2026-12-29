(() => {
  const OFFLINE_QUEUE_KEY = 'regence_offline_queue_v1';
  const BOOT_CACHE_PREFIX = 'regence_boot_cache_v1_';

  const loadOfflineQueue = () => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      console.warn('LOAD_OFFLINE_QUEUE_ERR:', err);
      return [];
    }
  };

  const saveOfflineQueue = (queue) => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue || []));
    } catch (err) {
      console.warn('SAVE_OFFLINE_QUEUE_ERR:', err);
    }
  };

  const saveBootCache = (userId, payload) => {
    try {
      if (!userId) return;
      localStorage.setItem(
        `${BOOT_CACHE_PREFIX}${userId}`,
        JSON.stringify({ savedAt: Date.now(), data: payload || {} })
      );
    } catch (err) {
      console.warn('SAVE_BOOT_CACHE_ERR:', err);
    }
  };

  window.loadOfflineQueue = loadOfflineQueue;
  window.saveOfflineQueue = saveOfflineQueue;
  window.saveBootCache = saveBootCache;
})();
