(function () {
  function GoddessSection(props) {
    const {
      isGoddess,
      goddessId,
      goddessSubTab = 'payments',
      setGoddessSubTab,
      paymentLinks = [],
      newLink = { platform: '', url: '' },
      setNewLink,
      wishlist = [],
      newWish,
      setNewWish,
      renderPriorityBadge,
      handleUpdateWishlistPriority,
      sortedDates = [],
      newDate = { title: '', date: '', note: '', recurrence: 'none' },
      setNewDate,
      handleCreateImportantDate,
      handleUpdateDateRecurrence,
      getOccurrenceInfo,
      formatDateRecurrence,
      normalizeUrl,
      showToast,
      Icons,
      sb: sbProp,
      runSb,
      loadAllData,
    } = props || {};

    const sb = sbProp || window.sb;
    const links = Array.isArray(paymentLinks) ? paymentLinks : [];
    const dates = Array.isArray(sortedDates) ? sortedDates : [];

    const safeToast = (msg) => {
      if (typeof showToast === 'function') showToast(msg);
    };

    const safeReload = () => {
      if (typeof loadAllData === 'function') loadAllData(false);
    };

    const safeNormalizeUrl = (url) => {
      if (typeof normalizeUrl === 'function') return normalizeUrl(url);
      return url;
    };

    const CreditCardIcon = Icons && Icons.CreditCard ? Icons.CreditCard : null;
    const ExternalLinkIcon = Icons && Icons.ExternalLink ? Icons.ExternalLink : null;
    const CopyIcon = Icons && Icons.Copy ? Icons.Copy : null;
    const TrashIcon = Icons && Icons.Trash ? Icons.Trash : null;
    const CalendarIcon = Icons && Icons.Calendar ? Icons.Calendar : null;

    const subTabs = [
      { id: 'payments', label: 'Paiements' },
      { id: 'wishlist', label: 'Wishlist' },
      { id: 'dates', label: 'Dates' },
    ];

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#111114] border border-[#2c2518]">
          {subTabs.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setGoddessSubTab && setGoddessSubTab(st.id)}
              className={`py-2.5 rounded-xl text-xs font-bold transition ${
                goddessSubTab === st.id
                  ? 'gold-btn'
                  : 'text-[#9e947f] hover:text-[#f7f3e8]'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        {goddessSubTab === 'payments' && (
          <section className="space-y-4">
            <h2 className="font-editorial font-bold text-xl flex items-center gap-2">
              {CreditCardIcon ? (
                <CreditCardIcon className="w-5 h-5 text-[#e5c158]" />
              ) : null}
              Liens de paiement
            </h2>

            {isGoddess && (
             <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!sb || typeof runSb !== 'function') return;
                  const platform = String((newLink && newLink.platform) || '').trim();
                  const url = safeNormalizeUrl((newLink && newLink.url) || '');
                  const payload = {
                    goddess_id: goddessId,
                    platform,
                    label: platform,
                    url,
                  };
                  let { error } = await sb.from('payment_links').insert(payload);
                  if (error && /column .*label/i.test(error.message || '')) {
                    const { label, ...withoutLabel } = payload;
                    error = (await sb.from('payment_links').insert(withoutLabel)).error;
                  }
                  if (error) {
                    safeToast('Erreur : ' + error.message);
                    return;
                  }
                  safeToast('Lien ajouté !');
                  if (typeof setNewLink === 'function') {
                    setNewLink({ platform: '', url: '' });
                  }
                  safeReload();
                }}
                className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Ex: Revolut, PayPal, Lydia..."
                    value={(newLink && newLink.platform) || ''}
                    onChange={(e) =>
                      setNewLink &&
                      setNewLink((prev) => ({ ...(prev || {}), platform: e.target.value }))
                    }
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Lien (https://...)"
                    value={(newLink && newLink.url) || ''}
                    onChange={(e) =>
                      setNewLink &&
                      setNewLink((prev) => ({ ...(prev || {}), url: e.target.value }))
                    }
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl gold-btn text-xs font-extrabold"
                >
                  Ajouter ce lien
                </button>
              </form>
            )}

            {links.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#9e947f] bg-[#111114] rounded-2xl border border-[#2c2518]">
                Aucun lien de paiement configuré.
              </div>
            ) : (
              links.map((l) => (
                <div
                  key={l.id}
                  className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm">{l.platform}</div>
                    <div className="text-xs text-[#9e947f] truncate">{l.url}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl gold-btn text-xs font-extrabold flex items-center gap-1"
                    >
                      Ouvrir
                      {ExternalLinkIcon ? (
                        <ExternalLinkIcon className="w-3.5 h-3.5" />
                      ) : null}
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          typeof navigator !== 'undefined' &&
                          navigator.clipboard &&
                          typeof navigator.clipboard.writeText === 'function'
                        ) {
                          navigator.clipboard.writeText(l.url);
                        }
                        safeToast('Lien copié !');
                      }}
                      className="p-2 rounded-xl bg-[#18181d] text-[#c7bea9]"
                    >
                      {CopyIcon ? <CopyIcon className="w-4 h-4" /> : 'Copier'}
                    </button>
                    {isGoddess && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!sb || typeof runSb !== 'function') return;
                          await runSb(sb.from('payment_links').delete().eq('id', l.id));
                          safeReload();
                        }}
                        className="p-2 rounded-xl text-[#9e947f] hover:text-rose-400"
                      >
                        {TrashIcon ? <TrashIcon className="w-4 h-4" /> : 'Suppr.'}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {goddessSubTab === 'wishlist' && window.WishlistSection && (
          <window.WishlistSection
            isGoddess={isGoddess}
            goddessId={goddessId}
            wishlist={wishlist}
            newWish={newWish}
            setNewWish={setNewWish}
            Icons={Icons}
            sb={sb}
            runSb={runSb}
            loadAllData={loadAllData}
            normalizeUrl={normalizeUrl}
            renderPriorityBadge={renderPriorityBadge}
            handleUpdateWishlistPriority={handleUpdateWishlistPriority}
          />
        )}

        {goddessSubTab === 'dates' && (
          <section className="space-y-4">
            <h2 className="font-editorial font-bold text-xl flex items-center gap-2">
              {CalendarIcon ? (
                <CalendarIcon className="w-5 h-5 text-[#e5c158]" />
              ) : null}
              Dates importantes
            </h2>

            {isGoddess && (
              <form
                onSubmit={handleCreateImportantDate}
                className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Titre (ex: Anniversaire)"
                    value={(newDate && newDate.title) || ''}
                    onChange={(e) =>
                      setNewDate &&
                      setNewDate((prev) => ({ ...(prev || {}), title: e.target.value }))
                    }
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2 text-sm"
                  />
                  <input
                    type="date"
                    required
                    value={(newDate && newDate.date) || ''}
                    onChange={(e) =>
                      setNewDate &&
                      setNewDate((prev) => ({ ...(prev || {}), date: e.target.value }))
                    }
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Note"
                    value={(newDate && newDate.note) || ''}
                    onChange={(e) =>
                      setNewDate &&
                      setNewDate((prev) => ({ ...(prev || {}), note: e.target.value }))
                    }
                    className="sm:col-span-2 bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2 text-sm"
                  />
                  <select
                    value={(newDate && newDate.recurrence) || 'none'}
                    onChange={(e) =>
                      setNewDate &&
                      setNewDate((prev) => ({
                        ...(prev || {}),
                        recurrence: e.target.value,
                      }))
                    }
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-xs font-semibold text-[#e7c86b]"
                  >
                    <option value="none">Ponctuelle</option>
                    <option value="monthly">Tous les mois</option>
                    <option value="yearly">Tous les ans</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl gold-btn text-xs font-extrabold"
                >
                  Ajouter la date
                </button>
              </form>
            )}

            {dates.map((d) => {
              const info =
                typeof getOccurrenceInfo === 'function'
                  ? getOccurrenceInfo(d.event_date, d.recurrence || 'none')
                  : { days: 0, isPast: false, nextIso: d.event_date };

              const badgeLabel =
                info.days === 0
                  ? "Aujourd'hui !"
                  : info.days > 0
                  ? `J-${info.days}`
                  : `Passée (${Math.abs(info.days)}j)`;

              const badgeClass =
                info.days === 0
                  ? 'gold-btn'
                  : info.isPast
                  ? 'bg-[#18181d] text-[#9e947f]'
                  : 'bg-[#1f190c] border border-[#d4af37]/40 text-[#e7c86b]';

              const recurrenceLabel =
                typeof formatDateRecurrence === 'function'
                  ? formatDateRecurrence(d.recurrence)
                  : d.recurrence;

              return (
                <div
                  key={d.id}
                  className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm flex items-center gap-2 flex-wrap">
                      <span>{d.title}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold tabular-nums ${badgeClass}`}
                      >
                        {badgeLabel}
                      </span>
                      {d.recurrence && d.recurrence !== 'none' && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#18181d] border border-[#3d321c] text-[#e7c86b]">
                          {recurrenceLabel}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#9e947f] mt-0.5 tabular-nums">
                      {info.nextIso}
                      {d.recurrence &&
                      d.recurrence !== 'none' &&
                      info.nextIso !== d.event_date
                        ? ` (init. ${d.event_date})`
                        : ''}
                      {d.note ? ` • ${d.note}` : ''}
                    </div>
                  </div>

                  {isGoddess && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        value={d.recurrence || 'none'}
                        onChange={(e) =>
                          handleUpdateDateRecurrence &&
                          handleUpdateDateRecurrence(d, e.target.value)
                        }
                        className="bg-[#070708] border border-[#2c2518] rounded-lg px-2 py-1 text-[11px] text-[#e7c86b]"
                        title="Modifier la récurrence"
                      >
                        <option value="none">Ponct.</option>
                        <option value="monthly">Mois</option>
                        <option value="yearly">An</option>
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!sb || typeof runSb !== 'function') return;
                          await runSb(sb.from('important_dates').delete().eq('id', d.id));
                          safeReload();
                        }}
                        className="p-2 text-[#9e947f] hover:text-rose-400"
                      >
                        {TrashIcon ? <TrashIcon className="w-4 h-4" /> : 'Suppr.'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}
      </div>
    );
  }

  window.GoddessSection = GoddessSection;
})();
