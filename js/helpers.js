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

  window.VALID_TABS = VALID_TABS;
  window.VALID_SUBTABS = VALID_SUBTABS;
})();
