import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_BOSS_INFO } from '../src/core.js';
import {
  VOICE_ARCHETYPES,
  BOSS_VOICE_ROOT,
  archetypeForBoss,
  bossVoiceScript,
  bossVoiceLine,
  bossVoiceSummary,
  sanitizeVoiceManifest,
  sanitizeBossVoiceSettings,
  defaultBossVoiceSettings,
  resolveBossVoiceSource,
  voiceLineId,
  BOSS_VOICE_DUCK_DB,
  BOSS_VOICE_DUCK_GAIN,
  BOSS_VOICE_DUCK_ATTACK_MS,
  BOSS_VOICE_DUCK_RELEASE_MS,
  resolveBossBark,
  createBossVoiceController,
} from '../src/boss_voice.js';

test('every boss line in the game is in the voice script, once, with a stable id and file', () => {
  let expected = 0;
  for (const info of Object.values(ALL_BOSS_INFO)) {
    for (const lines of Object.values(info.dialogue || {})) expected += lines.length;
  }
  const rows = bossVoiceScript();
  assert.equal(rows.length, expected);
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  assert.equal(new Set(rows.map((r) => r.file)).size, rows.length);
  const summary = bossVoiceSummary();
  assert.equal(summary.bosses, Object.keys(ALL_BOSS_INFO).length, 'all bosses are voiced');
  for (const r of rows) {
    assert.ok(r.text.length > 0, r.id);
    assert.ok(VOICE_ARCHETYPES[r.archetype], r.id);
    assert.ok(r.file.startsWith(`${BOSS_VOICE_ROOT}/${r.kind}/${r.key}-`), r.id);
  }
});

test('every boss speaks at its intro, every phase it has, and its defeat', () => {
  for (const [kind, info] of Object.entries(ALL_BOSS_INFO)) {
    const keys = new Set(bossVoiceScript().filter((r) => r.kind === kind).map((r) => r.key));
    assert.ok(keys.has('intro'), `${kind} intro`);
    assert.ok(keys.has('defeat'), `${kind} defeat`);
    const phases = Math.max(2, Number(info.maxPhases) || 2);
    for (let p = 2; p <= phases; p += 1) {
      if (info.dialogue?.[`phase${p}`]) assert.ok(keys.has(`phase${p}`), `${kind} phase${p}`);
    }
  }
});

test('archetypes: named bosses keep their voice, the player is the hero, every archetype is well-formed', () => {
  assert.equal(archetypeForBoss('warden'), 'titan');
  assert.equal(archetypeForBoss('wyrm'), 'wyrm');
  assert.equal(archetypeForBoss('choir'), 'choir');
  assert.equal(archetypeForBoss('tidebound'), 'drowned');
  assert.equal(bossVoiceLine('warden', 'intro', 1).archetype, 'hero', 'The Oathbound line uses the hero voice');
  assert.equal(bossVoiceLine('warden', 'intro', 0).archetype, 'titan');
  for (const [id, a] of Object.entries(VOICE_ARCHETYPES)) {
    assert.ok(a.pitch > 0.5 && a.pitch < 1.5, id);
    assert.ok(a.reverb > 0 && a.wet >= 0 && a.wet <= 1, id);
    assert.ok(a.direction.length > 20, `${id} has direction for the actor`);
    if (id !== 'hero') assert.ok(a.sting && a.sting.base > 20 && a.sting.voices >= 2, `${id} sting`);
  }
});

test('manifest sanitizer keeps only known lines and safe paths', () => {
  const m = sanitizeVoiceManifest({
    files: ['warden.intro.1', 'warden.intro.1', 'nope.intro.1', 42],
    paths: { 'warden.intro.1': `${BOSS_VOICE_ROOT}/warden/intro-1.ogg`, 'nope.intro.1': 'x.mp3' },
  });
  assert.deepEqual(m.files, ['warden.intro.1']);
  assert.equal(m.paths['warden.intro.1'], `${BOSS_VOICE_ROOT}/warden/intro-1.ogg`);
  assert.deepEqual(sanitizeVoiceManifest({ files: ['warden.intro.1'], paths: { 'warden.intro.1': '../../etc/passwd.mp3' } }).paths, {});
  assert.deepEqual(sanitizeVoiceManifest({ files: ['warden.intro.1'], paths: { 'warden.intro.1': 'https://evil/x.mp3' } }).paths, {});
  assert.deepEqual(sanitizeVoiceManifest(null).files, []);
});

test('settings default to no AI voice, and AI is always processed', () => {
  const d = defaultBossVoiceSettings();
  assert.equal(d.allowAi, false);
  assert.equal(d.mode, 'recorded-first');
  assert.deepEqual(sanitizeBossVoiceSettings({ mode: 'weird', allowAi: 'yes' }), d);
  assert.equal(sanitizeBossVoiceSettings({ allowAi: true, processing: false }).processing, true);
});

