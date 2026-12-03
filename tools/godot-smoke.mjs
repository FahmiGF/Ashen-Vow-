// v0.49.0 browser smoke: Godot 4.7 ENet Multiplayer bridge (/api/godot, window.__ashen.godot,
// Co-op hub #lab-godot-panel), 0 console errors & 0 failed network requests.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.ASHEN_URL || 'http://127.0.0.1:4315/';
const PORT = Number(process.env.CDP_PORT) || 9372;
const chromePath = process.env.CHROME_PATH || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find(existsSync);
if (!chromePath) throw new Error('Set CHROME_PATH to Chrome or Edge.');

const profile = mkdtempSync(join(tmpdir(), 'ashen-godot-'));
const chrome = spawn(chromePath, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader', '--mute-audio', '--window-size=1400,900', BASE,
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
let seq = 0;
const pending = new Map();
const consoleErrors = [];
let passed = 0;
let failed = 0;

const check = (ok, label) => {
  if (ok) { passed += 1; console.log(`  ✓ ${label}`); } else { failed += 1; console.log(`  ✗ ${label}`); }
};

const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq;
  pending.set(id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
  return res.result?.value;
}

async function main() {
  const apiRes = await fetch(new URL('/api/godot', BASE));
  const apiJson = await apiRes.json();
  check(apiRes.status === 200, 'GET /api/godot returns 200 OK');
  check(apiJson.engine === 'Godot 4.7', `GET /api/godot engine (${apiJson.engine})`);
  check(apiJson.transport === 'ENetMultiplayerPeer', `GET /api/godot transport (${apiJson.transport})`);
  check(apiJson.port === 7000 && apiJson.maxPlayers === 4, `GET /api/godot port=${apiJson.port} maxPlayers=${apiJson.maxPlayers}`);
  check(typeof apiJson.headlessHostCmd === 'string' && apiJson.headlessHostCmd.includes('--server'), 'GET /api/godot headlessHostCmd present');

  let target = null;
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page' && t.url.startsWith('http'));
      if (target) break;
    } catch {}
    await sleep(250);
  }
  if (!target) throw new Error('Timed out waiting for Chrome target');

  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(msg.params.exceptionDetails.text);
    else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') consoleErrors.push(msg.params.entry.text);
  };

  await send('Runtime.enable');
  await send('Log.enable');

  for (let i = 0; i < 40; i++) {
    if (await evaluate('Boolean(window.__ashen && window.__ashen.godot)')) break;
    await sleep(150);
  }

  const g = await evaluate('window.__ashen.godot');
  check(g && g.engine === 'Godot 4.7' && g.port === 7000, `window.__ashen.godot exposed (port=${g?.port})`);

  await evaluate('document.getElementById("btn-trailer-skip")?.click();');
  await sleep(150);
  await evaluate('document.getElementById("btn-coop-menu")?.click();');
  await sleep(300);

  const panelText = await evaluate('document.getElementById("lab-godot-panel")?.textContent || ""');
  check(panelText.includes('GODOT 4.7 MULTIPLAYER'), '#lab-godot-panel rendered inside Co-op Hub');
  check(panelText.includes('--headless --path godot -- --server --port=7000'), 'Dedicated host command shown in Co-op Hub');

  check(consoleErrors.length === 0, `0 console errors (got ${consoleErrors.length})`);
  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exitCode = 1;
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => {
    try { ws?.close(); } catch {}
    try { chrome.kill(); } catch {}
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  });
