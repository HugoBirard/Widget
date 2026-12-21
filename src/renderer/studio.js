// Live Studio Customizer UI: Styles, Shapes, Display Options, and Animated/Static Sticker Creator
window.mountStudioApp = function (root, api, initialState, initialTab = 'style') {
  let state = initialState;
  let activeTab = initialTab || 'style';
  let creatorMode = 'builtin'; // 'builtin' | 'image' | 'text'
  let pickedImage = null;

  document.body.classList.add('studio-mode');
  document.body.classList.remove('single-mode', 'dashboard-mode');

  const STYLES = [
    { id: 'hyprland', name: 'Hyprland Néon', desc: 'Verre sombre + bordure dégradée cyan/lavande' },
    { id: 'adwaita',  name: 'Fedora Adwaita', desc: 'Charbon mat sobre et bordure fine' },
    { id: 'glass',    name: 'Frosted Glass', desc: 'Ultra translucide, filet blanc minimal' },
    { id: 'cyber',    name: 'Cyber Terminal', desc: 'Noir profond, néon électrique & mono' },
    { id: 'minimal',  name: 'Minimaliste', desc: 'Sans bordure, fondu dans le fond d\'écran' }
  ];

  const SHAPES = [
    { id: 'rounded', name: 'Arrondi' },
    { id: 'pill',    name: 'Galet' },
    { id: 'sharp',   name: 'Carré' },
    { id: 'cut',     name: 'Biseauté Cyber' }
  ];

  const ACCENTS = [
    { name: 'Hypr Cyan',   hex: '#33ccff' },
    { name: 'Fedora Bleu', hex: '#3584e4' },
    { name: 'Lavande',     hex: '#cba6f7' },
    { name: 'Vert Menthe', hex: '#00ff99' },
    { name: 'Rose Jinx',   hex: '#f38ba8' },
    { name: 'Ambre',       hex: '#f9e2af' }
  ];

  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  function render() {
    const app = state.appearance || {};
    const disp = state.display || {};
    const clk = disp.clock || {};
    const stk = disp.stocks || {};
    const sys = disp.system || {};
    const isEditing = !state.locked;

    root.innerHTML = `
      <div class="studio-shell">
        <aside class="studio-sidebar">
          <div class="studio-brand">
            <span class="status-dot"></span>
            <div>
              <div class="studio-brand-title">Widget Studio</div>
              <div class="studio-brand-sub">Hyprland · Multi-OS</div>
            </div>
          </div>

          <nav class="studio-nav">
            <button class="studio-tab ${activeTab === 'style' ? 'active' : ''}" data-tab="style">🎨 Style & Forme</button>
            <button class="studio-tab ${activeTab === 'display' ? 'active' : ''}" data-tab="display">👁 Affichage</button>
            <button class="studio-tab ${activeTab === 'stickers' ? 'active' : ''}" data-tab="stickers">✨ Stickers (${(state.stickers || []).length})</button>
          </nav>

          <div class="studio-side-actions">
            <button class="studio-action-btn ${isEditing ? 'editing-on' : ''}" data-act="toggle-edit">
              ${isEditing ? '✓ Verrouiller les positions' : '✎ Mode modification'}
            </button>
            <button class="studio-action-btn" data-act="reset-pos">🔄 Réinitialiser positions</button>
          </div>
        </aside>

        <section class="studio-main">
          ${activeTab === 'style' ? renderStyleTab(app) : ''}
          ${activeTab === 'display' ? renderDisplayTab(clk, stk, sys) : ''}
          ${activeTab === 'stickers' ? renderStickersTab() : ''}
        </section>
      </div>
    `;
  }

  function renderStyleTab(app) {
    const opPct = Math.round((app.bgOpacity ?? 0.9) * 100);
    return `
      <h2 class="studio-heading">Style & Forme des widgets</h2>
      <p class="studio-hint">Tous les changements s'appliquent instantanément sur ton bureau.</p>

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

      <div class="studio-section">
        <div class="studio-label">Forme des cartes</div>
        <div class="pill-row">
          ${SHAPES.map(
            (sh) => `<button class="seg-btn ${app.shape === sh.id ? 'selected' : ''}" data-shape-choice="${sh.id}">${sh.name}</button>`
          ).join('')}
        </div>
      </div>

      <div class="studio-section two-col">
        <div>
          <div class="studio-label">Couleur d'accent</div>
          <div class="swatch-row">
            ${ACCENTS.map(
              (c) => `<button class="swatch ${(app.accent || '').toLowerCase() === c.hex ? 'selected' : ''}" style="background:${c.hex}" title="${c.name}" data-accent="${c.hex}"></button>`
            ).join('')}
            <input type="color" class="color-picker" value="${esc(app.accent || '#33ccff')}" data-act="accent-picker" title="Couleur personnalisée" />
          </div>
        </div>
        <div>
          <div class="studio-label">Thème</div>
          <div class="pill-row">
            <button class="seg-btn ${state.theme !== 'light' ? 'selected' : ''}" data-theme-choice="dark">🌙 Sombre</button>
            <button class="seg-btn ${state.theme === 'light' ? 'selected' : ''}" data-theme-choice="light">☀️ Clair</button>
          </div>
        </div>
      </div>

      <div class="studio-section">
        <div class="studio-label">Opacité du fond : <strong>${opPct}%</strong></div>
        <input class="studio-range" type="range" min="25" max="100" value="${opPct}" data-act="bg-opacity" />
      </div>
    `;
  }

  function renderDisplayTab(clk, stk, sys) {
    const chk = (key, label, checked) => `
      <label class="toggle-row">
        <span>${label}</span>
        <input type="checkbox" ${checked ? 'checked' : ''} data-toggle-key="${key}" />
      </label>`;

    return `
      <h2 class="studio-heading">Choix d'affichage</h2>
      <p class="studio-hint">Choisis exactement quels widgets et quelles informations afficher.</p>

      <div class="studio-section">
        <div class="studio-label">Widgets actifs</div>
        <div class="toggle-grid">
          ${chk('widget.clock',  'Horloge & Météo', Boolean(state.widgets?.clock?.enabled))}
          ${chk('widget.stocks', 'Bourse & Crypto', Boolean(state.widgets?.stocks?.enabled))}
          ${chk('widget.system', 'Monitoring Système', Boolean(state.widgets?.system?.enabled))}
          ${chk('widget.notes',  'Notes & To-Do', Boolean(state.widgets?.notes?.enabled))}
        </div>
      </div>

      <div class="studio-section">
        <div class="studio-label">Horloge & Météo</div>
        <div class="toggle-grid">
          ${chk('display.clock.format24h',   'Format 24 heures', clk.format24h !== false)}
          ${chk('display.clock.showSeconds', 'Afficher les secondes', clk.showSeconds !== false)}
          ${chk('display.clock.showDate',    'Afficher la date', clk.showDate !== false)}
          ${chk('display.clock.showWeather', 'Afficher le bloc météo', clk.showWeather !== false)}
        </div>
      </div>

      <div class="studio-section">
        <div class="studio-label">Bourse & Crypto</div>
        <div class="toggle-grid">
          ${chk('display.stocks.showSparkline', 'Afficher les courbes', stk.showSparkline !== false)}
          ${chk('display.stocks.showName',      'Afficher le nom complet', stk.showName !== false)}
          ${chk('display.stocks.compact',       'Mode compact', Boolean(stk.compact))}
        </div>
      </div>

      <div class="studio-section">
        <div class="studio-label">Monitoring Système</div>
        <div class="toggle-grid">
          ${chk('display.system.showOs',     'Afficher le nom de l\'OS', sys.showOs !== false)}
          ${chk('display.system.showCpu',    'Afficher la barre CPU', sys.showCpu !== false)}
          ${chk('display.system.showRam',    'Afficher la barre RAM', sys.showRam !== false)}
          ${chk('display.system.showFooter', 'Afficher threads & Uptime', sys.showFooter !== false)}
        </div>
      </div>
    `;
  }

  function renderStickersTab() {
    const stickers = state.stickers || [];
    return `
      <h2 class="studio-heading">Créateur de Stickers bureau</h2>
      <p class="studio-hint">Stickers décoratifs fixes ou animés (GIF, WebP, PNG, SVG, Texte) collés au fond d'écran. Passe en <strong>Mode modification</strong> pour les déplacer et redimensionner.</p>

      <div class="studio-section creator-box">
        <div class="pill-row" style="margin-bottom:10px;">
          <button class="seg-btn ${creatorMode === 'builtin' ? 'selected' : ''}" data-cmode="builtin">✨ Animés intégrés</button>
          <button class="seg-btn ${creatorMode === 'image' ? 'selected' : ''}" data-cmode="image">🖼️ Image / GIF perso</button>
          <button class="seg-btn ${creatorMode === 'text' ? 'selected' : ''}" data-cmode="text">✍️ Texte / Emoji</button>
        </div>

        ${
          creatorMode === 'builtin'
            ? `<div class="preset-sticker-grid">
                ${window.BUILTIN_STICKERS.map(
                  (b) => `
                  <button class="preset-sticker-btn" data-add-builtin="${b.id}" title="Ajouter ${b.name}">
                    <div class="preset-thumb">${b.svg(state.appearance?.accent || '#33ccff')}</div>
                    <span>${b.name}</span>
                  </button>`
                ).join('')}
              </div>`
            : ''
        }

        ${
          creatorMode === 'image'
            ? `<div class="creator-form">
                <div class="pill-row">
                  <button class="pill-btn" data-act="pick-image">📁 Choisir PNG / GIF / WebP / SVG…</button>
                  <span class="studio-hint" style="margin:0;">${pickedImage ? esc(pickedImage.displayName) : 'Aucun fichier sélectionné'}</span>
                </div>
                <div class="creator-controls">
                  <label>Animation
                    <select class="text-input" id="img-anim">
                      ${window.STICKER_ANIMATIONS.map((a) => `<option value="${a.id}">${a.label}</option>`).join('')}
                    </select>
                  </label>
                  <label>Taille (px)
                    <input class="text-input" id="img-size" type="number" min="70" max="380" value="160" />
                  </label>
                  <button class="pill-btn" data-act="create-image-sticker" ${pickedImage ? '' : 'disabled'}>+ Ajouter au bureau</button>
                </div>
              </div>`
            : ''
        }

        ${
          creatorMode === 'text'
            ? `<div class="creator-form">
                <input class="text-input" id="txt-val" type="text" placeholder="Ex: EPITA // SPE, 🔥, GG, STAY FOCUSED..." value="HYPR // 2026" />
                <div class="creator-controls">
                  <label>Animation
                    <select class="text-input" id="txt-anim">
                      ${window.STICKER_ANIMATIONS.map((a) => `<option value="${a.id}" ${a.id === 'float' ? 'selected' : ''}>${a.label}</option>`).join('')}
                    </select>
                  </label>
                  <label>Couleur
                    <input type="color" class="color-picker" id="txt-color" value="${esc(state.appearance?.accent || '#33ccff')}" />
                  </label>
                  <label>Taille
                    <input class="text-input" id="txt-size" type="number" min="80" max="360" value="150" />
                  </label>
                  <button class="pill-btn" data-act="create-text-sticker">+ Ajouter</button>
                </div>
              </div>`
            : ''
        }
      </div>

      <div class="studio-section">
        <div class="studio-label">Mes stickers actifs (${stickers.length})</div>
        <div class="sticker-list">
          ${
            !stickers.length
              ? `<div class="empty-state">Aucun sticker pour l'instant — crée-en un ci-dessus !</div>`
              : stickers
                  .map(
                    (s) => `
                  <div class="sticker-manage-row" data-sid="${esc(s.id)}">
                    <input type="checkbox" ${s.enabled !== false ? 'checked' : ''} data-stk-toggle="${esc(s.id)}" title="Afficher/Masquer" />
                    <div class="sticker-mini-name">${esc(s.name || s.value)}</div>
                    <select class="text-input compact-sel" data-stk-anim="${esc(s.id)}">
                      ${window.STICKER_ANIMATIONS.map((a) => `<option value="${a.id}" ${s.anim === a.id ? 'selected' : ''}>${a.label}</option>`).join('')}
                    </select>
                    <input class="mini-range" type="range" min="-45" max="45" value="${Number(s.rotation || 0)}" title="Rotation (${Number(s.rotation || 0)}°)" data-stk-rot="${esc(s.id)}" />
                    <input class="mini-range" type="range" min="20" max="100" value="${Math.round((s.opacity ?? 0.95) * 100)}" title="Opacité" data-stk-op="${esc(s.id)}" />
                    <button class="icon-btn danger" data-stk-del="${esc(s.id)}" title="Supprimer">×</button>
                  </div>`
                  )
                  .join('')
          }
        </div>
      </div>
    `;
  }

  // Event delegation
  root.addEventListener('click', async (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      activeTab = tabBtn.dataset.tab;
      render();
      return;
    }

    const styleBtn = e.target.closest('[data-style-choice]');
    if (styleBtn) {
      state = await api.updateConfig({ appearance: { style: styleBtn.dataset.styleChoice } });
      render();
      return;
    }

    const shapeBtn = e.target.closest('[data-shape-choice]');
    if (shapeBtn) {
      state = await api.updateConfig({ appearance: { shape: shapeBtn.dataset.shapeChoice } });
      render();
      return;
    }

    const accBtn = e.target.closest('[data-accent]');
    if (accBtn) {
      state = await api.updateConfig({ appearance: { accent: accBtn.dataset.accent } });
      render();
      return;
    }

    const thBtn = e.target.closest('[data-theme-choice]');
    if (thBtn) {
      state = await api.updateConfig({ theme: thBtn.dataset.themeChoice });
      render();
      return;
    }

    const cmodeBtn = e.target.closest('[data-cmode]');
    if (cmodeBtn) {
      creatorMode = cmodeBtn.dataset.cmode;
      render();
      return;
    }

    const builtinBtn = e.target.closest('[data-add-builtin]');
    if (builtinBtn) {
      const preset = window.BUILTIN_STICKERS.find((b) => b.id === builtinBtn.dataset.addBuiltin);
      if (preset) {
        state = await api.addSticker({
          name: preset.name,
          kind: 'builtin',
          value: preset.id,
          anim: preset.defaultAnim || 'float',
          color: state.appearance?.accent || '#33ccff',
          size: 136
        });
        render();
      }
      return;
    }

    const delBtn = e.target.closest('[data-stk-del]');
    if (delBtn) {
      state = await api.deleteSticker(delBtn.dataset.stkDel);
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
    } else if (act === 'pick-image') {
      const res = await api.pickStickerImage();
      if (res) {
        pickedImage = res;
        render();
      }
    } else if (act === 'create-image-sticker' && pickedImage) {
      const anim = document.getElementById('img-anim')?.value || 'none';
      const size = Number(document.getElementById('img-size')?.value || 160);
      state = await api.addSticker({
        name: pickedImage.displayName,
        kind: 'image',
        value: pickedImage.fileName,
        anim,
        size
      });
      pickedImage = null;
      render();
    } else if (act === 'create-text-sticker') {
      const val = document.getElementById('txt-val')?.value.trim();
      if (!val) return;
      const anim = document.getElementById('txt-anim')?.value || 'float';
      const color = document.getElementById('txt-color')?.value || '#33ccff';
      const size = Number(document.getElementById('txt-size')?.value || 150);
      state = await api.addSticker({
        name: val.slice(0, 20),
        kind: 'text',
        value: val,
        anim,
        color,
        size
      });
      render();
    }
  });

  root.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.dataset.toggleKey) {
      const parts = el.dataset.toggleKey.split('.');
      const checked = el.checked;
      if (parts[0] === 'widget') {
        state = await api.updateConfig({ widgets: { [parts[1]]: { enabled: checked } } });
      } else if (parts[0] === 'display') {
        state = await api.updateConfig({ display: { [parts[1]]: { [parts[2]]: checked } } });
      }
      render();
      return;
    }

    if (el.dataset.act === 'accent-picker') {
      state = await api.updateConfig({ appearance: { accent: el.value } });
      render();
      return;
    }

    if (el.dataset.stkToggle) {
      state = await api.updateSticker(el.dataset.stkToggle, { enabled: el.checked });
      render();
      return;
    }

    if (el.dataset.stkAnim) {
      state = await api.updateSticker(el.dataset.stkAnim, { anim: el.value });
      render();
      return;
    }
  });

  root.addEventListener('input', async (e) => {
    const el = e.target;
    if (el.dataset.act === 'bg-opacity') {
      const val = Number(el.value) / 100;
      const lbl = el.previousElementSibling?.querySelector('strong');
      if (lbl) lbl.textContent = `${el.value}%`;
      state = await api.updateConfig({ appearance: { bgOpacity: val } });
      return;
    }
    if (el.dataset.stkRot) {
      state = await api.updateSticker(el.dataset.stkRot, { rotation: Number(el.value) });
      return;
    }
    if (el.dataset.stkOp) {
      state = await api.updateSticker(el.dataset.stkOp, { opacity: Number(el.value) / 100 });
      return;
    }
  });

  api.onConfigUpdated((newCfg) => {
    state = newCfg;
    document.documentElement.setAttribute('data-theme', state.theme === 'light' ? 'light' : 'dark');
  });

  render();
};
