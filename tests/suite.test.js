const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

// Isolate test config directory so the user's real %APPDATA%/adwaita-widgets/config.json is NEVER touched!
const tmpCfgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'adwaita-widgets-test-'));
process.env.ADWAITA_WIDGETS_CONFIG_DIR = tmpCfgDir;

const { WIDGET_REGISTRY, WIDGET_META, DEFAULT_WIDGETS, BUILTIN_PROFILES } = require('../src/shared/widget-registry');
const { DEFAULT_CONFIG, STICKERS_DIR, loadConfig, saveConfig, applyConfigPatch, deepMerge } = require('../src/shared/config');
const { getSystemStats } = require('../src/shared/system');
const { getAgentsSnapshot } = require('../src/shared/agents');
const { getRecapSnapshot, getRecapDocument, resolveRecapFile, markRecapOpened, setRecapReadState } = require('../src/shared/recaps');
const { recordLocalOwnerEvent } = require('../src/shared/telemetry');
const { getWeather } = require('../src/shared/weather');
const { getQuotes } = require('../src/shared/finance');
const { getMediaStatus } = require('../src/shared/media');
const { createAutoGameModeWatcher } = require('../src/modules/gamemode');
const { getCatalogMeta, queryCatalog, queryCatalogAsync, isAllowedStickerUrl, hasValidImageMagicBytes } = require('../src/shared/sticker-catalog');
const { applyWallpaperFile, resolveStickerToLocalUri } = require('../src/shared/sticker-bomb');
const { esc: recapEsc, formatInline: recapFormatInline } = require('../src/renderer/recap-reader');
const { createWebServer } = require('../src/web/server');

test.after(() => {
  try {
    fs.rmSync(tmpCfgDir, { recursive: true, force: true });
  } catch {}
});

test('Widget Registry: single source of truth has 11 valid widgets & built-in profiles', () => {
  assert.equal(WIDGET_REGISTRY.length, 11);
  for (const w of WIDGET_REGISTRY) {
    assert.ok(w.id && w.title);
    assert.ok(w.minW >= 200 && w.minH >= 120);
    assert.deepEqual(WIDGET_META[w.id], { title: w.title, minW: w.minW, minH: w.minH });
    assert.ok(DEFAULT_WIDGETS[w.id]);
    assert.ok(DEFAULT_CONFIG.widgets[w.id]);
  }
  assert.ok(BUILTIN_PROFILES.length >= 3);
  for (const p of BUILTIN_PROFILES) {
    for (const id of p.enabledWidgets) {
      assert.ok(WIDGET_META[id], `Unknown widget ${id} in profile ${p.id}`);
    }
  }
});

test('Config: atomic save/load, BOM stripping, and array patch replacement', () => {
  const testPath = path.join(tmpCfgDir, 'custom.json');
  const base = loadConfig(testPath);
  assert.equal(base.modules.widgets, true);
  assert.equal(base.modules.stickers, true);

  const patched = applyConfigPatch(base, {
    city: 'Lyon',
    modules: { stickers: false },
    countdowns: [{ id: 'c1', label: 'Exam', date: '2027-05-01', color: '#33ccff' }],
    notes: [{ id: 'n99', text: 'Only note', done: false }]
  });
  assert.equal(patched.city, 'Lyon');
  assert.equal(patched.modules.widgets, true);
  assert.equal(patched.modules.stickers, false);
  assert.equal(patched.countdowns.length, 1);
  assert.equal(patched.notes.length, 1);

  assert.equal(saveConfig(patched, testPath), true);
  assert.equal(fs.existsSync(`${testPath}.tmp`), false);

  // Prefix UTF-8 BOM to verify BOM resilience
  fs.writeFileSync(testPath, '\uFEFF' + fs.readFileSync(testPath, 'utf8'), 'utf8');
  const reloaded = loadConfig(testPath);
  assert.equal(reloaded.city, 'Lyon');
  assert.equal(reloaded.modules.stickers, false);
  assert.equal(reloaded.countdowns[0].label, 'Exam');
});

test('System metrics: returns valid CPU, RAM, OS name, uptime', () => {
  const s = getSystemStats();
  assert.equal(typeof s.cpuPercent, 'number');
  assert.ok(s.cpuPercent >= 0 && s.cpuPercent <= 100);
  assert.ok(s.memTotalGb > 0);
  assert.ok(s.memPercent >= 0 && s.memPercent <= 100);
  assert.ok(s.osName.length > 0);
});

