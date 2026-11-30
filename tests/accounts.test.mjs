import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRecords, safeUrl, getService, auditRecords } from '../dist/accounts.js';
import { createVault, unlockVault } from '../dist/crypto.js';

const make = (id, overrides = {}) => ({ id, title: `Compte ${id}`, section: 'vault', password: 'Long-and-unique-secret!', ...overrides });

test('normalization preserves old records, IDs, encrypted sections and dates, adding boolean defaults', () => {
  const original = [make('old-1', { email: 'old@example.com', createdAt: '2026-11-30', updatedAt: 1796000000000, custom: 'preserved' }), make('old-2', { section: 'test', favorite: true, mfa: true })];
  const snapshot = JSON.stringify(original);
  const normalized = normalizeRecords(original);
  assert.equal(JSON.stringify(original), snapshot);
  assert.notEqual(normalized[0], original[0]);
  assert.deepEqual(normalized[0], { ...original[0], favorite: false, mfa: false, url: '', notes: '' });
  assert.equal(normalized[1].section, 'test');
  assert.equal(normalized[1].favorite, true);
  assert.equal(normalized[1].mfa, true);
  assert.equal(normalized[0].createdAt, original[0].createdAt);
  assert.equal(normalized[0].updatedAt, original[0].updatedAt);
});

test('normalization rejects malformed imports and nonboolean favorite/MFA flags', () => {
  for (const patch of [{ title: '' }, { title: '  ' }, { title: null }, { password: 12 }, { email: false }, { section: 'important' }, { favorite: 'true' }, { mfa: 1 }, { favorite: null }, { mfa: null }, { createdAt: null }, { updatedAt: true }]) {
    assert.throws(() => normalizeRecords([make('bad', patch)]));
  }
  assert.throws(() => normalizeRecords(null));
  assert.throws(() => normalizeRecords([make('same'), make('same')]));
  assert.throws(() => normalizeRecords([JSON.parse('{"id":"x","title":"a","password":"b","section":"vault","__proto__":"bad"}')]));
});

test('old v1 encrypted vaults and new account flags retain envelope compatibility', async () => {
  const old = [make('existing', { createdAt: 1234, section: 'real' })];
  const { envelope } = await createVault(old, 'A long master phrase for compatibility');
  const unlocked = await unlockVault(envelope, 'A long master phrase for compatibility');
  const normalized = normalizeRecords(unlocked.records);
  assert.equal(normalized[0].id, 'existing');
  assert.equal(normalized[0].section, 'real');
  assert.equal(normalized[0].createdAt, 1234);
  assert.equal(normalized[0].favorite, false);
  assert.equal(envelope.version, 1);
  assert.deepEqual(Object.keys(envelope).sort(), ['ciphertext', 'iterations', 'iv', 'kdf', 'salt', 'version']);
});

test('safeUrl accepts HTTPS and rejects credentials, script/data protocols and parser ambiguity', () => {
  assert.equal(safeUrl('https://example.com/account?q=ok#settings'), 'https://example.com/account?q=ok#settings');
  assert.equal(safeUrl(' HTTPS://EXAMPLE.COM '), 'https://example.com/');
  for (const value of ['', null, 123, 'http://example.com', '//example.com', 'javascript:alert(1)', 'data:text/html,hi', 'https://user:pass@example.com', 'https://@example.com', 'https://user@example.com', 'https://example.com\n.evil.com', 'https://example.com\\@evil.com', 'https://example .com', 'https://']) assert.equal(safeUrl(value), null, String(value));
});

test('brand mapping is offline, exact-domain based and rejects phishing lookalikes', () => {
  assert.equal(getService('https://accounts.google.com/security').id, 'google');
  assert.equal(getService('https://LOGIN.LIVE.COM').id, 'outlook');
  assert.equal(getService('https://pass.proton.me').logo, '/logos/proton.svg');
  assert.equal(getService('https://www.google.com.').id, 'google');
  for (const domain of ['google.com.evil.test', 'evilgoogle.com', 'github-com.example.com', 'gіthub.com', 'paypal.com.evil.invalid', 'microsoft.com.evil.example']) assert.equal(getService(`https://${domain}`).id, 'generic', domain);
  assert.equal(getService('https://attacker.example', 'Google').id, 'generic');
  assert.equal(getService('https://google.com@evil.test').id, 'generic');
  assert.equal(getService('', 'École').initial, 'É');
  assert.equal(getService('', '').name, 'Compte');
  for (const [domain, id] of [['microsoft.com','microsoft'],['github.com','github'],['discord.com','discord'],['steampowered.com','steam'],['spotify.com','spotify'],['netflix.com','netflix'],['amazon.fr','amazon'],['apple.com','apple'],['reddit.com','reddit'],['facebook.com','facebook'],['instagram.com','instagram'],['twitch.tv','twitch'],['linkedin.com','linkedin'],['paypal.com','paypal'],['cloudflare.com','cloudflare']]) {
    const service = getService(`https://${domain}`);
    assert.equal(service.id, id);
    assert.equal(service.logo, `/logos/${id}.svg`);
  }
});

test('audit counts all sections, reuse groups, missing MFA and missing/unsafe URLs without secret leakage', () => {
  const records = [
    make('one', { password: 'SharedPasswordMoreThan16', mfa: true, url: 'https://google.com' }),
    make('two', { section: 'test', password: 'SharedPasswordMoreThan16', url: 'http://bad.example' }),
    make('three', { section: 'real', password: 'short', mfa: true, url: 'https://example.com' }),
    make('four', { section: 'test', password: 'short' }),
    make('healthy', { password: 'Totally-different-strong-secret!', mfa: true, url: 'https://github.com' }),
  ];
  const audit = auditRecords(records);
  assert.equal(audit.total, 5);
  assert.equal(audit.affectedCount, 4);
  assert.equal(audit.issueCount, 10);
  assert.equal(audit.duplicateCount, 4);
  assert.equal(audit.duplicateGroups, 2);
  assert.deepEqual(audit.counts, { duplicate: 4, short: 2, noMfa: 2, missingUrl: 2 });
  assert.deepEqual(audit.issues.find(issue => issue.id === 'four'), { id: 'four', title: 'Compte four', section: 'test', category: 'Jetables', reasons: ['duplicate', 'short', 'noMfa', 'missingUrl'] });
  assert.equal(JSON.stringify(audit).includes('SharedPasswordMoreThan16'), false);
  assert.equal(audit.issues.some(issue => issue.id === 'healthy'), false);
});

test('empty audit and absent passwords have consistent counts', () => {
  assert.deepEqual(auditRecords([]), { total: 0, issueCount: 0, affectedCount: 0, duplicateCount: 0, duplicateGroups: 0, counts: { duplicate: 0, short: 0, noMfa: 0, missingUrl: 0 }, issues: [] });
  const audit = auditRecords([make('a', { password: '' }), make('b', { password: '' })]);
  assert.equal(audit.duplicateCount, 0);
  assert.equal(audit.counts.short, 2);
});
