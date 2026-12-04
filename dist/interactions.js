const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const compactNavigation = window.matchMedia('(max-width: 760px)');
const activeEffects = new Map();
const copyTimers = new WeakMap();
let navigationObserver;

function reducedMotion() {
  return motionPreference.matches || document.documentElement.dataset.motion === 'off';
}

function play(element, frames, duration) {
  if (!element || reducedMotion()) return;
  activeEffects.get(element)?.cancel();
  const effect = element.animate(frames, {duration, easing: 'ease-out'});
  activeEffects.set(element, effect);
  const cleanup = () => {
    if (activeEffects.get(element) === effect) activeEffects.delete(element);
  };
  effect.onfinish = cleanup;
  effect.oncancel = cleanup;
}

function stopReducedEffects() {
  if (reducedMotion()) {
    for (const effect of activeEffects.values()) effect.cancel();
  }
}
motionPreference.addEventListener('change', stopReducedEffects);
new MutationObserver(stopReducedEffects).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['data-motion'],
});

export function animateLogin() {
  play(document.querySelector('.sidebar .brand img'), [
    {transform: 'rotate(0)'},
    {transform: 'rotate(-8deg) translateY(-2px)', offset: 0.4},
    {transform: 'rotate(3deg)', offset: 0.78},
    {transform: 'rotate(0)'},
  ], 260);
}

export function animatePage() {
  play(document.getElementById('view'), [
    {opacity: 0.65, transform: 'translateY(4px)'},
    {opacity: 1, transform: 'translateY(0)'},
  ], 150);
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