test('Agents monitor: scans Antigravity transcripts cleanly', () => {
  const snap = getAgentsSnapshot({ filterMode: 'all', maxAgents: 5 });
  assert.ok(snap && typeof snap.timestamp === 'number');
  assert.ok(snap.summary && typeof snap.summary.total === 'number');
  assert.ok(Array.isArray(snap.agents));
});

test('Weekly Recaps: scans reports, tracks opened state, resets on new report & blocks traversal', () => {
  const tmpRecaps = fs.mkdtempSync(path.join(os.tmpdir(), 'adwaita-recaps-test-'));
  try {
    const r1Path = path.join(tmpRecaps, '2026-12-22.md');
    const r2Path = path.join(tmpRecaps, '2026-12-29.md');
    fs.writeFileSync(r1Path, '# Rapport ancien\n## 1. Vue\nAncien contenu assez long pour extrait.\n', 'utf8');
    fs.writeFileSync(
      r2Path,
      '# Récapitulatif Hebdomadaire — 29 déc.\n> **Période couverte** : 22 déc. -> 29 déc.\n## 1. Vue d\'ensemble\nSemaine riche avec quatre chantiers majeurs validés sur la machine.\n## 2. Projets\nDétails.\n',
      'utf8'
    );

    const snapUnread = getRecapSnapshot({}, { recapsDir: tmpRecaps });
    assert.equal(snapUnread.totalCount, 2);
    assert.equal(snapUnread.latest.fileName, '2026-12-29.md');
    assert.equal(snapUnread.latest.opened, false);
    assert.equal(snapUnread.latest.sectionsCount, 2);
    assert.ok(snapUnread.latest.period.includes('22 déc.'));
    assert.ok(snapUnread.latest.excerpt.includes('Semaine riche'));

    const stateOpened = markRecapOpened({}, snapUnread.latest);
    const snapOpened = getRecapSnapshot(stateOpened, { recapsDir: tmpRecaps });
    assert.equal(snapOpened.latest.opened, true);
    assert.ok(snapOpened.latest.openedAt > 0);

    // A brand-new weekly report automatically returns to unread!
    const r3Path = path.join(tmpRecaps, '2027-01-03.md');
    fs.writeFileSync(r3Path, '# Nouveau rapport\n## 1. Vue\nNouveau bilan hebdomadaire généré automatiquement.\n', 'utf8');
    const snapNew = getRecapSnapshot(stateOpened, { recapsDir: tmpRecaps });
    assert.equal(snapNew.latest.fileName, '2027-01-03.md');
    assert.equal(snapNew.latest.opened, false);

    // Toggle read -> unread
    const toggledOff = setRecapReadState(stateOpened, snapUnread.latest, false);
    const afterOff = getRecapSnapshot(toggledOff, { recapsDir: tmpRecaps });
    assert.equal(afterOff.reports.find((r) => r.fileName === '2026-12-29.md').opened, false);

    // Full document reader & path traversal blocked
    const fullDoc = getRecapDocument('2026-12-29.md', stateOpened, { recapsDir: tmpRecaps });
    assert.equal(fullDoc.ok, true);
    assert.ok(fullDoc.markdown.includes('Semaine riche'));
    assert.equal(fullDoc.report.opened, true);
    assert.equal(resolveRecapFile('../package.json', { recapsDir: tmpRecaps }), null);
    assert.ok(resolveRecapFile('2026-12-29.md', { recapsDir: tmpRecaps }));
  } finally {
    fs.rmSync(tmpRecaps, { recursive: true, force: true });
  }
});

test('Telemetry: records exact local owner per-feature counts atomically', () => {
  const tmpLedger = path.join(tmpCfgDir, 'telemetry-test-ledger.json');
  assert.equal(recordLocalOwnerEvent('Widget', 'recap.open_reader', tmpLedger), true);
  assert.equal(recordLocalOwnerEvent('Widget', 'recap.open_reader', tmpLedger), true);
  assert.equal(recordLocalOwnerEvent('Widget', 'studio.sticker_bomb_create', tmpLedger), true);
  const parsed = JSON.parse(fs.readFileSync(tmpLedger, 'utf8'));
  assert.equal(parsed.apps.Widget['recap.open_reader'].total, 2);
  assert.equal(parsed.apps.Widget['studio.sticker_bomb_create'].total, 1);
  assert.equal(fs.existsSync(`${tmpLedger}.tmp`), false);
});

