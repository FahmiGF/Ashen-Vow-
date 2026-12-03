// Ashen Vow v0.48.0 — Defense Difficulty Scaling Matrix & Mutators
// Pure deterministic scaling rules shared across Wave Defense, Infinitower,
// Sandbox overrides, and Node simulation benchmarks.

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const num = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);

export const DEFENSE_DIFFICULTY_SCHEMA = 1;
export const DEFENSE_BASE_STARTING_ASH = 270;
export const DEFENSE_BASE_LIVES = 20;
export const DEFENSE_BASE_CASTLE_HP = 120;

/**
 * Mulberry32 deterministic PRNG compatible with wavedefense.js replays.
 */
export function createDefenseRng(seed = 1) {
  let state = (Number(seed) >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEFENSE_DIFFICULTIES = [
  {
    id: 'pilgrim',
    name: 'Pilgrim',
    label: 'PILGRIM',
    tierLabel: 'Easy',
    legacyId: 'squire',
    badgeColor: '#7fc98c',
    desc: 'Forgiving entry tier: 0.75x mob HP, -15% armor, slower spacing, +25% starting Ash, 85% sell refund, 30 lives.',
    hpScale: 0.75,
    hpGrowthPerWave: 0,
    armorOffset: -0.15,
    mobRegenPctPer2s: 0,
    speedScale: 0.9,
    speedCap: 1.0,
    spacingScale: 1.25,
    densityScale: 0.85,
    mixedFlanks: false,
    twinLaneSurges: false,
    startingAshScale: 1.25,
    bountyScale: 1.15,
    dividendScale: 1.1,
    towerCostScale: 0.9,
    dynamicInflation: 0,
    sellRefundRate: 0.85,
    lives: 30,
    castleHp: 150,
    mobLeakLives: 1,
    bossLeakLives: 5,
    bossLeakDefeat: false,
    bossPhases: 1,
    bossMode: 'telegraphed_slow',
    bossSpawnsAdds: false,
    bossTowerDisrupt: false,
    bossEnrage: false,
    dualBoss: false,
    mutatorLinkedLives: false,
    scoreMultiplier: 0.85,
  },
  {
    id: 'vowbound',
    name: 'Vowbound',
    label: 'VOWBOUND',
    tierLabel: 'Normal',
    legacyId: 'knight',
    badgeColor: '#e2bd72',
    desc: 'Standard Ashen Vow balance: 1.0x HP/speed/cost, 75% sell refund, 2-phase bosses, 20 lives (-10 on boss leak).',
    hpScale: 1.0,
    hpGrowthPerWave: 0,
    armorOffset: 0,
    mobRegenPctPer2s: 0,
    speedScale: 1.0,
    speedCap: 1.15,
    spacingScale: 1.0,
    densityScale: 1.0,
    mixedFlanks: false,
    twinLaneSurges: false,
    startingAshScale: 1.0,
    bountyScale: 1.0,
    dividendScale: 1.0,
    towerCostScale: 1.0,
    dynamicInflation: 0,
    sellRefundRate: 0.75,
    lives: 20,
    castleHp: 120,
    mobLeakLives: 1,
    bossLeakLives: 10,
    bossLeakDefeat: false,
    bossPhases: 2,
    bossMode: 'two_phase',
    bossSpawnsAdds: false,
    bossTowerDisrupt: false,
    bossEnrage: false,
    dualBoss: false,
    mutatorLinkedLives: false,
    scoreMultiplier: 1.0,
  },
  {
    id: 'ashborn',
    name: 'Ashborn',
    label: 'ASHBORN',
    tierLabel: 'Hard',
    legacyId: 'warlord',
    badgeColor: '#e68c53',
    desc: 'Tighter packs and armored surges: 1.35x HP, +20% armor, 1.1x speed, 70% refund, 2-3 phase bosses with adds, 15 lives.',
    hpScale: 1.35,
    hpGrowthPerWave: 0.015,
    armorOffset: 0.2,
    mobRegenPctPer2s: 0,
    speedScale: 1.1,
    speedCap: 1.25,
    spacingScale: 0.85,
    densityScale: 1.15,
    mixedFlanks: false,
    twinLaneSurges: false,
    startingAshScale: 0.9,
    bountyScale: 0.95,
    dividendScale: 0.95,
    towerCostScale: 1.05,
    dynamicInflation: 0,
    sellRefundRate: 0.7,
    lives: 15,
    castleHp: 100,
    mobLeakLives: 1,
    bossLeakLives: 15,
    bossLeakDefeat: false,
    bossPhases: 3,
    bossMode: 'phases_and_adds',
    bossSpawnsAdds: true,
    bossTowerDisrupt: false,
    bossEnrage: false,
    dualBoss: false,
    mutatorLinkedLives: false,
    scoreMultiplier: 1.25,
  },
  {
    id: 'riftforged',
    name: 'Riftforged',
    label: 'RIFTFORGED',
    tierLabel: 'Nightmare',
    legacyId: 'eternal',
    badgeColor: '#c77dff',
    desc: 'Relentless siege: 1.8x HP, +35% armor + regen, 1.2x mixed flanks, 60% refund, 3-phase tower-disrupting bosses, boss leak = defeat.',
    hpScale: 1.8,
    hpGrowthPerWave: 0.03,
    armorOffset: 0.35,
    mobRegenPctPer2s: 0.02,
    speedScale: 1.2,
    speedCap: 1.32,
    spacingScale: 0.78,
    densityScale: 1.25,
    mixedFlanks: true,
    twinLaneSurges: false,
    startingAshScale: 0.85,
    bountyScale: 0.85,
    dividendScale: 0.9,
    towerCostScale: 1.15,
    dynamicInflation: 0,
    sellRefundRate: 0.6,
    lives: 10,
    castleHp: 80,
    mobLeakLives: 1,
    bossLeakLives: 10,
    bossLeakDefeat: true,
    bossPhases: 3,
    bossMode: 'tower_disrupt',
    bossSpawnsAdds: true,
    bossTowerDisrupt: true,
    bossEnrage: false,
    dualBoss: false,
    mutatorLinkedLives: false,
    scoreMultiplier: 1.6,
  },
  {
    id: 'overdrive',
    name: 'Overdrive',
    label: 'OVERDRIVE',
    tierLabel: 'Endless+',
    legacyId: 'eternal',
    badgeColor: '#ff5d73',
    desc: 'Exponential +8%/wave scaling, 1.25x speed cap + twin-lane surges, dynamic cost inflation, enraging dual-bosses, 1-5 mutator-linked lives.',
    hpScale: 1.25,
    hpGrowthPerWave: 0.08,
    exponentialWaveGrowth: 1.08,
    armorOffset: 0.25,
    mobRegenPctPer2s: 0.015,
    speedScale: 1.15,
    speedCap: 1.25,
    spacingScale: 0.72,
    densityScale: 1.35,
    mixedFlanks: true,
    twinLaneSurges: true,
    startingAshScale: 1.0,
    bountyScale: 0.9,
    dividendScale: 1.15,
    towerCostScale: 1.15,
    dynamicInflation: 0.02,
    sellRefundRate: 0.65,
    lives: 5,
    castleHp: 75,
    mobLeakLives: 1,
    bossLeakLives: 5,
    bossLeakDefeat: true,
    bossPhases: 3,
    bossMode: 'enrage_dual_boss',
    bossSpawnsAdds: true,
    bossTowerDisrupt: true,
    bossEnrage: true,
    dualBoss: true,
    mutatorLinkedLives: true,
    scoreMultiplier: 2.0,
  },
];

export const DEFENSE_DIFFICULTY_BY_ID = Object.fromEntries(
  DEFENSE_DIFFICULTIES.map((entry) => [entry.id, entry]),
);

export const LEGACY_TO_DEFENSE_DIFFICULTY = {
  squire: 'pilgrim',
  knight: 'vowbound',
  warlord: 'ashborn',
  eternal: 'riftforged',
};

export const DEFENSE_TO_LEGACY_DIFFICULTY = {
  pilgrim: 'squire',
  vowbound: 'knight',
  ashborn: 'warlord',
  riftforged: 'eternal',
  overdrive: 'eternal',
};

export const DEFENSE_MUTATORS = [
  {
    id: 'armored_tide',
    name: 'Armored Tide',
    tag: 'ARMOR',
    color: '#9aa8bd',
    desc: 'All enemies gain +18% flat Armor and +15% HP; +15% kill bounty.',
    effects: { armorOffset: 0.18, hpScale: 1.15, bountyScale: 1.15, scoreBonus: 0.15 },
  },
  {
    id: 'silenced_spires',
    name: 'Silenced Spires',
    tag: 'DISRUPT',
    color: '#c77dff',
    desc: 'Every 14s a Rift pulse silences 1-2 towers for 2.0s; +20% wave-clear dividends.',
    effects: { silenceInterval: 14, silenceCount: 2, silenceDuration: 2.0, dividendScale: 1.2, scoreBonus: 0.2 },
  },
  {
    id: 'ash_famine',
    name: 'Ash Famine',
    tag: 'ECON',
    color: '#d9915b',
    desc: 'Starting Ash -20%, kill bounty -15%, sell refund -10%; +25% score multiplier.',
    effects: { startingAshScale: 0.8, bountyScale: 0.85, sellRefundDelta: -0.1, scoreBonus: 0.25 },
  },
  {
    id: 'haste_surge',
    name: 'Haste Surge',
    tag: 'SPEED',
    color: '#63d2b4',
    desc: 'Enemies move 18% faster with 15% tighter pack spacing; +15% bounty.',
    effects: { speedScale: 1.18, spacingScale: 0.85, bountyScale: 1.15, scoreBonus: 0.15 },
  },
  {
    id: 'glass_bastion',
    name: 'Glass Bastion',
    tag: 'RISK',
    color: '#ff6f7d',
    desc: 'Starting lives reduced by 40% (min 1), towers deal +25% damage.',
    effects: { livesScale: 0.6, towerDamageScale: 1.25, scoreBonus: 0.2 },
  },
  {
    id: 'twin_vanguard',
    name: 'Twin Vanguard',
    tag: 'BOSS',
    color: '#f2c166',
    desc: 'Boss waves deploy a second vanguard escort and +30% boss bounty.',
    effects: { twinLaneSurges: true, bossBountyScale: 1.3, scoreBonus: 0.25 },
  },
];

export const DEFENSE_MUTATOR_BY_ID = Object.fromEntries(
  DEFENSE_MUTATORS.map((entry) => [entry.id, entry]),
);

/**
 * Resolve either a v0.48 tier id (pilgrim..overdrive) or a v0.47 legacy id (squire..eternal).
 */
export function resolveDefenseDifficulty(id = 'vowbound') {
  const key = String(id || 'vowbound').toLowerCase();
  if (DEFENSE_DIFFICULTY_BY_ID[key]) return DEFENSE_DIFFICULTY_BY_ID[key];
  const mapped = LEGACY_TO_DEFENSE_DIFFICULTY[key];
  return DEFENSE_DIFFICULTY_BY_ID[mapped] || DEFENSE_DIFFICULTY_BY_ID.vowbound;
}

export function isLegacyDifficultyId(id) {
  return Object.prototype.hasOwnProperty.call(LEGACY_TO_DEFENSE_DIFFICULTY, String(id || '').toLowerCase());
}

export function normalizeMutators(mutatorIds = []) {
  if (!Array.isArray(mutatorIds)) return [];
  const unique = [];
  for (const id of mutatorIds) {
    const key = String(id || '');
    if (DEFENSE_MUTATOR_BY_ID[key] && !unique.includes(key)) unique.push(key);
  }
  return unique.sort();
}

/**
 * Combine base difficulty tier + active mutators + wave index into deterministic scaling parameters.
 */
export function computeDefenseScaling(difficultyId = 'vowbound', { wave = 1, mutators = [], towersBuilt = 0, mode = 'campaign' } = {}) {
  const diff = resolveDefenseDifficulty(difficultyId);
  const activeMutators = normalizeMutators(mutators);
  const safeWave = Math.max(1, Math.floor(num(wave, 1)));

  let hpScale = diff.hpScale;
  if (diff.exponentialWaveGrowth) {
    hpScale *= Math.pow(diff.exponentialWaveGrowth, Math.max(0, safeWave - 1));
  } else if (diff.hpGrowthPerWave) {
    hpScale *= 1 + Math.max(0, safeWave - 1) * diff.hpGrowthPerWave;
  }

  let armorOffset = diff.armorOffset;
  let speedScale = diff.speedScale;
  let spacingScale = diff.spacingScale;
  let densityScale = diff.densityScale;
  let startingAshScale = diff.startingAshScale;
  let bountyScale = diff.bountyScale;
  let dividendScale = diff.dividendScale;
  let sellRefundRate = diff.sellRefundRate;
  let towerDamageScale = 1.0;
  let scoreMultiplier = diff.scoreMultiplier;
  let twinLaneSurges = diff.twinLaneSurges || mode === 'infinitower' && diff.id === 'overdrive';
  let silenceMutator = null;
  let bossBountyScale = 1.0;
  let livesScale = 1.0;

  for (const mutId of activeMutators) {
    const fx = DEFENSE_MUTATOR_BY_ID[mutId]?.effects;
    if (!fx) continue;
    if (fx.hpScale) hpScale *= fx.hpScale;
    if (fx.armorOffset) armorOffset += fx.armorOffset;
    if (fx.speedScale) speedScale *= fx.speedScale;
    if (fx.spacingScale) spacingScale *= fx.spacingScale;
    if (fx.startingAshScale) startingAshScale *= fx.startingAshScale;
    if (fx.bountyScale) bountyScale *= fx.bountyScale;
    if (fx.dividendScale) dividendScale *= fx.dividendScale;
    if (fx.sellRefundDelta) sellRefundRate += fx.sellRefundDelta;
    if (fx.towerDamageScale) towerDamageScale *= fx.towerDamageScale;
    if (fx.scoreBonus) scoreMultiplier += fx.scoreBonus;
    if (fx.twinLaneSurges) twinLaneSurges = true;
    if (fx.bossBountyScale) bossBountyScale *= fx.bossBountyScale;
    if (fx.livesScale) livesScale *= fx.livesScale;
    if (fx.silenceInterval) {
      silenceMutator = {
        interval: fx.silenceInterval,
        count: fx.silenceCount || 1,
        duration: fx.silenceDuration || 2,
      };
    }
  }

  const effectiveSpeedCap = diff.speedCap || 1.25;
  speedScale = Math.min(effectiveSpeedCap, speedScale);

  const inflationMult = diff.dynamicInflation > 0
    ? 1 + Math.min(1.5, Math.max(0, towersBuilt) * diff.dynamicInflation + Math.max(0, safeWave - 1) * 0.015)
    : 1;
  const towerCostScale = diff.towerCostScale * inflationMult;

  if (diff.id === 'overdrive') {
    dividendScale *= 1 + Math.min(2.0, (safeWave - 1) * 0.06);
  }

  let lives = diff.lives;
  if (diff.mutatorLinkedLives) {
    lives = clamp(5 - activeMutators.length, 1, 5);
  } else {
    lives = Math.max(1, Math.round(lives * livesScale));
  }

  return {
    difficultyId: diff.id,
    legacyId: diff.legacyId,
    mutators: activeMutators,
    wave: safeWave,
    hpScale,
    armorOffset: clamp(armorOffset, -0.5, 0.75),
    mobRegenPctPer2s: diff.mobRegenPctPer2s,
    speedScale,
    speedCap: effectiveSpeedCap,
    spacingScale: clamp(spacingScale, 0.45, 1.5),
    densityScale,
    mixedFlanks: diff.mixedFlanks,
    twinLaneSurges,
    startingAsh: Math.round(DEFENSE_BASE_STARTING_ASH * startingAshScale),
    startingAshScale,
    bountyScale,
    bossBountyScale,
    dividendScale,
    towerCostScale,
    sellRefundRate: clamp(sellRefundRate, 0.35, 0.95),
    towerDamageScale,
    lives,
    castleHp: diff.castleHp,
    mobLeakLives: diff.mobLeakLives,
    bossLeakLives: diff.bossLeakLives,
    bossLeakDefeat: diff.bossLeakDefeat,
    bossPhases: diff.bossPhases,
    bossMode: diff.bossMode,
    bossSpawnsAdds: diff.bossSpawnsAdds,
    bossTowerDisrupt: diff.bossTowerDisrupt,
    bossEnrage: diff.bossEnrage,
    dualBoss: diff.dualBoss,
    silenceMutator,
    scoreMultiplier,
  };
}

/**
 * Deterministic seeded replay helper for mutator ticks (e.g., Silenced Spires).
 * Uses the provided rng function so replays with the same seed are identical.
 */
export function stepDifficultyMutators(match, dt) {
  if (!match || !match.difficultyScaling) return null;
  const scaling = match.difficultyScaling;
  const mut = scaling.silenceMutator;
  if (!mut || !Array.isArray(match.towers) || match.towers.length === 0) return null;
  match._mutatorSilenceTimer = (match._mutatorSilenceTimer ?? mut.interval) - dt;
  if (match._mutatorSilenceTimer > 0) return null;
  match._mutatorSilenceTimer = mut.interval;

  const liveTowers = match.towers.filter((t) => (t.disabled || 0) <= 0);
  if (liveTowers.length === 0) return null;
  const rng = typeof match.rng === 'function' ? match.rng : Math.random;
  const silenced = [];
  const pool = [...liveTowers];
  const picks = Math.min(mut.count, pool.length);
  for (let i = 0; i < picks; i += 1) {
    const idx = Math.floor(rng() * pool.length);
    const chosen = pool.splice(idx, 1)[0];
    if (chosen) {
      chosen.disabled = Math.max(chosen.disabled || 0, mut.duration);
      silenced.push(chosen);
    }
  }
  return silenced;
}

export function scaleTowerCost(baseCost, difficultyId = 'vowbound', context = {}) {
  const scaling = computeDefenseScaling(difficultyId, context);
  return Math.max(1, Math.round(num(baseCost, 0) * scaling.towerCostScale));
}

export function computeWaveClearDividend(wave, difficultyId = 'vowbound', mutators = []) {
  const scaling = computeDefenseScaling(difficultyId, { wave, mutators });
  const base = 18 + Math.max(1, wave) * 3;
  return Math.max(1, Math.round(base * scaling.dividendScale));
}
