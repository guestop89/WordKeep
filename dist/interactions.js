const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const compactNavigation = window.matchMedia('(max-width: 760px)');
const activeEffects = new Map();
const copyTimers = new WeakMap();
let navigationObserver;

function reducedMotion() {
  return motionPreference.matches || document.documentElement.dataset.motion === 'off';
}

function play(element, frames, duration, easing = 'cubic-bezier(.2,.72,.25,1)') {
  if (!element?.isConnected || document.hidden || !document.hasFocus() || reducedMotion()) return;
  activeEffects.get(element)?.cancel();
  const effect = element.animate(frames, { duration, easing });
  activeEffects.set(element, effect);
  const cleanup = () => {
    if (activeEffects.get(element) === effect) activeEffects.delete(element);
  };
  effect.onfinish = cleanup;
  effect.oncancel = cleanup;
}

function stopEffects() {
  for (const effect of activeEffects.values()) effect.cancel();
  activeEffects.clear();
}

export function animateLogin() {
  play(document.querySelector('.sidebar .brand img'), [
    {transform: 'translateY(3px) rotate(-6deg) scale(.93)'},
    {transform: 'translateY(-2px) rotate(4deg) scale(1.055)', offset: .48},
    {transform: 'translateY(0) rotate(-1.5deg) scale(.99)', offset: .78},
    {transform: 'none'},
  ], 390);
  play(document.querySelector('.header-right .status-pill'), [
    {opacity: .68, transform: 'translateY(3px)'},
    {opacity: 1, transform: 'none'},
  ], 230);
}

export function animatePage() {
  const enter = [
    {opacity: .68, transform: 'translateY(7px)'},
    {opacity: 1, transform: 'none'},
  ];
  play(document.querySelector('.page-heading'), enter, 210);
  // render() inserts the new view synchronously after this call.
  queueMicrotask(() => {
    const view = document.getElementById('view');
    if (!view?.offsetWidth) return;
    play(view, enter, 245);
    view.querySelectorAll('.stat-icon').forEach((icon, index) => {
      play(icon, [
        {transform: 'scale(.82) rotate(-8deg)'},
        {transform: 'scale(1.05)', offset: .66},
        {transform: 'none'},
      ], 280 + index * 65);
    });
  });
}

export function animateFavorite(button) {
  play(button?.querySelector('svg'), [
    {transform: 'scale(1)'},
    {transform: 'scale(1.18) rotate(-7deg)', offset: 0.45},
    {transform: 'scale(1)'},
  ], 180);
}

export function copyFeedback(button, success = true) {
  if (!(button instanceof HTMLButtonElement)) return;
  clearTimeout(copyTimers.get(button));
  button.dataset.copyFeedback = success ? 'success' : 'error';
  copyTimers.set(button, setTimeout(() => {
    delete button.dataset.copyFeedback;
    copyTimers.delete(button);
  }, 1400));
}

function positionMarker() {
  const marker = document.getElementById('nav-marker');
  const current = marker?.parentElement.querySelector('[aria-current="page"]');
  if (!current || !current.offsetWidth) return;
  const horizontal = compactNavigation.matches;
  const left = current.offsetLeft + (horizontal ? 8 : 0);
  const top = current.offsetTop + (horizontal ? current.offsetHeight - 3 : 8);
  marker.style.width = horizontal ? (current.offsetWidth - 16) + 'px' : '3px';
  marker.style.height = horizontal ? '3px' : (current.offsetHeight - 16) + 'px';
  marker.style.transform = 'translate(' + left + 'px, ' + top + 'px)';
  if (!marker.classList.contains('ready')) {
    requestAnimationFrame(() => marker.classList.add('ready'));
  }
}

export function updateNav() {
  const nav = document.getElementById('nav');
  if (!nav) return;
  if (!navigationObserver) {
    navigationObserver = new ResizeObserver(positionMarker);
    navigationObserver.observe(nav);
    for (const button of nav.querySelectorAll('button')) navigationObserver.observe(button);
    compactNavigation.addEventListener('change', positionMarker);
  }
  positionMarker();
}


let atmosphereReady = false;

