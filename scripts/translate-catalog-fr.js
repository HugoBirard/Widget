// Translates all Japanese B-SIDE LABEL sticker display names in src/shared/sticker-catalog.json
// into clean, natural French while preserving French + English + Japanese searchable tags in `t`.
const fs = require('fs');
const path = require('path');

const CATALOG_PATH = path.join(__dirname, '..', 'src', 'shared', 'sticker-catalog.json');
const HAS_JP = /[\u3040-\u30ff\u4e00-\u9fff]/;

// Curated character & franchise canonical French names (overrides literal machine translation)
const CANONICAL_FIXES = [
  [/\bGojo\s+Satoru\b/gi, 'Gojo Satoru'],
  [/\bSatoru\s+Gojo\b/gi, 'Gojo Satoru'],
  [/\bMonkey\s+D\.?\s*Luffy\b/gi, 'Luffy'],
  [/\bRoronoa\s+Zoro\b/gi, 'Zoro'],
  [/\bTrafalgar\s+Law\b/gi, 'Trafalgar Law'],
  [/\bJotaro\s+Kujo\b/gi, 'Jotaro Kujo'],
  [/\bJosuke\s+Higashikata\b/gi, 'Josuke'],
  [/\bYoshikage\s+Kira\b/gi, 'Kira Yoshikage'],
  [/\bRohan\s+Kishibe\b/gi, 'Rohan Kishibe'],
  [/\bToji\s+Fushiguro\b/gi, 'Toji Fushiguro'],
  [/\bMegumi\s+Fushiguro\b/gi, 'Megumi Fushiguro'],
  [/\bYuji\s+Itadori\b/gi, 'Yuji Itadori'],
  [/\bYuta\s+Okkotsu\b/gi, 'Yuta Okkotsu'],
  [/\bIzuku\s+Midoriya\b/gi, 'Deku'],
  [/\bKatsuki\s+Bakugo\b/gi, 'Bakugo'],
  [/\bShoto\s+Todoroki\b/gi, 'Todoroki'],
  [/\bRyomen\s+Sukuna\b/gi, 'Sukuna'],
  [/\bGengar\b/gi, 'Ectoplasma'],
  [/\bCharizard\b/gi, 'Dracaufeu'],
  [/\bSnorlax\b/gi, 'Ronflex'],
  [/\bEevee\b/gi, 'Évoli'],
  [/\bSlowpoke\b/gi, 'Ramoloss'],
  [/\bLapras\b/gi, 'Lokhlass'],
  [/\bDragonite\b/gi, 'Dracolosse'],
  [/\bMagikarp\b/gi, 'Magicarpe'],
  [/\bDitto\b/gi, 'Métamorph'],
  [/\bPsyduck\b/gi, 'Psykokwak'],
  [/\bBulbasaur\b/gi, 'Bulbizarre'],
  [/\bSquirtle\b/gi, 'Carapuce'],
  [/\bCharmander\b/gi, 'Salamèche'],
  [/\bJigglypuff\b/gi, 'Rondoudou'],
  [/\bMeowth\b/gi, 'Miaouss'],
  [/\bUmbreon\b/gi, 'Noctali'],
  [/\bEspeon\b/gi, 'Mentali'],
  [/\bSylveon\b/gi, 'Nymphali'],
  [/\bMimikyu\b/gi, 'Mimiqui'],
  [/\bRowlet\b/gi, 'Brindibou'],
  [/\bPiplup\b/gi, 'Tiplouf'],
  [/\bMudkip\b/gi, 'Gobou'],
  [/\bGardevoir\b/gi, 'Gardevoir'],
  [/\bCinnamoroll\b/gi, 'Cinnamoroll'],
  [/\bPompompurin\b/gi, 'Pompompurin'],
  [/\bMy Melody\b/gi, 'My Melody'],
  [/\bHello Kitty\b/gi, 'Hello Kitty']
];

