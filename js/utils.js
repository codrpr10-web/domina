// Utilitaires globaux extraits de index.html
    const urlBase64ToUint8Array = (base64String) => {
      const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
      const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
      const rawData = atob(base64);
      return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
    };

    const DAYS_OF_WEEK = [
      { id: 1, label: 'Lun' }, { id: 2, label: 'Mar' }, { id: 3, label: 'Mer' },
      { id: 4, label: 'Jeu' }, { id: 5, label: 'Ven' }, { id: 6, label: 'Sam' }, { id: 0, label: 'Dim' }
    ];
    const todayIso = () => {
      try {
        const parts = new Intl.DateTimeFormat('fr-CA', {
          timeZone: 'Europe/Paris',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).formatToParts(new Date());
        const y = parts.find((p) => p.type === 'year')?.value;
        const m = parts.find((p) => p.type === 'month')?.value;
        const d = parts.find((p) => p.type === 'day')?.value;
        if (y && m && d) return `${y}-${m}-${d}`;
      } catch (_) {}
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };
    const parseMinutes = (hhmm) => {
      const [h, m] = String(hhmm || '00:00').split(':').map(Number);
      return (h || 0) * 60 + (m || 0);
    };
    const formatCountdown = (expiresAtIso, nowMs) => {
      const diff = Math.max(0, new Date(expiresAtIso).getTime() - nowMs);
      const totalSec = Math.floor(diff / 1000);
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };
    const normalizeUrl = (u) => (!u ? '' : /^https?:\/\//i.test(u.trim()) ? u.trim() : 'https://' + u.trim());
    const csvEscape = (val) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return /[;"\n\r]/.test(s) ? `"${s}"` : s;
    };
    const normalizeExternalKey = (payerName) => ((payerName || '').trim() || 'Autre').toLowerCase();
    const createRequestId = () => {
      if (window.crypto?.randomUUID) return window.crypto.randomUUID();
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.floor(Math.random() * 16);
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });
    };

    const getDeadlineDateTime = (inst) => {
      if (!inst?.date_label || !inst?.deadline_time) return null;
      const [y, m, d] = String(inst.date_label).split('-').map(Number);
      const [hh, mm] = String(inst.deadline_time).split(':').map(Number);
      if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null;
      return new Date(y, m - 1, d, hh, mm, 0, 0);
    };

    const getOccurrenceInfo = (dateStr, recurrence = 'none') => {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const base = new Date(dateStr + 'T12:00:00'); base.setHours(0, 0, 0, 0);
      if (recurrence === 'yearly') {
        const month = base.getMonth(), day = base.getDate();
        let next = new Date(today.getFullYear(), month, day); next.setHours(0, 0, 0, 0);
        if (next < today) { next = new Date(today.getFullYear() + 1, month, day); next.setHours(0, 0, 0, 0); }
        const days = Math.round((next - today) / 86400000);
        return { days, nextIso: `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`, isPast: false };
      }
      if (recurrence === 'monthly') {
        const day = base.getDate();
        const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
        let y = today.getFullYear(), m = today.getMonth();
        let next = new Date(y, m, Math.min(day, daysInMonth(y, m))); next.setHours(0, 0, 0, 0);
        if (next < today) { m += 1; if (m > 11) { m = 0; y += 1; } next = new Date(y, m, Math.min(day, daysInMonth(y, m))); next.setHours(0, 0, 0, 0); }
        const days = Math.round((next - today) / 86400000);
        return { days, nextIso: `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`, isPast: false };
      }
      const days = Math.ceil((base - today) / 86400000);
      return { days, nextIso: dateStr, isPast: days < 0 };
    };
    const formatDateRecurrence = (recurrence) => (recurrence === 'yearly' ? 'Tous les ans' : recurrence === 'monthly' ? 'Tous les mois' : 'Ponctuelle');
    const isTaskExpiredNextDay = (inst) => Boolean(inst && inst.status === 'pending' && inst.date_label && inst.date_label < todayIso());
    const isTaskPastDeadline = (inst) => {
      if (!inst || inst.status !== 'pending') return false;
      const today = todayIso();
      if (inst.date_label < today) return true;
      if (inst.date_label === today && inst.deadline_time) {
        try {
          const parts = new Intl.DateTimeFormat('fr-FR', {
            timeZone: 'Europe/Paris',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }).formatToParts(new Date());
          const hh = parts.find((p) => p.type === 'hour')?.value;
          const mm = parts.find((p) => p.type === 'minute')?.value;
          if (hh && mm) return `${hh}:${mm}` > inst.deadline_time;
        } catch (_) {}
        const now = new Date();
        return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` > inst.deadline_time;
      }
      return false;
    };
    const isTaskPastDay = (inst) =>
      Boolean(inst && inst.date_label && String(inst.date_label).slice(0, 10) < todayIso());
    const canDogSubmitTask = (inst) =>
      Boolean(inst && inst.status === 'pending' && !isTaskPastDay(inst) && !isTaskPastDeadline(inst));
    const isTaskOverdueInvalid = (inst) => Boolean(
      inst && (
        inst.status === 'rejected' ||
        inst.status === 'missed' ||
        (inst.status === 'pending' && (isTaskExpiredNextDay(inst) || isTaskPastDeadline(inst)))
      )
    );

    const TASK_STATUS_ORDER = { pending: 0, rejected: 1, submitted: 2, missed: 3, validated: 4 };
    const sortTasksTodoFirst = (tasks) => [...(tasks || [])].sort((a, b) => {
      const rankA = TASK_STATUS_ORDER[a.status] ?? 1;
      const rankB = TASK_STATUS_ORDER[b.status] ?? 1;
      if (rankA !== rankB) return rankA - rankB;
      const dateCmp = String(b.date_label || '').localeCompare(String(a.date_label || ''));
      if (dateCmp !== 0) return dateCmp;
      const deadlineA = a.deadline_time || '99:99';
      const deadlineB = b.deadline_time || '99:99';
      if (deadlineA !== deadlineB) return deadlineB.localeCompare(deadlineA);
      const createdCmp = String(b.created_at || '').localeCompare(String(a.created_at || ''));
      if (createdCmp !== 0) return createdCmp;
      return String(a.title_snapshot || '').localeCompare(String(b.title_snapshot || ''), 'fr');
    });
    const sortTasksNewestFirst = (tasks) => [...(tasks || [])].sort((a, b) => {
      const dateCmp = String(b.date_label || '').localeCompare(String(a.date_label || ''));
      if (dateCmp !== 0) return dateCmp;
      const updatedA = String(b.updated_at || b.created_at || '');
      const updatedB = String(a.updated_at || a.created_at || '');
      const updCmp = updatedA.localeCompare(updatedB);
      if (updCmp !== 0) return updCmp;
      const deadlineA = a.deadline_time || '00:00';
      const deadlineB = b.deadline_time || '00:00';
      if (deadlineA !== deadlineB) return deadlineB.localeCompare(deadlineA);
      return String(a.title_snapshot || '').localeCompare(String(b.title_snapshot || ''), 'fr');
    });

    const deduplicateTasksByTemplate = (tasks, templates = [], forGoddess = false, resolvedIds = []) => {
      const activeTemplateIds = new Set(
        (templates || [])
          .filter((t) => t && t.is_active !== false)
          .map((t) => t.id)
      );
      const today = todayIso();
      const groups = new Map();

      for (const inst of tasks || []) {
        if (!inst || !inst.template_id || !activeTemplateIds.has(inst.template_id)) continue;
        const normTitle = String(inst.title_snapshot || '').trim().toLowerCase();
        const key = `${inst.dog_id || ''}::${inst.template_id || normTitle}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(inst);
      }

      const pickOne = (list) => {
        if (forGoddess) {
          const needsAction = list.filter((i) =>
            i.status === 'submitted' ||
            (i.status === 'pending' && i.date_label < today) ||
            (i.status === 'missed' && i.is_overdue && !resolvedIds.includes(i.id))
          );
          if (needsAction.length > 0) {
            return needsAction.sort((a, b) =>
              String(a.date_label || '').localeCompare(String(b.date_label || ''))
            )[0];
          }
        }
        if (!forGoddess) {
          const todayMissed = list.find(
            (i) => i.date_label === today && (i.status === 'missed' || i.is_overdue)
          );
          const todayRejected = list.find((i) => i.date_label === today && i.status === 'rejected');
          const hasTodayActiveOrDone = list.some(
            (i) => i.date_label === today && ['pending', 'submitted', 'validated'].includes(i.status)
          );
          if (!hasTodayActiveOrDone) {
            if (todayRejected) return todayRejected;
            if (todayMissed) return todayMissed;
          }
        }
        return [...list].sort((a, b) => {
          const aToday = a.date_label === today ? 1 : 0;
          const bToday = b.date_label === today ? 1 : 0;
          if (bToday !== aToday) return bToday - aToday;
          const dateCmp = String(b.date_label || '').localeCompare(String(a.date_label || ''));
          if (dateCmp !== 0) return dateCmp;
          return (TASK_STATUS_ORDER[a.status] ?? 1) - (TASK_STATUS_ORDER[b.status] ?? 1);
        })[0];
      };

      return sortTasksTodoFirst(Array.from(groups.values()).map(pickOne));
    };

    const formatFrequency = (tpl) => {
      if (!tpl) return '';
      if (tpl.frequency === 'once') return 'Une seule fois';
      if (tpl.frequency === 'daily') return 'Tous les jours';
      if (tpl.frequency === 'weekly') {
        const names = DAYS_OF_WEEK.filter((d) => (tpl.days_of_week || []).includes(d.id)).map((d) => d.label);
        return names.length ? `Hebdo (${names.join(', ')})` : 'Hebdomadaire';
      }
      if (tpl.frequency === 'interval') return `Tous les ${tpl.interval_days || 2} jours`;
      if (tpl.frequency === 'monthly') return `Mensuelle (le ${tpl.day_of_month || 1})`;
      return 'Personnalisée';
    };
    const shouldGenerateOnDate = (tpl, targetIso) => {
      if (tpl.is_active === false || tpl.frequency === 'once') return false;
      if (tpl.frequency === 'daily') return true;
      const targetDate = new Date(targetIso + 'T12:00:00');
      if (tpl.frequency === 'weekly') return (tpl.days_of_week || []).includes(targetDate.getDay());
      if (tpl.frequency === 'interval') {
        const startDate = new Date((tpl.start_date || targetIso) + 'T12:00:00');
        const diffDays = Math.round((targetDate - startDate) / 86400000);
        const step = Math.max(1, Number(tpl.interval_days) || 2);
        return diffDays >= 0 && diffDays % step === 0;
      }
      if (tpl.frequency === 'monthly') return targetDate.getDate() === Number(tpl.day_of_month || 1);
      return false;
    };
    const isRandomRuleDueToday = (rule, today, forceTriggerRuleId = null) => {
      if (rule?.id === forceTriggerRuleId) return true;
      if (rule?.is_active === false) return false;
      const freq = rule?.frequency || 'daily';
      if (freq === 'once') {
        if (rule?.last_triggered_date) return false;
        const createdDay = String(rule?.created_at || '').slice(0, 10);
        return !createdDay || createdDay === today;
      }
      return shouldGenerateOnDate(
        {
          ...rule,
          frequency: freq,
          start_date: rule?.start_date || String(rule?.created_at || '').slice(0, 10) || today,
        },
        today
      );
    };
    const getTemplateTargetDogs = (tpl, dogsList) => {
      if (Array.isArray(tpl.assigned_dog_ids) && tpl.assigned_dog_ids.length > 0) {
        return dogsList.filter((d) => tpl.assigned_dog_ids.includes(d.id));
      }
      if (tpl.assigned_dog_id) {
        return dogsList.filter((d) => d.id === tpl.assigned_dog_id);
      }
      return dogsList;
    };
    const compressImageToBlob = (file, maxDim = 800) => new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', 0.75);
        };
        img.onerror = () => resolve(file);
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

