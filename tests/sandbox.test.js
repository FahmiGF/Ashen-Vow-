import test from 'node:test';
import assert from 'node:assert/strict';

import { ALL_ENEMY_INFO, ALL_BOSS_INFO, AshenGame } from '../src/core.js';
import { createWaveDefense, WAVE_DEFENSE_MAX_TOWER_LEVEL } from '../src/wavedefense.js';
import {
  SANDBOX_SAVE_KEY,
  SANDBOX_FIXED_DT,
  SANDBOX_SPEEDS,
  SANDBOX_PROTECTED_SAVE_KEYS,
  createSandboxRunContext,
  enforceSandboxRunContext,
  isSandboxRun,
  canGrantAchievement,
  canGrantStoreReward,
  canUnlockCampaign,
  canWriteLeaderboard,
  canWriteProgressSave,
  guardAchievementUnlock,
  guardStoreReward,
  guardCampaignUnlock,
  guardLeaderboardWrite,
  guardMainSaveWrite,
  loadSandboxPresets,
  upsertSandboxPreset,
  deleteSandboxPreset,
  buildSpawnerCatalog,
  searchSpawnerCatalog,
  normalizeSpawnRequest,
  enqueueSpawnBatch,
  tickSpawnerQueue,
  createTelemetryState,
  recordTelemetryHit,
  recordTelemetryFrame,
  getTelemetrySummary,
  createWaveDefenseSandboxAdapter,
  createArenaSandboxAdapter,
  createSandboxController,
} from '../src/sandbox_core.js';
import {
  mountSandbox,
  unmountSandbox,
  getActiveSandbox,
  drawSandboxOverlays,
} from '../src/sandbox_ui.js';

function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return data.has(k) ? data.get(k) : null;
    },
    setItem(k, v) {
      data.set(k, String(v));
    },
    removeItem(k) {
      data.delete(k);
    },
    keys() {
      return [...data.keys()];
    },
  };
}

test('strict progression isolation enforces runContext.isSandbox and guards main saves/leaderboards/store/achievements', () => {
  const normalCtx = { isSandbox: false };
  assert.equal(isSandboxRun(normalCtx), false);
  assert.equal(canGrantAchievement(normalCtx), true);
  assert.equal(canGrantStoreReward(normalCtx), true);
  assert.equal(canUnlockCampaign(normalCtx), true);
  assert.equal(canWriteLeaderboard(normalCtx), true);
  assert.equal(canWriteProgressSave(normalCtx), true);

  const sbxCtx = createSandboxRunContext({ mode: 'wavedefense' });
  assert.equal(sbxCtx.isSandbox, true);
  assert.equal(isSandboxRun(sbxCtx), true);
  assert.equal(canGrantAchievement(sbxCtx), false);
  assert.equal(canGrantStoreReward(sbxCtx), false);
  assert.equal(canUnlockCampaign(sbxCtx), false);
  assert.equal(canWriteLeaderboard(sbxCtx), false);
  assert.equal(canWriteProgressSave(sbxCtx), false);

  let sideEffects = 0;
  assert.equal(guardAchievementUnlock(sbxCtx, () => { sideEffects += 1; return true; }).blocked, true);
  assert.equal(guardStoreReward(sbxCtx, () => { sideEffects += 1; return true; }).blocked, true);
  assert.equal(guardCampaignUnlock(sbxCtx, () => { sideEffects += 1; return true; }).blocked, true);
  assert.equal(guardLeaderboardWrite(sbxCtx, () => { sideEffects += 1; return true; }).blocked, true);
  assert.equal(sideEffects, 0, 'blocked progression callbacks must never invoke side effects');

  for (const protectedKey of SANDBOX_PROTECTED_SAVE_KEYS) {
    const res = guardMainSaveWrite(sbxCtx, protectedKey, () => { sideEffects += 1; return true; });
    assert.equal(res.blocked, true, `${protectedKey} must be blocked in sandbox`);
  }
  const allowedSandboxWrite = guardMainSaveWrite(sbxCtx, SANDBOX_SAVE_KEY, () => 'ok');
  assert.equal(allowedSandboxWrite.blocked, false);
  assert.equal(allowedSandboxWrite.result, 'ok');
  assert.equal(sideEffects, 0);

  const mutated = enforceSandboxRunContext({ foo: 'bar', isSandbox: false });
  assert.equal(mutated.isSandbox, true);
  assert.equal(mutated.foo, 'bar');
});

