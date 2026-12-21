// Built-in animated SVG stickers + universal sticker renderer (builtin SVG, animated GIF/WebP/PNG/SVG, or custom text/emoji)
window.BUILTIN_STICKERS = [
  {
    id: 'crystal',
    name: 'Cristal Néon',
    defaultAnim: 'float',
    svg: (accent = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="crystA" x1="20" y1="10" x2="100" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${accent}"/>
            <stop offset="55%" stop-color="#cba6f7"/>
            <stop offset="100%" stop-color="#f38ba8"/>
          </linearGradient>
          <linearGradient id="crystB" x1="60" y1="12" x2="60" y2="108" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.7"/>
            <stop offset="100%" stop-color="${accent}" stop-opacity="0.08"/>
          </linearGradient>
        </defs>
        <polygon points="60,10 96,46 60,110 24,46" fill="url(#crystA)" fill-opacity="0.9" stroke="#ffffff" stroke-opacity="0.55" stroke-width="2"/>
        <polygon points="60,10 78,46 60,110 42,46" fill="url(#crystB)"/>
        <line x1="24" y1="46" x2="96" y2="46" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.5"/>
        <circle cx="94" cy="24" r="3" fill="#00ff99"/>
        <circle cx="26" cy="84" r="2.2" fill="${accent}"/>
      </svg>`
  },
  {
    id: 'cat',
    name: 'Chat Cyber',
    defaultAnim: 'pulse',
    svg: (accent = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M26 48 L22 20 L48 34 Q60 30 72 34 L98 20 L94 48 Q102 64 96 82 Q86 102 60 102 Q34 102 24 82 Q18 64 26 48 Z"
              fill="#181825" stroke="${accent}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M30 42 L28 28 L42 36 Z" fill="#f38ba8" fill-opacity="0.7"/>
        <path d="M90 42 L92 28 L78 36 Z" fill="#f38ba8" fill-opacity="0.7"/>
        <ellipse class="cat-eye" cx="44" cy="64" rx="6" ry="7" fill="${accent}"/>
        <ellipse class="cat-eye" cx="76" cy="64" rx="6" ry="7" fill="${accent}"/>
        <circle cx="46" cy="62" r="2" fill="#ffffff"/>
        <circle cx="78" cy="62" r="2" fill="#ffffff"/>
        <polygon points="60,72 56,77 64,77" fill="#f38ba8"/>
        <path d="M52 82 Q60 88 68 82" stroke="#cdd6f4" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="12" y1="70" x2="30" y2="72" stroke="${accent}" stroke-opacity="0.6" stroke-width="2" stroke-linecap="round"/>
        <line x1="14" y1="80" x2="30" y2="78" stroke="${accent}" stroke-opacity="0.6" stroke-width="2" stroke-linecap="round"/>
        <line x1="90" y1="72" x2="108" y2="70" stroke="${accent}" stroke-opacity="0.6" stroke-width="2" stroke-linecap="round"/>
        <line x1="90" y1="78" x2="106" y2="80" stroke="${accent}" stroke-opacity="0.6" stroke-width="2" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'planet',
    name: 'Planète Saturne',
    defaultAnim: 'tilt',
    svg: (accent = '#cba6f7') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="plG" x1="30" y1="30" x2="90" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${accent}"/>
            <stop offset="100%" stop-color="#33ccff"/>
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="28" fill="url(#plG)"/>
        <ellipse cx="60" cy="60" rx="50" ry="15" transform="rotate(-22 60 60)" stroke="#00ff99" stroke-width="3.5" fill="none" opacity="0.9"/>
        <path d="M35 48 Q60 40 85 48" stroke="#ffffff" stroke-opacity="0.3" stroke-width="3" stroke-linecap="round"/>
        <circle cx="22" cy="24" r="2.6" fill="#f9e2af"/>
        <circle cx="100" cy="28" r="2" fill="#33ccff"/>
        <circle cx="94" cy="96" r="2.8" fill="#f38ba8"/>
      </svg>`
  },
  {
    id: 'vinyl',
    name: 'Vinyle Lo-Fi',
    defaultAnim: 'spin',
    svg: (accent = '#00ff99') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="50" fill="#11111b" stroke="${accent}" stroke-width="2.5"/>
        <circle cx="60" cy="60" r="41" stroke="#cdd6f4" stroke-opacity="0.16" stroke-width="1.5"/>
        <circle cx="60" cy="60" r="32" stroke="#cdd6f4" stroke-opacity="0.16" stroke-width="1.5"/>
        <circle cx="60" cy="60" r="22" fill="${accent}"/>
        <circle cx="60" cy="60" r="6" fill="#11111b"/>
        <path d="M60 14 A46 46 0 0 1 102 42" stroke="#ffffff" stroke-opacity="0.32" stroke-width="3" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'hypr',
    name: 'Emblème Hypr',
    defaultAnim: 'glow',
    svg: (accent = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="hyprG" x1="16" y1="16" x2="104" y2="104" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${accent}"/>
            <stop offset="50%" stop-color="#cba6f7"/>
            <stop offset="100%" stop-color="#00ff99"/>
          </linearGradient>
        </defs>
        <rect x="16" y="16" width="88" height="88" rx="24" fill="#11111b" fill-opacity="0.88" stroke="url(#hyprG)" stroke-width="3.5"/>
        <path d="M40 34 V86 M80 34 V86 M40 60 H80" stroke="url(#hyprG)" stroke-width="8" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'sakura',
    name: 'Fleur Sakura',
    defaultAnim: 'tilt',
    svg: (accent = '#f38ba8') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g transform="translate(60,60)">
          ${[0, 72, 144, 216, 288]
            .map(
              (a) =>
                `<path d="M0,-8 C12,-24 18,-44 0,-50 C-18,-44 -12,-24 0,-8 Z" fill="${accent}" fill-opacity="0.88" stroke="#ffffff" stroke-opacity="0.4" stroke-width="1.5" transform="rotate(${a})"/>`
            )
            .join('')}
          <circle cx="0" cy="0" r="10" fill="#f9e2af"/>
          <circle cx="0" cy="0" r="4" fill="#fab387"/>
        </g>
      </svg>`
  },
  {
    id: 'ghost',
    name: 'Fantôme Pixel',
    defaultAnim: 'float',
    svg: (accent = '#cba6f7') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M28 56 C28 32 42 18 60 18 C78 18 92 32 92 56 V96 L80 86 L68 96 L60 88 L52 96 L40 86 L28 96 Z"
              fill="${accent}" fill-opacity="0.92" stroke="#ffffff" stroke-opacity="0.5" stroke-width="2.5" stroke-linejoin="round"/>
        <circle cx="48" cy="54" r="6" fill="#11111b"/>
        <circle cx="72" cy="54" r="6" fill="#11111b"/>
        <circle cx="50" cy="52" r="2.2" fill="#ffffff"/>
        <circle cx="74" cy="52" r="2.2" fill="#ffffff"/>
        <ellipse cx="40" cy="65" rx="4.5" ry="2.5" fill="#f38ba8" fill-opacity="0.7"/>
        <ellipse cx="80" cy="65" rx="4.5" ry="2.5" fill="#f38ba8" fill-opacity="0.7"/>
      </svg>`
  }
];

window.STICKER_ANIMATIONS = [
  { id: 'none',  label: 'Fixe' },
  { id: 'float', label: 'Lévitation' },
  { id: 'pulse', label: 'Pulsation' },
  { id: 'spin',  label: 'Rotation' },
  { id: 'tilt',  label: 'Balancement' },
  { id: 'glow',  label: 'Halo néon' }
];

window.renderStickerVisual = function (sticker) {
  if (!sticker) return '';
  const anim = sticker.anim || 'none';
  const rot = Number(sticker.rotation || 0);
  const op = sticker.opacity ?? 0.95;
  const color = sticker.color || '#33ccff';

  let inner = '';
  if (sticker.kind === 'builtin') {
    const preset = window.BUILTIN_STICKERS.find((b) => b.id === sticker.value) || window.BUILTIN_STICKERS[0];
    inner = preset.svg(color);
  } else if (sticker.kind === 'image') {
    const src = sticker.srcUrl || sticker.value || '';
    inner = `<img class="sticker-img" src="${src}" alt="" draggable="false" />`;
  } else if (sticker.kind === 'text') {
    const safe = String(sticker.value || '✨')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    inner = `<div class="sticker-text-badge" style="--stk-color:${color}">${safe}</div>`;
  }

  return `
    <div class="sticker-stage" style="opacity:${op}; transform: rotate(${rot}deg);">
      <div class="sticker-anim anim-${anim}" style="--stk-color:${color}">
        ${inner}
      </div>
    </div>
  `;
};