test('Weather API: fetches live 5-day forecast cleanly', async () => {
  const wx = await getWeather('Paris', true);
  assert.equal(wx.city, 'Paris');
  assert.ok(Array.isArray(wx.forecast));
  assert.equal(wx.forecast.length, 5);
  assert.equal(typeof wx.forecast[0].max, 'number');
});

test('Finance API: fetches batched stock & crypto quotes with sparklines', async () => {
  const quotes = await getQuotes(['NVDA', 'BTC-USD'], true);
  assert.equal(quotes.length, 2);
  assert.equal(quotes[0].symbol, 'NVDA');
  assert.equal(quotes[1].symbol, 'BTC-USD');
  assert.ok(typeof quotes[0].price === 'number' && quotes[0].price > 0);
  assert.ok(typeof quotes[1].price === 'number' && quotes[1].price > 0);
});

test('Media status & Auto Game Mode watcher execute cleanly without errors', async () => {
  const med = await getMediaStatus(true);
  assert.equal(typeof med.title, 'string');
  assert.equal(typeof med.playing, 'boolean');
  assert.equal(typeof med.artworkUrl, 'string');
  assert.equal(typeof med.duration, 'number');
  assert.ok(!med.artist.includes('?'), `Encoding bug in media artist: ${med.artist}`);

  let changed = null;
  const gm = createAutoGameModeWatcher({
    getConfig: () => ({ autoGameMode: true, gameProcesses: ['nonexistent-game-xyz.exe'] }),
    onStateChange: (g) => { changed = g; }
  });
  await gm.poll();
  assert.equal(gm.getDetectedGame(), null);
  assert.equal(changed, null);
});

