// Ashen Vow — Sandbox Mode Core Controller & Telemetry (v0.48.0, Slice 3)
// Pure deterministic simulation controller, progression isolation guards,
// spawner catalog/queue, telemetry math, and host adapters. No DOM required.

import { ALL_ENEMY_INFO, ALL_BOSS_INFO, WORLD_W, FLOOR_Y } from './core.js';
import {
  WAVE_DEFENSE_ENEMY_TYPES,
  WAVE_DEFENSE_ENEMY_BY_ID,
  WAVE_DEFENSE_BOSSES,
  WAVE_DEFENSE_TOWER_BY_ID,
  WAVE_DEFENSE_MAX_TOWER_LEVEL,
  WAVE_DEFENSE_WORLD_W,
  WAVE_DEFENSE_WORLD_H,
  updateWaveDefense,
  waveDefenseBuild,
  waveDefenseUpgrade,
  waveDefenseNextWave,
  waveDefenseTowerStats,
} from './wavedefense.js';

export const SANDBOX_SAVE_KEY = 'ashen-vow-sandbox-v1';
export const SANDBOX_PRESETS_VERSION = 1;
export const SANDBOX_FIXED_DT = 1 / 120;
export const SANDBOX_SPEEDS = Object.freeze([0, 0.5, 1, 2, 4]);
export const SANDBOX_MAX_SUBSTEPS = 32;
export const SANDBOX_SPAWN_COUNT_MIN = 1;
export const SANDBOX_SPAWN_COUNT_MAX = 100;
export const SANDBOX_SPAWN_INTERVAL_MIN = 0.05;
export const SANDBOX_SPAWN_INTERVAL_MAX = 2.0;
export const SANDBOX_TELEMETRY_WINDOW_SEC = 5;
export const SANDBOX_FRAME_SAMPLE_LIMIT = 240;
export const SANDBOX_PRESET_LIMIT = 24;

export const SANDBOX_PROTECTED_SAVE_KEYS = Object.freeze([
  'ashen-vow-progress-v1',
  'ashen-vow-progress-v1-backup',
  'ashen-vow-progress-v1-quarantine',
  'ashen-vow-settings-v1',
  'ashen-vow-map-editor-v1',
  'ashen-vow-veil-v1',
  'ashen-vow-eternal-v1',
  'ashen-vow-archive-v1',
  'ashen-vow-horror-v1',
  'ashen-vow-horror3d-v1',
  'ashen-vow-hunter-v1',
  'ashen-vow-dread-v1',
  'ashen-vow-secrets-v1',
]);

export const SANDBOX_DIFFICULTY_TIERS = Object.freeze([
  { id: 'default', label: 'Default (Match)', hpMult: 1, speedMult: 1, armorDelta: 0 },
  { id: 'pilgrim', label: 'Pilgrim (Easy)', hpMult: 0.75, speedMult: 0.9, armorDelta: -0.15 },
  { id: 'vowbound', label: 'Vowbound (Normal)', hpMult: 1.0, speedMult: 1.0, armorDelta: 0 },
  { id: 'ashborn', label: 'Ashborn (Hard)', hpMult: 1.35, speedMult: 1.1, armorDelta: 0.2 },
  { id: 'riftforged', label: 'Riftforged (Nightmare)', hpMult: 1.8, speedMult: 1.2, armorDelta: 0.35 },
  { id: 'overdrive', label: 'Overdrive (Endless+)', hpMult: 2.25, speedMult: 1.25, armorDelta: 0.4 },
]);

export const SANDBOX_MUTATOR_FLAGS = Object.freeze([
  { id: 'elite', label: 'Elite (+HP/Reward)' },
  { id: 'armored_tide', label: 'Armored Tide (+Armor)' },
  { id: 'silenced_spires', label: 'Silenced Spires' },
  { id: 'ash_famine', label: 'Ash Famine' },
  { id: 'haste_surge', label: 'Haste Surge (+25% Spd)' },
  { id: 'regen_pact', label: 'Regen Pact (+Regen)' },
]);

export const SANDBOX_LANES = Object.freeze([
  { id: 'auto', label: 'Auto' },
  { id: 'lane-1', label: 'Lane 1 (Main)' },
  { id: 'lane-2', label: 'Lane 2 (Flank)' },
  { id: 'all', label: 'All Lanes' },
]);

const DIFFICULTY_TIER_MAP = Object.fromEntries(SANDBOX_DIFFICULTY_TIERS.map((t) => [t.id, t]));
const MUTATOR_ID_SET = new Set(SANDBOX_MUTATOR_FLAGS.map((m) => m.id));
const LANE_ID_SET = new Set(SANDBOX_LANES.map((l) => l.id));

