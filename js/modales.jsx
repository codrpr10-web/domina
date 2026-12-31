(function () {
  // [MODALES PRINCIPALES] Regroupe reçu, lightbox, retrait chien, sanctions et notifications
  function AppModals(props) {
    const {
      isGoddess,
      Icons,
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
      penaltyBusy = false, // [ANTI-DOUBLON] Verrou passé depuis App() pendant executePenaltyChoice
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
    } = props || {};

    const I = Icons || window.Icons || {};

    return (
      <>
        {/* [MODALE REÇU CHIEN] */}
        {journalModalOpen && !isGoddess && (
          <div
            onClick={() => setJournalModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-[#111114] border border-[#d4af37]/50 p-5 space-y-3 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div className="font-editorial text-xl font-bold gold-text">
                  Reçu de tribut & journal
                </div>
                <button
                  type="button"
                  onClick={() => setJournalModalOpen(false)}
                  className="p-1 rounded-lg text-[#9e947f] hover:text-[#f7f3e8]"
                >
                  <I.X className="w-4 h-4" />
                </button>
              </div>
              <pre className="text-[11px] whitespace-pre-wrap bg-[#070708] border border-[#2c2518] rounded-2xl p-3.5 text-[#e8e1d1] max-h-[60dvh] overflow-y-auto">
                {typeof buildDogReceiptText === 'function' ? buildDogReceiptText() : ''}
              </pre>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyDogReceipt}
                  className="py-2.5 rounded-xl bg-[#18181d] border border-[#3d321c] text-xs font-bold text-[#e7c86b]"
                >
                  Copier
                </button>
                <button
                  type="button"
                  onClick={handleExportDogReceiptCsv}
                  className="py-2.5 rounded-xl gold-btn text-xs font-extrabold"
                >
                  Export CSV
                </button>
              </div>
            </div>
          </div>
        )}

        {/* [LIGHTBOX PREUVE PHOTO] */}
        {lightboxUrl && (
          <div
            onClick={() => setLightboxUrl(null)}
            className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl w-full flex flex-col items-center gap-3"
            >
              <button
                type="button"
                onClick={() => setLightboxUrl(null)}
                className="self-end px-4 py-2 rounded-xl bg-[#111114] border border-[#d4af37]/50 text-xs font-bold text-[#f7f3e8]"
              >
                Fermer
              </button>
              <img
                src={lightboxUrl}
                alt="Preuve en grand"
                className="max-h-[82dvh] w-auto max-w-full rounded-2xl border border-[#3d321c] object-contain shadow-2xl"
              />
            </div>
          </div>
        )}

        {/* [MODALE DISSOCIATION CHIEN] */}
        {dogToRemove && (
          <div
            onClick={closeRemoveDogModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-dog-modal-title"
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[#111114] border border-rose-800/70 p-5 space-y-4 shadow-2xl"
            >
              <div
                id="remove-dog-modal-title"
                className="font-editorial text-2xl font-bold text-rose-200"
              >
                Dissocier ce chien ?
              </div>
              <p className="text-xs text-[#c7bea9] leading-relaxed">
                Confirmez-vous le retrait de{' '}
                <strong className="text-[#f7f3e8]">{dogToRemove.username}</strong> de votre salon ?
                Son association et son solde de points seront réinitialisés.
              </p>
              {unlinkError && (
                <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-700/60 text-xs text-rose-200">
                  {unlinkError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={removingDog}
                  onClick={closeRemoveDogModal}
                  className="py-2.5 rounded-xl bg-[#18181d] border border-[#2c2518] text-xs font-bold text-[#c7bea9] disabled:opacity-50"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={removingDog}
                  onClick={handleConfirmUnlinkDog}
                  className="py-2.5 rounded-xl bg-rose-900/90 border border-rose-600/60 text-rose-100 text-xs font-extrabold disabled:opacity-50"
                >
                  {removingDog ? 'Retrait...' : 'Confirmer le retrait'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* [MODALE SANCTION] Anti-doublon via penaltyBusy */}
        {penaltyModal && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#111114] border-t sm:border border-[#d4af37]/50 p-5 space-y-3.5 shadow-2xl ios-safe-bottom">
              <div className="w-10 h-1 rounded-full bg-[#3d321c] mx-auto sm:hidden mb-1" />
              <div className="font-editorial text-xl font-bold gold-text">
                {penaltyModal.reasonLabel}
              </div>
              <div className="text-xs text-[#c7bea9]">
                {penaltyImpact?.isRandom ? 'Ordre surprise' : 'Tâche'} :{' '}
                <span className="text-[#f7f3e8] font-semibold">
                  {penaltyModal.inst.title_snapshot}
                </span>
              </div>
              {penaltyImpact && (
                <div className="px-3 py-2 rounded-xl bg-[#070708] border border-[#2c2518] text-[11px] text-[#e7c86b] flex items-center justify-between gap-2 tabular-nums truncate">
                  <span className="truncate">
                    Solde {penaltyImpact.dogName} :{' '}
                    <strong>
                      {penaltyImpact.estimatedDeduct > 0
                        ? `${penaltyImpact.remainingPoints} pts (-${penaltyImpact.estimatedDeduct})`
                        : `${penaltyImpact.currentPoints} pts`}
                    </strong>
                  </span>
                  {!penaltyImpact.isRandom && (
                    <span className="text-[#c7bea9] shrink-0">
                      - {penaltyImpact.remainingPendingDays} j pending restant(s)
                    </span>
                  )}
                </div>
              )}
              {penaltyBusy && (
                <div className="text-xs text-[#e7c86b] bg-[#1f190c] border border-[#d4af37]/40 rounded-xl px-3 py-2">
                  Enregistrement de la sanction en cours…
                </div>
              )}
              <div className="grid grid-cols-1 gap-2 pt-1">
                <button
                  type="button"
                  disabled={penaltyBusy}
                  onClick={() => executePenaltyChoice('wheel')}
                  className="w-full py-3 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                >
                  {penaltyBusy ? 'En cours…' : 'Tourner la roue'}
                </button>
                <button
                  type="button"
                  disabled={penaltyBusy}
                  onClick={() => setPenaltyModal((p) => ({ ...p, showPresetInput: true }))}
                  className="w-full py-3 rounded-xl bg-[#1b160c] border border-[#d4af37]/50 text-[#e7c86b] text-xs font-bold disabled:opacity-50"
                >
                  Punition prédéfinie
                </button>
                <button
                  type="button"
                  disabled={penaltyBusy}
                  onClick={() => executePenaltyChoice('none')}
                  className="w-full py-3 rounded-xl bg-[#18181d] border border-[#2c2518] text-[#c7bea9] text-xs font-bold disabled:opacity-50"
                >
                  {penaltyBusy ? 'En cours…' : 'Ne rien faire'}
                </button>
              </div>
              {penaltyModal.showPresetInput && (
                <div className="space-y-2.5 pt-2 border-t border-[#2c2518]">
                  {punishmentPresets.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] text-[#9e947f] font-semibold">
                        Raccourcis (injection en 1 clic)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {punishmentPresets.map((pr) => (
                          <button
                            key={pr.id}
                            type="button"
                            disabled={penaltyBusy}
                            onClick={() => executePenaltyChoice('preset', pr.label)}
                            className="px-3 py-1.5 rounded-xl bg-[#1f190c] border border-[#d4af37]/50 text-[#f3e1a6] text-xs font-bold hover:bg-[#2b220f] transition disabled:opacity-50"
                          >
                            {pr.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <input
                    type="text"
                    autoFocus
                    disabled={penaltyBusy}
                    placeholder="Ou saisie libre (ex: Tribut 20€)..."
                    value={penaltyModal.presetText}
                    onChange={(e) => setPenaltyModal((p) => ({ ...p, presetText: e.target.value }))}
                    className="w-full bg-[#070708] border border-[#3d321c] rounded-xl px-3.5 py-2.5 text-sm disabled:opacity-50"
                  />
                  <button
                    type="button"
                    disabled={penaltyBusy}
                    onClick={() => executePenaltyChoice('preset', penaltyModal.presetText)}
                    className="w-full py-2.5 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                  >
                    {penaltyBusy ? 'En cours…' : 'Valider la punition prédéfinie'}
                  </button>
                </div>
              )}
              <button
                type="button"
                disabled={penaltyBusy}
                onClick={() => setPenaltyModal(null)}
                className="w-full py-2 rounded-xl text-xs text-[#9e947f] disabled:opacity-50"
              >
                Annuler
              </button>
            </div>
          </div>
        )}

        {/* [POPOVER NOTIFICATIONS] */}
        {notifOpen && (
          <div
            onClick={() => setNotifOpen(false)}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[1px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-md w-[calc(100%-2rem)] mx-auto mt-16 rounded-2xl bg-[#111114] border border-[#3d321c] shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-[#2c2518] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#f7f3e8]">
                  <I.Bell className="w-3.5 h-3.5 text-[#e5c158]" />
                  <span>Notifications</span>
                  {unreadNotificationsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full gold-btn text-[10px] tabular-nums">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {readNotificationsCount > 0 && (
                    <button
                      type="button"
                      disabled={isArchivingNotifs}
                      onClick={() => handleArchiveReadNotifications()}
                      className="text-[11px] text-[#c7bea9] hover:text-[#e7c86b] font-semibold disabled:opacity-50"
                    >
                      {isArchivingNotifs ? 'Archivage…' : 'Archiver lues'}
                    </button>
                  )}
                  {unreadNotificationsCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] text-[#e5c158] hover:underline font-semibold"
                    >
                      Tout lire
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="p-1 rounded-lg text-[#9e947f] hover:text-[#f7f3e8]"
                  >
                    <I.X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#1e1b14]">
                {activeNotifications.length === 0 ? (
                  <div className="p-5 text-center text-xs text-[#9e947f]">
                    Aucune notification.
                  </div>
                ) : (
                  activeNotifications.slice(0, 12).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleNotificationClick(n)}
                      className={`w-full text-left px-4 py-2.5 text-xs flex items-start justify-between gap-3 transition hover:bg-[#221b0e] ${
                        n.is_read ? 'text-[#9e947f] bg-[#111114]' : 'text-[#f7f3e8] bg-[#1c160a]'
                      }`}
                    >
                      <span className="leading-relaxed">{n.message}</span>
                      <span className="text-[10px] text-[#7a7160] shrink-0 tabular-nums mt-0.5">
                        {n.date_label}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* [MODALE PRÉFÉRENCES NOTIFICATIONS] */}
        {notifSettingsOpen && (
          <div
            onClick={() => setNotifSettingsOpen(false)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[#111114] border border-[#d4af37]/50 p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-bold gold-text">
                  Préférences notifications
                </h2>
                <button
                  type="button"
                  onClick={() => setNotifSettingsOpen(false)}
                  className="p-1 rounded-lg text-[#9e947f] hover:text-[#f7f3e8]"
                >
                  <I.X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-3 rounded-xl bg-[#070708] border border-[#2c2518] flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="text-[#9e947f] text-[11px]">Statut Push</div>
                  <div
                    className={`font-bold ${
                      pushEnabled ? 'text-emerald-300' : 'text-[#e7c86b]'
                    }`}
                  >
                    {pushEnabled ? 'Notifications push actives' : 'Notifications push désactivées'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleEnablePush}
                  disabled={pushBusy}
                  className="px-3 py-1.5 rounded-lg gold-btn text-[11px] font-extrabold shrink-0 disabled:opacity-50"
                >
                  {pushBusy ? '...' : pushEnabled ? 'Resync' : 'Activer'}
                </button>
              </div>
              <div className="space-y-2 text-xs">
                {[
                  { key: 'task', label: 'Tâches, rappels -3h & preuves' },
                  { key: 'punishment', label: 'Punitions & roue' },
                  { key: 'reward', label: 'Récompenses / Achats' },
                  { key: 'payment', label: 'Paiements & tributs' },
                  { key: 'points', label: 'Retraits de points' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#070708] border border-[#2c2518] cursor-pointer"
                  >
                    <span className="text-[#f7f3e8] font-medium">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(notifPrefs?.[item.key])}
                      onChange={() => toggleNotifPref(item.key)}
                      className="w-4 h-4 accent-[#d4af37]"
                    />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isArchivingNotifs}
                  onClick={() => handleArchiveReadNotifications()}
                  className="py-2 rounded-xl bg-[#18181d] border border-[#3d321c] text-[11px] font-bold text-[#e7c86b] disabled:opacity-50"
                >
                  Archiver lues
                </button>
                <button
                  type="button"
                  disabled={isArchivingNotifs}
                  onClick={() => handleArchiveReadNotifications({ olderThanDays: 30 })}
                  className="py-2 rounded-xl bg-[#18181d] border border-[#2c2518] text-[11px] font-bold text-[#c7bea9] disabled:opacity-50"
                >
                  Archiver lues (+30j)
                </button>
              </div>
              <button
                type="button"
                onClick={() => setNotifSettingsOpen(false)}
                className="w-full py-2.5 rounded-xl gold-btn text-xs font-extrabold"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  window.AppModals = AppModals;
})();
