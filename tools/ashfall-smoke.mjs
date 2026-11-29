// v0.46.0 browser smoke: Sovereign Store MTX Crowns, "Requirements not found" lock
// before boss/stage clear, Paid Class & Paid Consumable purchase after boss clear,
// Arc V Ashfall Accord faction choice (931, 940, 950), 390x844 mobile, 0 errors.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.ASHEN_URL || 'http://127.0.0.1:4300/';
const PORT = Number(process.env.CDP_PORT) || 9360;
const chromePath = process.env.CHROME_PATH || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find(existsSync);
if (!chromePath) throw new Error('Set CHROME_PATH to Chrome or Edge.');

const profile = mkdtempSync(join(tmpdir(), 'ashen-ashfall-'));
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
    if (msg.id && pending.has(msg.id)) {
      const fn = pending.get(msg.id);
      pending.delete(msg.id);
      fn(msg);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text || 'exceptionThrown');
    } else if (msg.method === 'Log.entryAdded' && msg.params.entry?.level === 'error') {
      consoleErrors.push(msg.params.entry.text);
    }
  };

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Page.bringToFront');
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });

  for (let i = 0; i < 40; i++) {
    if (await evaluate(`!!window.__ashen && typeof window.__ashen.ashfallStart === 'function' && typeof window.__ashen.storeBuy === 'function'`)) break;
    await sleep(250);
  }

  await evaluate(`if (window.__ashen?.menuView === 'trailer') window.__ashen.closeTrailer?.();`);
  await sleep(200);

  // Open Sovereign Store & verify Requirements not found
  await evaluate(`window.__ashen.showStoreScreen();`);
  await sleep(200);
  const storeTextBefore = await evaluate(`document.getElementById('store-classes')?.textContent || ''`);
  check(/Requirements not found/.test(storeTextBefore) && /PAID/.test(storeTextBefore), 'Store displays PAID badges and Requirements not found before unlock');

  const blockedBuy = await evaluate(`window.__ashen.storeBuy('sovereign_seraph')`);
  check(blockedBuy.ok === false && blockedBuy.reason === 'Requirements not found', 'Store purchase rejects Paid class when boss/stage requirement missing');

  // Top up Crowns via MTX bundle, satisfy Warden + Stage 3, then buy Paid class + consumable
  await evaluate(`(() => {
    window.__ashen.storeTopUp('pack_vault');
    window.__ashen.progress.bossDefeated = { warden: true };
    window.__ashen.progress.cleared = [true, true, true, true];
  })()`);
  const classBuy = await evaluate(`window.__ashen.storeBuy('sovereign_seraph')`);
  const consBuy = await evaluate(`window.__ashen.storeBuy('elixir_sovereign')`);
  check(classBuy.ok && consBuy.ok, 'MTX Top-Up + Boss/Stage clear unlocks Paid class & consumable');

  // Arc V Faction Choice + Room 940 Boss Swap + Room 950 The Treaty-Breaker
  await evaluate(`window.__ashen.ashfallSetFaction('fallen'); window.__ashen.ashfallStart(940);`);
  await sleep(200);
  const bossFallen = await evaluate(`document.getElementById('boss-name')?.textContent || ''`);
  check(/Ser Varga/i.test(bossFallen), `Fallen faction fights Ser Varga at room 940 (${bossFallen})`);

  await evaluate(`window.__ashen.ashfallStart(950);`);
  await sleep(200);
  const finalBoss = await evaluate(`document.getElementById('boss-name')?.textContent || ''`);
  check(/Treaty-Breaker/i.test(finalBoss), `room 950 spawns The Treaty-Breaker (${finalBoss})`);

  // Mobile check
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(180);
  const noOverflow = await evaluate(`document.documentElement.scrollWidth - window.innerWidth <= 0`);
  check(noOverflow, '390x844 mobile viewport has zero horizontal overflow');

  check(consoleErrors.length === 0, `zero console errors (got ${consoleErrors.length})`);
  if (consoleErrors.length) console.error(consoleErrors);

  console.log(`\n${passed}/${passed + failed} ashfall & store smoke checks passed.`);
  if (failed > 0) process.exitCode = 1;
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => {
    try { ws?.close(); } catch {}
    try { chrome.kill(); } catch {}
    try { rmSync(profile, { recursive: true, force: true }); } catch {}
  });
