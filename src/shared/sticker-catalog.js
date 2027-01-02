// Hybrid 1,775,000+ Smart Sticker Finder Engine
// 1) Local offline-indexed curated French catalog (9,002 stickers: B-SIDE LABEL, Valorant, Pixel Art Animé)
// 2) Live 7TV transparent static & animated WebP engine (1,766,240+ stickers across all pop-culture licenses, zero API key)
// 3) Bilingual FR/EN synonyms, mood tags, universe explorer, accent-insensitive & typo-tolerant search
const fs = require('fs');
const path = require('path');

const CATALOG_PATH = path.join(__dirname, 'sticker-catalog.json');
const SEVENTV_GQL_URL = 'https://7tv.io/v3/gql';
const ALLOWED_STICKER_HOSTS = new Set([
  'cdn.7tv.app',
  'cdn.shopify.com',
  'media.valorant-api.com',
  'cdn.wikimg.net',
  'raw.githubusercontent.com'
]);

function isAllowedStickerUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_STICKER_HOSTS.has(host)) return false;
    if (host === 'raw.githubusercontent.com' && !parsed.pathname.startsWith('/PokeAPI/sprites/')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function hasValidImageMagicBytes(buf) {
  if (!buf || buf.length < 12) return false;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) return true;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // GIF87a / GIF89a
  if (
    buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) && buf[5] === 0x61
  ) return true;
  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) return true;
  return false;
}

async function fetchAllowedStickerImage(rawUrl, options = {}) {
  const {
    headers = { 'User-Agent': 'HyprAdwaitaWidgets/1.0' },
    minBytes = 100,
    maxBytes = 10 * 1024 * 1024,
    timeoutMs = 10000,
    maxRedirects = 3
  } = options;
  let currentUrl = String(rawUrl || '').trim();
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (!isAllowedStickerUrl(currentUrl)) return null;
    try {
      const res = await fetch(currentUrl, {
        headers,
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) return null;
        currentUrl = new URL(loc, currentUrl).href;
        continue;
      }
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < minBytes || buf.length > maxBytes) return null;
      if (!hasValidImageMagicBytes(buf)) return null;
      return buf;
    } catch {
      return null;
    }
  }
  return null;
}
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

