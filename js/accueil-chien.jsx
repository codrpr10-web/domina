(function () {
  function DogHomeSection(props) {
    const {
      currentUser = {},
      linkedGoddess,
      setActiveTab,
      setJournalModalOpen,
      setGoddessSubTab,
      dogPendingTasksCount = 0,
      dogActionableTasks = [],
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

    const FileTextIcon = Icons && Icons.FileText ? Icons.FileText : null;
    const AlertIcon = Icons && Icons.Alert ? Icons.Alert : null;
    const ClockIcon = Icons && Icons.Clock ? Icons.Clock : null;
    const CalendarIcon = Icons && Icons.Calendar ? Icons.Calendar : null;
    const CreditCardIcon = Icons && Icons.CreditCard ? Icons.CreditCard : null;

    return (
      <div className="space-y-6">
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

        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518]">
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">Points</div>
            <div className="text-2xl font-extrabold text-[#e7c86b] mt-1 tabular-nums">
              {(currentUser && currentUser.points) || 0}
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518]">
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">À faire</div>
            <div className="text-2xl font-extrabold text-[#f7f3e8] mt-1 tabular-nums">
              {dogPendingTasksCount}
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518]">
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">
              Punitions
            </div>
            <div className="text-2xl font-extrabold text-rose-400 mt-1 tabular-nums">
              {punishmentsList.length}
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518]">
            <div className="text-[11px] uppercase tracking-wider text-[#9e947f]">
              Tributs validés
            </div>
            <div className="text-2xl font-extrabold text-emerald-400 mt-1 tabular-nums">
              {dogValidatedPaymentsTotal} €
            </div>
          </div>
        </div>

        {dogMissedTodayCount > 0 && (
          <div className="p-4 rounded-2xl bg-[#1c1509] border border-[#d4af37]/55 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#f3e1a6]">
              {AlertIcon ? (
                <AlertIcon className="w-5 h-5 text-[#e7c86b] shrink-0" />
              ) : null}
              <span>
                <strong className="tabular-nums">{dogMissedTodayCount}</strong> tâche(s) hors
                délai aujourd’hui : la Déesse a été informée.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab && setActiveTab('tasks')}
              className="px-3 py-1.5 rounded-xl gold-btn text-xs font-extrabold shrink-0"
            >
              Voir
            </button>
          </div>
        )}

        <section className="space-y-2.5">
          {renderHeader(
            ClockIcon,
            'text-[#e5c158]',
            'Prochaines tâches',
            dogPendingTasksCount
          )}
          {dogPendingTasksCount === 0 ? (
            <div className="p-4 rounded-2xl bg-[#111114]/70 border border-[#2c2518] text-xs text-[#9e947f]">
              Aucune tâche disponible pour le moment.
            </div>
          ) : (
            actionableTasks.slice(0, 3).map((inst) => (
              <div
                key={inst.id}
                className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-3"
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
            ))
          )}
        </section>

        {typeof renderDogJournalSection === 'function' && renderDogJournalSection()}

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              if (typeof setGoddessSubTab === 'function') setGoddessSubTab('dates');
              if (typeof setActiveTab === 'function') setActiveTab('goddess_space');
            }}
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] hover:border-[#d4af37]/50 text-left transition space-y-1"
          >
            <div className="flex items-center justify-between text-xs text-[#9e947f]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#e7c86b]">
                {CalendarIcon ? <CalendarIcon className="w-4 h-4" /> : null}
                Date
              </span>
              {nextDateInfo && (
                <span className="px-2 py-0.5 rounded-full bg-[#1f190c] border border-[#d4af37]/40 text-[#e7c86b] font-bold tabular-nums">
                  {nextDateInfo.days === 0 ? 'J-0' : `J-${nextDateInfo.days}`}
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
            className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] hover:border-[#d4af37]/50 text-left transition space-y-1"
          >
            <div className="flex items-center justify-between text-xs text-[#9e947f]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#e7c86b]">
                {CreditCardIcon ? <CreditCardIcon className="w-4 h-4" /> : null}
                Liens
              </span>
              <span className="text-[#e7c86b] font-bold tabular-nums">{links.length}</span>
            </div>
            <div className="text-sm font-bold text-[#f7f3e8] truncate">
              {links.length > 0
                ? links.map((l) => l.platform).join(' • ')
                : 'Aucun lien'}
            </div>
            <div className="text-[11px] text-[#9e947f] tabular-nums">
              {urgentWishlistCount} envie(s) prio.
            </div>
          </button>
        </div>
      </div>
    );
  }

  window.DogHomeSection = DogHomeSection;
})();
