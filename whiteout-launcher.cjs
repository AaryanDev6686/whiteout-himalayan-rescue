// Start the local game server once, then open the game in Chrome.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = __dirname;
const url = 'http://127.0.0.1:5173/';
const logDir = path.join(root, '.launcher');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function probe() {
  return new Promise(resolve => {
    const req = http.get(url, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { if (body.length < 16384) body += chunk; });
      res.on('end', () => resolve(res.statusCode === 200 && body.includes('WHITEOUT') ? 'ready' : 'busy'));
      res.on('error', () => resolve('busy'));
    });
    req.setTimeout(1800, () => req.destroy());
    req.on('error', err => resolve(err.code === 'ECONNREFUSED' ? 'free' : 'busy'));
  });
}

function detached(executable, args, options = {}) {
  const child = spawn(executable, args, { detached: true, windowsHide: true, stdio: 'ignore', ...options });
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('spawn', () => { child.unref(); resolve(); });
  });
}

async function main() {
  let status = await probe();
  if (status === 'busy') throw new Error('Port 5173 is in use by another application. Close it and try again.');
  if (status === 'free') {
    fs.mkdirSync(logDir, { recursive: true });
    const log = fs.openSync(path.join(logDir, 'server.log'), 'a');
    try {
      await detached(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'),
        '--host', '127.0.0.1', '--port', '5173', '--strictPort'], { cwd: root, stdio: ['ignore', log, log] });
    } finally { fs.closeSync(log); }
    for (let i = 0; i < 60 && status !== 'ready'; i++) {
      await sleep(500);
      status = await probe();
    }
    if (status !== 'ready') throw new Error('Server did not start. See .launcher\\server.log.');
  }
  if (process.argv.includes('--verify')) { console.log('WHITEOUT server is ready.'); return; }
  const chrome = [
    path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe')
  ].find(p => fs.existsSync(p));
  if (chrome) await detached(chrome, [url]);
  else await detached('explorer.exe', [url]);
}

main().catch(error => { console.error('WHITEOUT:', error.message); process.exitCode = 1; });
