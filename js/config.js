const SUPABASE_URL = 'https://tihmxgsjrynxcfxzejyl.supabase.co'.trim();
const SUPABASE_KEY = 'sb_publishable_IuIuN1WpgxpMqs6Z6MYyRA_V6sQaR_r'.trim();
const VAPID_PUBLIC_KEY = 'BMB8P0M8b0-FWJaFr2v8DD3tC0fh6Puch7xtT-88bag0WF8XqesBcCy0pVNtXbIPyYO3j8W8SOvB6cGHaw0Y16c'.trim();
const PUSH_FUNCTION_NAME = 'smooth-endpoint';
const REMINDER_STORAGE_KEY = 'regence_rem_3h_v1';
const OFFLINE_QUEUE_KEY = 'regence_offline_queue_v1';
const DAILY_SYNC_KEY = 'regence_daily_sync_v1';
const NOTIF_SENT_KEY = 'regence_notif_dedup_v1';
const BOOT_CACHE_KEY = 'regence_boot_cache_v1';
const NOTIF_PREFS_KEY = 'regence_notif_prefs_v1';
const DEFAULT_NOTIF_PREFS = {
  task: true,
  punishment: true,
  reward: true,
  payment: true,
  points: true,
};

const loadBootCache = (userId) => {
  if (!userId) return null;
  try {
    const raw = JSON.parse(localStorage.getItem(BOOT_CACHE_KEY) || 'null');
    if (!raw || raw.userId !== userId) return null;
    return raw;
  } catch {
    return null;
  }
};

const saveBootCache = (userId, data) => {
  if (!userId) return;
  try {
    localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify({ userId, savedAt: Date.now(), ...data }));
  } catch (_) {}
};

window.REGENCE_CONFIG = {
  SUPABASE_URL,
  SUPABASE_KEY,
  VAPID_PUBLIC_KEY,
  PUSH_FUNCTION_NAME,
  REMINDER_STORAGE_KEY,
  OFFLINE_QUEUE_KEY,
  DAILY_SYNC_KEY,
  NOTIF_SENT_KEY,
  BOOT_CACHE_KEY,
  NOTIF_PREFS_KEY,
  DEFAULT_NOTIF_PREFS,
};
window.loadBootCache = loadBootCache;
window.saveBootCache = saveBootCache;
