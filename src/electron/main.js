const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');
const { spawn } = require('child_process');
const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, screen, globalShortcut, dialog, shell } = require('electron');
const { loadConfig, saveConfig, ensureStickersDir, STICKERS_DIR, DEFAULT_CONFIG, deepMerge } = require('../shared/config');
const { getQuotes } = require('../shared/finance');
const { getWeather } = require('../shared/weather');
const { getSystemStats } = require('../shared/system');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let config = loadConfig();
let peekMode = false;
let tray = null;
let pinHelper = null;
let pinHelperReady = false;
let pinReadyResolvers = [];
let studioWin = null;
let isRefreshingSurface = false;
let surfaceRefreshTimer = null;
let surfaceRefreshFollowup = null;
const windows = new Map();        // widgetName -> BrowserWindow
const stickerWindows = new Map(); // stickerId  -> BrowserWindow

const PEEK_SHORTCUT = 'Alt+W';
const STUDIO_SHORTCUT = 'Alt+S';

const WIDGET_META = {
  clock:    { title: 'Horloge & Météo',        minW: 220, minH: 130 },
  stocks:   { title: 'Bourse & Crypto',        minW: 230, minH: 160 },
  system:   { title: 'Monitoring PC',          minW: 220, minH: 130 },
  notes:    { title: 'Notes & To-Do',          minW: 220, minH: 160 },
  pomodoro: { title: 'Focus & Pomodoro',       minW: 230, minH: 185 },
  launcher: { title: 'Raccourcis Rapides',     minW: 230, minH: 150 },
  quote:    { title: 'Objectif & Inspiration', minW: 230, minH: 145 }
};

