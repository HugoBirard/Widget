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
  autoGameMode: true, // Auto-pause widgets & stickers while a game is running (Valorant, Steam, etc.)
  snapToGrid: true,   // Magnetic 8px grid & edge alignment in Edit Mode
  modules: {
    widgets: true,   // Module Widgets (9 widgets bureau)
    stickers: true   // Module Stickers décoratifs (30 SVG + GIF/images + texte néon)
  },
  city: 'Paris',
  countdowns: [
    { id: 'cd1', label: 'Soutenance / Rendu EPITA', date: '2027-01-15', color: '#33ccff' },
    { id: 'cd2', label: 'Vacances d\'hiver',         date: '2027-02-20', color: '#cba6f7' }
  ],
  profiles: [],
  stocks: ['NVDA', 'AAPL', 'MSFT', '^GSPC', '^FCHI', 'BTC-USD'],
  notes: [
    { id: 'n1', text: 'Bienvenue sur Hypr / Adwaita Widgets', done: true },
    { id: 'n2', text: 'Personnaliser via le Studio', done: false }
  ],
  shortcuts: [
    { id: 'sc1', label: 'GitHub',   url: 'https://github.com',        color: '#cba6f7' },
    { id: 'sc2', label: 'YouTube',  url: 'https://youtube.com',       color: '#ff4655' },
    { id: 'sc3', label: 'ChatGPT',  url: 'https://chatgpt.com',       color: '#00ff99' },
    { id: 'sc4', label: 'Twitch',   url: 'https://twitch.tv',         color: '#9146ff' },
    { id: 'sc5', label: 'Spotify',  url: 'https://open.spotify.com',  color: '#1db954' },
    { id: 'sc6', label: 'Gmail',    url: 'https://mail.google.com',   color: '#33ccff' }
  ],
  dailyGoal: {
    text: 'Rester focus et avancer sur mes projets',
    done: false
  },
  appearance: {
    style: 'hyprland',    // 'hyprland' | 'arcane' | 'tokyo' | 'adwaita' | 'glass' | 'cyber' | 'minimal'
    shape: 'rounded',     // 'rounded' | 'pill' | 'sharp' | 'cut'
    fontScale: 'normal',  // 'compact' | 'normal' | 'large'
    borderMode: 'normal', // 'none' | 'thin' | 'normal' | 'glow'
    accent: '#33ccff',
    bgOpacity: 0.90
  },
  display: {
    clock: {
      format24h: true,
      showSeconds: true,
      showDate: true,
      showWeather: true,
      showForecast: false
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
    },
    launcher: {
      cols: 3
    },
    quote: {
      showGoal: true,
      showQuote: true
    }
  },
  widgets: {
    clock:    { enabled: true,  x: 22,   y: 44,  width: 332, height: 214 },
    system:   { enabled: true,  x: 22,   y: 266, width: 332, height: 220 },
    stocks:   { enabled: true,  x: 22,   y: 494, width: 332, height: 422 },
    notes:    { enabled: false, x: 1180, y: 44,  width: 332, height: 290 },
    pomodoro: { enabled: false, x: 820,  y: 44,  width: 310, height: 245 },
    launcher:  { enabled: false, x: 820,  y: 300, width: 332, height: 205 },
    quote:     { enabled: false, x: 820,  y: 516, width: 340, height: 190 },
    media:     { enabled: false, x: 370,  y: 266, width: 332, height: 168 },
    countdown: { enabled: false, x: 370,  y: 448, width: 332, height: 190 }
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
      if (Array.isArray(parsed.shortcuts)) merged.shortcuts = parsed.shortcuts;
      if (Array.isArray(parsed.countdowns)) merged.countdowns = parsed.countdowns;
      if (Array.isArray(parsed.profiles)) merged.profiles = parsed.profiles;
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