test('sandbox presets persist strictly under ashen-vow-sandbox-v1 without touching main saves', () => {
  const storage = createMemoryStorage({
    'ashen-vow-progress-v1': '{"unlocked":5,"cleared":[true]}',
    'ashen-vow-progress-v1-backup': '{"unlocked":4}',
  });

  let state = loadSandboxPresets(storage);
  assert.equal(state.presets.length, 0);

  const saved = upsertSandboxPreset(state, {
    id: 'boss-dps-lab',
    name: 'Boss DPS Lab',
    toggles: { infiniteAsh: true, zeroCooldowns: true },
    speed: 2,
    spawner: { selectedId: 'oathbreaker', source: 'boss', count: 3, interval: 0.5 },
    customAsh: 25000,
  }, storage);
  state = saved.state;
  assert.equal(state.presets.length, 1);
  assert.equal(storage.keys().includes(SANDBOX_SAVE_KEY), true);
  assert.equal(storage.getItem('ashen-vow-progress-v1'), '{"unlocked":5,"cleared":[true]}');
  assert.equal(storage.getItem('ashen-vow-progress-v1-backup'), '{"unlocked":4}');

  const reloaded = loadSandboxPresets(storage);
  assert.equal(reloaded.presets.length, 1);
  assert.equal(reloaded.presets[0].name, 'Boss DPS Lab');
  assert.equal(reloaded.presets[0].toggles.infiniteAsh, true);
  assert.equal(reloaded.presets[0].toggles.infiniteGold, true);
  assert.equal(reloaded.presets[0].speed, 2);

  const afterDel = deleteSandboxPreset(reloaded, 'boss-dps-lab', storage);
  assert.equal(afterDel.presets.length, 0);
  assert.equal(storage.getItem('ashen-vow-progress-v1'), '{"unlocked":5,"cleared":[true]}');
});

test('economy, survival, and cooldown toggles work on Wave Defense and Arena adapters', () => {
  const match = createWaveDefense({ mapId: 'ashen_keep', difficulty: 'knight', seed: 7 });
  const ctrl = createSandboxController({ match });
  assert.equal(ctrl.runContext.isSandbox, true);

  // Custom Ash / Gold controls
  ctrl.setAsh(500);
  assert.equal(match.gold, 500);
  ctrl.addAsh(1000);
  assert.equal(match.gold, 1500);
  ctrl.addAsh(10000);
  assert.equal(match.gold, 11500);
  ctrl.resetAsh(0);
  assert.equal(match.gold, 0);

  // Free Upgrades & Instant Build
  ctrl.setToggle('freeUpgrades', true);
  ctrl.setToggle('instantBuild', true);
  const built = ctrl.buildFreeOrStandard(0, 'ballista');
  assert.ok(built, 'builds ballista with 0 gold when freeUpgrades is active');
  assert.equal(match.gold, 0, 'gold stays untouched on free build');

  // Infinite Ash/Gold
  ctrl.setToggle('infiniteAsh', true);
  assert.equal(match.gold >= 999999, true);

  // Infinite Lives / God Mode
  ctrl.setToggle('infiniteLives', true);
  match.castle.hp = 5;
  ctrl.stepOneFrame();
  assert.equal(match.castle.hp, match.castle.maxHp);

  // Zero Cooldowns
  built.cooldown = 4.5;
  built.disabled = 2.0;
  ctrl.setToggle('zeroCooldowns', true);
  assert.equal(built.cooldown, 0);
  assert.equal(built.disabled, 0);

  // Arena / AshenGame adapter
  const game = new AshenGame();
  const arenaCtrl = createSandboxController(createArenaSandboxAdapter(game, { mode: 'arena' }));
  assert.equal(arenaCtrl.runContext.isSandbox, true);
  arenaCtrl.addAsh(1000);
  assert.equal(game.ash, 1000);
  arenaCtrl.setToggle('godMode', true);
  game.player.hp = 1;
  game.state = 'dead';
  arenaCtrl.stepOneFrame();
  assert.equal(game.player.hp, game.player.maxHp);
  assert.equal(game.state, 'playing');
  arenaCtrl.setToggle('zeroCooldowns', true);
  game.player.dashCooldown = 1.2;
  game.player.abilityCooldown = 6.0;
  arenaCtrl.stepOneFrame();
  assert.equal(game.player.dashCooldown, 0);
  assert.equal(game.player.abilityCooldown, 0);
});

