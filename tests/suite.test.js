const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Isolate test config directory so the user's real %APPDATA%/adwaita-widgets/config.json is NEVER touched!
const tmpCfgDir = fs.mkdtempSync(path.join(os.tmpdir(), 'adwaita-widgets-test-'));
process.env.ADWAITA_WIDGETS_CONFIG_DIR = tmpCfgDir;

const { WIDGET_REGISTRY, WIDGET_META, DEFAULT_WIDGETS, BUILTIN_PROFILES } = require('../src/shared/widget-registry');
const { DEFAULT_CONFIG, loadConfig, saveConfig, applyConfigPatch } = require('../src/shared/config');
const { getSystemStats } = require('../src/shared/system');
const { getAgentsSnapshot } = require('../src/shared/agents');
const { getRecapSnapshot, getRecapDocument, resolveRecapFile, markRecapOpened, setRecapReadState } = require('../src/shared/recaps');
const { recordLocalOwnerEvent } = require('../src/shared/telemetry');
const { getWeather } = require('../src/shared/weather');
const { getQuotes } = require('../src/shared/finance');
const { getMediaStatus } = require('../src/shared/media');
const { createAutoGameModeWatcher } = require('../src/modules/gamemode');
const { getCatalogMeta, queryCatalog, queryCatalogAsync, isAllowedStickerUrl } = require('../src/shared/sticker-catalog');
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
