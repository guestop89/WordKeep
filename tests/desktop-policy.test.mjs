import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {assetPath,allowedExternal,allowedPermission,CSP}=createRequire(import.meta.url)('../electron/policy.cjs');
test('custom protocol serves only bundled assets',()=>{
 assert.equal(assetPath('wordkeep://app/index.html'),'index.html');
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
 for(const directive of ["connect-src 'none'","frame-ancestors 'none'","form-action 'none'","object-src 'none'"])assert.ok(CSP.includes(directive));
});

test('clipboard permission grants writes only from local main document',()=>{
 assert.equal(allowedPermission('clipboard-sanitized-write','wordkeep://app/index.html',true),true);
 for(const [p,u,f] of [['clipboard-read','wordkeep://app/index.html',true],['clipboard-sanitized-write','https://app/',true],['clipboard-sanitized-write','wordkeep://evil/',true],['clipboard-sanitized-write','wordkeep://app/index.html',false],['media','wordkeep://app/',true]]) assert.equal(allowedPermission(p,u,f),false);
});
