const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('zoo', {
  // Window controls
  minimize: () => ipcRenderer.send('win-minimize'),
  close: () => ipcRenderer.send('win-close'),

  // Settings
  loadSettings: () => ipcRenderer.invoke('load-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),

  // Backup operations
  runBackup: (config) => ipcRenderer.invoke('run-backup', config),
  testConnection: (config) => ipcRenderer.invoke('test-connection', config),
  listBackups: (folder) => ipcRenderer.invoke('list-backups', folder),
  deleteBackup: (filePath) => ipcRenderer.invoke('delete-backup', filePath),
  cleanupBackups: (config) => ipcRenderer.invoke('cleanup-backups', config),

  // File system
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  openFolder: (folderPath) => ipcRenderer.invoke('open-folder', folderPath),

  // Auto-detect
  detectHeidi: () => ipcRenderer.invoke('detect-heidi'),

  // Encryption
  encryptPassword: (text) => ipcRenderer.invoke('encrypt-password', text),
  decryptPassword: (data) => ipcRenderer.invoke('decrypt-password', data),

  // App info
  getVersion: () => ipcRenderer.invoke('get-version'),

  // Tray event
  onTrayBackup: (callback) => ipcRenderer.on('tray-backup-now', callback)
});
