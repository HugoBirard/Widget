// Builds src/shared/sticker-catalog.json from the 3 user-validated styles:
// 1) Official B-SIDE LABEL (Pop-Art Japonais — ALL licensed & original transparent PNG stickers)
// 2) Official Valorant (Riot Games FR — ALL Sprays incl. 145 animated GIFs + ALL Gun Buddies/Mascottes)
// 3) Official Pokémon Pixel Art / Showdown Animated GIFs (Gen 1-5 + Gen 1-5 Shiny + Gen 6-9 = 1,674 animated GIFs!)
const fs = require('fs');
const path = require('path');

const OUT_PATH = path.join(__dirname, '..', 'src', 'shared', 'sticker-catalog.json');
const HAS_JP = /[\u3040-\u30ff\u4e00-\u9fff]/;

// Preserve already-translated French names from existing catalog so rebuilds stay fast!
const existingFrById = new Map();
try {
  if (fs.existsSync(OUT_PATH)) {
    const prev = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'));
    for (const it of prev.items || []) {
      if (it.id && it.n && !HAS_JP.test(it.n)) {
        existingFrById.set(it.id, { n: it.n, t: it.t });
      }
    }
  }
} catch {}

async function fetchJson(url, retries = 2) {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'HyprWidgetsCatalogBuilder/2.0' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      if (i === retries) return null;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  return null;
}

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
  [/銀魂/i, 'Gintama', 'gintama'],
  [/犬夜叉/i, 'Inuyasha', 'inuyasha'],
  [/名探偵コナン|コナン/i, 'Détective Conan', 'conan detective'],
  [/ストリートファイター/i, 'Street Fighter', 'street fighter'],
  [/ロックマン/i, 'Mega Man', 'megaman rockman'],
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
  [/悟空/g, 'Goku'], [/ベジータ/g, 'Vegeta'], [/ネコ|猫|ねこ/g, 'Chat'], [/柴/g, 'Shiba'],
  [/カエル/g, 'Grenouille'], [/ペンギン/g, 'Pingouin'], [/ラッコ/g, 'Loutre'], [/オオカミ/g, 'Loup'],
  [/ハムスター/g, 'Hamster'], [/パンダ/g, 'Panda'], [/ウサギ/g, 'Lapin'], [/キツネ/g, 'Renard Kitsune']
];

const EXCLUDE_BSIDE = /コンプリートセット|complete|キーリング|チャーム|Tシャツ|パーカー|トート|バッグ|ポーチ|バッジ|缶バッジ|アクリル|フィギュア|ステッカー帳|キャップ|タオル|マグカップ|スマホ|靴下|クッション|ぬいぐるみ|ストラップ|ファイル|カレンダー|ポストカード|ノート|ペン|ミラー|コースター|傘|ランチ|ボトル|ケース|カバー|パスケース|マグネット|ピンズ|リング|ピアス|イヤリング|ネックレス|ブレスレット|ワッペン/i;

function enrichBside(prod) {
  const title = String(prod.title || '').trim();
  const ptype = String(prod.product_type || '').trim();
  const tagsArr = Array.isArray(prod.tags) ? prod.tags : [];
  const rawImg = prod.images?.[0]?.src || '';
  if (!rawImg || !/\.png/i.test(rawImg)) return null;
  if (EXCLUDE_BSIDE.test(title) || EXCLUDE_BSIDE.test(ptype) || /complete|label_design|base|banner/i.test(rawImg)) return null;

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

  const id = `bs-${prod.id}`;
  const prevFr = existingFrById.get(id);
  let displayName;
  let searchTags;
  if (prevFr) {
    displayName = prevFr.n;
    searchTags = prevFr.t;
  } else {
    let cleanTitle = title.replace(/^\([^)]+\)\s*/, '').replace(/｢[^｣]*｣|「[^」]*」/g, '').trim() || title;
    displayName = foundChars.length ? `${foundChars[0]} — ${cleanTitle.slice(0, 26)}` : cleanTitle.slice(0, 34);
    displayName = displayName.replace(/\s+/g, ' ').trim();
    searchTags = `${title} ${license} ${extraTags.join(' ')} bside pop art japon`.toLowerCase().slice(0, 200);
  }

  const sep = rawImg.includes('?') ? '&' : '?';
  return {
    id,
    n: displayName,
    s: 'bside',
    l: license,
    t: searchTags,
    u: `${rawImg}${sep}width=520`,
    th: `${rawImg}${sep}width=220`
  };
}

async function fetchBsideCollection(collectionSlug, maxPages = 45) {
  const out = [];
  const CONC = 4;
  let page = 1;
  let stop = false;
  while (!stop && page <= maxPages) {
    const batchPages = [];
    for (let k = 0; k < CONC && page <= maxPages; k++, page++) batchPages.push(page);
    const resList = await Promise.all(
      batchPages.map((p) => fetchJson(`https://shop.bside-label.com/collections/${collectionSlug}/products.json?limit=250&page=${p}`))
    );
    for (const data of resList) {
      const prods = data?.products || [];
      if (!prods.length) { stop = true; continue; }
      for (const pr of prods) {
        const item = enrichBside(pr);
        if (item) out.push(item);
      }
      if (prods.length < 250) stop = true;
    }
  }
  return out;
}

