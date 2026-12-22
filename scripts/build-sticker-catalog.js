// Builds src/shared/sticker-catalog.json from the 3 user-validated sources:
// 1) Official B-SIDE LABEL (Pop-Art Japonais — licensed & original transparent PNGs)
// 2) Official Valorant Sprays (Riot Games FR — static PNG + animated GIFs)
// 3) Official Pokémon Pixel Art 16-bit Animated GIFs (Gen 1 -> Gen 5, 649 animated sprites)
const fs = require('fs');
const path = require('path');

const OUT_PATH = path.join(__dirname, '..', 'src', 'shared', 'sticker-catalog.json');

async function fetchJson(url, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'HyprWidgetsCatalogBuilder/1.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (i === retries) return null;
      await new Promise((r) => setTimeout(r, 600));
    }
  }
  return null;
}

// Map Japanese license names to clean French/English license keywords ONLY (character names are matched individually via CHAR_MAP!)
const BSIDE_ALIASES = [
  [/ワンピース/i, 'One Piece', 'one piece'],
  [/呪術廻戦/i, 'Jujutsu Kaisen', 'jujutsu kaisen jjk'],
  [/ジョジョ/i, 'JoJo', 'jojo bizarre adventure'],
  [/ポケモン|ポケットモンスター/i, 'Pokémon', 'pokemon'],
  [/ドラゴンボール/i, 'Dragon Ball', 'dragon ball dbz'],
  [/モンスターハンター/i, 'Monster Hunter', 'monster hunter mh'],
  [/エヴァンゲリオン/i, 'Evangelion', 'evangelion eva'],
  [/サンリオ|キティ|クロミ|シナモン|ポムポム/i, 'Sanrio', 'sanrio'],
  [/ちいかわ/i, 'Chiikawa', 'chiikawa'],
  [/鬼滅/i, 'Demon Slayer', 'demon slayer kimetsu'],
  [/チェーンソーマン|チェンソーマン/i, 'Chainsaw Man', 'chainsaw man'],
  [/NARUTO|ナルト/i, 'Naruto', 'naruto'],
  [/進撃の巨人/i, 'Attack on Titan', 'attack on titan snk'],
  [/僕のヒーロー|ヒロアカ/i, 'My Hero Academia', 'mha my hero academia'],
  [/スパイファミリー|SPY/i, 'Spy x Family', 'spy family'],
  [/ハイキュー/i, 'Haikyuu', 'haikyuu'],
  [/ケロロ/i, 'Keroro', 'keroro'],
  [/星のカービィ|カービィ/i, 'Kirby', 'kirby nintendo'],
  [/ゼルダ/i, 'Zelda', 'zelda'],
  [/マーベル|MARVEL|スパイダーマン/i, 'Marvel', 'marvel'],
  [/ディズニー|ミッキー/i, 'Disney', 'disney'],
  [/ネコ|猫|ねこ|cat/i, 'Chats & Animaux', 'chat neko cat kawaii'],
  [/犬|イヌ|柴|シバ|dog/i, 'Chats & Animaux', 'chien shiba dog inu'],
  [/カエル|蛙|frog/i, 'Chats & Animaux', 'grenouille frog kaeru'],
  [/ペンギン|アザラシ|ラッコ|パンダ|クマ|ウサギ|キツネ/i, 'Chats & Animaux', 'animal']
];

