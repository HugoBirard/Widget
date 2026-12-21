// Minimalist Pro Vector Sticker Collection + Universal Sticker Renderer
// Clean geometric / Swiss / Nothing / Hyprland aesthetic — crisp on any wallpaper, static or animated

window.BUILTIN_STICKERS = [
  {
    id: 'orbit',
    name: 'Anneaux Orbitaux',
    category: 'Géométrique',
    defaultAnim: 'spin',
    svg: (c = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="46" stroke="${c}" stroke-opacity="0.24" stroke-width="1.4"/>
        <ellipse cx="60" cy="60" rx="46" ry="18" transform="rotate(-28 60 60)" stroke="${c}" stroke-opacity="0.85" stroke-width="1.8"/>
        <ellipse cx="60" cy="60" rx="46" ry="18" transform="rotate(32 60 60)" stroke="#ffffff" stroke-opacity="0.45" stroke-width="1.3"/>
        <circle cx="60" cy="60" r="7" fill="${c}"/>
        <circle cx="60" cy="60" r="14" stroke="${c}" stroke-opacity="0.35" stroke-width="1.2"/>
        <circle cx="99" cy="39" r="3.5" fill="#ffffff"/>
      </svg>`
  },
  {
    id: 'compass',
    name: 'Étoile Polaire',
    category: 'Minimal',
    defaultAnim: 'glow',
    svg: (c = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="44" stroke="#ffffff" stroke-opacity="0.16" stroke-width="1.2" stroke-dasharray="3 5"/>
        <path d="M60 14 L67 53 L106 60 L67 67 L60 106 L53 67 L14 60 L53 53 Z" fill="${c}" fill-opacity="0.9"/>
        <path d="M60 28 L64 56 L92 60 L64 64 L60 92 L56 64 L28 60 L56 56 Z" fill="#ffffff" fill-opacity="0.72"/>
        <circle cx="60" cy="60" r="4" fill="#11111b"/>
      </svg>`
  },
  {
    id: 'prism',
    name: 'Prisme Fil',
    category: 'Tech',
    defaultAnim: 'float',
    svg: (c = '#cba6f7') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <polygon points="60,12 102,38 102,82 60,108 18,82 18,38" fill="${c}" fill-opacity="0.10" stroke="${c}" stroke-width="1.8" stroke-linejoin="round"/>
        <polyline points="18,38 60,62 102,38" stroke="#ffffff" stroke-opacity="0.65" stroke-width="1.4" stroke-linejoin="round"/>
        <line x1="60" y1="62" x2="60" y2="108" stroke="#ffffff" stroke-opacity="0.65" stroke-width="1.4"/>
        <polygon points="60,28 84,42 84,72 60,86 36,72 36,42" stroke="${c}" stroke-opacity="0.55" stroke-width="1.1" fill="none"/>
        <circle cx="60" cy="62" r="3" fill="${c}"/>
      </svg>`
  },
  {
    id: 'wave',
    name: 'Onde Audio',
    category: 'Minimal',
    defaultAnim: 'pulse',
    svg: (c = '#00ff99') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="20" y="48" width="6" height="24" rx="3" fill="${c}" fill-opacity="0.45"/>
        <rect x="33" y="34" width="6" height="52" rx="3" fill="${c}" fill-opacity="0.75"/>
        <rect x="46" y="22" width="6" height="76" rx="3" fill="${c}"/>
        <rect x="59" y="38" width="6" height="44" rx="3" fill="#ffffff" fill-opacity="0.88"/>
        <rect x="72" y="28" width="6" height="64" rx="3" fill="${c}" fill-opacity="0.9"/>
        <rect x="85" y="42" width="6" height="36" rx="3" fill="${c}" fill-opacity="0.6"/>
        <rect x="98" y="52" width="6" height="16" rx="3" fill="${c}" fill-opacity="0.35"/>
      </svg>`
  },
  {
    id: 'moon',
    name: 'Croissant Pur',
    category: 'Minimal',
    defaultAnim: 'float',
    svg: (c = '#f9e2af') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M78 76 A34 34 0 0 1 44 26 A34 34 0 1 0 94 74 A33 33 0 0 1 78 76 Z"
              fill="${c}" fill-opacity="0.92" stroke="#ffffff" stroke-opacity="0.35" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M84 26 L86 32 L92 34 L86 36 L84 42 L82 36 L76 34 L82 32 Z" fill="#ffffff" fill-opacity="0.85"/>
        <circle cx="96" cy="48" r="2" fill="${c}" fill-opacity="0.8"/>
      </svg>`
  },
  {
    id: 'disc',
    name: 'Disque Matte',
    category: 'Musique',
    defaultAnim: 'spin',
    svg: (c = '#f38ba8') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="60" cy="60" r="48" fill="#11111b" fill-opacity="0.88" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.6"/>
        <circle cx="60" cy="60" r="39" stroke="#ffffff" stroke-opacity="0.10" stroke-width="1.2"/>
        <circle cx="60" cy="60" r="31" stroke="#ffffff" stroke-opacity="0.10" stroke-width="1.2"/>
        <path d="M60 16 A44 44 0 0 1 99 40" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="60" cy="60" r="16" fill="${c}" fill-opacity="0.92"/>
        <circle cx="60" cy="60" r="4.5" fill="#11111b"/>
      </svg>`
  },
  {
    id: 'dotgrid',
    name: 'Matrice Nothing',
    category: 'Tech',
    defaultAnim: 'pulse',
    svg: (c = '#ffffff') => {
      const dots = [];
      for (let r = 0; r < 5; r++) {
        for (let col = 0; col < 5; col++) {
          const x = 24 + col * 18;
          const y = 24 + r * 18;
          const isDiag = r === col || r + col === 4;
          dots.push(
            `<circle cx="${x}" cy="${y}" r="${isDiag ? 4.2 : 2.6}" fill="${isDiag ? c : '#ffffff'}" fill-opacity="${isDiag ? 0.95 : 0.25}"/>`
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
    svg: (c = '#33ccff') => `
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="18" y="18" width="84" height="84" rx="26" fill="#11111b" fill-opacity="0.72" stroke="${c}" stroke-width="2"/>
        <circle cx="60" cy="60" r="24" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.4"/>
        <line x1="42" y1="78" x2="78" y2="42" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="42" cy="42" r="4" fill="#ffffff"/>
        <circle cx="78" cy="78" r="4" fill="${c}"/>
      </svg>`
  }
];

window.STICKER_ANIMATIONS = [
  { id: 'none',  label: 'Fixe' },
  { id: 'float', label: 'Flottant' },
  { id: 'pulse', label: 'Respiration' },
  { id: 'spin',  label: 'Rotation' },
  { id: 'tilt',  label: 'Balancier' },
  { id: 'glow',  label: 'Halo' }
];

window.renderStickerVisual = function (sticker) {
  if (!sticker) return '';
  const anim = sticker.anim || 'none';
  const rot = Number(sticker.rotation || 0);
  const op = sticker.opacity ?? 0.92;
  const color = sticker.color || '#33ccff';

  let inner = '';
  if (sticker.kind === 'builtin') {
    const preset = window.BUILTIN_STICKERS.find((b) => b.id === sticker.value) || window.BUILTIN_STICKERS[0];
    inner = preset.svg(color);
  } else if (sticker.kind === 'image') {
    const src = sticker.srcUrl || sticker.value || '';
    inner = `<img class="sticker-img" src="${src}" alt="" draggable="false" />`;
  } else if (sticker.kind === 'text') {
    const safe = String(sticker.value || 'MINIMAL')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    inner = `<div class="sticker-text-pro" style="--stk-color:${color}">${safe}</div>`;
  }

  return `
    <div class="sticker-stage" style="opacity:${op}; transform: rotate(${rot}deg);">
      <div class="sticker-anim anim-${anim}" style="--stk-color:${color}">
        ${inner}
      </div>
    </div>
  `;
};
