const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Auto-updater
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  downloadUpdate: () => ipcRenderer.invoke('download-update'),
  installUpdate: () => ipcRenderer.invoke('install-update'),
  onUpdateAvailable: (callback) => ipcRenderer.on('update-available', callback),
  onUpdateDownloaded: (callback) => ipcRenderer.on('update-downloaded', callback),
  
  // System operations
  executePowerShell: (command) => ipcRenderer.invoke('execute-powershell', command),
  executePowerShellAdmin: (command) => ipcRenderer.invoke('execute-powershell-admin', command),
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  
  // Settings
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  
  // Process control
  killAllProcesses: () => ipcRenderer.invoke('kill-all-processes')
});