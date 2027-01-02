// Universal client for Hypr / Adwaita Widgets, Decorative Stickers, and Studio Customizer
const api = window.widgetAPI || {
  mode: 'web',
  platform: 'web',
  getConfig: async () => (await fetch('/api/config')).json(),
  updateConfig: async (patch) =>
    (await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    })).json(),
  toggleEditMode: async () => api.getConfig(),
  togglePeekMode: async () => api.getConfig(),
  resetPositions: async () => api.getConfig(),
  resizeStart: async () => false,
  resizeStep: async () => false,
  resizeEnd: async () => false,
  dragStart: async () => false,
  dragStep: async () => false,
  dragEnd: async () => false,
  setInputFocus: async () => false,
  openStudio: async () => { window.location.search = '?studio=1'; },
  pickStickerImage: async () => null,
  listStickerLibrary: async () => [],
  getCatalogMeta: async () => (await api.getConfig())?.stickerCatalogMeta || null,
  addLibrarySticker: async () => api.getConfig(),
  queryStickerCatalog: async (params = {}) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
    }
    return (await fetch(`/api/stickers/catalog?${q}`)).json();
  },
  addCatalogSticker: async (itemId) =>
    (await fetch('/api/stickers/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId })
    })).json(),
  openStickerFolder: async () => '',
  addSticker: async (sticker) =>
    (await fetch('/api/stickers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sticker)
    })).json(),
  updateSticker: async (id, patch) =>
    (await fetch(`/api/stickers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    })).json(),
  deleteSticker: async (id) =>
    (await fetch(`/api/stickers/${encodeURIComponent(id)}`, { method: 'DELETE' })).json(),
  duplicateSticker: async (id) =>
    (await fetch(`/api/stickers/${encodeURIComponent(id)}/duplicate`, { method: 'POST' })).json(),
  reorderSticker: async (id, dir) =>
    (await fetch(`/api/stickers/${encodeURIComponent(id)}/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir })
    })).json(),
  switchStickerGroup: async (groupIndex) =>
    (await fetch('/api/stickers/group/switch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ groupIndex })
    })).json(),
  renameStickerGroup: async (groupIndex, name) =>
    (await fetch('/api/stickers/group/rename', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ groupIndex, name })
    })).json(),
  getStocks: async (symbols, force = false) => {
    const q = new URLSearchParams();
    if (symbols?.length) q.set('symbols', symbols.join(','));
    if (force) q.set('force', '1');
    return (await fetch(`/api/stocks?${q}`)).json();
  },
  getWeather: async (city, force = false) => {
    const q = new URLSearchParams();
    if (city) q.set('city', city);
    if (force) q.set('force', '1');
    return (await fetch(`/api/weather?${q}`)).json();
  },
  getSystem: async () => (await fetch('/api/system')).json(),
  getAgents: async (opts = {}) => {
    const q = new URLSearchParams();
    if (opts.filterMode) q.set('filterMode', opts.filterMode);
    if (opts.sortBy) q.set('sortBy', opts.sortBy);
    if (opts.maxAgents) q.set('maxAgents', String(opts.maxAgents));
    const qs = q.toString();
    return (await fetch(`/api/agents${qs ? '?' + qs : ''}`)).json();
  },
  openAgentFolder: async () => false,
  getRecaps: async () => (await fetch('/api/recaps')).json(),
  getRecapDoc: async (fileName) => {
    const q = fileName ? `?file=${encodeURIComponent(fileName)}` : '';
    return (await fetch(`/api/recaps/doc${q}`)).json();
  },
  openRecap: async (fileName) => {
    const res = await (await fetch('/api/recaps/open', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: fileName || null })
    })).json();
    const q = fileName ? `&file=${encodeURIComponent(fileName)}` : '';
    window.open(`/?recap=1${q}`, '_blank', 'noopener');
    return res;
  },
  openRecapExternal: async () => false,
  openRecapsFolder: async () => false,
  toggleRecapRead: async (fileName, isRead) =>
    (await fetch('/api/recaps/toggle-read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: fileName || null, isRead })
    })).json(),
  getMedia: async (force = false) => (await fetch(`/api/media${force ? '?force=1' : ''}`)).json(),
  controlMedia: async (action) =>
    (await fetch('/api/media/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action })
    })).json(),
  saveProfile: async (name) =>
    (await fetch('/api/profiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    })).json(),
  applyProfile: async (profileId) =>
    (await fetch(`/api/profiles/${encodeURIComponent(profileId)}/apply`, { method: 'POST' })).json(),
  deleteProfile: async (profileId) =>
    (await fetch(`/api/profiles/${encodeURIComponent(profileId)}`, { method: 'DELETE' })).json(),
  hideWidget: async () => false,
  toggleModule: async (name, enabled) => {
    if (name === 'widgets' || name === 'stickers') {
      return api.updateConfig({ modules: { [name]: Boolean(enabled) } });
    }
    return api.getConfig();
  },
  openExternal: async (url) => {
    if (/^https?:\/\//i.test(String(url || ''))) window.open(url, '_blank', 'noopener');
    return true;
  },
  onConfigUpdated: () => () => {}
};

const params = new URLSearchParams(window.location.search);
const singleWidget  = params.get('widget');
const singleSticker = params.get('sticker');
const isStudio      = params.get('studio') === '1';
const isRecapReader = params.get('recap') === '1';
const initialFile   = params.get('file') || null;
const initialTab    = params.get('tab') || 'style';

let state = null;
const root = document.getElementById('root');
const liveUpdaters = [];

function isPaused() {
  return Boolean(document.hidden || state?.effectiveGameMode || state?.systemPaused);
}

function syncPausedClass() {
  document.body.classList.toggle('paused', isPaused());
}

document.addEventListener('visibilitychange', syncPausedClass);

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.onload = () => resolve();
    s.onerror = (err) => reject(err);
    document.head.appendChild(s);
  });
}

function isWidgetTransparent(cfg, widgetId) {
  if (!cfg || !widgetId) return false;
  return Boolean(cfg.widgets?.[widgetId]?.transparent);
}

function applyTransparentClasses(cfg) {
  if (singleWidget) {
    document.body.classList.toggle('widget-transparent', isWidgetTransparent(cfg, singleWidget));
  }
  document.querySelectorAll('.widget-card[data-widget]').forEach((card) => {
    const trans = isWidgetTransparent(cfg, card.dataset.widget);
    card.classList.toggle('is-transparent', trans);
    card.closest('.widget-frame')?.classList.toggle('is-transparent', trans);
  });
}

function safeHexColor(val, fallback = '#33ccff') {
  const s = String(val || '').trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(s) ? s : fallback;
}

function safeHttpsUrl(val) {
  try {
    const parsed = new URL(String(val || '').trim());
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

function applyGlobalTheme(cfg) {
  const locked = cfg.locked !== false;
  const app = cfg.appearance || {};
  const html = document.documentElement;
  html.setAttribute('data-theme', cfg.theme === 'light' ? 'light' : 'dark');
  html.setAttribute('data-style', app.style || 'hyprland');
  html.setAttribute('data-shape', app.shape || 'rounded');
  html.setAttribute('data-font-scale', app.fontScale || 'normal');
  html.setAttribute('data-border', app.borderMode || 'normal');
  if (app.accent && /^#[0-9a-fA-F]{3,8}$/.test(String(app.accent).trim())) {
    html.style.setProperty('--accent', String(app.accent).trim());
  }
  if (typeof app.bgOpacity === 'number' && Number.isFinite(app.bgOpacity)) {
    html.style.setProperty('--bg-opacity', String(Math.max(0, Math.min(1, app.bgOpacity))));
  }
  document.body.classList.toggle('locked', locked);
  document.body.classList.toggle('editing', !locked);
  document.body.classList.toggle('peeking', Boolean(cfg.peekMode));
  document.body.classList.toggle('media-playing', Boolean(cfg.mediaPlaying));
  syncPausedClass();
  applyTransparentClasses(cfg);
  if (locked && document.activeElement && document.activeElement !== document.body) {
    try { document.activeElement.blur(); } catch {}
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(val, currencySymbol = '$') {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const digits = val >= 1000 ? 0 : 2;
  const formatted = val.toLocaleString('fr-FR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
  return currencySymbol === '€' ? `${formatted} €` : `${currencySymbol}${formatted}`;
}

function formatUptime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h >= 24) {
    const d = Math.floor(h / 24);
    return `${d}j ${h % 24}h`;
  }
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

let sparkCounter = 0;
function buildSparklineSvg(points, isUp) {
  if (!points || points.length < 2) {
    return `<svg class="stock-spark" viewBox="0 0 64 26"><line x1="2" y1="13" x2="62" y2="13" stroke="currentColor" stroke-opacity="0.2" stroke-width="1.5"/></svg>`;
  }
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const coords = points.map((p, i) => {
    const x = 2 + (i / (points.length - 1)) * 60;
    const y = 22 - ((p - min) / range) * 18;
    return [x.toFixed(1), y.toFixed(1)];
  });
  const linePts = coords.map(([x, y]) => `${x},${y}`).join(' ');
  const areaPts = `2,25 ${linePts} 62,25`;
  const color = isUp ? '#00ff99' : '#f38ba8';
  const gradId = `sg${++sparkCounter}`;
  return `<svg class="stock-spark" viewBox="0 0 64 26" preserveAspectRatio="none">
    <defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${color}" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="${color}" stop-opacity="0.0"/>
      </linearGradient>
    </defs>
    <polygon points="${areaPts}" fill="url(#${gradId})" />
    <polyline fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${linePts}" />
  </svg>`;
}

function getWeatherSvg(label = '', emoji = '') {
  const l = label.toLowerCase();
  if (l.includes('orage') || emoji === '⛈️') {
    return `<svg class="weather-svg" viewBox="0 0 32 32" fill="none"><path d="M9 21h14a5 5 0 0 0 .8-9.9A7 7 0 0 0 10.3 9.5 4.5 4.5 0 0 0 9 21Z" fill="#89b4fa" fill-opacity="0.35" stroke="#89b4fa" stroke-width="1.8"/><path d="M16 17l-2.5 5h3L15 28l5.5-7h-3l2-4H16Z" fill="#f9e2af"/></svg>`;
  }
  if (l.includes('pluie') || l.includes('bruine') || l.includes('averse') || emoji === '🌧️' || emoji === '🌦️') {
    return `<svg class="weather-svg" viewBox="0 0 32 32" fill="none"><path d="M9 20h14a5 5 0 0 0 .8-9.9A7 7 0 0 0 10.3 8.5 4.5 4.5 0 0 0 9 20Z" fill="#89b4fa" fill-opacity="0.28" stroke="#89b4fa" stroke-width="1.8"/><path d="M11 23l-1.2 3.5M16 23l-1.2 3.5M21 23l-1.2 3.5" stroke="#33ccff" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  if (l.includes('neige') || emoji === '❄️' || emoji === '🌨️') {
    return `<svg class="weather-svg" viewBox="0 0 32 32" fill="none"><path d="M9 20h14a5 5 0 0 0 .8-9.9A7 7 0 0 0 10.3 8.5 4.5 4.5 0 0 0 9 20Z" fill="#cdd6f4" fill-opacity="0.25" stroke="#cdd6f4" stroke-width="1.8"/><circle cx="11" cy="24.5" r="1.4" fill="#33ccff"/><circle cx="16" cy="26" r="1.4" fill="#cdd6f4"/><circle cx="21" cy="24.5" r="1.4" fill="#33ccff"/></svg>`;
  }
  if (l.includes('nuit') || emoji === '🌙') {
    return `<svg class="weather-svg" viewBox="0 0 32 32" fill="none"><path d="M23 19.5A9 9 0 0 1 12.5 9a9 9 0 1 0 10.5 10.5Z" fill="#cba6f7" fill-opacity="0.35" stroke="#cba6f7" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  }
  if (l.includes('dégagé') || emoji === '☀️') {
    return `<svg class="weather-svg" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="6" fill="#f9e2af" fill-opacity="0.4" stroke="#f9e2af" stroke-width="1.8"/><path d="M16 4v3M16 25v3M4 16h3M25 16h3M7.5 7.5l2.2 2.2M22.3 22.3l2.2 2.2M24.5 7.5l-2.2 2.2M9.7 22.3l-2.2 2.2" stroke="#f9e2af" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  }
  if (l.includes('peu nuageux') || l.includes('partiellement') || emoji === '🌤️' || emoji === '⛅') {
    return `<svg class="weather-svg" viewBox="0 0 32 32" fill="none"><circle cx="12" cy="12" r="4.5" fill="#f9e2af" fill-opacity="0.4" stroke="#f9e2af" stroke-width="1.7"/><path d="M11 23h12.5a4.5 4.5 0 0 0 .7-8.9A6 6 0 0 0 12.2 13a4 4 0 0 0-1.2 10Z" fill="#89b4fa" fill-opacity="0.3" stroke="#89b4fa" stroke-width="1.7"/></svg>`;
  }
  return `<svg class="weather-svg" viewBox="0 0 32 32" fill="none"><path d="M9 22h14a5 5 0 0 0 .8-9.9A7 7 0 0 0 10.3 10.5 4.5 4.5 0 0 0 9 22Z" fill="#89b4fa" fill-opacity="0.28" stroke="#89b4fa" stroke-width="1.8"/></svg>`;
}

const ICONS = {
  pin: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  edit: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  settings: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  refresh: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>`,
  plus: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  close: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
};

function editBannerHtml() {
  if (api.mode !== 'electron') return '';
  return `<div class="edit-banner">
    <span>⇄ GLISSER · COIN BAS DROIT POUR TAILLE</span>
    <button class="edit-done-btn" data-action="finish-edit">✓ Verrouiller</button>
  </div>
  <div class="peek-banner">
    <span>👁 APERÇU · Alt+W</span>
    <button class="peek-close-btn" data-action="close-peek">Masquer</button>
  </div>
  <div class="resize-grip" data-role="resize-grip" title="Redimensionner"></div>`;
}

function bindCommonEditActions(container) {
  container.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="finish-edit"]')) {
      api.toggleEditMode();
    } else if (e.target.closest('[data-action="close-peek"]')) {
      api.togglePeekMode();
    }
  });

  // Allow keyboard typing ONLY while an <input>/<textarea> is active (keeps window WS_EX_NOACTIVATE otherwise!)
  container.addEventListener('mousedown', (e) => {
    const field = e.target.closest('input, textarea');
    if (field && api.setInputFocus) {
      api.setInputFocus(true);
      setTimeout(() => field.focus(), 10);
    }
  });
  container.addEventListener('focusout', (e) => {
    const field = e.target.closest('input, textarea');
    if (field && api.setInputFocus) {
      setTimeout(() => {
        if (!document.activeElement || !document.activeElement.matches('input, textarea')) {
          api.setInputFocus(false);
        }
      }, 60);
    }
  });

  // Custom DPI-exact drag & resize in Edit Mode (works with focusable:false -> ZERO Windows 11 titlebar/border artifacts!)
  container.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || state.locked) return;

    // 1. Bottom-right resize grip (DPI-exact in main process via screen.getCursorScreenPoint)
    const grip = e.target.closest('[data-role="resize-grip"]');
    if (grip) {
      e.preventDefault();
      try { grip.setPointerCapture(e.pointerId); } catch {}
      api.resizeStart();
      let rafId = null;
      const onMove = () => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = null;
          api.resizeStep();
        });
      };
      const onUp = () => {
        if (rafId) cancelAnimationFrame(rafId);
        try { grip.releasePointerCapture(e.pointerId); } catch {}
        grip.removeEventListener('pointermove', onMove);
        grip.removeEventListener('pointerup', onUp);
        grip.removeEventListener('pointercancel', onUp);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        api.resizeEnd();
      };
      grip.addEventListener('pointermove', onMove);
      grip.addEventListener('pointerup', onUp);
      grip.addEventListener('pointercancel', onUp);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    // 2. Dragging via edit banner, widget header, or sticker body (skip interactive controls)
    if (e.target.closest('button, input, textarea, a, [data-action]')) return;
    const dragHandle = e.target.closest('.edit-banner, .widget-header, .sticker-wrapper');
    if (!dragHandle) return;

    e.preventDefault();
    try { dragHandle.setPointerCapture(e.pointerId); } catch {}
    api.dragStart();
    let rafId = null;
    const onMove = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        api.dragStep();
      });
    };
    const onUp = () => {
      if (rafId) cancelAnimationFrame(rafId);
      try { dragHandle.releasePointerCapture(e.pointerId); } catch {}
      dragHandle.removeEventListener('pointermove', onMove);
      dragHandle.removeEventListener('pointerup', onUp);
      dragHandle.removeEventListener('pointercancel', onUp);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      api.dragEnd();
    };
    dragHandle.addEventListener('pointermove', onMove);
    dragHandle.addEventListener('pointerup', onUp);
    dragHandle.addEventListener('pointercancel', onUp);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
}

