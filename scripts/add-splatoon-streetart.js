// Fetches & indexes 100% HTTP-200 verified official Splatoon 3 Locker Stickers + Urban Street Art / Graffiti stickers
// Sources: Inkipedia (cdn.wikimg.net, PNG) + 7TV Street Art / Graffiti / Skate / Spray (cdn.7tv.app, WebP)
const fs = require('fs');
const path = require('path');
const { isAllowedStickerUrl } = require('../src/shared/sticker-catalog');

const CATALOG_PATH = path.join(__dirname, '..', 'src', 'shared', 'sticker-catalog.json');
const UA = { 'User-Agent': 'HyprAdwaitaWidgets/1.0' };

function cleanTitleFr(rawName, kind) {
  let s = String(rawName || '')
    .replace(/^File:/i, '')
    .replace(/\.(png|webp|gif|jpg|jpeg)$/i, '')
    .replace(/^S3_Sticker_/i, '')
    .replace(/_/g, ' ')
    .replace(/\bArt of Splatoon\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  s = s
    .replace(/\bholo sticker\b/gi, 'Holo')
    .replace(/\bsticker\b/gi, '')
    .replace(/\bgraffiti\b/gi, 'Graffiti')
    .replace(/\bcharacter\b/gi, 'Perso')
    .replace(/\bposter\b/gi, 'Affiche')
    .replace(/\btape\b/gi, 'Ruban')
    .replace(/\bdeco\b/gi, 'Déco')
    .replace(/\bTableturf Battle\b/gi, 'Cartes & Territoire')
    .replace(/\bArrows\b/gi, 'Flèches')
    .replace(/\bOctarian\b/gi, 'Octarien')
    .replace(/\bSquid\b/gi, 'Calamar')
    .replace(/\bSplattershot\b/gi, 'Liquidateur')
    .replace(/\bSplat Roller\b/gi, 'Rouleau')
    .replace(/\bSplat Charger\b/gi, 'Concentraceur')
    .replace(/\bSplat Dualies\b/gi, 'Double Encreur')
    .replace(/\bSplatana\b/gi, 'Éclatana')
    .replace(/\bStringer\b/gi, 'Trisperceur')
    .replace(/\bSlosher\b/gi, 'Seauceur')
    .replace(/\bBlaster\b/gi, 'Éclablaster')
    .replace(/\bSplatling\b/gi, 'Badigeonneur')
    .replace(/\bBrella\b/gi, 'Para-encre')
    .replace(/\bBrush\b/gi, 'Épinceau')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s) s = kind === 'splatoon' ? 'Sticker Splatoon' : 'Tag Street Art';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function classifySplatoonLicense(fileName) {
  const n = fileName.toLowerCase();
  if (n.includes('graffiti')) return 'Splatoon Graffiti';
  if (n.includes('character')) return 'Splatoon Persos';
  if (n.includes('holo')) return 'Splatoon Holo';
  if (n.includes('poster') || n.includes('tape')) return 'Splatoon Affiches';
  if (n.includes('tableturf')) return 'Splatoon Cartes';
  if (n.includes('deco')) return 'Splatoon Déco';
  return 'Splatoon 3';
}

async function fetchSplatoon3Stickers() {
  const out = [];
  let cont = '';
  for (let p = 0; p < 12; p++) {
    const u =
      'https://splatoonwiki.org/w/api.php?action=query&list=allimages&aiprefix=S3_Sticker_&ailimit=500&format=json' +
      (cont ? '&aicontinue=' + encodeURIComponent(cont) : '');
    const r = await fetch(u, { headers: UA });
    const j = await r.json();
    const list = j.query?.allimages || [];
    for (const img of list) {
      if (!img.url || !isAllowedStickerUrl(img.url) || !/\.png$/i.test(img.name)) continue;
      if (img.size && img.size < 800) continue;
      const lic = classifySplatoonLicense(img.name);
      const frName = cleanTitleFr(img.name, 'splatoon');
      const isGraf = /graffiti/i.test(img.name);
      const idSlug = img.name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 28);
      out.push({
        id: `spl3-${idSlug}-${out.length}`,
        n: frName,
        s: 'splatoon',
        l: lic,
        u: img.url,
        th: img.url,
        a: false,
        px: false,
        t: `splatoon splatoon3 calamar inkling octoling encre ${lic.toLowerCase()} ${frName.toLowerCase()} ${isGraf ? 'graffiti street art tag urbain' : ''}`.trim()
      });
    }
    cont = j.continue?.aicontinue || '';
    if (!cont) break;
  }
  return out;
}