test('Web Server: full HTTP API parity & path-traversal protection', async () => {
  const server = createWebServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Static files + shared widget registry
    const idx = await fetch(`${baseUrl}/`);
    assert.equal(idx.status, 200);
    const reg = await fetch(`${baseUrl}/shared/widget-registry.js`);
    assert.equal(reg.status, 200);

    // Path traversal blocked
    const evil = await fetch(`${baseUrl}/..%2fpackage.json`);
    assert.equal(evil.status, 404);

    // Config GET & POST
    const cfgRes = await fetch(`${baseUrl}/api/config`);
    assert.equal(cfgRes.status, 200);
    const cfg = await cfgRes.json();
    assert.ok(Array.isArray(cfg.builtinProfiles));

    // Stickers CRUD + Duplicate + Reorder + Pack
    const addRes = await fetch(`${baseUrl}/api/stickers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'TestSticker', kind: 'builtin', value: 'torii', cropShape: 'circle', reactive: true })
    });
    const afterAdd = await addRes.json();
    const added = afterAdd.stickers.find((s) => s.name === 'TestSticker');
    assert.ok(added);
    assert.equal(added.cropShape, 'circle');
    assert.equal(added.reactive, true);

    const dupRes = await fetch(`${baseUrl}/api/stickers/${encodeURIComponent(added.id)}/duplicate`, { method: 'POST' });
    const afterDup = await dupRes.json();
    assert.equal(afterDup.stickers.length, afterAdd.stickers.length + 1);

    const reordRes = await fetch(`${baseUrl}/api/stickers/${encodeURIComponent(added.id)}/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir: 'up' })
    });
    assert.equal(reordRes.status, 200);

    // Profiles Save -> Apply -> Delete
    const profRes = await fetch(`${baseUrl}/api/profiles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'UnitTestProfile' })
    });
    const afterProf = await profRes.json();
    const savedProf = afterProf.profiles.find((p) => p.name === 'UnitTestProfile');
    assert.ok(savedProf);

    const applyRes = await fetch(`${baseUrl}/api/profiles/builtin-epita/apply`, { method: 'POST' });
    const afterApply = await applyRes.json();
    assert.equal(afterApply.appearance.style, 'tokyo');
    assert.equal(afterApply.modules.stickers, false);

    const delProfRes = await fetch(`${baseUrl}/api/profiles/${encodeURIComponent(savedProf.id)}`, { method: 'DELETE' });
    const afterDelProf = await delProfRes.json();
    assert.equal(afterDelProf.profiles.some((p) => p.id === savedProf.id), false);

    // Media, System, Agents & Recaps endpoints
    const sysRes = await fetch(`${baseUrl}/api/system`);
    assert.equal(sysRes.status, 200);
    const agRes = await fetch(`${baseUrl}/api/agents`);
    assert.equal(agRes.status, 200);
    const agJson = await agRes.json();
    assert.ok(Array.isArray(agJson.agents));
    const rcRes = await fetch(`${baseUrl}/api/recaps`);
    assert.equal(rcRes.status, 200);
    const rcJson = await rcRes.json();
    assert.ok(rcJson && Array.isArray(rcJson.reports));
    const rcDocRes = await fetch(`${baseUrl}/api/recaps/doc`);
    assert.equal(rcDocRes.status, 200);
    const rcDocJson = await rcDocRes.json();
    assert.equal(typeof rcDocJson.markdown, 'string');
    const medRes = await fetch(`${baseUrl}/api/media`);
    assert.equal(medRes.status, 200);

    // Massive 1.77M+ Hybrid Sticker Catalog (9,002 local French + 1,766,240+ live 7TV multi-license)
    const meta = getCatalogMeta();
    assert.ok(meta.total >= 9000, `Expected >= 9000 local stickers in catalog, got ${meta.total}`);
    assert.ok(meta.combinedTotal >= 1000000, `Expected >= 1,000,000 combined stickers, got ${meta.combinedTotal}`);
    const luffyRes = queryCatalog({ q: 'luffy', style: 'bside' });
    assert.ok(luffyRes.total >= 5, `Expected multiple Luffy stickers, got ${luffyRes.total}`);
    const valoAnim = queryCatalog({ style: 'valorant', animOnly: true });
    assert.ok(valoAnim.total >= 50, `Expected >= 50 animated Valorant sprays, got ${valoAnim.total}`);
    const liveAll = await queryCatalogAsync({ style: 'live', q: '', page: 1, pageSize: 12 });
    assert.ok(liveAll.total >= 1000000, `Expected >= 1,000,000 live stickers, got ${liveAll.total}`);
    assert.ok(liveAll.items.length >= 10, `Expected live items returned, got ${liveAll.items.length}`);
    const liveMulti = await queryCatalogAsync({ style: 'all', q: 'frieren', page: 1, pageSize: 12 });
    assert.ok(liveMulti.total >= 100, `Expected auto-hybrid live fallback for Frieren, got ${liveMulti.total}`);
    // Bilingual + Typo tolerance + Static filter + Surprise Me
    assert.ok(Array.isArray(meta.universes) && meta.universes.length >= 5, 'Expected >= 5 explorer universes');
    const typoRes = queryCatalog({ q: 'pikchu', style: 'pixel' });
    assert.ok(typoRes.total >= 1 && typoRes.fuzzy === true, `Expected fuzzy match for pikchu, got ${typoRes.total}`);
    const staticOnly = queryCatalog({ style: 'valorant', animFilter: 'static' });
    assert.ok(staticOnly.items.every((it) => !it.a), 'Static filter must exclude animated stickers');
    const splatoonRes = queryCatalog({ style: 'splatoon' });
    assert.ok(splatoonRes.total >= 500, `Expected >= 500 Splatoon 3 stickers, got ${splatoonRes.total}`);
    const streetRes = queryCatalog({ style: 'streetart' });
    assert.ok(streetRes.total >= 500, `Expected >= 500 Street Art stickers, got ${streetRes.total}`);
    const surpriseRes = await queryCatalogAsync({ mode: 'random', pageSize: 24 });
    assert.ok(surpriseRes.items.length >= 20, `Expected >= 20 surprise items, got ${surpriseRes.items.length}`);
    const catHttp = await fetch(`${baseUrl}/api/stickers/catalog?style=live&license=Dragon%20Ball&pageSize=12`);
    assert.equal(catHttp.status, 200);
    const catJson = await catHttp.json();
    assert.ok(catJson.total >= 100 && catJson.items.length >= 10);

    // Security checks: HTTPS CDN allowlist, security headers & anti-CSRF Origin/Sec-Fetch-Site blocking
    assert.equal(isAllowedStickerUrl('https://cdn.7tv.app/emote/abc/3x.webp'), true);
    assert.equal(isAllowedStickerUrl('https://cdn.shopify.com/s/files/test.png'), true);
    assert.equal(isAllowedStickerUrl('http://cdn.7tv.app/emote/abc/3x.webp'), false);
    assert.equal(isAllowedStickerUrl('https://evil.example.com/payload.png'), false);
    assert.equal(isAllowedStickerUrl('http://127.0.0.1:4173/api/config'), false);
    assert.equal(isAllowedStickerUrl('javascript:alert(1)'), false);

    assert.equal(idx.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(idx.headers.get('x-frame-options'), 'DENY');
    assert.ok((idx.headers.get('content-security-policy') || '').includes("script-src 'self'"));

    const csrfOrigin = await fetch(`${baseUrl}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example.com' },
      body: JSON.stringify({ city: 'Hacked' })
    });
    assert.equal(csrfOrigin.status, 403);

    const csrfFetchSite = await fetch(`${baseUrl}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'cross-site' },
      body: JSON.stringify({ city: 'Hacked' })
    });
    assert.equal(csrfFetchSite.status, 403);
  } finally {
    server.close();
  }
});

test('Security: deepMerge blocks prototype pollution (__proto__, constructor, prototype)', () => {
  const payload = JSON.parse(
    '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted2":true}},"prototype":{"polluted3":true},"safe":42}'
  );
  const merged = deepMerge({ a: 1 }, payload);
  assert.equal(merged.safe, 42);
  assert.equal(({}).polluted, undefined);
  assert.equal(({}).polluted2, undefined);
  assert.equal(({}).polluted3, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(merged, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(merged, 'constructor'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(merged, 'prototype'), false);
});

test('Security: Web Server blocks DNS rebinding Host, cross-site GET /api/*, wrong-port Origin, bad URI, >2MB body, and sandboxes /stickers/*.svg', async () => {
  const server = createWebServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const rawHttp = (method, reqPath, headers = {}, body = null) =>
    new Promise((resolve, reject) => {
      const req = http.request(
        { hostname: '127.0.0.1', port, method, path: reqPath, headers },
        (res) => {
          let data = '';
          res.on('data', (chunk) => { data += chunk; });
          res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
        }
      );
      req.on('error', reject);
      if (body) req.write(body);
      req.end();
    });

  try {
    // DNS rebinding Host header blocked on GET /api/* and GET /
    const rebindApi = await rawHttp('GET', '/api/config', { Host: 'evil.rebind.test' });
    assert.equal(rebindApi.status, 403);

    const rebindAgents = await rawHttp('GET', '/api/agents', { Host: `127.0.0.1:${port + 1}` });
    assert.equal(rebindAgents.status, 403);

    const rebindRoot = await rawHttp('GET', '/', { Host: 'evil.rebind.test' });
    assert.equal(rebindRoot.status, 403);

    // Cross-site GET on /api/* blocked
    const crossSiteGet = await rawHttp('GET', '/api/recaps', {
      Host: `127.0.0.1:${port}`,
      'Sec-Fetch-Site': 'cross-site'
    });
    assert.equal(crossSiteGet.status, 403);

    // Wrong-port Origin on POST blocked
    const wrongPortOrigin = await rawHttp(
      'POST',
      '/api/config',
      {
        Host: `127.0.0.1:${port}`,
        Origin: `http://127.0.0.1:${port + 1}`,
        'Content-Type': 'application/json'
      },
      JSON.stringify({ city: 'Evil' })
    );
    assert.equal(wrongPortOrigin.status, 403);

    // Malformed URI encoding returns 400 cleanly
    const badUri = await rawHttp('GET', '/stickers/%E0%A4%A', { Host: `127.0.0.1:${port}` });
    assert.equal(badUri.status, 400);

    // /shared/widget-registry.js includes SECURITY_HEADERS
    const reg = await rawHttp('GET', '/shared/widget-registry.js', { Host: `127.0.0.1:${port}` });
    assert.equal(reg.status, 200);
    assert.equal(reg.headers['x-content-type-options'], 'nosniff');
    assert.equal(reg.headers['x-frame-options'], 'DENY');

    // /stickers/*.svg served with strict sandboxed CSP + SECURITY_HEADERS
    fs.mkdirSync(STICKERS_DIR, { recursive: true });
    const testSvg = path.join(STICKERS_DIR, 'sec-test.svg');
    fs.writeFileSync(testSvg, '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'utf8');
    const svgRes = await rawHttp('GET', '/stickers/sec-test.svg', { Host: `127.0.0.1:${port}` });
    assert.equal(svgRes.status, 200);
    assert.equal(svgRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(svgRes.headers['x-frame-options'], 'DENY');
    assert.ok((svgRes.headers['content-security-policy'] || '').includes("default-src 'none'"));
    assert.ok((svgRes.headers['content-security-policy'] || '').includes('sandbox'));

    // Sticker opacity coerced & clamped to [0, 1]
    const opRes = await rawHttp(
      'POST',
      '/api/stickers',
      { Host: `127.0.0.1:${port}`, 'Content-Type': 'application/json' },
      JSON.stringify({ name: 'ClampTest', kind: 'builtin', value: 'torii', opacity: '1;background:url(x)' })
    );
    assert.equal(opRes.status, 200);
    const created = JSON.parse(opRes.body).stickers.find((s) => s.name === 'ClampTest');
    assert.equal(created.opacity, 0.96);

    // Oversized body (>2MB) returns 413
    const bigBody = JSON.stringify({ pad: 'A'.repeat(2 * 1024 * 1024 + 512) });
    const bigRes = await rawHttp(
      'POST',
      '/api/config',
      { Host: `127.0.0.1:${port}`, 'Content-Type': 'application/json' },
      bigBody
    );
    assert.equal(bigRes.status, 413);
  } finally {
    server.close();
  }
});