// Exposition globale
window.urlBase64ToUint8Array = urlBase64ToUint8Array;
window.DAYS_OF_WEEK = DAYS_OF_WEEK;
window.todayIso = todayIso;
window.parseMinutes = parseMinutes;
window.formatCountdown = formatCountdown;
window.normalizeUrl = normalizeUrl;
window.csvEscape = csvEscape;
window.normalizeExternalKey = normalizeExternalKey;
window.createRequestId = createRequestId;
window.getDeadlineDateTime = getDeadlineDateTime;
window.getOccurrenceInfo = getOccurrenceInfo;
window.formatDateRecurrence = formatDateRecurrence;
window.isTaskExpiredNextDay = isTaskExpiredNextDay;
window.isTaskPastDeadline = isTaskPastDeadline;
window.isTaskPastDay = isTaskPastDay;
window.canDogSubmitTask = canDogSubmitTask;
window.isTaskOverdueInvalid = isTaskOverdueInvalid;
window.TASK_STATUS_ORDER = TASK_STATUS_ORDER;
window.sortTasksTodoFirst = sortTasksTodoFirst;
window.sortTasksNewestFirst = sortTasksNewestFirst;
window.deduplicateTasksByTemplate = deduplicateTasksByTemplate;
window.formatFrequency = formatFrequency;
window.shouldGenerateOnDate = shouldGenerateOnDate;
window.isRandomRuleDueToday = isRandomRuleDueToday;
window.getTemplateTargetDogs = getTemplateTargetDogs;
window.compressImageToBlob = compressImageToBlob;
