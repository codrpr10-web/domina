// Helper RPC Supabase avec gestion offline et timeout extrait de index.html
(() => {
  const callRpcFastWithClient = async (sbClient, fnName, payload, timeoutMs = 3500) => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { data: null, error: new Error('offline'), queuedFast: true };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const req = sbClient.rpc(fnName, payload);
      if (typeof req.abortSignal === 'function') req.abortSignal(controller.signal);
      return await Promise.race([
        req,
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
      ]);
    } catch (err) {
      return { data: null, error: err };
    } finally {
      clearTimeout(timer);
    }
  };

  window.callRpcFastWithClient = callRpcFastWithClient;
})();
