const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('widgetAPI', {
  mode: 'electron',
  platform: process.platform,
  getConfig: () => ipcRenderer.invoke('get-config'),
  updateConfig: (patch) => ipcRenderer.invoke('update-config', patch),
  toggleEditMode: () => ipcRenderer.invoke('toggle-edit-mode'),
  togglePeekMode: () => ipcRenderer.invoke('toggle-peek-mode'),
  resetPositions: () => ipcRenderer.invoke('reset-positions'),
  resizeStart: () => ipcRenderer.invoke('resize-start'),
  resizeStep: () => ipcRenderer.invoke('resize-step'),
  resizeEnd: () => ipcRenderer.invoke('resize-end'),
  dragStart: () => ipcRenderer.invoke('drag-start'),
  dragStep: () => ipcRenderer.invoke('drag-step'),
  dragEnd: () => ipcRenderer.invoke('drag-end'),
  setInputFocus: (enabled) => ipcRenderer.invoke('set-input-focus', Boolean(enabled)),
  openStudio: (tab = 'style') => ipcRenderer.invoke('open-studio', tab),
  pickStickerImage: () => ipcRenderer.invoke('pick-sticker-image'),
  listStickerLibrary: () => ipcRenderer.invoke('list-sticker-library'),
  addLibrarySticker: (fileName) => ipcRenderer.invoke('add-library-sticker', fileName),
  queryStickerCatalog: (params) => ipcRenderer.invoke('query-sticker-catalog', params),
  addCatalogSticker: (itemId) => ipcRenderer.invoke('add-catalog-sticker', itemId),
  openStickerFolder: () => ipcRenderer.invoke('open-sticker-folder'),
  addSticker: (sticker) => ipcRenderer.invoke('add-sticker', sticker),
  updateSticker: (id, patch) => ipcRenderer.invoke('update-sticker', { id, patch }),
  upscaleSticker: (id) => ipcRenderer.invoke('upscale-sticker', id),
  deleteSticker: (id) => ipcRenderer.invoke('delete-sticker', id),
  duplicateSticker: (id) => ipcRenderer.invoke('duplicate-sticker', id),
  reorderSticker: (id, dir) => ipcRenderer.invoke('reorder-sticker', { id, dir }),
  switchStickerGroup: (groupIndex) => ipcRenderer.invoke('switch-sticker-group', groupIndex),
  renameStickerGroup: (groupIndex, name) => ipcRenderer.invoke('rename-sticker-group', { groupIndex, name }),
  getStocks: (symbols, force = false) => ipcRenderer.invoke('get-stocks', { symbols, force }),
  getWeather: (city, force = false) => ipcRenderer.invoke('get-weather', { city, force }),
  getSystem: () => ipcRenderer.invoke('get-system'),
  getMedia: (force = false) => ipcRenderer.invoke('get-media', { force }),
  controlMedia: (action) => ipcRenderer.invoke('control-media', action),
  saveProfile: (name) => ipcRenderer.invoke('save-profile', name),
  applyProfile: (profileId) => ipcRenderer.invoke('apply-profile', profileId),
  deleteProfile: (profileId) => ipcRenderer.invoke('delete-profile', profileId),
  hideWidget: (name) => ipcRenderer.invoke('hide-widget', name),
  toggleModule: (name, enabled) => ipcRenderer.invoke('toggle-module', { name, enabled }),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  onConfigUpdated: (callback) => {
    const listener = (_event, cfg) => callback(cfg);
    ipcRenderer.on('config-updated', listener);
    return () => ipcRenderer.removeListener('config-updated', listener);
  }
});
