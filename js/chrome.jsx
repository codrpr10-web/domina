(function () {
  const renderIcon = (Comp, className) =>
    typeof Comp === 'function' ? <Comp className={className} /> : null;

  function AppChromeHeader(props) {
    const {
      isGoddess,
      Icons,
      profile,
      linkedDogs,
      selectedDogId,
      setSelectedDogId,
      isOnline,
      pendingQueueCount,
      isSyncingQueue,
      flushOfflineQueue,
      pushEnabled,
      pushBusy,
      handleEnablePush,
      notifOpen,
      setNotifOpen,
      unreadNotificationsCount,
      setNotifSettingsOpen,
      refreshing,
      handleRefresh,
      handleSignOut,
    } = props || {};

    const I = Icons || window.Icons || {};
    const dogs = Array.isArray(linkedDogs) ? linkedDogs : [];

    return (
      <header className="bg-[#0b0b0d]/95 border-b border-[#2c2518] sticky top-0 z-30 backdrop-blur-md ios-safe-top">
        <div className="max-w-xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isGoddess
                  ? 'bg-[#1b1509] text-[#e7c86b] border border-[#d4af37]/50'
                  : 'bg-[#1a1316] text-[#f0b6c5] border border-[#6e3a4c]/60'
              }`}
            >
              {isGoddess
                ? renderIcon(I.Crown, 'w-5 h-5')
                : renderIcon(I.Heart, 'w-5 h-5')}
            </div>
            <div className="min-w-0">
              <div className="font-editorial text-lg font-bold leading-tight truncate gold-text">
                Régence
              </div>
              <div className="text-[11px] text-[#9e947f] truncate">
                {profile?.username} • {isGoddess ? 'Déesse' : 'Chien'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {isGoddess && dogs.length > 0 && (
              <select
                value={selectedDogId || ''}
                onChange={(e) => setSelectedDogId?.(e.target.value)}
                aria-label="Sélectionner un chien"
                className="bg-[#111114] border border-[#3d321c] rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#f7f3e8] max-w-[140px]"
              >
                {dogs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.username}
                  </option>
                ))}
              </select>
            )}

            <span
              title={isOnline ? 'En ligne' : 'Hors ligne'}
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-bold border ${
                isOnline
                  ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-300'
                  : 'bg-amber-950/70 border-amber-700/60 text-amber-200'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isOnline ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {isOnline ? 'Live' : 'Offline'}
            </span>

            {pendingQueueCount > 0 && (
              <button
                type="button"
                onClick={flushOfflineQueue}
                disabled={!isOnline || isSyncingQueue}
                title="Synchroniser les actions en attente"
                className="px-2 py-1.5 rounded-xl bg-amber-950/80 border border-amber-600/60 text-amber-200 text-[11px] font-bold tabular-nums disabled:opacity-50"
              >
                {isSyncingQueue ? 'Sync…' : `${pendingQueueCount} en attente`}
              </button>
            )}

            {!pushEnabled && (
              <button
                type="button"
                onClick={handleEnablePush}
                disabled={pushBusy}
                title="Activer les notifications push"
                className="px-2.5 py-1.5 rounded-xl bg-[#18181d] border border-[#3d321c] text-[11px] font-bold text-[#e7c86b] hover:border-[#d4af37] disabled:opacity-50"
              >
                {pushBusy ? '...' : 'Push'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setNotifOpen?.((o) => !o)}
              aria-label="Notifications"
              className="relative p-2 rounded-xl bg-[#111114] border border-[#2c2518] text-[#e7c86b] hover:border-[#d4af37]/60"
            >
              {renderIcon(I.Bell, 'w-4 h-4')}
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full gold-btn text-[10px] font-black flex items-center justify-center tabular-nums">
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setNotifSettingsOpen?.(true)}
              aria-label="Préférences de notifications"
              title="Préférences de notifications"
              className="p-2 rounded-xl bg-[#111114] border border-[#2c2518] text-[#c7bea9] hover:text-[#f7f3e8]"
            >
              {renderIcon(I.Settings, 'w-4 h-4')}
            </button>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Actualiser"
              className="p-2 rounded-xl bg-[#111114] border border-[#2c2518] text-[#c7bea9] hover:text-[#f7f3e8] disabled:opacity-50"
            >
              {renderIcon(
                I.RefreshCw || I.Refresh,
                `w-4 h-4 ${refreshing ? 'animate-spin' : ''}`
              )}
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Déconnexion"
              className="p-2 rounded-xl bg-[#111114] border border-[#2c2518] text-[#c7bea9] hover:text-rose-300"
            >
              {renderIcon(I.LogOut, 'w-4 h-4')}
            </button>
          </div>
        </div>
      </header>
    );
  }

  function AppBottomNav(props) {
    const { navItems, activeTab, setActiveTab, Icons } = props || {};
    const I = Icons || window.Icons || {};
    const fallbackIcon = I.RefreshCw || I.Refresh || I.Home || null;

    return (
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-[#0b0b0d]/95 border-t border-[#2c2518] backdrop-blur-md ios-safe-bottom">
        <div className="max-w-xl mx-auto grid grid-cols-6">
          {(navItems || []).map((item) => {
            const IconComp =
              (typeof item.icon === 'function' && item.icon) ||
              (item.icon && typeof I[item.icon] === 'function' && I[item.icon]) ||
              fallbackIcon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab?.(item.id)}
                className={`relative py-2.5 px-0.5 flex flex-col items-center justify-center gap-1 transition ${
                  active
                    ? 'text-[#f3e1a6]'
                    : 'text-[#8e8470] hover:text-[#e8e1d1]'
                }`}
              >
                {active && (
                  <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#e7c86b]" />
                )}
                <div className="relative">
                  {renderIcon(IconComp, 'w-5 h-5')}
                  {item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full gold-btn text-[9px] font-extrabold flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  window.AppChromeHeader = AppChromeHeader;
  window.AppBottomNav = AppBottomNav;
})();