// Guided 2-level Universe Explorer for instant discovery without guessing keywords
const CATALOG_UNIVERSES = [
  {
    id: 'popular',
    label: '★ Populaires',
    chips: [
      { label: 'Tendances 1,7M+', style: 'live', q: '', license: 'Tendances' },
      { label: 'Splatoon 3',      style: 'splatoon', q: '', license: 'all' },
      { label: 'Street Art',      style: 'streetart', q: '', license: 'all' },
      { label: 'B-SIDE LABEL',    style: 'bside', q: '', license: 'all' },
      { label: 'Valorant',        style: 'valorant', q: '', license: 'all' },
      { label: 'Pokémon',         style: 'pixel', q: '', license: 'all' },
      { label: 'One Piece',       style: 'all', q: 'luffy', license: 'all' },
      { label: 'Arcane / Jinx',   style: 'live', q: 'jinx', license: 'all' },
      { label: 'Frieren',         style: 'live', q: 'frieren', license: 'all' }
    ]
  },
  {
    id: 'anime',
    label: '⚔ Anime',
    chips: [
      { label: 'One Piece',       style: 'all',  q: 'luffy', license: 'all' },
      { label: 'Dragon Ball',     style: 'live', q: 'goku', license: 'all' },
      { label: 'Jujutsu Kaisen',  style: 'all',  q: 'gojo', license: 'all' },
      { label: 'Demon Slayer',    style: 'live', q: 'nezuko', license: 'all' },
      { label: 'Chainsaw Man',    style: 'live', q: 'pochita', license: 'all' },
      { label: 'Naruto',          style: 'live', q: 'naruto', license: 'all' },
      { label: 'Frieren',         style: 'live', q: 'frieren', license: 'all' },
      { label: 'JoJo',            style: 'bside', q: '', license: 'JoJo' },
      { label: 'Studio Ghibli',   style: 'live', q: 'totoro', license: 'all' },
      { label: 'Attack on Titan', style: 'live', q: 'eren', license: 'all' },
      { label: 'Bleach',          style: 'live', q: 'ichigo', license: 'all' },
      { label: 'Cyberpunk',       style: 'live', q: 'cyberpunk', license: 'all' },
      { label: 'Evangelion',      style: 'live', q: 'evangelion', license: 'all' }
    ]
  },
  {
    id: 'gaming',
    label: '🎮 Jeux',
    chips: [
      { label: 'Splatoon 3',      style: 'splatoon', q: '', license: 'all' },
      { label: 'Valorant',        style: 'valorant', q: '', license: 'all' },
      { label: 'Pokémon',         style: 'pixel', q: '', license: 'all' },
      { label: 'Zelda',           style: 'live', q: 'zelda', license: 'all' },
      { label: 'Hollow Knight',   style: 'live', q: 'hollow', license: 'all' },
      { label: 'Minecraft',       style: 'live', q: 'minecraft', license: 'all' },
      { label: 'Genshin Impact',  style: 'live', q: 'genshin', license: 'all' },
      { label: 'Arcane / LoL',    style: 'live', q: 'jinx', license: 'all' },
      { label: 'Elden Ring',      style: 'live', q: 'elden', license: 'all' },
      { label: 'Undertale',       style: 'live', q: 'sans', license: 'all' },
      { label: 'Mario',           style: 'live', q: 'mario', license: 'all' },
      { label: 'Kirby',           style: 'live', q: 'kirby', license: 'all' }
    ]
  },
  {
    id: 'moods',
    label: '😺 Humeurs',
    chips: [
      { label: '😄 Content',      style: 'live', q: 'happy', license: 'all' },
      { label: '😢 Triste',       style: 'live', q: 'sad', license: 'all' },
      { label: '😡 Rage / Colère', style: 'live', q: 'angry', license: 'all' },
      { label: '😴 Dodo / Chill', style: 'all',  q: 'dodo', license: 'all' },
      { label: '💃 Danse',        style: 'live', q: 'dance', license: 'all' },
      { label: '☕ Café / Focus', style: 'live', q: 'coffee', license: 'all' },
      { label: '😂 Rire / Mème',  style: 'live', q: 'laugh', license: 'all' },
      { label: '❤️ Amour',        style: 'live', q: 'love', license: 'all' },
      { label: '😱 Choqué',       style: 'live', q: 'shock', license: 'all' },
      { label: '🎵 Musique / Vibe', style: 'live', q: 'vibe', license: 'all' },
      { label: '🏆 Gaming / GG',  style: 'all',  q: 'gg', license: 'all' }
    ]
  },
  {
    id: 'aesthetic',
    label: '🎨 Styles',
    chips: [
      { label: '🎨 Street Art & Graffiti', style: 'streetart', q: '', license: 'all' },
      { label: '🦑 Splatoon Graffiti',     style: 'splatoon', q: '', license: 'Splatoon Graffiti' },
      { label: 'B-SIDE Japonais',          style: 'bside', q: '', license: 'all' },
      { label: 'Pixel Art Animé',          style: 'pixel', q: '', license: 'all' },
      { label: 'Valorant Animés',          style: 'valorant', q: '', license: 'all', animFilter: 'animated' },
      { label: 'Néon / Cyber',             style: 'live', q: 'neon', license: 'all' },
      { label: 'Chats & Animaux',          style: 'bside', q: '', license: 'Chats & Animaux' },
      { label: 'Espace & Lune',            style: 'live', q: 'space', license: 'all' },
      { label: 'Crânes & Rock',            style: 'live', q: 'skull', license: 'all' }
    ]
  }
];