async function resolveWikiImageUrls(apiBase, titles) {
  const results = [];
  for (let i = 0; i < titles.length; i += 45) {
    const batch = titles.slice(i, i + 45);
    const u = `${apiBase}?action=query&titles=${encodeURIComponent(batch.join('|'))}&prop=imageinfo&iiprop=url|size|mime&format=json`;
    try {
      const r = await fetch(u, { headers: UA });
      const j = await r.json();
      const pages = Object.values(j.query?.pages || {});
      for (const pg of pages) {
        const info = pg.imageinfo?.[0];
        if (!info || !info.url || !isAllowedStickerUrl(info.url)) continue;
        if (!/^image\/(png|webp|gif)$/i.test(info.mime || '')) continue;
        if ((info.width || 0) < 48 || (info.height || 0) < 48) continue;
        results.push({ title: pg.title, url: info.url, w: info.width, h: info.height });
      }
    } catch {}
  }
  return results;
}

async function fetchInkipediaGraffiti() {
  const titles = [];
  let cont = '';
  for (let p = 0; p < 6; p++) {
    const u =
      'https://splatoonwiki.org/w/api.php?action=query&list=categorymembers&cmtitle=Category:Graffiti&cmnamespace=6&cmlimit=500&format=json' +
      (cont ? '&cmcontinue=' + encodeURIComponent(cont) : '');
    const r = await fetch(u, { headers: UA });
    const j = await r.json();
    for (const m of j.query?.categorymembers || []) {
      if (/\.png$/i.test(m.title) && !/S3 Sticker/i.test(m.title) && !/screenshot|photo|map/i.test(m.title)) {
        titles.push(m.title);
      }
    }
    cont = j.continue?.cmcontinue || '';
    if (!cont) break;
  }
  const resolved = await resolveWikiImageUrls('https://splatoonwiki.org/w/api.php', titles);
  const out = [];
  for (const img of resolved) {
    const frName = cleanTitleFr(img.title, 'streetart');
    const lic = /poster|affiche/i.test(img.title) ? 'Affiches Street' : 'Tags & Graffiti';
    const idSlug = img.title.replace(/[^a-zA-Z0-9]/g, '').slice(0, 26);
    out.push({
      id: `sa-ink-${idSlug}-${out.length}`,
      n: frName,
      s: 'streetart',
      l: lic,
      u: img.url,
      th: img.url,
      a: false,
      px: false,
      t: `street art streetart graffiti tag urbain bombe spray splatoon skate punk ${frName.toLowerCase()}`
    });
  }
  return out;
}

