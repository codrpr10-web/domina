// Bannière des ordres surprise côté chien extraite de index.html
(() => {
  function DogRandomBanner({
    isGoddess,
    activeRandomInstancesForDog,
    nowMs,
    randomProofUploading,
    handleSubmitRandomTask,
  }) {
    if (isGoddess || !Array.isArray(activeRandomInstancesForDog) || activeRandomInstancesForDog.length === 0) {
      return null;
    }
    return (
      <div className="space-y-2.5">
        {activeRandomInstancesForDog.map((inst) => {
          const expired = new Date(inst.expires_at).getTime() <= nowMs;
          const isUploading = randomProofUploading === inst.id;
          return (
            <div key={inst.id} className="p-4 rounded-2xl bg-[#111114] border border-[#d4af37]/50 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2 min-w-0">
                  <Icons.Zap className="w-4 h-4 text-[#e7c86b] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-[#f7f3e8] truncate">{inst.title}</div>
                    {inst.description && <div className="text-xs text-[#c7bea9] mt-0.5">{inst.description}</div>}
                    <div className="text-[11px] text-[#9e947f] mt-1 tabular-nums">
                      {Number(inst.points_reward) > 0 ? `+${inst.points_reward} pts` : 'Ordre surprise'}
                    </div>
                  </div>
                </div>
                <span className={`shrink-0 tabular-nums text-right min-w-[3.5rem] text-xs font-semibold ${expired ? 'text-rose-300' : 'text-[#e7c86b]'}`}>
                  {inst.status === 'submitted' ? 'Envoyé' : expired ? 'Expiré' : formatCountdown(inst.expires_at, nowMs)}
                </span>
              </div>
              {inst.status === 'active' && !expired && (
                <div className="flex flex-col gap-2 pt-1.5 border-t border-[#2c2518]">
                  <label className={`w-full py-2.5 px-3.5 rounded-xl gold-btn text-xs font-extrabold flex items-center justify-center gap-2 ${isUploading ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}>
                    <Icons.Camera className="w-4 h-4 shrink-0" />
                    <span>{isUploading ? 'Envoi...' : 'Ajouter une preuve'}</span>
                    {inst.require_proof && <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-black/25">Photo requise</span>}
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      disabled={isUploading}
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) handleSubmitRandomTask(inst, file);
                      }}
                    />
                  </label>
                  {!inst.require_proof && (
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => handleSubmitRandomTask(inst, null)}
                      className="w-full py-2 rounded-xl bg-[#18181d] border border-[#3d321c] text-xs font-bold text-[#e7c86b] disabled:opacity-50"
                    >
                      Terminé sans preuve
                    </button>
                  )}
                </div>
              )}
              {inst.status === 'submitted' && (
                <div className="text-[11px] text-amber-300 font-semibold">En attente de validation</div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  window.DogRandomBanner = DogRandomBanner;
})();
