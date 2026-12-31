// =============================================================================
// SINGLE SOURCE OF TRUTH — Widget Registry & Built-in Profiles
// Works seamlessly in BOTH Node/Electron (CommonJS) and Browser/Renderer (window).
// To add a new widget in the future: add 1 entry here + 1 mount function in app.js!
// =============================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    const api = factory();
    root.WIDGET_REGISTRY = api.WIDGET_REGISTRY;
    root.WIDGET_META = api.WIDGET_META;
    root.BUILTIN_PROFILES = api.BUILTIN_PROFILES;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const WIDGET_REGISTRY = [
    { id: 'clock',     title: 'Horloge & Météo',         minW: 220, minH: 130, enabled: true,  x: 22,   y: 44,  width: 332, height: 214 },
    { id: 'stocks',    title: 'Bourse & Crypto',         minW: 230, minH: 160, enabled: true,  x: 22,   y: 494, width: 332, height: 422 },
    { id: 'system',    title: 'Monitoring PC',           minW: 220, minH: 130, enabled: true,  x: 22,   y: 266, width: 332, height: 220 },
    { id: 'notes',     title: 'Notes & To-Do',           minW: 220, minH: 160, enabled: false, x: 1180, y: 44,  width: 332, height: 290 },
    { id: 'pomodoro',  title: 'Focus & Pomodoro',        minW: 230, minH: 185, enabled: false, x: 820,  y: 44,  width: 310, height: 245 },
    { id: 'launcher',  title: 'Raccourcis Rapides',      minW: 230, minH: 150, enabled: false, x: 820,  y: 300, width: 332, height: 205 },
    { id: 'quote',     title: 'Objectif & Inspiration',  minW: 230, minH: 145, enabled: false, x: 820,  y: 516, width: 340, height: 190 },
    { id: 'media',     title: 'Musique / Spotify',       minW: 210, minH: 145, enabled: false, x: 370,  y: 266, width: 268, height: 300 },
    { id: 'countdown', title: 'Deadlines & Compteur',    minW: 230, minH: 145, enabled: false, x: 370,  y: 486, width: 332, height: 190 },
    { id: 'agents',    title: 'Agents IA Live',          minW: 250, minH: 180, enabled: true,  x: 1160, y: 44,  width: 356, height: 420 },
    { id: 'recap',     title: 'Rapport de la Semaine',   minW: 230, minH: 145, enabled: true,  x: 1180, y: 64,  width: 340, height: 204 }
  ];

  const WIDGET_META = {};
  const DEFAULT_WIDGETS = {};
  for (const w of WIDGET_REGISTRY) {
    WIDGET_META[w.id] = { title: w.title, minW: w.minW, minH: w.minH };
    DEFAULT_WIDGETS[w.id] = { enabled: w.enabled, x: w.x, y: w.y, width: w.width, height: w.height };
  }

  const BUILTIN_PROFILES = [
    {
      id: 'builtin-epita',
      name: 'EPITA / Focus',
      builtin: true,
      appearance: { style: 'tokyo', shape: 'rounded', borderMode: 'thin', accent: '#7aa2f7', bgOpacity: 0.92 },
      modules: { widgets: true, stickers: false },
      enabledWidgets: ['clock', 'pomodoro', 'countdown', 'quote']
    },
    {
      id: 'builtin-chill',
      name: 'Chill / Musique',
      builtin: true,
      appearance: { style: 'arcane', shape: 'rounded', borderMode: 'glow', accent: '#ff2e97', bgOpacity: 0.88 },
      modules: { widgets: true, stickers: true },
      enabledWidgets: ['clock', 'media', 'quote']
    },
    {
      id: 'builtin-minimal',
      name: 'Minimaliste',
      builtin: true,
      appearance: { style: 'minimal', shape: 'rounded', borderMode: 'none', accent: '#33ccff', bgOpacity: 0.72 },
      modules: { widgets: true, stickers: false },
      enabledWidgets: ['clock']
    }
  ];

  return { WIDGET_REGISTRY, WIDGET_META, DEFAULT_WIDGETS, BUILTIN_PROFILES };
});
