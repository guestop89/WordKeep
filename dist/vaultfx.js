// Short-lived decoration only. Never copy or inspect any account content.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const running = new Set();
const root = document.documentElement;
let ready = false;
let launchPoint = null;

function cancelAll() {
  launchPoint = null;
  for (const effect of running) effect.cancel();
}

export function initVaultEffects() {
  if (ready) return;
  ready = true;
  const app = document.getElementById('app');
  function sync() {
    const enabled = !app.hidden && !document.hidden && document.hasFocus() &&
      !reduced.matches && root.dataset.motion !== 'off';
    root.toggleAttribute('data-vault-motion', enabled);
    if (!enabled) cancelAll();
  }
  const observer = new MutationObserver(sync);
  observer.observe(app, {attributes:true, attributeFilter:['hidden']});
  observer.observe(root, {attributes:true, attributeFilter:['data-motion']});
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('focus', sync);
  window.addEventListener('blur', () => {
    root.removeAttribute('data-vault-motion');
    cancelAll();
  });
  // A flight is in viewport coordinates. Don't fly to a stale destination.
  // Adding the first favorite inserts a quick-access strip above its row.
  // Remember just the starting geometry until the encrypted save completes.
  document.addEventListener('click', event => {
    const source = event.target.closest?.('#view .favorite-button[aria-pressed="false"]');
    launchPoint = source ? center(source) : null;
  }, true);
  window.addEventListener('resize', cancelAll);
  window.addEventListener('scroll', cancelAll, {capture:true, passive:true});
  document.addEventListener('toggle', e => {
    if (e.target instanceof HTMLDialogElement) cancelAll();
  }, true);
  sync();
}

function center(element) {
  if (!element?.isConnected || !root.hasAttribute('data-vault-motion')) return null;
  const rect = element.getBoundingClientRect();
  const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
  if (!rect.width || !rect.height || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null;
  return {x,y};
}

function node(parent, className) {
  const part = document.createElement('span');
  part.className = className;
  part.setAttribute('aria-hidden', 'true');
  parent.append(part);
  return part;
}

// Keep at most two effects alive during rapid interactions.
function layer(parent) {
  if (running.size >= 2) running.values().next().value.cancel();
  const host = node(parent, 'vault-fx');
  const animations = [];
  const group = {
    host,
    animate(target, frames, duration, delay = 0, easing = 'linear') {
      animations.push(target.animate(frames, {duration,delay,easing,fill:'both'}));
    },
    cancel() {
      if (!running.delete(group)) return;
      host.remove();
      for (const animation of animations) animation.cancel();
    },
    finish() {
      Promise.allSettled(animations.map(a => a.finished)).then(group.cancel);
    },
  };
  running.add(group);
  return group;
}

function burst(group, point, delay) {
  const origin = node(group.host, 'vault-spark-origin');
  if (point) origin.style.transform = 'translate(' + point.x + 'px,' + point.y + 'px)';
  group.animate(node(origin,'vault-ring'), [
    {opacity:0,transform:'scale(.42)'},
    {opacity:.85,offset:.12},
    {opacity:0,transform:'scale(1.7)'},
  ], 420, delay, 'ease-out');
  for (let i=0; i<8; i++) {
    const angle = (i + .4) * Math.PI / 4;
    const distance = i%2 ? 26 : 38;
    const offset = r => 'translate(' + Math.cos(angle)*r + 'px,' + Math.sin(angle)*r + 'px)';
    group.animate(node(origin,'vault-spark'), [
      {opacity:0,transform:offset(9)+' scale(.25)'},
      {opacity:1,transform:offset(20)+' scale(1)',offset:.33},
      {opacity:0,transform:offset(distance)+' rotate(75deg) scale(.25)'},
    ], 410, delay + i%3*26, 'ease-out');
  }
}

function localBurst(button) {
  const group = layer(button);
  burst(group,null,0);
  group.finish();
}

export function copyPulse(button) {
  if (center(button)) localBurst(button);
}

export function favoriteFlight(button) {
  const start = launchPoint || center(button);
  launchPoint = null;
  if (button?.getAttribute('aria-pressed') !== 'true' || !button.isConnected) return;
  if (!start) return;
  const destination = document.querySelector('#view .stat-card:nth-child(2)');
  const end = center(destination?.querySelector('.stat-icon')) || center(destination?.querySelector('strong'));
  if (!end || button.closest('dialog')) return localBurst(button);

  const group = layer(document.getElementById('app'));
  const dx = end.x - start.x, dy = end.y - start.y;
  const arc = Math.min(115, Math.abs(dy)*.38, innerWidth - start.x - 12);
  const duration = Math.min(620,380 + Math.hypot(dx,dy)*.34);
  // Sample a quadratic arc once. The browser handles interpolation and timing.
  const path = Array.from({length:25}, (_,i) => {
    const t = i/24, bend = 4*t*(1-t);
    const x = start.x + t*dx + bend*arc;
    const y = start.y + t*dy - bend*arc*.44;
    return 'translate(' + x + 'px,' + y + 'px)';
  });
  for (let i=7; i>=0; i--) {
    const part = node(group.host, i ? 'vault-tail' : 'vault-star');
    group.animate(part, path.map((position,j) => ({
      transform:position + ' rotate(' + (j*15) + 'deg) scale(' + (1 - i*.092) + ')',
      opacity:Math.min(1,j/2,(24-j)/3)*(1-i*.1),
    })),duration,i*14,'cubic-bezier(.36,.1,.22,1)');
  }
  burst(group,end,duration-65);
  group.finish();
}
