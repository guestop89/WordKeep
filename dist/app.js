import {applyTheme, themePicker, setupStyleDialog} from './themes.js';
import {openRestore} from './recovery.js';
import {openCsvImport, renderTrash, openPasswordChange, moveToTrash, purgeExpiredTrash, resumePendingCsv} from './vault-tools.js';
import {animateLogin, updateNav, animatePage, animateFavorite, copyFeedback, initAtmosphere, replayWelcome} from './interactions.js';
import {createVault, unlockVault, seal, generatePassword, validateEnvelope} from './crypto.js';
import {normalizeRecords, auditRecords, getService, safeUrl as safeHttps} from './accounts.js';

const $ = id => document.getElementById(id);
// Deliberately unchanged: all previous vaults and encrypted exports remain compatible.
const SLOT = 'wordkeep.v1';
const labels = {vault:'Comptes importants',real:'Comptes secondaires',test:'Comptes jetables',generator:'Générateur',security:'Sécurité',settings:'Réglages & sauvegardes'};
const descriptions = {
  vault:'L’essentiel de votre vie numérique, à portée de main.',
  real:'Vos comptes du quotidien, organisés au même endroit.',
  test:'Vos accès occasionnels, jetables ou destinés aux essais.',
  generator:'Un mot de passe unique. Une bonne habitude, en un geste.',
  security:'Un état des lieux local. Des actions concrètes pour avancer.',
  settings:'Votre coffre, vos sauvegardes et votre confort d’utilisation.'
};
const sectionNames = ['vault','real','test'];
const reasonNames = {duplicate:'Mot de passe réutilisé',short:'Mot de passe court',noMfa:'2FA à renseigner',missingUrl:'Adresse du site manquante'};
let records = [], key = null, envelope = null, snapshot = null, epoch = 0, busy = false;
let currentView = 'vault', editId = null, lastActivity = Date.now(), idleMinutes = 2;
let filter = '', sort = 'title', accountFilter = 'all', securityFilter = 'all', visibleCount = 80;
let searchLimit = 60, searchIndex = 0, securityLimit = 100, lastRenderedView = null;
let lockReason = '';
let passwordCounts = new Map(), audit = null, maskVisibleSecret = null;
let preferences = {motion:true,compact:false};
try { const p=JSON.parse(localStorage.getItem('wordkeep.ui') || '{}'); preferences={theme:p.theme,motion:p.motion!==false,compact:p.compact===true,focus:p.focus===true,idle:[1,2,5].includes(p.idle)?p.idle:2}; idleMinutes=preferences.idle; } catch {}
function applyPreferences() {
  applyTheme(preferences.theme);
  document.documentElement.dataset.motion = preferences.motion ? 'on' : 'off';
  document.documentElement.dataset.density = preferences.compact ? 'compact' : 'comfortable';
  document.documentElement.dataset.overview = preferences.focus ? 'hidden' : 'visible';
}
applyPreferences();

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}
const paths = {
  open:'M15 3h6v6M10 14 21 3M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6',
  copy:'M9 9h12v12H9zM15 9V3H3v12h6',
  key:'M15 7a5 5 0 1 1-5 5L3 19v3h4v-3h3l3-3M16 7h.01',
  star:'m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z',
  shield:'m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z M8 12l3 3 5-6',
  search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  lock:'M6 10h12v11H6ZM8 10V7a4 4 0 0 1 8 0v3',
  plus:'M12 5v14M5 12h14',
  check:'m5 12 4 4L19 6',
  edit:'m16 3 5 5-12 12H4v-5ZM13 6l5 5',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  close:'m6 6 12 12M6 18 18 6',
  mail:'M3 5h18v14H3ZM3 6l9 7 9-7',
  clock:'M12 8v5l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  spark:'m12 3 3 6 6 3-6 3-3 6-3-6-6-3 6-3Z'
};
function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  for (const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'})) svg.setAttribute(k,v);
  svg.classList.add('ui-icon');
  const p=document.createElementNS(svg.namespaceURI,'path'); p.setAttribute('d',paths[name]||paths.shield); svg.append(p); return svg;
}
function button(text, action, cls='secondary', symbol) {
  const b=el('button',cls); b.type='button'; if(symbol)b.append(icon(symbol));
  if(text)b.append(el('span',null,text)); b.addEventListener('click',action); return b;
}
function iconButton(label, symbol, action, cls='icon-button') {
  const b=button('',action,cls,symbol); b.setAttribute('aria-label',label);b.title=label;return b;
}
function toast(message, tone = 'success') {
  const host = $('toast');
  host.dataset.tone = tone;
  host.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  const dismiss = iconButton('Fermer la notification', 'close', () => {
    clearTimeout(toast.timer);
    host.hidden = true;
  }, 'icon-button toast-dismiss');
  host.replaceChildren(icon(tone === 'error' ? 'close' : 'check'), el('span', null, message), dismiss);
  host.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { host.hidden = true; }, tone === 'error' ? 7000 : 4200);
}
function errorMessage(err) { return err?.message || 'Opération impossible. Le coffre précédent est conservé.'; }
function safeUrl(value) { const href=safeHttps(value);return href?new URL(href):null; }
function external(value) {
  const href=safeHttps(value); if(!href)return toast('Ajoutez une adresse HTTPS valide à cet accès.');
  lock(); window.open(href,'_blank','noopener,noreferrer');
}
function link(text,url,description) {
  const a=button(text,()=>external(url),'provider','open');
  if(description)a.append(el('small',null,description));return a;
}
function logo(record) {
  const service=getService(record.url,record.title),wrap=el('span','service-icon logo-wrap');
  if(service.logo){const img=el('img','service-logo');img.src=service.logo;img.alt='';img.width=24;img.height=24;img.draggable=false;wrap.append(img);}
  else wrap.append(el('span',null,service.initial));
  return wrap;
}
function formatDate(value) {
  const d=new Date(value);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('fr',{day:'numeric',month:'short',year:'numeric'}).format(d):'Date non renseignée';
}
function activeRecords() { return records.filter(record => !record.deletedAt); }
function toolsDeps() { return {getRecords:()=>records,getEpoch:()=>epoch,isUnlocked:()=>!!key,persist,refresh:render,notify:toast,copy,openExternal:external}; }
async function autoBackup() {
  if (!snapshot || !window.wordkeepDesktop) return;
  try { await window.wordkeepDesktop.backup(snapshot); }
  catch { toast('Sauvegarde automatique en attente. Vérifiez le dossier dans les réglages.'); }
}
function rebuildIndexes() {
  passwordCounts.clear();for(const r of activeRecords())passwordCounts.set(r.password,(passwordCounts.get(r.password)||0)+1);
  audit=auditRecords(activeRecords());
}
function readStorage(){return localStorage.getItem(SLOT);}
function normalize(list){return normalizeRecords(list);}
function setupGate(){try{previousButton.hidden=!localStorage.getItem(SLOT+'.previous');snapshot=readStorage();const exists=!!snapshot;$('gate-title').textContent=exists?'Heureux de vous retrouver.':'Bienvenue chez vous.';$('gate-description').textContent=exists?'Votre coffre est verrouillé. Votre phrase secrète reste sur cet appareil.':'Créez votre coffre avec une phrase secrète que vous seul connaissez.';$('confirm-row').hidden=exists;$('master').autocomplete=exists?'current-password':'new-password';$('master').minLength=exists?1:16;$('unlock-submit').textContent=exists?'Déverrouiller mon coffre':'Créer mon coffre';if(exists)validateEnvelope(JSON.parse(snapshot));$('unlock-submit').disabled=false}catch{$('gate-error').textContent='Le coffre local est illisible ou le stockage est inaccessible. Aucun écrasement ne sera effectué. Vous pouvez restaurer une sauvegarde.';$('unlock-submit').disabled=true}}
async function purgeTrash() {
  if (!key || busy) return;
  const next = purgeExpiredTrash(records);
  if (next.length !== records.length) {
    try { await persist(next); if (key) render(); } catch(error) { toast(errorMessage(error), 'error'); }
  }
}
async function persist(next){if(busy)throw Error('Une opération est déjà en cours.');if(!key)throw Error('Le coffre est verrouillé.');if(readStorage()!==snapshot){lock();throw Error('Le coffre a changé dans un autre onglet. Déverrouillez-le de nouveau.')}busy=true;const token=epoch;try{const sealed=await seal(next,key,envelope.salt);if(token!==epoch||!key)throw Error('Le coffre a été verrouillé.');if(readStorage()!==snapshot){lock();throw Error('Une autre fenêtre a modifié le coffre.')}const serialized=JSON.stringify(sealed);localStorage.setItem(SLOT,serialized);snapshot=serialized;envelope=sealed;records=normalize(next);rebuildIndexes();lastActivity=Date.now(); void autoBackup()}finally{busy=false}}
$('unlock-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  maskMaster();
  const token = epoch;
  const submit = $('unlock-submit');
  const title = submit.textContent;
  busy = true;
  submit.disabled = true;
  submit.setAttribute('aria-busy', 'true');
  submit.textContent = 'Ouverture du coffre…';
  const spinner = el('span', 'button-spinner'); spinner.setAttribute('aria-hidden', 'true'); submit.prepend(spinner);
  $('gate').dataset.phase = 'working';
  $('gate-error').textContent = '';
  try {
    const raw = readStorage();
    let result;
    if (raw) {
      result = await unlockVault(JSON.parse(raw), $('master').value);
      result.records = normalize(result.records);
      if (raw !== readStorage()) throw Error('Coffre modifié dans une autre fenêtre. Réessayez.');
    } else {
      if ($('master').value !== $('confirm-master').value) throw Error('Les deux phrases secrètes ne correspondent pas.');
      result = await createVault([], $('master').value);
      if (readStorage()) throw Error('Un coffre vient d’être créé dans une autre fenêtre.');
    }
    if (token !== epoch || document.hidden) return;
    key = result.key;
    records = result.records || [];
    envelope = result.envelope || JSON.parse(raw);
    if (!raw) localStorage.setItem(SLOT, JSON.stringify(envelope));
    snapshot = readStorage();
    $('gate').dataset.phase = 'idle';
    showApp();
  } catch (error) {
    if (token === epoch) {
      if (key) lock();
      $('confirm-master').value = '';
      $('gate-error').textContent = rawError(error);
      $('master').value = '';
      $('gate').dataset.phase = 'error';
      $('master').focus();
    }
  } finally {
    busy = false;
    submit.removeAttribute('aria-busy');
    if (token === epoch) {
      submit.disabled = false;
      submit.textContent = title;
    }
    void purgeTrash();
  }
});
function rawError(err){return /decrypt|operation|password|mot de passe/i.test(errorMessage(err))?'Phrase secrète incorrecte ou sauvegarde endommagée.':errorMessage(err)}
let masterTimer;
function maskMaster() {
  clearTimeout(masterTimer);
  $('master').type = 'password';
  $('show-master').textContent = 'Voir';
  $('show-master').setAttribute('aria-label', 'Afficher la phrase secrète');
  $('show-master').setAttribute('aria-pressed', 'false');
}
$('show-master').onclick = () => {
  if (busy) return;
  const visible = $('master').type === 'text';
  if (visible) { maskMaster(); return; }
  $('master').type = 'text';
  masterTimer = setTimeout(maskMaster, 15000);
  $('show-master').textContent = 'Masquer';
  $('show-master').setAttribute('aria-label', 'Masquer la phrase secrète');
  $('show-master').setAttribute('aria-pressed', 'true');
};
const capsWarning = el('p', 'hint caps-warning', 'Verr. Maj est activé.');
capsWarning.id = 'caps-warning'; capsWarning.hidden = true; capsWarning.setAttribute('role', 'status');
$('master').closest('.input-action').after(capsWarning);
for (const name of ['keydown', 'keyup']) {
  $('master').addEventListener(name, event => { capsWarning.hidden = !event.getModifierState('CapsLock'); });
}
$('master').addEventListener('blur', () => { capsWarning.hidden = true; });
function exportVault(){try{if(!key||readStorage()!==snapshot)throw Error('Déverrouillez la dernière version du coffre avant de l’exporter.');const blob=new Blob([snapshot],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='wordkeep-sauvegarde-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Sauvegarde chiffrée exportée. Conservez votre phrase secrète séparément.')}catch(err){toast(errorMessage(err), 'error')}}
function restoreText(serialized) {
  openRestore(serialized, {slot:SLOT,getEpoch:()=>epoch,notify:toast,restored:(result,candidate)=>{
    epoch++; records=normalize(result.records); key=result.key; envelope=candidate; snapshot=readStorage();
    showApp(); void purgeTrash(); toast('Coffre restauré. La copie précédente reste accessible à l’accueil.');
  }});
}
$('gate-import').onclick=()=>$('import-file').click();
$('import-file').onchange=async()=>{
  const file=$('import-file').files[0]; $('import-file').value='';
  if(!file||busy)return;
  if(file.size>8*1024*1024)return toast('Sauvegarde trop volumineuse (8 Mo maximum).');
  const token = epoch;
  try {
    const serialized = await file.text();
    if (token === epoch && !busy && !document.hidden && !document.querySelector('dialog[open]')) restoreText(serialized);
  } catch {
    if (token === epoch) toast('Lecture de la sauvegarde impossible.', 'error');
  }
};
const previousButton=button('Récupérer le coffre précédent',()=>{
  const previous=localStorage.getItem(SLOT+'.previous');
  if(previous)restoreText(previous);else toast('Aucun remplacement de coffre à récupérer.');
},'text-button');
$('gate-import').after(previousButton);
function confirmDeletion(){return new Promise(resolve=>{const d=el('dialog'),h=el('h2',null,'Supprimer cet accès ?'),p=el('p',null,'Ce compte sera placé dans la corbeille chiffrée et pourra être restauré.');let accepted=false;d.append(h,p,button('Annuler',()=>d.close()),button('Supprimer',()=>{accepted=true;d.close()},'secondary danger'));document.body.append(d);d.addEventListener('close',()=>{d.remove();resolve(accepted)},{once:true});d.showModal()})}
function clearSecrets() {
  maskVisibleSecret?.();
  clearTimeout(toast.timer);
  $('toast').hidden = true;
  $('toast').replaceChildren();
  $('record-preview').replaceChildren();
  recordInitial = '';
  for (const section of sectionNames) $('count-' + section).textContent = '';
  passwordCounts.clear();
  audit = null;
  for(const i of document.querySelectorAll('input:not([type=file]),textarea')){
    if(i.type==='checkbox')i.checked=false;else if(i.type!=='range')i.value='';
  }
  $('detail').replaceChildren();$('view').replaceChildren();$('global-results').replaceChildren();
  maskMaster();capsWarning.hidden=true;$('record-error').textContent='';$('gate-error').textContent='';
}
function lock(reason = 'Coffre verrouillé.') {
  lockReason = typeof reason === 'string' ? reason : 'Coffre verrouillé.';
  $('gate').dataset.phase = 'idle';
  epoch++;key=null;records=[];envelope=null;filter='';editId=null;
  for(const d of document.querySelectorAll('dialog[open]'))d.close();
  clearSecrets();$('app').hidden=true;$('gate').hidden=false;setupGate();$('gate-description').textContent=lockReason;
}
function showApp() {
  maskMaster();
  $('gate').hidden=true;$('app').hidden=false;$('master').value='';$('confirm-master').value='';
  lastActivity=Date.now();rebuildIndexes();render();animateLogin();void autoBackup();resumePendingCsv(toolsDeps());
}
function showShortcutHelp() {
  if (!key || document.querySelector('dialog[open]')) return;
  const dialog = el('dialog', 'shortcut-help');
  dialog.setAttribute('aria-label', 'Raccourcis clavier');
  const heading = el('div', 'dialog-heading');
  heading.append(el('h2', null, 'Vos raccourcis'), iconButton('Fermer l’aide', 'close', () => dialog.close()));
  dialog.append(heading);
  for (const [keys, label] of [['Ctrl / ⌘ K','Rechercher un compte'],['Ctrl / ⌘ N','Ajouter un accès'],['Ctrl / ⌘ ⇧ L','Verrouiller le coffre'],['↑ / ↓ puis Entrée','Choisir un résultat de recherche'],['Échap','Fermer une fenêtre'],['?','Afficher cette aide']]) {
    const row = el('div', 'shortcut-row');
    row.append(el('span', null, label), el('kbd', 'kbd', keys));
    dialog.append(row);
  }
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  document.body.append(dialog); dialog.showModal();
}
const helpButton = button('?', showShortcutHelp, 'icon-button help-button');
helpButton.setAttribute('aria-label', 'Aide et raccourcis clavier');
helpButton.title = 'Raccourcis clavier (?)';
$('header-lock').before(helpButton);
$('lock').onclick=lock;$('header-lock').onclick=lock;
$('global-search').onclick=openGlobalSearch;$('close-search').onclick=()=>$('search-dialog').close();
$('global-query').oninput=()=>{searchLimit=60;searchIndex=0;renderGlobalResults();};
$('global-query').onkeydown=e=>{
  const rows=[...$('global-results').querySelectorAll('.row-open')];
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();searchIndex=Math.max(0,Math.min(rows.length-1,searchIndex+(e.key==='ArrowDown'?1:-1)));markSearchResult();
  }else if(e.key==='Enter'){e.preventDefault();rows[searchIndex]?.click();}
};
function markSearchResult(){
  const rows=[...$('global-results').querySelectorAll('.row-open')];
  $('global-query').setAttribute('role','combobox');$('global-query').setAttribute('aria-controls','global-results');$('global-query').setAttribute('aria-expanded','true');$('global-results').setAttribute('role','listbox');
  rows.forEach((row,index)=>{row.id='search-result-'+index;row.setAttribute('role','option');row.setAttribute('aria-selected',String(index===searchIndex));row.parentElement.classList.toggle('search-current',index===searchIndex);});
  if(rows[searchIndex]){$('global-query').setAttribute('aria-activedescendant',rows[searchIndex].id);rows[searchIndex].scrollIntoView({block:'nearest'});}
  else $('global-query').removeAttribute('aria-activedescendant');
}