const CHAR_MAP = [
  [/ルフィ/g, 'Luffy'], [/ゾロ/g, 'Zoro'], [/サンジ/g, 'Sanji'], [/ナミ/g, 'Nami'],
  [/チョッパー/g, 'Chopper'], [/ロー/g, 'Law'], [/シャンクス/g, 'Shanks'], [/エース/g, 'Ace'],
  [/ロビン/g, 'Robin'], [/ウソップ/g, 'Usopp'], [/ブルック/g, 'Brook'], [/ジンベエ/g, 'Jinbe'],
  [/五条/g, 'Gojo Satoru'], [/宿儺/g, 'Sukuna'], [/虎杖/g, 'Yuji Itadori'], [/伏黒\s*甚爾/g, 'Toji Fushiguro'],
  [/伏黒\s*恵/g, 'Megumi Fushiguro'], [/乙骨/g, 'Yuta Okkotsu'], [/釘崎/g, 'Nobara'], [/夏油/g, 'Geto'],
  [/承太郎/g, 'Jotaro Kujo'], [/仗助/g, 'Josuke'], [/露伴/g, 'Rohan'], [/吉良/g, 'Kira'],
  [/億泰/g, 'Okuyasu'], [/康一/g, 'Koichi'], [/ジョセフ/g, 'Joseph'], [/DIO|ディオ/g, 'Dio'],
  [/ピカチュウ/g, 'Pikachu'], [/ゲンガー/g, 'Ectoplasma Gengar'], [/リザードン/g, 'Dracaufeu Charizard'],
  [/イーブイ/g, 'Evoli Eevee'], [/カビゴン/g, 'Ronflex Snorlax'], [/ミュウツー/g, 'Mewtwo'],
  [/悟空/g, 'Goku'], [/ベジータ/g, 'Vegeta'], [/ネコ|猫|ねこ/g, 'Chat Neko'], [/柴/g, 'Shiba'],
  [/カエル/g, 'Grenouille'], [/ペンギン/g, 'Pingouin'], [/ラッコ/g, 'Loutre'], [/オオカミ/g, 'Loup'],
  [/ハムスター/g, 'Hamster'], [/パンダ/g, 'Panda'], [/ウサギ/g, 'Lapin'], [/キツネ/g, 'Kitsune Renard']
];

const EXCLUDE_BSIDE = /コンプリートセット|complete|キーリング|チャーム|Tシャツ|パーカー|トート|バッグ|ポーチ|バッジ|缶バッジ|アクリル|フィギュア|ステッカー帳|キャップ|タオル|マグカップ|スマホ|靴下|クッション|ぬいぐるみ|ストラップ/i;

function enrichBside(prod) {
  const title = String(prod.title || '').trim();
  const tagsArr = Array.isArray(prod.tags) ? prod.tags : [];
  const rawImg = prod.images?.[0]?.src || '';
  if (!rawImg || !/\.png/i.test(rawImg)) return null;
  if (EXCLUDE_BSIDE.test(title) || /complete|label_design|base|banner/i.test(rawImg)) return null;

  let license = 'Originaux B-SIDE';
  const extraTags = [];
  for (const [rx, lic, kw] of BSIDE_ALIASES) {
    if (rx.test(title) || tagsArr.some((t) => rx.test(t))) {
      license = lic;
      extraTags.push(kw);
      break;
    }
  }
  const foundChars = [];
  for (const [rx, label] of CHAR_MAP) {
    if (rx.test(title)) {
      foundChars.push(label);
      extraTags.push(label.toLowerCase());
    }
  }

  // Build readable display name (prepend recognized character/license if title is Japanese)
  let cleanTitle = title.replace(/^\([^)]+\)\s*/, '').replace(/｢[^｣]*｣|「[^」]*」/g, '').trim();
  if (!cleanTitle) cleanTitle = title;
  let displayName = foundChars.length
    ? `${foundChars[0]} — ${cleanTitle.slice(0, 26)}`
    : `${cleanTitle.slice(0, 34)}`;
  displayName = displayName.replace(/\s+/g, ' ').trim();

  const sep = rawImg.includes('?') ? '&' : '?';
  const fullUrl = `${rawImg}${sep}width=520`;
  const thumbUrl = `${rawImg}${sep}width=220`;

  return {
    id: `bs-${prod.id}`,
    n: displayName,
    s: 'bside',
    l: license,
    t: `${title} ${license} ${extraTags.join(' ')} bside pop art japon`.toLowerCase().slice(0, 180),
    u: fullUrl,
    th: thumbUrl
  };
}

async function fetchBsideCollection(collectionSlug, maxPages = 10) {
  const out = [];
  for (let page = 1; page <= maxPages; page++) {
    const url = `https://shop.bside-label.com/collections/${collectionSlug}/products.json?limit=250&page=${page}`;
    const data = await fetchJson(url);
    const prods = data?.products || [];
    if (!prods.length) break;
    for (const p of prods) {
      const item = enrichBside(p);
      if (item) out.push(item);
    }
    if (prods.length < 250) break;
  }
  return out;
}

