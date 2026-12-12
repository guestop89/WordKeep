import { generatePassword, MAX_PLAINTEXT_BYTES, MAX_RECORDS } from './crypto.js';
import { safeUrl } from './accounts.js';
import { csvFields, decodeCsv, guessMapping, parseCsv, previewCsv } from './csv.js';

const TRASH_LIFETIME = 30 * 24 * 60 * 60 * 1000;

export function purgeExpiredTrash(records, now = Date.now()) {
  return records.filter(record => !record.deletedAt || Date.parse(record.deletedAt) + TRASH_LIFETIME > now);
}

function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function control(label, fn, cls = 'secondary') {
  const button = element('button', label, cls);
  button.type = 'button';
  button.addEventListener('click', fn);
  return button;
}

function modal(title) {
  const dialog = element('dialog');
  dialog.setAttribute('aria-label', title);
  const close = control('Fermer', () => dialog.close(), 'text-button');
  const heading = element('div', '', 'dialog-heading');
  heading.append(element('h2', title), close);
  const content = element('div');
  dialog.append(heading, content);
  document.body.append(dialog);
  dialog.addEventListener('close', () => {
    dialog.replaceChildren();
    dialog.remove();
  }, { once: true });
  dialog.showModal();
  return { dialog, content };
}

function session(deps) {
  const epoch = deps.getEpoch();
  return () => deps.isUnlocked() && deps.getEpoch() === epoch;
}

async function commit(deps, valid, next) {
  if (!valid()) return false;
  try {
    await deps.persist(next);
    if (!valid()) return false;
    deps.refresh();
    return true;
  } catch (error) {
    if (valid()) deps.notify(error.message);
    return false;
  }
}

let pendingCsvFile = null;
let pendingCsvTimer;

// A native file picker may blur the app. Keep only the selected File handle while locked.
// The next unlock opens a new preview. An idle selection expires after five minutes.
export function resumePendingCsv(deps) {
  if (!pendingCsvFile || !deps.isUnlocked()) return;
  const file = pendingCsvFile;
  pendingCsvFile = null;
  clearTimeout(pendingCsvTimer);
  openCsvImport(deps, file);
}

function chooseCsvFile(dialog, deps, onSelection) {
  const picker = element('input');
  picker.type = 'file';
  picker.accept = '.csv,text/csv';
  picker.hidden = true;
  document.body.append(picker);
  const onClose = () => { onSelection = null; };
  dialog.addEventListener('close', onClose, { once: true });
  function cleanup() {
    dialog.removeEventListener('close', onClose);
    picker.remove();
  }
  picker.addEventListener('cancel', cleanup, { once: true });
  picker.onchange = () => {
    const file = picker.files[0];
    cleanup();
    if (!file) return;
    if (dialog.open && onSelection) { onSelection(file); return; }
    pendingCsvFile = file;
    clearTimeout(pendingCsvTimer);
    pendingCsvTimer = setTimeout(() => { pendingCsvFile = null; }, 5 * 60 * 1000);
    if (deps.isUnlocked()) resumePendingCsv(deps);
    else deps.notify('Déverrouillez le coffre pour examiner le CSV choisi.');
  };
  picker.click();
}

