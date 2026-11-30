// Browser-native cryptography. No plaintext record data is persisted by this module.
export const ITERATIONS = 600000;
export const MAX_PLAINTEXT_BYTES = 5 * 1024 * 1024;
const MAX_CIPHERTEXT_BYTES = MAX_PLAINTEXT_BYTES + 16;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
const stringFields = new Set(['id', 'title', 'name', 'email', 'username', 'password', 'url', 'notes', 'section']);
const additionalData = salt => encoder.encode(`WordKeep:1:PBKDF2-SHA256:600000:AES-256-GCM:${salt}`);
const validKey = key => key && key.type === 'secret' && key.algorithm?.name === 'AES-GCM' && key.algorithm.length === 256 && !key.extractable;
function fail(message = 'Format de coffre non reconnu ou endommagé.') { throw new Error(message); }
function plain(value) { return value && typeof value === 'object' && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null); }
function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
function fromBase64(value, expectedLength, maximum = expectedLength) {
  if (typeof value !== 'string' || value.length > Math.ceil(maximum / 3) * 4 || value.length % 4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) fail();
  const binary = atob(value);
  if (binary.length > maximum || (expectedLength !== null && binary.length !== expectedLength)) fail();
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  if (toBase64(bytes) !== value) fail();
  return bytes;
}
export function validateRecords(records) {
  if (!Array.isArray(records) || records.length > 5000) fail('Le coffre doit contenir au maximum 5 000 éléments.');
  const ids = new Set();
  for (const record of records) {
    if (!plain(record) || Object.keys(record).length > 32 || typeof record.id !== 'string' || !record.id.length || record.id.length > 128 || ids.has(record.id)) fail('Élément du coffre invalide ou identifiant dupliqué.');
    ids.add(record.id);
    if ('section' in record && !['vault', 'real', 'test'].includes(record.section)) fail('Section de coffre invalide.');
    for (const [name, value] of Object.entries(record)) {
      if (forbidden.has(name) || name.length > 64 || !/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) fail();
      if (stringFields.has(name) && typeof value !== 'string') fail('Un champ du coffre possède un type invalide.');
      if (typeof value === 'string') { if (value.length > 20000) fail('Un champ dépasse la taille maximale.'); }
      else if (value !== null && typeof value !== 'boolean' && !(typeof value === 'number' && Number.isFinite(value))) fail();
    }
  }
  if (encoder.encode(JSON.stringify(records)).byteLength > MAX_PLAINTEXT_BYTES) fail('Le coffre dépasse la taille maximale de 5 Mio.');
  return records;
}
export function validateEnvelope(envelope) {
  if (!plain(envelope) || Object.keys(envelope).sort().join(',') !== 'ciphertext,iterations,iv,kdf,salt,version' || envelope.version !== 1 || envelope.kdf !== 'PBKDF2-SHA256' || envelope.iterations !== ITERATIONS) fail();
  fromBase64(envelope.salt, 32);
  fromBase64(envelope.iv, 12);
  const encrypted = fromBase64(envelope.ciphertext, null, MAX_CIPHERTEXT_BYTES);
  if (encrypted.length < 18) fail();
  return envelope;
}
export async function deriveKey(password, saltBase64) {
  if (typeof password !== 'string' || password.length < 1 || password.length > 4096) fail('Mot de passe maître invalide.');
  const salt = fromBase64(saltBase64, 32);
  const passwordBytes = encoder.encode(password);
  try {
    const material = await crypto.subtle.importKey('raw', passwordBytes, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  } finally { passwordBytes.fill(0); }
}
export async function seal(records, key, saltBase64) {
  validateRecords(records);
  fromBase64(saltBase64, 32);
  if (!validKey(key)) fail('Clé de coffre invalide.');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = encoder.encode(JSON.stringify(records));
  try {
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: additionalData(saltBase64), tagLength: 128 }, key, plaintext);
    return { version: 1, kdf: 'PBKDF2-SHA256', iterations: ITERATIONS, salt: saltBase64, iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)) };
  } finally { plaintext.fill(0); }
}
export async function open(envelope, key) {
  validateEnvelope(envelope);
  if (!validKey(key)) fail('Clé de coffre invalide.');
  let plaintext;
  try {
    plaintext = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(envelope.iv, 12), additionalData: additionalData(envelope.salt), tagLength: 128 }, key, fromBase64(envelope.ciphertext, null, MAX_CIPHERTEXT_BYTES)));
    return validateRecords(JSON.parse(decoder.decode(plaintext)));
  } catch { fail('Mot de passe maître incorrect ou coffre endommagé.'); }
  finally { plaintext?.fill(0); }
}
export async function createVault(records, password) {
  if (typeof password !== 'string' || password.length < 16) fail('Utilisez au moins 16 caractères pour le mot de passe maître.');
  const salt = toBase64(crypto.getRandomValues(new Uint8Array(32)));
  const key = await deriveKey(password, salt);
  return { envelope: await seal(records, key, salt), key };
}
export async function unlockVault(envelope, password) {
  validateEnvelope(envelope);
  const key = await deriveKey(password, envelope.salt);
  return { records: await open(envelope, key), key };
}
// Rejection sampling avoids modulo bias, including during the Fisher-Yates shuffle.
function randomIndex(limit) {
  const ceiling = Math.floor(256 / limit) * limit;
  const value = new Uint8Array(1);
  do { crypto.getRandomValues(value); } while (value[0] >= ceiling);
  return value[0] % limit;
}
export function generatePassword(length = 24, options = {}) {
  const config = { upper: true, lower: true, digits: true, symbols: true, ...options };
  const sets = [config.upper && 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', config.lower && 'abcdefghijklmnopqrstuvwxyz', config.digits && '0123456789', config.symbols && '!@#$%^&*()-_=+[]{}:,.?'].filter(Boolean);
  if (!Number.isInteger(length) || length < 8 || length > 128 || !sets.length) fail('Choisissez une longueur de 8 à 128 caractères et au moins un alphabet.');
  const alphabet = sets.join('');
  const result = sets.map(set => set[randomIndex(set.length)]);
  while (result.length < length) result.push(alphabet[randomIndex(alphabet.length)]);
  for (let i = result.length - 1; i > 0; i--) { const j = randomIndex(i + 1); [result[i], result[j]] = [result[j], result[i]]; }
  return result.join('');
}
