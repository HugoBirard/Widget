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
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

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

function clampOpacity(val, fallback = 0.96) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

function sanitizeStickerPatch(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    out[key] = raw[key];
  }
  if (Object.prototype.hasOwnProperty.call(out, 'opacity')) {
    out.opacity = clampOpacity(out.opacity, 0.96);
  }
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
  const rel = path.relative(baseDir, targetPath);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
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
      srcUrl: s.kind === 'image' && s.value && !s.value.startsWith('http')
        ? `/stickers/${encodeURIComponent(path.basename(s.value))}`
        : s.value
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

      // Block cross-site / cross-origin requests on all /api/* routes (including GET) and mutating endpoints
      if (url.pathname.startsWith('/api/') || ['POST', 'PATCH', 'DELETE', 'PUT'].includes(req.method)) {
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
        const created = {
          id: `stk-${Date.now()}`,
          name: sticker.name || 'Sticker',
          kind: sticker.kind || 'builtin',
          value: sticker.value || 'jinx-cloud',
          anim: sticker.anim || 'none',
          finish: sticker.finish || 'white-outline',
          opacity: clampOpacity(sticker.opacity, 0.96),
          rotation: Number(sticker.rotation || 0),
          color: sticker.color || '#ff2e97',
          color2: sticker.color2 || '#33ccff',
          glow: Number(sticker.glow ?? 0),
          speed: Number(sticker.speed ?? 1),
          flipX: Boolean(sticker.flipX),
          cropShape: sticker.cropShape || 'free',
          reactive: Boolean(sticker.reactive),
          enabled: true,
          x: 100,
          y: 100,
          width: Number(sticker.size || 140),
          height: Number(sticker.size || 140)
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
          const patch = sanitizeStickerPatch(await readBody(req));
          config.stickers = (config.stickers || []).map((s) => (s.id === id ? { ...s, ...patch } : s));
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
        if (isInsideDir(STICKERS_DIR, full) && fs.existsSync(full) && fs.statSync(full).isFile()) {
          const ext = path.extname(full).toLowerCase();
          res.writeHead(200, {
            ...SECURITY_HEADERS,
            'Content-Security-Policy': "default-src 'none'; sandbox; style-src 'unsafe-inline';",
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
          });
          return fs.createReadStream(full).pipe(res);
        }
        res.writeHead(404, SECURITY_HEADERS);
        return res.end('Not Found');
      }

      if (url.pathname === '/shared/widget-registry.js') {
        const regPath = path.join(SHARED_DIR, 'widget-registry.js');
        if (!fs.existsSync(regPath) || !fs.statSync(regPath).isFile()) {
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
        const filterMode = url.searchParams.get('filterMode') || disp.filterMode;
        const sortBy = url.searchParams.get('sortBy') || disp.sortBy;
        const maxAgents = Number(url.searchParams.get('maxAgents') || disp.maxAgents || 10);
        return sendJson(res, 200, getAgentsSnapshot({ ...disp, filterMode, sortBy, maxAgents }));
      }

      if (url.pathname === '/api/recaps' && req.method === 'GET') {
        return sendJson(res, 200, getRecapSnapshot(config.recapState));
      }

      if (url.pathname === '/api/recaps/doc' && req.method === 'GET') {
        const file = url.searchParams.get('file') || null;
        return sendJson(res, 200, getRecapDocument(file, config.recapState));
      }

      if (url.pathname === '/api/recaps/open' && req.method === 'POST') {
        const { fileName } = await readBody(req);
        const report = resolveRecapFile(fileName || null);
        if (!report) return sendJson(res, 404, { ok: false, snapshot: getRecapSnapshot(config.recapState) });
        config.recapState = markRecapOpened(config.recapState, report);
        saveConfig(config);
        return sendJson(res, 200, { ok: true, fileName: report.fileName, snapshot: getRecapSnapshot(config.recapState) });
      }

      if (url.pathname === '/api/recaps/toggle-read' && req.method === 'POST') {
        const { fileName, isRead } = await readBody(req);
        const report = resolveRecapFile(fileName || null);
        if (!report) return sendJson(res, 404, { ok: false, snapshot: getRecapSnapshot(config.recapState) });
        const snapBefore = getRecapSnapshot(config.recapState);
        const current = (snapBefore.reports || []).find((r) => r.fileName === report.fileName);
        const nextRead = typeof isRead === 'boolean' ? isRead : !(current && current.opened);
        config.recapState = setRecapReadState(config.recapState, report, nextRead);
        saveConfig(config);
        return sendJson(res, 200, { ok: true, opened: nextRead, snapshot: getRecapSnapshot(config.recapState) });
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
      if (!isInsideDir(RENDERER_DIR, resolved) || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
        res.writeHead(404, SECURITY_HEADERS);
        return res.end('Not Found');
      }

      const ext = path.extname(resolved).toLowerCase();
      res.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(resolved).pipe(res);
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