export function openCsvImport(deps, selectedFile) {
  if (!deps.isUnlocked()) return;
  const { dialog, content } = modal('Importer des comptes CSV');
  const current = session(deps);
  const valid = () => current() && dialog.open;
  const choose = control('Choisir un fichier CSV local', () => chooseCsvFile(dialog, deps, load));
  const help = element('p', 'Déposez le fichier ici ou sélectionnez-le. Un export CSV contient des secrets en clair.', 'hint');
  const area = element('div');
  const status = element('p', '', 'error');
  status.setAttribute('role', 'alert');
  content.append(help, choose, status, area);
  let generation = 0;
  async function load(file) {
    const attempt = ++generation;
    area.replaceChildren();
    status.textContent = '';
    if (!file) return;
    try {
      if (file.size > MAX_PLAINTEXT_BYTES * 2) throw Error('CSV trop volumineux. Importez-le par lots de 10 Mio maximum.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!valid() || attempt !== generation) { bytes.fill(0); return; }
      const parsed = parseCsv(decodeCsv(bytes));
      buildPreview(area, parsed, deps, valid, dialog);
    } catch (error) {
      if (valid() && attempt === generation) status.textContent = error.message;
    }
  }
  if (selectedFile) void load(selectedFile);
  dialog.ondragover = event => event.preventDefault();
  dialog.ondrop = event => { event.preventDefault(); load(event.dataTransfer.files[0]); };
}

function buildPreview(area, parsed, deps, valid, dialog) {
  const mapping = guessMapping(parsed.header);
  const options = element('div');
  const preview = element('div');
  const category = element('select');
  for (const [value, name] of [['vault', 'Comptes importants'], ['real', 'Comptes secondaires'], ['test', 'Comptes jetables']]) {
    category.add(new Option(name, value));
  }
  const label = element('label', 'Catégorie de destination');
  label.append(category);
  area.append(label, options, preview);
  for (const [key, title] of Object.entries(csvFields)) {
    const label = element('label', title);
    const select = element('select');
    select.add(new Option('Aucune colonne', '-1'));
    parsed.header.forEach((value, i) => select.add(new Option(value || 'Colonne ' + (i + 1), String(i))));
    select.value = String(mapping[key]);
    select.onchange = () => { mapping[key] = Number(select.value); render(); };
    label.append(select);
    options.append(label);
  }
  function render() {
    preview.replaceChildren();
    const snapshot = deps.getRecords();
    let entries;
    try { entries = previewCsv(parsed, mapping, snapshot); }
    catch (error) { preview.append(element('p', error.message, 'error')); return; }
    const selected = new Set(entries.filter(entry => !entry.error && !entry.duplicate));
    const list = element('div');
    let shown = 0;
    const proceed = control('Importer', save, 'primary');
    const more = control('Afficher la suite', appendRows, 'text-button');
    const summary = element('p', '', 'hint');
    function updateSummary() {
      summary.textContent = selected.size + ' compte(s) sélectionné(s) sur ' + entries.length + '. Les doublons sont décochés par défaut.';
      const remaining = MAX_RECORDS - snapshot.length;
      const tooMany = selected.size > remaining;
      if (tooMany) summary.textContent += ' Places restantes dans le coffre, corbeille comprise : ' + remaining + '.';
      proceed.disabled = !selected.size || tooMany;
    }
    function appendRows() {
      const end = Math.min(shown + 50, entries.length);
      for (; shown < end; shown++) {
        const entry = entries[shown];
        const input = element('input');
        input.type = 'checkbox';
        input.checked = selected.has(entry);
        input.disabled = Boolean(entry.error);
        input.onchange = () => {
          if (input.checked) selected.add(entry); else selected.delete(entry);
          updateSummary();
        };
        const item = element('label');
        const text = [entry.record.title, entry.record.email, entry.error || (entry.duplicate ? 'Doublon possible' : '')].filter(Boolean).join(' · ');
        item.append(input, document.createTextNode(' ' + text));
        list.append(item);
      }
      more.hidden = shown >= entries.length;
    }
    async function save() {
      if (!valid() || !selected.size) return;
      const records = deps.getRecords();
      if (records.length !== snapshot.length || records.some((record,i) => record !== snapshot[i])) {
        render(); deps.notify('Le coffre a changé. Vérifiez la nouvelle sélection.'); return;
      }
      proceed.disabled = true;
      const now = new Date().toISOString();
      const additions = Array.from(selected, ({ record }) => ({
        ...record, id: crypto.randomUUID(), section: category.value, favorite: false, mfa: false, createdAt: now, updatedAt: now,
      }));
      if (await commit(deps, valid, records.concat(additions))) {
        dialog.close();
        deps.notify(additions.length + ' compte(s) importé(s).');
      } else if (valid()) updateSummary();
    }
    appendRows(); updateSummary();
    preview.append(summary, list, more, proceed);
  }
  render();
}

export async function moveToTrash(id, deps) {
  if (!deps.isUnlocked()) return false;
  const records = deps.getRecords();
  if (!records.some(record => record.id === id && !record.deletedAt)) return false;
  const next = records.map(record => record.id === id && !record.deletedAt
    ? { ...record, deletedAt: new Date().toISOString() } : record);
  if (!await commit(deps, session(deps), next)) return false;
  deps.notify('Compte placé dans la corbeille.');
  return true;
}

export function renderTrash(container, deps) {
  const current = session(deps);
  container.append(element('p', 'Restaurez un accès pendant 30 jours. Les accès expirés sont retirés lors de la prochaine ouverture du coffre.', 'hint'));
  const deleted = deps.getRecords().filter(record => record.deletedAt).sort((a, b) => Date.parse(b.deletedAt) - Date.parse(a.deletedAt));
  if (!deleted.length) container.append(element('p', 'La corbeille est vide.'));
  for (const record of deleted) {
    const item = element('article', '', 'issue-card');
    const expiry = new Date(Date.parse(record.deletedAt) + TRASH_LIFETIME).toLocaleDateString('fr');
    item.append(element('strong', record.title), element('p', [record.email, 'Récupérable jusqu’au ' + expiry].filter(Boolean).join(' · ')));
    const actions = element('div', '', 'button-row');
    actions.append(control('Restaurer', async () => {
      if (!current()) return;
      const restored = deps.getRecords().map(entry => {
        if (entry.id !== record.id) return entry;
        const { deletedAt, ...rest } = entry;
        return rest;
      });
      if (await commit(deps, current, restored)) deps.notify('Compte restauré.');
    }));
    actions.append(control('Supprimer définitivement', () => {
      if (!current()) return;
      const { dialog, content } = modal('Supprimer définitivement cet accès ?');
      content.append(element('p', record.title), control('Annuler', () => dialog.close()), control('Supprimer définitivement', async () => {
        const next = deps.getRecords().filter(entry => entry.id !== record.id || !entry.deletedAt);
        if (await commit(deps, () => current() && dialog.open, next)) { dialog.close(); deps.notify('Compte supprimé définitivement.'); }
      }, 'secondary danger'));
    }, 'text-button danger'));
    item.append(actions); container.append(item);
  }
}

export function openPasswordChange(id, deps) {
  if (!deps.isUnlocked()) return;
  const { dialog, content } = modal('Changer le mot de passe');
  const current = session(deps);
  const valid = () => current() && dialog.open;
  const latest = () => deps.getRecords().find(record => record.id === id && !record.deletedAt);
  async function update(transform) {
    if (!valid() || !latest()) return false;
    const next = deps.getRecords().map(record => record.id === id ? transform(record) : record);
    return commit(deps, valid, next);
  }
  function render() {
    const record = latest();
    if (!record) { dialog.close(); return; }
    content.replaceChildren(element('strong', record.title));
    if (!record.pendingPassword) {
      const input = element('input');
      input.type = 'password'; input.autocomplete = 'new-password'; input.maxLength = 1024;
      const label = element('label', 'Nouveau mot de passe'); label.append(input);
      const generate = control('Générer', () => { input.value = generatePassword(24); });
      const prepare = control('Enregistrer le mot de passe en attente', async () => {
        if (!input.value) { input.focus(); return; }
        if (input.value === latest()?.password) { deps.notify('Choisissez un mot de passe différent du mot de passe actuel.'); return; }
        if (await update(entry => ({ ...entry, pendingPassword: input.value }))) { input.value = ''; render(); }
      }, 'primary');
      content.append(element('p', 'Préparez le prochain mot de passe. Le mot de passe actuel reste disponible jusqu’à votre confirmation.'), label, generate, prepare);
      return;
    }
    content.append(element('p', 'Copiez le mot de passe en attente, puis changez-le chez le fournisseur. Revenez confirmer ici après acceptation.'));
    const actions = element('div', '', 'button-row');
    actions.append(control('Copier le mot de passe en attente', () => { if (valid()) deps.copy(latest()?.pendingPassword); }));
    if (safeUrl(record.url)) actions.append(control('Ouvrir le fournisseur', () => {
      if (valid()) deps.openExternal(new URL('/.well-known/change-password', record.url).href);
    }));
    actions.append(control('Le fournisseur a accepté le changement', async () => {
      const applied = await update(entry => {
        const { pendingPassword, ...rest } = entry;
        return { ...rest, password: pendingPassword, updatedAt: new Date().toISOString() };
      });
      if (applied) { dialog.close(); deps.notify('Nouveau mot de passe confirmé.'); }
    }, 'primary'));
    actions.append(control('Abandonner le changement', async () => {
      if (await update(entry => { const { pendingPassword, ...rest } = entry; return rest; })) {
        dialog.close(); deps.notify('Mot de passe en attente retiré.');
      }
    }, 'text-button'));
    content.append(actions);
  }
  render();
}