async function fetchValorant() {
  const data = await fetchJson('https://valorant-api.com/v1/sprays?language=fr-FR');
  const enData = await fetchJson('https://valorant-api.com/v1/sprays?language=en-US');
  const enMap = new Map();
  for (const e of enData?.data || []) enMap.set(e.uuid, e.displayName || '');

  const out = [];
  for (const sp of data?.data || []) {
    const isAnim = Boolean(sp.animationGif);
    const url = sp.animationGif || sp.fullTransparentIcon || sp.displayIcon;
    if (!url) continue;
    const frName = String(sp.displayName || '').replace(/^Graffiti\s+/i, '').trim() || 'Spray Valorant';
    const enName = String(enMap.get(sp.uuid) || '').replace(/\s+Spray$/i, '').trim();
    const item = {
      id: `val-${sp.uuid.slice(0, 12)}`,
      n: frName,
      s: 'valorant',
      l: isAnim ? 'Valorant Animés' : 'Valorant',
      t: `${frName} ${enName} valorant riot spray ${isAnim ? 'anime gif' : ''}`.toLowerCase(),
      u: url,
      th: sp.fullTransparentIcon || sp.displayIcon || url
    };
    if (isAnim) item.a = 1;
    out.push(item);
  }
  return out;
}

// Popular French Pokémon names + PokeAPI fetch for Gen 1..5 (649 animated pixel-art GIFs!)
async function fetchPokemonPixel() {
  const listData = await fetchJson('https://pokeapi.co/api/v2/pokemon?limit=649');
  const results = listData?.results || [];
  // Fetch French names from a single public Pokémon FR JSON mirror (fast 1-shot!) with graceful English fallback
  let frNames = {};
  const tyradex = await fetchJson('https://tyradex.vercel.app/api/v1/pokemon');
  if (Array.isArray(tyradex)) {
    for (const p of tyradex) {
      if (p.pokedex_id && p.name?.fr) frNames[p.pokedex_id] = p.name.fr;
    }
  }

  const out = [];
  for (let i = 0; i < results.length; i++) {
    const id = i + 1;
    const en = results[i].name.replace(/-/g, ' ');
    const enCap = en.replace(/\b\w/g, (m) => m.toUpperCase());
    const fr = frNames[id] || enCap;
    const gen =
      id <= 151 ? 'Pokémon Gen 1' :
      id <= 251 ? 'Pokémon Gen 2' :
      id <= 386 ? 'Pokémon Gen 3' :
      id <= 493 ? 'Pokémon Gen 4' : 'Pokémon Gen 5';
    const gifUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${id}.gif`;
    out.push({
      id: `px-${id}`,
      n: fr,
      s: 'pixel',
      l: gen,
      t: `${fr} ${enCap} pokemon pixel retro 16bit anime gif #${id}`.toLowerCase(),
      u: gifUrl,
      th: gifUrl,
      a: 1,
      px: 1
    });
  }
  return out;
}

(async () => {
  console.log('1/3 Fetching official B-SIDE LABEL stickers (licensed + original)...');
  const [bLic, bOrig] = await Promise.all([
    fetchBsideCollection('binge-scroll-page-license', 8),
    fetchBsideCollection('binge-scroll-page-original', 8)
  ]);
  const bMap = new Map();
  for (const item of [...bLic, ...bOrig]) {
    if (!bMap.has(item.id)) bMap.set(item.id, item);
  }
  const bside = [...bMap.values()];
  console.log(`   -> B-SIDE LABEL: ${bside.length} stickers`);

  console.log('2/3 Fetching official Valorant sprays (FR + EN tags)...');
  const valorant = await fetchValorant();
  console.log(`   -> Valorant: ${valorant.length} stickers (${valorant.filter((x) => x.a).length} animés)`);

  console.log('3/3 Fetching 649 Pokémon Pixel Art animated GIFs...');
  const pixel = await fetchPokemonPixel();
  console.log(`   -> Pixel Art Animé: ${pixel.length} stickers`);

  const all = [...bside, ...valorant, ...pixel];
  const payload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    total: all.length,
    styles: [
      { id: 'bside',    label: 'B-SIDE LABEL',   count: bside.length },
      { id: 'valorant', label: 'Valorant',        count: valorant.length },
      { id: 'pixel',    label: 'Pixel Art Animé', count: pixel.length }
    ],
    items: all
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(payload), 'utf8');
  const kb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
  console.log(`DONE! Saved ${all.length} stickers to ${OUT_PATH} (${kb} KB)`);
})();
