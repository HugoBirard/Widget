// Pro Curated Vector Sticker Collection + Die-Cut Vinyl / Neon / Glass Renderer
// Themes: Arcane & Street, HUD & Sci-Fi, Musique & Lo-Fi, Japonais & Cyber-Tokyo, Gaming, Minimal

window.COLOR_PALETTES = [
  { id: 'arcane',     name: 'Arcane Jinx',   primary: '#ff2e97', secondary: '#33ccff', style: 'hyprland' },
  { id: 'tokyo',      name: 'Tokyo Night',   primary: '#7aa2f7', secondary: '#bb9af7', style: 'hyprland' },
  { id: 'valorant',   name: 'Valorant',      primary: '#ff4655', secondary: '#00f5d4', style: 'cyber' },
  { id: 'synthwave',  name: 'Synthwave',     primary: '#ff6ec7', secondary: '#00f0ff', style: 'cyber' },
  { id: 'catppuccin', name: 'Catppuccin',    primary: '#cba6f7', secondary: '#89b4fa', style: 'hyprland' },
  { id: 'cybermint',  name: 'Cyber Mint',    primary: '#00ff99', secondary: '#33ccff', style: 'glass' }
];

window.STICKER_CATEGORIES = [
  'Tous',
  'Arcane & Street',
  'HUD & Sci-Fi',
  'Musique & Lo-Fi',
  'Japonais',
  'Gaming',
  'Minimal'
];

window.STICKER_FINISHES = [
  { id: 'white-outline', label: 'Contour Blanc' },
  { id: 'clean',         label: 'Sans contour' },
  { id: 'vinyl-white',   label: 'Vinyle + Ombre' },
  { id: 'vinyl-color',   label: 'Contour Couleur' },
  { id: 'vinyl-dark',    label: 'Contour Sombre' },
  { id: 'glass',         label: 'Badge Verre' }
];

window.STICKER_ANIMATIONS = [
  { id: 'none',    label: 'Fixe' },
  { id: 'float',   label: 'Flottant' },
  { id: 'breathe', label: 'Respiration' },
  { id: 'pulse',   label: 'Pulsation' },
  { id: 'spin',    label: 'Rotation' },
  { id: 'tilt',    label: 'Balancier' },
  { id: 'glow',    label: 'Halo Néon' },
  { id: 'flicker', label: 'Scintillement' },
  { id: 'glitch',  label: 'Glitch Cyber' },
  { id: 'bob',     label: 'Rebond Street' }
];