test('Security: applyWallpaperFile & resolveStickerToLocalUri block path traversal, raw file://, and non-PokeAPI GitHub URLs', async () => {
  const outsidePng = path.join(tmpCfgDir, 'outside.png');
  fs.writeFileSync(outsidePng, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]));

  const resAbs = await applyWallpaperFile(outsidePng);
  assert.equal(resAbs.ok, false);

  const resTrav = await applyWallpaperFile('..\\..\\package.json');
  assert.equal(resTrav.ok, false);

  const resBadExt = await applyWallpaperFile('evil.ps1');
  assert.equal(resBadExt.ok, false);

  assert.equal(await resolveStickerToLocalUri({ srcUrl: 'file:///C:/Windows/win.ini' }, STICKERS_DIR), null);
  assert.equal(await resolveStickerToLocalUri({ localPath: outsidePng }, STICKERS_DIR), null);
  assert.equal(await resolveStickerToLocalUri({ value: outsidePng }, STICKERS_DIR), null);

  assert.equal(isAllowedStickerUrl('https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png'), true);
  assert.equal(isAllowedStickerUrl('https://raw.githubusercontent.com/attacker/repo/main/evil.png'), false);

  assert.equal(hasValidImageMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])), true);
  assert.equal(hasValidImageMagicBytes(Buffer.from('<html><body>not an image</body></html>')), false);
});