/* ================= CLOCK & WEATHER WIDGET ================= */
function mountClockWidget(container) {
  container.innerHTML = `
    <div class="widget-frame">
      <section class="widget-card" data-widget="clock">
        ${editBannerHtml()}
        <div class="widget-header">
          <div class="widget-title"><span class="status-dot"></span>Horloge & Météo</div>
          <div class="widget-actions">
            <button class="icon-btn" data-action="edit-city" title="Changer de ville">${ICONS.pin}</button>
            <button class="icon-btn" data-action="refresh" title="Actualiser">${ICONS.refresh}</button>
            ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
          </div>
        </div>
        <form class="inline-form hidden" data-role="city-form">
          <input class="text-input" type="text" placeholder="Ville (ex: Paris, Lyon...)" />
          <button class="pill-btn" type="submit">OK</button>
        </form>
        <div class="clock-display">
          <span class="clock-hm" data-role="hm">--:--</span>
          <span class="clock-sec" data-role="sec">00</span>
        </div>
        <div class="clock-date" data-role="date">...</div>
        <div class="weather-box" data-role="weather" data-action="toggle-forecast" title="Cliquer pour voir les prévisions 5 jours">
          <div class="weather-main">
            ${getWeatherSvg('')}
            <div>
              <div class="weather-temp">--°</div>
              <div class="weather-desc">Chargement...</div>
            </div>
          </div>
          <div class="weather-meta">
            <button class="city-pill" data-action="edit-city">${escapeHtml(state.city)}</button>
            <span>—</span>
          </div>
        </div>
        <div class="forecast-strip hidden" data-role="forecast"></div>
      </section>
    </div>
  `;

  bindCommonEditActions(container);
  const hmEl = container.querySelector('[data-role="hm"]');
  const secEl = container.querySelector('[data-role="sec"]');
  const dateEl = container.querySelector('[data-role="date"]');
  const wxEl = container.querySelector('[data-role="weather"]');
  const fcEl = container.querySelector('[data-role="forecast"]');
  const form = container.querySelector('[data-role="city-form"]');
  const input = form.querySelector('input');
  let localForecastOpen = false;

  const applyDisplay = () => {
    const d = state.display?.clock || {};
    secEl.classList.toggle('hidden', d.showSeconds === false);
    dateEl.classList.toggle('hidden', d.showDate === false);
    wxEl.classList.toggle('hidden', d.showWeather === false);
    const showFc = d.showWeather !== false && (Boolean(d.showForecast) || localForecastOpen);
    fcEl.classList.toggle('hidden', !showFc);
  };

  let lastDateKey = '';
  let lastHm = '';
  let lastSec = '';

  const tick = (force = false) => {
    if (!force && isPaused()) return;
    const d = state.display?.clock || {};
    const now = new Date();
    const nextHm = now.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: d.format24h === false
    });
    if (nextHm !== lastHm) {
      lastHm = nextHm;
      hmEl.textContent = nextHm;
    }
    const nextSec = String(now.getSeconds()).padStart(2, '0');
    if (nextSec !== lastSec) {
      lastSec = nextSec;
      secEl.textContent = nextSec;
    }
    const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    if (dateKey !== lastDateKey) {
      lastDateKey = dateKey;
      dateEl.textContent = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    }
  };
  applyDisplay();
  tick(true);
  setInterval(() => tick(false), 1000);
  liveUpdaters.push(() => { applyDisplay(); tick(true); });

  const loadWx = async (force = false) => {
    const wx = await api.getWeather(state.city, force);
    if (!wx) return;
    const minMax = wx.min !== null && wx.max !== null ? `${wx.min}° / ${wx.max}°` : '';
    wxEl.innerHTML = `
      <div class="weather-main">
        ${getWeatherSvg(wx.label, wx.icon)}
        <div>
          <div class="weather-temp">${wx.temp !== null ? `${wx.temp}°C` : '—'}</div>
          <div class="weather-desc">${escapeHtml(wx.label)}</div>
        </div>
      </div>
      <div class="weather-meta">
        <button class="city-pill" data-action="edit-city">${escapeHtml(wx.city)}${wx.country ? `, ${escapeHtml(wx.country)}` : ''}</button>
        <span>${minMax}${wx.wind ? ` · ${wx.wind} km/h` : ''}</span>
        ${wx.feelsLike !== undefined && wx.temp !== null ? `<span>Ressenti ${wx.feelsLike}°C · 5j ▾</span>` : ''}
      </div>
    `;
    if (Array.isArray(wx.forecast) && wx.forecast.length) {
      fcEl.innerHTML = wx.forecast
        .map(
          (f) => `
          <div class="fc-day" title="${escapeHtml(f.label)}">
            <span class="fc-name">${escapeHtml(f.day)}</span>
            <span class="fc-ico">${escapeHtml(f.icon)}</span>
            <span class="fc-temps">${f.max !== null ? `${f.max}°` : '—'} <small>${f.min !== null ? `${f.min}°` : ''}</small></span>
          </div>`
        )
        .join('');
    }
  };

  loadWx();
  setInterval(() => {
    if (isPaused()) return;
    loadWx(false);
  }, 10 * 60 * 1000);

  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'edit-city') {
      e.stopPropagation();
      form.classList.toggle('hidden');
      if (!form.classList.contains('hidden')) {
        input.value = state.city || '';
        api.setInputFocus(true);
        setTimeout(() => input.focus(), 20);
      } else {
        api.setInputFocus(false);
      }
    } else if (act === 'toggle-forecast') {
      localForecastOpen = !localForecastOpen;
      applyDisplay();
    } else if (act === 'refresh') {
      loadWx(true);
    } else if (act === 'close') {
      api.hideWidget('clock');
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const city = input.value.trim();
    if (!city) return;
    form.classList.add('hidden');
    api.setInputFocus(false);
    state = await api.updateConfig({ city });
    loadWx(true);
  });
}