test('120 Hz fixed step and speed multipliers (Pause, +1F, 0.5x, 1x, 2x, 4x) advance deterministically', () => {
  assert.equal(SANDBOX_FIXED_DT, 1 / 120);
  assert.deepEqual(SANDBOX_SPEEDS, [0, 0.5, 1, 2, 4]);

  let stepCalls = 0;
  let totalDt = 0;
  const ctrl = createSandboxController({
    mode: 'wavedefense',
    stepFrame(dt) {
      stepCalls += 1;
      totalDt += dt;
    },
  });

  // Pause (0x) does not advance on tick, but Step +1 Frame advances exactly 1/120s
  ctrl.pause();
  assert.equal(ctrl.getState().speed, 0);
  const pausedTick = ctrl.tick(1 / 60);
  assert.equal(pausedTick.steps, 0);
  assert.equal(stepCalls, 0);

  const stepped = ctrl.stepOneFrame();
  assert.equal(stepped.frameCount, 1);
  assert.ok(Math.abs(stepped.simTime - SANDBOX_FIXED_DT) < 1e-9);
  assert.equal(stepCalls, 1);

  // Test speed multipliers over 1/60s rendered frames
  const cases = [
    [0.5, 1],
    [1, 2],
    [2, 4],
    [4, 8],
  ];
  for (const [speed, expectedSteps] of cases) {
    stepCalls = 0;
    ctrl.setSpeed(speed);
    const res = ctrl.tick(1 / 60);
    assert.equal(res.steps, expectedSteps, `speed ${speed}x at 60fps dt should execute ${expectedSteps} 120Hz steps`);
    assert.equal(stepCalls, expectedSteps);
  }
  assert.ok(totalDt > 0);
});

test('spawner catalog covers ALL_ENEMY_INFO and ALL_BOSS_INFO, and spawner queue respects count, interval, and mutators', () => {
  const catalog = buildSpawnerCatalog();
  const enemyIds = new Set(catalog.filter((e) => e.source === 'enemy').map((e) => e.id));
  const bossIds = new Set(catalog.filter((e) => e.source === 'boss').map((e) => e.id));

  for (const id of Object.keys(ALL_ENEMY_INFO)) {
    assert.equal(enemyIds.has(id), true, `missing enemy ${id}`);
  }
  for (const id of Object.keys(ALL_BOSS_INFO)) {
    assert.equal(bossIds.has(id), true, `missing boss ${id}`);
  }

  const oathSearch = searchSpawnerCatalog(catalog, { query: 'oathbreaker', filter: 'boss' });
  assert.equal(oathSearch.some((e) => e.id === 'oathbreaker'), true);

  // Clamping & normalization
  const norm = normalizeSpawnRequest({
    selectedId: 'crawler',
    count: 250,
    interval: 0.01,
    difficultyTier: 'riftforged',
    mutators: ['armored_tide', 'invalid_mutator'],
    elite: true,
    lane: 'lane-2',
  });
  assert.equal(norm.count, 100);
  assert.equal(norm.interval, 0.05);
  assert.equal(norm.difficultyTier, 'riftforged');
  assert.deepEqual(norm.mutators, ['armored_tide', 'elite']);
  assert.equal(norm.lane, 'lane-2');

  // Staggered spawn queue execution
  const queue = [];
  enqueueSpawnBatch(queue, { selectedId: 'crawler', source: 'enemy', count: 4, interval: 0.5, lane: 'all' }, 0);
  const events = [];
  tickSpawnerQueue(queue, 0, (p) => events.push({ t: 0, ...p }));
  assert.equal(events.length, 1);
  assert.equal(events[0].lane, 'lane-1');

  tickSpawnerQueue(queue, 0.49, (p) => events.push({ t: 0.49, ...p }));
  assert.equal(events.length, 1);

  tickSpawnerQueue(queue, 0.5, (p) => events.push({ t: 0.5, ...p }));
  assert.equal(events.length, 2);
  assert.equal(events[1].lane, 'lane-2');

  tickSpawnerQueue(queue, 1.5, (p) => events.push({ t: 1.5, ...p }));
  assert.equal(events.length, 4);
  assert.equal(queue.length, 0);

  // Wave Defense match spawn, boss entrance, jump to wave, clear all enemies
  const match = createWaveDefense({ mapId: 'ashen_keep', difficulty: 'knight', seed: 3 });
  const ctrl = createSandboxController({ match });
  ctrl.setSpawnerConfig({
    selectedId: 'crawler',
    source: 'enemy',
    count: 3,
    interval: 0.25,
    difficultyTier: 'ashborn',
    mutators: ['armored_tide', 'haste_surge'],
    elite: true,
    lane: 'lane-1',
  });
  ctrl.spawnNow();
  assert.equal(match.enemies.length, 1);
  assert.equal(match.enemies[0].elite, true);
  assert.ok(match.enemies[0].armor >= 0.4);

  // Advance 0.5s at 1x -> remaining 2 spawn
  for (let i = 0; i < 30; i += 1) ctrl.tick(1 / 60);
  assert.equal(match.enemies.length, 3);

  ctrl.triggerBossEntrance('oathbreaker');
  assert.equal(match.enemies.some((e) => e.boss && e.type === 'oathbreaker'), true);

  ctrl.clearAllEnemies();
  assert.equal(match.enemies.length, 0);

  ctrl.jumpToWave(8);
  assert.equal(match.wave, 8);
  assert.equal(match.phase, 'wave');
});

