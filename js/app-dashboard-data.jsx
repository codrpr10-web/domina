// Données calculées partagées par les vues d'accueil et les onglets.
function useAppDashboardData(context) {
  const { isGoddess, redemptions, currentUser, punishmentLogs, payments, notifications, visibleTasks, resolvedTaskIds, taskInstances, journalPeriod, myDogs, linkedGoddess, todayIso, csvEscape, navigator, showToast, pendingRandomForGoddess, nowMs, isMissedChoicePending, isTaskPastDeadline, isTaskExpiredNextDay, priorityTypeFilter, priorityDogFilter, sanctionDogFilter, sanctionPeriod, importantDates, getOccurrenceInfo, csvDogFilter, csvFromDate, csvToDate, normalizeExternalKey } = context;
  const { useMemo } = window.React;

      // Filtrage des données selon le profil connecté.
      const visibleRedemptions = isGoddess ? redemptions : redemptions.filter((r) => r.dog_id === currentUser?.id);
      const pendingRedemptions = visibleRedemptions.filter((r) => r.status === 'pending');
      const historyRedemptions = visibleRedemptions.filter((r) => r.status !== 'pending');

      const visiblePunishments = isGoddess ? punishmentLogs : punishmentLogs.filter((l) => l.dog_id === currentUser?.id);
      const visiblePayments = isGoddess ? (payments || []) : (payments || []).filter((p) => p.dog_id === currentUser?.id);
      const pendingPaymentsList = visiblePayments.filter((p) => p.status === 'pending');
      const historyPaymentsList = visiblePayments.filter((p) => p.status !== 'pending');

      const activeNotifications = useMemo(
        () => notifications.filter((n) => !n._orphaned && !n.archived_at),
        [notifications]
      );
      const unreadNotificationsCount = activeNotifications.filter((n) => !n.is_read).length;
      const readNotificationsCount = activeNotifications.filter((n) => n.is_read).length;

      const pendingPunishmentsToValidate = visiblePunishments.filter((l) => l.status !== 'validated');
      const dogDonePunishmentsCount = visiblePunishments.filter((l) => l.status === 'dog_done').length;
      const pendingReviewsCount = visibleTasks.filter((t) => t.status === 'submitted').length;
      const pendingPaymentsCount = pendingPaymentsList.length;
      const missedPendingDecisions = useMemo(
        () => visibleTasks.filter((t) =>
          !t.consequence_handled_at &&
          (isMissedChoicePending(t) || (t.status === 'pending' && isTaskPastDeadline(t)))
        ),
        [visibleTasks, resolvedTaskIds]
      );
      const dogActionableTasks = visibleTasks.filter((t) => t.status === 'pending' && !isTaskExpiredNextDay(t) && !isTaskPastDeadline(t));
      const dogPendingTasksCount = dogActionableTasks.length;

      // Agrégation de l'historique de points et de paiements du chien.
      const dogJournal = useMemo(() => {
        const cutoffIso = (() => {
          if (journalPeriod === 'all') return null;
          const days = journalPeriod === '7d' ? 7 : 30;
          const dt = new Date();
          dt.setDate(dt.getDate() - days);
          return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        })();
        const inPeriod = (dateStr) => !cutoffIso || String(dateStr || '') >= cutoffIso;

        const validatedTasks = taskInstances
          .filter((t) => t.dog_id === currentUser?.id && t.status === 'validated' && inPeriod(t.date_label))
          .sort((a, b) => String(b.date_label || '').localeCompare(String(a.date_label || '')) || String(b.created_at || '').localeCompare(String(a.created_at || '')))
          .map((t) => ({ id: `task_${t.id}`, date: t.date_label || '', title: t.title_snapshot, frequency: t.frequency_snapshot || '', pointsDelta: Number(t.points_snapshot) || 0 }));
        const spentRewards = visibleRedemptions
          .filter((r) => inPeriod(r.date_label))
          .map((r) => ({ id: `rew_${r.id}`, date: r.date_label || '', title: r.reward_title, status: r.status, pointsDelta: -(Number(r.cost) || 0) }));
        const deductedNotifications = notifications
          .filter((n) => n.type === 'points' && inPeriod(n.date_label))
          .map((n) => {
            const m = String(n.message || '').match(/retir[ée]\s+(\d+)\s+points/i);
            const pts = m ? Number(m[1]) : 0;
            return { id: `notif_${n.id}`, date: n.date_label || '', message: n.message, pointsDelta: pts ? -pts : 0 };
          });
        const pendingPayments = visiblePayments
          .filter((p) => p.status === 'pending' && inPeriod(p.paid_at || p.created_at))
          .sort((a, b) => String(b.paid_at || '').localeCompare(String(a.paid_at || '')));
        const validatedPayments = visiblePayments
          .filter((p) => p.status === 'validated' && inPeriod(p.paid_at || p.created_at));

        const pointsGained = validatedTasks.reduce((s, x) => s + x.pointsDelta, 0);
        const pointsSpentRewards = spentRewards.reduce((s, x) => s + Math.abs(x.pointsDelta), 0);
        const pointsDeductedManual = deductedNotifications.reduce((s, x) => s + Math.abs(x.pointsDelta), 0);
        const pendingPaymentsTotal = pendingPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
        const validatedPaymentsTotal = validatedPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0);

        return {
          validatedTasks, spentRewards, deductedNotifications, pendingPayments, validatedPayments,
          pointsGained, pointsSpentRewards, pointsDeductedManual,
          pointsLostTotal: pointsSpentRewards + pointsDeductedManual,
          pendingPaymentsTotal, validatedPaymentsTotal,
        };
      }, [taskInstances, currentUser?.id, visibleRedemptions, notifications, visiblePayments, journalPeriod]);

      const buildDogReceiptText = () => {
        const lines = [
          `REÇU DE TRIBUT & JOURNAL — ${currentUser?.username || 'Chien'}`,
          `Déesse : ${linkedGoddess?.username || 'Déesse'} • Édité le ${todayIso()}`,
          `Solde actuel : ${currentUser?.points || 0} pts`,
          `Points gagnés (tâches validées) : +${dogJournal.pointsGained} pts`,
          `Points dépensés / retirés : -${dogJournal.pointsLostTotal} pts`,
          `Tributs validés : ${dogJournal.validatedPaymentsTotal} €`,
          `Tributs en attente : ${dogJournal.pendingPaymentsTotal} € (${dogJournal.pendingPayments.length})`,
          '',
          'Tâches validées :',
          ...(dogJournal.validatedTasks.length ? dogJournal.validatedTasks.map((t) => `- [${t.date}] ${t.title} (+${t.pointsDelta} pts)`) : ['- Aucune']),
          '',
          'Paiements en attente de confirmation :',
          ...(dogJournal.pendingPayments.length ? dogJournal.pendingPayments.map((p) => `- [${p.paid_at}] ${p.amount} € (${p.method}) — ${p.note || 'Tribut'}`) : ['- Aucun']),
        ];
        return lines.join('\n');
      };

      const handleCopyDogReceipt = () => {
        navigator.clipboard?.writeText(buildDogReceiptText());
        showToast('Reçu copié !');
      };

      const handleExportDogReceiptCsv = () => {
        const header = ['Type', 'Date', 'Libellé', 'Points', 'Montant (€)', 'Statut'];
        const rows = [
          ...dogJournal.validatedTasks.map((t) => ['Tâche validée', t.date, t.title, `+${t.pointsDelta}`, '', 'Validée']),
          ...dogJournal.spentRewards.map((r) => ['Achat boutique', r.date, r.title, r.pointsDelta, '', r.status]),
          ...dogJournal.deductedNotifications.map((n) => ['Retrait points', n.date, n.message, n.pointsDelta, '', 'Notifié']),
          ...dogJournal.pendingPayments.map((p) => ['Tribut', p.paid_at, `${p.method} — ${p.note || 'Tribut'}`, '', Number(p.amount || 0).toFixed(2).replace('.', ','), 'En attente']),
          ...dogJournal.validatedPayments.map((p) => ['Tribut', p.paid_at, `${p.method} — ${p.note || 'Tribut'}`, '', Number(p.amount || 0).toFixed(2).replace('.', ','), 'Validé']),
        ];
        const csvContent = '\uFEFF' + [header, ...rows].map((r) => r.map(csvEscape).join(';')).join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `regence-recu-tribut-${currentUser?.username || 'chien'}-${todayIso()}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('Reçu CSV téléchargé.');
      };

      // File d'actions prioritaires affichée sur l'accueil Déesse.
      const priorityQueue = useMemo(() => {
        if (!isGoddess) return [];
        const items = [];
        missedPendingDecisions.forEach((inst) => items.push({ id: `missed_${inst.id}`, kind: 'missed', priority: 1, dogId: inst.dog_id, dogName: myDogs.find((d) => d.id === inst.dog_id)?.username || 'Chien', title: inst.title_snapshot, subtitle: `Hors délai • ${inst.date_label} (limite ${inst.deadline_time})`, raw: inst }));
        pendingRandomForGoddess.forEach((inst) => {
          const isExpired = inst.status === 'expired' || (inst.status === 'active' && new Date(inst.expires_at).getTime() <= nowMs);
          items.push({
            id: `rnd_${inst.id}`,
            kind: 'surprise',
            priority: 1,
            dogId: inst.dog_id,
            dogName: myDogs.find((d) => d.id === inst.dog_id)?.username || 'Chien',
            title: inst.title,
            subtitle: inst.status === 'submitted'
              ? `Ordre surprise • Preuve à valider • +${inst.points_reward || 0} pts`
              : isExpired
                ? 'Ordre surprise • Expiré (sanction)'
                : `Ordre surprise • En cours • +${inst.points_reward || 0} pts`,
            raw: inst,
          });
        });
        visibleTasks.filter((t) => t.status === 'submitted').forEach((inst) => items.push({ id: `proof_${inst.id}`, kind: 'proof', priority: 2, dogId: inst.dog_id, dogName: myDogs.find((d) => d.id === inst.dog_id)?.username || 'Chien', title: inst.title_snapshot, subtitle: `Preuve photo • ${inst.date_label} • +${inst.points_snapshot} pts`, raw: inst }));
        pendingPunishmentsToValidate.forEach((log) => items.push({ id: `pun_${log.id}`, kind: 'punishment', priority: 3, dogId: log.dog_id, dogName: myDogs.find((d) => d.id === log.dog_id)?.username || 'Chien', title: log.result, subtitle: log.status === 'dog_done' ? 'Punition déclarée faite' : 'Punition en cours', raw: log }));
        pendingRedemptions.forEach((rd) => items.push({ id: `rew_${rd.id}`, kind: 'reward', priority: 4, dogId: rd.dog_id, dogName: myDogs.find((d) => d.id === rd.dog_id)?.username || 'Chien', title: rd.reward_title, subtitle: `Achat boutique • ${rd.cost} pts • ${rd.date_label}`, raw: rd }));
        pendingPaymentsList.forEach((p) => items.push({ id: `pay_${p.id}`, kind: 'payment', priority: 5, dogId: p.dog_id || '__other__', dogName: myDogs.find((d) => d.id === p.dog_id)?.username || p.payer_name || 'Autre', title: `${p.amount} € via ${p.method}`, subtitle: `Tribut en attente • ${p.note || 'Tribut'}`, raw: p }));
        return items.sort((a, b) => a.priority - b.priority);
      }, [isGoddess, missedPendingDecisions, pendingRandomForGoddess, nowMs, visibleTasks, pendingPunishmentsToValidate, pendingRedemptions, pendingPaymentsList, myDogs]);

      const filteredPriorityQueue = useMemo(() => {
        return priorityQueue.filter((item) => {
          if (priorityTypeFilter !== 'all' && item.kind !== priorityTypeFilter) return false;
          if (priorityDogFilter !== 'all' && item.dogId !== priorityDogFilter) return false;
          return true;
        });
      }, [priorityQueue, priorityTypeFilter, priorityDogFilter]);

      const sanctionStats = useMemo(() => {
        const cutoffIso = (() => {
          if (sanctionPeriod === 'all') return null;
          const days = sanctionPeriod === '7d' ? 7 : 30;
          const dt = new Date();
          dt.setDate(dt.getDate() - days);
          return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        })();
        const tasksScope = taskInstances.filter((t) => (sanctionDogFilter === 'all' || t.dog_id === sanctionDogFilter) && (!cutoffIso || String(t.date_label || '') >= cutoffIso));
        const logsScope = punishmentLogs.filter((l) => (sanctionDogFilter === 'all' || l.dog_id === sanctionDogFilter) && (!cutoffIso || String(l.date_label || '') >= cutoffIso));
        const validatedTasks = tasksScope.filter((t) => t.status === 'validated').length;
        const failedTasks = tasksScope.filter((t) => t.status === 'rejected' || t.status === 'missed').length;
        const executedPunishments = logsScope.filter((l) => l.status === 'validated').length;
        const totalDecisions = validatedTasks + failedTasks;
        const successRate = totalDecisions > 0 ? Math.round((validatedTasks / totalDecisions) * 100) : 0;
        return { validatedTasks, failedTasks, executedPunishments, totalPunishments: logsScope.length, successRate, logsScope };
      }, [taskInstances, punishmentLogs, sanctionDogFilter, sanctionPeriod]);

      const sortedDates = useMemo(() => [...importantDates].sort((a, b) => {
        const infoA = getOccurrenceInfo(a.event_date, a.recurrence || 'none');
        const infoB = getOccurrenceInfo(b.event_date, b.recurrence || 'none');
        if (infoA.isPast !== infoB.isPast) return infoA.isPast ? 1 : -1;
        return infoA.days - infoB.days;
      }), [importantDates]);

      // Totaux comptables et filtres d'export CSV.
      const accounting = useMemo(() => {
        const safePayments = Array.isArray(payments) ? payments : [];
        const validated = safePayments.filter((p) => p && p.status === 'validated');
        const total = validated.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
        const byDog = myDogs.map((d) => ({ ...d, total: validated.filter((p) => p.dog_id === d.id).reduce((a, p) => a + (Number(p.amount) || 0), 0) }));
        const externalMap = new Map();
        validated.filter((p) => !p.dog_id).forEach((p) => {
          const label = (p.payer_name || '').trim() || 'Autre';
          const key = normalizeExternalKey(label);
          const current = externalMap.get(key) || { id: `ext_${key}`, username: label, points: 0, total: 0, isExternal: true };
          current.total += Number(p.amount) || 0;
          externalMap.set(key, current);
        });
        const merged = [...byDog, ...externalMap.values()].sort((a, b) => b.total - a.total);
        const monthMap = {};
        validated.forEach((p) => {
          const k = String(p.paid_at || p.created_at || '').slice(0, 7);
          if (!k) return;
          monthMap[k] = (monthMap[k] || 0) + (Number(p.amount) || 0);
        });
        const byMonth = Object.entries(monthMap).sort(([a], [b]) => a.localeCompare(b)).map(([month, sum]) => ({ month, sum }));
        return { total, byDog: merged, byMonth };
      }, [payments, myDogs]);

      const externalContributors = useMemo(() => accounting.byDog.filter((d) => d.isExternal), [accounting.byDog]);

      const filteredValidatedPayments = useMemo(() => {
        return (payments || []).filter((p) => {
          if (!p || p.status !== 'validated') return false;
          if (csvDogFilter === '__other__' && p.dog_id) return false;
          if (csvDogFilter.startsWith('ext_')) {
            const key = csvDogFilter.slice(4);
            if (p.dog_id || normalizeExternalKey(p.payer_name) !== key) return false;
          } else if (csvDogFilter !== 'all' && csvDogFilter !== '__other__' && p.dog_id !== csvDogFilter) {
            return false;
          }
          if (csvFromDate && String(p.paid_at || '') < csvFromDate) return false;
          if (csvToDate && String(p.paid_at || '') > csvToDate) return false;
          return true;
        });
      }, [payments, csvDogFilter, csvFromDate, csvToDate]);

      const handleExportPaymentsCsv = () => {
        if (filteredValidatedPayments.length === 0) return showToast('Aucun tribut validé sur ces filtres.');
        const dogNameById = Object.fromEntries(myDogs.map((d) => [d.id, d.username]));
        const header = ['Date', 'Payeur', 'Montant (€)', 'Plateforme', 'Motif', 'Ajouté par'];
        const rows = filteredValidatedPayments.map((p) => [p.paid_at || '', dogNameById[p.dog_id] || p.payer_name || 'Autre', Number(p.amount || 0).toFixed(2).replace('.', ','), p.method || '', p.note || '', p.added_by || '']);
        const csvContent = '\uFEFF' + [header, ...rows].map((r) => r.map(csvEscape).join(';')).join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `regence-tributs-valides-${todayIso()}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast(`Export CSV généré (${filteredValidatedPayments.length} ligne(s)).`);
      };

  return { visibleRedemptions, pendingRedemptions, historyRedemptions, visiblePunishments, visiblePayments, pendingPaymentsList, historyPaymentsList, activeNotifications, unreadNotificationsCount, readNotificationsCount, pendingPunishmentsToValidate, dogDonePunishmentsCount, pendingReviewsCount, pendingPaymentsCount, missedPendingDecisions, dogActionableTasks, dogPendingTasksCount, dogJournal, buildDogReceiptText, handleCopyDogReceipt, handleExportDogReceiptCsv, priorityQueue, filteredPriorityQueue, sanctionStats, sortedDates, accounting, externalContributors, filteredValidatedPayments, handleExportPaymentsCsv };
}
window.useAppDashboardData = useAppDashboardData;