/* ================= STOCKS & CRYPTO WIDGET ================= */
function mountStocksWidget(container) {
  container.innerHTML = `
    <div class="widget-frame">
      <section class="widget-card" data-widget="stocks">
        ${editBannerHtml()}
        <div class="widget-header">
          <div class="widget-title"><span class="status-dot"></span>Bourse & Crypto</div>
          <div class="widget-actions">
            <button class="icon-btn" data-action="toggle-add" title="Ajouter un ticker">${ICONS.plus}</button>
            <button class="icon-btn" data-action="refresh" title="Actualiser">${ICONS.refresh}</button>
            ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
          </div>
        </div>
        <form class="inline-form hidden" data-role="add-form">
          <input class="text-input" type="text" placeholder="Ex: TSLA, CW8.PA, ETH-USD" />
          <button class="pill-btn" type="submit">Ajouter</button>
        </form>
        <div class="widget-body" data-role="list">
          <div class="empty-state">Chargement des cours...</div>
        </div>
        <div class="widget-footer">
          <span data-role="updated">Yahoo Finance</span>
          <span>Live · 60s</span>
        </div>
      </section>
    </div>
  `;

  bindCommonEditActions(container);
  const listEl = container.querySelector('[data-role="list"]');
  const updatedEl = container.querySelector('[data-role="updated"]');
  const form = container.querySelector('[data-role="add-form"]');
  const input = form.querySelector('input');
  let lastQuotes = [];

  const renderQuotes = (quotes) => {
    lastQuotes = quotes || [];
    const d = state.display?.stocks || {};
    const showSpark = d.showSparkline !== false;
    const showName = d.showName !== false;
    const compact = Boolean(d.compact);

    if (!lastQuotes.length) {
      listEl.innerHTML = `<div class="empty-state">Clique sur + pour suivre une action ou crypto.</div>`;
      return;
    }
    listEl.innerHTML = lastQuotes
      .map((q) => {
        const isUp = q.changePercent > 0.005;
        const isDown = q.changePercent < -0.005;
        const cls = isUp ? 'up' : isDown ? 'down' : 'flat';
        const sign = isUp ? '+' : '';
        const pct = q.error ? 'Err' : `${sign}${q.changePercent.toFixed(2)}%`;
        return `
          <div class="stock-row ${showSpark ? '' : 'no-spark'} ${compact ? 'compact' : ''}" data-symbol="${escapeHtml(q.symbol)}">
            <div class="stock-info">
              <div class="stock-symbol">${escapeHtml(q.symbol)}</div>
              ${showName ? `<div class="stock-name">${escapeHtml(q.name)}</div>` : ''}
            </div>
            ${showSpark ? buildSparklineSvg(q.sparkline, !isDown) : ''}
            <div class="stock-values">
              <div class="stock-price">${formatPrice(q.price, q.currencySymbol)}</div>
              <span class="stock-badge ${cls}">${pct}</span>
            </div>
            <button class="stock-remove" data-action="remove" data-symbol="${escapeHtml(q.symbol)}" title="Retirer">×</button>
          </div>
        `;
      })
      .join('');
    const nowStr = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    updatedEl.textContent = `Mis à jour à ${nowStr}`;
  };

  const loadStocks = async (force = false) => {
    const quotes = await api.getStocks(state.stocks, force);
    if (quotes) renderQuotes(quotes);
  };

  loadStocks();
  setInterval(() => {
    if (isPaused()) return;
    loadStocks(false);
  }, 60 * 1000);
  liveUpdaters.push(() => renderQuotes(lastQuotes));

  container.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'toggle-add') {
      form.classList.toggle('hidden');
      if (!form.classList.contains('hidden')) {
        api.setInputFocus(true);
        setTimeout(() => input.focus(), 20);
      } else {
        api.setInputFocus(false);
      }
    } else if (act === 'refresh') {
      updatedEl.textContent = 'Actualisation...';
      loadStocks(true);
    } else if (act === 'remove') {
      const sym = btn.dataset.symbol;
      const next = (state.stocks || []).filter((s) => s.toUpperCase() !== sym.toUpperCase());
      state = await api.updateConfig({ stocks: next });
      loadStocks(false);
    } else if (act === 'close') {
      api.hideWidget('stocks');
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sym = input.value.trim().toUpperCase();
    if (!sym) return;
    input.value = '';
    form.classList.add('hidden');
    const next = [...new Set([...(state.stocks || []), sym])];
    state = await api.updateConfig({ stocks: next });
    loadStocks(true);
  });
}

/* ================= SYSTEM MONITOR WIDGET ================= */
function mountSystemWidget(container) {
  container.innerHTML = `
    <div class="widget-frame">
      <section class="widget-card" data-widget="system">
        ${editBannerHtml()}
        <div class="widget-header">
          <div class="widget-title"><span class="status-dot"></span>Système</div>
          <div class="widget-actions">
            ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
          </div>
        </div>
        <div class="sys-os-pill" data-role="os-box">
          <span data-role="os">Chargement...</span>
          <span data-role="arch"></span>
        </div>
        <div class="metric-block" data-role="cpu-box">
          <div class="metric-top">
            <span class="metric-label">Processeur (CPU)</span>
            <span class="metric-val" data-role="cpu-val">0%</span>
          </div>
          <div class="progress-track"><div class="progress-fill" data-role="cpu-bar" style="width:0%"></div></div>
        </div>
        <div class="metric-block" data-role="ram-box">
          <div class="metric-top">
            <span class="metric-label">Mémoire (RAM)</span>
            <span class="metric-val" data-role="ram-val">0 / 0 Go</span>
          </div>
          <div class="progress-track"><div class="progress-fill" data-role="ram-bar" style="width:0%"></div></div>
        </div>
        <div class="sys-footer" data-role="foot-box">
          <span data-role="cores">— threads</span>
          <span data-role="uptime">Uptime —</span>
        </div>
      </section>
    </div>
  `;

  bindCommonEditActions(container);
  const osBox = container.querySelector('[data-role="os-box"]');
  const cpuBox = container.querySelector('[data-role="cpu-box"]');
  const ramBox = container.querySelector('[data-role="ram-box"]');
  const footBox = container.querySelector('[data-role="foot-box"]');
  const osEl = container.querySelector('[data-role="os"]');
  const archEl = container.querySelector('[data-role="arch"]');
  const cpuVal = container.querySelector('[data-role="cpu-val"]');
  const cpuBar = container.querySelector('[data-role="cpu-bar"]');
  const ramVal = container.querySelector('[data-role="ram-val"]');
  const ramBar = container.querySelector('[data-role="ram-bar"]');
  const coresEl = container.querySelector('[data-role="cores"]');
  const uptimeEl = container.querySelector('[data-role="uptime"]');

  const applyDisplay = () => {
    const d = state.display?.system || {};
    osBox.classList.toggle('hidden', d.showOs === false);
    cpuBox.classList.toggle('hidden', d.showCpu === false);
    ramBox.classList.toggle('hidden', d.showRam === false);
    footBox.classList.toggle('hidden', d.showFooter === false);
  };

  const barClass = (pct) => (pct >= 85 ? 'progress-fill high' : pct >= 65 ? 'progress-fill warn' : 'progress-fill');

  const refresh = async () => {
    const s = await api.getSystem();
    if (!s) return;
    osEl.textContent = s.osName;
    archEl.textContent = s.arch;
    cpuVal.textContent = `${s.cpuPercent}%`;
    cpuBar.style.width = `${s.cpuPercent}%`;
    cpuBar.className = barClass(s.cpuPercent);
    ramVal.textContent = `${s.memUsedGb} / ${s.memTotalGb} Go (${s.memPercent}%)`;
    ramBar.style.width = `${s.memPercent}%`;
    ramBar.className = barClass(s.memPercent);
    coresEl.textContent = `${s.cpuCores} threads`;
    uptimeEl.textContent = `Uptime ${formatUptime(s.uptimeSec)}`;
  };

  applyDisplay();
  refresh();
  setInterval(() => {
    if (isPaused()) return;
    refresh();
  }, 2500);
  liveUpdaters.push(applyDisplay);

  container.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="close"]')) api.hideWidget('system');
  });
}

/* ================= NOTES / TO-DO WIDGET ================= */
function mountNotesWidget(container) {
  container.innerHTML = `
    <div class="widget-frame">
      <section class="widget-card" data-widget="notes">
        ${editBannerHtml()}
        <div class="widget-header">
          <div class="widget-title"><span class="status-dot"></span>Notes & To-Do</div>
          <div class="widget-actions">
            ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
          </div>
        </div>
        <form class="inline-form" data-role="note-form">
          <input class="text-input" type="text" placeholder="Nouvelle tâche ou note..." />
          <button class="pill-btn" type="submit">+</button>
        </form>
        <div class="widget-body" data-role="notes-list"></div>
      </section>
    </div>
  `;

  bindCommonEditActions(container);
  const listEl = container.querySelector('[data-role="notes-list"]');
  const form = container.querySelector('[data-role="note-form"]');
  const input = form.querySelector('input');

  const renderNotes = () => {
    const notes = state.notes || [];
    if (!notes.length) {
      listEl.innerHTML = `<div class="empty-state">Aucune note pour l'instant.</div>`;
      return;
    }
    listEl.innerHTML = notes
      .map(
        (n) => `
        <div class="note-item ${n.done ? 'done' : ''}" data-id="${escapeHtml(n.id)}">
          <input type="checkbox" ${n.done ? 'checked' : ''} data-action="toggle" data-id="${escapeHtml(n.id)}" />
          <span class="note-text">${escapeHtml(n.text)}</span>
          <button class="icon-btn danger" data-action="delete" data-id="${escapeHtml(n.id)}" title="Supprimer">×</button>
        </div>`
      )
      .join('');
  };

  renderNotes();
  liveUpdaters.push(renderNotes);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    const next = [{ id: `n-${Date.now()}`, text, done: false }, ...(state.notes || [])];
    state = await api.updateConfig({ notes: next });
    renderNotes();
  });

  container.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const act = el.dataset.action;
    if (act === 'close') {
      api.hideWidget('notes');
    } else if (act === 'toggle') {
      const id = el.dataset.id;
      const next = (state.notes || []).map((n) => (n.id === id ? { ...n, done: !n.done } : n));
      state = await api.updateConfig({ notes: next });
      renderNotes();
    } else if (act === 'delete') {
      const id = el.dataset.id;
      const next = (state.notes || []).filter((n) => n.id !== id);
      state = await api.updateConfig({ notes: next });
      renderNotes();
    }
  });
}

/* ================= POMODORO / FOCUS TIMER WIDGET ================= */
function mountPomodoroWidget(container) {
  const MODES = {
    focus:  { label: 'Focus',  sec: 25 * 60 },
    short:  { label: 'Pause',  sec: 5 * 60 },
    long:   { label: 'Longue', sec: 15 * 60 },
    chrono: { label: 'Chrono', sec: 0 }
  };
  let mode = 'focus';
  let remaining = MODES.focus.sec;
  let elapsed = 0;
  let running = false;
  let sessions = 0;
  let timerId = null;

  container.innerHTML = `
    <div class="widget-frame">
      <section class="widget-card" data-widget="pomodoro">
        ${editBannerHtml()}
        <div class="widget-header">
          <div class="widget-title"><span class="status-dot"></span>Focus & Pomodoro</div>
          <div class="widget-actions">
            <span class="pomo-badge" data-role="sessions">0 session</span>
            ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
          </div>
        </div>
        <div class="pomo-modes" data-role="modes">
          <button class="pomo-tab active" data-pomo-mode="focus">Focus</button>
          <button class="pomo-tab" data-pomo-mode="short">5m</button>
          <button class="pomo-tab" data-pomo-mode="long">15m</button>
          <button class="pomo-tab" data-pomo-mode="chrono">Chrono</button>
        </div>
        <div class="pomo-center">
          <svg class="pomo-ring" viewBox="0 0 110 110">
            <circle cx="55" cy="55" r="46" class="pomo-track"/>
            <circle cx="55" cy="55" r="46" class="pomo-progress" data-role="ring"/>
          </svg>
          <div class="pomo-time" data-role="time">25:00</div>
        </div>
        <div class="pomo-controls">
          <button class="pill-btn" data-action="pomo-toggle" data-role="toggle-btn">▶ Démarrer</button>
          <button class="icon-btn" data-action="pomo-reset" title="Réinitialiser">${ICONS.refresh}</button>
        </div>
      </section>
    </div>
  `;

  bindCommonEditActions(container);
  const timeEl = container.querySelector('[data-role="time"]');
  const ringEl = container.querySelector('[data-role="ring"]');
  const toggleBtn = container.querySelector('[data-role="toggle-btn"]');
  const sessEl = container.querySelector('[data-role="sessions"]');
  const CIRC = 2 * Math.PI * 46;
  ringEl.style.strokeDasharray = `${CIRC}`;

  const fmt = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const renderPomo = () => {
    const isChrono = mode === 'chrono';
    timeEl.textContent = fmt(isChrono ? elapsed : remaining);
    const ratio = isChrono ? ((elapsed % 60) / 60) : (MODES[mode].sec ? remaining / MODES[mode].sec : 0);
    ringEl.style.strokeDashoffset = `${CIRC * (1 - ratio)}`;
    toggleBtn.textContent = running ? '⏸ Pause' : '▶ Démarrer';
    sessEl.textContent = `${sessions} session${sessions > 1 ? 's' : ''}`;
    container.querySelectorAll('[data-pomo-mode]').forEach((b) => {
      b.classList.toggle('active', b.dataset.pomoMode === mode);
    });
  };

  const stopTimer = () => {
    running = false;
    if (timerId) { clearInterval(timerId); timerId = null; }
    renderPomo();
  };

  const startTimer = () => {
    if (running) return;
    running = true;
    timerId = setInterval(() => {
      if (isPaused()) return;
      if (mode === 'chrono') {
        elapsed += 1;
      } else if (remaining > 0) {
        remaining -= 1;
        if (remaining === 0) {
          if (mode === 'focus') sessions += 1;
          stopTimer();
          return;
        }
      }
      renderPomo();
    }, 1000);
    renderPomo();
  };

  renderPomo();

  container.addEventListener('click', (e) => {
    const mBtn = e.target.closest('[data-pomo-mode]');
    if (mBtn) {
      stopTimer();
      mode = mBtn.dataset.pomoMode;
      remaining = MODES[mode].sec;
      elapsed = 0;
      renderPomo();
      return;
    }
    const actBtn = e.target.closest('[data-action]');
    if (!actBtn) return;
    const act = actBtn.dataset.action;
    if (act === 'pomo-toggle') {
      if (running) stopTimer();
      else startTimer();
    } else if (act === 'pomo-reset') {
      stopTimer();
      remaining = MODES[mode].sec;
      elapsed = 0;
      renderPomo();
    } else if (act === 'close') {
      api.hideWidget('pomodoro');
    }
  });
}