window.BUILTIN_STICKERS = [
  /* ===================== ARCANE & STREET ===================== */
  {
    id: 'jinx-cloud',
    name: 'Nuage Jinx',
    category: 'Arcane & Street',
    defaultAnim: 'bob',
    defaultColor: '#ff2e97',
    defaultColor2: '#33ccff',
    svg: (c = '#ff2e97', c2 = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M28 74 C18 74 14 64 19 56 C16 45 25 36 36 38 C42 26 60 23 70 33 C82 28 96 36 95 49 C105 53 105 68 94 74 Z"
              fill="#151525" stroke="${c}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M36 52 L46 62 M46 52 L36 62" stroke="${c2}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M72 52 L82 62 M82 52 L72 62" stroke="${c2}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M46 66 Q60 72 74 65" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>
        <polygon points="56,76 47,94 57,94 51,108 71,88 60,88 66,76" fill="${c2}" stroke="#151525" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M24 26 L27 32 L33 34 L27 36 L24 42 L21 36 L15 34 L21 32 Z" fill="${c}"/>
        <circle cx="96" cy="28" r="3" fill="${c2}"/>
      </svg>`
  },
  {
    id: 'hextech',
    name: 'Rune Hextech',
    category: 'Arcane & Street',
    defaultAnim: 'glow',
    defaultColor: '#33ccff',
    defaultColor2: '#f9e2af',
    svg: (c = '#33ccff', c2 = '#f9e2af') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <polygon points="60,10 104,35 104,85 60,110 16,85 16,35" fill="#121626" stroke="${c2}" stroke-width="2.8" stroke-linejoin="round"/>
        <polygon points="60,22 93,41 93,79 60,98 27,79 27,41" fill="${c}" fill-opacity="0.14" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="60" cy="60" r="19" stroke="${c2}" stroke-width="1.8" stroke-dasharray="6 4"/>
        <polygon points="60,36 74,60 60,84 46,60" fill="${c}" fill-opacity="0.85" stroke="#ffffff" stroke-width="1.4"/>
        <circle cx="60" cy="60" r="5" fill="#ffffff"/>
        <path d="M60 10 V22 M104 35 L93 41 M104 85 L93 79 M60 110 V98 M16 85 L27 79 M16 35 L27 41" stroke="${c2}" stroke-width="1.8"/>
      </svg>`
  },
  {
    id: 'bolt-tag',
    name: 'Éclair Street',
    category: 'Arcane & Street',
    defaultAnim: 'flicker',
    defaultColor: '#ff2e97',
    defaultColor2: '#33ccff',
    svg: (c = '#ff2e97', c2 = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <polygon points="72,14 31,64 56,64 46,108 92,53 66,53" fill="${c2}" transform="translate(5,3)" opacity="0.75"/>
        <polygon points="72,14 31,64 56,64 46,108 92,53 66,53" fill="${c}" stroke="#141422" stroke-width="2.6" stroke-linejoin="round"/>
        <polyline points="66,26 44,56 59,56" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"/>
        <path d="M26 28 L34 28 M30 24 L30 32" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="94" cy="90" r="3.5" fill="${c}"/>
      </svg>`
  },
  {
    id: 'spray-x',
    name: 'Tag Croix X',
    category: 'Arcane & Street',
    defaultAnim: 'tilt',
    defaultColor: '#ff2e97',
    defaultColor2: '#00ff99',
    svg: (c = '#ff2e97', c2 = '#00ff99') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="18" y="18" width="84" height="84" rx="22" fill="#141422" stroke="${c}" stroke-width="3.2"/>
        <path d="M36 36 L84 84" stroke="${c}" stroke-width="10" stroke-linecap="round"/>
        <path d="M84 36 L36 84" stroke="${c2}" stroke-width="10" stroke-linecap="round"/>
        <path d="M36 36 L84 84" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity="0.65"/>
        <circle cx="60" cy="60" r="7" fill="#141422" stroke="#ffffff" stroke-width="2.2"/>
        <path d="M88 22 L92 12 M96 30 L106 27" stroke="${c2}" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`
  },

  /* ===================== HUD & SCI-FI ===================== */
  {
    id: 'crosshair',
    name: 'Viseur HUD',
    category: 'HUD & Sci-Fi',
    defaultAnim: 'pulse',
    defaultColor: '#ff4655',
    defaultColor2: '#00f5d4',
    svg: (c = '#ff4655', c2 = '#00f5d4') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="38" fill="#0f121e" fill-opacity="0.72" stroke="${c2}" stroke-opacity="0.55" stroke-width="1.8" stroke-dasharray="14 8"/>
        <circle cx="60" cy="60" r="22" stroke="${c}" stroke-width="2.2"/>
        <path d="M60 12 V30 M60 90 V108 M12 60 H30 M90 60 H108" stroke="${c}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M24 34 V24 H34 M86 24 H96 V34 M96 86 V96 H86 M34 96 H24 V86" stroke="${c2}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="60" cy="60" r="3.5" fill="#ffffff"/>
      </svg>`
  },
  {
    id: 'radar',
    name: 'Radar Sci-Fi',
    category: 'HUD & Sci-Fi',
    defaultAnim: 'spin',
    defaultColor: '#00ff99',
    defaultColor2: '#33ccff',
    svg: (c = '#00ff99', c2 = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="48" fill="#0e141c" stroke="${c}" stroke-width="2.4"/>
        <circle cx="60" cy="60" r="34" stroke="${c}" stroke-opacity="0.35" stroke-width="1.4"/>
        <circle cx="60" cy="60" r="19" stroke="${c}" stroke-opacity="0.35" stroke-width="1.4"/>
        <line x1="60" y1="12" x2="60" y2="108" stroke="${c}" stroke-opacity="0.22" stroke-width="1.2"/>
        <line x1="12" y1="60" x2="108" y2="60" stroke="${c}" stroke-opacity="0.22" stroke-width="1.2"/>
        <path d="M60 60 L60 14 A46 46 0 0 1 101 38 Z" fill="${c}" fill-opacity="0.32"/>
        <line x1="60" y1="60" x2="100" y2="38" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="77" cy="40" r="3.8" fill="#ffffff"/>
        <circle cx="42" cy="76" r="3" fill="${c2}"/>
        <circle cx="60" cy="60" r="4" fill="${c}"/>
      </svg>`
  },
  {
    id: 'reactor',
    name: 'Réacteur Arc',
    category: 'HUD & Sci-Fi',
    defaultAnim: 'glow',
    defaultColor: '#33ccff',
    defaultColor2: '#cba6f7',
    svg: (c = '#33ccff', c2 = '#cba6f7') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="48" fill="#101320" stroke="${c}" stroke-width="2.4"/>
        <circle cx="60" cy="60" r="38" stroke="${c2}" stroke-width="5" stroke-dasharray="10 6"/>
        <circle cx="60" cy="60" r="25" stroke="${c}" stroke-width="2.2"/>
        <circle cx="60" cy="60" r="14" fill="${c}" fill-opacity="0.9"/>
        <circle cx="60" cy="60" r="7" fill="#ffffff"/>
        <path d="M60 12 V24 M60 96 V108 M12 60 H24 M96 60 H108" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'hexgrid',
    name: 'Grille Hexa',
    category: 'HUD & Sci-Fi',
    defaultAnim: 'float',
    defaultColor: '#33ccff',
    defaultColor2: '#cba6f7',
    svg: (c = '#33ccff', c2 = '#cba6f7') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <polygon points="60,16 80,28 80,50 60,62 40,50 40,28" fill="#14182a" stroke="${c}" stroke-width="2.4"/>
        <polygon points="39,52 59,64 59,86 39,98 19,86 19,64" fill="#14182a" stroke="${c2}" stroke-width="2.4"/>
        <polygon points="81,52 101,64 101,86 81,98 61,86 61,64" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="2.4"/>
        <circle cx="60" cy="39" r="5" fill="${c}"/>
        <circle cx="39" cy="75" r="4.5" fill="${c2}"/>
        <circle cx="81" cy="75" r="5" fill="#ffffff"/>
      </svg>`
  },
  {
    id: 'chip',
    name: 'Puce Cyber',
    category: 'HUD & Sci-Fi',
    defaultAnim: 'breathe',
    defaultColor: '#00f0ff',
    defaultColor2: '#ff6ec7',
    svg: (c = '#00f0ff', c2 = '#ff6ec7') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M40 16 V30 M53 16 V30 M67 16 V30 M80 16 V30 M40 90 V104 M53 90 V104 M67 90 V104 M80 90 V104 M16 40 H30 M16 53 H30 M16 67 H30 M16 80 H30 M90 40 H104 M90 53 H104 M90 67 H104 M90 80 H104"
              stroke="${c2}" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="28" y="28" width="64" height="64" rx="12" fill="#131624" stroke="${c}" stroke-width="2.8"/>
        <rect x="42" y="42" width="36" height="36" rx="6" fill="${c}" fill-opacity="0.18" stroke="${c}" stroke-width="2"/>
        <circle cx="60" cy="60" r="6" fill="${c2}"/>
        <circle cx="48" cy="48" r="2.2" fill="#ffffff"/>
        <circle cx="72" cy="72" r="2.2" fill="#ffffff"/>
      </svg>`
  },

  /* ===================== MUSIQUE & LO-FI ===================== */
  {
    id: 'cassette',
    name: 'Cassette Lo-Fi',
    category: 'Musique & Lo-Fi',
    defaultAnim: 'float',
    defaultColor: '#ff6ec7',
    defaultColor2: '#33ccff',
    svg: (c = '#ff6ec7', c2 = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="12" y="26" width="96" height="68" rx="11" fill="#161626" stroke="${c}" stroke-width="2.8"/>
        <rect x="20" y="34" width="80" height="34" rx="6" fill="${c}" fill-opacity="0.16" stroke="${c2}" stroke-width="1.8"/>
        <circle cx="42" cy="51" r="9" fill="#11111b" stroke="#ffffff" stroke-width="2"/>
        <circle cx="78" cy="51" r="9" fill="#11111b" stroke="#ffffff" stroke-width="2"/>
        <circle cx="42" cy="51" r="3" fill="${c}"/>
        <circle cx="78" cy="51" r="3" fill="${c2}"/>
        <line x1="51" y1="51" x2="69" y2="51" stroke="${c2}" stroke-width="2.4" stroke-dasharray="3 3"/>
        <polygon points="34,94 42,76 78,76 86,94" fill="#0f0f1a" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="49" cy="85" r="2.4" fill="${c2}"/>
        <circle cx="71" cy="85" r="2.4" fill="${c}"/>
      </svg>`
  },
  {
    id: 'vinyl',
    name: 'Vinyle Néon',
    category: 'Musique & Lo-Fi',
    defaultAnim: 'spin',
    defaultColor: '#ff2e97',
    defaultColor2: '#33ccff',
    svg: (c = '#ff2e97', c2 = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="48" fill="#11111b" stroke="${c}" stroke-width="2.6"/>
        <circle cx="60" cy="60" r="39" stroke="#ffffff" stroke-opacity="0.16" stroke-width="1.4"/>
        <circle cx="60" cy="60" r="31" stroke="#ffffff" stroke-opacity="0.14" stroke-width="1.4"/>
        <path d="M60 16 A44 44 0 0 1 101 44" stroke="${c2}" stroke-width="3" stroke-linecap="round"/>
        <path d="M60 104 A44 44 0 0 1 19 76" stroke="${c}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="60" cy="60" r="18" fill="${c}" stroke="#ffffff" stroke-width="1.6"/>
        <circle cx="60" cy="60" r="5" fill="#11111b"/>
      </svg>`
  },
  {
    id: 'headphones',
    name: 'Casque Studio',
    category: 'Musique & Lo-Fi',
    defaultAnim: 'bob',
    defaultColor: '#cba6f7',
    defaultColor2: '#33ccff',
    svg: (c = '#cba6f7', c2 = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M24 64 V56 C24 34 40 18 60 18 C80 18 96 34 96 56 V64" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
        <path d="M32 54 C32 38 44 26 60 26 C76 26 88 38 88 54" stroke="${c2}" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>
        <rect x="16" y="56" width="18" height="36" rx="9" fill="#151525" stroke="${c}" stroke-width="2.8"/>
        <rect x="86" y="56" width="18" height="36" rx="9" fill="#151525" stroke="${c}" stroke-width="2.8"/>
        <rect x="22" y="64" width="6" height="20" rx="3" fill="${c2}"/>
        <rect x="92" y="64" width="6" height="20" rx="3" fill="${c2}"/>
        <path d="M48 76 V84 M56 68 V88 M64 72 V86 M72 76 V84" stroke="${c2}" stroke-width="3" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'ramen',
    name: 'Bol Ramen',
    category: 'Musique & Lo-Fi',
    defaultAnim: 'float',
    defaultColor: '#ff6ec7',
    defaultColor2: '#f9e2af',
    svg: (c = '#ff6ec7', c2 = '#f9e2af') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M40 24 Q35 32 41 38 M58 18 Q53 26 59 33 M76 24 Q71 32 77 38" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="66" y1="54" x2="102" y2="28" stroke="${c2}" stroke-width="3" stroke-linecap="round"/>
        <line x1="74" y1="56" x2="106" y2="38" stroke="${c2}" stroke-width="3" stroke-linecap="round"/>
        <path d="M24 58 C24 44 42 40 60 40 C78 40 96 44 96 58" fill="#181828" stroke="${c2}" stroke-width="2.2"/>
        <path d="M18 58 H102 C102 82 84 98 60 98 C36 98 18 82 18 58 Z" fill="#151524" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M28 68 H92" stroke="${c2}" stroke-width="2.2" stroke-dasharray="6 4"/>
        <rect x="44" y="96" width="32" height="7" rx="3" fill="${c}"/>
        <circle cx="42" cy="51" r="6" fill="#ffffff" stroke="${c}" stroke-width="2"/>
        <circle cx="42" cy="51" r="2.2" fill="${c}"/>
      </svg>`
  },
  {
    id: 'wave',
    name: 'Onde Audio',
    category: 'Musique & Lo-Fi',
    defaultAnim: 'pulse',
    defaultColor: '#cba6f7',
    defaultColor2: '#33ccff',
    svg: (c = '#cba6f7', c2 = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="20" y="48" width="6" height="24" rx="3" fill="${c}" fill-opacity="0.5"/>
        <rect x="33" y="34" width="6" height="52" rx="3" fill="${c}" fill-opacity="0.8"/>
        <rect x="46" y="22" width="6" height="76" rx="3" fill="${c}"/>
        <rect x="59" y="36" width="6" height="48" rx="3" fill="${c2}"/>
        <rect x="72" y="28" width="6" height="64" rx="3" fill="${c}" fill-opacity="0.92"/>
        <rect x="85" y="42" width="6" height="36" rx="3" fill="${c2}" fill-opacity="0.72"/>
        <rect x="98" y="52" width="6" height="16" rx="3" fill="${c}" fill-opacity="0.4"/>
      </svg>`
  },

  /* ===================== JAPONAIS & CYBER-TOKYO ===================== */
  {
    id: 'torii',
    name: 'Porte Torii',
    category: 'Japonais',
    defaultAnim: 'glow',
    defaultColor: '#ff4655',
    defaultColor2: '#f9e2af',
    svg: (c = '#ff4655', c2 = '#f9e2af') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="46" r="26" fill="${c2}" fill-opacity="0.22" stroke="${c2}" stroke-width="2"/>
        <path d="M16 34 Q60 22 104 34 L100 42 Q60 32 20 42 Z" fill="${c}" stroke="#141422" stroke-width="1.8" stroke-linejoin="round"/>
        <rect x="24" y="48" width="72" height="7" rx="3" fill="${c}"/>
        <rect x="34" y="40" width="9" height="64" rx="3" fill="${c}"/>
        <rect x="77" y="40" width="9" height="64" rx="3" fill="${c}"/>
        <rect x="56" y="37" width="8" height="14" rx="2" fill="${c2}"/>
        <line x1="22" y1="104" x2="98" y2="104" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'kanji',
    name: 'Kanji Néon',
    category: 'Japonais',
    defaultAnim: 'flicker',
    defaultColor: '#ff2e97',
    defaultColor2: '#33ccff',
    svg: (c = '#ff2e97', c2 = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="18" y="14" width="84" height="92" rx="16" fill="#121222" stroke="${c}" stroke-width="3"/>
        <rect x="25" y="21" width="70" height="78" rx="11" stroke="${c2}" stroke-opacity="0.55" stroke-width="1.4" stroke-dasharray="6 4"/>
        <text x="60" y="61" text-anchor="middle" fill="${c}" font-family="Segoe UI, Meiryo, sans-serif" font-weight="900" font-size="34">電</text>
        <text x="60" y="90" text-anchor="middle" fill="${c2}" font-family="Segoe UI, Meiryo, sans-serif" font-weight="800" font-size="22" letter-spacing="4">夢</text>
      </svg>`
  },
  {
    id: 'cybercat',
    name: 'Chat Cyber',
    category: 'Japonais',
    defaultAnim: 'bob',
    defaultColor: '#33ccff',
    defaultColor2: '#ff2e97',
    svg: (c = '#33ccff', c2 = '#ff2e97') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M28 52 L24 20 L48 36 H72 L96 20 L92 52 C98 62 98 84 82 94 C72 100 48 100 38 94 C22 84 22 62 28 52 Z"
              fill="#141626" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="31,30 43,38 33,46" fill="${c2}" opacity="0.8"/>
        <polygon points="89,30 77,38 87,46" fill="${c2}" opacity="0.8"/>
        <rect x="30" y="54" width="60" height="16" rx="8" fill="#0b0d18" stroke="${c2}" stroke-width="2.4"/>
        <line x1="39" y1="62" x2="53" y2="62" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="67" y1="62" x2="81" y2="62" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M55 78 L60 82 L65 78" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M12 66 H24 M14 75 H25 M96 66 H108 M95 75 H106" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'wave-jp',
    name: 'Vague Tokyo',
    category: 'Japonais',
    defaultAnim: 'breathe',
    defaultColor: '#7aa2f7',
    defaultColor2: '#f9e2af',
    svg: (c = '#7aa2f7', c2 = '#f9e2af') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="46" fill="#121628" stroke="${c}" stroke-width="3"/>
        <circle cx="76" cy="38" r="11" fill="${c2}"/>
        <path d="M18 76 C30 50 56 44 64 56 C55 56 51 64 58 68 C68 74 84 62 102 74 C96 94 78 104 60 104 C38 104 22 92 18 76 Z"
              fill="${c}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>
        <path d="M30 82 Q52 72 74 84 T100 82" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.75"/>
      </svg>`
  },
  {
    id: 'katana',
    name: 'Katana Néon',
    category: 'Japonais',
    defaultAnim: 'glitch',
    defaultColor: '#ff4655',
    defaultColor2: '#33ccff',
    svg: (c = '#ff4655', c2 = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="36" fill="#131320" stroke="${c}" stroke-opacity="0.55" stroke-width="2"/>
        <path d="M22 98 L88 22 L98 20 L92 32 L30 100 Z" fill="${c2}" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/>
        <line x1="34" y1="74" x2="48" y2="88" stroke="${c}" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="20" y1="100" x2="38" y2="82" stroke="#181826" stroke-width="7" stroke-linecap="round"/>
        <line x1="20" y1="100" x2="38" y2="82" stroke="${c}" stroke-width="2.4" stroke-dasharray="4 4" stroke-linecap="round"/>
        <path d="M32 32 L44 44" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M76 76 L88 88" stroke="${c}" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`
  },

  /* ===================== GAMING & SETUP ===================== */
  {
    id: 'esc-key',
    name: 'Touche ESC',
    category: 'Gaming',
    defaultAnim: 'bob',
    defaultColor: '#ff4655',
    defaultColor2: '#33ccff',
    svg: (c = '#ff4655', c2 = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="16" y="20" width="88" height="84" rx="18" fill="#11111d" stroke="${c}" stroke-width="3"/>
        <rect x="26" y="26" width="68" height="62" rx="12" fill="#1b1c2e" stroke="${c2}" stroke-width="2"/>
        <text x="60" y="57" text-anchor="middle" fill="#ffffff" font-family="Inter, Segoe UI, sans-serif" font-weight="900" font-size="22" letter-spacing="1.5">ESC</text>
        <text x="60" y="76" text-anchor="middle" fill="${c}" font-family="Segoe UI, Meiryo, sans-serif" font-weight="700" font-size="11" letter-spacing="2">逃げる</text>
      </svg>`
  },
  {
    id: 'gamepad',
    name: 'Manette Pro',
    category: 'Gaming',
    defaultAnim: 'float',
    defaultColor: '#33ccff',
    defaultColor2: '#ff2e97',
    svg: (c = '#33ccff', c2 = '#ff2e97') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M34 38 H86 C98 38 106 48 108 64 L110 78 C111 86 104 92 96 90 L82 82 H38 L24 90 C16 92 9 86 10 78 L12 64 C14 48 22 38 34 38 Z"
              fill="#151728" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M32 54 V70 M24 62 H40" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="84" cy="56" r="3.6" fill="${c2}"/>
        <circle cx="92" cy="64" r="3.6" fill="${c}"/>
        <circle cx="76" cy="64" r="3.6" fill="#00ff99"/>
        <circle cx="84" cy="72" r="3.6" fill="#f9e2af"/>
        <rect x="52" y="59" width="16" height="6" rx="3" fill="${c}" opacity="0.6"/>
      </svg>`
  },
  {
    id: 'terminal',
    name: 'Terminal >_',
    category: 'Gaming',
    defaultAnim: 'flicker',
    defaultColor: '#00ff99',
    defaultColor2: '#33ccff',
    svg: (c = '#00ff99', c2 = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="14" y="22" width="92" height="76" rx="14" fill="#10121e" stroke="${c}" stroke-width="2.8"/>
        <line x1="14" y1="42" x2="106" y2="42" stroke="${c}" stroke-opacity="0.35" stroke-width="1.6"/>
        <circle cx="28" cy="32" r="3.2" fill="#ff4655"/>
        <circle cx="39" cy="32" r="3.2" fill="#f9e2af"/>
        <circle cx="50" cy="32" r="3.2" fill="${c}"/>
        <polyline points="30,58 48,70 30,82" stroke="${c}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="56" y1="82" x2="84" y2="82" stroke="${c2}" stroke-width="4.2" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'val-spark',
    name: 'Éclair Esport',
    category: 'Gaming',
    defaultAnim: 'glitch',
    defaultColor: '#ff4655',
    defaultColor2: '#00f5d4',
    svg: (c = '#ff4655', c2 = '#00f5d4') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <polygon points="18,24 44,24 68,84 54,96 18,52" fill="${c}" stroke="#141422" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="102,24 76,24 62,56 76,68 102,52" fill="${c2}" stroke="#141422" stroke-width="2" stroke-linejoin="round"/>
        <line x1="22" y1="96" x2="98" y2="96" stroke="#ffffff" stroke-opacity="0.55" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`
  },

  /* ===================== MINIMAL & CLASSIQUES ===================== */
  {
    id: 'orbit',
    name: 'Anneaux Orbitaux',
    category: 'Minimal',
    defaultAnim: 'spin',
    defaultColor: '#33ccff',
    defaultColor2: '#ffffff',
    svg: (c = '#33ccff', c2 = '#ffffff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="46" stroke="${c}" stroke-opacity="0.28" stroke-width="1.6"/>
        <ellipse cx="60" cy="60" rx="46" ry="18" transform="rotate(-28 60 60)" stroke="${c}" stroke-opacity="0.9" stroke-width="2"/>
        <ellipse cx="60" cy="60" rx="46" ry="18" transform="rotate(32 60 60)" stroke="${c2}" stroke-opacity="0.55" stroke-width="1.5"/>
        <circle cx="60" cy="60" r="7" fill="${c}"/>
        <circle cx="60" cy="60" r="14" stroke="${c}" stroke-opacity="0.4" stroke-width="1.4"/>
        <circle cx="99" cy="39" r="3.8" fill="${c2}"/>
      </svg>`
  },
  {
    id: 'compass',
    name: 'Étoile Polaire',
    category: 'Minimal',
    defaultAnim: 'glow',
    defaultColor: '#33ccff',
    defaultColor2: '#ffffff',
    svg: (c = '#33ccff', c2 = '#ffffff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="44" stroke="${c2}" stroke-opacity="0.22" stroke-width="1.4" stroke-dasharray="3 5"/>
        <path d="M60 14 L67 53 L106 60 L67 67 L60 106 L53 67 L14 60 L53 53 Z" fill="${c}" fill-opacity="0.92"/>
        <path d="M60 28 L64 56 L92 60 L64 64 L60 92 L56 64 L28 60 L56 56 Z" fill="${c2}" fill-opacity="0.78"/>
        <circle cx="60" cy="60" r="4" fill="#11111b"/>
      </svg>`
  },
  {
    id: 'prism',
    name: 'Prisme Fil',
    category: 'Minimal',
    defaultAnim: 'float',
    defaultColor: '#cba6f7',
    defaultColor2: '#ffffff',
    svg: (c = '#cba6f7', c2 = '#ffffff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <polygon points="60,12 102,38 102,82 60,108 18,82 18,38" fill="${c}" fill-opacity="0.14" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>
        <polyline points="18,38 60,62 102,38" stroke="${c2}" stroke-opacity="0.7" stroke-width="1.5" stroke-linejoin="round"/>
        <line x1="60" y1="62" x2="60" y2="108" stroke="${c2}" stroke-opacity="0.7" stroke-width="1.5"/>
        <polygon points="60,28 84,42 84,72 60,86 36,72 36,42" stroke="${c}" stroke-opacity="0.58" stroke-width="1.2" fill="none"/>
        <circle cx="60" cy="62" r="3.5" fill="${c}"/>
      </svg>`
  },
  {
    id: 'moon',
    name: 'Croissant Pur',
    category: 'Minimal',
    defaultAnim: 'float',
    defaultColor: '#f9e2af',
    defaultColor2: '#ffffff',
    svg: (c = '#f9e2af', c2 = '#ffffff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M78 76 A34 34 0 0 1 44 26 A34 34 0 1 0 94 74 A33 33 0 0 1 78 76 Z"
              fill="${c}" fill-opacity="0.94" stroke="${c2}" stroke-opacity="0.4" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M84 26 L86 32 L92 34 L86 36 L84 42 L82 36 L76 34 L82 32 Z" fill="${c2}" fill-opacity="0.9"/>
        <circle cx="96" cy="48" r="2.2" fill="${c}"/>
      </svg>`
  },
  {
    id: 'disc',
    name: 'Disque Matte',
    category: 'Minimal',
    defaultAnim: 'spin',
    defaultColor: '#f38ba8',
    defaultColor2: '#ffffff',
    svg: (c = '#f38ba8', c2 = '#ffffff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="48" fill="#11111b" fill-opacity="0.9" stroke="${c2}" stroke-opacity="0.25" stroke-width="1.8"/>
        <circle cx="60" cy="60" r="39" stroke="${c2}" stroke-opacity="0.12" stroke-width="1.2"/>
        <circle cx="60" cy="60" r="31" stroke="${c2}" stroke-opacity="0.12" stroke-width="1.2"/>
        <path d="M60 16 A44 44 0 0 1 99 40" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="60" cy="60" r="16" fill="${c}" fill-opacity="0.94"/>
        <circle cx="60" cy="60" r="4.5" fill="#11111b"/>
      </svg>`
  },
  {
    id: 'dotgrid',
    name: 'Matrice Nothing',
    category: 'Minimal',
    defaultAnim: 'pulse',
    defaultColor: '#ffffff',
    defaultColor2: '#33ccff',
    svg: (c = '#ffffff', c2 = '#33ccff') => {
      const dots = [];
      for (let r = 0; r < 5; r++) {
        for (let col = 0; col < 5; col++) {
          const x = 24 + col * 18;
          const y = 24 + r * 18;
          const isDiag = r === col || r + col === 4;
          dots.push(
            `<circle cx="${x}" cy="${y}" r="${isDiag ? 4.4 : 2.6}" fill="${isDiag ? c : c2}" fill-opacity="${isDiag ? 0.95 : 0.32}"/>`
          );
        }
      }
      return `<svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">${dots.join('')}</svg>`;
    }
  },
  {
    id: 'monogram',
    name: 'Anneau Hypr',
    category: 'Minimal',
    defaultAnim: 'tilt',
    defaultColor: '#33ccff',
    defaultColor2: '#ffffff',
    svg: (c = '#33ccff', c2 = '#ffffff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="18" y="18" width="84" height="84" rx="26" fill="#11111b" fill-opacity="0.78" stroke="${c}" stroke-width="2.2"/>
        <circle cx="60" cy="60" r="24" stroke="${c2}" stroke-opacity="0.25" stroke-width="1.5"/>
        <line x1="42" y1="78" x2="78" y2="42" stroke="${c}" stroke-width="3.6" stroke-linecap="round"/>
        <circle cx="42" cy="42" r="4" fill="${c2}"/>
        <circle cx="78" cy="78" r="4" fill="${c}"/>
      </svg>`
  }
];

let stickerFilterSeq = 0;

// Ultra-fast single-pass SVG <feMorphology> contour, optional GPU HD sharpen & neon filter.
// Avoids Chromium's multi-drop-shadow GPU memory explosion while producing a 100% smooth organic outline!
function buildSvgFilterDef(filterId, finish, color, glowPct, thumb, sharpenLevel = 0) {
  const strokeCol =
    finish === 'white-outline' ? '#ffffff' :
    finish === 'vinyl-white'   ? '#f8fafc' :
    finish === 'vinyl-color'   ? color :
    finish === 'vinyl-dark'    ? '#0d0d16' : null;

  const g = thumb ? 0 : Math.max(0, Math.min(100, Number(glowPct ?? 0)));
  const sh = thumb ? 0 : sharpenLevel;
  if (!strokeCol && g === 0 && sh === 0) return null;

  const radius = thumb ? 1.6 : (finish === 'white-outline' ? 3.0 : 2.8);
  const safeCol = String(strokeCol || '#ffffff').replace(/[^#a-zA-Z0-9(),.\s]/g, '');
  const safeGlow = String(color || '#33ccff').replace(/[^#a-zA-Z0-9(),.\s]/g, '');
  const parts = [];
  const mergeNodes = [];
  let graphicIn = 'SourceGraphic';

  if (sh > 0) {
    // Edge-preserving GPU unsharp mask (preserveAlpha="true" keeps transparent edges 100% clean!)
    const k = sh >= 2 ? -0.45 : -0.24;
    const center = (1 - 4 * k).toFixed(2);
    const ks = k.toFixed(2);
    parts.push(
      `<feConvolveMatrix in="SourceGraphic" order="3" kernelMatrix="0 ${ks} 0 ${ks} ${center} ${ks} 0 ${ks} 0" preserveAlpha="true" result="sharpGraphic"/>`
    );
    graphicIn = 'sharpGraphic';
  }

  if (g > 0) {
    const blur = ((g / 100) * 7).toFixed(1);
    parts.push(
      `<feMorphology in="SourceAlpha" operator="dilate" radius="${(radius + 1).toFixed(1)}" result="glowBase"/>`,
      `<feGaussianBlur in="glowBase" stdDeviation="${blur}" result="glowBlur"/>`,
      `<feFlood flood-color="${safeGlow}" flood-opacity="0.85" result="glowColor"/>`,
      `<feComposite in="glowColor" in2="glowBlur" operator="in" result="neonGlow"/>`
    );
    mergeNodes.push('<feMergeNode in="neonGlow"/>');
  }

  if (strokeCol) {
    parts.push(
      `<feMorphology in="SourceAlpha" operator="dilate" radius="${radius}" result="dilated"/>`,
      `<feFlood flood-color="${safeCol}" result="strokeColor"/>`,
      `<feComposite in="strokeColor" in2="dilated" operator="in" result="outline"/>`
    );
    if (!thumb && finish.startsWith('vinyl')) {
      parts.push(
        `<feDropShadow in="outline" dx="0" dy="4" stdDeviation="3.5" flood-color="#000000" flood-opacity="0.45" result="outlineShadow"/>`
      );
      mergeNodes.push('<feMergeNode in="outlineShadow"/>');
    } else {
      mergeNodes.push('<feMergeNode in="outline"/>');
    }
  }

  mergeNodes.push(`<feMergeNode in="${graphicIn}"/>`);

  return `<svg width="0" height="0" style="position:absolute;pointer-events:none;" aria-hidden="true">
    <defs>
      <filter id="${filterId}" x="-22%" y="-22%" width="144%" height="144%" color-interpolation-filters="sRGB">
        ${parts.join('')}
        <feMerge>${mergeNodes.join('')}</feMerge>
      </filter>
    </defs>
  </svg>`;
}

window.renderStickerVisual = function (sticker, { thumb = false } = {}) {
  if (!sticker) return '';
  const escAttr = (v) =>
    String(v || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const safeHex = (v, fb) => (/^#[0-9a-fA-F]{3,8}$/.test(String(v || '').trim()) ? String(v).trim() : fb);
  const anim = thumb ? 'none' : (String(sticker.anim || 'none').replace(/[^a-z0-9-]/gi, '') || 'none');
  const rawRot = Number(sticker.rotation || 0);
  const rot = thumb ? 0 : (Number.isFinite(rawRot) ? rawRot : 0);
  const rawOp = Number(sticker.opacity ?? 0.96);
  const op = thumb ? 1 : (Number.isFinite(rawOp) ? Math.max(0, Math.min(1, rawOp)) : 0.96);
  const color = safeHex(sticker.color, '#33ccff');
  const color2 = safeHex(sticker.color2, '#ffffff');
  const finish = String(sticker.finish || 'clean').replace(/[^a-z0-9-]/gi, '') || 'clean';
  const rawGlow = Number(sticker.glow ?? 0);
  const glow = thumb ? 0 : (Number.isFinite(rawGlow) ? Math.max(0, Math.min(100, rawGlow)) : 0);
  const rawSpeed = Number(sticker.speed ?? 1);
  const speed = Number.isFinite(rawSpeed) ? Math.max(0.4, Math.min(2.5, rawSpeed)) : 1;
  const flipX = Boolean(sticker.flipX);
  const flipY = Boolean(sticker.flipY);
  const cropShape = ['free', 'rounded', 'circle', 'hex'].includes(sticker.cropShape) ? sticker.cropShape : 'free';
  const reactiveCls = sticker.reactive ? 'stk-reactive' : '';
  const sharpness = sticker.sharpness || (sticker.pixelated ? 'pixel' : 'auto');
  const isPixel = sharpness === 'pixel' || (sharpness === 'auto' && Boolean(sticker.pixelated));
  // Keep filter:none by default (auto) so Chromium renders HD PNGs natively at full GPU DPI without offscreen SVG blur!
  // Only engage GPU unsharp convolution when the user explicitly selects "Netteté +" (sharpness === 'hd').
  const sharpenLevel =
    sticker.kind !== 'image' || isPixel || sharpness !== 'hd'
      ? 0
      : 2;

  let inner = '';
  if (sticker.kind === 'builtin') {
    const preset = window.BUILTIN_STICKERS.find((b) => b.id === sticker.value) || window.BUILTIN_STICKERS[0];
    inner = preset.svg(color, color2);
  } else if (sticker.kind === 'image') {
    const rawSrc = String(
      Object.prototype.hasOwnProperty.call(sticker, 'srcUrl') ? (sticker.srcUrl || '') : (sticker.value || '')
    ).trim();
    const safeSrc = /^(https:|file:|data:image\/|\/stickers\/)/i.test(rawSrc) ? escAttr(rawSrc) : '';
    const pixCls = isPixel ? ' is-pixelated' : (sharpness === 'hd' || sharpenLevel > 0 ? ' is-crisp-hd' : '');
    inner = `<img class="sticker-img crop-${cropShape}${pixCls}" src="${safeSrc}" alt="" draggable="false" />`;
  } else if (sticker.kind === 'text') {
    const safe = String(sticker.value || 'CYBER // 26')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    inner = `<div class="sticker-text-pro" style="--stk-color:${color};--stk-color2:${color2}">${safe}</div>`;
  }

  const filterId = `stk-flt-${++stickerFilterSeq}`;
  const filterSvg = buildSvgFilterDef(filterId, finish, color, glow, thumb, sharpenLevel);
  const filterCss = filterSvg ? `url(#${filterId})` : 'none';

  const stageTransform = `rotate(${rot}deg)${flipX ? ' scaleX(-1)' : ''}${flipY ? ' scaleY(-1)' : ''}`;
  const finishCls = finish === 'glass' ? 'finish-glass' : '';

  return `
    ${filterSvg || ''}
    <div class="sticker-stage ${reactiveCls}" style="opacity:${op}; transform:${stageTransform};">
      <div class="sticker-anim anim-${anim} ${finishCls}" style="--stk-color:${color}; --stk-color2:${color2}; --stk-speed:${speed};">
        <div class="sticker-fx" style="filter:${filterCss};">
          ${inner}
        </div>
      </div>
    </div>
  `;
};
