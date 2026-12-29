const { SUPABASE_URL, SUPABASE_KEY } = window.REGENCE_CONFIG || {};

const isConfigured = Boolean(
  SUPABASE_URL &&
  SUPABASE_KEY &&
  SUPABASE_URL.startsWith('http') &&
  !SUPABASE_URL.includes('COLLEZ_VOTRE')
);

const sb = isConfigured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

window.isConfigured = isConfigured;
window.sb = sb;
