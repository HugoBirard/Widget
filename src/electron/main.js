const path = require('path');
const fs = require('fs');
const os = require('os');
const { fileURLToPath } = require('url');
const { spawn } = require('child_process');
const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, screen, globalShortcut, shell, session, powerMonitor } = require('electron');

const POWERSHELL_EXE = path.join(
  process.env.SystemRoot || 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe'
);
const RENDERER_HTML_PATH = path.resolve(__dirname, '..', 'renderer', 'index.html');
const ALLOWED_TRIGGER_TABS = new Set(['style', 'display', 'stickers', 'settings', 'catalog']);
const SAFE_AGENT_OPT_KEYS = ['filterMode', 'recentHours', 'maxAgents', 'activityLogLimit', 'sortBy', 'showSubagents', 'showThinking'];

function pickSafeAgentOptions(disp, opts) {
  const out = {};
  for (const key of SAFE_AGENT_OPT_KEYS) {
    if (opts && Object.prototype.hasOwnProperty.call(opts, key) && opts[key] !== undefined) {
      out[key] = opts[key];
    } else if (disp && Object.prototype.hasOwnProperty.call(disp, key) && disp[key] !== undefined) {
      out[key] = disp[key];
    }
  }
  return out;
}

function readTriggerFileSafe(filePath, maxBytes = 256) {
  let fd = null;
  try {
    const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0);
    fd = fs.openSync(filePath, flags);
    const st = fs.fstatSync(fd);
    if (!st.isFile() || st.size > maxBytes) return null;
    const lst = fs.lstatSync(filePath);
    if (lst.isSymbolicLink() || !lst.isFile()) return null;
    const buf = Buffer.alloc(st.size);
    let offset = 0;
    while (offset < st.size) {
      const bytesRead = fs.readSync(fd, buf, offset, st.size - offset, offset);
      if (bytesRead <= 0) break;
      offset += bytesRead;
    }
    return buf.subarray(0, offset).toString('utf8');
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
  }
}

function assertTrustedSender(event) {
  const senderUrl = String(event?.senderFrame?.url || event?.sender?.getURL?.() || '');
  let parsed;
  try {
    parsed = new URL(senderUrl);
  } catch {
    throw new Error('Untrusted IPC sender');
  }
  if (parsed.protocol !== 'file:') {
    throw new Error('Untrusted IPC sender protocol');
  }
  let resolvedPath = '';
  try {
    resolvedPath = path.resolve(fileURLToPath(parsed));
  } catch {
    throw new Error('Untrusted IPC sender path');
  }
  if (resolvedPath.toLowerCase() !== RENDERER_HTML_PATH.toLowerCase()) {
    throw new Error('Untrusted IPC sender path');
  }
  if (event?.senderFrame && event?.sender?.mainFrame && event.senderFrame !== event.sender.mainFrame) {
    throw new Error('Untrusted IPC subframe sender');
  }
}

function isRegularFile(filePath) {
  try {
    const st = fs.lstatSync(filePath);
    return st.isFile() && !st.isSymbolicLink();
  } catch {
    return false;
  }
}
const { loadConfig, saveConfig, ensureStickersDir, STICKERS_DIR, DEFAULT_CONFIG, applyConfigPatch } = require('../shared/config');
const { BUILTIN_PROFILES } = require('../shared/widget-registry');
const stickerBomb = require('../shared/sticker-bomb');
const { getQuotes } = require('../shared/finance');
const { getWeather } = require('../shared/weather');
const { getSystemStats } = require('../shared/system');
const { getAgentsSnapshot, resolveAgentFolder } = require('../shared/agents');
const { getRecapsDir, getRecapSnapshot, getRecapDocument, resolveRecapFile, markRecapOpened, setRecapReadState } = require('../shared/recaps');
const { trackFeature } = require('../shared/telemetry');
const { getMediaStatus, controlMedia, shutdownMediaWorker } = require('../shared/media');
const { WIDGET_META, createWidgetsModule } = require('../modules/widgets');
const { createStickersModule } = require('../modules/stickers');
const { createVisuelModule } = require('../modules/visuel');
const { createAutoGameModeWatcher } = require('../modules/gamemode');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const flag = (argv || []).find((a) => String(a).startsWith('--open-studio'));
    const recapFlag = (argv || []).find((a) => String(a).startsWith('--open-recap'));
    if (recapFlag) {
      const file = recapFlag.includes('=') ? recapFlag.split('=')[1] : '';
      openRecapReaderWindow(file || null);
    } else if (flag) {
      const tab = flag.includes('=') ? flag.split('=')[1] : 'stickers';
      openStudioWindow(tab || 'stickers');
    } else if (studioWin && !studioWin.isDestroyed()) {
      bringStudioToFront();
    }
  });
}

let config = loadConfig();
if (!config.modules) {
  config.modules = { widgets: true, stickers: true };
}
let peekMode = false;
let autoDetectedGame = null;
let systemPaused = false;
let mediaPlaying = false;
let tray = null;
let pinHelper = null;
let pinHelperReady = false;
let pinReadyResolvers = [];
let studioWin = null;
let recapWin = null;
let isRefreshingSurface = false;
let surfaceRefreshTimer = null;
let triggerFsWatcher = null;
let triggerFallbackTimer = null;
let triggerDebounceTimer = null;

const PEEK_SHORTCUT = 'Alt+W';
const STUDIO_SHORTCUT = 'Alt+S';

// =============================================================================
// WINDOWS 11 DESKTOP ANCHOR ENGINE (Progman + Virtual Desktop Kernel Watcher)
// =============================================================================
function startPinHelper() {
  if (process.platform !== 'win32' || pinHelper) return;
  const scriptPath = path.join(__dirname, 'win-desktop-pin.ps1');
  if (!fs.existsSync(scriptPath)) return;
  pinHelperReady = false;
  pinHelper = spawn(
    POWERSHELL_EXE,
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', scriptPath],
    { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true }
  );
  if (pinHelper.stdout) {
    pinHelper.stdout.on('data', (chunk) => {
      if (!pinHelperReady && String(chunk).includes('READY')) {
        pinHelperReady = true;
        const list = pinReadyResolvers.splice(0);
        for (const fn of list) fn();
      }
    });
  }
  pinHelper.on('exit', () => {
    pinHelper = null;
    pinHelperReady = false;
  });
}

function waitForPinHelper(timeoutMs = 1800) {
  if (process.platform !== 'win32' || pinHelperReady) return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    pinReadyResolvers.push(finish);
    setTimeout(finish, timeoutMs);
  });
}

function getNativeHwndInt(win) {
  try {
    const buf = win.getNativeWindowHandle();
    if (!buf || buf.length < 4) return null;
    if (buf.length >= 8) return buf.readBigUInt64LE(0).toString();
    return buf.readUInt32LE(0).toString();
  } catch {
    return null;
  }
}