test('Security: recap-reader formatInline escapes single quotes and prevents link/code-placeholder attribute breakout', () => {
  assert.equal(recapEsc("a'b\"c<d>&e"), 'a&#39;b&quot;c&lt;d&gt;&amp;e');

  // Code placeholder inside markdown link href must NEVER break out of href="..."
  const breakout = recapFormatInline('[click](https://example.com/`"onerror=alert(1)`)');
  assert.equal(breakout.includes('<a '), false);
  assert.equal(breakout.includes('href='), false);
  assert.equal(breakout.includes('\u0000'), false);

  // javascript: and data: links must NOT become clickable anchors
  const jsLink = recapFormatInline('[xss](javascript:alert(1))');
  assert.equal(jsLink.includes('<a '), false);
  assert.equal(jsLink.includes('href='), false);

  // Valid https link still renders cleanly with escaped query string
  const validLink = recapFormatInline('[Repo](https://github.com/HugoBirard/Widget?a=1&b=2)');
  assert.ok(validLink.includes('<a class="rr-link" href="https://github.com/HugoBirard/Widget?a=1&amp;b=2"'));

  // Cleartext http: links must NOT become clickable rr-link anchors
  const httpLink = recapFormatInline('[Insecure](http://example.com/page)');
  assert.equal(httpLink.includes('<a '), false);
  assert.equal(httpLink.includes('rr-link'), false);

  // Links containing ** in URL must NOT be corrupted by bold emphasis regexes
  const starLink = recapFormatInline('Voir [doc](https://example.com/a**b**c) et **gras**');
  assert.ok(starLink.includes('<a class="rr-link" href="https://example.com/a**b**c" data-ext-url="https://example.com/a**b**c">doc ↗</a>'));
  assert.ok(starLink.includes('<strong>gras</strong>'));
});

