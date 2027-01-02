// Utilitaires de gestion des preuves photo extraits de index.html
(() => {
  const isProofUsedElsewhere = (proofPath, excludeId, kind, allTasks, allRandom) => {
    if (!proofPath) return false;
    const inTasks = (allTasks || []).some(
      (t) => !(kind === 'task' && t.id === excludeId) && t.proof_path === proofPath
    );
    if (inTasks) return true;
    const inRandom = (allRandom || []).some(
      (r) => !(kind === 'random' && r.id === excludeId) && r.proof_url === proofPath
    );
    return inRandom;
  };

  const removeProofIfUnused = async (sbClient, proofPath, excludeId, kind, allTasks, allRandom) => {
    if (!sbClient || !proofPath || String(proofPath).startsWith('http')) return;
    if (isProofUsedElsewhere(proofPath, excludeId, kind, allTasks, allRandom)) return;
    await sbClient.storage.from('proofs').remove([proofPath]).catch(() => {});
  };

  window.isProofUsedElsewhere = isProofUsedElsewhere;
  window.removeProofIfUnused = removeProofIfUnused;
})();
