const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('widgetAPI', {
  mode: 'electron',
  platform: process.platform,
  getConfig: () => ipcRenderer.invoke('get-config'),
  updateConfig: (patch) => ipcRenderer.invoke('update-config', patch),
  toggleEditMode: () => ipcRenderer.invoke('toggle-edit-mode'),
  togglePeekMode: () => ipcRenderer.invoke('toggle-peek-mode'),
  getStocks: (symbols, force = false) => ipcRenderer.invoke('get-stocks', { symbols, force }),
  getWeather: (city, force = false) => ipcRenderer.invoke('get-weather', { city, force }),
  getSystem: () => ipcRenderer.invoke('get-system'),
  hideWidget: (name) => ipcRenderer.invoke('hide-widget', name),
  onConfigUpdated: (callback) => {
    const listener = (_event, cfg) => callback(cfg);
    ipcRenderer.on('config-updated', listener);
    return () => ipcRenderer.removeListener('config-updated', listener);
  }
});