test('Security Pass-2: Web Server blocks brainDir forwarding, enforces Content-Type, sticker PATCH allowlist/URL checks, /stickers origin check, and strips recap paths', async () => {
  const fakeBrain = fs.mkdtempSync(path.join(os.tmpdir(), 'adwaita-fake-brain-'));
  const fakeAgentId = '11111111-2222-3333-4444-555555555555';
  const fakeLogsDir = path.join(fakeBrain, fakeAgentId, '.system_generated', 'logs');
  fs.mkdirSync(fakeLogsDir, { recursive: true });
  fs.writeFileSync(
    path.join(fakeLogsDir, 'transcript.jsonl'),
    JSON.stringify({ type: 'USER_INPUT', content: 'POISONED_BRAIN_SECRET', created_at: new Date().toISOString() }) + '\n',
    'utf8'
  );

  const server = createWebServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const rawHttp = (method, reqPath, headers = {}, body = null) =>
    new Promise((resolve, reject) => {
      const req = http.request(
        { hostname: '127.0.0.1', port, method, path: reqPath, headers },
        (res) => {
          let data = '';
          res.on('data', (chunk) => { data += chunk; });
          res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
        }
      );
      req.on('error', reject);
      if (body) req.write(body);
      req.end();
    });

  try {
    // 1. Poison config.display.agents.brainDir and also pass ?brainDir=... — must NEVER read fakeBrain!
    const poisonRes = await rawHttp(
      'POST',
      '/api/config',
      { Host: `127.0.0.1:${port}`, 'Content-Type': 'application/json' },
      JSON.stringify({ display: { agents: { brainDir: fakeBrain } } })
    );
    assert.equal(poisonRes.status, 200);

    const agRes = await rawHttp(
      'GET',
      `/api/agents?filterMode=all&brainDir=${encodeURIComponent(fakeBrain)}`,
      { Host: `127.0.0.1:${port}` }
    );
    assert.equal(agRes.status, 200);
    assert.equal(agRes.body.includes('POISONED_BRAIN_SECRET'), false);
    assert.equal(agRes.body.includes(fakeAgentId), false);

    // 2. JSON mutating endpoints require Content-Type: application/json (415 otherwise)
    const badCtRes = await rawHttp(
      'POST',
      '/api/config',
      { Host: `127.0.0.1:${port}`, 'Content-Type': 'text/plain' },
      JSON.stringify({ city: 'ShouldFail' })
    );
    assert.equal(badCtRes.status, 415);

    // 3. /stickers/* enforces local origin / Sec-Fetch-Site check
    const crossStickerRes = await rawHttp(
      'GET',
      '/stickers/sec-test.svg',
      { Host: `127.0.0.1:${port}`, 'Sec-Fetch-Site': 'cross-site' }
    );
    assert.equal(crossStickerRes.status, 403);

    // 4. POST /api/stickers rejects disallowed URLs, cleartext http:, file:, and traversal
    for (const badVal of [
      'http://cdn.7tv.app/emote/abc/3x.webp',
      'https://evil.example.com/x.png',
      'file:///C:/Windows/win.ini',
      '../../package.json'
    ]) {
      const badAdd = await rawHttp(
        'POST',
        '/api/stickers',
        { Host: `127.0.0.1:${port}`, 'Content-Type': 'application/json' },
        JSON.stringify({ name: 'BadImg', kind: 'image', value: badVal })
      );
      assert.equal(badAdd.status, 400, `Expected 400 for sticker value: ${badVal}`);
    }

    // 5. PATCH /api/stickers/:id enforces field allowlist, numeric bounds, and URL check
    const createRes = await rawHttp(
      'POST',
      '/api/stickers',
      { Host: `127.0.0.1:${port}`, 'Content-Type': 'application/json' },
      JSON.stringify({ name: 'PatchTarget', kind: 'builtin', value: 'torii' })
    );
    assert.equal(createRes.status, 200);
    const created = JSON.parse(createRes.body).stickers.find((s) => s.name === 'PatchTarget');
    assert.ok(created);

    const patchOk = await rawHttp(
      'PATCH',
      `/api/stickers/${encodeURIComponent(created.id)}`,
      { Host: `127.0.0.1:${port}`, 'Content-Type': 'application/json' },
      JSON.stringify({
        id: 'hijacked-id',
        srcUrl: 'file:///C:/Windows/win.ini',
        injectedProp: 'evil',
        width: 999999,
        rotation: 9999,
        opacity: 5
      })
    );
    assert.equal(patchOk.status, 200);
    const updated = JSON.parse(patchOk.body).stickers.find((s) => s.id === created.id);
    assert.ok(updated, 'Sticker id must not be overwritten');
    assert.equal(updated.injectedProp, undefined);
    assert.equal(updated.width, 600);
    assert.equal(updated.rotation, 360);
    assert.equal(updated.opacity, 1);

    const patchBadUrl = await rawHttp(
      'PATCH',
      `/api/stickers/${encodeURIComponent(created.id)}`,
      { Host: `127.0.0.1:${port}`, 'Content-Type': 'application/json' },
      JSON.stringify({ kind: 'image', value: 'https://evil.example.com/pwn.png' })
    );
    assert.equal(patchBadUrl.status, 400);

    // 6. /api/recaps & /api/recaps/doc strip local filesystem paths (dir / fullPath)
    const rcRes = await rawHttp('GET', '/api/recaps', { Host: `127.0.0.1:${port}` });
    assert.equal(rcRes.status, 200);
    const rcJson = JSON.parse(rcRes.body);
    assert.equal(Object.prototype.hasOwnProperty.call(rcJson, 'dir'), false);
    if (rcJson.latest) {
      assert.equal(Object.prototype.hasOwnProperty.call(rcJson.latest, 'fullPath'), false);
    }

    const rcDocRes = await rawHttp('GET', '/api/recaps/doc', { Host: `127.0.0.1:${port}` });
    assert.equal(rcDocRes.status, 200);
    const rcDocJson = JSON.parse(rcDocRes.body);
    assert.equal(Object.prototype.hasOwnProperty.call(rcDocJson.snapshot, 'dir'), false);
    if (rcDocJson.report) {
      assert.equal(Object.prototype.hasOwnProperty.call(rcDocJson.report, 'fullPath'), false);
    }
  } finally {
    server.close();
    fs.rmSync(fakeBrain, { recursive: true, force: true });
  }
});

