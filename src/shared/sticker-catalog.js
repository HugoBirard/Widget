// Fast in-memory searchable index over 5,140+ real stickers (B-SIDE LABEL, Valorant, Pixel Art Animé)
const fs = require('fs');
const path = require('path');

const CATALOG_PATH = path.join(__dirname, 'sticker-catalog.json');
let cache = null;
let itemById = null;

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

function getCatalogMeta() {
  const cat = loadCatalog();
  return { total: cat.total || 0, styles: cat.styles || [] };
}

function getCatalogItem(id) {
  loadCatalog();
  return itemById.get(String(id || '')) || null;
}

function queryCatalog({ q = '', style = 'all', license = 'all', animOnly = false, page = 1, pageSize = 48 } = {}) {
  const cat = loadCatalog();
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
    total: matched.length,
    grandTotal: cat.total || 0,
    page: curPage,
    pageSize: size,
    totalPages,
    styles: cat.styles || [],
    licenses,
    items: matched.slice(start, start + size)
  };
}

module.exports = { getCatalogMeta, getCatalogItem, queryCatalog };
