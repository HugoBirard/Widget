// Hybrid 1,775,000+ Sticker Catalog Engine
// 1) Local offline-indexed curated French catalog (9,002 stickers: B-SIDE LABEL, Valorant, Pixel Art Animé)
// 2) Live 7TV transparent static & animated WebP engine (1,766,240+ stickers across all pop-culture licenses, zero API key)
const fs = require('fs');
const path = require('path');

const CATALOG_PATH = path.join(__dirname, 'sticker-catalog.json');
const SEVENTV_GQL_URL = 'https://7tv.io/v3/gql';
const DEFAULT_LIVE_TOTAL = 1766240;

const LIVE_LICENSES = [
  { name: 'Tendances',       query: '' },
  { name: 'Dragon Ball',     query: 'goku' },
  { name: 'Chainsaw Man',    query: 'pochita' },
  { name: 'Demon Slayer',    query: 'nezuko' },
  { name: 'Naruto',          query: 'naruto' },
  { name: 'Jujutsu Kaisen',  query: 'gojo' },
  { name: 'Arcane / LoL',    query: 'jinx' },
  { name: 'One Piece',       query: 'luffy' },
  { name: 'Frieren',         query: 'frieren' },
  { name: 'Zelda',           query: 'zelda' },
  { name: 'Hollow Knight',   query: 'hollow' },
  { name: 'Genshin Impact',  query: 'genshin' },
  { name: 'Minecraft',       query: 'minecraft' },
  { name: 'Valorant',        query: 'valorant' },
  { name: 'Cyberpunk',       query: 'cyberpunk' },
  { name: 'Studio Ghibli',   query: 'totoro' },
  { name: 'Star Wars',       query: 'vader' },
  { name: 'Elden Ring',      query: 'elden' },
  { name: 'Undertale',       query: 'sans' },
  { name: 'Chats & Mèmes',   query: 'cat' }
];

// French / multi-word franchise aliases -> optimal single-token 7TV search term
const LIVE_QUERY_ALIASES = {
  'dragon ball': 'goku',
  'dragon ball z': 'goku',
  'dbz': 'goku',
  'sangoku': 'goku',
  'chainsaw man': 'pochita',
  'demon slayer': 'nezuko',
  'kimetsu': 'nezuko',
  'kimetsu no yaiba': 'nezuko',
  'jujutsu kaisen': 'gojo',
  'jjk': 'gojo',
  'satoru': 'gojo',
  'one piece': 'luffy',
  'hollow knight': 'hollow',
  'genshin impact': 'genshin',
  'studio ghibli': 'totoro',
  'ghibli': 'totoro',
  'star wars': 'vader',
  'dark vador': 'vader',
  'elden ring': 'elden',
  'arcane': 'jinx',
  'league of legends': 'jinx',
  'lol': 'jinx',
  'zelda': 'zelda',
  'dracaufeu': 'charizard',
  'ronflex': 'snorlax',
  'evoli': 'eevee',
  'ectoplasma': 'gengar',
  'chat': 'cat',
  'chats': 'cat',
  'chien': 'dog',
  'renard': 'fox',
  'loup': 'wolf',
  'requin': 'shark',
  'grenouille': 'pepe',
  'fantome': 'ghost',
  'crane': 'skull',
  'coeur': 'heart',
  'feu': 'fire',
  'etoile': 'star',
  'lune': 'moon'
};

let cache = null;
let itemById = null;
let liveTotalCount = DEFAULT_LIVE_TOTAL;

// Bounded in-memory caches for live 7TV results & item lookup
const liveQueryCache = new Map(); // key -> { ts, data }
const liveItemCache = new Map();  // '7tv-<id>' -> catalog item
const LIVE_CACHE_TTL_MS = 90 * 1000;
const MAX_LIVE_QUERIES = 80;
const MAX_LIVE_ITEMS = 2500;

function loadCatalog() {
  if (cache) return cache;
  try {
    const raw = fs.readFileSync(CATALOG_PATH, 'utf8');
    cache = JSON.parse(raw);
    itemById = new Map();
    for (const it of cache.items || []) itemById.set(it.id, it);
  } catch {
    cache = { total: 0, styles: [], items: [] };
    itemById = new Map();
  }
  return cache;
}

function getAllStyles(cat) {
  const base = Array.isArray(cat.styles) ? cat.styles : [];
  return [
    { id: 'live', label: '🌐 Multi-Licences Live', count: liveTotalCount },
    ...base
  ];
}

function getCatalogMeta() {
  const cat = loadCatalog();
  const localTotal = cat.total || 0;
  return {
    total: localTotal,
    liveTotal: liveTotalCount,
    combinedTotal: localTotal + liveTotalCount,
    styles: getAllStyles(cat)
  };
}

