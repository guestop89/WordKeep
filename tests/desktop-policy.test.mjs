import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {assetPath,allowedExternal,denyWebPermissions,CSP}=createRequire(import.meta.url)('../electron/policy.cjs');
test('custom protocol serves only bundled assets',()=>{
 assert.equal(assetPath('wordkeep://app/index.html'),'index.html');
 for (const asset of ['themes.js','themes.css','living.css','vaultfx.css','vaultfx.js','show.css','scenes.js','landscapes.js']) assert.equal(assetPath('wordkeep://app/' + asset), asset);
 for(const value of ['https://app/index.html','wordkeep://evil/app.js','wordkeep://app/../package.json','wordkeep://app/%2e%2e/package.json','wordkeep://app/package.json','wordkeep://user@app/app.js','wordkeep://app/app.js?secret=x'])assert.equal(assetPath(value),null);
});
test('external opening rejects local and executable URLs, validates explicit destinations',()=>{
 for(const value of ['file:///etc/passwd','javascript:alert(1)','http://example.com','https://user:pass@example.com/.well-known/change-password','https://example.com:8443/','https://example.com\n.bad/'])assert.equal(allowedExternal(value),false);
 assert.equal(allowedExternal('https://github.com/guestop89'),true);
 assert.equal(allowedExternal('https://accounts.example.com/login?next=%2Finbox'),true);
 assert.equal(assetPath('wordkeep://app/logos/google.svg'),'logos/google.svg');
 assert.equal(assetPath('wordkeep://app/logos/unknown.svg'),null);
 assert.equal(assetPath('wordkeep://app/logos/../../package.json'),null);
 assert.equal(allowedExternal('https://mail.example/.well-known/change-password'),true);
});
test('CSP blocks outbound connections, forms and framing',()=>{
 for(const directive of ["worker-src 'none'","connect-src 'none'","frame-ancestors 'none'","form-action 'none'","object-src 'none'"])assert.ok(CSP.includes(directive));
});

test('web permissions are denied even for the local top document', () => {
 const callbacks = {};
 denyWebPermissions({
  setPermissionCheckHandler(fn) { callbacks.check = fn; },
  setPermissionRequestHandler(fn) { callbacks.request = fn; },
  setDevicePermissionHandler(fn) { callbacks.device = fn; }
 });
 const url = 'wordkeep://app/index.html';
 for (const permission of ['clipboard-read','clipboard-sanitized-write','media','notifications','usb']) {
  assert.equal(callbacks.check({}, permission, url, {isMainFrame:true}), false);
  let result;
  callbacks.request({}, permission, value => { result = value; }, {requestingUrl:url, isMainFrame:true});
  assert.equal(result, false);
 }
 assert.equal(callbacks.device({origin:url, deviceType:'usb'}), false);
});
