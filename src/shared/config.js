const fs = require('fs');
const path = require('path');
const os = require('os');

function getConfigDir() {
  const platform = process.platform;
  if (platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'adwaita-widgets');
  }
  if (platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'adwaita-widgets');
  }
  const xdg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(xdg, 'adwaita-widgets');
}

const CONFIG_DIR = getConfigDir();
const CONFIG_PATH = path.join(CONFIG_DIR, 'config.json');

const DEFAULT_CONFIG = {
  theme: 'dark', // 'dark' | 'light'
  locked: true,  // Verrouille par defaut : deplacement uniquement en Mode modification
  gameMode: false,
  opacity: 0.92,
  city: 'Paris',
  stocks: ['NVDA', 'AAPL', 'MSFT', '^GSPC', '^FCHI', 'BTC-USD'],
  notes: [
    { id: 'n1', text: 'Bienvenue sur Hypr / Adwaita Widgets', done: true },
    { id: 'n2', text: 'Ajouter mes actions favorites', done: false }
  ],
  widgets: {
    clock:  { enabled: true,  x: 22,   y: 44,  width: 332, height: 214 },
    system: { enabled: true,  x: 22,   y: 268, width: 332, height: 204 },
    stocks: { enabled: true,  x: 22,   y: 482, width: 332, height: 422 },
    notes:  { enabled: false, x: 1180, y: 44,  width: 332, height: 290 }
  }
};

function deepMerge(target, source) {
  const result = { ...target };
  if (!source || typeof source !== 'object') return result;
  for (const key of Object.keys(source)) {
    const val = source[key];
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      target[key] &&
      typeof target[key] === 'object' &&
      !Array.isArray(target[key])
    ) {
      result[key] = deepMerge(target[key], val);
    } else if (val !== undefined) {
      result[key] = val;
    }
  }
  return result;
}

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      return deepMerge(DEFAULT_CONFIG, parsed);
    }
  } catch (err) {
    console.error('[config] Failed to read config, using defaults:', err.message);
  }
  return structuredClone(DEFAULT_CONFIG);
}

function saveConfig(config) {
  try {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('[config] Failed to save config:', err.message);
    return false;
  }
}

module.exports = {
  CONFIG_PATH,
  DEFAULT_CONFIG,
  loadConfig,
  saveConfig,
  deepMerge
};
