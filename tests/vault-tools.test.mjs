import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeCsv, parseCsv, previewCsv, guessMapping } from '../dist/csv.js';
import { normalizeRecords } from '../dist/accounts.js';
import { createVault, unlockVault } from '../dist/crypto.js';
import { purgeExpiredTrash, moveToTrash } from '../dist/vault-tools.js';

const item = { id: 'one', title: 'Example', section: 'vault', email: 'alex', password: 'test-secret', url: 'https://example.test/' };

test('CSV preserves quoted passwords, BOM, semicolon delimiter and multiline notes', () => {
  const csv = '\uFEFFname;url;username;password;note\r\n"Site; bureau";https://example.test/;amy;" ""secret;"" ";"a\r\nb"\r\n';
  const parsed = parseCsv(csv);
  const [entry] = previewCsv(parsed, guessMapping(parsed.header), []);
  assert.equal(entry.error, '');
  assert.equal(entry.record.password, ' "secret;" ');
  assert.equal(entry.record.notes, 'a\r\nb');
  assert.equal(entry.record.title, 'Site; bureau');
  assert.throws(() => parseCsv('name,password\nsite,"unfinished'));
  assert.throws(() => parseCsv('name,password\nsite,"secret"broken'));
});

test('preview distinguishes invalid rows and matches duplicates by host and login before any import', () => {
  const csv = 'url,username,password\nhttps://EXAMPLE.test/login,ALEX,new1\nhttps://example.test/,anna,new2\nhttps://example.test/login,anna,new3\nhttp://example.test/,bob,new4\nhttps://example.test/,bob,new5,extra';
  const parsed = parseCsv(csv);
  const mapping = guessMapping(parsed.header);
  const entries = previewCsv(parsed, mapping, [item]);
  assert.deepEqual(entries.map(row => row.duplicate), [true, false, true, false, false]);
  assert.deepEqual(entries.map(row => Boolean(row.error)), [false, false, false, true, true]);
  assert.throws(() => previewCsv(parsed, { ...mapping, email: mapping.password }, []));
  assert.equal(entries[0].record.title, 'example.test');
  assert.equal(item.password, 'test-secret');
});

test('pending password and recycle timestamp survive encrypted roundtrip without changing the existing secret', async () => {
  const deletedAt = '2026-01-01T00:00:00.000Z';
  const [entry] = normalizeRecords([{ ...item, deletedAt, pendingPassword: 'new test password' }]);
  const master = 'sample test master password';
  const { envelope } = await createVault([entry], master);
  assert.ok(!JSON.stringify(envelope).includes('new test password'));
  const [restored] = normalizeRecords((await unlockVault(envelope, master)).records);
  assert.deepEqual(restored, entry);
  assert.equal(restored.password, item.password);
  assert.throws(() => normalizeRecords([{ ...item, deletedAt: 'bad' }]));
  assert.throws(() => normalizeRecords([{ ...item, pendingPassword: false }]));
  assert.equal(purgeExpiredTrash([entry, item], Date.parse('2026-01-30T23:59:59Z')).length, 2);
  assert.deepEqual(purgeExpiredTrash([entry, item], Date.parse('2026-01-31T00:00:00Z')), [item]);
});

test('a session lock during a trash operation cancels success feedback; failed writes retain the record', async () => {
  let epoch = 0;
  let notified = false;
  const deps = {
    isUnlocked: () => true, getEpoch: () => epoch, getRecords: () => [item],
    persist: async entries => { assert.ok(entries[0].deletedAt); epoch++; throw Error('verrouillé'); },
    refresh: () => assert.fail('refresh after lock'),
    notify: () => { notified = true; },
  };
  assert.equal(await moveToTrash(item.id, deps), false);
  assert.equal(notified, false);
  assert.equal(item.deletedAt, undefined);
});

test('CSV decoding rejects invalid UTF-8 and NULs without silently modifying secrets, and clears input bytes', () => {
  for (const bytes of [Uint8Array.of(0xff), Uint8Array.of(65,0,66)]) {
    assert.throws(() => decodeCsv(bytes), /UTF-8/);
    assert.ok(bytes.every(byte => byte === 0));
  }
  const bytes = new TextEncoder().encode('été💧');
  assert.equal(decodeCsv(bytes), 'été💧');
  assert.ok(bytes.every(byte => byte === 0));
});

test('CSV parsing bounds the preview, preserves multiline notes, and flags unsuitable credentials', () => {
  assert.throws(() => parseCsv('name,password\n' + 'a,b\n'.repeat(5001)), /5 000/);
  assert.equal(parseCsv('name,password\n' + 'a,b\n'.repeat(5000)).rows.length, 5000);
  assert.throws(() => parseCsv(','.repeat(256) + '\na,b'), /256/);
  assert.throws(() => parseCsv('name,password\na,' + 'b'.repeat(20001)), /20 000/);
  const parsed = parseCsv('name,password,url\nsite,"a\nb",https://example.test/\nsite,abc,https:///example.test/');
  const mapping = guessMapping(parsed.header);
  const entries = previewCsv(parsed, mapping, []);
  assert.match(entries[0].error, /ligne/);
  assert.match(entries[1].error, /URL/);
  assert.throws(() => previewCsv(parsed, { ...mapping, password: 3 }, []), /colonnes/);
});
