'use strict';
const {contextBridge, ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('wordkeepDesktop', {
  copy: text => ipcRenderer.invoke('wordkeep:copy', text),
  chooseBackupFolder: () => ipcRenderer.invoke('wordkeep:choose-folder'),
  backup: envelope => ipcRenderer.invoke('wordkeep:backup', envelope),
  backupStatus: () => ipcRenderer.invoke('wordkeep:backup-status'),
  onLock(callback) {
    if (typeof callback !== 'function') throw new TypeError('Fonction attendue.');
    const listener = () => callback();
    ipcRenderer.on('wordkeep:lock', listener);
    return () => ipcRenderer.removeListener('wordkeep:lock', listener);
  }
});