test('tower manipulation supports instant-max 3A/3B, free relocate, range/target overlays, and wipe all towers', () => {
  const match = createWaveDefense({ mapId: 'ashen_keep', difficulty: 'knight', seed: 11 });
  const ctrl = createSandboxController({ match });
  ctrl.setToggle('freeUpgrades', true);

  const t1 = ctrl.buildFreeOrStandard(0, 'ballista');
  const t2 = ctrl.buildFreeOrStandard(1, 'mage_tower');
  assert.equal(match.towers.length, 2);
  const goldBefore = match.gold;

  // Instant-max Tier 3A & 3B
  ctrl.instantMaxTower(0, '3A');
  assert.equal(t1.level, WAVE_DEFENSE_MAX_TOWER_LEVEL);
  assert.equal(t1.tier3Branch, '3A');

  ctrl.setTowerActionMode('max3b');
  const clickMax = ctrl.handleSlotClick(1);
  assert.equal(clickMax.handled, true);
  assert.equal(t2.level, WAVE_DEFENSE_MAX_TOWER_LEVEL);
  assert.equal(t2.tier3Branch, '3B');

  // Relocate without selling
  ctrl.setTowerActionMode('relocate');
  assert.equal(ctrl.handleSlotClick(0).action, 'relocate_pick');
  assert.equal(ctrl.handleSlotClick(4).action, 'relocate_move');
  assert.equal(match.slots[0].towerId, null);
  assert.equal(match.slots[4].towerId, t1.id);
  assert.equal(t1.slot, 4);
  assert.equal(match.gold, goldBefore);
  assert.equal(match.towers.length, 2);

  // Overlays
  ctrl.spawnNow({ selectedId: 'ashen_ghoul', source: 'td_enemy', count: 1, interval: 0.25 });
  match.enemies[0].x = t1.x + 20;
  match.enemies[0].y = t1.y + 10;
  ctrl.setToggle('showRangeOverlay', true);
  ctrl.setToggle('showTargetingOverlay', true);
  const overlay = ctrl.getOverlayData();
  assert.equal(overlay.showRange, true);
  assert.equal(overlay.showTargeting, true);
  assert.equal(overlay.ranges.length, 2);
  assert.equal(overlay.targets.length >= 1, true);

  // Wipe all towers
  ctrl.wipeAllTowers();
  assert.equal(match.towers.length, 0);
  assert.equal(match.slots.every((s) => s.towerId === null), true);
});

