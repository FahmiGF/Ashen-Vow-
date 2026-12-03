// Ashen Vow v0.48.0 — Defense Mob Archetypes, 5 Defense Bosses & Wave Builder
// Extends ALL_ENEMY_INFO and ALL_BOSS_INFO without mutating core.js exports so
// existing campaign/archive/voice count tests stay intact.
import { ALL_ENEMY_INFO, ALL_BOSS_INFO } from './core.js';
import { computeDefenseScaling } from './defense_difficulty.js';

export const DEFENSE_MOBS = [
  {
    id: 'cinder_mite',
    name: 'Cinder Mite',
    title: 'Swarmling of Ash',
    glyph: '∙',
    hp: 32,
    speed: 78,
    bounty: 3,
    damage: 1,
    armor: 0,
    radius: 7,
    color: '#ff965a',
    swarm: true,
    tags: ['Swarm'],
    rig: 'hound',
    desc: 'Skittering swarm mite that rushes the gate in tight packs.',
  },
  {
    id: 'brood_husk',
    name: 'Brood Husk',
    title: 'Splitting Vessel',
    glyph: '◫',
    hp: 118,
    speed: 38,
    bounty: 9,
    damage: 3,
    armor: 0.08,
    radius: 12,
    color: '#a9c77e',
    split: 'cinder_mite',
    splitCount: 3,
    splitMaxCount: 4,
    tags: ['Split'],
    rig: 'brute',
    desc: 'Bursting carapace that splits into 3-4 Cinder Mites upon death.',
  },
  {
    id: 'ironclad_juggernaut',
    name: 'Ironclad Juggernaut',
    title: 'Bastion Crusher',
    glyph: '♜',
    hp: 420,
    speed: 22,
    bounty: 18,
    damage: 7,
    armor: 0.34,
    flatPhysDr: 12,
    radius: 17,
    color: '#8c97a8',
    tags: ['Armored'],
    rig: 'colossus',
    desc: 'Heavy iron plating grants flat physical damage reduction; vulnerable to arcane or shred.',
  },
  {
    id: 'aegis_bearer',
    name: 'Aegis Bearer',
    title: 'Ward-Bound Sentinel',
    glyph: '⛨',
    hp: 165,
    barrier: 110,
    barrierRegen: 12,
    speed: 32,
    bounty: 12,
    damage: 4,
    armor: 0.14,
    radius: 12,
    color: '#63d2e8',
    tags: ['Barrier', 'Armored'],
    rig: 'humanoid',
    desc: 'Protected by a cyan barrier that regenerates between volleys.',
  },
  {
    id: 'veil_stalker',
    name: 'Veil Stalker',
    title: 'Shroud Assassin',
    glyph: '◈',
    hp: 92,
    speed: 68,
    bounty: 11,
    damage: 3,
    armor: 0.05,
    radius: 9,
    color: '#7f6bb3',
    stealth: true,
    tags: ['Stealth'],
    rig: 'humanoid',
    desc: 'Cloaked in ash-veil; untargetable by towers until revealed by Reveal Lantern or Refraction.',
  },
  {
    id: 'ash_drifter',
    name: 'Ash Drifter',
    title: 'Skyborne Wraith',
    glyph: '⌁',
    hp: 84,
    speed: 62,
    bounty: 9,
    damage: 3,
    armor: 0.04,
    radius: 10,
    color: '#b4c6e0',
    aerial: true,
    ignoresGroundBlockers: true,
    tags: ['Air'],
    rig: 'wraith',
    desc: 'Glides above the road, bypassing ground blockers and seismic floor traps.',
  },
  {
    id: 'phase_blinker',
    name: 'Phase Blinker',
    title: 'Rift Skirmisher',
    glyph: '⤳',
    hp: 108,
    speed: 56,
    bounty: 11,
    damage: 3,
    armor: 0.06,
    radius: 10,
    color: '#c08cff',
    halfHpBlink: 120,
    tags: ['Blink'],
    rig: 'wraith',
    desc: 'Teleports +120px forward along the lane when dropping below 50% HP unless Phase-Anchored.',
  },
  {
    id: 'choir_cantor',
    name: 'Choir Cantor',
    title: 'Hymn Weaver',
    glyph: '♫',
    hp: 136,
    speed: 31,
    bounty: 13,
    damage: 3,
    armor: 0.08,
    radius: 11,
    color: '#b8e094',
    healAura: 14,
    hasteAura: 0.22,
    tags: ['Support'],
    rig: 'humanoid',
    desc: 'Chants a restoring hymn that heals and hastens nearby allies.',
  },
  {
    id: 'sapper_imp',
    name: 'Sapper Imp',
    title: 'Powder Saboteur',
    glyph: '✺',
    hp: 70,
    speed: 72,
    bounty: 9,
    damage: 4,
    armor: 0.04,
    radius: 9,
    color: '#ffb469',
    deathBlind: { radius: 108, duration: 2.5 },
    tags: ['Disrupt'],
    rig: 'hound',
    desc: 'Detonates on death to jam nearby towers for 2.5 seconds.',
  },
  {
    id: 'banner_carrier',
    name: 'Banner Carrier',
    title: 'Unbroken Standard',
    glyph: '⚑',
    hp: 215,
    speed: 29,
    bounty: 15,
    damage: 5,
    armor: 0.2,
    radius: 13,
    color: '#e6c57a',
    stunImmuneAura: 110,
    tags: ['Aura', 'Armored'],
    rig: 'humanoid',
    desc: 'Projects an unbroken standard granting stun immunity to nearby enemies.',
  },
  // Internal boss spawn helper entity (hatchable cocoon)
  {
    id: 'web_cocoon',
    name: 'Web Cocoon',
    title: 'Pale Weaver Egg',
    glyph: '❍',
    hp: 85,
    speed: 10,
    bounty: 5,
    damage: 1,
    armor: 0.1,
    radius: 10,
    color: '#dfe8e6',
    split: 'cinder_mite',
    splitCount: 2,
    tags: ['Swarm'],
    rig: 'wraith',
    hiddenFromCatalog: true,
    desc: 'Spun by Orsella; hatches Cinder Mites if allowed to burst.',
  },
];

