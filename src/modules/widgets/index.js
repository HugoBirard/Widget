// =============================================================================
// MODULE 1 — WIDGETS (Indépendant : activable/désactivable via config.modules.widgets)
// Gère le cycle de vie des 7 widgets bureau : Horloge & Météo, Bourse & Crypto,
// Monitoring PC, Notes & To-Do, Focus & Pomodoro, Raccourcis Rapides, Objectif & Citation.
// =============================================================================

const WIDGET_META = {
  clock:     { title: 'Horloge & Météo',         minW: 220, minH: 130 },
  stocks:    { title: 'Bourse & Crypto',         minW: 230, minH: 160 },
  system:    { title: 'Monitoring PC',           minW: 220, minH: 130 },
  notes:     { title: 'Notes & To-Do',           minW: 220, minH: 160 },
  pomodoro:  { title: 'Focus & Pomodoro',        minW: 230, minH: 185 },
  launcher:  { title: 'Raccourcis Rapides',      minW: 230, minH: 150 },
  quote:     { title: 'Objectif & Inspiration',  minW: 230, minH: 145 },
  media:     { title: 'Lecteur Média / Spotify', minW: 240, minH: 135 },
  countdown: { title: 'Deadlines & Compteur',    minW: 230, minH: 145 }
};

function createWidgetsModule(ctx) {
  const {
    getConfig,
    saveConfig,
    defaultConfig,
    clampBounds,
    createDesktopSurfaceWindow,
    sendWindowsToDesktopBottom,
    isPeekMode,
    isEffectiveGameMode = () => Boolean(getConfig().gameMode)
  } = ctx;

  const windows = new Map(); // widgetName -> BrowserWindow

  function isModuleEnabled() {
    const cfg = getConfig();
    return cfg.modules?.widgets !== false;
  }

  function createWidgetWindow(name) {
    const cfg = getConfig();
    if (windows.has(name)) {
      const existing = windows.get(name);
      if (!existing.isDestroyed()) {
        existing.showInactive();
        if (!isPeekMode() && cfg.locked) sendWindowsToDesktopBottom([existing]);
        return existing;
      }
    }

    const wCfg = cfg.widgets[name] || defaultConfig.widgets[name];
    const meta = WIDGET_META[name];
    const bounds = clampBounds(wCfg, meta.minW, meta.minH);

    const win = createDesktopSurfaceWindow({
      id: name,
      title: `Adwaita Widget — ${meta.title}`,
      bounds,
      minW: meta.minW,
      minH: meta.minH,
      query: { widget: name },
      clickThrough: false,
      onBoundsChange: (b) => {
        const cur = getConfig();
        cur.widgets[name] = { ...cur.widgets[name], x: b.x, y: b.y, width: b.width, height: b.height };
        saveConfig(cur);
      },
      onClosed: () => windows.delete(name)
    });

    windows.set(name, win);
    return win;
  }

  function sync() {
    const cfg = getConfig();
    const paused = isEffectiveGameMode();
    const masterOn = !paused && isModuleEnabled();
    for (const name of Object.keys(WIDGET_META)) {
      const shouldShow = masterOn && Boolean(cfg.widgets[name]?.enabled);
      const existing = windows.get(name);
      if (shouldShow) {
        if (!existing || existing.isDestroyed()) {
          createWidgetWindow(name);
        } else if (!existing.isVisible()) {
          existing.showInactive();
        }
      } else if (existing && !existing.isDestroyed()) {
        if (paused || !isModuleEnabled()) existing.hide();
        else existing.close();
      }
    }
  }

  function broadcast(payload) {
    const cfg = getConfig();
    for (const win of windows.values()) {
      if (!win.isDestroyed()) {
        win.setMovable(!cfg.locked);
        if (cfg.locked) win.setFocusable(false);
        win.webContents.send('config-updated', payload);
      }
    }
  }

  function resetPositions() {
    const cfg = getConfig();
    for (const name of Object.keys(WIDGET_META)) {
      const def = defaultConfig.widgets[name];
      cfg.widgets[name] = {
        ...cfg.widgets[name],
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
    saveConfig(cfg);
  }

  function getStoredSize(win) {
    const cfg = getConfig();
    for (const [name, w] of windows.entries()) {
      if (w === win && cfg.widgets[name]) {
        return { width: cfg.widgets[name].width, height: cfg.widgets[name].height };
      }
    }
    return null;
  }

  function getMinSize(win) {
    for (const [name, w] of windows.entries()) {
      if (w === win && WIDGET_META[name]) {
        return { minW: WIDGET_META[name].minW, minH: WIDGET_META[name].minH };
      }
    }
    return null;
  }

  function persistBounds(win, bounds) {
    const cfg = getConfig();
    for (const [name, w] of windows.entries()) {
      if (w === win && cfg.widgets[name]) {
        cfg.widgets[name] = { ...cfg.widgets[name], x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
        saveConfig(cfg);
        return true;
      }
    }
    return false;
  }

  function getWindows() {
    return [...windows.values()];
  }

  return {
    META: WIDGET_META,
    windows,
    isModuleEnabled,
    createWidgetWindow,
    sync,
    broadcast,
    resetPositions,
    getStoredSize,
    getMinSize,
    persistBounds,
    getWindows
  };
}

module.exports = { WIDGET_META, createWidgetsModule };
