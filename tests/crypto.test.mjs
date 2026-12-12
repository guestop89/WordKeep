import test from 'node:test';
import assert from 'node:assert/strict';
import { createVault, unlockVault, seal, open, generatePassword, validateEnvelope, validateRecords, ITERATIONS } from '../dist/crypto.js';

const password = 'Longue phrase maître de test 2026 !';
const records = [{ id: 'one', title: 'Compte privé', email: 'private@example.com', password: 'unique-secret-123!', notes: 'note confidentielle', section: 'vault', createdAt: '2026-11-30T12:00:00Z' }];
let vault;
test('vault roundtrip encrypts every metadata field and derives a nonextractable key', async () => {
  vault = await createVault(records, password);
  assert.equal(vault.key.extractable, false);
  await assert.rejects(crypto.subtle.exportKey('raw', vault.key));
  assert.equal(vault.envelope.iterations, ITERATIONS);
  assert.equal(atob(vault.envelope.salt).length, 32);
  assert.equal(atob(vault.envelope.iv).length, 12);
  assert.deepEqual((await unlockVault(vault.envelope, password)).records, records);
  const serialized = JSON.stringify(vault.envelope);
  for (const secret of ['Compte privé', 'private@example.com', 'unique-secret-123!', 'note confidentielle']) assert.equal(serialized.includes(secret), false);
});
test('wrong master password and authenticated ciphertext tampering fail closed', async () => {
  await assert.rejects(unlockVault(vault.envelope, 'incorrect-password'), /incorrect|endommagé/);
  const corrupted = { ...vault.envelope };
  const bytes = Uint8Array.from(atob(corrupted.ciphertext), c => c.charCodeAt(0));
  bytes[3] ^= 1;
  corrupted.ciphertext = btoa(String.fromCharCode(...bytes));
  await assert.rejects(open(corrupted, vault.key), /incorrect|endommagé/);
});
test('salt and IV are authenticated; every save uses a fresh IV', async () => {
  const second = await seal(records, vault.key, vault.envelope.salt);
  assert.notEqual(second.iv, vault.envelope.iv);
  assert.notEqual(second.ciphertext, vault.envelope.ciphertext);
  assert.deepEqual(await open(second, vault.key), records);
  const other = await createVault([], password);
  assert.notEqual(other.envelope.salt, vault.envelope.salt);
  await assert.rejects(open({ ...vault.envelope, salt: other.envelope.salt }, vault.key));
  await assert.rejects(open({ ...vault.envelope, iv: other.envelope.iv }, vault.key));
});
test('strict import validation rejects unsupported algorithms, malicious cost and corrupt formats', () => {
  for (const patch of [{ version: 2 }, { iterations: 1 }, { iterations: 2e12 }, { kdf: 'md5' }, { salt: 'AAAA' }, { iv: null }, { ciphertext: 'invalid' }, { extra: true }]) assert.throws(() => validateEnvelope({ ...vault.envelope, ...patch }));
  assert.throws(() => validateEnvelope(null));
  assert.throws(() => validateEnvelope([]));
  assert.throws(() => validateEnvelope({ ...vault.envelope, ciphertext: 'A'.repeat(8 * 1024 * 1024) }));
});
test('record validation rejects duplicate IDs, dangerous keys, deep objects and oversize fields', () => {
  assert.throws(() => validateRecords([records[0], records[0]]));
  assert.throws(() => validateRecords([JSON.parse('{"id":"p","__proto__":"bad"}')]));
  assert.throws(() => validateRecords([{ id: 'x', metadata: { nested: true } }]));
  assert.throws(() => validateRecords([{ id: 'x', password: 'a'.repeat(20001) }]));
  assert.throws(() => validateRecords([{ id: 'x', section: 'unknown' }]));
  assert.throws(() => validateRecords([{ id: '', title: 'missing ID' }]));
  assert.throws(() => validateRecords([{ id: 'x', score: NaN }]));
  assert.throws(() => validateRecords([{ id: 'x', title: 42 }]));
  assert.throws(() => validateRecords([{ id: 'x', password: null }]));
});
test('password generator uses selected categories and accepts no invalid configuration', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const value = generatePassword(24);
    assert.equal(value.length, 24);
    for (const pattern of [/[A-Z]/, /[a-z]/, /[0-9]/, /[!@#$%^&*()\-_=+\[\]{}:,.?]/]) assert.match(value, pattern);
    seen.add(value);
    assert.match(generatePassword(32, { upper: false, lower: false, symbols: false }), /^\d{32}$/);
  }
  assert.equal(seen.size, 200);
  for (const length of [0, 7, 129, NaN, 24.5, '24']) assert.throws(() => generatePassword(length));
  assert.throws(() => generatePassword(24, { upper: false, lower: false, digits: false, symbols: false }));
});
test('creating a vault refuses a short master password', async () => {
  await assert.rejects(createVault([], 'too-short'), /16/);
});

test('envelope validation accepts the v1 size boundary and rejects noncanonical base64', () => {
  const base = { version: 1, kdf: 'PBKDF2-SHA256', iterations: ITERATIONS, salt: btoa('s'.repeat(32)), iv: btoa('i'.repeat(12)) };
  const max = 5 * 1024 * 1024 + 16;
  const ciphertext = btoa('x'.repeat(max));
  assert.doesNotThrow(() => validateEnvelope({ ...base, ciphertext }));
  for (const value of [btoa('x'.repeat(max + 1)), 'A'.repeat(25) + 'B==', 'A'.repeat(24) + '    ']) {
    assert.throws(() => validateEnvelope({ ...base, ciphertext: value }), /Format de coffre/);
  }
});
