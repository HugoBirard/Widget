// Fetches & indexes official Splatoon 3 Locker Stickers + Urban Street Art / Graffiti PNGs (Inkipedia + JSR/JSRF)
// Appends them cleanly (idempotent, deduplicated) to src/shared/sticker-catalog.json with French names & tags!
const fs = require('fs');
const path = require('path');

const CATALOG_PATH = path.join(__dirname, '..', 'src', 'shared', 'sticker-catalog.json');
const UA = { 'User-Agent': 'HyprAdwaitaWidgets/1.0' };

function cleanTitleFr(rawName, kind) {
  let s = String(rawName || '')
    .replace(/^File:/i, '')
    .replace(/\.(png|webp|gif|jpg|jpeg)$/i, '')
    .replace(/^S3_Sticker_/i, '')
    .replace(/_/g, ' ')
    .replace(/\bJSRF\b/gi, '')
    .replace(/\bJSR\b/gi, '')
    .replace(/\bArt of Splatoon\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Translate common suffixes/terms into natural French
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
    .replace(/\bStreet Tag\b/gi, 'Tag Urbain')
    .replace(/\bBubble Letters\b/gi, 'Lettres Bubble')
    .replace(/\bGrim Reaper\b/gi, 'Faucheuse')
    .replace(/\bOctarian\b/gi, 'Octarien')
    .replace(/\bSquid\b/gi, 'Calamar')
    .replace(/\bInkling\b/gi, 'Inkling')
    .replace(/\bOctoling\b/gi, 'Octaling')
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
  // Capitalize first char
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
      if (!img.url || !/\.png$/i.test(img.name)) continue;
      // Keep clean transparent PNGs (skip tiny broken ones)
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
  // MediaWiki allows up to 50 titles per imageinfo request
  for (let i = 0; i < titles.length; i += 45) {
    const batch = titles.slice(i, i + 45);
    const u = `${apiBase}?action=query&titles=${encodeURIComponent(batch.join('|'))}&prop=imageinfo&iiprop=url|size|mime&format=json`;
    try {
      const r = await fetch(u, { headers: UA });
      const j = await r.json();
      const pages = Object.values(j.query?.pages || {});
      for (const pg of pages) {
        const info = pg.imageinfo?.[0];
        if (!info || !info.url) continue;
        if (!/^image\/(png|webp|gif)$/i.test(info.mime || '')) continue;
        if ((info.width || 0) < 48 || (info.height || 0) < 48) continue;
        // Strip Fandom revision query for clean caching if needed, keep full valid URL
        results.push({ title: pg.title, url: info.url, w: info.width, h: info.height });
      }
    } catch {
      // continue on transient batch error
    }
  }
  return results;
}

async function fetchJsrStreetArt() {
  const titleSet = new Set();
  for (const page of ['Graffiti (JSR)', 'Graffiti (JSRF)']) {
    let cont = '';
    for (let p = 0; p < 5; p++) {
      const u =
        `https://jetsetradio.fandom.com/api.php?action=query&titles=${encodeURIComponent(page)}&prop=images&imlimit=500&format=json` +
        (cont ? '&imcontinue=' + encodeURIComponent(cont) : '');
      const r = await fetch(u, { headers: UA });
      const j = await r.json();
      const pages = Object.values(j.query?.pages || {});
      for (const im of pages[0]?.images || []) {
        if (/\.png$/i.test(im.title) && !/icon|logo|wiki|button|placeholder|stub|flag/i.test(im.title)) {
          titleSet.add(im.title);
        }
      }
      cont = j.continue?.imcontinue || '';
      if (!cont) break;
    }
  }
  const resolved = await resolveWikiImageUrls('https://jetsetradio.fandom.com/api.php', [...titleSet]);
  const out = [];
  for (const img of resolved) {
    const frName = cleanTitleFr(img.title, 'streetart');
    const isJsrf = /jsrf/i.test(img.title);
    const lic = isJsrf ? 'Graffiti JSRF' : 'Graffiti Jet Set';
    const idSlug = img.title.replace(/[^a-zA-Z0-9]/g, '').slice(0, 26);
    out.push({
      id: `sa-jsr-${idSlug}-${out.length}`,
      n: frName,
      s: 'streetart',
      l: lic,
      u: img.url,
      th: img.url,
      a: false,
      px: false,
      t: `street art streetart graffiti tag urbain bombe spray skate hiphop jet set radio ${frName.toLowerCase()}`
    });
  }
  return out;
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
      // Skip S3_Sticker_* duplicates (already in Splatoon 3!) and screenshots/photos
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

(async () => {
  console.log('Loading existing catalog...');
  const cat = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));

  // Remove previous splatoon/streetart entries if re-running so script is 100% idempotent
  const baseItems = (cat.items || []).filter((it) => it.s !== 'splatoon' && it.s !== 'streetart');
  const baseStyles = (cat.styles || []).filter((st) => st.id !== 'splatoon' && st.id !== 'streetart');

  console.log('Fetching official Splatoon 3 stickers...');
  const splatoonItems = await fetchSplatoon3Stickers();
  console.log(`  -> ${splatoonItems.length} Splatoon 3 stickers`);

  console.log('Fetching Jet Set Radio Street Art / Graffiti PNGs...');
  const jsrItems = await fetchJsrStreetArt();
  console.log(`  -> ${jsrItems.length} JSR/JSRF Street Art stickers`);

  console.log('Fetching Inkipedia Urban Graffiti PNGs...');
  const inkGrafItems = await fetchInkipediaGraffiti();
  console.log(`  -> ${inkGrafItems.length} Urban Graffiti stickers`);

  const streetArtItems = [...jsrItems, ...inkGrafItems];

  // Deduplicate by URL
  const seenUrl = new Set(baseItems.map((it) => it.u));
  const cleanSplatoon = splatoonItems.filter((it) => !seenUrl.has(it.u) && (seenUrl.add(it.u), true));
  const cleanStreetArt = streetArtItems.filter((it) => !seenUrl.has(it.u) && (seenUrl.add(it.u), true));

  const nextItems = [...baseItems, ...cleanSplatoon, ...cleanStreetArt];
  const nextStyles = [
    ...baseStyles,
    { id: 'splatoon',  label: 'Splatoon 3',       count: cleanSplatoon.length },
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
