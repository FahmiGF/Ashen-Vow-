import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_HUD_MAX_SLOTS,
  BOSS_HUD_DRAIN_MS,
  BOSS_HUD_DEFEAT_MS,
  BOSS_HUD_WARNING_MS,
  BOSS_HUD_DEFAULT_PIPS,
  normalizeBossStatuses,
  normalizeBossHudEntry,
  sortBossesForHud,
  BossDrainTracker,
  computeWarningBannerState,
  normalizeWavePreview,
  BossHud,
  createBossHud,
} from '../src/boss_hud.js';
import { createBossVoiceController } from '../src/boss_voice.js';

function createMockElement(tag) {
  const listeners = new Map();
  const attrs = new Map();
  const children = [];
  const classes = new Set();
  const styleProps = new Map();
  let inner = '';
  let text = '';

  const el = {
    tagName: tag.toUpperCase(),
    children,
    dataset: {},
    style: {
      setProperty: (k, v) => styleProps.set(k, String(v)),
      getPropertyValue: (k) => styleProps.get(k) || '',
    },
    classList: {
      add: (...names) => names.forEach((n) => classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      toggle: (name, force) => {
        const next = force !== undefined ? Boolean(force) : !classes.has(name);
        if (next) classes.add(name);
        else classes.delete(name);
        return next;
      },
      contains: (name) => classes.has(name),
    },
    set className(val) {
      classes.clear();
      String(val || '').split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    },
    get className() {
      return [...classes].join(' ');
    },
    set innerHTML(val) {
      inner = String(val || '');
    },
    get innerHTML() {
      return inner;
    },
    set textContent(val) {
      text = String(val ?? '');
    },
    get textContent() {
      return text;
    },
    get isConnected() {
      return true;
    },
    get offsetWidth() {
      return 100;
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    appendChild: (child) => {
      const idx = children.indexOf(child);
      if (idx >= 0) children.splice(idx, 1);
      children.push(child);
      child.parentNode = el;
      return child;
    },
    remove: () => {
      if (el.parentNode) {
        const idx = el.parentNode.children.indexOf(el);
        if (idx >= 0) el.parentNode.children.splice(idx, 1);
      }
    },
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent: (ev) => {
      for (const fn of listeners.get(ev.type) || []) fn(ev);
      return true;
    },
    querySelector: (selector) => el.querySelectorAll(selector)[0] || null,
    querySelectorAll: (selector) => {
      if (!selector.startsWith('.')) return [];
      const cls = selector.slice(1);
      const out = [];
      const walk = (node) => {
        for (const c of node.children || []) {
          if (c.classList?.contains(cls)) out.push(c);
          walk(c);
        }
      };
      walk(el);
      return out;
    },
  };
  return el;
}

function withMockDom(fn) {
  const prevDoc = globalThis.document;
  const prevCustomEvent = globalThis.CustomEvent;
  const body = createMockElement('body');
  const head = createMockElement('head');
  globalThis.CustomEvent = class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
      this.bubbles = Boolean(init.bubbles);
    }
  };
  globalThis.document = {
    head,
    body,
    createElement: (tag) => createMockElement(tag),
    querySelectorAll: () => [],
  };
  try {
    return fn({ body, head });
  } finally {
    globalThis.document = prevDoc;
    globalThis.CustomEvent = prevCustomEvent;
  }
}

test('boss_hud constants and status normalization cover core combat debuffs', () => {
  assert.equal(BOSS_HUD_MAX_SLOTS, 3);
  assert.equal(BOSS_HUD_DRAIN_MS, 350);
  assert.equal(BOSS_HUD_DEFEAT_MS, 400);
  assert.equal(BOSS_HUD_WARNING_MS, 1200);
  assert.deepEqual(BOSS_HUD_DEFAULT_PIPS, [66, 33]);

  const statuses = normalizeBossStatuses({
    shredTimer: 3.2,
    burnTimer: 2.0,
    slowTimer: 1.5,
    enraged: true,
  });
  assert.deepEqual(statuses.map((s) => s.id), ['armor_shred', 'burn', 'chill', 'enraged']);
  assert.equal(statuses[0].label, 'Armor Shred');
});

