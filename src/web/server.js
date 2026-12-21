// Zero-dependency standalone web server for universal OS compatibility
// Works on ANY OS with Node.js + a browser (Windows, Linux, macOS, BSD, ChromeOS, Lively Wallpaper)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadConfig, saveConfig, STICKERS_DIR, deepMerge } = require('../shared/config');
const { getQuotes } = require('../shared/finance');
const { getWeather } = require('../shared/weather');
const { getSystemStats } = require('../shared/system');

const PORT = Number(process.env.PORT || 4173);
const RENDERER_DIR = path.join(__dirname, '..', 'renderer');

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

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 2e6) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

let config = loadConfig();

function formatWebConfig() {
  return {
    ...config,
    stickers: (config.stickers || []).map((s) => ({
      ...s,
      srcUrl: s.kind === 'image' && s.value && !s.value.startsWith('http') ? `/stickers/${encodeURIComponent(path.basename(s.value))}` : s.value
    }))
  };
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);

    if (url.pathname === '/api/config' && req.method === 'GET') {
      return sendJson(res, 200, formatWebConfig());
    }

    if (url.pathname === '/api/config' && req.method === 'POST') {
      const patch = await readBody(req);
      config = deepMerge(config, patch);
      if (Array.isArray(patch.stocks)) config.stocks = patch.stocks;
      if (Array.isArray(patch.notes)) config.notes = patch.notes;
      if (Array.isArray(patch.stickers)) config.stickers = patch.stickers;
      if (Array.isArray(patch.shortcuts)) config.shortcuts = patch.shortcuts;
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
        x: 100,
        y: 100,
        width: Number(sticker.size || 140),
        height: Number(sticker.size || 140)
      };
      config.stickers = [...(config.stickers || []), created];
      saveConfig(config);
      return sendJson(res, 200, formatWebConfig());
    }

    if (url.pathname.startsWith('/api/stickers/')) {
      const id = decodeURIComponent(url.pathname.slice('/api/stickers/'.length));
      if (req.method === 'PATCH') {
        const patch = await readBody(req);
        config.stickers = (config.stickers || []).map((s) => (s.id === id ? { ...s, ...patch } : s));
        saveConfig(config);
        return sendJson(res, 200, formatWebConfig());
      }
      if (req.method === 'DELETE') {
        config.stickers = (config.stickers || []).filter((s) => s.id !== id);
        saveConfig(config);
        return sendJson(res, 200, formatWebConfig());
      }
    }

    if (url.pathname.startsWith('/stickers/')) {
      const name = path.basename(decodeURIComponent(url.pathname.slice('/stickers/'.length)));
      const full = path.resolve(STICKERS_DIR, name);
      if (full.startsWith(STICKERS_DIR) && fs.existsSync(full)) {
        const ext = path.extname(full).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        return fs.createReadStream(full).pipe(res);
      }
      res.writeHead(404);
      return res.end('Not Found');
    }

    if (url.pathname === '/api/stocks') {
      const symbolsParam = url.searchParams.get('symbols');
      const force = url.searchParams.get('force') === '1';
      const symbols = symbolsParam ? symbolsParam.split(',').filter(Boolean) : config.stocks;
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

    let filePath = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
    const resolved = path.resolve(RENDERER_DIR, filePath);
    if (!resolved.startsWith(RENDERER_DIR) || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
      res.writeHead(404);
      return res.end('Not Found');
    }

    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(resolved).pipe(res);
  } catch (err) {
    sendJson(res, 500, { error: err.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  Hypr / Adwaita Widgets (Mode Web universel)`);
  console.log(`  Dashboard : http://127.0.0.1:${PORT}`);
  console.log(`  Studio    : http://127.0.0.1:${PORT}/?studio=1\n`);
});