// French / multi-word franchise & mood aliases -> optimal 7TV search term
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
  'attack on titan': 'eren',
  'snk': 'eren',
  'attaque des titans': 'eren',
  'bleach': 'ichigo',
  'hunter x hunter': 'killua',
  'hxh': 'killua',
  'star wars': 'vader',
  'dark vador': 'vader',
  'elden ring': 'elden',
  'dark souls': 'souls',
  'arcane': 'jinx',
  'league of legends': 'jinx',
  'lol': 'jinx',
  'zelda': 'zelda',
  'dracaufeu': 'charizard',
  'ronflex': 'snorlax',
  'evoli': 'eevee',
  'ectoplasma': 'gengar',
  'salameche': 'charmander',
  'carapuce': 'squirtle',
  'bulbizarre': 'bulbasaur',
  'amphinobi': 'greninja',
  'noctali': 'umbreon',
  'chat': 'cat',
  'chats': 'cat',
  'chaton': 'cat',
  'chien': 'dog',
  'chiens': 'dog',
  'renard': 'fox',
  'loup': 'wolf',
  'requin': 'shark',
  'ours': 'bear',
  'lapin': 'bunny',
  'canard': 'duck',
  'grenouille': 'pepe',
  'fantome': 'ghost',
  'crane': 'skull',
  'squelette': 'skeleton',
  'coeur': 'heart',
  'amour': 'love',
  'bisou': 'kiss',
  'calin': 'hug',
  'content': 'happy',
  'joie': 'happy',
  'heureux': 'happy',
  'triste': 'sad',
  'pleure': 'cry',
  'colere': 'angry',
  'enerve': 'angry',
  'rage': 'rage',
  'dodo': 'sleep',
  'dormir': 'sleep',
  'fatigue': 'tired',
  'chill': 'comfy',
  'danse': 'dance',
  'fete': 'party',
  'cafe': 'coffee',
  'the': 'tea',
  'manger': 'eat',
  'pizza': 'pizza',
  'ramen': 'ramen',
  'rire': 'laugh',
  'mdr': 'laugh',
  'choc': 'shock',
  'choque': 'shock',
  'surpris': 'shock',
  'musique': 'vibe',
  'ecoute': 'jam',
  'feu': 'fire',
  'flamme': 'fire',
  'eclair': 'lightning',
  'etoile': 'star',
  'lune': 'moon',
  'soleil': 'sun',
  'pluie': 'rain',
  'espace': 'space',
  'fleur': 'flower',
  'epee': 'sword',
  'samourai': 'samurai',
  'code': 'coding',
  'pc': 'gaming',
  'travail': 'work',
  'street art': 'graffiti',
  'streetart': 'graffiti',
  'tag': 'graffiti',
  'bombe': 'spray',
  'urbain': 'graffiti',
  'splatoon': 'splatoon',
  'splatoon 3': 'splatoon',
  'calamar': 'splatoon',
  'octaling': 'splatoon',
  'encre': 'splatoon'
};

// Local bilingual synonym expansion (so typing English OR French finds local French catalog items too)
const LOCAL_SYNONYMS = {
  cat: 'chat',
  cats: 'chat',
  dog: 'chien',
  fox: 'renard',
  wolf: 'loup',
  ghost: 'fantome',
  skull: 'crane',
  heart: 'coeur',
  fire: 'feu',
  sleep: 'dormir',
  dodo: 'dormir',
  charizard: 'dracaufeu',
  snorlax: 'ronflex',
  eevee: 'evoli',
  gengar: 'ectoplasma',
  bulbasaur: 'bulbizarre',
  squirtle: 'carapuce',
  charmander: 'salameche',
  umbreon: 'noctali',
  greninja: 'amphinobi',
  sword: 'epee',
  flower: 'fleur',
  moon: 'lune',
  star: 'etoile',
  coffee: 'cafe'
};