test('normalizeBossHudEntry populates header anatomy, shield %, pips, and numeric readout', () => {
  const entry = normalizeBossHudEntry({
    kind: 'warden',
    hp: 170,
    maxHp: 340,
    shield: 85,
    maxShield: 340,
    difficulty: 'Ashborn',
    statuses: ['armor_shred', 'burn'],
  });
  assert.equal(entry.name, 'Sir Mordrake');
  assert.equal(entry.epithet, 'The Fallen Warden');
  assert.equal(entry.difficulty, 'Ashborn');
  assert.equal(entry.hpPct, 50);
  assert.equal(entry.shieldPct, 25);
  assert.deepEqual(entry.pips, [66, 33]);
  assert.equal(entry.hpText, '170 / 340 (50%)');
  assert.equal(entry.statuses.length, 2);

  // Phase clamping respects maxPhases (e.g., Pilgrim 1-phase and Vowbound 2-phase bosses).
  const pilgrim = normalizeBossHudEntry({ kind: 'warden', hp: 10, maxHp: 340, maxPhases: 1 });
  assert.equal(pilgrim.phase, 1);
  assert.equal(pilgrim.maxPhases, 1);
  const vowbound = normalizeBossHudEntry({ kind: 'warden', hp: 10, maxHp: 340, maxPhases: 2, phase: 4 });
  assert.equal(vowbound.phase, 2);
  assert.equal(vowbound.maxPhases, 2);
});

test('sortBossesForHud caps at 3 bars and sorts lowest-HP or closest-to-exit to bottom primary slot', () => {
  const byHp = sortBossesForHud([
    { id: 'b1', name: 'A', hp: 900, maxHp: 1000 },
    { id: 'b2', name: 'B', hp: 250, maxHp: 1000 },
    { id: 'b3', name: 'C', hp: 600, maxHp: 1000 },
    { id: 'b4', name: 'D', hp: 950, maxHp: 1000 },
  ]);
  assert.equal(byHp.ordered.length, 3);
  assert.equal(byHp.primary.id, 'b2');
  assert.equal(byHp.ordered[2].id, 'b2', 'lowest-HP boss sits in bottom primary slot');
  assert.deepEqual(byHp.secondary.map((b) => b.id), ['b3', 'b1']);

  const byExit = sortBossesForHud([
    { id: 'far', name: 'Far', hp: 100, maxHp: 1000, progress: 0.2 },
    { id: 'near', name: 'Near', hp: 900, maxHp: 1000, progress: 0.92 },
    { id: 'mid', name: 'Mid', hp: 500, maxHp: 1000, progress: 0.55 },
  ]);
  assert.equal(byExit.primary.id, 'near', 'closest-to-exit boss takes bottom primary slot');
  assert.equal(byExit.ordered[2].id, 'near');
});

test('BossDrainTracker animates 350ms trail and flashes 66%/33% phase pips on crossing', () => {
  const tracker = new BossDrainTracker({ drainMs: 350 });
  const boss = (hp) => normalizeBossHudEntry({ id: 'malkor', hp, maxHp: 1000 });

  let s = tracker.update(boss(1000), 1000);
  assert.equal(s.trailPct, 100);
  assert.deepEqual(s.flashingPips, []);

  // Drop from 100% -> 60% (crosses 66% pip).
  s = tracker.update(boss(600), 1100);
  assert.equal(s.trailPct, 100);
  assert.deepEqual(s.flashingPips, [66]);

  // Midpoint at +175ms: trail is halfway from 100% -> 60% (80%).
  s = tracker.update(boss(600), 1275);
  assert.equal(s.trailPct, 80);

  // At +350ms: trail settles at 60%.
  s = tracker.update(boss(600), 1450);
  assert.equal(s.trailPct, 60);

  // Flash clears after >480ms.
  s = tracker.update(boss(600), 1700);
  assert.deepEqual(s.flashingPips, []);

  // Drop to 25% (crosses 33% pip).
  s = tracker.update(boss(250), 1800);
  assert.deepEqual(s.flashingPips, [33]);
});

