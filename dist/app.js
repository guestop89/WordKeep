import {createVault, unlockVault, seal, generatePassword, validateEnvelope} from './crypto.js';
import {normalizeRecords, auditRecords, getService, safeUrl as safeHttps} from './accounts.js';

const $ = id => document.getElementById(id);
// Deliberately unchanged: all previous vaults and encrypted exports remain compatible.
const SLOT = 'wordkeep.v1';
const labels = {vault:'Comptes importants',real:'Comptes secondaire',test:'Compte throw away',generator:'Générateur',security:'Sécurité',settings:'Réglages & sauvegardes'};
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
let passwordCounts = new Map(), audit = null, revealTimer = null;
let preferences = {motion:true,compact:false};
try { const p=JSON.parse(localStorage.getItem('wordkeep.ui') || '{}'); preferences={motion:p.motion!==false,compact:p.compact===true}; } catch {}
function applyPreferences() {
  document.documentElement.dataset.motion = preferences.motion ? 'on' : 'off';
  document.documentElement.dataset.density = preferences.compact ? 'compact' : 'comfortable';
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
function toast(message) {
  $('toast').replaceChildren(icon('check'),el('span',null,message)); $('toast').hidden=false;
  clearTimeout(toast.timer); toast.timer=setTimeout(()=>$('toast').hidden=true,4200);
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
function rebuildIndexes() {
  passwordCounts.clear();for(const r of records)passwordCounts.set(r.password,(passwordCounts.get(r.password)||0)+1);
  audit=auditRecords(records);
}
function readStorage(){return localStorage.getItem(SLOT);}
function normalize(list){return normalizeRecords(list);}
function setupGate(){try{snapshot=readStorage();const exists=!!snapshot;$('gate-title').textContent=exists?'Heureux de vous retrouver.':'Bienvenue chez vous.';$('gate-description').textContent=exists?'Votre coffre est verrouillé. Votre phrase secrète reste sur cet appareil.':'Créez votre coffre avec une phrase secrète que vous seul connaissez.';$('confirm-row').hidden=exists;$('master').autocomplete=exists?'current-password':'new-password';$('master').minLength=exists?1:16;$('unlock-submit').textContent=exists?'Déverrouiller mon coffre':'Créer mon coffre';if(exists)validateEnvelope(JSON.parse(snapshot));$('unlock-submit').disabled=false}catch{$('gate-error').textContent='Le coffre local est illisible ou le stockage est inaccessible. Aucun écrasement ne sera effectué. Vous pouvez restaurer une sauvegarde.';$('unlock-submit').disabled=true}}
async function persist(next){if(busy)throw Error('Une opération est déjà en cours.');if(!key)throw Error('Le coffre est verrouillé.');if(readStorage()!==snapshot){lock();throw Error('Le coffre a changé dans un autre onglet. Déverrouillez-le de nouveau.')}busy=true;const token=epoch;try{const sealed=await seal(next,key,envelope.salt);if(token!==epoch||!key)throw Error('Le coffre a été verrouillé.');if(readStorage()!==snapshot){lock();throw Error('Une autre fenêtre a modifié le coffre.')}const serialized=JSON.stringify(sealed);localStorage.setItem(SLOT,serialized);snapshot=serialized;envelope=sealed;records=normalize(next);rebuildIndexes();lastActivity=Date.now()}finally{busy=false}}
$('unlock-form').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;const token=epoch;busy=true;$('unlock-submit').disabled=true;$('gate-error').textContent='';try{const raw=readStorage();let result;if(raw){result=await unlockVault(JSON.parse(raw),$('master').value);result.records=normalize(result.records);if(raw!==readStorage())throw Error('Coffre modifié dans un autre onglet. Réessayez.')}else{if($('master').value!==$('confirm-master').value)throw Error('Les deux phrases secrètes ne correspondent pas.');result=await createVault([],$('master').value);if(readStorage())throw Error('Un coffre vient d’être créé dans un autre onglet.');}if(token!==epoch||document.hidden)return;key=result.key;records=result.records||[];envelope=result.envelope||JSON.parse(raw);if(!raw)localStorage.setItem(SLOT,JSON.stringify(envelope));snapshot=readStorage();showApp()}catch(err){key=null;records=[];$('gate-error').textContent=rawError(err);$('master').value=''}finally{busy=false;$('unlock-submit').disabled=false}});
function rawError(err){return /decrypt|operation|password|mot de passe/i.test(errorMessage(err))?'Phrase secrète incorrecte ou sauvegarde endommagée.':errorMessage(err)}
$('show-master').onclick=()=>{const visible=$('master').type==='text';$('master').type=visible?'password':'text';$('show-master').textContent=visible?'Voir':'Masquer'};
function exportVault(){try{if(!key||readStorage()!==snapshot)throw Error('Déverrouillez la dernière version du coffre avant de l’exporter.');const blob=new Blob([snapshot],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='wordkeep-sauvegarde-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Sauvegarde chiffrée exportée. Conservez votre phrase secrète séparément.')}catch(err){toast(errorMessage(err))}}
$('gate-import').onclick=()=>$('import-file').click();$('import-file').onchange=async()=>{const file=$('import-file').files[0];$('import-file').value='';if(!file||busy)return;if(file.size>8*1024*1024)return toast('Sauvegarde trop volumineuse (8 Mo maximum).');let candidate;try{candidate=validateEnvelope(JSON.parse(await file.text()))}catch{return toast('Format de sauvegarde invalide. Aucun changement effectué.')}const dialog=el('dialog'),form=el('form');form.append(el('h2',null,'Restaurer un coffre'),el('p',null,'Cette opération remplace le coffre de cette application après vérification. Exportez d’abord le coffre actuel si nécessaire.'));const l=el('label',null,'Phrase secrète de la sauvegarde'),input=el('input');input.type='password';input.autocomplete='current-password';input.required=true;input.maxLength=1024;input.id='import-master';l.htmlFor=input.id;const err=el('p','error');err.setAttribute('role','alert');const submit=el('button','primary','Vérifier et restaurer');submit.type='submit';form.append(l,input,err,submit,button('Annuler',()=>dialog.close(),'text-button'));dialog.append(form);document.body.append(dialog);dialog.addEventListener('close',()=>{input.value='';dialog.remove()},{once:true});form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;submit.disabled=true;const token=epoch,original=readStorage();try{const result=await unlockVault(candidate,input.value);const data=normalize(result.records);if(token!==epoch||document.hidden||!dialog.open)throw Error('Session verrouillée ou restauration annulée. Réessayez la restauration.');if(original!==readStorage())throw Error('Le coffre a changé pendant la restauration.');localStorage.setItem(SLOT,JSON.stringify(candidate));epoch++;records=data;key=result.key;envelope=candidate;snapshot=readStorage();dialog.close();showApp();toast('Sauvegarde vérifiée et restaurée.')}catch(error){err.textContent=rawError(error);input.value=''}finally{busy=false;submit.disabled=false}};dialog.showModal()};
function confirmDeletion(){return new Promise(resolve=>{const d=el('dialog'),h=el('h2',null,'Supprimer cet accès ?'),p=el('p',null,'Cette suppression sera enregistrée dans le coffre.');let accepted=false;d.append(h,p,button('Annuler',()=>d.close()),button('Supprimer',()=>{accepted=true;d.close()},'secondary danger'));document.body.append(d);d.addEventListener('close',()=>{d.remove();resolve(accepted)},{once:true});d.showModal()})}
function clearSecrets() {
  clearTimeout(revealTimer);passwordCounts.clear();audit=null;
  for(const i of document.querySelectorAll('input:not([type=file]),textarea')){
    if(i.type==='checkbox')i.checked=false;else if(i.type!=='range')i.value='';
  }
  $('detail').replaceChildren();$('view').replaceChildren();$('global-results').replaceChildren();
  $('show-master').textContent='Voir';$('master').type='password';$('record-error').textContent='';$('gate-error').textContent='';
}
function lock() {
  epoch++;key=null;records=[];envelope=null;filter='';editId=null;
  for(const d of document.querySelectorAll('dialog[open]'))d.close();
  clearSecrets();$('app').hidden=true;$('gate').hidden=false;setupGate();
}
function showApp() {
  $('gate').hidden=true;$('app').hidden=false;$('master').value='';$('confirm-master').value='';
  lastActivity=Date.now();rebuildIndexes();render();
}
$('lock').onclick=lock;$('header-lock').onclick=lock;
$('global-search').onclick=openGlobalSearch;$('close-search').onclick=()=>$('search-dialog').close();
$('global-query').oninput=renderGlobalResults;
$('global-query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('global-results').querySelector('.row-open')?.click();}};
$('search-dialog').addEventListener('close',()=>{$('global-query').value='';$('global-results').replaceChildren();});
$('record-dialog').addEventListener('close',()=>{$('record-form').reset();editId=null;$('record-preview').replaceChildren();});
$('detail-dialog').addEventListener('close',()=>{clearTimeout(revealTimer);$('detail').replaceChildren();});
for(const event of ['pointerdown','input','scroll'])document.addEventListener(event,()=>lastActivity=Date.now(),{passive:true});
setInterval(()=>{if(key&&Date.now()-lastActivity>=idleMinutes*60000)lock();},1000);
window.addEventListener('blur',()=>{if(key||busy)lock();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&(key||busy))lock();});
window.addEventListener('pagehide',()=>{if(key||busy)lock();});
window.addEventListener('storage',e=>{if(e.key===SLOT){if(key||busy){lock();toast('Coffre modifié dans une autre fenêtre : verrouillage de sécurité.');}else setupGate();}});
document.addEventListener('keydown',e=>{
  lastActivity=Date.now();if(!key)return;
  const cmd=e.ctrlKey||e.metaKey;
  if(cmd&&e.key.toLowerCase()==='k'){e.preventDefault();openGlobalSearch();}
  else if(cmd&&e.shiftKey&&e.key.toLowerCase()==='l'){e.preventDefault();lock();}
  else if(cmd&&e.key.toLowerCase()==='n'&&!document.querySelector('dialog[open]')){e.preventDefault();openRecord();}
  else if(e.key==='/'&&!cmd&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!document.querySelector('dialog[open]')){e.preventDefault();$('account-search')?.focus();}
});
$('nav').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b){currentView=b.dataset.view;filter='';accountFilter='all';visibleCount=80;render();}});
$('add').onclick=()=>openRecord();$('close-record').onclick=()=>$('record-dialog').close();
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
  for(const b of document.querySelectorAll('[data-view]')){b.classList.toggle('active',b.dataset.view===currentView);if(b.dataset.view===currentView)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
  $('breadcrumb').textContent=labels[currentView];$('page-title').textContent=labels[currentView];$('page-description').textContent=descriptions[currentView];
  $('page-eyebrow').textContent=currentView==='security'?'PRENDRE SOIN DE SES ACCÈS':currentView==='generator'?'UNIQUE, PAR DÉFAUT':'VOTRE VIE NUMÉRIQUE, BIEN GARDÉE';
  $('add').hidden=!sectionNames.includes(currentView);
  for(const section of sectionNames)$('count-'+section).textContent=records.filter(r=>r.section===section).length;
  const v=$('view');v.replaceChildren();v.classList.remove('motion-in');void v.offsetWidth;v.classList.add('motion-in');
  if(sectionNames.includes(currentView))renderList(v);else if(currentView==='generator')renderGenerator(v);else if(currentView==='security')renderSecurity(v);else renderSettings(v);
}
function stats(v) {
  const list=records.filter(r=>r.section===currentView),cards=el('div','cards');
  for(const [symbol,value,label,description] of [['shield',list.length,'Comptes enregistrés','Dans cette catégorie'],['star',list.filter(r=>r.favorite).length,'Favoris','Vos accès prioritaires'],['key',list.filter(r=>strength(r)!=='unique').length,'À renforcer','Secrets courts ou réutilisés']]){
    const c=el('div','stat-card'),t=el('div');t.append(el('span','stat-label',label),el('strong',null,String(value)),el('small',null,description));c.append(el('div','stat-icon'),t);c.firstChild.append(icon(symbol));cards.append(c);
  }v.append(cards);
}
function row(record,allCategories=false) {
  const r=record,wrapper=el('div','record-row');wrapper.setAttribute('role','group');wrapper.setAttribute('aria-label',r.title);
  const open=button('',()=>showDetail(r),'row-open'),service=el('div','service'),text=el('div','clip');
  text.append(el('b','clip',r.title),el('small','row-meta',allCategories?labels[r.section]:(safeUrl(r.url)?.hostname||'Adresse du site à ajouter')));
  service.append(logo(r),text);open.append(service,el('span','email-cell clip',r.email||'Sans identifiant'),tag(r));
  const actions=el('div','row-quick-actions');
  const fav=iconButton(r.favorite?'Retirer '+r.title+' des favoris':'Ajouter '+r.title+' aux favoris','star',()=>toggleFavorite(r),'icon-button favorite-button'+(r.favorite?' active':''));fav.setAttribute('aria-pressed',String(r.favorite));
  actions.append(fav,iconButton('Copier l’identifiant de '+r.title,'mail',()=>copy(r.email)),iconButton('Copier le mot de passe de '+r.title,'copy',()=>copy(r.password)));
  if(safeUrl(r.url))actions.append(iconButton('Ouvrir le site de '+r.title,'open',()=>external(r.url),'icon-button site-button'));
  else actions.append(iconButton('Ajouter le site de '+r.title,'plus',()=>{openRecord(r);$('r-url').focus();},'icon-button site-button'));
  wrapper.append(open,actions);return wrapper;
}
async function toggleFavorite(record) {
  try{await persist(records.map(r=>r.id===record.id?{...r,favorite:!r.favorite}:r));render();if($('search-dialog').open)renderGlobalResults();toast(record.favorite?'Favori retiré.':'Favori ajouté.');}catch(err){toast(errorMessage(err));}
}
function renderList(v) {
  stats(v);
  const favorites=records.filter(r=>r.section===currentView&&r.favorite).slice(0,4);
  if(favorites.length){const strip=el('section','favorite-strip');strip.setAttribute('aria-label','Accès favoris');for(const r of favorites){const c=el('div','quick-card'),b=button('',()=>showDetail(r),'quick-card-open');b.append(logo(r),el('span',null,r.title));c.append(b);if(safeUrl(r.url))c.append(iconButton('Ouvrir le site de '+r.title,'open',()=>external(r.url)));strip.append(c);}v.append(strip);}
  const {p,h,body}=panel('Vos accès','Retrouvez, copiez, ouvrez. Tout est à sa place.');body.remove();
  const toolbar=el('div','toolbar'),search=el('input');search.id='account-search';search.type='search';search.placeholder='Rechercher dans cette catégorie…';search.setAttribute('aria-label','Rechercher dans cette catégorie');search.value=filter;
  const select=el('select');select.setAttribute('aria-label','Trier les comptes');for(const [value,label] of [['title','Nom du service'],['updated','Modifiés récemment'],['favorite','Favoris en premier']]){const o=el('option',null,label);o.value=value;select.append(o);}select.value=sort;toolbar.append(search,select);h.append(toolbar);
  const chips=el('div','filter-chips'),area=el('div');p.append(chips,area);v.append(p);
  const update=()=>{
    area.replaceChildren();chips.replaceChildren();
    for(const [value,label] of [['all','Tous les comptes'],['favorite','Favoris'],['attention','À renforcer']]){const b=button(label,()=>{accountFilter=value;visibleCount=80;update();},'filter-chip'+(accountFilter===value?' active':''));b.setAttribute('aria-pressed',String(accountFilter===value));chips.append(b);}
    let list=records.filter(r=>r.section===currentView&&[r.title,r.email,r.url].some(s=>s.toLocaleLowerCase('fr').includes(filter.toLocaleLowerCase('fr'))));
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
  if(!key)return;for(const d of document.querySelectorAll('dialog[open]'))if(d.id!=='search-dialog')d.close();
  if(!$('search-dialog').open)$('search-dialog').showModal();$('global-query').focus();renderGlobalResults();
}
function renderGlobalResults() {
  const host=$('global-results');host.replaceChildren();if(!key)return;
  const query=$('global-query').value.trim().toLocaleLowerCase('fr');
  const found=records.filter(r=>[r.title,r.email,r.url].some(s=>s.toLocaleLowerCase('fr').includes(query))).sort((a,b)=>Number(b.favorite)-Number(a.favorite)||sectionNames.indexOf(a.section)-sectionNames.indexOf(b.section)||a.title.localeCompare(b.title,'fr'));
  host.append(el('p','search-count',found.length+' résultat'+(found.length>1?'s':'')+' dans le coffre'));
  if(!found.length)host.append(el('p','hint','Aucun compte correspondant. Essayez un autre nom ou domaine.'));
  for(const r of found.slice(0,60)){host.append(row(r,true));}
  if(found.length>60)host.append(el('p','hint','Affichage des 60 premiers résultats. Affinez votre recherche.'));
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
  renderRecordPreview();$('record-dialog').showModal();$('r-title').focus();
}
$('r-generate').onclick=()=>{$('r-password').value=generatePassword(24);toast('Un nouveau mot de passe de 24 caractères a été généré.');};
$('record-form').onsubmit=async e=>{
  e.preventDefault();if(busy)return;$('record-error').textContent='';$('save-record').disabled=true;
  try{
    const previous=records.find(r=>r.id===editId),r={...previous,id:editId||crypto.randomUUID(),createdAt:previous?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
    for(const f of ['section','title','email','password','url','notes'])r[f]=$('r-'+f).value;
    r.title=r.title.trim();r.favorite=$('r-favorite').checked;r.mfa=$('r-mfa').checked;
    if(!r.title)throw Error('Indiquez un nom de service.');if(r.url){const u=safeHttps(r.url);if(!u)throw Error('Utilisez une adresse HTTPS sans identifiants intégrés ni port personnalisé.');r.url=u;}
    await persist(normalize(records.filter(x=>x.id!==r.id).concat(r)));$('record-dialog').close();render();toast('Compte chiffré et enregistré.');
  }catch(err){$('record-error').textContent=errorMessage(err);}finally{$('save-record').disabled=false;}
};
async function copy(value) {
  if(!key)return;if(!value)return toast('Ce champ est vide.');
  try{await navigator.clipboard.writeText(value);toast('Copié dans le presse-papiers.');}catch{toast('Copie indisponible. Ouvrez le compte pour sélectionner le texte.');}
}
function showDetail(r) {
  if(!key)return;if($('search-dialog').open)$('search-dialog').close();const host=$('detail');host.replaceChildren();
  const head=el('div','dialog-heading'),service=el('div','service'),text=el('div');text.append(el('span','eyebrow',labels[r.section]),el('h2',null,r.title));service.append(logo(r),text);head.append(service,iconButton('Fermer','close',()=>$('detail-dialog').close()));host.append(head);
  const tags=el('div','detail-tags');tags.append(tag(r),el('span',r.mfa?'tag':'tag neutral',r.mfa?'2FA déclarée active':'2FA non renseignée'));if(r.favorite)tags.append(el('span','tag favorite-tag','Favori'));host.append(tags);
  for(const [label,value] of [['Email / identifiant',r.email],['Mot de passe',null],['Site web',r.url],['Notes privées',r.notes]]){
    const field=el('div','detail-field');field.append(el('label',null,label));
    if(value===null){
      const pass=el('div','detail-value detail-password','••••••••••••••••'),actions=el('div','button-row');let visible=false;
      const hide=()=>{visible=false;pass.textContent='••••••••••••••••';reveal.querySelector('span').textContent='Afficher';};
      const reveal=button('Afficher',()=>{clearTimeout(revealTimer);if(visible)hide();else{visible=true;pass.textContent=r.password;reveal.querySelector('span').textContent='Masquer';revealTimer=setTimeout(hide,15000);}},'secondary','eye');
      actions.append(reveal,button('Copier le mot de passe',()=>copy(r.password),'secondary','copy'));field.append(pass,actions);
    }else{field.append(el('div','detail-value',value||'Non renseigné'));if(label==='Email / identifiant'&&value)field.append(button('Copier l’identifiant',()=>copy(value),'text-button','copy'));}
    host.append(field);
  }
  host.append(el('p','hint','Modifié le '+formatDate(r.updatedAt)+'. Les mots de passe affichés se masquent après 15 secondes.'));
  const actions=el('div','detail-actions');if(safeUrl(r.url))actions.append(button('Ouvrir le site',()=>external(r.url),'primary','open'));
  actions.append(button('Modifier',()=>{$('detail-dialog').close();openRecord(r);},'secondary','edit'));
  if(safeUrl(r.url))actions.append(button('Changer le mot de passe',()=>external(new URL('/.well-known/change-password',r.url).href),'secondary','key'));
  actions.append(button('Supprimer',async()=>{if(!await confirmDeletion())return;try{await persist(records.filter(x=>x.id!==r.id));$('detail-dialog').close();render();toast('Compte supprimé.');}catch(err){toast(errorMessage(err));}},'text-button danger','trash'));
  host.append(actions,el('p','hint','La 2FA est une information déclarée par vous. Changer le mot de passe ouvre le site du fournisseur ; enregistrez ensuite le nouveau secret ici. Le presse-papiers et son historique restent gérés par votre système.'));
  $('detail-dialog').showModal();
}
function renderGenerator(v){const grid=el('div','two-col'),{p,body}=panel('Un secret différent, à chaque fois');const out=el('div','generated'),length=el('input'),label=el('label',null,'Longueur · 24 caractères');length.type='range';length.min=16;length.max=64;length.value=24;length.setAttribute('aria-label','Longueur du mot de passe');const checks=el('div','check-grid'),options={};for(const [name,text]of [['upper','Majuscules'],['lower','Minuscules'],['digits','Chiffres'],['symbols','Symboles']]){const l=el('label'),c=el('input');c.type='checkbox';c.checked=true;options[name]=c;l.append(c,el('span',null,text));checks.append(l)}let password='';const generate=()=>{try{password=generatePassword(Number(length.value),Object.fromEntries(Object.entries(options).map(([n,c])=>[n,c.checked])));out.textContent=password}catch(err){password='';out.textContent='Sélectionnez au moins un type de caractères.'}};length.oninput=()=>{label.textContent='Longueur · '+length.value+' caractères';generate()};for(const c of Object.values(options))c.onchange=generate;const actions=el('div','button-row');actions.append(button('Régénérer',generate,'primary'),button('Copier',()=>password&&copy(password)),button('Enregistrer un accès',()=>{if(password)openRecord(null,{password})}));body.append(el('p',null,'Génération cryptographique locale. Aucun mot de passe n’est envoyé au serveur.'),out,label,length,checks,actions);generate();const right=panel('Identité de test');const email=el('div','generated');function fakeEmail(){email.textContent='test-'+generatePassword(12,{upper:false,lower:true,digits:true,symbols:false})+'@example.invalid'}fakeEmail();right.body.append(el('p',null,'Une adresse réservée aux essais. Elle ne reçoit pas d’emails et ne correspond à aucune boîte créée.'),email,button('Nouvelle identité',fakeEmail),button('Enregistrer comme throw away',()=>openRecord(null,{section:'test',title:'Identité de test',email:email.textContent,password:generatePassword(24)}),'text-button'));grid.append(p,right.p);v.append(grid);const aliases=panel('Besoin d’un véritable alias email ?');aliases.body.append(el('p',null,'Créez un alias chez un fournisseur, puis sauvegardez-le dans WordKeep. Ces services externes nécessitent leur propre compte.'),link('SimpleLogin','https://app.simplelogin.io/','Créer un alias transférant les messages vers votre boîte.'),link('Firefox Relay','https://relay.firefox.com/','Gérer des masques email.'),link('Proton Pass','https://pass.proton.me/','Créer des alias selon les conditions de votre offre.'));v.append(aliases.p)}
function renderSecurity(v) {
  const data=audit||auditRecords(records),healthy=records.filter(r=>strength(r)==='unique').length;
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
  for(const issue of issues.slice(0,100)){
    const r=records.find(x=>x.id===issue.id),item=el('article','issue-card'),top=el('div','service'),text=el('div');text.append(el('b',null,r.title),el('small',null,labels[r.section]));top.append(logo(r),text);
    const reasons=el('div','issue-reasons');for(const code of issue.reasons)reasons.append(el('span',code==='noMfa'||code==='missingUrl'?'tag neutral':'tag warn',reasonNames[code]));
    const actions=el('div','button-row');actions.append(button('Voir le compte',()=>showDetail(r),'secondary','eye'),button('Compléter',()=>openRecord(r),'text-button','edit'));
    if(safeUrl(r.url))actions.append(iconButton('Ouvrir le site de '+r.title,'open',()=>external(r.url)));
    item.append(top,reasons,actions);body.append(item);
  }
  if(issues.length>100)body.append(el('p','hint','Les 100 premiers comptes sont affichés. Les compteurs prennent en compte la totalité du coffre.'));
  v.append(p);
  v.append(tip('Un indicateur utile, pas une certification','Ce bilan ne recherche aucune fuite sur Internet et ne garantit pas la sécurité d’un compte. La 2FA est déclarée par vous ; WordKeep ne peut pas vérifier son activation chez le fournisseur.'));
  const toolbox=el('div','two-col'),generator=panel('Un secret neuf, en quelques secondes'),backup=panel('Une copie de secours, à l’abri');
  generator.body.append(el('p',null,'Créez un mot de passe différent pour chaque service, changez-le sur le site concerné, puis mettez à jour le compte dans WordKeep.'),button('Ouvrir le générateur',()=>{currentView='generator';render();},'primary','spark'));
  backup.body.append(el('p',null,'Une sauvegarde chiffrée protège vos accès contre une perte des données de l’application. Gardez votre phrase secrète séparément.'),button('Exporter une sauvegarde',exportVault,'secondary','download'));toolbox.append(generator.p,backup.p);v.append(toolbox);
}
function savePreferences(){try{localStorage.setItem('wordkeep.ui',JSON.stringify(preferences));}catch{toast('Préférences appliquées pour cette session.');}applyPreferences();}
function renderSettings(v) {
  const {p,body}=panel('Votre coffre, à votre rythme');
  const backup=el('div','settings-block');backup.append(el('h3',null,'Sauvegardes chiffrées'),el('p',null,'Vos accès restent sur cet appareil. Exportez une sauvegarde pour les retrouver ailleurs ; elle reste protégée par votre phrase secrète maîtresse.'));
  const backupActions=el('div','button-row');backupActions.append(button('Exporter le coffre',exportVault,'primary','download'),button('Restaurer une sauvegarde',()=>$('import-file').click(),'secondary'));backup.append(backupActions);
  const auto=el('div','settings-block'),select=el('select');select.id='idle-time';
  for(const n of [1,2,5]){const o=el('option',null,n+' minute'+(n>1?'s':''));o.value=n;select.append(o);}select.value=idleMinutes;select.onchange=()=>{idleMinutes=Number(select.value);lastActivity=Date.now();};
  const idleLabel=el('label',null,'Délai d’inactivité');idleLabel.htmlFor=select.id;
  auto.append(el('h3',null,'Verrouillage automatique'),el('p',null,'Le coffre se verrouille lorsque vous quittez la fenêtre, ouvrez un site ou atteignez le délai d’inactivité.'),idleLabel,select);
  const comfort=el('div','settings-block');comfort.append(el('h3',null,'Confort visuel'),el('p',null,'Un thème sombre et des mouvements discrets. Le réglage de réduction des animations de votre système reste prioritaire.'));
  const choices=el('div','check-grid');for(const [name,text] of [['motion','Activer les animations'],['compact','Liste compacte']]){const l=el('label'),input=el('input');input.type='checkbox';input.checked=preferences[name];input.onchange=()=>{preferences[name]=input.checked;savePreferences();};l.append(input,el('span',null,text));choices.append(l);}comfort.append(choices);
  const shortcuts=el('div','settings-block');shortcuts.append(el('h3',null,'Quelques raccourcis, beaucoup de temps gagné'));
  for(const [keys,action] of [['Ctrl / ⌘ + K','Rechercher dans tous les comptes'],['Ctrl / ⌘ + N','Ajouter un compte'],['Ctrl / ⌘ + Maj + L','Verrouiller le coffre'],['/','Rechercher dans la catégorie']]){const row=el('div','shortcut-row');row.append(el('kbd','kbd',keys),el('span',null,action));shortcuts.append(row);}
  const change=el('form','settings-block');change.append(el('h3',null,'Changer la phrase secrète maîtresse'));const fields=[];
  for(const [label,autocomplete] of [['Phrase secrète actuelle','current-password'],['Nouvelle phrase secrète (16 caractères minimum)','new-password'],['Confirmer la nouvelle phrase','new-password']]){const id='change-'+fields.length,l=el('label',null,label),i=el('input');i.id=id;l.htmlFor=id;i.type='password';i.autocomplete=autocomplete;i.required=true;i.maxLength=1024;if(fields.length)i.minLength=16;change.append(l,i);fields.push(i);}
  const submit=el('button','primary','Rechiffrer le coffre');submit.type='submit';change.append(el('p','hint','Les anciennes sauvegardes gardent leur ancienne phrase secrète.'),submit);
  change.onsubmit=async e=>{
    e.preventDefault();if(busy)return;if(fields[1].value!==fields[2].value)return toast('Les nouvelles phrases ne correspondent pas.');
    busy=true;submit.disabled=true;const token=epoch,original=snapshot;
    try{await unlockVault(envelope,fields[0].value);const result=await createVault(records,fields[1].value);if(token!==epoch||!key)throw Error('Le coffre a été verrouillé.');if(readStorage()!==original){lock();throw Error('Le coffre a changé dans une autre fenêtre.');}const serialized=JSON.stringify(result.envelope);localStorage.setItem(SLOT,serialized);snapshot=serialized;envelope=result.envelope;key=result.key;fields.forEach(i=>i.value='');toast('Coffre rechiffré. Exportez une nouvelle sauvegarde.');}catch(err){toast(rawError(err));}finally{busy=false;submit.disabled=false;}
  };
  body.append(backup,auto,comfort,shortcuts,change);v.append(p,tip('Votre vie privée reste au centre','Les noms, emails, mots de passe, notes, favoris et déclarations de 2FA sont chiffrés ensemble. Seuls les réglages d’affichage sont enregistrés séparément. Une application ou un appareil compromis peut exposer un coffre ouvert. WordKeep reste une ALPHA sans audit indépendant.'));
}
setupGate();
