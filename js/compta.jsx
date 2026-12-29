(function () {
  const { useState } = window.React || React;

  function ComptaSection(props) {
    const {
      isGoddess,
      goddessId,
      currentUser,
      safeAddedBy,
      myDogs = [],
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

    const [showExportModal, setShowExportModal] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);

    const sb = sbProp || window.sb;
    const dogs = Array.isArray(myDogs) ? myDogs : [];
    const externals = Array.isArray(externalContributors) ? externalContributors : [];
    const byMonth = Array.isArray(accounting && accounting.byMonth) ? accounting.byMonth : [];
    const byDog = Array.isArray(accounting && accounting.byDog) ? accounting.byDog : [];
    const csvRows = Array.isArray(filteredValidatedPayments) ? filteredValidatedPayments : [];
    const pendingList = Array.isArray(pendingPaymentsList) ? pendingPaymentsList : [];
    const historyList = Array.isArray(historyPaymentsList) ? historyPaymentsList : [];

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
    const maxMonthSum = Math.max(...byMonth.map((x) => Number(x.sum) || 0), 1);

    return (
      <div className="space-y-6">
        {isGoddess && (
          <>
            <div className="p-5 rounded-3xl bg-gradient-to-br from-[#231b0b] to-[#111114] border border-[#d4af37]/45">
              <div className="text-[11px] text-[#e7c86b] uppercase tracking-[0.2em] font-bold">
                Total Encaissé (Validé)
              </div>
              <div className="text-4xl font-extrabold gold-text mt-1 tabular-nums">
                {(accounting && accounting.total) || 0} €
              </div>
            </div>

            <section className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#f7f3e8]">Comptabilité</div>
                <div className="text-xs text-[#9e947f] tabular-nums">
                  {csvRows.length} ligne(s) prête(s) à l’export
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(true)}
                className="px-4 py-2.5 rounded-xl gold-btn text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
              >
                {DownloadIcon ? <DownloadIcon className="w-4 h-4" /> : null}
                Export comptabilités
              </button>
            </section>

            {showExportModal && (
              <div
                className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
                onClick={() => setShowExportModal(false)}
              >
                <div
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

                  <div className="text-[11px] text-[#e7c86b] font-bold tabular-nums">
                    {csvRows.length} ligne(s)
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
                    onClick={() => {
                      if (typeof handleExportPaymentsCsv === 'function') {
                        handleExportPaymentsCsv();
                      }
                      setShowExportModal(false);
                    }}
                    className="w-full py-2.5 rounded-xl gold-btn text-xs font-extrabold"
                  >
                    Exporter les tributs validés (.csv)
                  </button>
                </div>
              </div>
            )}

            {byMonth.length > 0 && (
              <section className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] space-y-3">
                <h3 className="font-editorial font-bold text-xl">Revenus par mois</h3>
                <div className="space-y-2">
                  {byMonth.map((m) => (
                    <div key={m.month} className="space-y-1">
                      <div className="flex justify-between text-xs tabular-nums">
                        <span className="text-[#c7bea9]">{m.month}</span>
                        <span className="font-bold text-[#e7c86b]">{m.sum} €</span>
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
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#d4af37]">
                Total par payeur
              </h3>
              {byDog.map((d) => (
                <div
                  key={d.id}
                  className="p-3.5 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between text-sm"
                >
                  <span className="font-semibold flex items-center gap-2">
                    <span>{d.username}</span>
                    {d.isExternal ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#18181d] border border-[#3d321c] text-[#e7c86b]">
                        Externe
                      </span>
                    ) : (
                      <span className="text-xs text-[#9e947f] font-normal tabular-nums">
                        ({d.points || 0} pts)
                      </span>
                    )}
                  </span>
                  <span className="font-extrabold text-[#e7c86b] tabular-nums">{d.total} €</span>
                </div>
              ))}
            </section>
          </>
        )}

        <section className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#f7f3e8]">
              {isGoddess ? 'Paiements reçus' : 'Paiements envoyés'}
            </div>
            <div className="text-xs text-[#9e947f]">
              {isGoddess
                ? 'Enregistrer et valider un tribut'
                : 'Déclarer un virement à la Déesse'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowPaymentModal(true)}
            className="px-4 py-2.5 rounded-xl gold-btn text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0"
          >
            {PlusIcon ? <PlusIcon className="w-4 h-4" /> : null}
            {isGoddess ? 'Ajouter un paiement reçu' : 'Déclarer un paiement'}
          </button>
        </section>

        {showPaymentModal && (
          <div
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
            onClick={() => setShowPaymentModal(false)}
          >
            <div
              className="w-full max-w-md p-5 rounded-3xl bg-[#111114] border border-[#3d321c] space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-editorial font-bold text-xl">
                  {isGoddess ? 'Ajouter un paiement reçu' : 'Déclarer un paiement envoyé'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-2.5 py-1 rounded-lg bg-[#18181d] border border-[#2c2518] text-xs text-[#c7bea9]"
                >
                  Fermer
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!sb) return;
                  const isOther = isGoddess && effectivePaymentDogId === '__other__';
                  const targetDogId = isGoddess
                    ? isOther
                      ? null
                      : effectivePaymentDogId
                    : currentUser && currentUser.id;
                  const externalPayerName = isOther
                    ? String((newPayment && newPayment.externalName) || '').trim() || 'Autre'
                    : null;
                  const amount = Number(newPayment && newPayment.amount);
                  const method = String((newPayment && newPayment.method) || '').trim();
                  const note = String((newPayment && newPayment.note) || '').trim();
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

                  if (error) return safeToast('Erreur : ' + error.message);

                  if (isGoddess && targetDogId) {
                    safeNotify(
                      targetDogId,
                      `La Déesse a enregistré un tribut de ${amount} € (${method}).`,
                      'payment'
                    );
                  } else if (!isGoddess) {
                    const dogName = (currentUser && currentUser.username) || 'Un chien';
                    safeNotify(
                      goddessId,
                      `${dogName} a déclaré un paiement de ${amount} € (${method}).`,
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
                    });
                  }
                  setShowPaymentModal(false);
                  safeToast(
                    isGoddess ? 'Paiement enregistré !' : 'Paiement déclaré (en attente).'
                  );
                  safeReload();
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

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl gold-btn text-sm font-extrabold"
                >
                  {isGoddess ? 'Ajouter et valider' : 'Déclarer mon paiement'}
                </button>
              </form>
            </div>
          </div>
        )}

        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#e7c86b]">
            Paiements en attente ({pendingList.length})
          </h3>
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
                  className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-sm tabular-nums">
                      {p.amount} €{' '}
                      <span className="text-xs font-normal text-[#9e947f]">via {p.method}</span>
                    </div>
                    <div className="text-xs text-[#9e947f]">
                      {payerLabel} • {p.note || 'Tribut'} • {p.paid_at}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isGoddess ? (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!sb || typeof runSb !== 'function') return;
                            const ok = await runSb(
                              sb.from('payments').update({ status: 'validated' }).eq('id', p.id),
                              'Validé !'
                            );
                            if (!ok) return;
                            if (p.dog_id) {
                              safeNotify(
                                p.dog_id,
                                `Paiement de ${p.amount} € validé !`,
                                'payment',
                                `pay-val-${p.id}`
                              );
                            }
                            safeReload();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-xs font-bold"
                        >
                          Valider
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!sb || typeof runSb !== 'function') return;
                            const ok = await runSb(
                              sb.from('payments').update({ status: 'rejected' }).eq('id', p.id),
                              'Refusé.'
                            );
                            if (!ok) return;
                            if (p.dog_id) {
                              safeNotify(
                                p.dog_id,
                                `Paiement de ${p.amount} € refusé.`,
                                'payment',
                                `pay-rej-${p.id}`
                              );
                            }
                            safeReload();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 border border-rose-800/60 text-rose-200 text-xs font-bold"
                        >
                          Refuser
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

        {!isGoddess && typeof renderDogJournalSection === 'function' && renderDogJournalSection()}

        {renderHistory(
          'Historique des paiements',
          historyList.length,
          isGoddess
            ? historyOpen && historyOpen.accountingPayments
            : historyOpen && historyOpen.dogPayments,
          () => toggleHistory && toggleHistory(isGoddess ? 'accountingPayments' : 'dogPayments'),
          historyList.length === 0 ? (
            <p className="text-xs text-[#9e947f]">Aucun paiement traité.</p>
          ) : (
            historyList.map((p) => {
              const payerLabel = getPayerLabel(p);
              return (
                <div
                  key={p.id}
                  className="p-3.5 rounded-2xl bg-[#070708] border border-[#2c2518] flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-sm tabular-nums">
                      {p.amount} €{' '}
                      <span className="text-xs font-normal text-[#9e947f]">via {p.method}</span>
                    </div>
                    <div className="text-xs text-[#9e947f]">
                      {payerLabel} • {p.note || 'Tribut'} • {p.paid_at}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-bold shrink-0 ${
                      p.status === 'validated' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {p.status === 'validated' ? 'Validé' : 'Refusé'}
                  </span>
                </div>
              );
            })
          )
        )}
      </div>
    );
  }

  window.ComptaSection = ComptaSection;
})();
