'use strict';
const {app,BrowserWindow,protocol,session,shell,dialog,Menu,clipboard,ipcMain,powerMonitor}=require('electron');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const {allowedExternal,assetPath,denyWebPermissions,CSP}=require('./policy.cjs');
const {backupStore, expiringClipboard, trustedDocument} = require('./desktop.cjs');
app.setName('WordKeep');
app.disableHardwareAcceleration();
process.once('SIGTERM',()=>app.quit());
protocol.registerSchemesAsPrivileged([{scheme:'wordkeep',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
if(!app.requestSingleInstanceLock()){app.quit()}else{
 let window;
 app.on('second-instance',()=>{if(window && !window.isDestroyed()){if(window.isMinimized())window.restore();window.focus()}});
 app.whenReady().then(()=>{
  const backups = backupStore(app.getPath('userData'));
  const timedClipboard = expiringClipboard(clipboard);
  const localHandler = (name, action) => ipcMain.handle('wordkeep:' + name, (event, ...args) => {
    if (!trustedDocument(event, window)) throw new Error('Document non autorisé.');
    return action(...args);
  });
  localHandler('copy', text => {
    if (!window.isFocused()) throw new Error('La fenêtre doit être active.');
    timedClipboard.copy(text);
  });
  localHandler('choose-folder', async () => {
    if (!window.isFocused()) throw new Error('La fenêtre doit être active.');
    const choice = await dialog.showOpenDialog(window, {
      title:'Dossier des sauvegardes chiffrées WordKeep', properties:['openDirectory', 'createDirectory']
    });
    if (choice.canceled || !choice.filePaths.length) return backups.status();
    return backups.select(choice.filePaths[0]);
  });
  localHandler('backup', serialized => backups.backup(serialized));
  localHandler('backup-status', () => backups.status());
  const lockWindow = () => {
    if (window && !window.isDestroyed() && !window.webContents.isDestroyed() && !window.webContents.isCrashed()) window.webContents.send('wordkeep:lock');
  };
  // Preserve the paste window on a normal app switch, but never across a system lock.
  const lockSession = () => {
    lockWindow();
    timedClipboard.expire();
  };
  if (process.platform === 'linux') {
    const {monitorLinuxLock} = require('./linux-session.cjs');
    app.once('will-quit', monitorLinuxLock(lockSession));
  }
  powerMonitor.on('suspend', lockSession);
  powerMonitor.on('resume', lockSession);
  powerMonitor.on('lock-screen', lockSession);
  app.on('will-quit', () => timedClipboard.expire());
  const ses=session.defaultSession;
  denyWebPermissions(ses);
  ses.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!['wordkeep:','devtools:'].includes(new URL(details.url).protocol)&&!details.url.startsWith('blob:wordkeep://app/')}));
  protocol.handle('wordkeep',async request=>{
   const relative=assetPath(request.url);
   if(!relative)return new Response('Not found',{status:404});
   try{const bytes=await readFile(path.join(__dirname,'..','dist',relative));const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};return new Response(bytes,{headers:{'Content-Type':types[path.extname(relative)]||'application/octet-stream','Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})}catch{return new Response('Not found',{status:404})}
  });
  function createWindow(){
   window=new BrowserWindow({width:1280,height:900,minWidth:780,minHeight:650,title:'WordKeep · ALPHA · @guestop89',icon:path.join(__dirname,'..','assets','icon.png'),backgroundColor:'#0d111b',webPreferences:{preload:path.join(__dirname,'preload.cjs'),spellcheck:false,nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,devTools:!app.isPackaged}});
   window.webContents.setWindowOpenHandler(({url})=>{
    // Open saved HTTPS destinations only in the system browser, after an explicit local click.
    if(!window.isDestroyed() && window.webContents.isFocused() && window.webContents.getURL()==='wordkeep://app/index.html' && allowedExternal(url)) {
     shell.openExternal(new URL(url).href).catch(()=>{});
    }
    return {action:'deny'};
   });
   window.webContents.on('will-navigate',(event,url)=>{if(url!=='wordkeep://app/index.html')event.preventDefault()});
   window.webContents.on('will-attach-webview',event=>event.preventDefault());
   window.on('blur', lockWindow);
   window.webContents.on('render-process-gone', timedClipboard.expire);
   window.once('closed', () => {
    window = null;
    timedClipboard.expire();
   });
   window.loadURL('wordkeep://app/index.html');
   const template=[{label:'WordKeep',submenu:[{label:'À propos de WordKeep',click:()=>dialog.showMessageBox(window,{type:'info',title:'WordKeep',message:'WordKeep '+app.getVersion()+' · ALPHA',detail:'Par @guestop89\nhttps://github.com/guestop89\nCoffre local chiffré. Version expérimentale, sans audit indépendant.'})},{type:'separator'},{role:'quit',label:'Quitter'}]},{label:'Édition',submenu:[{role:'undo',label:'Annuler'},{role:'redo',label:'Rétablir'},{type:'separator'},{role:'cut',label:'Couper'},{role:'copy',label:'Copier'},{role:'paste',label:'Coller'},{role:'selectAll',label:'Tout sélectionner'}]},{label:'Affichage',submenu:[{role:'resetZoom',label:'Taille réelle'},{role:'zoomIn',label:'Agrandir'},{role:'zoomOut',label:'Réduire'},{role:'togglefullscreen',label:'Plein écran'}]}];
   Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  }
  createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow()});
 });
 app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
}
