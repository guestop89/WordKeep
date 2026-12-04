import {test} from 'node:test';
import assert from 'node:assert/strict';
import {replaceVault} from '../dist/recovery.js';

function storage(initial, failAt) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: key => values.get(key) ?? null,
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
  }
});
