(function () {
  /**
   * [COMPOSANT] Accueil Chien (onglet `home` côté Chien).
   * Structure de haut en bas :
   *  1. Props & normalisations
   *  2. État local (repli du journal)
   *  3. Helpers & dérivés (badges de date, aperçu des liens, tâches restantes)
   *  4. Rendu : Hero -> KPIs cliquables -> Rituel du jour (Surprise + Retard + Tâches) -> Date & Liens -> Journal dépliable
   */
  function DogHomeSection(props) {
    // --- [1. PROPS & DÉSTRUCTURATION] ---
    const {
      currentUser = {},
      linkedGoddess,
      setActiveTab,
      setJournalModalOpen,
      setGoddessSubTab,
      dogPendingTasksCount = 0,
      dogActionableTasks = [],
      activeSurpriseOrder = null, // Optionnel : { title, remainingLabel, onAction } si branché depuis App
      renderSurpriseStrip = null, // Optionnel : rendu custom fourni par App pour éviter tout doublon
      pendingPunishmentsToValidate = [],
      dogValidatedPaymentsTotal = 0,
      dogMissedTodayCount = 0,
      renderDogJournalSection,
      nextImportantDate,
      nextDateInfo,
      paymentLinks = [],
      urgentWishlistCount = 0,
      SectionHeader,
      Icons,
    } = props || {};

    const actionableTasks = Array.isArray(dogActionableTasks) ? dogActionableTasks : [];
    const punishmentsList = Array.isArray(pendingPunishmentsToValidate)
      ? pendingPunishmentsToValidate
      : [];
    const links = Array.isArray(paymentLinks) ? paymentLinks : [];

    // --- [2. ÉTAT LOCAL] ---
    // Journal/reçu replié par défaut pour garder l'accueil léger
    const [journalOpen, setJournalOpen] = React.useState(false);

    // --- [3. HELPERS & DÉRIVÉS] ---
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
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#e5c158]">
          {title}
          {typeof count === 'number' ? ` (${count})` : ''}
        </h3>
      );
    };

    // Libellé lisible pour la prochaine date importante
    const dateBadgeLabel = !nextDateInfo
      ? null
      : nextDateInfo.days === 0
        ? 'Aujourd’hui'
        : nextDateInfo.days === 1
          ? 'Demain'
          : nextDateInfo.days > 1
            ? `J-${nextDateInfo.days}`
            : 'Passée';

    // Aperçu court des plateformes pour éviter le débordement sur mobile
    const platformsPreview =
      links.length === 0
        ? 'Aucun lien'
        : links.length <= 2
          ? links
              .map((l) => l && l.platform)
              .filter(Boolean)
              .join(' • ')
          : `${links
              .slice(0, 2)
              .map((l) => l && l.platform)
              .filter(Boolean)
              .join(' • ')} +${links.length - 2}`;

    const remainingTasksCount = Math.max(0, actionableTasks.length - 3);
    const hasRitualAlerts =
      Boolean(renderSurpriseStrip) ||
      Boolean(activeSurpriseOrder) ||
      dogMissedTodayCount > 0;

    // Icônes optionnelles
    const FileTextIcon = Icons && Icons.FileText ? Icons.FileText : null;
    const AlertIcon = Icons && Icons.Alert ? Icons.Alert : null;
    const ClockIcon = Icons && Icons.Clock ? Icons.Clock : null;
    const CalendarIcon = Icons && Icons.Calendar ? Icons.Calendar : null;
    const CreditCardIcon = Icons && Icons.CreditCard ? Icons.CreditCard : null;
    const ChevronDownIcon = Icons && Icons.ChevronDown ? Icons.ChevronDown : null;
    const ZapIcon = Icons && Icons.Zap ? Icons.Zap : null;

    return (
      <div className="space-y-6">
        {/* [SECTION A] HERO : bienvenue + raccourcis principaux */}
        <div className="p-5 rounded-3xl bg-gradient-to-br from-[#231b0b] via-[#111114] to-[#0b0b0d] border border-[#d4af37]/45 space-y-3 shadow-[0_12px_36px_rgba(0,0,0,0.6)]">
          <div className="text-[10px] uppercase tracking-[0.24em] text-[#d4af37] font-bold">
            Accueil • Salon Chien
          </div>
          <h1 className="font-editorial text-3xl font-bold tracking-wide gold-text">
            Bonjour, {currentUser && currentUser.username}
          </h1>
          <p className="text-xs text-[#b8afa0]">
            Au service de{' '}
            <span className="text-[#f7f3e8] font-semibold">
              {(linkedGoddess && linkedGoddess.username) || 'la Déesse'}
            </span>
            .
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setActiveTab && setActiveTab('tasks')}
              className="px-3.5 py-2 rounded-xl gold-btn text-xs font-extrabold"
            >
              Mes Tâches
            </button>
            <button
              type="button"
              onClick={() => setActiveTab && setActiveTab('payments')}
              className="px-3.5 py-2 rounded-xl bg-[#18181d] border border-[#3d321c] text-xs font-semibold text-[#e7c86b]"
            >
              Déclarer un tribut
            </button>
            <button
              type="button"
              onClick={() => setJournalModalOpen && setJournalModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#18181d] border border-[#3d321c] text-xs font-semibold text-[#f7e7b4] inline-flex items-center gap-1.5"
            >
              {FileTextIcon ? (
                <FileTextIcon className="w-3.5 h-3.5 text-[#e7c86b]" />
              ) : null}
              Reçu
            </button>
          </div>
        </div>

        {/* [SECTION B] KPIS CLIQUABLES : navigation directe vers chaque rubrique */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('rewards')}
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] hover:border-[#d4af37]/50 transition text-left"
          >
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">Points</div>
            <div className="text-2xl font-extrabold text-[#e7c86b] mt-1 tabular-nums">
              {(currentUser && currentUser.points) || 0}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('tasks')}
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] hover:border-[#d4af37]/50 transition text-left"
          >
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">À faire</div>
            <div className="text-2xl font-extrabold text-[#f7f3e8] mt-1 tabular-nums">
              {dogPendingTasksCount}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('wheel')}
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] hover:border-rose-500/50 transition text-left"
          >
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">Punitions</div>
            <div className="text-2xl font-extrabold text-rose-400 mt-1 tabular-nums">
              {punishmentsList.length}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('payments')}
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] hover:border-emerald-500/50 transition text-left"
          >
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">
              Tributs validés
            </div>
            <div className="text-2xl font-extrabold text-emerald-400 mt-1 tabular-nums">
              {dogValidatedPaymentsTotal} €
            </div>
          </button>
        </div>

        {/* [SECTION C] CONTENEUR UNIFIÉ "RITUEL DU JOUR" : surprise + alerte retard + prochaines tâches */}
        <section className="p-4 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#e5c158] inline-flex items-center gap-1.5">
              {ClockIcon ? <ClockIcon className="w-4 h-4" /> : null}
              Rituel du jour
            </span>
            <span className="text-xs text-[#9e947f] tabular-nums">
              {dogPendingTasksCount} à faire
            </span>
          </div>

          {/* Bandeau ordre surprise (optionnel, évite de dupliquer celui de index.html si non branché) */}
          {typeof renderSurpriseStrip === 'function' ? (
            renderSurpriseStrip()
          ) : activeSurpriseOrder ? (
            <div className="p-3 rounded-2xl bg-[#1c1509] border border-[#d4af37]/50 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-[#e7c86b] font-bold inline-flex items-center gap-1">
                  {ZapIcon ? <ZapIcon className="w-3.5 h-3.5" /> : null}
                  Ordre surprise actif
                </div>
                <div className="text-xs font-bold text-[#f7f3e8] truncate">
                  {activeSurpriseOrder.title || 'Ordre en cours'}
                </div>
                {activeSurpriseOrder.remainingLabel && (
                  <div className="text-[11px] text-[#c7bea9] tabular-nums">
                    {activeSurpriseOrder.remainingLabel}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (typeof activeSurpriseOrder.onAction === 'function') {
                    activeSurpriseOrder.onAction();
                  } else if (setActiveTab) {
                    setActiveTab('tasks');
                  }
                }}
                className="px-3 py-1.5 rounded-xl gold-btn text-xs font-extrabold shrink-0"
              >
                Ouvrir
              </button>
            </div>
          ) : null}

          {/* Alerte hors délai intégrée au flux */}
          {dogMissedTodayCount > 0 && (
            <div className="p-3 rounded-2xl bg-rose-950/45 border border-rose-800/50 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-rose-200 min-w-0">
                {AlertIcon ? (
                  <AlertIcon className="w-4 h-4 text-rose-300 shrink-0" />
                ) : null}
                <span className="truncate">
                  <strong className="tabular-nums">{dogMissedTodayCount}</strong> hors délai
                  aujourd’hui (Déesse notifiée).
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab && setActiveTab('tasks')}
                className="px-2.5 py-1 rounded-lg bg-rose-950/80 border border-rose-700/50 text-rose-100 text-[11px] font-bold shrink-0"
              >
                Voir
              </button>
            </div>
          )}

          {/* Sous-bloc Prochaines tâches */}
          <div className={hasRitualAlerts ? 'pt-1 border-t border-[#2c2518]/70 space-y-2' : 'space-y-2'}>
            {renderHeader(
              ClockIcon,
              'text-[#e5c158]',
              'Prochaines tâches',
              dogPendingTasksCount
            )}

            {dogPendingTasksCount === 0 ? (
              <div className="p-3.5 rounded-2xl bg-[#0b0b0e] border border-[#2c2518] text-xs text-[#9e947f]">
                Aucune tâche disponible pour le moment.
              </div>
            ) : (
              <div className="space-y-2">
                {actionableTasks.slice(0, 3).map((inst) => (
                  <div
                    key={inst.id}
                    className="p-3.5 rounded-2xl bg-[#0b0b0e] border border-[#2c2518] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#f7f3e8] truncate">
                        {inst.title_snapshot}
                      </div>
                      <div className="text-xs text-[#9e947f] tabular-nums mt-0.5">
                        Avant {inst.deadline_time} ({inst.date_label}) • +{inst.points_snapshot} pts
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab && setActiveTab('tasks')}
                      className="px-3 py-1.5 rounded-xl bg-[#1c160a] border border-[#d4af37]/50 text-[#e7c86b] text-xs font-bold shrink-0"
                    >
                      Preuve
                    </button>
                  </div>
                ))}
                {remainingTasksCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab && setActiveTab('tasks')}
                    className="w-full py-2 rounded-xl bg-[#18181d] border border-[#2c2518] text-xs text-[#e7c86b] font-semibold hover:border-[#d4af37]/40 transition tabular-nums"
                  >
                    Voir les {remainingTasksCount} autre(s) tâche(s)
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* [SECTION D] RACCOURCIS DATE & LIENS */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              if (typeof setGoddessSubTab === 'function') setGoddessSubTab('dates');
              if (typeof setActiveTab === 'function') setActiveTab('goddess_space');
            }}
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] hover:border-[#d4af37]/50 text-left transition space-y-1 min-w-0"
          >
            <div className="flex items-center justify-between gap-1 text-xs text-[#9e947f]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#e7c86b]">
                {CalendarIcon ? <CalendarIcon className="w-4 h-4 shrink-0" /> : null}
                Date
              </span>
              {dateBadgeLabel && (
                <span className="px-2 py-0.5 rounded-full bg-[#1f190c] border border-[#d4af37]/40 text-[#e7c86b] font-bold tabular-nums shrink-0 text-[10px]">
                  {dateBadgeLabel}
                </span>
              )}
            </div>
            <div className="text-sm font-bold text-[#f7f3e8] truncate">
              {nextImportantDate ? nextImportantDate.title : 'Aucune date'}
            </div>
            <div className="text-[11px] text-[#9e947f] tabular-nums">
              {nextImportantDate && nextDateInfo
                ? nextDateInfo.nextIso
                : 'Espace Déesse'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (typeof setGoddessSubTab === 'function') setGoddessSubTab('payments');
              if (typeof setActiveTab === 'function') setActiveTab('goddess_space');
            }}
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] hover:border-[#d4af37]/50 text-left transition space-y-1 min-w-0"
          >
            <div className="flex items-center justify-between gap-1 text-xs text-[#9e947f]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#e7c86b]">
                {CreditCardIcon ? <CreditCardIcon className="w-4 h-4 shrink-0" /> : null}
                Liens
              </span>
              <span className="text-[#e7c86b] font-bold tabular-nums shrink-0">
                {links.length}
              </span>
            </div>
            <div className="text-sm font-bold text-[#f7f3e8] truncate">{platformsPreview}</div>
            <div className="text-[11px] text-[#9e947f] tabular-nums">
              {urgentWishlistCount} envie(s) prio.
            </div>
          </button>
        </div>

        {/* [SECTION E] JOURNAL & REÇU (DÉPLIABLE) */}
        {typeof renderDogJournalSection === 'function' && (
          <section className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] space-y-3">
            <button
              type="button"
              aria-expanded={journalOpen}
              onClick={() => setJournalOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 text-left"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-[#d4af37] inline-flex items-center gap-1.5">
                {FileTextIcon ? <FileTextIcon className="w-3.5 h-3.5" /> : null}
                Journal & Reçu
              </span>
              <span className="text-[11px] text-[#c7bea9] font-semibold inline-flex items-center gap-1">
                {journalOpen ? 'Masquer' : 'Afficher'}
                {ChevronDownIcon ? (
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 transition-transform ${journalOpen ? 'rotate-180' : ''}`}
                  />
                ) : null}
              </span>
            </button>
            {journalOpen && (
              <div className="pt-1 border-t border-[#2c2518]/70">
                {renderDogJournalSection()}
              </div>
            )}
          </section>
        )}
      </div>
    );
  }

  window.DogHomeSection = DogHomeSection;
})();
