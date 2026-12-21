// Universal client for Adwaita Desktop Widgets (auto-detects Electron vs Web server)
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
  hideWidget: async () => false,
  onConfigUpdated: () => () => {}
};

const params = new URLSearchParams(window.location.search);
const singleWidget = params.get('widget'); // 'clock' | 'stocks' | 'system' | 'notes' | null

let state = null;
const root = document.getElementById('root');

function applyGlobalTheme(cfg) {
  document.documentElement.setAttribute('data-theme', cfg.theme === 'light' ? 'light' : 'dark');
  document.body.classList.toggle('locked', Boolean(cfg.locked));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatPrice(val, currencySymbol = '$') {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  const digits = val >= 1000 ? 0 : val >= 100 ? 2 : 2;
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

function buildSparklineSvg(points, isUp) {
  if (!points || points.length < 2) {
    return `<svg class="stock-spark" viewBox="0 0 58 24"><line x1="2" y1="12" x2="56" y2="12" stroke="currentColor" stroke-opacity="0.2" stroke-width="1.5"/></svg>`;
  }
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const coords = points.map((p, i) => {
    const x = 2 + (i / (points.length - 1)) * 54;
    const y = 21 - ((p - min) / range) * 18;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const color = isUp ? 'var(--green)' : 'var(--red)';
  return `<svg class="stock-spark" viewBox="0 0 58 24" preserveAspectRatio="none">
    <polyline fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${coords.join(' ')}" />
  </svg>`;
}

const ICONS = {
  pin: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  refresh: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>`,
  plus: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  close: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
};

/* ================= CLOCK & WEATHER WIDGET ================= */
function mountClockWidget(container) {
  container.innerHTML = `
    <section class="widget-card" data-widget="clock">
      <div class="widget-header">
        <div class="widget-title"><span class="status-dot"></span>Horloge & Météo</div>
        <div class="widget-actions">
          <button class="icon-btn" data-action="edit-city" title="Changer de ville">${ICONS.pin}</button>
          <button class="icon-btn" data-action="refresh" title="Actualiser">${ICONS.refresh}</button>
          ${api.mode === 'electron' ? `<button class="icon-btn danger" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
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
      <div class="weather-box" data-role="weather">
        <div class="weather-main">
          <span class="weather-icon">☁️</span>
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
    </section>
  `;

  const hmEl = container.querySelector('[data-role="hm"]');
  const secEl = container.querySelector('[data-role="sec"]');
  const dateEl = container.querySelector('[data-role="date"]');
  const wxEl = container.querySelector('[data-role="weather"]');
  const form = container.querySelector('[data-role="city-form"]');
  const input = form.querySelector('input');

  const tick = () => {
    const now = new Date();
    hmEl.textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    secEl.textContent = String(now.getSeconds()).padStart(2, '0');
    dateEl.textContent = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  };
  tick();
  setInterval(tick, 1000);

  const loadWx = async (force = false) => {
    const wx = await api.getWeather(state.city, force);
    if (!wx) return;
    const minMax = wx.min !== null && wx.max !== null ? `${wx.min}° / ${wx.max}°` : '';
    wxEl.innerHTML = `
      <div class="weather-main">
        <span class="weather-icon">${wx.icon}</span>
        <div>
          <div class="weather-temp">${wx.temp !== null ? `${wx.temp}°C` : '—'}</div>
          <div class="weather-desc">${escapeHtml(wx.label)}</div>
        </div>
      </div>
      <div class="weather-meta">
        <button class="city-pill" data-action="edit-city">${escapeHtml(wx.city)}${wx.country ? `, ${escapeHtml(wx.country)}` : ''}</button>
        <span>${minMax}${wx.wind ? ` · ${wx.wind} km/h` : ''}</span>
        ${wx.feelsLike !== undefined && wx.temp !== null ? `<span>Ressenti ${wx.feelsLike}°C</span>` : ''}
      </div>
    `;
  };

  loadWx();
  setInterval(() => loadWx(false), 10 * 60 * 1000);

  container.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'edit-city') {
      form.classList.toggle('hidden');
      if (!form.classList.contains('hidden')) {
        input.value = state.city || '';
        input.focus();
      }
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
    state = await api.updateConfig({ city });
    loadWx(true);
  });
}

/* ================= STOCKS & CRYPTO WIDGET ================= */
function mountStocksWidget(container) {
  container.innerHTML = `
    <section class="widget-card" data-widget="stocks">
      <div class="widget-header">
        <div class="widget-title"><span class="status-dot"></span>Bourse & Crypto</div>
        <div class="widget-actions">
          <button class="icon-btn" data-action="toggle-add" title="Ajouter un ticker">${ICONS.plus}</button>
          <button class="icon-btn" data-action="refresh" title="Actualiser">${ICONS.refresh}</button>
          ${api.mode === 'electron' ? `<button class="icon-btn danger" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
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
        <span>Auto · 60s</span>
      </div>
    </section>
  `;

  const listEl = container.querySelector('[data-role="list"]');
  const updatedEl = container.querySelector('[data-role="updated"]');
  const form = container.querySelector('[data-role="add-form"]');
  const input = form.querySelector('input');

  const renderQuotes = (quotes) => {
    if (!quotes || !quotes.length) {
      listEl.innerHTML = `<div class="empty-state">Clique sur + pour suivre une action ou crypto.</div>`;
      return;
    }
    listEl.innerHTML = quotes
      .map((q) => {
        const isUp = q.changePercent > 0.005;
        const isDown = q.changePercent < -0.005;
        const cls = isUp ? 'up' : isDown ? 'down' : 'flat';
        const sign = isUp ? '+' : '';
        const pct = q.error ? 'Err' : `${sign}${q.changePercent.toFixed(2)}%`;
        return `
          <div class="stock-row" data-symbol="${escapeHtml(q.symbol)}">
            <div class="stock-info">
              <div class="stock-symbol">${escapeHtml(q.symbol)}</div>
              <div class="stock-name">${escapeHtml(q.name)}</div>
            </div>
            ${buildSparklineSvg(q.sparkline, !isDown)}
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
  setInterval(() => loadStocks(false), 60 * 1000);

  container.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const act = btn.dataset.action;
    if (act === 'toggle-add') {
      form.classList.toggle('hidden');
      if (!form.classList.contains('hidden')) input.focus();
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
    <section class="widget-card" data-widget="system">
      <div class="widget-header">
        <div class="widget-title"><span class="status-dot"></span>Système</div>
        <div class="widget-actions">
          ${api.mode === 'electron' ? `<button class="icon-btn danger" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
        </div>
      </div>
      <div class="sys-os-pill" data-role="os">Chargement...</div>
      <div class="metric-block">
        <div class="metric-top">
          <span class="metric-label">Processeur (CPU)</span>
          <span class="metric-val" data-role="cpu-val">0%</span>
        </div>
        <div class="progress-track"><div class="progress-fill" data-role="cpu-bar" style="width:0%"></div></div>
      </div>
      <div class="metric-block">
        <div class="metric-top">
          <span class="metric-label">Mémoire (RAM)</span>
          <span class="metric-val" data-role="ram-val">0 / 0 Go</span>
        </div>
        <div class="progress-track"><div class="progress-fill" data-role="ram-bar" style="width:0%"></div></div>
      </div>
      <div class="sys-footer">
        <span data-role="cores">— cœurs</span>
        <span data-role="uptime">Uptime —</span>
      </div>
    </section>
  `;

  const osEl = container.querySelector('[data-role="os"]');
  const cpuVal = container.querySelector('[data-role="cpu-val"]');
  const cpuBar = container.querySelector('[data-role="cpu-bar"]');
  const ramVal = container.querySelector('[data-role="ram-val"]');
  const ramBar = container.querySelector('[data-role="ram-bar"]');
  const coresEl = container.querySelector('[data-role="cores"]');
  const uptimeEl = container.querySelector('[data-role="uptime"]');

  const barClass = (pct) => (pct >= 85 ? 'progress-fill high' : pct >= 65 ? 'progress-fill warn' : 'progress-fill');

  const refresh = async () => {
    const s = await api.getSystem();
    if (!s) return;
    osEl.textContent = `${s.osName} · ${s.arch}`;
    cpuVal.textContent = `${s.cpuPercent}%`;
    cpuBar.style.width = `${s.cpuPercent}%`;
    cpuBar.className = barClass(s.cpuPercent);
    ramVal.textContent = `${s.memUsedGb} / ${s.memTotalGb} Go (${s.memPercent}%)`;
    ramBar.style.width = `${s.memPercent}%`;
    ramBar.className = barClass(s.memPercent);
    coresEl.textContent = `${s.cpuCores} threads`;
    uptimeEl.textContent = `Uptime ${formatUptime(s.uptimeSec)}`;
  };

  refresh();
  setInterval(refresh, 2500);

  container.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="close"]')) api.hideWidget('system');
  });
}

/* ================= NOTES / TO-DO WIDGET ================= */
function mountNotesWidget(container) {
  container.innerHTML = `
    <section class="widget-card" data-widget="notes">
      <div class="widget-header">
        <div class="widget-title"><span class="status-dot"></span>Notes & To-Do</div>
        <div class="widget-actions">
          ${api.mode === 'electron' ? `<button class="icon-btn danger" data-action="close" title="Masquer">${ICONS.close}</button>` : ''}
        </div>
      </div>
      <form class="inline-form" data-role="note-form">
        <input class="text-input" type="text" placeholder="Nouvelle tâche ou note..." />
        <button class="pill-btn" type="submit">+</button>
      </form>
      <div class="widget-body" data-role="notes-list"></div>
    </section>
  `;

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
        </div>
      `
      )
      .join('');
  };

  renderNotes();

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

/* ================= BOOTSTRAP ================= */
async function init() {
  state = await api.getConfig();
  applyGlobalTheme(state);

  api.onConfigUpdated((newCfg) => {
    state = newCfg;
    applyGlobalTheme(state);
  });

  const mountMap = {
    clock: mountClockWidget,
    stocks: mountStocksWidget,
    system: mountSystemWidget,
    notes: mountNotesWidget
  };

  if (singleWidget && mountMap[singleWidget]) {
    document.body.classList.add('single-mode');
    mountMap[singleWidget](root);
    return;
  }

  // Universal Web Dashboard mode (when opened directly in a browser or Lively Wallpaper)
  document.body.classList.add('dashboard-mode');
  root.innerHTML = `
    <header class="web-topbar">
      <div class="web-brand">
        <img src="./assets/icon.svg" alt="icon" />
        <span>Adwaita Desktop Widgets</span>
      </div>
      <button class="pill-btn" id="theme-toggle">${state.theme === 'dark' ? '☀️ Clair' : '🌙 Sombre'}</button>
    </header>
    <div class="dashboard-grid">
      <div id="slot-clock"></div>
      <div id="slot-stocks"></div>
      <div id="slot-system"></div>
      <div id="slot-notes"></div>
    </div>
  `;

  mountClockWidget(document.getElementById('slot-clock'));
  mountStocksWidget(document.getElementById('slot-stocks'));
  mountSystemWidget(document.getElementById('slot-system'));
  mountNotesWidget(document.getElementById('slot-notes'));

  const toggleBtn = document.getElementById('theme-toggle');
  toggleBtn.addEventListener('click', async () => {
    const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
    state = await api.updateConfig({ theme: nextTheme });
    applyGlobalTheme(state);
    toggleBtn.textContent = nextTheme === 'dark' ? '☀️ Clair' : '🌙 Sombre';
  });
}

init();