function cleanTranslatedName(raw, license) {
  let s = String(raw || '')
    .replace(/^\s*\([^)]+\)\s*/g, '')
    .replace(/[「」『』｢｣""«»]/g, '')
    .replace(/\(bordure[^)]*\)|\(blanc\)|\(noir\)|\(rouge\)/gi, '')
    .replace(/\s*[—–-]\s*$/g, '')
    .replace(/^\s*[—–\-:;,.!?]+\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  for (const [rx, rep] of CANONICAL_FIXES) {
    s = s.replace(rx, rep);
  }
  // Remove duplicated prefix like "Luffy — Luffy Gear 5" -> "Luffy Gear 5"
  s = s.replace(/^([A-Za-zÀ-ÿ0-9]+)\s*[—–-]\s*\1\b/i, '$1');
  // Strip any leftover isolated Japanese chars
  if (HAS_JP.test(s)) {
    s = s.replace(/[\u3040-\u30ff\u4e00-\u9fff]+/g, '').replace(/\s+/g, ' ').replace(/^[—–\-:\s]+|[—–\-:\s]+$/g, '').trim();
  }
  if (!s || s.length < 2) {
    s = license && license !== 'Originaux B-SIDE' ? `Sticker ${license}` : 'Sticker B-SIDE';
  }
  // Capitalize first letter
  s = s.charAt(0).toUpperCase() + s.slice(1);
  if (s.length > 42) s = s.slice(0, 41).trim() + '…';
  return s;
}

async function translateBatch(lines, retries = 3) {
  const joined = lines.join('\n');
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ja&tl=fr&dt=t&q=${encodeURIComponent(joined)}`;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const full = (json?.[0] || []).map((seg) => seg?.[0] || '').join('');
      const parts = full.split('\n');
      if (parts.length === lines.length) return parts;
      // Fallback: align or split individually if newline count drifted
      if (lines.length === 1) return [full];
      const mid = Math.floor(lines.length / 2);
      const [a, b] = await Promise.all([
        translateBatch(lines.slice(0, mid), retries),
        translateBatch(lines.slice(mid), retries)
      ]);
      return [...a, ...b];
    } catch (err) {
      if (attempt === retries) return lines;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
  return lines;
}

(async () => {
  const cat = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const targets = [];
  for (let i = 0; i < cat.items.length; i++) {
    const it = cat.items[i];
    if (HAS_JP.test(it.n)) {
      // Strip decorative quotes/brackets before translating for cleaner French output
      const cleanSrc = it.n.replace(/[「」『』｢｣]/g, ' ').replace(/\s+/g, ' ').trim();
      targets.push({ idx: i, src: cleanSrc });
    }
  }
  console.log(`Found ${targets.length} items with Japanese text to translate into French...`);

  const BATCH_SIZE = 28;
  const batches = [];
  for (let i = 0; i < targets.length; i += BATCH_SIZE) {
    batches.push(targets.slice(i, i + BATCH_SIZE));
  }

  let done = 0;
  const CONCURRENCY = 6;
  let cursor = 0;

  async function worker() {
    while (cursor < batches.length) {
      const bi = cursor++;
      const batch = batches[bi];
      const translated = await translateBatch(batch.map((b) => b.src));
      for (let j = 0; j < batch.length; j++) {
        const it = cat.items[batch[j].idx];
        const frName = cleanTranslatedName(translated[j], it.l);
        it.n = frName;
        // Append clean French words to searchable tags `t`
        const frLow = frName.toLowerCase();
        if (!it.t.includes(frLow)) {
          it.t = `${frLow} ${it.t}`.slice(0, 220);
        }
      }
      done += batch.length;
      if (done % 560 < BATCH_SIZE || done === targets.length) {
        console.log(`  Translated ${done}/${targets.length}...`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  const remainingJp = cat.items.filter((it) => HAS_JP.test(it.n)).length;
  console.log(`Remaining Japanese names: ${remainingJp}`);
  console.log('Sample translated names:', cat.items.slice(0, 14).map((x) => `${x.n} [${x.l}]`));

  fs.writeFileSync(CATALOG_PATH, JSON.stringify(cat), 'utf8');
  const kb = (fs.statSync(CATALOG_PATH).size / 1024).toFixed(1);
  console.log(`Saved French catalog (${cat.items.length} items, ${kb} KB)`);
})();