test('source resolution: recording, then opted-in AI, then sting; never plain TTS', () => {
  const recorded = new Set([voiceLineId('warden', 'intro', 0)]);
  const base = { kind: 'warden', key: 'intro', index: 0, recorded, aiConfigured: true, online: true };
  assert.equal(resolveBossVoiceSource({ ...base, settings: null }), 'recorded');
  assert.equal(resolveBossVoiceSource({ ...base, index: 2, settings: null }), 'sting', 'no recording, AI not allowed');
  assert.equal(resolveBossVoiceSource({ ...base, index: 2, settings: { allowAi: true } }), 'ai');
  assert.equal(resolveBossVoiceSource({ ...base, index: 2, aiConfigured: false, settings: { allowAi: true } }), 'sting');
  assert.equal(resolveBossVoiceSource({ ...base, settings: { mode: 'stings-only' } }), 'sting');
  assert.equal(resolveBossVoiceSource({ ...base, settings: { mode: 'off' } }), 'none');
  assert.equal(resolveBossVoiceSource({ ...base, voiceEnabled: false, settings: null }), 'none');
  assert.equal(resolveBossVoiceSource({ ...base, text: 'kata lain', settings: null }), 'sting', 'overridden words skip the recording');
  for (const r of ['recorded', 'ai', 'sting', 'none']) assert.notEqual(r, 'browser');
});

function createFakeAudioEnv() {
  const createdNodes = [];
  const ramps = [];
  const musicGain = {
    value: 0.8,
    cancelScheduledValues: () => {},
    setValueAtTime: (val, t) => { musicGain.value = val; ramps.push({ op: 'set', val, t }); },
    linearRampToValueAtTime: (val, t) => { musicGain.value = val; ramps.push({ op: 'ramp', val, t }); },
  };
  const makeNode = (kind) => {
    const node = {
      kind,
      stopped: false,
      disconnected: false,
      frequency: { value: 0, setValueAtTime: () => {} },
      gain: { value: 1, setValueAtTime: () => {}, linearRampToValueAtTime: () => {} },
      connect: () => node,
      start: () => {},
      stop: () => { node.stopped = true; },
      disconnect: () => { node.disconnected = true; },
    };
    createdNodes.push(node);
    return node;
  };
  const ctx = {
    currentTime: 10,
    destination: { kind: 'destination' },
    createOscillator: () => makeNode('osc'),
    createGain: () => makeNode('gain'),
  };
  return { ctx, musicBus: { gain: musicGain }, musicGain, createdNodes, ramps };
}

test('zero-404 manifest check prevents requesting unmanifested audio files and falls back to sting + bark', async () => {
  const fetchedUrls = [];
  const subtitles = [];
  const fakeFetch = async (url) => {
    fetchedUrls.push(url);
    if (String(url).includes('manifest.json')) {
      return { ok: true, json: async () => ({ version: 1, files: [], paths: {} }) };
    }
    return { ok: false, status: 404 };
  };
  const env = createFakeAudioEnv();
  const controller = createBossVoiceController({
    fetch: fakeFetch,
    audioCtx: env.ctx,
    musicBus: env.musicBus,
    baseMusicGain: 0.8,
    onSubtitle: (s) => subtitles.push(s),
  });

  const result = await controller.onBossAppear('vasska_bellwarden');
  assert.equal(result.source, 'sting');
  assert.equal(result.played, true);
  assert.equal(controller.http404Count, 0);
  assert.deepEqual(fetchedUrls, ['assets/voice/manifest.json'], 'only manifest was fetched, zero audio 404s');
  assert.ok(subtitles.some((s) => s && s.speaker === 'Vasska' && s.text.length > 0));
  controller.cleanup();
});

