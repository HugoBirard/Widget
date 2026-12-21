// =============================================================================
// MODULE 2 — STICKERS (Indépendant : activable/désactivable via config.modules.stickers)
// Gère le cycle de vie des stickers décoratifs (vectoriels, images/GIF, texte néon),
// strictement click-through en mode verrouillé et éditables en mode personnalisation.
// =============================================================================

const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { dialog, screen } = require('electron');

function createStickersModule(ctx) {
  const {
    getConfig,
    saveConfig,
    ensureStickersDir,
    stickersDir,
    clampBounds,
    createDesktopSurfaceWindow,
    sendWindowsToDesktopBottom,
    isPeekMode,
    getStudioWindow
  } = ctx;

  const windows = new Map(); // stickerId -> BrowserWindow

  function isModuleEnabled() {
    const cfg = getConfig();
    return cfg.modules?.stickers !== false;
  }

  function resolveUrls(stickers) {
    return (stickers || []).map((s) => {
      if (
        s.kind === 'image' &&
        s.value &&
        !s.value.startsWith('http') &&
        !s.value.startsWith('data:') &&
        !s.value.startsWith('file:')
      ) {
        const fullPath = path.isAbsolute(s.value) ? s.value : path.join(stickersDir, s.value);
        return { ...s, srcUrl: fs.existsSync(fullPath) ? pathToFileURL(fullPath).href : '' };
      }
      return { ...s, srcUrl: s.value || '' };
    });
  }

  function createStickerWindow(sticker) {
    const cfg = getConfig();
    if (windows.has(sticker.id)) {
      const existing = windows.get(sticker.id);
      if (!existing.isDestroyed()) {
        existing.showInactive();
        if (!isPeekMode() && cfg.locked) sendWindowsToDesktopBottom([existing]);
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
        const cur = getConfig();
        cur.stickers = (cur.stickers || []).map((s) =>
          s.id === sticker.id ? { ...s, x: b.x, y: b.y, width: b.width, height: b.height } : s
        );
        saveConfig(cur);
      },
      onClosed: () => windows.delete(sticker.id)
    });

    windows.set(sticker.id, win);
    return win;
  }

  function sync() {
    const cfg = getConfig();
    const masterOn = !cfg.gameMode && isModuleEnabled();
    const activeIds = new Set();

    for (const stk of cfg.stickers || []) {
      activeIds.add(stk.id);
      const shouldShow = masterOn && stk.enabled !== false;
      const existing = windows.get(stk.id);
      if (shouldShow) {
        if (!existing || existing.isDestroyed()) {
          createStickerWindow(stk);
        } else if (!existing.isVisible()) {
          existing.showInactive();
        }
      } else if (existing && !existing.isDestroyed()) {
        if (cfg.gameMode || !isModuleEnabled()) existing.hide();
        else existing.close();
      }
    }

    for (const [id, win] of windows.entries()) {
      if (!activeIds.has(id)) {
        if (!win.isDestroyed()) win.close();
        windows.delete(id);
      }
    }
  }

  function broadcast(payload) {
    const cfg = getConfig();
    for (const win of windows.values()) {
      if (!win.isDestroyed()) {
        win.setIgnoreMouseEvents(Boolean(cfg.locked));
        win.setMovable(!cfg.locked);
        win.setFocusable(false);
        win.webContents.send('config-updated', payload);
      }
    }
  }

  async function pickImage() {
    const res = await dialog.showOpenDialog(getStudioWindow() || undefined, {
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
  }

  function add(sticker) {
    const cfg = getConfig();
    const display = screen.getPrimaryDisplay().workArea;
    const count = (cfg.stickers || []).length;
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
    cfg.stickers = [...(cfg.stickers || []), created];
    // Auto-enable stickers module if user explicitly adds a sticker
    if (!cfg.modules) cfg.modules = { widgets: true, stickers: true };
    cfg.modules.stickers = true;
    saveConfig(cfg);
    return created;
  }

  function update(id, patch) {
    const cfg = getConfig();
    cfg.stickers = (cfg.stickers || []).map((s) => {
      if (s.id !== id) return s;
      const next = { ...s, ...patch };
      if (patch.size) {
        const sz = Math.max(70, Math.min(420, Number(patch.size)));
        next.width = sz;
        next.height = sz;
        const win = windows.get(id);
        if (win && !win.isDestroyed()) {
          const b = win.getBounds();
          win.setBounds(clampBounds({ x: b.x, y: b.y, width: sz, height: sz }, 70, 70));
        }
      }
      return next;
    });
    saveConfig(cfg);
  }

  function remove(id) {
    const cfg = getConfig();
    cfg.stickers = (cfg.stickers || []).filter((s) => s.id !== id);
    saveConfig(cfg);
  }

  function getStoredSize(win) {
    const cfg = getConfig();
    for (const [id, w] of windows.entries()) {
      if (w === win) {
        const stk = (cfg.stickers || []).find((s) => s.id === id);
        if (stk) return { width: stk.width, height: stk.height };
      }
    }
    return null;
  }

  function persistBounds(win, bounds) {
    const cfg = getConfig();
    for (const [id, w] of windows.entries()) {
      if (w === win) {
        cfg.stickers = (cfg.stickers || []).map((s) =>
          s.id === id ? { ...s, x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height } : s
        );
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
    windows,
    isModuleEnabled,
    resolveUrls,
    createStickerWindow,
    sync,
    broadcast,
    pickImage,
    add,
    update,
    remove,
    getStoredSize,
    persistBounds,
    getWindows
  };
}

module.exports = { createStickersModule };
