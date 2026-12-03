// v0.50.0 browser smoke: Masterplan Convergence, Sandbox drawer lazy-load (#btn-sandbox-menu),
// 3-slot SaveManager (window.__ashen.saveSlots), 16 AI behaviors (window.__ashen.aiBehaviours),
// 995-room Oath Ledger (window.__ashen.oathLedger), Godot /api/godot v0.50.0, 0 console errors.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.ASHEN_URL || 'http://127.0.0.1:4315/';
const PORT = Number(process.env.CDP_PORT) || 9378;
const chromePath = process.env.CHROME_PATH || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find(existsSync);
if (!chromePath) throw new Error('Set CHROME_PATH to Chrome or Edge.');

const profile = mkdtempSync(join(tmpdir(), 'ashen-masterplan-'));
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
  check(apiRes.status === 200 && apiJson.version === '0.50.0', `GET /api/godot v${apiJson.version}`);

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
    if (await evaluate('Boolean(window.__ashen && window.__ashen.saveSlots && window.__ashen.oathLedger)')) break;
    await sleep(150);
  }

  const slots = await evaluate('window.__ashen.saveSlots');
  check(slots && Array.isArray(slots.slots) && slots.slots.length === 3, `Unified 3-slot SaveManager live (active=${slots?.activeSlot})`);

  const aiList = await evaluate('window.__ashen.aiBehaviours');
  check(Array.isArray(aiList) && aiList.length === 16, `16 AI archetypes exposed (got ${aiList?.length})`);

  const ledger = await evaluate('window.__ashen.oathLedger');
  check(ledger && ledger.totalCampaignRooms === 995, `Oath Ledger tracks all ${ledger?.totalCampaignRooms} rooms`);

  await evaluate('document.getElementById("btn-trailer-skip")?.click();');
  await sleep(150);
  await evaluate('document.getElementById("btn-sandbox-menu")?.click();');
  await sleep(400);

  const hasSandbox = await evaluate('Boolean(document.getElementById("sandbox-root"))');
  check(hasSandbox, 'Sandbox Mode drawer lazy-loaded & mounted via #btn-sandbox-menu');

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
