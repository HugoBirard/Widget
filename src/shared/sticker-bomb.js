// =============================================================================
// STICKER-BOMB WALLPAPER GENERATOR (2560x1600, 0% vide, 100% personnalisable)
// Génère un fond d'écran Sticker-Bomb HD à partir de la sélection exacte de
// l'utilisateur (stickers du catalogue, favoris, ou stickers locaux du bureau)
// et l'applique nativement sous Windows (0% GPU / 0 Mo RAM).
// =============================================================================

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { pathToFileURL } = require('url');
const { STICKERS_DIR } = require('./config');
const { isAllowedStickerUrl, hasValidImageMagicBytes, fetchAllowedStickerImage } = require('./sticker-catalog');

const POWERSHELL_EXE = path.join(
  process.env.SystemRoot || 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe'
);

const WALLPAPERS_ROOT = path.join(os.homedir(), 'Pictures', 'Sticker-Wallpapers');
const FAVORITES_DIR = path.join(WALLPAPERS_ROOT, 'Mes-Fonds');
const CACHE_DIR = path.join(WALLPAPERS_ROOT, '.cache');
const HTML_DIR = path.join(WALLPAPERS_ROOT, '.html');
const STICKER_LIBRARY_DIR = path.join(os.homedir(), 'Pictures', 'Stickers');

const ALLOWED_WALLPAPER_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const IMAGE_MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml'
};

function resolveContainedFile(baseDir, candidatePath, allowedExts = null) {
  if (!baseDir || !candidatePath || typeof candidatePath !== 'string' || candidatePath.includes('\0')) {
    return null;
  }
  try {
    if (!fs.existsSync(baseDir) || !fs.existsSync(candidatePath)) return null;
    const realBase = fs.realpathSync(baseDir);
    const realTarget = fs.realpathSync(candidatePath);
    const rel = path.relative(realBase, realTarget);
    if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
      return null;
    }
    const stat = fs.statSync(realTarget);
    if (!stat.isFile()) return null;
    if (allowedExts && !allowedExts.has(path.extname(realTarget).toLowerCase())) {
      return null;
    }
    return realTarget;
  } catch {
    return null;
  }
}

