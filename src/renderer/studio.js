// Pro Master-Detail Studio Customizer (Styles, Widgets, & Interactive 360° Sticker Studio)
window.mountStudioApp = function (root, api, initialState, initialTab = 'style') {
  document.title = 'Hypr Studio — Visuel · Widgets · Stickers';
  let state = initialState;
  let activeTab = initialTab || 'style';

  // Stickers tab Master-Detail state (prefer first enabled sticker on open)
  let stickerView = (state.stickers && state.stickers.length) ? 'inspect' : 'create'; // 'inspect' | 'create'
  let selectedStickerId =
    (state.stickers || []).find((s) => s.enabled !== false)?.id ||
    state.stickers?.[0]?.id ||
    null;
  let creatorMode = (state.stickerLibrary && state.stickerLibrary.length) ? 'library' : 'builtin'; // 'library' | 'builtin' | 'image' | 'text'
  let activeCategory = 'Tous';
  let libSearch = '';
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
    media:     { icon: '♪', desc: 'Lecteur complet : pochette, chrono & contrôles' },
    vinyl:     { icon: '◉', desc: 'Vinyle & pochette qui tourne + bras de platine' },
    countdown: { icon: '◰', desc: 'Comptes à rebours & échéances importantes' }
  };

  const SIZE_PRESETS = [
    { label: 'S',  px: 110 },
    { label: 'M',  px: 165 },
    { label: 'L',  px: 230 },
    { label: 'XL', px: 300 }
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

    const mods = state.modules || { widgets: true, stickers: true };
    const visOn = state.visualMode !== 'windows';
    const enabledWidgetCount = Object.values(state.widgets || {}).filter((w) => w && w.enabled).length;

    root.innerHTML = `
      <div class="studio-shell">
        <aside class="studio-sidebar">
          <div class="studio-brand">
            <span class="brand-orb"></span>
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
          </nav>

          <div class="studio-modules-box">
            <div class="studio-modules-title">Modules actifs</div>
            ${state.visualAvailable ? `
              <label class="mod-row">
                <span class="mod-name"><span class="mod-dot ${visOn ? 'on' : ''}"></span>Visuel Fedora</span>
                <input type="checkbox" class="pro-switch" ${visOn ? 'checked' : ''} data-module-toggle="visuel" />
              </label>
            ` : ''}
            <label class="mod-row">
              <span class="mod-name"><span class="mod-dot ${mods.widgets !== false ? 'on' : ''}"></span>Widgets</span>
              <input type="checkbox" class="pro-switch" ${mods.widgets !== false ? 'checked' : ''} data-module-toggle="widgets" />
            </label>
            <label class="mod-row">
              <span class="mod-name"><span class="mod-dot ${mods.stickers !== false ? 'on' : ''}"></span>Stickers</span>
              <input type="checkbox" class="pro-switch" ${mods.stickers !== false ? 'checked' : ''} data-module-toggle="stickers" />
            </label>
          </div>

          <div class="studio-side-footer">
            <div class="edit-status-box ${isEditing ? 'is-on' : ''}">
              <div class="edit-status-title">${isEditing ? '✎ Bureau déverrouillé' : '🔒 Bureau verrouillé'}</div>
              <div class="edit-status-sub">${isEditing ? 'Déplace & redimensionne librement.' : 'Clics ignorés sur les stickers.'}</div>
              <button class="studio-action-btn ${isEditing ? 'editing-on' : ''}" data-act="toggle-edit">
                ${isEditing ? '✓ Verrouiller le bureau' : '✎ Mode personnalisation'}
              </button>
            </div>
            <button class="studio-action-btn subtle" data-act="reset-pos">↺ Réinitialiser positions</button>
          </div>
        </aside>

        <section class="studio-main ${activeTab === 'stickers' ? 'no-pad' : ''}">
          ${activeTab === 'style' ? renderStyleTab(app) : ''}
          ${activeTab === 'display' ? renderDisplayTab(disp) : ''}
          ${activeTab === 'stickers' ? renderStickersProTab() : ''}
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
   * TAB 2 — WIDGETS & AFFICHAGE
   * ========================================================================= */
  function renderDisplayTab(disp) {
    const clk = disp.clock || {};
    const stk = disp.stocks || {};
    const sys = disp.system || {};
    const lch = disp.launcher || {};
    const quo = disp.quote || {};
    const med = disp.media || {};
    const vin = disp.vinyl || {};
    const chk = (key, label, checked, sub = '') => `
      <label class="toggle-row">
        <div class="toggle-copy">
          <span class="toggle-title">${label}</span>
          ${sub ? `<span class="toggle-sub">${sub}</span>` : ''}
        </div>
        <input type="checkbox" class="pro-switch" ${checked ? 'checked' : ''} data-toggle-key="${key}" />
      </label>`;

    return `
      <div class="page-header">
        <div>
          <h2 class="studio-heading">Widgets & Options d'affichage</h2>
          <p class="studio-hint">Active les modules utiles sur ton bureau et ajuste leurs détails.</p>
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">⊞</span>
            <div>
              <div class="card-title">Catalogue des widgets (${(window.WIDGET_REGISTRY || []).length})</div>
              <div class="card-sub">Chaque widget est déplaçable en Mode personnalisation</div>
            </div>
          </div>
        </div>
        <div class="widget-toggle-grid">
          ${(window.WIDGET_REGISTRY || []).map((w) => {
            const on = Boolean(state.widgets?.[w.id]?.enabled);
            const info = WIDGET_INFO[w.id] || { icon: '◈', desc: '' };
            return `
              <label class="widget-card-toggle ${on ? 'is-on' : ''}">
                <span class="widget-card-ico">${info.icon}</span>
                <div class="toggle-copy">
                  <span class="toggle-title">${esc(w.title)}</span>
                  <span class="toggle-sub">${esc(info.desc)}</span>
                </div>
                <input type="checkbox" class="pro-switch" ${on ? 'checked' : ''} data-toggle-key="widget.${w.id}" />
              </label>`;
          }).join('')}
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">⚡</span>
            <div>
              <div class="card-title">Automatisation & Placement</div>
              <div class="card-sub">Optimisation jeu (Valorant / Steam) et alignement magnétique</div>
            </div>
          </div>
        </div>
        <div class="toggle-grid">
          ${chk('root.autoGameMode', 'Mode Jeu automatique', state.autoGameMode !== false, 'Met en pause les widgets pendant Valorant / Steam')}
          ${chk('root.snapToGrid', 'Grille magnétique', state.snapToGrid !== false, 'Aligne proprement les bords lors du déplacement')}
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">◉</span>
            <div>
              <div class="card-title">Musique : Vinyle & Pochette Tournante</div>
              <div class="card-sub">Chaque élément est optionnel — active uniquement ce que tu veux voir</div>
            </div>
          </div>
          <label class="mod-row" style="gap:8px;">
            <span style="font-size:11px;color:#8c92ac;">Widget Vinyle</span>
            <input type="checkbox" class="pro-switch" ${state.widgets?.vinyl?.enabled ? 'checked' : ''} data-toggle-key="widget.vinyl" />
          </label>
        </div>

        <div class="studio-label">Vitesse de rotation du disque</div>
        <div class="pill-row" style="margin-bottom:12px;">
          ${[
            { id: 'slow',   label: 'Lent (33 tours)' },
            { id: 'normal', label: 'Normal' },
            { id: 'fast',   label: 'Rapide (45 tours)' }
          ].map(
            (sp) => `<button class="seg-btn ${(vin.spinSpeed || 'normal') === sp.id ? 'selected' : ''}" data-vinyl-speed="${sp.id}">${sp.label}</button>`
          ).join('')}
        </div>

        <div class="toggle-grid">
          ${chk('display.vinyl.spin',             'Faire tourner la pochette', vin.spin !== false)}
          ${chk('display.vinyl.showTonearm',      'Bras de platine animé', vin.showTonearm !== false)}
          ${chk('display.vinyl.showProgressRing', 'Anneau de progression circulaire', vin.showProgressRing !== false)}
          ${chk('display.vinyl.showTitle',        'Nom de la musique', vin.showTitle !== false)}
          ${chk('display.vinyl.showArtist',       'Nom de l\'artiste', vin.showArtist !== false)}
          ${chk('display.vinyl.showAlbum',        'Nom de l\'album', Boolean(vin.showAlbum))}
          ${chk('display.vinyl.showControls',     'Contrôles rapides (⏮ ▶ ⏭)', vin.showControls !== false)}
          ${chk('display.vinyl.frameless',        'Mode flottant sans cadre', Boolean(vin.frameless), 'Pose le vinyle directement sur le fond d\'écran')}
        </div>
      </div>

      <div class="studio-card">
        <div class="studio-card-head">
          <div class="card-title-wrap">
            <span class="card-ico">♪</span>
            <div>
              <div class="card-title">Musique : Lecteur Média / Spotify</div>
              <div class="card-sub">Personnalise la pochette, la barre de temps, le fond ambiant et l'égaliseur</div>
            </div>
          </div>
          <label class="mod-row" style="gap:8px;">
            <span style="font-size:11px;color:#8c92ac;">Widget Lecteur</span>
            <input type="checkbox" class="pro-switch" ${state.widgets?.media?.enabled ? 'checked' : ''} data-toggle-key="widget.media" />
          </label>
        </div>

        <div class="studio-label">Style de la pochette d'album</div>
        <div class="pill-row" style="margin-bottom:12px;">
          ${[
            { id: 'vinyl',  label: '◉ Vinyle tournant' },
            { id: 'sleeve', label: '▣ Pochette + Disque' },
            { id: 'square', label: '▢ Pochette carrée' },
            { id: 'none',   label: 'Sans pochette' }
          ].map(
            (cs) => `<button class="seg-btn ${(med.coverStyle || 'vinyl') === cs.id ? 'selected' : ''}" data-media-cover="${cs.id}">${cs.label}</button>`
          ).join('')}
        </div>

        <div class="toggle-grid">
          ${chk('display.media.spinCover',     'Rotation de la pochette', med.spinCover !== false)}
          ${chk('display.media.showAmbientBg', 'Fond ambiant flouté (album)', med.showAmbientBg !== false)}
          ${chk('display.media.showTitle',     'Nom de la musique', med.showTitle !== false)}
          ${chk('display.media.showArtist',    'Nom de l\'artiste', med.showArtist !== false)}
          ${chk('display.media.showAlbum',     'Nom de l\'album', med.showAlbum !== false)}
          ${chk('display.media.showProgress',  'Barre de progression & chrono', med.showProgress !== false)}
          ${chk('display.media.showEqualizer', 'Égaliseur audio animé', med.showEqualizer !== false)}
          ${chk('display.media.showControls',  'Boutons ⏮ ▶ ⏭', med.showControls !== false)}
          ${chk('display.media.showSource',    'Badge lecteur (Spotify…)', med.showSource !== false)}
        </div>
      </div>

      <div class="two-col" style="align-items:start;">
        <div class="studio-card">
          <div class="studio-card-head">
            <div class="card-title-wrap">
              <span class="card-ico">◷</span>
              <div><div class="card-title">Horloge & Météo</div></div>
            </div>
          </div>
          <div class="stack-col">
            ${chk('display.clock.format24h',    'Format 24 heures', clk.format24h !== false)}
            ${chk('display.clock.showSeconds',  'Afficher les secondes', clk.showSeconds !== false)}
            ${chk('display.clock.showDate',     'Afficher la date', clk.showDate !== false)}
            ${chk('display.clock.showWeather',  'Bloc météo', clk.showWeather !== false)}
            ${chk('display.clock.showForecast', 'Prévisions 5 jours', Boolean(clk.showForecast))}
          </div>
        </div>

        <div class="studio-card">
          <div class="studio-card-head">
            <div class="card-title-wrap">
              <span class="card-ico">◫</span>
              <div><div class="card-title">Système & Bourse</div></div>
            </div>
          </div>
          <div class="stack-col">
            ${chk('display.system.showOs',        'Système : Nom de l\'OS', sys.showOs !== false)}
            ${chk('display.system.showCpu',       'Système : Barre CPU', sys.showCpu !== false)}
            ${chk('display.system.showRam',       'Système : Barre RAM', sys.showRam !== false)}
            ${chk('display.system.showFooter',    'Système : Threads & Uptime', sys.showFooter !== false)}
            ${chk('display.stocks.showSparkline', 'Bourse : Courbes sparklines', stk.showSparkline !== false)}
            ${chk('display.stocks.compact',       'Bourse : Mode compact', Boolean(stk.compact))}
          </div>
        </div>
      </div>

      <div class="studio-card">
        <div class="two-col">
          <div>
            <div class="studio-label">Raccourcis Rapides</div>
            <div class="pill-row">
              <button class="seg-btn ${Number(lch.cols || 3) === 2 ? 'selected' : ''}" data-launcher-cols="2">2 colonnes</button>
              <button class="seg-btn ${Number(lch.cols || 3) !== 2 ? 'selected' : ''}" data-launcher-cols="3">3 colonnes</button>
            </div>
          </div>
          <div>
            <div class="studio-label">Objectif & Inspiration</div>
            <div class="toggle-grid">
              ${chk('display.quote.showGoal',  'Objectif du jour', quo.showGoal !== false)}
              ${chk('display.quote.showQuote', 'Citation du jour', quo.showQuote !== false)}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /* =========================================================================
   * TAB 3 — STICKERS PRO STUDIO (Sticky Interactive 360° Preview + Cards)
   * ========================================================================= */
  function renderStickersProTab() {
    const stickers = state.stickers || [];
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
            <button class="pill-btn" data-act="open-creator">+ Ajouter</button>
          </div>

          <div class="stk-pack-bar">
            <span class="stk-pack-lbl">Packs :</span>
            <button class="cat-pill" data-apply-pack="arcane">Arcane</button>
            <button class="cat-pill" data-apply-pack="tokyo">Tokyo</button>
            <button class="cat-pill" data-apply-pack="minimal">Minimal</button>
          </div>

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

        <!-- RIGHT DETAIL: CREATOR OR INSPECTOR -->
        <div class="stk-detail">
          ${stickerView === 'create' || !selected ? renderStickerCreator() : renderStickerInspector(selected)}
        </div>
      </div>
    `;
  }

  // Shared sticky preview stage with interactive 360° rotation dial + quick transform bar
  function renderInteractivePreviewDock(item, prefix) {
    const rot = normalizeDeg(item.rotation || 0);
    const { x: hx, y: hy } = getHandleCoords(rot, 64);
    const rotText = `${rot > 0 ? '+' : ''}${rot}°`;

    // Build subtle compass ticks every 15°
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
        <div class="preview-stage" id="${prefix}-preview" data-rot-stage="${prefix}">
          <span class="stage-hint">↻ Glisse la poignée pour pivoter</span>
          <span class="stage-angle-pill ${rot !== 0 ? 'non-zero' : ''}" id="${prefix}-rot-badge">${rotText}</span>

          <div class="preview-visual-wrap" id="${prefix}-visual-wrap">
            ${window.renderStickerVisual(item)}
          </div>

          <svg class="rot-dial-svg" viewBox="0 0 156 156" data-rot-dial="${prefix}" aria-label="Molette de rotation 360°">
            <circle cx="78" cy="78" r="64" class="dial-ring-track" />
            ${ticks.join('')}
            <line x1="78" y1="78" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" class="dial-needle" id="${prefix}-dial-needle" />
            <circle cx="78" cy="78" r="64" class="dial-ring-hit" />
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

    return `
      <div class="stk-detail-head">
        <div class="stk-detail-title">Nouveau sticker</div>
        <div class="seg-group">
          <button class="seg-chip ${creatorMode === 'library' ? 'active' : ''}" data-cmode="library">Dossier (${(state.stickerLibrary || []).length})</button>
          <button class="seg-chip ${creatorMode === 'builtin' ? 'active' : ''}" data-cmode="builtin">Vectoriels</button>
          <button class="seg-chip ${creatorMode === 'image' ? 'active' : ''}" data-cmode="image">Image / GIF</button>
          <button class="seg-chip ${creatorMode === 'text' ? 'active' : ''}" data-cmode="text">Typo</button>
        </div>
      </div>

      ${
        creatorMode === 'library'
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
                <span class="card-badge">${draft.size} px · ${rot > 0 ? '+' : ''}${rot}°</span>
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
                  <input class="studio-range" type="range" min="70" max="360" value="${draft.size}" data-act="draft-size" />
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
                  : ''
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
            <span class="card-badge">${size} px · ${rot > 0 ? '+' : ''}${rot}°</span>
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
              <input class="studio-range" type="range" min="60" max="400" value="${size}" data-insp-size="${esc(s.id)}" />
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
              ? `<div style="margin-top:12px;">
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
              : ''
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
          ${!state.locked ? '✓ Terminer et verrouiller le bureau' : '✎ Déplacer ce sticker sur le bureau'}
        </button>
      </div>
    `;
  }

  /* =========================================================================
   * 60 FPS LIVE PREVIEW UPDATERS (no full DOM rebuild during drag/slide)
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
    if (pill) pill.textContent = rotText;
    const val = document.getElementById(`${prefix}-rot-val`);
    if (val) val.textContent = rotText;

    const slider = prefix === 'insp'
      ? root.querySelector('[data-insp-rot]')
      : root.querySelector('[data-act="draft-rot"]');
    if (slider) slider.value = String(rot);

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

  // Interactive 360° pointer drag on the preview compass dial
  let dialDrag = null; // { prefix, svg, lastSent }
  let rotSyncTimer = null;

  function applyRotationLive(prefix, deg, commitNow = false) {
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
      api.updateSticker(cur.id, { rotation: rot }).then((s) => { state = s; });
    } else if (!rotSyncTimer) {
      rotSyncTimer = setTimeout(() => {
        rotSyncTimer = null;
        const latest = getSelectedSticker();
        if (latest) api.updateSticker(latest.id, { rotation: latest.rotation }).then((s) => { state = s; });
      }, 45);
    }
  }

  function angleFromPointer(svgEl, clientX, clientY, altKey) {
    const rect = svgEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const deg = (Math.atan2(clientX - cx, -(clientY - cy)) * 180) / Math.PI;
    return snapAngle(deg, altKey);
  }

  root.addEventListener('pointerdown', (e) => {
    const hit = e.target.closest('.dial-handle-group, .dial-ring-hit');
    if (!hit) return;
    const svg = hit.closest('[data-rot-dial]');
    if (!svg) return;
    e.preventDefault();
    const prefix = svg.dataset.rotDial;
    dialDrag = { prefix, svg };
    svg.classList.add('is-dragging');
    try { svg.setPointerCapture(e.pointerId); } catch {}
    applyRotationLive(prefix, angleFromPointer(svg, e.clientX, e.clientY, e.altKey), false);
  });

  window.addEventListener('pointermove', (e) => {
    if (!dialDrag) return;
    applyRotationLive(dialDrag.prefix, angleFromPointer(dialDrag.svg, e.clientX, e.clientY, e.altKey), false);
  });

  window.addEventListener('pointerup', (e) => {
    if (!dialDrag) return;
    const { prefix, svg } = dialDrag;
    svg.classList.remove('is-dragging');
    dialDrag = null;
    const deg = angleFromPointer(svg, e.clientX, e.clientY, e.altKey);
    applyRotationLive(prefix, deg, true);
    if (prefix === 'insp') {
      // Refresh badges & preset pill highlights after drag ends
      setTimeout(() => render(), 60);
    }
  });

  /* =========================================================================
   * CLICK HANDLING
   * ========================================================================= */
  root.addEventListener('click', async (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) { activeTab = tabBtn.dataset.tab; render(); return; }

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

    const mCov = e.target.closest('[data-media-cover]');
    if (mCov) { state = await api.updateConfig({ display: { media: { coverStyle: mCov.dataset.mediaCover } } }); render(); return; }

    const vSpd = e.target.closest('[data-vinyl-speed]');
    if (vSpd) { state = await api.updateConfig({ display: { vinyl: { spinSpeed: vSpd.dataset.vinylSpeed } } }); render(); return; }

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
        draft.rotation = normalizeDeg((draft.rotation || 0) + delta);
        render();
      } else if (selectedStickerId) {
        const cur = getSelectedSticker();
        if (cur) {
          state = await api.updateSticker(selectedStickerId, { rotation: normalizeDeg((cur.rotation || 0) + delta) });
          render();
        }
      }
      return;
    }

    // Quick rotation exact preset (-90 / -45 / 0 / +45 / +90 / 180)
    const rotSetBtn = e.target.closest('[data-rot-set]');
    if (rotSetBtn) {
      const [prefix, degStr] = rotSetBtn.dataset.rotSet.split(':');
      const deg = normalizeDeg(Number(degStr));
      if (prefix === 'draft') {
        draft.rotation = deg;
        render();
      } else if (selectedStickerId) {
        state = await api.updateSticker(selectedStickerId, { rotation: deg });
        render();
      }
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
      if (creatorMode === 'builtin') {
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

    const packBtn = e.target.closest('[data-apply-pack]');
    if (packBtn && typeof api.applyStickerPack === 'function') {
      state = await api.applyStickerPack(packBtn.dataset.applyPack);
      selectedStickerId = state.stickers?.[0]?.id || null;
      stickerView = selectedStickerId ? 'inspect' : 'create';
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
      render();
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
        state = await api.updateConfig({ widgets: { [parts[1]]: { enabled: el.checked } } });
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
      clearTimeout(rotSyncTimer);
      rotSyncTimer = null;
      state = await api.updateSticker(el.dataset.inspRot, { rotation: normalizeDeg(Number(el.value)) });
      render();
      return;
    }
    if (el.dataset.act === 'draft-rot') {
      draft.rotation = normalizeDeg(Number(el.value));
      render();
    }
  });

  root.addEventListener('input', async (e) => {
    const el = e.target;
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
    if (el.dataset.act === 'bg-opacity') {
      const v = document.getElementById('val-bg-op');
      if (v) v.textContent = `${el.value}%`;
      state = await api.updateConfig({ appearance: { bgOpacity: Number(el.value) / 100 } });
      return;
    }
    if (el.dataset.act === 'draft-rot') {
      applyRotationLive('draft', Number(el.value), false);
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
      state = await api.updateSticker(el.dataset.inspSize, { size: sz });
      return;
    }
    if (el.dataset.inspOp) {
      const op = Number(el.value) / 100;
      const v = document.getElementById('insp-op-val');
      if (v) v.textContent = `${el.value}%`;
      const stage = document.querySelector('#insp-visual-wrap .sticker-stage');
      if (stage) stage.style.opacity = String(op);
      state = await api.updateSticker(el.dataset.inspOp, { opacity: op });
      return;
    }
    if (el.dataset.inspRot) {
      applyRotationLive('insp', Number(el.value), false);
      return;
    }
    if (el.dataset.inspGlow) {
      const g = Number(el.value);
      const v = document.getElementById('insp-glow-val');
      if (v) v.textContent = `${g}%`;
      state = await api.updateSticker(el.dataset.inspGlow, { glow: g });
      updateVisualWrapOnly('insp', getSelectedSticker());
      return;
    }
    if (el.dataset.inspSpeed) {
      const sp = Number(el.value) / 100;
      const v = document.getElementById('insp-spd-val');
      if (v) v.textContent = `${sp.toFixed(1)}×`;
      state = await api.updateSticker(el.dataset.inspSpeed, { speed: sp });
      updateVisualWrapOnly('insp', getSelectedSticker());
    }
  });

  api.onConfigUpdated((newCfg) => {
    const prevLocked = state.locked;
    state = newCfg;
    document.documentElement.setAttribute('data-theme', state.theme === 'light' ? 'light' : 'dark');
    if (prevLocked !== state.locked && !dialDrag) render();
  });

  render();
};