export const DEFENSE_BOSSES = [
  {
    id: 'vasska_bellwarden',
    name: 'Vasska',
    epithet: 'Iron Bellwarden',
    title: 'Iron Bellwarden',
    glyph: '♛',
    hp: 3600,
    speed: 17,
    bounty: 140,
    damage: 10,
    armor: 0.28,
    radius: 26,
    color: '#c9b382',
    boss: true,
    tags: ['Boss', 'Disrupt', 'Armored'],
    rig: 'colossus',
    bossAbility: { type: 'silence_nearest', interval: 12, count: 2, duration: 3.4, range: 260 },
    desc: 'Tolls a resonance bell every 12s to silence the 2 nearest towers.',
    dialogue: {
      intro: ['Semua menara tunduk saat lonceng besi berbunyi.'],
      phase2: ['Dentang kedua — bungkam meriam kalian!'],
      phase3: ['Tak ada sumpah yang sanggup menembus zirah tempa.'],
      defeat: ['Gema lonceng... akhirnya padam.'],
    },
  },
  {
    id: 'orsella_weaver',
    name: 'Orsella',
    epithet: 'The Pale Weaver',
    title: 'The Pale Weaver',
    glyph: '✹',
    hp: 4300,
    speed: 19,
    bounty: 165,
    damage: 10,
    armor: 0.18,
    radius: 27,
    color: '#d9ecea',
    boss: true,
    tags: ['Boss', 'Swarm'],
    rig: 'wraith',
    bossAbility: { type: 'spawn_cocoons', interval: 9.5, count: 2, spawnType: 'web_cocoon' },
    desc: 'Spins Web Cocoons along the lane that hatch into Cinder Mites and slow towers.',
    dialogue: {
      intro: ['Benang pucatku menjerat setiap gerbang sebelum fajar.'],
      phase2: ['Kepompong menetas — nikmati jamuan bara kecilku!'],
      phase3: ['Tak satu pun panah lolos dari jaringku!'],
      defeat: ['Benang... terputus di tengah malam.'],
    },
  },
  {
    id: 'malkor_siegebreaker',
    name: 'Malkor',
    epithet: 'Cinder Siegebreaker',
    title: 'Cinder Siegebreaker',
    glyph: '♨',
    hp: 6200,
    speed: 16,
    bounty: 210,
    damage: 15,
    armor: 0.42,
    flatPhysDr: 10,
    radius: 29,
    color: '#ff7a45',
    boss: true,
    tags: ['Boss', 'Armored'],
    rig: 'brute',
    bossAbility: { type: 'shed_plates', thresholds: [0.66, 0.33], speedBoost: 0.18, armorDrop: 0.12, spawnType: 'cinder_mite', spawnCount: 3 },
    desc: 'Sheds molten armor plates at 66% and 33% HP, trading plating for surging speed and cinder adds.',
    dialogue: {
      intro: ['Batu dan gerbang hanya abu yang belum terbakar.'],
      phase2: ['Pelat lebur jatuh! Rasakan panas tungku!'],
      phase3: ['Inti baraku terbuka — aku berlari menembus benteng!'],
      defeat: ['Bara terakhir... mendingin.'],
    },
  },
  {
    id: 'hollow_choir_twin',
    name: 'The Hollow Choir',
    epithet: 'Twin Cantors of the Rift',
    title: 'Twin Cantors of the Rift',
    glyph: '❈',
    hp: 4900,
    speed: 17,
    bounty: 220,
    damage: 12,
    armor: 0.22,
    radius: 26,
    color: '#c8b4ff',
    boss: true,
    twinBoss: true,
    tags: ['Boss', 'Support', 'Heal'],
    rig: 'wraith',
    bossAbility: { type: 'twin_link', enrageInterval: 10, healLinkRatio: 0.25, enrageDuration: 3.5, speedBoost: 0.28 },
    desc: 'Twin Bosses bound by a 10s enrage cycle and 25% HP heal-link resonance.',
    dialogue: {
      intro: ['Dua suara, satu nyanyian — kau tak bisa mematahkan keduanya sekaligus.'],
      phase2: ['Resonansi koor memulihkan luka saudara kami!'],
      phase3: ['Nada terakhir membakar seluruh benteng!'],
      defeat: ['Harmoni... terpecah sunyi.'],
    },
  },
  {
    id: 'rift_sovereign',
    name: 'Rift Sovereign',
    epithet: 'Monarch of the Tear',
    title: 'Monarch of the Tear',
    glyph: '♚',
    hp: 9400,
    speed: 15,
    bounty: 320,
    damage: 20,
    armor: 0.3,
    barrier: 1200,
    barrierRegen: 28,
    radius: 32,
    color: '#d28aff',
    boss: true,
    tags: ['Boss', 'Stealth', 'Blink'],
    rig: 'colossus',
    bossAbility: { type: 'rift_tear', interval: 13, escort: ['phase_blinker', 'veil_stalker', 'cinder_mite'] },
    desc: 'Opens mid-lane Rift tears that deploy escort squads of Blinkers, Stalkers, and Mites.',
    dialogue: {
      intro: ['Retakan terbuka di tengah jalan kalian. Tak ada garis belakang lagi.'],
      phase2: ['Pasukan pengawal keluar dari celah dimensi!'],
      phase3: ['Mahkota abu runtuh di hadapan Retakan Abadi!'],
      defeat: ['Retakan... menutup kembali.'],
    },
  },
];

