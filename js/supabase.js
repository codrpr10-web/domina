(() => {
  const cfg = window.REGENCE_CONFIG || {};
  const supabaseUrl = cfg.SUPABASE_URL || '';
  const supabaseKey = cfg.SUPABASE_KEY || '';

  const isConfigured = Boolean(
    supabaseUrl &&
    supabaseKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('COLLEZ_VOTRE')
  );

  const sb =
    isConfigured && window.supabase
      ? window.supabase.createClient(supabaseUrl, supabaseKey)
      : null;

  window.isConfigured = isConfigured;
  window.sb = sb;
})();
