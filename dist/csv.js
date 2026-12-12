import { safeUrl } from './accounts.js';
import { MAX_RECORDS } from './crypto.js';

// Bound the number of options and preview entries before creating DOM nodes.
const MAX_COLUMNS = 256;
const MAX_FIELD_LENGTH = 20000;

export function decodeCsv(bytes) {
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw Error('Encodage CSV invalide. Exportez le fichier en UTF-8.'); }
  finally { bytes.fill(0); }
  if (text.includes('\0')) throw Error('Caractère nul dans le CSV. Vérifiez le format UTF-8.');
  return text;
}

export const csvFields = {
  title: 'Nom du service', email: 'Identifiant', password: 'Mot de passe', url: 'Adresse du site', notes: 'Notes',
};

const aliases = {
  title: ['name', 'title', 'nom', 'service', 'nom du service'],
  email: ['username', 'login_username', 'email', 'identifiant', 'nom d’utilisateur', "nom d'utilisateur"],
  password: ['password', 'login_password', 'mot de passe'],
  url: ['url', 'website', 'login_uri', 'adresse du site', 'origin'],
  notes: ['notes', 'note', 'commentaire'],
};

export function guessMapping(header) {
  const names = header.map(name => name.trim().toLowerCase());
  return Object.fromEntries(Object.keys(csvFields).map(field => [
    field, names.findIndex(name => aliases[field].includes(name)),
  ]));
}

// Browsers use comma-separated exports. French spreadsheets also commonly use semicolons.
function delimiterOf(text) {
  let quoted = false;
  const counts = { ',': 0, ';': 0, '\t': 0 };
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === '\n' || char === '\r')) break;
    else if (!quoted && char in counts) counts[char]++;
  }
  return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
}

export function parseCsv(input) {
  const text = input.replace(/^\uFEFF/, '');
  const delimiter = delimiterOf(text);
  const rows = [];
  let row = [], field = '', quoted = false, closedQuote = false;
  const finishField = () => {
    if (row.length >= MAX_COLUMNS) throw Error('Le CSV dépasse 256 colonnes.');
    row.push(field); field = ''; closedQuote = false;
  };
  const finishRow = () => {
    finishField();
    if (row.some(Boolean)) {
      if (rows.length > MAX_RECORDS) throw Error('Importez le CSV par lots de 5 000 comptes maximum.');
      rows.push(row);
    }
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else { quoted = false; closedQuote = true; }
    } else if (char === delimiter) finishField();
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      finishRow();
    } else if (char === '"' && !field && !closedQuote) quoted = true;
    else if (char === '"' || closedQuote) throw Error('Guillemets CSV incorrects.');
    else field += char;
    if (field.length > MAX_FIELD_LENGTH) throw Error('Un champ CSV dépasse 20 000 caractères.');
  }
  if (quoted) throw Error('Une valeur CSV entre guillemets est incomplète.');
  finishRow();
  if (rows.length < 2) throw Error('Le CSV doit contenir un en-tête et au moins un compte.');
  return { header: rows[0], rows: rows.slice(1) };
}

function accountKey(record) {
  const url = safeUrl(record.url);
  if (!url || !record.email.trim()) return null;
  return JSON.stringify([new URL(url).hostname.toLowerCase(), record.email.trim().toLowerCase()]);
}

export function previewCsv(parsed, mapping, records) {
  if (Object.keys(csvFields).some(key => !Number.isInteger(mapping[key]) || mapping[key] < -1 || mapping[key] >= parsed.header.length)) {
    throw Error('Association de colonnes invalide.');
  }
  if (mapping.password < 0 || (mapping.title < 0 && mapping.url < 0)) {
    throw Error('Associez le mot de passe et au moins le nom du service ou son URL.');
  }
  const columns = Object.values(mapping).filter(index => index >= 0);
  if (new Set(columns).size !== columns.length) throw Error('Associez chaque colonne à un seul champ.');
  const known = new Set(records.filter(r => !r.deletedAt).map(accountKey).filter(Boolean));
  return parsed.rows.map(row => {
    const record = Object.fromEntries(Object.keys(csvFields).map(field => [field, row[mapping[field]] ?? '']));
    record.url = record.url.trim();
    const url = safeUrl(record.url);
    record.title = record.title.trim() || (url && new URL(url).hostname) || '';
    const error = row.length !== parsed.header.length ? 'Nombre de colonnes incohérent'
      : !record.title || !record.password ? 'Nom ou mot de passe manquant'
      : [record.title, record.email, record.password].some(value => /[\r\n]/.test(value)) ? 'Retour à la ligne dans un champ à ligne unique'
      : record.url && !url ? 'URL HTTPS non valide'
      : record.title.length > 120 || record.email.length > 320 || record.password.length > 1024 || record.notes.length > 5000
        ? 'Champ trop long pour une fiche WordKeep' : '';
    const key = accountKey(record);
    const duplicate = Boolean(key && known.has(key));
    if (key && !error) known.add(key);
    return { record, error, duplicate };
  });
}
