'use strict';
const {app,BrowserWindow,protocol,session,shell,dialog,Menu}=require('electron');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const {allowedExternal,assetPath,allowedPermission,CSP}=require('./policy.cjs');
app.setName('WordKeep');
app.disableHardwareAcceleration();
process.once('SIGTERM',()=>app.quit());
protocol.registerSchemesAsPrivileged([{scheme:'wordkeep',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
if(!app.requestSingleInstanceLock()){app.quit()}else{
 let window;
 app.on('second-instance',()=>{if(window){if(window.isMinimized())window.restore();window.focus()}});
 app.whenReady().then(()=>{
  const ses=session.defaultSession;
  ses.setPermissionRequestHandler((wc,permission,callback,details)=>callback(Boolean(window&&wc===window.webContents&&wc.isFocused()&&allowedPermission(permission,details.requestingUrl||wc.getURL(),details.isMainFrame))));
  ses.setPermissionCheckHandler((wc,permission,origin,details)=>Boolean(window&&wc===window.webContents&&wc.isFocused()&&allowedPermission(permission,origin,details.isMainFrame)));
  ses.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!['wordkeep:','devtools:'].includes(new URL(details.url).protocol)&&!details.url.startsWith('blob:wordkeep://app/')}));
  protocol.handle('wordkeep',async request=>{
   const relative=assetPath(request.url);
   if(!relative)return new Response('Not found',{status:404});
   try{const bytes=await readFile(path.join(__dirname,'..','dist',relative));const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};return new Response(bytes,{headers:{'Content-Type':types[path.extname(relative)]||'application/octet-stream','Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})}catch{return new Response('Not found',{status:404})}
  });
  function createWindow(){
   window=new BrowserWindow({width:1280,height:900,minWidth:780,minHeight:650,title:'WordKeep · ALPHA · @guestop89',icon:path.join(__dirname,'..','assets','icon.png'),backgroundColor:'#142b37',webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,devTools:!app.isPackaged}});
   window.webContents.setWindowOpenHandler(({url})=>{if(allowedExternal(url)){dialog.showMessageBox(window,{type:'question',title:'Ouvrir un site externe',message:'Ouvrir ce site dans votre navigateur ?',detail:new URL(url).origin+'\nLe coffre sera verrouillé lorsque WordKeep perd le premier plan.',buttons:['Annuler','Ouvrir'],defaultId:0,cancelId:0}).then(({response})=>{if(response===1)shell.openExternal(url).catch(()=>{})})}return {action:'deny'}});
   window.webContents.on('will-navigate',(event,url)=>{if(url!=='wordkeep://app/index.html')event.preventDefault()});
   window.webContents.on('will-attach-webview',event=>event.preventDefault());
   window.loadURL('wordkeep://app/index.html');
   const template=[{label:'WordKeep',submenu:[{label:'À propos de WordKeep',click:()=>dialog.showMessageBox(window,{type:'info',title:'WordKeep',message:'WordKeep '+app.getVersion()+' · ALPHA',detail:'Par @guestop89\nhttps://github.com/guestop89\nCoffre local chiffré. Version expérimentale, sans audit indépendant.'})},{type:'separator'},{role:'quit',label:'Quitter'}]},{label:'Édition',submenu:[{role:'undo',label:'Annuler'},{role:'redo',label:'Rétablir'},{type:'separator'},{role:'cut',label:'Couper'},{role:'copy',label:'Copier'},{role:'paste',label:'Coller'},{role:'selectAll',label:'Tout sélectionner'}]},{label:'Affichage',submenu:[{role:'resetZoom',label:'Taille réelle'},{role:'zoomIn',label:'Agrandir'},{role:'zoomOut',label:'Réduire'},{role:'togglefullscreen',label:'Plein écran'}]}];
   Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  }
  createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow()});
 });
 app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
}