test('BGM ducking applies -6 dB with 250ms attack / 500ms release envelope and stops AudioNodes on cleanup', async () => {
  const env = createFakeAudioEnv();
  const controller = createBossVoiceController({
    manifest: { version: 1, files: [], paths: {} },
    audioCtx: env.ctx,
    musicBus: env.musicBus,
    baseMusicGain: 1.0,
  });

  assert.equal(BOSS_VOICE_DUCK_DB, -6);
  assert.equal(BOSS_VOICE_DUCK_ATTACK_MS, 250);
  assert.equal(BOSS_VOICE_DUCK_RELEASE_MS, 500);
  assert.ok(Math.abs(BOSS_VOICE_DUCK_GAIN - 0.501187) < 0.001);

  const playPromise = controller.onBossPhase('warden', 2);
  await new Promise((r) => setTimeout(r, 25));

  assert.equal(controller.getState().ducking.active, true);
  assert.equal(controller.getState().ducking.db, -6);
  const attackRamp = env.ramps.find((r) => r.op === 'ramp');
  assert.ok(attackRamp, 'scheduled attack ramp');
  assert.ok(Math.abs(attackRamp.val - BOSS_VOICE_DUCK_GAIN) < 0.001);
  assert.equal(attackRamp.t, 10.25, '250 ms attack from currentTime=10');
  assert.ok(env.createdNodes.length >= 2);

  controller.cleanup();
  await playPromise;

  assert.equal(controller.getState().ducking.active, false);
  const releaseRamp = env.ramps[env.ramps.length - 1];
  assert.equal(releaseRamp.op, 'ramp');
  assert.equal(releaseRamp.val, 1.0);
  assert.equal(releaseRamp.t, 10.5, '500 ms release from currentTime=10');
  assert.ok(env.createdNodes.every((n) => n.stopped || n.kind !== 'osc'), 'all oscillator nodes stopped');
  assert.ok(env.createdNodes.every((n) => n.disconnected), 'all AudioNodes disconnected');
});

test('single-channel queue coalesces simultaneous twin-boss spawns and prevents overlapping playback', async () => {
  let concurrent = 0;
  let maxConcurrent = 0;
  const started = [];
  const fakeFx = {
    active: new Set(),
    sting(archetype, key) {
      concurrent += 1;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      started.push({ archetype, key });
      const handle = {
        sources: [],
        ended: new Promise((resolve) => setTimeout(() => {
          concurrent -= 1;
          fakeFx.active.delete(handle);
          resolve();
        }, 40)),
        stop() {
          fakeFx.active.delete(handle);
        },
      };
      fakeFx.active.add(handle);
      return handle;
    },
    stopAll() {
      for (const h of fakeFx.active) h.stop();
      fakeFx.active.clear();
    },
  };

  const subtitles = [];
  const controller = createBossVoiceController({
    manifest: { version: 1, files: [], paths: {} },
    voiceFx: fakeFx,
    coalesceMs: 300,
    onSubtitle: (s) => { if (s) subtitles.push(s); },
  });

  // Twin bosses spawn simultaneously.
  const [a, b] = await Promise.all([
    controller.onBossAppear('hollow_choir', { bossInfo: { name: 'Hollow Cantor A' } }),
    controller.onBossAppear('rift_sovereign', { bossInfo: { name: 'Hollow Cantor B' } }),
  ]);
  assert.equal(started.length, 1, 'simultaneous twin-boss spawns coalesce into 1 voice event');
  assert.deepEqual(a.coalescedBossIds, ['hollow_choir', 'rift_sovereign']);
  assert.equal(a, b);
  assert.ok(subtitles.some((s) => s.speaker.includes('Hollow Cantor A & Hollow Cantor B')));

  // Sequential queue: appear -> defeat must not overlap.
  const p1 = controller.onBossAppear('warden');
  const p2 = controller.onBossDefeat('warden');
  const p3 = controller.onBossLeak('warden');
  await Promise.all([p1, p2, p3]);
  assert.equal(maxConcurrent, 1, 'single-channel queue never overlaps voices');
  assert.equal(resolveBossBark('warden', 'leak').key, 'leak');
});

test('cleanup() unblocks non-resolving VoiceFX stop() handles so immediate re-entry plays without stranding', async () => {
  let stingCalls = 0;
  const fakeFx = {
    active: new Set(),
    sting() {
      stingCalls += 1;
      const callIdx = stingCalls;
      // First call simulates VoiceFX.sting(): stop() does NOT resolve ended.
      const handle = {
        sources: [],
        ended: callIdx === 1
          ? new Promise(() => {})
          : new Promise((resolve) => setTimeout(resolve, 25)),
        stop() {
          fakeFx.active.delete(handle);
        },
      };
      fakeFx.active.add(handle);
      return handle;
    },
    stopAll() {
      for (const h of fakeFx.active) h.stop();
      fakeFx.active.clear();
    },
  };

  const controller = createBossVoiceController({
    manifest: { version: 1, files: [], paths: {} },
    voiceFx: fakeFx,
  });

  const first = controller.onBossAppear('warden');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(stingCalls, 1);

  // Mode exit cleanup mid-playback, followed immediately by re-entering a mode.
  controller.cleanup();
  const second = controller.onBossAppear('wyrm');

  const [res1, res2] = await Promise.race([
    Promise.all([first, second]),
    new Promise((_, reject) => setTimeout(() => reject(new Error('re-entry line stranded after cleanup')), 400)),
  ]);
  assert.equal(res1.cancelled, true);
  assert.equal(res2.played, true);
  assert.equal(res2.bossId, 'wyrm');
  assert.equal(stingCalls, 2);
});
