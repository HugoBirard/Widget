// Pro Master-Detail Studio Customizer (Styles, Master-Detail Widgets, 360° Sticker Studio & Settings)
window.mountStudioApp = function (root, api, initialState, initialTab = 'style') {
  document.title = 'Hypr Studio — Visuel · Widgets · Stickers';
  let state = initialState;
  const openDirectCatalog = initialTab === 'catalog';
  const [rawTab, rawSubWidget] = String(initialTab || 'style').split(':');
  let activeTab = openDirectCatalog ? 'stickers' : (rawTab || 'style');

  // Widgets tab Master-Detail state (prefer explicit sub-widget or first enabled widget)
  const firstEnabledWidget = () =>
    (rawSubWidget && (window.WIDGET_REGISTRY || []).some((w) => w.id === rawSubWidget) ? rawSubWidget : null) ||
    (window.WIDGET_REGISTRY || []).find((w) => state.widgets?.[w.id]?.enabled)?.id ||
    window.WIDGET_REGISTRY?.[0]?.id ||
    'clock';
  let selectedWidgetId = firstEnabledWidget();

  // Stickers tab Master-Detail state (prefer first enabled sticker on open)
  let stickerView = openDirectCatalog ? 'create' : ((state.stickers && state.stickers.length) ? 'inspect' : 'create'); // 'inspect' | 'create'
  let selectedStickerId =
    (state.stickers || []).find((s) => s.enabled !== false)?.id ||
    state.stickers?.[0]?.id ||
    null;
  let creatorMode = (state.stickerCatalogMeta?.total > 0) ? 'catalog' : ((state.stickerLibrary && state.stickerLibrary.length) ? 'library' : 'builtin'); // 'catalog' | 'library' | 'builtin' | 'image' | 'text'
  let activeCategory = 'Tous';
  let libSearch = '';
  let catUniverse = 'popular'; // 'popular' | 'anime' | 'gaming' | 'moods' | 'aesthetic' | 'favorites'
  let catActiveChip = '';
  let catQuery = { q: '', style: 'all', license: 'all', animFilter: 'all', mode: '', page: 1 };
  let catData = null;
  let catLoading = false;
  let catReqSeq = 0;
  let catSearchTimer = null;
  let catRecentTimer = null;
  let mediaScaleTimer = null;
  const catItemsById = new Map();

  const fmtCompact = (n) => {
    const num = Number(n || 0);
    if (num >= 1000000) return `${(Math.floor(num / 100000) / 10).toFixed(1).replace('.', ',')}M+`;
    return num.toLocaleString('fr-FR');
  };

  function getFavoriteCatalog() {
    return Array.isArray(state.favoriteCatalog) ? state.favoriteCatalog : [];
  }

  function isFavSticker(id) {
    return getFavoriteCatalog().some((f) => f && f.id === id);
  }

  function recordRecentSearch(rawTerm) {
    const term = String(rawTerm || '').trim();
    if (term.length < 2) return;
    const prev = Array.isArray(state.recentStickerSearches) ? state.recentStickerSearches : [];
    const next = [term, ...prev.filter((t) => t.toLowerCase() !== term.toLowerCase())].slice(0, 6);
    if (next.join('|') === prev.join('|')) return;
    state.recentStickerSearches = next;
    api.updateConfig({ recentStickerSearches: next });
  }

  function updateCatalogDom(keepScroll = false) {
    if (activeTab === 'stickers' && stickerView === 'create' && creatorMode === 'catalog') {
      const box = document.getElementById('cat-results-box');
      if (box) {
        box.innerHTML = renderCatalogResultsHtml();
        if (!keepScroll) {
          const sc = root.querySelector('.stk-controls-scroll');
          if (sc) sc.scrollTop = 0;
        }
        return;
      }
      render();
    }
  }

  async function refreshCatalog(keepScroll = false) {
    if (catUniverse === 'favorites') {
      updateCatalogDom(keepScroll);
      return;
    }
    if (typeof api.queryStickerCatalog !== 'function') return;
    const seq = ++catReqSeq;
    catLoading = true;
    const statusEl = document.getElementById('cat-status-line');
    if (statusEl) {
      statusEl.innerHTML = `<span class="cat-loading-dot"></span> Recherche en cours dans la base 1,7M+…`;
    }
    const res = await api.queryStickerCatalog({
      q: catQuery.q,
      style: catQuery.style,
      license: catQuery.license,
      animFilter: catQuery.animFilter,
      mode: catQuery.mode,
      page: catQuery.page,
      pageSize: 48
    });
    if (seq !== catReqSeq) return;
    catLoading = false;
    catData = res;
    for (const it of res?.items || []) {
      if (it && it.id) catItemsById.set(it.id, it);
    }
    updateCatalogDom(keepScroll);
  }
  let draft = {
    kind: 'builtin',
    value: 'jinx-cloud',
    name: 'Nuage Jinx',
    anim: 'none',
    finish: 'white-outline',
    color: '#ff2e97',
    color2: '#33ccff',
    glow: 0,
    speed: 1,
    flipX: false,
    flipY: false,
    reactive: false,
    size: 156,
    opacity: 0.98,
    rotation: 0,
    srcUrl: ''
  };

  document.body.classList.add('studio-mode');
  document.body.classList.remove('single-mode', 'dashboard-mode');

  const STYLES = [
    { id: 'hyprland', name: 'Hyprland Néon', desc: 'Verre sombre + dégradé cyan/lavande', swatch: ['#33ccff', '#cba6f7'] },
    { id: 'arcane',   name: 'Arcane Néon',   desc: 'Noir profond + rose Jinx & cyan',      swatch: ['#ff2e97', '#33ccff'] },
    { id: 'tokyo',    name: 'Tokyo Night',   desc: 'Bleu nuit Tokyo, lavande & glace',     swatch: ['#7aa2f7', '#bb9af7'] },
    { id: 'adwaita',  name: 'Fedora Adwaita', desc: 'Charbon mat sobre, bordure fine',     swatch: ['#3584e4', '#99c1f1'] },
    { id: 'glass',    name: 'Frosted Glass', desc: 'Ultra translucide, filet blanc',       swatch: ['#ffffff', '#94a3b8'] },
    { id: 'cyber',    name: 'Cyber Terminal', desc: 'Noir profond, néon électrique',       swatch: ['#00ff99', '#33ccff'] },
    { id: 'minimal',  name: 'Minimaliste',   desc: 'Sans bordure, fondu dans le fond',     swatch: ['#94a3b8', '#475569'] }
  ];

  const FONT_SCALES = [
    { id: 'compact', name: 'Compact' },
    { id: 'normal',  name: 'Normal' },
    { id: 'large',   name: 'Grand' }
  ];

  const BORDER_MODES = [
    { id: 'none',   name: 'Sans' },
    { id: 'thin',   name: 'Fine' },
    { id: 'normal', name: 'Standard' },
    { id: 'glow',   name: 'Néon Glow' }
  ];

  const SHAPES = [
    { id: 'rounded', name: 'Arrondi' },
    { id: 'pill',    name: 'Galet' },
    { id: 'sharp',   name: 'Carré' },
    { id: 'cut',     name: 'Biseauté' }
  ];

  const ACCENTS = [
    { name: 'Rose Jinx',   hex: '#ff2e97' },
    { name: 'Hypr Cyan',   hex: '#33ccff' },
    { name: 'Valorant',    hex: '#ff4655' },
    { name: 'Tokyo Bleu',  hex: '#7aa2f7' },
    { name: 'Lavande',     hex: '#cba6f7' },
    { name: 'Vert Menthe', hex: '#00ff99' },
    { name: 'Ambre',       hex: '#f9e2af' },
    { name: 'Blanc Pur',   hex: '#ffffff' }
  ];

  const WIDGET_INFO = {
    clock:     { icon: '◷', desc: 'Heure, date & météo locale (5 jours)' },
    stocks:    { icon: '↗', desc: 'Cours actions, indices & crypto en direct' },
    system:    { icon: '◫', desc: 'Utilisation CPU, RAM, OS & uptime' },
    notes:     { icon: '✎', desc: 'Check-list & notes rapides sur le bureau' },
    pomodoro:  { icon: '⏱', desc: 'Minuteur Focus 25 min / Pause 5 min' },
    launcher:  { icon: '⚡', desc: 'Raccourcis web & apps en 1 clic' },
    quote:     { icon: '✦', desc: 'Objectif du jour & citation inspirante' },
    media:     { icon: '◉', desc: 'Vinyle qui tourne, pochette, chrono & contrôles' },
    countdown: { icon: '◰', desc: 'Comptes à rebours & échéances importantes' },
    agents:    { icon: '⚡', desc: 'Activité de tes agents IA en temps réel (focus, étapes, sous-agents)' },
    recap:     { icon: '◈', desc: 'Accès en 1 clic au rapport hebdomadaire avec effet visuel si déjà ouvert' }
  };

  const SIZE_PRESETS = [
    { label: 'S',   px: 110 },
    { label: 'M',   px: 180 },
    { label: 'L',   px: 280 },
    { label: 'XL',  px: 400 },
    { label: 'XXL', px: 540 }
  ];

  const ROT_PRESETS = [-90, -45, 0, 45, 90, 180];

  const PALETTES = window.COLOR_PALETTES || [];
  const CATEGORIES = window.STICKER_CATEGORIES || ['Tous'];
  const FINISHES = window.STICKER_FINISHES || [];

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const animLabel = (id) => (window.STICKER_ANIMATIONS.find((a) => a.id === id) || { label: 'Fixe' }).label;
  const finishLabel = (id) => (FINISHES.find((f) => f.id === id) || { label: 'Sans contour' }).label;

  function normalizeDeg(deg) {
    let n = Math.round(Number(deg) || 0) % 360;
    if (n > 180) n -= 360;
    if (n < -180) n += 360;
    if (Object.is(n, -0)) n = 0;
    return n;
  }

  function snapAngle(deg, disableSnap) {
    const n = normalizeDeg(deg);
    if (disableSnap) return n;
    const targets = [-180, -135, -90, -45, 0, 45, 90, 135, 180];
    for (const t of targets) {
      if (Math.abs(n - t) <= 4) return t === -180 ? 180 : t;
    }
    return n;
  }

  function getSelectedSticker() {
    return (state.stickers || []).find((s) => s.id === selectedStickerId) || null;
  }

  function getHandleCoords(deg, radius = 64) {
    const rad = (deg * Math.PI) / 180;
    return {
      x: 78 + radius * Math.sin(rad),
      y: 78 - radius * Math.cos(rad)
    };
  }

  function buildStageTransform(rot, flipX, flipY) {
    return `rotate(${rot}deg)${flipX ? ' scaleX(-1)' : ''}${flipY ? ' scaleY(-1)' : ''}`;
  }

  // Render with scroll-position preservation so clicking any option never jumps the view
  function render() {
    const prevScrolls = {
      main: root.querySelector('.studio-main')?.scrollTop || 0,
      master: root.querySelector('.stk-card-list')?.scrollTop || 0,
      controls: root.querySelector('.stk-controls-scroll')?.scrollTop || 0
    };

    const app = state.appearance || {};
    const disp = state.display || {};
    const isEditing = !state.locked;

    if (stickerView === 'inspect' && !getSelectedSticker()) {
      if ((state.stickers || []).length) {
        selectedStickerId = state.stickers[0].id;
      } else {
        stickerView = 'create';
      }
    }

    const enabledWidgetCount = Object.values(state.widgets || {}).filter((w) => w && w.enabled).length;

    root.innerHTML = `
      <div class="studio-shell">
        <aside class="studio-sidebar">
          <div class="studio-brand">
            <img class="studio-brand-icon" src="./assets/icon.svg" alt="Hypr Studio" draggable="false" />
            <div>
              <div class="studio-brand-title">Hypr Studio</div>
              <div class="studio-brand-sub">Visuel · Widgets · Stickers</div>
            </div>
          </div>

          <nav class="studio-nav">
            <button class="studio-tab ${activeTab === 'style' ? 'active' : ''}" data-tab="style">
              <span class="tab-left"><span class="tab-ico">◈</span><span>Style & Forme</span></span>
            </button>
            <button class="studio-tab ${activeTab === 'display' ? 'active' : ''}" data-tab="display">
              <span class="tab-left"><span class="tab-ico">⊞</span><span>Widgets</span></span>
              <span class="tab-count">${enabledWidgetCount}</span>
            </button>
            <button class="studio-tab ${activeTab === 'stickers' ? 'active' : ''}" data-tab="stickers">
              <span class="tab-left"><span class="tab-ico">✦</span><span>Stickers</span></span>
              <span class="tab-count">${(state.stickers || []).length}</span>
            </button>
            <button class="studio-tab ${activeTab === 'settings' ? 'active' : ''}" data-tab="settings">
              <span class="tab-left"><span class="tab-ico">⚙</span><span>Paramètres</span></span>
            </button>
          </nav>

          <div class="studio-side-footer">
            <div class="edit-status-box ${isEditing ? 'is-on' : ''}">
              <div class="edit-status-title">${isEditing ? '✎ Bureau déverrouillé' : '🔒 Bureau verrouillé'}</div>
              <div class="edit-status-sub">${isEditing ? 'Glisse widgets & stickers · Molette = pivoter.' : 'Clics ignorés sur les stickers.'}</div>
              <button class="studio-action-btn ${isEditing ? 'editing-on' : ''}" data-act="toggle-edit">
                ${isEditing ? '✓ Verrouiller le bureau' : '✎ Mode personnalisation'}
              </button>
            </div>
          </div>
        </aside>

        <section class="studio-main ${activeTab === 'stickers' ? 'no-pad' : ''}">
          ${activeTab === 'style' ? renderStyleTab(app) : ''}
          ${activeTab === 'display' ? renderDisplayTab(disp) : ''}
          ${activeTab === 'stickers' ? renderStickersProTab() : ''}
          ${activeTab === 'settings' ? renderSettingsTab() : ''}
        </section>
      </div>
    `;

    const mainEl = root.querySelector('.studio-main');
    const masterEl = root.querySelector('.stk-card-list');
    const ctrlEl = root.querySelector('.stk-controls-scroll');
    if (mainEl) mainEl.scrollTop = prevScrolls.main;
    if (masterEl) masterEl.scrollTop = prevScrolls.master;
    if (ctrlEl) ctrlEl.scrollTop = prevScrolls.controls;
  }

  /* =========================================================================
   * TAB 1 — STYLE & FORME
   * ========================================================================= */
  function renderStyleTab(app) {
    const opPct = Math.round((app.bgOpacity ?? 0.9) * 100);
    return `
      <div class="page-header">
        <div>
          <h2 class="studio-heading">Style & Forme des widgets</h2>
          <p class="studio-hint">Toutes les modifications s'appliquent en temps réel sur ton bureau.</p>
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">◈</span>
            <div>
              <div class="card-title">Thème visuel</div>
              <div class="card-sub">Choisis l'ambiance globale de tes cartes widgets</div>
            </div>
          </div>
          <div class="seg-group">
            <button class="seg-chip ${state.theme !== 'light' ? 'active' : ''}" data-theme-choice="dark">Sombre</button>
            <button class="seg-chip ${state.theme === 'light' ? 'active' : ''}" data-theme-choice="light">Clair</button>
          </div>
        </div>
        <div class="choice-grid">
          ${STYLES.map(
            (s) => `
            <button class="choice-card ${app.style === s.id ? 'selected' : ''}" data-style-choice="${s.id}">
              <div class="choice-top">
                <div class="choice-title">${s.name}</div>
                <span class="palette-dots">
                  <span class="palette-dot" style="background:${s.swatch[0]}"></span>
                  <span class="palette-dot" style="background:${s.swatch[1]}"></span>
                </span>
              </div>
              <div class="choice-desc">${s.desc}</div>
            </button>`
          ).join('')}
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">●</span>
            <div>
              <div class="card-title">Palettes & Couleur d'accent</div>
              <div class="card-sub">Applique une harmonie prête à l'emploi ou choisis une couleur libre</div>
            </div>
          </div>
        </div>
        <div class="palette-grid" style="margin-bottom:12px;">
          ${PALETTES.map(
            (p) => `
            <button class="palette-chip ${(app.accent || '').toLowerCase() === p.primary ? 'selected' : ''}" data-apply-palette="${p.id}">
              <span class="palette-dots">
                <span class="palette-dot" style="background:${p.primary}"></span>
                <span class="palette-dot" style="background:${p.secondary}"></span>
              </span>
              <span>${p.name}</span>
            </button>`
          ).join('')}
        </div>
        <div class="swatch-row">
          ${ACCENTS.map(
            (c) => `<button class="swatch ${(app.accent || '').toLowerCase() === c.hex ? 'selected' : ''}" style="background:${c.hex}" title="${c.name}" data-accent="${c.hex}"></button>`
          ).join('')}
          <label class="color-field">
            <span>Libre</span>
            <input type="color" class="color-picker" value="${esc(app.accent || '#33ccff')}" data-act="accent-picker" title="Couleur libre" />
          </label>
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">▢</span>
            <div>
              <div class="card-title">Géométrie & Lisibilité</div>
              <div class="card-sub">Forme, contour, taille du texte et transparence du fond</div>
            </div>
          </div>
        </div>

        <div class="two-col" style="margin-bottom:14px;">
          <div>
            <div class="studio-label">Forme des cartes</div>
            <div class="pill-row">
              ${SHAPES.map(
                (sh) => `<button class="seg-btn ${app.shape === sh.id ? 'selected' : ''}" data-shape-choice="${sh.id}">${sh.name}</button>`
              ).join('')}
            </div>
          </div>
          <div>
            <div class="studio-label">Bordure</div>
            <div class="pill-row">
              ${BORDER_MODES.map(
                (bm) => `<button class="seg-btn ${(app.borderMode || 'normal') === bm.id ? 'selected' : ''}" data-border-choice="${bm.id}">${bm.name}</button>`
              ).join('')}
            </div>
          </div>
        </div>

        <div class="two-col">
          <div>
            <div class="studio-label">Taille du texte</div>
            <div class="pill-row">
              ${FONT_SCALES.map(
                (fs) => `<button class="seg-btn ${(app.fontScale || 'normal') === fs.id ? 'selected' : ''}" data-font-choice="${fs.id}">${fs.name}</button>`
              ).join('')}
            </div>
          </div>
          <div>
            <div class="slider-head">
              <span class="studio-label" style="margin:0;">Opacité du fond</span>
              <span class="slider-val" id="val-bg-op">${opPct}%</span>
            </div>
            <input class="studio-range" type="range" min="25" max="100" value="${opPct}" data-act="bg-opacity" />
          </div>
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">★</span>
            <div>
              <div class="card-title">Profils en 1 clic</div>
              <div class="card-sub">Sauvegarde ton setup complet ou bascule vers un preset</div>
            </div>
          </div>
        </div>
        <div class="profile-grid">
          ${(state.builtinProfiles || []).map(
            (p) => `<button class="seg-btn" data-apply-profile="${esc(p.id)}">✦ ${esc(p.name)}</button>`
          ).join('')}
          ${(state.profiles || []).map(
            (p) => `<span class="custom-prof-pill">
              <button class="seg-btn" data-apply-profile="${esc(p.id)}">★ ${esc(p.name)}</button>
              <button class="prof-del-btn" data-del-profile="${esc(p.id)}" title="Supprimer ce profil">×</button>
            </span>`
          ).join('')}
        </div>
        <div class="inline-form" style="margin-top:10px;">
          <input class="text-input" id="new-profile-name" type="text" placeholder="Nom du profil (ex: Mon Setup Perso)" />
          <button class="pill-btn" data-act="save-profile">Sauvegarder actuel</button>
        </div>
      </div>
    `;
  }

  /* =========================================================================
   * TAB 2 — WIDGETS (Clean Master-Detail: Grid on top -> Selected Widget Settings below)
   * ========================================================================= */
  function chkRow(key, label, checked, sub = '') {
    return `
      <label class="toggle-row">
        <div class="toggle-copy">
          <span class="toggle-title">${label}</span>
          ${sub ? `<span class="toggle-sub">${sub}</span>` : ''}
        </div>
        <input type="checkbox" class="pro-switch" ${checked ? 'checked' : ''} data-toggle-key="${key}" />
      </label>`;
  }

  function renderSelectedWidgetInspector(widgetId, disp) {
    const reg = (window.WIDGET_REGISTRY || []).find((w) => w.id === widgetId) || window.WIDGET_REGISTRY?.[0];
    if (!reg) return '';
    const id = reg.id;
    const info = WIDGET_INFO[id] || { icon: '◈', desc: '' };
    const isEnabled = Boolean(state.widgets?.[id]?.enabled);
    const isTransparent = Boolean(state.widgets?.[id]?.transparent);

    let bodyHtml = '';

    if (id === 'media') {
      const med = disp.media || {};
      const layout = med.layout || 'vinyl'; // 'vinyl' | 'player'
      const isVinyl = layout === 'vinyl';
      const cover = med.coverStyle || 'vinyl';
      const canSpin = isVinyl || cover === 'vinyl' || cover === 'sleeve';
      const spinOn = med.spinCover !== false;
      const baseW = isVinyl ? 264 : 328;
      const baseH = isVinyl ? 300 : 178;
      const curW = Number(state.widgets?.media?.width || baseW);
      const scalePct = Math.max(80, Math.min(220, Math.round((curW / baseW) * 100)));

      bodyHtml = `
        <div class="control-block" style="margin-bottom:14px;">
          <div class="slider-head">
            <span class="studio-label" style="margin:0;">Taille du widget Musique</span>
            <span class="slider-val" id="media-scale-val">${scalePct}% (${curW} px)</span>
          </div>
          <input class="studio-range" type="range" min="80" max="220" step="5" value="${scalePct}" data-act="media-scale" />
          <div class="mini-preset-row">
            ${[
              { label: 'S',  pct: 85 },
              { label: 'M',  pct: 100 },
              { label: 'L',  pct: 140 },
              { label: 'XL', pct: 185 }
            ].map(
              (mp) => `<button class="mini-chip ${Math.abs(scalePct - mp.pct) <= 8 ? 'selected' : ''}" data-media-scale="${mp.pct}">${mp.label} (${mp.pct}%)</button>`
            ).join('')}
          </div>
        </div>

        <div class="two-col" style="margin-bottom:12px;">
          <div>
            <div class="studio-label">Mode d'affichage</div>
            <div class="pill-row">
              <button class="seg-btn ${isVinyl ? 'selected' : ''}" data-media-layout="vinyl">◉ Vinyle & Platine</button>
              <button class="seg-btn ${!isVinyl ? 'selected' : ''}" data-media-layout="player">♪ Lecteur Compact</button>
            </div>
          </div>
          ${!isVinyl ? `
            <div>
              <div class="studio-label">Style de pochette</div>
              <div class="pill-row">
                ${[
                  { id: 'vinyl',  label: 'Vinyle' },
                  { id: 'sleeve', label: 'Pochette + Disque' },
                  { id: 'square', label: 'Carrée' },
                  { id: 'none',   label: 'Aucune' }
                ].map(
                  (cs) => `<button class="seg-btn ${cover === cs.id ? 'selected' : ''}" data-media-cover="${cs.id}">${cs.label}</button>`
                ).join('')}
              </div>
            </div>` : (spinOn ? `
            <div>
              <div class="studio-label">Vitesse de rotation</div>
              <div class="pill-row">
                ${[
                  { id: 'slow',   label: '33t (Lent)' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'fast',   label: '45t (Rapide)' }
                ].map(
                  (sp) => `<button class="seg-btn ${(med.spinSpeed || 'normal') === sp.id ? 'selected' : ''}" data-media-speed="${sp.id}">${sp.label}</button>`
                ).join('')}
              </div>
            </div>` : '<div></div>')}
        </div>

        <div class="toggle-grid">
          ${canSpin ? chkRow('display.media.spinCover', 'Faire tourner la pochette', spinOn) : ''}
          ${isVinyl ? chkRow('display.media.showTonearm', 'Bras de platine animé', med.showTonearm !== false) : ''}
          ${isVinyl ? chkRow('display.media.showProgressRing', 'Anneau de progression circulaire', med.showProgressRing !== false) : ''}
          ${!isVinyl ? chkRow('display.media.showProgress', 'Barre de progression & chrono', med.showProgress !== false) : ''}
          ${!isVinyl ? chkRow('display.media.showEqualizer', 'Égaliseur audio animé', med.showEqualizer !== false) : ''}
          ${!isVinyl ? chkRow('display.media.showSource', 'Badge lecteur (Spotify…)', med.showSource !== false) : ''}
          ${(isVinyl || cover !== 'none') && !isTransparent ? chkRow('display.media.showAmbientBg', 'Fond ambiant flouté (album)', med.showAmbientBg !== false) : ''}
          ${chkRow('display.media.showTitle',    'Nom de la musique', med.showTitle !== false)}
          ${chkRow('display.media.showArtist',   'Nom de l\'artiste', med.showArtist !== false)}
          ${chkRow('display.media.showAlbum',    'Nom de l\'album', Boolean(med.showAlbum))}
          ${chkRow('display.media.showControls', 'Contrôles (⏮ ▶ ⏭)', med.showControls !== false)}
        </div>
      `;
    } else if (id === 'clock') {
      const clk = disp.clock || {};
      const wxOn = clk.showWeather !== false;
      bodyHtml = `
        <div class="toggle-grid">
          ${chkRow('display.clock.format24h',   'Format 24 heures', clk.format24h !== false)}
          ${chkRow('display.clock.showSeconds', 'Afficher les secondes', clk.showSeconds !== false)}
          ${chkRow('display.clock.showDate',    'Afficher la date', clk.showDate !== false)}
          ${chkRow('display.clock.showWeather', 'Afficher le bloc météo', wxOn)}
          ${wxOn ? chkRow('display.clock.showForecast', 'Prévisions météo sur 5 jours', Boolean(clk.showForecast)) : ''}
        </div>
      `;
    } else if (id === 'stocks') {
      const stk = disp.stocks || {};
      bodyHtml = `
        <div class="toggle-grid">
          ${chkRow('display.stocks.showSparkline', 'Courbes sparklines', stk.showSparkline !== false)}
          ${chkRow('display.stocks.compact',       'Mode compact', Boolean(stk.compact), 'Affiche plus de valeurs sur moins de hauteur')}
          ${!stk.compact ? chkRow('display.stocks.showName', 'Nom complet des entreprises', stk.showName !== false) : ''}
        </div>
      `;
    } else if (id === 'system') {
      const sys = disp.system || {};
      bodyHtml = `
        <div class="toggle-grid">
          ${chkRow('display.system.showOs',     'Nom de l\'OS & architecture', sys.showOs !== false)}
          ${chkRow('display.system.showCpu',    'Barre d\'utilisation CPU', sys.showCpu !== false)}
          ${chkRow('display.system.showRam',    'Barre d\'utilisation RAM', sys.showRam !== false)}
          ${chkRow('display.system.showFooter', 'Threads & temps d\'activité', sys.showFooter !== false)}
        </div>
      `;
    } else if (id === 'launcher') {
      const lch = disp.launcher || {};
      bodyHtml = `
        <div class="studio-label">Disposition de la grille</div>
        <div class="pill-row">
          <button class="seg-btn ${Number(lch.cols || 3) === 2 ? 'selected' : ''}" data-launcher-cols="2">2 colonnes</button>
          <button class="seg-btn ${Number(lch.cols || 3) !== 2 ? 'selected' : ''}" data-launcher-cols="3">3 colonnes</button>
        </div>
        <div class="widget-tip-bar">💡 Clique sur le bouton <strong>+</strong> directement sur le widget pour ajouter tes sites ou raccourcis.</div>
      `;
    } else if (id === 'quote') {
      const quo = disp.quote || {};
      bodyHtml = `
        <div class="toggle-grid">
          ${chkRow('display.quote.showGoal',  'Objectif du jour', quo.showGoal !== false, 'Modifiable d\'un clic sur le widget')}
          ${chkRow('display.quote.showQuote', 'Citation inspirante', quo.showQuote !== false)}
        </div>
      `;
    } else if (id === 'notes') {
      bodyHtml = `<div class="widget-tip-bar">💡 Tes tâches se gèrent directement sur le bureau : ajoute avec <strong>+</strong>, coche pour barrer, ou supprime au survol.</div>`;
    } else if (id === 'pomodoro') {
      bodyHtml = `<div class="widget-tip-bar">💡 Minuteur interactif directement sur le bureau : bascule entre <strong>Focus 25 min</strong> et <strong>Pause 5 min</strong> d'un clic.</div>`;
    } else if (id === 'countdown') {
      bodyHtml = `<div class="widget-tip-bar">💡 Clique sur <strong>+</strong> directement sur le widget pour ajouter tes dates importantes (examens, soutenances, vacances…).</div>`;
    } else if (id === 'agents') {
      const ag = disp.agents || {};
      const fMode = ag.filterMode || 'active_recent';
      const sBy = ag.sortBy || 'status_recent';
      const rSec = Number(ag.refreshSec || 1);
      const maxAg = Math.max(3, Math.min(30, Number(ag.maxAgents || 10)));
      const logLim = Math.max(3, Math.min(20, Number(ag.activityLogLimit || 6)));
      bodyHtml = `
        <div class="two-col" style="margin-bottom:12px;">
          <div>
            <div class="studio-label">Agents affichés</div>
            <div class="pill-row">
              <button class="seg-btn ${fMode === 'running_only' ? 'selected' : ''}" data-agents-filter="running_only">Actifs</button>
              <button class="seg-btn ${fMode === 'active_recent' ? 'selected' : ''}" data-agents-filter="active_recent">Récents</button>
              <button class="seg-btn ${fMode === 'all' ? 'selected' : ''}" data-agents-filter="all">Tous</button>
            </div>
          </div>
          <div>
            <div class="studio-label">Tri des agents</div>
            <div class="pill-row">
              <button class="seg-btn ${sBy === 'status_recent' ? 'selected' : ''}" data-agents-sort="status_recent">Statut</button>
              <button class="seg-btn ${sBy === 'recent' ? 'selected' : ''}" data-agents-sort="recent">Récent</button>
              <button class="seg-btn ${sBy === 'tokens' ? 'selected' : ''}" data-agents-sort="tokens">Tokens</button>
            </div>
          </div>
        </div>

        <div class="two-col" style="margin-bottom:14px;">
          <div>
            <div class="studio-label">Rafraîchissement temps réel</div>
            <div class="pill-row">
              <button class="seg-btn ${rSec === 1 ? 'selected' : ''}" data-agents-refresh="1">1s (Live)</button>
              <button class="seg-btn ${rSec === 2 ? 'selected' : ''}" data-agents-refresh="2">2s</button>
              <button class="seg-btn ${rSec === 5 ? 'selected' : ''}" data-agents-refresh="5">5s (Éco)</button>
            </div>
          </div>
          <div>
            <div class="slider-head">
              <span class="studio-label" style="margin:0;">Max agents affichés</span>
              <span class="slider-val" id="agents-max-val">${maxAg}</span>
            </div>
            <input class="studio-range" type="range" min="3" max="30" step="1" value="${maxAg}" data-act="agents-max" />
          </div>
        </div>

        <div class="toggle-grid">
          ${chkRow('display.agents.showStatusBadge', 'Badge de statut en direct', ag.showStatusBadge !== false, 'En cours, En attente, Erreur, Inactif')}
          ${chkRow('display.agents.showFocus',       'Focus & action actuelle', ag.showFocus !== false, 'Tâche en cours et dernier outil utilisé')}
          ${chkRow('display.agents.showSteps',       'Étapes & barre de progression', ag.showSteps !== false, 'Checklist temps réel (update_steps)')}
          ${chkRow('display.agents.showSubagents',   'Hiérarchie des sous-agents', ag.showSubagents !== false, 'Affiche les sous-agents sous leur parent')}
          ${chkRow('display.agents.showActivityLog', 'Journal d\'activité dépliable', ag.showActivityLog !== false, 'Clique sur un agent pour voir ses actions')}
          ${ag.showActivityLog !== false ? chkRow('display.agents.showThinking', 'Résumés de réflexion (Thinking)', ag.showThinking !== false, 'Inclure la pensée dans le journal') : ''}
          ${chkRow('display.agents.showModel',       'Modèle IA utilisé', ag.showModel !== false)}
          ${chkRow('display.agents.showTokens',      'Consommation de tokens', ag.showTokens !== false)}
          ${chkRow('display.agents.showTimer',       'Chronomètre & temps écoulé', ag.showTimer !== false)}
          ${chkRow('display.agents.compact',         'Mode compact', Boolean(ag.compact), 'Cartes condensées pour prendre moins de place')}
        </div>

        ${ag.showActivityLog !== false ? `
          <div class="control-block" style="margin-top:12px;">
            <div class="slider-head">
              <span class="studio-label" style="margin:0;">Nombre d'actions dans le journal</span>
              <span class="slider-val" id="agents-log-val">${logLim}</span>
            </div>
            <input class="studio-range" type="range" min="3" max="20" step="1" value="${logLim}" data-act="agents-log-limit" />
          </div>` : ''}
      `;
    } else if (id === 'recap') {
      const rc = disp.recap || {};
      const eff = rc.openedEffect || 'calm';
      bodyHtml = `
        <div class="control-block" style="margin-bottom:14px;">
          <div class="studio-label">Effet visuel quand le rapport est déjà ouvert</div>
          <div class="pill-row">
            <button class="seg-btn ${eff === 'calm' ? 'selected' : ''}" data-recap-effect="calm">✓ Sceau Émeraude</button>
            <button class="seg-btn ${eff === 'stamp' ? 'selected' : ''}" data-recap-effect="stamp">Tampon « LU »</button>
            <button class="seg-btn ${eff === 'dim' ? 'selected' : ''}" data-recap-effect="dim">Discret estompé</button>
          </div>
        </div>

        <div class="toggle-grid">
          ${chkRow('display.recap.showExcerpt',      'Aperçu du résumé hebdomadaire', rc.showExcerpt !== false, 'Affiche les premières lignes du bilan de la semaine')}
          ${chkRow('display.recap.showOpenedTime',   'Heure / date de lecture', rc.showOpenedTime !== false, 'Indique quand tu as consulté le rapport')}
          ${chkRow('display.recap.showArchiveCount', 'Compteur de rapports archivés', rc.showArchiveCount !== false)}
          ${chkRow('display.recap.compact',          'Mode compact', Boolean(rc.compact), 'Masque l\'extrait pour un format carte rapide')}
        </div>

        <div class="pill-row" style="margin-top:14px;">
          <button class="studio-btn secondary" data-recap-action="open-latest">Ouvrir le dernier rapport ↗</button>
          <button class="studio-btn secondary" data-recap-action="mark-unread">↺ Remettre en « Non lu »</button>
          <button class="studio-btn secondary" data-recap-action="open-folder">📁 Dossier Recaps</button>
        </div>
      `;
    }

    return `
      <div class="studio-card widget-inspector-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">${info.icon}</span>
            <div>
              <div class="card-title">Réglages · ${esc(reg.title)}</div>
              <div class="card-sub">${esc(info.desc)}</div>
            </div>
          </div>
          <div class="inspector-status-right">
            <span class="status-pill ${isEnabled ? 'on' : ''}">${isEnabled ? 'Actif' : 'Masqué'}</span>
            <input type="checkbox" class="pro-switch" ${isEnabled ? 'checked' : ''} data-toggle-key="widget.${id}" title="Afficher / Masquer ce widget" />
          </div>
        </div>
        <div class="transparent-mode-bar">
          ${chkRow(`widgetProp.${id}.transparent`, '◌ Fenêtre transparente (sans fond ni cadre)', isTransparent, 'Pose ce widget directement sur ton fond d\'écran sans boîte opaque')}
        </div>
        ${bodyHtml}
      </div>
    `;
  }

  function renderDisplayTab(disp) {
    const regList = window.WIDGET_REGISTRY || [];
    if (!regList.some((w) => w.id === selectedWidgetId)) {
      selectedWidgetId = firstEnabledWidget();
    }

    return `
      <div class="page-header">
        <div>
          <h2 class="studio-heading">Widgets & Options d'affichage</h2>
          <p class="studio-hint">Active tes widgets avec l'interrupteur, puis clique sur une carte pour régler uniquement ses options.</p>
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head compact">
          <div class="card-title-wrap">
            <span class="card-ico">⊞</span>
            <div>
              <div class="card-title">Catalogue des widgets (${regList.length})</div>
              <div class="card-sub">Sélectionne un widget pour afficher ses réglages ci-dessous</div>
            </div>
          </div>
        </div>
        <div class="widget-toggle-grid">
          ${regList.map((w) => {
            const on = Boolean(state.widgets?.[w.id]?.enabled);
            const trans = Boolean(state.widgets?.[w.id]?.transparent);
            const selected = selectedWidgetId === w.id;
            const info = WIDGET_INFO[w.id] || { icon: '◈', desc: '' };
            return `
              <div class="widget-card-toggle ${on ? 'is-on' : ''} ${selected ? 'is-selected' : ''}" data-select-widget="${esc(w.id)}">
                <span class="widget-card-ico">${info.icon}</span>
                <div class="toggle-copy">
                  <span class="toggle-title">${esc(w.title)}${trans ? ' <span class="trans-mini-tag" title="Fenêtre transparente">◌</span>' : ''}</span>
                  <span class="toggle-sub">${esc(info.desc)}</span>
                </div>
                <input type="checkbox" class="pro-switch" ${on ? 'checked' : ''} data-toggle-key="widget.${w.id}" title="Activer / Désactiver" />
              </div>`;
          }).join('')}
        </div>
      </div>

      ${renderSelectedWidgetInspector(selectedWidgetId, disp)}
    `;
  }

  /* =========================================================================
   * TAB 4 — PARAMÈTRES (Modules actifs + Automatisation + Raccourcis)
   * ========================================================================= */
  function renderSettingsTab() {
    const mods = state.modules || { widgets: true, stickers: true };
    const visOn = state.visualMode !== 'windows';

    return `
      <div class="page-header">
        <div>
          <h2 class="studio-heading">Paramètres généraux</h2>
          <p class="studio-hint">Contrôle global des 3 modules indépendants, du mode jeu et du comportement du bureau.</p>
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">◉</span>
            <div>
              <div class="card-title">Modules indépendants</div>
              <div class="card-sub">Active ou mets en pause chaque couche indépendamment</div>
            </div>
          </div>
        </div>
        <div class="stack-col">
          ${state.visualAvailable ? `
            <label class="toggle-row">
              <div class="toggle-copy">
                <span class="toggle-title"><span class="mod-dot ${visOn ? 'on' : ''}" style="display:inline-block;margin-right:7px;"></span>Visuel Fedora / Hyprland</span>
                <span class="toggle-sub">Barre supérieure, dock et thème bureau (bascule vers Windows classique si désactivé)</span>
              </div>
              <input type="checkbox" class="pro-switch" ${visOn ? 'checked' : ''} data-module-toggle="visuel" />
            </label>` : ''}
          <label class="toggle-row">
            <div class="toggle-copy">
              <span class="toggle-title"><span class="mod-dot ${mods.widgets !== false ? 'on' : ''}" style="display:inline-block;margin-right:7px;"></span>Module Widgets</span>
              <span class="toggle-sub">Affiche ou masque l'ensemble des widgets actifs d'un seul geste</span>
            </div>
            <input type="checkbox" class="pro-switch" ${mods.widgets !== false ? 'checked' : ''} data-module-toggle="widgets" />
          </label>
          <label class="toggle-row">
            <div class="toggle-copy">
              <span class="toggle-title"><span class="mod-dot ${mods.stickers !== false ? 'on' : ''}" style="display:inline-block;margin-right:7px;"></span>Module Stickers</span>
              <span class="toggle-sub">Affiche ou masque l'ensemble des stickers décoratifs sur le bureau</span>
            </div>
            <input type="checkbox" class="pro-switch" ${mods.stickers !== false ? 'checked' : ''} data-module-toggle="stickers" />
          </label>
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">⚡</span>
            <div>
              <div class="card-title">Automatisation & Placement</div>
              <div class="card-sub">Performances en jeu (Valorant / Steam) et alignement magnétique</div>
            </div>
          </div>
        </div>
        <div class="toggle-grid">
          ${chkRow('root.autoGameMode', 'Mode Jeu automatique', state.autoGameMode !== false, 'Met en pause widgets & stickers pendant Valorant / Steam')}
          ${chkRow('root.snapToGrid',   'Grille magnétique', state.snapToGrid !== false, 'Aligne proprement les bords lors du déplacement')}
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">⌨</span>
            <div>
              <div class="card-title">Raccourcis & Réinitialisation</div>
              <div class="card-sub">Astuces rapides pour manipuler ton bureau sans ouvrir le Studio</div>
            </div>
          </div>
        </div>
        <div class="shortcut-list">
          <div class="shortcut-row">
            <span>Voir tes widgets par-dessus tes fenêtres (mode Peek)</span>
            <kbd class="kbd-pill">${esc(state.peekShortcut || 'Ctrl + Alt + W')}</kbd>
          </div>
          <div class="shortcut-row">
            <span>Pivoter un sticker directement sur le bureau (Mode personnalisation)</span>
            <kbd class="kbd-pill">Molette (±5°) · Shift + Molette (±15°)</kbd>
          </div>
        </div>
        <div style="margin-top:12px;display:flex;justify-content:flex-end;">
          <button class="studio-action-btn subtle" data-act="reset-pos">↺ Réinitialiser toutes les positions par défaut</button>
        </div>
      </div>
    `;
  }

  /* =========================================================================
   * TAB 3 — STICKERS PRO STUDIO (Sticky Interactive 360° Preview + Cards)
   * ========================================================================= */
  let renamingGroupIdx = null;
  // État du créateur de Fond Sticker-Bomb personnalisé
  let bombSelection = []; // [{ id, name, url, srcUrl, localPath }]
  let bombQuery = '';
  let bombStyle = 'all';
  let bombCatalogItems = [];
  let bombCatalogTotal = 0;
  let bombLoading = false;
  let bombGenerating = false;
  let bombStatus = '';
  let bombName = 'Mon-Sticker-Bomb';
  let bombDensity = 'dense';
  let bombColorMode = 'vivid';
  let bombWhiteRim = true;
  let bombWallpapers = [];

  async function refreshBombCatalog() {
    if (typeof api.queryStickerCatalog !== 'function') return;
    bombLoading = true;
    const res = await api.queryStickerCatalog({
      q: bombQuery,
      style: bombStyle,
      license: 'all',
      animOnly: false,
      page: 1,
      pageSize: 36
    });
    bombCatalogItems = (res?.items || []).filter((it) => it && it.u && !String(it.u).includes('7tv.app'));
    bombCatalogTotal = res?.total || bombCatalogItems.length;
    bombLoading = false;
    if (stickerView === 'bomb') render();
  }

  async function refreshBombWallpapers() {
    if (typeof api.listBombWallpapers !== 'function') return;
    bombWallpapers = (await api.listBombWallpapers()) || [];
    if (stickerView === 'bomb') render();
  }

  function renderStickerBombCreator() {
    const selectedSet = new Set(bombSelection.map((x) => x.id));
    const styles = [
      ['all', 'Tous'],
      ['bside', 'B-SIDE / Pokémon'],
      ['valorant', 'Valorant'],
      ['splatoon', 'Splatoon 3'],
      ['streetart', 'Street Art']
    ];

    return `
      <div class="bomb-creator">
        <div class="bomb-head">
          <div>
            <div class="stk-master-title">🎨 Créateur de Fond Sticker-Bomb (2560×1600)</div>
            <div class="stk-master-sub">Choisis les stickers que tu veux, puis génère un mur 100 % rempli sans espace vide.</div>
          </div>
          <button class="cat-pill" data-act="close-bomb">← Retour</button>
        </div>

        <!-- SÉLECTION ACTIVE -->
        <div class="bomb-box">
          <div class="bomb-row-between">
            <span class="bomb-lbl">Stickers choisis : <strong>${bombSelection.length}</strong></span>
            <div class="bomb-quick-btns">
              <button class="cat-pill" data-bomb-add-active="1" title="Ajoute les stickers image de ton groupe actif">+ Groupe actif</button>
              <button class="cat-pill" data-bomb-add-favs="1" title="Ajoute tes stickers favoris du catalogue">+ Favoris ★</button>
              <button class="cat-pill" data-bomb-add-random="30" title="Ajoute 30 stickers du thème filtré ci-dessous">🎲 +30 du thème</button>
              ${bombSelection.length ? `<button class="cat-pill" data-bomb-clear="1">✕ Vider</button>` : ''}
            </div>
          </div>
          ${
            bombSelection.length
              ? `<div class="bomb-selected-strip">
                  ${bombSelection
                    .slice(0, 48)
                    .map(
                      (s) => `
                      <button class="bomb-chip" data-bomb-remove="${esc(s.id)}" title="Retirer ${esc(s.name)}">
                        <img src="${esc(s.thumb || s.srcUrl || s.url)}" alt="" />
                        <span>✕</span>
                      </button>`
                    )
                    .join('')}
                  ${bombSelection.length > 48 ? `<span class="bomb-more">+${bombSelection.length - 48} autres</span>` : ''}
                </div>`
              : `<div class="bomb-empty-hint">Clique sur des stickers ci-dessous (ou utilise les boutons rapides ci-dessus) pour composer ton fond.</div>`
          }
        </div>

        <!-- OPTIONS & BOUTON GÉNÉRER -->
        <div class="bomb-controls">
          <input type="text" id="bomb-name-input" class="pro-input" value="${esc(bombName)}" placeholder="Nom du fond..." maxlength="40" />
          <select id="bomb-density-select" class="pro-select" title="Densité">
            <option value="normal" ${bombDensity === 'normal' ? 'selected' : ''}>Densité : Normale</option>
            <option value="dense" ${bombDensity === 'dense' ? 'selected' : ''}>Densité : 0% vide (Recommandé)</option>
            <option value="ultra" ${bombDensity === 'ultra' ? 'selected' : ''}>Densité : Ultra-Dense</option>
          </select>
          <select id="bomb-color-select" class="pro-select" title="Couleurs">
            <option value="vivid" ${bombColorMode === 'vivid' ? 'selected' : ''}>Couleurs : Vives (Valorant)</option>
            <option value="neon" ${bombColorMode === 'neon' ? 'selected' : ''}>Couleurs : Néon Boost</option>
            <option value="natural" ${bombColorMode === 'natural' ? 'selected' : ''}>Couleurs : Naturelles</option>
          </select>
          <label class="bomb-check">
            <input type="checkbox" id="bomb-rim-check" ${bombWhiteRim ? 'checked' : ''} />
            <span>Contour blanc</span>
          </label>
          <button class="pill-btn" data-bomb-generate="apply" ${bombGenerating || !bombSelection.length ? 'disabled' : ''}>
            ${bombGenerating ? '⏳ Génération HD…' : '🚀 Générer & Appliquer'}
          </button>
          <button class="cat-pill" data-bomb-generate="save" ${bombGenerating || !bombSelection.length ? 'disabled' : ''}>💾 Enregistrer</button>
        </div>

        ${bombStatus ? `<div class="bomb-status">${esc(bombStatus)}</div>` : ''}

        <!-- SÉLECTEUR DU CATALOGUE -->
        <div class="bomb-picker-bar">
          <input type="text" id="bomb-search-input" class="pro-input" value="${esc(bombQuery)}" placeholder="Rechercher un sticker (ex: pikachu, jett, graffiti, luffy, splatoon)..." />
          <div class="bomb-style-pills">
            ${styles
              .map(([k, label]) => `<button class="cat-pill ${bombStyle === k ? 'active' : ''}" data-bomb-style="${k}">${label}</button>`)
              .join('')}
          </div>
        </div>

        <div class="bomb-catalog-grid">
          ${
            bombLoading
              ? `<div class="bomb-empty-hint">Chargement des stickers…</div>`
              : bombCatalogItems
                  .map((it) => {
                    const isPicked = selectedSet.has(it.id);
                    return `
                      <button class="bomb-pick-tile ${isPicked ? 'picked' : ''}" data-bomb-toggle-cat="${esc(it.id)}" title="${esc(it.n || '')}">
                        <img src="${esc(it.th || it.u)}" loading="lazy" alt="" />
                        <span class="bomb-pick-name">${esc(it.n || '')}</span>
                        ${isPicked ? '<span class="bomb-pick-badge">✓</span>' : ''}
                      </button>`;
                  })
                  .join('')
          }
        </div>

        <!-- MES FONDS ENREGISTRÉS (1-CLIC APPLIQUER) -->
        <div class="bomb-saved-section">
          <div class="bomb-row-between">
            <span class="bomb-lbl">Mes fonds Sticker-Bomb (${bombWallpapers.length})</span>
            <button class="cat-pill" data-bomb-open-folder="1">📂 Ouvrir le dossier</button>
          </div>
          <div class="bomb-saved-grid">
            ${bombWallpapers
              .map(
                (wp) => `
                <div class="bomb-saved-card">
                  <img src="${esc(wp.srcUrl)}" alt="" />
                  <div class="bomb-saved-foot">
                    <span>${esc(wp.name)}</span>
                    <button class="cat-pill active" data-bomb-apply-wp="${esc(wp.fileName)}">Appliquer</button>
                  </div>
                </div>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderStickersProTab() {
    const stickers = state.stickers || [];
    const groups = Array.isArray(state.stickerGroups) && state.stickerGroups.length === 3
      ? state.stickerGroups
      : [
          { id: 'grp-1', name: 'Groupe 1', stickers: stickers },
          { id: 'grp-2', name: 'Groupe 2', stickers: [] },
          { id: 'grp-3', name: 'Groupe 3', stickers: [] }
        ];
    const activeGrp = Number.isInteger(state.activeStickerGroup) ? state.activeStickerGroup : 0;
    const selected = getSelectedSticker();

    return `
      <div class="stk-pro-layout">
        <!-- LEFT MASTER LIST -->
        <div class="stk-master">
          <div class="stk-master-head">
            <div>
              <div class="stk-master-title">Mes Stickers</div>
              <div class="stk-master-sub">${stickers.filter((s) => s.enabled !== false).length} actif(s) sur ${stickers.length}</div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              <button class="cat-pill ${stickerView === 'bomb' ? 'active' : ''}" data-act="open-bomb" title="Créer un fond d'écran Sticker-Bomb avec tes stickers">🎨 Fond Bomb</button>
              <button class="pill-btn" data-act="open-creator">+ Ajouter</button>
            </div>
          </div>

          <div class="stk-pack-bar">
            <span class="stk-pack-lbl">Groupes :</span>
            ${groups
              .map((g, i) => {
                const cnt = i === activeGrp ? stickers.length : (g.stickers || []).length;
                return `<button class="cat-pill ${i === activeGrp ? 'active' : ''}" data-switch-group="${i}" title="Cliquer pour basculer · Double-cliquer pour renommer">${esc(g.name || `Groupe ${i + 1}`)} <span class="stk-grp-cnt">${cnt}</span></button>`;
              })
              .join('')}
            <button class="cat-pill stk-grp-edit-btn" data-rename-group="${activeGrp}" title="Renommer le groupe actif">✎</button>
          </div>
          ${
            renamingGroupIdx !== null
              ? `<div class="stk-grp-rename-bar">
                   <input type="text" id="stk-grp-rename-input" class="pro-input" maxlength="28" value="${esc(groups[renamingGroupIdx]?.name || `Groupe ${renamingGroupIdx + 1}`)}" placeholder="Nom du groupe..." />
                   <button class="cat-pill active" data-save-group-name="${renamingGroupIdx}">OK</button>
                   <button class="cat-pill" data-cancel-group-name="1">✕</button>
                 </div>`
              : ''
          }

          <div class="stk-card-list">
            ${
              !stickers.length
                ? `<div class="stk-empty">Aucun sticker sur ton bureau.<br/>Clique sur <strong>+ Ajouter</strong> pour parcourir ta collection.</div>`
                : stickers
                    .map((s) => {
                      const rot = normalizeDeg(s.rotation || 0);
                      const isOn = s.enabled !== false;
                      return `
                        <div class="stk-list-card ${stickerView === 'inspect' && selectedStickerId === s.id ? 'active' : ''} ${!isOn ? 'is-off' : ''}" data-select-stk="${esc(s.id)}">
                          <div class="stk-thumb-box">${window.renderStickerVisual(s, { thumb: true })}</div>
                          <div class="stk-card-meta">
                            <div class="stk-card-name">${esc(s.name || 'Sticker')}</div>
                            <div class="stk-card-tags">
                              ${finishLabel(s.finish || 'clean')}${rot !== 0 ? ` · <strong>${rot > 0 ? '+' : ''}${rot}°</strong>` : ''}${s.anim && s.anim !== 'none' ? ` · ${animLabel(s.anim)}` : ''}
                            </div>
                          </div>
                          <input type="checkbox" class="pro-switch" ${isOn ? 'checked' : ''} data-stk-toggle="${esc(s.id)}" title="Afficher / Masquer" />
                        </div>`;
                    })
                    .join('')
            }
          </div>
        </div>

        <!-- RIGHT DETAIL: CREATOR, BOMB BUILDER OR INSPECTOR -->
        <div class="stk-detail">
          ${stickerView === 'bomb' ? renderStickerBombCreator() : (stickerView === 'create' || !selected ? renderStickerCreator() : renderStickerInspector(selected))}
        </div>
      </div>
    `;
  }

  // Shared sticky preview stage: drag ANYWHERE inside the stage (or use mouse wheel) for silky 360° rotation
  function renderInteractivePreviewDock(item, prefix) {
    const rot = normalizeDeg(item.rotation || 0);
    const { x: hx, y: hy } = getHandleCoords(rot, 64);
    const rotText = `${rot > 0 ? '+' : ''}${rot}°`;

    const ticks = [];
    for (let deg = 0; deg < 360; deg += 15) {
      const major = deg % 90 === 0;
      const mid = deg % 45 === 0 && !major;
      const r1 = major ? 58 : mid ? 60 : 62;
      const r2 = 66;
      const rad = (deg * Math.PI) / 180;
      const x1 = (78 + r1 * Math.sin(rad)).toFixed(1);
      const y1 = (78 - r1 * Math.cos(rad)).toFixed(1);
      const x2 = (78 + r2 * Math.sin(rad)).toFixed(1);
      const y2 = (78 - r2 * Math.cos(rad)).toFixed(1);
      ticks.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="dial-tick ${major ? 'major' : mid ? 'mid' : ''}"/>`);
    }

    return `
      <div class="stk-stage-dock">
        <div class="preview-stage is-rotatable" id="${prefix}-preview" data-rot-stage="${prefix}" title="Glisse ou utilise la molette pour pivoter (Alt = angle libre)">
          <span class="stage-hint">↻ Glisse n'importe où ou molette pour pivoter</span>
          <span class="stage-angle-pill ${rot !== 0 ? 'non-zero' : ''}" id="${prefix}-rot-badge">${rotText}</span>

          <div class="preview-visual-wrap" id="${prefix}-visual-wrap">
            ${window.renderStickerVisual(item)}
          </div>

          <svg class="rot-dial-svg" viewBox="0 0 156 156" id="${prefix}-rot-svg" aria-label="Molette de rotation 360°">
            <circle cx="78" cy="78" r="64" class="dial-ring-track" />
            ${ticks.join('')}
            <line x1="78" y1="78" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" class="dial-needle" id="${prefix}-dial-needle" />
            <g class="dial-handle-group" id="${prefix}-dial-handle" transform="translate(${hx.toFixed(1)}, ${hy.toFixed(1)})">
              <circle r="11" class="dial-handle-halo" />
              <circle r="6.5" class="dial-handle-dot" />
            </g>
          </svg>
        </div>

        <div class="transform-bar">
          <div class="transform-group">
            <button class="tf-btn" data-rot-step="${prefix}:-90" title="Pivoter de -90°">⟲ -90°</button>
            <button class="tf-btn" data-rot-step="${prefix}:-15" title="Pivoter de -15°">-15°</button>
            <button class="tf-btn tf-reset ${rot === 0 ? 'is-zero' : ''}" data-rot-set="${prefix}:0" title="Remettre droit (0°)">
              <span id="${prefix}-rot-pill">${rotText}</span>
            </button>
            <button class="tf-btn" data-rot-step="${prefix}:15" title="Pivoter de +15°">+15°</button>
            <button class="tf-btn" data-rot-step="${prefix}:90" title="Pivoter de +90°">⟳ +90°</button>
          </div>
          <div class="transform-sep"></div>
          <div class="transform-group">
            <button class="tf-btn ${item.flipX ? 'selected' : ''}" data-act="${prefix}-flip" title="Retourner horizontalement">⇄ Miroir H</button>
            <button class="tf-btn ${item.flipY ? 'selected' : ''}" data-act="${prefix}-flipy" title="Retourner verticalement">⇅ Miroir V</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderLibraryGridHtml() {
    const q = libSearch.trim().toLowerCase();
    const list = (state.stickerLibrary || []).filter(
      (item) => !q || item.name.toLowerCase().includes(q) || item.fileName.toLowerCase().includes(q)
    );
    if (!list.length) {
      return `<div class="empty-state" style="grid-column:1/-1;">${
        q ? `Aucun sticker trouvé pour « ${esc(libSearch)} ».` : 'Dépose tes PNG/GIF dans le dossier dédié puis clique dessus ici.'
      }</div>`;
    }
    return list
      .map(
        (item) => `
        <button class="lib-sticker-tile" data-add-lib-stk="${esc(item.fileName)}" title="Ajouter ${esc(item.name)} sur le bureau">
          <div class="lib-sticker-img"><img src="${esc(item.srcUrl)}" alt="" loading="lazy" /></div>
          <span class="lib-sticker-name">${esc(item.name)}</span>
          <span class="lib-add-badge">+ Ajouter</span>
        </button>`
      )
      .join('');
  }

  function styleShortLabel(s) {
    if (s === 'bside') return 'B-SIDE';
    if (s === 'valorant') return 'Valorant';
    if (s === 'pixel') return 'Pixel';
    if (s === 'splatoon') return 'Splatoon 3';
    if (s === 'streetart') return 'Street Art';
    if (s === 'live') return 'Live';
    return '';
  }

  function renderCatalogTile(it) {
    const fav = isFavSticker(it.id);
    const shortStyle = styleShortLabel(it.s);
    const subTag = it.l && it.l !== shortStyle ? `${shortStyle ? `${shortStyle} · ` : ''}${it.l}` : (shortStyle || it.l || '');
    return `
      <div class="lib-sticker-tile" data-add-cat-stk="${esc(it.id)}" role="button" tabindex="0" title="${esc(it.n)} (${esc(subTag)}) — Cliquer pour poser">
        ${it.a ? '<span class="cat-gif-badge">ANIM</span>' : ''}
        <button class="cat-fav-btn ${fav ? 'is-fav' : ''}" data-fav-cat-stk="${esc(it.id)}" title="${fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}">${fav ? '♥' : '♡'}</button>
        <button class="cat-zoom-btn" data-zoom-cat-stk="${esc(it.id)}" title="Voir en grand">🔍</button>
        <div class="lib-sticker-img"><img src="${esc(it.th || it.u)}" alt="" loading="lazy" class="${it.px ? 'is-pixelated' : ''}" /></div>
        <span class="lib-sticker-name">${esc(it.n)}</span>
        ${subTag ? `<span class="lib-sticker-sub">${esc(subTag)}</span>` : ''}
        <span class="lib-add-badge">+ Poser</span>
      </div>`;
  }

  function renderCatalogResultsHtml() {
    const meta = state.stickerCatalogMeta || {};
    const universes = meta.universes || [];
    const favs = getFavoriteCatalog();
    const recents = Array.isArray(state.recentStickerSearches) ? state.recentStickerSearches : [];
    const fmtNum = (n) => Number(n || 0).toLocaleString('fr-FR');
    const isFavView = catUniverse === 'favorites';

    const activeUniObj = universes.find((u) => u.id === catUniverse) || universes[0];

    const explorerHtml = `
      ${recents.length ? `
        <div class="cat-recent-row">
          <span class="cat-recent-lbl">Récents :</span>
          ${recents.map((term) => `<button class="cat-recent-chip" data-recent-q="${esc(term)}">${esc(term)}</button>`).join('')}
          <button class="cat-recent-clear" data-act="cat-clear-recents" title="Effacer l'historique">×</button>
        </div>` : ''}
      <div class="cat-universe-tabs">
        ${universes.map(
          (u) => `<button class="cat-uni-tab ${catUniverse === u.id ? 'active' : ''}" data-cat-uni="${esc(u.id)}">${esc(u.label)}</button>`
        ).join('')}
        <button class="cat-uni-tab is-fav-tab ${isFavView ? 'active' : ''}" data-cat-uni="favorites">♥ Favoris${favs.length ? ` (${favs.length})` : ''}</button>
      </div>
      ${!isFavView && activeUniObj ? `
        <div class="cat-uni-chips">
          ${activeUniObj.chips.map(
            (ch, idx) => `<button class="mini-chip ${catActiveChip === `${activeUniObj.id}:${idx}` ? 'selected' : ''}" data-uni-chip="${esc(activeUniObj.id)}:${idx}">${esc(ch.label)}</button>`
          ).join('')}
        </div>` : ''}
    `;

    if (isFavView) {
      const qFold = catQuery.q.trim().toLowerCase();
      const filteredFavs = favs.filter((it) => {
        if (catQuery.animFilter === 'animated' && !it.a) return false;
        if (catQuery.animFilter === 'static' && it.a) return false;
        if (qFold && !`${it.n} ${it.l}`.toLowerCase().includes(qFold)) return false;
        return true;
      });
      return `
        ${explorerHtml}
        <div class="lib-hint" id="cat-status-line" style="margin-bottom:9px;">
          <strong>${filteredFavs.length}</strong> favori${filteredFavs.length > 1 ? 's' : ''} enregistré${filteredFavs.length > 1 ? 's' : ''} — clique pour poser sur le bureau ou sur ♥ pour retirer.
        </div>
        <div class="lib-sticker-grid">
          ${
            !filteredFavs.length
              ? `<div class="empty-state" style="grid-column:1/-1;">${favs.length ? 'Aucun favori ne correspond à ce filtre.' : 'Clique sur le cœur ♡ d\'un sticker pour le garder ici et le retrouver en 1 clic !'}</div>`
              : filteredFavs.map((it) => renderCatalogTile(it)).join('')
          }
        </div>
      `;
    }

    if (catLoading && !catData) {
      return `${explorerHtml}<div class="empty-state">Chargement du catalogue 1,7M+…</div>`;
    }

    const d = catData || {
      source: 'local',
      offline: false,
      total: 0,
      grandTotal: meta.combinedTotal || meta.total || 0,
      localTotal: meta.total || 0,
      liveTotal: meta.liveTotal || 0,
      page: 1,
      totalPages: 1,
      styles: meta.styles || [],
      licenses: [],
      items: []
    };
    const isLiveStyle = catQuery.style === 'live';
    const isSurprise = catQuery.mode === 'random';
    const hasFilters = Boolean(catQuery.q || catQuery.style !== 'all' || catQuery.license !== 'all' || catQuery.animFilter !== 'all' || isSurprise);

    return `
      ${explorerHtml}
      <div class="cat-filter-row">
        <span class="cat-filter-lbl">Source :</span>
        <button class="cat-pill ${catQuery.style === 'all' && !isSurprise ? 'active' : ''}" data-cat-style="all">Tous (${fmtCompact(d.grandTotal)})</button>
        ${(d.styles || []).map(
          (st) => `<button class="cat-pill ${st.id === 'live' ? 'is-live-pill' : ''} ${catQuery.style === st.id && !isSurprise ? 'active' : ''}" data-cat-style="${esc(st.id)}">${esc(st.label)} (${fmtCompact(st.count)})</button>`
        ).join('')}
        ${hasFilters ? `<button class="cat-reset-btn" data-act="cat-reset-all" title="Réinitialiser tous les filtres">↺ Réinitialiser</button>` : ''}
      </div>
      ${catQuery.style !== 'all' && !isSurprise && (d.licenses || []).length > 1 ? `
        <div class="cat-lic-row">
          ${!isLiveStyle ? `<button class="mini-chip ${catQuery.license === 'all' ? 'selected' : ''}" data-cat-lic="all">Toutes</button>` : ''}
          ${d.licenses.map(
            (lic) => `<button class="mini-chip ${catQuery.license === lic.name ? 'selected' : ''}" data-cat-lic="${esc(lic.name)}">${esc(lic.name)}${lic.count != null ? ` (${lic.count})` : ''}</button>`
          ).join('')}
        </div>` : ''}
      <div class="lib-hint" id="cat-status-line" style="margin-bottom:9px;">
        ${
          d.offline
            ? `Mode hors-ligne : la recherche en direct est indisponible. Tes <strong>${fmtNum(d.localTotal)}</strong> stickers locaux restent 100 % accessibles.`
            : isSurprise
            ? `🎲 <strong>Sélection surprise</strong> (${fmtNum(d.total)} stickers variés) — reclique sur <strong>Surprends-moi</strong> pour un nouveau tirage !`
            : `<strong>${fmtNum(d.total)}</strong> sticker${d.total > 1 ? 's' : ''} trouvé${d.total > 1 ? 's' : ''}${
                d.fuzzy ? ' <span class="cat-source-tag">✨ Orthographe corrigée</span>' : ''
              }${
                d.source === 'hybrid'
                  ? ' <span class="cat-source-tag">🌐 Local + 1,7M+ en direct</span>'
                  : isLiveStyle
                  ? ' <span class="cat-source-tag">🌐 Base 1,7M+ en direct · sauvegardé localement au clic</span>'
                  : (catQuery.style === 'all' && !catQuery.q && catQuery.license === 'all'
                      ? ' en index local · tape n\'importe quel mot (FR/EN) pour chercher dans 1,77M+ stickers.'
                      : ' — clique pour poser sur ton bureau ou sur ♡ pour sauvegarder.')
              }`
        }
      </div>
      <div class="lib-sticker-grid">
        ${
          !(d.items || []).length
            ? `<div class="empty-state" style="grid-column:1/-1;">
                <div>Aucun sticker trouvé pour « ${esc(catQuery.q || catQuery.license)} ».</div>
                <div class="empty-actions">
                  ${catQuery.style !== 'live' ? `<button class="seg-btn" data-cat-style="live">🌐 Chercher dans 1,7M+ en direct</button>` : ''}
                  ${catQuery.animFilter !== 'all' ? `<button class="seg-btn" data-cat-anim="all">Afficher Fixes + Animés</button>` : ''}
                  <button class="seg-btn" data-act="cat-surprise">🎲 Surprends-moi</button>
                </div>
              </div>`
            : d.items.map((it) => renderCatalogTile(it)).join('')
        }
      </div>
      ${d.totalPages > 1 ? `
        <div class="cat-pager">
          <button class="seg-btn" data-cat-page="${Math.max(1, d.page - 1)}" ${d.page <= 1 ? 'disabled' : ''}>← Précédent</button>
          <span class="cat-page-info">Page ${d.page} / ${fmtNum(d.totalPages)}</span>
          <button class="seg-btn" data-cat-page="${Math.min(d.totalPages, d.page + 1)}" ${d.page >= d.totalPages ? 'disabled' : ''}>Suivant →</button>
        </div>` : ''}
    `;
  }

  function renderStickerCreator() {
    const previewObj = {
      ...draft,
      kind: creatorMode,
      value: creatorMode === 'text' ? (draft.value || 'CYBER // 26') : draft.value
    };
    const canAdd = creatorMode !== 'image' || Boolean(draft.srcUrl);
    const filtered = activeCategory === 'Tous'
      ? window.BUILTIN_STICKERS
      : window.BUILTIN_STICKERS.filter((b) => b.category === activeCategory);
    const rot = normalizeDeg(draft.rotation || 0);
    const glow = Math.round(draft.glow || 0);
    const isAnimated = draft.anim && draft.anim !== 'none';
    const catTotal = state.stickerCatalogMeta?.combinedTotal || state.stickerCatalogMeta?.total || 0;
    if (creatorMode === 'catalog' && !catData && !catLoading) {
      setTimeout(() => refreshCatalog(true), 0);
    }

    return `
      <div class="stk-detail-head">
        <div class="stk-detail-title">Nouveau sticker</div>
        <div class="seg-group">
          ${catTotal > 0 ? `<button class="seg-chip ${creatorMode === 'catalog' ? 'active' : ''}" data-cmode="catalog">Catalogue (${fmtCompact(catTotal)})</button>` : ''}
          <button class="seg-chip ${creatorMode === 'library' ? 'active' : ''}" data-cmode="library">Dossier (${(state.stickerLibrary || []).length})</button>
          <button class="seg-chip ${creatorMode === 'builtin' ? 'active' : ''}" data-cmode="builtin">Vectoriels</button>
          <button class="seg-chip ${creatorMode === 'image' ? 'active' : ''}" data-cmode="image">Image / GIF</button>
          <button class="seg-chip ${creatorMode === 'text' ? 'active' : ''}" data-cmode="text">Typo</button>
        </div>
      </div>

      ${
        creatorMode === 'catalog'
          ? `
          <div class="stk-controls-scroll">
            <div class="studio-card" style="margin-bottom:0;">
              <div class="lib-toolbar cat-finder-bar">
                <div class="cat-search-wrap">
                  <input class="text-input lib-search-input" id="cat-search" type="text" value="${esc(catQuery.q)}" placeholder="🔍 Chercher un perso, une licence ou une humeur (Luffy, Goku, chat, danse, triste, café…)" />
                  <button class="cat-search-clear ${catQuery.q ? 'is-visible' : ''}" id="cat-search-clear" data-act="cat-clear-search" title="Effacer la recherche">×</button>
                </div>
                <div class="seg-group cat-anim-seg" title="Filtrer par type d'image">
                  <button class="seg-chip ${catQuery.animFilter === 'all' ? 'active' : ''}" data-cat-anim="all">Tous</button>
                  <button class="seg-chip ${catQuery.animFilter === 'static' ? 'active' : ''}" data-cat-anim="static">Fixes</button>
                  <button class="seg-chip ${catQuery.animFilter === 'animated' ? 'active' : ''}" data-cat-anim="animated">⚡ Animés</button>
                </div>
                <button class="seg-btn cat-surprise-btn" data-act="cat-surprise" title="Afficher une sélection aléatoire variée">🎲 Surprends-moi</button>
              </div>
              <div id="cat-results-box">
                ${renderCatalogResultsHtml()}
              </div>
            </div>
          </div>`
          : creatorMode === 'library'
          ? `
          <div class="stk-controls-scroll">
            <div class="studio-card" style="margin-bottom:0;">
              <div class="lib-toolbar">
                <input class="text-input lib-search-input" id="lib-search" type="search" value="${esc(libSearch)}" placeholder="🔍 Rechercher dans ta collection (Pikachu, Dracaufeu, Kitsune...)" />
                <button class="seg-btn" data-act="open-stk-folder" title="${esc(state.stickerLibraryDir || '')}">📂 Dossier</button>
              </div>
              <div class="lib-hint">Clique sur un sticker pour le poser immédiatement sur ton bureau (modifiable ensuite).</div>
              <div class="lib-sticker-grid" id="lib-sticker-grid">
                ${renderLibraryGridHtml()}
              </div>
            </div>
          </div>`
          : `
          ${renderInteractivePreviewDock(previewObj, 'draft')}

          <div class="stk-controls-scroll">
            ${
              creatorMode === 'builtin'
                ? `<div class="studio-card">
                    <div class="studio-card-head compact">
                      <div class="card-title">Modèle vectoriel</div>
                      <span class="card-badge">${filtered.length} modèles</span>
                    </div>
                    <div class="cat-bar">
                      ${CATEGORIES.map(
                        (cat) => `<button class="cat-pill ${activeCategory === cat ? 'active' : ''}" data-cat="${esc(cat)}">${esc(cat)}</button>`
                      ).join('')}
                    </div>
                    <div class="pro-preset-grid">
                      ${filtered.map(
                        (b) => `
                        <button class="pro-preset-tile ${draft.value === b.id ? 'selected' : ''}" data-pick-preset="${b.id}" title="${b.name} (${b.category})">
                          <div class="pro-preset-svg">${b.svg(b.defaultColor || draft.color, b.defaultColor2 || draft.color2)}</div>
                          <span>${b.name}</span>
                        </button>`
                      ).join('')}
                    </div>
                  </div>`
                : ''
            }

            ${
              creatorMode === 'image'
                ? `<div class="studio-card">
                    <div class="studio-card-head compact"><div class="card-title">Importer une image ou un GIF</div></div>
                    <button class="drop-btn" data-act="pick-image">
                      <span class="drop-title">${draft.srcUrl ? `✓ ${esc(draft.name)}` : 'Choisir un fichier PNG, GIF animé, WebP ou SVG…'}</span>
                      <span class="drop-sub">Le Contour Blanc suit automatiquement la forme de tes PNG transparents !</span>
                    </button>
                  </div>`
                : ''
            }

            ${
              creatorMode === 'text'
                ? `<div class="studio-card">
                    <div class="studio-card-head compact"><div class="card-title">Texte / Tag / Kanji</div></div>
                    <input class="text-input" id="draft-text" type="text" value="${esc(draft.value)}" placeholder="Ex: JINX // 26, 電脳, FOCUS, GG" />
                  </div>`
                : ''
            }

            <div class="studio-card">
              <div class="studio-card-head compact">
                <div class="card-title">Transformation & Dimensions</div>
                <span class="card-badge" id="draft-dim-badge">${draft.size} px · ${rot > 0 ? '+' : ''}${rot}°</span>
              </div>

              <div class="control-block">
                <div class="slider-head">
                  <span class="studio-label" style="margin:0;">Rotation libre (-180° à +180°)</span>
                  <span class="slider-val" id="draft-rot-val">${rot > 0 ? '+' : ''}${rot}°</span>
                </div>
                <input class="studio-range" type="range" min="-180" max="180" value="${rot}" data-act="draft-rot" />
                <div class="mini-preset-row">
                  ${ROT_PRESETS.map(
                    (deg) => `<button class="mini-chip ${rot === deg ? 'selected' : ''}" data-rot-set="draft:${deg}">${deg > 0 ? '+' : ''}${deg}°</button>`
                  ).join('')}
                </div>
              </div>

              <div class="two-col" style="margin-top:12px;">
                <div>
                  <div class="slider-head">
                    <span class="studio-label" style="margin:0;">Taille</span>
                    <span class="slider-val" id="draft-sz-val">${draft.size} px</span>
                  </div>
                  <input class="studio-range" type="range" min="60" max="600" value="${draft.size}" data-act="draft-size" />
                  <div class="mini-preset-row">
                    ${SIZE_PRESETS.map(
                      (sp) => `<button class="mini-chip ${Math.abs(draft.size - sp.px) < 12 ? 'selected' : ''}" data-size-set="draft:${sp.px}">${sp.label}</button>`
                    ).join('')}
                  </div>
                </div>
                <div>
                  <div class="slider-head">
                    <span class="studio-label" style="margin:0;">Opacité</span>
                    <span class="slider-val" id="draft-op-val">${Math.round(draft.opacity * 100)}%</span>
                  </div>
                  <input class="studio-range" type="range" min="20" max="100" value="${Math.round(draft.opacity * 100)}" data-act="draft-op" />
                </div>
              </div>
            </div>

            <div class="studio-card">
              <div class="studio-card-head compact"><div class="card-title">Contour & Couleurs</div></div>
              <div class="studio-label">Finition du contour</div>
              <div class="pill-row">
                ${FINISHES.map(
                  (f) => `<button class="seg-btn ${draft.finish === f.id ? 'selected' : ''}" data-draft-finish="${f.id}">${f.label}</button>`
                ).join('')}
              </div>
              ${
                creatorMode !== 'image'
                  ? `<div class="studio-label" style="margin-top:12px;">Palettes & Couleurs</div>
                    <div class="palette-grid">
                      ${PALETTES.map(
                        (p) => `
                        <button class="palette-chip ${(draft.color || '').toLowerCase() === p.primary && (draft.color2 || '').toLowerCase() === p.secondary ? 'selected' : ''}" data-draft-palette="${p.id}">
                          <span class="palette-dots">
                            <span class="palette-dot" style="background:${p.primary}"></span>
                            <span class="palette-dot" style="background:${p.secondary}"></span>
                          </span>
                          <span>${p.name}</span>
                        </button>`
                      ).join('')}
                    </div>
                    <div class="dual-color-row">
                      <label class="color-field"><span>Principale</span><input type="color" class="color-picker" value="${esc(draft.color)}" data-act="draft-color-picker" /></label>
                      <label class="color-field"><span>Secondaire</span><input type="color" class="color-picker" value="${esc(draft.color2 || '#33ccff')}" data-act="draft-color2-picker" /></label>
                    </div>`
                  : (draft.finish === 'vinyl-color' || glow > 0
                      ? `<div class="studio-label" style="margin-top:12px;">Couleur du contour & du néon</div>
                        <div class="swatch-row">
                          ${ACCENTS.map(
                            (a) => `<button class="swatch ${(draft.color || '').toLowerCase() === a.hex.toLowerCase() ? 'selected' : ''}" data-draft-swatch="${a.hex}" style="background:${a.hex}" title="${a.name}"></button>`
                          ).join('')}
                          <label class="color-field" style="margin-left:auto;"><span>Libre</span><input type="color" class="color-picker" value="${esc(draft.color || '#ff2e97')}" data-act="draft-color-picker" /></label>
                        </div>`
                      : '')
              }
            </div>

            <div class="studio-card">
              <div class="studio-card-head compact"><div class="card-title">Animation & Effets</div></div>
              <div class="pill-row">
                ${window.STICKER_ANIMATIONS.map(
                  (a) => `<button class="seg-btn ${draft.anim === a.id ? 'selected' : ''}" data-draft-anim="${a.id}">${a.label}</button>`
                ).join('')}
              </div>

              ${isAnimated ? `
                <div style="margin-top:12px;">
                  <div class="slider-head"><span class="studio-label" style="margin:0;">Vitesse d'animation</span><span class="slider-val" id="draft-spd-val">${Number(draft.speed).toFixed(1)}×</span></div>
                  <input class="studio-range" type="range" min="40" max="250" value="${Math.round(draft.speed * 100)}" data-act="draft-speed" />
                </div>` : ''}

              <div class="toggle-grid" style="margin-top:12px;">
                <label class="toggle-row">
                  <div class="toggle-copy">
                    <span class="toggle-title">✦ Lueur Néon</span>
                    <span class="toggle-sub">Halo lumineux autour du sticker</span>
                  </div>
                  <input type="checkbox" class="pro-switch" ${glow > 0 ? 'checked' : ''} data-act="draft-neon-toggle" />
                </label>
                <label class="toggle-row">
                  <div class="toggle-copy">
                    <span class="toggle-title">♪ Réactif musique</span>
                    <span class="toggle-sub">S'accélère quand Spotify joue</span>
                  </div>
                  <input type="checkbox" class="pro-switch" ${draft.reactive ? 'checked' : ''} data-act="draft-reactive-toggle" />
                </label>
              </div>
              ${glow > 0 ? `
                <div style="margin-top:10px;">
                  <div class="slider-head"><span class="studio-label" style="margin:0;">Intensité Néon</span><span class="slider-val" id="draft-glow-val">${glow}%</span></div>
                  <input class="studio-range" type="range" min="10" max="100" value="${glow}" data-act="draft-glow" />
                </div>` : ''}
            </div>
          </div>

          <div class="stk-detail-footer">
            <button class="pill-btn wide" data-act="confirm-create-sticker" ${canAdd ? '' : 'disabled'}>+ Ajouter ce sticker sur le bureau</button>
          </div>`
      }
    `;
  }

  function renderStickerInspector(s) {
    const size = Math.round(s.width || 150);
    const opPct = Math.round((s.opacity ?? 0.96) * 100);
    const rot = normalizeDeg(s.rotation || 0);
    const glow = Math.round(s.glow ?? 0);
    const spd = Number(s.speed ?? 1);
    const curFinish = s.finish || 'clean';
    const isAnimated = s.anim && s.anim !== 'none';

    return `
      <div class="stk-detail-head">
        <input class="inline-title-input" type="text" value="${esc(s.name || 'Sticker')}" data-insp-name="${esc(s.id)}" title="Clique pour renommer" />
        <div class="head-actions">
          <button class="icon-btn" data-stk-reorder="${esc(s.id)}:up" title="Monter dans la liste">↑</button>
          <button class="icon-btn" data-stk-reorder="${esc(s.id)}:down" title="Descendre dans la liste">↓</button>
          <button class="seg-btn" data-stk-dup="${esc(s.id)}" title="Dupliquer ce sticker">❐ Dupliquer</button>
          <button class="danger-ghost-btn" data-stk-del="${esc(s.id)}">Supprimer</button>
        </div>
      </div>

      ${renderInteractivePreviewDock(s, 'insp')}

      <div class="stk-controls-scroll">
        <!-- CARD 1: TRANSFORMATION & DIMENSIONS -->
        <div class="studio-card">
          <div class="studio-card-head compact">
            <div class="card-title">Transformation & Dimensions</div>
            <span class="card-badge" id="insp-dim-badge">${size} px · ${rot > 0 ? '+' : ''}${rot}°</span>
          </div>

          <div class="control-block">
            <div class="slider-head">
              <span class="studio-label" style="margin:0;">Rotation précise (-180° à +180°)</span>
              <span class="slider-val" id="insp-rot-val">${rot > 0 ? '+' : ''}${rot}°</span>
            </div>
            <input class="studio-range" type="range" min="-180" max="180" value="${rot}" data-insp-rot="${esc(s.id)}" />
            <div class="mini-preset-row">
              ${ROT_PRESETS.map(
                (deg) => `<button class="mini-chip ${rot === deg ? 'selected' : ''}" data-rot-set="insp:${deg}">${deg > 0 ? '+' : ''}${deg}°</button>`
              ).join('')}
            </div>
          </div>

          <div class="two-col" style="margin-top:12px;">
            <div>
              <div class="slider-head">
                <span class="studio-label" style="margin:0;">Taille</span>
                <span class="slider-val" id="insp-sz-val">${size} px</span>
              </div>
              <input class="studio-range" type="range" min="60" max="600" value="${size}" data-insp-size="${esc(s.id)}" />
              <div class="mini-preset-row">
                ${SIZE_PRESETS.map(
                  (sp) => `<button class="mini-chip ${Math.abs(size - sp.px) < 12 ? 'selected' : ''}" data-size-set="insp:${sp.px}">${sp.label}</button>`
                ).join('')}
              </div>
            </div>
            <div>
              <div class="slider-head">
                <span class="studio-label" style="margin:0;">Opacité</span>
                <span class="slider-val" id="insp-op-val">${opPct}%</span>
              </div>
              <input class="studio-range" type="range" min="15" max="100" value="${opPct}" data-insp-op="${esc(s.id)}" />
            </div>
          </div>

          ${
            s.kind === 'image'
              ? `<div class="two-col" style="margin-top:12px;">
                  <div>
                    <div class="studio-label">Qualité & Netteté</div>
                    <div class="pill-row">
                      ${[
                        { id: 'auto',   label: 'Auto HD' },
                        { id: 'hd',     label: 'Netteté +' },
                        { id: 'pixel',  label: 'Pixel Art' },
                        { id: 'smooth', label: 'Doux' }
                      ].map(
                        (sh) => `<button class="seg-btn ${(s.sharpness || (s.pixelated ? 'pixel' : 'auto')) === sh.id ? 'selected' : ''}" data-insp-sharp="${sh.id}">${sh.label}</button>`
                      ).join('')}
                    </div>
                    ${!/\.(gif|webp)(\?|$)/i.test(String(s.value || '')) && typeof api.upscaleSticker === 'function' ? `
                      <div style="margin-top:8px;">
                        <button class="seg-btn cat-surprise-btn" data-upscale-stk="${esc(s.id)}" title="Reconstruit l'image en 1024 px HD sans flou">✨ Upscaler en HD (1024 px)</button>
                      </div>` : ''}
                  </div>
                  <div>
                    <div class="studio-label">Masque de recadrage</div>
                    <div class="pill-row">
                      ${[
                        { id: 'free', label: 'Libre' },
                        { id: 'rounded', label: 'Arrondi' },
                        { id: 'circle', label: 'Rond' },
                        { id: 'hex', label: 'Hexagone' }
                      ].map(
                        (m) => `<button class="seg-btn ${(s.cropShape || 'free') === m.id ? 'selected' : ''}" data-insp-crop="${m.id}">${m.label}</button>`
                      ).join('')}
                    </div>
                  </div>
                </div>`
              : ''
          }
        </div>

        <!-- CARD 2: CONTOUR & APPARENCE -->
        <div class="studio-card">
          <div class="studio-card-head compact">
            <div class="card-title">Contour & Apparence</div>
            <span class="card-badge">${finishLabel(curFinish)}</span>
          </div>
          <div class="pill-row">
            ${FINISHES.map(
              (f) => `<button class="seg-btn ${curFinish === f.id ? 'selected' : ''}" data-insp-finish="${f.id}">${f.label}</button>`
            ).join('')}
          </div>

          ${
            s.kind !== 'image'
              ? `<div class="studio-label" style="margin-top:12px;">Palettes & Couleurs</div>
                <div class="palette-grid">
                  ${PALETTES.map(
                    (p) => `
                    <button class="palette-chip ${(s.color || '').toLowerCase() === p.primary && (s.color2 || '').toLowerCase() === p.secondary ? 'selected' : ''}" data-insp-palette="${p.id}">
                      <span class="palette-dots">
                        <span class="palette-dot" style="background:${p.primary}"></span>
                        <span class="palette-dot" style="background:${p.secondary}"></span>
                      </span>
                      <span>${p.name}</span>
                    </button>`
                  ).join('')}
                </div>
                <div class="dual-color-row">
                  <label class="color-field"><span>Principale</span><input type="color" class="color-picker" value="${esc(s.color || '#33ccff')}" data-act="insp-color-picker" /></label>
                  <label class="color-field"><span>Secondaire</span><input type="color" class="color-picker" value="${esc(s.color2 || '#ffffff')}" data-act="insp-color2-picker" /></label>
                </div>`
              : (curFinish === 'vinyl-color' || glow > 0
                  ? `<div class="studio-label" style="margin-top:12px;">Couleur du contour & du néon</div>
                    <div class="swatch-row">
                      ${ACCENTS.map(
                        (a) => `<button class="swatch ${(s.color || '').toLowerCase() === a.hex.toLowerCase() ? 'selected' : ''}" data-insp-swatch="${a.hex}" style="background:${a.hex}" title="${a.name}"></button>`
                      ).join('')}
                      <label class="color-field" style="margin-left:auto;"><span>Libre</span><input type="color" class="color-picker" value="${esc(s.color || '#ff2e97')}" data-act="insp-color-picker" /></label>
                    </div>`
                  : '')
          }
        </div>

        <!-- CARD 3: ANIMATION & EFFETS -->
        <div class="studio-card">
          <div class="studio-card-head compact">
            <div class="card-title">Animation & Effets</div>
            <span class="card-badge">${animLabel(s.anim)}</span>
          </div>
          <div class="pill-row">
            ${window.STICKER_ANIMATIONS.map(
              (a) => `<button class="seg-btn ${s.anim === a.id ? 'selected' : ''}" data-insp-anim="${a.id}">${a.label}</button>`
            ).join('')}
          </div>

          ${isAnimated ? `
            <div style="margin-top:12px;">
              <div class="slider-head"><span class="studio-label" style="margin:0;">Vitesse d'animation</span><span class="slider-val" id="insp-spd-val">${spd.toFixed(1)}×</span></div>
              <input class="studio-range" type="range" min="40" max="250" value="${Math.round(spd * 100)}" data-insp-speed="${esc(s.id)}" />
            </div>` : ''}

          <div class="toggle-grid" style="margin-top:12px;">
            <label class="toggle-row">
              <div class="toggle-copy">
                <span class="toggle-title">✦ Lueur Néon</span>
                <span class="toggle-sub">Halo lumineux optionnel</span>
              </div>
              <input type="checkbox" class="pro-switch" ${glow > 0 ? 'checked' : ''} data-insp-neon-toggle="${esc(s.id)}" />
            </label>
            <label class="toggle-row">
              <div class="toggle-copy">
                <span class="toggle-title">♪ Réactif musique</span>
                <span class="toggle-sub">Boosté quand Spotify joue</span>
              </div>
              <input type="checkbox" class="pro-switch" ${s.reactive ? 'checked' : ''} data-insp-reactive-toggle="${esc(s.id)}" />
            </label>
          </div>

          ${glow > 0 ? `
            <div style="margin-top:10px;">
              <div class="slider-head"><span class="studio-label" style="margin:0;">Intensité Néon</span><span class="slider-val" id="insp-glow-val">${glow}%</span></div>
              <input class="studio-range" type="range" min="10" max="100" value="${glow}" data-insp-glow="${esc(s.id)}" />
            </div>` : ''}
        </div>
      </div>

      <div class="stk-detail-footer">
        <button class="studio-action-btn ${!state.locked ? 'editing-on' : ''}" style="flex:1;" data-act="toggle-edit">
          ${!state.locked ? '✓ Terminer et verrouiller le bureau' : '✎ Déplacer / Pivoter sur le bureau'}
        </button>
      </div>
    `;
  }

  /* =========================================================================
   * ROCK-SOLID 60 FPS ROTATION ENGINE (zero snap-back, zero lag)
   * ========================================================================= */
  function updateDialDom(prefix, rot, flipX, flipY) {
    const rotText = `${rot > 0 ? '+' : ''}${rot}°`;
    const { x: hx, y: hy } = getHandleCoords(rot, 64);

    const handle = document.getElementById(`${prefix}-dial-handle`);
    if (handle) handle.setAttribute('transform', `translate(${hx.toFixed(1)}, ${hy.toFixed(1)})`);
    const needle = document.getElementById(`${prefix}-dial-needle`);
    if (needle) {
      needle.setAttribute('x2', hx.toFixed(1));
      needle.setAttribute('y2', hy.toFixed(1));
    }
    const badge = document.getElementById(`${prefix}-rot-badge`);
    if (badge) {
      badge.textContent = rotText;
      badge.classList.toggle('non-zero', rot !== 0);
    }
    const pill = document.getElementById(`${prefix}-rot-pill`);
    if (pill) {
      pill.textContent = rotText;
      pill.parentElement?.classList.toggle('is-zero', rot === 0);
    }
    const val = document.getElementById(`${prefix}-rot-val`);
    if (val) val.textContent = rotText;

    const dimBadge = document.getElementById(`${prefix}-dim-badge`);
    if (dimBadge) {
      const sz = prefix === 'insp' ? Math.round(getSelectedSticker()?.width || 150) : draft.size;
      dimBadge.textContent = `${sz} px · ${rotText}`;
    }

    const slider = prefix === 'insp'
      ? root.querySelector('[data-insp-rot]')
      : root.querySelector('[data-act="draft-rot"]');
    if (slider) slider.value = String(rot);

    // Highlight matching quick-preset chip without full DOM rebuild
    root.querySelectorAll(`[data-rot-set^="${prefix}:"]`).forEach((btn) => {
      if (btn.classList.contains('mini-chip')) {
        const deg = Number(btn.dataset.rotSet.split(':')[1]);
        btn.classList.toggle('selected', deg === rot);
      }
    });

    const wrap = document.getElementById(`${prefix}-visual-wrap`);
    const stage = wrap?.querySelector('.sticker-stage');
    if (stage) {
      stage.style.transform = buildStageTransform(rot, flipX, flipY);
    }
  }

  function updateVisualWrapOnly(prefix, item) {
    const wrap = document.getElementById(`${prefix}-visual-wrap`);
    if (wrap && item) wrap.innerHTML = window.renderStickerVisual(item);
  }

  let dialDrag = null; // { prefix, stageEl, pointerId }
  let rotSyncTimer = null;
  let rotCommitSeq = 0;
  let stageWheelTimer = null;

  function sendRotationLive(prefix, deg, commitNow = false) {
    const rot = normalizeDeg(deg);
    if (prefix === 'draft') {
      draft.rotation = rot;
      updateDialDom('draft', rot, draft.flipX, draft.flipY);
      return;
    }
    const cur = getSelectedSticker();
    if (!cur) return;
    cur.rotation = rot;
    updateDialDom('insp', rot, cur.flipX, cur.flipY);

    if (commitNow) {
      clearTimeout(rotSyncTimer);
      rotSyncTimer = null;
      const mySeq = ++rotCommitSeq;
      const targetId = cur.id;
      api.updateSticker(targetId, { rotation: rot }).then((s) => {
        if (mySeq === rotCommitSeq && !dialDrag) {
          state = s;
          // Update left master list tag cleanly without interrupting focus
          const card = root.querySelector(`[data-select-stk="${CSS.escape(targetId)}"] .stk-card-tags`);
          const updated = getSelectedSticker();
          if (card && updated) {
            const r2 = normalizeDeg(updated.rotation || 0);
            card.innerHTML = `${finishLabel(updated.finish || 'clean')}${r2 !== 0 ? ` · <strong>${r2 > 0 ? '+' : ''}${r2}°</strong>` : ''}${updated.anim && updated.anim !== 'none' ? ` · ${animLabel(updated.anim)}` : ''}`;
          }
        }
      });
    } else if (!rotSyncTimer) {
      rotSyncTimer = setTimeout(() => {
        rotSyncTimer = null;
        const latest = getSelectedSticker();
        if (latest) {
          // _live=true: fast single-window update, NEVER overwrites local Studio state while dragging!
          api.updateSticker(latest.id, { rotation: latest.rotation, _live: true });
        }
      }, 36);
    }
  }

  function angleFromPointer(stageEl, clientX, clientY, altKey) {
    const svg = stageEl.querySelector('.rot-dial-svg') || stageEl;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const deg = (Math.atan2(clientX - cx, -(clientY - cy)) * 180) / Math.PI;
    return snapAngle(deg, altKey);
  }

  // Drag ANYWHERE inside .preview-stage to rotate smoothly!
  root.addEventListener('pointerdown', (e) => {
    const stageEl = e.target.closest('[data-rot-stage]');
    if (!stageEl || e.button !== 0) return;
    e.preventDefault();
    const prefix = stageEl.dataset.rotStage;
    dialDrag = { prefix, stageEl, pointerId: e.pointerId };
    stageEl.classList.add('is-dragging');
    try { stageEl.setPointerCapture(e.pointerId); } catch {}
    sendRotationLive(prefix, angleFromPointer(stageEl, e.clientX, e.clientY, e.altKey), false);
  });

  window.addEventListener('pointermove', (e) => {
    if (!dialDrag) return;
    sendRotationLive(dialDrag.prefix, angleFromPointer(dialDrag.stageEl, e.clientX, e.clientY, e.altKey), false);
  });

  const finishDialDrag = (e) => {
    if (!dialDrag) return;
    const { prefix, stageEl, pointerId } = dialDrag;
    stageEl.classList.remove('is-dragging');
    try { stageEl.releasePointerCapture(pointerId); } catch {}
    dialDrag = null;
    const deg = e ? angleFromPointer(stageEl, e.clientX, e.clientY, e.altKey) : (prefix === 'draft' ? draft.rotation : getSelectedSticker()?.rotation || 0);
    sendRotationLive(prefix, deg, true);
  };

  window.addEventListener('pointerup', finishDialDrag);
  window.addEventListener('pointercancel', finishDialDrag);

  // Mouse wheel directly on the Studio preview stage to fine-rotate (±5°, Shift = ±15°)
  root.addEventListener(
    'wheel',
    (e) => {
      const stageEl = e.target.closest('[data-rot-stage]');
      if (!stageEl) return;
      e.preventDefault();
      const prefix = stageEl.dataset.rotStage;
      const step = e.shiftKey ? 15 : 5;
      const delta = e.deltaY > 0 ? step : -step;
      const base = prefix === 'draft' ? (draft.rotation || 0) : (getSelectedSticker()?.rotation || 0);
      const next = normalizeDeg(base + delta);
      sendRotationLive(prefix, next, false);
      clearTimeout(stageWheelTimer);
      stageWheelTimer = setTimeout(() => sendRotationLive(prefix, next, true), 180);
    },
    { passive: false }
  );

  /* =========================================================================
   * CLICK HANDLING
   * ========================================================================= */
  root.addEventListener('click', async (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) { activeTab = tabBtn.dataset.tab; render(); return; }

    // Select widget card in Master-Detail Widgets tab (ignore direct clicks on its switch)
    if (!e.target.closest('[data-toggle-key]')) {
      const wCard = e.target.closest('[data-select-widget]');
      if (wCard) {
        selectedWidgetId = wCard.dataset.selectWidget;
        render();
        return;
      }
    }

    const applyPal = e.target.closest('[data-apply-palette]');
    if (applyPal) {
      const p = PALETTES.find((x) => x.id === applyPal.dataset.applyPalette);
      if (p) {
        state = await api.updateConfig({ appearance: { accent: p.primary, style: p.style } });
        render();
      }
      return;
    }

    const styleBtn = e.target.closest('[data-style-choice]');
    if (styleBtn) { state = await api.updateConfig({ appearance: { style: styleBtn.dataset.styleChoice } }); render(); return; }

    const shapeBtn = e.target.closest('[data-shape-choice]');
    if (shapeBtn) { state = await api.updateConfig({ appearance: { shape: shapeBtn.dataset.shapeChoice } }); render(); return; }

    const borderBtn = e.target.closest('[data-border-choice]');
    if (borderBtn) { state = await api.updateConfig({ appearance: { borderMode: borderBtn.dataset.borderChoice } }); render(); return; }

    const fontBtn = e.target.closest('[data-font-choice]');
    if (fontBtn) { state = await api.updateConfig({ appearance: { fontScale: fontBtn.dataset.fontChoice } }); render(); return; }

    const lCols = e.target.closest('[data-launcher-cols]');
    if (lCols) { state = await api.updateConfig({ display: { launcher: { cols: Number(lCols.dataset.launcherCols) } } }); render(); return; }

    const agFilter = e.target.closest('[data-agents-filter]');
    if (agFilter) { state = await api.updateConfig({ display: { agents: { filterMode: agFilter.dataset.agentsFilter } } }); render(); return; }

    const agSort = e.target.closest('[data-agents-sort]');
    if (agSort) { state = await api.updateConfig({ display: { agents: { sortBy: agSort.dataset.agentsSort } } }); render(); return; }

    const agRef = e.target.closest('[data-agents-refresh]');
    if (agRef) { state = await api.updateConfig({ display: { agents: { refreshSec: Number(agRef.dataset.agentsRefresh) } } }); render(); return; }

    const rcEff = e.target.closest('[data-recap-effect]');
    if (rcEff) { state = await api.updateConfig({ display: { recap: { openedEffect: rcEff.dataset.recapEffect } } }); render(); return; }

    const rcAct = e.target.closest('[data-recap-action]');
    if (rcAct) {
      const act = rcAct.dataset.recapAction;
      if (act === 'open-latest' && typeof api.openRecap === 'function') await api.openRecap(null);
      else if (act === 'mark-unread' && typeof api.toggleRecapRead === 'function') await api.toggleRecapRead(null, false);
      else if (act === 'open-folder' && typeof api.openRecapsFolder === 'function') api.openRecapsFolder();
      return;
    }

    const mLay = e.target.closest('[data-media-layout]');
    if (mLay) {
      const nextLayout = mLay.dataset.mediaLayout;
      const dims = nextLayout === 'vinyl' ? { width: 264, height: 300 } : { width: 356, height: 214 };
      state = await api.updateConfig({
        display: { media: { layout: nextLayout } },
        widgets: { media: dims }
      });
      render();
      return;
    }

    const mCov = e.target.closest('[data-media-cover]');
    if (mCov) { state = await api.updateConfig({ display: { media: { coverStyle: mCov.dataset.mediaCover } } }); render(); return; }

    const mSpd = e.target.closest('[data-media-speed]');
    if (mSpd) { state = await api.updateConfig({ display: { media: { spinSpeed: mSpd.dataset.mediaSpeed } } }); render(); return; }

    const accBtn = e.target.closest('[data-accent]');
    if (accBtn) { state = await api.updateConfig({ appearance: { accent: accBtn.dataset.accent } }); render(); return; }

    const thBtn = e.target.closest('[data-theme-choice]');
    if (thBtn) { state = await api.updateConfig({ theme: thBtn.dataset.themeChoice }); render(); return; }

    // Quick rotation step (-90 / -15 / +15 / +90)
    const rotStepBtn = e.target.closest('[data-rot-step]');
    if (rotStepBtn) {
      const [prefix, deltaStr] = rotStepBtn.dataset.rotStep.split(':');
      const delta = Number(deltaStr);
      if (prefix === 'draft') {
        sendRotationLive('draft', (draft.rotation || 0) + delta, true);
      } else if (selectedStickerId) {
        const cur = getSelectedSticker();
        if (cur) sendRotationLive('insp', (cur.rotation || 0) + delta, true);
      }
      return;
    }

    // Quick rotation exact preset (-90 / -45 / 0 / +45 / +90 / 180)
    const rotSetBtn = e.target.closest('[data-rot-set]');
    if (rotSetBtn) {
      const [prefix, degStr] = rotSetBtn.dataset.rotSet.split(':');
      sendRotationLive(prefix, Number(degStr), true);
      return;
    }

    // Quick size preset (S / M / L / XL)
    const szSetBtn = e.target.closest('[data-size-set]');
    if (szSetBtn) {
      const [prefix, pxStr] = szSetBtn.dataset.sizeSet.split(':');
      const sz = Number(pxStr);
      if (prefix === 'draft') {
        draft.size = sz;
        render();
      } else if (selectedStickerId) {
        state = await api.updateSticker(selectedStickerId, { size: sz });
        render();
      }
      return;
    }

    // Select sticker card (ignore clicks directly on toggle switch)
    if (!e.target.closest('[data-stk-toggle]')) {
      const selCard = e.target.closest('[data-select-stk]');
      if (selCard) {
        selectedStickerId = selCard.dataset.selectStk;
        stickerView = 'inspect';
        render();
        return;
      }
    }

    const catBtn = e.target.closest('[data-cat]');
    if (catBtn) { activeCategory = catBtn.dataset.cat; render(); return; }

    const cmode = e.target.closest('[data-cmode]');
    if (cmode) {
      creatorMode = cmode.dataset.cmode;
      draft.kind = creatorMode;
      if (creatorMode === 'catalog') {
        refreshCatalog(true);
      } else if (creatorMode === 'builtin') {
        const b = window.BUILTIN_STICKERS[0];
        draft.value = b.id; draft.name = b.name; draft.anim = b.defaultAnim;
        draft.color = b.defaultColor || draft.color;
        draft.color2 = b.defaultColor2 || draft.color2;
      } else if (creatorMode === 'text') {
        draft.value = 'JINX // 26'; draft.name = 'JINX // 26'; draft.anim = 'flicker';
      } else if (creatorMode === 'image') {
        draft.value = ''; draft.srcUrl = ''; draft.name = ''; draft.anim = 'none';
      }
      render();
      return;
    }

    const zoomBtn = e.target.closest('[data-zoom-cat-stk]');
    if (zoomBtn) {
      e.stopPropagation();
      const id = zoomBtn.dataset.zoomCatStk;
      const it = catItemsById.get(id) || getFavoriteCatalog().find((f) => f && f.id === id);
      if (!it) return;
      document.getElementById('cat-lightbox')?.remove();
      const lb = document.createElement('div');
      lb.id = 'cat-lightbox';
      lb.className = 'cat-lightbox';
      const fav = isFavSticker(it.id);
      lb.innerHTML = `
        <div class="cat-lightbox-card">
          <div class="cat-lightbox-stage"><img src="${esc(it.u || it.th)}" alt="" class="${it.px ? 'is-pixelated' : ''}" /></div>
          <div class="cat-lightbox-title">${esc(it.n)}</div>
          <div class="cat-lightbox-sub">${esc(styleShortLabel(it.s))}${it.l ? ` · ${esc(it.l)}` : ''}${it.a ? ' · Animé' : ''}</div>
          <div class="cat-lightbox-actions">
            <button class="pill-btn" data-lb-add="${esc(it.id)}">+ Poser sur le bureau</button>
            <button class="seg-btn" data-lb-close="1">Fermer</button>
          </div>
        </div>
      `;
      lb.addEventListener('click', async (ev) => {
        if (ev.target === lb || ev.target.closest('[data-lb-close]')) {
          lb.remove();
          return;
        }
        const addBtn = ev.target.closest('[data-lb-add]');
        if (addBtn && typeof api.addCatalogSticker === 'function') {
          addBtn.textContent = 'Téléchargement…';
          addBtn.disabled = true;
          state = await api.addCatalogSticker(addBtn.dataset.lbAdd);
          lb.remove();
          selectedStickerId = state.stickers?.[state.stickers.length - 1]?.id || null;
          stickerView = 'inspect';
          render();
        }
      });
      document.body.appendChild(lb);
      return;
    }

    const favBtn = e.target.closest('[data-fav-cat-stk]');
    if (favBtn) {
      e.stopPropagation();
      const id = favBtn.dataset.favCatStk;
      const curFavs = getFavoriteCatalog();
      const exists = curFavs.some((f) => f && f.id === id);
      let nextFavs;
      if (exists) {
        nextFavs = curFavs.filter((f) => f && f.id !== id);
      } else {
        const it = catItemsById.get(id);
        if (!it) return;
        nextFavs = [{ id: it.id, n: it.n, s: it.s, l: it.l, u: it.u, th: it.th, a: Boolean(it.a), px: Boolean(it.px) }, ...curFavs].slice(0, 120);
      }
      state.favoriteCatalog = nextFavs;
      api.updateConfig({ favoriteCatalog: nextFavs });
      updateCatalogDom(true);
      return;
    }

    const uniTab = e.target.closest('[data-cat-uni]');
    if (uniTab) {
      catUniverse = uniTab.dataset.catUni;
      if (catUniverse === 'favorites') {
        updateCatalogDom(false);
      } else {
        updateCatalogDom(true);
      }
      return;
    }

    const uniChip = e.target.closest('[data-uni-chip]');
    if (uniChip) {
      const [uniId, idxStr] = uniChip.dataset.uniChip.split(':');
      const uni = (state.stickerCatalogMeta?.universes || []).find((u) => u.id === uniId);
      const chip = uni?.chips?.[Number(idxStr)];
      if (chip) {
        catActiveChip = uniChip.dataset.uniChip;
        catQuery.mode = '';
        catQuery.style = chip.style || 'all';
        catQuery.q = chip.q || '';
        catQuery.license = chip.license || 'all';
        if (chip.animFilter) catQuery.animFilter = chip.animFilter;
        catQuery.page = 1;
        const inp = document.getElementById('cat-search');
        if (inp) inp.value = catQuery.q;
        const clr = document.getElementById('cat-search-clear');
        if (clr) clr.classList.toggle('is-visible', Boolean(catQuery.q));
        refreshCatalog(false);
      }
      return;
    }

    const recentBtn = e.target.closest('[data-recent-q]');
    if (recentBtn) {
      const qVal = recentBtn.dataset.recentQ;
      if (catUniverse === 'favorites') catUniverse = 'popular';
      catActiveChip = '';
      catQuery.mode = '';
      catQuery.style = 'all';
      catQuery.license = 'all';
      catQuery.q = qVal;
      catQuery.page = 1;
      const inp = document.getElementById('cat-search');
      if (inp) inp.value = qVal;
      const clr = document.getElementById('cat-search-clear');
      if (clr) clr.classList.toggle('is-visible', true);
      refreshCatalog(false);
      return;
    }

    const animBtn = e.target.closest('[data-cat-anim]');
    if (animBtn) {
      catQuery.animFilter = animBtn.dataset.catAnim;
      catQuery.page = 1;
      root.querySelectorAll('[data-cat-anim]').forEach((b) => b.classList.toggle('active', b.dataset.catAnim === catQuery.animFilter));
      refreshCatalog(false);
      return;
    }

    const catStyleBtn = e.target.closest('[data-cat-style]');
    if (catStyleBtn) {
      if (catUniverse === 'favorites') catUniverse = 'popular';
      catActiveChip = '';
      catQuery.mode = '';
      catQuery.style = catStyleBtn.dataset.catStyle;
      catQuery.license = 'all';
      catQuery.page = 1;
      refreshCatalog(false);
      return;
    }

    const catLicBtn = e.target.closest('[data-cat-lic]');
    if (catLicBtn) {
      catActiveChip = '';
      catQuery.mode = '';
      catQuery.license = catLicBtn.dataset.catLic;
      catQuery.page = 1;
      if (catQuery.style === 'live') {
        catQuery.q = '';
        const inp = document.getElementById('cat-search');
        if (inp) inp.value = '';
        const clr = document.getElementById('cat-search-clear');
        if (clr) clr.classList.remove('is-visible');
      }
      refreshCatalog(false);
      return;
    }

    const catPageBtn = e.target.closest('[data-cat-page]');
    if (catPageBtn && !catPageBtn.disabled) {
      catQuery.page = Number(catPageBtn.dataset.catPage) || 1;
      refreshCatalog(false);
      return;
    }

    const addCatBtn = e.target.closest('[data-add-cat-stk]');
    if (addCatBtn && typeof api.addCatalogSticker === 'function') {
      addCatBtn.classList.add('is-loading');
      const lbl = addCatBtn.querySelector('.lib-sticker-name');
      if (lbl) lbl.textContent = 'Téléchargement…';
      state = await api.addCatalogSticker(addCatBtn.dataset.addCatStk);
      selectedStickerId = state.stickers?.[state.stickers.length - 1]?.id || null;
      stickerView = 'inspect';
      render();
      return;
    }

    const presetTile = e.target.closest('[data-pick-preset]');
    if (presetTile) {
      const b = window.BUILTIN_STICKERS.find((x) => x.id === presetTile.dataset.pickPreset);
      if (b) {
        draft.value = b.id;
        draft.name = b.name;
        draft.anim = b.defaultAnim;
        if (b.defaultColor) draft.color = b.defaultColor;
        if (b.defaultColor2) draft.color2 = b.defaultColor2;
        render();
      }
      return;
    }

    const dFin = e.target.closest('[data-draft-finish]');
    if (dFin) { draft.finish = dFin.dataset.draftFinish; render(); return; }

    const dAnim = e.target.closest('[data-draft-anim]');
    if (dAnim) { draft.anim = dAnim.dataset.draftAnim; render(); return; }

    const dSw = e.target.closest('[data-draft-swatch]');
    if (dSw) {
      draft.color = dSw.dataset.draftSwatch;
      render();
      return;
    }

    const iSw = e.target.closest('[data-insp-swatch]');
    if (iSw && selectedStickerId) {
      state = await api.updateSticker(selectedStickerId, { color: iSw.dataset.inspSwatch });
      render();
      return;
    }

    const dPal = e.target.closest('[data-draft-palette]');
    if (dPal) {
      const p = PALETTES.find((x) => x.id === dPal.dataset.draftPalette);
      if (p) { draft.color = p.primary; draft.color2 = p.secondary; render(); }
      return;
    }

    const iFin = e.target.closest('[data-insp-finish]');
    if (iFin && selectedStickerId) {
      state = await api.updateSticker(selectedStickerId, { finish: iFin.dataset.inspFinish });
      render();
      return;
    }

    const iAnim = e.target.closest('[data-insp-anim]');
    if (iAnim && selectedStickerId) {
      state = await api.updateSticker(selectedStickerId, { anim: iAnim.dataset.inspAnim });
      render();
      return;
    }

    const iPal = e.target.closest('[data-insp-palette]');
    if (iPal && selectedStickerId) {
      const p = PALETTES.find((x) => x.id === iPal.dataset.inspPalette);
      if (p) {
        state = await api.updateSticker(selectedStickerId, { color: p.primary, color2: p.secondary });
        render();
      }
      return;
    }

    const delBtn = e.target.closest('[data-stk-del]');
    if (delBtn) {
      state = await api.deleteSticker(delBtn.dataset.stkDel);
      selectedStickerId = state.stickers?.[0]?.id || null;
      stickerView = selectedStickerId ? 'inspect' : 'create';
      render();
      return;
    }

    const dupBtn = e.target.closest('[data-stk-dup]');
    if (dupBtn && typeof api.duplicateSticker === 'function') {
      state = await api.duplicateSticker(dupBtn.dataset.stkDup);
      selectedStickerId = state.stickers?.[state.stickers.length - 1]?.id || selectedStickerId;
      render();
      return;
    }

    const reordBtn = e.target.closest('[data-stk-reorder]');
    if (reordBtn && typeof api.reorderSticker === 'function') {
      const [id, dir] = reordBtn.dataset.stkReorder.split(':');
      state = await api.reorderSticker(id, dir);
      render();
      return;
    }

    const switchGrpBtn = e.target.closest('[data-switch-group]');
    if (switchGrpBtn && typeof api.switchStickerGroup === 'function') {
      const idx = Number(switchGrpBtn.dataset.switchGroup);
      renamingGroupIdx = null;
      state = await api.switchStickerGroup(idx);
      selectedStickerId = state.stickers?.[0]?.id || null;
      stickerView = selectedStickerId ? 'inspect' : 'create';
      render();
      return;
    }

    const renGrpBtn = e.target.closest('[data-rename-group]');
    if (renGrpBtn) {
      const idx = Number(renGrpBtn.dataset.renameGroup);
      renamingGroupIdx = renamingGroupIdx === idx ? null : idx;
      render();
      const inp = document.getElementById('stk-grp-rename-input');
      if (inp) { inp.focus(); inp.select(); }
      return;
    }

    const saveGrpBtn = e.target.closest('[data-save-group-name]');
    if (saveGrpBtn && typeof api.renameStickerGroup === 'function') {
      const idx = Number(saveGrpBtn.dataset.saveGroupName);
      const inp = document.getElementById('stk-grp-rename-input');
      const newName = String(inp?.value || '').trim();
      renamingGroupIdx = null;
      if (newName) {
        state = await api.renameStickerGroup(idx, newName);
      }
      render();
      return;
    }

    if (e.target.closest('[data-cancel-group-name]')) {
      renamingGroupIdx = null;
      render();
      return;
    }

    // --- Actions Créateur de Fond Sticker-Bomb ---
    if (e.target.closest('[data-act="open-bomb"]')) {
      stickerView = 'bomb';
      bombStatus = '';
      render();
      refreshBombWallpapers();
      if (!bombCatalogItems.length) refreshBombCatalog();
      return;
    }

    if (e.target.closest('[data-act="close-bomb"]')) {
      stickerView = selectedStickerId ? 'inspect' : 'create';
      render();
      return;
    }

    const bombStyleBtn = e.target.closest('[data-bomb-style]');
    if (bombStyleBtn) {
      bombStyle = bombStyleBtn.dataset.bombStyle;
      render();
      refreshBombCatalog();
      return;
    }

    const bombToggleBtn = e.target.closest('[data-bomb-toggle-cat]');
    if (bombToggleBtn) {
      const id = bombToggleBtn.dataset.bombToggleCat;
      const existsIdx = bombSelection.findIndex((x) => x.id === id);
      if (existsIdx >= 0) {
        bombSelection.splice(existsIdx, 1);
      } else {
        const it = bombCatalogItems.find((x) => x.id === id);
        if (it) bombSelection.push({ id: it.id, name: it.n || 'Sticker', url: it.u, thumb: it.th || it.u });
      }
      render();
      return;
    }

    const bombRemBtn = e.target.closest('[data-bomb-remove]');
    if (bombRemBtn) {
      const id = bombRemBtn.dataset.bombRemove;
      bombSelection = bombSelection.filter((x) => x.id !== id);
      render();
      return;
    }

    if (e.target.closest('[data-bomb-clear]')) {
      bombSelection = [];
      bombStatus = '';
      render();
      return;
    }

    if (e.target.closest('[data-bomb-add-active]')) {
      const existingIds = new Set(bombSelection.map((x) => x.id));
      let added = 0;
      for (const s of state.stickers || []) {
        if (s.kind === 'image' && (s.srcUrl || s.value) && !existingIds.has(s.id)) {
          bombSelection.push({ id: s.id, name: s.name || 'Sticker', value: s.value, srcUrl: s.srcUrl, thumb: s.srcUrl });
          existingIds.add(s.id);
          added++;
        }
      }
      bombStatus = added ? `✅ ${added} sticker(s) du groupe actif ajouté(s) !` : 'ℹ️ Aucun nouveau sticker image dans le groupe actif.';
      render();
      return;
    }

    if (e.target.closest('[data-bomb-add-favs]')) {
      const favIds = Array.isArray(state.favoriteCatalog) ? state.favoriteCatalog : [];
      if (!favIds.length) {
        bombStatus = 'ℹ️ Tu n’as pas encore de stickers favoris (★) dans le catalogue.';
        render();
        return;
      }
      const existingIds = new Set(bombSelection.map((x) => x.id));
      const res = await api.queryStickerCatalog({ favIds, page: 1, pageSize: 120 });
      let added = 0;
      for (const it of res?.items || []) {
        if (it?.u && !existingIds.has(it.id)) {
          bombSelection.push({ id: it.id, name: it.n || 'Favori', url: it.u, thumb: it.th || it.u });
          existingIds.add(it.id);
          added++;
        }
      }
      bombStatus = `✅ ${added} sticker(s) favoris ajouté(s) !`;
      render();
      return;
    }

    const bombRandBtn = e.target.closest('[data-bomb-add-random]');
    if (bombRandBtn && typeof api.queryStickerCatalog === 'function') {
      const want = Number(bombRandBtn.dataset.bombAddRandom) || 30;
      const res = await api.queryStickerCatalog({
        q: bombQuery,
        style: bombStyle,
        license: 'all',
        animOnly: false,
        page: 1,
        pageSize: 180
      });
      const pool = (res?.items || []).filter((it) => it?.u && !String(it.u).includes('7tv.app'));
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const existingIds = new Set(bombSelection.map((x) => x.id));
      let added = 0;
      for (const it of pool) {
        if (added >= want) break;
        if (!existingIds.has(it.id)) {
          bombSelection.push({ id: it.id, name: it.n || 'Sticker', url: it.u, thumb: it.th || it.u });
          existingIds.add(it.id);
          added++;
        }
      }
      bombStatus = `🎲 ${added} stickers ajoutés à ta composition !`;
      render();
      return;
    }

    const bombGenBtn = e.target.closest('[data-bomb-generate]');
    if (bombGenBtn && typeof api.createStickerBomb === 'function' && !bombGenerating) {
      const applyNow = bombGenBtn.dataset.bombGenerate === 'apply';
      bombGenerating = true;
      bombStatus = '⏳ Téléchargement des stickers et rendu HD 2560×1600 en cours...';
      render();
      try {
        const res = await api.createStickerBomb({
          name: bombName,
          items: bombSelection,
          density: bombDensity,
          colorMode: bombColorMode,
          whiteRim: bombWhiteRim,
          applyNow
        });
        if (res?.ok) {
          bombWallpapers = res.wallpapers || bombWallpapers;
          bombStatus = applyNow
            ? `✅ Fond « ${res.fileName} » généré (${res.totalPlaced} stickers) et appliqué sur ton bureau !`
            : `✅ Fond « ${res.fileName} » enregistré dans Mes-Fonds !`;
        } else {
          bombStatus = `❌ ${res?.error || 'Erreur lors de la génération.'}`;
        }
      } finally {
        bombGenerating = false;
        render();
      }
      return;
    }

    const bombApplyBtn = e.target.closest('[data-bomb-apply-wp]');
    if (bombApplyBtn && typeof api.applyBombWallpaper === 'function') {
      const fn = bombApplyBtn.dataset.bombApplyWp;
      const res = await api.applyBombWallpaper(fn);
      bombStatus = res?.ok ? `✅ Fond « ${fn} » appliqué sur ton bureau !` : `❌ ${res?.error || 'Impossible d’appliquer ce fond.'}`;
      render();
      return;
    }

    if (e.target.closest('[data-bomb-open-folder]') && typeof api.openBombFolder === 'function') {
      await api.openBombFolder();
      return;
    }

    const mScaleBtn = e.target.closest('[data-media-scale]');
    if (mScaleBtn) {
      const pct = Math.max(80, Math.min(220, Number(mScaleBtn.dataset.mediaScale) || 100));
      const isVinyl = (state.display?.media?.layout || 'vinyl') === 'vinyl';
      const w = Math.round((isVinyl ? 264 : 328) * (pct / 100));
      const h = Math.round((isVinyl ? 300 : 178) * (pct / 100));
      state = await api.updateConfig({ widgets: { media: { width: w, height: h, enabled: true } } });
      render();
      return;
    }

    const upscaleBtn = e.target.closest('[data-upscale-stk]');
    if (upscaleBtn && typeof api.upscaleSticker === 'function') {
      upscaleBtn.textContent = '⏳ Upscaling HD…';
      upscaleBtn.disabled = true;
      state = await api.upscaleSticker(upscaleBtn.dataset.upscaleStk);
      render();
      return;
    }

    const sharpBtn = e.target.closest('[data-insp-sharp]');
    if (sharpBtn && selectedStickerId) {
      const sh = sharpBtn.dataset.inspSharp;
      state = await api.updateSticker(selectedStickerId, { sharpness: sh, pixelated: sh === 'pixel' });
      render();
      return;
    }

    const cropBtn = e.target.closest('[data-insp-crop]');
    if (cropBtn && selectedStickerId) {
      state = await api.updateSticker(selectedStickerId, { cropShape: cropBtn.dataset.inspCrop });
      render();
      return;
    }

    const addLibBtn = e.target.closest('[data-add-lib-stk]');
    if (addLibBtn && typeof api.addLibrarySticker === 'function') {
      state = await api.addLibrarySticker(addLibBtn.dataset.addLibStk);
      selectedStickerId = state.stickers?.[state.stickers.length - 1]?.id || null;
      stickerView = 'inspect';
      render();
      return;
    }

    const applyProf = e.target.closest('[data-apply-profile]');
    if (applyProf && typeof api.applyProfile === 'function') {
      state = await api.applyProfile(applyProf.dataset.applyProfile);
      render();
      return;
    }

    const delProf = e.target.closest('[data-del-profile]');
    if (delProf && typeof api.deleteProfile === 'function') {
      state = await api.deleteProfile(delProf.dataset.delProfile);
      render();
      return;
    }

    const actBtn = e.target.closest('[data-act]');
    if (!actBtn) return;
    const act = actBtn.dataset.act;

    if (act === 'toggle-edit') {
      state = await api.toggleEditMode();
      render();
    } else if (act === 'reset-pos') {
      state = await api.resetPositions();
      render();
    } else if (act === 'open-creator') {
      stickerView = 'create';
      if (creatorMode === 'catalog') refreshCatalog(true);
      render();
    } else if (act === 'cat-surprise') {
      if (catUniverse === 'favorites') catUniverse = 'popular';
      catActiveChip = '';
      catQuery.mode = 'random';
      catQuery.page = 1;
      refreshCatalog(false);
    } else if (act === 'cat-clear-search') {
      catQuery.q = '';
      catQuery.mode = '';
      catQuery.page = 1;
      catActiveChip = '';
      const inp = document.getElementById('cat-search');
      if (inp) { inp.value = ''; inp.focus(); }
      const clr = document.getElementById('cat-search-clear');
      if (clr) clr.classList.remove('is-visible');
      refreshCatalog(false);
    } else if (act === 'cat-clear-recents') {
      state.recentStickerSearches = [];
      api.updateConfig({ recentStickerSearches: [] });
      updateCatalogDom(true);
    } else if (act === 'cat-reset-all') {
      if (catUniverse === 'favorites') catUniverse = 'popular';
      catActiveChip = '';
      catQuery = { q: '', style: 'all', license: 'all', animFilter: 'all', mode: '', page: 1 };
      const inp = document.getElementById('cat-search');
      if (inp) inp.value = '';
      const clr = document.getElementById('cat-search-clear');
      if (clr) clr.classList.remove('is-visible');
      root.querySelectorAll('[data-cat-anim]').forEach((b) => b.classList.toggle('active', b.dataset.catAnim === 'all'));
      refreshCatalog(false);
    } else if (act === 'draft-flip') {
      draft.flipX = !draft.flipX;
      render();
    } else if (act === 'draft-flipy') {
      draft.flipY = !draft.flipY;
      render();
    } else if (act === 'insp-flip' && selectedStickerId) {
      const cur = getSelectedSticker();
      if (cur) {
        state = await api.updateSticker(selectedStickerId, { flipX: !cur.flipX });
        render();
      }
    } else if (act === 'insp-flipy' && selectedStickerId) {
      const cur = getSelectedSticker();
      if (cur) {
        state = await api.updateSticker(selectedStickerId, { flipY: !cur.flipY });
        render();
      }
    } else if (act === 'save-profile' && typeof api.saveProfile === 'function') {
      const inp = document.getElementById('new-profile-name');
      const name = inp ? inp.value.trim() : '';
      state = await api.saveProfile(name || 'Mon Setup Perso');
      render();
    } else if (act === 'open-stk-folder' && typeof api.openStickerFolder === 'function') {
      api.openStickerFolder();
    } else if (act === 'pick-image') {
      const res = await api.pickStickerImage();
      if (res) {
        draft.value = res.fileName;
        draft.name = res.displayName;
        draft.srcUrl = res.srcUrl;
        render();
      }
    } else if (act === 'confirm-create-sticker') {
      const payload = {
        name: (creatorMode === 'text' ? draft.value : draft.name) || 'Sticker',
        kind: creatorMode,
        value: draft.value,
        anim: draft.anim,
        finish: draft.finish,
        color: draft.color,
        color2: draft.color2,
        glow: draft.glow,
        speed: draft.speed,
        flipX: draft.flipX,
        flipY: draft.flipY,
        reactive: draft.reactive,
        size: draft.size,
        opacity: draft.opacity,
        rotation: draft.rotation
      };
      if (creatorMode === 'image' && !draft.value) return;
      if (creatorMode === 'text' && !String(draft.value || '').trim()) return;
      state = await api.addSticker(payload);
      selectedStickerId = state.stickers[state.stickers.length - 1]?.id || null;
      stickerView = 'inspect';
      render();
    }
  });

  /* =========================================================================
   * CHANGE & LIVE INPUT HANDLING
   * ========================================================================= */
  root.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.dataset.moduleToggle && typeof api.toggleModule === 'function') {
      state = await api.toggleModule(el.dataset.moduleToggle, el.checked);
      render();
      return;
    }
    if (el.dataset.toggleKey) {
      const parts = el.dataset.toggleKey.split('.');
      if (parts[0] === 'root') {
        state = await api.updateConfig({ [parts[1]]: el.checked });
      } else if (parts[0] === 'widget') {
        selectedWidgetId = parts[1];
        state = await api.updateConfig({ widgets: { [parts[1]]: { enabled: el.checked } } });
      } else if (parts[0] === 'widgetProp') {
        const wid = parts[1];
        const prop = parts[2];
        state = await api.updateConfig({ widgets: { [wid]: { [prop]: el.checked } } });
      } else if (parts[0] === 'display') {
        const patch = { display: { [parts[1]]: { [parts[2]]: el.checked } } };
        if (el.checked && state.widgets?.[parts[1]] && !state.widgets[parts[1]].enabled) {
          patch.widgets = { [parts[1]]: { enabled: true } };
        }
        state = await api.updateConfig(patch);
      }
      render();
      return;
    }
    if (el.dataset.act === 'media-scale') {
      const pct = Math.max(80, Math.min(220, Number(el.value) || 100));
      const isVinyl = (state.display?.media?.layout || 'vinyl') === 'vinyl';
      const w = Math.round((isVinyl ? 264 : 328) * (pct / 100));
      const h = Math.round((isVinyl ? 300 : 178) * (pct / 100));
      state = await api.updateConfig({ widgets: { media: { width: w, height: h, enabled: true } } });
      render();
      return;
    }
    if (el.dataset.act === 'accent-picker') {
      state = await api.updateConfig({ appearance: { accent: el.value } });
      render();
      return;
    }
    if (el.dataset.act === 'draft-color-picker') {
      draft.color = el.value;
      render();
      return;
    }
    if (el.dataset.act === 'draft-color2-picker') {
      draft.color2 = el.value;
      render();
      return;
    }
    if (el.dataset.act === 'insp-color-picker' && selectedStickerId) {
      state = await api.updateSticker(selectedStickerId, { color: el.value });
      render();
      return;
    }
    if (el.dataset.act === 'insp-color2-picker' && selectedStickerId) {
      state = await api.updateSticker(selectedStickerId, { color2: el.value });
      render();
      return;
    }
    if (el.dataset.act === 'draft-neon-toggle') {
      draft.glow = el.checked ? 35 : 0;
      render();
      return;
    }
    if (el.dataset.act === 'draft-reactive-toggle') {
      draft.reactive = el.checked;
      render();
      return;
    }
    if (el.dataset.inspNeonToggle) {
      state = await api.updateSticker(el.dataset.inspNeonToggle, { glow: el.checked ? 35 : 0 });
      render();
      return;
    }
    if (el.dataset.inspReactiveToggle) {
      state = await api.updateSticker(el.dataset.inspReactiveToggle, { reactive: el.checked });
      render();
      return;
    }
    if (el.dataset.stkToggle) {
      state = await api.updateSticker(el.dataset.stkToggle, { enabled: el.checked });
      render();
      return;
    }
    if (el.dataset.inspName) {
      state = await api.updateSticker(el.dataset.inspName, { name: el.value.trim() || 'Sticker' });
      render();
      return;
    }
    if (el.dataset.inspRot) {
      sendRotationLive('insp', Number(el.value), true);
      return;
    }
    if (el.dataset.act === 'draft-rot') {
      sendRotationLive('draft', Number(el.value), true);
      return;
    }
    if (el.dataset.inspSize) {
      state = await api.updateSticker(el.dataset.inspSize, { size: Number(el.value) });
      render();
      return;
    }
    if (el.dataset.inspOp) {
      state = await api.updateSticker(el.dataset.inspOp, { opacity: Number(el.value) / 100 });
      return;
    }
    if (el.dataset.inspGlow) {
      state = await api.updateSticker(el.dataset.inspGlow, { glow: Number(el.value) });
      return;
    }
    if (el.dataset.inspSpeed) {
      state = await api.updateSticker(el.dataset.inspSpeed, { speed: Number(el.value) / 100 });
    }
  });

  root.addEventListener('input', async (e) => {
    const el = e.target;
    if (el.id === 'cat-search') {
      catQuery.q = el.value;
      catQuery.mode = '';
      catQuery.page = 1;
      catActiveChip = '';
      const clr = document.getElementById('cat-search-clear');
      if (clr) clr.classList.toggle('is-visible', Boolean(el.value));
      clearTimeout(catSearchTimer);
      clearTimeout(catRecentTimer);
      catSearchTimer = setTimeout(() => refreshCatalog(false), 160);
      if (el.value.trim().length >= 2) {
        catRecentTimer = setTimeout(() => recordRecentSearch(el.value), 1200);
      }
      return;
    }
    if (el.id === 'lib-search') {
      libSearch = el.value;
      const grid = document.getElementById('lib-sticker-grid');
      if (grid) grid.innerHTML = renderLibraryGridHtml();
      return;
    }
    if (el.id === 'draft-text') {
      draft.value = el.value;
      draft.name = el.value.slice(0, 22);
      updateVisualWrapOnly('draft', { ...draft, kind: creatorMode });
      return;
    }
    if (el.dataset.act === 'draft-color-picker') {
      draft.color = el.value;
      updateVisualWrapOnly('draft', { ...draft, kind: creatorMode });
      return;
    }
    if (el.dataset.act === 'insp-color-picker' && selectedStickerId) {
      const cur = getSelectedSticker();
      if (cur) {
        cur.color = el.value;
        updateVisualWrapOnly('insp', cur);
        api.updateSticker(selectedStickerId, { color: el.value, _live: true });
      }
      return;
    }
    if (el.dataset.act === 'media-scale') {
      const pct = Math.max(80, Math.min(220, Number(el.value) || 100));
      const isVinyl = (state.display?.media?.layout || 'vinyl') === 'vinyl';
      const w = Math.round((isVinyl ? 264 : 328) * (pct / 100));
      const h = Math.round((isVinyl ? 300 : 178) * (pct / 100));
      const lbl = document.getElementById('media-scale-val');
      if (lbl) lbl.textContent = `${pct}% (${w} px)`;
      clearTimeout(mediaScaleTimer);
      mediaScaleTimer = setTimeout(async () => {
        state = await api.updateConfig({ widgets: { media: { width: w, height: h, enabled: true } } });
      }, 65);
      return;
    }
    if (el.dataset.act === 'bg-opacity') {
      const v = document.getElementById('val-bg-op');
      if (v) v.textContent = `${el.value}%`;
      state = await api.updateConfig({ appearance: { bgOpacity: Number(el.value) / 100 } });
      return;
    }
    if (el.dataset.act === 'agents-max') {
      const v = document.getElementById('agents-max-val');
      if (v) v.textContent = String(el.value);
      state = await api.updateConfig({ display: { agents: { maxAgents: Number(el.value) } } });
      return;
    }
    if (el.dataset.act === 'agents-log-limit') {
      const v = document.getElementById('agents-log-val');
      if (v) v.textContent = String(el.value);
      state = await api.updateConfig({ display: { agents: { activityLogLimit: Number(el.value) } } });
      return;
    }
    if (el.dataset.act === 'draft-rot') {
      sendRotationLive('draft', Number(el.value), false);
      return;
    }
    if (el.dataset.act === 'draft-size') {
      draft.size = Number(el.value);
      const v = document.getElementById('draft-sz-val');
      if (v) v.textContent = `${draft.size} px`;
      return;
    }
    if (el.dataset.act === 'draft-op') {
      draft.opacity = Number(el.value) / 100;
      const v = document.getElementById('draft-op-val');
      if (v) v.textContent = `${el.value}%`;
      const stage = document.querySelector('#draft-visual-wrap .sticker-stage');
      if (stage) stage.style.opacity = String(draft.opacity);
      return;
    }
    if (el.dataset.act === 'draft-glow') {
      draft.glow = Number(el.value);
      const v = document.getElementById('draft-glow-val');
      if (v) v.textContent = `${draft.glow}%`;
      updateVisualWrapOnly('draft', { ...draft, kind: creatorMode });
      return;
    }
    if (el.dataset.act === 'draft-speed') {
      draft.speed = Number(el.value) / 100;
      const v = document.getElementById('draft-spd-val');
      if (v) v.textContent = `${draft.speed.toFixed(1)}×`;
      updateVisualWrapOnly('draft', { ...draft, kind: creatorMode });
      return;
    }
    if (el.dataset.inspSize) {
      const sz = Number(el.value);
      const v = document.getElementById('insp-sz-val');
      if (v) v.textContent = `${sz} px`;
      const cur = getSelectedSticker();
      if (cur) {
        cur.width = sz;
        cur.height = sz;
        const dim = document.getElementById('insp-dim-badge');
        if (dim) {
          const rot = normalizeDeg(cur.rotation || 0);
          dim.textContent = `${sz} px · ${rot > 0 ? '+' : ''}${rot}°`;
        }
      }
      api.updateSticker(el.dataset.inspSize, { size: sz, _live: true });
      return;
    }
    if (el.dataset.inspOp) {
      const op = Number(el.value) / 100;
      const v = document.getElementById('insp-op-val');
      if (v) v.textContent = `${el.value}%`;
      const cur = getSelectedSticker();
      if (cur) cur.opacity = op;
      const stage = document.querySelector('#insp-visual-wrap .sticker-stage');
      if (stage) stage.style.opacity = String(op);
      api.updateSticker(el.dataset.inspOp, { opacity: op, _live: true });
      return;
    }
    if (el.dataset.inspRot) {
      sendRotationLive('insp', Number(el.value), false);
      return;
    }
    if (el.dataset.inspGlow) {
      const g = Number(el.value);
      const v = document.getElementById('insp-glow-val');
      if (v) v.textContent = `${g}%`;
      const cur = getSelectedSticker();
      if (cur) cur.glow = g;
      api.updateSticker(el.dataset.inspGlow, { glow: g, _live: true });
      updateVisualWrapOnly('insp', cur);
      return;
    }
    if (el.dataset.inspSpeed) {
      const sp = Number(el.value) / 100;
      const v = document.getElementById('insp-spd-val');
      if (v) v.textContent = `${sp.toFixed(1)}×`;
      const cur = getSelectedSticker();
      if (cur) cur.speed = sp;
      api.updateSticker(el.dataset.inspSpeed, { speed: sp, _live: true });
      updateVisualWrapOnly('insp', cur);
    }
  });

  let bombSearchTimer = null;
  root.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'bomb-name-input') { bombName = el.value; return; }
    if (el.id === 'bomb-search-input') {
      bombQuery = el.value;
      clearTimeout(bombSearchTimer);
      bombSearchTimer = setTimeout(() => refreshBombCatalog(), 220);
      return;
    }
    if (el.id === 'bomb-density-select') { bombDensity = el.value; return; }
    if (el.id === 'bomb-color-select') { bombColorMode = el.value; return; }
    if (el.id === 'bomb-rim-check') { bombWhiteRim = Boolean(el.checked); return; }
  });
  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'bomb-density-select') { bombDensity = el.value; return; }
    if (el.id === 'bomb-color-select') { bombColorMode = el.value; return; }
    if (el.id === 'bomb-rim-check') { bombWhiteRim = Boolean(el.checked); return; }
  });

  root.addEventListener('dblclick', (e) => {
    const grpBtn = e.target.closest('[data-switch-group]');
    if (grpBtn) {
      renamingGroupIdx = Number(grpBtn.dataset.switchGroup);
      render();
      const inp = document.getElementById('stk-grp-rename-input');
      if (inp) { inp.focus(); inp.select(); }
    }
  });

  root.addEventListener('keydown', async (e) => {
    if (e.target && e.target.id === 'stk-grp-rename-input') {
      if (e.key === 'Enter' && typeof api.renameStickerGroup === 'function') {
        e.preventDefault();
        const idx = renamingGroupIdx;
        const newName = String(e.target.value || '').trim();
        renamingGroupIdx = null;
        if (idx !== null && newName) {
          state = await api.renameStickerGroup(idx, newName);
        }
        render();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        renamingGroupIdx = null;
        render();
      }
    }
  });

  api.onConfigUpdated((newCfg) => {
    if (dialDrag) return;
    const prevLocked = state.locked;
    const prevSel = getSelectedSticker();
    state = newCfg;
    document.documentElement.setAttribute('data-theme', state.theme === 'light' ? 'light' : 'dark');
    if (prevLocked !== state.locked) {
      render();
      return;
    }
    // Sync Studio rotation dial smoothly if user rotated the sticker directly on the desktop via mouse wheel!
    const nextSel = getSelectedSticker();
    if (activeTab === 'stickers' && stickerView === 'inspect' && prevSel && nextSel && prevSel.rotation !== nextSel.rotation) {
      updateDialDom('insp', normalizeDeg(nextSel.rotation || 0), nextSel.flipX, nextSel.flipY);
    }
  });

  render();
};