/* ================= QUICK LAUNCHER / SHORTCUTS WIDGET ================= */
function mountLauncherWidget(container) {
  container.innerHTML = `
    <div class="widget-frame">
      <section class="widget-card" data-widget="launcher">
        ${editBannerHtml()}
        <div class="widget-header">
          <div class="widget-title"><span class="status-dot"></span>Raccourcis Rapides</div>
          <div class="widget-actions">
            <button class="icon-btn" data-action="toggle-add-sc" title="Ajouter un lien">${ICONS.plus}</button>
            ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
          </div>
        </div>
        <form class="inline-form hidden" data-role="sc-form">
          <input class="text-input" data-role="sc-label" type="text" placeholder="Nom (ex: Notion)" />
          <input class="text-input" data-role="sc-url" type="text" placeholder="https://..." />
          <button class="pill-btn" type="submit">OK</button>
        </form>
        <div class="launcher-grid" data-role="grid"></div>
      </section>
    </div>
  `;

  bindCommonEditActions(container);
  const gridEl = container.querySelector('[data-role="grid"]');
  const form = container.querySelector('[data-role="sc-form"]');
  const labelIn = form.querySelector('[data-role="sc-label"]');
  const urlIn = form.querySelector('[data-role="sc-url"]');

  const renderGrid = () => {
    const cols = Number(state.display?.launcher?.cols || 3);
    gridEl.style.gridTemplateColumns = `repeat(${cols === 2 ? 2 : 3}, 1fr)`;
    const items = state.shortcuts || [];
    if (!items.length) {
      gridEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">Clique sur + pour ajouter un site favori.</div>`;
      return;
    }
    gridEl.innerHTML = items
      .map((sc) => {
        const col = safeHexColor(sc.color, '#33ccff');
        const initials = escapeHtml((sc.label || '?').slice(0, 2).toUpperCase());
        return `
          <div class="launcher-tile" data-open-url="${escapeHtml(sc.url)}" title="${escapeHtml(sc.url)}" style="--sc-col:${escapeHtml(col)}">
            <span class="launcher-dot">${initials}</span>
            <span class="launcher-name">${escapeHtml(sc.label)}</span>
            <button class="launcher-del" data-del-sc="${escapeHtml(sc.id)}" title="Retirer">×</button>
          </div>`;
      })
      .join('');
  };

  renderGrid();
  liveUpdaters.push(renderGrid);

  container.addEventListener('click', async (e) => {
    const delBtn = e.target.closest('[data-del-sc]');
    if (delBtn) {
      e.stopPropagation();
      const id = delBtn.dataset.delSc;
      state = await api.updateConfig({ shortcuts: (state.shortcuts || []).filter((x) => x.id !== id) });
      renderGrid();
      return;
    }
    const tile = e.target.closest('[data-open-url]');
    if (tile && state.locked) {
      api.openExternal(tile.dataset.openUrl);
      return;
    }
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'toggle-add-sc') {
      form.classList.toggle('hidden');
      if (!form.classList.contains('hidden')) {
        api.setInputFocus(true);
        setTimeout(() => labelIn.focus(), 20);
      } else {
        api.setInputFocus(false);
      }
    } else if (btn.dataset.action === 'close') {
      api.hideWidget('launcher');
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const label = labelIn.value.trim();
    let url = urlIn.value.trim();
    if (!label || !url) return;
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    const palette = ['#33ccff', '#ff2e97', '#cba6f7', '#00ff99', '#f9e2af', '#ff4655'];
    const color = palette[(state.shortcuts || []).length % palette.length];
    const next = [...(state.shortcuts || []), { id: `sc-${Date.now()}`, label, url, color }];
    labelIn.value = '';
    urlIn.value = '';
    form.classList.add('hidden');
    api.setInputFocus(false);
    state = await api.updateConfig({ shortcuts: next });
    renderGrid();
  });
}

/* ================= DAILY GOAL & QUOTE WIDGET ================= */
function mountQuoteWidget(container) {
  const QUOTES = [
    { text: 'La simplicité est la sophistication suprême.', author: 'Léonard de Vinci' },
    { text: 'Fais les choses simples aussi propres que les grandes.', author: 'Hypr Philosophy' },
    { text: 'Un petit pas chaque jour bat un sprint une fois par mois.', author: 'Focus' },
    { text: 'Le code propre se lit comme une prose bien écrite.', author: 'Grady Booch' },
    { text: 'Moins de bruit, plus de signal.', author: 'Minimalism' },
    { text: 'Ce qui se mesure s’améliore.', author: 'Peter Drucker' },
    { text: 'Reste curieux, construis des trucs cool.', author: 'Builder' },
    { text: 'La discipline crée la liberté.', author: 'Focus' },
    { text: 'Perfection is achieved when there is nothing left to take away.', author: 'Saint-Exupéry' },
    { text: 'Stay focused. Ship cleanly.', author: 'Dev' }
  ];
  let qIdx = new Date().getDate() % QUOTES.length;

  container.innerHTML = `
    <div class="widget-frame">
      <section class="widget-card" data-widget="quote">
        ${editBannerHtml()}
        <div class="widget-header">
          <div class="widget-title"><span class="status-dot"></span>Objectif & Citation</div>
          <div class="widget-actions">
            <button class="icon-btn" data-action="edit-goal" title="Modifier l'objectif">${ICONS.edit}</button>
            <button class="icon-btn" data-action="next-quote" title="Nouvelle citation">${ICONS.refresh}</button>
            ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
          </div>
        </div>
        <form class="inline-form hidden" data-role="goal-form">
          <input class="text-input" type="text" placeholder="Ton objectif principal du jour..." />
          <button class="pill-btn" type="submit">OK</button>
        </form>
        <div class="goal-box" data-role="goal-box"></div>
        <div class="quote-box" data-role="quote-box"></div>
      </section>
    </div>
  `;

  bindCommonEditActions(container);
  const goalBox = container.querySelector('[data-role="goal-box"]');
  const quoteBox = container.querySelector('[data-role="quote-box"]');
  const form = container.querySelector('[data-role="goal-form"]');
  const input = form.querySelector('input');

  const renderContent = () => {
    const d = state.display?.quote || {};
    const g = state.dailyGoal || { text: 'Définir un objectif du jour', done: false };
    goalBox.classList.toggle('hidden', d.showGoal === false);
    quoteBox.classList.toggle('hidden', d.showQuote === false);
    goalBox.innerHTML = `
      <div class="goal-row ${g.done ? 'done' : ''}" data-action="toggle-goal">
        <span class="note-check">${g.done ? '✓' : ''}</span>
        <span class="goal-text">${escapeHtml(g.text || 'Définir un objectif du jour')}</span>
      </div>`;
    const q = QUOTES[qIdx];
    quoteBox.innerHTML = `
      <div class="quote-text">« ${escapeHtml(q.text)} »</div>
      <div class="quote-author">— ${escapeHtml(q.author)}</div>`;
  };

  renderContent();
  liveUpdaters.push(renderContent);

  container.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const act = el.dataset.action;
    if (act === 'toggle-goal') {
      const g = state.dailyGoal || { text: '', done: false };
      state = await api.updateConfig({ dailyGoal: { ...g, done: !g.done } });
      renderContent();
    } else if (act === 'edit-goal') {
      form.classList.toggle('hidden');
      if (!form.classList.contains('hidden')) {
        input.value = state.dailyGoal?.text || '';
        api.setInputFocus(true);
        setTimeout(() => input.focus(), 20);
      } else {
        api.setInputFocus(false);
      }
    } else if (act === 'next-quote') {
      qIdx = (qIdx + 1) % QUOTES.length;
      renderContent();
    } else if (act === 'close') {
      api.hideWidget('quote');
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    form.classList.add('hidden');
    api.setInputFocus(false);
    state = await api.updateConfig({ dailyGoal: { text, done: false } });
    renderContent();
  });
}

function formatMediaTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