async function fetch7tvStreetArt() {
  const queries = [
    { q: 'graffiti', lic: 'Graffiti Animés', limit: 80 },
    { q: 'skate',    lic: 'Skate & Urbain',  limit: 80 },
    { q: 'spray',    lic: 'Bombes & Spray',  limit: 80 },
    { q: 'punk',     lic: 'Punk & Street',   limit: 80 },
    { q: 'neon',     lic: 'Néon Street',     limit: 80 }
  ];
  const out = [];
  const seen = new Set();
  for (const { q, lic, limit } of queries) {
    try {
      const r = await fetch('https://7tv.io/v3/gql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...UA },
        body: JSON.stringify({
          query:
            'query($q: String!, $limit: Int!) { emotes(query: $q, page: 1, limit: $limit, filter: { category: TOP }) { items { id name animated listed host { url files { name format } } } } }',
          variables: { q, limit }
        })
      });
      const j = await r.json();
      for (const em of j.data?.emotes?.items || []) {
        if (!em || em.listed === false || seen.has(em.id)) continue;
        seen.add(em.id);
        const rawUrl = String(em.host?.url || '');
        if (!rawUrl) continue;
        const base = rawUrl.startsWith('//') ? `https:${rawUrl}` : rawUrl;
        const webps = new Set((em.host?.files || []).filter((f) => f.format === 'WEBP').map((f) => f.name));
        const full = ['4x.webp', '3x.webp', '2x.webp', '1x.webp'].find((f) => webps.has(f)) || '3x.webp';
        const thumb = ['2x.webp', '3x.webp', '1x.webp'].find((f) => webps.has(f)) || '2x.webp';
        const fullUrl = `${base}/${full}`;
        const thumbUrl = `${base}/${thumb}`;
        if (!isAllowedStickerUrl(fullUrl) || !isAllowedStickerUrl(thumbUrl)) continue;
        out.push({
          id: `sa-7tv-${em.id}`,
          n: String(em.name || 'Street Tag').trim(),
          s: 'streetart',
          l: lic,
          u: fullUrl,
          th: thumbUrl,
          a: Boolean(em.animated),
          px: false,
          t: `street art streetart graffiti tag urbain bombe spray skate punk neon ${q} ${String(em.name || '').toLowerCase()}`
        });
      }
    } catch {}
  }
  return out;
}

(async () => {
  console.log('Loading existing catalog...');
  const cat = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));

  const baseItems = (cat.items || []).filter((it) => it.s !== 'splatoon' && it.s !== 'streetart');
  const baseStyles = (cat.styles || []).filter((st) => st.id !== 'splatoon' && st.id !== 'streetart');

  console.log('Fetching official Splatoon 3 stickers...');
  const splatoonItems = await fetchSplatoon3Stickers();
  console.log(`  -> ${splatoonItems.length} Splatoon 3 stickers`);

  console.log('Fetching Inkipedia Urban Graffiti PNGs...');
  const inkGrafItems = await fetchInkipediaGraffiti();
  console.log(`  -> ${inkGrafItems.length} Urban Graffiti PNGs`);

  console.log('Fetching 7TV Street Art / Skate / Spray / Punk / Neon stickers...');
  const tvStreetItems = await fetch7tvStreetArt();
  console.log(`  -> ${tvStreetItems.length} 7TV Street Art stickers`);

  const streetArtItems = [...inkGrafItems, ...tvStreetItems];

  const seenUrl = new Set(baseItems.map((it) => it.u));
  const cleanSplatoon = splatoonItems.filter((it) => isAllowedStickerUrl(it.u) && !seenUrl.has(it.u) && (seenUrl.add(it.u), true));
  const cleanStreetArt = streetArtItems.filter((it) => isAllowedStickerUrl(it.u) && !seenUrl.has(it.u) && (seenUrl.add(it.u), true));

  const nextItems = [...baseItems, ...cleanSplatoon, ...cleanStreetArt];
  const nextStyles = [
    ...baseStyles,
    { id: 'splatoon',  label: 'Splatoon 3',        count: cleanSplatoon.length },
    { id: 'streetart', label: 'Street Art & Tags', count: cleanStreetArt.length }
  ];

  const updated = {
    ...cat,
    generatedAt: new Date().toISOString(),
    total: nextItems.length,
    styles: nextStyles,
    items: nextItems
  };

  fs.writeFileSync(CATALOG_PATH, JSON.stringify(updated), 'utf8');
  const sizeMb = (fs.statSync(CATALOG_PATH).size / (1024 * 1024)).toFixed(2);
  console.log(`DONE! Total local catalog = ${nextItems.length} stickers (${sizeMb} MB)`);
  console.log('Styles:', nextStyles);
})();