function getAllDesktopWindows() {
  return [...widgetsModule.getWindows(), ...stickersModule.getWindows()];
}

function getVisibleDesktopWindows() {
  return getAllDesktopWindows().filter((w) => w && !w.isDestroyed() && w.isVisible());
}

function writePinCommand(cmd, targetWindows = null) {
  if (process.platform !== 'win32') return;
  const list = targetWindows || getAllDesktopWindows();
  if (!pinHelper) startPinHelper();
  const ids = list
    .filter((w) => w && !w.isDestroyed())
    .map((w) => getNativeHwndInt(w))
    .filter(Boolean);
  if (ids.length && pinHelper && pinHelper.stdin && !pinHelper.stdin.destroyed) {
    try {
      pinHelper.stdin.write(`${cmd} ${ids.join(',')}\n`);
    } catch {
      // ignore during shutdown
    }
  }
}

function pinWindowsToDesktop(targetWindows = null) {
  if (process.platform === 'win32') {
    writePinCommand('pin', targetWindows);
  }
}

function floatWindowsAboveApps(targetWindows = null) {
  if (process.platform === 'win32') {
    writePinCommand('float', targetWindows);
  }
}

function syncPinHelperState() {
  if (process.platform !== 'win32') return;
  const cmd = (peekMode || !config.locked) ? 'sync-floating' : 'sync-locked';
  const ids = getVisibleDesktopWindows()
    .map((w) => getNativeHwndInt(w))
    .filter(Boolean);
  if (!pinHelper) startPinHelper();
  if (pinHelper && pinHelper.stdin && !pinHelper.stdin.destroyed) {
    try {
      pinHelper.stdin.write(`${cmd} ${ids.join(',')}\n`);
    } catch {}
  }
}

function sendWindowsToDesktopBottom(targetWindows = null) {
  if (peekMode || !config.locked) return;
  const list = targetWindows || getAllDesktopWindows();
  if (process.platform === 'win32') {
    writePinCommand('bottom', list);
  } else {
    for (const w of list) {
      if (w && !w.isDestroyed()) {
        w.setAlwaysOnTop(false);
      }
    }
  }
}

function getStoredWindowSize(win) {
  const fromWidgets = widgetsModule.getStoredSize(win);
  if (fromWidgets) return fromWidgets;
  const fromStickers = stickersModule.getStoredSize(win);
  if (fromStickers) return fromStickers;
  const b = win.getBounds();
  return { width: b.width, height: b.height };
}

function setWindowBoundsForced(win, bounds) {
  if (!win || win.isDestroyed()) return;
  const prevRef = isRefreshingSurface;
  isRefreshingSurface = true;
  try {
    const wasResizable = win.isResizable();
    if (!wasResizable) win.setResizable(true);
    win.setBounds(bounds);
    if (!wasResizable) win.setResizable(false);
  } finally {
    isRefreshingSurface = prevRef;
  }
}

function refreshTransparentSurfaces() {
  if (process.platform !== 'win32') return;
  isRefreshingSurface = true;
  try {
    for (const win of getAllDesktopWindows()) {
      if (!win || win.isDestroyed() || !win.isVisible()) continue;
      const b = win.getBounds();
      const sz = getStoredWindowSize(win);
      setWindowBoundsForced(win, { x: b.x, y: b.y, width: sz.width + 1, height: sz.height });
      setWindowBoundsForced(win, { x: b.x, y: b.y, width: sz.width, height: sz.height });
    }
  } catch {
    // ignore during shutdown
  } finally {
    isRefreshingSurface = false;
  }
  if (!peekMode && config.locked) {
    sendWindowsToDesktopBottom();
  }
}

function scheduleSurfaceRefresh() {
  if (process.platform !== 'win32' || isEffectiveGameMode() || systemPaused) return;
  clearTimeout(surfaceRefreshTimer);
  surfaceRefreshTimer = setTimeout(() => {
    if (!isEffectiveGameMode() && !systemPaused) {
      refreshTransparentSurfaces();
    }
  }, 60);
}

function getAppIconPath() {
  const assetsDir = path.join(__dirname, '..', 'renderer', 'assets');
  if (process.platform === 'win32') {
    const icoPath = path.join(assetsDir, 'icon.ico');
    if (fs.existsSync(icoPath)) return icoPath;
  }
  return path.join(assetsDir, 'icon.png');
}

function createTrayIcon() {
  const iconPath = getAppIconPath();
  const img = nativeImage.createFromPath(iconPath);
  return img.resize({ width: 16, height: 16 });
}

function isEffectiveGameMode() {
  return Boolean(config.gameMode || (config.autoGameMode && autoDetectedGame));
}

