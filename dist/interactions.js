import {favoriteFlight, copyPulse, initVaultEffects} from './vaultfx.js';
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
  return effect;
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
  const scenery = document.querySelector('main > .scenery');
  if (scenery && !reducedMotion()) {
    scenery.classList.remove('pan-in');
    // Restart the short scene on page changes only, never on a list re-render.
    void scenery.offsetWidth;
    scenery.classList.add('pan-in');
  }
  const enter = [
    {opacity: .68, transform: 'translateY(7px)'},
    {opacity: 1, transform: 'none'},
  ];
  play(document.querySelector('.page-heading'), enter, 210);
  const horizontal = compactNavigation.matches;
  play(document.getElementById('nav-marker'), [
    {scale: '1 1'},
    {scale: horizontal ? '1.28 1' : '1 1.45', offset: .36},
    {scale: '1 1'},
  ], 320, 'ease-in-out');
  play(document.querySelector('#nav .active .nav-icon path'), [
    {strokeDasharray: '100', strokeDashoffset: '100'},
    {strokeDasharray: '100', strokeDashoffset: '0'},
  ], 420);
  // render() inserts the new view synchronously after this call.
  queueMicrotask(() => {
    const view = document.getElementById('view');
    if (!view?.offsetWidth) return;
    play(view, enter, 245);
    for (const [i, card] of view.querySelectorAll('.stat-card').entries()) {
      play(card, [
        {opacity:.62, transform:'translateY(12px) scale(.97)'},
        {opacity:1, transform:'translateY(-2px)',offset:.74},
        {opacity:1, transform:'none'}
      ], 330 + 65 * i, 'ease-in-out');
    }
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
  const added = button?.getAttribute('aria-pressed') === 'true';
  if (added && !reducedMotion()) favoriteFlight(button);
  play(button?.querySelector('svg'), [
    {transform: 'scale(1)'},
    {transform: added ? 'scale(1.32) rotate(-15deg)' : 'scale(.76) rotate(9deg)', offset: .33},
    {transform: added ? 'scale(.96) rotate(4deg)' : 'scale(1.04)', offset: .7},
    {transform: 'scale(1)'},
  ], 350, 'ease-in-out');
  play(document.querySelector('.cards .stat-card:nth-child(2) strong'), [
    {opacity: .6, transform: added ? 'translateY(4px)' : 'translateY(-4px)'},
    {opacity: 1, transform: 'none'},
  ], 250);
}

export function copyFeedback(button, success = true) {
  if (!(button instanceof HTMLButtonElement)) return;
  clearTimeout(copyTimers.get(button));
  button.dataset.copyFeedback = success ? 'success' : 'error';
  if (success && !reducedMotion()) copyPulse(button);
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
  initVaultEffects();

  const root = document.documentElement;
  const leftEar = emblem.querySelector('.fox-ear-left');
  const rightEar = emblem.querySelector('.fox-ear-right');
  const head = emblem.querySelector('.fox-head');
  const shackle = emblem.querySelector('.fox-shackle');
  const keyhole = emblem.querySelector('.fox-keyhole');

  function updateAmbient() {
    const canAnimate = !document.hidden && document.hasFocus() && !reducedMotion();
    if (reducedMotion()) {
      emblem.removeAttribute('tabindex');
      emblem.setAttribute('role','img');
      emblem.setAttribute('aria-label','Renard WordKeep');
    } else {
      emblem.tabIndex = 0;
      emblem.setAttribute('role','button');
      emblem.setAttribute('aria-label','Jouer avec le renard');
    }
    root.dataset.ambient = canAnimate && !gate.hidden ? 'active' : 'paused';
    if (root.dataset.ambient === 'paused') {
      settleHead();
      bursts.get(emblem.querySelector('svg'))?.();
    }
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
      {transform: 'none'}, {transform: 'rotate(' + (-7 + direction) + 'deg)', offset: .37},
      {transform: 'rotate(1.5deg)', offset: .74}, {transform: 'none'},
    ], 420, 'ease-in-out');
    play(rightEar, [
      {transform: 'none'}, {transform: 'rotate(' + (7 + direction) + 'deg)', offset: .47},
      {transform: 'rotate(-1.5deg)', offset: .79}, {transform: 'none'},
    ], 490, 'ease-in-out');
  }

  // Only react inside the illustration. Independent translate and rotate leave
  // the breathing loop and the short nod free to run without visible resets.
  let tiltFrame = 0;
  function settleHead() {
    cancelAnimationFrame(tiltFrame);
    tiltFrame = 0;
    head.style.removeProperty('translate');
    head.style.removeProperty('rotate');
  }
  function tilt({clientX, clientY, pointerType}) {
    if (pointerType === 'touch' || root.dataset.ambient !== 'active') return;
    cancelAnimationFrame(tiltFrame);
    tiltFrame = requestAnimationFrame(() => {
      tiltFrame = 0;
      const rect = emblem.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (clientX - rect.left) / rect.width * 2 - 1;
      const y = (clientY - rect.top) / rect.height * 2 - 1;
      if (Math.abs(x) > 1 || Math.abs(y) > 1) return settleHead();
      head.style.translate = (x * 4).toFixed(1) + 'px ' + (y * 3).toFixed(1) + 'px';
      head.style.rotate = (x * 5).toFixed(1) + 'deg';
    });
  }
  emblem.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || root.dataset.ambient !== 'active') return;
    const rect = emblem.getBoundingClientRect();
    const direction = event.clientX < rect.left + rect.width / 2 ? -1 : 1;
    tilt(event);
    listenWithEars(direction);
  });
  emblem.addEventListener('pointermove', tilt, {passive: true});
  emblem.addEventListener('pointerleave', settleHead);
  emblem.addEventListener('pointercancel', settleHead);
  let trick = 0;
  function greet() {
    if (root.dataset.ambient !== 'active' || gate.dataset.phase === 'working') return;
    const mode = trick++ % 3;
    const jumps = [
      'translateY(-11px) rotate(9deg)',
      'translateY(-12px) rotate(-18deg) scale(1.05)',
      'translateY(-14px) rotate(285deg) scale(.9)',
    ];
    const spin = mode === 2 ? 360 : 0;
    play(head, [
      {transform:'none'},
      {transform:'translateY(5px) rotate(-5deg) scale(1.08,.87)',offset:.18},
      {transform:jumps[mode],offset:.55},
      {transform:'translateY(3px) rotate('+(spin+3)+'deg) scale(1.04,.93)',offset:.79},
      {transform:'rotate('+spin+'deg)'},
    ], mode === 2 ? 880 : 700, 'ease-in-out');
    play(emblem.querySelector('.fox-tail'), [
      {opacity:0,transform:'rotate(-60deg) scale(.12)'},
      {opacity:1,transform:'rotate(12deg) scale(1.05)',offset:.26},
      {opacity:1,transform:'rotate(-9deg)',offset:.43},
      {opacity:1,transform:'rotate(8deg)',offset:.56},
      {opacity:1,transform:'rotate(-4deg)',offset:.74},
      {opacity:0,transform:'rotate(-59deg) scale(.15)'}
    ], 1520, 'ease-in-out');
    play(keyhole, [
      {opacity:1}, {opacity:0,transform:'scale(.1)',offset:.14},
      {opacity:0,transform:'scale(.1)',offset:.86}, {opacity:1,transform:'scale(1)'}
    ], 1560, 'linear');
    play(emblem.querySelector('.fox-smile'), [
      {opacity:0,transform:'scale(.35)',offset:.09},
      {opacity:1,transform:'scale(1.13)',offset:.24},
      {opacity:1,transform:'none',offset:.36},
      {opacity:1,transform:'none',offset:.83},
      {opacity:0,transform:'scale(.35)',offset:.95}
    ], 1560, 'linear');
    play(emblem.querySelector('.dial-light'), [
      {rotate:'0deg'}, {rotate:'360deg'}
    ], 1050);
    listenWithEars(0);
    burst(emblem.querySelector('svg'), ['heart','star','paw'][mode]);
  }
  emblem.addEventListener('click', greet);
  emblem.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) greet();
  });
  gate.addEventListener('focusin', event => {
    if (event.target.matches('#master, #confirm-master')) listenWithEars(0);
  });

  function reactToPhase() {
    if (root.dataset.ambient !== 'active') return;
    if (gate.dataset.phase === 'working') {
      bursts.get(emblem.querySelector('svg'))?.();
      for (const part of [head, keyhole, emblem.querySelector('.fox-smile'), emblem.querySelector('.fox-tail')]) {
        activeEffects.get(part)?.cancel();
      }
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
  window.addEventListener('blur', () => { root.dataset.ambient = 'paused'; settleHead(); bursts.get(emblem.querySelector('svg'))?.(); stopEffects(); });
  window.addEventListener('focus', updateAmbient);
  document.addEventListener('visibilitychange', updateAmbient);

  // The dialog is already open and focused when the entry effect runs. Closing is synchronous.
  document.addEventListener('toggle', event => {
    const dialog = event.target;
    if (!(dialog instanceof HTMLDialogElement)) return;
    if (!dialog.open) { activeEffects.get(dialog)?.cancel(); return; }
    play(dialog, [
      {opacity: .7, transform: 'translateY(9px) scale(.98)'},
      {opacity: 1, transform: 'none'},
    ], 205);
  }, true);
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button');
    if (!button || button.disabled || button.matches('.favorite-button') || button.closest('.theme-picker')) return;
    if (button.matches('.filter-chip') && !reducedMotion()) {
      // The click handler replaces the chip nodes, so animate their successors.
      const focus = button.matches('.focus-toggle');
      requestAnimationFrame(() => {
        if (!gate.hidden) return;
        const selected = document.querySelector(focus ? '.focus-toggle' : '.filter-chip.active:not(.focus-toggle)');
        play(selected, [
          {transform: 'scale(.95)'}, {transform: 'scale(1.025)', offset: .54}, {transform: 'none'},
        ], 240);
        const target = focus ? document.querySelector('#view > .panel') : selected?.parentElement.nextElementSibling;
        play(target, [{opacity: .8, transform: 'translateY(4px)'}, {opacity: 1, transform: 'none'}], 180);
      });
    }
    const icon = button.querySelector('svg, .nav-icon');
    if (icon) play(icon, [
      {transform: 'scale(.9)'}, {transform: 'scale(1.035)', offset: .62}, {transform: 'none'},
    ], 150);
  }, true);
  updateAmbient();
  welcomeOnce(emblem, gate);
}