$('search-dialog').addEventListener('close',()=>{$('global-query').value='';$('global-results').replaceChildren();});
$('record-dialog').addEventListener('close',()=>{recordInitial='';$('record-form').reset();editId=null;$('record-preview').replaceChildren();});
$('detail-dialog').addEventListener('close',()=>{maskVisibleSecret?.();$('detail').replaceChildren();});
for(const event of ['pointerdown','input','scroll'])document.addEventListener(event,()=>lastActivity=Date.now(),{passive:true});
setInterval(()=>{if(key&&Date.now()-lastActivity>=idleMinutes*60000)lock('Coffre verrouillé après '+idleMinutes+' minute(s) d’inactivité.');},1000);
function protectBackground() {
  maskMaster();
  // Recovery dialogs can hold decrypted data even before the main vault opens.
  if (key || busy || document.querySelector('dialog[open]')) lock('Coffre verrouillé en quittant la fenêtre.');
}
window.addEventListener('blur', protectBackground);
window.wordkeepDesktop?.onLock(()=>lock('Coffre verrouillé par la session système.'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)protectBackground();});
window.addEventListener('pagehide',()=>lock());
window.addEventListener('storage',e=>{if(e.key===SLOT||e.key===null){if(key||busy||document.querySelector('dialog[open]')){lock();toast('Coffre modifié dans une autre fenêtre : verrouillage de sécurité.');}else setupGate();}});
document.addEventListener('keydown',e=>{
  lastActivity=Date.now();if(!key)return;
  const cmd=e.ctrlKey||e.metaKey;
  if(e.key==='?'&&!cmd&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!e.target.isContentEditable){e.preventDefault();showShortcutHelp();}
  else if(cmd&&e.key.toLowerCase()==='k'){e.preventDefault();openGlobalSearch();}
  else if(cmd&&e.shiftKey&&e.key.toLowerCase()==='l'){e.preventDefault();lock();}
  else if(cmd&&e.key.toLowerCase()==='n'&&!document.querySelector('dialog[open]')){e.preventDefault();openRecord();}
  else if(e.key==='/'&&!cmd&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!document.querySelector('dialog[open]')){e.preventDefault();$('account-search')?.focus();}
});
$('nav').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b){currentView=b.dataset.view;filter='';accountFilter='all';visibleCount=80;render();}});
$('add').onclick=()=>openRecord();$('close-record').onclick=()=>requestCloseRecord();
let recordInitial = '';
function recordState() {
  const fields = [...$('record-form').querySelectorAll('input,textarea,select')];
  return JSON.stringify(fields.map(input => [input.id, input.value, input.checked]));
}
async function requestCloseRecord() {
  if (recordState() === recordInitial) { $('record-dialog').close(); return; }
  const dialog = el('dialog');
  dialog.setAttribute('aria-label','Abandonner les modifications');
  let accepted = false;
  dialog.append(el('h2',null,'Abandonner les modifications de cette fiche ?'),
    button('Continuer la saisie',()=>dialog.close()),
    button('Abandonner',()=>{accepted=true;dialog.close();},'secondary danger'));
  document.body.append(dialog);
  dialog.showModal();
  await new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}));
  dialog.remove();
  if (accepted && key) $('record-dialog').close();
}
$('record-dialog').addEventListener('cancel',e=>{e.preventDefault();requestCloseRecord();});
$('r-url').addEventListener('input',renderRecordPreview);$('r-title').addEventListener('input',renderRecordPreview);
const suggestions=$('site-suggestions')||el('datalist');suggestions.id='site-suggestions';suggestions.replaceChildren();
for(const [name,url] of [['Google','https://accounts.google.com/'],['Proton','https://account.proton.me/'],['GitHub','https://github.com/'],['Discord','https://discord.com/'],['Microsoft','https://account.microsoft.com/'],['Steam','https://store.steampowered.com/'],['Spotify','https://accounts.spotify.com/'],['Apple','https://account.apple.com/']]){const o=el('option');o.value=url;o.label=name;suggestions.append(o);}
document.body.append(suggestions);$('r-url').setAttribute('list','site-suggestions');
function strength(r){return r.password.length<16?'short':(passwordCounts.get(r.password)||0)>1?'duplicate':'unique';}
function tag(r){const s=strength(r);return el('span',s==='unique'?'tag':'tag warn',s==='unique'?'Long et unique':s==='short'?'À renforcer':'Réutilisé');}
function panel(title,subtitle) {
  const p=el('section','panel'),h=el('div','panel-head'),heading=el('div');heading.append(el('h3',null,title));
  if(subtitle)heading.append(el('p','panel-subtitle',subtitle));h.append(heading);p.append(h);const body=el('div','panel-body');p.append(body);return {p,h,body};
}
function tip(title,text) {
  const t=el('div','tip-card');t.append(icon('shield'));const c=el('div');c.append(el('h3',null,title),el('p',null,text));t.append(c);return t;
}
function render() {
  if(!key)return;
  maskVisibleSecret?.();
  for(const b of document.querySelectorAll('[data-view]')){b.classList.toggle('active',b.dataset.view===currentView);if(b.dataset.view===currentView)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
  $('breadcrumb').textContent=labels[currentView];$('page-title').textContent=labels[currentView];$('page-description').textContent=descriptions[currentView];
  $('page-eyebrow').textContent=currentView==='security'?'PRENDRE SOIN DE SES ACCÈS':currentView==='generator'?'UNIQUE, PAR DÉFAUT':'VOTRE VIE NUMÉRIQUE, BIEN GARDÉE';
  $('add').hidden=!sectionNames.includes(currentView);
  for(const section of sectionNames)$('count-'+section).textContent=activeRecords().filter(r=>r.section===section).length;
  const focused=document.activeElement;const focusLabel=focused?.getAttribute('aria-label');const focusText=focused?.textContent;const v=$('view');v.replaceChildren();updateNav();if(lastRenderedView!==currentView){animatePage(lastRenderedView);lastRenderedView=currentView;}
  if(sectionNames.includes(currentView))renderList(v);else if(currentView==='generator')renderGenerator(v);else if(currentView==='security')renderSecurity(v);else if(currentView==='trash')renderTrash(v,toolsDeps());else renderSettings(v);
  if(focusLabel||focusText){[...v.querySelectorAll('button')].find(b=>focusLabel?b.getAttribute('aria-label')===focusLabel:b.textContent===focusText)?.focus({preventScroll:true});}
}
function stats(v) {
  const list=activeRecords().filter(r=>r.section===currentView),cards=el('div','cards');
  for(const [symbol,value,label,description] of [['shield',list.length,'Comptes enregistrés','Dans cette catégorie'],['star',list.filter(r=>r.favorite).length,'Favoris','Vos accès prioritaires'],['key',list.filter(r=>strength(r)!=='unique').length,'À renforcer','Secrets courts ou réutilisés']]){
    const c=el('div','stat-card'),t=el('div');t.append(el('span','stat-label',label),el('strong',null,String(value)),el('small',null,description));c.append(el('div','stat-icon'),t);c.firstChild.append(icon(symbol));cards.append(c);
  }v.append(cards);
}
function row(record,allCategories=false) {
  const r=record,wrapper=el('div','record-row');wrapper.dataset.recordId=r.id;wrapper.setAttribute('role','group');wrapper.setAttribute('aria-label',r.title);
  const open=button('',()=>showDetail(r),'row-open'),service=el('div','service'),text=el('div','clip');
  text.append(el('b','clip',r.title),el('small','row-meta',allCategories?labels[r.section]:(safeUrl(r.url)?.hostname||'Adresse du site à ajouter')));
  service.append(logo(r),text);open.append(service,el('span','email-cell clip',r.email||'Sans identifiant'),tag(r));
  const actions=el('div','row-quick-actions');
  const fav=iconButton(r.favorite?'Retirer '+r.title+' des favoris':'Ajouter '+r.title+' aux favoris','star',event=>toggleFavorite(r,event.currentTarget),'icon-button favorite-button'+(r.favorite?' active':''));fav.setAttribute('aria-pressed',String(r.favorite));
  actions.append(fav,iconButton('Copier l’identifiant de '+r.title,'mail',()=>copy(r.email)),iconButton('Copier le mot de passe de '+r.title,'copy',()=>copy(r.password)));
  if(safeUrl(r.url))actions.append(iconButton('Ouvrir le site de '+r.title,'open',()=>external(r.url),'icon-button site-button'));
  else actions.append(iconButton('Ajouter le site de '+r.title,'plus',()=>{openRecord(r);$('r-url').focus();},'icon-button site-button'));
  wrapper.append(open,actions);return wrapper;
}
async function toggleFavorite(record, target) {
  const inSearch = Boolean(target?.closest('#global-results'));
  try {
    await persist(records.map(item => item.id === record.id ? {...item, favorite:!item.favorite} : item));
    if (!key) return;
    render();
    if ($('search-dialog').open) renderGlobalResults();
    const container = inSearch ? $('global-results') : $('view');
    const updatedRow = [...container.querySelectorAll('[data-record-id]')].find(row => row.dataset.recordId === record.id);
    const favorite = updatedRow?.querySelector('.favorite-button');
    favorite?.focus({preventScroll:true});
    animateFavorite(favorite);
    toast(record.favorite ? 'Favori retiré.' : 'Favori ajouté.');
  } catch(error) { toast(errorMessage(error), 'error'); }
}
function renderList(v) {
  stats(v);
  const favorites=activeRecords().filter(r=>r.section===currentView&&r.favorite).slice(0,4);
  if(favorites.length){const strip=el('section','favorite-strip');strip.setAttribute('aria-label','Accès favoris');for(const r of favorites){const c=el('div','quick-card'),b=button('',()=>showDetail(r),'quick-card-open');b.append(logo(r),el('span',null,r.title));c.append(b);if(safeUrl(r.url))c.append(iconButton('Ouvrir le site de '+r.title,'open',()=>external(r.url)));strip.append(c);}v.append(strip);}
  const {p,h,body}=panel('Vos accès','Retrouvez, copiez, ouvrez. Tout est à sa place.');body.remove();
  const toolbar=el('div','toolbar'),search=el('input');search.id='account-search';search.type='search';search.placeholder='Rechercher dans cette catégorie…';search.setAttribute('aria-label','Rechercher dans cette catégorie');search.value=filter;
  const select=el('select');select.setAttribute('aria-label','Trier les comptes');for(const [value,label] of [['title','Nom du service'],['updated','Modifiés récemment'],['favorite','Favoris en premier']]){const o=el('option',null,label);o.value=value;select.append(o);}select.value=sort;toolbar.append(search,select);h.append(toolbar);
  const chips=el('div','filter-chips'),area=el('div');p.append(chips,area);v.append(p);
  const update=()=>{
    area.replaceChildren();chips.replaceChildren();
    for(const [value,label] of [['all','Tous les comptes'],['favorite','Favoris'],['attention','À renforcer']]){const b=button(label,()=>{accountFilter=value;visibleCount=80;update();chips.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});},'filter-chip'+(accountFilter===value?' active':''));b.setAttribute('aria-pressed',String(accountFilter===value));chips.append(b);}
    const focusButton = button('Vue concentrée', () => {
      preferences.focus = !preferences.focus;
      savePreferences();
      update();
      chips.querySelector('.focus-toggle')?.focus({preventScroll:true});
    }, 'filter-chip focus-toggle' + (preferences.focus ? ' active' : ''));
    focusButton.setAttribute('aria-pressed', String(preferences.focus));
    focusButton.title = 'Masquer le résumé et les raccourcis favoris pour afficher davantage de comptes';
    chips.append(focusButton);
    let list=activeRecords().filter(r=>r.section===currentView&&[r.title,r.email,r.url].some(s=>s.toLocaleLowerCase('fr').includes(filter.toLocaleLowerCase('fr'))));
    if(accountFilter==='favorite')list=list.filter(r=>r.favorite);if(accountFilter==='attention')list=list.filter(r=>strength(r)!=='unique');
    list.sort((a,b)=>sort==='updated'?String(b.updatedAt).localeCompare(String(a.updatedAt)):sort==='favorite'?(Number(b.favorite)-Number(a.favorite)||a.title.localeCompare(b.title,'fr')):a.title.localeCompare(b.title,'fr'));
    if(!list.length){const empty=el('div','empty');empty.append(el('div','empty-icon'),el('h3',null,filter?'Aucun compte trouvé':accountFilter!=='all'?'Rien à afficher ici':'Une place pour vos comptes'));empty.firstChild.append(icon('shield'));empty.append(el('p',null,filter?'Essayez un nom, un identifiant ou un domaine différent.':accountFilter!=='all'?'Changez de filtre pour retrouver tous vos accès.':'Ajoutez un accès, son adresse web et ses identifiants. WordKeep s’occupe de les garder ensemble.'));if(!filter&&accountFilter==='all')empty.append(button('Ajouter un compte',()=>openRecord(),'primary','plus'));area.append(empty);return;}
    const head=el('div','table-head');for(const label of ['SERVICE','IDENTIFIANT','MOT DE PASSE','ACCÈS RAPIDE'])head.append(el('span',null,label));area.append(head);
    const fragment=document.createDocumentFragment();for(const r of list.slice(0,visibleCount))fragment.append(row(r));area.append(fragment);
    const foot=el('div','list-footer');foot.append(el('span',null,Math.min(visibleCount,list.length)+' compte'+(Math.min(visibleCount,list.length)>1?'s':'')+' sur '+list.length));if(list.length>visibleCount)foot.append(button('Afficher la suite',()=>{visibleCount+=80;update();}));foot.append(el('span','shortcut-hint','/ Rechercher · Ctrl+K Tous les comptes'));area.append(foot);
  };
  search.oninput=()=>{filter=search.value;visibleCount=80;update();};select.onchange=()=>{sort=select.value;update();};update();
  v.append(tip(currentView==='test'?'Jetable ne veut pas dire oublié':'Vos accès restent privés',currentView==='test'?'Cette catégorie peut contenir de vrais comptes occasionnels ou des identités fictives. Les emails en @example.invalid restent réservés aux tests.':'Les logos sont inclus dans l’application. Aucun service externe ne reçoit la liste de vos comptes. Un clic sur le bouton d’ouverture lance le site dans votre navigateur et verrouille le coffre.'));
}
function openGlobalSearch() {
  if(!key)return;
  if($('record-dialog').open){toast('Terminez ou fermez cette fiche avant de rechercher.');return;}
  searchIndex=0;searchLimit=60;for(const d of document.querySelectorAll('dialog[open]'))if(d.id!=='search-dialog')d.close();
  if(!$('search-dialog').open)$('search-dialog').showModal();$('global-query').focus();renderGlobalResults();
}
function renderGlobalResults() {
  const host=$('global-results');host.replaceChildren();if(!key)return;
  const query=$('global-query').value.trim().toLocaleLowerCase('fr');
  const found=activeRecords().filter(r=>[r.title,r.email,r.url].some(s=>s.toLocaleLowerCase('fr').includes(query))).sort((a,b)=>Number(b.favorite)-Number(a.favorite)||sectionNames.indexOf(a.section)-sectionNames.indexOf(b.section)||a.title.localeCompare(b.title,'fr'));
  host.append(el('p','search-count',found.length+' résultat'+(found.length>1?'s':'')+' dans le coffre'));
  if(!found.length)host.append(el('p','hint','Aucun compte correspondant. Essayez un autre nom ou domaine.'));
  for(const r of found.slice(0,searchLimit)){host.append(row(r,true));}
  if(found.length>searchLimit)host.append(button('Afficher la suite',()=>{searchLimit+=60;renderGlobalResults();}));markSearchResult();
}
function renderRecordPreview() {
  const r={title:$('r-title').value||'Votre compte',url:$('r-url').value},host=$('record-preview');host.replaceChildren(logo(r));
  const text=el('div');text.append(el('b',null,getService(r.url,r.title).name),el('small',null,safeUrl(r.url)?.hostname||'Ajoutez l’adresse du site pour activer l’accès rapide.'));host.append(text);
}
function openRecord(record, defaults={}) {
  if(!key)return;editId=record?.id||null;$('record-title').textContent=record?'Modifier le compte':'Ajouter un compte';$('record-error').textContent='';
  const r=record||{section:sectionNames.includes(currentView)?currentView:'vault',...defaults};
  for(const field of ['section','title','email','password','url','notes'])$('r-'+field).value=r[field]||'';
  if(!$('r-section').value)$('r-section').value='vault';$('r-favorite').checked=r.favorite===true;$('r-mfa').checked=r.mfa===true;
  renderRecordPreview();$('record-dialog').showModal();$('r-title').focus();recordInitial=recordState();
}
$('r-generate').onclick=()=>{$('r-password').value=generatePassword(24);toast('Un nouveau mot de passe de 24 caractères a été généré.');};
$('record-form').onsubmit=async e=>{
  e.preventDefault();if(busy)return;$('record-error').textContent='';$('save-record').disabled=true;$('save-record').setAttribute('aria-busy','true');const spinner=el('span','button-spinner');spinner.setAttribute('aria-hidden','true');$('save-record').prepend(spinner);
  try{
    const previous=records.find(r=>r.id===editId),r={...previous,id:editId||crypto.randomUUID(),createdAt:previous?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
    for(const f of ['section','title','email','password','url','notes'])r[f]=$('r-'+f).value;
    r.title=r.title.trim();r.favorite=$('r-favorite').checked;r.mfa=$('r-mfa').checked;
    if(!r.title)throw Error('Indiquez un nom de service.');if(r.url){const u=safeHttps(r.url);if(!u)throw Error('Utilisez une adresse HTTPS sans identifiants intégrés ni port personnalisé.');r.url=u;}
    await persist(normalize(records.filter(x=>x.id!==r.id).concat(r)));$('record-dialog').close();render();toast('Compte chiffré et enregistré.');
  }catch(err){$('record-error').textContent=errorMessage(err);}finally{$('save-record').disabled=false;$('save-record').removeAttribute('aria-busy');$('save-record').querySelector('.button-spinner')?.remove();}
};
async function copy(value, target = document.activeElement) {
  if(!key)return;if(!value){copyFeedback(target,false);toast('Ce champ est vide.');return;}
  try{if(window.wordkeepDesktop)await window.wordkeepDesktop.copy(value);else await navigator.clipboard.writeText(value);copyFeedback(target,true);toast('Copié. Effacement automatique après 30 secondes dans l’application de bureau.');}catch{copyFeedback(target,false);toast('Copie indisponible. Ouvrez le compte pour sélectionner le texte.');}
}
document.addEventListener('beforetoggle', event => {
  if (event.target instanceof HTMLDialogElement && event.newState === 'open') {
    maskMaster();
    maskVisibleSecret?.();
  }
}, true);
function secretDisplay(output, read) {
  let visible = false;
  let revealTimer;
  function mask() {
    clearTimeout(revealTimer);
    if (maskVisibleSecret === mask) maskVisibleSecret = null;
    visible = false;
    output.textContent = '••••••••••••••••';
    reveal.querySelector('span').textContent = 'Afficher';
    reveal.setAttribute('aria-pressed', 'false');
  }
  const reveal = button('Afficher', () => {
    if (visible) return mask();
    if (!key || !output.isConnected || !read()) return;
    maskVisibleSecret?.();
    maskVisibleSecret = mask;
    visible = true;
    output.textContent = read();
    reveal.querySelector('span').textContent = 'Masquer';
    reveal.setAttribute('aria-pressed', 'true');
    revealTimer = setTimeout(mask, 15000);
  }, 'secondary', 'eye');
  mask();
  return { reveal, mask };
}
function showDetail(r) {
  if(!key)return;if($('search-dialog').open)$('search-dialog').close();const host=$('detail');host.replaceChildren();
  const head=el('div','dialog-heading'),service=el('div','service'),text=el('div');text.append(el('span','eyebrow',labels[r.section]),el('h2',null,r.title));service.append(logo(r),text);head.append(service,iconButton('Fermer','close',()=>$('detail-dialog').close()));host.append(head);
  const tags=el('div','detail-tags');tags.append(tag(r),el('span',r.mfa?'tag':'tag neutral',r.mfa?'2FA déclarée active':'2FA non renseignée'));if(r.favorite)tags.append(el('span','tag favorite-tag','Favori'));host.append(tags);
  for(const [label,value] of [['Email / identifiant',r.email],['Mot de passe',null],['Site web',r.url],['Notes privées',r.notes]]){
    const field=el('div','detail-field');field.append(el('label',null,label));
    if(value===null){
      const pass=el('div','detail-value detail-password'), actions=el('div','button-row');
      const {reveal}=secretDisplay(pass,()=>r.password);
      actions.append(reveal,button('Copier le mot de passe',()=>copy(r.password),'secondary','copy'));field.append(pass,actions);
    }else{field.append(el('div','detail-value',value||'Non renseigné'));if(label==='Email / identifiant'&&value)field.append(button('Copier l’identifiant',()=>copy(value),'text-button','copy'));}
    host.append(field);
  }
  host.append(el('p','hint','Modifié le '+formatDate(r.updatedAt)+'. Les mots de passe affichés se masquent après 15 secondes.'));
  const actions=el('div','detail-actions');if(safeUrl(r.url))actions.append(button('Ouvrir le site',()=>external(r.url),'primary','open'));
  actions.append(button('Modifier',()=>{$('detail-dialog').close();openRecord(r);},'secondary','edit'));
  actions.append(button(r.pendingPassword?'Reprendre le changement':'Changer le mot de passe',()=>{ $('detail-dialog').close();openPasswordChange(r.id,toolsDeps());},'secondary','key'));
  actions.append(button('Supprimer',async()=>{if(!await confirmDeletion())return;try{if(await moveToTrash(r.id,toolsDeps())){$('detail-dialog').close();render();}}catch(err){toast(errorMessage(err), 'error');}},'text-button danger','trash'));
  host.append(actions,el('p','hint','La 2FA est une information déclarée par vous. Changer le mot de passe ouvre le site du fournisseur ; enregistrez ensuite le nouveau secret ici. Le presse-papiers et son historique restent gérés par votre système.'));
  $('detail-dialog').showModal();
}
function renderGenerator(v){const grid=el('div','two-col'),{p,body}=panel('Un secret différent, à chaque fois');const out=el('div','generated'),length=el('input'),label=el('label',null,'Longueur · 24 caractères');length.type='range';length.min=16;length.max=64;length.value=24;length.setAttribute('aria-label','Longueur du mot de passe');const checks=el('div','check-grid'),options={};for(const [name,text]of [['upper','Majuscules'],['lower','Minuscules'],['digits','Chiffres'],['symbols','Symboles']]){const l=el('label'),c=el('input');c.type='checkbox';c.checked=true;options[name]=c;l.append(c,el('span',null,text));checks.append(l)}let password='';
  const {reveal, mask} = secretDisplay(out, () => password);
  const generate = () => {
    mask();
    try {
      password = generatePassword(Number(length.value), Object.fromEntries(Object.entries(options).map(([n,c])=>[n,c.checked])));
      reveal.disabled = false;
    } catch {
      password = '';
      reveal.disabled = true;
      out.textContent = 'Sélectionnez au moins un type de caractères.';
    }
  };
  length.oninput=()=>{label.textContent='Longueur · '+length.value+' caractères';generate()};for(const c of Object.values(options))c.onchange=generate;const actions=el('div','button-row');actions.append(button('Régénérer',generate,'primary'),reveal,button('Copier',()=>password&&copy(password)),button('Enregistrer un accès',()=>{mask();if(password)openRecord(null,{password})}));body.append(el('p',null,'Génération locale. Le mot de passe reste masqué sauf si vous l’affichez pendant 15 secondes.'),out,label,length,checks,actions);generate();const right=panel('Identité de test');const email=el('div','generated');function fakeEmail(){email.textContent='test-'+generatePassword(12,{upper:false,lower:true,digits:true,symbols:false})+'@example.invalid'}fakeEmail();right.body.append(el('p',null,'Une adresse réservée aux essais. Elle ne reçoit pas d’emails et ne correspond à aucune boîte créée.'),email,button('Nouvelle identité',fakeEmail),button('Enregistrer comme compte jetable',()=>openRecord(null,{section:'test',title:'Identité de test',email:email.textContent,password:generatePassword(24)}),'text-button'));grid.append(p,right.p);v.append(grid);const aliases=panel('Besoin d’un véritable alias email ?');aliases.body.append(el('p',null,'Créez un alias chez un fournisseur, puis sauvegardez-le dans WordKeep. Ces services externes nécessitent leur propre compte.'),link('SimpleLogin','https://app.simplelogin.io/','Créer un alias transférant les messages vers votre boîte.'),link('Firefox Relay','https://relay.firefox.com/','Gérer des masques email.'),link('Proton Pass','https://pass.proton.me/','Créer des alias selon les conditions de votre offre.'));v.append(aliases.p)}
function renderSecurity(v) {
  const data=audit||auditRecords(activeRecords()),healthy=activeRecords().filter(r=>strength(r)==='unique').length;
  const summary=el('section','security-summary'),copy=el('div'),score=el('div','security-score');
  copy.append(el('span','eyebrow','BILAN LOCAL DU COFFRE'),el('h2',null,data.total?data.affectedCount+' compte'+(data.affectedCount>1?'s':'')+' à revoir':'De bonnes bases, dès le départ'),el('p',null,'Longueur des mots de passe, réutilisations et informations à compléter. Chaque point peut être traité depuis cette page.'));
  const track=el('progress','meter');track.max=data.total||1;track.value=healthy;track.setAttribute('aria-label','Comptes avec un mot de passe long et unique');
  score.append(el('strong',null,healthy+' / '+data.total),el('span',null,'mots de passe longs et uniques'),track);summary.append(copy,score);v.append(summary);
  const metrics=el('div','security-grid');
  for(const [reason,title,subtitle,symbol] of [['duplicate','Secrets réutilisés','À remplacer par des secrets uniques','copy'],['short','Secrets courts','Moins de 16 caractères','key'],['noMfa','2FA à renseigner','Vérifiez vos réglages chez le fournisseur','shield'],['missingUrl','Sites manquants','Complétez vos accès rapides','open']]){
    const c=button('',()=>{securityFilter=securityFilter===reason?'all':reason;render();},'security-item'+(securityFilter===reason?' active':''));c.setAttribute('aria-pressed',String(securityFilter===reason));
    c.append(icon(symbol),el('strong',null,String(data.counts[reason])),el('b',null,title),el('small',null,subtitle));metrics.append(c);
  }v.append(metrics);
  const {p,h,body}=panel('Votre plan d’action','Les comptes importants passent en premier.');
  const chips=el('div','filter-chips');for(const [value,text] of [['all','Tout voir'],['duplicate','Réutilisés'],['short','Courts'],['noMfa','2FA'],['missingUrl','Sites']]){const b=button(text,()=>{securityFilter=value;render();},'filter-chip'+(securityFilter===value?' active':''));b.setAttribute('aria-pressed',String(securityFilter===value));chips.append(b);}h.append(chips);
  const issues=data.issues.filter(i=>securityFilter==='all'||i.reasons.includes(securityFilter)).sort((a,b)=>sectionNames.indexOf(a.section)-sectionNames.indexOf(b.section)||Number(b.reasons.includes('duplicate'))-Number(a.reasons.includes('duplicate'))||b.reasons.length-a.reasons.length);
  if(!issues.length){const empty=el('div','empty');empty.append(el('div','empty-icon'),el('h3',null,data.total?'Aucun point dans ce filtre':'Votre bilan vous attend'),el('p',null,data.total?'Gardez des mots de passe uniques et vérifiez régulièrement les réglages de vos comptes.':'Ajoutez un premier compte pour retrouver ici les points à améliorer.'));empty.firstChild.append(icon('check'));body.append(empty);}
  for(const issue of issues.slice(0,securityLimit)){
    const r=records.find(x=>x.id===issue.id),item=el('article','issue-card'),top=el('div','service'),text=el('div');text.append(el('b',null,r.title),el('small',null,labels[r.section]));top.append(logo(r),text);
    const reasons=el('div','issue-reasons');for(const code of issue.reasons)reasons.append(el('span',code==='noMfa'||code==='missingUrl'?'tag neutral':'tag warn',reasonNames[code]));
    const actions=el('div','button-row');actions.append(button('Voir le compte',()=>showDetail(r),'secondary','eye'),button('Compléter',()=>openRecord(r),'text-button','edit'));
    if(safeUrl(r.url))actions.append(iconButton('Ouvrir le site de '+r.title,'open',()=>external(r.url)));
    item.append(top,reasons,actions);body.append(item);
  }
  if(issues.length>securityLimit)body.append(button('Afficher la suite',()=>{securityLimit+=100;render();}));
  v.append(p);
  v.append(tip('Un indicateur utile, pas une certification','Ce bilan ne recherche aucune fuite sur Internet et ne garantit pas la sécurité d’un compte. La 2FA est déclarée par vous ; WordKeep ne peut pas vérifier son activation chez le fournisseur.'));
  const toolbox=el('div','two-col'),generator=panel('Un secret neuf, en quelques secondes'),backup=panel('Une copie de secours, à l’abri');
  generator.body.append(el('p',null,'Créez un mot de passe différent pour chaque service, changez-le sur le site concerné, puis mettez à jour le compte dans WordKeep.'),button('Ouvrir le générateur',()=>{currentView='generator';render();},'primary','spark'));
  backup.body.append(el('p',null,'Une sauvegarde chiffrée protège vos accès contre une perte des données de l’application. Gardez votre phrase secrète séparément.'),button('Exporter une sauvegarde',exportVault,'secondary','download'));toolbox.append(generator.p,backup.p);v.append(toolbox);
}
function savePreferences(){try{localStorage.setItem('wordkeep.ui',JSON.stringify(preferences));}catch{toast('Préférences appliquées pour cette session.');}applyPreferences();}
function chooseTheme(id) {
  preferences.theme = id;
  savePreferences();
}
function renderSettings(v) {
  const {p,body}=panel('Votre coffre, à votre rythme');
  const backup=el('div','settings-block');backup.append(el('h3',null,'Sauvegardes chiffrées'),el('p',null,'Vos accès restent sur cet appareil. Exportez une sauvegarde pour les retrouver ailleurs ; elle reste protégée par votre phrase secrète maîtresse.'));
  const backupActions=el('div','button-row');backupActions.append(button('Exporter le coffre',exportVault,'primary','download'),button('Restaurer une sauvegarde',()=>$('import-file').click(),'secondary'));backupActions.append(button('Importer des comptes CSV',()=>openCsvImport(toolsDeps())));
  if(window.wordkeepDesktop){
    const status=el('p','hint','Lecture du dossier de sauvegarde…');
    const display=value=>{if(status.isConnected)status.textContent=value.enabled?'Dossier : '+value.folder+'. Dernière sauvegarde : '+(value.lastBackupAt?new Date(value.lastBackupAt).toLocaleString('fr'):'en attente'):'Choisissez un dossier pour conserver automatiquement sept versions chiffrées.';};
    backupActions.append(button('Choisir le dossier automatique',async()=>{try{display(await window.wordkeepDesktop.chooseBackupFolder());void autoBackup();}catch(error){toast(errorMessage(error), 'error');}}));
    backup.append(status);window.wordkeepDesktop.backupStatus().then(display).catch(()=>{status.textContent='Dossier de sauvegarde indisponible.';});
  }
  backup.append(backupActions);
  const auto=el('div','settings-block'),select=el('select');select.id='idle-time';
  for(const n of [1,2,5]){const o=el('option',null,n+' minute'+(n>1?'s':''));o.value=n;select.append(o);}select.value=idleMinutes;select.onchange=()=>{idleMinutes=Number(select.value);preferences.idle=idleMinutes;savePreferences();lastActivity=Date.now();};
  const idleLabel=el('label',null,'Délai d’inactivité');idleLabel.htmlFor=select.id;
  auto.append(el('h3',null,'Verrouillage automatique'),el('p',null,'Le coffre se verrouille lorsque vous quittez la fenêtre, ouvrez un site ou atteignez le délai d’inactivité.'),idleLabel,select);
  const appearance = el('div','settings-block');
  appearance.append(el('h3',null,'Style de WordKeep'), themePicker(chooseTheme));
  const comfort=el('div','settings-block');comfort.append(el('h3',null,'Confort visuel'),el('p',null,'Le réglage de réduction des animations de votre système reste prioritaire.'));
  const choices=el('div','check-grid');for(const [name,text] of [['motion','Activer les animations'],['compact','Liste compacte']]){const l=el('label'),input=el('input');input.type='checkbox';input.checked=preferences[name];input.onchange=()=>{preferences[name]=input.checked;savePreferences();};l.append(input,el('span',null,text));choices.append(l);}comfort.append(choices);
  const shortcuts=el('div','settings-block');shortcuts.append(el('h3',null,'Quelques raccourcis, beaucoup de temps gagné'));
  for(const [keys,action] of [['Ctrl / ⌘ + K','Rechercher dans tous les comptes'],['Ctrl / ⌘ + N','Ajouter un compte'],['Ctrl / ⌘ + Maj + L','Verrouiller le coffre'],['/','Rechercher dans la catégorie']]){const row=el('div','shortcut-row');row.append(el('kbd','kbd',keys),el('span',null,action));shortcuts.append(row);}
  const change=el('form','settings-block');change.append(el('h3',null,'Changer la phrase secrète maîtresse'));const fields=[];
  for(const [label,autocomplete] of [['Phrase secrète actuelle','current-password'],['Nouvelle phrase secrète (16 caractères minimum)','new-password'],['Confirmer la nouvelle phrase','new-password']]){const id='change-'+fields.length,l=el('label',null,label),i=el('input');i.id=id;l.htmlFor=id;i.type='password';i.autocomplete=autocomplete;i.required=true;i.maxLength=1024;if(fields.length)i.minLength=16;change.append(l,i);fields.push(i);}
  const submit=el('button','primary','Rechiffrer le coffre');submit.type='submit';change.append(el('p','hint','Les anciennes sauvegardes gardent leur ancienne phrase secrète.'),submit);
  change.onsubmit=async e=>{
    e.preventDefault();if(busy)return;if(fields[1].value!==fields[2].value)return toast('Les nouvelles phrases ne correspondent pas.');
    busy=true;submit.disabled=true;const token=epoch,original=snapshot;
    // Freeze the confirmed inputs until both cryptographic operations have finished.
    fields.forEach(input => input.readOnly = true);
    try {
      await unlockVault(envelope,fields[0].value);
      if (token !== epoch || !key || !change.isConnected) return;
      const result = await createVault(records,fields[1].value);
      if (token !== epoch || !key || !change.isConnected) return;
      if (readStorage() !== original) {
        lock('Le coffre a changé dans une autre fenêtre.');
        return;
      }
      const serialized = JSON.stringify(result.envelope);
      localStorage.setItem(SLOT,serialized);
      snapshot = serialized;
      envelope = result.envelope;
      key = result.key;
      void autoBackup();
      toast('Coffre rechiffré. Exportez une nouvelle sauvegarde.');
    } catch(err) {
      if (token === epoch) toast(rawError(err), 'error');
    } finally {
      busy = false;
      submit.disabled = false;
      fields.forEach(input => {input.readOnly = false; input.value = '';});
    }
  };
  body.append(appearance,comfort,backup,auto,shortcuts,change);v.append(p,tip('Votre vie privée reste au centre','Les noms, emails, mots de passe, notes, favoris et déclarations de 2FA sont chiffrés ensemble. Seuls les réglages d’affichage sont enregistrés séparément. Une application ou un appareil compromis peut exposer un coffre ouvert. WordKeep reste une ALPHA sans audit indépendant.'));
}
labels.trash='Corbeille'; descriptions.trash='Récupérez un accès supprimé ou effacez-le définitivement.';
const trashNav=button('Corbeille',()=>{},'', 'trash');trashNav.dataset.view='trash';$('nav').append(trashNav);
setupGate();
setupStyleDialog(chooseTheme, () => {
  if (!busy && !key) replayWelcome();
});
initAtmosphere();
