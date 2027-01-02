(function () {
  // [REACT] Hooks locaux du composant Déesse (liens, wishlist, dates)
  const { useState, useEffect, useMemo, useRef } = window.React || React;

  const MONTHS_FR = [
    'janv.',
    'févr.',
    'mars',
    'avr.',
    'mai',
    'juin',
    'juil.',
    'août',
    'sept.',
    'oct.',
    'nov.',
    'déc.',
  ];

  // [FORMATAGE] Date ISO (YYYY-MM-DD) -> "1er janv." / "14 mars"
  function formatShortDate(iso) {
    if (!iso || typeof iso !== 'string') return '';
    const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return iso;
    const day = Number(match[3]);
    const monthIdx = Number(match[2]) - 1;
    const monthLabel = MONTHS_FR[monthIdx] || match[2];
    const dayLabel = day === 1 ? '1er' : String(day);
    return `${dayLabel} ${monthLabel}`;
  }

  // [SÉCURITÉ URL] Accepte uniquement http/https ou domaine sans schéma
  function getSafeHref(rawUrl, normalizeUrl) {
    const raw = String(rawUrl || '').trim();
    if (!raw) return null;
    const normalized =
      typeof normalizeUrl === 'function' ? String(normalizeUrl(raw) || '').trim() : raw;
    if (/^https?:\/\//i.test(normalized)) return normalized;
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(normalized)) {
      return `https://${normalized}`;
    }
    return null;
  }

  // [FORMATAGE] Affichage compact d'une URL dans les cartes
  function formatDisplayUrl(rawUrl) {
    const str = String(rawUrl || '').trim();
    if (!str) return '';
    try {
      const parsed = new URL(/^https?:\/\//i.test(str) ? str : `https://${str}`);
      const host = parsed.hostname.replace(/^www\./i, '');
      const path = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '';
      const clean = `${host}${path}`;
      return clean.length > 42 ? `${clean.slice(0, 41)}…` : clean;
    } catch (e) {
      const stripped = str.replace(/^https?:\/\/(www\.)?/i, '').split('?')[0];
      return stripped.length > 42 ? `${stripped.slice(0, 41)}…` : stripped;
    }
  }

  function GoddessSection(props) {
    const {
      isGoddess,
      goddessId,
      goddessSubTab = 'payments',
      setGoddessSubTab,
      paymentLinks = [],
      payments = [],
      newLink = { platform: '', url: '' },
      setNewLink,
      wishlist = [],
      newWish = { title: '', price: '', url: '', priority: 'normal' },
      setNewWish,
      renderPriorityBadge,
      handleUpdateWishlistPriority,
      renderWishlistForm,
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

    // [ÉTATS UI & ANTI-DOUBLON] Reset garantis via try / finally
    const [showLinkModal, setShowLinkModal] = useState(false);
    const [showWishModal, setShowWishModal] = useState(false);
    const [showDateModal, setShowDateModal] = useState(false);
    const [copiedLinkId, setCopiedLinkId] = useState(null);
    const [dateFilter, setDateFilter] = useState('all'); // all | upcoming | past
    const [currentUserId, setCurrentUserId] = useState(null);
    const [memberNamesById, setMemberNamesById] = useState({});

    const [busyLinkSubmit, setBusyLinkSubmit] = useState(false); // Création lien paiement
    const [busyDeleteLinkId, setBusyDeleteLinkId] = useState(null); // Suppression lien (par l.id)
    const [busyWishSubmit, setBusyWishSubmit] = useState(false); // Création wishlist (fallback)
    const [busyDateSubmit, setBusyDateSubmit] = useState(false); // Création date importante
    const [busyDateId, setBusyDateId] = useState(null); // Récurrence / Suppression date (par d.id)

    const copyTimerRef = useRef(null);

    const sb = sbProp || window.sb;
    const links = Array.isArray(paymentLinks) ? paymentLinks : [];
    const paymentItems = Array.isArray(payments) ? payments : [];
    const wishItems = Array.isArray(wishlist) ? wishlist : [];
    const dates = Array.isArray(sortedDates) ? sortedDates : [];

    // [PROFILS] Chargement de l'utilisateur courant et des noms de membres pour la wishlist
    useEffect(() => {
      let cancelled = false;
      if (!sb) return;

      (async () => {
        try {
          if (sb.auth?.getUser) {
            const { data } = await sb.auth.getUser();
            if (!cancelled && data?.user?.id) {
              setCurrentUserId(data.user.id);
            }
          }
          const { data: profiles, error } = await sb
            .from('profiles')
            .select('*')
            .limit(100);
          if (!cancelled && !error && Array.isArray(profiles)) {
            const map = {};
            for (const p of profiles) {
              if (p?.id) {
                map[p.id] =
                  p.display_name || p.username || p.pseudo || p.full_name || p.email || null;
              }
            }
            setMemberNamesById(map);
          }
        } catch (_) {
          // Repli silencieux sur l'ID raccourci si la table profiles n'est pas lisible
        }
      })();

      return () => {
        cancelled = true;
      };
    }, [sb]);

    // [ACCESSIBILITÉ MODALES] Verrouille le scroll et ferme sur Echap
    useEffect(() => {
      const isModalOpen = showLinkModal || showWishModal || showDateModal;
      if (!isModalOpen) return;

      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const onKeyDown = (e) => {
        if (e.key === 'Escape') {
          if (busyLinkSubmit || busyWishSubmit || busyDateSubmit) return;
          setShowLinkModal(false);
          setShowWishModal(false);
          setShowDateModal(false);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener('keydown', onKeyDown);
      };
    }, [showLinkModal, showWishModal, showDateModal, busyLinkSubmit, busyWishSubmit, busyDateSubmit]);

    useEffect(() => {
      return () => {
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      };
    }, []);

    const safeToast = (msg) => {
      if (typeof showToast === 'function') showToast(msg);
    };

    const safeReload = () => {
      if (typeof loadAllData === 'function') loadAllData(false);
    };

    const handleCopyLink = async (link) => {
      const textToCopy = getSafeHref(link.url, normalizeUrl) || String(link.url || '');
      try {
        if (
          typeof navigator !== 'undefined' &&
          navigator.clipboard &&
          typeof navigator.clipboard.writeText === 'function'
        ) {
          await navigator.clipboard.writeText(textToCopy);
        }
        setCopiedLinkId(link.id);
        safeToast('Lien copié !');
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => {
          setCopiedLinkId((prev) => (prev === link.id ? null : prev));
        }, 1800);
      } catch (e) {
        safeToast('Impossible de copier le lien.');
      }
    };

    const enrichedDates = useMemo(() => {
      return dates.map((d) => {
        const info =
          typeof getOccurrenceInfo === 'function'
            ? getOccurrenceInfo(d.event_date, d.recurrence || 'none')
            : { days: 0, isPast: false, nextIso: d.event_date };
        return { item: d, info };
      });
    }, [dates, getOccurrenceInfo]);

    const upcomingDates = useMemo(
      () => enrichedDates.filter((entry) => !entry.info.isPast),
      [enrichedDates]
    );

    const pastDates = useMemo(
      () => enrichedDates.filter((entry) => entry.info.isPast),
      [enrichedDates]
    );

    const nextUpcomingDateId = useMemo(() => {
      if (upcomingDates.length === 0) return null;
      const sorted = [...upcomingDates].sort((a, b) => a.info.days - b.info.days);
      return sorted[0]?.item?.id ?? null;
    }, [upcomingDates]);

    const hasImminentDate = useMemo(
      () => upcomingDates.some((entry) => entry.info.days >= 0 && entry.info.days <= 3),
      [upcomingDates]
    );

    const visibleDates = useMemo(() => {
      if (dateFilter === 'upcoming') return upcomingDates;
      if (dateFilter === 'past') return pastDates;
      return enrichedDates;
    }, [dateFilter, enrichedDates, upcomingDates, pastDates]);

    const CreditCardIcon = Icons && Icons.CreditCard ? Icons.CreditCard : null;
    const ExternalLinkIcon = Icons && Icons.ExternalLink ? Icons.ExternalLink : null;
    const CopyIcon = Icons && Icons.Copy ? Icons.Copy : null;
    const TrashIcon = Icons && Icons.Trash ? Icons.Trash : null;
    const CalendarIcon = Icons && Icons.Calendar ? Icons.Calendar : null;
    const PlusIcon = Icons && Icons.Plus ? Icons.Plus : null;

    const subTabs = [
      { id: 'payments', label: 'Paiements', count: links.length, alert: false },
      { id: 'wishlist', label: 'Wishlist', count: wishItems.length, alert: false },
      { id: 'dates', label: 'Dates', count: dates.length, alert: hasImminentDate },
    ];

    return (
      <div className="space-y-5">
        {/* ==================== SOUS-ONGLETS ==================== */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#111114] border border-[#2c2518]">
          {subTabs.map((st) => {
            const isActive = goddessSubTab === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setGoddessSubTab && setGoddessSubTab(st.id)}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold transition inline-flex items-center justify-center gap-1.5 ${
                  isActive ? 'gold-btn' : 'text-[#9e947f] hover:text-[#f7f3e8]'
                }`}
              >
                <span className="truncate">{st.label}</span>
                <span
                  className={`text-[10px] tabular-nums ${
                    isActive ? 'opacity-80' : 'text-[#7a7160]'
                  }`}
                >
                  ({st.count})
                </span>
                {st.alert && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isActive ? 'bg-[#111114]' : 'bg-[#e7c86b]'
                    }`}
                    aria-label="Échéance proche"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* ==================== PAIEMENTS ==================== */}
        {goddessSubTab === 'payments' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial font-bold text-xl flex items-center gap-2 min-w-0">
                {CreditCardIcon ? (
                  <CreditCardIcon className="w-5 h-5 text-[#e5c158] shrink-0" />
                ) : null}
                <span className="truncate">Liens de paiement</span>
              </h2>
              {isGoddess && (
                <button
                  type="button"
                  onClick={() => setShowLinkModal(true)}
                  className="px-3 py-2 rounded-xl gold-btn text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
                >
                  {PlusIcon ? <PlusIcon className="w-3.5 h-3.5" /> : null}
                  Ajouter
                </button>
              )}
            </div>

            {links.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#9e947f] bg-[#111114] rounded-2xl border border-[#2c2518]">
                Aucun lien de paiement configuré.
              </div>
            ) : (
              <div className="space-y-2.5">
                {links.map((l) => {
                  const safeHref = getSafeHref(l.url, normalizeUrl);
                  const displayUrl = formatDisplayUrl(l.url);
                  const isCopied = copiedLinkId === l.id;
                  const isDeleting = busyDeleteLinkId === l.id;

                  return (
                    <div
                      key={l.id}
                      className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#f7f3e8] truncate">
                          {l.platform}
                        </div>
                        <div className="text-xs text-[#9e947f] truncate" title={l.url}>
                          {displayUrl || l.url}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {safeHref ? (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3.5 py-2 rounded-xl gold-btn text-xs font-extrabold flex items-center gap-1"
                          >
                            Ouvrir
                            {ExternalLinkIcon ? (
                              <ExternalLinkIcon className="w-3.5 h-3.5" />
                            ) : null}
                          </a>
                        ) : (
                          <span className="px-2.5 py-2 rounded-xl bg-[#18181d] border border-rose-800/50 text-[11px] text-rose-300 font-semibold">
                            Lien invalide
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopyLink(l)}
                          aria-label={`Copier le lien ${l.platform}`}
                          className={`px-2.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition ${
                            isCopied
                              ? 'bg-emerald-950/80 border border-emerald-700/60 text-emerald-300'
                              : 'bg-[#18181d] border border-transparent text-[#c7bea9]'
                          }`}
                        >
                          {isCopied ? (
                            <span>Copié ✓</span>
                          ) : CopyIcon ? (
                            <CopyIcon className="w-4 h-4" />
                          ) : (
                            'Copier'
                          )}
                        </button>
                        {isGoddess && (
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={async () => {
                              if (!sb || typeof runSb !== 'function' || isDeleting) return;
                              if (
                                typeof window !== 'undefined' &&
                                !window.confirm(`Supprimer le lien « ${l.platform} » ?`)
                              ) {
                                return;
                              }
                              setBusyDeleteLinkId(l.id);
                              try {
                                const ok = await runSb(
                                  sb.from('payment_links').delete().eq('id', l.id),
                                  'Lien supprimé.'
                                );
                                if (ok) safeReload();
                              } finally {
                                setBusyDeleteLinkId((prev) => (prev === l.id ? null : prev));
                              }
                            }}
                            aria-label={`Supprimer le lien ${l.platform}`}
                            className="p-2 rounded-xl text-[#9e947f] hover:text-rose-400 disabled:opacity-50"
                          >
                            {isDeleting ? (
                              <span className="text-[10px]">…</span>
                            ) : TrashIcon ? (
                              <TrashIcon className="w-4 h-4" />
                            ) : (
                              'Suppr.'
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* [MODALE LIEN] Anti-doublon: busyLinkSubmit */}
        {showLinkModal && isGoddess && (
          <div
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
            onClick={() => !busyLinkSubmit && setShowLinkModal(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md p-5 rounded-3xl bg-[#111114] border border-[#3d321c] space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial font-bold text-xl">Ajouter un lien de paiement</h3>
                <button
                  type="button"
                  disabled={busyLinkSubmit}
                  onClick={() => setShowLinkModal(false)}
                  className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] text-xs text-[#c7bea9] disabled:opacity-50"
                >
                  Fermer
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!sb || !goddessId || busyLinkSubmit) return;
                  const platform = String((newLink && newLink.platform) || '').trim();
                  const safeUrl = getSafeHref((newLink && newLink.url) || '', normalizeUrl);
                  if (!safeUrl) {
                    safeToast('URL invalide (utilisez https://...)');
                    return;
                  }
                  setBusyLinkSubmit(true);
                  try {
                    const payload = {
                      goddess_id: goddessId,
                      platform,
                      label: platform,
                      url: safeUrl,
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
                    setShowLinkModal(false);
                    safeReload();
                  } finally {
                    setBusyLinkSubmit(false);
                  }
                }}
                className="space-y-2.5"
              >
                <input
                  type="text"
                  required
                  placeholder="Plateforme (Ex: Revolut, PayPal, Lydia...)"
                  value={(newLink && newLink.platform) || ''}
                  onChange={(e) =>
                    setNewLink &&
                    setNewLink((prev) => ({ ...(prev || {}), platform: e.target.value }))
                  }
                  className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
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
                  className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
                />
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyLinkSubmit}
                    onClick={() => setShowLinkModal(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#18181d] border border-[#2c2518] text-xs font-semibold text-[#c7bea9] disabled:opacity-50"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={busyLinkSubmit}
                    className="flex-1 py-2.5 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                  >
                    {busyLinkSubmit ? 'En cours…' : 'Ajouter ce lien'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==================== WISHLIST ==================== */}
        {goddessSubTab === 'wishlist' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial font-bold text-xl truncate">Wishlist</h2>
              {isGoddess && (
                <button
                  type="button"
                  onClick={() => setShowWishModal(true)}
                  className="px-3 py-2 rounded-xl gold-btn text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
                >
                  {PlusIcon ? <PlusIcon className="w-3.5 h-3.5" /> : null}
                  Ajouter
                </button>
              )}
            </div>

            {window.WishlistSection ? (
              <window.WishlistSection
                isGoddess={isGoddess}
                goddessId={goddessId}
                wishlist={wishItems}
                payments={paymentItems}
                newWish={newWish}
                setNewWish={setNewWish}
                Icons={Icons}
                sb={sb}
                runSb={runSb}
                loadAllData={loadAllData}
                normalizeUrl={normalizeUrl}
                renderPriorityBadge={renderPriorityBadge}
                handleUpdateWishlistPriority={handleUpdateWishlistPriority}
                currentUserId={currentUserId}
                memberNamesById={memberNamesById}
                hideInlineForm={true}
                hideHeader={true}
                isAddModalOpen={showWishModal}
                onCloseAddModal={() => setShowWishModal(false)}
              />
            ) : (
              <div className="p-6 text-center text-sm text-[#9e947f] bg-[#111114] rounded-2xl border border-[#2c2518]">
                Le module Wishlist n&apos;est pas encore chargé.
              </div>
            )}
          </section>
        )}

        {/* [MODALE WISHLIST] Anti-doublon: busyWishSubmit */}
        {showWishModal && isGoddess && (
          <div
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
            onClick={() => !busyWishSubmit && setShowWishModal(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md p-5 rounded-3xl bg-[#111114] border border-[#3d321c] space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial font-bold text-xl">Ajouter à la wishlist</h3>
                <button
                  type="button"
                  disabled={busyWishSubmit}
                  onClick={() => setShowWishModal(false)}
                  className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] text-xs text-[#c7bea9] disabled:opacity-50"
                >
                  Fermer
                </button>
              </div>

              {typeof renderWishlistForm === 'function' ? (
                renderWishlistForm({ onSuccess: () => setShowWishModal(false) })
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!sb || !goddessId || busyWishSubmit) return;
                    const title = String((newWish && newWish.title) || '').trim();
                    if (!title) return;
                    setBusyWishSubmit(true);
                    try {
                      const price = Number((newWish && newWish.price) || 0) || 0;
                      const isCagnotte = Boolean(newWish && newWish.isCagnotte);
                      if (isCagnotte && (!Number.isFinite(price) || price <= 0)) {
                        safeToast('Indiquez un prix supérieur à 0 € pour activer le mode cagnotte.');
                        return;
                      }
                      const rawUrl = String((newWish && newWish.url) || '').trim();
                      const safeUrl = rawUrl ? getSafeHref(rawUrl, normalizeUrl) : null;
                      const priority = (newWish && newWish.priority) || 'normal';
                      const payload = {
                        goddess_id: goddessId,
                        title,
                        price,
                        url: safeUrl || rawUrl || null,
                        priority,
                      };
                      if (isCagnotte) payload.is_cagnotte = true;
                      const { error } = await sb.from('wishlist_items').insert(payload);
                      if (error) {
                        safeToast('Erreur : ' + error.message);
                        return;
                      }
                      safeToast(isCagnotte ? 'Souhait ajouté en mode cagnotte !' : 'Souhait ajouté !');
                      if (typeof setNewWish === 'function') {
                        setNewWish({ title: '', price: '', url: '', priority: 'normal', isCagnotte: false });
                      }
                      setShowWishModal(false);
                      safeReload();
                    } finally {
                      setBusyWishSubmit(false);
                    }
                  }}
                  className="space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Article souhaité"
                      value={(newWish && newWish.title) || ''}
                      onChange={(e) =>
                        setNewWish &&
                        setNewWish((prev) => ({ ...(prev || {}), title: e.target.value }))
                      }
                      className="sm:col-span-2 bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
                    />
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      placeholder="Prix €"
                      value={(newWish && newWish.price) || ''}
                      required={Boolean(newWish && newWish.isCagnotte)}
                      min={newWish && newWish.isCagnotte ? '0.01' : '0'}
                      onChange={(e) =>
                        setNewWish &&
                        setNewWish((prev) => ({ ...(prev || {}), price: e.target.value }))
                      }
                      className="bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <label className="flex items-start gap-2 rounded-xl bg-[#070708] border border-[#2c2518] px-3 py-2.5 text-xs text-[#c7bea9]">
                    <input
                      type="checkbox"
                      checked={Boolean(newWish && newWish.isCagnotte)}
                      onChange={(e) =>
                        setNewWish &&
                        setNewWish((prev) => ({ ...(prev || {}), isCagnotte: e.target.checked }))
                      }
                      className="mt-0.5 accent-[#d4af37]"
                    />
                    <span>
                      Activer le mode cagnotte
                      <span className="block text-[11px] text-[#9e947f] mt-0.5">
                        Un prix est requis. Les chiens pourront choisir cet article lors d’un paiement.
                      </span>
                    </span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Lien boutique (optionnel)"
                      value={(newWish && newWish.url) || ''}
                      onChange={(e) =>
                        setNewWish &&
                        setNewWish((prev) => ({ ...(prev || {}), url: e.target.value }))
                      }
                      className="sm:col-span-2 bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
                    />
                    <select
                      value={(newWish && newWish.priority) || 'normal'}
                      onChange={(e) =>
                        setNewWish &&
                        setNewWish((prev) => ({ ...(prev || {}), priority: e.target.value }))
                      }
                      className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2.5 text-sm text-[#e7c86b]"
                    >
                      <option value="urgent">Prioritaire</option>
                      <option value="normal">Normal</option>
                      <option value="high">Peu important</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyWishSubmit}
                      onClick={() => setShowWishModal(false)}
                      className="px-4 py-2.5 rounded-xl bg-[#18181d] border border-[#2c2518] text-xs font-semibold text-[#c7bea9] disabled:opacity-50"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={busyWishSubmit}
                      className="flex-1 py-2.5 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                    >
                      {busyWishSubmit ? 'En cours…' : 'Ajouter à la wishlist'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* ==================== DATES IMPORTANTES ==================== */}
        {goddessSubTab === 'dates' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-editorial font-bold text-xl flex items-center gap-2 min-w-0">
                {CalendarIcon ? (
                  <CalendarIcon className="w-5 h-5 text-[#e5c158] shrink-0" />
                ) : null}
                <span className="truncate">Dates importantes</span>
              </h2>
              {isGoddess && (
                <button
                  type="button"
                  onClick={() => setShowDateModal(true)}
                  className="px-3 py-2 rounded-xl gold-btn text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
                >
                  {PlusIcon ? <PlusIcon className="w-3.5 h-3.5" /> : null}
                  Ajouter
                </button>
              )}
            </div>

            {dates.length > 0 && pastDates.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { id: 'all', label: `Toutes (${enrichedDates.length})` },
                  { id: 'upcoming', label: `À venir (${upcomingDates.length})` },
                  { id: 'past', label: `Passées (${pastDates.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDateFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                      dateFilter === tab.id
                        ? 'gold-btn border-transparent'
                        : 'bg-[#111114] border-[#2c2518] text-[#c7bea9]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {visibleDates.length === 0 ? (
              <div className="p-6 text-center text-sm text-[#9e947f] bg-[#111114] rounded-2xl border border-[#2c2518]">
                {dates.length === 0
                  ? 'Aucune date importante enregistrée.'
                  : 'Aucune date dans ce filtre.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleDates.map(({ item: d, info }) => {
                  const isNext = d.id === nextUpcomingDateId;
                  const isDateBusy = busyDateId === d.id;
                  const badgeLabel =
                    info.days === 0
                      ? "Aujourd'hui !"
                      : info.days > 0
                      ? `J-${info.days}`
                      : `Passée (${Math.abs(info.days)}j)`;

                  const badgeClass =
                    info.days === 0 || isNext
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
                      className={`p-4 rounded-2xl border space-y-3 ${
                        info.isPast
                          ? 'bg-[#0b0b0e] border-[#241f16]'
                          : isNext
                          ? 'bg-gradient-to-br from-[#231b0b] to-[#111114] border-[#d4af37]/45'
                          : 'bg-[#111114] border-[#2c2518]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          {isNext && !info.isPast && (
                            <div className="text-[10px] uppercase tracking-[0.18em] text-[#e7c86b] font-bold">
                              Prochaine échéance
                            </div>
                          )}
                          <div className="font-bold text-sm text-[#f7f3e8] truncate mt-0.5">
                            {d.title}
                          </div>
                          <div className="text-xs text-[#c7bea9] tabular-nums line-clamp-2">
                            <span title={info.nextIso}>{formatShortDate(info.nextIso)}</span>
                            {d.recurrence &&
                            d.recurrence !== 'none' &&
                            info.nextIso !== d.event_date ? (
                              <span title={d.event_date}>
                                {' '}
                                (init. {formatShortDate(d.event_date)})
                              </span>
                            ) : null}
                            {d.note ? ` • ${d.note}` : ''}
                          </div>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-extrabold tabular-nums shrink-0 ${badgeClass}`}
                        >
                          {badgeLabel}
                        </span>
                      </div>

                      {isGoddess && (
                        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#3d321c]/60">
                          <div className="min-w-0">
                            {d.recurrence && d.recurrence !== 'none' ? (
                              <span className="text-[10px] px-2.5 py-1 rounded-full bg-[#18181d] border border-[#3d321c] text-[#e7c86b] inline-block">
                                {recurrenceLabel}
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#9e947f]">Ponctuelle</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <select
                              disabled={isDateBusy}
                              value={d.recurrence || 'none'}
                              onChange={async (e) => {
                                if (isDateBusy || typeof handleUpdateDateRecurrence !== 'function') {
                                  return;
                                }
                                setBusyDateId(d.id);
                                try {
                                  await handleUpdateDateRecurrence(d, e.target.value);
                                } finally {
                                  setBusyDateId((prev) => (prev === d.id ? null : prev));
                                }
                              }}
                              aria-label={`Récurrence pour ${d.title}`}
                              className="bg-[#070708] border border-[#2c2518] rounded-lg px-2 py-1 text-[11px] text-[#e7c86b] disabled:opacity-50"
                              title="Modifier la récurrence"
                            >
                              <option value="none">Ponct.</option>
                              <option value="monthly">Mois</option>
                              <option value="yearly">An</option>
                            </select>
                            <button
                              type="button"
                              disabled={isDateBusy}
                              onClick={async () => {
                                if (!sb || typeof runSb !== 'function' || isDateBusy) return;
                                if (
                                  typeof window !== 'undefined' &&
                                  !window.confirm(`Supprimer la date « ${d.title} » ?`)
                                ) {
                                  return;
                                }
                                setBusyDateId(d.id);
                                try {
                                  const ok = await runSb(
                                    sb.from('important_dates').delete().eq('id', d.id),
                                    'Date supprimée.'
                                  );
                                  if (ok) safeReload();
                                } finally {
                                  setBusyDateId((prev) => (prev === d.id ? null : prev));
                                }
                              }}
                              aria-label={`Supprimer la date ${d.title}`}
                              className="p-2 text-[#9e947f] hover:text-rose-400 disabled:opacity-50"
                            >
                              {isDateBusy ? (
                                <span className="text-[10px]">…</span>
                              ) : TrashIcon ? (
                                <TrashIcon className="w-4 h-4" />
                              ) : (
                                'Suppr.'
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* [MODALE DATE] Anti-doublon: busyDateSubmit */}
        {showDateModal && isGoddess && (
          <div
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
            onClick={() => !busyDateSubmit && setShowDateModal(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md p-5 rounded-3xl bg-[#111114] border border-[#3d321c] space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial font-bold text-xl">Ajouter une date importante</h3>
                <button
                  type="button"
                  disabled={busyDateSubmit}
                  onClick={() => setShowDateModal(false)}
                  className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] text-xs text-[#c7bea9] disabled:opacity-50"
                >
                  Fermer
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (busyDateSubmit) return;
                  setBusyDateSubmit(true);
                  try {
                    if (typeof handleCreateImportantDate === 'function') {
                      const res = await handleCreateImportantDate(e);
                      if (res !== false) setShowDateModal(false);
                    } else {
                      setShowDateModal(false);
                    }
                  } finally {
                    setBusyDateSubmit(false);
                  }
                }}
                className="space-y-2.5"
              >
                <input
                  type="text"
                  required
                  placeholder="Titre (ex: Anniversaire)"
                  value={(newDate && newDate.title) || ''}
                  onChange={(e) =>
                    setNewDate &&
                    setNewDate((prev) => ({ ...(prev || {}), title: e.target.value }))
                  }
                  className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    value={(newDate && newDate.date) || ''}
                    onChange={(e) =>
                      setNewDate &&
                      setNewDate((prev) => ({ ...(prev || {}), date: e.target.value }))
                    }
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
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
                <input
                  type="text"
                  placeholder="Note (optionnel)"
                  value={(newDate && newDate.note) || ''}
                  onChange={(e) =>
                    setNewDate &&
                    setNewDate((prev) => ({ ...(prev || {}), note: e.target.value }))
                  }
                  className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
                />
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyDateSubmit}
                    onClick={() => setShowDateModal(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#18181d] border border-[#2c2518] text-xs font-semibold text-[#c7bea9] disabled:opacity-50"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={busyDateSubmit}
                    className="flex-1 py-2.5 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                  >
                    {busyDateSubmit ? 'En cours…' : 'Ajouter la date'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  window.GoddessSection = GoddessSection;
})();