// One bounded SVG burst per host. Never sample pixels or copy the vault DOM.
const bursts = new WeakMap();
function burst(svg, symbol, delay = 0) {
  bursts.get(svg)?.();
  const layer = document.createElementNS(svg.namespaceURI, 'g');
  layer.classList.add('fox-burst');
  layer.setAttribute('aria-hidden','true');
  svg.append(layer);
  const effects = [];
  function remove() {
    if (bursts.get(svg) !== remove) return;
    bursts.delete(svg);
    for (const effect of effects) effect.cancel();
    layer.remove();
  }
  bursts.set(svg,remove);
  const intro = symbol === 'glint';
  const count = intro ? 30 : 16;
  for (let i=0; i<count; i++) {
    const spark = document.createElementNS(svg.namespaceURI,'use');
    const small = i%2 === 1;
    spark.setAttribute('href', '#'+ (small ? 'glint' : symbol));
    spark.setAttribute('fill', [symbol === 'heart' ? '#ffa0ba' : 'var(--orange)', '#fff6cf','var(--mint)','var(--iris)'][i%4]);
    layer.append(spark);
    const angle = 2*Math.PI*i/count + .15;
    const radius = (intro ? 158 : 97) + (i*37)%57;
    const x = Math.cos(angle)*radius, y = Math.sin(angle)*radius*(intro ? .91 : .61);
    const frame = (t,size) => {
      const px = 180+x*t+Math.sin(t*Math.PI)*y*.19;
      const py = 114+y*t-32*Math.sin(t*Math.PI);
      const turn = (small ? 170 : 38)*(t-.44)*(i%3 ? 1 : -1);
      return 'translate('+px+'px,'+py+'px) rotate('+turn+'deg) scale('+size+')';
    };
    effects.push(spark.animate([
      {transform:frame(.24,0),opacity:0},
      {transform:frame(.7,small ? .67 : 1.04),opacity:1,offset:.36},
      {transform:frame(.92,small ? .49 : .9),opacity:.92,offset:.69},
      {transform:frame(1.1,.16),opacity:0}
    ], {duration:740+(i%5)*55,delay:delay+(i%4)*32,fill:'both',easing:'ease-out'}));
  }
  Promise.allSettled(effects.map(effect=>effect.finished)).then(remove);
  return remove;
}

