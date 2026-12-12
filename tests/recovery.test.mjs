import {test} from 'node:test';
import assert from 'node:assert/strict';
import {replaceVault} from '../dist/recovery.js';

function storage(initial, failAt) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: key => values.get(key) ?? null,
    removeItem: key => values.delete(key),
    setItem(key, value) {
      if (key === failAt) throw new Error('QuotaExceeded');
      values.set(key, value);
    },
  };
}

test('replacement preserves the previous encrypted vault and rejects a stale preview', () => {
  const store = storage({vault:'encrypted original'});
  replaceVault(store, 'vault', 'encrypted replacement', 'encrypted original');
  assert.equal(store.getItem('vault.previous'), 'encrypted original');
  assert.equal(store.getItem('vault'), 'encrypted replacement');
  assert.throws(() => replaceVault(store, 'vault', 'stale candidate', 'encrypted original'));
  assert.equal(store.getItem('vault'), 'encrypted replacement');
});

test('a failed recovery-copy write prevents replacement; a failed replacement retains original', () => {
  for (const failAt of ['vault.previous', 'vault']) {
    const store = storage({vault:'encrypted original'}, failAt);
    assert.throws(() => replaceVault(store, 'vault', 'encrypted replacement', 'encrypted original'));
    assert.equal(store.getItem('vault'), 'encrypted original');
    assert.equal(store.getItem('vault.previous'), null);
  }
});

test('quota failure rolls back the recovery slot without losing the previous encrypted copy', () => {
  const store = storage({vault:'current', 'vault.previous':'older'}, 'vault');
  assert.throws(() => replaceVault(store, 'vault', 'replacement', 'current'), /QuotaExceeded/);
  assert.equal(store.getItem('vault'), 'current');
  assert.equal(store.getItem('vault.previous'), 'older');
});
