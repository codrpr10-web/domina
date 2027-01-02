// Section Journal & Reçu de tribut côté chien extraite de index.html
(() => {
  function DogJournalSection({
    journalPeriod,
    setJournalPeriod,
    dogJournal,
    historyOpen,
    setHistoryOpen,
    handleCopyDogReceipt,
    handleExportDogReceiptCsv,
  }) {
    return (
      <section className="p-4 rounded-3xl bg-[#111114] border border-[#3d321c] space-y-4">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <div className="text-[10px] uppercase tracking-[0.22em] text-[#d4af37] font-bold">Clarté & Rituel</div>
            <h2 className="font-editorial text-2xl font-bold gold-text flex items-center gap-2"><Icons.FileText className="w-5 h-5 text-[#e7c86b]" />Journal & Reçu de tribut</h2>
          </div>
          <select value={journalPeriod} onChange={(e) => setJournalPeriod(e.target.value)} className="bg-[#070708] border border-[#2c2518] rounded-xl px-2.5 py-1.5 text-xs text-[#e7c86b] font-semibold">
            <option value="7d">7 jours</option><option value="30d">30 jours</option><option value="all">Tout</option>
          </select>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-3 rounded-2xl bg-[#070708] border border-[#2c2518]"><div className="text-[10px] text-[#9e947f] uppercase">Validées</div><div className="text-lg font-extrabold text-emerald-400 tabular-nums mt-0.5">{dogJournal.validatedTasks.length}</div></div>
          <div className="p-3 rounded-2xl bg-[#070708] border border-[#2c2518]"><div className="text-[10px] text-[#9e947f] uppercase">Points +/-</div><div className="text-sm sm:text-base font-extrabold text-[#e7c86b] tabular-nums mt-1">+{dogJournal.pointsGained} / -{dogJournal.pointsLostTotal}</div></div>
          <div className="p-3 rounded-2xl bg-[#070708] border border-[#2c2518]"><div className="text-[10px] text-[#9e947f] uppercase">Attente €</div><div className="text-lg font-extrabold text-amber-300 tabular-nums mt-0.5">{dogJournal.pendingPaymentsTotal} €</div></div>
        </div>
        {dogJournal.pendingPayments.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-amber-300 flex items-center justify-between"><span>Paiements en attente de confirmation</span><span className="tabular-nums">{dogJournal.pendingPayments.length}</span></div>
            <div className="space-y-1.5">
              {dogJournal.pendingPayments.map((p) => (
                <div key={p.id} className="px-3 py-2.5 rounded-xl bg-[#191409] border border-amber-500/35 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0"><div className="font-bold text-[#f7f3e8] tabular-nums">{p.amount} € • {p.method}</div><div className="text-[11px] text-[#b8afa0] truncate">{p.note || 'Tribut'} • {p.paid_at}</div></div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-950/80 text-amber-200 text-[10px] font-bold shrink-0">En attente</span>
                </div>
              ))}
            </div>
          </div>
        )}
        <CollapsibleHistory
          title="Tâches validées"
          count={dogJournal.validatedTasks.length}
          open={Boolean(historyOpen.dogJournalTasks)}
          onToggle={() => setHistoryOpen((p) => ({ ...p, dogJournalTasks: !p.dogJournalTasks }))}
          badgeClass="text-emerald-300"
        >
          {dogJournal.validatedTasks.length === 0 ? (
            <div className="text-xs text-[#9e947f] bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2.5">Aucune tâche validée sur cette période.</div>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
              {dogJournal.validatedTasks.slice(0, 15).map((t) => (
                <div key={t.id} className="px-3 py-2 rounded-xl bg-[#070708] border border-[#2c2518] flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0"><div className="font-semibold text-[#f7f3e8] truncate">{t.title}</div><div className="text-[10px] text-[#9e947f] tabular-nums">{t.date}{t.frequency ? ` • ${t.frequency}` : ''}</div></div>
                  <span className="text-emerald-400 font-extrabold tabular-nums shrink-0">+{t.pointsDelta} pts</span>
                </div>
              ))}
            </div>
          )}
        </CollapsibleHistory>
        <div className="flex flex-wrap gap-2 pt-1 border-t border-[#2c2518]">
          <button type="button" onClick={handleCopyDogReceipt} className="flex-1 py-2 px-3 rounded-xl bg-[#18181d] border border-[#3d321c] text-xs font-bold text-[#e7c86b] inline-flex items-center justify-center gap-1.5"><Icons.Copy className="w-3.5 h-3.5" /> Copier le reçu</button>
          <button type="button" onClick={handleExportDogReceiptCsv} className="flex-1 py-2 px-3 rounded-xl gold-btn text-xs font-extrabold inline-flex items-center justify-center gap-1.5"><Icons.Download className="w-3.5 h-3.5" /> Export CSV</button>
        </div>
      </section>
    );
  }

  window.DogJournalSection = DogJournalSection;
})();
