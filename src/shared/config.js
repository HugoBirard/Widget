const fs = require('fs');
const path = require('path');
const os = require('os');
const { DEFAULT_WIDGETS } = require('./widget-registry');

const REPLACEABLE_ARRAYS = ['stocks', 'notes', 'stickers', 'stickerGroups', 'shortcuts', 'countdowns', 'profiles', 'favoriteCatalog', 'recentStickerSearches'];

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
  activeStickerGroup: 0,
  stickerGroups: [
    { id: 'grp-1', name: 'Groupe 1', stickers: [] },
    { id: 'grp-2', name: 'Groupe 2', stickers: [] },
    { id: 'grp-3', name: 'Groupe 3', stickers: [] }
  ],
  favoriteCatalog: [],
  recentStickerSearches: [],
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
      layout: 'vinyl',        // 'vinyl' (Platine & Vinyle) | 'player' (Lecteur compact)
      coverStyle: 'vinyl',    // (mode player) 'vinyl' | 'sleeve' | 'square' | 'none'
      spinCover: true,        // Faire tourner la pochette / le vinyle en lecture
      spinSpeed: 'normal',    // 'slow' | 'normal' | 'fast'
      showTonearm: true,      // (mode vinyl) Bras de platine qui se pose en lecture
      showProgressRing: true, // (mode vinyl) Anneau circulaire de progression
      showTitle: true,        // Nom de la musique
      showArtist: true,       // Nom de l'artiste
      showAlbum: false,       // Nom de l'album
      showProgress: true,     // (mode player) Barre de progression + chrono réel
      showEqualizer: true,    // (mode player) Égaliseur audio animé
      showControls: true,     // Contrôles Précédent / Play / Suivant
      showSource: true,       // Badge Spotify / YouTube / etc.
      showAmbientBg: true     // Fond ambiant flouté aux couleurs de l'album
    },
    agents: {
      showStatusBadge: true,  // Badge En cours / Attente / Erreur / Inactif
      showFocus: true,        // Focus actuel & dernière action
      showSteps: true,        // Checklist & barre de progression
      showSubagents: true,    // Hiérarchie des sous-agents
      showActivityLog: true,  // Journal d'activité dépliable au clic
      showThinking: true,     // Résumés de réflexion dans le journal
      showModel: true,        // Modèle IA utilisé
      showTokens: true,       // Compteur de tokens
      showTimer: true,        // Chronomètre / temps écoulé
      compact: false,         // Cartes condensées
      filterMode: 'active_recent', // 'running_only' | 'active_recent' | 'all'
      recentHours: 24,
      maxAgents: 10,
      activityLogLimit: 6,
      sortBy: 'status_recent',     // 'status_recent' | 'recent' | 'tokens'
      refreshSec: 3                // 1 | 2 | 3 | 5
    },
    recap: {
      openedEffect: 'calm',        // 'calm' (Halo émeraude) | 'stamp' (Tampon LU) | 'dim' (Discret estompé)
      showExcerpt: true,           // Aperçu du résumé de la semaine
      showOpenedTime: true,        // Heure/date de dernière lecture
      showArchiveCount: true,      // Nombre de rapports archivés
      compact: false               // Version condensée
    }
  },
  recapState: {
    opened: {}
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

const FORBIDDEN_MERGE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function deepMerge(target, source) {
  const result = { ...target };
  if (!source || typeof source !== 'object') return result;
  for (const key of Object.keys(source)) {
    if (FORBIDDEN_MERGE_KEYS.has(key)) continue;
    const val = source[key];
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      Object.prototype.hasOwnProperty.call(target, key) &&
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

function ensureStickerGroups(cfg) {
  if (!cfg || typeof cfg !== 'object') return cfg;
  const defaults = [
    { id: 'grp-1', name: 'Groupe 1', stickers: [] },
    { id: 'grp-2', name: 'Groupe 2', stickers: [] },
    { id: 'grp-3', name: 'Groupe 3', stickers: [] }
  ];
  const hadGroups = Array.isArray(cfg.stickerGroups) && cfg.stickerGroups.length > 0;
  const normalized = defaults.map((def, i) => {
    const existing = hadGroups ? cfg.stickerGroups[i] : null;
    return {
      id: existing?.id || def.id,
      name: String(existing?.name || def.name).trim().slice(0, 28) || def.name,
      stickers: Array.isArray(existing?.stickers) ? existing.stickers : []
    };
  });
  let active = Number.isInteger(cfg.activeStickerGroup) ? cfg.activeStickerGroup : 0;
  if (active < 0 || active > 2) active = 0;
  // Migration douce : synchronise les stickers actuels dans le groupe actif s'il était vide à la première ouverture
  if (!hadGroups && Array.isArray(cfg.stickers) && cfg.stickers.length > 0) {
    normalized[active].stickers = structuredClone(cfg.stickers);
  }
  cfg.stickerGroups = normalized;
  cfg.activeStickerGroup = active;
  return cfg;
}

function loadConfig(configPath = CONFIG_PATH) {
  try {
    if (fs.existsSync(configPath)) {
      const raw = fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, '');
      const parsed = JSON.parse(raw);
      return ensureStickerGroups(applyConfigPatch(structuredClone(DEFAULT_CONFIG), parsed));
    }
  } catch (err) {
    console.error('[config] Failed to read config, using defaults:', err.message);
  }
  return ensureStickerGroups(structuredClone(DEFAULT_CONFIG));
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
  ensureStickerGroups,
  deepMerge,
  applyConfigPatch
};