/* ================= UNIFIED MUSIC / SPOTIFY & VINYL WIDGET ================= */
function mountMediaWidget(container) {
  const RING_R = 72;
  const RING_CIRC = +(2 * Math.PI * RING_R).toFixed(2);

  container.innerHTML = `
    <div class="widget-frame">
      <section class="widget-card media-card" data-widget="media">
        <div class="media-ambient-bg" data-role="media-ambient"></div>
        ${editBannerHtml()}

        <!-- MODE 1: VINYLE & PLATINE -->
        <div class="media-vinyl-view hidden" data-role="view-vinyl">
          <div class="vinyl-top-actions">
            ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
          </div>
          <div class="vinyl-stage">
            <div class="vinyl-platter-wrap" data-action="media-play" title="Cliquer pour Lecture / Pause">
              <svg class="vinyl-progress-svg" viewBox="0 0 156 156" data-role="vinyl-ring-svg">
                <circle cx="78" cy="78" r="${RING_R}" class="vinyl-ring-bg" />
                <circle cx="78" cy="78" r="${RING_R}" class="vinyl-ring-fg" data-role="vinyl-ring-fg"
                  stroke-dasharray="${RING_CIRC}" stroke-dashoffset="${RING_CIRC}" />
              </svg>
              <div class="vinyl-record" data-role="vinyl-record">
                <div class="vinyl-grooves"></div>
                <div class="vinyl-label">
                  <img class="vinyl-cover-img hidden" data-role="vinyl-img" alt="" />
                  <div class="vinyl-cover-fallback" data-role="vinyl-fallback">♪</div>
                </div>
                <span class="vinyl-hole"></span>
              </div>
              <div class="vinyl-shine"></div>
            </div>
            <svg class="vinyl-tonearm" viewBox="0 0 60 110" data-role="vinyl-arm" aria-hidden="true">
              <circle cx="44" cy="18" r="10" fill="#23263a" stroke="rgba(255,255,255,0.22)" stroke-width="2" />
              <circle cx="44" cy="18" r="4" fill="#94a3b8" />
              <path d="M44 18 L40 66 L26 88" fill="none" stroke="#cbd5e1" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
              <rect x="19" y="84" width="10" height="16" rx="2.5" transform="rotate(28 24 92)" fill="#33ccff" stroke="#0f111c" stroke-width="1.2" />
            </svg>
          </div>
          <div class="vinyl-meta" data-role="vinyl-meta">
            <div class="vinyl-title" data-role="vinyl-title">Aucune lecture</div>
            <div class="vinyl-artist" data-role="vinyl-artist">Lance Spotify ou un média</div>
            <div class="vinyl-album hidden" data-role="vinyl-album"></div>
          </div>
          <div class="vinyl-controls" data-role="vinyl-controls">
            <button class="vinyl-btn" data-action="media-prev" title="Précédent">⏮</button>
            <button class="vinyl-btn primary" data-action="media-play" data-role="vinyl-play-btn" title="Lecture / Pause">▶</button>
            <button class="vinyl-btn" data-action="media-next" title="Suivant">⏭</button>
          </div>
        </div>

        <!-- MODE 2: LECTEUR COMPACT -->
        <div class="media-player-view" data-role="view-player">
          <div class="widget-header">
            <div class="widget-title"><span class="status-dot"></span>Musique</div>
            <div class="widget-actions">
              <span class="media-badge" data-role="media-src">Spotify</span>
              <button class="icon-btn" data-action="media-refresh" title="Actualiser">${ICONS.refresh}</button>
              ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
            </div>
          </div>
          <div class="media-body">
            <div class="media-art-slot" data-role="media-art" data-action="media-play" title="Cliquer pour Lecture / Pause">
              <div class="media-vinyl-disc" data-role="media-disc">
                <img class="media-art-img hidden" data-role="media-img" alt="" />
                <div class="media-art-fallback" data-role="media-fallback">♪</div>
                <span class="media-spindle"></span>
              </div>
              <div class="media-sleeve-box hidden" data-role="media-sleeve">
                <div class="media-sleeve-vinyl"><span class="media-spindle small"></span></div>
                <div class="media-sleeve-cover">
                  <img class="media-art-img hidden" data-role="media-sleeve-img" alt="" />
                  <div class="media-art-fallback" data-role="media-sleeve-fallback">♪</div>
                </div>
              </div>
            </div>
            <div class="media-info">
              <div class="media-title" data-role="media-title">Aucune lecture</div>
              <div class="media-artist" data-role="media-artist">Lance Spotify ou YouTube</div>
              <div class="media-album hidden" data-role="media-album"></div>
            </div>
            <div class="media-eq" data-role="media-eq">
              <span></span><span></span><span></span><span></span><span></span>
            </div>
          </div>
          <div class="media-progress-wrap hidden" data-role="media-prog-wrap">
            <div class="media-progress-track">
              <div class="media-progress-fill" data-role="media-prog-fill" style="width:0%"></div>
            </div>
            <div class="media-progress-times">
              <span data-role="media-pos">0:00</span>
              <span data-role="media-dur">0:00</span>
            </div>
          </div>
          <div class="media-controls" data-role="media-controls">
            <button class="media-btn" data-action="media-prev" title="Précédent">⏮</button>
            <button class="media-btn primary" data-action="media-play" data-role="media-play-btn" title="Lecture / Pause">▶</button>
            <button class="media-btn" data-action="media-next" title="Suivant">⏭</button>
          </div>
        </div>
      </section>
    </div>
  `;

  bindCommonEditActions(container);
  const cardEl = container.querySelector('.media-card');
  const ambientEl = container.querySelector('[data-role="media-ambient"]');
  const viewVinyl = container.querySelector('[data-role="view-vinyl"]');
  const viewPlayer = container.querySelector('[data-role="view-player"]');

  // Vinyl view elements
  const recordEl = container.querySelector('[data-role="vinyl-record"]');
  const vImgEl = container.querySelector('[data-role="vinyl-img"]');
  const vFbEl = container.querySelector('[data-role="vinyl-fallback"]');
  const armEl = container.querySelector('[data-role="vinyl-arm"]');
  const ringSvg = container.querySelector('[data-role="vinyl-ring-svg"]');
  const ringFg = container.querySelector('[data-role="vinyl-ring-fg"]');
  const vMetaEl = container.querySelector('[data-role="vinyl-meta"]');
  const vTitleEl = container.querySelector('[data-role="vinyl-title"]');
  const vArtistEl = container.querySelector('[data-role="vinyl-artist"]');
  const vAlbumEl = container.querySelector('[data-role="vinyl-album"]');
  const vCtrlEl = container.querySelector('[data-role="vinyl-controls"]');
  const vPlayBtn = container.querySelector('[data-role="vinyl-play-btn"]');

  // Compact player elements
  const artSlot = container.querySelector('[data-role="media-art"]');
  const discEl = container.querySelector('[data-role="media-disc"]');
  const imgEl = container.querySelector('[data-role="media-img"]');
  const fbEl = container.querySelector('[data-role="media-fallback"]');
  const sleeveEl = container.querySelector('[data-role="media-sleeve"]');
  const sleeveImg = container.querySelector('[data-role="media-sleeve-img"]');
  const sleeveFb = container.querySelector('[data-role="media-sleeve-fallback"]');
  const titleEl = container.querySelector('[data-role="media-title"]');
  const artistEl = container.querySelector('[data-role="media-artist"]');
  const albumEl = container.querySelector('[data-role="media-album"]');
  const srcEl = container.querySelector('[data-role="media-src"]');
  const eqEl = container.querySelector('[data-role="media-eq"]');
  const progWrap = container.querySelector('[data-role="media-prog-wrap"]');
  const progFill = container.querySelector('[data-role="media-prog-fill"]');
  const posEl = container.querySelector('[data-role="media-pos"]');
  const durEl = container.querySelector('[data-role="media-dur"]');
  const ctrlEl = container.querySelector('[data-role="media-controls"]');
  const playBtn = container.querySelector('[data-role="media-play-btn"]');

  let lastInfo = null;
  let lastArtUrl = '';
  let localPos = 0;
  let lastTickAt = Date.now();

  const updateProgressUi = () => {
    const d = state.display?.media || {};
    const isVinyl = (d.layout || 'vinyl') === 'vinyl';
    if (isVinyl) {
      const showRing = d.showProgressRing !== false && lastInfo && lastInfo.duration > 0;
      ringSvg.classList.toggle('hidden', !showRing);
      if (showRing) {
        const pct = Math.max(0, Math.min(1, localPos / lastInfo.duration));
        ringFg.style.strokeDashoffset = (RING_CIRC * (1 - pct)).toFixed(2);
      }
    } else {
      const showProg = d.showProgress !== false && lastInfo && lastInfo.duration > 0;
      progWrap.classList.toggle('hidden', !showProg);
      if (showProg) {
        const pct = Math.max(0, Math.min(100, (localPos / lastInfo.duration) * 100));
        progFill.style.width = `${pct.toFixed(1)}%`;
        posEl.textContent = formatMediaTime(localPos);
        durEl.textContent = formatMediaTime(lastInfo.duration);
      }
    }
  };

  const updateMediaScale = () => {
    const rect = cardEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const isVinyl = (state.display?.media?.layout || 'vinyl') === 'vinyl';
    const rawScale = isVinyl
      ? Math.min(rect.width / 256, rect.height / 292)
      : Math.min(rect.width / 320, rect.height / 172);
    const scale = Math.max(0.75, Math.min(2.6, rawScale));
    const textScale = Math.max(0.85, Math.min(1.65, 1 + (scale - 1) * 0.55));
    cardEl.style.setProperty('--media-scale', scale.toFixed(3));
    cardEl.style.setProperty('--media-text-scale', textScale.toFixed(3));
  };

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(updateMediaScale).observe(cardEl);
  }
  window.addEventListener('resize', updateMediaScale);

  const applyView = () => {
    const d = state.display?.media || {};
    const info = lastInfo || { title: 'Aucune lecture', artist: 'Lance Spotify ou YouTube', album: '', source: '', playing: false, position: 0, duration: 0, artworkUrl: '' };
    const isVinyl = (d.layout || 'vinyl') === 'vinyl';
    const isTrans = isWidgetTransparent(state, 'media');
    const spin = d.spinCover !== false;
    const speedDur = d.spinSpeed === 'slow' ? '18s' : d.spinSpeed === 'fast' ? '5.5s' : '10.5s';

    cardEl.classList.toggle('is-vinyl-layout', isVinyl);
    viewVinyl.classList.toggle('hidden', !isVinyl);
    viewPlayer.classList.toggle('hidden', isVinyl);

    const safeArtUrl = safeHttpsUrl(info.artworkUrl);
    const hasArt = Boolean(safeArtUrl);
    if (safeArtUrl !== lastArtUrl) {
      lastArtUrl = safeArtUrl;
      if (hasArt) {
        imgEl.src = lastArtUrl;
        sleeveImg.src = lastArtUrl;
        vImgEl.src = lastArtUrl;
        const cssSafeUrl = lastArtUrl.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]/g, '');
        ambientEl.style.backgroundImage = `url("${cssSafeUrl}")`;
      } else {
        imgEl.removeAttribute('src');
        sleeveImg.removeAttribute('src');
        vImgEl.removeAttribute('src');
        ambientEl.style.backgroundImage = '';
      }
    }
    ambientEl.classList.toggle('hidden', isTrans || d.showAmbientBg === false || !hasArt);

    const showT = d.showTitle !== false;
    const showA = d.showArtist !== false && Boolean(info.artist);
    const showAlb = Boolean(d.showAlbum) && Boolean(info.album);

    if (isVinyl) {
      recordEl.style.setProperty('--vinyl-dur', speedDur);
      recordEl.classList.toggle('is-spinning', spin);
      recordEl.classList.toggle('is-playing', Boolean(info.playing));
      armEl.classList.toggle('hidden', d.showTonearm === false);
      armEl.classList.toggle('is-playing', Boolean(info.playing));

      vImgEl.classList.toggle('hidden', !hasArt);
      vFbEl.classList.toggle('hidden', hasArt);

      vTitleEl.textContent = info.title || 'Aucune lecture';
      vArtistEl.textContent = info.artist || '';
      vAlbumEl.textContent = info.album || '';
      vTitleEl.classList.toggle('hidden', !showT);
      vArtistEl.classList.toggle('hidden', !showA);
      vAlbumEl.classList.toggle('hidden', !showAlb);
      vMetaEl.classList.toggle('hidden', !showT && !showA && !showAlb);

      vCtrlEl.classList.toggle('hidden', d.showControls === false);
      vPlayBtn.textContent = info.playing ? '⏸' : '▶';
    } else {
      const style = d.coverStyle || 'vinyl';
      artSlot.classList.toggle('hidden', style === 'none');
      discEl.classList.toggle('hidden', style === 'sleeve' || style === 'none');
      sleeveEl.classList.toggle('hidden', style !== 'sleeve');
      discEl.style.setProperty('--vinyl-dur', speedDur);
      sleeveEl.style.setProperty('--vinyl-dur', speedDur);
      discEl.classList.toggle('is-square', style === 'square');
      discEl.classList.toggle('is-spinning', style === 'vinyl' && spin);
      discEl.classList.toggle('is-playing', Boolean(info.playing));
      sleeveEl.classList.toggle('is-spinning', style === 'sleeve' && spin);
      sleeveEl.classList.toggle('is-playing', Boolean(info.playing));

      imgEl.classList.toggle('hidden', !hasArt);
      fbEl.classList.toggle('hidden', hasArt);
      sleeveImg.classList.toggle('hidden', !hasArt);
      sleeveFb.classList.toggle('hidden', hasArt);

      titleEl.textContent = info.title || 'Aucune lecture';
      artistEl.textContent = info.artist || '';
      albumEl.textContent = info.album || '';
      titleEl.classList.toggle('hidden', !showT);
      artistEl.classList.toggle('hidden', !showA);
      albumEl.classList.toggle('hidden', !showAlb);

      srcEl.textContent = info.source || 'Média';
      srcEl.classList.toggle('hidden', d.showSource === false || !info.source);

      eqEl.classList.toggle('hidden', d.showEqualizer === false);
      eqEl.classList.toggle('is-playing', Boolean(info.playing));

      ctrlEl.classList.toggle('hidden', d.showControls === false);
      playBtn.textContent = info.playing ? '⏸' : '▶';
    }

    updateProgressUi();
    updateMediaScale();
  };

  const loadMedia = async (force = false) => {
    const info = await api.getMedia(force);
    if (!info) return;
    lastInfo = info;
    localPos = Number(info.position || 0);
    lastTickAt = Date.now();
    applyView();
  };

  let mediaPollTimer = null;
  const scheduleMediaPoll = () => {
    clearTimeout(mediaPollTimer);
    const delay = lastInfo && lastInfo.playing ? 5000 : 12000;
    mediaPollTimer = setTimeout(async () => {
      if (!isPaused()) {
        await loadMedia(false);
      }
      scheduleMediaPoll();
    }, delay);
  };

  loadMedia(true).finally(scheduleMediaPoll);
  liveUpdaters.push(applyView);
  setInterval(() => {
    if (isPaused()) return;
    if (!lastInfo || !lastInfo.playing || !lastInfo.duration) return;
    const now = Date.now();
    localPos = Math.min(lastInfo.duration, localPos + (now - lastTickAt) / 1000);
    lastTickAt = now;
    updateProgressUi();
  }, 1000);

  container.addEventListener(
    'wheel',
    (e) => {
      if (state.locked || !e.ctrlKey) return;
      e.preventDefault();
      const cur = state.widgets?.media;
      if (!cur) return;
      const isVinyl = (state.display?.media?.layout || 'vinyl') === 'vinyl';
      const baseW = isVinyl ? 264 : 328;
      const baseH = isVinyl ? 300 : 178;
      const step = e.deltaY < 0 ? 1.08 : 0.92;
      const nextW = Math.max(Math.round(baseW * 0.8), Math.min(Math.round(baseW * 2.2), Math.round((cur.width || baseW) * step)));
      const nextH = Math.round(nextW * (baseH / baseW));
      api.updateConfig({ widgets: { media: { width: nextW, height: nextH } } });
    },
    { passive: false }
  );

  container.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'media-play') {
      await api.controlMedia('play-pause');
      setTimeout(() => loadMedia(true), 420);
    } else if (act === 'media-next') {
      await api.controlMedia('next');
      setTimeout(() => loadMedia(true), 520);
    } else if (act === 'media-prev') {
      await api.controlMedia('prev');
      setTimeout(() => loadMedia(true), 520);
    } else if (act === 'media-refresh') {
      loadMedia(true);
    } else if (act === 'close') {
      api.hideWidget('media');
    }
  });
}