test('telemetry math tracks per-tower damage, live DPS, kill count, overkill %, active entities, and p95 frame time', () => {
  const tel = createTelemetryState();
  // Target has 60 HP, hit 1 deals 40 (0 overkill), hit 2 deals 50 (20 effective, 30 overkill) -> raw=90, eff=60, overkill=30 => 33.3%
  recordTelemetryHit(tel, {
    towerKey: 't1',
    towerId: 'ballista',
    towerName: 'Ballista',
    damage: 40,
    targetHpBefore: 60,
    killed: false,
    simTime: 0.5,
  });
  recordTelemetryHit(tel, {
    towerKey: 't1',
    towerId: 'ballista',
    towerName: 'Ballista',
    damage: 50,
    targetHpBefore: 20,
    killed: true,
    simTime: 1.0,
  });
  // Second tower deals 100 effective at t=2.0
  recordTelemetryHit(tel, {
    towerKey: 't2',
    towerId: 'mage_tower',
    towerName: 'Mage Tower',
    damage: 100,
    targetHpBefore: 200,
    killed: false,
    simTime: 2.0,
  });

  // Record 20 frame times: 19 frames <= 10ms, 1 spike = 24ms -> p95 (ceil(0.95*20)=19th sorted = 10 or 20th)
  for (let i = 1; i <= 19; i += 1) recordTelemetryFrame(tel, i * 0.5); // 0.5 .. 9.5
  recordTelemetryFrame(tel, 24);

  const summary = getTelemetrySummary(tel, 2.0);
  assert.equal(summary.totalDamage, 160);
  assert.equal(summary.rawDamage, 190);
  assert.equal(summary.overkillDamage, 30);
  assert.equal(summary.kills, 1);
  assert.equal(summary.overkillPct, 15.8); // 30 / 190 * 100 = 15.789 -> 15.8
  assert.equal(summary.p95FrameMs, 9.5); // 19th of 20 sorted values

  const t1 = summary.towers.find((t) => t.towerKey === 't1');
  assert.ok(t1);
  assert.equal(t1.totalDamage, 60);
  assert.equal(t1.overkillPct, 33.3);
  assert.equal(t1.kills, 1);
  assert.equal(t1.liveDps, 30); // 60 dmg over 2.0s span

  // Advance simTime past the 5s rolling window -> old hits expire from liveDps
  const decayed = getTelemetrySummary(tel, 8.0);
  assert.equal(decayed.liveDps, 0);
  assert.equal(decayed.totalDamage, 160);
});

test('mountSandbox / unmountSandbox lifecycle and drawSandboxOverlays work cleanly', () => {
  const match = createWaveDefense({ mapId: 'ashen_keep', difficulty: 'knight', seed: 9 });
  const handle = mountSandbox({ match }, { open: true });
  assert.equal(getActiveSandbox(), handle);
  assert.equal(handle.isOpen, true);
  assert.equal(handle.controller.isIsolated(), true);

  handle.setTab('spawner');
  assert.equal(handle.toggleDrawer(), false);

  // Canvas overlay drawer smoke check with mock 2d context
  const ops = [];
  const mockCtx = {
    save() { ops.push('save'); },
    restore() { ops.push('restore'); },
    beginPath() { ops.push('beginPath'); },
    arc() { ops.push('arc'); },
    fill() { ops.push('fill'); },
    stroke() { ops.push('stroke'); },
    moveTo() { ops.push('moveTo'); },
    lineTo() { ops.push('lineTo'); },
    setLineDash() { ops.push('setLineDash'); },
  };
  drawSandboxOverlays(mockCtx, {
    showRange: true,
    showTargeting: true,
    ranges: [{ x: 100, y: 100, range: 120, color: '#fff' }],
    targets: [{ fromX: 100, fromY: 92, toX: 140, toY: 110, color: '#ffd166' }],
  });
  assert.equal(ops.includes('arc'), true);
  assert.equal(ops.includes('lineTo'), true);

  assert.equal(unmountSandbox(), true);
  assert.equal(getActiveSandbox(), null);
  assert.equal(unmountSandbox(), false);
});
