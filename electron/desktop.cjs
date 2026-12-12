'use strict';

const {createHash, randomUUID} = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

const DOCUMENT = 'wordkeep://app/index.html';
const digest = text => createHash('sha256').update(text).digest('hex');

function trustedDocument(event, window) {
  if (!window || window.isDestroyed()) return false;
  const contents = window.webContents;
  return event.sender === contents && event.senderFrame === contents.mainFrame &&
    contents.mainFrame.url === DOCUMENT;
}

function expiringClipboard(clipboard, {schedule = setTimeout, cancel = clearTimeout} = {}) {
  let timer;
  let fingerprint;
  function expire() {
    cancel(timer);
    const previous = fingerprint;
    fingerprint = undefined;
    if (!previous) return;
    try {
      if (digest(clipboard.readText()) === previous) clipboard.clear();
    } catch {
      // A temporarily unavailable system clipboard must not crash the app.
      fingerprint = previous;
      timer = schedule(expire, 1000);
      timer?.unref?.();
    }
  }
  function copy(text) {
    if (typeof text !== 'string' || !text.length || text.length > 20000)
      throw new Error('Texte à copier invalide.');
    clipboard.writeText(text);
    cancel(timer);
    fingerprint = digest(text);
    timer = schedule(expire, 30000);
  }
  return {copy, expire};
}

function backupStore(userData) {
  const settings = path.join(userData, 'wordkeep-backup.json');
  let queue = Promise.resolve();
  function serial(task) {
    const next = queue.then(task);
    queue = next.catch(() => {});
    return next;
  }
  async function config() {
    try {
      const current = JSON.parse(await fs.readFile(settings, 'utf8'));
      if (!path.isAbsolute(current.folder) || !/^WordKeep-[a-f0-9-]{36}$/.test(current.directory))
        throw new Error('Configuration de sauvegarde invalide.');
      return current;
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  }
  async function storeConfig(current) {
    const staging = settings + '.' + randomUUID() + '.tmp';
    try {
      await fs.writeFile(staging, JSON.stringify(current), {flag:'wx', mode:0o600});
      await fs.rename(staging, settings);
    } finally { await fs.rm(staging, {force:true}); }
  }
  const status = current => ({
    enabled: Boolean(current),
    folder: current ? path.join(current.folder, current.directory) : null,
    lastBackupAt: current?.lastBackupAt || null
  });
  return {
    status: () => serial(async () => status(await config())),
    select: folder => serial(async () => {
      const current = await config();
      if (current?.folder === folder) return status(current);
      const next = {folder, directory:'WordKeep-' + randomUUID()};
      await fs.mkdir(path.join(folder, next.directory), {mode:0o700});
      await storeConfig(next);
      return status(next);
    }),
    backup: serialized => serial(async () => {
      const current = await config();
      if (!current) return status(null);
      if (typeof serialized !== 'string' || serialized.length > 8 * 1024 * 1024)
        throw new Error('Sauvegarde trop volumineuse.');
      const {validateEnvelope} = await import('../dist/crypto.js');
      // Serialize the validated envelope again to exclude trailing or extra data.
      const content = JSON.stringify(validateEnvelope(JSON.parse(serialized)));
      const folder = path.join(current.folder, current.directory);
      const directory = await fs.lstat(folder);
      if (!directory.isDirectory()) throw new Error('Dossier de sauvegarde invalide.');
      const fingerprint = digest(content);
      const snapshots = (await fs.readdir(folder)).filter(name =>
        /^coffre-[0-9]{13}-[0-9a-f]{64}\.json$/.test(name)).sort();
      const last = snapshots.at(-1);
      const lastTimestamp = Number(last?.slice(7, 20) || 0);
      let sequence = lastTimestamp;
      // A filename alone cannot attest that the latest snapshot survived a disk error.
      let intact = false;
      if (last?.endsWith('-' + fingerprint + '.json')) {
        const file = path.join(folder, last);
        const info = await fs.lstat(file);
        intact = info.isFile() && info.size === Buffer.byteLength(content) &&
          digest(await fs.readFile(file)) === fingerprint;
      }
      if (!intact) {
        sequence = Math.max(Date.now(), lastTimestamp + 1);
        const name = 'coffre-' + sequence + '-' + fingerprint + '.json';
        const staging = path.join(folder, '.' + randomUUID() + '.tmp');
        try {
          await fs.writeFile(staging, content, {flag:'wx', mode:0o600, flush:true});
          await fs.rename(staging, path.join(folder, name));
          snapshots.push(name);
        } finally { await fs.rm(staging, {force:true}); }
      }
      // A retry also finishes rotation and metadata updates if a previous
      // attempt was interrupted just after the atomic rename.
      for (const old of snapshots.slice(0, Math.max(0, snapshots.length - 7)))
        await fs.unlink(path.join(folder, old));
      const lastBackupAt = new Date(sequence).toISOString();
      if (current.lastBackupAt !== lastBackupAt) {
        current.lastBackupAt = lastBackupAt;
        await storeConfig(current);
      }
      return status(current);
    })
  };
}

module.exports = {backupStore, trustedDocument, expiringClipboard};
