(() => {
  const { useMemo, useState } = window.React || React;

  const PRIO_RANK = {
    urgent: 0,
    normal: 1,
    high: 2,
    Prioritaire: 0,
    Normal: 1,
    'Peu important': 2,
  };

  const WishlistSection = ({
    isGoddess,
    goddessId,
    wishlist = [],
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
    hideInlineForm = false,
    hideHeader = false,
  }) => {
    const [statusFilter, setStatusFilter] = useState('all'); // all | active | urgent | fulfilled
    const [sortBy, setSortBy] = useState('priority'); // priority | price_asc | price_desc | recent

    const sbClient = sbProp || window.sb;
    const notifyToast = showToastProp || window.showToast;
    const toUrl =
      normalizeUrlProp ||
      window.normalizeUrl ||
      ((v) => {
        const s = String(v || '').trim();
        if (!s) return '';
        return /^https?:\/\//i.test(s) ? s : `https://${s}`;
      });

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

      const parsePrice = (val) => {
        if (val === null || val === undefined || val === '') return Number.POSITIVE_INFINITY;
        const num = parseFloat(String(val).replace(',', '.').replace(/[^\d.-]/g, ''));
        return Number.isFinite(num) ? num : Number.POSITIVE_INFINITY;
      };

      return [...filtered].sort((a, b) => {
        if (a.is_fulfilled !== b.is_fulfilled) {
          return a.is_fulfilled ? 1 : -1;
        }
        if (sortBy === 'price_asc') {
          return parsePrice(a.price) - parsePrice(b.price);
        }
        if (sortBy === 'price_desc') {
          const pa = parsePrice(a.price);
          const pb = parsePrice(b.price);
          if (!Number.isFinite(pa) && !Number.isFinite(pb)) return 0;
          if (!Number.isFinite(pa)) return 1;
          if (!Number.isFinite(pb)) return -1;
          return pb - pa;
        }
        if (sortBy === 'recent') {
          return new Date(b.created_at || 0) - new Date(a.created_at || 0);
        }
        const ra = PRIO_RANK[a.priority] ?? 99;
        const rb = PRIO_RANK[b.priority] ?? 99;
        if (ra !== rb) return ra - rb;
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      });
    }, [wishlist, statusFilter, sortBy]);

    const handleAddWish = async (e) => {
      e.preventDefault();
      if (!sbClient || !runSb) return;

      const rawPrice = String(newWish?.price ?? '').trim().replace(',', '.');
      let parsedPrice = null;
      if (rawPrice !== '') {
        const num = Number(rawPrice);
        if (!Number.isFinite(num) || num < 0) {
          notifyToast?.('Prix invalide.');
          return;
        }
        parsedPrice = num;
      }

      const ok = await runSb(
        sbClient.from('wishlist_items').insert({
          goddess_id: goddessId,
          title: String(newWish?.title || '').trim(),
          price: parsedPrice,
          url: toUrl(newWish?.url),
          priority: newWish?.priority || 'normal',
        }),
        'Envie ajoutée.'
      );
      if (ok) {
        setNewWish({ title: '', price: '', url: '', priority: 'normal' });
        loadAllData?.(false);
      }
    };

    const handleToggleFulfilled = async (w) => {
      if (!sbClient || !runSb) return;
      await runSb(
        sbClient.from('wishlist_items').update({ is_fulfilled: !w.is_fulfilled }).eq('id', w.id)
      );
      loadAllData?.(false);
    };

    const handleDeleteWish = async (w) => {
      if (!sbClient || !runSb) return;
      await runSb(sbClient.from('wishlist_items').delete().eq('id', w.id));
      loadAllData?.(false);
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
                onChange={(e) => setNewWish({ ...newWish, title: e.target.value })}
                className="col-span-2 bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm min-w-0"
              />
              <input
                type="text"
                placeholder="Prix €"
                value={newWish?.price ?? ''}
                onChange={(e) => setNewWish({ ...newWish, price: e.target.value })}
                className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm min-w-0"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="Lien boutique"
                value={newWish?.url ?? ''}
                onChange={(e) => setNewWish({ ...newWish, url: e.target.value })}
                className="col-span-2 bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm min-w-0"
              />
              <select
                value={newWish?.priority || 'normal'}
                onChange={(e) => setNewWish({ ...newWish, priority: e.target.value })}
                className="bg-[#070708] border border-[#2c2518] rounded-xl px-2 py-2 text-xs min-w-0"
              >
                <option value="urgent">Prioritaire</option>
                <option value="normal">Normal</option>
                <option value="high">Peu important</option>
              </select>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl gold-btn text-xs font-extrabold">
              Ajouter à la wishlist
            </button>
          </form>
        )}

        <div className="flex items-center justify-between gap-2 flex-wrap">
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

          <select
            aria-label="Trier la wishlist"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="bg-[#070708] border border-[#2c2518] rounded-xl px-2.5 py-1.5 text-xs text-[#e7c86b] font-semibold"
          >
            <option value="priority">Tri : Priorité</option>
            <option value="price_asc">Tri : Prix croissant</option>
            <option value="price_desc">Tri : Prix décroissant</option>
            <option value="recent">Tri : Plus récent</option>
          </select>
        </div>

        {visibleWishlist.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] text-xs text-[#9e947f]">
            Aucune envie ne correspond à ce filtre.
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleWishlist.map((w) => (
              <div
                key={w.id}
                className={`p-4 rounded-2xl bg-[#111114] border ${
                  w.is_fulfilled ? 'border-emerald-800/40 opacity-60' : 'border-[#2c2518]'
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
                    {w.price !== null && w.price !== undefined && w.price !== '' && (
                      <div className="text-xs text-[#e7c86b] font-semibold mt-0.5 tabular-nums">
                        {w.price} €
                      </div>
                    )}
                  </div>
                  {typeof renderPriorityBadge === 'function' && (
                    <div className="shrink-0 whitespace-nowrap">
                      {renderPriorityBadge(w)}
                    </div>
                  )}
                </div>

                {(w.url || isGoddess) && (
                  <div className="flex items-center gap-2 pt-2.5 border-t border-[#2c2518]">
                    {w.url && (
                      <a
                        href={toUrl(w.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-[#18181d] border border-[#3d321c] text-xs font-semibold text-[#e7c86b] shrink-0 whitespace-nowrap"
                      >
                        Voir
                      </a>
                    )}
                    {isGoddess && (
                      <>
                        {!w.is_fulfilled && (
                          <select
                            value={w.priority || 'normal'}
                            onChange={(e) => handleUpdateWishlistPriority?.(w, e.target.value)}
                            className="flex-1 min-w-0 bg-[#070708] border border-[#2c2518] rounded-xl px-2.5 py-2 text-xs text-[#e7c86b] font-semibold"
                            title="Modifier la priorité"
                          >
                            <option value="urgent">Prioritaire</option>
                            <option value="normal">Normal</option>
                            <option value="high">Peu important</option>
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleFulfilled(w)}
                          className="w-9 h-9 rounded-xl bg-emerald-950/70 border border-emerald-700/40 text-emerald-300 flex items-center justify-center shrink-0"
                          aria-label="Marquer comme acquis"
                        >
                          {CheckIcon && <CheckIcon className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteWish(w)}
                          className="w-9 h-9 rounded-xl bg-[#18181d] border border-[#2c2518] text-[#9e947f] hover:text-rose-400 flex items-center justify-center shrink-0"
                          aria-label="Supprimer"
                        >
                          {TrashIcon && <TrashIcon className="w-4 h-4" />}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  window.WishlistSection = WishlistSection;
})();
