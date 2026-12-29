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

  window.VALID_TABS = VALID_TABS;
  window.VALID_SUBTABS = VALID_SUBTABS;
  window.isNetworkOrOfflineError = isNetworkOrOfflineError;
})();
