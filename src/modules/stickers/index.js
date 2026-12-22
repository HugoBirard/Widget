// =============================================================================
// MODULE 2 — STICKERS (Indépendant : activable/désactivable via config.modules.stickers)
// Gère le cycle de vie des stickers décoratifs (vectoriels, images/GIF, texte néon),
// strictement click-through en mode verrouillé et éditables en mode personnalisation.
// =============================================================================

const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile } = require('child_process');
const { pathToFileURL } = require('url');
const { dialog, screen, shell } = require('electron');
const { resolveCatalogItemAsync, queryCatalogAsync, getCatalogMeta, isAllowedStickerUrl } = require('../../shared/sticker-catalog');

const STICKER_LIBRARY_DIR = path.join(os.homedir(), 'Pictures', 'Stickers');
const IMAGE_EXTS = new Set(['.png', '.gif', '.webp', '.svg', '.jpg', '.jpeg', '.apng']);
const STATIC_UPSCALE_EXTS = new Set(['.png', '.jpg', '.jpeg']);
const UPSCALE_SCRIPT = path.join(__dirname, '..', 'electron', 'upscale-sticker.ps1');

function upscaleStaticImage(inputPath, outputPath = inputPath, targetMin = 960) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32' || !fs.existsSync(UPSCALE_SCRIPT) || !fs.existsSync(inputPath)) {
      return resolve({ ok: false });
    }
    const ext = path.extname(inputPath).toLowerCase();
    if (!STATIC_UPSCALE_EXTS.has(ext)) return resolve({ ok: false, skipped: true });
    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', UPSCALE_SCRIPT, '-InputPath', inputPath, '-OutputPath', outputPath, '-TargetMin', String(targetMin)],
      { windowsHide: true, timeout: 10000 },
      (err, stdout) => {
        if (err) return resolve({ ok: false });
        const info = String(stdout || '').trim();
        resolve({ ok: true, info, upscaled: info.includes(':hd(') });
      }
    );
  });
}

