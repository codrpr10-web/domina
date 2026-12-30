(function () {
  // =========================================================
  // COMPOSANT PRINCIPAL : Section Roue & Punitions
  // =========================================================
  function WheelSection(props) {
    const { useState } = window.React || React;

    // Récupération des données et fonctions envoyées depuis index.html
    const {
      isGoddess,
      goddessId,
      currentUser,
      myDogs = [],
      wheels = [],
      activeWheel,
      selectWheel,
      effectiveWheelDogId,
      setWheelTargetDogId,
      pendingSpins = [],
      PunishmentWheelSpinner,
      handleGoddessWheelResult,
      newWheelName = '',
      setNewWheelName,
      newSegment = { label: '', color: '#d4af37' },
      setNewSegment,
      newPresetLabel = '',
      setNewPresetLabel,
      handleAddPreset,
      punishmentPresets = [],
      visiblePunishments = [],
      historyOpen = {},
      toggleHistory,
      notify,
      showToast,
      CollapsibleHistory,
      SectionHeader,
      Icons,
      sb: sbProp,
      runSb,
      loadAllData,
    } = props || {};

    // Sécurisation des tableaux et du client Supabase
    const sb = sbProp || window.sb;
    const dogs = Array.isArray(myDogs) ? myDogs : [];
    const wheelList = Array.isArray(wheels) ? wheels : [];
    const pendingList = Array.isArray(pendingSpins) ? pendingSpins : [];
    const presets = Array.isArray(punishmentPresets) ? punishmentPresets : [];
    const logs = Array.isArray(visiblePunishments) ? visiblePunishments : [];
    const segments = Array.isArray(activeWheel && activeWheel.segments)
      ? activeWheel.segments
      : [];

    // États d'UI locaux (purement visuels, sans impact sur les données)
    const [goddessPanel, setGoddessPanel] = useState('wheel'); // 'wheel' | 'manage' | 'presets'
    const [logDogFilter, setLogDogFilter] = useState('all');
    const [logStatusFilter, setLogStatusFilter] = useState('all');

    // ---------------------------------------------------------
    // Petites fonctions d'aide (toasts, notifications, reload)
    // ---------------------------------------------------------
    const safeToast = (msg) => {
      if (typeof showToast === 'function') showToast(msg);
    };

    const safeNotify = async (targetUserId, message, category, tag) => {
      if (typeof notify !== 'function') return;
      try {
        await notify(targetUserId, message, category, tag);
      } catch (e) {
        console.warn('NOTIFY_PUN_ERR:', e);
      }
    };

    const safeReload = (wheelId) => {
      if (typeof loadAllData !== 'function') return;
      if (wheelId !== undefined) {
        loadAllData(false, undefined, wheelId);
      } else {
        loadAllData(false);
      }
    };

    // ---------------------------------------------------------
    // Helpers d'affichage (titres de section et historique)
    // ---------------------------------------------------------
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

    const renderHistory = (title, count, open, onToggle, badgeClass, children) => {
      if (CollapsibleHistory) {
        return (
          <CollapsibleHistory
            title={title}
            count={count}
            open={open}
            onToggle={onToggle}
            badgeClass={badgeClass}
          >
            {children}
          </CollapsibleHistory>
        );
      }
      return (
        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-rose-300">
            {title} ({count})
          </h3>
          {children}
        </section>
      );
    };

    // Raccourcis vers les icônes
    const DiscIcon = Icons && Icons.Disc ? Icons.Disc : null;
    const ShieldIcon = Icons && Icons.Shield ? Icons.Shield : null;
    const TrashIcon = Icons && Icons.Trash ? Icons.Trash : null;

    // =========================================================
    // VUE DÉESSE
    // =========================================================
    if (isGoddess) {
      const pendingLogsCount = logs.filter((l) => l.status !== 'validated').length;
      const filteredLogs = logs.filter((log) => {
        if (logDogFilter !== 'all' && log.dog_id !== logDogFilter) return false;
        if (logStatusFilter === 'pending' && log.status === 'validated') return false;
        if (logStatusFilter === 'validated' && log.status !== 'validated') return false;
        return true;
      });

      return (
        <div className="space-y-5">
          {/* --- Barre de navigation interne compacte --- */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#0d0d10] border border-[#2c2518] text-xs font-bold">
            <button
              type="button"
              onClick={() => setGoddessPanel('wheel')}
              className={`py-2 rounded-xl transition ${
                goddessPanel === 'wheel'
                  ? 'gold-btn'
                  : 'text-[#b8afa0] hover:text-[#f7f3e8]'
              }`}
            >
              Roues {pendingList.length > 0 ? `(${pendingList.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setGoddessPanel('manage')}
              className={`py-2 rounded-xl transition ${
                goddessPanel === 'manage'
                  ? 'gold-btn'
                  : 'text-[#b8afa0] hover:text-[#f7f3e8]'
              }`}
            >
              Modifications ({wheelList.length})
            </button>
            <button
              type="button"
              onClick={() => setGoddessPanel('presets')}
              className={`py-2 rounded-xl transition ${
                goddessPanel === 'presets'
                  ? 'gold-btn'
                  : 'text-[#b8afa0] hover:text-[#f7f3e8]'
              }`}
            >
              Punitions ({presets.length})
            </button>
          </div>

          {/* --- 1. PANNEAU TIRAGE : Lancer la roue des punitions --- */}
          {goddessPanel === 'wheel' && (
            <section className="p-5 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-4">
              {renderHeader(DiscIcon, 'text-[#e5c158]', 'Roue des Punitions')}

              {/* Alerte si des tirages sont en attente */}
              {pendingList.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-[#1c1509] border border-[#d4af37]/50 text-xs text-[#f3e1a6] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <strong>{pendingList.length} tirage(s) en attente.</strong>{' '}
                    <span className="truncate">{pendingList[0].reason}</span>
                  </div>
                  {pendingList[0].dog_id && pendingList[0].dog_id !== effectiveWheelDogId && (
                    <button
                      type="button"
                      onClick={() => setWheelTargetDogId && setWheelTargetDogId(pendingList[0].dog_id)}
                      className="px-2.5 py-1 rounded-lg bg-[#2a1f0b] border border-[#d4af37]/50 text-[#e7c86b] font-bold shrink-0"
                    >
                      Cibler
                    </button>
                  )}
                </div>
              )}

              {/* Choix de la roue et du chien ciblé */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={(activeWheel && activeWheel.id) || ''}
                  onChange={(e) => selectWheel && selectWheel(e.target.value)}
                  className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2.5 text-xs"
                >
                  {wheelList.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                      {w.is_default ? ' (défaut)' : ''}
                    </option>
                  ))}
                </select>

                <select
                  value={effectiveWheelDogId || ''}
                  onChange={(e) => setWheelTargetDogId && setWheelTargetDogId(e.target.value)}
                  className="bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2.5 text-xs"
                >
                  {dogs.map((d) => (
                    <option key={d.id} value={d.id}>
                      Pour {d.username}
                    </option>
                  ))}
                </select>
              </div>

              {/* Composant visuel qui fait tourner la roue */}
              {activeWheel && PunishmentWheelSpinner && (
                <PunishmentWheelSpinner
                  wheel={activeWheel}
                  disabled={!effectiveWheelDogId}
                  buttonLabel="Lancer la roue (Déesse)"
                  onResult={handleGoddessWheelResult}
                />
              )}
            </section>
          )}

          {/* --- 2. PANNEAU ROUES : Gérer les roues et leurs segments --- */}
          {goddessPanel === 'manage' && (
            <section className="p-5 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="font-editorial font-bold text-xl">Gérer mes roues</h3>
                  {activeWheel && (
                    <p className="text-[11px] text-[#9e947f]">
                      Roue active : <span className="text-[#e7c86b]">{activeWheel.name}</span> •{' '}
                      {segments.length} segment(s)
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {activeWheel && !activeWheel.is_default && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!sb) return;
                        await sb
                          .from('punishment_wheels')
                          .update({ is_default: false })
                          .eq('goddess_id', goddessId);
                        await sb
                          .from('punishment_wheels')
                          .update({ is_default: true })
                          .eq('id', activeWheel.id);
                        safeToast('Définie par défaut !');
                        safeReload(activeWheel.id);
                      }}
                      className="text-xs px-3 py-1.5 rounded-lg bg-[#1c160a] border border-[#d4af37]/50 text-[#e7c86b] font-semibold"
                    >
                      Par défaut
                    </button>
                  )}

                  {activeWheel && !activeWheel.is_default && wheelList.length > 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!sb || typeof runSb !== 'function') return;
                        if (
                          typeof window !== 'undefined' &&
                          !window.confirm(`Supprimer la roue "${activeWheel.name}" ?`)
                        ) {
                          return;
                        }
                        const ok = await runSb(
                          sb.from('punishment_wheels').delete().eq('id', activeWheel.id),
                          'Roue supprimée.'
                        );
                        if (ok) {
                          if (typeof selectWheel === 'function') selectWheel('');
                          safeReload();
                        }
                      }}
                      className="text-xs px-3 py-1.5 rounded-lg bg-rose-950/70 border border-rose-800/60 text-rose-200 font-semibold flex items-center gap-1"
                    >
                      {TrashIcon ? <TrashIcon className="w-3.5 h-3.5" /> : null}
                      Supprimer
                    </button>
                  )}
                </div>
              </div>

              {/* Formulaire : créer une nouvelle roue */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!sb || !String(newWheelName || '').trim()) return;
                  const { data, error } = await sb
                    .from('punishment_wheels')
                    .insert({
                      goddess_id: goddessId,
                      name: String(newWheelName).trim(),
                      is_default: false,
                      segments: [
                        { id: 'a', label: 'Option 1', color: '#0d0d10' },
                        { id: 'b', label: 'Option 2', color: '#d4af37' },
                      ],
                    })
                    .select()
                    .single();
                  if (error) return safeToast('Erreur : ' + error.message);
                  if (typeof setNewWheelName === 'function') setNewWheelName('');
                  safeToast('Roue créée !');
                  safeReload(data && data.id);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  placeholder="Nouvelle roue..."
                  value={newWheelName}
                  onChange={(e) => setNewWheelName && setNewWheelName(e.target.value)}
                  className="flex-1 bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl gold-btn text-xs font-extrabold"
                >
                  Créer
                </button>
              </form>

              {/* Gestion des segments de la roue sélectionnée */}
              {activeWheel && (
                <div className="space-y-3 pt-3 border-t border-[#2c2518]">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!sb || typeof runSb !== 'function') return;
                      const label = String((newSegment && newSegment.label) || '').trim();
                      if (!label) return;
                      const updated = [
                        ...segments,
                        {
                          id: 's' + Date.now(),
                          label,
                          color: (newSegment && newSegment.color) || '#d4af37',
                        },
                      ];
                      await runSb(
                        sb
                          .from('punishment_wheels')
                          .update({ segments: updated })
                          .eq('id', activeWheel.id)
                      );
                      if (typeof setNewSegment === 'function') {
                        setNewSegment({ label: '', color: '#d4af37' });
                      }
                      safeReload(activeWheel.id);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      placeholder="Ajouter un segment..."
                      value={(newSegment && newSegment.label) || ''}
                      onChange={(e) =>
                        setNewSegment &&
                        setNewSegment((prev) => ({ ...(prev || {}), label: e.target.value }))
                      }
                      className="flex-1 bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl gold-btn text-xs font-extrabold"
                    >
                      +
                    </button>
                  </form>

                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                    {segments.map((seg) => (
                      <div
                        key={seg.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#070708] border border-[#2c2518] text-sm"
                      >
                        <span className="truncate pr-2">{seg.label}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!sb || typeof runSb !== 'function') return;
                            if (segments.length <= 2) {
                              return safeToast('Minimum 2 segments.');
                            }
                            await runSb(
                              sb
                                .from('punishment_wheels')
                                .update({
                                  segments: segments.filter((s) => s.id !== seg.id),
                                })
                                .eq('id', activeWheel.id)
                            );
                            safeReload(activeWheel.id);
                          }}
                          className="text-[#9e947f] hover:text-rose-400 shrink-0"
                        >
                          {TrashIcon ? <TrashIcon className="w-4 h-4" /> : 'Suppr.'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* --- 3. PANNEAU MODÈLES : Punitions prédéfinies --- */}
          {goddessPanel === 'presets' && (
            <section className="p-5 rounded-3xl bg-[#111114] border border-[#2c2518] space-y-3">
              <h3 className="font-editorial font-bold text-xl">Modèles de punitions</h3>
              <form onSubmit={handleAddPreset} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Ex: Tribut 20€, Silence 24h..."
                  value={newPresetLabel}
                  onChange={(e) => setNewPresetLabel && setNewPresetLabel(e.target.value)}
                  className="flex-1 bg-[#070708] border border-[#2c2518] rounded-xl px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl gold-btn text-xs font-extrabold"
                >
                  Ajouter
                </button>
              </form>

              {presets.length === 0 ? (
                <p className="text-xs text-[#9e947f]">Aucun modèle enregistré.</p>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                  {presets.map((pr) => (
                    <div
                      key={pr.id}
                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#070708] border border-[#2c2518] text-sm"
                    >
                      <span className="truncate pr-2">{pr.label}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!sb || typeof runSb !== 'function') return;
                          await runSb(sb.from('punishment_presets').delete().eq('id', pr.id));
                          safeReload();
                        }}
                        className="text-[#9e947f] hover:text-rose-400 shrink-0"
                      >
                        {TrashIcon ? <TrashIcon className="w-4 h-4" /> : 'Suppr.'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* --- 4. HISTORIQUE DES PUNITIONS (Déesse, toujours accessible) --- */}
          {renderHistory(
            pendingLogsCount > 0
              ? `Historique des punitions (${pendingLogsCount} à valider)`
              : 'Historique des punitions',
            logs.length,
            historyOpen && historyOpen.goddessPunishments,
            () => toggleHistory && toggleHistory('goddessPunishments'),
            'text-rose-300',
            <div className="space-y-2.5">
              {logs.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={logDogFilter}
                    onChange={(e) => setLogDogFilter(e.target.value)}
                    className="bg-[#111114] border border-[#2c2518] rounded-xl px-2.5 py-1.5 text-xs"
                  >
                    <option value="all">Tous les chiens</option>
                    {dogs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.username}
                      </option>
                    ))}
                  </select>
                  <select
                    value={logStatusFilter}
                    onChange={(e) => setLogStatusFilter(e.target.value)}
                    className="bg-[#111114] border border-[#2c2518] rounded-xl px-2.5 py-1.5 text-xs"
                  >
                    <option value="all">Tous statuts</option>
                    <option value="pending">À valider</option>
                    <option value="validated">Validées</option>
                  </select>
                </div>
              )}

              {filteredLogs.length === 0 ? (
                <p className="text-xs text-[#9e947f]">Aucune punition sur ce filtre.</p>
              ) : (
                filteredLogs.map((log) => {
                  const dog = dogs.find((u) => u.id === log.dog_id);
                  return (
                    <div
                      key={log.id}
                      className="p-3.5 rounded-2xl bg-[#070708] border border-[#2c2518] flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-rose-300 truncate">{log.result}</div>
                        <div className="text-[#9e947f] truncate">
                          {dog && dog.username} • {log.reason} • {log.date_label}
                        </div>
                      </div>
                      {log.status === 'validated' ? (
                        <span className="text-emerald-400 font-bold shrink-0">Validée</span>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!sb || typeof runSb !== 'function') return;
                            const ok = await runSb(
                              sb
                                .from('punishment_logs')
                                .update({ status: 'validated' })
                                .eq('id', log.id),
                              'Punition validée !'
                            );
                            if (!ok) return;
                            safeNotify(
                              log.dog_id,
                              `Punition "${log.result}" validée par la Déesse.`,
                              'punishment',
                              `pun-val-${log.id}`
                            );
                            safeReload();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 font-bold shrink-0"
                        >
                          Valider
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      );
    }

    // =========================================================
    // VUE CHIEN
    // =========================================================
    return (
      <div className="space-y-6">
        <section className="space-y-3">
          {renderHeader(
            ShieldIcon,
            'text-rose-400',
            'Punitions sur votre profil',
            logs.length
          )}
          <p className="text-xs text-[#9e947f]">
            La roue est lancée uniquement par la Déesse. Vos punitions attribuées
            apparaissent ici.
          </p>

          {logs.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#9e947f] bg-[#111114] rounded-2xl border border-[#2c2518]">
              Aucune punition enregistrée.
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="p-4 rounded-2xl bg-[#111114] border border-[#2c2518] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-rose-300">{log.result}</div>
                    <div className="text-xs text-[#9e947f] mt-0.5">
                      {log.reason} • {log.date_label}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] px-2.5 py-1 rounded-full font-semibold shrink-0 ${
                      log.status === 'validated'
                        ? 'bg-emerald-950/70 text-emerald-300'
                        : log.status === 'dog_done'
                        ? 'bg-[#1f190c] text-[#e7c86b]'
                        : 'bg-rose-950/70 text-rose-200'
                    }`}
                  >
                    {log.status === 'validated'
                      ? 'Validée'
                      : log.status === 'dog_done'
                      ? 'Attente Déesse'
                      : 'En cours'}
                  </span>
                </div>

                {log.status !== 'validated' && log.status !== 'dog_done' && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!sb || typeof runSb !== 'function') return;
                      const ok = await runSb(
                        sb
                          .from('punishment_logs')
                          .update({ status: 'dog_done' })
                          .eq('id', log.id),
                        'Punition déclarée effectuée.'
                      );
                      if (!ok) return;
                      safeNotify(
                        goddessId,
                        `${
                          currentUser && currentUser.username ? currentUser.username : 'Un chien'
                        } a déclaré avoir effectué la punition "${log.result}".`,
                        'punishment',
                        `pun-done-${log.id}`
                      );
                      safeReload();
                    }}
                    className="w-full py-2.5 rounded-xl gold-btn text-xs font-extrabold"
                  >
                    Marquer comme effectuée
                  </button>
                )}
              </div>
            ))
          )}
        </section>
      </div>
    );
  }

  // Exposition globale pour index.html
  window.WheelSection = WheelSection;
})();
