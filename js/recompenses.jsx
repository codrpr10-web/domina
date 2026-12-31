(function () {
  const { useState } = window.React || {};

  function RewardsSection(props) {
    const {
      isGoddess,
      goddessId,
      currentUser,
      myDogs = [],
      effectivePointsDogId,
      pointsAdjust,
      setPointsAdjust,
      handleDeductPoints,
      newReward,
      setNewReward,
      rewards = [],
      pendingRedemptions = [],
      historyRedemptions = [],
      historyOpen = {},
      toggleHistory,
      handleBuyReward,
      notify,
      showToast,
      CollapsibleHistory,
      SectionHeader,
      Icons,
      sb: sbProp,
      runSb,
      loadAllData,
    } = props || {};

    const sb = sbProp || window.sb;
    const dogs = Array.isArray(myDogs) ? myDogs : [];
    const rewardList = Array.isArray(rewards) ? rewards : [];
    const pendingList = Array.isArray(pendingRedemptions) ? pendingRedemptions : [];
    const historyList = Array.isArray(historyRedemptions) ? historyRedemptions : [];

    // [ANTI-DOUBLON] Etats de verrouillage locaux (reset garantis via try / finally)
    const [busyRedemptionId, setBusyRedemptionId] = useState(null); // Validation d'un achat (par rd.id)
    const [busyAddReward, setBusyAddReward] = useState(false); // Ajout boutique
    const [busyDeleteRewardId, setBusyDeleteRewardId] = useState(null); // Suppression catalogue (par r.id)
    const [busyBuyRewardId, setBusyBuyRewardId] = useState(null); // Achat cote chien (par r.id)
    const [busyDeductPoints, setBusyDeductPoints] = useState(false); // Retrait de points

    const safeNotify = async (targetUserId, message, category, tag) => {
      if (typeof notify !== 'function') return;
      try {
        await notify(targetUserId, message, category, tag);
      } catch (e) {
        console.warn('NOTIFY_REW_ERR:', e);
      }
    };

    const safeReload = () => {
      if (typeof loadAllData === 'function') loadAllData(false);
    };

    const renderHeader = (icon, iconClass, title) => {
      if (SectionHeader) {
        return <SectionHeader icon={icon} iconClass={iconClass} title={title} />;
      }
      return <h3 className="text-xs font-bold uppercase tracking-wider text-[#e5c158]">{title}</h3>;
    };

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
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#e5c158]">
            {title} ({count})
          </h3>
          {children}
        </section>
      );
    };

    const TrashIcon = Icons && Icons.Trash ? Icons.Trash : null;
    const MinusCircleIcon = Icons && Icons.MinusCircle ? Icons.MinusCircle : null;
    const AwardIcon = Icons && Icons.Award ? Icons.Award : null;

    // ==================== VUE GODDESS ====================
    if (isGoddess) {
      return (
        <div className="space-y-6">
          {/* [GODDESS] Retirer des points (anti-doublon: busyDeductPoints) */}
          <section className="p-5 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-4">
            {renderHeader(MinusCircleIcon, 'text-[#e5c158]', 'Retirer des points')}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (typeof handleDeductPoints !== 'function' || busyDeductPoints) return;
                setBusyDeductPoints(true);
                try {
                  await handleDeductPoints(
                    effectivePointsDogId,
                    pointsAdjust && pointsAdjust.amount,
                    pointsAdjust && pointsAdjust.reason
                  );
                  if (typeof setPointsAdjust === 'function') {
                    setPointsAdjust((p) => ({ ...(p || {}), amount: '', reason: '' }));
                  }
                } finally {
                  setBusyDeductPoints(false);
                }
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={effectivePointsDogId || ''}
                  onChange={(e) =>
                    setPointsAdjust &&
                    setPointsAdjust((p) => ({ ...(p || {}), dogId: e.target.value }))
                  }
                  className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
                >
                  {dogs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.username} ({d.points || 0} pts)
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="Points à retirer"
                  value={(pointsAdjust && pointsAdjust.amount) || ''}
                  onChange={(e) =>
                    setPointsAdjust &&
                    setPointsAdjust((p) => ({ ...(p || {}), amount: e.target.value }))
                  }
                  className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Motif (optionnel)"
                value={(pointsAdjust && pointsAdjust.reason) || ''}
                onChange={(e) =>
                  setPointsAdjust &&
                  setPointsAdjust((p) => ({ ...(p || {}), reason: e.target.value }))
                }
                className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busyDeductPoints}
                className="w-full py-2.5 rounded-xl bg-rose-950/80 border border-rose-800/60 text-rose-200 text-xs font-extrabold disabled:opacity-50"
              >
                {busyDeductPoints ? 'En cours…' : 'Retirer les points'}
              </button>
            </form>
          </section>

          {/* [GODDESS] Ajouter une recompense (anti-doublon: busyAddReward) */}
          <section className="p-5 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-4">
            {renderHeader(AwardIcon, 'text-[#e5c158]', 'Ajouter une récompense')}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!sb || typeof runSb !== 'function' || busyAddReward) return;
                setBusyAddReward(true);
                try {
                  const ok = await runSb(
                    sb.from('rewards').insert({
                      goddess_id: goddessId,
                      title: newReward && newReward.title,
                      cost: Number(newReward && newReward.cost) || 50,
                      description: (newReward && newReward.description) || '',
                    }),
                    'Récompense ajoutée.'
                  );
                  if (ok) {
                    if (typeof setNewReward === 'function') {
                      setNewReward({ title: '', cost: 100, description: '' });
                    }
                    safeReload();
                  }
                } finally {
                  setBusyAddReward(false);
                }
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Récompense"
                  value={(newReward && newReward.title) || ''}
                  onChange={(e) =>
                    setNewReward &&
                    setNewReward((p) => ({ ...(p || {}), title: e.target.value }))
                  }
                  className="col-span-2 bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2.5 text-sm"
                />
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="Pts"
                  value={(newReward && newReward.cost) || ''}
                  onChange={(e) =>
                    setNewReward &&
                    setNewReward((p) => ({ ...(p || {}), cost: e.target.value }))
                  }
                  className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2.5 text-sm"
                />
              </div>
              <input
                type="text"
                placeholder="Description"
                value={(newReward && newReward.description) || ''}
                onChange={(e) =>
                  setNewReward &&
                  setNewReward((p) => ({ ...(p || {}), description: e.target.value }))
                }
                className="w-full bg-[#070708] border border-[#2c2518] rounded-xl px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busyAddReward}
                className="w-full py-2.5 rounded-xl gold-btn text-sm font-extrabold disabled:opacity-50"
              >
                {busyAddReward ? 'En cours…' : 'Ajouter à la boutique'}
              </button>
            </form>
          </section>

          {/* [GODDESS] Catalogue + suppression avec confirmation (anti-doublon: busyDeleteRewardId) */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4af37]">
              Catalogue ({rewardList.length})
            </h3>
            {rewardList.map((r) => {
              const isDeleting = busyDeleteRewardId === r.id;
              return (
                <div
                  key={r.id}
                  className="p-3.5 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-sm">
                      {r.title}{' '}
                      <span className="text-[#e7c86b] text-xs font-bold tabular-nums">
                        ({r.cost} pts)
                      </span>
                    </div>
                    <div className="text-xs text-[#9e947f]">{r.description}</div>
                  </div>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={async () => {
                      if (!sb || typeof runSb !== 'function' || isDeleting) return;
                      const confirmed = window.confirm(
                        `Supprimer la récompense "${r.title}" (${r.cost} pts) du catalogue ?`
                      );
                      if (!confirmed) return;

                      setBusyDeleteRewardId(r.id);
                      try {
                        const ok = await runSb(
                          sb.from('rewards').delete().eq('id', r.id),
                          'Récompense supprimée.'
                        );
                        if (ok) safeReload();
                      } finally {
                        setBusyDeleteRewardId((prev) => (prev === r.id ? null : prev));
                      }
                    }}
                    className="p-2 text-[#9e947f] hover:text-rose-400 disabled:opacity-50"
                  >
                    {isDeleting
                      ? 'En cours…'
                      : TrashIcon
                        ? <TrashIcon className="w-4 h-4" />
                        : 'Suppr.'}
                  </button>
                </div>
              );
            })}
          </section>

          {/* [GODDESS] Achats a valider (anti-doublon: busyRedemptionId) */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#e5c158]">
              Achats à valider ({pendingList.length})
            </h3>
            {pendingList.length === 0 ? (
              <div className="p-4 rounded-2xl bg-[#111114]/70 border border-[#2c2518] text-xs text-[#9e947f]">
                Aucun achat en attente.
              </div>
            ) : (
              pendingList.map((rd) => {
                const dog = dogs.find((u) => u.id === rd.dog_id);
                return (
                  <div
                    key={rd.id}
                    className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-sm">{rd.reward_title}</div>
                      <div className="text-xs text-[#9e947f]">
                        {dog && dog.username} • {rd.cost} pts • {rd.date_label}
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busyRedemptionId === rd.id}
                        onClick={async () => {
                          if (!sb || typeof runSb !== 'function' || busyRedemptionId === rd.id) return;
                          setBusyRedemptionId(rd.id);
                          try {
                            const ok = await runSb(
                              sb
                                .from('reward_redemptions')
                                .update({ status: 'approved' })
                                .eq('id', rd.id),
                              'Validée !'
                            );
                            if (!ok) return;
                            safeNotify(
                              rd.dog_id,
                              `Récompense "${rd.reward_title}" validée !`,
                              'reward',
                              `rew-val-${rd.id}`
                            );
                            if (typeof loadAllData === 'function') await loadAllData(false);
                          } finally {
                            setBusyRedemptionId((prev) => (prev === rd.id ? null : prev));
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-xs font-bold disabled:opacity-50"
                      >
                        {busyRedemptionId === rd.id ? 'En cours…' : 'Valider'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>

          {/* [GODDESS] Historique des recompenses */}
          {renderHistory(
            'Historique des récompenses',
            historyList.length,
            historyOpen && historyOpen.goddessRedemptions,
            () => toggleHistory && toggleHistory('goddessRedemptions'),
            historyList.length === 0 ? (
              <p className="text-xs text-[#9e947f]">Aucun achat traité.</p>
            ) : (
              historyList.map((rd) => {
                const dog = dogs.find((u) => u.id === rd.dog_id);
                const isApproved = rd.status === 'approved' || rd.status === 'delivered';
                return (
                  <div
                    key={rd.id}
                    className="p-3.5 rounded-2xl bg-[#070708] border border-[#2c2518] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-sm">{rd.reward_title}</div>
                      <div className="text-xs text-[#9e947f]">
                        {dog && dog.username} • {rd.cost} pts • {rd.date_label}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        isApproved ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isApproved ? 'Validée' : 'Refusée'}
                    </span>
                  </div>
                );
              })
            )
          )}
        </div>
      );
    }

    // ==================== VUE CHIEN ====================
    const balance = (currentUser && currentUser.points) || 0;

    return (
      <div className="space-y-6">
        {/* [CHIEN] Solde disponible */}
        <div className="p-5 rounded-3xl bg-gradient-to-r from-[#231b0b] to-[#111114] border border-[#d4af37]/45 flex items-center justify-between">
          <div>
            <div className="text-xs text-[#e7c86b]">Votre solde disponible</div>
            <div className="text-3xl font-extrabold gold-text mt-0.5 tabular-nums">
              {balance} pts
            </div>
          </div>
          {AwardIcon ? <AwardIcon className="w-10 h-10 text-[#e7c86b]" /> : null}
        </div>

        {/* [CHIEN] Boutique + achat (anti-doublon: busyBuyRewardId) */}
        <section className="space-y-3">
          <h2 className="font-editorial font-bold text-xl">Boutique des récompenses</h2>
          {rewardList.map((r) => {
            const isBuying = busyBuyRewardId === r.id;
            return (
              <div
                key={r.id}
                className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold text-sm">{r.title}</div>
                  <div className="text-xs text-[#9e947f] mt-0.5">{r.description}</div>
                  <div className="text-xs text-[#e7c86b] font-bold mt-1 tabular-nums">
                    {r.cost} pts
                  </div>
                </div>
                <button
                  type="button"
                  disabled={balance < r.cost || isBuying}
                  onClick={async () => {
                    if (typeof handleBuyReward !== 'function' || isBuying) return;
                    setBusyBuyRewardId(r.id);
                    try {
                      await handleBuyReward(r);
                    } finally {
                      setBusyBuyRewardId((prev) => (prev === r.id ? null : prev));
                    }
                  }}
                  className="px-4 py-2 rounded-xl gold-btn disabled:opacity-40 text-xs font-extrabold shrink-0"
                >
                  {isBuying ? 'En cours…' : 'Acheter'}
                </button>
              </div>
            );
          })}
        </section>

        {/* [CHIEN] Achats en attente */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#e7c86b]">
            Achats en attente ({pendingList.length})
          </h3>
          {pendingList.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#111114]/70 border border-[#2c2518] text-xs text-[#9e947f]">
              Aucun achat en attente.
            </div>
          ) : (
            pendingList.map((rd) => (
              <div
                key={rd.id}
                className="p-3.5 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between text-xs"
              >
                <span>
                  {rd.reward_title} ({rd.cost} pts)
                </span>
                <span className="text-[#e7c86b] font-semibold">En attente</span>
              </div>
            ))
          )}
        </section>

        {/* [CHIEN] Historique de mes achats */}
        {renderHistory(
          'Historique de mes achats',
          historyList.length,
          historyOpen && historyOpen.dogRedemptions,
          () => toggleHistory && toggleHistory('dogRedemptions'),
          historyList.length === 0 ? (
            <p className="text-xs text-[#9e947f]">Aucun achat passé.</p>
          ) : (
            historyList.map((rd) => {
              const isApproved = rd.status === 'approved' || rd.status === 'delivered';
              return (
                <div
                  key={rd.id}
                  className="p-3.5 rounded-2xl bg-[#070708] border border-[#2c2518] flex items-center justify-between text-xs"
                >
                  <span>
                    {rd.reward_title} ({rd.cost} pts) • {rd.date_label}
                  </span>
                  <span
                    className={
                      isApproved
                        ? 'text-emerald-400 font-semibold'
                        : 'text-rose-400 font-semibold'
                    }
                  >
                    {isApproved ? 'Validée' : 'Refusée & remboursée'}
                  </span>
                </div>
              );
            })
          )
        )}
      </div>
    );
  }

  window.RewardsSection = RewardsSection;
})();
