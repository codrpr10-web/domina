(function () {
  /**
   * [COMPOSANT] Accueil Déesse (onglet `home` côté Déesse).
   * Structure de haut en bas :
   *  1. Props & normalisations (listes, callbacks, clients)
   *  2. État local & verrous anti-double-clic
   *  3. Helpers (verdicts, notifications, exécution sécurisée)
   *  4. Dérivés (badges, compteurs par chien, verdicts orphelins)
   *  5. Rendu : Hero -> KPIs -> File "À traiter" -> Chiens liés (dépliable) -> Sanctions -> Code invite
   */
  function GoddessHomeSection(props) {
    // --- [1. PROPS & DÉSTRUCTURATION] ---
    const {
      currentUser = {},
      myDogs = [],
      setActiveTab,
      setGoddessSubTab,
      accounting = { total: 0 },
      goddessActionCount = 0,
      urgentWishlistCount = 0,
      priorityQueue = [],
      filteredPriorityQueue = [],
      priorityTypeFilter = 'all',
      setPriorityTypeFilter,
      priorityDogFilter = 'all',
      setPriorityDogFilter,
      missedPendingDecisions = [],
      pendingSurpriseDecisions = [],
      pendingReviewsCount = 0,
      pendingPunishmentsToValidate = [],
      pendingRedemptions = [],
      pendingPaymentsCount = 0,
      taskBusyMap = {},
      taskErrorMap = {},
      recentTaskVerdicts = {},
      openProofLightbox,
      openPenaltyModal,
      handleValidateTaskProof,
      handleValidateRandomInstance,
      openRandomPenaltyModal,
      copyInviteCode,
      sanctionDogFilter = 'all',
      setSanctionDogFilter,
      sanctionPeriod = '7d',
      setSanctionPeriod,
      sanctionStats = {
        successRate: 0,
        validatedTasks: 0,
        failedTasks: 0,
        executedPunishments: 0,
        totalPunishments: 0,
      },
      openRemoveDogModal,
      notify,
      showToast,
      SectionHeader,
      Icons,
      sb: sbProp,
      runSb,
      loadAllData,
    } = props || {};

    // Sécurisation des collections et du client Supabase
    const sb = sbProp || window.sb;
    const dogs = Array.isArray(myDogs) ? myDogs : [];
    const queue = Array.isArray(priorityQueue) ? priorityQueue : [];
    const filteredQueue = Array.isArray(filteredPriorityQueue) ? filteredPriorityQueue : [];
    const missedList = Array.isArray(missedPendingDecisions) ? missedPendingDecisions : [];
    const surpriseList = Array.isArray(pendingSurpriseDecisions) ? pendingSurpriseDecisions : [];
    const punishmentsList = Array.isArray(pendingPunishmentsToValidate)
      ? pendingPunishmentsToValidate
      : [];
    const redemptionsList = Array.isArray(pendingRedemptions) ? pendingRedemptions : [];

    // --- [2. ÉTAT LOCAL & VERROUS] ---
    // Empêche deux validations/refus simultanés sur la même carte de la file
    const [busyActionKey, setBusyActionKey] = React.useState(null);
    // Repli par défaut de la section "Mes chiens liés" pour alléger l'accueil
    const [dogsOpen, setDogsOpen] = React.useState(false);
    const nowMs = Date.now();

    // --- [3. HELPERS INTERNES] ---
    const getRawId = (raw) =>
      raw ? raw.id || raw.task_instance_id || raw.instance_id || null : null;

    // Supporte l'ancien format string et le nouvel objet { verdict, title }
    const extractVerdictEntry = (entry) => {
      if (!entry) return null;
      if (typeof entry === 'string') return { verdict: entry, title: '' };
      if (typeof entry === 'object' && entry.verdict) {
        return { verdict: entry.verdict, title: entry.title || '' };
      }
      return null;
    };

    const renderVerdictBanner = (key, title, verdict) => {
      const isOk = verdict === 'validated';
      return (
        <div
          key={key}
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
            isOk
              ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-300'
              : 'bg-rose-950/60 border-rose-800/50 text-rose-200'
          }`}
        >
          <span className="truncate">{title || 'Tâche'}</span>
          <span className="shrink-0">{isOk ? 'Validée ✓' : 'Refusée'}</span>
        </div>
      );
    };

    const safeToast = (msg) => {
      if (typeof showToast === 'function') showToast(msg);
    };

    const safeNotify = async (targetUserId, message, category, tag) => {
      if (typeof notify !== 'function') return;
      try {
        await notify(targetUserId, message, category, tag);
      } catch (e) {
        console.warn('NOTIFY_ERR:', e);
      }
    };

    const safeReload = () => {
      if (typeof loadAllData === 'function') loadAllData(false);
    };

    const runItemAction = async (key, fn) => {
      if (!key || busyActionKey === key) return;
      setBusyActionKey(key);
      try {
        await fn();
      } finally {
        setBusyActionKey((prev) => (prev === key ? null : prev));
      }
    };

    const renderHeader = (icon, iconClass, title, count) => {
      if (SectionHeader) {
        return (
          <SectionHeader
            icon={icon}
            iconClass={iconClass}
            title={title}
            count={count}
          />
        );
      }
      return (
        <div className="flex items-center justify-between gap-2 border-t border-[#2c2518]/70 pt-3">
          <h3 className="text-sm font-bold text-[#f7f3e8]">{title}</h3>
          {typeof count === 'number' && (
            <span className="text-xs text-[#9e947f] tabular-nums">{count}</span>
          )}
        </div>
      );
    };

    // Icônes optionnelles (évite un crash si une icône manque dans icons.js)
    const AlertIcon = Icons && Icons.Alert ? Icons.Alert : null;
    const EyeIcon = Icons && Icons.Eye ? Icons.Eye : null;
    const CopyIcon = Icons && Icons.Copy ? Icons.Copy : null;
    const UsersIcon = Icons && Icons.Users ? Icons.Users : null;
    const UserMinusIcon = Icons && Icons.UserMinus ? Icons.UserMinus : null;
    const ChevronDownIcon = Icons && Icons.ChevronDown ? Icons.ChevronDown : null;

    // Styles de badge et de bordure par type d'élément dans la file
    const typeBadgeMap = {
      missed: {
        label: 'Hors délai',
        cls: 'bg-rose-950/60 border-rose-800/40 text-rose-200',
        cardCls: 'border-rose-800/50',
      },
      surprise: {
        label: 'Surprise',
        cls: 'bg-[#1f190c] border-[#d4af37]/35 text-[#e7c86b]',
        cardCls: 'border-[#d4af37]/45',
      },
      proof: {
        label: 'Preuve',
        cls: 'bg-sky-950/50 border-sky-800/40 text-sky-200',
        cardCls: 'border-sky-800/40',
      },
      punishment: {
        label: 'Punition',
        cls: 'bg-rose-950/50 border-rose-800/40 text-rose-300',
        cardCls: 'border-[#2c2518]',
      },
      reward: {
        label: 'Achat',
        cls: 'bg-[#1a160e] border-[#3d321c] text-[#d8be72]',
        cardCls: 'border-[#2c2518]',
      },
      payment: {
        label: 'Paiement',
        cls: 'bg-emerald-950/50 border-emerald-800/40 text-emerald-200',
        cardCls: 'border-[#2c2518]',
      },
    };

    // --- [4. DONNÉES DÉRIVÉES] ---
    // Nombre d'actions en attente par chien (utilisé dans les filtres & la liste des chiens)
    const countsByDog = React.useMemo(() => {
      const map = new Map();
      queue.forEach((item) => {
        if (!item.dogId || item.dogId === '__other__') return;
        map.set(item.dogId, (map.get(item.dogId) || 0) + 1);
      });
      return map;
    }, [queue]);

    // IDs déjà présents dans la file filtrée (pour éviter de doubler le bandeau verdict)
    const activeIds = new Set(
      filteredQueue
        .map((it) => {
          const rawId = getRawId(it.raw);
          if (!rawId) return null;
          return it.kind === 'surprise' ? `rnd_${rawId}` : rawId;
        })
        .filter(Boolean)
    );

    // Verdicts récents dont l'élément a déjà disparu de la file filtrée
    const orphanVerdicts = Object.entries(recentTaskVerdicts || {})
      .map(([id, rawEntry]) => {
        const parsed = extractVerdictEntry(rawEntry);
        if (!parsed || activeIds.has(id)) return null;
        return { id, verdict: parsed.verdict, title: parsed.title };
      })
      .filter(Boolean);

    const hasActiveFilters = priorityTypeFilter !== 'all' || priorityDogFilter !== 'all';

    const resetFilters = () => {
      if (setPriorityTypeFilter) setPriorityTypeFilter('all');
      if (setPriorityDogFilter) setPriorityDogFilter('all');
    };

    return (
      <div className="space-y-6">
        {/* [SECTION A] HERO : bienvenue + raccourcis principaux */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-[#221a09] via-[#111114] to-[#0b0b0d] border border-[#d4af37]/40 space-y-3 shadow-[0_10px_28px_rgba(0,0,0,0.55)]">
          <div className="text-[10px] uppercase tracking-[0.24em] text-[#d4af37] font-bold">
            Accueil • Salon Déesse
          </div>
          <h1 className="font-editorial text-3xl font-bold tracking-wide gold-text">
            Bienvenue, {currentUser && currentUser.username}
          </h1>
          <p className="text-xs text-[#b8afa0] tabular-nums">{dogs.length} chien(s) lié(s)</p>
          <div className="flex items-center gap-2 pt-1 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab && setActiveTab('tasks')}
              className="px-3.5 py-2 rounded-xl gold-btn text-xs font-extrabold"
            >
              Gérer les tâches
            </button>
            <button
              type="button"
              onClick={() => setActiveTab && setActiveTab('accounting')}
              className="px-3.5 py-2 rounded-xl bg-[#18181d] border border-[#3d321c] text-xs font-semibold text-[#e7c86b]"
            >
              Comptabilité
            </button>
          </div>
        </div>

        {/* [SECTION B] KPIS CLIQUABLES : navigation rapide */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('accounting')}
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] hover:border-[#d4af37]/50 transition text-left"
          >
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">Encaissé</div>
            <div className="text-2xl font-extrabold text-[#e7c86b] mt-1 tabular-nums">
              {(accounting && accounting.total) || 0} €
            </div>
          </button>
          <div className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518]">
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">Chiens</div>
            <div className="text-2xl font-extrabold text-[#f7f3e8] mt-1 tabular-nums">
              {dogs.length}
            </div>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] hover:border-rose-500/50 transition text-left"
          >
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">À traiter</div>
            <div className="text-2xl font-extrabold text-rose-400 mt-1 tabular-nums">
              {goddessActionCount}
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              if (setGoddessSubTab) setGoddessSubTab('wishlist');
              if (setActiveTab) setActiveTab('goddess_space');
            }}
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] hover:border-emerald-500/50 transition text-left"
          >
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">Envies prio.</div>
            <div className="text-2xl font-extrabold text-emerald-400 mt-1 tabular-nums">
              {urgentWishlistCount}
            </div>
          </button>
        </div>

        {/* [SECTION C] FILE "À TRAITER MAINTENANT" : filtres, pills chiens & cartes d'action */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            {renderHeader(
              AlertIcon,
              'text-[#e7c86b]',
              'À traiter maintenant',
              filteredQueue.length
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[11px] text-[#e7c86b] font-semibold hover:underline shrink-0"
              >
                Réinitialiser
              </button>
            )}
          </div>

          {/* Filtres type + chien */}
          <div className="grid grid-cols-2 gap-2">
            <select
              value={priorityTypeFilter}
              onChange={(e) => setPriorityTypeFilter && setPriorityTypeFilter(e.target.value)}
              className="bg-[#111114] border border-[#2c2518] rounded-xl px-3 py-2 text-xs text-[#e7c86b] font-semibold"
            >
              <option value="all">Tous types ({queue.length})</option>
              <option value="missed">Hors délai ({missedList.length})</option>
              <option value="surprise">Ordres surprises ({surpriseList.length})</option>
              <option value="proof">Preuves photo ({pendingReviewsCount})</option>
              <option value="punishment">Punitions ({punishmentsList.length})</option>
              <option value="reward">Achats ({redemptionsList.length})</option>
              <option value="payment">Paiements ({pendingPaymentsCount})</option>
            </select>
            <select
              value={priorityDogFilter}
              onChange={(e) => setPriorityDogFilter && setPriorityDogFilter(e.target.value)}
              className="bg-[#111114] border border-[#2c2518] rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">Tous les chiens</option>
              {dogs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.username} ({countsByDog.get(d.id) || 0})
                </option>
              ))}
            </select>
          </div>

          {/* Pills de filtrage rapide par chien (affichées si > 1 chien) */}
          {dogs.length > 1 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setPriorityDogFilter && setPriorityDogFilter('all')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                  priorityDogFilter === 'all'
                    ? 'bg-[#1f190c] border-[#d4af37]/60 text-[#e7c86b]'
                    : 'bg-[#111114] border-[#2c2518] text-[#9e947f]'
                }`}
              >
                Tous ({queue.length})
              </button>
              {dogs.map((d) => {
                const c = countsByDog.get(d.id) || 0;
                const active = priorityDogFilter === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setPriorityDogFilter && setPriorityDogFilter(d.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition tabular-nums ${
                      active
                        ? 'bg-[#1f190c] border-[#d4af37]/60 text-[#e7c86b]'
                        : 'bg-[#111114] border-[#2c2518] text-[#c7bea9]'
                    }`}
                  >
                    {d.username} {c > 0 ? `• ${c}` : ''}
                  </button>
                );
              })}
            </div>
          )}

          {/* Bandeaux de verdict orphelins */}
          {orphanVerdicts.length > 0 && (
            <div className="space-y-2">
              {orphanVerdicts.map((v) =>
                renderVerdictBanner(`flash_${v.id}`, v.title, v.verdict)
              )}
            </div>
          )}

          {/* Liste des éléments ou état vide */}
          {filteredQueue.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#111114]/70 border border-[#2c2518] text-xs text-[#9e947f] text-center space-y-2">
              <div>Rien à traiter sur ce filtre.</div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-3 py-1.5 rounded-xl bg-[#18181d] border border-[#3d321c] text-[#e7c86b] font-semibold"
                >
                  Réinitialiser les filtres
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredQueue.map((item) => {
                const typeBadge = typeBadgeMap[item.kind] || {
                  label: item.kind,
                  cls: 'bg-[#18181d] border-[#3d321c] text-[#e7c86b]',
                  cardCls: 'border-[#2c2518]',
                };
                const rawId = getRawId(item.raw);
                const verdictKey =
                  item.kind === 'surprise' && rawId ? `rnd_${rawId}` : rawId;
                const parsedVerdict = verdictKey
                  ? extractVerdictEntry(recentTaskVerdicts[verdictKey])
                  : null;

                if (parsedVerdict) {
                  return renderVerdictBanner(
                    `${item.id}_done`,
                    parsedVerdict.title || item.title,
                    parsedVerdict.verdict
                  );
                }

                const isValidating =
                  item.kind === 'proof' &&
                  rawId &&
                  taskBusyMap[rawId] === 'validating';
                const isItemBusy = busyActionKey === item.id || isValidating;

                const isSurpriseExpired =
                  item.kind === 'surprise' &&
                  item.raw &&
                  item.raw.status !== 'submitted' &&
                  (item.raw.status === 'expired' ||
                    (item.raw.expires_at && new Date(item.raw.expires_at).getTime() <= nowMs));

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl bg-[#111114] border ${typeBadge.cardCls} space-y-2.5`}
                  >
                    {/* En-tête carte : badge type, chien, titre, sous-titre */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${typeBadge.cls}`}
                        >
                          {typeBadge.label}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#18181d] border border-[#2c2518] text-[#c7bea9] font-semibold">
                          {item.dogName}
                        </span>
                      </div>
                      <div className="font-bold text-sm text-[#f7f3e8] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#9e947f] mt-0.5 tabular-nums">
                        {item.subtitle}
                      </div>
                    </div>

                    {/* Aperçu preuve photo (tâches classiques) */}
                    {item.kind === 'proof' && item.raw && item.raw.proof_path && (
                      <button
                        type="button"
                        onClick={() => openProofLightbox && openProofLightbox(item.raw)}
                        className="inline-flex items-center gap-1.5 text-[11px] text-[#e7c86b] font-semibold"
                      >
                        {EyeIcon ? <EyeIcon className="w-3.5 h-3.5" /> : null}
                        Ouvrir la preuve en grand
                      </button>
                    )}

                    {/* Message d'erreur éventuel */}
                    {item.kind === 'proof' && rawId && taskErrorMap[rawId] && (
                      <div className="text-xs text-rose-200 bg-rose-950/70 rounded-xl px-3 py-2">
                        {taskErrorMap[rawId]}
                      </div>
                    )}

                    {/* Boutons d'action selon le type d'élément */}
                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#2c2518]/80">
                      {item.kind === 'missed' && (
                        <button
                          type="button"
                          disabled={isItemBusy}
                          onClick={() => openPenaltyModal && openPenaltyModal(item.raw, 'missed')}
                          className="px-3.5 py-2 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                        >
                          Choisir sanction
                        </button>
                      )}

                      {item.kind === 'surprise' && item.raw && item.raw.status === 'submitted' && (
                        <>
                          <button
                            type="button"
                            disabled={isItemBusy}
                            onClick={() =>
                              runItemAction(item.id, async () => {
                                if (handleValidateRandomInstance) {
                                  await handleValidateRandomInstance(item.raw, 'validated');
                                }
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-xs font-bold disabled:opacity-50"
                          >
                            {isItemBusy ? 'En cours…' : 'Valider'}
                          </button>
                          <button
                            type="button"
                            disabled={isItemBusy}
                            onClick={() =>
                              openRandomPenaltyModal &&
                              openRandomPenaltyModal(item.raw, 'reject')
                            }
                            className="px-3 py-1.5 rounded-xl bg-rose-950/70 border border-rose-800/60 text-rose-200 text-xs font-bold disabled:opacity-50"
                          >
                            Refuser
                          </button>
                        </>
                      )}

                      {isSurpriseExpired && (
                        <button
                          type="button"
                          disabled={isItemBusy}
                          onClick={() =>
                            openRandomPenaltyModal &&
                            openRandomPenaltyModal(item.raw, 'expired')
                          }
                          className="px-3.5 py-2 rounded-xl gold-btn text-xs font-extrabold disabled:opacity-50"
                        >
                          Choisir sanction
                        </button>
                      )}

                      {item.kind === 'proof' && (
                        <>
                          <button
                            type="button"
                            disabled={isItemBusy}
                            onClick={() =>
                              handleValidateTaskProof && handleValidateTaskProof(item.raw)
                            }
                            className="px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-xs font-bold disabled:opacity-50"
                          >
                            {isValidating ? 'Validation...' : 'Valider'}
                          </button>
                          <button
                            type="button"
                            disabled={isItemBusy}
                            onClick={() => openPenaltyModal && openPenaltyModal(item.raw, 'reject')}
                            className="px-3 py-1.5 rounded-xl bg-rose-950/70 border border-rose-800/60 text-rose-200 text-xs font-bold disabled:opacity-50"
                          >
                            Refuser
                          </button>
                        </>
                      )}

                      {item.kind === 'punishment' && (
                        <button
                          type="button"
                          disabled={isItemBusy}
                          onClick={() =>
                            runItemAction(item.id, async () => {
                              if (!sb || typeof runSb !== 'function') return;
                              const ok = await runSb(
                                sb
                                  .from('punishment_logs')
                                  .update({ status: 'validated' })
                                  .eq('id', item.raw.id),
                                'Punition validée !'
                              );
                              if (!ok) return;
                              safeNotify(
                                item.raw.dog_id,
                                `Punition "${item.raw.result}" validée par la Déesse.`,
                                'punishment',
                                `pun-val-${item.raw.id}`
                              );
                              safeReload();
                            })
                          }
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-xs font-bold disabled:opacity-50"
                        >
                          {isItemBusy ? 'En cours…' : 'Valider'}
                        </button>
                      )}

                      {item.kind === 'reward' && (
                        <>
                          <button
                            type="button"
                            disabled={isItemBusy}
                            onClick={() =>
                              runItemAction(item.id, async () => {
                                if (!sb || typeof runSb !== 'function') return;
                                const ok = await runSb(
                                  sb
                                    .from('reward_redemptions')
                                    .update({ status: 'approved' })
                                    .eq('id', item.raw.id),
                                  'Validée !'
                                );
                                if (!ok) return;
                                safeNotify(
                                  item.raw.dog_id,
                                  `Récompense "${item.raw.reward_title}" validée !`,
                                  'reward',
                                  `rew-app-${item.raw.id}`
                                );
                                safeReload();
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-xs font-bold disabled:opacity-50"
                          >
                            {isItemBusy ? 'En cours…' : 'Valider'}
                          </button>
                          <button
                            type="button"
                            disabled={isItemBusy}
                            onClick={() =>
                              runItemAction(item.id, async () => {
                                if (!sb) return;
                                const { error } = await sb.rpc('reject_redemption', {
                                  p_redemption_id: item.raw.id,
                                });
                                if (error) return safeToast('Erreur : ' + error.message);
                                safeToast('Refusée et remboursée.');
                                safeNotify(
                                  item.raw.dog_id,
                                  `Récompense "${item.raw.reward_title}" refusée (remboursée).`,
                                  'reward',
                                  `rew-rej-${item.raw.id}`
                                );
                                safeReload();
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-rose-950/70 border border-rose-800/60 text-rose-200 text-xs font-bold disabled:opacity-50"
                          >
                            Refuser
                          </button>
                        </>
                      )}

                      {item.kind === 'payment' && (
                        <>
                          <button
                            type="button"
                            disabled={isItemBusy}
                            onClick={() =>
                              runItemAction(item.id, async () => {
                                if (!sb || typeof runSb !== 'function') return;
                                const ok = await runSb(
                                  sb
                                    .from('payments')
                                    .update({ status: 'validated' })
                                    .eq('id', item.raw.id),
                                  'Validé !'
                                );
                                if (!ok) return;
                                if (item.raw.dog_id) {
                                  safeNotify(
                                    item.raw.dog_id,
                                    `Paiement de ${item.raw.amount} € validé !`,
                                    'payment',
                                    `pay-val-${item.raw.id}`
                                  );
                                }
                                safeReload();
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-xs font-bold disabled:opacity-50"
                          >
                            {isItemBusy ? 'En cours…' : 'Valider'}
                          </button>
                          <button
                            type="button"
                            disabled={isItemBusy}
                            onClick={() =>
                              runItemAction(item.id, async () => {
                                if (!sb || typeof runSb !== 'function') return;
                                const ok = await runSb(
                                  sb
                                    .from('payments')
                                    .update({ status: 'rejected' })
                                    .eq('id', item.raw.id),
                                  'Refusé.'
                                );
                                if (!ok) return;
                                if (item.raw.dog_id) {
                                  safeNotify(
                                    item.raw.dog_id,
                                    `Paiement de ${item.raw.amount} € refusé.`,
                                    'payment',
                                    `pay-rej-${item.raw.id}`
                                  );
                                }
                                safeReload();
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-rose-950/70 border border-rose-800/60 text-rose-200 text-xs font-bold disabled:opacity-50"
                          >
                            Refuser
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

        {/* [SECTION D] CHIENS LIÉS (DÉPLIABLE) : points, compteur d'actions & dissociation */}
        {dogs.length > 0 && (
          <section className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] space-y-3">
            <button
              type="button"
              aria-expanded={dogsOpen}
              onClick={() => setDogsOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-[#d4af37] flex items-center gap-1.5">
                {UsersIcon ? <UsersIcon className="w-3.5 h-3.5" /> : null}
                <span>Mes chiens liés</span>
                <span className="text-[#9e947f] tabular-nums">({dogs.length})</span>
              </span>
              <span className="text-[11px] text-[#c7bea9] font-semibold inline-flex items-center gap-1">
                {dogsOpen ? 'Masquer' : 'Afficher'}
                {ChevronDownIcon ? (
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 transition-transform ${dogsOpen ? 'rotate-180' : ''}`}
                  />
                ) : null}
              </span>
            </button>

            {dogsOpen && (
              <div className="space-y-2 pt-1 border-t border-[#2c2518]/70">
                {dogs.map((d) => {
                  const pendingCount = countsByDog.get(d.id) || 0;
                  return (
                    <div
                      key={d.id}
                      className="px-3 py-2.5 rounded-xl bg-[#070708] border border-[#2c2518] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#f7f3e8] truncate flex items-center gap-2">
                          <span>{d.username}</span>
                          {pendingCount > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-950/70 text-rose-300 tabular-nums">
                              {pendingCount} à traiter
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#e7c86b] tabular-nums">
                          {d.points || 0} pts
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openRemoveDogModal && openRemoveDogModal(d)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-950/60 border border-rose-800/50 text-rose-200 font-bold inline-flex items-center gap-1 hover:bg-rose-950 transition shrink-0"
                      >
                        {UserMinusIcon ? <UserMinusIcon className="w-3.5 h-3.5" /> : null}
                        Retirer
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* [SECTION E] SANCTIONS : statistiques filtrables */}
        {dogs.length > 0 && (
          <section className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-[#d4af37]">
                Tableau de bord sanctions
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  value={sanctionDogFilter}
                  onChange={(e) => setSanctionDogFilter && setSanctionDogFilter(e.target.value)}
                  className="bg-[#070708] border border-[#2c2518] rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="all">Tous les chiens</option>
                  {dogs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.username}
                    </option>
                  ))}
                </select>
                <select
                  value={sanctionPeriod}
                  onChange={(e) => setSanctionPeriod && setSanctionPeriod(e.target.value)}
                  className="bg-[#070708] border border-[#2c2518] rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="7d">7j</option>
                  <option value="30d">30j</option>
                  <option value="all">Tout</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-[#070708] border border-[#2c2518]">
                <div className="text-[10px] text-[#9e947f] uppercase">Réussite</div>
                <div className="text-lg font-extrabold text-emerald-400 tabular-nums">
                  {sanctionStats.successRate}%
                </div>
                <div className="text-[10px] text-[#7a7160] tabular-nums">
                  {sanctionStats.validatedTasks} validées
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#070708] border border-[#2c2518]">
                <div className="text-[10px] text-[#9e947f] uppercase">Échecs</div>
                <div className="text-lg font-extrabold text-rose-400 tabular-nums">
                  {sanctionStats.failedTasks}
                </div>
                <div className="text-[10px] text-[#7a7160]">refus / retard</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#070708] border border-[#2c2518]">
                <div className="text-[10px] text-[#9e947f] uppercase">Punitions</div>
                <div className="text-lg font-extrabold text-[#e7c86b] tabular-nums">
                  {sanctionStats.executedPunishments}/{sanctionStats.totalPunishments}
                </div>
                <div className="text-[10px] text-[#7a7160]">exécutées</div>
              </div>
            </div>
          </section>
        )}

        {/* [SECTION F] CODE D'INVITATION COMPACT */}
        <section className="px-4 py-3 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#d4af37]">
              Code d’invitation
            </div>
            <div className="font-mono text-sm tracking-widest text-[#f7e7b4] truncate">
              {currentUser && currentUser.invite_code}
            </div>
          </div>
          <button
            type="button"
            onClick={() => copyInviteCode && copyInviteCode()}
            className="px-3 py-2 rounded-xl bg-[#18181d] border border-[#3d321c] text-xs text-[#e7c86b] font-semibold inline-flex items-center gap-1.5 shrink-0"
          >
            {CopyIcon ? <CopyIcon className="w-3.5 h-3.5" /> : null}
            Copier
          </button>
        </section>
      </div>
    );
  }

  window.GoddessHomeSection = GoddessHomeSection;
})();
