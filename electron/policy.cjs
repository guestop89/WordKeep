'use strict';
const ASSETS = new Set(['index.html', 'app.js', 'accounts.js', 'vault-tools.js', 'csv.js', 'interactions.js', 'recovery.js', 'crypto.js', 'style.css', 'ambience.css', 'hero.css', 'themes.css', 'show.css', 'living.css', 'vaultfx.css', 'vaultfx.js', 'themes.js', 'scenes.js', 'landscapes.js', 'logo.svg']);
const LOGOS = new Set(['google','microsoft','outlook','proton','github','discord','steam','spotify','netflix','amazon','apple','reddit','facebook','instagram','twitch','linkedin','paypal','cloudflare']);
const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; frame-ancestors 'none'";
function assetPath(value) {
  try {
    const u = new URL(value);
    if (u.protocol !== 'wordkeep:' || u.hostname !== 'app' || u.username || u.password || u.port || u.search) return null;
    const name = u.pathname === '/' ? 'index.html' : u.pathname.slice(1);
    if (ASSETS.has(name)) return name;
    const match = /^logos\/([a-z]+)\.svg$/.exec(name);
    return match && LOGOS.has(match[1]) ? name : null;
  } catch { return null; }
}
function allowedExternal(value) {
  try {
    if (typeof value !== 'string' || value.length > 2048 || /[\u0000-\u0020\u007f]/.test(value)) return false;
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && Boolean(u.hostname);
  } catch { return false; }
}
// The only application clipboard action goes through the timed native bridge.
function denyWebPermissions(session) {
  session.setPermissionCheckHandler(() => false);
  session.setPermissionRequestHandler((_contents, _permission, respond) => respond(false));
  session.setDevicePermissionHandler(() => false);
}
module.exports = {allowedExternal, assetPath, denyWebPermissions, CSP};