export function initAtmosphere() {
  if (atmosphereReady) return;
  const gate = document.getElementById('gate');
  const emblem = gate?.querySelector('.hero-emblem');
  if (!gate || !emblem) return;
  atmosphereReady = true;

  const root = document.documentElement;
  const leftEar = emblem.querySelector('.fox-ear-left');
  const rightEar = emblem.querySelector('.fox-ear-right');
  const head = emblem.querySelector('.fox-head');
  const shackle = emblem.querySelector('.fox-shackle');
  const keyhole = emblem.querySelector('.fox-keyhole');

  function updateAmbient() {
    const canAnimate = !document.hidden && document.hasFocus() && !reducedMotion();
    root.dataset.ambient = canAnimate && !gate.hidden ? 'active' : 'paused';
    if (!canAnimate) stopEffects();
    else {
      for (const [element, effect] of activeEffects) {
        if (!element.isConnected || (gate.hidden && gate.contains(element)) ||
            (!gate.hidden && !gate.contains(element))) {
          effect.cancel();
          activeEffects.delete(element);
        }
      }
    }
  }

  function listenWithEars(direction) {
    if (root.dataset.ambient !== 'active') return;
    play(leftEar, [
      {transform: 'none'}, {transform: 'rotate(' + (-4 + direction) + 'deg)', offset: .42}, {transform: 'none'},
    ], 310);
    play(rightEar, [
      {transform: 'none'}, {transform: 'rotate(' + (4 + direction) + 'deg)', offset: .52}, {transform: 'none'},
    ], 360);
  }

  // Respond once on entry, without following the cursor or observing typed characters.
  emblem.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || root.dataset.ambient !== 'active') return;
    const rect = emblem.getBoundingClientRect();
    const direction = event.clientX < rect.left + rect.width / 2 ? -1 : 1;
    play(head, [
      {transform: 'none'}, {transform: 'rotate(' + (direction * 3) + 'deg)', offset: .52}, {transform: 'none'},
    ], 410);
    listenWithEars(direction);
  });
  gate.addEventListener('focusin', event => {
    if (event.target.matches('#master, #confirm-master')) listenWithEars(0);
  });

  function reactToPhase() {
    if (root.dataset.ambient !== 'active') return;
    if (gate.dataset.phase === 'working') {
      play(shackle, [
        {transform: 'none'}, {transform: 'translateY(-3px)', offset: .56}, {transform: 'none'},
      ], 280);
      play(keyhole, [{opacity: 1}, {opacity: .65, offset: .5}, {opacity: 1}], 260);
    } else if (gate.dataset.phase === 'error') {
      play(head, [
        {transform: 'none'}, {transform: 'rotate(-2.2deg)', offset: .32},
        {transform: 'rotate(1.8deg)', offset: .64}, {transform: 'none'},
      ], 260);
    }
  }

  new MutationObserver(changes => {
    if (changes.some(change => change.attributeName === 'hidden')) updateAmbient();
    if (changes.some(change => change.attributeName === 'data-phase')) reactToPhase();
  }).observe(gate, {attributes: true, attributeFilter: ['hidden', 'data-phase']});
  new MutationObserver(updateAmbient).observe(root, {attributes: true, attributeFilter: ['data-motion']});
  motionPreference.addEventListener('change', updateAmbient);
  window.addEventListener('blur', () => { root.dataset.ambient = 'paused'; stopEffects(); });
  window.addEventListener('focus', updateAmbient);
  document.addEventListener('visibilitychange', updateAmbient);

  // The dialog is already open and focused when the entry effect runs. Closing is synchronous.
  document.addEventListener('toggle', event => {
    const dialog = event.target;
    if (!(dialog instanceof HTMLDialogElement)) return;
    if (!dialog.open) { activeEffects.get(dialog)?.cancel(); return; }
    play(dialog, [
      {opacity: .84, transform: 'translateY(5px) scale(.995)'},
      {opacity: 1, transform: 'none'},
    ], 155);
  }, true);
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button');
    if (!button || button.disabled || button.matches('.favorite-button')) return;
    const icon = button.querySelector('svg, .nav-icon');
    if (icon) play(icon, [
      {transform: 'scale(.9)'}, {transform: 'scale(1.035)', offset: .62}, {transform: 'none'},
    ], 150);
  }, true);
  updateAmbient();
  welcomeOnce(emblem, gate);
}

// Presentational only. No timer, input capture or dependency on vault state.
function welcomeOnce(emblem, gate) {
  const opening = document.getElementById('opening');
  if (!opening || document.hidden || reducedMotion() || !emblem.offsetWidth) return;
  opening.hidden = false;
  const logo = opening.querySelector('svg');
  const from = logo.getBoundingClientRect();
  const to = emblem.querySelector('svg').getBoundingClientRect();
  const x = to.x + to.width / 2 - from.x - from.width / 2;
  const y = to.y + to.height / 2 - from.y - from.height / 2;
  const scale = Math.min(to.width / from.width, to.height / from.height);
  const easing = 'cubic-bezier(.36,0,.19,1)';
  const flight = logo.animate([
    {opacity: 0, transform: 'translateY(12px) scale(.8)', easing},
    {opacity: 1, transform: 'scale(1.035)', offset: .32, easing},
    {opacity: 1, transform: 'scale(1)', offset: .55, easing},
    {opacity: 1, transform: 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')'},
  ], {duration: 1210, fill:'forwards'});
  const label = opening.querySelector('div').animate([
    {opacity: 0, transform: 'translateY(7px)'},
    {opacity: 1, transform: 'none', offset: .42},
    {opacity: 1, transform: 'none', offset: .74},
    {opacity: 0, transform: 'translateY(-5px)'},
  ], {duration: 840, delay: 105, fill: 'both'});
  const fade = opening.animate([{opacity: 1}, {opacity: 0}], {duration: 270, delay: 1090, fill:'forwards'});
  const listeners = new AbortController();
  const observer = new MutationObserver(finish);
  function finish() {
    listeners.abort();
    observer.disconnect();
    opening.hidden = true;
    for (const effect of [flight, label, fade]) effect.cancel();
  }
  observer.observe(gate, {attributes:true, attributeFilter:['hidden','data-phase']});
  observer.observe(document.documentElement, {attributes:true, attributeFilter:['data-motion']});
  for (const type of ['pointerdown','keydown','wheel','resize','blur','visibilitychange']) {
    window.addEventListener(type, finish, {signal:listeners.signal, capture:true, passive:true});
  }
  motionPreference.addEventListener('change', finish, {signal:listeners.signal});
  fade.onfinish = finish;
}
