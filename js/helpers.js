(() => {
  const VALID_TABS = new Set([
    'home',
    'tasks',
    'rewards',
    'wheel',
    'goddess_space',
    'accounting',
    'payments',
  ]);

  const VALID_SUBTABS = new Set(['payments', 'wishlist', 'dates']);

  const isNetworkOrOfflineError = (err) => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return true;
    }
    const msg = String(
      err?.message || err?.error_description || err || ''
    ).toLowerCase();
    return (
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('network request failed') ||
      msg.includes('load failed') ||
      msg.includes('offline') ||
      msg.includes('timeout') ||
      msg.includes('err_internet_disconnected') ||
      msg.includes('err_network_changed')
    );
  };

  const HAPTIC_PATTERNS = {
    tap: 15,
    spin: [20, 40, 30],
    success: [25, 50, 40],
    celebrate: [35, 50, 35, 50, 90],
    warning: [60, 40, 60],
  };

  const haptic = (type = 'tap') => {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
      const pattern = HAPTIC_PATTERNS[type] ?? HAPTIC_PATTERNS.tap;
      navigator.vibrate(pattern);
    } catch (_) {
      // Vibration API unsupported or blocked by browser policy
    }
  };

  window.VALID_TABS = VALID_TABS;
  window.VALID_SUBTABS = VALID_SUBTABS;
  window.isNetworkOrOfflineError = isNetworkOrOfflineError;
  window.haptic = haptic;
})();