// Snap moved/resized bounds to an 8px grid + magnetic 10px edge alignment with sibling windows & screen margins
function snapBounds(win, bounds, { snapSize = false } = {}) {
  if (config.snapToGrid === false) return bounds;
  const GRID = 8;
  const EDGE_SNAP = 10;
  const display = screen.getPrimaryDisplay().bounds;
  let { x, y, width, height } = bounds;

  x = Math.round(x / GRID) * GRID;
  y = Math.round(y / GRID) * GRID;
  if (snapSize) {
    width = Math.round(width / GRID) * GRID;
    height = Math.round(height / GRID) * GRID;
  }

  // Screen margin magnetic snap (16px padding)
  const pad = 16;
  if (Math.abs(x - (display.x + pad)) <= EDGE_SNAP) x = display.x + pad;
  if (Math.abs(y - (display.y + pad)) <= EDGE_SNAP) y = display.y + pad;
  if (Math.abs((x + width) - (display.x + display.width - pad)) <= EDGE_SNAP) {
    x = display.x + display.width - pad - width;
  }
  if (Math.abs((y + height) - (display.y + display.height - pad)) <= EDGE_SNAP) {
    y = display.y + display.height - pad - height;
  }

  // Sibling widget/sticker edge snap
  const GAP = 12;
  for (const other of getVisibleDesktopWindows()) {
    if (!other || other === win || other.isDestroyed()) continue;
    const ob = other.getBounds();
    // Align left/right edges or snap with neat 12px gap
    if (Math.abs(x - ob.x) <= EDGE_SNAP) x = ob.x;
    else if (Math.abs(x - (ob.x + ob.width + GAP)) <= EDGE_SNAP) x = ob.x + ob.width + GAP;
    else if (Math.abs((x + width + GAP) - ob.x) <= EDGE_SNAP) x = ob.x - width - GAP;
    // Align top/bottom edges or snap with neat 12px gap
    if (Math.abs(y - ob.y) <= EDGE_SNAP) y = ob.y;
    else if (Math.abs(y - (ob.y + ob.height + GAP)) <= EDGE_SNAP) y = ob.y + ob.height + GAP;
    else if (Math.abs((y + height + GAP) - ob.y) <= EDGE_SNAP) y = ob.y - height - GAP;
  }

  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

function clampBounds(bounds, minW = 80, minH = 80) {
  const display = screen.getPrimaryDisplay().bounds;
  const width = Math.max(minW, Math.min(bounds.width || 300, display.width));
  const height = Math.max(minH, Math.min(bounds.height || 220, display.height));
  const x = Math.max(display.x, Math.min(bounds.x ?? display.x + 22, display.x + display.width - width));
  const y = Math.max(display.y, Math.min(bounds.y ?? display.y + 44, display.y + display.height - height));
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

function createDesktopSurfaceWindow({ id, title, bounds, minW, minH, query, clickThrough = false, onBoundsChange, onClosed }) {
  const winOptions = {
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    minWidth: minW,
    minHeight: minH,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    thickFrame: false,
    resizable: false,
    focusable: false,
    movable: !config.locked,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: false,
    show: false,
    title,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  };

  if (process.platform === 'linux') {
    winOptions.type = 'desktop';
  }

  const win = new BrowserWindow(winOptions);

  // Harden renderer: block arbitrary popups and external navigations
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());

  if (clickThrough) {
    win.setIgnoreMouseEvents(Boolean(config.locked));
  }

  if (process.platform === 'win32') {
    writePinCommand((peekMode || !config.locked) ? 'float' : 'prep', [win]);
  }

  if (process.platform === 'darwin' || process.platform === 'linux') {
    try {
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
    } catch {
      // ignore
    }
  }

  const htmlPath = path.join(__dirname, '..', 'renderer', 'index.html');
  win.loadFile(htmlPath, { query });

  win.once('ready-to-show', () => {
    if (!isEffectiveGameMode()) {
      const floating = peekMode || !config.locked;
      if (process.platform === 'win32') {
        writePinCommand(floating ? 'float' : 'prep', [win]);
      }
      setTimeout(() => {
        if (win.isDestroyed() || isEffectiveGameMode()) return;
        win.showInactive();
        if (peekMode || !config.locked) {
          floatWindowsAboveApps([win]);
          win.setAlwaysOnTop(true, peekMode ? 'screen-saver' : 'floating');
          win.moveTop();
        } else {
          pinWindowsToDesktop([win]);
          setTimeout(() => syncPinHelperState(), 120);
        }
      }, process.platform === 'win32' ? 60 : 0);
    }
  });

  win.on('focus', () => {
    if (!peekMode && config.locked) {
      sendWindowsToDesktopBottom([win]);
      scheduleSurfaceRefresh();
    }
  });

  win.on('blur', () => {
    scheduleSurfaceRefresh();
  });

  win.on('show', () => {
    if (!peekMode && config.locked) {
      sendWindowsToDesktopBottom([win]);
    }
  });

  if (process.platform === 'win32' && typeof win.hookWindowMessage === 'function') {
    try {
      win.hookWindowMessage(0x0086, (wParam) => {
        const activating = wParam && wParam.length >= 4 && wParam.readUInt32LE(0) !== 0;
        if (!activating || config.locked) {
          scheduleSurfaceRefresh();
        }
      });
      win.hookWindowMessage(0x001C, (wParam) => {
        const activating = wParam && wParam.length >= 4 && wParam.readUInt32LE(0) !== 0;
        if (!activating || config.locked) {
          scheduleSurfaceRefresh();
        }
      });
    } catch {
      // ignore if unsupported
    }
  }

  let saveTimer = null;
  const scheduleBoundsSave = () => {
    if (isRefreshingSurface || win.isDestroyed() || config.locked) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (win.isDestroyed()) return;
      onBoundsChange(win.getBounds());
    }, 250);
  };

  win.on('moved', scheduleBoundsSave);
  win.on('resized', scheduleBoundsSave);
  win.on('closed', onClosed);

  return win;
}

// =============================================================================
// INSTANTIATE THE 3 INDEPENDENT MODULES (WIDGETS · STICKERS · VISUEL)
// =============================================================================
const widgetsModule = createWidgetsModule({
  getConfig: () => config,
  saveConfig,
  defaultConfig: DEFAULT_CONFIG,
  clampBounds,
  setWindowBoundsForced,
  createDesktopSurfaceWindow,
  sendWindowsToDesktopBottom,
  isPeekMode: () => peekMode,
  isEffectiveGameMode
});

const stickersModule = createStickersModule({
  getConfig: () => config,
  saveConfig,
  ensureStickersDir,
  stickersDir: STICKERS_DIR,
  clampBounds,
  setWindowBoundsForced,
  createDesktopSurfaceWindow,
  sendWindowsToDesktopBottom,
  isPeekMode: () => peekMode,
  getStudioWindow: () => studioWin,
  isEffectiveGameMode
});

const visuelModule = createVisuelModule();

const autoGameWatcher = createAutoGameModeWatcher({
  getConfig: () => config,
  onStateChange: (gameName) => {
    autoDetectedGame = gameName;
    if (gameName) peekMode = false;
    syncWindows();
  }
});

function getClientState({ includeStudioData = false } = {}) {
  const base = {
    ...config,
    modules: {
      widgets: config.modules?.widgets !== false,
      stickers: config.modules?.stickers !== false
    },
    autoDetectedGame,
    effectiveGameMode: isEffectiveGameMode(),
    systemPaused,
    mediaPlaying,
    builtinProfiles: BUILTIN_PROFILES,
    visualMode: visuelModule.getMode(),
    visualAvailable: visuelModule.isAvailable(),
    stickers: stickersModule.resolveUrls(config.stickers),
    stickerLibraryDir: stickersModule.libraryDir,
    peekMode,
    peekShortcut: PEEK_SHORTCUT
  };
  if (includeStudioData) {
    base.stickerLibrary = stickersModule.listLibrary();
    base.stickerCatalogMeta = stickersModule.getCatalogMeta();
  }
  return base;
}

function isStudioSender(event) {
  return Boolean(studioWin && !studioWin.isDestroyed() && event?.sender === studioWin.webContents);
}

// =============================================================================
// STUDIO WINDOW
// =============================================================================
function bringStudioToFront() {
  if (!studioWin || studioWin.isDestroyed()) return;
  if (studioWin.isMinimized()) studioWin.restore();
  studioWin.setAlwaysOnTop(true, 'screen-saver');
  studioWin.show();
  studioWin.moveTop();
  studioWin.focus();
  setTimeout(() => {
    if (studioWin && !studioWin.isDestroyed()) {
      studioWin.setAlwaysOnTop(false);
    }
  }, 220);
}

