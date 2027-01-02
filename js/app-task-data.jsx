// Filtres, historiques et indicateurs des tâches régulières.
function useAppTaskData(context) {
  const { taskInstances, taskDogFilter, taskStatusFilter, scopedAllTasks, visibleTasks, resolvedTaskIds, isTaskPastDeadline, isTaskExpiredNextDay, isTaskOverdueInvalid, sortTasksNewestFirst, taskTemplates, nowMs, Icons } = context;
  const { useMemo } = window.React;

      const isMissedChoicePending = (inst) => Boolean(
        inst &&
        !inst.consequence_handled_at &&
        inst.status === 'missed' &&
        inst.is_overdue &&
        !resolvedTaskIds.includes(inst.id)
      );
      const baseGoddessTasks = useMemo(
        () => visibleTasks.filter((inst) => taskDogFilter === 'all' || inst.dog_id === taskDogFilter),
        [visibleTasks, taskDogFilter]
      );

      // Tâches Déesse filtrées par statut et historique.
      const filteredGoddessTasks = useMemo(() => {
        return baseGoddessTasks.filter((inst) => {
          if (taskStatusFilter === 'todo') return inst.status === 'pending' && !isTaskPastDeadline(inst) && !isTaskExpiredNextDay(inst);
          if (taskStatusFilter === 'submitted') return inst.status === 'submitted';
          if (taskStatusFilter === 'missed') return isMissedChoicePending(inst) || isTaskOverdueInvalid(inst);
          if (taskStatusFilter === 'validated') return inst.status === 'validated';
          return true;
        });
      }, [baseGoddessTasks, taskStatusFilter, resolvedTaskIds]);

      const historyGoddessTasks = useMemo(
        () => sortTasksNewestFirst(
          scopedAllTasks.filter((inst) =>
            (taskDogFilter === 'all' || inst.dog_id === taskDogFilter) &&
            (
              inst.status === 'validated' ||
              inst.status === 'rejected' ||
              inst.status === 'submitted' ||
              inst.status === 'missed' ||
              isTaskOverdueInvalid(inst)
            )
          )
        ),
        [scopedAllTasks, taskDogFilter]
      );

      const activeDogTasks = visibleTasks;
      const historyDogTasks = useMemo(
        () => sortTasksNewestFirst(
          scopedAllTasks.filter((inst) =>
            inst.status === 'validated' ||
            inst.status === 'rejected' ||
            inst.status === 'submitted' ||
            inst.status === 'missed' ||
            isTaskOverdueInvalid(inst)
          )
        ),
        [scopedAllTasks]
      );

      const renderTaskStatusIcon = (inst) => window.renderTaskStatusIcon(inst, nowMs);

      // Historique compact des validations d'une tâche récurrente.
      const renderHabitIconsStreak = (tplId, dogId, titleFallback = '', daysCount = 10) => {
        const normTitle = String(titleFallback || '').trim().toLowerCase();
        const matching = (taskInstances || [])
          .filter((t) => {
            if (t.dog_id !== dogId) return false;
            if (tplId && t.template_id === tplId) return true;
            return !tplId && normTitle && String(t.title_snapshot || '').trim().toLowerCase() === normTitle;
          })
          .sort((a, b) => String(a.date_label || '').localeCompare(String(b.date_label || '')));

        const byDate = new Map();
        for (const row of matching) {
          if (!row.date_label) continue;
          byDate.set(row.date_label, row);
        }
        const allRowsAsc = Array.from(byDate.values());
        if (allRowsAsc.length === 0) return null;

        let streak = 0;
        for (let i = allRowsAsc.length - 1; i >= 0; i -= 1) {
          if (allRowsAsc[i].status === 'validated') streak += 1;
          else if (allRowsAsc[i].status === 'submitted' || (allRowsAsc[i].status === 'pending' && !isTaskOverdueInvalid(allRowsAsc[i]))) continue;
          else break;
        }

        const rows = allRowsAsc.slice(-daysCount).reverse();

        return (
          <div className="flex items-center justify-between gap-2 pt-1.5">
            <div className="flex items-center gap-1 flex-wrap" aria-label="État sur les 10 derniers jours">
              {rows.map((r) => {
                const isOk = r.status === 'validated';
                const isPendingVal = r.status === 'submitted';
                const isFail = isTaskOverdueInvalid(r);
                return (
                  <span
                    key={r.date_label}
                    title={`${r.date_label} : ${isOk ? 'Validée' : isPendingVal ? 'En attente de validation' : isFail ? 'Non validée / Heure dépassée' : 'Pas encore faite'}`}
                    className={`inline-flex items-center justify-center ${isOk ? 'text-emerald-400' : isPendingVal ? 'text-amber-300' : isFail ? 'text-rose-400' : 'text-white'}`}
                  >
                    {isOk ? <Icons.CheckCircle className="w-3.5 h-3.5" /> : isPendingVal ? <Icons.HelpCircle className="w-3.5 h-3.5" /> : isFail ? <Icons.XCircle className="w-3.5 h-3.5" /> : <Icons.AlertCircle className="w-3.5 h-3.5" />}
                  </span>
                );
              })}
            </div>
            {streak > 0 && <span className="text-[10px] font-bold text-[#e7c86b] tabular-nums shrink-0">{streak} j</span>}
          </div>
        );
      };

  return { isMissedChoicePending, baseGoddessTasks, filteredGoddessTasks, historyGoddessTasks, activeDogTasks, historyDogTasks, renderTaskStatusIcon, renderHabitIconsStreak };
}
window.useAppTaskData = useAppTaskData;