const SURPRISE_THEMES = [
  'goku', 'pochita', 'frieren', 'gojo', 'luffy', 'jinx', 'zelda', 'hollow',
  'cat', 'pikachu', 'naruto', 'totoro', 'cyberpunk', 'kirby', 'vibe', 'dance'
];

let cache = null;
let itemById = null;
let foldedIndex = null; // lazily built only when a text search runs
let metaCache = null; // tiny { total, styles } parsed from first 4 KB without loading 4.33 MB items
let evictTimer = null;
let liveTotalCount = DEFAULT_LIVE_TOTAL;

const CATALOG_IDLE_EVICT_MS = 2 * 60 * 1000;
const liveQueryCache = new Map();
const liveItemCache = new Map();
const LIVE_CACHE_TTL_MS = 90 * 1000;
const MAX_LIVE_QUERIES = 100;
const MAX_LIVE_ITEMS = 3000;

function foldText(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Fast bounded Levenshtein distance for typo tolerance (returns > maxDist early)
function editDistanceBounded(a, b, maxDist = 2) {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (Math.abs(al - bl) > maxDist) return maxDist + 1;
  if (!al) return bl;
  if (!bl) return al;
  let prev = new Array(bl + 1);
  let cur = new Array(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;
  for (let i = 1; i <= al; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= bl; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > maxDist) return maxDist + 1;
    const tmp = prev;
    prev = cur;
    cur = tmp;
  }
  return prev[bl];
}

function unloadCatalog() {
  if (evictTimer) {
    clearTimeout(evictTimer);
    evictTimer = null;
  }
  cache = null;
  itemById = null;
  foldedIndex = null;
}

function scheduleCatalogEvict() {
  if (evictTimer) clearTimeout(evictTimer);
  evictTimer = setTimeout(() => {
    evictTimer = null;
    unloadCatalog();
  }, CATALOG_IDLE_EVICT_MS);
  if (typeof evictTimer.unref === 'function') {
    evictTimer.unref();
  }
}

function readCatalogHeaderMeta() {
  if (metaCache) return metaCache;
  if (cache) {
    metaCache = {
      total: Number(cache.total || 0),
      styles: Array.isArray(cache.styles) ? cache.styles : []
    };
    return metaCache;
  }
  let fd = null;
  try {
    fd = fs.openSync(CATALOG_PATH, fs.constants.O_RDONLY);
    const buf = Buffer.alloc(4096);
    const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
    if (bytesRead > 0) {
      const head = buf.subarray(0, bytesRead).toString('utf8');
      const itemsIdx = head.indexOf(',"items":[');
      if (itemsIdx > 0) {
        const parsed = JSON.parse(`${head.slice(0, itemsIdx)}}`);
        if (typeof parsed.total === 'number' && Array.isArray(parsed.styles)) {
          metaCache = { total: parsed.total, styles: parsed.styles };
          return metaCache;
        }
      }
    }
  } catch {
    // Fallback below
  } finally {
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
    }
  }
  const cat = loadCatalog();
  metaCache = {
    total: Number(cat.total || 0),
    styles: Array.isArray(cat.styles) ? cat.styles : []
  };
  return metaCache;
}

function loadCatalog() {
  if (cache) {
    scheduleCatalogEvict();
    return cache;
  }
  try {
    const raw = fs.readFileSync(CATALOG_PATH, 'utf8');
    cache = JSON.parse(raw);
    itemById = new Map();
    const items = cache.items || [];
    for (let i = 0; i < items.length; i++) {
      itemById.set(items[i].id, items[i]);
    }
    foldedIndex = null;
    metaCache = {
      total: Number(cache.total || 0),
      styles: Array.isArray(cache.styles) ? cache.styles : []
    };
  } catch {
    cache = { total: 0, styles: [], items: [] };
    itemById = new Map();
    foldedIndex = [];
  }
  scheduleCatalogEvict();
  return cache;
}

