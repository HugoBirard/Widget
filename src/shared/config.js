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
const STICKERS_DIR = path.join(CONFIG_DIR, 'stickers');

const DEFAULT_CONFIG = {
  theme: 'dark', // 'dark' | 'light'
  locked: true,  // Locked by default: movable only in Edit Mode
  gameMode: false,
  city: 'Paris',
  stocks: ['NVDA', 'AAPL', 'MSFT', '^GSPC', '^FCHI', 'BTC-USD'],
  notes: [
    { id: 'n1', text: 'Bienvenue sur Hypr / Adwaita Widgets', done: true },
    { id: 'n2', text: 'Personnaliser via le Studio', done: false }
  ],
  appearance: {
    style: 'hyprland', // 'hyprland' | 'adwaita' | 'glass' | 'cyber' | 'minimal'
    shape: 'rounded',  // 'rounded' | 'pill' | 'sharp' | 'cut'
    accent: '#33ccff',
    bgOpacity: 0.90
  },
  display: {
    clock: {
      format24h: true,
      showSeconds: true,
      showDate: true,
      showWeather: true
    },
    stocks: {
      showSparkline: true,
      showName: true,
      compact: false
    },
    system: {
      showOs: true,
      showCpu: true,
      showRam: true,
      showFooter: true
    }
  },
  widgets: {
    clock:  { enabled: true,  x: 22,   y: 44,  width: 332, height: 214 },
    system: { enabled: true,  x: 22,   y: 266, width: 332, height: 220 },
    stocks: { enabled: true,  x: 22,   y: 494, width: 332, height: 422 },
    notes:  { enabled: false, x: 1180, y: 44,  width: 332, height: 290 }
  },
  stickers: [
    {
      id: 'stk-orbit',
      name: 'Anneaux Orbitaux',
      kind: 'builtin',
      value: 'orbit',
      anim: 'spin',
      opacity: 0.9,
      rotation: 0,
      color: '#33ccff',
      enabled: true,
      x: 1368,
      y: 54,
      width: 128,
      height: 128
    }
  ]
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
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8').replace(/^\uFEFF/, '');
      const parsed = JSON.parse(raw);
      const merged = deepMerge(DEFAULT_CONFIG, parsed);
      if (Array.isArray(parsed.stickers)) merged.stickers = parsed.stickers;
      if (Array.isArray(parsed.stocks)) merged.stocks = parsed.stocks;
      if (Array.isArray(parsed.notes)) merged.notes = parsed.notes;
      return merged;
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

function ensureStickersDir() {
  fs.mkdirSync(STICKERS_DIR, { recursive: true });
  return STICKERS_DIR;
}

module.exports = {
  CONFIG_DIR,
  CONFIG_PATH,
  STICKERS_DIR,
  DEFAULT_CONFIG,
  loadConfig,
  saveConfig,
  ensureStickersDir,
  deepMerge
};