export const DEFENSE_WAVE_ENEMY_TYPES = [...DEFENSE_MOBS.filter((m) => !m.hiddenFromCatalog), ...DEFENSE_BOSSES];
export const DEFENSE_ALL_ACTORS = [...DEFENSE_MOBS, ...DEFENSE_BOSSES];
export const DEFENSE_ACTOR_BY_ID = Object.fromEntries(DEFENSE_ALL_ACTORS.map((entry) => [entry.id, entry]));

export const DEFENSE_ENEMY_INFO = Object.fromEntries(
  DEFENSE_MOBS.filter((m) => !m.hiddenFromCatalog).map((m) => [
    m.id,
    {
      name: m.name,
      title: m.title,
      hp: m.hp,
      dmg: m.damage,
      speed: m.speed,
      w: m.radius * 2 + 12,
      h: m.radius * 2 + 14,
      reward: m.bounty,
      danger: m.hp >= 200 ? 'TINGGI' : m.stealth || m.aerial ? 'SEDANG' : 'RENDAH',
      desc: m.desc,
      where: 'Wave Defense · Infinitower',
      defense: true,
      tags: m.tags,
    },
  ]),
);

export const DEFENSE_BOSS_INFO = Object.fromEntries(
  DEFENSE_BOSSES.map((b) => [
    b.id,
    {
      name: b.name,
      title: b.epithet,
      maxHp: b.hp,
      w: b.radius * 3,
      h: b.radius * 3.4,
      contact: b.damage,
      ashReward: b.bounty,
      maxPhases: 3,
      defense: true,
      tags: b.tags,
      dialogue: b.dialogue,
    },
  ]),
);

export const EXTENDED_ALL_ENEMY_INFO = Object.freeze({ ...ALL_ENEMY_INFO, ...DEFENSE_ENEMY_INFO });
export const EXTENDED_ALL_BOSS_INFO = Object.freeze({ ...ALL_BOSS_INFO, ...DEFENSE_BOSS_INFO });

