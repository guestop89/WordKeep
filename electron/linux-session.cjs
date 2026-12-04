'use strict';

const {execFile, spawn} = require('node:child_process');
const {createInterface} = require('node:readline');

// Electron's lock-screen event is available on macOS and Windows. On Linux,
// listen to the current logind session when gdbus and logind are available.
function monitorLinuxLock(lock) {
  const executable = '/usr/bin/gdbus';
  const sessionId = process.env.XDG_SESSION_ID;
  const method = sessionId ? 'GetSession' : 'GetSessionByPID';
  let monitor;
  let stopped = false;
  const lookup = execFile(executable, ['call', '--system', '--dest', 'org.freedesktop.login1',
    '--object-path', '/org/freedesktop/login1', '--method',
    'org.freedesktop.login1.Manager.' + method, sessionId || String(process.pid)],
    {timeout:3000}, (error, output) => {
      if (error || stopped) return;
      const object = output.match(/'(\/org\/freedesktop\/login1\/session\/[A-Za-z0-9_]+)'/);
      if (!object) return;
      monitor = spawn(executable, ['monitor', '--system', '--dest', 'org.freedesktop.login1',
        '--object-path', object[1]], {stdio:['ignore', 'pipe', 'ignore']});
      monitor.on('error', () => {});
      const lines = createInterface({input:monitor.stdout});
      lines.on('line', line => {
        if (line.includes('org.freedesktop.login1.Session.Lock (') ||
            (line.includes('PropertiesChanged') && /'LockedHint':\s*<true>/.test(line))) lock();
      });
    });
  return () => { stopped = true; lookup.kill(); monitor?.kill(); };
}

module.exports = {monitorLinuxLock};