test('computeWarningBannerState handles directional lane arrows and Anti-Jumpscare/Reduced Motion', () => {
  const full = computeWarningBannerState({ kind: 'vasska_bellwarden', name: 'Vasska', lane: 'left' });
  assert.equal(full.visible, true);
  assert.equal(full.tonedDown, false);
  assert.equal(full.pulseEnabled, true);
  assert.equal(full.durationMs, 1200);
  assert.equal(full.angleDeg, 180);
  assert.equal(full.arrowGlyph, '◀');

  const safe = computeWarningBannerState({ kind: 'vasska_bellwarden', lane: 'top' }, { antiJumpscare: true });
  assert.equal(safe.visible, true);
  assert.equal(safe.tonedDown, true);
  assert.equal(safe.pulseEnabled, false);
  assert.equal(safe.angleDeg, -90);

  const skipped = computeWarningBannerState({ kind: 'vasska_bellwarden' }, { reducedMotion: true, skipWarningOnReduced: true });
  assert.equal(skipped.skipped, true);
  assert.equal(skipped.visible, false);
});

test('normalizeWavePreview exposes mob icons, Armored/Stealth/Air/Boss tags, and Call Wave Early', () => {
  const preview = normalizeWavePreview({
    wave: 5,
    canCallEarly: true,
    groups: [
      { id: 'iron_ogre', name: 'Iron Ogre', icon: '♜', count: 4, armored: true },
      { id: 'veil_stalker', name: 'Veil Stalker', icon: '◈', count: 6, tags: ['Stealth'] },
      { id: 'ash_drifter', name: 'Ash Drifter', icon: '⌁', count: 5, air: true },
      { id: 'vasska_bellwarden', name: 'Vasska', icon: '♛', count: 1, boss: true },
    ],
  });
  assert.equal(preview.label, 'NEXT WAVE 5');
  assert.equal(preview.canCallEarly, true);
  assert.deepEqual(preview.groups.map((g) => g.tags), [['Armored'], ['Stealth'], ['Air'], ['Boss']]);
});

test('BossHud mounts cleanly, binds subtitles, moves on drawer open, and runs 400ms defeat hook', async () => {
  await withMockDom(async ({ body }) => {
    const defeated = [];
    const hud = createBossHud({
      autoLoadCss: false,
      onDefeat: (d) => defeated.push(d),
    });
    assert.ok(hud instanceof BossHud);
    hud.mount(body);
    assert.equal(hud.mounted, true);

    hud.update({
      drawerOpen: true,
      drawerOffsetPx: 240,
      accessibility: { subtitleSize: 'large', antiJumpscare: true },
      wavePreview: {
        wave: 2,
        canCallEarly: true,
        groups: [{ id: 'g', name: 'Stalker', icon: '◈', count: 3, tags: ['Stealth'] }],
      },
      bosses: [
        { id: 'b1', name: 'Boss 1', hp: 500, maxHp: 1000, progress: 0.4 },
        { id: 'b2', name: 'Boss 2', hp: 800, maxHp: 1000, progress: 0.8 },
      ],
    });
    assert.equal(hud.hudEl.dataset.drawerOpen, 'true');
    assert.equal(hud.hudEl.style.getPropertyValue('--av-boss-drawer-lift'), '-240px');
    assert.equal(hud.subtitleEl.dataset.subtitleSize, 'large');
    assert.equal(hud.subtitleEl.dataset.antiJumpscare, 'true');

    // Bind BossVoiceController subtitle events to BossHud.
    const voice = createBossVoiceController({
      manifest: { version: 1, files: [], paths: {} },
      appSettings: { accessibility: { subtitleSize: 'xlarge' }, audio: { dialogueSubtitles: true } },
    });
    hud.bindVoiceController(voice);
    const p = voice.onBossAppear('warden');
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(hud.lastSubtitle.speaker, 'Sir Mordrake');
    assert.equal(hud.subtitleEl.dataset.subtitleSize, 'xlarge');

    hud.triggerDefeat('b2', { durationMs: 30 });
    assert.equal(defeated.length, 1);
    assert.equal(defeated[0].id, 'b2');
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(hud.cards.has('b2'), false, 'defeated boss card is removed after flourish');

    voice.cleanup();
    hud.destroy();
    assert.equal(hud.mounted, false);
  });
});