const WAVE_ARCHETYPE_ROSTER = [
  { label: 'Cinder Swarm', groups: [['cinder_mite', 12, 0.36], ['brood_husk', 2, 1.4, 2.2]] },
  { label: 'Ironclad Phalanx', groups: [['ironclad_juggernaut', 3, 1.5], ['aegis_bearer', 4, 1.1, 1.2]] },
  { label: 'Bellwarden Vanguard', boss: 'vasska_bellwarden', groups: [['vasska_bellwarden', 1, 1, 0.8], ['ironclad_juggernaut', 3, 1.5, 2.4], ['cinder_mite', 8, 0.4, 4.0]] },
  { label: 'Veil & Sky', groups: [['veil_stalker', 7, 0.6], ['ash_drifter', 8, 0.55, 1.8]] },
  { label: 'Pale Silk Surge', boss: 'orsella_weaver', groups: [['orsella_weaver', 1, 1, 0.8], ['brood_husk', 5, 1.1, 2.5], ['veil_stalker', 5, 0.7, 4.5]] },
  { label: 'Rift Skirmishers', groups: [['phase_blinker', 7, 0.65], ['choir_cantor', 4, 1.1, 1.6], ['sapper_imp', 6, 0.75, 3.0]] },
  { label: 'Siegebreaker March', boss: 'malkor_siegebreaker', groups: [['malkor_siegebreaker', 1, 1, 0.8], ['banner_carrier', 3, 1.3, 2.6], ['aegis_bearer', 5, 0.9, 4.2]] },
  { label: 'Hollow Twin Hymn', boss: 'hollow_choir_twin', groups: [['hollow_choir_twin', 2, 2.2, 0.8], ['choir_cantor', 4, 1.1, 3.5], ['phase_blinker', 6, 0.65, 5.2]] },
  { label: 'Sovereign Tear', boss: 'rift_sovereign', groups: [['rift_sovereign', 1, 1, 0.8], ['banner_carrier', 4, 1.1, 3.2], ['ironclad_juggernaut', 4, 1.3, 5.0]] },
];

export function defenseWaveTemplate(wave = 1) {
  const idx = (Math.max(1, Math.floor(wave)) - 1) % WAVE_ARCHETYPE_ROSTER.length;
  return WAVE_ARCHETYPE_ROSTER[idx];
}

/**
 * Build a deterministic spawn queue using difficulty scaling (density, spacing, twin-lane surges, dual-boss).
 */
export function buildDefenseWaveQueue(wave, { difficulty = 'vowbound', mutators = [], customGroups = null } = {}) {
  const scaling = computeDefenseScaling(difficulty, { wave, mutators });
  const template = customGroups ? { groups: customGroups } : defenseWaveTemplate(wave);
  const queue = [];

  for (const [type, rawCount, rawGap, rawDelay = 0] of template.groups) {
    const def = DEFENSE_ACTOR_BY_ID[type];
    const isBoss = !!def?.boss;
    let count = isBoss ? rawCount : Math.max(1, Math.round(rawCount * scaling.densityScale));
    if (isBoss && scaling.dualBoss && count === 1 && !def?.twinBoss) {
      count = 2;
    }
    const gap = Math.max(0.18, rawGap * scaling.spacingScale);
    for (let i = 0; i < count; i += 1) {
      const flank = scaling.mixedFlanks && !isBoss && i % 2 === 1 ? 'flank' : 'main';
      queue.push({
        type,
        at: rawDelay + i * gap,
        lane: scaling.twinLaneSurges && i % 2 === 1 ? 'twin' : flank,
      });
    }
  }

  if (scaling.twinLaneSurges && !customGroups) {
    queue.push({ type: 'phase_blinker', at: 2.2, lane: 'twin' });
    queue.push({ type: 'cinder_mite', at: 2.5, lane: 'twin' });
    queue.push({ type: 'cinder_mite', at: 2.8, lane: 'twin' });
  }

  queue.sort((a, b) => a.at - b.at || a.type.localeCompare(b.type));
  return queue;
}

/**
 * Summarize incoming wave mobs and hazard tags for Wave Preview Strip UI.
 */
export function previewDefenseWave(wave, options = {}) {
  const queue = buildDefenseWaveQueue(wave, options);
  const counts = new Map();
  const tags = new Set();
  for (const entry of queue) {
    counts.set(entry.type, (counts.get(entry.type) || 0) + 1);
    const def = DEFENSE_ACTOR_BY_ID[entry.type];
    if (def?.tags) {
      for (const tag of def.tags) tags.add(tag);
    }
  }
  const groups = [...counts.entries()].map(([id, count]) => {
    const def = DEFENSE_ACTOR_BY_ID[id];
    return {
      id,
      name: def?.name || id,
      glyph: def?.glyph || '•',
      color: def?.color || '#d6b16f',
      count,
      boss: !!def?.boss,
      tags: def?.tags || [],
    };
  });
  return {
    wave,
    totalCount: queue.length,
    tags: [...tags],
    hasBoss: groups.some((g) => g.boss),
    groups,
  };
}