function startPinHelper() {
  if (process.platform !== 'win32' || pinHelper) return;
  const scriptPath = path.join(__dirname, 'win-desktop-pin.ps1');
  if (!fs.existsSync(scriptPath)) return;
  pinHelperReady = false;
  pinHelper = spawn(
    'powershell.exe',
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
  return [...windows.values(), ...stickerWindows.values()];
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
  writePinCommand(cmd, getAllDesktopWindows());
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
  for (const [name, w] of windows.entries()) {
    if (w === win && config.widgets[name]) {
      return { width: config.widgets[name].width, height: config.widgets[name].height };
    }
  }
  for (const [id, w] of stickerWindows.entries()) {
    if (w === win) {
      const stk = (config.stickers || []).find((s) => s.id === id);
      if (stk) return { width: stk.width, height: stk.height };
    }
  }
  const b = win.getBounds();
  return { width: b.width, height: b.height };
}

// Workaround for Windows 11 + Electron transparent frameless WM_NCACTIVATE bug:
// Only needed after a focusable window (Studio or widget text input) blurs; restores exact stored size (zero DPI drift).
function refreshTransparentSurfaces() {
  if (process.platform !== 'win32') return;
  isRefreshingSurface = true;
  try {
    for (const win of getAllDesktopWindows()) {
      if (!win || win.isDestroyed() || !win.isVisible()) continue;
      const b = win.getBounds();
      const sz = getStoredWindowSize(win);
      win.setBounds({ x: b.x, y: b.y, width: sz.width + 1, height: sz.height });
      win.setBounds({ x: b.x, y: b.y, width: sz.width, height: sz.height });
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
  if (process.platform !== 'win32') return;
  clearTimeout(surfaceRefreshTimer);
  clearTimeout(surfaceRefreshFollowup);
  surfaceRefreshTimer = setTimeout(() => {
    refreshTransparentSurfaces();
  }, 16);
  surfaceRefreshFollowup = setTimeout(() => {
    refreshTransparentSurfaces();
  }, 90);
}

function createTrayIcon() {
  const pngPath = path.join(__dirname, '..', 'renderer', 'assets', 'icon.png');
  const img = nativeImage.createFromPath(pngPath);
  return img.resize({ width: 16, height: 16 });
}

function clampBounds(bounds, minW = 80, minH = 80) {
  const display = screen.getPrimaryDisplay().bounds;
  const width = Math.max(minW, Math.min(bounds.width || 300, display.width));
  const height = Math.max(minH, Math.min(bounds.height || 220, display.height));
  const x = Math.max(display.x, Math.min(bounds.x ?? display.x + 22, display.x + display.width - width));
  const y = Math.max(display.y, Math.min(bounds.y ?? display.y + 44, display.y + display.height - height));
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

function resolveStickerUrls(stickers) {
  return (stickers || []).map((s) => {
    if (s.kind === 'image' && s.value && !s.value.startsWith('http') && !s.value.startsWith('data:') && !s.value.startsWith('file:')) {
      const fullPath = path.isAbsolute(s.value) ? s.value : path.join(STICKERS_DIR, s.value);
      return { ...s, srcUrl: fs.existsSync(fullPath) ? pathToFileURL(fullPath).href : '' };
    }
    return { ...s, srcUrl: s.value || '' };
  });
}

function getClientState() {
  return {
    ...config,
    stickers: resolveStickerUrls(config.stickers),
    peekMode,
    peekShortcut: PEEK_SHORTCUT
  };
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
      sandbox: true
    }
  };

  if (process.platform === 'linux') {
    winOptions.type = 'desktop';
  }

  const win = new BrowserWindow(winOptions);

  // Apply click-through BEFORE prep so Chromium's SetWindowLong never overwrites WS_EX_TOOLWINDOW!
  if (clickThrough) {
    win.setIgnoreMouseEvents(Boolean(config.locked));
  }

  // CRITICAL FOR WINDOWS 11 VIRTUAL DESKTOPS:
  // Apply WS_EX_TOOLWINDOW & anchor GWLP_HWNDPARENT = Progman BEFORE the window is ever shown,
  // so Windows 11 keeps every widget & sticker 100% identical across ALL virtual desktops!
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
    if (!config.gameMode) {
      const floating = peekMode || !config.locked;
      if (process.platform === 'win32') {
        writePinCommand(floating ? 'float' : 'prep', [win]);
      }
      setTimeout(() => {
        if (win.isDestroyed() || config.gameMode) return;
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
      // WM_NCACTIVATE (0x0086) & WM_ACTIVATEAPP (0x001C): wipe Windows 11 fallback caption bar on deactivation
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

function createWidgetWindow(name) {
  if (windows.has(name)) {
    const existing = windows.get(name);
    if (!existing.isDestroyed()) {
      existing.showInactive();
      if (!peekMode && config.locked) sendWindowsToDesktopBottom([existing]);
      return existing;
    }
  }

  const wCfg = config.widgets[name] || DEFAULT_CONFIG.widgets[name];
  const meta = WIDGET_META[name];
  const bounds = clampBounds(wCfg, meta.minW, meta.minH);

  const win = createDesktopSurfaceWindow({
    id: name,
    title: `Adwaita Widget — ${meta.title}`,
    bounds,
    minW: meta.minW,
    minH: meta.minH,
    query: { widget: name },
    onBoundsChange: (b) => {
      config.widgets[name] = { ...config.widgets[name], x: b.x, y: b.y, width: b.width, height: b.height };
      saveConfig(config);
    },
    onClosed: () => windows.delete(name)
  });

  windows.set(name, win);
  return win;
}

function createStickerWindow(sticker) {
  if (stickerWindows.has(sticker.id)) {
    const existing = stickerWindows.get(sticker.id);
    if (!existing.isDestroyed()) {
      existing.showInactive();
      if (!peekMode && config.locked) sendWindowsToDesktopBottom([existing]);
      return existing;
    }
  }

  const bounds = clampBounds(sticker, 70, 70);
  const win = createDesktopSurfaceWindow({
    id: sticker.id,
    title: `Adwaita Sticker — ${sticker.name || sticker.id}`,
    bounds,
    minW: 70,
    minH: 70,
    query: { sticker: sticker.id },
    clickThrough: true,
    onBoundsChange: (b) => {
      config.stickers = (config.stickers || []).map((s) =>
        s.id === sticker.id ? { ...s, x: b.x, y: b.y, width: b.width, height: b.height } : s
      );
      saveConfig(config);
    },
    onClosed: () => stickerWindows.delete(sticker.id)
  });

  stickerWindows.set(sticker.id, win);
  return win;
}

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

function openStudioWindow(tab = 'stickers') {
  // Always recreate cleanly on the CURRENT virtual desktop so it never gets stuck on another desktop
  if (studioWin && !studioWin.isDestroyed()) {
    try {
      studioWin.destroy();
    } catch {}
    studioWin = null;
  }

  const display = screen.getPrimaryDisplay().workArea;
  const width = 960;
  const height = 700;
  studioWin = new BrowserWindow({
    x: Math.round(display.x + (display.width - width) / 2),
    y: Math.round(display.y + (display.height - height) / 2),
    width,
    height,
    minWidth: 780,
    minHeight: 580,
    show: false,
    title: 'Studio — Personnalisation & Stickers',
    backgroundColor: '#11111b',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'renderer', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  const htmlPath = path.join(__dirname, '..', 'renderer', 'index.html');
  studioWin.loadFile(htmlPath, { query: { studio: '1', tab } });
  studioWin.once('ready-to-show', () => {
    bringStudioToFront();
  });
  studioWin.on('blur', () => {
    scheduleSurfaceRefresh();
  });
  studioWin.on('closed', () => {
    studioWin = null;
    scheduleSurfaceRefresh();
  });
}

function broadcastConfig() {
  const payload = getClientState();
  for (const win of windows.values()) {
    if (!win.isDestroyed()) {
      win.setMovable(!config.locked);
      if (config.locked) win.setFocusable(false);
      win.webContents.send('config-updated', payload);
    }
  }
  for (const win of stickerWindows.values()) {
    if (!win.isDestroyed()) {
      // Strictly click-through unless in Edit Mode (same personalization mode as widgets)
      win.setIgnoreMouseEvents(Boolean(config.locked));
      win.setMovable(!config.locked);
      win.setFocusable(false);
      win.webContents.send('config-updated', payload);
    }
  }
  if (studioWin && !studioWin.isDestroyed()) {
    studioWin.webContents.send('config-updated', payload);
  }
}

function applyZOrder() {
  const floating = peekMode || !config.locked;
  if (floating) {
    // Detach GWLP_HWNDPARENT from Progman first so windows can rise cleanly above all apps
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
    // Re-apply full WS_EX_TOOLWINDOW + GWLP_HWNDPARENT = Progman + ~WS_EX_APPWINDOW + HWND_BOTTOM
    // and push the live HWND list to the kernel Virtual Desktop switch watcher!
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
  // Sync standard widgets
  for (const name of Object.keys(WIDGET_META)) {
    const shouldShow = !config.gameMode && Boolean(config.widgets[name]?.enabled);
    const existing = windows.get(name);
    if (shouldShow) {
      if (!existing || existing.isDestroyed()) {
        createWidgetWindow(name);
      } else if (!existing.isVisible()) {
        existing.showInactive();
      }
    } else if (existing && !existing.isDestroyed()) {
      if (config.gameMode) existing.hide();
      else existing.close();
    }
  }

  // Sync decorative stickers
  const activeIds = new Set();
  for (const stk of config.stickers || []) {
    activeIds.add(stk.id);
    const shouldShow = !config.gameMode && stk.enabled !== false;
    const existing = stickerWindows.get(stk.id);
    if (shouldShow) {
      if (!existing || existing.isDestroyed()) {
        createStickerWindow(stk);
      } else if (!existing.isVisible()) {
        existing.showInactive();
      }
    } else if (existing && !existing.isDestroyed()) {
      if (config.gameMode) existing.hide();
      else existing.close();
    }
  }

  // Close windows of deleted stickers
  for (const [id, win] of stickerWindows.entries()) {
    if (!activeIds.has(id)) {
      if (!win.isDestroyed()) win.close();
      stickerWindows.delete(id);
    }
  }

  broadcastConfig();
  applyZOrder();
  rebuildTrayMenu();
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
  for (const name of Object.keys(WIDGET_META)) {
    const def = DEFAULT_CONFIG.widgets[name];
    config.widgets[name] = {
      ...config.widgets[name],
      x: def.x,
      y: def.y,
      width: def.width,
      height: def.height
    };
    const win = windows.get(name);
    if (win && !win.isDestroyed()) {
      win.setBounds(clampBounds(def, WIDGET_META[name].minW, WIDGET_META[name].minH));
    }
  }
  saveConfig(config);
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
      saveConfig(config);
      syncWindows();
    }
  }));

  const isEditing = !config.locked;
  const menu = Menu.buildFromTemplate([
    { label: 'Hypr / Adwaita Widgets', enabled: false },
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
      label: config.gameMode ? '▶ Reprendre les widgets (Mode Jeu actif)' : '🎮 Mode Jeu (Pause / Masquer tout)',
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
      : `Adwaita Widgets (Collés au bureau · ${PEEK_SHORTCUT})`
  );
  tray.setContextMenu(menu);
}

// IPC Handlers
ipcMain.handle('get-config', () => getClientState());

ipcMain.handle('update-config', (_event, patch) => {
  config = deepMerge(config, patch);
  if (Array.isArray(patch.stocks)) config.stocks = patch.stocks;
  if (Array.isArray(patch.notes)) config.notes = patch.notes;
  if (Array.isArray(patch.stickers)) config.stickers = patch.stickers;
  if (Array.isArray(patch.shortcuts)) config.shortcuts = patch.shortcuts;
  saveConfig(config);
  syncWindows();
  return getClientState();
});

ipcMain.handle('open-external', (_event, targetUrl) => {
  const s = String(targetUrl || '').trim();
  if (/^https?:\/\//i.test(s)) {
    shell.openExternal(s);
    return true;
  }
  return false;
});

ipcMain.handle('toggle-edit-mode', () => {
  setEditMode(config.locked);
  return getClientState();
});

ipcMain.handle('toggle-peek-mode', () => {
  togglePeekMode();
  return getClientState();
});

ipcMain.handle('reset-positions', () => {
  resetPositions();
  return getClientState();
});

const dragSessions = new Map();
const resizeSessions = new Map();

function persistWindowBounds(win, explicitBounds = null) {
  if (!win || win.isDestroyed()) return;
  const b = explicitBounds || win.getBounds();
  for (const [name, w] of windows.entries()) {
    if (w === win && config.widgets[name]) {
      config.widgets[name] = { ...config.widgets[name], x: b.x, y: b.y, width: b.width, height: b.height };
      saveConfig(config);
      return;
    }
  }
  for (const [id, w] of stickerWindows.entries()) {
    if (w === win) {
      config.stickers = (config.stickers || []).map((s) =>
        s.id === id ? { ...s, x: b.x, y: b.y, width: b.width, height: b.height } : s
      );
      saveConfig(config);
      return;
    }
  }
}

ipcMain.handle('drag-start', (event) => {
  if (config.locked) return false;
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const b = win.getBounds();
  const sz = getStoredWindowSize(win);
  const cur = screen.getCursorScreenPoint();
  dragSessions.set(win.id, { winX: b.x, winY: b.y, width: sz.width, height: sz.height, curX: cur.x, curY: cur.y });
  return true;
});

ipcMain.handle('drag-step', (event) => {
  if (config.locked) return false;
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const s = dragSessions.get(win.id);
  if (!s) return false;
  const cur = screen.getCursorScreenPoint();
  const minSize = win.getMinimumSize();
  const next = clampBounds(
    { x: s.winX + (cur.x - s.curX), y: s.winY + (cur.y - s.curY), width: s.width, height: s.height },
    minSize[0] || 70,
    minSize[1] || 70
  );
  // IMPORTANT: Always use setBounds with FIXED width & height — win.setPosition() grows +1px/frame on Windows fractional DPI (125%/150%)!
  isRefreshingSurface = true;
  try {
    win.setBounds({ x: next.x, y: next.y, width: s.width, height: s.height });
  } finally {
    isRefreshingSurface = false;
  }
  return true;
});

ipcMain.handle('drag-end', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const s = dragSessions.get(win.id);
  dragSessions.delete(win.id);
  const b = win.getBounds();
  persistWindowBounds(win, s ? { x: b.x, y: b.y, width: s.width, height: s.height } : b);
  return true;
});

function getWindowMinSize(win) {
  for (const [name, w] of windows.entries()) {
    if (w === win && WIDGET_META[name]) {
      return { minW: WIDGET_META[name].minW, minH: WIDGET_META[name].minH };
    }
  }
  return { minW: 60, minH: 60 };
}

ipcMain.handle('resize-start', (event) => {
  if (config.locked) return false;
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const b = win.getBounds();
  const sz = getStoredWindowSize(win);
  const cur = screen.getCursorScreenPoint();
  const { minW, minH } = getWindowMinSize(win);
  // Reset Electron's internal minimum size (on Windows, resizable:false can lock getMinimumSize() to the current size!)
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

ipcMain.handle('resize-step', (event) => {
  if (config.locked) return false;
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const s = resizeSessions.get(win.id);
  if (!s) return false;
  const cur = screen.getCursorScreenPoint();
  const display = screen.getPrimaryDisplay().bounds;
  const maxW = Math.max(s.minW, display.x + display.width - s.winX);
  const maxH = Math.max(s.minH, display.y + display.height - s.winY);
  const nextW = Math.round(Math.max(s.minW, Math.min(maxW, s.startW + (cur.x - s.curX))));
  const nextH = Math.round(Math.max(s.minH, Math.min(maxH, s.startH + (cur.y - s.curY))));
  isRefreshingSurface = true;
  try {
    win.setBounds({ x: s.winX, y: s.winY, width: nextW, height: nextH });
  } finally {
    isRefreshingSurface = false;
  }
  s.lastW = nextW;
  s.lastH = nextH;
  return true;
});

ipcMain.handle('resize-end', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return false;
  const s = resizeSessions.get(win.id);
  resizeSessions.delete(win.id);
  const b = win.getBounds();
  persistWindowBounds(win, s && s.lastW ? { x: s.winX, y: s.winY, width: s.lastW, height: s.lastH } : b);
  return true;
});

ipcMain.handle('set-input-focus', (event, enabled) => {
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

ipcMain.handle('open-studio', (_event, tab = 'style') => {
  openStudioWindow(tab);
  return true;
});

ipcMain.handle('pick-sticker-image', async () => {
  const res = await dialog.showOpenDialog(studioWin || undefined, {
    title: 'Choisir une image ou un GIF animé pour le sticker',
    properties: ['openFile'],
    filters: [
      { name: 'Images & GIF animés', extensions: ['png', 'gif', 'webp', 'svg', 'jpg', 'jpeg', 'apng'] }
    ]
  });
  if (res.canceled || !res.filePaths?.length) return null;

  const src = res.filePaths[0];
  const ext = path.extname(src) || '.png';
  const base = path.basename(src, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32);
  const fileName = `${base}-${Date.now()}${ext}`;
  const dir = ensureStickersDir();
  const dest = path.join(dir, fileName);
  fs.copyFileSync(src, dest);
  return { fileName, displayName: path.basename(src, ext), srcUrl: pathToFileURL(dest).href };
});

ipcMain.handle('add-sticker', (_event, sticker) => {
  const display = screen.getPrimaryDisplay().workArea;
  const count = (config.stickers || []).length;
  const size = Math.max(70, Math.min(380, Number(sticker.size || 140)));
  const created = {
    id: `stk-${Date.now()}`,
    name: sticker.name || 'Sticker',
    kind: sticker.kind || 'builtin',
    value: sticker.value || 'jinx-cloud',
    anim: sticker.anim || 'bob',
    finish: sticker.finish || 'vinyl-white',
    opacity: sticker.opacity ?? 0.95,
    rotation: Number(sticker.rotation || 0),
    color: sticker.color || '#ff2e97',
    color2: sticker.color2 || '#33ccff',
    glow: Number(sticker.glow ?? 30),
    speed: Number(sticker.speed ?? 1),
    flipX: Boolean(sticker.flipX),
    enabled: true,
    x: Math.round(display.x + display.width - size - 48 - (count % 4) * 32),
    y: Math.round(display.y + 64 + (count % 4) * 36),
    width: size,
    height: size
  };
  config.stickers = [...(config.stickers || []), created];
  saveConfig(config);
  syncWindows();
  return getClientState();
});

ipcMain.handle('update-sticker', (_event, { id, patch }) => {
  config.stickers = (config.stickers || []).map((s) => {
    if (s.id !== id) return s;
    const next = { ...s, ...patch };
    if (patch.size) {
      const sz = Math.max(70, Math.min(420, Number(patch.size)));
      next.width = sz;
      next.height = sz;
      const win = stickerWindows.get(id);
      if (win && !win.isDestroyed()) {
        const b = win.getBounds();
        win.setBounds(clampBounds({ x: b.x, y: b.y, width: sz, height: sz }, 70, 70));
      }
    }
    return next;
  });
  saveConfig(config);
  syncWindows();
  return getClientState();
});

ipcMain.handle('delete-sticker', (_event, id) => {
  config.stickers = (config.stickers || []).filter((s) => s.id !== id);
  saveConfig(config);
  syncWindows();
  return getClientState();
});

ipcMain.handle('get-stocks', async (_event, { symbols, force } = {}) => {
  if (config.gameMode) return [];
  return getQuotes(symbols || config.stocks, Boolean(force));
});

ipcMain.handle('get-weather', async (_event, { city, force } = {}) => {
  if (config.gameMode) return null;
  return getWeather(city || config.city, Boolean(force));
});

ipcMain.handle('get-system', () => {
  if (config.gameMode) return null;
  return getSystemStats();
});

ipcMain.handle('hide-widget', (_event, name) => {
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

const editTriggerPath   = path.join(os.tmpdir(), 'adwaita-widgets-edit.trigger');
const studioTriggerPath = path.join(os.tmpdir(), 'adwaita-widgets-studio.trigger');

function startExternalTriggerWatcher() {
  for (const p of [editTriggerPath, studioTriggerPath]) {
    try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {}
  }
  setInterval(() => {
    try {
      if (fs.existsSync(editTriggerPath)) {
        fs.unlinkSync(editTriggerPath);
        setEditMode(config.locked);
      }
      if (fs.existsSync(studioTriggerPath)) {
        const tab = fs.readFileSync(studioTriggerPath, 'utf8').trim() || 'style';
        fs.unlinkSync(studioTriggerPath);
        openStudioWindow(tab);
      }
    } catch {}
  }, 400);
}

app.whenReady().then(() => {
  if (process.platform === 'darwin' && app.dock) {
    app.dock.hide();
  }

  startPinHelper();

  globalShortcut.register(PEEK_SHORTCUT, () => {
    togglePeekMode();
  });

  globalShortcut.register(STUDIO_SHORTCUT, () => {
    openStudioWindow('stickers');
  });

  tray = new Tray(createTrayIcon());
  tray.on('click', () => {
    tray.popUpContextMenu();
  });

  startExternalTriggerWatcher();

  app.on('browser-window-blur', () => {
    scheduleSurfaceRefresh();
  });

  const startDelay = process.platform === 'linux' ? 300 : 0;
  waitForPinHelper().then(() => {
    setTimeout(() => {
      syncWindows();
    }, startDelay);
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (pinHelper && pinHelper.stdin && !pinHelper.stdin.destroyed) {
    try { pinHelper.stdin.write('exit\n'); } catch {}
  }
});

app.on('window-all-closed', (e) => {
  e.preventDefault();
});