function sanitizeStudioTab(rawTab, fallback = 'stickers') {
  const val = String(rawTab || '').trim().toLowerCase();
  if (ALLOWED_TRIGGER_TABS.has(val)) return val;
  if (val.startsWith('display:')) {
    const widgetId = val.slice('display:'.length);
    if (Object.prototype.hasOwnProperty.call(WIDGET_META, widgetId)) {
      return `display:${widgetId}`;
    }
  }
  return fallback;
}

function openStudioWindow(tab = 'stickers') {
  const safeTab = sanitizeStudioTab(tab, 'stickers');
  if (studioWin && !studioWin.isDestroyed()) {
    try { studioWin.destroy(); } catch {}
    studioWin = null;
  }

  const display = screen.getPrimaryDisplay().workArea;
  const width = Math.min(1080, display.width - 40);
  const height = Math.min(760, display.height - 40);
  studioWin = new BrowserWindow({
    x: Math.round(display.x + (display.width - width) / 2),
    y: Math.round(display.y + (display.height - height) / 2),
    width,
    height,
    minWidth: 860,
    minHeight: 600,
    show: false,
    title: 'Hypr Studio — Visuel · Widgets · Stickers',
    backgroundColor: '#0c0d14',
    autoHideMenuBar: true,
    icon: getAppIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  const htmlPath = path.join(__dirname, '..', 'renderer', 'index.html');
  studioWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  studioWin.webContents.on('will-navigate', (e) => e.preventDefault());
  studioWin.loadFile(htmlPath, { query: { studio: '1', tab: safeTab } });
  studioWin.once('ready-to-show', () => bringStudioToFront());
  studioWin.on('blur', () => scheduleSurfaceRefresh());
  studioWin.on('closed', () => {
    studioWin = null;
    scheduleSurfaceRefresh();
  });
}

// =============================================================================
// WEEKLY RECAP EDITORIAL READER WINDOW
// =============================================================================
function bringRecapToFront() {
  if (!recapWin || recapWin.isDestroyed()) return;
  if (recapWin.isMinimized()) recapWin.restore();
  recapWin.setAlwaysOnTop(true, 'screen-saver');
  recapWin.show();
  recapWin.moveTop();
  recapWin.focus();
  setTimeout(() => {
    if (recapWin && !recapWin.isDestroyed()) {
      recapWin.setAlwaysOnTop(false);
    }
  }, 220);
}

function openRecapReaderWindow(fileName = null) {
  const htmlPath = path.join(__dirname, '..', 'renderer', 'index.html');
  const query = { recap: '1' };
  if (fileName) query.file = String(fileName);

  if (recapWin && !recapWin.isDestroyed()) {
    recapWin.loadFile(htmlPath, { query });
    bringRecapToFront();
    return;
  }

  const display = screen.getPrimaryDisplay().workArea;
  const width = Math.min(1160, display.width - 48);
  const height = Math.min(820, display.height - 48);
  recapWin = new BrowserWindow({
    x: Math.round(display.x + (display.width - width) / 2),
    y: Math.round(display.y + (display.height - height) / 2),
    width,
    height,
    minWidth: 800,
    minHeight: 540,
    show: false,
    title: 'Rapport Hebdomadaire — Antigravity',
    backgroundColor: '#0b0e14',
    autoHideMenuBar: true,
    icon: getAppIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  recapWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  recapWin.webContents.on('will-navigate', (e) => e.preventDefault());
  recapWin.loadFile(htmlPath, { query });
  recapWin.once('ready-to-show', () => bringRecapToFront());
  recapWin.on('blur', () => scheduleSurfaceRefresh());
  recapWin.on('closed', () => {
    recapWin = null;
    scheduleSurfaceRefresh();
  });
}

// =============================================================================
// ORCHESTRATION (SYNC · Z-ORDER · MODULE TOGGLES · TRAY)
// =============================================================================
function broadcastConfig() {
  const payload = getClientState();
  widgetsModule.broadcast(payload);
  stickersModule.broadcast(payload);
  if (studioWin && !studioWin.isDestroyed()) {
    studioWin.webContents.send('config-updated', {
      ...payload,
      stickerLibrary: stickersModule.listLibrary(),
      stickerCatalogMeta: stickersModule.getCatalogMeta()
    });
  }
  if (recapWin && !recapWin.isDestroyed()) {
    recapWin.webContents.send('config-updated', payload);
  }
}

function applyZOrder() {
  const floating = peekMode || !config.locked;
  if (floating) {
    floatWindowsAboveApps();
  }
  for (const win of getAllDesktopWindows()) {
    if (win.isDestroyed() || !win.isVisible()) continue;
    if (floating) {
      win.setAlwaysOnTop(true, peekMode ? 'screen-saver' : 'floating');
      win.showInactive();
      win.moveTop();
    } else {
      win.setAlwaysOnTop(false);
    }
  }
  if (!floating) {
    syncPinHelperState();
    scheduleSurfaceRefresh();
    setTimeout(() => {
      syncPinHelperState();
      refreshTransparentSurfaces();
    }, 150);
    setTimeout(() => syncPinHelperState(), 400);
  } else {
    syncPinHelperState();
    scheduleSurfaceRefresh();
  }
}

function setPeekMode(enabled) {
  if (config.gameMode) return;
  peekMode = Boolean(enabled);
  applyZOrder();
  broadcastConfig();
  rebuildTrayMenu();
}

function togglePeekMode() {
  setPeekMode(!peekMode);
}

function syncWindows() {
  widgetsModule.sync();
  stickersModule.sync();
  broadcastConfig();
  applyZOrder();
  rebuildTrayMenu();
}

function toggleModule(name, explicitEnabled) {
  if (!config.modules) config.modules = { widgets: true, stickers: true };
  if (name === 'widgets') {
    const next = typeof explicitEnabled === 'boolean' ? explicitEnabled : !widgetsModule.isModuleEnabled();
    config.modules.widgets = next;
    saveConfig(config);
    syncWindows();
    return getClientState();
  }
  if (name === 'stickers') {
    const next = typeof explicitEnabled === 'boolean' ? explicitEnabled : !stickersModule.isModuleEnabled();
    config.modules.stickers = next;
    saveConfig(config);
    syncWindows();
    return getClientState();
  }
  if (name === 'visuel' && visuelModule.isAvailable()) {
    const target = typeof explicitEnabled === 'boolean'
      ? (explicitEnabled ? 'fedora' : 'windows')
      : (visuelModule.getMode() === 'fedora' ? 'windows' : 'fedora');
    visuelModule.setMode(target, { scope: 'visuel' });
    setTimeout(() => {
      broadcastConfig();
      rebuildTrayMenu();
    }, 650);
    setTimeout(() => {
      broadcastConfig();
      rebuildTrayMenu();
      syncPinHelperState();
    }, 2600);
    return { ...getClientState(), visualMode: target };
  }
  return getClientState();
}

function setEditMode(enabled) {
  config.locked = !enabled;
  if (enabled) peekMode = false;
  saveConfig(config);
  broadcastConfig();
  applyZOrder();
  rebuildTrayMenu();
}

function resetPositions() {
  widgetsModule.resetPositions();
  applyZOrder();
  broadcastConfig();
}

function rebuildTrayMenu() {
  if (!tray) return;
  const widgetItems = Object.entries(WIDGET_META).map(([key, meta]) => ({
    label: meta.title,
    type: 'checkbox',
    checked: Boolean(config.widgets[key]?.enabled),
    click: (item) => {
      config.widgets[key].enabled = item.checked;
      if (item.checked) config.modules.widgets = true;
      saveConfig(config);
      syncWindows();
    }
  }));

  const isEditing = !config.locked;
  const visuelOn = visuelModule.getMode() === 'fedora';
  const moduleItems = [
    ...(visuelModule.isAvailable()
      ? [{
          label: '🎨 Module Visuel (Fedora / Hyprland)',
          type: 'checkbox',
          checked: visuelOn,
          click: (item) => toggleModule('visuel', item.checked)
        }]
      : []),
    {
      label: '▦ Module Widgets',
      type: 'checkbox',
      checked: widgetsModule.isModuleEnabled(),
      click: (item) => toggleModule('widgets', item.checked)
    },
    {
      label: '★ Module Stickers',
      type: 'checkbox',
      checked: stickersModule.isModuleEnabled(),
      click: (item) => toggleModule('stickers', item.checked)
    }
  ];

  const menu = Menu.buildFromTemplate([
    { label: 'Hypr / Adwaita — 3 Modules', enabled: false },
    ...moduleItems,
    { type: 'separator' },
    {
      label: `✨ Ouvrir Studio & Stickers… (${STUDIO_SHORTCUT})`,
      click: () => openStudioWindow('stickers')
    },
    {
      label: '🎨 Styles & Formes des widgets…',
      click: () => openStudioWindow('style')
    },
    { type: 'separator' },
    {
      label: peekMode ? `👁 Quitter l'aperçu (${PEEK_SHORTCUT})` : `👁 Voir à travers les fenêtres (${PEEK_SHORTCUT})`,
      type: 'checkbox',
      checked: peekMode,
      click: () => togglePeekMode()
    },
    {
      label: isEditing ? '✓ Terminer le mode modification (Verrouiller)' : '✎ Mode modification (Déplacer / Redimensionner)',
      type: 'checkbox',
      checked: isEditing,
      click: () => setEditMode(!isEditing)
    },
    {
      label: '🔄 Réinitialiser les positions',
      click: () => resetPositions()
    },
    { type: 'separator' },
    ...widgetItems,
    { type: 'separator' },
    {
      label: isEffectiveGameMode()
        ? (autoDetectedGame ? `▶ Mode Jeu Auto (${autoDetectedGame})` : '▶ Reprendre (Mode Jeu actif)')
        : '🎮 Mode Jeu (Pause / Masquer tout)',
      type: 'checkbox',
      checked: Boolean(config.gameMode),
      click: () => {
        config.gameMode = !config.gameMode;
        if (config.gameMode) peekMode = false;
        saveConfig(config);
        syncWindows();
      }
    },
    {
      label: '⚡ Mode Jeu automatique (Valorant / Steam)',
      type: 'checkbox',
      checked: config.autoGameMode !== false,
      click: (item) => {
        config.autoGameMode = item.checked;
        if (!item.checked) autoDetectedGame = null;
        saveConfig(config);
        syncWindows();
      }
    },
    {
      label: '🧲 Grille magnétique (Snap-to-grid)',
      type: 'checkbox',
      checked: config.snapToGrid !== false,
      click: (item) => {
        config.snapToGrid = item.checked;
        saveConfig(config);
        broadcastConfig();
        rebuildTrayMenu();
      }
    },
    {
      label: config.theme === 'dark' ? '☀️ Thème clair (Light)' : '🌙 Thème sombre (Hyprland Dark)',
      click: () => {
        config.theme = config.theme === 'dark' ? 'light' : 'dark';
        saveConfig(config);
        broadcastConfig();
        rebuildTrayMenu();
      }
    },
    { type: 'separator' },
    {
      label: 'Quitter',
      click: () => app.quit()
    }
  ]);

  tray.setToolTip(
    config.gameMode
      ? 'Adwaita Widgets — Mode Jeu (Pause)'
      : peekMode
      ? `Adwaita Widgets — Aperçu (${PEEK_SHORTCUT})`
      : isEditing
      ? 'Adwaita Widgets — Mode modification'
      : `Hypr / Adwaita (Widgets ${widgetsModule.isModuleEnabled() ? 'ON' : 'OFF'} · Stickers ${stickersModule.isModuleEnabled() ? 'ON' : 'OFF'})`
  );
  tray.setContextMenu(menu);
}

// =============================================================================
// IPC HANDLERS
// =============================================================================
function handleTrusted(channel, handler) {
  ipcMain.handle(channel, (event, ...args) => {
    assertTrustedSender(event);
    return handler(event, ...args);
  });
}

handleTrusted('get-config', (event) => getClientState({ includeStudioData: isStudioSender(event) }));

handleTrusted('update-config', (event, patch) => {
  config = applyConfigPatch(config, patch);
  // Auto-enable widgets module if user explicitly turns on any individual widget
  if (patch.widgets && Object.values(patch.widgets).some((w) => w && w.enabled === true)) {
    if (!config.modules) config.modules = { widgets: true, stickers: true };
    config.modules.widgets = true;
  }
  saveConfig(config);
  // Only trigger full window creation/Z-order sync when structural keys changed (zero flicker for notes/goals/theme!)
  const needsWindowSync = Boolean(
    patch.widgets || patch.stickers || patch.modules || patch.gameMode !== undefined || patch.autoGameMode !== undefined || patch.locked !== undefined
  );
  if (needsWindowSync) {
    syncWindows();
  } else {
    broadcastConfig();
    rebuildTrayMenu();
  }
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('toggle-module', (event, { name, enabled } = {}) => {
  trackFeature(`module.toggle.${String(name || 'unknown')}`, { config });
  const res = toggleModule(name, enabled);
  return isStudioSender(event) ? { ...getClientState({ includeStudioData: true }), visualMode: res.visualMode } : res;
});

handleTrusted('open-external', (_event, targetUrl) => {
  try {
    const parsed = new URL(String(targetUrl || '').trim());
    if (parsed.protocol === 'https:') {
      shell.openExternal(parsed.href);
      return true;
    }
  } catch {}
  return false;
});

handleTrusted('toggle-edit-mode', (event) => {
  trackFeature('mode.edit_toggle', { config });
  setEditMode(config.locked);
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('toggle-peek-mode', (event) => {
  trackFeature('mode.peek_toggle', { config });
  togglePeekMode();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('reset-positions', (event) => {
  resetPositions();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

const dragSessions = new Map();
const resizeSessions = new Map();

function persistWindowBounds(win, explicitBounds = null) {
  if (!win || win.isDestroyed()) return;
  const b = explicitBounds || win.getBounds();
  if (widgetsModule.persistBounds(win, b)) return;
  stickersModule.persistBounds(win, b);
}

handleTrusted('drag-start', (event) => {
  if (config.locked) return false;
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const b = win.getBounds();
  const sz = getStoredWindowSize(win);
  const cur = screen.getCursorScreenPoint();
  dragSessions.set(win.id, { winX: b.x, winY: b.y, width: sz.width, height: sz.height, curX: cur.x, curY: cur.y });
  return true;
});

handleTrusted('drag-step', (event) => {
  if (config.locked) return false;
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const s = dragSessions.get(win.id);
  if (!s) return false;
  const cur = screen.getCursorScreenPoint();
  const minSize = win.getMinimumSize();
  const rawNext = clampBounds(
    { x: s.winX + (cur.x - s.curX), y: s.winY + (cur.y - s.curY), width: s.width, height: s.height },
    minSize[0] || 70,
    minSize[1] || 70
  );
  const next = snapBounds(win, rawNext, { snapSize: false });
  isRefreshingSurface = true;
  try {
    win.setBounds({ x: next.x, y: next.y, width: s.width, height: s.height });
  } finally {
    isRefreshingSurface = false;
  }
  return true;
});

handleTrusted('drag-end', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const s = dragSessions.get(win.id);
  dragSessions.delete(win.id);
  const b = win.getBounds();
  persistWindowBounds(win, s ? { x: b.x, y: b.y, width: s.width, height: s.height } : b);
  return true;
});

function getWindowMinSize(win) {
  return widgetsModule.getMinSize(win) || { minW: 60, minH: 60 };
}

handleTrusted('resize-start', (event) => {
  if (config.locked) return false;
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const b = win.getBounds();
  const sz = getStoredWindowSize(win);
  const cur = screen.getCursorScreenPoint();
  const { minW, minH } = getWindowMinSize(win);
  win.setMinimumSize(minW, minH);
  resizeSessions.set(win.id, {
    winX: b.x,
    winY: b.y,
    startW: sz.width,
    startH: sz.height,
    curX: cur.x,
    curY: cur.y,
    minW,
    minH
  });
  return true;
});

handleTrusted('resize-step', (event) => {
  if (config.locked) return false;
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const s = resizeSessions.get(win.id);
  if (!s) return false;
  const cur = screen.getCursorScreenPoint();
  const display = screen.getPrimaryDisplay().bounds;
  const maxW = Math.max(s.minW, display.x + display.width - s.winX);
  const maxH = Math.max(s.minH, display.y + display.height - s.winY);
  let nextW = Math.round(Math.max(s.minW, Math.min(maxW, s.startW + (cur.x - s.curX))));
  let nextH = Math.round(Math.max(s.minH, Math.min(maxH, s.startH + (cur.y - s.curY))));
  if (config.snapToGrid !== false) {
    nextW = Math.max(s.minW, Math.round(nextW / 8) * 8);
    nextH = Math.max(s.minH, Math.round(nextH / 8) * 8);
  }
  setWindowBoundsForced(win, { x: s.winX, y: s.winY, width: nextW, height: nextH });
  s.lastW = nextW;
  s.lastH = nextH;
  return true;
});

handleTrusted('resize-end', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const s = resizeSessions.get(win.id);
  resizeSessions.delete(win.id);
  const b = win.getBounds();
  persistWindowBounds(win, s && s.lastW ? { x: s.winX, y: s.winY, width: s.lastW, height: s.lastH } : b);
  return true;
});

handleTrusted('set-input-focus', (event, enabled) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  if (enabled) {
    win.setFocusable(true);
    win.focus();
  } else {
    win.blur();
    win.setFocusable(false);
    if (!peekMode && config.locked) {
      pinWindowsToDesktop([win]);
    }
    scheduleSurfaceRefresh();
  }
  return true;
});

handleTrusted('open-studio', (_event, tab = 'style') => {
  trackFeature('studio.open', { config });
  openStudioWindow(tab);
  return true;
});

handleTrusted('pick-sticker-image', () => stickersModule.pickImage());

handleTrusted('list-sticker-library', () => stickersModule.listLibrary(true));

handleTrusted('get-catalog-meta', () => stickersModule.getCatalogMeta());

handleTrusted('add-library-sticker', (event, fileName) => {
  stickersModule.importFromLibrary(fileName);
  syncWindows();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('query-sticker-catalog', async (_event, params) => stickersModule.queryCatalog(params || {}));

handleTrusted('add-catalog-sticker', async (event, itemId) => {
  trackFeature('studio.sticker_add', { config });
  await stickersModule.importFromCatalog(itemId);
  syncWindows();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('open-sticker-folder', () => stickersModule.openLibraryFolder());

handleTrusted('add-sticker', (event, sticker) => {
  trackFeature('studio.sticker_add', { config });
  stickersModule.add(sticker);
  syncWindows();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('update-sticker', (event, { id, patch }) => {
  stickersModule.update(id, patch);
  const slimPayload = getClientState();
  if (patch && Object.prototype.hasOwnProperty.call(patch, 'enabled')) {
    syncWindows();
    return getClientState({ includeStudioData: isStudioSender(event) });
  }
  stickersModule.sendToSticker(id, slimPayload);
  // Only notify Studio if the update came from a desktop sticker (e.g. mouse-wheel rotation)
  if (studioWin && !studioWin.isDestroyed() && event.sender !== studioWin.webContents) {
    studioWin.webContents.send('config-updated', getClientState({ includeStudioData: true }));
  }
  return isStudioSender(event) ? getClientState({ includeStudioData: true }) : slimPayload;
});

handleTrusted('upscale-sticker', async (event, id) => {
  await stickersModule.upscale(id);
  const slimPayload = getClientState();
  stickersModule.sendToSticker(id, slimPayload);
  return isStudioSender(event) ? getClientState({ includeStudioData: true }) : slimPayload;
});

handleTrusted('delete-sticker', (event, id) => {
  stickersModule.remove(id);
  syncWindows();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('duplicate-sticker', (event, id) => {
  stickersModule.duplicate(id);
  syncWindows();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('reorder-sticker', (event, { id, dir }) => {
  stickersModule.reorder(id, dir);
  syncWindows();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('switch-sticker-group', (event, groupIndex) => {
  stickersModule.switchGroup(groupIndex);
  syncWindows();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('rename-sticker-group', (event, { groupIndex, name }) => {
  stickersModule.renameGroup(groupIndex, name);
  broadcastConfig();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('list-bomb-wallpapers', () => stickerBomb.listWallpapers());

handleTrusted('create-sticker-bomb', async (_event, options) => {
  trackFeature('studio.sticker_bomb_create', { config });
  return await stickerBomb.generateStickerBomb(options || {}, STICKERS_DIR);
});

handleTrusted('apply-bomb-wallpaper', async (_event, fileName) => {
  trackFeature('studio.sticker_bomb_apply', { config });
  return await stickerBomb.applyWallpaperFile(fileName);
});

handleTrusted('open-bomb-folder', () => {
  stickerBomb.listWallpapers();
  shell.openPath(stickerBomb.FAVORITES_DIR);
  return { ok: true };
});

handleTrusted('save-profile', (event, name) => {
  const cleanName = String(name || '').trim() || `Profil ${(config.profiles || []).length + 1}`;
  const snap = {
    id: `prof-${Date.now()}`,
    name: cleanName,
    appearance: structuredClone(config.appearance),
    modules: structuredClone(config.modules || { widgets: true, stickers: true }),
    widgets: structuredClone(config.widgets),
    stickers: structuredClone(config.stickers || [])
  };
  config.profiles = [...(config.profiles || []), snap];
  saveConfig(config);
  broadcastConfig();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('apply-profile', (event, profileId) => {
  trackFeature('studio.profile_apply', { config });
  const builtin = BUILTIN_PROFILES.find((p) => p.id === profileId);
  if (builtin) {
    config.appearance = { ...config.appearance, ...builtin.appearance };
    config.modules = { ...builtin.modules };
    for (const k of Object.keys(WIDGET_META)) {
      if (config.widgets[k]) {
        config.widgets[k].enabled = builtin.enabledWidgets.includes(k);
      }
    }
    saveConfig(config);
    syncWindows();
    return getClientState({ includeStudioData: isStudioSender(event) });
  }
  const custom = (config.profiles || []).find((p) => p.id === profileId);
  if (custom) {
    if (custom.appearance) config.appearance = { ...config.appearance, ...custom.appearance };
    if (custom.modules) config.modules = { ...custom.modules };
    if (custom.widgets) config.widgets = applyConfigPatch(config.widgets, custom.widgets);
    if (Array.isArray(custom.stickers)) config.stickers = structuredClone(custom.stickers);
    saveConfig(config);
    syncWindows();
  }
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('delete-profile', (event, profileId) => {
  config.profiles = (config.profiles || []).filter((p) => p.id !== profileId);
  saveConfig(config);
  broadcastConfig();
  return getClientState({ includeStudioData: isStudioSender(event) });
});

handleTrusted('get-stocks', async (_event, { symbols, force } = {}) => {
  if (systemPaused || isEffectiveGameMode() || !widgetsModule.isModuleEnabled()) return [];
  return getQuotes(symbols || config.stocks, Boolean(force));
});

handleTrusted('get-weather', async (_event, { city, force } = {}) => {
  if (systemPaused || isEffectiveGameMode() || !widgetsModule.isModuleEnabled()) return null;
  return getWeather(city || config.city, Boolean(force));
});

handleTrusted('get-system', () => {
  if (systemPaused || isEffectiveGameMode() || !widgetsModule.isModuleEnabled()) return null;
  return getSystemStats();
});

handleTrusted('get-agents', (_event, opts = {}) => {
  if (systemPaused || isEffectiveGameMode() || !widgetsModule.isModuleEnabled()) return null;
  const disp = config.display?.agents || {};
  return getAgentsSnapshot(pickSafeAgentOptions(disp, opts || {}));
});

handleTrusted('open-agent-folder', (_event, agentId) => {
  const target = resolveAgentFolder(agentId);
  if (!target) return false;
  shell.openPath(target);
  return true;
});

handleTrusted('get-recaps', () => {
  if (systemPaused || isEffectiveGameMode() || !widgetsModule.isModuleEnabled()) return null;
  return getRecapSnapshot(config.recapState);
});

handleTrusted('get-recap-doc', (_event, fileName = null) => {
  return getRecapDocument(fileName, config.recapState);
});

handleTrusted('open-recap', async (_event, fileName = null) => {
  const report = resolveRecapFile(fileName);
  if (!report) return { ok: false, snapshot: getRecapSnapshot(config.recapState) };
  config.recapState = markRecapOpened(config.recapState, report);
  saveConfig(config);
  broadcastConfig();
  trackFeature('recap.open_reader', { config });
  openRecapReaderWindow(report.fileName);
  return { ok: true, fileName: report.fileName, snapshot: getRecapSnapshot(config.recapState) };
});

handleTrusted('open-recap-external', async (_event, fileName = null) => {
  const report = resolveRecapFile(fileName);
  if (!report) return false;
  trackFeature('recap.open_external_md', { config });
  const errMsg = await shell.openPath(report.fullPath);
  return !errMsg;
});

handleTrusted('open-recaps-folder', () => {
  const dir = getRecapsDir();
  fs.mkdirSync(dir, { recursive: true });
  shell.openPath(dir);
  return true;
});

handleTrusted('toggle-recap-read', (_event, { fileName = null, isRead } = {}) => {
  const report = resolveRecapFile(fileName);
  if (!report) return { ok: false, snapshot: getRecapSnapshot(config.recapState) };
  const snapBefore = getRecapSnapshot(config.recapState);
  const current = (snapBefore.reports || []).find((r) => r.fileName === report.fileName);
  const nextRead = typeof isRead === 'boolean' ? isRead : !(current && current.opened);
  config.recapState = setRecapReadState(config.recapState, report, nextRead);
  saveConfig(config);
  broadcastConfig();
  trackFeature('recap.toggle_read', { config });
  return { ok: true, opened: nextRead, snapshot: getRecapSnapshot(config.recapState) };
});

handleTrusted('get-media', async (_event, { force } = {}) => {
  if (systemPaused || isEffectiveGameMode()) return null;
  const info = await getMediaStatus(Boolean(force));
  if (info && Boolean(info.playing) !== mediaPlaying) {
    mediaPlaying = Boolean(info.playing);
    broadcastConfig();
  }
  return info;
});

handleTrusted('control-media', async (_event, action) => {
  trackFeature('media.control', { config });
  const ok = await controlMedia(action);
  setTimeout(async () => {
    const info = await getMediaStatus(true);
    if (info && Boolean(info.playing) !== mediaPlaying) {
      mediaPlaying = Boolean(info.playing);
      broadcastConfig();
    }
  }, 400);
  return ok;
});

handleTrusted('hide-widget', (_event, name) => {
  if (config.widgets[name]) {
    config.widgets[name].enabled = false;
    saveConfig(config);
    syncWindows();
  }
  return true;
});

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-transparent-visuals');
}

// External trigger watcher (Clock Hub / Tray / Scripts)
const editTriggerPath   = path.join(os.tmpdir(), 'adwaita-widgets-edit.trigger');
const studioTriggerPath = path.join(os.tmpdir(), 'adwaita-widgets-studio.trigger');
const moduleTriggerPath = path.join(os.tmpdir(), 'adwaita-widgets-module.trigger');
const TRIGGER_FILENAMES = new Set([
  path.basename(editTriggerPath).toLowerCase(),
  path.basename(studioTriggerPath).toLowerCase(),
  path.basename(moduleTriggerPath).toLowerCase()
]);

function checkExternalTriggers() {
  if (systemPaused) return;
  try {
    const editRaw = readTriggerFileSafe(editTriggerPath, 256);
    if (editRaw !== null) {
      try { fs.unlinkSync(editTriggerPath); } catch {}
      setEditMode(config.locked);
    }
    const studioRaw = readTriggerFileSafe(studioTriggerPath, 256);
    if (studioRaw !== null) {
      try { fs.unlinkSync(studioTriggerPath); } catch {}
      const tab = sanitizeStudioTab(studioRaw, 'style');
      openStudioWindow(tab);
    }
    const modRaw = readTriggerFileSafe(moduleTriggerPath, 256);
    if (modRaw !== null) {
      try { fs.unlinkSync(moduleTriggerPath); } catch {}
      const [modName, flag] = modRaw.trim().toLowerCase().split(':');
      const explicit = flag === 'on' ? true : (flag === 'off' ? false : undefined);
      if (modName === 'widgets' || modName === 'stickers' || modName === 'visuel') {
        toggleModule(modName, explicit);
      }
    }
  } catch {}
}

function startTriggerFallbackPolling() {
  if (triggerFallbackTimer) return;
  triggerFallbackTimer = setInterval(checkExternalTriggers, 2500);
}

function startExternalTriggerWatcher() {
  for (const p of [editTriggerPath, studioTriggerPath, moduleTriggerPath]) {
    try { if (isRegularFile(p)) fs.unlinkSync(p); } catch {}
  }
  try {
    triggerFsWatcher = fs.watch(os.tmpdir(), (_eventType, fileName) => {
      if (systemPaused) return;
      if (fileName) {
        const low = String(fileName).toLowerCase();
        if (!low.startsWith('adwaita-widgets-') || !low.endsWith('.trigger') || !TRIGGER_FILENAMES.has(low)) {
          return;
        }
      }
      clearTimeout(triggerDebounceTimer);
      triggerDebounceTimer = setTimeout(checkExternalTriggers, 40);
    });
    triggerFsWatcher.on('error', () => {
      try { triggerFsWatcher.close(); } catch {}
      triggerFsWatcher = null;
      startTriggerFallbackPolling();
    });
  } catch {
    startTriggerFallbackPolling();
  }
}

app.on('web-contents-created', (_event, contents) => {
  contents.on('will-attach-webview', (e) => e.preventDefault());
});

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, _p, cb) => cb(false));

  if (process.platform === 'darwin' && app.dock) {
    app.dock.hide();
  }

  startPinHelper();

  globalShortcut.register(PEEK_SHORTCUT, () => togglePeekMode());
  globalShortcut.register(STUDIO_SHORTCUT, () => openStudioWindow('stickers'));

  tray = new Tray(createTrayIcon());
  tray.on('click', () => tray.popUpContextMenu());

  startExternalTriggerWatcher();
  autoGameWatcher.start();

  const setSystemPaused = (paused) => {
    const next = Boolean(paused);
    if (systemPaused === next) return;
    systemPaused = next;
    autoGameWatcher.setPaused(next);
    broadcastConfig();
    if (!next) {
      checkExternalTriggers();
    }
  };
  powerMonitor.on('lock-screen', () => setSystemPaused(true));
  powerMonitor.on('suspend', () => setSystemPaused(true));
  powerMonitor.on('unlock-screen', () => setSystemPaused(false));
  powerMonitor.on('resume', () => setSystemPaused(false));

  // Lightweight reactive-sticker media sync (only polls when a reactive sticker is visible)
  setInterval(async () => {
    if (systemPaused || isEffectiveGameMode()) return;
    const hasReactive = stickersModule.isModuleEnabled() && (config.stickers || []).some((s) => s.enabled !== false && s.reactive);
    if (!hasReactive) return;
    const info = await getMediaStatus(false);
    if (info && Boolean(info.playing) !== mediaPlaying) {
      mediaPlaying = Boolean(info.playing);
      broadcastConfig();
    }
  }, 5000);

  app.on('browser-window-blur', () => scheduleSurfaceRefresh());

  const startDelay = process.platform === 'linux' ? 300 : 0;
  waitForPinHelper().then(() => {
    setTimeout(() => {
      syncWindows();
      trackFeature('app.launch', { config });
      for (const [wid, wcfg] of Object.entries(config.widgets || {})) {
        if (wcfg && wcfg.enabled) trackFeature(`widget.active.${wid}`, { config });
      }
      const openFlag = process.argv.find((a) => String(a).startsWith('--open-studio'));
      const openRecapFlag = process.argv.find((a) => String(a).startsWith('--open-recap'));
      if (openRecapFlag) {
        const file = openRecapFlag.includes('=') ? openRecapFlag.split('=')[1] : '';
        openRecapReaderWindow(file || null);
      } else if (openFlag) {
        const tab = openFlag.includes('=') ? openFlag.split('=')[1] : 'stickers';
        openStudioWindow(tab || 'stickers');
      }
    }, startDelay);
  });
});

app.on('before-quit', () => {
  shutdownMediaWorker();
});

app.on('will-quit', () => {
  autoGameWatcher.stop();
  shutdownMediaWorker();
  if (triggerFsWatcher) {
    try { triggerFsWatcher.close(); } catch {}
    triggerFsWatcher = null;
  }
  if (triggerFallbackTimer) {
    clearInterval(triggerFallbackTimer);
    triggerFallbackTimer = null;
  }
  globalShortcut.unregisterAll();
  if (pinHelper && pinHelper.stdin && !pinHelper.stdin.destroyed) {
    try { pinHelper.stdin.write('exit\n'); } catch {}
  }
});

app.on('window-all-closed', (e) => {
  e.preventDefault();
});
