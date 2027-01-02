(() => {
  // [REACT] Hooks locaux du composant Wishlist
  const { useEffect, useMemo, useRef, useState } = window.React || React;

  // [ORDRE] Priorités de tri (du plus urgent au moins prioritaire)
  const PRIO_RANK = {
    urgent: 0,
    normal: 1,
    high: 2,
    Prioritaire: 0,
    Normal: 1,
    'Peu important': 2,
  };

  // [SÉCURITÉ URL] Valide uniquement http/https ou domaine sans schéma
  function getSafeHttpUrl(rawUrl, normalizeUrl) {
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

  // [AFFICHAGE] Libellé de réservation adapté au rôle (Déesse vs membre/chien)
  function formatReservedLabel(w, { isGoddess, currentUserId, memberNamesById }) {
    if (!w?.is_reserved || w?.is_fulfilled) return null;

    const isSelf = Boolean(w.reserved_by && currentUserId && w.reserved_by === currentUserId);
    const memberName =
      (w.reserved_by && memberNamesById?.[w.reserved_by]) ||
      (isSelf ? 'toi' : null) ||
      (w.reserved_by ? `Membre ${String(w.reserved_by).slice(0, 6)}` : null);

    const dateStr = w.reserved_at
      ? new Date(w.reserved_at).toLocaleDateString('fr-FR', {
          day: '2-digit',
          month: '2-digit',
        })
      : null;

    if (isGoddess) {
      return `Réservé${memberName ? ` par ${memberName}` : ''}${dateStr ? ` · ${dateStr}` : ''}`;
    }

    return isSelf ? 'Réservé par toi' : 'Réservé';
  }

  const WishlistSection = ({
    isGoddess,
    goddessId,
    wishlist = [],
    payments = [],
    newWish,
    setNewWish,
    Icons,
    sb: sbProp,
    runSb,
    showToast: showToastProp,
    loadAllData,
    normalizeUrl: normalizeUrlProp,
    renderPriorityBadge,
    handleUpdateWishlistPriority,
    onReserveWish,
    handleReserveWish,
    currentUserId = null,
    memberNamesById = {},
    hideInlineForm = false,
    hideHeader = false,
  }) => {
    // [ÉTATS UI & ANTI-DOUBLON] Reset garantis via try / finally
    const [statusFilter, setStatusFilter] = useState('all'); // all | active | urgent | fulfilled
    const [busyAddWish, setBusyAddWish] = useState(false); // Ajout d'une envie
    const [busyWishId, setBusyWishId] = useState(null); // Acquis / Suppression / Priorité (par w.id)
    const [reservingId, setReservingId] = useState(null); // Réservation / Libération (par w.id)

    const sbClient = sbProp || window.sb;
    const notifyToast = showToastProp || window.showToast;
    const reserveHandler = onReserveWish || handleReserveWish;
    const toUrl =
      normalizeUrlProp ||
      window.normalizeUrl ||
      ((v) => {
        const s = String(v || '').trim();
        if (!s) return '';
        return /^https?:\/\//i.test(s) ? s : `https://${s}`;
      });

    // [TRI & FILTRE] Liste visible ordonnée par statut, priorité puis date
    const visibleWishlist = useMemo(() => {
      const list = Array.isArray(wishlist) ? wishlist : [];

      const filtered = list.filter((w) => {
        if (statusFilter === 'active') return !w.is_fulfilled;
        if (statusFilter === 'fulfilled') return Boolean(w.is_fulfilled);
        if (statusFilter === 'urgent') {
          return !w.is_fulfilled && (w.priority === 'urgent' || w.priority === 'Prioritaire');
        }
        return true;
      });

      return [...filtered].sort((a, b) => {
        if (a.is_fulfilled !== b.is_fulfilled) {
          return a.is_fulfilled ? 1 : -1;
        }
        const ra = PRIO_RANK[a.priority] ?? 99;
        const rb = PRIO_RANK[b.priority] ?? 99;
        if (ra !== rb) return ra - rb;
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      });
    }, [wishlist, statusFilter]);
    const validatedWishlistTotals = useMemo(() => {
      const totals = {};
      (Array.isArray(payments) ? payments : []).forEach((payment) => {
        if (payment.status !== 'validated' || !payment.wishlist_item_id) return;
        totals[payment.wishlist_item_id] =
          (totals[payment.wishlist_item_id] || 0) + (Number(payment.amount) || 0);
      });
      return totals;
    }, [payments]);
    const validatedWishlistContributors = useMemo(() => {
      const contributors = {};
      (Array.isArray(payments) ? payments : []).forEach((payment) => {
        if (payment.status !== 'validated' || !payment.wishlist_item_id) return;
        const byMember = contributors[payment.wishlist_item_id] ||
          (contributors[payment.wishlist_item_id] = {});
        const memberId = payment.dog_id || 'unidentified';
        byMember[memberId] = (byMember[memberId] || 0) + (Number(payment.amount) || 0);
      });
      return contributors;
    }, [payments]);

    // [HAPTIQUE] Célébration unique lorsqu'une cagnotte atteint son objectif
    const celebratedCagnotteRef = useRef(null);
    useEffect(() => {
      const completedIds = new Set();
      (Array.isArray(wishlist) ? wishlist : []).forEach((w) => {
        if (!w || !w.is_cagnotte || w.is_fulfilled) return;
        const targetCents = Math.round(Number(w.price) * 100);
        const collectedCents = Math.round((validatedWishlistTotals[w.id] || 0) * 100);
        if (targetCents > 0 && collectedCents >= targetCents) {
          completedIds.add(w.id);
        }
      });
      if (celebratedCagnotteRef.current === null) {
        celebratedCagnotteRef.current = completedIds;
        return;
      }
      let newlyCompleted = false;
      completedIds.forEach((id) => {
        if (!celebratedCagnotteRef.current.has(id)) {
          newlyCompleted = true;
        }
      });
      celebratedCagnotteRef.current = completedIds;
      if (newlyCompleted && typeof window.haptic === 'function') {
        window.haptic('celebrate');
      }
    }, [wishlist, validatedWishlistTotals]);

    // [CRÉATION] Ajout d'un article avec garde anti-doublon
    const handleAddWish = async (e) => {
      e.preventDefault();
      if (!sbClient || !runSb || !goddessId || busyAddWish) return;

      const title = String(newWish?.title || '').trim();
      if (!title) return;

      const rawPrice = String(newWish?.price ?? '').trim().replace(',', '.');
      const isCagnotte = Boolean(newWish?.isCagnotte);
      let parsedPrice = null;
      if (rawPrice !== '') {
        const num = Number(rawPrice);
        if (!Number.isFinite(num) || num < 0) {
          notifyToast?.('Prix invalide.');
          return;
        }
        parsedPrice = num;
      }
      if (isCagnotte && (!Number.isFinite(parsedPrice) || parsedPrice <= 0)) {
        notifyToast?.('Indiquez un prix supérieur à 0 € pour activer le mode cagnotte.');
        return;
      }

      const safeUrl = getSafeHttpUrl(newWish?.url, toUrl);
      setBusyAddWish(true);
      try {
        const payload = {
          goddess_id: goddessId,
          title,
          price: parsedPrice,
          url: safeUrl || null,
          priority: newWish?.priority || 'normal',
        };
        if (isCagnotte) payload.is_cagnotte = true;
        const ok = await runSb(
          sbClient.from('wishlist_items').insert(payload),
          isCagnotte ? 'Souhait ajouté en mode cagnotte.' : 'Envie ajoutée.'
        );
        if (ok) {
          setNewWish?.({ title: '', price: '', url: '', priority: 'normal', isCagnotte: false });
          await loadAllData?.(false);
        }
      } finally {
        setBusyAddWish(false);
      }
    };

    // [STATUT] Bascule acquis / non acquis (anti-doublon: busyWishId)
    const handleToggleFulfilled = async (w) => {
      if (!sbClient || !runSb || busyWishId === w.id) return;
      setBusyWishId(w.id);
      try {
        const ok = await runSb(
          sbClient
            .from('wishlist_items')
            .update({ is_fulfilled: !w.is_fulfilled })
            .eq('id', w.id)
        );
        if (ok) await loadAllData?.(false);
      } finally {
        setBusyWishId((prev) => (prev === w.id ? null : prev));
      }
    };

    // [SUPPRESSION] Confirmation explicite + garde anti-doublon
    const handleDeleteWish = async (w) => {
      if (!sbClient || !runSb || busyWishId === w.id) return;
      if (
        typeof window !== 'undefined' &&
        !window.confirm(`Supprimer "${w.title}" de la wishlist ?`)
      ) {
        return;
      }
      setBusyWishId(w.id);
      try {
        const ok = await runSb(
          sbClient.from('wishlist_items').delete().eq('id', w.id),
          'Envie supprimée.'
        );
        if (ok) await loadAllData?.(false);
      } finally {
        setBusyWishId((prev) => (prev === w.id ? null : prev));
      }
    };

    // [PRIORITÉ] Mise à jour protégée par busyWishId
    const handlePriorityChange = async (w, nextPriority) => {
      if (busyWishId === w.id || typeof handleUpdateWishlistPriority !== 'function') return;
      setBusyWishId(w.id);
      try {
        await handleUpdateWishlistPriority(w, nextPriority);
      } finally {
        setBusyWishId((prev) => (prev === w.id ? null : prev));
      }
    };

    // [RÉSERVATION] RPC atomique prioritaire + fallback RLS sécurisé
    const handleToggleReserve = async (w) => {
      if (reservingId === w.id) return;
      const nextReserved = !Boolean(w.is_reserved);

      setReservingId(w.id);
      try {
        if (typeof reserveHandler === 'function') {
          await reserveHandler(w, nextReserved);
          await loadAllData?.(false);
          return;
        }

        if (!sbClient) {
          notifyToast?.('Client Supabase indisponible.');
          return;
        }

        const { data: rpcOk, error: rpcError } = await sbClient.rpc('toggle_wishlist_reserve', {
          p_item_id: w.id,
          p_reserved: nextReserved,
        });

        if (!rpcError) {
          if (!rpcOk) {
            notifyToast?.('Action refusée ou article introuvable.');
            return;
          }
          notifyToast?.(nextReserved ? 'Article réservé.' : 'Réservation retirée.');
          await loadAllData?.(false);
          return;
        }

        console.error('Wishlist RPC reserve error:', rpcError);

        const updatePayload = nextReserved
          ? { is_reserved: true }
          : { is_reserved: false, reserved_by: null, reserved_at: null };

        const { data, error } = await sbClient
          .from('wishlist_items')
          .update(updatePayload)
          .eq('id', w.id)
          .select('id, is_reserved, reserved_by, reserved_at')
          .maybeSingle();

        if (error) {
          console.error('Wishlist reserve update error:', error);
          notifyToast?.('Réservation refusée : ' + error.message);
          return;
        }

        if (!data) {
          notifyToast?.('Aucune ligne mise à jour (RLS Supabase ou id introuvable).');
          return;
        }

        notifyToast?.(nextReserved ? 'Article réservé.' : 'Réservation retirée.');
        await loadAllData?.(false);
      } finally {
        setReservingId((prev) => (prev === w.id ? null : prev));
      }
    };

    const GiftIcon = Icons?.Gift;
    const CheckIcon = Icons?.Check;
    const TrashIcon = Icons?.Trash;

    return (
      <section className="space-y-4">
        {!hideHeader && (
          <h2 className="font-editorial font-bold text-xl flex items-center gap-2">
            {GiftIcon && <GiftIcon className="w-5 h-5 text-[#e5c158]" />}
            Wishlist
          </h2>
        )}

        {isGoddess && !hideInlineForm && (
          <form
            onSubmit={handleAddWish}
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] space-y-2.5"
          >
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                placeholder="Article souhaité"
                value={newWish?.title ?? ''}
                onChange={(e) => setNewWish?.({ ...newWish, title: e.target.value })}
                className="col-span-2 bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm min-w-0"
              />
              <input
                type="text"
                placeholder="Prix €"
                value={newWish?.price ?? ''}
                onChange={(e) => setNewWish?.({ ...newWish, price: e.target.value })}
                className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm min-w-0"
              />
            </div>
            <label className="flex items-start gap-2 rounded-xl bg-[#070708] border border-[#2c2518] px-3 py-2.5 text-xs text-[#c7bea9]">
              <input
                type="checkbox"
                checked={Boolean(newWish?.isCagnotte)}
                onChange={(e) => setNewWish?.({ ...newWish, isCagnotte: e.target.checked })}
                className="mt-0.5 accent-[#d4af37]"
              />
              <span>
                Activer le mode cagnotte
                <span className="block text-[11px] text-[#9e947f] mt-0.5">
                  Un prix est requis pour que les chiens puissent contribuer.
                </span>
              </span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="Lien boutique"
                value={newWish?.url ?? ''}
                onChange={(e) => setNewWish?.({ ...newWish, url: e.target.value })}
                className="col-span-2 bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm min-w-0"
              />
              <select
                value={newWish?.priority || 'normal'}
                onChange={(e) => setNewWish?.({ ...newWish, priority: e.target.value })}
                className="bg-[#070708] border border-[#2c2518] rounded-xl px-2 py-2 text-xs min-w-0"
              >
                <option value="urgent">Prioritaire</option>
                <option value="normal">Normal</option>
                <option value="high">Peu important</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={busyAddWish}
              className="w-full py-2.5 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
            >
              {busyAddWish ? 'En cours…' : 'Ajouter à la wishlist'}
            </button>
          </form>
        )}

        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'all', label: 'Toutes' },
            { id: 'active', label: 'En cours' },
            { id: 'urgent', label: 'Prioritaires' },
            { id: 'fulfilled', label: 'Acquises' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'gold-btn border-transparent'
                  : 'bg-[#111114] border-[#2c2518] text-[#c7bea9] hover:border-[#d4af37]/50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {visibleWishlist.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] text-xs text-[#9e947f]">
            Aucune envie ne correspond à ce filtre.
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleWishlist.map((w) => {
              const safeHref = getSafeHttpUrl(w.url, toUrl);
              const isReserved = Boolean(w.is_reserved);
              const isReservedByMe = Boolean(
                w.reserved_by && currentUserId && w.reserved_by === currentUserId
              );
              const canCancelReserve = isReserved && (isReservedByMe || !w.reserved_by);
              const reservedLabel = formatReservedLabel(w, {
                isGoddess,
                currentUserId,
                memberNamesById,
              });
              const isItemBusy = busyWishId === w.id;
              const isReserving = reservingId === w.id;
              const cagnotteTargetCents = Math.round(Number(w.price) * 100);
              const cagnotteCollected = validatedWishlistTotals[w.id] || 0;
              const cagnotteCollectedCents = Math.round(cagnotteCollected * 100);
              const isCagnotteComplete =
                Boolean(w.is_cagnotte) &&
                cagnotteTargetCents > 0 &&
                cagnotteCollectedCents >= cagnotteTargetCents;
              const showCagnotteProgress =
                Boolean(w.is_cagnotte) && !w.is_fulfilled && cagnotteTargetCents > 0;
              const cagnottePercentage = showCagnotteProgress
                ? Math.min(100, Math.round((cagnotteCollectedCents / cagnotteTargetCents) * 100))
                : 0;
              const cagnotteRemainingEuros = Math.ceil(
                Math.max(0, cagnotteTargetCents - cagnotteCollectedCents) / 100
              );
              const cagnotteContributors = Object.entries(
                validatedWishlistContributors[w.id] || {}
              )
                .map(([memberId, amount]) => ({
                  id: memberId,
                  name: memberId === 'unidentified'
                    ? 'Participant non identifié'
                    : memberNamesById[memberId] || `Membre ${memberId.slice(0, 8)}`,
                  amount,
                }))
                .sort((a, b) => b.amount - a.amount);

              return (
                <div
                  key={w.id}
                  className={`p-4 rounded-2xl bg-[#111114] border ${
                    w.is_fulfilled
                      ? 'border-emerald-800/40 opacity-60'
                      : isCagnotteComplete
                      ? 'border-emerald-600/60 animate-celebrate-glow'
                      : isReserved
                      ? 'border-emerald-700/40'
                      : 'border-[#2c2518]'
                  } space-y-3`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div
                        className={`font-bold text-sm break-words ${
                          w.is_fulfilled ? 'line-through text-[#9e947f]' : 'text-[#f7f3e8]'
                        }`}
                      >
                        {w.title}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {w.price !== null && w.price !== undefined && w.price !== '' && (
                          <span className="text-xs text-[#e7c86b] font-semibold tabular-nums">
                            {w.price} €
                          </span>
                        )}
                        {w.is_cagnotte && (
                          <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${
                            isCagnotteComplete
                              ? 'bg-emerald-950/70 border-emerald-700/50 text-emerald-300 animate-haptic-pop'
                              : 'bg-[#1f190c] border-[#d4af37]/40 text-[#e7c86b]'
                          }`}>
                            {isCagnotteComplete ? 'Cagnotte complète' : 'Mode cagnotte'}
                          </span>
                        )}
                        {reservedLabel && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-700/50 text-emerald-300 font-bold">
                            {reservedLabel}
                          </span>
                        )}
                      </div>
                    </div>
                    {typeof renderPriorityBadge === 'function' && (
                      <div className="shrink-0 whitespace-nowrap">
                        {renderPriorityBadge(w)}
                      </div>
                    )}
                  </div>

                  {showCagnotteProgress && (
                    <div className="space-y-1.5">
                      <div
                        role="progressbar"
                        aria-label={`Progression de la cagnotte pour ${w.title}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={cagnottePercentage}
                        className="h-2.5 rounded-full bg-[#070708] border border-[#2c2518] overflow-hidden"
                      >
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#b89230] to-[#f0d477] transition-all duration-500"
                          style={{ width: `${cagnottePercentage}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] text-[#9e947f] tabular-nums">
                        <span>{cagnotteCollected.toFixed(2)} € collectés ({cagnottePercentage}%)</span>
                        <span>
                          {isCagnotteComplete
                            ? 'Cagnotte complète'
                            : `${cagnotteRemainingEuros} € restants`}
                        </span>
                      </div>
                    </div>
                  )}
                  {isGoddess && w.is_cagnotte && cagnotteContributors.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-[#9e947f] font-bold">
                        Participations validées
                      </div>
                      <ul className="space-y-1">
                        {cagnotteContributors.map((contributor) => (
                          <li
                            key={contributor.id}
                            className="flex items-center justify-between gap-2 text-xs text-[#c7bea9]"
                          >
                            <span className="truncate">{contributor.name}</span>
                            <span className="tabular-nums shrink-0">
                              {contributor.amount.toFixed(2)} €
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-2.5 border-t border-[#2c2518] flex-wrap">
                    {safeHref ? (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-[#18181d] border border-[#3d321c] text-xs font-semibold text-[#e7c86b] shrink-0 whitespace-nowrap"
                      >
                        Voir
                      </a>
                    ) : (
                      <span className="px-2.5 py-2 rounded-xl bg-[#141418] border border-[#2c2518] text-[11px] text-[#7a7160] shrink-0 whitespace-nowrap">
                        Sans lien
                      </span>
                    )}

                    {!isGoddess && !w.is_fulfilled && (
                      <button
                        type="button"
                        disabled={isReserving || (isReserved && !canCancelReserve)}
                        onClick={() => handleToggleReserve(w)}
                        title={
                          isReserved && !canCancelReserve
                            ? 'Réservé par un autre membre'
                            : canCancelReserve
                            ? 'Annuler ma réservation'
                            : 'Réserver cet article'
                        }
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition shrink-0 whitespace-nowrap ${
                          isReserved && !canCancelReserve
                            ? 'bg-[#141418] border-[#2c2518] text-[#7a7160] cursor-not-allowed'
                            : canCancelReserve
                            ? 'bg-emerald-950/70 border-emerald-700/50 text-emerald-300 hover:border-rose-500/60 hover:text-rose-200'
                            : 'bg-[#18181d] border-[#3d321c] text-[#f7f3e8] hover:border-[#e5c158]/60'
                        }`}
                      >
                        {isReserving
                          ? '...'
                          : isReserved
                          ? canCancelReserve
                            ? 'Annuler'
                            : 'Réservé ✓'
                          : 'Réserver'}
                      </button>
                    )}

                    {isGoddess && (
                      <>
                        {isReserved && !w.is_fulfilled && (
                          <button
                            type="button"
                            disabled={isReserving || isItemBusy}
                            onClick={() => handleToggleReserve(w)}
                            className="px-2.5 py-2 rounded-xl bg-[#18181d] border border-[#3d321c] text-[11px] font-semibold text-[#c7bea9] hover:text-rose-300 disabled:opacity-50 shrink-0 whitespace-nowrap"
                          >
                            {isReserving ? '...' : 'Libérer'}
                          </button>
                        )}
                        {!w.is_fulfilled && (
                          <select
                            disabled={isItemBusy}
                            value={w.priority || 'normal'}
                            onChange={(e) => handlePriorityChange(w, e.target.value)}
                            className="flex-1 min-w-0 bg-[#070708] border border-[#2c2518] rounded-xl px-2.5 py-2 text-xs text-[#e7c86b] font-semibold disabled:opacity-50"
                            title="Modifier la priorité"
                          >
                            <option value="urgent">Prioritaire</option>
                            <option value="normal">Normal</option>
                            <option value="high">Peu important</option>
                          </select>
                        )}
                        <button
                          type="button"
                          disabled={isItemBusy}
                          onClick={() => handleToggleFulfilled(w)}
                          className="w-9 h-9 rounded-xl bg-emerald-950/70 border border-emerald-700/40 text-emerald-300 flex items-center justify-center disabled:opacity-50 shrink-0"
                          aria-label="Marquer comme acquis"
                        >
                          {CheckIcon && <CheckIcon className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          disabled={isItemBusy}
                          onClick={() => handleDeleteWish(w)}
                          className="w-9 h-9 rounded-xl bg-[#18181d] border border-[#2c2518] text-[#9e947f] hover:text-rose-400 flex items-center justify-center disabled:opacity-50 shrink-0"
                          aria-label="Supprimer"
                        >
                          {TrashIcon && <TrashIcon className="w-4 h-4" />}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  };

  window.WishlistSection = WishlistSection;
})();