function fileToDataUri(filePath) {
  try {
    const ext = path.extname(filePath).toLowerCase();
    const mime = IMAGE_MIME_BY_EXT[ext];
    if (!mime) return null;
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size < 16 || stat.size > 10 * 1024 * 1024) return null;
    const buf = fs.readFileSync(filePath);
    if (ext !== '.svg' && !hasValidImageMagicBytes(buf)) return null;
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

function escapeHtmlAttr(val) {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
];

function findBrowserExe() {
  for (const p of EDGE_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function ensureDirs() {
  fs.mkdirSync(FAVORITES_DIR, { recursive: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.mkdirSync(HTML_DIR, { recursive: true });
}

function listWallpapers() {
  ensureDirs();
  try {
    return fs
      .readdirSync(FAVORITES_DIR)
      .filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f))
      .sort()
      .map((fileName) => {
        const fullPath = path.join(FAVORITES_DIR, fileName);
        const stat = fs.statSync(fullPath);
        return {
          fileName,
          name: path.basename(fileName, path.extname(fileName)).replace(/^\d+-/, '').replace(/[-_]+/g, ' '),
          fullPath,
          srcUrl: `${pathToFileURL(fullPath).href}?t=${Math.floor(stat.mtimeMs)}`,
          mtimeMs: stat.mtimeMs
        };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
  } catch {
    return [];
  }
}

function applyWallpaperFile(fileNameOrPath) {
  return new Promise((resolve) => {
    ensureDirs();
    if (!fileNameOrPath || typeof fileNameOrPath !== 'string' || fileNameOrPath.includes('\0')) {
      return resolve({ ok: false, error: 'Chemin invalide' });
    }
    const candidate = path.isAbsolute(fileNameOrPath)
      ? path.resolve(fileNameOrPath)
      : path.resolve(FAVORITES_DIR, fileNameOrPath);
    const safePath = resolveContainedFile(FAVORITES_DIR, candidate, ALLOWED_WALLPAPER_EXTS);
    if (!safePath) {
      return resolve({ ok: false, error: 'Image introuvable ou hors dossier autorisé' });
    }
    if (process.platform !== 'win32') {
      return resolve({ ok: true, path: safePath, note: 'Sauvegardé (application manuelle sur cet OS)' });
    }

    const psArgs = [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-WindowStyle', 'Hidden',
      '-Command',
      `Set-ItemProperty 'HKCU:\\Control Panel\\Desktop' WallpaperStyle '10'; Set-ItemProperty 'HKCU:\\Control Panel\\Desktop' TileWallpaper '0'; Add-Type 'using System;using System.Runtime.InteropServices;public class Wp{[DllImport("user32.dll",CharSet=CharSet.Auto)]public static extern int SystemParametersInfo(int a,int b,string c,int d);}'; [Wp]::SystemParametersInfo(20,0,$env:ADWAITA_WALLPAPER_PATH,3)|Out-Null`
    ];

    execFile(
      POWERSHELL_EXE,
      psArgs,
      { windowsHide: true, timeout: 12000, env: { ...process.env, ADWAITA_WALLPAPER_PATH: safePath } },
      (err) => {
        if (err) return resolve({ ok: false, error: err.message });
        resolve({ ok: true, path: safePath });
      }
    );
  });
}

async function resolveStickerToLocalUri(entry, stickersDir) {
  if (!entry || typeof entry !== 'object') return null;
  const allowedLocalDirs = [stickersDir, STICKERS_DIR, STICKER_LIBRARY_DIR, CACHE_DIR].filter(Boolean);
  const allowedLocalExts = new Set(Object.keys(IMAGE_MIME_BY_EXT));

  const tryContainedLocal = (rawPath) => {
    if (!rawPath || typeof rawPath !== 'string' || rawPath.includes('\0')) return null;
    for (const baseDir of allowedLocalDirs) {
      const candidate = path.isAbsolute(rawPath) ? path.resolve(rawPath) : path.resolve(baseDir, rawPath);
      const contained = resolveContainedFile(baseDir, candidate, allowedLocalExts);
      if (contained) return fileToDataUri(contained);
    }
    return null;
  };

  // 1. Local file path (strictly contained in STICKERS_DIR, STICKER_LIBRARY_DIR, or CACHE_DIR)
  // Raw file:// srcUrl is explicitly rejected.
  if (entry.localPath) {
    const dataUri = tryContainedLocal(entry.localPath);
    if (dataUri) return dataUri;
  }
  if (
    entry.value &&
    typeof entry.value === 'string' &&
    !entry.value.startsWith('http') &&
    !entry.value.startsWith('data:') &&
    !entry.value.startsWith('file:')
  ) {
    const dataUri = tryContainedLocal(entry.value);
    if (dataUri) return dataUri;
  }

  // 2. Remote HTTPS URL (catalog) -> cache locally & embed as data URI
  const rawUrl = String(entry.url || entry.u || '').trim();
  if (!rawUrl || !isAllowedStickerUrl(rawUrl)) return null;
  const downloadUrl = /cdn\.shopify\.com/i.test(rawUrl)
    ? rawUrl.replace(/([?&])width=\d+/i, '$1width=520')
    : rawUrl;
  if (!isAllowedStickerUrl(downloadUrl)) return null;

  const ext = /\.webp(\?|$)/i.test(downloadUrl) ? '.webp' : '.png';
  const hash = crypto.createHash('sha1').update(downloadUrl).digest('hex').slice(0, 16);
  const dest = path.join(CACHE_DIR, `${hash}${ext}`);

  const cachedPath = resolveContainedFile(CACHE_DIR, dest, allowedLocalExts);
  if (cachedPath && fs.statSync(cachedPath).size > 1500) {
    const dataUri = fileToDataUri(cachedPath);
    if (dataUri) return dataUri;
  }

  const buf = await fetchAllowedStickerImage(downloadUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36',
      Accept: 'image/png,image/webp,image/*;q=0.8'
    },
    minBytes: 1500,
    maxBytes: 10 * 1024 * 1024,
    timeoutMs: 10000
  });
  if (!buf) return null;
  try {
    ensureDirs();
    fs.writeFileSync(dest, buf);
    const mime = IMAGE_MIME_BY_EXT[ext] || 'image/png';
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

function buildPlacements(uris, width, height, density = 'dense', seed = Date.now()) {
  // PRNG déterministe (Mulberry32)
  let a = Number(seed) >>> 0;
  const rand = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const randRange = (min, max) => min + rand() * (max - min);
  const shuffle = (arr) => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const pool = shuffle(uris);
  let idx = 0;
  const nextUri = () => {
    const u = pool[idx % pool.length];
    idx++;
    return u;
  };

  const layerPresets = {
    normal: [
      [7, 11, 140, 380, 470, 20, 0],
      [7, 11, 80,  260, 340, 26, 1],
      [5,  8, 20,  210, 280, 22, 2]
    ],
    dense: [
      [8, 13, 180, 440, 540, 18, 0],
      [9, 14, 120, 320, 410, 24, 1],
      [8, 12,  80, 255, 335, 28, 2],
      [6, 10,  40, 215, 285, 26, 2],
      [4,  7,   0, 195, 260, 20, 3]
    ],
    ultra: [
      [9, 14, 180, 450, 560, 18, 0],
      [10, 15, 120, 300, 390, 26, 1],
      [9, 13,  80, 230, 305, 30, 2],
      [7, 11,  30, 185, 250, 28, 2],
      [5,  8,   0, 175, 230, 22, 3]
    ]
  };

  const layers = layerPresets[density] || layerPresets.dense;
  const placements = [];

  for (const [rows, cols, pad, smin, smax, rmax, layer] of layers) {
    const cellW = (width + pad * 2) / cols;
    const cellH = (height + pad * 2) / rows;
    const cells = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) cells.push([r, c]);
    }
    for (const [r, c] of shuffle(cells)) {
      const cx = -pad + (c + 0.5) * cellW + randRange(-cellW * 0.24, cellW * 0.24);
      const cy = -pad + (r + 0.5) * cellH + randRange(-cellH * 0.24, cellH * 0.24);
      const size = Math.round(randRange(smin, smax));
      const rot = randRange(-rmax, rmax);
      placements.push({ uri: nextUri(), cx, cy, size, rot, layer });
    }
  }
  return placements;
}

async function generateStickerBomb(options = {}, stickersDir = null) {
  ensureDirs();
  const browserExe = findBrowserExe();
  if (!browserExe) {
    return { ok: false, error: 'Edge/Chrome introuvable pour le rendu HD.' };
  }

  const rawItems = Array.isArray(options.items) ? options.items.slice(0, 500) : [];
  if (rawItems.length === 0) {
    return { ok: false, error: 'Sélectionne au moins 1 sticker avant de générer.' };
  }

  // Téléchargement / résolution en parallèle par lots de 16
  const resolvedUris = [];
  for (let i = 0; i < rawItems.length; i += 16) {
    const batch = rawItems.slice(i, i + 16);
    const results = await Promise.all(batch.map((it) => resolveStickerToLocalUri(it, stickersDir)));
    for (const u of results) {
      if (u) resolvedUris.push(u);
    }
  }

  if (resolvedUris.length === 0) {
    return { ok: false, error: 'Aucun sticker valide n’a pu être chargé.' };
  }

  const width = Math.max(640, Math.min(7680, Math.round(Number(options.width) || 2560)));
  const height = Math.max(640, Math.min(7680, Math.round(Number(options.height) || 1600)));
  const density = ['normal', 'dense', 'ultra'].includes(options.density) ? options.density : 'dense';
  const colorMode = ['natural', 'vivid', 'neon'].includes(options.colorMode) ? options.colorMode : 'vivid';
  const whiteRim = options.whiteRim !== false;
  const seed = Number(options.seed) || Date.now();

  const colorFilters = {
    natural: 'saturate(1.05) contrast(1.02) brightness(1.01)',
    vivid: 'saturate(1.26) contrast(1.07) brightness(1.05)',
    neon: 'saturate(1.42) contrast(1.12) brightness(1.07)'
  };

  const rimCss = whiteRim
    ? 'drop-shadow(3px 0 0 #ffffff) drop-shadow(-3px 0 0 #ffffff) drop-shadow(0 3px 0 #ffffff) drop-shadow(0 -3px 0 #ffffff) drop-shadow(2px 2px 0 #ffffff) drop-shadow(-2px -2px 0 #ffffff) drop-shadow(0 7px 12px rgba(0,0,0,0.58))'
    : 'drop-shadow(0 7px 12px rgba(0,0,0,0.58))';

  const placements = buildPlacements(resolvedUris, width, height, density, seed);
  const imgsHtml = placements
    .map((p) => {
      const left = (p.cx - p.size / 2).toFixed(1);
      const top = (p.cy - p.size / 2).toFixed(1);
      return `<img class="st l${p.layer}" src="${escapeHtmlAttr(p.uri)}" style="left:${left}px;top:${top}px;width:${p.size}px;height:${p.size}px;transform:rotate(${p.rot.toFixed(1)}deg);" />`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'none';"><style>
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:${width}px; height:${height}px; overflow:hidden; background:linear-gradient(135deg,#ff4655 0%,#ffb703 35%,#00f5d4 70%,#8338ec 100%); }
#stage { position:relative; width:${width}px; height:${height}px; overflow:hidden; filter:${colorFilters[colorMode]}; }
.st { position:absolute; object-fit:contain; image-rendering:high-quality; filter:${rimCss}; }
.l0 { filter:drop-shadow(0 4px 8px rgba(0,0,0,0.45)); }
</style></head>
<body><div id="stage">${imgsHtml}</div></body></html>`;

  const slug =
    String(options.name || 'Mon-Sticker-Bomb')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'Mon-Sticker-Bomb';

  const fileName = `${slug}-${String(Date.now()).slice(-4)}.png`;
  const htmlPath = path.join(HTML_DIR, `${slug}.html`);
  const outPath = path.join(FAVORITES_DIR, fileName);
  fs.writeFileSync(htmlPath, html, 'utf8');

  const renderOk = await new Promise((resolve) => {
    execFile(
      browserExe,
      [
        '--headless=new',
        '--hide-scrollbars',
        `--window-size=${width},${height}`,
        '--force-device-scale-factor=1',
        '--virtual-time-budget=7000',
        `--screenshot=${outPath}`,
        pathToFileURL(htmlPath).href
      ],
      { windowsHide: true, timeout: 65000 },
      (err) => {
        if (err || !fs.existsSync(outPath) || fs.statSync(outPath).size < 40000) {
          return resolve(false);
        }
        resolve(true);
      }
    );
  });

  if (!renderOk) {
    return { ok: false, error: 'Le rendu PNG 2560×1600 a échoué.' };
  }

  let applied = false;
  if (options.applyNow !== false) {
    const applyRes = await applyWallpaperFile(outPath);
    applied = Boolean(applyRes.ok);
  }

  return {
    ok: true,
    fileName,
    path: outPath,
    srcUrl: `${pathToFileURL(outPath).href}?t=${Date.now()}`,
    stickersUsed: resolvedUris.length,
    totalPlaced: placements.length,
    applied,
    wallpapers: listWallpapers()
  };
}

module.exports = {
  WALLPAPERS_ROOT,
  FAVORITES_DIR,
  listWallpapers,
  applyWallpaperFile,
  resolveStickerToLocalUri,
  generateStickerBomb
};