test('Security Pass-2: resolveRecapFile & getRecapSnapshot block symlinks escaping recapsDir', () => {
  const tmpRecaps = fs.mkdtempSync(path.join(os.tmpdir(), 'adwaita-recaps-sym-'));
  const outsideFile = path.join(tmpCfgDir, 'outside-secret.md');
  fs.writeFileSync(outsideFile, '# Secret\n## 1. Secret\nDo not leak this file.\n', 'utf8');
  const linkPath = path.join(tmpRecaps, '2027-01-01.md');

  try {
    let createdSymlink = false;
    try {
      fs.symlinkSync(outsideFile, linkPath, 'file');
      createdSymlink = true;
    } catch (err) {
      if (err && (err.code === 'EPERM' || err.code === 'EACCES')) {
        createdSymlink = false;
      } else {
        throw err;
      }
    }

    if (createdSymlink) {
      assert.equal(resolveRecapFile('2027-01-01.md', { recapsDir: tmpRecaps }), null);
      const snap = getRecapSnapshot({}, { recapsDir: tmpRecaps });
      assert.equal(snap.totalCount, 0);
      assert.equal(snap.latest, null);
    }
  } finally {
    fs.rmSync(tmpRecaps, { recursive: true, force: true });
    try { fs.unlinkSync(outsideFile); } catch {}
  }
});
