const fs = require('fs');
const path = require('path');
const os = require('os');
const { DEFAULT_WIDGETS } = require('./widget-registry');

const REPLACEABLE_ARRAYS = ['stocks', 'notes', 'stickers', 'shortcuts', 'countdowns', 'profiles'];

function getConfigDir() {
  if (process.env.ADWAITA_WIDGETS_CONFIG_DIR) {
    return process.env.ADWAITA_WIDGETS_CONFIG_DIR;
  }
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
  autoGameMode: true, // Auto-pause widgets & stickers while a game is running
  snapToGrid: true,   // Magnetic 8px grid & edge alignment in Edit Mode
  modules: {
    widgets: true,
    stickers: true
  },
  city: 'Paris',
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
  countdowns: [
    { id: 'cd1', label: 'Soutenance / Rendu EPITA', date: '2027-01-15', color: '#33ccff' },
    { id: 'cd2', label: "Vacances d'hiver",         date: '2027-02-20', color: '#cba6f7' }
  ],
  profiles: [],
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
    },
    media: {
      coverStyle: 'vinyl',    // 'vinyl' | 'sleeve' | 'square' | 'none'
      spinCover: true,        // Fait tourner la pochette / le vinyle en lecture
      showTitle: true,        // Nom de la musique
      showArtist: true,       // Nom de l'artiste
      showAlbum: true,        // Nom de l'album
      showProgress: true,     // Barre de progression + chrono réel
      showEqualizer: true,    // Égaliseur audio animé
      showControls: true,     // Contrôles Précédent / Play / Suivant
      showSource: true,       // Badge Spotify / YouTube / etc.
      showAmbientBg: true     // Fond ambiant flouté aux couleurs de l'album
    },
    vinyl: {
      spin: true,             // Rotation du disque vinyle
      spinSpeed: 'normal',    // 'slow' | 'normal' | 'fast'
      showTonearm: true,      // Bras de platine qui se pose en lecture
      showProgressRing: true, // Anneau circulaire de progression autour du disque
      showTitle: true,        // Nom de la musique sous le disque
      showArtist: true,       // Nom de l'artiste
      showAlbum: false,       // Nom de l'album (optionnel)
      showControls: true,     // Mini contrôles Précédent / Play / Suivant
      frameless: false        // Mode flottant transparent sans carte
    }
  },
  widgets: structuredClone(DEFAULT_WIDGETS),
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

// Shared patch applier (used by BOTH Electron main.js & Web server.js — zero drift!)
function applyConfigPatch(current, patch) {
  const merged = deepMerge(current, patch || {});
  if (patch && typeof patch === 'object') {
    for (const key of REPLACEABLE_ARRAYS) {
      if (Array.isArray(patch[key])) {
        merged[key] = patch[key];
      }
    }
  }
  return merged;
}

function loadConfig(configPath = CONFIG_PATH) {
  try {
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, '');
      const parsed = JSON.parse(raw);
      return applyConfigPatch(structuredClone(DEFAULT_CONFIG), parsed);
    }
  } catch (err) {
    console.error('[config] Failed to read config, using defaults:', err.message);
  }
  return structuredClone(DEFAULT_CONFIG);
}

// Atomic write (tmp + rename) so sudden shutdowns or crashes can NEVER corrupt config.json
function saveConfig(config, configPath = CONFIG_PATH) {
  try {
    const dir = path.dirname(configPath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${configPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(config, null, 2), 'utf8');
    fs.renameSync(tmpPath, configPath);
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
  REPLACEABLE_ARRAYS,
  loadConfig,
  saveConfig,
  ensureStickersDir,
  deepMerge,
  applyConfigPatch
};