function getCatalogItem(id) {
  loadCatalog();
  const key = String(id || '');
  return itemById.get(key) || liveItemCache.get(key) || null;
}

function rememberLiveItem(item) {
  if (!item || !item.id) return;
  liveItemCache.set(item.id, item);
  if (liveItemCache.size > MAX_LIVE_ITEMS) {
    const firstKey = liveItemCache.keys().next().value;
    liveItemCache.delete(firstKey);
  }
}

function normalizeLiveQuery(rawQ, license) {
  const cleanQ = String(rawQ || '').trim();
  if (cleanQ) {
    const folded = cleanQ
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
    if (LIVE_QUERY_ALIASES[folded]) return LIVE_QUERY_ALIASES[folded];
    return cleanQ;
  }
  if (license && license !== 'all' && license !== 'Tendances') {
    const preset = LIVE_LICENSES.find((l) => l.name === license);
    if (preset) return preset.query;
    return license;
  }
  return '';
}

function pickBest7tvUrls(host) {
  const rawUrl = String(host?.url || '').trim();
  if (!rawUrl) return null;
  const base = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
  const files = Array.isArray(host?.files) ? host.files : [];
  const webpNames = new Set(
    files.filter((f) => String(f.format || '').toUpperCase() === 'WEBP').map((f) => f.name)
  );
  const fullFile = ['4x.webp', '3x.webp', '2x.webp', '1x.webp'].find((n) => webpNames.has(n)) || '3x.webp';
  const thumbFile = ['2x.webp', '3x.webp', '1x.webp', '4x.webp'].find((n) => webpNames.has(n)) || '2x.webp';
  return {
    u: `${base}/${fullFile}`,
    th: `${base}/${thumbFile}`
  };
}

function map7tvEmote(emote, licenseLabel) {
  const urls = pickBest7tvUrls(emote?.host);
  if (!urls) return null;
  const id = `7tv-${emote.id}`;
  const rawName = String(emote.name || 'Sticker').trim();
  const item = {
    id,
    n: rawName,
    s: 'live',
    l: licenseLabel || 'Multi-Licences',
    u: urls.u,
    th: urls.th,
    a: Boolean(emote.animated),
    px: false,
    t: rawName.toLowerCase()
  };
  rememberLiveItem(item);
  return item;
}

async function resolveCatalogItemAsync(id) {
  const existing = getCatalogItem(id);
  if (existing) return existing;
  const strId = String(id || '');
  if (!strId.startsWith('7tv-')) return null;
  const rawId = strId.slice(4);
  if (!/^[a-zA-Z0-9]+$/.test(rawId)) return null;
  try {
    const res = await fetch(SEVENTV_GQL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'HyprAdwaitaWidgets/1.0' },
      body: JSON.stringify({
        query: 'query($id: ObjectID!) { emote(id: $id) { id name animated listed host { url files { name format } } } }',
        variables: { id: rawId }
      })
    });
    if (!res.ok) return null;
    const json = await res.json();
    const em = json?.data?.emote;
    if (!em || !em.id) return null;
    return map7tvEmote(em, 'Multi-Licences');
  } catch {
    return null;
  }
}