function ensureFoldedIndex() {
  const cat = loadCatalog();
  if (foldedIndex) return foldedIndex;
  const items = cat.items || [];
  foldedIndex = new Array(items.length);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const folded = foldText(`${it.n} ${it.l} ${it.t || ''}`);
    foldedIndex[i] = {
      full: folded,
      name: foldText(it.n),
      words: folded.split(' ').filter((w) => w.length >= 3)
    };
  }
  return foldedIndex;
}

function getAllStyles(cat) {
  const base = Array.isArray(cat.styles) ? cat.styles : [];
  return [
    { id: 'live', label: '🌐 Multi-Licences Live', count: liveTotalCount },
    ...base
  ];
}

function getCatalogMeta() {
  const meta = readCatalogHeaderMeta();
  const localTotal = meta.total || 0;
  return {
    total: localTotal,
    liveTotal: liveTotalCount,
    combinedTotal: localTotal + liveTotalCount,
    styles: getAllStyles(meta),
    universes: CATALOG_UNIVERSES
  };
}

function getCatalogItem(id) {
  const key = String(id || '');
  const liveHit = liveItemCache.get(key);
  if (liveHit) return liveHit;
  if (key.startsWith('7tv-')) return null;
  loadCatalog();
  return itemById.get(key) || null;
}

function rememberLiveItem(item) {
  if (!item || !item.id) return;
  liveItemCache.set(item.id, item);
  if (liveItemCache.size > MAX_LIVE_ITEMS) {
    const firstKey = liveItemCache.keys().next().value;
    liveItemCache.delete(firstKey);
  }
}

function resolveAnimFilter(params = {}) {
  if (params.animFilter === 'animated' || params.animFilter === 'static' || params.animFilter === 'all') {
    return params.animFilter;
  }
  return params.animOnly ? 'animated' : 'all';
}

function normalizeLiveQuery(rawQ, license) {
  const cleanQ = String(rawQ || '').trim();
  if (cleanQ) {
    const folded = foldText(cleanQ);
    if (LIVE_QUERY_ALIASES[folded]) return LIVE_QUERY_ALIASES[folded];
    const parts = folded.split(' ').filter(Boolean);
    if (parts.length === 1 && LIVE_QUERY_ALIASES[parts[0]]) return LIVE_QUERY_ALIASES[parts[0]];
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

async function queryLive7tv({ q = '', license = 'all', animOnly = false, animFilter, page = 1, pageSize = 48 } = {}) {
  const cat = readCatalogHeaderMeta();
  const localTotal = cat.total || 0;
  const af = resolveAnimFilter({ animOnly, animFilter });
  const size = Math.max(12, Math.min(72, Number(pageSize) || 48));
  const curPage = Math.max(1, Math.min(200, Number(page) || 1));
  const searchTerm = normalizeLiveQuery(q, license);
  const licenseLabel =
    (license && license !== 'all' && license !== 'Tendances')
      ? license
      : (q ? String(q).trim() : 'Multi-Licences');

  const cacheKey = `${searchTerm}|${af}|${curPage}|${size}`;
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
  if (af === 'animated') filter.animated = true;

  // For static-only on 7TV (which lacks an animated:false filter in GQL), fetch a wider slice & filter client-side
  const fetchLimit = af === 'static' ? Math.min(100, size * 2) : size;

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
        variables: { q: searchTerm, page: curPage, limit: fetchLimit, filter }
      })
    });
    clearTimeout(timer);

    if (!res.ok) throw new Error(`7TV HTTP ${res.status}`);
    const json = await res.json();
    const payload = json?.data?.emotes;
    if (!payload) throw new Error('Empty 7TV payload');

    const total = Number(payload.count || 0);
    if (!searchTerm && af === 'all' && total > 1000000) {
      liveTotalCount = total;
    }

    let items = (payload.items || [])
      .filter((it) => it && it.listed !== false)
      .filter((it) => af !== 'static' || !it.animated)
      .map((it) => map7tvEmote(it, licenseLabel))
      .filter(Boolean);

    if (items.length > size) items = items.slice(0, size);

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

