// Pro Master-Detail Studio Customizer (Styles, Palettes, Display Options, & Sticker Studio)
window.mountStudioApp = function (root, api, initialState, initialTab = 'style') {
  document.title = 'Widget Studio — Personnalisation & Stickers';
  let state = initialState;
  let activeTab = initialTab || 'style';

  // Stickers tab Master-Detail state
  let stickerView = (state.stickers && state.stickers.length) ? 'inspect' : 'create'; // 'inspect' | 'create'
  let selectedStickerId = state.stickers?.[0]?.id || null;
  let creatorMode = 'builtin'; // 'builtin' | 'image' | 'text'
  let activeCategory = 'Tous';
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
    size: 152,
    opacity: 0.98,
    rotation: 0,
    srcUrl: ''
  };

  document.body.classList.add('studio-mode');
  document.body.classList.remove('single-mode', 'dashboard-mode');

  const STYLES = [
    { id: 'hyprland', name: 'Hyprland Néon', desc: 'Verre sombre + bordure dégradée cyan/lavande' },
    { id: 'arcane',   name: 'Arcane Néon',   desc: 'Noir profond + néon rose Jinx & cyan électrique' },
    { id: 'tokyo',    name: 'Tokyo Night',   desc: 'Bleu nuit Tokyo, accents lavande & glace' },
    { id: 'adwaita',  name: 'Fedora Adwaita', desc: 'Charbon mat sobre, bordure fine' },
    { id: 'glass',    name: 'Frosted Glass', desc: 'Ultra translucide, filet blanc minimal' },
    { id: 'cyber',    name: 'Cyber Terminal', desc: 'Noir profond, néon électrique & mono' },
    { id: 'minimal',  name: 'Minimaliste', desc: 'Sans bordure, fondu dans le fond' }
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
  const finishLabel = (id) => (FINISHES.find((f) => f.id === id) || { label: 'Transparent' }).label;

  function getSelectedSticker() {
    return (state.stickers || []).find((s) => s.id === selectedStickerId) || null;
  }

  function render() {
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

    root.innerHTML = `
      <div class="studio-shell">
        <aside class="studio-sidebar">
          <div class="studio-brand">
            <span class="status-dot"></span>
            <div>
              <div class="studio-brand-title">Hypr Studio</div>
              <div class="studio-brand-sub">Visuel · Widgets · Stickers</div>
            </div>
          </div>

          <div class="studio-modules-box">
            <div class="studio-modules-title">3 Modules indépendants</div>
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

          <nav class="studio-nav">
            <button class="studio-tab ${activeTab === 'style' ? 'active' : ''}" data-tab="style">
              <span>Style & Forme</span>
            </button>
            <button class="studio-tab ${activeTab === 'display' ? 'active' : ''}" data-tab="display">
              <span>Widgets</span>
              <span class="tab-count">${Object.values(state.widgets || {}).filter((w) => w && w.enabled).length}</span>
            </button>
            <button class="studio-tab ${activeTab === 'stickers' ? 'active' : ''}" data-tab="stickers">
              <span>Stickers</span>
              <span class="tab-count">${(state.stickers || []).length}</span>
            </button>
          </nav>

          <div class="studio-side-footer">
            <div class="edit-status-box ${isEditing ? 'is-on' : ''}">
              <div class="edit-status-title">${isEditing ? 'Mode personnalisation actif' : 'Bureau verrouillé'}</div>
              <div class="edit-status-sub">${isEditing ? 'Glisse et redimensionne widgets & stickers.' : 'Les clics ignorent les stickers.'}</div>
              <button class="studio-action-btn ${isEditing ? 'editing-on' : ''}" data-act="toggle-edit">
                ${isEditing ? '✓ Verrouiller le bureau' : '✎ Mode personnalisation'}
              </button>
            </div>
            <button class="studio-action-btn subtle" data-act="reset-pos">Réinitialiser les positions</button>
          </div>
        </aside>

        <section class="studio-main ${activeTab === 'stickers' ? 'no-pad' : ''}">
          ${activeTab === 'style' ? renderStyleTab(app) : ''}
          ${activeTab === 'display' ? renderDisplayTab(disp) : ''}
          ${activeTab === 'stickers' ? renderStickersProTab() : ''}
        </section>
      </div>
    `;
  }

  function renderStyleTab(app) {
    const opPct = Math.round((app.bgOpacity ?? 0.9) * 100);
    return `
      <h2 class="studio-heading">Style & Forme des widgets</h2>
      <p class="studio-hint">Modifications appliquées en direct sur tous tes widgets.</p>

      <div class="studio-section">
        <div class="studio-label">Palettes prêtes à l'emploi</div>
        <div class="palette-grid">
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
      </div>

      <div class="studio-section">
        <div class="studio-label">Style visuel</div>
        <div class="choice-grid">
          ${STYLES.map(
            (s) => `
            <button class="choice-card ${app.style === s.id ? 'selected' : ''}" data-style-choice="${s.id}">
              <div class="choice-title">${s.name}</div>
              <div class="choice-desc">${s.desc}</div>
            </button>`
          ).join('')}
        </div>
      </div>

      <div class="studio-section two-col">
        <div>
          <div class="studio-label">Forme des cartes</div>
          <div class="pill-row">
            ${SHAPES.map(
              (sh) => `<button class="seg-btn ${app.shape === sh.id ? 'selected' : ''}" data-shape-choice="${sh.id}">${sh.name}</button>`
            ).join('')}
          </div>
        </div>
        <div>
          <div class="studio-label">Bordure des widgets</div>
          <div class="pill-row">
            ${BORDER_MODES.map(
              (bm) => `<button class="seg-btn ${(app.borderMode || 'normal') === bm.id ? 'selected' : ''}" data-border-choice="${bm.id}">${bm.name}</button>`
            ).join('')}
          </div>
        </div>
      </div>

      <div class="studio-section two-col">
        <div>
          <div class="studio-label">Taille du texte</div>
          <div class="pill-row">
            ${FONT_SCALES.map(
              (fs) => `<button class="seg-btn ${(app.fontScale || 'normal') === fs.id ? 'selected' : ''}" data-font-choice="${fs.id}">${fs.name}</button>`
            ).join('')}
          </div>
        </div>
        <div>
          <div class="studio-label">Thème</div>
          <div class="pill-row">
            <button class="seg-btn ${state.theme !== 'light' ? 'selected' : ''}" data-theme-choice="dark">Sombre</button>
            <button class="seg-btn ${state.theme === 'light' ? 'selected' : ''}" data-theme-choice="light">Clair</button>
          </div>
        </div>
      </div>

      <div class="studio-section">
        <div class="studio-label">Couleur d'accent</div>
        <div class="swatch-row">
          ${ACCENTS.map(
            (c) => `<button class="swatch ${(app.accent || '').toLowerCase() === c.hex ? 'selected' : ''}" style="background:${c.hex}" title="${c.name}" data-accent="${c.hex}"></button>`
          ).join('')}
          <input type="color" class="color-picker" value="${esc(app.accent || '#33ccff')}" data-act="accent-picker" title="Couleur libre" />
        </div>
      </div>

      <div class="studio-section">
        <div class="slider-head">
          <span class="studio-label" style="margin:0;">Opacité du fond</span>
          <span class="slider-val" id="val-bg-op">${opPct}%</span>
        </div>
        <input class="studio-range" type="range" min="25" max="100" value="${opPct}" data-act="bg-opacity" />
      </div>

      <div class="studio-section">
        <div class="studio-label">Profils & Presets en 1 clic</div>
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
        <div class="inline-form" style="margin-top:8px;">
          <input class="text-input" id="new-profile-name" type="text" placeholder="Nom du profil (ex: Mon Setup Perso)" />
          <button class="pill-btn" data-act="save-profile">Sauvegarder actuel</button>
        </div>
      </div>
    `;
  }

  function renderDisplayTab(disp) {
    const clk = disp.clock || {};
    const stk = disp.stocks || {};
    const sys = disp.system || {};
    const lch = disp.launcher || {};
    const quo = disp.quote || {};
    const chk = (key, label, checked) => `
      <label class="toggle-row">
        <span>${label}</span>
        <input type="checkbox" class="pro-switch" ${checked ? 'checked' : ''} data-toggle-key="${key}" />
      </label>`;

    return `
      <h2 class="studio-heading">Choix d'affichage & Widgets</h2>
      <p class="studio-hint">Active les widgets que tu veux sur ton bureau (${(window.WIDGET_REGISTRY || []).length} modules disponibles).</p>

      <div class="studio-section">
        <div class="studio-label">Widgets actifs</div>
        <div class="toggle-grid">
          ${(window.WIDGET_REGISTRY || []).map(
            (w) => chk(`widget.${w.id}`, w.title, Boolean(state.widgets?.[w.id]?.enabled))
          ).join('')}
        </div>
      </div>

      <div class="studio-section">
        <div class="studio-label">Options intelligentes</div>
        <div class="toggle-grid">
          ${chk('root.autoGameMode', 'Mode Jeu auto (Valorant / Steam)', state.autoGameMode !== false)}
          ${chk('root.snapToGrid',   'Grille magnétique (Snap-to-grid)', state.snapToGrid !== false)}
        </div>
      </div>

      <div class="studio-section">
        <div class="studio-label">Horloge & Météo</div>
        <div class="toggle-grid">
          ${chk('display.clock.format24h',    'Format 24 heures', clk.format24h !== false)}
          ${chk('display.clock.showSeconds',  'Secondes', clk.showSeconds !== false)}
          ${chk('display.clock.showDate',     'Date', clk.showDate !== false)}
          ${chk('display.clock.showWeather',  'Bloc météo', clk.showWeather !== false)}
          ${chk('display.clock.showForecast', 'Prévisions 5 jours', Boolean(clk.showForecast))}
        </div>
      </div>

      <div class="studio-section">
        <div class="studio-label">Bourse & Crypto</div>
        <div class="toggle-grid">
          ${chk('display.stocks.showSparkline', 'Courbes sparklines', stk.showSparkline !== false)}
          ${chk('display.stocks.showName',      'Nom complet', stk.showName !== false)}
          ${chk('display.stocks.compact',       'Mode compact', Boolean(stk.compact))}
        </div>
      </div>

      <div class="studio-section">
        <div class="studio-label">Monitoring Système</div>
        <div class="toggle-grid">
          ${chk('display.system.showOs',     'Nom de l\'OS', sys.showOs !== false)}
          ${chk('display.system.showCpu',    'Barre CPU', sys.showCpu !== false)}
          ${chk('display.system.showRam',    'Barre RAM', sys.showRam !== false)}
          ${chk('display.system.showFooter', 'Threads & Uptime', sys.showFooter !== false)}
        </div>
      </div>

      <div class="studio-section two-col">
        <div>
          <div class="studio-label">Raccourcis Rapides</div>
          <div class="pill-row">
            <button class="seg-btn ${Number(lch.cols || 3) === 2 ? 'selected' : ''}" data-launcher-cols="2">2 colonnes</button>
            <button class="seg-btn ${Number(lch.cols || 3) !== 2 ? 'selected' : ''}" data-launcher-cols="3">3 colonnes</button>
          </div>
        </div>
        <div>
          <div class="studio-label">Objectif & Inspiration</div>
          <div class="toggle-grid" style="grid-template-columns:1fr;">
            ${chk('display.quote.showGoal',  'Objectif du jour', quo.showGoal !== false)}
            ${chk('display.quote.showQuote', 'Citation inspirante', quo.showQuote !== false)}
          </div>
        </div>
      </div>
    `;
  }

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
              <div class="stk-master-sub">Intouchables hors mode personnalisation</div>
            </div>
            <button class="pill-btn" data-act="open-creator">+ Nouveau</button>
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
                ? `<div class="stk-empty">Aucun sticker sur le bureau.<br/>Clique sur <strong>+ Nouveau</strong>.</div>`
                : stickers
                    .map(
                      (s) => `
                    <div class="stk-list-card ${stickerView === 'inspect' && selectedStickerId === s.id ? 'active' : ''}" data-select-stk="${esc(s.id)}">
                      <div class="stk-thumb-box">${window.renderStickerVisual(s, { thumb: true })}</div>
                      <div class="stk-card-meta">
                        <div class="stk-card-name">${esc(s.name || 'Sticker')}</div>
                        <div class="stk-card-tags">${animLabel(s.anim)} · ${finishLabel(s.finish || 'clean')}</div>
                      </div>
                      <input type="checkbox" class="pro-switch" ${s.enabled !== false ? 'checked' : ''} data-stk-toggle="${esc(s.id)}" title="Afficher / Masquer" />
                    </div>`
                    )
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

    return `
      <div class="stk-detail-head">
        <div class="stk-detail-title">Nouveau sticker</div>
        <div class="seg-group">
          <button class="seg-chip ${creatorMode === 'library' ? 'active' : ''}" data-cmode="library">Dossier (${(state.stickerLibrary || []).length})</button>
          <button class="seg-chip ${creatorMode === 'builtin' ? 'active' : ''}" data-cmode="builtin">Vectoriels (${window.BUILTIN_STICKERS.length})</button>
          <button class="seg-chip ${creatorMode === 'image' ? 'active' : ''}" data-cmode="image">Image / GIF</button>
          <button class="seg-chip ${creatorMode === 'text' ? 'active' : ''}" data-cmode="text">Typo</button>
        </div>
      </div>

      ${
        creatorMode === 'library'
          ? `<div class="studio-section">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:8px;">
                <div>
                  <div class="studio-label" style="margin:0;">Collection Pop-Art & Dossier dédié</div>
                  <div style="font-size:11px;color:var(--text-muted);">${esc(state.stickerLibraryDir || 'Pictures/Stickers')} — clique sur un sticker pour l'ajouter !</div>
                </div>
                <button class="seg-btn" data-act="open-stk-folder">📂 Ouvrir le dossier</button>
              </div>
              <div class="pro-preset-grid">
                ${(state.stickerLibrary || []).length
                  ? (state.stickerLibrary || []).map(
                      (item) => `
                      <button class="pro-preset-tile" data-add-lib-stk="${esc(item.fileName)}" title="Ajouter ${esc(item.name)} sur le bureau">
                        <div class="pro-preset-svg"><img src="${esc(item.srcUrl)}" alt="" style="width:100%;height:100%;object-fit:contain;" /></div>
                        <span>${esc(item.name)}</span>
                      </button>`
                    ).join('')
                  : `<div class="empty-state" style="grid-column:1/-1;">Dépose tes PNG/GIF dans le dossier dédié puis clique dessus ici.</div>`}
              </div>
            </div>`
          : `
      <!-- Live animated preview stage -->
      <div class="preview-stage" id="creator-preview">
        <div class="preview-inner">${window.renderStickerVisual(previewObj)}</div>
      </div>`
      }

      ${
        creatorMode === 'builtin'
          ? `<div class="studio-section">
              <div class="studio-label">Galerie de stickers par thème</div>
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
          ? `<div class="studio-section">
              <div class="studio-label">Fichier image ou GIF animé</div>
              <button class="drop-btn" data-act="pick-image">
                <span class="drop-title">${draft.srcUrl ? `✓ ${esc(draft.name)}` : 'Importer PNG, GIF animé, WebP ou SVG…'}</span>
                <span class="drop-sub">Le contour Autocollant Vinyle fonctionne aussi sur tes PNG/GIF détourés !</span>
              </button>
            </div>`
          : ''
      }

      ${
        creatorMode === 'text'
          ? `<div class="studio-section">
              <div class="studio-label">Texte, tag ou kanji</div>
              <input class="text-input" id="draft-text" type="text" value="${esc(draft.value)}" placeholder="Ex: JINX // 26, 電脳, FOCUS, GG" />
            </div>`
          : ''
      }

      ${
        creatorMode === 'library'
          ? ''
          : `<div class="studio-section">
        <div class="studio-label">Finition & Contour Autocollant</div>
        <div class="pill-row">
          ${FINISHES.map(
            (f) => `<button class="seg-btn ${draft.finish === f.id ? 'selected' : ''}" data-draft-finish="${f.id}">${f.label}</button>`
          ).join('')}
          <button class="seg-btn ${draft.flipX ? 'selected' : ''}" data-act="draft-flip" title="Retourner horizontalement">⇄ Miroir</button>
        </div>
      </div>

      <div class="studio-section">
        <div class="studio-label">Animation</div>
        <div class="pill-row">
          ${window.STICKER_ANIMATIONS.map(
            (a) => `<button class="seg-btn ${draft.anim === a.id ? 'selected' : ''}" data-draft-anim="${a.id}">${a.label}</button>`
          ).join('')}
        </div>
      </div>

      ${
        creatorMode !== 'image'
          ? `<div class="studio-section">
              <div class="studio-label">Palettes & Couleurs</div>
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
              </div>
            </div>`
          : ''
      }

      <div class="studio-section two-col">
        <div>
          <label class="toggle-row" style="margin-bottom:6px;">
            <span>✦ Lueur Néon (optionnel)</span>
            <input type="checkbox" class="pro-switch" ${Number(draft.glow || 0) > 0 ? 'checked' : ''} data-act="draft-neon-toggle" />
          </label>
          ${Number(draft.glow || 0) > 0 ? `
            <div class="slider-head"><span class="studio-label" style="margin:0;">Intensité</span><span class="slider-val" id="draft-glow-val">${Math.round(draft.glow)}%</span></div>
            <input class="studio-range" type="range" min="10" max="100" value="${Math.round(draft.glow)}" data-act="draft-glow" />
          ` : ''}
        </div>
        <div>
          <div class="slider-head"><span class="studio-label" style="margin:0;">Vitesse anim</span><span class="slider-val" id="draft-spd-val">${Number(draft.speed).toFixed(1)}×</span></div>
          <input class="studio-range" type="range" min="40" max="250" value="${Math.round(draft.speed * 100)}" data-act="draft-speed" />
        </div>
      </div>

      <div class="studio-section two-col">
        <div>
          <div class="slider-head"><span class="studio-label" style="margin:0;">Taille</span><span class="slider-val" id="draft-sz-val">${draft.size} px</span></div>
          <input class="studio-range" type="range" min="70" max="340" value="${draft.size}" data-act="draft-size" />
        </div>
        <div>
          <div class="slider-head"><span class="studio-label" style="margin:0;">Opacité</span><span class="slider-val" id="draft-op-val">${Math.round(draft.opacity * 100)}%</span></div>
          <input class="studio-range" type="range" min="20" max="100" value="${Math.round(draft.opacity * 100)}" data-act="draft-op" />
        </div>
      </div>

      <div class="stk-detail-actions">
        <button class="pill-btn wide" data-act="confirm-create-sticker" ${canAdd ? '' : 'disabled'}>Ajouter sur le bureau</button>
      </div>`}
    `;
  }

  function renderStickerInspector(s) {
    const size = Math.round(s.width || 132);
    const opPct = Math.round((s.opacity ?? 0.92) * 100);
    const rot = Number(s.rotation || 0);
    const glow = Math.round(s.glow ?? 0);
    const spd = Number(s.speed ?? 1);
    const curFinish = s.finish || 'clean';

    return `
      <div class="stk-detail-head">
        <input class="inline-title-input" type="text" value="${esc(s.name || 'Sticker')}" data-insp-name="${esc(s.id)}" />
        <div style="display:flex;gap:5px;align-items:center;">
          <button class="seg-btn" data-stk-reorder="${esc(s.id)}:up" title="Monter dans la liste">↑</button>
          <button class="seg-btn" data-stk-reorder="${esc(s.id)}:down" title="Descendre dans la liste">↓</button>
          <button class="seg-btn" data-stk-dup="${esc(s.id)}" title="Dupliquer ce sticker">❐ Dupliquer</button>
          <button class="danger-ghost-btn" data-stk-del="${esc(s.id)}">Supprimer</button>
        </div>
      </div>

      <div class="preview-stage" id="insp-preview">
        <div class="preview-inner">${window.renderStickerVisual(s)}</div>
      </div>

      <div class="studio-section">
        <div class="studio-label">Finition & Contour Autocollant</div>
        <div class="pill-row">
          ${FINISHES.map(
            (f) => `<button class="seg-btn ${curFinish === f.id ? 'selected' : ''}" data-insp-finish="${f.id}">${f.label}</button>`
          ).join('')}
          <button class="seg-btn ${s.flipX ? 'selected' : ''}" data-act="insp-flip" title="Retourner horizontalement">⇄ Miroir</button>
          <button class="seg-btn ${s.reactive ? 'selected' : ''}" data-act="insp-reactive" title="S'anime davantage quand la musique joue">♪ Réactif musique</button>
        </div>
      </div>
      ${
        s.kind === 'image'
          ? `<div class="studio-section">
              <div class="studio-label">Recadrage / Masque de forme</div>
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

      <div class="studio-section">
        <div class="studio-label">Animation</div>
        <div class="pill-row">
          ${window.STICKER_ANIMATIONS.map(
            (a) => `<button class="seg-btn ${s.anim === a.id ? 'selected' : ''}" data-insp-anim="${a.id}">${a.label}</button>`
          ).join('')}
        </div>
      </div>

      ${
        s.kind !== 'image'
          ? `<div class="studio-section">
              <div class="studio-label">Palettes & Couleurs</div>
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
              </div>
            </div>`
          : ''
      }

      <div class="studio-section two-col">
        <div>
          <label class="toggle-row" style="margin-bottom:6px;">
            <span>✦ Lueur Néon (optionnel)</span>
            <input type="checkbox" class="pro-switch" ${glow > 0 ? 'checked' : ''} data-insp-neon-toggle="${esc(s.id)}" />
          </label>
          ${glow > 0 ? `
            <div class="slider-head"><span class="studio-label" style="margin:0;">Intensité</span><span class="slider-val" id="insp-glow-val">${glow}%</span></div>
            <input class="studio-range" type="range" min="10" max="100" value="${glow}" data-insp-glow="${esc(s.id)}" />
          ` : ''}
        </div>
        <div>
          <div class="slider-head"><span class="studio-label" style="margin:0;">Vitesse anim</span><span class="slider-val" id="insp-spd-val">${spd.toFixed(1)}×</span></div>
          <input class="studio-range" type="range" min="40" max="250" value="${Math.round(spd * 100)}" data-insp-speed="${esc(s.id)}" />
        </div>
      </div>

      <div class="studio-section">
        <div class="slider-head"><span class="studio-label" style="margin:0;">Taille</span><span class="slider-val" id="insp-sz-val">${size} px</span></div>
        <input class="studio-range" type="range" min="60" max="380" value="${size}" data-insp-size="${esc(s.id)}" />
      </div>

      <div class="studio-section two-col">
        <div>
          <div class="slider-head"><span class="studio-label" style="margin:0;">Opacité</span><span class="slider-val" id="insp-op-val">${opPct}%</span></div>
          <input class="studio-range" type="range" min="15" max="100" value="${opPct}" data-insp-op="${esc(s.id)}" />
        </div>
        <div>
          <div class="slider-head">
            <span class="studio-label" style="margin:0;">Rotation</span>
            <span class="slider-val" id="insp-rot-val">${rot}°</span>
          </div>
          <input class="studio-range" type="range" min="-45" max="45" value="${rot}" data-insp-rot="${esc(s.id)}" />
        </div>
      </div>

      <div class="stk-detail-actions">
        <button class="studio-action-btn ${!state.locked ? 'editing-on' : ''}" style="flex:1;" data-act="toggle-edit">
          ${!state.locked ? '✓ Terminer et verrouiller' : '✎ Déplacer sur le bureau (Mode personnalisation)'}
        </button>
      </div>
    `;
  }

  function updateCreatorPreviewOnly() {
    const box = document.getElementById('creator-preview');
    if (!box) return;
    box.innerHTML = `<div class="preview-inner">${window.renderStickerVisual({ ...draft, kind: creatorMode })}</div>`;
  }

  function updateInspectorPreviewOnly() {
    const box = document.getElementById('insp-preview');
    const cur = getSelectedSticker();
    if (box && cur) box.innerHTML = `<div class="preview-inner">${window.renderStickerVisual(cur)}</div>`;
  }

  // Click handling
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

    const accBtn = e.target.closest('[data-accent]');
    if (accBtn) { state = await api.updateConfig({ appearance: { accent: accBtn.dataset.accent } }); render(); return; }

    const thBtn = e.target.closest('[data-theme-choice]');
    if (thBtn) { state = await api.updateConfig({ theme: thBtn.dataset.themeChoice }); render(); return; }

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
    } else if (act === 'insp-flip' && selectedStickerId) {
      const cur = getSelectedSticker();
      if (cur) {
        state = await api.updateSticker(selectedStickerId, { flipX: !cur.flipX });
        render();
      }
    } else if (act === 'insp-reactive' && selectedStickerId) {
      const cur = getSelectedSticker();
      if (cur) {
        state = await api.updateSticker(selectedStickerId, { reactive: !cur.reactive });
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

  // Change & live slider inputs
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
        // Also auto-enable the widget if the user toggles one of its display options ON while it was off!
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
    if (el.dataset.inspNeonToggle) {
      state = await api.updateSticker(el.dataset.inspNeonToggle, { glow: el.checked ? 35 : 0 });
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
    }
  });

  root.addEventListener('input', async (e) => {
    const el = e.target;
    if (el.id === 'draft-text') {
      draft.value = el.value;
      draft.name = el.value.slice(0, 22);
      updateCreatorPreviewOnly();
      return;
    }
    if (el.dataset.act === 'bg-opacity') {
      const v = document.getElementById('val-bg-op');
      if (v) v.textContent = `${el.value}%`;
      state = await api.updateConfig({ appearance: { bgOpacity: Number(el.value) / 100 } });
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
      updateCreatorPreviewOnly();
      return;
    }
    if (el.dataset.act === 'draft-glow') {
      draft.glow = Number(el.value);
      const v = document.getElementById('draft-glow-val');
      if (v) v.textContent = `${draft.glow}%`;
      updateCreatorPreviewOnly();
      return;
    }
    if (el.dataset.act === 'draft-speed') {
      draft.speed = Number(el.value) / 100;
      const v = document.getElementById('draft-spd-val');
      if (v) v.textContent = `${draft.speed.toFixed(1)}×`;
      updateCreatorPreviewOnly();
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
      state = await api.updateSticker(el.dataset.inspOp, { opacity: op });
      updateInspectorPreviewOnly();
      return;
    }
    if (el.dataset.inspRot) {
      const r = Number(el.value);
      const v = document.getElementById('insp-rot-val');
      if (v) v.textContent = `${r}°`;
      state = await api.updateSticker(el.dataset.inspRot, { rotation: r });
      updateInspectorPreviewOnly();
      return;
    }
    if (el.dataset.inspGlow) {
      const g = Number(el.value);
      const v = document.getElementById('insp-glow-val');
      if (v) v.textContent = `${g}%`;
      state = await api.updateSticker(el.dataset.inspGlow, { glow: g });
      updateInspectorPreviewOnly();
      return;
    }
    if (el.dataset.inspSpeed) {
      const sp = Number(el.value) / 100;
      const v = document.getElementById('insp-spd-val');
      if (v) v.textContent = `${sp.toFixed(1)}×`;
      state = await api.updateSticker(el.dataset.inspSpeed, { speed: sp });
      updateInspectorPreviewOnly();
    }
  });

  api.onConfigUpdated((newCfg) => {
    const prevLocked = state.locked;
    state = newCfg;
    document.documentElement.setAttribute('data-theme', state.theme === 'light' ? 'light' : 'dark');
    if (prevLocked !== state.locked) render();
  });

  render();
};
