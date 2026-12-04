import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import {mkdtemp, mkdir, writeFile, readdir, readFile, rm} from 'node:fs/promises';
import desktop from '../electron/desktop.cjs';
import {createVault, seal} from '../dist/crypto.js';

test('rejects native API calls outside the top document of the app window', () => {
  const mainFrame = {url:'wordkeep://app/index.html'};
  const contents = {mainFrame};
  const window = {webContents:contents, isDestroyed:() => false};
  assert.ok(desktop.trustedDocument({sender:contents, senderFrame:mainFrame}, window));
  assert.equal(desktop.trustedDocument({sender:contents, senderFrame:{...mainFrame}}, window), false);
  assert.equal(desktop.trustedDocument({sender:{mainFrame}, senderFrame:mainFrame}, window), false);
  mainFrame.url = 'wordkeep://app/another.html';
  assert.equal(desktop.trustedDocument({sender:contents, senderFrame:mainFrame}, window), false);
});

test('clipboard expiration clears only the last copied value', () => {
  let value = '';
  let expire;
  const clip = {writeText:text => {value = text;}, readText:() => value, clear:() => {value = '';}};
  const secure = desktop.expiringClipboard(clip, {
    schedule(fn, time) { assert.equal(time, 30000); expire = fn; return 1; },
    cancel() {}
  });
  secure.copy('fictional');
  clip.writeText('new unrelated text');
  expire();
  assert.equal(value, 'new unrelated text');
  secure.copy('fictional');
  expire();
  assert.equal(value, '');
});

test('snapshots survive restart, deduplicate, rotate and reject plaintext', async t => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'wk-test-'));
  t.after(() => rm(profile, {recursive:true, force:true}));
  const folder = path.join(profile, 'backup');
  await mkdir(folder);
  const store = desktop.backupStore(profile);
  assert.equal((await store.status()).enabled, false);
  const selected = await store.select(folder);
  const {key, envelope} = await createVault([], 'phrase fictive de test');
  const serialized = JSON.stringify(envelope);
  await Promise.all([store.backup(serialized), store.backup(serialized)]);
  const restarted = desktop.backupStore(profile);
  assert.equal((await readdir(selected.folder)).length, 1);
  assert.ok((await restarted.status()).lastBackupAt);
  await assert.rejects(restarted.backup('{"password":"secret"}'));
  const foreign = path.join(selected.folder, 'ma-note.txt');
  await writeFile(foreign, 'préserver');
  for (let i = 0; i < 8; i++) await restarted.backup(JSON.stringify(await seal([], key, envelope.salt)));
  assert.equal((await readdir(selected.folder)).filter(name => name.endsWith('.json')).length, 7);
  assert.equal(await readFile(foreign, 'utf8'), 'préserver');
});
