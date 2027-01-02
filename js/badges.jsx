// Badges UI réutilisables extraits de index.html
(() => {
  const renderPriorityBadge = (w) => {
    if (w.is_fulfilled) {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-700/40 text-emerald-300 font-semibold">
          Offert
        </span>
      );
    }
    if (w.priority === 'urgent') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded-full gold-btn font-extrabold uppercase">
          Prioritaire
        </span>
      );
    }
    if (w.priority === 'normal') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#1b170e] border border-[#d4af37]/50 text-[#e7c86b] font-bold">
          Normal
        </span>
      );
    }
    return (
      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#16161a] border border-[#2d2c32] text-[#9e947f] font-semibold">
        Peu important
      </span>
    );
  };

  const renderTaskStatusIcon = (inst, nowMs = Date.now()) => {
    const status = inst?.status;
    if (status === 'validated') {
      return (
        <span title="Validée" aria-label="Validée" className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 shrink-0">
          <Icons.Check className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (status === 'submitted') {
      return (
        <span title="En attente de validation" aria-label="En attente de validation" className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/50 shrink-0">
          <Icons.HelpCircle className="w-3.5 h-3.5" />
        </span>
      );
    }
    const isRandomExpired = status === 'expired' || (status === 'active' && inst?.expires_at && new Date(inst.expires_at).getTime() <= nowMs);
    if (status === 'refused' || isRandomExpired || isTaskOverdueInvalid(inst)) {
      const title = (status === 'rejected' || status === 'refused') ? 'Refusée' : 'Non validée (heure dépassée)';
      return (
        <span title={title} aria-label={title} className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/40 shrink-0">
          <Icons.X className="w-3.5 h-3.5" />
        </span>
      );
    }
    return (
      <span title="Pas encore faite" aria-label="Pas encore faite" className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/10 text-white border border-white/40 shrink-0">
        <Icons.AlertCircle className="w-3.5 h-3.5" />
      </span>
    );
  };

  window.renderPriorityBadge = renderPriorityBadge;
  window.renderTaskStatusIcon = renderTaskStatusIcon;
})();