/* ================= COUNTDOWN / DEADLINES WIDGET ================= */
function mountCountdownWidget(container) {
  container.innerHTML = `
    <div class="widget-frame">
      <section class="widget-card" data-widget="countdown">
        ${editBannerHtml()}
        <div class="widget-header">
          <div class="widget-title"><span class="status-dot"></span>Deadlines & Compteur</div>
          <div class="widget-actions">
            <button class="icon-btn" data-action="toggle-add-cd" title="Ajouter une date">${ICONS.plus}</button>
            ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
          </div>
        </div>
        <form class="inline-form hidden" data-role="cd-form">
          <input class="text-input" data-role="cd-label" type="text" placeholder="Ex: Soutenance EPITA" />
          <input class="text-input" data-role="cd-date" type="date" style="max-width:128px;" />
          <button class="pill-btn" type="submit">OK</button>
        </form>
        <div class="cd-list" data-role="cd-list"></div>
      </section>
    </div>
  `;

  bindCommonEditActions(container);
  const listEl = container.querySelector('[data-role="cd-list"]');
  const form = container.querySelector('[data-role="cd-form"]');
  const labelIn = form.querySelector('[data-role="cd-label"]');
  const dateIn = form.querySelector('[data-role="cd-date"]');

  const formatDiff = (iso) => {
    const target = new Date(`${iso}T23:59:59`);
    if (Number.isNaN(target.getTime())) return { badge: 'Date ?', urgent: false };
    const now = new Date();
    const diffMs = target - now;
    const days = Math.ceil(diffMs / 86400000);
    if (days < 0) return { badge: `J+${Math.abs(days)}`, urgent: false, past: true };
    if (days === 0) return { badge: "Auj. !", urgent: true };
    if (days <= 3) return { badge: `J-${days}`, urgent: true };
    return { badge: `J-${days}`, urgent: false };
  };

  const renderList = () => {
    const items = state.countdowns || [];
    if (!items.length) {
      listEl.innerHTML = `<div class="empty-state">Clique sur + pour ajouter une deadline.</div>`;
      return;
    }
    listEl.innerHTML = items
      .map((c) => {
        const d = formatDiff(c.date);
        const col = safeHexColor(c.color, '#33ccff');
        return `
          <div class="cd-row ${d.urgent ? 'urgent' : ''} ${d.past ? 'past' : ''}">
            <span class="cd-dot" style="background:${escapeHtml(col)}"></span>
            <div class="cd-meta">
              <div class="cd-label">${escapeHtml(c.label)}</div>
              <div class="cd-date">${escapeHtml(c.date)}</div>
            </div>
            <span class="cd-badge">${d.badge}</span>
            <button class="icon-btn danger" data-del-cd="${escapeHtml(c.id)}" title="Supprimer">${ICONS.close}</button>
          </div>`;
      })
      .join('');
  };

  renderList();
  setInterval(() => {
    if (isPaused()) return;
    renderList();
  }, 60 * 1000);
  liveUpdaters.push(renderList);

  container.addEventListener('click', async (e) => {
    const del = e.target.closest('[data-del-cd]');
    if (del) {
      const id = del.dataset.delCd;
      state = await api.updateConfig({ countdowns: (state.countdowns || []).filter((x) => x.id !== id) });
      renderList();
      return;
    }
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'toggle-add-cd') {
      form.classList.toggle('hidden');
      if (!form.classList.contains('hidden')) {
        api.setInputFocus(true);
        setTimeout(() => labelIn.focus(), 20);
      } else {
        api.setInputFocus(false);
      }
    } else if (btn.dataset.action === 'close') {
      api.hideWidget('countdown');
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const label = labelIn.value.trim();
    const date = dateIn.value;
    if (!label || !date) return;
    const palette = ['#33ccff', '#cba6f7', '#00ff99', '#ff2e97', '#f9e2af'];
    const color = palette[(state.countdowns || []).length % palette.length];
    const next = [...(state.countdowns || []), { id: `cd-${Date.now()}`, label, date, color }];
    labelIn.value = '';
    dateIn.value = '';
    form.classList.add('hidden');
    api.setInputFocus(false);
    state = await api.updateConfig({ countdowns: next });
    renderList();
  });
}