function queryCatalog({ q = '', style = 'all', license = 'all', animOnly = false, animFilter, page = 1, pageSize = 48 } = {}) {
  const cat = loadCatalog();
  const localTotal = cat.total || 0;
  const af = resolveAnimFilter({ animOnly, animFilter });
  const foldedQ = foldText(q);
  const rawTerms = foldedQ.split(' ').filter(Boolean);
  // Expand each term with optional FR/EN synonym so both "cat" & "chat" or "charizard" & "dracaufeu" match locally
  const termGroups = rawTerms.map((t) => {
    const alts = [t];
    if (LOCAL_SYNONYMS[t]) alts.push(LOCAL_SYNONYMS[t]);
    if (LIVE_QUERY_ALIASES[t]) alts.push(LIVE_QUERY_ALIASES[t]);
    return [...new Set(alts)];
  });

  const items = cat.items || [];
  const styleFiltered = [];
  const licCounts = new Map();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (style && style !== 'all' && it.s !== style) continue;
    if (af === 'animated' && !it.a) continue;
    if (af === 'static' && it.a) continue;
    styleFiltered.push({ it, idx: i });
    licCounts.set(it.l, (licCounts.get(it.l) || 0) + 1);
  }

  const licenses = [...licCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([name, count]) => ({ name, count }));

  const activeFoldedIndex = termGroups.length ? ensureFoldedIndex() : null;
  const scored = [];
  for (const { it, idx } of styleFiltered) {
    if (license && license !== 'all' && it.l !== license) continue;
    if (!termGroups.length) {
      scored.push({ it, score: 1 });
      continue;
    }
    const fi = activeFoldedIndex[idx];
    let ok = true;
    let score = 0;
    for (const alts of termGroups) {
      let termHit = false;
      for (const alt of alts) {
        if (fi.name === alt) {
          score += 100;
          termHit = true;
          break;
        }
        if (fi.name.startsWith(alt)) {
          score += 50;
          termHit = true;
          break;
        }
        if (fi.name.includes(alt)) {
          score += 30;
          termHit = true;
          break;
        }
        if (fi.full.includes(alt)) {
          score += 12;
          termHit = true;
          break;
        }
      }
      if (!termHit) {
        ok = false;
        break;
      }
    }
    if (ok) scored.push({ it, score });
  }

  // Typo-tolerant fuzzy fallback if exact substring search returned 0 results (e.g. "pikchu", "dracofeu", "lufy")
  let fuzzyUsed = false;
  if (scored.length === 0 && rawTerms.length > 0 && rawTerms.every((t) => t.length >= 4)) {
    const fiArr = activeFoldedIndex || ensureFoldedIndex();
    for (const { it, idx } of styleFiltered) {
      if (license && license !== 'all' && it.l !== license) continue;
      const fi = fiArr[idx];
      let allMatched = true;
      let distSum = 0;
      for (const term of rawTerms) {
        const maxD = term.length >= 7 ? 2 : 1;
        let best = maxD + 1;
        for (const w of fi.words) {
          const d = editDistanceBounded(term, w, maxD);
          if (d < best) {
            best = d;
            if (best === 0) break;
          }
        }
        if (best > maxD) {
          allMatched = false;
          break;
        }
        distSum += best;
      }
      if (allMatched) {
        scored.push({ it, score: 10 - distSum });
        fuzzyUsed = true;
      }
    }
  }

  if (termGroups.length) {
    scored.sort((a, b) => b.score - a.score);
  }

  const matched = scored.map((s) => s.it);
  const size = Math.max(12, Math.min(96, Number(pageSize) || 48));
  const totalPages = Math.max(1, Math.ceil(matched.length / size));
  const curPage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const start = (curPage - 1) * size;

  return {
    source: 'local',
    fuzzy: fuzzyUsed,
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

async function querySurpriseMe({ animOnly = false, animFilter, pageSize = 48 } = {}) {
  const cat = loadCatalog();
  const localTotal = cat.total || 0;
  const af = resolveAnimFilter({ animOnly, animFilter });
  const size = Math.max(12, Math.min(72, Number(pageSize) || 48));

  // Sample 24 random local curated stickers (filtered by animFilter)
  const localPool = (cat.items || []).filter((it) => {
    if (af === 'animated') return Boolean(it.a);
    if (af === 'static') return !it.a;
    return true;
  });
  const localPick = [];
  const usedIdx = new Set();
  const localTarget = Math.min(24, localPool.length);
  while (localPick.length < localTarget && usedIdx.size < localPool.length) {
    const r = Math.floor(Math.random() * localPool.length);
    if (!usedIdx.has(r)) {
      usedIdx.add(r);
      localPick.push(localPool[r]);
    }
  }

  // Plus 24 live popular stickers from a random fun theme!
  const theme = SURPRISE_THEMES[Math.floor(Math.random() * SURPRISE_THEMES.length)];
  const randomPage = 1 + Math.floor(Math.random() * 3);
  const liveRes = await queryLive7tv({ q: theme, animFilter: af, page: randomPage, pageSize: 24 });
  const combined = [];
  const maxLen = Math.max(localPick.length, liveRes.items.length);
  for (let i = 0; i < maxLen && combined.length < size; i++) {
    if (localPick[i]) combined.push(localPick[i]);
    if (liveRes.items[i] && combined.length < size) combined.push(liveRes.items[i]);
  }

  return {
    source: 'surprise',
    surpriseTheme: theme,
    offline: liveRes.offline,
    total: combined.length,
    grandTotal: localTotal + liveTotalCount,
    localTotal,
    liveTotal: liveTotalCount,
    page: 1,
    pageSize: size,
    totalPages: 1,
    styles: getAllStyles(cat),
    licenses: [],
    items: combined
  };
}

async function queryCatalogAsync(params = {}) {
  if (params.mode === 'random') {
    return querySurpriseMe(params);
  }
  const style = params.style || 'all';
  if (style === 'live') {
    return queryLive7tv(params);
  }
  const localRes = queryCatalog(params);
  // Unified Smart Hybrid Search: whenever the user searches in "Tous", combine best local French matches + live 1.76M+ results!
  const q = String(params.q || '').trim();
  const page = Number(params.page || 1);
  const pageSize = Number(params.pageSize || 48);
  if (style === 'all' && q && (params.license === 'all' || !params.license)) {
    const liveRes = await queryLive7tv({
      q,
      license: 'all',
      animOnly: Boolean(params.animOnly),
      animFilter: params.animFilter,
      page,
      pageSize
    });
    if (!liveRes.offline && liveRes.items.length > 0) {
      let mergedItems;
      if (page === 1) {
        // Keep up to 16 best curated local hits first, then seamlessly fill with top live multi-license hits!
        const topLocal = localRes.items.slice(0, 16);
        const remaining = Math.max(0, pageSize - topLocal.length);
        mergedItems = [...topLocal, ...liveRes.items.slice(0, remaining)];
      } else {
        mergedItems = liveRes.items;
      }
      return {
        ...liveRes,
        source: localRes.items.length > 0 ? 'hybrid' : 'live',
        fuzzy: localRes.fuzzy,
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
  CATALOG_UNIVERSES,
  ALLOWED_STICKER_HOSTS,
  isAllowedStickerUrl,
  hasValidImageMagicBytes,
  fetchAllowedStickerImage,
  getCatalogMeta,
  getCatalogItem,
  unloadCatalog,
  resolveCatalogItemAsync,
  queryCatalog,
  queryLive7tv,
  queryCatalogAsync
};
