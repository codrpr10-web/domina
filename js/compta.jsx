(function () {
  // [REACT] Hooks locaux du composant comptabilité / tributs
  const { useState, useEffect, useMemo } = window.React || React;

  // [CONSTANTES] Libellés courts des mois pour l'affichage FR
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

  // [FORMATAGE] Montant en euros (sans décimales inutiles si entier)
  function formatEur(value) {
    const num = Number(value) || 0;
    const hasDecimals = Math.abs(num % 1) > 0.001;
    return `${num.toLocaleString('fr-FR', {
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    })} €`;
  }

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

  // [FORMATAGE] Résumé textuel d'une plage de dates pour l'export CSV
  function formatDateRangeLabel(fromDate, toDate) {
    const fromLabel = formatShortDate(fromDate);
    const toLabel = formatShortDate(toDate);
    if (fromLabel && toLabel) return `du ${fromLabel} au ${toLabel}`;
    if (fromLabel) return `à partir du ${fromLabel}`;
    if (toLabel) return `jusqu'au ${toLabel}`;
    return null;
  }

  // [DATES] Conversion Date locale -> YYYY-MM-DD
  function toLocalIsoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // [EXPORT] Raccourcis de dates (30 derniers jours, mois en cours, effacer)
  function applyExportDatePreset(preset, { todayIso, setCsvFromDate, setCsvToDate }) {
    if (typeof setCsvFromDate !== 'function' || typeof setCsvToDate !== 'function') return;

    if (preset === 'clear') {
      setCsvFromDate('');
      setCsvToDate('');
      return;
    }

    const baseStr = typeof todayIso === 'function' ? todayIso() : toLocalIsoDate(new Date());
    const match = String(baseStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    const today = match
      ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
      : new Date();

    const toIso = toLocalIsoDate(today);

    if (preset === 'month') {
      const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      setCsvFromDate(toLocalIsoDate(firstOfMonth));
      setCsvToDate(toIso);
      return;
    }

    if (preset === '30d') {
      const past30 = new Date(today);
      past30.setDate(today.getDate() - 29);
      setCsvFromDate(toLocalIsoDate(past30));
      setCsvToDate(toIso);
    }
  }

  function ComptaSection(props) {
    const {
      isGoddess,
      goddessId,
      currentUser,
      safeAddedBy,
      myDogs = [],
      wishlist = [],
      payments = [],
      externalContributors = [],
      accounting = { total: 0, byMonth: [], byDog: [] },
      filteredValidatedPayments = [],
      csvDogFilter = 'all',
      setCsvDogFilter,
      csvFromDate = '',
      setCsvFromDate,
      csvToDate = '',
      setCsvToDate,
      handleExportPaymentsCsv,
      effectivePaymentDogId = '',
      newPayment = { dogId: '', externalName: '', amount: '', method: '', note: '' },
      setNewPayment,
      todayIso,
      pendingPaymentsList = [],
      historyPaymentsList = [],
      historyOpen = {},
      toggleHistory,
      renderDogJournalSection,
      notify,
      showToast,
      CollapsibleHistory,
      Icons,
      sb: sbProp,
      runSb,
      loadAllData,
    } = props || {};

    // [ÉTATS UI] Modales, filtres d'historique et verrous anti-doublon
    const [showExportModal, setShowExportModal] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [showAllMonths, setShowAllMonths] = useState(false);
    const [historyStatusFilter, setHistoryStatusFilter] = useState('all'); // all | validated | rejected
    const [busyPaymentId, setBusyPaymentId] = useState(null); // [ANTI-DOUBLON] Valider / Refuser par paiement
    const [busySubmittingPayment, setBusySubmittingPayment] = useState(false); // [ANTI-DOUBLON] Création / déclaration

    // [NORMALISATION] Sécurisation des collections reçues en props
    const sb = sbProp || window.sb;
    const dogs = Array.isArray(myDogs) ? myDogs : [];
    const paymentRows = Array.isArray(payments) ? payments : [];
    const validatedWishlistTotals = useMemo(() => {
      const totals = {};
      paymentRows.forEach((payment) => {
        if (payment.status !== 'validated' || !payment.wishlist_item_id) return;
        totals[payment.wishlist_item_id] =
          (totals[payment.wishlist_item_id] || 0) + (Number(payment.amount) || 0);
      });
      return totals;
    }, [paymentRows]);
    const fundWishlistItems = Array.isArray(wishlist)
      ? wishlist.filter((item) => {
          if (!item.is_cagnotte || item.is_fulfilled || Number(item.price) <= 0) return false;
          const targetCents = Math.round(Number(item.price) * 100);
          const collectedCents = Math.round((validatedWishlistTotals[item.id] || 0) * 100);
          return collectedCents < targetCents;
        })
      : [];
    const externals = Array.isArray(externalContributors) ? externalContributors : [];
    const byMonth = Array.isArray(accounting && accounting.byMonth) ? accounting.byMonth : [];
    const byDog = Array.isArray(accounting && accounting.byDog) ? accounting.byDog : [];
    const csvRows = Array.isArray(filteredValidatedPayments) ? filteredValidatedPayments : [];
    const pendingList = Array.isArray(pendingPaymentsList) ? pendingPaymentsList : [];
    const historyList = Array.isArray(historyPaymentsList) ? historyPaymentsList : [];

    // [ACCESSIBILITÉ MODALES] Bloque le scroll arrière-plan et ferme sur Echap
    useEffect(() => {
      const isModalOpen = showExportModal || showPaymentModal;
      if (!isModalOpen) return;

      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const onKeyDown = (e) => {
        if (e.key === 'Escape') {
          setShowExportModal(false);
          setShowPaymentModal(false);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener('keydown', onKeyDown);
      };
    }, [showExportModal, showPaymentModal]);

    // [HELPERS LOCAUX] Appels tolérants aux callbacks parents
    const safeToast = (msg) => {
      if (typeof showToast === 'function') showToast(msg);
    };

    const safeNotify = async (targetUserId, message, category, tag) => {
      if (typeof notify !== 'function') return;
      try {
        if (tag) {
          await notify(targetUserId, message, category, tag);
        } else {
          await notify(targetUserId, message, category);
        }
      } catch (e) {
        console.warn('NOTIFY_PAY_ERR:', e);
      }
    };

    const safeReload = () => {
      if (typeof loadAllData === 'function') loadAllData(false);
    };

    const getPayerLabel = (payment) => {
      const dog = dogs.find((u) => u.id === payment.dog_id);
      return (dog && dog.username) || payment.payer_name || 'Autre';
    };

    // [MÉMOS] Clé du mois courant (YYYY-MM) et libellés de filtres export
    const currentMonthKey = useMemo(() => {
      const iso = typeof todayIso === 'function' ? todayIso() : new Date().toISOString();
      return String(iso).slice(0, 7);
    }, [todayIso]);

    const exportFilterLabel = useMemo(() => {
      if (!csvDogFilter || csvDogFilter === 'all') return null;
      if (csvDogFilter === '__other__') return 'Tous les externes';
      const dog = dogs.find((d) => d.id === csvDogFilter);
      if (dog) return dog.username;
      const ext = externals.find((e) => e.id === csvDogFilter);
      if (ext) return `Externe : ${ext.username}`;
      return 'Filtre actif';
    }, [csvDogFilter, dogs, externals]);

    const exportDateRangeLabel = useMemo(
      () => formatDateRangeLabel(csvFromDate, csvToDate),
      [csvFromDate, csvToDate]
    );

    const hasAnyExportFilter = Boolean(exportFilterLabel || exportDateRangeLabel);

    // [MÉMOS] Répartition par plateforme (Revolut, etc.)
    const methodBreakdown = useMemo(() => {
      const source =
        csvRows.length > 0
          ? csvRows
          : historyList.filter((p) => p.status === 'validated');
      const map = new Map();
      source.forEach((p) => {
        const label = String(p.method || 'Autre').trim() || 'Autre';
        map.set(label, (map.get(label) || 0) + (Number(p.amount) || 0));
      });
      return Array.from(map.entries())
        .map(([method, sum]) => ({ method, sum }))
        .sort((a, b) => b.sum - a.sum);
    }, [csvRows, historyList]);

    // [MÉMOS] Évolution mensuelle avec delta relatif / absolu
    const monthsWithDelta = useMemo(() => {
      return byMonth.map((m, idx) => {
        const currentSum = Number(m.sum) || 0;
        const prev = byMonth[idx + 1];
        if (!prev) return { ...m, deltaPct: null, deltaEur: null };
        const prevSum = Number(prev.sum) || 0;
        const deltaEur = currentSum - prevSum;
        const deltaPct = prevSum > 0 ? Math.round((deltaEur / prevSum) * 100) : null;
        return { ...m, deltaPct, deltaEur };
      });
    }, [byMonth]);

    const pendingSubtotal = useMemo(
      () => pendingList.reduce((acc, p) => acc + (Number(p.amount) || 0), 0),
      [pendingList]
    );

    const filteredHistory = useMemo(() => {
      if (historyStatusFilter === 'all') return historyList;
      return historyList.filter((p) => p.status === historyStatusFilter);
    }, [historyList, historyStatusFilter]);

    const renderHistory = (title, count, open, onToggle, children) => {
      if (CollapsibleHistory) {
        return (
          <CollapsibleHistory title={title} count={count} open={open} onToggle={onToggle}>
            {children}
          </CollapsibleHistory>
        );
      }
      return (
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#e7c86b]">
            {title} ({count})
          </h3>
          {children}
        </section>
      );
    };

    const DownloadIcon = Icons && Icons.Download ? Icons.Download : null;
    const PlusIcon = Icons && Icons.Plus ? Icons.Plus : null;

    const totalEncaisse = Number((accounting && accounting.total) || 0);
    const maxMonthSum = Math.max(...byMonth.map((x) => Number(x.sum) || 0), 1);
    const avgMonthSum =
      byMonth.length > 0
        ? byMonth.reduce((acc, x) => acc + (Number(x.sum) || 0), 0) / byMonth.length
        : 0;
    const visibleMonths = showAllMonths ? monthsWithDelta : monthsWithDelta.slice(0, 4);
    const maxDogTotal = Math.max(...byDog.map((d) => Number(d.total) || 0), 1);

    return (
      <div className="space-y-6">
        {/* ==================== VUE DÉESSE : SYNTHÈSE & GRAPHIQUES ==================== */}
        {isGoddess && (
          <>
            <div className="p-5 rounded-3xl bg-gradient-to-br from-[#231b0b] to-[#111114] border border-[#d4af37]/45 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] text-[#e7c86b] uppercase tracking-[0.2em] font-bold">
                    Total Encaissé (Validé)
                  </div>
                  <div className="text-4xl font-extrabold gold-text mt-1 tabular-nums">
                    {formatEur(totalEncaisse)}
                  </div>
                </div>
                {pendingList.length > 0 && (
                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-amber-950/80 border border-amber-600/50 text-amber-200 font-bold tabular-nums shrink-0">
                    {pendingList.length} en attente
                  </span>
                )}
              </div>

              {methodBreakdown.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-[#c7bea9] tabular-nums">
                  {methodBreakdown.map((item, idx) => (
                    <span key={item.method} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <span className="text-[#6d6452]">/</span>}
                      <span className="text-[#f7f3e8] font-semibold">{item.method}</span>
                      <span className="text-[#e7c86b] font-bold">{formatEur(item.sum)}</span>
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#2c2518]/80">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(true)}
                  className="py-2.5 px-3 rounded-xl gold-btn text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  {PlusIcon ? <PlusIcon className="w-4 h-4 shrink-0" /> : null}
                  <span className="truncate">Ajouter paiement</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowExportModal(true)}
                  className="py-2.5 px-3 rounded-xl bg-[#18181d] border border-[#3d321c] text-[#e7c86b] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  {DownloadIcon ? <DownloadIcon className="w-4 h-4 shrink-0" /> : null}
                  <span className="truncate">Export compta ({csvRows.length})</span>
                </button>
              </div>

              {hasAnyExportFilter && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0b0b0e] border border-[#3d321c] text-xs">
                  <span className="text-[#c7bea9] truncate">
                    Filtre export actif :{' '}
                    <strong className="text-[#e7c86b]">
                      {[exportFilterLabel, exportDateRangeLabel].filter(Boolean).join(' • ')}
                    </strong>{' '}
                    ({csvRows.length})
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={csvRows.length === 0}
                      onClick={() => handleExportPaymentsCsv && handleExportPaymentsCsv()}
                      className="text-[#e7c86b] font-bold underline disabled:opacity-40"
                    >
                      Exporter
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (typeof setCsvDogFilter === 'function') setCsvDogFilter('all');
                        applyExportDatePreset('clear', {
                          todayIso,
                          setCsvFromDate,
                          setCsvToDate,
                        });
                      }}
                      className="text-[#9e947f] hover:text-[#f7f3e8]"
                      aria-label="Réinitialiser les filtres export"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* [MODALE EXPORT CSV] */}
            {showExportModal && (
              <div
                className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
                onClick={() => setShowExportModal(false)}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  className="w-full max-w-md p-5 rounded-2xl bg-[#111114] border border-[#3d321c] space-y-3 shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-editorial font-bold text-xl flex items-center gap-2">
                      {DownloadIcon ? <DownloadIcon className="w-4 h-4 text-[#e5c158]" /> : null}
                      Export CSV comptable
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowExportModal(false)}
                      className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] text-xs text-[#c7bea9]"
                    >
                      Fermer
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span className="text-[#e7c86b] font-bold">{csvRows.length} ligne(s)</span>
                    {methodBreakdown.length > 0 && (
                      <span className="text-[#9e947f] truncate">
                        {methodBreakdown
                          .slice(0, 3)
                          .map((item) => `${item.method} • ${formatEur(item.sum)}`)
                          .join(' / ')}
                      </span>
                    )}
                  </div>

                  {exportDateRangeLabel && (
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#231b0b]/80 border border-[#d4af37]/40 text-[11px] text-[#e7c86b]">
                      <span className="truncate">
                        Période active : <strong>{exportDateRangeLabel}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          applyExportDatePreset('clear', { todayIso, setCsvFromDate, setCsvToDate })
                        }
                        className="underline font-semibold shrink-0"
                      >
                        Réinitialiser
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        applyExportDatePreset('30d', { todayIso, setCsvFromDate, setCsvToDate })
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] hover:border-[#d4af37]/60 text-[11px] font-semibold text-[#e7c86b]"
                    >
                      30 derniers jours
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyExportDatePreset('month', { todayIso, setCsvFromDate, setCsvToDate })
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] hover:border-[#d4af37]/60 text-[11px] font-semibold text-[#e7c86b]"
                    >
                      Mois en cours
                    </button>
                    {(csvFromDate || csvToDate) && (
                      <button
                        type="button"
                        onClick={() =>
                          applyExportDatePreset('clear', { todayIso, setCsvFromDate, setCsvToDate })
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#070708] border border-[#2c2518] text-[11px] text-[#9e947f] hover:text-[#f7f3e8]"
                      >
                        Effacer
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    <select
                      value={csvDogFilter}
                      onChange={(e) => setCsvDogFilter && setCsvDogFilter(e.target.value)}
                      className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-xs"
                    >
                      <option value="all">Tous les payeurs</option>
                      {dogs.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.username}
                        </option>
                      ))}
                      <option value="__other__">Tous les externes</option>
                      {externals.map((ext) => (
                        <option key={ext.id} value={ext.id}>
                          Externe : {ext.username}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={csvFromDate}
                      onChange={(e) => setCsvFromDate && setCsvFromDate(e.target.value)}
                      className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-xs"
                    />
                    <input
                      type="date"
                      value={csvToDate}
                      onChange={(e) => setCsvToDate && setCsvToDate(e.target.value)}
                      className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-xs"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={csvRows.length === 0}
                    onClick={() => {
                      if (typeof handleExportPaymentsCsv === 'function') {
                        handleExportPaymentsCsv();
                      }
                      setShowExportModal(false);
                    }}
                    className="w-full py-2.5 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-40"
                  >
                    Exporter les tributs validés (.csv)
                  </button>
                </div>
              </div>
            )}

            {/* [GRAPHIQUE] Revenus par mois */}
            {byMonth.length > 0 && (
              <section className="p-4 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-[#2c2518]">
                  <h3 className="font-editorial font-bold text-xl">Revenus par mois</h3>
                  <div className="text-[11px] text-[#9e947f] tabular-nums">
                    Moy. <span className="text-[#e7c86b] font-bold">{formatEur(avgMonthSum)}</span>
                  </div>
                </div>
                <div className="space-y-2.5">
                  {visibleMonths.map((m) => {
                    const isCurrent = m.month === currentMonthKey;
                    const hasDeltaPct = typeof m.deltaPct === 'number';
                    const hasDeltaEur = typeof m.deltaEur === 'number';
                    const isPositive = (m.deltaEur || 0) >= 0;

                    return (
                      <div key={m.month} className="space-y-1">
                        <div className="flex justify-between items-center text-xs tabular-nums gap-2">
                          <span className="text-[#c7bea9] flex items-center gap-1.5 flex-wrap">
                            <span>{m.month}</span>
                            {isCurrent && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#231b0b] border border-[#d4af37]/40 text-[#e7c86b] font-semibold">
                                En cours
                              </span>
                            )}
                            {typeof m.count === 'number' ? (
                              <span className="text-[#7a7160]">• {m.count}</span>
                            ) : null}
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            {hasDeltaEur && (
                              <span
                                className={`text-[10px] font-semibold ${
                                  isPositive ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {hasDeltaPct
                                  ? `${m.deltaPct > 0 ? '+' : ''}${m.deltaPct} %`
                                  : `${m.deltaEur > 0 ? '+' : ''}${formatEur(m.deltaEur)}`}
                              </span>
                            )}
                            <span className="font-bold text-[#e7c86b]">{formatEur(m.sum)}</span>
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#1a1814] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#b89230] to-[#f0d475]"
                            style={{
                              width: `${Math.round(((Number(m.sum) || 0) / maxMonthSum) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                {byMonth.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setShowAllMonths((v) => !v)}
                    className="w-full py-1.5 rounded-xl bg-[#070708] border border-[#2c2518] text-[11px] font-semibold text-[#e7c86b]"
                  >
                    {showAllMonths ? 'Réduire' : `Voir tout (${byMonth.length} mois)`}
                  </button>
                )}
              </section>
            )}

            {/* [GRAPHIQUE] Total par payeur (cliquable pour filtrer l'export CSV) */}
            <section className="p-4 rounded-3xl bg-[#111114]/95 border border-[#3d321c] space-y-3 shadow-lg">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#2c2518]">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#e7c86b] truncate">
                    Total par payeur
                  </h3>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#18181d] border border-[#2c2518] text-[#9e947f] tabular-nums shrink-0">
                    {byDog.length}
                  </span>
                </div>
                {csvDogFilter !== 'all' && typeof setCsvDogFilter === 'function' && (
                  <button
                    type="button"
                    onClick={() => setCsvDogFilter('all')}
                    className="text-[11px] text-[#e7c86b] underline shrink-0"
                  >
                    Réinitialiser filtre
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {byDog.map((d) => {
                  const dogTotal = Number(d.total) || 0;
                  const sharePct =
                    totalEncaisse > 0 ? Math.round((dogTotal / totalEncaisse) * 100) : 0;
                  const barPct = Math.round((dogTotal / maxDogTotal) * 100);
                  const isSelected = csvDogFilter === d.id;

                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        if (typeof setCsvDogFilter === 'function') {
                          setCsvDogFilter(isSelected ? 'all' : d.id);
                        }
                      }}
                      className={`w-full text-left p-3.5 rounded-2xl border transition space-y-2 ${
                        isSelected
                          ? 'bg-[#231b0b] border-[#d4af37] ring-1 ring-[#d4af37]/35'
                          : 'bg-[#070708] border-[#262016] hover:border-[#3d321c]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-sm gap-2">
                        <span className="font-semibold flex items-center gap-2 min-w-0">
                          <span className="truncate">{d.username}</span>
                          {isSelected && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#111114] border border-[#d4af37]/60 text-[#e7c86b] font-bold shrink-0">
                              Filtre actif
                            </span>
                          )}
                          {d.isExternal ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#18181d] border border-[#3d321c] text-[#e7c86b] shrink-0">
                              Externe
                            </span>
                          ) : (
                            <span className="text-xs text-[#9e947f] font-normal tabular-nums shrink-0">
                              ({d.points || 0} pts)
                            </span>
                          )}
                        </span>
                        <span className="font-extrabold text-[#e7c86b] tabular-nums shrink-0">
                          {formatEur(dogTotal)}{' '}
                          <span className="text-[11px] text-[#9e947f] font-semibold">
                            ({sharePct}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#1a1814] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#8f6f21] to-[#e7c86b]"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* ==================== VUE CHIEN : DÉCLARATION TRIBUT ==================== */}
        {!isGoddess && (
          <section className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#f7f3e8]">Paiements envoyés</div>
              <div className="text-xs text-[#9e947f]">Déclarer un virement à la Déesse</div>
            </div>
            <button
              type="button"
              onClick={() => setShowPaymentModal(true)}
              className="px-4 py-2.5 rounded-xl gold-btn text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
            >
              {PlusIcon ? <PlusIcon className="w-4 h-4" /> : null}
              Déclarer un paiement
            </button>
          </section>
        )}

        {/* ==================== MODALE AJOUT / DÉCLARATION PAIEMENT ==================== */}
        {showPaymentModal && (
          <div
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
            onClick={() => !busySubmittingPayment && setShowPaymentModal(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md p-5 rounded-3xl bg-[#111114] border border-[#3d321c] space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial font-bold text-xl">
                  {isGoddess ? 'Ajouter un paiement reçu' : 'Déclarer un paiement envoyé'}
                </h3>
                <button
                  type="button"
                  disabled={busySubmittingPayment}
                  onClick={() => setShowPaymentModal(false)}
                  className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] text-xs text-[#c7bea9] disabled:opacity-50"
                >
                  Fermer
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  // [ANTI-DOUBLON] Bloque double soumission et vérifie les prérequis
                  if (!sb || !goddessId || busySubmittingPayment) return;

                  const amount = Number(newPayment && newPayment.amount);
                  if (!Number.isFinite(amount) || amount < 0.5) {
                    return safeToast('Montant invalide (minimum 0,50 €).');
                  }

                  setBusySubmittingPayment(true);
                  try {
                    const isOther = isGoddess && effectivePaymentDogId === '__other__';
                    const targetDogId = isGoddess
                      ? isOther
                        ? null
                        : effectivePaymentDogId
                      : currentUser && currentUser.id;
                    const externalPayerName = isOther
                      ? String((newPayment && newPayment.externalName) || '').trim() || 'Autre'
                      : null;
                    const method = String((newPayment && newPayment.method) || '').trim();
                    const note = String((newPayment && newPayment.note) || '').trim();
                    const wishlistItemId = String((newPayment && newPayment.wishlistItemId) || '');
                    const selectedFundItem = fundWishlistItems.find((item) => item.id === wishlistItemId);
                    if (
                      !isGoddess &&
                      wishlistItemId &&
                      !selectedFundItem
                    ) {
                      return safeToast('Cet article n’est plus disponible pour une cagnotte.');
                    }
                    if (
                      !isGoddess &&
                      selectedFundItem &&
                      !window.confirm(
                        `Confirmer le tribut de ${amount.toFixed(2)} € pour la cagnotte « ${selectedFundItem.title} » ?`
                      )
                    ) {
                      return;
                    }
                    const paidAt =
                      typeof todayIso === 'function'
                        ? todayIso()
                        : new Date().toISOString().slice(0, 10);

                    const payload = {
                      goddess_id: goddessId,
                      dog_id: targetDogId,
                      amount,
                      method,
                      note,
                      paid_at: paidAt,
                      added_by: safeAddedBy,
                      status: isGoddess ? 'validated' : 'pending',
                    };
                    if (!isGoddess && wishlistItemId) {
                      payload.wishlist_item_id = wishlistItemId;
                    }

                    // [COMPAT SQL] Fallback si la colonne payer_name n'existe pas encore
                    let { error } = await sb
                      .from('payments')
                      .insert(isOther ? { ...payload, payer_name: externalPayerName } : payload);

                    if (error && /payer_name/i.test(error.message || '')) {
                      const fallbackNote = isOther
                        ? `[${externalPayerName}] ${note}`.trim()
                        : note;
                      const fb = await sb
                        .from('payments')
                        .insert({ ...payload, note: fallbackNote });
                      error = fb.error;
                    }

                    if (error) {
                      if (!isGoddess && wishlistItemId && /wishlist_item_id/i.test(error.message || '')) {
                        return safeToast('La base doit être mise à jour pour enregistrer une participation à une cagnotte.');
                      }
                      return safeToast('Erreur : ' + error.message);
                    }

                    if (isGoddess && targetDogId) {
                      safeNotify(
                        targetDogId,
                        `La Déesse a enregistré un tribut de ${formatEur(amount)} (${method}).`,
                        'payment'
                      );
                    } else if (!isGoddess) {
                      const dogName = (currentUser && currentUser.username) || 'Un chien';
                      safeNotify(
                        goddessId,
                        `${dogName} a déclaré un paiement de ${formatEur(amount)} (${method}).`,
                        'payment'
                      );
                    }

                    if (typeof setNewPayment === 'function') {
                      setNewPayment({
                        dogId: '',
                        externalName: '',
                        amount: '',
                        method: '',
                        note: '',
                        wishlistItemId: '',
                      });
                    }
                    setShowPaymentModal(false);
                    safeToast(
                      isGoddess ? 'Paiement enregistré !' : 'Paiement déclaré (en attente).'
                    );
                    safeReload();
                  } finally {
                    setBusySubmittingPayment(false);
                  }
                }}
                className="space-y-2.5"
              >
                {isGoddess && (
                  <>
                    <select
                      value={effectivePaymentDogId}
                      onChange={(e) =>
                        setNewPayment &&
                        setNewPayment((prev) => ({ ...(prev || {}), dogId: e.target.value }))
                      }
                      className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
                    >
                      {dogs.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.username}
                        </option>
                      ))}
                      <option value="__other__">Autre (contributeur externe)</option>
                    </select>
                    {effectivePaymentDogId === '__other__' && (
                      <input
                        type="text"
                        placeholder="Nom du payeur externe (ex: Marc, Anonyme...)"
                        value={(newPayment && newPayment.externalName) || ''}
                        onChange={(e) =>
                          setNewPayment &&
                          setNewPayment((prev) => ({
                            ...(prev || {}),
                            externalName: e.target.value,
                          }))
                        }
                        className="w-full bg-[#070708] border border-[#3d321c] rounded-xl px-3.5 py-2 text-sm"
                      />
                    )}
                  </>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.5"
                    required
                    placeholder="Montant €"
                    value={(newPayment && newPayment.amount) || ''}
                    onChange={(e) =>
                      setNewPayment &&
                      setNewPayment((prev) => ({ ...(prev || {}), amount: e.target.value }))
                    }
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Plateforme (Revolut...)"
                    value={(newPayment && newPayment.method) || ''}
                    onChange={(e) =>
                      setNewPayment &&
                      setNewPayment((prev) => ({ ...(prev || {}), method: e.target.value }))
                    }
                    className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
                  />
                </div>

                <input
                  type="text"
                  placeholder="Motif (Tribut, Punition, Cadeau...)"
                  value={(newPayment && newPayment.note) || ''}
                  onChange={(e) =>
                    setNewPayment &&
                    setNewPayment((prev) => ({ ...(prev || {}), note: e.target.value }))
                  }
                  className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2 text-sm"
                />

                {!isGoddess && fundWishlistItems.length > 0 && (
                  <label className="block space-y-1">
                    <span className="text-xs text-[#c7bea9]">
                      Participer à une cagnotte (facultatif)
                    </span>
                    <select
                      value={(newPayment && newPayment.wishlistItemId) || ''}
                      onChange={(e) =>
                        setNewPayment &&
                        setNewPayment((prev) => ({
                          ...(prev || {}),
                          wishlistItemId: e.target.value,
                        }))
                      }
                      className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2.5 text-sm text-[#e7c86b]"
                    >
                      <option value="">Aucun article</option>
                      {fundWishlistItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title} — {Number(item.price).toFixed(2)} €
                        </option>
                      ))}
                    </select>
                    <span className="block text-[11px] text-[#9e947f]">
                      La progression augmente après validation du tribut.
                    </span>
                  </label>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busySubmittingPayment}
                    onClick={() => setShowPaymentModal(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#18181d] border border-[#2c2518] text-xs font-semibold text-[#c7bea9] disabled:opacity-50"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={busySubmittingPayment}
                    className="flex-1 py-2.5 rounded-xl gold-btn text-sm font-extrabold disabled:opacity-50"
                  >
                    {busySubmittingPayment
                      ? 'En cours…'
                      : isGoddess
                        ? 'Ajouter et valider'
                        : 'Déclarer mon paiement'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ==================== PAIEMENTS EN ATTENTE ==================== */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#e7c86b]">
              Paiements en attente ({pendingList.length})
            </h3>
            {pendingList.length > 0 && (
              <span className="text-xs font-bold text-[#e7c86b] tabular-nums">
                {formatEur(pendingSubtotal)}
              </span>
            )}
          </div>
          {pendingList.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#111114]/70 border border-[#2c2518] text-xs text-[#9e947f]">
              Aucun paiement en attente.
            </div>
          ) : (
            pendingList.map((p) => {
              const payerLabel = getPayerLabel(p);
              return (
                <div
                  key={p.id}
                  className="p-4 rounded-2xl bg-[#111114] border border-amber-700/35 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm tabular-nums text-[#f7f3e8]">
                        {formatEur(p.amount)}
                      </span>
                      {p.method && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#18181d] border border-[#3d321c] text-[#e7c86b] font-semibold">
                          {p.method}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#9e947f] line-clamp-2 mt-0.5">
                      {payerLabel} • {p.note || 'Tribut'} •{' '}
                      <span title={p.paid_at}>{formatShortDate(p.paid_at)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isGoddess ? (
                      <>
                        <button
                          type="button"
                          disabled={busyPaymentId === p.id}
                          onClick={async () => {
                            if (!sb || typeof runSb !== 'function' || busyPaymentId === p.id) return;
                            setBusyPaymentId(p.id);
                            try {
                              const ok = await runSb(
                                sb.from('payments').update({ status: 'validated' }).eq('id', p.id),
                                'Validé !'
                              );
                              if (!ok) return;
                              if (p.dog_id) {
                                safeNotify(
                                  p.dog_id,
                                  `Paiement de ${formatEur(p.amount)} validé !`,
                                  'payment',
                                  `pay-val-${p.id}`
                                );
                              }
                              if (typeof safeReload === 'function') safeReload();
                            } finally {
                              setBusyPaymentId((prev) => (prev === p.id ? null : prev));
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-xs font-bold disabled:opacity-50"
                        >
                          {busyPaymentId === p.id ? 'En cours…' : 'Valider'}
                        </button>
                        <button
                          type="button"
                          disabled={busyPaymentId === p.id}
                          onClick={async () => {
                            if (!sb || typeof runSb !== 'function' || busyPaymentId === p.id) return;
                            setBusyPaymentId(p.id);
                            try {
                              const ok = await runSb(
                                sb.from('payments').update({ status: 'rejected' }).eq('id', p.id),
                                'Refusé.'
                              );
                              if (!ok) return;
                              if (p.dog_id) {
                                safeNotify(
                                  p.dog_id,
                                  `Paiement de ${formatEur(p.amount)} refusé.`,
                                  'payment',
                                  `pay-rej-${p.id}`
                                );
                              }
                              if (typeof safeReload === 'function') safeReload();
                            } finally {
                              setBusyPaymentId((prev) => (prev === p.id ? null : prev));
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 border border-rose-800/60 text-rose-200 text-xs font-bold disabled:opacity-50"
                        >
                          {busyPaymentId === p.id ? 'En cours…' : 'Refuser'}
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-bold text-[#e7c86b]">En attente</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>

        {/* [JOURNAL CHIEN] Section optionnelle injectée par App */}
        {!isGoddess && typeof renderDogJournalSection === 'function' && renderDogJournalSection()}

        {/* ==================== HISTORIQUE DES PAIEMENTS ==================== */}
        {renderHistory(
          'Historique des paiements',
          filteredHistory.length,
          isGoddess
            ? historyOpen && historyOpen.accountingPayments
            : historyOpen && historyOpen.dogPayments,
          () => toggleHistory && toggleHistory(isGoddess ? 'accountingPayments' : 'dogPayments'),
          <>
            {historyList.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap mb-2">
                {[
                  { id: 'all', label: 'Tous' },
                  { id: 'validated', label: 'Validés' },
                  { id: 'rejected', label: 'Refusés' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHistoryStatusFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                      historyStatusFilter === tab.id
                        ? 'gold-btn border-transparent'
                        : 'bg-[#111114] border-[#2c2518] text-[#c7bea9]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
            {filteredHistory.length === 0 ? (
              <p className="text-xs text-[#9e947f]">Aucun paiement traité.</p>
            ) : (
              filteredHistory.map((p) => {
                const payerLabel = getPayerLabel(p);
                const isVal = p.status === 'validated';
                return (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-2xl bg-[#070708] border border-[#2c2518] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm tabular-nums text-[#f7f3e8]">
                          {formatEur(p.amount)}
                        </span>
                        {p.method && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#18181d] border border-[#3d321c] text-[#e7c86b] font-semibold">
                            {p.method}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#9e947f] line-clamp-2 mt-0.5">
                        {payerLabel} • {p.note || 'Tribut'} •{' '}
                        <span title={p.paid_at}>{formatShortDate(p.paid_at)}</span>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full border font-bold shrink-0 ${
                        isVal
                          ? 'bg-emerald-950/70 border-emerald-700/50 text-emerald-300'
                          : 'bg-rose-950/70 border-rose-800/60 text-rose-200'
                      }`}
                    >
                      {isVal ? 'Validé' : 'Refusé'}
                    </span>
                  </div>
                );
              })
            )}
          </>
        )}
      </div>
    );
  }

  window.ComptaSection = ComptaSection;
})();