/* ================= ANTIGRAVITY AGENTS LIVE WIDGET ================= */
function mountAgentsWidget(container) {
  container.innerHTML = `
    <div class="widget-frame">
      <section class="widget-card agents-card" data-widget="agents">
        ${editBannerHtml()}
        <div class="widget-header">
          <div class="widget-title">
            <span class="agent-beacon" data-role="beacon"></span>
            <span>Agents IA Live</span>
            <span class="agent-hdr-pills" data-role="hdr-pills"></span>
          </div>
          <div class="widget-actions">
            <button class="icon-btn" data-action="open-settings" title="Paramètres Agents dans Hypr Studio">${ICONS.settings}</button>
            <button class="icon-btn" data-action="refresh" title="Actualiser">${ICONS.refresh}</button>
            ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
          </div>
        </div>
        <div class="agents-filter-bar" data-role="filter-bar">
          <button class="ag-fbtn" data-ag-filter="running_only">Actifs</button>
          <button class="ag-fbtn" data-ag-filter="active_recent">Récents</button>
          <button class="ag-fbtn" data-ag-filter="all">Tous</button>
        </div>
        <div class="widget-body agents-list" data-role="list">
          <div class="empty-state">Analyse des agents en cours…</div>
        </div>
      </section>
    </div>
  `;

  bindCommonEditActions(container);
  const beaconEl = container.querySelector('[data-role="beacon"]');
  const hdrPillsEl = container.querySelector('[data-role="hdr-pills"]');
  const listEl = container.querySelector('[data-role="list"]');
  const filterBtns = [...container.querySelectorAll('[data-ag-filter]')];
  const expandedAgents = new Set();
  const expandedSubs = new Set();
  let lastSnap = null;
  let lastRenderSig = '';
  let pollTimer = null;
  let currentIntervalMs = 3000;
  let busy = false;

  const STATUS_LABELS = {
    running: 'En cours',
    cancelling: 'Annulation',
    waiting: 'En attente',
    error: 'Erreur',
    idle: 'Inactif'
  };

  const fmtTokens = (n) => {
    const v = Number(n) || 0;
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M tok`;
    if (v >= 1_000) return `${(v / 1_000).toFixed(1)}k tok`;
    return `${v} tok`;
  };

  const fmtAgo = (sec) => {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    if (s < 5) return "à l'instant";
    if (s < 60) return `il y a ${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `il y a ${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `il y a ${h}h`;
    return `il y a ${Math.floor(h / 24)}j`;
  };

  const fmtClock = (ts) => {
    if (!ts) return '';
    try {
      return new Date(ts * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return '';
    }
  };

  const getOpts = () => ({
    showStatusBadge: true,
    showFocus: true,
    showSteps: true,
    showSubagents: true,
    showActivityLog: true,
    showThinking: true,
    showModel: true,
    showTokens: true,
    showTimer: true,
    compact: false,
    filterMode: 'active_recent',
    recentHours: 24,
    maxAgents: 10,
    activityLogLimit: 6,
    sortBy: 'status_recent',
    refreshSec: 3,
    ...(state.display?.agents || {})
  });

  const syncFilterButtons = () => {
    const opts = getOpts();
    for (const btn of filterBtns) {
      btn.classList.toggle('active', btn.dataset.agFilter === opts.filterMode);
    }
  };

  const computeRenderSignature = (snap, opts) => {
    const sum = snap.summary || {};
    const agentsSig = (snap.agents || []).map((a) => {
      const subsSig = (a.subagents || [])
        .map((s) => `${s.id}:${s.status}:${s.focus || s.currentAction || ''}`)
        .join(',');
      const evSig = expandedAgents.has(a.id)
        ? (a.recentEvents || []).map((ev) => `${ev.ts}:${ev.label}:${ev.status}`).join(',')
        : '';
      return [
        a.id,
        a.status,
        a.title,
        a.focus,
        a.currentAction,
        a.stepsDone,
        a.stepsTotal,
        a.activeStepTitle,
        a.model,
        a.tokens?.total || 0,
        opts.showTimer ? fmtAgo(a.idleSeconds) : '',
        expandedAgents.has(a.id) ? 1 : 0,
        expandedSubs.has(a.id) ? 1 : 0,
        subsSig,
        evSig
      ].join('|');
    }).join('||');
    return `${sum.running}:${sum.waiting}:${sum.total}|${opts.filterMode}:${opts.compact}:${opts.showStatusBadge}:${opts.showFocus}:${opts.showSteps}:${opts.showSubagents}:${opts.showActivityLog}:${opts.showModel}:${opts.showTokens}:${opts.showTimer}|${agentsSig}`;
  };

  const renderSnapshot = (snap) => {
    if (!snap) return;
    lastSnap = snap;
    const opts = getOpts();
    const sig = computeRenderSignature(snap, opts);
    if (sig === lastRenderSig) return;
    lastRenderSig = sig;
    const sum = snap.summary || {};

    beaconEl.className = 'agent-beacon' + (sum.running > 0 ? ' is-running' : sum.waiting > 0 ? ' is-waiting' : '');
    const pills = [];
    if (sum.running > 0) pills.push(`<span class="ag-pill running">${sum.running} actif${sum.running > 1 ? 's' : ''}</span>`);
    if (sum.waiting > 0) pills.push(`<span class="ag-pill waiting">${sum.waiting} attente</span>`);
    if (!pills.length) pills.push(`<span class="ag-pill idle">${sum.total || 0}</span>`);
    hdrPillsEl.innerHTML = pills.join('');

    const agents = snap.agents || [];
    if (!agents.length) {
      const msg = opts.filterMode === 'running_only'
        ? 'Aucun agent actif pour le moment.'
        : 'Aucun agent dans ce filtre.';
      listEl.innerHTML = `<div class="empty-state">${escapeHtml(msg)}</div>`;
      return;
    }

    const html = agents.map((a) => {
      const isExp = expandedAgents.has(a.id);
      const badge = opts.showStatusBadge
        ? `<span class="ag-badge ${escapeHtml(a.status)}">${escapeHtml(STATUS_LABELS[a.status] || a.status)}</span>`
        : '';

      let focusHtml = '';
      if (opts.showFocus) {
        const primary = a.status === 'running' && a.focus ? a.focus : (a.currentAction || a.focus || 'En veille');
        const extra = a.status === 'running' && a.focus && a.currentAction && a.currentAction !== a.focus ? ` · ${a.currentAction}` : '';
        focusHtml = `<div class="ag-focus"><strong>${escapeHtml(primary)}</strong>${escapeHtml(extra)}</div>`;
      }

      let stepsHtml = '';
      if (opts.showSteps && a.steps && a.steps.length) {
        const pct = Math.round((a.stepsDone / Math.max(1, a.stepsTotal)) * 100);
        const items = opts.compact
          ? ''
          : `<div class="ag-steps-list">${a.steps.map((st) => {
              const mark = st.status === 'done' ? '✓' : st.status === 'in_progress' ? '●' : st.status === 'failed' ? '✕' : '○';
              return `<div class="ag-step ${escapeHtml(st.status)}"><span>${mark}</span><span>${escapeHtml(st.title)}</span></div>`;
            }).join('')}</div>`;
        stepsHtml = `
          <div class="ag-steps">
            <div class="ag-steps-meta"><span>Étapes ${a.stepsDone}/${a.stepsTotal}</span><span>${pct}%</span></div>
            <div class="ag-bar"><div class="ag-bar-fill" style="width:${pct}%"></div></div>
            ${items}
          </div>`;
      }

      const chips = [];
      if (opts.showModel && a.model) chips.push(`<span class="ag-chip model">${escapeHtml(a.model)}</span>`);
      if (opts.showTokens && a.tokens?.total > 0) chips.push(`<span class="ag-chip">${fmtTokens(a.tokens.total)}</span>`);
      if (opts.showTimer) chips.push(`<span class="ag-chip">${fmtAgo(a.idleSeconds)}</span>`);
      if (opts.showSubagents && a.subagents?.length) {
        chips.push(`<span class="ag-chip">${a.subagents.length} sous-agent${a.subagents.length > 1 ? 's' : ''}</span>`);
      }
      if (opts.showActivityLog) {
        chips.push(`<span class="ag-chip ag-chip-btn" data-ag-toggle="${escapeHtml(a.id)}">${isExp ? 'Masquer' : 'Journal'}</span>`);
      }
      const metaHtml = chips.length ? `<div class="ag-meta">${chips.join('')}</div>` : '';

      let subsHtml = '';
      if (opts.showSubagents && a.subagents?.length) {
        const showAll = expandedSubs.has(a.id);
        const activeSubs = a.subagents.filter((s) => s.status !== 'idle');
        const idleSubs = a.subagents.filter((s) => s.status === 'idle');
        const vis = showAll ? a.subagents : [...activeSubs, ...idleSubs.slice(0, 2)];
        const hidden = a.subagents.length - vis.length;
        const cards = vis.map((s) => `
          <div class="ag-sub status-${escapeHtml(s.status)}">
            <div class="ag-sub-top">
              <span class="ag-dot ${escapeHtml(s.status)}"></span>
              <span class="ag-sub-title" title="${escapeHtml(s.title)}">${escapeHtml(s.title)}</span>
              ${s.subagentType ? `<span class="ag-sub-type">${escapeHtml(s.subagentType)}</span>` : ''}
            </div>
            ${opts.showFocus ? `<div class="ag-sub-act">${escapeHtml(s.focus || s.currentAction || 'En veille')}</div>` : ''}
          </div>
        `).join('');
        const more = hidden > 0
          ? `<button class="ag-more-btn" data-ag-subs="${escapeHtml(a.id)}">+ ${hidden} autre${hidden > 1 ? 's' : ''} sous-agent${hidden > 1 ? 's' : ''}</button>`
          : (showAll && a.subagents.length > 2 ? `<button class="ag-more-btn" data-ag-subs="${escapeHtml(a.id)}">Réduire</button>` : '');
        subsHtml = `<div class="ag-sub-list">${cards}${more}</div>`;
      }

      let logHtml = '';
      if (opts.showActivityLog && isExp) {
        const evs = (a.recentEvents || []).map((ev) => `
          <div class="ag-ev kind-${escapeHtml(ev.kind)}">
            <div class="ag-ev-top">
              <span class="ag-ev-lbl">${escapeHtml(ev.label)}</span>
              <span class="ag-ev-tm">${fmtClock(ev.ts)}</span>
            </div>
            ${ev.detail ? `<div class="ag-ev-det">${escapeHtml(ev.detail)}</div>` : ''}
          </div>
        `).join('');
        logHtml = `
          <div class="ag-log">
            <div class="ag-log-head">
              <span>Journal en direct</span>
              ${api.mode === 'electron' ? `<button class="ag-more-btn" data-ag-folder="${escapeHtml(a.id)}">Dossier ↗</button>` : ''}
            </div>
            <div class="ag-log-list">${evs || '<div class="ag-ev-det">Aucune action.</div>'}</div>
          </div>`;
      }

      return `
        <article class="ag-card status-${escapeHtml(a.status)} ${opts.compact ? 'is-compact' : ''} ${isExp ? 'is-expanded' : ''}">
          <div class="ag-card-top" data-ag-toggle="${escapeHtml(a.id)}">
            <div class="ag-title-wrap">
              <span class="ag-dot ${escapeHtml(a.status)}"></span>
              <span class="ag-title" title="${escapeHtml(a.title)}">${escapeHtml(a.title)}</span>
            </div>
            ${badge}
          </div>
          ${focusHtml}
          ${stepsHtml}
          ${metaHtml}
          ${subsHtml}
          ${logHtml}
        </article>`;
    }).join('');

    const prevScroll = listEl.scrollTop;
    listEl.innerHTML = html;
    listEl.scrollTop = prevScroll;
  };

  const poll = async () => {
    if (busy || typeof api.getAgents !== 'function') return;
    busy = true;
    try {
      const snap = await api.getAgents(getOpts());
      if (snap) renderSnapshot(snap);
    } catch {}
    finally { busy = false; }
  };

  const schedulePolling = () => {
    const ms = Math.max(500, Math.min(10000, Number(getOpts().refreshSec || 3) * 1000));
    if (pollTimer && ms === currentIntervalMs) return;
    if (pollTimer) clearInterval(pollTimer);
    currentIntervalMs = ms;
    pollTimer = setInterval(() => {
      if (isPaused()) return;
      poll();
    }, ms);
  };

  syncFilterButtons();
  poll();
  schedulePolling();
  liveUpdaters.push(() => {
    syncFilterButtons();
    schedulePolling();
    poll();
  });

  container.addEventListener('click', async (e) => {
    const fBtn = e.target.closest('[data-ag-filter]');
    if (fBtn) {
      state = await api.updateConfig({ display: { agents: { filterMode: fBtn.dataset.agFilter } } });
      syncFilterButtons();
      poll();
      return;
    }
    const folderBtn = e.target.closest('[data-ag-folder]');
    if (folderBtn && typeof api.openAgentFolder === 'function') {
      e.stopPropagation();
      api.openAgentFolder(folderBtn.dataset.agFolder);
      return;
    }
    const subBtn = e.target.closest('[data-ag-subs]');
    if (subBtn) {
      e.stopPropagation();
      const id = subBtn.dataset.agSubs;
      if (expandedSubs.has(id)) expandedSubs.delete(id);
      else expandedSubs.add(id);
      if (lastSnap) renderSnapshot(lastSnap);
      return;
    }
    const tog = e.target.closest('[data-ag-toggle]');
    if (tog && getOpts().showActivityLog) {
      const id = tog.dataset.agToggle;
      if (expandedAgents.has(id)) expandedAgents.delete(id);
      else expandedAgents.add(id);
      if (lastSnap) renderSnapshot(lastSnap);
      return;
    }
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'refresh') poll();
    else if (act === 'open-settings') api.openStudio('display:agents');
    else if (act === 'close') api.hideWidget('agents');
  });
}

/* ================= WEEKLY ANTIGRAVITY RECAP WIDGET ================= */
function mountRecapWidget(container) {
  container.innerHTML = `
    <div class="widget-frame">
      <section class="widget-card recap-card is-loading" data-widget="recap">
        ${editBannerHtml()}
        <div class="widget-header">
          <div class="widget-title">
            <span class="recap-beacon" data-role="beacon"></span>
            <span>Rapport Hebdo</span>
            <span class="recap-status-badge" data-role="badge">…</span>
          </div>
          <div class="widget-actions">
            <button class="icon-btn" data-action="open-folder" title="Ouvrir le dossier Antigravity-Recaps">📁</button>
            <button class="icon-btn" data-action="open-settings" title="Réglages dans Hypr Studio">${ICONS.settings}</button>
            ${api.mode === 'electron' ? `<button class="icon-btn danger edit-only-btn" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
          </div>
        </div>
        <div class="widget-body recap-body" data-role="body">
          <div class="empty-state">Recherche du dernier rapport…</div>
        </div>
      </section>
    </div>
  `;

  bindCommonEditActions(container);

  const cardEl = container.querySelector('.recap-card');
  const beaconEl = container.querySelector('[data-role="beacon"]');
  const badgeEl = container.querySelector('[data-role="badge"]');
  const bodyEl = container.querySelector('[data-role="body"]');

  let lastSnap = null;
  let busy = false;
  let justOpenedTimer = null;

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const getOpts = () => ({
    openedEffect: 'calm',
    showExcerpt: true,
    showOpenedTime: true,
    showArchiveCount: true,
    compact: false,
    ...(state.display?.recap || {})
  });

  const formatOpenedWhen = (ms) => {
    if (!ms) return 'Déjà ouvert';
    const d = new Date(ms);
    const now = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (sameDay) return `Ouvert à ${hh}:${mm}`;
    const months = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    return `Ouvert le ${d.getDate()} ${months[d.getMonth()]}`;
  };

  const renderSnapshot = (snap) => {
    lastSnap = snap;
    const opts = getOpts();
    const latest = snap?.latest || null;
    const effect = ['calm', 'stamp', 'dim'].includes(opts.openedEffect) ? opts.openedEffect : 'calm';

    cardEl.classList.remove('is-loading', 'is-unread', 'is-opened', 'is-empty', 'is-compact', 'effect-calm', 'effect-stamp', 'effect-dim');
    cardEl.classList.add(`effect-${effect}`);
    if (opts.compact) cardEl.classList.add('is-compact');

    if (!latest) {
      cardEl.classList.add('is-empty');
      beaconEl.className = 'recap-beacon';
      badgeEl.className = 'recap-status-badge is-empty';
      badgeEl.textContent = 'En attente';
      bodyEl.innerHTML = `
        <div class="recap-empty-box">
          <div class="recap-empty-title">Aucun rapport généré</div>
          <div class="recap-empty-sub">Le prochain bilan automatique apparaîtra ici chaque dimanche à 09:00.</div>
          <button class="recap-cta is-secondary" data-action="open-folder">Ouvrir le dossier ↗</button>
        </div>
      `;
      return;
    }

    const isOpened = Boolean(latest.opened);
    cardEl.classList.add(isOpened ? 'is-opened' : 'is-unread');
    beaconEl.className = `recap-beacon ${isOpened ? 'is-opened' : 'is-unread'}`;
    badgeEl.className = `recap-status-badge ${isOpened ? 'is-opened' : 'is-unread'}`;
    badgeEl.textContent = isOpened ? '✓ Lu' : 'Nouveau';

    const docIcon = isOpened
      ? `<svg class="recap-doc-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
           <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
           <polyline points="14 2 14 8 20 8"/>
           <polyline points="9 15 11.2 17.2 15.5 12.8"/>
         </svg>`
      : `<svg class="recap-doc-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
           <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
           <polyline points="14 2 14 8 20 8"/>
           <line x1="8.5" y1="13" x2="15.5" y2="13"/>
           <line x1="8.5" y1="17" x2="13" y2="17"/>
         </svg>`;

    const metaParts = [];
    if (latest.sectionsCount) metaParts.push(`${latest.sectionsCount} sections`);
    if (latest.sizeKb) metaParts.push(`${latest.sizeKb} Ko`);
    if (opts.showArchiveCount && snap.totalCount > 1) {
      metaParts.push(`${snap.totalCount} rapports`);
    }

    const subtitle = latest.period || `Semaine du ${latest.dateLabel}`;
    const openedFoot = isOpened && opts.showOpenedTime
      ? `<span class="recap-opened-meta"><span class="recap-check-ico">✓</span>${esc(formatOpenedWhen(latest.openedAt))}</span>`
      : `<span class="recap-unread-hint">Prêt à consulter</span>`;

    bodyEl.innerHTML = `
      <div class="recap-hero ${isOpened ? 'is-opened' : 'is-unread'}" data-action="open-latest" role="button" tabindex="0" title="Cliquer pour ouvrir ${esc(latest.fileName)}">
        ${isOpened && effect === 'stamp' ? `<div class="recap-stamp" aria-hidden="true">✓ LU</div>` : ''}
        <div class="recap-hero-top">
          <div class="recap-doc-emblem ${isOpened ? 'is-opened' : 'is-unread'}">
            ${docIcon}
          </div>
          <div class="recap-meta-col">
            <div class="recap-date-row">
              <span class="recap-date-main">${esc(latest.dateLabel)}</span>
              ${metaParts.length ? `<span class="recap-meta-chips">${esc(metaParts.join(' · '))}</span>` : ''}
            </div>
            <div class="recap-period" title="${esc(subtitle)}">${esc(subtitle)}</div>
          </div>
        </div>
        ${opts.showExcerpt && !opts.compact && latest.excerpt ? `<div class="recap-excerpt">${esc(latest.excerpt)}</div>` : ''}
        <div class="recap-footer">
          ${openedFoot}
          <span class="recap-cta ${isOpened ? 'is-opened' : 'is-unread'}">
            ${isOpened ? 'Relire ↻' : 'Ouvrir ↗'}
          </span>
        </div>
      </div>
    `;
  };

  const poll = async () => {
    if (busy || typeof api.getRecaps !== 'function') return;
    busy = true;
    try {
      const snap = await api.getRecaps();
      if (snap) renderSnapshot(snap);
    } catch {}
    finally { busy = false; }
  };

  const triggerOpen = async () => {
    if (!lastSnap?.latest || typeof api.openRecap !== 'function') return;
    const wasUnread = !lastSnap.latest.opened;
    const res = await api.openRecap(lastSnap.latest.fileName);
    if (res && res.snapshot) {
      renderSnapshot(res.snapshot);
      if (wasUnread && res.ok) {
        cardEl.classList.remove('just-opened');
        void cardEl.offsetWidth;
        cardEl.classList.add('just-opened');
        clearTimeout(justOpenedTimer);
        justOpenedTimer = setTimeout(() => cardEl.classList.remove('just-opened'), 950);
      }
    }
  };

  poll();
  setInterval(() => {
    if (isPaused()) return;
    poll();
  }, 15000);
  liveUpdaters.push(() => {
    if (lastSnap) renderSnapshot(lastSnap);
    poll();
  });

  container.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'open-latest') {
      if (!state.locked) return;
      await triggerOpen();
    } else if (act === 'open-folder') {
      e.stopPropagation();
      if (typeof api.openRecapsFolder === 'function') api.openRecapsFolder();
    } else if (act === 'toggle-read') {
      e.stopPropagation();
      if (lastSnap?.latest && typeof api.toggleRecapRead === 'function') {
        const res = await api.toggleRecapRead(lastSnap.latest.fileName, !lastSnap.latest.opened);
        if (res && res.snapshot) renderSnapshot(res.snapshot);
      }
    } else if (act === 'open-settings') {
      e.stopPropagation();
      api.openStudio('display:recap');
    } else if (act === 'close') {
      e.stopPropagation();
      api.hideWidget('recap');
    }
  });

  container.addEventListener('keydown', async (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-action="open-latest"]')) {
      e.preventDefault();
      if (state.locked) await triggerOpen();
    }
  });
}