export function replayWelcome() {
  const gate = document.getElementById('gate');
  if (gate.hidden || !document.getElementById('opening').hidden) return;
  welcomeOnce(gate.querySelector('.hero-emblem'), gate);
}

// Presentational only. No timer, input capture or dependency on vault state.
function welcomeOnce(emblem, gate) {
  const opening = document.getElementById('opening');
  if (!opening || document.hidden || reducedMotion() || !emblem.offsetWidth) return;
  opening.hidden = false;
  const logo = opening.querySelector(':scope > svg');
  const from = logo.getBoundingClientRect();
  const to = emblem.querySelector('svg').getBoundingClientRect();
  const x = to.x + to.width / 2 - from.x - from.width / 2;
  const y = to.y + to.height / 2 - from.y - from.height / 2;
  const scale = Math.min(to.width / from.width, to.height / from.height);
  const sparks = burst(logo,'glint',310);
  // A single eased arc avoids a velocity break at the midpoint.
  const path = Array.from({length:25}, (_,i) => {
    const t = i / 24;
    const bend = 4*t*(1-t);
    const size = 1 + (scale-1)*t - bend*.12;
    return {transform:'translate('+(x*t)+'px,'+(y*t-bend*48)+'px) rotate('+(-8*bend)+'deg) scale('+size+')'};
  });
  const flight = logo.animate(path, {
    duration:670, delay:1030, fill:'both', easing:'cubic-bezier(.48,0,.16,1)'
  });
  const label = opening.querySelector(':scope > div').animate([
    {opacity:1, transform:'none'}, {opacity:0, transform:'translateY(-12px) scale(.96)'}
  ], {duration:230, delay:1070, fill:'forwards'});
  const fade = opening.animate([{opacity:1}, {opacity:0}], {duration:300, delay:1490, fill:'forwards'});
  const listeners = new AbortController();
  const observer = new MutationObserver(finish);
  function finish() {
    listeners.abort();
    observer.disconnect();
    opening.hidden = true;
    sparks();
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
