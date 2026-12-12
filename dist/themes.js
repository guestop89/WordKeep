import {scene} from './scenes.js';
import {landscape} from './landscapes.js';

const themes = new Map([
  ['ember', 'Dunes cuivrées'],
  ['rose', 'Rose sakura'],
  ['graphite', 'Graphite'],
  ['ocean', 'Bleu abyssal'],
  ['pine', 'Forêt de jade'],
  ['astral', 'Nébuleuse'],
  ['aurora', 'Aurore polaire'],
  ['kyoto', 'Kyoto vermeil'],
  ['neon', 'Minuit néon'],
]);

function illustration(id) {
  return ['ember', 'graphite', 'ocean', 'aurora', 'kyoto', 'neon'].includes(id) ? landscape(id) : scene(id);
}

export function applyTheme(value) {
  const id = themes.has(value) ? value : 'ember';
  const root = document.documentElement;
  if (root.dataset.theme === id) return;
  root.dataset.theme = id;
  for (const layer of document.querySelectorAll('.scenery')) {
    layer.replaceChildren(illustration(id));
  }
  for (const option of document.querySelectorAll('.theme-picker button')) {
    option.setAttribute('aria-pressed', String(option.dataset.theme === id));
  }
  document.querySelector('#theme-open').title = 'Changer de style · ' + themes.get(id);
}

function span(cls, text) {
  const element = document.createElement('span');
  element.className = cls;
  if (text) element.textContent = text;
  return element;
}

export function themePicker(select) {
  const picker = document.createElement('div');
  picker.className = 'theme-picker';
  picker.setAttribute('role','group');
  picker.setAttribute('aria-label','Style de WordKeep');
  for (const [id,name] of themes) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.theme = id;
    button.setAttribute('aria-pressed',String(document.documentElement.dataset.theme === id));
    const picture = span('sample');
    picture.setAttribute('aria-hidden','true');
    const preview = illustration(id);
    preview.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    picture.append(preview,span('chosen','✓'));
    const dots = span('swatches');
    dots.append(span(''),span(''),span(''));
    button.append(picture,span('theme-name',name),dots);
    button.onclick = () => select(id);
    picker.append(button);
  }
  return picker;
}

export function setupStyleDialog(select, replay) {
  const dialog = document.getElementById('theme-dialog');
  document.getElementById('theme-open').onclick = () => {
    if (!dialog.querySelector('.theme-picker')) {
      dialog.querySelector('.theme-actions').before(themePicker(select));
    }
    dialog.showModal();
    dialog.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  };
  document.getElementById('theme-replay').onclick = () => {
    dialog.close();
    replay();
  };
  document.getElementById('theme-done').onclick = () => dialog.close();
  document.getElementById('theme-close').onclick = () => dialog.close();
}
