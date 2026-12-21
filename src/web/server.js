// Zero-dependency standalone web server for universal OS compatibility
// Works on ANY OS with Node.js + a browser (Windows, Linux, macOS, BSD, ChromeOS, Lively Wallpaper)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadConfig, saveConfig, deepMerge } = require('../shared/config');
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
      if (data.length > 1e6) reject(new Error('Body too large'));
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

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);

    if (url.pathname === '/api/config' && req.method === 'GET') {
      return sendJson(res, 200, config);
    }

    if (url.pathname === '/api/config' && req.method === 'POST') {
      const patch = await readBody(req);
      config = deepMerge(config, patch);
      if (Array.isArray(patch.stocks)) config.stocks = patch.stocks;
      if (Array.isArray(patch.notes)) config.notes = patch.notes;
      saveConfig(config);
      return sendJson(res, 200, config);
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

    // Static renderer files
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
  console.log(`\n  Adwaita Widgets (Mode Web universel)`);
  console.log(`  Ouvre http://127.0.0.1:${PORT} dans ton navigateur ou Lively Wallpaper !\n`);
});
