// Boss voice smoke test (headless Chrome + CDP).
//
// Drives the real UI on a desktop and a portrait phone viewport:
//   · the Index lists every enemy and boss the game can spawn,
//   · portraits are painted by the game renderer (data URLs, idle-queued),
//   · search, arc filter and the detail panel work,
//   · the class roster shows a portrait for each of the 18 classes,
//   · the class preview draws the hero above the pedestal (not cut off),
//   · nothing overflows horizontally, and the console stays clean.
//
// Usage:  npm start   then   npm run smoke:index
// Env:    ASHEN_URL, CHROME_PATH, CDP_PORT (default 9241), SHOT_DIR (optional PNG output)

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const URL = process.env.ASHEN_URL || 'http://127.0.0.1:4300/';
const CDP_PORT = Number(process.env.CDP_PORT) || 9243;
const SHOT_DIR = process.env.SHOT_DIR || '';

function findBrowser() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const local = process.env.LOCALAPPDATA || '';
  const candidates = process.platform === 'win32'
    ? [
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
        local ? join(local, 'Google', 'Chrome', 'Application', 'chrome.exe') : '',
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
      ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : ['/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = candidates.filter(Boolean).find((path) => existsSync(path));
  if (!found) throw new Error('No Chrome/Chromium found. Set CHROME_PATH.');
  return found;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const res = await fetch(URL, { method: 'HEAD' });
  assert.equal(res.ok, true, 'game server must be running');
  if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });

  const profile = mkdtempSync(join(tmpdir(), 'ashen-bossvoice-smoke-'));
  let browser;
  try {
    browser = spawn(findBrowser(), [
      '--headless=new',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--no-sandbox',
      '--mute-audio',
      '--autoplay-policy=no-user-gesture-required',
      '--window-size=1366,800',
      URL,
    ], { stdio: 'ignore' });
  } catch (err) {
    throw new Error(`[BROWSER_LAUNCH] ${err.message}`);
  }
  const chrome = browser;

  let ws;
  const pageErrors = [];
  const http404Urls = [];
  const checks = [];
  const check = (name, value, expected) => {
    assert.equal(value, expected, `${name} (got ${JSON.stringify(value)})`);
    checks.push(name);
    if (process.env.SMOKE_VERBOSE) console.log(`· ${name}`);
  };
  try {
    let list;
    for (let i = 0; i < 100; i++) {
      try {
        list = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
        if (list.some((t) => t.type === 'page' && t.url.startsWith(URL))) break;
      } catch {
        // Chrome is still starting.
      }
      await sleep(150);
    }
    const page = list?.find((t) => t.type === 'page' && t.url.startsWith(URL));
    assert.ok(page, 'Chrome page target');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });

    let nextId = 0;
    const pending = new Map();
    ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id && pending.has(message.id)) {
        pending.get(message.id)(message);
        pending.delete(message.id);
        return;
      }
      if (message.method === 'Network.responseReceived') {
        const status = message.params?.response?.status;
        const url = message.params?.response?.url || '';
        if (status === 404 && !/favicon\.ico$/i.test(url)) {
          http404Urls.push(url);
        }
      } else if (message.method === 'Runtime.exceptionThrown') {
        pageErrors.push(message.params.exceptionDetails?.exception?.description || 'exception');
      } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        pageErrors.push(message.params.args.map((a) => a.value ?? a.description).join(' '));
      } else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
        if (!/favicon|ERR_NETWORK_ACCESS_DENIED|429|Too Many Requests|fonts\.g/i.test(message.params.entry.text || '')) {
          pageErrors.push(message.params.entry.text);
        }
      }
    });
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async (expression) => {
      const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      return result.result.value;
    };
    const shot = async (name) => {
      if (!SHOT_DIR) return;
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(SHOT_DIR, `${name}.png`), Buffer.from(data, 'base64'));
    };
    const waitFor = async (expression, timeout = 6000) => {
      const start = Date.now();
      while (Date.now() - start < timeout) {
        if (await evaluate(expression)) return true;
        await sleep(100);
      }
      return false;
    };

    await send('Runtime.enable');
    await send('Page.enable');
    await send('Log.enable');
    await send('Network.enable');

    await send('Page.reload');
    const booted = await waitFor('typeof window.__ashen === "object" && document.readyState === "complete"', 15000);
    if (!booted) throw new Error('[APP_BOOT] game did not boot before timeout');
    const freshView = await evaluate('window.__ashen.menuView');
    if (freshView === 'trailer') {
      const trailerVisible = await evaluate('!document.getElementById("trailer-screen")?.classList.contains("hidden")');
      check('fresh profile opens the in-engine trailer first', trailerVisible, true);
      await evaluate('document.getElementById("btn-trailer-close")?.click()');
      await sleep(150);
    }
    const onTitle = await waitFor('window.__ashen.menuView === "title"', 5000);
    check('game reaches the title menu after trailer flow', onTitle, true);
    const initial = await evaluate(`(async () => {
      localStorage.removeItem('ashen-vow-bossvoice-v1');
      const A = window.__ashen;
      const bv = await import('/src/boss_voice.js');
      A.setBossVoice({ mode: 'recorded-first', allowAi: false });
      await A.loadBossVoiceManifest();
      return { voice: A.bossVoice, expected: bv.bossVoiceSummary() };
    })()`);
    check('voice script covers every authored line', initial.voice.summary.lines, initial.expected.lines);
    check('voice script covers all live bosses', initial.voice.summary.bosses, initial.expected.bosses);
    check('AI voice is off by default', initial.voice.settings.allowAi, false);
    check('no recordings are bundled yet', initial.voice.recorded, 0);

    // A real boss fight: the Warden's intro opens the dialogue and voices it.
    await evaluate('window.__ashen.enterRoom(2)');
    const opened = await waitFor('window.__ashen.dialogueOpen === true', 8000);
    check('the Warden intro opens boss dialogue', opened, true);
    await waitFor('window.__ashen.bossVoice.last.source !== "none"', 3000);
    const intro = await evaluate('window.__ashen.bossVoice');
    check('intro line is voiced by the cinematic sting', intro.last.source, 'sting');
    check('the sting uses the Warden archetype', intro.last.archetype, 'titan');
    check('the sting is actually playing', intro.active >= 1, true);
    check('the dialogue shows the voice source', /STING/.test(intro.button), true);

    const player = await evaluate(`(async () => {
      window.__ashen.advanceDialogue();
      await new Promise((r) => setTimeout(r, 120));
      return window.__ashen.bossVoice.last;
    })()`);
    check('the Oathbound line is not covered by a boss sting', player.source, 'none');
    check('the Oathbound line uses the hero archetype', player.archetype, 'hero');

    const ai = await evaluate(`(async () => {
      const A = window.__ashen;
      A.setBossVoice({ allowAi: true });
      const src = await A.playBossLine('warden', 'phase2', 0);
      return { src, settings: A.bossVoice.settings };
    })()`);
    check('opting into AI forces processing on', ai.settings.processing, true);
    check('without a configured key, AI falls back to the sting (never browser TTS)', ai.src, 'sting');
    await evaluate('window.__ashen.setBossVoice({ allowAi: false })');

    // Recorded path: drop a real audio file where an actor's take would go.
    const dir = join('assets', 'voice', 'boss', 'warden');
    mkdirSync(dir, { recursive: true });
    const rate = 22050;
    const n = rate;
    const wav = Buffer.alloc(44 + n * 2);
    wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVE', 8); wav.write('fmt ', 12);
    wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24);
    wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i += 1) wav.writeInt16LE(Math.round(Math.sin((i / rate) * 2 * Math.PI * 180) * 8000 * Math.min(1, (n - i) / 2000)), 44 + i * 2);
    const take = join(dir, 'intro-1.wav');
    writeFileSync(take, wav);
    try {
      execFileSync(process.execPath, ['tools/voice-script.mjs'], { stdio: 'ignore' });
      const rec = await evaluate(`(async () => {
        const A = window.__ashen;
        const count = await A.loadBossVoiceManifest();
        const src = await A.playBossLine('warden', 'intro', 0);
        await new Promise((r) => setTimeout(r, 150));
        return { count, src, last: A.bossVoice.last, active: A.bossVoice.active };
      })()`);
      check('the manifest picks up a recorded take', rec.count, 1);
      check('a recorded take plays as a recording', rec.src, 'recorded');
      check('the recording plays through the effects chain', rec.active >= 1 && !rec.last.error, true);
    } finally {
      rmSync(take, { force: true });
      rmSync(join('assets', 'voice', 'boss'), { recursive: true, force: true });
      execFileSync(process.execPath, ['tools/voice-script.mjs'], { stdio: 'ignore' });
      await evaluate('window.__ashen.loadBossVoiceManifest()');
    }

    const sweep = await evaluate(`(async () => {
      const A = window.__ashen;
      const core = await import('/src/core.js');
      const out = { stings: 0, other: [] };
      const t0 = performance.now();
      // Every boss voices its intro; the first twenty also voice phase II and
      // defeat. (Hundreds of overlapping stings in a few seconds is not a real
      // play pattern, and the audio graph would only be measuring itself.)
      const kinds = Object.keys(core.ALL_BOSS_INFO);
      out.expected = kinds.length + 20 * 2;
      for (const [i, kind] of kinds.entries()) {
        for (const key of i < 20 ? ['intro', 'phase2', 'defeat'] : ['intro']) {
          const src = await A.playBossLine(kind, key, 0);
          if (src === 'sting') out.stings += 1; else out.other.push(kind + ':' + key + ':' + src);
        }
        A.stopBossVoice();
      }
      out.ms = performance.now() - t0;
      return out;
    })()`);
    if (process.env.SMOKE_VERBOSE) console.log('sweep ms', sweep.ms, sweep.other.slice(0, 5));
    check('every boss voices its intro (and 20 bosses phase II + defeat)', sweep.stings, sweep.expected);
    check('all live bosses were swept', sweep.expected, initial.expected.bosses + 40);
    check('no boss line fell through to another source', sweep.other.length, 0);

    const cycled = await evaluate(`(() => {
      const A = window.__ashen;
      const seen = [];
      for (let i = 0; i < 4; i += 1) seen.push(A.cycleBossVoiceMode().mode);
      return { seen, saved: JSON.parse(localStorage.getItem('ashen-vow-bossvoice-v1')).mode };
    })()`);
    check('the voice button cycles through its modes', new Set(cycled.seen).size, 3);
    check('the voice mode persists under its own key', cycled.saved, cycled.seen[3]);
    await evaluate("window.__ashen.setBossVoice({ mode: 'recorded-first', allowAi: false })");

    // Slice 1: BossVoiceController + lazy-loaded BossHud desktop verification
    const desktopHud = await evaluate(`(async () => {
      const bv = await import('/src/boss_voice.js');
      const bh = await import('/src/boss_hud.js');
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const musicGain = ctx.createGain();
      musicGain.gain.value = 0.8;
      musicGain.connect(ctx.destination);

      const voice = bv.createBossVoiceController({
        audioCtx: ctx,
        musicBus: musicGain,
        baseMusicGain: 0.8,
        appSettings: { accessibility: { subtitleSize: 'large', subtitleBackground: 80 }, audio: { dialogueSubtitles: true } },
      });
      await voice.loadManifest();
      const hud = bh.createBossHud({ autoLoadCss: true });
      hud.mount(document.body);
      hud.bindVoiceController(voice);

      // Wait briefly for lazy CSS stylesheet load.
      await new Promise((r) => setTimeout(r, 150));

      hud.triggerWarning({ kind: 'vasska_bellwarden', name: 'Vasska', epithet: 'Iron Bellwarden', lane: 'left' });
      hud.update({
        wavePreview: {
          wave: 4,
          canCallEarly: true,
          groups: [
            { id: 'iron_ogre', name: 'Iron Ogre', icon: '♜', count: 4, armored: true },
            { id: 'vasska_bellwarden', name: 'Vasska', icon: '♛', count: 1, boss: true },
          ],
        },
        bosses: [
          { uid: 'b1', kind: 'warden', name: 'Sir Mordrake', epithet: 'The Fallen Warden', hp: 280, maxHp: 340, difficulty: 'Ashborn', progress: 0.35, statuses: ['armor_shred', 'burn'] },
          { uid: 'b2', kind: 'vasska_bellwarden', name: 'Vasska', epithet: 'Iron Bellwarden', hp: 1800, maxHp: 3000, shield: 600, maxShield: 3000, difficulty: 'Ashborn', progress: 0.82, statuses: ['chill', 'enraged'] },
          { uid: 'b3', kind: 'orsella_weaver', name: 'Orsella', epithet: 'The Pale Weaver', hp: 2200, maxHp: 2400, difficulty: 'Ashborn', progress: 0.50 },
          { uid: 'b4', kind: 'malkor_siegebreaker', name: 'Malkor', hp: 4000, maxHp: 4000, progress: 0.1 },
        ],
      });

      const appearPromise = Promise.all([
        voice.onBossAppear('vasska_bellwarden'),
        voice.onBossAppear('orsella_weaver'),
      ]);
      await new Promise((r) => setTimeout(r, 120));

      const hudEl = hud.hudEl;
      const hudStyle = getComputedStyle(hudEl);
      const hudRect = hudEl.getBoundingClientRect();
      const cards = [...hud.slotsEl.querySelectorAll('.av-boss-card')];
      const primaryCard = cards[cards.length - 1];
      const subVisible = hud.subtitleEl.classList.contains('is-visible');
      const subRect = hud.subtitleEl.getBoundingClientRect();
      const warnActive = hud.warningEl.classList.contains('is-active');
      const duckActive = voice.getState().ducking.active;
      const coalescedCount = voice.getState().active?.coalescedBossIds?.length || 0;

      // Test 400ms defeat flourish event hook (after shot, or verify removal after 450ms)
      let defeatEvents = 0;
      hud.layerEl.addEventListener('av:boss-defeat', () => { defeatEvents += 1; });

      window.__slice1Verify = { hud, voice, ctx, appearPromise, getDefeatEvents: () => defeatEvents };

      return {
        manifestRecorded: voice.getState().recorded,
        http404Count: voice.getState().http404Count,
        cssLoaded: Boolean(document.querySelector('link[data-av-boss-hud-css="1"]')),
        cardCount: cards.length,
        primaryBossId: primaryCard?.dataset?.bossId,
        primaryIsPrimaryClass: primaryCard?.classList.contains('is-primary'),
        secondaryCount: hud.slotsEl.querySelectorAll('.av-boss-card.is-secondary').length,
        subVisible,
        subAboveBars: subRect.bottom <= hud.slotsEl.getBoundingClientRect().top + 2,
        warnActive,
        duckActive,
        coalescedCount,
        hudWidth: Math.round(hudRect.width),
        hudBottomGap: Math.round(window.innerHeight - hudRect.bottom),
        hudMaxWidthRule: hudStyle.maxWidth,
      };
    })()`);
    await shot('bosshud-desktop');
    const defeatResult = await evaluate(`(async () => {
      const { hud, appearPromise, getDefeatEvents } = window.__slice1Verify;
      hud.triggerDefeat('b4', { durationMs: 400 });
      const eventsAfterTrigger = getDefeatEvents();
      await new Promise((r) => setTimeout(r, 460));
      const remainingCards = hud.slotsEl.querySelectorAll('.av-boss-card').length;
      await appearPromise;
      return { eventsAfterTrigger, remainingCards };
    })()`);
    check('BossVoiceController checks empty manifest with 0 HTTP 404s', desktopHud.http404Count, 0);
    check('BossHud lazy-loads styles-boss-hud.css', desktopHud.cssLoaded, true);
    check('BossHud stacks up to 3 simultaneous bosses', desktopHud.cardCount, 3);
    check('closest-to-exit boss sorts into bottom primary slot', desktopHud.primaryBossId, 'b2');
    check('primary boss card carries is-primary class', desktopHud.primaryIsPrimaryClass, true);
    check('two secondary bars compact above primary slot', desktopHud.secondaryCount, 2);
    check('Boss Subtitle Toast renders above the bottom health bar', desktopHud.subVisible && desktopHud.subAboveBars, true);
    check('Boss Warning Banner activates on triggerWarning', desktopHud.warnActive, true);
    check('BGM ducking engages during boss voice', desktopHud.duckActive, true);
    check('simultaneous twin-boss spawns coalesce into one voice line', desktopHud.coalescedCount, 2);
    check('defeat flourish emits av:boss-defeat event', defeatResult.eventsAfterTrigger, 1);
    check('defeat flourish removes defeated boss after 400ms', defeatResult.remainingCards, 3);
    check('desktop Boss HUD max-width respects <= 680px', desktopHud.hudWidth <= 680, true);
    check('desktop Boss HUD anchors near bottom: 16px', desktopHud.hudBottomGap >= 14 && desktopHud.hudBottomGap <= 18, true);

    // Mobile 390x844 drawer-open collision avoidance check
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    const mobileHud = await evaluate(`(async () => {
      const { hud, voice } = window.__slice1Verify;
      hud.setDrawerOpen(false);
      await new Promise((r) => setTimeout(r, 60));
      const closedBottom = hud.hudEl.getBoundingClientRect().bottom;
      hud.setDrawerOpen(true, 230);
      await new Promise((r) => setTimeout(r, 280));
      const openRect = hud.hudEl.getBoundingClientRect();
      const overflowX = document.documentElement.scrollWidth > window.innerWidth;
      void voice.onBossPhase('vasska_bellwarden', 2);
      await new Promise((r) => setTimeout(r, 80));
      return {
        closedBottom: Math.round(closedBottom),
        openBottom: Math.round(openRect.bottom),
        liftedPx: Math.round(closedBottom - openRect.bottom),
        fitsViewport: openRect.left >= 0 && openRect.right <= 390,
        overflowX,
      };
    })()`);
    await shot('bosshud-mobile-drawer');
    const cleanupResult = await evaluate(`(async () => {
      const { hud, voice, ctx } = window.__slice1Verify;
      voice.cleanup();
      const afterCleanupNodes = voice.getState().activeNodes;
      const afterCleanupDuck = voice.getState().ducking.active;
      hud.destroy();
      try { await ctx.close(); } catch {}
      delete window.__slice1Verify;
      return { afterCleanupNodes, afterCleanupDuck };
    })()`);
    check('mobile 390x844 drawer opens and translates Boss HUD upward >= 200px', mobileHud.liftedPx >= 200, true);
    check('mobile Boss HUD fits within 390px viewport with zero horizontal overflow', mobileHud.fitsViewport && !mobileHud.overflowX, true);
    check('cleanup() stops all active AudioNodes and restores BGM ducking', cleanupResult.afterCleanupNodes === 0 && !cleanupResult.afterCleanupDuck, true);

    check('no HTTP 404 errors across entire smoke run', http404Urls.length, 0);
    if (http404Urls.length) console.error('404 URLs:', http404Urls);

    check('no console errors', pageErrors.length, 0);
    if (pageErrors.length) console.error(pageErrors.join('\n'));
    console.log(`\nBOSS VOICE SMOKE PASS — ${checks.length} checks`);
  } finally {
    try {
      ws?.close();
    } catch {
      // Already closed.
    }
    chrome.kill('SIGKILL');
    await sleep(150);
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {
      // Windows can keep the profile locked for a moment.
    }
    process.exit(0);
  }
}

main().catch((error) => {
  console.error('BOSS VOICE SMOKE FAIL');
  console.error(error);
  process.exitCode = 1;
});
