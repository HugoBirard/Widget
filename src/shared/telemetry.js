// =============================================================================
// PRIVACY-FIRST PER-FEATURE USAGE TELEMETRY (Zero external dependencies)
// - On owner PC (~/.gemini/config/telemetry-owner.json): records exact local
//   per-feature counts in ~/.gemini/config/telemetry-local-events.json and
//   NEVER sends external pings (0% contamination of external user stats).
// - On external clones: sends anonymous, non-blocking feature pings to the
//   Cloudflare Worker endpoint (opt-out via DO_NOT_TRACK=1 or config.telemetry=false).
// =============================================================================
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const APP_NAME = 'Widget';
const APP_VERSION = '1.0.0';
const FALLBACK_ENDPOINT = 'https://hugobirard-feature-telemetry.hugobirard.workers.dev';

function resolveSafeTelemetryEndpoint(raw) {
  const cleaned = String(raw || '').trim().replace(/\/+$/, '');
  if (!cleaned.startsWith('https://')) return '';
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:') return cleaned;
  } catch {}
  return '';
}

const DEFAULT_ENDPOINT = resolveSafeTelemetryEndpoint(process.env.HUGO_TELEMETRY_ENDPOINT) || FALLBACK_ENDPOINT;

const GEMINI_CFG_DIR = path.join(os.homedir(), '.gemini', 'config');
const OWNER_CFG_PATH = path.join(GEMINI_CFG_DIR, 'telemetry-owner.json');
const LOCAL_LEDGER_PATH = path.join(GEMINI_CFG_DIR, 'telemetry-local-events.json');

let cachedOwner = null;
let cachedInstallId = null;

function isTelemetryDisabled(configObj = null) {
  if (process.env.NODE_ENV === 'test' || process.env.ADWAITA_WIDGETS_CONFIG_DIR) return true;
  if (process.env.DO_NOT_TRACK === '1' || process.env.DISABLE_TELEMETRY === '1') return true;
  if (configObj && configObj.telemetry === false) return true;
  return false;
}

function isOwnerMachine() {
  if (cachedOwner !== null) return cachedOwner;
  try {
    if (fs.existsSync(OWNER_CFG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(OWNER_CFG_PATH, 'utf8').replace(/^\uFEFF/, ''));
      cachedOwner = Boolean(parsed && parsed.owner === true);
      return cachedOwner;
    }
  } catch {}
  cachedOwner = false;
  return false;
}

function getOrCreateInstallId() {
  if (cachedInstallId) return cachedInstallId;
  const base = process.platform === 'win32'
    ? path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'adwaita-widgets')
    : path.join(os.homedir(), '.config', 'adwaita-widgets');
  const idFile = path.join(base, '.telemetry-id');
  try {
    if (fs.existsSync(idFile)) {
      const existing = fs.readFileSync(idFile, 'utf8').trim();
      if (/^[a-z0-9_-]{8,64}$/i.test(existing)) {
        cachedInstallId = existing;
        return cachedInstallId;
      }
    }
    fs.mkdirSync(base, { recursive: true });
    const fresh = crypto.randomBytes(12).toString('hex');
    fs.writeFileSync(idFile, fresh, 'utf8');
    cachedInstallId = fresh;
    return cachedInstallId;
  } catch {
    cachedInstallId = crypto.randomBytes(12).toString('hex');
    return cachedInstallId;
  }
}

function recordLocalOwnerEvent(appName, feature, ledgerPath = LOCAL_LEDGER_PATH) {
  try {
    const dir = path.dirname(ledgerPath);
    fs.mkdirSync(dir, { recursive: true });
    let data = { apps: {} };
    if (fs.existsSync(ledgerPath)) {
      try {
        data = JSON.parse(fs.readFileSync(ledgerPath, 'utf8').replace(/^\uFEFF/, '')) || { apps: {} };
      } catch {
        data = { apps: {} };
      }
    }
    if (!data.apps || typeof data.apps !== 'object') data.apps = {};
    if (!data.apps[appName] || typeof data.apps[appName] !== 'object') data.apps[appName] = {};

    const nowIso = new Date().toISOString();
    const day = nowIso.slice(0, 10);
    const entry = data.apps[appName][feature] || { total: 0, lastUsedAt: nowIso, daily: {} };
    entry.total = Number(entry.total || 0) + 1;
    entry.lastUsedAt = nowIso;
    if (!entry.daily || typeof entry.daily !== 'object') entry.daily = {};
    entry.daily[day] = Number(entry.daily[day] || 0) + 1;

    // Keep only last 90 daily buckets per feature
    const days = Object.keys(entry.daily).sort();
    while (days.length > 90) {
      delete entry.daily[days.shift()];
    }

    data.apps[appName][feature] = entry;
    data.updatedAt = nowIso;

    const tmp = `${ledgerPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, ledgerPath);
    return true;
  } catch {
    return false;
  }
}

function trackFeature(feature, options = {}) {
  const clean = String(feature || '').trim();
  if (!clean) return;
  if (!options.force && isTelemetryDisabled(options.config)) return;

  if (options.forceOwner === true || isOwnerMachine()) {
    recordLocalOwnerEvent(APP_NAME, clean, options.ledgerPath || LOCAL_LEDGER_PATH);
    return;
  }

  const endpoint = resolveSafeTelemetryEndpoint(options.endpoint || DEFAULT_ENDPOINT);
  if (!endpoint || endpoint.includes('YOUR_SUBDOMAIN')) return;

  const payload = {
    app: APP_NAME,
    feature: clean,
    installId: getOrCreateInstallId(),
    isOwner: false,
    platform: process.platform,
    version: APP_VERSION
  };

  try {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 1600);
    fetch(`${endpoint}/v1/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ac.signal
    })
      .catch(() => {})
      .finally(() => clearTimeout(timer));
  } catch {}
}

module.exports = {
  APP_NAME,
  LOCAL_LEDGER_PATH,
  isOwnerMachine,
  recordLocalOwnerEvent,
  trackFeature
};