function createStickersModule(ctx) {
  const {
    getConfig,
    saveConfig,
    ensureStickersDir,
    stickersDir,
    clampBounds,
    setWindowBoundsForced = (win, b) => win.setBounds(b),
    createDesktopSurfaceWindow,
    sendWindowsToDesktopBottom,
    isPeekMode,
    getStudioWindow,
    isEffectiveGameMode = () => Boolean(getConfig().gameMode)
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

    const bounds = clampBounds(sticker, 60, 60);
    const win = createDesktopSurfaceWindow({
      id: sticker.id,
      title: `Adwaita Sticker — ${sticker.name || sticker.id}`,
      bounds,
      minW: 60,
      minH: 60,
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
    const paused = isEffectiveGameMode();
    const masterOn = !paused && isModuleEnabled();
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
        if (paused || !isModuleEnabled()) existing.hide();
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

  function ensureLibraryDir() {
    fs.mkdirSync(STICKER_LIBRARY_DIR, { recursive: true });
    return STICKER_LIBRARY_DIR;
  }

  function listLibrary() {
    ensureLibraryDir();
    try {
      return fs
        .readdirSync(STICKER_LIBRARY_DIR)
        .filter((f) => IMAGE_EXTS.has(path.extname(f).toLowerCase()))
        .sort()
        .map((fileName) => {
          const fullPath = path.join(STICKER_LIBRARY_DIR, fileName);
          const cleanName = path
            .basename(fileName, path.extname(fileName))
            .replace(/^\d+[-_\s]*/, '')
            .replace(/[-_]+/g, ' ')
            .replace(/\b\w/g, (m) => m.toUpperCase());
          return {
            fileName,
            name: cleanName || fileName,
            srcUrl: pathToFileURL(fullPath).href
          };
        });
    } catch {
      return [];
    }
  }

  function importFromLibrary(fileName) {
    const safeName = path.basename(String(fileName || ''));
    const src = path.join(STICKER_LIBRARY_DIR, safeName);
    if (!safeName || !fs.existsSync(src)) return null;
    const ext = path.extname(safeName) || '.png';
    const base = path.basename(safeName, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 36);
    const destName = `${base}-${Date.now()}${ext}`;
    const dest = path.join(ensureStickersDir(), destName);
    fs.copyFileSync(src, dest);
    const displayName = path
      .basename(safeName, ext)
      .replace(/^\d+[-_\s]*/, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (m) => m.toUpperCase());
    return add({
      name: displayName || 'Sticker',
      kind: 'image',
      value: destName,
      anim: 'none',
      finish: 'clean',
      glow: 0,
      size: 165,
      opacity: 1
    });
  }

  async function importFromCatalog(itemId) {
    const item = await resolveCatalogItemAsync(itemId);
    if (!item || !item.u) return null;

    const extMatch = String(item.u).match(/\.(gif|webp|png|jpg|jpeg)(?:\?|$)/i);
    const ext = extMatch ? `.${extMatch[1].toLowerCase()}` : '.png';
    const safeSlug = String(item.n || item.id)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || item.id;
    const libName = `cat-${item.s}-${safeSlug}-${item.id.replace(/[^a-zA-Z0-9]/g, '').slice(-6)}${ext}`;
    const libDest = path.join(ensureLibraryDir(), libName);

    // Download once into local Pictures/Stickers (reused offline forever afterwards!)
    // Upgrade Shopify / B-SIDE LABEL images to 1200px HD on download so enlarging stays razor-sharp!
    const downloadUrl = /cdn\.shopify\.com/i.test(item.u)
      ? item.u.replace(/([?&])width=\d+/i, '$1width=1200')
      : item.u;
    if (!isAllowedStickerUrl(downloadUrl)) return null;
    if (!fs.existsSync(libDest)) {
      try {
        const res = await fetch(downloadUrl, { headers: { 'User-Agent': 'HyprAdwaitaWidgets/1.0' } });
        if (!res.ok) return null;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 100 || buf.length > 10 * 1024 * 1024) return null;
        fs.writeFileSync(libDest, buf);
        // Automatically HD-upscale small static PNG/JPG catalog stickers (Splatoon, Street Art, B-SIDE) to ~960px!
        if (!item.px && !item.a && STATIC_UPSCALE_EXTS.has(ext.toLowerCase())) {
          await upscaleStaticImage(libDest, libDest, 960);
        }
      } catch {
        return null;
      }
    }

    const destName = `${safeSlug}-${Date.now()}${ext}`;
    const dest = path.join(ensureStickersDir(), destName);
    fs.copyFileSync(libDest, dest);

    const defaultFinish = item.s === 'valorant' ? 'white-outline' : 'clean';
    const defaultSize = item.s === 'pixel' ? 136 : (item.s === 'live' ? 152 : 165);
    return add({
      name: item.n || 'Sticker',
      kind: 'image',
      value: destName,
      anim: 'none',
      finish: defaultFinish,
      pixelated: Boolean(item.px),
      glow: 0,
      size: defaultSize,
      opacity: 1
    });
  }

  function openLibraryFolder() {
    ensureLibraryDir();
    shell.openPath(STICKER_LIBRARY_DIR);
    return STICKER_LIBRARY_DIR;
  }

  async function pickImage() {
    ensureLibraryDir();
    const res = await dialog.showOpenDialog(getStudioWindow() || undefined, {
      title: 'Choisir une image ou un GIF animé pour le sticker',
      defaultPath: STICKER_LIBRARY_DIR,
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
    const size = Math.max(60, Math.min(600, Number(sticker.size || 152)));
    const created = {
      id: `stk-${Date.now()}`,
      name: sticker.name || 'Sticker',
      kind: sticker.kind || 'builtin',
      value: sticker.value || 'jinx-cloud',
      anim: sticker.anim || 'none',
      finish: sticker.finish || 'white-outline',
      opacity: sticker.opacity ?? 0.96,
      rotation: Number(sticker.rotation || 0),
      color: sticker.color || '#ff2e97',
      color2: sticker.color2 || '#33ccff',
      glow: Number(sticker.glow ?? 0),
      speed: Number(sticker.speed ?? 1),
      flipX: Boolean(sticker.flipX),
      flipY: Boolean(sticker.flipY),
      pixelated: Boolean(sticker.pixelated),
      cropShape: sticker.cropShape || 'free',
      reactive: Boolean(sticker.reactive),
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

  let saveDebounceTimer = null;

  function sendToSticker(id, payload) {
    const win = windows.get(id);
    if (win && !win.isDestroyed()) {
      win.webContents.send('config-updated', payload);
    }
  }

  function update(id, patch) {
    const cfg = getConfig();
    const isLive = Boolean(patch && patch._live);
    const cleanPatch = { ...(patch || {}) };
    delete cleanPatch._live;
    cfg.stickers = (cfg.stickers || []).map((s) => {
      if (s.id !== id) return s;
      const next = { ...s, ...cleanPatch };
      if (cleanPatch.size) {
        const sz = Math.max(60, Math.min(600, Number(cleanPatch.size)));
        next.width = sz;
        next.height = sz;
        const win = windows.get(id);
        if (win && !win.isDestroyed()) {
          const b = win.getBounds();
          setWindowBoundsForced(win, clampBounds({ x: b.x, y: b.y, width: sz, height: sz }, 60, 60));
        }
      }
      return next;
    });
    if (isLive) {
      clearTimeout(saveDebounceTimer);
      saveDebounceTimer = setTimeout(() => {
        saveDebounceTimer = null;
        saveConfig(getConfig());
      }, 220);
    } else {
      clearTimeout(saveDebounceTimer);
      saveDebounceTimer = null;
      saveConfig(cfg);
    }
  }

  async function upscale(id) {
    const cfg = getConfig();
    const stk = (cfg.stickers || []).find((s) => s.id === id);
    if (!stk || stk.kind !== 'image' || !stk.value) return { ok: false };
    const srcPath = path.isAbsolute(stk.value) ? stk.value : path.join(stickersDir, stk.value);
    if (!fs.existsSync(srcPath)) return { ok: false };
    const ext = path.extname(srcPath).toLowerCase();
    if (!STATIC_UPSCALE_EXTS.has(ext)) return { ok: false, reason: 'animated' };

    const base = path.basename(srcPath, ext).replace(/-hd\d+$/, '').slice(0, 36);
    const destName = `${base}-hd${Date.now()}.png`;
    const destPath = path.join(ensureStickersDir(), destName);
    fs.copyFileSync(srcPath, destPath);
    const res = await upscaleStaticImage(destPath, destPath, 1024);
    if (!res.ok) {
      try { fs.unlinkSync(destPath); } catch {}
      return { ok: false };
    }
    cfg.stickers = (cfg.stickers || []).map((s) =>
      s.id === id ? { ...s, value: destName, sharpness: 'auto', pixelated: false } : s
    );
    saveConfig(cfg);
    return { ok: true, info: res.info };
  }

  function remove(id) {
    const cfg = getConfig();
    cfg.stickers = (cfg.stickers || []).filter((s) => s.id !== id);
    saveConfig(cfg);
  }

  function duplicate(id) {
    const cfg = getConfig();
    const src = (cfg.stickers || []).find((s) => s.id === id);
    if (!src) return null;
    const copy = {
      ...src,
      id: `stk-${Date.now()}`,
      name: `${src.name || 'Sticker'} (copie)`,
      x: (src.x || 1000) + 28,
      y: (src.y || 120) + 28,
      enabled: true
    };
    cfg.stickers = [...(cfg.stickers || []), copy];
    if (!cfg.modules) cfg.modules = { widgets: true, stickers: true };
    cfg.modules.stickers = true;
    saveConfig(cfg);
    return copy;
  }

  function reorder(id, dir) {
    const cfg = getConfig();
    const arr = [...(cfg.stickers || [])];
    const idx = arr.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= arr.length) return;
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
    cfg.stickers = arr;
    saveConfig(cfg);
  }

  function applyPack(packId) {
    const cfg = getConfig();
    const display = screen.getPrimaryDisplay().workArea;
    const rx = display.x + display.width;
    const packs = {
      arcane: [
        { name: 'Nuage Jinx', kind: 'builtin', value: 'jinx-cloud', anim: 'bob', finish: 'vinyl-white', color: '#ff2e97', color2: '#33ccff', glow: 35, size: 152, x: rx - 210, y: 76 },
        { name: 'Onde Audio', kind: 'builtin', value: 'wave', anim: 'pulse', finish: 'clean', color: '#ff2e97', color2: '#33ccff', glow: 40, size: 220, reactive: true, x: rx - 490, y: 170 },
        { name: 'Éclair Néon', kind: 'builtin', value: 'bolt', anim: 'flicker', finish: 'vinyl-white', color: '#33ccff', color2: '#ff2e97', glow: 35, size: 132, x: rx - 220, y: 360 }
      ],
      tokyo: [
        { name: 'Porte Torii', kind: 'builtin', value: 'torii', anim: 'tilt', finish: 'vinyl-white', color: '#7aa2f7', color2: '#bb9af7', glow: 30, size: 152, x: rx - 220, y: 360 },
        { name: 'Lune Croissant', kind: 'builtin', value: 'moon', anim: 'float', finish: 'clean', color: '#bb9af7', color2: '#7dcfff', glow: 35, size: 136, x: rx - 200, y: 80 },
        { name: 'Sakura', kind: 'builtin', value: 'sakura', anim: 'breathe', finish: 'vinyl-white', color: '#f7768e', color2: '#bb9af7', glow: 25, size: 128, x: rx - 410, y: 140 }
      ],
      minimal: [
        { name: 'Anneaux Orbitaux', kind: 'builtin', value: 'orbit', anim: 'spin', finish: 'clean', color: '#33ccff', color2: '#cba6f7', glow: 20, size: 136, x: rx - 190, y: 80 }
      ]
    };
    const items = packs[packId];
    if (!items) return;
    const now = Date.now();
    cfg.stickers = items.map((it, i) => ({
      id: `stk-${now}-${i}`,
      opacity: 0.94,
      rotation: 0,
      speed: 1,
      flipX: false,
      cropShape: 'free',
      reactive: Boolean(it.reactive),
      enabled: true,
      width: it.size,
      height: it.size,
      ...it
    }));
    if (!cfg.modules) cfg.modules = { widgets: true, stickers: true };
    cfg.modules.stickers = true;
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
    listLibrary,
    importFromLibrary,
    importFromCatalog,
    queryCatalog: queryCatalogAsync,
    getCatalogMeta,
    openLibraryFolder,
    libraryDir: STICKER_LIBRARY_DIR,
    add,
    update,
    upscale,
    sendToSticker,
    remove,
    duplicate,
    reorder,
    applyPack,
    getStoredSize,
    persistBounds,
    getWindows
  };
}

module.exports = { createStickersModule };