async function fetchValorant() {
  const [spFr, spEn, bdFr, bdEn] = await Promise.all([
    fetchJson('https://valorant-api.com/v1/sprays?language=fr-FR'),
    fetchJson('https://valorant-api.com/v1/sprays?language=en-US'),
    fetchJson('https://valorant-api.com/v1/buddies?language=fr-FR'),
    fetchJson('https://valorant-api.com/v1/buddies?language=en-US')
  ]);
  const enSpMap = new Map();
  for (const e of spEn?.data || []) enSpMap.set(e.uuid, e.displayName || '');
  const enBdMap = new Map();
  for (const e of bdEn?.data || []) enBdMap.set(e.uuid, e.displayName || '');

  const out = [];
  for (const sp of spFr?.data || []) {
    const isAnim = Boolean(sp.animationGif);
    const url = sp.animationGif || sp.fullTransparentIcon || sp.displayIcon;
    if (!url) continue;
    const frName = String(sp.displayName || '').replace(/^Graffiti\s+/i, '').trim() || 'Spray Valorant';
    const enName = String(enSpMap.get(sp.uuid) || '').replace(/\s+Spray$/i, '').trim();
    const item = {
      id: `val-${sp.uuid.slice(0, 12)}`,
      n: frName,
      s: 'valorant',
      l: isAnim ? 'Valorant Animés' : 'Valorant Sprays',
      t: `${frName} ${enName} valorant riot spray ${isAnim ? 'anime gif' : ''}`.toLowerCase(),
      u: url,
      th: sp.fullTransparentIcon || sp.displayIcon || url
    };
    if (isAnim) item.a = 1;
    out.push(item);
  }
  for (const bd of bdFr?.data || []) {
    if (!bd.displayIcon) continue;
    const frName = String(bd.displayName || '').replace(/^Porte-bonheur\s+/i, '').trim() || 'Porte-bonheur Valorant';
    const enName = String(enBdMap.get(bd.uuid) || '').replace(/\s+Buddy$/i, '').trim();
    out.push({
      id: `vbd-${bd.uuid.slice(0, 12)}`,
      n: frName,
      s: 'valorant',
      l: 'Valorant Mascottes',
      t: `${frName} ${enName} valorant riot buddy porte-bonheur mascotte`.toLowerCase(),
      u: bd.displayIcon,
      th: bd.displayIcon
    });
  }
  return out;
}

async function fetchPokemonPixel() {
  const [listData, tyradex] = await Promise.all([
    fetchJson('https://pokeapi.co/api/v2/pokemon?limit=1025'),
    fetchJson('https://tyradex.vercel.app/api/v1/pokemon')
  ]);
  const results = listData?.results || [];
  const frNames = {};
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

    if (id <= 649) {
      const gen =
        id <= 151 ? 'Pokémon Gen 1' :
        id <= 251 ? 'Pokémon Gen 2' :
        id <= 386 ? 'Pokémon Gen 3' :
        id <= 493 ? 'Pokémon Gen 4' : 'Pokémon Gen 5';
      const gifUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${id}.gif`;
      const shinyUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/shiny/${id}.gif`;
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
      out.push({
        id: `pxs-${id}`,
        n: `${fr} (Shiny)`,
        s: 'pixel',
        l: 'Pokémon Shiny',
        t: `${fr} ${enCap} shiny chromatique pokemon pixel retro anime gif #${id}`.toLowerCase(),
        u: shinyUrl,
        th: shinyUrl,
        a: 1,
        px: 1
      });
    } else {
      const gen =
        id <= 721 ? 'Pokémon Gen 6' :
        id <= 809 ? 'Pokémon Gen 7' :
        id <= 905 ? 'Pokémon Gen 8' : 'Pokémon Gen 9';
      const gifUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/${id}.gif`;
      out.push({
        id: `px-${id}`,
        n: fr,
        s: 'pixel',
        l: gen,
        t: `${fr} ${enCap} pokemon pixel showdown anime gif #${id}`.toLowerCase(),
        u: gifUrl,
        th: gifUrl,
        a: 1,
        px: 1
      });
    }
  }
  return out;
}

(async () => {
  console.log('1/3 Fetching ALL official B-SIDE LABEL stickers...');
  const [bLic, bOrig, bAll] = await Promise.all([
    fetchBsideCollection('binge-scroll-page-license', 12),
    fetchBsideCollection('binge-scroll-page-original', 20),
    fetchBsideCollection('all', 42)
  ]);
  const bMap = new Map();
  for (const item of [...bLic, ...bOrig, ...bAll]) {
    if (!bMap.has(item.id)) bMap.set(item.id, item);
  }
  const bside = [...bMap.values()];
  console.log(`   -> B-SIDE LABEL: ${bside.length} stickers (${bside.filter((x) => HAS_JP.test(x.n)).length} nouveaux à traduire)`);

  console.log('2/3 Fetching ALL Valorant Sprays + Mascottes (FR + EN)...');
  const valorant = await fetchValorant();
  console.log(`   -> Valorant: ${valorant.length} stickers (${valorant.filter((x) => x.a).length} animés)`);

  console.log('3/3 Fetching ALL Pokémon Pixel Art Animated GIFs (Gen 1-9 + Shiny)...');
  const pixel = await fetchPokemonPixel();
  console.log(`   -> Pixel Art Animé: ${pixel.length} stickers`);

  const all = [...bside, ...valorant, ...pixel];
  const payload = {
    version: 2,
    generatedAt: new Date().toISOString(),
    total: all.length,
    styles: [
      { id: 'bside',    label: 'B-SIDE LABEL',    count: bside.length },
      { id: 'valorant', label: 'Valorant',         count: valorant.length },
      { id: 'pixel',    label: 'Pixel Art Animé',  count: pixel.length }
    ],
    items: all
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(payload), 'utf8');
  const kb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
  console.log(`DONE! Saved ${all.length} stickers to ${OUT_PATH} (${kb} KB)`);
})();
