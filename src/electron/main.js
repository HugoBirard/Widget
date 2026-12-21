const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, screen } = require('electron');
const { loadConfig, saveConfig, DEFAULT_CONFIG, deepMerge } = require('../shared/config');
const { getQuotes } = require('../shared/finance');
const { getWeather } = require('../shared/weather');
const { getSystemStats } = require('../shared/system');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let config = loadConfig();
let tray = null;
const windows = new Map();

const WIDGET_META = {
  clock:  { title: 'Horloge & Météo', minW: 270, minH: 190 },
  stocks: { title: 'Bourse & Crypto', minW: 290, minH: 240 },
  system: { title: 'Monitoring PC',   minW: 260, minH: 185 },
  notes:  { title: 'Notes & To-Do',   minW: 260, minH: 220 }
};

function createTrayIcon() {
  const pngPath = path.join(__dirname, '..', 'renderer', 'assets', 'icon.png');
  const img = nativeImage.createFromPath(pngPath);
  return img.resize({ width: 16, height: 16 });
}

function clampBounds(bounds) {
  const display = screen.getPrimaryDisplay().bounds;
  const width = Math.min(bounds.width || 320, display.width);
  const height = Math.min(bounds.height || 240, display.height);
  const x = Math.max(display.x, Math.min(bounds.x ?? display.x + 22, display.x + display.width - width));
  const y = Math.max(display.y, Math.min(bounds.y ?? display.y + 44, display.y + display.height - height));
  return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
}

function createWidgetWindow(name) {
  if (windows.has(name)) {
    const existing = windows.get(name);
    if (!existing.isDestroyed()) {
      existing.showInactive();
      return existing;
    }
  }

  const wCfg = config.widgets[name] || DEFAULT_CONFIG.widgets[name];
  const meta = WIDGET_META[name];
  const bounds = clampBounds(wCfg);

  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    minWidth: meta.minW,
    minHeight: meta.minH,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: !config.locked,
    movable: !config.locked,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: false,
    show: false,
    title: `Adwaita Widget — ${meta.title}`,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (process.platform === 'darwin' || process.platform === 'linux') {
    try {
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
    } catch {
      // ignore if unsupported
    }
  }

  const htmlPath = path.join(__dirname, '..', 'renderer', 'index.html');
  win.loadFile(htmlPath, { query: { widget: name } });

  win.once('ready-to-show', () => {
    if (!config.gameMode && config.widgets[name]?.enabled) {
      win.showInactive();
    }
  });

  let saveTimer = null;
  const scheduleBoundsSave = () => {
    if (win.isDestroyed() || config.locked) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (win.isDestroyed()) return;
      const b = win.getBounds();
      config.widgets[name] = {
        ...config.widgets[name],
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height
      };
      saveConfig(config);
    }, 250);
  };

  win.on('moved', scheduleBoundsSave);
  win.on('resized', scheduleBoundsSave);
  win.on('closed', () => {
    windows.delete(name);
  });

  windows.set(name, win);
  return win;
}

function broadcastConfig() {
  for (const win of windows.values()) {
    if (!win.isDestroyed()) {
      win.setMovable(!config.locked);
      win.setResizable(!config.locked);
      win.webContents.send('config-updated', config);
    }
  }
}

function syncWindows() {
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
      if (config.gameMode) {
        existing.hide();
      } else {
        existing.close();
      }
    }
  }
  broadcastConfig();
  rebuildTrayMenu();
}

function setEditMode(enabled) {
  config.locked = !enabled;
  saveConfig(config);
  broadcastConfig();
  rebuildTrayMenu();
  // Bring widgets gently forward when entering edit mode so user can immediately reposition them
  if (enabled && !config.gameMode) {
    for (const win of windows.values()) {
      if (!win.isDestroyed() && win.isVisible()) {
        win.showInactive();
      }
    }
  }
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
      win.setBounds(clampBounds(def));
    }
  }
  saveConfig(config);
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
      : isEditing
      ? 'Adwaita Widgets — Mode modification actif'
      : 'Adwaita Widgets (Verrouillés)'
  );
  tray.setContextMenu(menu);
}

// IPC Handlers
ipcMain.handle('get-config', () => config);

ipcMain.handle('update-config', (_event, patch) => {
  config = deepMerge(config, patch);
  if (Array.isArray(patch.stocks)) config.stocks = patch.stocks;
  if (Array.isArray(patch.notes)) config.notes = patch.notes;
  saveConfig(config);
  syncWindows();
  return config;
});

ipcMain.handle('toggle-edit-mode', () => {
  setEditMode(config.locked);
  return config;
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

// External trigger file allows the Hyprland Clock Hub (or hotkeys/scripts) to toggle Edit Mode
const editTriggerPath = path.join(os.tmpdir(), 'adwaita-widgets-edit.trigger');
function startExternalTriggerWatcher() {
  try {
    if (fs.existsSync(editTriggerPath)) fs.unlinkSync(editTriggerPath);
  } catch {}
  setInterval(() => {
    try {
      if (fs.existsSync(editTriggerPath)) {
        fs.unlinkSync(editTriggerPath);
        setEditMode(config.locked);
      }
    } catch {}
  }, 300);
}

app.whenReady().then(() => {
  if (process.platform === 'darwin' && app.dock) {
    app.dock.hide();
  }

  tray = new Tray(createTrayIcon());
  tray.on('click', () => {
    tray.popUpContextMenu();
  });

  startExternalTriggerWatcher();

  const startDelay = process.platform === 'linux' ? 300 : 0;
  setTimeout(() => {
    syncWindows();
  }, startDelay);
});

app.on('window-all-closed', (e) => {
  e.preventDefault();
});
