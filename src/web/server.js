// Zero-dependency standalone web server for universal OS compatibility
// Full API parity with Electron mode (Windows, Linux, macOS, BSD, ChromeOS, Lively Wallpaper)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadConfig, saveConfig, STICKERS_DIR, applyConfigPatch, ensureStickerGroups } = require('../shared/config');
const { WIDGET_META, BUILTIN_PROFILES } = require('../shared/widget-registry');
const { getQuotes } = require('../shared/finance');
const { getWeather } = require('../shared/weather');
const { getSystemStats } = require('../shared/system');
const { getAgentsSnapshot } = require('../shared/agents');
const { getRecapSnapshot, getRecapDocument, resolveRecapFile, markRecapOpened, setRecapReadState } = require('../shared/recaps');
const { getMediaStatus, controlMedia } = require('../shared/media');
const { getCatalogMeta, resolveCatalogItemAsync, queryCatalogAsync, isAllowedStickerUrl } = require('../shared/sticker-catalog');

const PORT = Number(process.env.PORT || 4173);
const RENDERER_DIR = path.resolve(__dirname, '..', 'renderer');
const SHARED_DIR = path.resolve(__dirname, '..', 'shared');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.json': 'application/json; charset=utf-8'
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none';"
};

const MAX_BODY_BYTES = 2 * 1024 * 1024;
const IMAGE_EXTS = new Set(['.png', '.gif', '.webp', '.svg', '.jpg', '.jpeg', '.apng']);
const ALLOWED_STICKER_KINDS = new Set(['builtin', 'image', 'text']);
const ALLOWED_CROP_SHAPES = new Set(['free', 'rounded', 'circle', 'hex']);
const ALLOWED_SHARPNESS = new Set(['auto', 'hd', 'pixel']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const SAFE_AGENT_OPT_KEYS = ['filterMode', 'recentHours', 'maxAgents', 'activityLogLimit', 'sortBy', 'showSubagents', 'showThinking'];

function getBoundPort(server, req) {
  const addr = server && typeof server.address === 'function' ? server.address() : null;
  if (addr && typeof addr === 'object' && addr.port) return addr.port;
  return req.socket?.localPort || PORT;
}

function isHostAllowed(req, boundPort) {
  const host = String(req.headers.host || '').trim().toLowerCase();
  if (!host) return false;
  const allowed = new Set([`127.0.0.1:${boundPort}`, `localhost:${boundPort}`]);
  if (Number(boundPort) === 80) {
    allowed.add('127.0.0.1');
    allowed.add('localhost');
  }
  return allowed.has(host);
}

function isLocalOriginAllowed(req, boundPort) {
  if (!isHostAllowed(req, boundPort)) return false;

  const secFetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') return false;

  const origin = String(req.headers.origin || '').trim().toLowerCase();
  if (origin) {
    const allowedOrigins = new Set([`http://127.0.0.1:${boundPort}`, `http://localhost:${boundPort}`]);
    if (Number(boundPort) === 80) {
      allowedOrigins.add('http://127.0.0.1');
      allowedOrigins.add('http://localhost');
    }
    if (!allowedOrigins.has(origin)) return false;
  }

  return true;
}

function safeDecodeURIComponent(str) {
  try {
    return decodeURIComponent(str);
  } catch {
    return null;
  }
}

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampOpacity(val, fallback = 0.96) {
  return clampNum(val, 0, 1, fallback);
}

function isValidWebImageStickerValue(rawVal) {
  const val = String(rawVal || '').trim();
  if (!val || val.includes('\0')) return false;
  if (/^file:/i.test(val)) return false;
  if (/^https?:\/\//i.test(val)) return isAllowedStickerUrl(val);
  if (/^data:image\//i.test(val)) return true;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(val)) return false;
  if (val.includes('..') || val.includes('/') || val.includes('\\')) return false;
  const ext = path.extname(val).toLowerCase();
  return IMAGE_EXTS.has(ext);
}

function resolveWebStickerSrcUrl(s) {
  if (!s || s.kind !== 'image' || !s.value) return s?.value || '';
  const val = String(s.value).trim();
  if (/^https?:\/\//i.test(val)) {
    return isAllowedStickerUrl(val) ? val : '';
  }
  if (/^data:image\//i.test(val)) {
    return val;
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(val)) {
    return '';
  }
  if (val.includes('..') || val.includes('/') || val.includes('\\') || val.includes('\0')) {
    return '';
  }
  const name = path.basename(val);
  if (!IMAGE_EXTS.has(path.extname(name).toLowerCase())) return '';
  return `/stickers/${encodeURIComponent(name)}`;
}

function sanitizeStickerPatch(raw, existing = null) {
  const out = {};
  if (!raw || typeof raw !== 'object') return { ok: true, patch: out };
  const has = (k) => Object.prototype.hasOwnProperty.call(raw, k);

  if (has('name')) out.name = String(raw.name || 'Sticker').slice(0, 80);
  if (has('kind')) {
    const k = String(raw.kind);
    if (!ALLOWED_STICKER_KINDS.has(k)) return { ok: false, error: 'Invalid sticker kind' };
    out.kind = k;
  }
  const nextKind = out.kind || existing?.kind || 'builtin';
  if (has('value')) {
    const val = String(raw.value ?? '');
    if (nextKind === 'image' && !isValidWebImageStickerValue(val)) {
      return { ok: false, error: 'Disallowed image sticker URL or path' };
    }
    out.value = val;
  } else if (has('kind') && nextKind === 'image' && !isValidWebImageStickerValue(existing?.value)) {
    return { ok: false, error: 'Disallowed image sticker URL or path' };
  }
  if (has('anim')) out.anim = String(raw.anim || 'none').replace(/[^a-z0-9-]/gi, '').slice(0, 32) || 'none';
  if (has('finish')) out.finish = String(raw.finish || 'clean').replace(/[^a-z0-9-]/gi, '').slice(0, 32) || 'clean';
  if (has('opacity')) out.opacity = clampOpacity(raw.opacity, 0.96);
  if (has('rotation')) out.rotation = clampNum(raw.rotation, -360, 360, 0);
  if (has('color') && HEX_COLOR_RE.test(String(raw.color || '').trim())) out.color = String(raw.color).trim();
  if (has('color2') && HEX_COLOR_RE.test(String(raw.color2 || '').trim())) out.color2 = String(raw.color2).trim();
  if (has('glow')) out.glow = clampNum(raw.glow, 0, 100, 0);
  if (has('speed')) out.speed = clampNum(raw.speed, 0.4, 2.5, 1);
  if (has('flipX')) out.flipX = Boolean(raw.flipX);
  if (has('flipY')) out.flipY = Boolean(raw.flipY);
  if (has('pixelated')) out.pixelated = Boolean(raw.pixelated);
  if (has('sharpness') && ALLOWED_SHARPNESS.has(raw.sharpness)) out.sharpness = raw.sharpness;
  if (has('cropShape') && ALLOWED_CROP_SHAPES.has(raw.cropShape)) out.cropShape = raw.cropShape;
  if (has('reactive')) out.reactive = Boolean(raw.reactive);
  if (has('enabled')) out.enabled = Boolean(raw.enabled);
  if (has('x')) out.x = Math.round(clampNum(raw.x, -10000, 10000, existing?.x ?? 100));
  if (has('y')) out.y = Math.round(clampNum(raw.y, -10000, 10000, existing?.y ?? 100));
  if (has('width')) out.width = Math.round(clampNum(raw.width, 60, 600, existing?.width ?? 140));
  if (has('height')) out.height = Math.round(clampNum(raw.height, 60, 600, existing?.height ?? 140));
  if (has('size')) {
    const sz = Math.round(clampNum(raw.size, 60, 600, existing?.width ?? 140));
    out.width = sz;
    out.height = sz;
  }
  return { ok: true, patch: out };
}

function pickSafeAgentOptions(disp, overrides = {}) {
  const out = {};
  for (const key of SAFE_AGENT_OPT_KEYS) {
    if (overrides[key] !== undefined && overrides[key] !== null) {
      out[key] = overrides[key];
    } else if (disp && Object.prototype.hasOwnProperty.call(disp, key) && disp[key] !== undefined) {
      out[key] = disp[key];
    }
  }
  return out;
}

function sanitizeRecapSnapshotForWeb(snap) {
  if (!snap || typeof snap !== 'object') return snap;
  const out = { ...snap };
  delete out.dir;
  if (out.latest && typeof out.latest === 'object') {
    const latest = { ...out.latest };
    delete latest.fullPath;
    out.latest = latest;
  }
  return out;
}

function sanitizeRecapDocForWeb(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const out = { ...doc };
  if (out.report && typeof out.report === 'object') {
    const report = { ...out.report };
    delete report.fullPath;
    out.report = report;
  }
  if (out.snapshot) out.snapshot = sanitizeRecapSnapshotForWeb(out.snapshot);
  return out;
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const contentType = String(req.headers['content-type'] || '').trim().toLowerCase();
    if (!/^application\/json(?:\s*;|$)/.test(contentType)) {
      const err = new Error('Content-Type must be application/json');
      err.statusCode = 415;
      reject(err);
      return;
    }

    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        req.pause();
        const err = new Error('Payload too large');
        err.statusCode = 413;
        reject(err);
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function isInsideDir(baseDir, targetPath) {
  const base = process.platform === 'win32' ? baseDir.toLowerCase() : baseDir;
  const target = process.platform === 'win32' ? targetPath.toLowerCase() : targetPath;
  const rel = path.relative(base, target);
  return Boolean(rel) && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

function resolveContainedRealPath(baseDir, targetPath) {
  try {
    if (!isInsideDir(path.resolve(baseDir), path.resolve(targetPath))) return null;
    const lst = fs.lstatSync(targetPath);
    if (lst.isSymbolicLink() || !lst.isFile()) return null;
    const realBase = fs.realpathSync(baseDir);
    const realTarget = fs.realpathSync(targetPath);
    if (!isInsideDir(realBase, realTarget)) return null;
    return realTarget;
  } catch {
    return null;
  }
}

let config = loadConfig();

function formatWebConfig() {
  return {
    ...config,
    modules: {
      widgets: config.modules?.widgets !== false,
      stickers: config.modules?.stickers !== false
    },
    builtinProfiles: BUILTIN_PROFILES,
    stickerCatalogMeta: getCatalogMeta(),
    stickers: (config.stickers || []).map((s) => ({
      ...s,
      srcUrl: resolveWebStickerSrcUrl(s)
    }))
  };
}

function createWebServer() {
  const server = http.createServer(async (req, res) => {
    try {
      const boundPort = getBoundPort(server, req);

      // Strict Host validation on ALL HTTP methods including GET (blocks DNS rebinding)
      if (!isHostAllowed(req, boundPort)) {
        return sendJson(res, 403, { error: 'Forbidden host' });
      }

      const url = new URL(req.url, `http://127.0.0.1:${boundPort}`);

      // Block cross-site / cross-origin requests on all /api/* & /stickers/* routes and mutating endpoints
      if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/stickers/') || ['POST', 'PATCH', 'DELETE', 'PUT'].includes(req.method)) {
        if (!isLocalOriginAllowed(req, boundPort)) {
          return sendJson(res, 403, { error: 'Forbidden cross-origin request' });
        }
      }

      if (url.pathname === '/api/config' && req.method === 'GET') {
        return sendJson(res, 200, formatWebConfig());
      }

      if (url.pathname === '/api/config' && req.method === 'POST') {
        const patch = await readBody(req);
        config = applyConfigPatch(config, patch);
        saveConfig(config);
        return sendJson(res, 200, formatWebConfig());
      }

      if (url.pathname === '/api/stickers' && req.method === 'POST') {
        const sticker = await readBody(req);
        const kind = sticker?.kind === undefined ? 'builtin' : String(sticker.kind);
        if (!ALLOWED_STICKER_KINDS.has(kind)) {
          return sendJson(res, 400, { error: 'Invalid sticker kind' });
        }
        const value = sticker?.value === undefined ? (kind === 'builtin' ? 'jinx-cloud' : '') : String(sticker.value);
        if (kind === 'image' && !isValidWebImageStickerValue(value)) {
          return sendJson(res, 400, { error: 'Disallowed image sticker URL or path' });
        }
        const sz = Math.round(clampNum(sticker?.size ?? 140, 60, 600, 140));
        const created = {
          id: `stk-${Date.now()}`,
          name: String(sticker?.name || 'Sticker').slice(0, 80),
          kind,
          value,
          anim: String(sticker?.anim || 'none').replace(/[^a-z0-9-]/gi, '').slice(0, 32) || 'none',
          finish: String(sticker?.finish || 'white-outline').replace(/[^a-z0-9-]/gi, '').slice(0, 32) || 'white-outline',
          opacity: clampOpacity(sticker?.opacity, 0.96),
          rotation: clampNum(sticker?.rotation ?? 0, -360, 360, 0),
          color: HEX_COLOR_RE.test(String(sticker?.color || '').trim()) ? String(sticker.color).trim() : '#ff2e97',
          color2: HEX_COLOR_RE.test(String(sticker?.color2 || '').trim()) ? String(sticker.color2).trim() : '#33ccff',
          glow: clampNum(sticker?.glow ?? 0, 0, 100, 0),
          speed: clampNum(sticker?.speed ?? 1, 0.4, 2.5, 1),
          flipX: Boolean(sticker?.flipX),
          flipY: Boolean(sticker?.flipY),
          cropShape: ALLOWED_CROP_SHAPES.has(sticker?.cropShape) ? sticker.cropShape : 'free',
          reactive: Boolean(sticker?.reactive),
          enabled: true,
          x: 100,
          y: 100,
          width: sz,
          height: sz
        };
        config.stickers = [...(config.stickers || []), created];
        saveConfig(config);
        return sendJson(res, 200, formatWebConfig());
      }

      if (url.pathname === '/api/stickers/group/switch' && req.method === 'POST') {
        const { groupIndex } = await readBody(req);
        ensureStickerGroups(config);
        const nextIdx = Number(groupIndex);
        if (Number.isInteger(nextIdx) && nextIdx >= 0 && nextIdx <= 2) {
          config.stickerGroups[config.activeStickerGroup].stickers = structuredClone(config.stickers || []);
          config.activeStickerGroup = nextIdx;
          config.stickers = structuredClone(config.stickerGroups[nextIdx].stickers || []);
          saveConfig(config);
        }
        return sendJson(res, 200, formatWebConfig());
      }

      if (url.pathname === '/api/stickers/group/rename' && req.method === 'POST') {
        const { groupIndex, name } = await readBody(req);
        ensureStickerGroups(config);
        const idx = Number(groupIndex);
        const clean = String(name || '').trim().slice(0, 28);
        if (Number.isInteger(idx) && idx >= 0 && idx <= 2 && clean) {
          config.stickerGroups[idx].name = clean;
          saveConfig(config);
        }
        return sendJson(res, 200, formatWebConfig());
      }

      if (url.pathname === '/api/stickers/catalog' && req.method === 'GET') {
        const resCat = await queryCatalogAsync({
          q: url.searchParams.get('q') || '',
          style: url.searchParams.get('style') || 'all',
          license: url.searchParams.get('license') || 'all',
          animOnly: url.searchParams.get('animOnly') === '1' || url.searchParams.get('animOnly') === 'true',
          animFilter: url.searchParams.get('animFilter') || undefined,
          mode: url.searchParams.get('mode') || undefined,
          page: Number(url.searchParams.get('page') || 1),
          pageSize: Number(url.searchParams.get('pageSize') || 48)
        });
        return sendJson(res, 200, resCat);
      }

      if (url.pathname === '/api/stickers/catalog' && req.method === 'POST') {
        const { itemId } = await readBody(req);
        const item = await resolveCatalogItemAsync(itemId);
        if (item && isAllowedStickerUrl(item.u)) {
          config.stickers = [
            ...(config.stickers || []),
            {
              id: `stk-${Date.now()}`,
              name: item.n || 'Sticker',
              kind: 'image',
              value: item.u,
              anim: 'none',
              finish: item.s === 'valorant' ? 'white-outline' : 'clean',
              pixelated: Boolean(item.px),
              opacity: 1,
              rotation: 0,
              color: '#ff2e97',
              color2: '#33ccff',
              glow: 0,
              speed: 1,
              flipX: false,
              flipY: false,
              cropShape: 'free',
              reactive: false,
              enabled: true,
              x: 120,
              y: 120,
              width: item.s === 'pixel' ? 136 : 165,
              height: item.s === 'pixel' ? 136 : 165
            }
          ];
          saveConfig(config);
        }
        return sendJson(res, 200, formatWebConfig());
      }

      if (url.pathname.startsWith('/api/stickers/')) {
        const rest = url.pathname.slice('/api/stickers/'.length);
        const [rawId, action] = rest.split('/');
        const id = safeDecodeURIComponent(rawId);
        if (id === null) return sendJson(res, 400, { error: 'Invalid URI encoding' });

        if (action === 'duplicate' && req.method === 'POST') {
          const src = (config.stickers || []).find((s) => s.id === id);
          if (src) {
            config.stickers = [...config.stickers, { ...src, id: `stk-${Date.now()}`, name: `${src.name || 'Sticker'} (copie)` }];
            saveConfig(config);
          }
          return sendJson(res, 200, formatWebConfig());
        }
        if (action === 'reorder' && req.method === 'POST') {
          const { dir } = await readBody(req);
          const arr = [...(config.stickers || [])];
          const idx = arr.findIndex((s) => s.id === id);
          const target = dir === 'up' ? idx - 1 : idx + 1;
          if (idx !== -1 && target >= 0 && target < arr.length) {
            [arr[idx], arr[target]] = [arr[target], arr[idx]];
            config.stickers = arr;
            saveConfig(config);
          }
          return sendJson(res, 200, formatWebConfig());
        }
        if (!action && req.method === 'PATCH') {
          const existing = (config.stickers || []).find((s) => s.id === id);
          const rawPatch = await readBody(req);
          if (!existing) return sendJson(res, 404, { error: 'Sticker not found' });
          const sanitized = sanitizeStickerPatch(rawPatch, existing);
          if (!sanitized.ok) return sendJson(res, 400, { error: sanitized.error });
          config.stickers = (config.stickers || []).map((s) => (s.id === id ? { ...s, ...sanitized.patch } : s));
          saveConfig(config);
          return sendJson(res, 200, formatWebConfig());
        }
        if (!action && req.method === 'DELETE') {
          config.stickers = (config.stickers || []).filter((s) => s.id !== id);
          saveConfig(config);
          return sendJson(res, 200, formatWebConfig());
        }
      }

      if (url.pathname === '/api/profiles' && req.method === 'POST') {
        const { name } = await readBody(req);
        const snap = {
          id: `prof-${Date.now()}`,
          name: String(name || '').trim() || `Profil ${(config.profiles || []).length + 1}`,
          appearance: structuredClone(config.appearance),
          modules: structuredClone(config.modules || { widgets: true, stickers: true }),
          widgets: structuredClone(config.widgets),
          stickers: structuredClone(config.stickers || [])
        };
        config.profiles = [...(config.profiles || []), snap];
        saveConfig(config);
        return sendJson(res, 200, formatWebConfig());
      }

      if (url.pathname.startsWith('/api/profiles/')) {
        const rest = url.pathname.slice('/api/profiles/'.length);
        const [rawId, action] = rest.split('/');
        const id = safeDecodeURIComponent(rawId);
        if (id === null) return sendJson(res, 400, { error: 'Invalid URI encoding' });
        if (action === 'apply' && req.method === 'POST') {
          const builtin = BUILTIN_PROFILES.find((p) => p.id === id);
          if (builtin) {
            config.appearance = { ...config.appearance, ...builtin.appearance };
            config.modules = { ...builtin.modules };
            for (const k of Object.keys(WIDGET_META)) {
              if (config.widgets[k]) config.widgets[k].enabled = builtin.enabledWidgets.includes(k);
            }
            saveConfig(config);
          } else {
            const custom = (config.profiles || []).find((p) => p.id === id);
            if (custom) {
              if (custom.appearance) config.appearance = { ...config.appearance, ...custom.appearance };
              if (custom.modules) config.modules = { ...custom.modules };
              if (custom.widgets) config.widgets = applyConfigPatch(config.widgets, custom.widgets);
              if (Array.isArray(custom.stickers)) config.stickers = structuredClone(custom.stickers);
              saveConfig(config);
            }
          }
          return sendJson(res, 200, formatWebConfig());
        }
        if (!action && req.method === 'DELETE') {
          config.profiles = (config.profiles || []).filter((p) => p.id !== id);
          saveConfig(config);
          return sendJson(res, 200, formatWebConfig());
        }
      }

      if (url.pathname.startsWith('/stickers/')) {
        const decoded = safeDecodeURIComponent(url.pathname.slice('/stickers/'.length));
        if (decoded === null) return sendJson(res, 400, { error: 'Invalid URI encoding' });
        const name = path.basename(decoded);
        const full = path.resolve(STICKERS_DIR, name);
        const realTarget = resolveContainedRealPath(STICKERS_DIR, full);
        if (realTarget) {
          const ext = path.extname(realTarget).toLowerCase();
          res.writeHead(200, {
            ...SECURITY_HEADERS,
            'Content-Security-Policy': "default-src 'none'; sandbox; style-src 'unsafe-inline';",
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
          });
          return fs.createReadStream(realTarget).pipe(res);
        }
        res.writeHead(404, SECURITY_HEADERS);
        return res.end('Not Found');
      }

      if (url.pathname === '/shared/widget-registry.js') {
        const regPath = resolveContainedRealPath(SHARED_DIR, path.join(SHARED_DIR, 'widget-registry.js'));
        if (!regPath) {
          res.writeHead(404, SECURITY_HEADERS);
          return res.end('Not Found');
        }
        res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': MIME_TYPES['.js'] });
        return fs.createReadStream(regPath).pipe(res);
      }

      if (url.pathname === '/api/stocks') {
        const symbolsParam = url.searchParams.get('symbols');
        const force = url.searchParams.get('force') === '1';
        const symbols = (symbolsParam ? symbolsParam.split(',').filter(Boolean) : (config.stocks || [])).slice(0, 30);
        const quotes = await getQuotes(symbols, force);
        return sendJson(res, 200, quotes);
      }

      if (url.pathname === '/api/weather') {
        const city = url.searchParams.get('city') || config.city;
        const force = url.searchParams.get('force') === '1';
        const data = await getWeather(city, force);
        return sendJson(res, 200, data);
      }

      if (url.pathname === '/api/system') {
        return sendJson(res, 200, getSystemStats());
      }

      if (url.pathname === '/api/agents' && req.method === 'GET') {
        const disp = config.display?.agents || {};
        const safeOpts = pickSafeAgentOptions(disp, {
          filterMode: url.searchParams.get('filterMode') || undefined,
          sortBy: url.searchParams.get('sortBy') || undefined,
          maxAgents: url.searchParams.has('maxAgents') ? Number(url.searchParams.get('maxAgents')) : undefined
        });
        return sendJson(res, 200, getAgentsSnapshot(safeOpts));
      }

      if (url.pathname === '/api/recaps' && req.method === 'GET') {
        return sendJson(res, 200, sanitizeRecapSnapshotForWeb(getRecapSnapshot(config.recapState)));
      }

      if (url.pathname === '/api/recaps/doc' && req.method === 'GET') {
        const file = url.searchParams.get('file') || null;
        return sendJson(res, 200, sanitizeRecapDocForWeb(getRecapDocument(file, config.recapState)));
      }

      if (url.pathname === '/api/recaps/open' && req.method === 'POST') {
        const { fileName } = await readBody(req);
        const report = resolveRecapFile(fileName || null);
        if (!report) return sendJson(res, 404, { ok: false, snapshot: sanitizeRecapSnapshotForWeb(getRecapSnapshot(config.recapState)) });
        config.recapState = markRecapOpened(config.recapState, report);
        saveConfig(config);
        return sendJson(res, 200, { ok: true, fileName: report.fileName, snapshot: sanitizeRecapSnapshotForWeb(getRecapSnapshot(config.recapState)) });
      }

      if (url.pathname === '/api/recaps/toggle-read' && req.method === 'POST') {
        const { fileName, isRead } = await readBody(req);
        const report = resolveRecapFile(fileName || null);
        if (!report) return sendJson(res, 404, { ok: false, snapshot: sanitizeRecapSnapshotForWeb(getRecapSnapshot(config.recapState)) });
        const snapBefore = getRecapSnapshot(config.recapState);
        const current = (snapBefore.reports || []).find((r) => r.fileName === report.fileName);
        const nextRead = typeof isRead === 'boolean' ? isRead : !(current && current.opened);
        config.recapState = setRecapReadState(config.recapState, report, nextRead);
        saveConfig(config);
        return sendJson(res, 200, { ok: true, opened: nextRead, snapshot: sanitizeRecapSnapshotForWeb(getRecapSnapshot(config.recapState)) });
      }

      if (url.pathname === '/api/media' && req.method === 'GET') {
        const force = url.searchParams.get('force') === '1';
        return sendJson(res, 200, await getMediaStatus(force));
      }

      if (url.pathname === '/api/media/control' && req.method === 'POST') {
        const { action } = await readBody(req);
        return sendJson(res, 200, { ok: await controlMedia(action) });
      }

      const decodedPath = safeDecodeURIComponent(url.pathname);
      if (decodedPath === null) return sendJson(res, 400, { error: 'Invalid URI encoding' });
      const filePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
      const resolved = path.resolve(RENDERER_DIR, filePath);
      const realStatic = resolveContainedRealPath(RENDERER_DIR, resolved);
      if (!realStatic) {
        res.writeHead(404, SECURITY_HEADERS);
        return res.end('Not Found');
      }

      const ext = path.extname(realStatic).toLowerCase();
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(realStatic).pipe(res);
    } catch (err) {
      if (err && err.statusCode === 413) {
        res.writeHead(413, {
          ...SECURITY_HEADERS,
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          Connection: 'close'
        });
        res.end(JSON.stringify({ error: 'Payload too large' }), () => {
          try { req.destroy(); } catch {}
        });
        return;
      }
      if (err && err.statusCode === 415) {
        return sendJson(res, 415, { error: 'Unsupported Media Type: expected application/json' });
      }
      if (err && err.statusCode === 400) {
        return sendJson(res, 400, { error: 'Invalid request' });
      }
      sendJson(res, 500, { error: 'Internal server error' });
    }
  });
  return server;
}

if (require.main === module) {
  const server = createWebServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`\n  Hypr / Adwaita Widgets (Mode Web universel)`);
    console.log(`  Dashboard : http://127.0.0.1:${PORT}`);
    console.log(`  Studio    : http://127.0.0.1:${PORT}/?studio=1\n`);
  });
}

module.exports = { createWebServer };