async function queryLive7tv({ q = '', license = 'all', animOnly = false, page = 1, pageSize = 48 } = {}) {
  const cat = loadCatalog();
  const localTotal = cat.total || 0;
  const size = Math.max(12, Math.min(72, Number(pageSize) || 48));
  const curPage = Math.max(1, Math.min(200, Number(page) || 1));
  const searchTerm = normalizeLiveQuery(q, license);
  const licenseLabel =
    (license && license !== 'all' && license !== 'Tendances')
      ? license
      : (q ? String(q).trim() : 'Multi-Licences');

  const cacheKey = `${searchTerm}|${animOnly ? 1 : 0}|${curPage}|${size}`;
  const cached = liveQueryCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < LIVE_CACHE_TTL_MS) {
    return {
      ...cached.data,
      grandTotal: localTotal + liveTotalCount,
      localTotal,
      liveTotal: liveTotalCount,
      styles: getAllStyles(cat)
    };
  }

  const filter = { category: 'TOP' };
  if (animOnly) filter.animated = true;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    const res = await fetch(SEVENTV_GQL_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'HyprAdwaitaWidgets/1.0' },
      body: JSON.stringify({
        query:
          'query($q: String!, $page: Int!, $limit: Int!, $filter: EmoteSearchFilter) { emotes(query: $q, page: $page, limit: $limit, filter: $filter) { count items { id name animated listed flags host { url files { name format } } } } }',
        variables: { q: searchTerm, page: curPage, limit: size, filter }
      })
    });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`7TV HTTP ${res.status}`);
    const json = await res.json();
    const payload = json?.data?.emotes;
    if (!payload) throw new Error('Empty 7TV payload');

    const total = Number(payload.count || 0);
    if (!searchTerm && !animOnly && total > 1000000) {
      liveTotalCount = total;
    }

    const items = (payload.items || [])
      .filter((it) => it && it.listed !== false)
      .map((it) => map7tvEmote(it, licenseLabel))
      .filter(Boolean);

    const totalPages = Math.max(1, Math.min(200, Math.ceil(total / size)));
    const result = {
      source: 'live',
      offline: false,
      total,
      grandTotal: localTotal + liveTotalCount,
      localTotal,
      liveTotal: liveTotalCount,
      page: curPage,
      pageSize: size,
      totalPages,
      styles: getAllStyles(cat),
      licenses: LIVE_LICENSES.map((l) => ({ name: l.name, count: null })),
      items
    };

    liveQueryCache.set(cacheKey, { ts: Date.now(), data: result });
    if (liveQueryCache.size > MAX_LIVE_QUERIES) {
      const oldest = liveQueryCache.keys().next().value;
      liveQueryCache.delete(oldest);
    }
    return result;
  } catch {
    return {
      source: 'live',
      offline: true,
      total: 0,
      grandTotal: localTotal + liveTotalCount,
      localTotal,
      liveTotal: liveTotalCount,
      page: 1,
      pageSize: size,
      totalPages: 1,
      styles: getAllStyles(cat),
      licenses: LIVE_LICENSES.map((l) => ({ name: l.name, count: null })),
      items: []
    };
  }
}

function queryCatalog({ q = '', style = 'all', license = 'all', animOnly = false, page = 1, pageSize = 48 } = {}) {
  const cat = loadCatalog();
  const localTotal = cat.total || 0;
  const terms = String(q || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  // Filter by style + animOnly first so license pill counts reflect the active style cleanly
  const styleFiltered = [];
  const licCounts = new Map();
  for (const it of cat.items || []) {
    if (style && style !== 'all' && it.s !== style) continue;
    if (animOnly && !it.a) continue;
    styleFiltered.push(it);
    licCounts.set(it.l, (licCounts.get(it.l) || 0) + 1);
  }

  const licenses = [...licCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([name, count]) => ({ name, count }));

  const matched = [];
  for (const it of styleFiltered) {
    if (license && license !== 'all' && it.l !== license) continue;
    if (terms.length) {
      let ok = true;
      for (const term of terms) {
        if (!it.t.includes(term) && !it.n.toLowerCase().includes(term)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
    }
    matched.push(it);
  }

  const size = Math.max(12, Math.min(96, Number(pageSize) || 48));
  const totalPages = Math.max(1, Math.ceil(matched.length / size));
  const curPage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const start = (curPage - 1) * size;

  return {
    source: 'local',
    offline: false,
    total: matched.length,
    grandTotal: localTotal + liveTotalCount,
    localTotal,
    liveTotal: liveTotalCount,
    page: curPage,
    pageSize: size,
    totalPages,
    styles: getAllStyles(cat),
    licenses,
    items: matched.slice(start, start + size)
  };
}

async function queryCatalogAsync(params = {}) {
  const style = params.style || 'all';
  if (style === 'live') {
    return queryLive7tv(params);
  }
  const localRes = queryCatalog(params);
  // Smart universal search: if user searches in "Tous" for a license not in local 9k (e.g. Frieren, Goku, Pochita, Zelda, Hollow Knight...)
  // automatically query the 1.76M+ live engine so every license works seamlessly right from the main search bar!
  const q = String(params.q || '').trim();
  if (style === 'all' && q && (params.license === 'all' || !params.license) && localRes.total < 6) {
    const liveRes = await queryLive7tv({
      q,
      license: 'all',
      animOnly: Boolean(params.animOnly),
      page: params.page || 1,
      pageSize: params.pageSize || 48
    });
    if (!liveRes.offline && liveRes.items.length > 0) {
      const mergedItems = Number(params.page || 1) === 1
        ? [...localRes.items, ...liveRes.items].slice(0, Number(params.pageSize || 48))
        : liveRes.items;
      return {
        ...liveRes,
        source: 'hybrid',
        total: localRes.total + liveRes.total,
        items: mergedItems,
        licenses: localRes.licenses
      };
    }
  }
  return localRes;
}

module.exports = {
  LIVE_LICENSES,
  getCatalogMeta,
  getCatalogItem,
  resolveCatalogItemAsync,
  queryCatalog,
  queryLive7tv,
  queryCatalogAsync
};