function clamp(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function intClamp(value, min, max) {
  return Math.floor(clamp(value, min, max));
}

// ── Strict Progression & Save Isolation ────────────────────────────────────

/**
 * Create a runContext locked into Sandbox mode.
 * @param {object} [base]
 * @returns {object}
 */
export function createSandboxRunContext(base = {}) {
  const ctx = base && typeof base === 'object' && !Array.isArray(base) ? { ...base } : {};
  return enforceSandboxRunContext(ctx);
}

/**
 * Mutate or create a runContext so `isSandbox === true` and progression flags are disabled.
 * @param {object} [runContext]
 * @returns {object}
 */
export function enforceSandboxRunContext(runContext) {
  const target = runContext && typeof runContext === 'object' ? runContext : {};
  target.isSandbox = true;
  target.sandboxPresetKey = SANDBOX_SAVE_KEY;
  target.allowAchievements = false;
  target.allowStoreRewards = false;
  target.allowCampaignUnlocks = false;
  target.allowLeaderboardWrites = false;
  target.allowMainSaveWrites = false;
  return target;
}

export function isSandboxRun(runContext) {
  return Boolean(runContext && runContext.isSandbox === true);
}

export function canGrantAchievement(runContext) {
  return !isSandboxRun(runContext);
}

export function canGrantStoreReward(runContext) {
  return !isSandboxRun(runContext);
}

export function canUnlockCampaign(runContext) {
  return !isSandboxRun(runContext);
}

export function canWriteLeaderboard(runContext) {
  return !isSandboxRun(runContext);
}

export function canWriteProgressSave(runContext) {
  return !isSandboxRun(runContext);
}

/**
 * Guard any progression side-effect against sandbox contamination.
 */
export function guardProgressionAction(runContext, category, fn, fallback = null) {
  if (isSandboxRun(runContext)) {
    return { blocked: true, reason: 'sandbox_isolated', category: String(category || 'progression'), result: fallback };
  }
  const result = typeof fn === 'function' ? fn() : fallback;
  return { blocked: false, reason: null, category: String(category || 'progression'), result };
}

export function guardAchievementUnlock(runContext, fn, fallback = false) {
  return guardProgressionAction(runContext, 'achievement', fn, fallback);
}

export function guardStoreReward(runContext, fn, fallback = false) {
  return guardProgressionAction(runContext, 'sovereign_store', fn, fallback);
}

export function guardCampaignUnlock(runContext, fn, fallback = false) {
  return guardProgressionAction(runContext, 'campaign_unlock', fn, fallback);
}

export function guardLeaderboardWrite(runContext, fn, fallback = false) {
  return guardProgressionAction(runContext, 'leaderboard', fn, fallback);
}

export function guardMainSaveWrite(runContext, storageKey, fn, fallback = false) {
  const key = String(storageKey || '');
  if (isSandboxRun(runContext) && key !== SANDBOX_SAVE_KEY) {
    return { blocked: true, reason: 'sandbox_save_isolated', category: 'save', key, result: fallback };
  }
  const result = typeof fn === 'function' ? fn() : fallback;
  return { blocked: false, reason: null, category: 'save', key, result };
}

// ── Sandbox Presets (strictly under ashen-vow-sandbox-v1) ─────────────────

export function defaultSandboxToggles() {
  return {
    infiniteAsh: false,
    infiniteGold: false,
    infiniteLives: false,
    godMode: false,
    freeUpgrades: false,
    instantBuild: false,
    zeroCooldowns: false,
    showRangeOverlay: false,
    showTargetingOverlay: false,
  };
}

export function sanitizeSandboxToggles(raw) {
  const base = defaultSandboxToggles();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  for (const key of Object.keys(base)) {
    base[key] = Boolean(raw[key]);
  }
  // Keep infiniteAsh / infiniteGold and infiniteLives / godMode coherent if either alias is set
  if (raw.infiniteAsh !== undefined && raw.infiniteGold === undefined) base.infiniteGold = base.infiniteAsh;
  if (raw.infiniteGold !== undefined && raw.infiniteAsh === undefined) base.infiniteAsh = base.infiniteGold;
  if (raw.infiniteLives !== undefined && raw.godMode === undefined) base.godMode = base.infiniteLives;
  if (raw.godMode !== undefined && raw.infiniteLives === undefined) base.infiniteLives = base.godMode;
  return base;
}

export function defaultSandboxSpawnerConfig() {
  return {
    selectedId: 'crawler',
    source: 'enemy',
    count: 1,
    interval: 0.25,
    difficultyTier: 'default',
    tierLevel: 1,
    elite: false,
    mutators: [],
    lane: 'auto',
  };
}

export function sanitizeSandboxSpawnerConfig(raw) {
  const base = defaultSandboxSpawnerConfig();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const mutators = Array.isArray(raw.mutators)
    ? [...new Set(raw.mutators.map((m) => String(m)).filter((m) => MUTATOR_ID_SET.has(m)))]
    : [];
  const tier = DIFFICULTY_TIER_MAP[raw.difficultyTier] ? raw.difficultyTier : 'default';
  const lane = LANE_ID_SET.has(raw.lane) ? raw.lane : 'auto';
  return {
    selectedId: String(raw.selectedId || base.selectedId),
    source: ['enemy', 'boss', 'td_enemy', 'td_boss'].includes(raw.source) ? raw.source : 'enemy',
    count: intClamp(raw.count ?? base.count, SANDBOX_SPAWN_COUNT_MIN, SANDBOX_SPAWN_COUNT_MAX),
    interval: Math.round(clamp(raw.interval ?? base.interval, SANDBOX_SPAWN_INTERVAL_MIN, SANDBOX_SPAWN_INTERVAL_MAX) * 100) / 100,
    difficultyTier: tier,
    tierLevel: intClamp(raw.tierLevel ?? 1, 1, 10),
    elite: Boolean(raw.elite) || mutators.includes('elite'),
    mutators,
    lane,
  };
}

export function normalizeSandboxSpeed(speed) {
  const n = Number(speed);
  if (!Number.isFinite(n)) return 1;
  let best = SANDBOX_SPEEDS[0];
  let bestDist = Infinity;
  for (const candidate of SANDBOX_SPEEDS) {
    const dist = Math.abs(candidate - n);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

export function defaultSandboxPresetsState() {
  return {
    version: SANDBOX_PRESETS_VERSION,
    storageKey: SANDBOX_SAVE_KEY,
    activePresetId: null,
    presets: [],
  };
}

export function sanitizeSandboxPresets(raw) {
  const base = defaultSandboxPresetsState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const list = Array.isArray(raw.presets) ? raw.presets : [];
  const presets = [];
  const seen = new Set();
  for (const item of list) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const id = String(item.id || '').trim().slice(0, 64);
    const name = String(item.name || '').trim().slice(0, 48);
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    presets.push({
      id,
      name,
      updatedAt: intClamp(item.updatedAt ?? 0, 0, 4e12),
      toggles: sanitizeSandboxToggles(item.toggles),
      speed: normalizeSandboxSpeed(item.speed ?? 1),
      spawner: sanitizeSandboxSpawnerConfig(item.spawner),
      customAsh: intClamp(item.customAsh ?? 1000, 0, 1e9),
    });
    if (presets.length >= SANDBOX_PRESET_LIMIT) break;
  }
  const activePresetId = presets.some((p) => p.id === raw.activePresetId) ? raw.activePresetId : null;
  return {
    version: SANDBOX_PRESETS_VERSION,
    storageKey: SANDBOX_SAVE_KEY,
    activePresetId,
    presets,
  };
}

function resolveStorage(storage) {
  if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') {
    return storage;
  }
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

export function loadSandboxPresets(storage = null) {
  const store = resolveStorage(storage);
  if (!store) return defaultSandboxPresetsState();
  try {
    const raw = store.getItem(SANDBOX_SAVE_KEY);
    return sanitizeSandboxPresets(raw ? JSON.parse(raw) : null);
  } catch {
    return defaultSandboxPresetsState();
  }
}

export function saveSandboxPresets(data, storage = null) {
  const clean = sanitizeSandboxPresets(data);
  const store = resolveStorage(storage);
  if (!store) return { ok: false, key: SANDBOX_SAVE_KEY, state: clean };
  try {
    store.setItem(SANDBOX_SAVE_KEY, JSON.stringify(clean));
    return { ok: true, key: SANDBOX_SAVE_KEY, state: clean };
  } catch {
    return { ok: false, key: SANDBOX_SAVE_KEY, state: clean };
  }
}

export function upsertSandboxPreset(data, preset, storage = null) {
  const state = sanitizeSandboxPresets(data);
  const name = String(preset?.name || 'Sandbox Preset').trim().slice(0, 48) || 'Sandbox Preset';
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'preset';
  const id = String(preset?.id || `${slug}-${Date.now().toString(36)}`).slice(0, 64);
  const entry = {
    id,
    name,
    updatedAt: Date.now(),
    toggles: sanitizeSandboxToggles(preset?.toggles),
    speed: normalizeSandboxSpeed(preset?.speed ?? 1),
    spawner: sanitizeSandboxSpawnerConfig(preset?.spawner),
    customAsh: intClamp(preset?.customAsh ?? 1000, 0, 1e9),
  };
  const nextPresets = [entry, ...state.presets.filter((p) => p.id !== id)].slice(0, SANDBOX_PRESET_LIMIT);
  const nextState = {
    ...state,
    activePresetId: id,
    presets: nextPresets,
  };
  saveSandboxPresets(nextState, storage);
  return { preset: entry, state: nextState };
}

export function deleteSandboxPreset(data, presetId, storage = null) {
  const state = sanitizeSandboxPresets(data);
  const id = String(presetId || '');
  const nextPresets = state.presets.filter((p) => p.id !== id);
  const nextState = {
    ...state,
    activePresetId: state.activePresetId === id ? null : state.activePresetId,
    presets: nextPresets,
  };
  saveSandboxPresets(nextState, storage);
  return nextState;
}

// ── Spawner Catalog & Queue ────────────────────────────────────────────────

export function buildSpawnerCatalog({ extraEnemies = [], extraBosses = [], includeWaveDefense = true } = {}) {
  const entries = [];
  const seen = new Set();

  const pushEntry = (item) => {
    const key = `${item.source}:${item.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    item.searchText = `${item.id} ${item.name} ${item.title || ''} ${item.behavior || ''} ${item.desc || ''}`.toLowerCase();
    entries.push(item);
  };

  for (const [id, info] of Object.entries(ALL_ENEMY_INFO || {})) {
    if (!info || typeof info !== 'object') continue;
    pushEntry({
      id,
      source: 'enemy',
      kind: 'mob',
      name: String(info.name || id),
      title: String(info.title || ''),
      hp: Number(info.hp) || 30,
      dmg: Number(info.dmg) || 6,
      speed: Number(info.speed) || 60,
      chapter: info.chapter ?? null,
      flying: Boolean(info.flying || info.behavior === 'ranged'),
      behavior: String(info.behavior || 'chaser'),
      desc: String(info.desc || ''),
    });
  }

  for (const [id, info] of Object.entries(ALL_BOSS_INFO || {})) {
    if (!info || typeof info !== 'object') continue;
    pushEntry({
      id,
      source: 'boss',
      kind: 'boss',
      name: String(info.name || id),
      title: String(info.title || ''),
      hp: Number(info.maxHp) || 300,
      dmg: Number(info.contact) || 14,
      speed: Number(info.speed) || 40,
      chapter: info.chapter ?? null,
      flying: Boolean(info.flying),
      behavior: String(info.pattern || 'boss'),
      maxPhases: Number(info.maxPhases) || 2,
      desc: String(info.title || ''),
    });
  }

  if (includeWaveDefense) {
    for (const td of WAVE_DEFENSE_ENEMY_TYPES || []) {
      if (!td || typeof td !== 'object') continue;
      pushEntry({
        id: td.id,
        source: td.boss ? 'td_boss' : 'td_enemy',
        kind: td.boss ? 'boss' : 'mob',
        isTd: true,
        name: String(td.name || td.id),
        title: td.boss ? 'Wave Defense Boss' : 'Wave Defense Unit',
        hp: Number(td.hp) || 60,
        dmg: Number(td.damage) || 2,
        speed: Number(td.speed) || 40,
        armor: Number(td.armor) || 0,
        flying: false,
        behavior: td.boss ? 'td_boss' : 'td_lane',
        desc: String(td.desc || ''),
      });
    }
  }

  for (const extra of [...(extraEnemies || []), ...(extraBosses || [])]) {
    if (!extra || !extra.id) continue;
    pushEntry({
      id: String(extra.id),
      source: extra.boss ? 'td_boss' : (extra.source || 'td_enemy'),
      kind: extra.boss ? 'boss' : 'mob',
      isTd: Boolean(extra.isTd ?? true),
      name: String(extra.name || extra.id),
      title: String(extra.title || ''),
      hp: Number(extra.hp || extra.maxHp) || 60,
      dmg: Number(extra.dmg || extra.damage || extra.contact) || 4,
      speed: Number(extra.speed) || 40,
      armor: Number(extra.armor) || 0,
      flying: Boolean(extra.flying),
      behavior: String(extra.behavior || ''),
      desc: String(extra.desc || ''),
    });
  }

  return entries;
}

export function searchSpawnerCatalog(catalog, { query = '', filter = 'all', limit = 200 } = {}) {
  const list = Array.isArray(catalog) ? catalog : [];
  const q = String(query || '').trim().toLowerCase();
  const f = String(filter || 'all').toLowerCase();
  const max = Math.max(1, intClamp(limit, 1, 1000));
  const out = [];
  for (const entry of list) {
    if (f === 'mob' || f === 'mobs') {
      if (entry.kind !== 'mob') continue;
    } else if (f === 'boss' || f === 'bosses') {
      if (entry.kind !== 'boss') continue;
    } else if (f === 'td') {
      if (!entry.isTd) continue;
    } else if (f === 'campaign') {
      if (entry.isTd) continue;
    }
    if (q && !(entry.searchText || '').includes(q)) continue;
    out.push(entry);
    if (out.length >= max) break;
  }
  return out;
}

export function normalizeSpawnRequest(req = {}) {
  const clean = sanitizeSandboxSpawnerConfig(req);
  const mutators = [...clean.mutators];
  if (clean.elite && !mutators.includes('elite')) mutators.push('elite');
  return {
    ...clean,
    mutators,
    elite: clean.elite || mutators.includes('elite'),
  };
}

export function enqueueSpawnBatch(queue, req, simTime = 0) {
  const norm = normalizeSpawnRequest(req);
  const batch = {
    batchId: `sbx-batch-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e5)}`,
    entryId: norm.selectedId,
    source: norm.source,
    remaining: norm.count,
    total: norm.count,
    interval: norm.interval,
    nextAt: Number(simTime) || 0,
    difficultyTier: norm.difficultyTier,
    tierLevel: norm.tierLevel,
    elite: norm.elite,
    mutators: norm.mutators,
    lane: norm.lane,
  };
  queue.push(batch);
  return batch;
}

export function tickSpawnerQueue(queue, simTime, onSpawn) {
  if (!Array.isArray(queue) || queue.length === 0) return [];
  const now = Number(simTime) || 0;
  const spawned = [];
  for (let i = queue.length - 1; i >= 0; i -= 1) {
    const batch = queue[i];
    while (batch.remaining > 0 && batch.nextAt <= now + 1e-9) {
      const index = batch.total - batch.remaining;
      const payload = {
        id: batch.entryId,
        source: batch.source,
        difficultyTier: batch.difficultyTier,
        tierLevel: batch.tierLevel,
        elite: batch.elite,
        mutators: batch.mutators,
        lane: batch.lane === 'all' ? (index % 2 === 0 ? 'lane-1' : 'lane-2') : batch.lane,
        batchIndex: index,
        batchTotal: batch.total,
      };
      if (typeof onSpawn === 'function') onSpawn(payload);
      spawned.push(payload);
      batch.remaining -= 1;
      batch.nextAt += batch.interval;
    }
    if (batch.remaining <= 0) queue.splice(i, 1);
  }
  return spawned;
}

// ── Live Telemetry & p95 Frame Time ────────────────────────────────────────

export function createTelemetryState() {
  return {
    startedAtSim: 0,
    lastSimTime: 0,
    frameTimesMs: [],
    activeEntities: 0,
    towers: new Map(),
    totalRawDamage: 0,
    totalEffectiveDamage: 0,
    totalOverkillDamage: 0,
    totalKills: 0,
    lastHostDamage: 0,
    lastHostKills: 0,
  };
}

function pruneSamples(samples, cutoff) {
  while (samples.length > 0 && samples[0].at < cutoff) {
    samples.shift();
  }
}

export function recordTelemetryHit(telemetry, hit = {}) {
  if (!telemetry) return null;
  const simTime = Math.max(0, Number(hit.simTime ?? telemetry.lastSimTime) || 0);
  telemetry.lastSimTime = Math.max(telemetry.lastSimTime, simTime);
  const rawDamage = Math.max(0, Number(hit.damage) || 0);
  if (rawDamage <= 0 && !hit.killed) return null;

  let effectiveDamage = rawDamage;
  let overkillDamage = 0;
  if (hit.targetHpBefore != null && Number.isFinite(Number(hit.targetHpBefore))) {
    const hpBefore = Math.max(0, Number(hit.targetHpBefore));
    effectiveDamage = Math.min(rawDamage, hpBefore);
    overkillDamage = Math.max(0, rawDamage - effectiveDamage);
  } else if (hit.overkillDamage != null && Number.isFinite(Number(hit.overkillDamage))) {
    overkillDamage = Math.max(0, Math.min(rawDamage, Number(hit.overkillDamage)));
    effectiveDamage = Math.max(0, rawDamage - overkillDamage);
  }

  const key = String(hit.towerKey || hit.towerId || 'arena');
  let entry = telemetry.towers.get(key);
  if (!entry) {
    entry = {
      towerKey: key,
      towerId: String(hit.towerId || key),
      towerName: String(hit.towerName || hit.towerId || 'Tower'),
      slot: hit.slot ?? -1,
      totalDamage: 0,
      rawDamage: 0,
      overkillDamage: 0,
      kills: 0,
      hits: 0,
      firstAt: simTime,
      samples: [],
    };
    telemetry.towers.set(key, entry);
  }

  entry.totalDamage += effectiveDamage;
  entry.rawDamage += rawDamage;
  entry.overkillDamage += overkillDamage;
  entry.hits += 1;
  if (hit.killed) entry.kills += 1;
  entry.samples.push({ at: simTime, damage: effectiveDamage });
  pruneSamples(entry.samples, simTime - SANDBOX_TELEMETRY_WINDOW_SEC);

  telemetry.totalEffectiveDamage += effectiveDamage;
  telemetry.totalRawDamage += rawDamage;
  telemetry.totalOverkillDamage += overkillDamage;
  if (hit.killed) telemetry.totalKills += 1;

  return entry;
}

export function recordTelemetryFrame(telemetry, frameMs) {
  if (!telemetry) return 0;
  const ms = Math.max(0, Number(frameMs) || 0);
  telemetry.frameTimesMs.push(ms);
  if (telemetry.frameTimesMs.length > SANDBOX_FRAME_SAMPLE_LIMIT) {
    telemetry.frameTimesMs.shift();
  }
  return computePercentile(telemetry.frameTimesMs, 0.95);
}

export function computePercentile(values, percentile = 0.95) {
  if (!Array.isArray(values) || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(percentile * sorted.length) - 1));
  return sorted[idx];
}

export function syncTelemetryFromHost(telemetry, snapshot, simTime) {
  if (!telemetry || !snapshot) return;
  const now = Math.max(0, Number(simTime ?? snapshot.time ?? telemetry.lastSimTime) || 0);
  telemetry.lastSimTime = Math.max(telemetry.lastSimTime, now);

  const enemyCount = Array.isArray(snapshot.enemies) ? snapshot.enemies.length : (Number(snapshot.enemies) || 0);
  const bossCount = snapshot.boss ? 1 : 0;
  const projCount = Array.isArray(snapshot.projectiles) ? snapshot.projectiles.length : (Number(snapshot.projectiles) || 0);
  const towerCount = Array.isArray(snapshot.towers) ? snapshot.towers.length : (Number(snapshot.towers) || 0);
  telemetry.activeEntities = enemyCount + bossCount + projCount + towerCount;

  // If the host produces aggregate damage/kills without per-tower hit events,
  // fold positive deltas into an aggregate bucket so telemetry still stays live.
  const hostDmg = Number(snapshot.stats?.damage ?? snapshot.damageDealt ?? 0);
  const hostKills = Number(snapshot.stats?.kills ?? snapshot.kills ?? 0);
  const dmgDelta = Math.max(0, hostDmg - telemetry.lastHostDamage);
  const killDelta = Math.max(0, hostKills - telemetry.lastHostKills);
  telemetry.lastHostDamage = Math.max(telemetry.lastHostDamage, hostDmg);
  telemetry.lastHostKills = Math.max(telemetry.lastHostKills, hostKills);

  if (dmgDelta > 0 && snapshot._emitsPerHit !== true) {
    const activeTowers = Array.isArray(snapshot.towers) ? snapshot.towers : [];
    if (activeTowers.length === 1) {
      const t = activeTowers[0];
      recordTelemetryHit(telemetry, {
        towerKey: `tower-${t.id ?? t.slot ?? 0}`,
        towerId: t.towerId || 'tower',
        towerName: t.name || WAVE_DEFENSE_TOWER_BY_ID[t.towerId]?.name || t.towerId || 'Tower',
        slot: t.slot,
        damage: dmgDelta,
        killed: killDelta > 0,
        simTime: now,
      });
      if (killDelta > 1) {
        const entry = telemetry.towers.get(`tower-${t.id ?? t.slot ?? 0}`);
        if (entry) entry.kills += killDelta - 1;
        telemetry.totalKills += killDelta - 1;
      }
    } else if (activeTowers.length === 0) {
      recordTelemetryHit(telemetry, {
        towerKey: 'player',
        towerId: 'player',
        towerName: 'Player / Arena',
        damage: dmgDelta,
        killed: killDelta > 0,
        simTime: now,
      });
      if (killDelta > 1) {
        const entry = telemetry.towers.get('player');
        if (entry) entry.kills += killDelta - 1;
        telemetry.totalKills += killDelta - 1;
      }
    } else {
      // Attribute proportionally across firing towers by DPS weight when per-hit events aren't hooked
      const weights = activeTowers.map((t) => {
        const st = waveDefenseTowerStats(t);
        return Math.max(1, (st?.damage || 10) * (st?.rate || 1));
      });
      const sumW = weights.reduce((a, b) => a + b, 0) || 1;
      let killsLeft = killDelta;
      activeTowers.forEach((t, idx) => {
        const share = dmgDelta * (weights[idx] / sumW);
        const takeKill = killsLeft > 0 && idx === 0;
        if (takeKill) killsLeft -= 1;
        recordTelemetryHit(telemetry, {
          towerKey: `tower-${t.id ?? t.slot ?? idx}`,
          towerId: t.towerId || 'tower',
          towerName: t.name || WAVE_DEFENSE_TOWER_BY_ID[t.towerId]?.name || t.towerId || 'Tower',
          slot: t.slot,
          damage: share,
          killed: takeKill,
          simTime: now,
        });
      });
      if (killsLeft > 0) {
        const first = telemetry.towers.get(`tower-${activeTowers[0].id ?? activeTowers[0].slot ?? 0}`);
        if (first) first.kills += killsLeft;
        telemetry.totalKills += killsLeft;
      }
    }
  }
}

export function getTelemetrySummary(telemetry, simTime = null) {
  if (!telemetry) {
    return {
      simTime: 0,
      p95FrameMs: 0,
      avgFrameMs: 0,
      maxFrameMs: 0,
      activeEntities: 0,
      totalDamage: 0,
      rawDamage: 0,
      overkillDamage: 0,
      overkillPct: 0,
      liveDps: 0,
      kills: 0,
      towers: [],
    };
  }
  const now = Math.max(0, Number(simTime ?? telemetry.lastSimTime) || 0);
  const cutoff = now - SANDBOX_TELEMETRY_WINDOW_SEC;
  const elapsedTotal = Math.max(1, Math.min(SANDBOX_TELEMETRY_WINDOW_SEC, now - telemetry.startedAtSim));

  let totalLiveDps = 0;
  const towers = [];
  for (const entry of telemetry.towers.values()) {
    pruneSamples(entry.samples, cutoff);
    const windowDamage = entry.samples.reduce((sum, s) => sum + s.damage, 0);
    const span = Math.max(1, Math.min(SANDBOX_TELEMETRY_WINDOW_SEC, Math.max(elapsedTotal, now - entry.firstAt)));
    const liveDps = windowDamage / span;
    totalLiveDps += liveDps;
    const overkillPct = entry.rawDamage > 0 ? (entry.overkillDamage / entry.rawDamage) * 100 : 0;
    towers.push({
      towerKey: entry.towerKey,
      towerId: entry.towerId,
      towerName: entry.towerName,
      slot: entry.slot,
      totalDamage: Math.round(entry.totalDamage * 10) / 10,
      rawDamage: Math.round(entry.rawDamage * 10) / 10,
      overkillDamage: Math.round(entry.overkillDamage * 10) / 10,
      overkillPct: Math.round(overkillPct * 10) / 10,
      liveDps: Math.round(liveDps * 10) / 10,
      kills: entry.kills,
      hits: entry.hits,
    });
  }
  towers.sort((a, b) => b.totalDamage - a.totalDamage || b.kills - a.kills);

  const frames = telemetry.frameTimesMs;
  const avgFrameMs = frames.length ? frames.reduce((a, b) => a + b, 0) / frames.length : 0;
  const maxFrameMs = frames.length ? Math.max(...frames) : 0;
  const p95FrameMs = computePercentile(frames, 0.95);
  const globalOverkillPct = telemetry.totalRawDamage > 0
    ? (telemetry.totalOverkillDamage / telemetry.totalRawDamage) * 100
    : 0;

  return {
    simTime: Math.round(now * 1000) / 1000,
    p95FrameMs: Math.round(p95FrameMs * 100) / 100,
    avgFrameMs: Math.round(avgFrameMs * 100) / 100,
    maxFrameMs: Math.round(maxFrameMs * 100) / 100,
    activeEntities: telemetry.activeEntities,
    totalDamage: Math.round(telemetry.totalEffectiveDamage * 10) / 10,
    rawDamage: Math.round(telemetry.totalRawDamage * 10) / 10,
    overkillDamage: Math.round(telemetry.totalOverkillDamage * 10) / 10,
    overkillPct: Math.round(globalOverkillPct * 10) / 10,
    liveDps: Math.round(totalLiveDps * 10) / 10,
    kills: telemetry.totalKills,
    towers,
  };
}

// ── Built-in Host Adapters (Wave Defense / Infinitower & Arena / Peta Sumpah) ──

function applyMutatorsToTdEnemy(enemy, request) {
  const tierDef = DIFFICULTY_TIER_MAP[request.difficultyTier] || DIFFICULTY_TIER_MAP.default;
  const tierScale = 1 + Math.max(0, (Number(request.tierLevel) || 1) - 1) * 0.16;
  const mutators = Array.isArray(request.mutators) ? request.mutators : [];
  const eliteMult = request.elite || mutators.includes('elite') ? 1.8 : 1;
  const hasteMult = mutators.includes('haste_surge') ? 1.25 : 1;
  const armorBonus = (tierDef.armorDelta || 0) + (mutators.includes('armored_tide') ? 0.25 : 0);

  enemy.hp = Math.max(1, Math.round(enemy.hp * tierDef.hpMult * tierScale * eliteMult));
  enemy.maxHp = enemy.hp;
  enemy.speed = Math.max(8, enemy.speed * tierDef.speedMult * hasteMult);
  enemy.armor = clamp((enemy.armor || 0) + armorBonus, 0, 0.85);
  enemy.elite = Boolean(request.elite || mutators.includes('elite'));
  enemy.mutators = [...mutators];
  enemy.lane = request.lane || 'auto';
  if (mutators.includes('regen_pact')) {
    enemy.regen = Math.max(enemy.regen || 0, Math.round(enemy.maxHp * 0.03));
    enemy.regenTimer = enemy.regenTimer || 2;
  }
  if (mutators.includes('silenced_spires') && !enemy.disabler) {
    enemy.disabler = { radius: 96, cooldown: 4.5, duration: 2.0, timer: 1.5 };
  }
  return enemy;
}

/**
 * Create a Sandbox host adapter around a Wave Defense / Infinitower match object.
 */
export function createWaveDefenseSandboxAdapter(match, extra = {}) {
  const runContext = enforceSandboxRunContext(extra.runContext || match?.runContext || {});
  if (match && typeof match === 'object') match.runContext = runContext;

  const getMatch = () => (typeof extra.getMatch === 'function' ? extra.getMatch() : match);

  return {
    mode: extra.mode || (match?.infinitower ? 'infinitower' : 'wavedefense'),
    worldWidth: WAVE_DEFENSE_WORLD_W,
    worldHeight: WAVE_DEFENSE_WORLD_H,
    runContext,
    getState() {
      const m = getMatch();
      if (!m) return null;
      return {
        mode: m.infinitower ? 'infinitower' : 'wavedefense',
        ash: m.gold,
        gold: m.gold,
        lives: m.castle?.hp ?? 0,
        maxLives: m.castle?.maxHp ?? 100,
        wave: m.wave,
        totalWaves: m.totalWaves,
        phase: m.phase,
        time: m.time,
        selectedSlot: m.selectedSlot,
        enemies: m.enemies,
        boss: m.enemies?.find((e) => e.boss) || null,
        projectiles: m.projectiles,
        towers: m.towers,
        slots: m.slots,
        stats: m.stats,
      };
    },
    setAsh(amount) {
      const m = getMatch();
      if (!m) return 0;
      m.gold = Math.max(0, Math.floor(Number(amount) || 0));
      extra.onUpdate?.();
      return m.gold;
    },
    addAsh(delta) {
      const m = getMatch();
      if (!m) return 0;
      m.gold = Math.max(0, Math.floor((m.gold || 0) + (Number(delta) || 0)));
      extra.onUpdate?.();
      return m.gold;
    },
    enforceToggles(toggles) {
      const m = getMatch();
      if (!m) return;
      if (toggles.infiniteAsh || toggles.infiniteGold) {
        if (m.gold < 999999) m.gold = 999999;
      }
      if (toggles.infiniteLives || toggles.godMode) {
        if (m.castle) m.castle.hp = m.castle.maxHp;
        if (m.phase === 'ended' && m.result === 'defeat') {
          m.phase = m.enemies?.length ? 'wave' : 'prep';
          m.result = null;
        }
      }
      if (toggles.zeroCooldowns && Array.isArray(m.towers)) {
        for (const tower of m.towers) {
          tower.cooldown = 0;
          tower.disabled = 0;
        }
      }
    },
    buildTower(slotIndex, towerId, toggles = {}) {
      const m = getMatch();
      if (!m) return null;
      const beforeGold = m.gold;
      const free = toggles.freeUpgrades || toggles.instantBuild || toggles.infiniteAsh || toggles.infiniteGold;
      if (free) m.gold = Math.max(m.gold, 999999);
      const tower = waveDefenseBuild(m, slotIndex, towerId);
      if (free && !toggles.infiniteAsh && !toggles.infiniteGold) m.gold = beforeGold;
      extra.onUpdate?.();
      return tower;
    },
    upgradeTower(toggles = {}) {
      const m = getMatch();
      if (!m) return null;
      const beforeGold = m.gold;
      const free = toggles.freeUpgrades || toggles.infiniteAsh || toggles.infiniteGold;
      if (free) m.gold = Math.max(m.gold, 999999);
      const tower = waveDefenseUpgrade(m);
      if (free && !toggles.infiniteAsh && !toggles.infiniteGold) m.gold = beforeGold;
      extra.onUpdate?.();
      return tower;
    },
    stepFrame(dt = SANDBOX_FIXED_DT) {
      const m = getMatch();
      if (!m) return;
      const prevSpeed = m.speed;
      m.speed = 1;
      updateWaveDefense(m, dt);
      m.speed = prevSpeed;
    },
    spawnEnemy(req) {
      const m = getMatch();
      if (!m || !m.map?.path?.length) return null;
      const tdDef = WAVE_DEFENSE_ENEMY_BY_ID[req.id];
      const coreEnemy = ALL_ENEMY_INFO[req.id];
      const coreBoss = ALL_BOSS_INFO[req.id];
      const def = tdDef || (coreBoss
        ? {
            id: req.id,
            name: coreBoss.name || req.id,
            glyph: '♛',
            hp: coreBoss.maxHp || 600,
            speed: coreBoss.speed || 22,
            bounty: coreBoss.ashReward || 80,
            damage: coreBoss.contact || 14,
            armor: 0.2,
            radius: 24,
            color: coreBoss.color || '#ffb36b',
            boss: true,
          }
        : coreEnemy
          ? {
              id: req.id,
              name: coreEnemy.name || req.id,
              glyph: '◈',
              hp: coreEnemy.hp || 60,
              speed: Math.min(85, Math.max(20, (coreEnemy.speed || 60) * 0.65)),
              bounty: coreEnemy.reward || 8,
              damage: Math.max(1, Math.round((coreEnemy.dmg || 8) * 0.3)),
              armor: 0.05,
              radius: 11,
              color: coreEnemy.color || '#d5a36a',
              boss: false,
            }
          : null);
      if (!def) return null;
      const start = m.map.path[0];
      const laneOffset = req.lane === 'lane-2' ? 14 : req.lane === 'lane-1' ? -14 : 0;
      const enemy = {
        id: m.nextId++,
        type: def.id,
        name: def.name,
        glyph: def.glyph || '◈',
        boss: !!def.boss,
        x: start.x,
        y: start.y + laneOffset,
        radius: def.radius || 11,
        color: def.color || '#d5a36a',
        hp: def.hp || 60,
        maxHp: def.hp || 60,
        speed: def.speed || 40,
        bounty: def.bounty || 8,
        damage: def.damage || 2,
        armor: def.armor || 0,
        armorAura: def.armorAura || 0,
        armorBonus: 0,
        markTimer: 0,
        healAura: def.healAura || 0,
        healTimer: 1.4,
        hasteAura: def.hasteAura || 0,
        hasteBonus: 0,
        slowImmune: !!def.slowImmune,
        slowTimer: 0,
        slowFactor: 1,
        poisonTimer: 0,
        poisonDps: 0,
        stunTimer: 0,
        shred: 0,
        shredTimer: 0,
        regen: def.regen || 0,
        regenTimer: 2,
        disabler: def.disabler ? { ...def.disabler, timer: def.disabler.cooldown * 0.6 } : null,
        fieldSlow: 0,
        blink: def.blink || null,
        blinkTimer: def.blink ? def.blink.interval * 0.6 : 0,
        deathBlind: def.deathBlind || null,
        toll: def.toll || 0,
        summon: def.summon || null,
        summonTimer: def.summon ? def.summon.cooldown : 0,
        summoned: false,
        pathIndex: 1,
        traveled: 0,
        dead: false,
        leaked: false,
        angle: 0,
      };
      applyMutatorsToTdEnemy(enemy, req);
      m.enemies.push(enemy);
      if (m.phase === 'prep') m.phase = 'wave';
      m.stats.spawned += 1;
      if (enemy.boss) extra.onBossAppear?.(enemy.type, enemy);
      extra.onUpdate?.();
      return enemy;
    },
    clearEnemies() {
      const m = getMatch();
      if (!m) return;
      m.enemies.length = 0;
      m.spawnQueue.length = 0;
      m.splitQueue.length = 0;
      m.projectiles.length = 0;
      extra.onUpdate?.();
    },
    triggerBossEntrance(bossId) {
      const m = getMatch();
      if (!m) return null;
      const chosen = bossId && (WAVE_DEFENSE_ENEMY_BY_ID[bossId] || ALL_BOSS_INFO[bossId])
        ? bossId
        : (WAVE_DEFENSE_BOSSES[0]?.id || 'bone_colossus');
      return this.spawnEnemy({ id: chosen, source: WAVE_DEFENSE_ENEMY_BY_ID[chosen] ? 'td_boss' : 'boss', count: 1, interval: 0.25, difficultyTier: 'default', tierLevel: 1, elite: false, mutators: [], lane: 'auto' });
    },
    jumpToWave(waveNum) {
      const m = getMatch();
      if (!m) return false;
      const target = intClamp(waveNum, 1, m.totalWaves || 999);
      m.wave = Math.max(0, target - 1);
      m.phase = 'prep';
      m.prepTimer = 0;
      m.enemies.length = 0;
      m.projectiles.length = 0;
      m.spawnQueue.length = 0;
      const ok = waveDefenseNextWave(m);
      extra.onUpdate?.();
      return ok;
    },
    maxUpgradeTower(slotOrId, branch = '3A') {
      const m = getMatch();
      if (!m) return null;
      const tower = (slotOrId && typeof slotOrId === 'object')
        ? m.towers.find((t) => t.id === slotOrId.id || t.slot === slotOrId.slot)
        : (m.towers.find((t) => t.slot === slotOrId)
          || m.towers.find((t) => t.id === slotOrId)
          || (m.selectedSlot >= 0 ? m.towers.find((t) => t.slot === m.selectedSlot) : null));
      if (!tower) return null;
      tower.level = WAVE_DEFENSE_MAX_TOWER_LEVEL;
      tower.tier3Branch = branch === '3B' ? '3B' : '3A';
      tower.branch = tower.tier3Branch;
      tower.sandboxMaxed = true;
      tower.disabled = 0;
      if (typeof extra.applyTowerBranch === 'function') {
        extra.applyTowerBranch(tower, tower.tier3Branch, m);
      }
      extra.onUpdate?.();
      return tower;
    },
    relocateTower(fromSlotOrId, toSlotIndex) {
      const m = getMatch();
      if (!m) return false;
      const tower = (fromSlotOrId && typeof fromSlotOrId === 'object')
        ? m.towers.find((t) => t.id === fromSlotOrId.id || t.slot === fromSlotOrId.slot)
        : (m.towers.find((t) => t.slot === fromSlotOrId) || m.towers.find((t) => t.id === fromSlotOrId));
      const dest = m.slots[Number(toSlotIndex)];
      if (!tower || !dest || dest.towerId !== null) return false;
      const prev = m.slots[tower.slot];
      if (prev) prev.towerId = null;
      dest.towerId = tower.id;
      tower.slot = dest.index;
      tower.x = dest.x;
      tower.y = dest.y;
      m.selectedSlot = dest.index;
      extra.onUpdate?.();
      return true;
    },
    wipeAllTowers() {
      const m = getMatch();
      if (!m) return;
      m.towers.length = 0;
      for (const slot of m.slots) slot.towerId = null;
      m.selectedSlot = -1;
      extra.onUpdate?.();
    },
    getTowerStats(tower) {
      return waveDefenseTowerStats(tower);
    },
  };
}

/**
 * Create a Sandbox host adapter around an AshenGame instance (Arena / Peta Sumpah).
 */
export function createArenaSandboxAdapter(game, extra = {}) {
  const runContext = enforceSandboxRunContext(extra.runContext || game?.runContext || {});
  if (game && typeof game === 'object') game.runContext = runContext;

  const getGame = () => (typeof extra.getGame === 'function' ? extra.getGame() : game);

  return {
    mode: extra.mode || 'arena',
    worldWidth: WORLD_W,
    worldHeight: FLOOR_Y + 70,
    runContext,
    getState() {
      const g = getGame();
      if (!g) return null;
      return {
        mode: extra.mode || 'arena',
        ash: g.ash ?? 0,
        gold: g.ash ?? 0,
        lives: g.player?.hp ?? 0,
        maxLives: g.player?.maxHp ?? 100,
        wave: (g.roomIndex ?? 0) + 1,
        totalWaves: 10,
        phase: g.state,
        time: g.time ?? 0,
        enemies: g.enemies || [],
        boss: g.boss || null,
        projectiles: g.projectiles || [],
        towers: [],
        slots: [],
        stats: { damage: g.damageDealt || 0, kills: g.kills || 0 },
      };
    },
    setAsh(amount) {
      const g = getGame();
      if (!g) return 0;
      g.ash = Math.max(0, Math.floor(Number(amount) || 0));
      extra.onUpdate?.();
      return g.ash;
    },
    addAsh(delta) {
      const g = getGame();
      if (!g) return 0;
      g.ash = Math.max(0, Math.floor((g.ash || 0) + (Number(delta) || 0)));
      extra.onUpdate?.();
      return g.ash;
    },
    enforceToggles(toggles) {
      const g = getGame();
      if (!g || !g.player) return;
      if (toggles.infiniteAsh || toggles.infiniteGold) {
        if ((g.ash || 0) < 999999) g.ash = 999999;
      }
      if (toggles.infiniteLives || toggles.godMode) {
        g.player.hp = g.player.maxHp;
        g.player.flasks = g.player.maxFlasks;
        g.player.invuln = Math.max(g.player.invuln || 0, 0.2);
        if (g.state === 'dead') g.state = 'playing';
      }
      if (toggles.zeroCooldowns) {
        g.player.dashCooldown = 0;
        g.player.abilityCooldown = 0;
        g.player.weaponSkillCooldown = 0;
        g.player.consumeCooldown = 0;
        g.player.overdriveSpellCooldown = 0;
        g.player.phaseShiftCooldown = 0;
        g.inkSeveranceCooldown = 0;
      }
    },
    stepFrame(dt = SANDBOX_FIXED_DT) {
      const g = getGame();
      if (typeof extra.stepFrame === 'function') {
        extra.stepFrame(dt);
        return;
      }
      g?.update?.(dt, extra.input || {});
    },
    spawnEnemy(req) {
      const g = getGame();
      if (!g) return null;
      const tierDef = DIFFICULTY_TIER_MAP[req.difficultyTier] || DIFFICULTY_TIER_MAP.default;
      const x = clamp((g.player?.x ?? 240) + 260 + ((req.batchIndex || 0) % 5) * 44, 80, WORLD_W - 120);
      if (req.source === 'boss' || ALL_BOSS_INFO[req.id]) {
        const b = g.spawnBoss?.(req.id, { maxHp: Math.round((ALL_BOSS_INFO[req.id]?.maxHp || 400) * tierDef.hpMult) });
        if (b) extra.onBossAppear?.(req.id, b);
        extra.onUpdate?.();
        return b;
      }
      const mutators = Array.isArray(req.mutators) ? req.mutators : [];
      const hpScale = tierDef.hpMult * (mutators.includes('armored_tide') ? 1.25 : 1);
      const speedScale = tierDef.speedMult * (mutators.includes('haste_surge') ? 1.25 : 1);
      const e = g.spawnEnemy?.({
        type: ALL_ENEMY_INFO[req.id] ? req.id : 'crawler',
        x,
        minX: 40,
        maxX: WORLD_W - 60,
        elite: req.elite || mutators.includes('elite'),
        hpScale,
        speedScale,
      });
      extra.onUpdate?.();
      return e;
    },
    clearEnemies() {
      const g = getGame();
      if (!g) return;
      if (Array.isArray(g.enemies)) g.enemies.length = 0;
      g.boss = null;
      if (Array.isArray(g.projectiles)) g.projectiles.length = 0;
      extra.onUpdate?.();
    },
    triggerBossEntrance(bossId) {
      const g = getGame();
      if (!g) return null;
      const chosen = bossId && ALL_BOSS_INFO[bossId] ? bossId : 'warden';
      return this.spawnEnemy({ id: chosen, source: 'boss', difficultyTier: 'default', tierLevel: 1, elite: false, mutators: [], lane: 'auto' });
    },
    jumpToWave(waveNum) {
      const g = getGame();
      if (typeof extra.jumpToWave === 'function') return extra.jumpToWave(waveNum);
      if (typeof g?.loadRoom === 'function') {
        g.loadRoom(Math.max(0, intClamp(waveNum, 1, 100) - 1));
        extra.onUpdate?.();
        return true;
      }
      return false;
    },
    maxUpgradeTower: null,
    relocateTower: null,
    wipeAllTowers: null,
  };
}

// ── Main Sandbox Controller ────────────────────────────────────────────────

export function createSandboxController(hostApi = {}, options = {}) {
  const storage = options.storage || null;
  const nowFn = typeof options.now === 'function' ? options.now : () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  let adapter = normalizeHostApi(hostApi);
  let runContext = enforceSandboxRunContext(adapter.runContext || hostApi?.runContext || {});
  adapter.runContext = runContext;

  const catalog = buildSpawnerCatalog({
    extraEnemies: adapter.extraEnemies,
    extraBosses: adapter.extraBosses,
    includeWaveDefense: adapter.includeWaveDefense !== false,
  });

  const telemetry = createTelemetryState();
  let presetsState = loadSandboxPresets(storage);

  const state = {
    mode: adapter.mode || 'wavedefense',
    toggles: defaultSandboxToggles(),
    speed: 1,
    accumulator: 0,
    simTime: 0,
    frameCount: 0,
    spawner: defaultSandboxSpawnerConfig(),
    spawnQueue: [],
    towerActionMode: 'inspect',
    relocateSourceSlot: -1,
    jumpWave: 1,
    customAshAmount: 1000,
    lastStatusMessage: '',
  };

  function normalizeHostApi(raw) {
    if (!raw || typeof raw !== 'object') return { mode: 'wavedefense' };
    if (raw.match && typeof raw.match === 'object' && typeof raw.stepFrame !== 'function') {
      return { ...createWaveDefenseSandboxAdapter(raw.match, raw), ...raw };
    }
    if (raw.game && typeof raw.game === 'object' && typeof raw.stepFrame !== 'function') {
      return { ...createArenaSandboxAdapter(raw.game, raw), ...raw };
    }
    return { ...raw };
  }

  function applyContinuousRules() {
    adapter.enforceToggles?.(state.toggles);
  }

  function executeSingleFixedStep() {
    const t0 = nowFn();
    state.simTime += SANDBOX_FIXED_DT;
    state.frameCount += 1;
    applyContinuousRules();
    tickSpawnerQueue(state.spawnQueue, state.simTime, (payload) => {
      adapter.spawnEnemy?.(payload);
    });
    adapter.stepFrame?.(SANDBOX_FIXED_DT);
    applyContinuousRules();
    const snap = adapter.getState?.();
    if (snap) syncTelemetryFromHost(telemetry, snap, state.simTime);
    const t1 = nowFn();
    recordTelemetryFrame(telemetry, Math.max(0, t1 - t0));
  }

  return {
    get runContext() {
      return runContext;
    },
    get catalog() {
      return catalog;
    },
    attach(nextHostApi) {
      adapter = normalizeHostApi(nextHostApi);
      runContext = enforceSandboxRunContext(adapter.runContext || nextHostApi?.runContext || runContext);
      adapter.runContext = runContext;
      state.mode = adapter.mode || state.mode;
      applyContinuousRules();
      return this;
    },
    detach() {
      state.spawnQueue.length = 0;
      state.relocateSourceSlot = -1;
      state.towerActionMode = 'inspect';
    },

    // Progression isolation API
    isIsolated: () => isSandboxRun(runContext),
    canGrantAchievement: () => canGrantAchievement(runContext),
    canGrantStoreReward: () => canGrantStoreReward(runContext),
    canUnlockCampaign: () => canUnlockCampaign(runContext),
    canWriteLeaderboard: () => canWriteLeaderboard(runContext),
    canWriteProgressSave: () => canWriteProgressSave(runContext),
    guardAction: (category, fn, fallback = null) => guardProgressionAction(runContext, category, fn, fallback),

    // Economy & survival toggles
    setToggle(key, value) {
      if (!(key in state.toggles)) return false;
      const next = Boolean(value);
      state.toggles[key] = next;
      if (key === 'infiniteAsh' || key === 'infiniteGold') {
        state.toggles.infiniteAsh = next;
        state.toggles.infiniteGold = next;
        adapter.setInfiniteResources?.(next);
      } else if (key === 'infiniteLives' || key === 'godMode') {
        state.toggles.infiniteLives = next;
        state.toggles.godMode = next;
        adapter.setInfiniteLives?.(next);
      } else if (key === 'freeUpgrades') {
        adapter.setFreeUpgrades?.(next);
      } else if (key === 'instantBuild') {
        adapter.setInstantBuild?.(next);
      } else if (key === 'zeroCooldowns') {
        adapter.setZeroCooldowns?.(next);
      } else if (key === 'showRangeOverlay' || key === 'showTargetingOverlay') {
        adapter.setOverlays?.({
          range: state.toggles.showRangeOverlay,
          targeting: state.toggles.showTargetingOverlay,
        });
      }
      applyContinuousRules();
      return true;
    },
    toggle(key) {
      if (!(key in state.toggles)) return false;
      return this.setToggle(key, !state.toggles[key]);
    },
    setCustomAshAmount(amount) {
      state.customAshAmount = intClamp(amount, 0, 1e9);
      return state.customAshAmount;
    },
    setAsh(amount) {
      const clean = intClamp(amount, 0, 1e9);
      return adapter.setAsh ? adapter.setAsh(clean) : clean;
    },
    addAsh(delta) {
      const clean = Math.floor(Number(delta) || 0);
      return adapter.addAsh ? adapter.addAsh(clean) : clean;
    },
    resetAsh(amount = 0) {
      state.toggles.infiniteAsh = false;
      state.toggles.infiniteGold = false;
      adapter.setInfiniteResources?.(false);
      return this.setAsh(amount);
    },

    // Simulation speed & 120 Hz fixed stepping
    setSpeed(speed) {
      const snapped = normalizeSandboxSpeed(speed);
      state.speed = snapped;
      adapter.setSpeed?.(snapped);
      return snapped;
    },
    pause() {
      return this.setSpeed(0);
    },
    resume(speed = 1) {
      return this.setSpeed(speed > 0 ? speed : 1);
    },
    stepOneFrame() {
      executeSingleFixedStep();
      return {
        simTime: state.simTime,
        frameCount: state.frameCount,
        dt: SANDBOX_FIXED_DT,
      };
    },
    tick(rawDt) {
      const dt = Math.max(0, Math.min(0.25, Number(rawDt) || 0));
      applyContinuousRules();
      if (state.speed <= 0 || dt <= 0) {
        const snap = adapter.getState?.();
        if (snap) syncTelemetryFromHost(telemetry, snap, state.simTime);
        return { steps: 0, simTime: state.simTime, speed: state.speed };
      }
      state.accumulator += dt * state.speed;
      let steps = 0;
      while (state.accumulator >= SANDBOX_FIXED_DT - 1e-9 && steps < SANDBOX_MAX_SUBSTEPS) {
        state.accumulator -= SANDBOX_FIXED_DT;
        if (state.accumulator < 0) state.accumulator = 0;
        executeSingleFixedStep();
        steps += 1;
      }
      if (steps >= SANDBOX_MAX_SUBSTEPS) {
        state.accumulator = Math.min(state.accumulator, SANDBOX_FIXED_DT);
      }
      return { steps, simTime: state.simTime, speed: state.speed };
    },

    // Spawner
    searchCatalog(query = '', opts = {}) {
      return searchSpawnerCatalog(catalog, { query, ...opts });
    },
    setSpawnerConfig(patch = {}) {
      state.spawner = sanitizeSandboxSpawnerConfig({ ...state.spawner, ...patch });
      return state.spawner;
    },
    spawnNow(overrideReq = null) {
      const req = normalizeSpawnRequest(overrideReq ? { ...state.spawner, ...overrideReq } : state.spawner);
      const batch = enqueueSpawnBatch(state.spawnQueue, req, state.simTime);
      const spawned = tickSpawnerQueue(state.spawnQueue, state.simTime, (payload) => {
        adapter.spawnEnemy?.(payload);
      });
      state.lastStatusMessage = `Queued ${req.count}× ${req.selectedId} (${spawned.length} spawned immediately)`;
      return { batch, spawned };
    },
    clearAllEnemies() {
      state.spawnQueue.length = 0;
      adapter.clearEnemies?.();
      state.lastStatusMessage = 'Cleared all enemies';
      return true;
    },
    triggerBossEntrance(bossId = null) {
      const chosen = bossId || (ALL_BOSS_INFO[state.spawner.selectedId] || WAVE_DEFENSE_ENEMY_BY_ID[state.spawner.selectedId]?.boss
        ? state.spawner.selectedId
        : null);
      const spawned = adapter.triggerBossEntrance?.(chosen);
      state.lastStatusMessage = `Boss entrance: ${chosen || 'default'}`;
      return spawned;
    },
    setJumpWave(waveNum) {
      state.jumpWave = intClamp(waveNum, 1, 999);
      return state.jumpWave;
    },
    jumpToWave(waveNum = state.jumpWave) {
      const target = intClamp(waveNum, 1, 999);
      state.jumpWave = target;
      const ok = adapter.jumpToWave?.(target);
      state.lastStatusMessage = `Jumped to Wave ${target}`;
      return ok;
    },

    // Tower & Arena manipulation
    setTowerActionMode(mode) {
      if (['inspect', 'max3a', 'max3b', 'relocate'].includes(mode)) {
        state.towerActionMode = mode;
        if (mode !== 'relocate') state.relocateSourceSlot = -1;
      }
      return state.towerActionMode;
    },
    instantMaxTower(slotOrId, branch = '3A') {
      if (typeof adapter.maxUpgradeTower !== 'function') return null;
      const b = branch === '3B' ? '3B' : '3A';
      const tower = adapter.maxUpgradeTower(slotOrId, b);
      if (tower) state.lastStatusMessage = `Maxed ${tower.towerId || 'tower'} (${b})`;
      return tower;
    },
    relocateTower(fromSlotOrId, toSlotIndex) {
      if (typeof adapter.relocateTower !== 'function') return false;
      const ok = adapter.relocateTower(fromSlotOrId, toSlotIndex);
      if (ok) {
        state.relocateSourceSlot = -1;
        state.lastStatusMessage = `Relocated tower to slot ${Number(toSlotIndex) + 1}`;
      }
      return ok;
    },
    handleSlotClick(slotIndex) {
      const snap = adapter.getState?.();
      const slot = snap?.slots?.find((s) => s.index === slotIndex);
      if (!slot) return { handled: false };

      if (state.towerActionMode === 'max3a' && slot.towerId !== null) {
        const tower = this.instantMaxTower(slot.index, '3A');
        return { handled: true, action: 'max3a', tower };
      }
      if (state.towerActionMode === 'max3b' && slot.towerId !== null) {
        const tower = this.instantMaxTower(slot.index, '3B');
        return { handled: true, action: 'max3b', tower };
      }
      if (state.towerActionMode === 'relocate') {
        if (state.relocateSourceSlot < 0) {
          if (slot.towerId !== null) {
            state.relocateSourceSlot = slot.index;
            state.lastStatusMessage = `Select empty slot to place tower from slot ${slot.index + 1}`;
            return { handled: true, action: 'relocate_pick', slot: slot.index };
          }
          return { handled: false };
        }
        if (slot.towerId === null) {
          const ok = this.relocateTower(state.relocateSourceSlot, slot.index);
          return { handled: true, action: 'relocate_move', ok };
        }
        state.relocateSourceSlot = slot.index;
        return { handled: true, action: 'relocate_repick', slot: slot.index };
      }
      return { handled: false };
    },
    wipeAllTowers() {
      adapter.wipeAllTowers?.();
      state.relocateSourceSlot = -1;
      state.lastStatusMessage = 'Wiped all towers';
      return true;
    },
    buildFreeOrStandard(slotIndex, towerId) {
      if (typeof adapter.buildTower === 'function') {
        return adapter.buildTower(slotIndex, towerId, state.toggles);
      }
      return null;
    },
    getOverlayData() {
      const snap = adapter.getState?.();
      if (!snap) return { showRange: false, showTargeting: false, ranges: [], targets: [] };
      const towers = Array.isArray(snap.towers) ? snap.towers : [];
      const enemies = Array.isArray(snap.enemies) ? snap.enemies : [];
      const ranges = [];
      const targets = [];
      if (state.toggles.showRangeOverlay || state.toggles.showTargetingOverlay) {
        for (const tower of towers) {
          const stats = adapter.getTowerStats?.(tower) || waveDefenseTowerStats(tower);
          const range = stats?.range || 0;
          if (state.toggles.showRangeOverlay && range > 0) {
            ranges.push({
              id: tower.id,
              x: tower.x,
              y: tower.y,
              range,
              color: stats?.color || '#d6b16f',
            });
          }
          if (state.toggles.showTargetingOverlay && range > 0 && enemies.length > 0) {
            let best = null;
            let bestDist = Infinity;
            for (const e of enemies) {
              if (e.dead) continue;
              const d = Math.hypot((e.x || 0) - (tower.x || 0), (e.y || 0) - (tower.y || 0));
              if (d <= range && d < bestDist) {
                bestDist = d;
                best = e;
              }
            }
            if (best) {
              targets.push({
                fromX: tower.x,
                fromY: tower.y - 8,
                toX: best.x,
                toY: best.y,
                color: stats?.color || '#ffd166',
              });
            }
          }
        }
      }
      return {
        worldWidth: adapter.worldWidth || WAVE_DEFENSE_WORLD_W,
        worldHeight: adapter.worldHeight || WAVE_DEFENSE_WORLD_H,
        showRange: state.toggles.showRangeOverlay,
        showTargeting: state.toggles.showTargetingOverlay,
        ranges,
        targets,
      };
    },

    // Telemetry
    recordHit(hitData) {
      return recordTelemetryHit(telemetry, { simTime: state.simTime, ...hitData });
    },
    recordFrameMs(ms) {
      return recordTelemetryFrame(telemetry, ms);
    },
    resetTelemetry() {
      telemetry.startedAtSim = state.simTime;
      telemetry.lastSimTime = state.simTime;
      telemetry.frameTimesMs.length = 0;
      telemetry.towers.clear();
      telemetry.totalRawDamage = 0;
      telemetry.totalEffectiveDamage = 0;
      telemetry.totalOverkillDamage = 0;
      telemetry.totalKills = 0;
      const snap = adapter.getState?.();
      telemetry.lastHostDamage = Number(snap?.stats?.damage ?? snap?.damageDealt ?? 0);
      telemetry.lastHostKills = Number(snap?.stats?.kills ?? snap?.kills ?? 0);
      return true;
    },
    getTelemetry() {
      const snap = adapter.getState?.();
      if (snap) syncTelemetryFromHost(telemetry, snap, state.simTime);
      return getTelemetrySummary(telemetry, state.simTime);
    },

    // Presets (isolated to ashen-vow-sandbox-v1)
    listPresets() {
      return presetsState.presets;
    },
    savePreset(name) {
      const res = upsertSandboxPreset(presetsState, {
        name,
        toggles: state.toggles,
        speed: state.speed,
        spawner: state.spawner,
        customAsh: state.customAshAmount,
      }, storage);
      presetsState = res.state;
      state.lastStatusMessage = `Saved preset "${res.preset.name}"`;
      return res.preset;
    },
    loadPreset(presetId) {
      const found = presetsState.presets.find((p) => p.id === presetId);
      if (!found) return null;
      presetsState.activePresetId = found.id;
      for (const [k, v] of Object.entries(found.toggles)) {
        this.setToggle(k, v);
      }
      this.setSpeed(found.speed);
      this.setSpawnerConfig(found.spawner);
      state.customAshAmount = found.customAsh;
      state.lastStatusMessage = `Loaded preset "${found.name}"`;
      return found;
    },
    deletePreset(presetId) {
      presetsState = deleteSandboxPreset(presetsState, presetId, storage);
      return presetsState.presets;
    },

    getState() {
      const hostSnap = adapter.getState?.();
      return {
        isSandbox: true,
        saveKey: SANDBOX_SAVE_KEY,
        runContext: { ...runContext },
        mode: state.mode,
        toggles: { ...state.toggles },
        speed: state.speed,
        simTime: state.simTime,
        frameCount: state.frameCount,
        spawner: { ...state.spawner, mutators: [...state.spawner.mutators] },
        queuedSpawns: state.spawnQueue.reduce((sum, b) => sum + b.remaining, 0),
        towerActionMode: state.towerActionMode,
        relocateSourceSlot: state.relocateSourceSlot,
        jumpWave: state.jumpWave,
        customAshAmount: state.customAshAmount,
        lastStatusMessage: state.lastStatusMessage,
        host: hostSnap,
        telemetry: this.getTelemetry(),
        presets: presetsState.presets,
      };
    },
  };
}