/* ================= SINGLE DECORATIVE STICKER WINDOW ================= */
function mountSingleSticker(container, stickerId) {
  document.body.classList.add('sticker-mode');
  let lastVisualSig = '';
  let wheelTimer = null;
  let hudTimer = null;

  const normalizeAngle = (deg) => {
    let n = Math.round(Number(deg) || 0) % 360;
    if (n > 180) n -= 360;
    if (n < -180) n += 360;
    return Object.is(n, -0) ? 0 : n;
  };

  const renderSticker = () => {
    const stk = (state.stickers || []).find((s) => s.id === stickerId);
    if (!stk) {
      container.innerHTML = '';
      lastVisualSig = '';
      return;
    }
    const rot = normalizeAngle(stk.rotation || 0);
    const sig = JSON.stringify([stk.kind, stk.value, stk.srcUrl, stk.anim, stk.finish, stk.color, stk.color2, stk.glow, stk.speed, stk.cropShape, stk.reactive, stk.sharpness, stk.pixelated, (stk.width || 0) >= 220]);
    const existingStage = container.querySelector('.sticker-stage');

    if (existingStage && sig === lastVisualSig) {
      const rawOp = Number(stk.opacity ?? 0.96);
      const safeOp = Number.isFinite(rawOp) ? Math.max(0, Math.min(1, rawOp)) : 0.96;
      existingStage.style.opacity = String(safeOp);
      existingStage.style.transform = `rotate(${rot}deg)${stk.flipX ? ' scaleX(-1)' : ''}${stk.flipY ? ' scaleY(-1)' : ''}`;
      const badge = container.querySelector('[data-role="stk-rot-hud"]');
      if (badge) badge.textContent = `${rot > 0 ? '+' : ''}${rot}°`;
      return;
    }

    lastVisualSig = sig;
    container.innerHTML = `
      <div class="sticker-wrapper">
        <div class="sticker-edit-chip">
          <button class="stk-rot-hud" data-role="stk-rot-hud" data-action="reset-stk-rot" title="Molette = pivoter (Shift = ±15°) · Clic = 0°">${rot > 0 ? '+' : ''}${rot}°</button>
          <button class="edit-done-btn" data-action="finish-edit" title="Verrouiller">✓</button>
          <button class="peek-close-btn" data-action="del-sticker" title="Supprimer">×</button>
        </div>
        ${window.renderStickerVisual(stk)}
        <div class="resize-grip" data-role="resize-grip" title="Redimensionner"></div>
      </div>
    `;
  };

  renderSticker();
  liveUpdaters.push(renderSticker);
  bindCommonEditActions(container);

  container.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="del-sticker"]')) {
      api.deleteSticker(stickerId);
    } else if (e.target.closest('[data-action="reset-stk-rot"]')) {
      const stk = (state.stickers || []).find((s) => s.id === stickerId);
      if (stk) {
        stk.rotation = 0;
        renderSticker();
        api.updateSticker(stickerId, { rotation: 0 });
      }
    }
  });

  // Direct desktop mouse-wheel rotation (plain / Shift) AND resize (Ctrl + wheel) while in Edit Mode (!state.locked)
  container.addEventListener(
    'wheel',
    (e) => {
      if (state.locked) return;
      e.preventDefault();
      const stk = (state.stickers || []).find((s) => s.id === stickerId);
      if (!stk) return;
      const badge = container.querySelector('[data-role="stk-rot-hud"]');
      if (e.ctrlKey) {
        const delta = e.deltaY < 0 ? 20 : -20;
        const nextSz = Math.max(60, Math.min(600, Math.round((stk.width || 152) + delta)));
        stk.width = nextSz;
        stk.height = nextSz;
        if (badge) {
          badge.textContent = `${nextSz} px`;
          badge.classList.add('is-active');
          clearTimeout(hudTimer);
          hudTimer = setTimeout(() => badge.classList.remove('is-active'), 750);
        }
        api.updateSticker(stickerId, { size: nextSz, _live: true });
        clearTimeout(wheelTimer);
        wheelTimer = setTimeout(() => {
          api.updateSticker(stickerId, { size: stk.width });
        }, 220);
        return;
      }
      const step = e.shiftKey ? 15 : 5;
      const dir = e.deltaY > 0 ? 1 : -1;
      const nextRot = normalizeAngle((stk.rotation || 0) + dir * step);
      stk.rotation = nextRot;
      renderSticker();
      if (badge) {
        badge.classList.add('is-active');
        clearTimeout(hudTimer);
        hudTimer = setTimeout(() => badge.classList.remove('is-active'), 650);
      }
      api.updateSticker(stickerId, { rotation: nextRot, _live: true });
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        api.updateSticker(stickerId, { rotation: stk.rotation });
      }, 220);
    },
    { passive: false }
  );
}

/* ================= BOOTSTRAP ================= */
async function init() {
  state = await api.getConfig();
  applyGlobalTheme(state);

  if (isStudio) {
    if (!window.mountStudioApp) await loadScript('./studio.js');
    if (window.mountStudioApp) {
      window.mountStudioApp(root, api, state, initialTab);
      return;
    }
  }

  if (isRecapReader) {
    if (!window.mountRecapReader) await loadScript('./recap-reader.js');
    if (window.mountRecapReader) {
      window.mountRecapReader(root, api, state, initialFile);
      return;
    }
  }

  api.onConfigUpdated((newCfg) => {
    state = newCfg;
    applyGlobalTheme(state);
    for (const fn of liveUpdaters) fn();
  });

  if (singleSticker) {
    mountSingleSticker(root, singleSticker);
    return;
  }

  const mountMap = {
    clock: mountClockWidget,
    stocks: mountStocksWidget,
    system: mountSystemWidget,
    notes: mountNotesWidget,
    pomodoro: mountPomodoroWidget,
    launcher: mountLauncherWidget,
    quote: mountQuoteWidget,
    media: mountMediaWidget,
    countdown: mountCountdownWidget,
    agents: mountAgentsWidget,
    recap: mountRecapWidget
  };

  if (singleWidget && mountMap[singleWidget]) {
    document.body.classList.add('single-mode');
    mountMap[singleWidget](root);
    applyTransparentClasses(state);
    return;
  }

  // Universal Web Dashboard Mode
  document.body.classList.add('dashboard-mode');
  const registryIds = (window.WIDGET_REGISTRY || Object.keys(mountMap).map((id) => ({ id }))).map((w) => w.id);
  root.innerHTML = `
    <header class="web-topbar">
      <div class="web-brand">
        <img src="./assets/icon.svg" alt="icon" />
        <span>Hypr / Adwaita Desktop Widgets</span>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="pill-btn" id="open-studio">🎨 Studio & Stickers</button>
        <button class="pill-btn" id="theme-toggle">${state.theme === 'dark' ? '☀️ Clair' : '🌙 Sombre'}</button>
      </div>
    </header>
    <div class="dashboard-grid">
      ${registryIds.map((id) => `<div id="slot-${id}"></div>`).join('')}
    </div>
  `;

  for (const id of registryIds) {
    const slot = document.getElementById(`slot-${id}`);
    if (slot && mountMap[id]) mountMap[id](slot);
  }
  applyTransparentClasses(state);

  document.getElementById('open-studio').addEventListener('click', () => api.openStudio('style'));
  const toggleBtn = document.getElementById('theme-toggle');
  toggleBtn.addEventListener('click', async () => {
    const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
    state = await api.updateConfig({ theme: nextTheme });
    applyGlobalTheme(state);
    toggleBtn.textContent = nextTheme === 'dark' ? '☀️ Clair' : '🌙 Sombre';
  });
}

init();
