import {unlockVault, validateEnvelope} from './crypto.js';
import {normalizeRecords} from './accounts.js';

// Keep the previous encrypted vault before replacing the current one. A failed
// write leaves the active vault intact and a usable recovery copy available.
export function replaceVault(storage, slot, serialized, expected) {
  if (storage.getItem(slot) !== expected) throw Error('Le coffre a changé. Recommencez la vérification.');
  const previousSlot = slot + '.previous';
  const previous = storage.getItem(previousSlot);
  if (expected) storage.setItem(previousSlot, expected);
  try {
    storage.setItem(slot, serialized);
  } catch (error) {
    // Restore the prior recovery copy if a quota failure interrupted the swap.
    // Avoid rolling back over writes made by another window.
    if (expected && storage.getItem(slot) === expected && storage.getItem(previousSlot) === expected) {
      if (previous === null) storage.removeItem(previousSlot);
      else storage.setItem(previousSlot, previous);
    }
    throw error;
  }
}

export function openRestore(serialized, deps) {
  let candidate;
  try { candidate = validateEnvelope(JSON.parse(serialized)); }
  catch { deps.notify('Sauvegarde illisible.'); return; }
  const dialog = document.createElement('dialog');
  const form = document.createElement('form');
  const title = document.createElement('h2');
  title.textContent = 'Vérifier une sauvegarde';
  const label = document.createElement('label');
  label.textContent = 'Phrase secrète de cette sauvegarde';
  const input = document.createElement('input');
  input.type = 'password'; input.autocomplete = 'current-password';
  input.required = true; input.maxLength = 1024;
  label.append(input);
  const status = document.createElement('p'); status.setAttribute('role', 'status');
  const submit = document.createElement('button'); submit.className = 'primary';
  submit.textContent = 'Ouvrir pour vérifier';
  const cancel = document.createElement('button'); cancel.type = 'button';
  cancel.textContent = 'Annuler'; cancel.onclick = () => dialog.close();
  form.append(title, label, status, submit, cancel); dialog.append(form);
  document.body.append(dialog);
  let result = null;
  let pending = false;
  const token = deps.getEpoch();
  const original = localStorage.getItem(deps.slot);
  dialog.addEventListener('close', () => { input.value = ''; result = null; dialog.remove(); }, {once:true});
  form.onsubmit = async event => {
    event.preventDefault();
    if (pending) return;
    pending = true; submit.disabled = true;
    try {
      if (!result) {
        const verification = unlockVault(candidate, input.value);
        input.value = '';
        input.disabled = true;
        const inspected = await verification;
        if (!dialog.open || token !== deps.getEpoch() || document.hidden) return;
        inspected.records = normalizeRecords(inspected.records);
        result = inspected; input.value = ''; input.required = false; label.hidden = true;
        const active = result.records.filter(record => !record.deletedAt);
        const dates = active.map(record => record.updatedAt).filter(value => Number.isFinite(Date.parse(value))).sort();
        status.textContent = active.length + ' compte(s), ' + (result.records.length - active.length) + ' dans la corbeille.' +
          (dates.length ? ' Dernière modification de compte le ' + new Date(dates.at(-1)).toLocaleString('fr') + '.' : '') +
          ' Le remplacement conserve le coffre actuel comme copie de récupération.';
        submit.textContent = 'Remplacer mon coffre';
        return;
      }
      if (!dialog.open || token !== deps.getEpoch() || document.hidden) throw Error('Session expirée. Recommencez.');
      // Persist only the validated envelope, without duplicate JSON fields or padding.
      replaceVault(localStorage, deps.slot, JSON.stringify(candidate), original);
      const restored = result;
      dialog.close();
      deps.restored(restored, candidate);
    } catch (error) {
      status.textContent = error.message || 'Impossible de restaurer cette sauvegarde.';
      input.value = '';
    } finally { pending = false; submit.disabled = false; input.disabled = false; }
  };
  dialog.showModal(); input.focus();
}
