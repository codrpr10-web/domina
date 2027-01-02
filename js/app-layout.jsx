// Composition des fenêtres globales, de l'en-tête et des sections par onglet.
function AppLayout(props) {
  const {
    toast,
    isGoddess,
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
    penaltyBusy,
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
    currentUser,
    offlineQueue,
    isFlushingQueue,
    flushOfflineQueue,
    refreshing,
    handleManualRefresh,
    handleLogout,
    authError,
    activeTab,
    goddessSubTab,
    loadAllData,
    pendingPunishmentsToValidate,
    pendingSpins,
    setWheelTargetDogId,
    linkedGoddess,
    setActiveTab,
    setGoddessSubTab,
    dogPendingTasksCount,
    dogActionableTasks,
    activeRandomInstancesForDog,
    nowMs,
    dogValidatedPaymentsTotal,
    dogMissedTodayCount,
    renderDogJournalSection,
    nextImportantDate,
    nextDateInfo,
    paymentLinks,
    urgentWishlistCount,
    myDogs,
    accounting,
    goddessActionCount,
    priorityQueue,
    filteredPriorityQueue,
    priorityTypeFilter,
    setPriorityTypeFilter,
    priorityDogFilter,
    setPriorityDogFilter,
    missedPendingDecisions,
    pendingReviewsCount,
    pendingRedemptions,
    historyRedemptions,
    pendingPaymentsCount,
    taskBusyMap,
    taskErrorMap,
    recentTaskVerdicts,
    openProofLightbox,
    openPenaltyModal,
    handleValidateTaskProof,
    copyInviteCode,
    sanctionDogFilter,
    setSanctionDogFilter,
    sanctionPeriod,
    setSanctionPeriod,
    sanctionStats,
    openRemoveDogModal,
    notify,
    pendingRandomForGoddess,
    handleValidateRandomInstance,
    openRandomPenaltyModal,
    showToast,
    sb,
    runSb,
    newTask,
    setNewTask,
    allDogsSelected,
    toggleSelectAllDogs,
    toggleDogSelection,
    handleCreateTask,
    taskTemplates,
    getTemplateTargetDogs,
    formatFrequency,
    handleDeleteTaskTemplate,
    randomRuleForm,
    setRandomRuleForm,
    handleCreateRandomTaskRule,
    randomTaskRules,
    evaluateRandomTasks,
    visibleRandomTasks,
    renderRandomTaskCard,
    filteredGoddessTasks,
    historyGoddessTasks,
    activeDogTasks,
    historyDogTasks,
    taskDogFilter,
    setTaskDogFilter,
    taskStatusFilter,
    setTaskStatusFilter,
    renderGoddessTaskCard,
    renderDogTaskCard,
    historyOpen,
    toggleHistory,
    goddessId,
    effectivePointsDogId,
    pointsAdjust,
    setPointsAdjust,
    handleDeductPoints,
    newReward,
    setNewReward,
    rewards,
    handleBuyReward,
    wheels,
    activeWheel,
    selectWheel,
    effectiveWheelDogId,
    handleGoddessWheelResult,
    newWheelName,
    setNewWheelName,
    newSegment,
    setNewSegment,
    newPresetLabel,
    setNewPresetLabel,
    handleAddPreset,
    visiblePunishments,
    payments,
    newLink,
    setNewLink,
    wishlist,
    newWish,
    setNewWish,
    renderPriorityBadge,
    handleUpdateWishlistPriority,
    sortedDates,
    newDate,
    setNewDate,
    handleCreateImportantDate,
    handleUpdateDateRecurrence,
    getOccurrenceInfo,
    formatDateRecurrence,
    normalizeUrl,
    safeAddedBy,
    externalContributors,
    filteredValidatedPayments,
    csvDogFilter,
    setCsvDogFilter,
    csvFromDate,
    setCsvFromDate,
    csvToDate,
    setCsvToDate,
    handleExportPaymentsCsv,
    effectivePaymentDogId,
    newPayment,
    setNewPayment,
    todayIso,
    pendingPaymentsList,
    historyPaymentsList,
    tabs,
    renderDogRandomBanner
  } = props;

      return (
        <div className="min-h-[100dvh] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#261c08]/45 via-[#070708] to-[#070708] text-[#f5f2eb] pb-24">
          {toast && <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-[#111114]/95 border border-[#d4af37] text-xs sm:text-sm font-semibold shadow-2xl text-center max-w-[90vw] backdrop-blur-md text-[#f7e7b4]">{toast}</div>}

          {/* Fenêtres modales, notifications et préférences. */}
          {window.AppModals && (
            <window.AppModals
              isGoddess={isGoddess}
              Icons={Icons}
              journalModalOpen={journalModalOpen}
              setJournalModalOpen={setJournalModalOpen}
              buildDogReceiptText={buildDogReceiptText}
              handleCopyDogReceipt={handleCopyDogReceipt}
              handleExportDogReceiptCsv={handleExportDogReceiptCsv}
              lightboxUrl={lightboxUrl}
              setLightboxUrl={setLightboxUrl}
              dogToRemove={dogToRemove}
              removingDog={removingDog}
              unlinkError={unlinkError}
              closeRemoveDogModal={closeRemoveDogModal}
              handleConfirmUnlinkDog={handleConfirmUnlinkDog}
              penaltyModal={penaltyModal}
              setPenaltyModal={setPenaltyModal}
              penaltyImpact={penaltyImpact}
              punishmentPresets={punishmentPresets}
              executePenaltyChoice={executePenaltyChoice}
              penaltyBusy={penaltyBusy}
              notifOpen={notifOpen}
              setNotifOpen={setNotifOpen}
              activeNotifications={activeNotifications}
              unreadNotificationsCount={unreadNotificationsCount}
              readNotificationsCount={readNotificationsCount}
              isArchivingNotifs={isArchivingNotifs}
              handleArchiveReadNotifications={handleArchiveReadNotifications}
              handleMarkAllRead={handleMarkAllRead}
              handleNotificationClick={handleNotificationClick}
              notifSettingsOpen={notifSettingsOpen}
              setNotifSettingsOpen={setNotifSettingsOpen}
              pushEnabled={pushEnabled}
              pushBusy={pushBusy}
              handleEnablePush={handleEnablePush}
              notifPrefs={notifPrefs}
              toggleNotifPref={toggleNotifPref}
            />
          )}

          {/* Barre d'en-tête et contrôles de synchronisation. */}
          {window.AppChromeHeader && (
            <window.AppChromeHeader
              isGoddess={isGoddess}
              Icons={Icons}
              profile={currentUser}
              isOnline={typeof navigator !== 'undefined' ? navigator.onLine : true}
              pendingQueueCount={offlineQueue.length}
              isSyncingQueue={isFlushingQueue}
              flushOfflineQueue={flushOfflineQueue}
              pushEnabled={pushEnabled}
              pushBusy={pushBusy}
              handleEnablePush={handleEnablePush}
              notifOpen={notifOpen}
              setNotifOpen={setNotifOpen}
              unreadNotificationsCount={unreadNotificationsCount}
              setNotifSettingsOpen={setNotifSettingsOpen}
              refreshing={refreshing}
              handleRefresh={handleManualRefresh}
              handleSignOut={handleLogout}
            />
          )}

          <main className="max-w-xl mx-auto px-4 pt-5 space-y-6">
            {authError && (
              <div role="alert" className="p-3.5 rounded-2xl bg-[#241013] border border-[#7f1d1d] text-xs text-[#fca5a5]">
                {authError}
              </div>
            )}
            {/* Contenu central sélectionné selon l'onglet et le rôle. */}
            <MainErrorBoundary resetKey={`${activeTab}-${goddessSubTab}`} onRetry={() => loadAllData(false)}>
                {activeTab !== 'tasks' && activeTab !== 'home' && renderDogRandomBanner()}
                {!isGoddess && pendingPunishmentsToValidate.length > 0 && activeTab !== 'home' && (
                <div className="p-4 rounded-2xl bg-[#191309] border border-[#d4af37]/60 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0"><div className="w-10 h-10 rounded-xl bg-[#2a1f0b] flex items-center justify-center shrink-0"><Icons.Shield className="w-5 h-5 text-[#e7c86b]" /></div><div className="min-w-0"><div className="font-bold text-sm text-[#f7f3e8] tabular-nums">{pendingPunishmentsToValidate.length} punition(s) sur votre profil</div><div className="text-xs text-[#c7bea9] truncate">{pendingPunishmentsToValidate[0].result}</div></div></div>
                  <button onClick={() => setActiveTab('wheel')} className="px-3.5 py-2 rounded-xl gold-btn text-xs font-extrabold shrink-0">Voir</button>
                </div>
              )}
              {isGoddess && pendingSpins.length > 0 && activeTab !== 'wheel' && (
                <div className="p-4 rounded-2xl bg-[#191309] border border-[#d4af37]/60 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0"><div className="w-10 h-10 rounded-xl bg-[#2a1f0b] flex items-center justify-center shrink-0"><Icons.Disc className="w-5 h-5 text-[#e7c86b]" /></div><div className="min-w-0"><div className="font-bold text-sm text-[#f7f3e8]">Tirage de punition requis</div><div className="text-xs text-[#c7bea9] truncate">{pendingSpins[0].reason}</div></div></div>
                  <button onClick={() => { setWheelTargetDogId(pendingSpins[0].dog_id); setActiveTab('wheel'); }} className="px-3.5 py-2 rounded-xl gold-btn text-xs font-extrabold shrink-0">Tourner</button>
                </div>
              )}

             {/* ACCUEIL CHIEN */}
              {!isGoddess && activeTab === 'home' && window.DogHomeSection && (
                <window.DogHomeSection
                  currentUser={currentUser}
                  linkedGoddess={linkedGoddess}
                  setActiveTab={setActiveTab}
                  setJournalModalOpen={setJournalModalOpen}
                  setGoddessSubTab={setGoddessSubTab}
                  dogPendingTasksCount={dogPendingTasksCount}
                  dogActionableTasks={dogActionableTasks}
                  activeSurpriseOrder={
                    activeRandomInstancesForDog[0]
                      ? {
                          title: activeRandomInstancesForDog[0].title,
                          remainingLabel:
                            activeRandomInstancesForDog[0].status === 'submitted'
                              ? 'En attente de validation'
                              : new Date(activeRandomInstancesForDog[0].expires_at).getTime() <= nowMs
                                ? 'Expiré'
                                : `Expire dans ${formatCountdown(activeRandomInstancesForDog[0].expires_at, nowMs)}`,
                          onAction: () => setActiveTab('tasks'),
                        }
                      : null
                  }
                  pendingPunishmentsToValidate={pendingPunishmentsToValidate}
                  dogValidatedPaymentsTotal={dogValidatedPaymentsTotal}
                  dogMissedTodayCount={dogMissedTodayCount}
                  renderDogJournalSection={renderDogJournalSection}
                  nextImportantDate={nextImportantDate}
                  nextDateInfo={nextDateInfo}
                  paymentLinks={paymentLinks}
                  urgentWishlistCount={urgentWishlistCount}
                  SectionHeader={SectionHeader}
                  Icons={Icons}
                />
              )}

             {/* ACCUEIL DÉESSE */}
              {isGoddess && activeTab === 'home' && window.GoddessHomeSection && (
                <window.GoddessHomeSection
                  currentUser={currentUser}
                  myDogs={myDogs}
                  setActiveTab={setActiveTab}
                  setGoddessSubTab={setGoddessSubTab}
                  accounting={accounting}
                  goddessActionCount={goddessActionCount}
                  urgentWishlistCount={urgentWishlistCount}
                  priorityQueue={priorityQueue}
                  filteredPriorityQueue={filteredPriorityQueue}
                  priorityTypeFilter={priorityTypeFilter}
                  setPriorityTypeFilter={setPriorityTypeFilter}
                  priorityDogFilter={priorityDogFilter}
                  setPriorityDogFilter={setPriorityDogFilter}
                  missedPendingDecisions={missedPendingDecisions}
                  pendingReviewsCount={pendingReviewsCount}
                  pendingPunishmentsToValidate={pendingPunishmentsToValidate}
                  pendingRedemptions={pendingRedemptions}
                  pendingPaymentsCount={pendingPaymentsCount}
                  taskBusyMap={taskBusyMap}
                  taskErrorMap={taskErrorMap}
                  recentTaskVerdicts={recentTaskVerdicts}
                  openProofLightbox={openProofLightbox}
                  openPenaltyModal={openPenaltyModal}
                  handleValidateTaskProof={handleValidateTaskProof}
                  copyInviteCode={copyInviteCode}
                  sanctionDogFilter={sanctionDogFilter}
                  setSanctionDogFilter={setSanctionDogFilter}
                  sanctionPeriod={sanctionPeriod}
                  setSanctionPeriod={setSanctionPeriod}
                  sanctionStats={sanctionStats}
                  openRemoveDogModal={openRemoveDogModal}
                  notify={notify}
                  pendingSurpriseDecisions={pendingRandomForGoddess}
                  handleValidateRandomInstance={handleValidateRandomInstance}
                  openRandomPenaltyModal={openRandomPenaltyModal}
                  showToast={showToast}
                  SectionHeader={SectionHeader}
                  Icons={Icons}
                  sb={sb}
                  runSb={runSb}
                  loadAllData={loadAllData}
                />
              )}
              {/* ONGLET TÂCHES */}
              {activeTab === 'tasks' && window.TasksSection && (
                <window.TasksSection
                  isGoddess={isGoddess}
                  myDogs={myDogs}
                  newTask={newTask}
                  setNewTask={setNewTask}
                  daysOfWeek={DAYS_OF_WEEK}
                  allDogsSelected={allDogsSelected}
                  toggleSelectAllDogs={toggleSelectAllDogs}
                  toggleDogSelection={toggleDogSelection}
                  handleCreateTask={handleCreateTask}
                  taskTemplates={taskTemplates}
                  getTemplateTargetDogs={getTemplateTargetDogs}
                  formatFrequency={formatFrequency}
                  handleDeleteTaskTemplate={handleDeleteTaskTemplate}
                  randomRuleForm={randomRuleForm}
                  setRandomRuleForm={setRandomRuleForm}
                  handleCreateRandomTaskRule={handleCreateRandomTaskRule}
                  randomTaskRules={randomTaskRules}
                  evaluateRandomTasks={evaluateRandomTasks}
                  visibleRandomTasks={visibleRandomTasks}
                  renderRandomTaskCard={renderRandomTaskCard}
                  filteredGoddessTasks={filteredGoddessTasks}
                  historyGoddessTasks={historyGoddessTasks}
                  activeDogTasks={activeDogTasks}
                  historyDogTasks={historyDogTasks}
                  taskDogFilter={taskDogFilter}
                  setTaskDogFilter={setTaskDogFilter}
                  taskStatusFilter={taskStatusFilter}
                  setTaskStatusFilter={setTaskStatusFilter}
                  renderGoddessTaskCard={renderGoddessTaskCard}
                  renderDogTaskCard={renderDogTaskCard}
                  CollapsibleHistory={CollapsibleHistory}
                  historyOpen={historyOpen}
                  toggleHistory={toggleHistory}
                  SectionHeader={SectionHeader}
                  Icons={Icons}
                  sb={sb}
                  runSb={runSb}
                  loadAllData={loadAllData}
                  showToast={showToast}
                />
              )}

              {/* ONGLET RÉCOMPENSES */}
              {activeTab === 'rewards' && window.RewardsSection && (
                <window.RewardsSection
                  isGoddess={isGoddess}
                  goddessId={goddessId}
                  currentUser={currentUser}
                  myDogs={myDogs}
                  effectivePointsDogId={effectivePointsDogId}
                  pointsAdjust={pointsAdjust}
                  setPointsAdjust={setPointsAdjust}
                  handleDeductPoints={handleDeductPoints}
                  newReward={newReward}
                  setNewReward={setNewReward}
                  rewards={rewards}
                  pendingRedemptions={pendingRedemptions}
                  historyRedemptions={historyRedemptions}
                  historyOpen={historyOpen}
                  toggleHistory={toggleHistory}
                  handleBuyReward={handleBuyReward}
                  notify={notify}
                  showToast={showToast}
                  CollapsibleHistory={CollapsibleHistory}
                  SectionHeader={SectionHeader}
                  Icons={Icons}
                  sb={sb}
                  runSb={runSb}
                  loadAllData={loadAllData}
                />
              )}

              {/* ONGLET ROUE / PUNITIONS */}
              {activeTab === 'wheel' && window.WheelSection && (
                <window.WheelSection
                  isGoddess={isGoddess}
                  goddessId={goddessId}
                  currentUser={currentUser}
                  myDogs={myDogs}
                  wheels={wheels}
                  activeWheel={activeWheel}
                  selectWheel={selectWheel}
                  effectiveWheelDogId={effectiveWheelDogId}
                  setWheelTargetDogId={setWheelTargetDogId}
                  pendingSpins={pendingSpins}
                  PunishmentWheelSpinner={PunishmentWheelSpinner}
                  handleGoddessWheelResult={handleGoddessWheelResult}
                  newWheelName={newWheelName}
                  setNewWheelName={setNewWheelName}
                  newSegment={newSegment}
                  setNewSegment={setNewSegment}
                  newPresetLabel={newPresetLabel}
                  setNewPresetLabel={setNewPresetLabel}
                  handleAddPreset={handleAddPreset}
                  punishmentPresets={punishmentPresets}
                  visiblePunishments={visiblePunishments}
                  historyOpen={historyOpen}
                  toggleHistory={toggleHistory}
                  notify={notify}
                  showToast={showToast}
                  CollapsibleHistory={CollapsibleHistory}
                  SectionHeader={SectionHeader}
                  Icons={Icons}
                  sb={sb}
                  runSb={runSb}
                  loadAllData={loadAllData}
                />
              )}

              {/* ONGLET ESPACE DÉESSE */}
              {activeTab === 'goddess_space' && window.GoddessSection && (
                <window.GoddessSection
                  isGoddess={isGoddess}
                  goddessId={goddessId}
                  goddessSubTab={goddessSubTab}
                  setGoddessSubTab={setGoddessSubTab}
                  paymentLinks={paymentLinks}
                  payments={payments}
                  newLink={newLink}
                  setNewLink={setNewLink}
                  wishlist={wishlist}
                  newWish={newWish}
                  setNewWish={setNewWish}
                  renderPriorityBadge={renderPriorityBadge}
                  handleUpdateWishlistPriority={handleUpdateWishlistPriority}
                  sortedDates={sortedDates}
                  newDate={newDate}
                  setNewDate={setNewDate}
                  handleCreateImportantDate={handleCreateImportantDate}
                  handleUpdateDateRecurrence={handleUpdateDateRecurrence}
                  getOccurrenceInfo={getOccurrenceInfo}
                  formatDateRecurrence={formatDateRecurrence}
                  normalizeUrl={normalizeUrl}
                  showToast={showToast}
                  Icons={Icons}
                  sb={sb}
                  runSb={runSb}
                  loadAllData={loadAllData}
                />
              )}

              {/* ONGLET COMPTABILITÉ / TRIBUTS */}
              {(activeTab === 'accounting' || activeTab === 'payments') && window.ComptaSection && (
                <window.ComptaSection
                  isGoddess={isGoddess}
                  goddessId={goddessId}
                  currentUser={currentUser}
                  safeAddedBy={safeAddedBy}
                  myDogs={myDogs}
                  wishlist={wishlist}
                  payments={payments}
                  externalContributors={externalContributors}
                  accounting={accounting}
                  filteredValidatedPayments={filteredValidatedPayments}
                  csvDogFilter={csvDogFilter}
                  setCsvDogFilter={setCsvDogFilter}
                  csvFromDate={csvFromDate}
                  setCsvFromDate={setCsvFromDate}
                  csvToDate={csvToDate}
                  setCsvToDate={setCsvToDate}
                  handleExportPaymentsCsv={handleExportPaymentsCsv}
                  effectivePaymentDogId={effectivePaymentDogId}
                  newPayment={newPayment}
                  setNewPayment={setNewPayment}
                  todayIso={todayIso}
                  pendingPaymentsList={pendingPaymentsList}
                  historyPaymentsList={historyPaymentsList}
                  historyOpen={historyOpen}
                  toggleHistory={toggleHistory}
                  renderDogJournalSection={renderDogJournalSection}
                  notify={notify}
                  showToast={showToast}
                  CollapsibleHistory={CollapsibleHistory}
                  Icons={Icons}
                  sb={sb}
                  runSb={runSb}
                  loadAllData={loadAllData}
                />
              )}
            </MainErrorBoundary>
          </main>

          {/* Navigation persistante en bas de l'écran. */}
          {window.AppBottomNav && (
            <window.AppBottomNav
              navItems={tabs}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              Icons={Icons}
            />
          )}
        </div>
      );
}
window.AppLayout = AppLayout;
