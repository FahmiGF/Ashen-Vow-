// Ashen Vow v0.48.0 — Defense Tower Catalog & Dual Tier-3 Branching Paths
// 12 core tactical towers across Kinetic, AoE/Blast, Control, Arcane, Summon,
// Support, and Economy archetypes, each with Tier 2 and dual Tier-3 (A/B) specializations.

export const DEFENSE_TOWER_CATEGORIES = ['All', 'Single', 'AoE', 'Control', 'Support', 'Econ'];

export const DEFENSE_TOWERS = [
  {
    id: 'ash_ballista',
    name: 'Ash Ballista',
    family: 'Kinetic',
    category: 'Single',
    roleIcon: '➶',
    hotkey: '1',
    cost: 70,
    damage: 38,
    rate: 1.05,
    range: 162,
    projectileSpeed: 620,
    armorPen: 0.2,
    color: '#d6b16f',
    element: 'kinetic',
    shape: 'bolt',
    desc: 'Heavy torsion ballista firing armor-piercing bolts down long lanes.',
    tier2: { costMult: 0.9, damageMult: 1.48, rateMult: 1.12, rangeBonus: 14, desc: 'Reinforced draw arms boost bolt velocity and range.' },
    branches: {
      A: {
        id: 'siege_rail',
        name: 'Siege Rail',
        costMult: 1.45,
        desc: 'Piercing siege bolt with 65% armor penetration and 1.8x boss/heavy damage.',
        modifiers: { damageMult: 2.35, rateMult: 0.9, rangeBonus: 42, armorPen: 0.65, heavyBonus: 1.45, projectileSpeed: 840 },
      },
      B: {
        id: 'twin_volley',
        name: 'Twin Volley',
        costMult: 1.45,
        desc: 'Fires twin rapid bolts per cycle with +45% attack speed.',
        modifiers: { damageMult: 1.25, rateMult: 1.45, rangeBonus: 18, multishot: 2, armorPen: 0.3 },
      },
    },
  },
  {
    id: 'gatling_repeater',
    name: 'Gatling Repeater',
    family: 'Kinetic',
    category: 'Single',
    roleIcon: '❖',
    hotkey: '2',
    cost: 95,
    damage: 11,
    rate: 3.4,
    range: 136,
    projectileSpeed: 700,
    color: '#e5a95c',
    element: 'kinetic',
    shape: 'rotary',
    desc: 'Rapid-fire clockwork repeater that shreds unarmored swarms.',
    tier2: { costMult: 0.9, damageMult: 1.38, rateMult: 1.18, rangeBonus: 10, desc: 'Twin feed drums increase fire cadence.' },
    branches: {
      A: {
        id: 'overheat_rotary',
        name: 'Overheat Rotary',
        costMult: 1.5,
        desc: 'Ramps fire rate up to +95% while locked onto targets.',
        modifiers: { damageMult: 1.55, rateMult: 1.4, rampMax: 0.95, rampPerShot: 0.08 },
      },
      B: {
        id: 'flak_shredder',
        name: 'Flak Shredder',
        costMult: 1.45,
        desc: 'Burst pellets hit a small splash zone and shred 22% armor for 4s.',
        modifiers: { damageMult: 1.45, rateMult: 1.1, splash: 28, shred: 0.22, shredTime: 4 },
      },
    },
  },
  {
    id: 'pyre_mortar',
    name: 'Pyre Mortar',
    family: 'AoE/Blast',
    category: 'AoE',
    roleIcon: '◉',
    hotkey: '3',
    cost: 115,
    damage: 34,
    rate: 0.65,
    range: 184,
    splash: 48,
    projectileSpeed: 360,
    color: '#f0844f',
    element: 'fire',
    shape: 'lob',
    desc: 'High-arc cinder shells explode in wide area blasts.',
    tier2: { costMult: 0.9, damageMult: 1.45, rateMult: 1.08, rangeBonus: 14, splashBonus: 8, desc: 'Heavier black-ash charges widen blast radius.' },
    branches: {
      A: {
        id: 'cinder_rain',
        name: 'Cinder Rain',
        costMult: 1.5,
        desc: 'Ignites impacted packs with scorching burn DoT over 3.5s.',
        modifiers: { damageMult: 1.55, rateMult: 1.25, splashBonus: 16, poison: 16, poisonTime: 3.5 },
      },
      B: {
        id: 'thermobaric',
        name: 'Thermobaric',
        costMult: 1.55,
        desc: 'Massive concussive blast (+32 radius) that shreds 25% armor and briefly stuns.',
        modifiers: { damageMult: 2.2, rateMult: 0.9, splashBonus: 32, shred: 0.25, shredTime: 5, stun: 0.45 },
      },
    },
  },
  {
    id: 'quake_hammer',
    name: 'Quake Hammer',
    family: 'AoE/Blast',
    category: 'AoE',
    roleIcon: '⚒',
    hotkey: '4',
    cost: 130,
    damage: 44,
    rate: 0.58,
    range: 112,
    splash: 108,
    projectileSpeed: 900,
    pbaoe: true,
    color: '#c9885b',
    element: 'earth',
    shape: 'hammer',
    desc: 'Slams the ground around its plinth, damaging and jolting all nearby ground mobs.',
    tier2: { costMult: 0.9, damageMult: 1.46, rateMult: 1.1, rangeBonus: 10, splashBonus: 12, desc: 'Weighted iron head widens seismic impact.' },
    branches: {
      A: {
        id: 'faultline',
        name: 'Faultline',
        costMult: 1.45,
        desc: 'Stuns grounded enemies for 1.1s and applies 35% slow for 2.5s.',
        modifiers: { damageMult: 1.5, rateMult: 1.08, splashBonus: 20, stun: 1.1, slow: 0.65, slowTime: 2.5 },
      },
      B: {
        id: 'shatter_pulse',
        name: 'Shatter Pulse',
        costMult: 1.5,
        desc: 'Deals 2.2x damage to stunned or armored targets and shreds 30% armor.',
        modifiers: { damageMult: 2.1, rateMult: 1.15, shred: 0.3, shredTime: 5, stunBonus: 1.75 },
      },
    },
  },
  {
    id: 'rime_spire',
    name: 'Rime Spire',
    family: 'Control',
    category: 'Control',
    roleIcon: '❄',
    hotkey: '5',
    cost: 90,
    damage: 16,
    rate: 0.95,
    range: 142,
    projectileSpeed: 520,
    magic: true,
    slow: 0.55,
    slowTime: 2.2,
    color: '#7ac8e8',
    element: 'frost',
    shape: 'spire',
    desc: 'Projects frostshards that chill and slow advancing waves.',
    tier2: { costMult: 0.9, damageMult: 1.35, rateMult: 1.12, rangeBonus: 12, desc: 'Deepens frost potency and shard cadence.' },
    branches: {
      A: {
        id: 'permafrost',
        name: 'Permafrost',
        costMult: 1.45,
        desc: 'Splashes 65% slow in an area and freezes targets for 0.7s.',
        modifiers: { damageMult: 1.45, splash: 44, slow: 0.35, slowTime: 3.0, stun: 0.7 },
      },
      B: {
        id: 'brittle_mist',
        name: 'Brittle Mist',
        costMult: 1.45,
        desc: 'Chilled foes are marked (+25% damage taken) and take +15% armor shred.',
        modifiers: { damageMult: 1.6, rateMult: 1.2, splash: 38, slow: 0.45, slowTime: 2.8, mark: 3.5, shred: 0.15, shredTime: 4 },
      },
    },
  },
  {
    id: 'rift_snare',
    name: 'Rift Snare',
    family: 'Control',
    category: 'Control',
    roleIcon: '◎',
    hotkey: '6',
    cost: 120,
    damage: 22,
    rate: 0.72,
    range: 156,
    splash: 46,
    projectileSpeed: 500,
    magic: true,
    slow: 0.62,
    slowTime: 2.0,
    color: '#b67bdf',
    element: 'rift',
    shape: 'rift',
    desc: 'Warps lane space to slow packs and disrupt teleporting enemies.',
    tier2: { costMult: 0.9, damageMult: 1.38, rateMult: 1.1, rangeBonus: 14, desc: 'Widens gravitational well radius.' },
    branches: {
      A: {
        id: 'singularity',
        name: 'Singularity',
        costMult: 1.5,
        desc: 'Pulls nearby enemies backward along the road by 18px on detonation.',
        modifiers: { damageMult: 1.7, splashBonus: 20, pullBack: 18, slow: 0.5, slowTime: 2.4 },
      },
      B: {
        id: 'phase_anchor',
        name: 'Phase Anchor',
        costMult: 1.45,
        desc: 'Locks Phase Blinkers & Rift Hoppers, resetting blink timers and slowing 65%.',
        modifiers: { damageMult: 1.55, rateMult: 1.25, slow: 0.35, slowTime: 3.2, anchorLock: 4.0 },
      },
    },
  },
  {
    id: 'voltaic_conduit',
    name: 'Voltaic Conduit',
    family: 'Arcane',
    category: 'AoE',
    roleIcon: 'ϟ',
    hotkey: '7',
    cost: 150,
    damage: 38,
    rate: 0.85,
    range: 150,
    projectileSpeed: 740,
    chain: 3,
    magic: true,
    color: '#7ed8e7',
    element: 'arcane',
    shape: 'coil',
    desc: 'Arcs magic lightning across multiple enemies, bypassing most armor.',
    tier2: { costMult: 0.9, damageMult: 1.44, rateMult: 1.1, rangeBonus: 12, desc: 'Adds capacitor rings for stronger arc discharge.' },
    branches: {
      A: {
        id: 'storm_pylon',
        name: 'Storm Pylon',
        costMult: 1.5,
        desc: 'Chains up to 6 targets with wider arc jump reach.',
        modifiers: { damageMult: 1.5, rateMult: 1.2, chain: 6, rangeBonus: 22 },
      },
      B: {
        id: 'arc_overload',
        name: 'Arc Overload',
        costMult: 1.5,
        desc: 'High-voltage discharge stuns struck targets for 0.6s with massive burst.',
        modifiers: { damageMult: 2.15, rateMult: 0.95, chain: 3, stun: 0.6 },
      },
    },
  },
  {
    id: 'prism_beam',
    name: 'Prism Beam',
    family: 'Arcane',
    category: 'Single',
    roleIcon: '✦',
    hotkey: '8',
    cost: 140,
    damage: 36,
    rate: 1.2,
    range: 172,
    projectileSpeed: 880,
    magic: true,
    color: '#ffe082',
    element: 'solar',
    shape: 'orb',
    desc: 'Focused arcane beam that pierces armor with solar precision.',
    tier2: { costMult: 0.9, damageMult: 1.48, rateMult: 1.12, rangeBonus: 16, desc: 'Polished crystal focus boosts beam output.' },
    branches: {
      A: {
        id: 'refraction',
        name: 'Refraction',
        costMult: 1.45,
        desc: 'Splits beam to 2 additional targets and reveals nearby stealth units.',
        modifiers: { damageMult: 1.45, rateMult: 1.18, chain: 2, revealRadius: 180 },
      },
      B: {
        id: 'solar_lance',
        name: 'Solar Lance',
        costMult: 1.55,
        desc: 'Locks onto tough targets, ramping beam damage up to +140% on consecutive hits.',
        modifiers: { damageMult: 1.9, rateMult: 1.15, rangeBonus: 34, solarRampMax: 1.4 },
      },
    },
  },
  {
    id: 'oath_crypt',
    name: 'Oath Crypt',
    family: 'Summon',
    category: 'Control',
    roleIcon: '♜',
    hotkey: '9',
    cost: 135,
    damage: 24,
    rate: 0.85,
    range: 148,
    projectileSpeed: 540,
    summonUnit: { maxActive: 2, respawn: 6, hp: 180, block: true },
    color: '#a9b8d4',
    element: 'summon',
    shape: 'monolith',
    desc: 'Raises spectral Oathbound guardians onto the road to intercept ground foes.',
    tier2: { costMult: 0.9, damageMult: 1.4, rateMult: 1.1, rangeBonus: 12, desc: 'Strengthens summoned spirits and strike cadence.' },
    branches: {
      A: {
        id: 'bulwark_knights',
        name: 'Bulwark Knights',
        costMult: 1.45,
        desc: 'Summons 3 armored knights that stall ground mobs for longer.',
        modifiers: { damageMult: 1.45, rateMult: 1.1, summonMax: 3, stallStrength: 0.72 },
      },
      B: {
        id: 'ashen_hounds',
        name: 'Ashen Hounds',
        costMult: 1.45,
        desc: 'Unleashes rapid spectral hounds that leap across range to strike priority targets.',
        modifiers: { damageMult: 1.85, rateMult: 1.45, rangeBonus: 36, summonMax: 3, execute: 0.3, executeBonus: 1.6 },
      },
    },
  },
  {
    id: 'bell_of_vigil',
    name: 'Bell of Vigil',
    family: 'Support',
    category: 'Support',
    roleIcon: '♪',
    hotkey: '0',
    cost: 155,
    damage: 0,
    rate: 0.2,
    range: 144,
    projectileSpeed: 0,
    support: true,
    aura: { radius: 144, damage: 0.22, rate: 0.14 },
    color: '#e3c37c',
    element: 'holy',
    shape: 'bell',
    desc: 'Tolls an empowering chime: nearby towers gain +22% damage and +14% fire rate.',
    tier2: { costMult: 0.9, damageMult: 1, rateMult: 1, rangeBonus: 16, auraScale: 1.5, desc: 'Expands chime radius and blessing potency.' },
    branches: {
      A: {
        id: 'war_chime',
        name: 'War Chime',
        costMult: 1.45,
        desc: 'Amplifies aura to +45% damage and +28% fire rate for nearby turrets.',
        modifiers: { rangeBonus: 24, auraDamage: 0.45, auraRate: 0.28 },
      },
      B: {
        id: 'null_ward',
        name: 'Null Ward',
        costMult: 1.45,
        desc: 'Cleanses silence/disrupt faster (60% duration reduction) and restores 1 castle HP/wave.',
        modifiers: { rangeBonus: 30, silenceResist: 0.6, auraDamage: 0.28, auraRate: 0.18, healCastlePerWave: 1 },
      },
    },
  },
  {
    id: 'reveal_lantern',
    name: 'Reveal Lantern',
    family: 'Support',
    category: 'Support',
    roleIcon: '✶',
    hotkey: '-',
    cost: 110,
    damage: 18,
    rate: 1.0,
    range: 165,
    projectileSpeed: 680,
    magic: true,
    revealRadius: 175,
    mark: 4.5,
    color: '#a9e6d6',
    element: 'light',
    shape: 'lantern',
    desc: 'Pierces stealth on Veil Stalkers and marks targets for +20% incoming damage.',
    tier2: { costMult: 0.9, damageMult: 1.35, rateMult: 1.15, rangeBonus: 18, desc: 'Brighter wick expands true-sight radius.' },
    branches: {
      A: {
        id: 'true_sight',
        name: 'True Sight',
        costMult: 1.4,
        desc: 'Wide 240px true-sight aura strips stealth and boosts nearby tower range +15%.',
        modifiers: { damageMult: 1.4, rangeBonus: 45, revealRadius: 240, auraRange: 0.15 },
      },
      B: {
        id: 'mark_of_ash',
        name: 'Mark of Ash',
        costMult: 1.45,
        desc: 'Deepens brand to +35% damage taken and shreds 20% armor on marked foes.',
        modifiers: { damageMult: 1.7, rateMult: 1.3, mark: 6, markBonus: 0.35, shred: 0.2, shredTime: 5 },
      },
    },
  },
  {
    id: 'ash_refinery',
    name: 'Ash Refinery',
    family: 'Economy',
    category: 'Econ',
    roleIcon: '⚒',
    hotkey: '=',
    cost: 145,
    damage: 0,
    rate: 0.25,
    range: 132,
    projectileSpeed: 0,
    support: true,
    econ: { waveAsh: 28, tricklePerSec: 1.6, auraRadius: 132 },
    color: '#ffd166',
    element: 'econ',
    shape: 'forge',
    desc: 'Distills fallen embers into steady Ash trickle during waves and end-of-wave dividends.',
    tier2: { costMult: 0.9, damageMult: 1, rateMult: 1, rangeBonus: 12, econScale: 1.55, desc: 'Adds second crucible for +55% Ash yield.' },
    branches: {
      A: {
        id: 'soul_forge',
        name: 'Soul Forge',
        costMult: 1.45,
        desc: 'Generates +65 Ash per wave plus +2 bonus Ash per enemy slain in range.',
        modifiers: { waveAsh: 65, killBonusAsh: 2, tricklePerSec: 2.2 },
      },
      B: {
        id: 'salvage_mill',
        name: 'Salvage Mill',
        costMult: 1.45,
        desc: 'High passive +4.2 Ash/s wave trickle and +10% global sell refund bonus.',
        modifiers: { waveAsh: 42, tricklePerSec: 4.2, sellBonus: 0.1 },
      },
    },
  },
];

export const DEFENSE_TOWER_BY_ID = Object.fromEntries(DEFENSE_TOWERS.map((tower) => [tower.id, tower]));

const LEGACY_TOWER_CATEGORY_MAP = {
  ballista: 'Single',
  sniper_nest: 'Single',
  watcher_eye: 'Single',
  mage_tower: 'Single',
  holy_chapel: 'Single',
  catapult: 'AoE',
  cannon_tower: 'AoE',
  trebuchet: 'AoE',
  flame_keep: 'AoE',
  tesla_coil: 'AoE',
  echo_monolith: 'AoE',
  ash_forge: 'AoE',
  frost_spire: 'Control',
  poison_grove: 'Control',
  rift_obelisk: 'Control',
  grave_bell: 'Control',
  spiral_anchor: 'Control',
  hourglass: 'Control',
  vow_banner: 'Support',
  spirit_lantern: 'Support',
};

export function categorizeDefenseTower(towerOrId) {
  if (!towerOrId) return 'Single';
  const id = typeof towerOrId === 'string' ? towerOrId : (towerOrId.id || towerOrId.towerId);
  const def = typeof towerOrId === 'object' && towerOrId.category ? towerOrId : DEFENSE_TOWER_BY_ID[id];
  if (def?.category) return def.category;
  return LEGACY_TOWER_CATEGORY_MAP[id] || 'Single';
}

const DEFENSE_ICON_PATHS = {
  ash_ballista: (c) => `<path d="M9 28 L31 10" stroke="${c}" stroke-width="2.8" stroke-linecap="round"/><path d="M12 13 C18 8 28 11 29 22" fill="none" stroke="#f2e1be" stroke-width="2.2"/><path d="M29 10 L32 15 L26 14 Z" fill="#fff0cb"/>`,
  gatling_repeater: (c) => `<rect x="13" y="8" width="14" height="16" rx="3" fill="${c}" stroke="#fff0cb" stroke-width="1.2"/><path d="M16 8 V24 M20 8 V24 M24 8 V24" stroke="#22170f" stroke-width="1.6"/><circle cx="20" cy="28" r="6" fill="${c}" stroke="#f2e1be" stroke-width="1.3"/>`,
  pyre_mortar: (c) => `<path d="M12 28 L27 11" stroke="${c}" stroke-width="6.5" stroke-linecap="round"/><circle cx="29" cy="10" r="4" fill="#fff0cb"/><rect x="10" y="27" width="20" height="5" rx="2" fill="#8b4d2b"/>`,
  quake_hammer: (c) => `<rect x="10" y="9" width="20" height="10" rx="2" fill="${c}" stroke="#fff0cb" stroke-width="1.3"/><rect x="18" y="19" width="4" height="13" rx="1" fill="#f2e1be"/><path d="M8 31 H32" stroke="${c}" stroke-width="2" stroke-dasharray="3 2"/>`,
  rime_spire: (c) => `<polygon points="20,5 28,29 12,29" fill="${c}" stroke="#e4fbff" stroke-width="1.4"/><path d="M20 11 V26 M15 18 H25" stroke="#fff" stroke-width="1.6"/>`,
  rift_snare: (c) => `<circle cx="20" cy="20" r="11" fill="none" stroke="${c}" stroke-width="2.4"/><circle cx="20" cy="20" r="5" fill="#170b24" stroke="#f3dcff" stroke-width="1.4"/><path d="M9 20 H14 M26 20 H31" stroke="#fff" stroke-width="1.6"/>`,
  voltaic_conduit: (c) => `<path d="M20 7 V29" stroke="#d4f7ff" stroke-width="2.6"/><ellipse cx="20" cy="14" rx="9" ry="3.2" fill="none" stroke="${c}" stroke-width="2"/><ellipse cx="20" cy="21" rx="7" ry="2.6" fill="none" stroke="${c}" stroke-width="2"/><circle cx="20" cy="8" r="4" fill="#fff" stroke="${c}" stroke-width="2"/>`,
  prism_beam: (c) => `<polygon points="20,6 28,21 20,29 12,21" fill="${c}" stroke="#fff6d1" stroke-width="1.5"/><circle cx="20" cy="17" r="3.6" fill="#fff"/><path d="M20 5 V10" stroke="#fff" stroke-width="2"/>`,
  oath_crypt: (c) => `<path d="M11 31 V15 Q20 6 29 15 V31 Z" fill="${c}" stroke="#e7efff" stroke-width="1.4"/><rect x="17" y="18" width="6" height="13" fill="#131924"/><circle cx="20" cy="13" r="2.3" fill="#fff"/>`,
  bell_of_vigil: (c) => `<path d="M20 8 C26 10 28 19 29 25 H11 C12 19 14 10 20 8 Z" fill="${c}" stroke="#fff0cb" stroke-width="1.3"/><rect x="10" y="25" width="20" height="3" rx="1.5" fill="${c}"/><circle cx="20" cy="30" r="2.6" fill="#fff0cb"/>`,
  reveal_lantern: (c) => `<path d="M13 11 H27" stroke="#f2e1be" stroke-width="2.4" stroke-linecap="round"/><rect x="14" y="13" width="12" height="15" rx="4" fill="${c}" stroke="#eafff8" stroke-width="1.4"/><circle cx="20" cy="20.5" r="3.5" fill="#fff"/>`,
  ash_refinery: (c) => `<path d="M9 17 H31 L27 26 H13 Z" fill="${c}" stroke="#fff3c4" stroke-width="1.3"/><rect x="14" y="26" width="12" height="5" rx="1" fill="#8f6b24"/><polygon points="20,7 24,14 16,14" fill="#fff6d1"/>`,
};

export function defenseTowerIconSvg(towerId, size = 36) {
  const def = DEFENSE_TOWER_BY_ID[towerId] || DEFENSE_TOWERS[0];
  const color = def?.color || '#d6b16f';
  const art = (DEFENSE_ICON_PATHS[def?.id] || DEFENSE_ICON_PATHS.ash_ballista)(color);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="gd-${def.id}" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="${color}" stop-opacity="0.34"/><stop offset="100%" stop-color="#0b0d0c" stop-opacity="0.96"/></radialGradient></defs><rect x="1.5" y="1.5" width="37" height="37" rx="7" fill="url(#gd-${def.id})" stroke="${color}" stroke-opacity="0.55" stroke-width="1.4"/>${art}</svg>`;
}

export function defenseTowerIconDataUrl(towerId) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(defenseTowerIconSvg(towerId, 40))}`;
}

export const DEFENSE_TOWER_ICONS = Object.freeze(
  Object.fromEntries(DEFENSE_TOWERS.map((tower) => [tower.id, defenseTowerIconDataUrl(tower.id)])),
);

export function computeDefenseUpgradeCost(tower, def = DEFENSE_TOWER_BY_ID[tower?.towerId], costScale = 1) {
  if (!tower || !def || tower.level >= 3) return 0;
  const mult = tower.level === 1 ? (def.tier2?.costMult || 0.9) : (def.branches?.A?.costMult || 1.45);
  return Math.max(1, Math.round(def.cost * mult * costScale));
}

export function computeDefenseTowerStats(tower, def = DEFENSE_TOWER_BY_ID[tower?.towerId]) {
  if (!tower || !def) return null;
  const lvl = Math.max(1, Math.min(3, Number(tower.level) || 1));
  let damage = def.damage || 0;
  let rate = def.rate || 1;
  let range = def.range || 0;
  let splash = def.splash || 0;
  let chain = def.chain || 0;
  let slow = def.slow || 1;
  let slowTime = def.slowTime || 0;
  let poison = def.poison || 0;
  let poisonTime = def.poisonTime || 0;
  let stun = def.stun || 0;
  let shred = def.shred || 0;
  let shredTime = def.shredTime || 0;
  let mark = def.mark || 0;
  let markBonus = def.mark ? 0.2 : 0;
  let armorPen = def.armorPen || 0;
  let projectileSpeed = def.projectileSpeed || 500;
  let multishot = 1;
  let pullBack = 0;
  let anchorLock = 0;
  let revealRadius = def.revealRadius || 0;
  let heavyBonus = 1;
  let stunBonus = 1;
  let execute = def.execute || 0;
  let executeBonus = def.executeBonus || 1;
  let rampMax = 0;
  let rampPerShot = 0;
  let solarRampMax = 0;
  let aura = def.aura ? { ...def.aura } : null;
  let econ = def.econ ? { ...def.econ } : null;
  let silenceResist = 0;
  let healCastlePerWave = 0;
  let auraRange = 0;
  let sellBonus = 0;

  if (lvl >= 2 && def.tier2) {
    damage *= def.tier2.damageMult || 1.45;
    rate *= def.tier2.rateMult || 1.1;
    range += def.tier2.rangeBonus || 10;
    splash += def.tier2.splashBonus || 0;
    if (aura && def.tier2.auraScale) {
      aura.damage *= def.tier2.auraScale;
      aura.rate *= def.tier2.auraScale;
      aura.radius += def.tier2.rangeBonus || 0;
    }
    if (econ && def.tier2.econScale) {
      econ.waveAsh = Math.round(econ.waveAsh * def.tier2.econScale);
      econ.tricklePerSec *= def.tier2.econScale;
    }
  }

  const branchKey = lvl >= 3 && (tower.branch === 'A' || tower.branch === 'B') ? tower.branch : null;
  const branch = branchKey ? def.branches?.[branchKey] : null;
  if (branch?.modifiers) {
    const m = branch.modifiers;
    if (m.damageMult) damage *= m.damageMult;
    if (m.rateMult) rate *= m.rateMult;
    if (m.rangeBonus) range += m.rangeBonus;
    if (m.splash) splash = Math.max(splash, m.splash);
    if (m.splashBonus) splash += m.splashBonus;
    if (m.chain != null) chain = m.chain;
    if (m.slow != null) slow = m.slow;
    if (m.slowTime != null) slowTime = m.slowTime;
    if (m.poison != null) poison = m.poison;
    if (m.poisonTime != null) poisonTime = m.poisonTime;
    if (m.stun != null) stun = m.stun;
    if (m.shred != null) shred = m.shred;
    if (m.shredTime != null) shredTime = m.shredTime;
    if (m.mark != null) mark = m.mark;
    if (m.markBonus != null) markBonus = m.markBonus;
    if (m.armorPen != null) armorPen = m.armorPen;
    if (m.projectileSpeed != null) projectileSpeed = m.projectileSpeed;
    if (m.multishot != null) multishot = m.multishot;
    if (m.pullBack != null) pullBack = m.pullBack;
    if (m.anchorLock != null) anchorLock = m.anchorLock;
    if (m.revealRadius != null) revealRadius = m.revealRadius;
    if (m.heavyBonus != null) heavyBonus = m.heavyBonus;
    if (m.stunBonus != null) stunBonus = m.stunBonus;
    if (m.execute != null) execute = m.execute;
    if (m.executeBonus != null) executeBonus = m.executeBonus;
    if (m.rampMax != null) rampMax = m.rampMax;
    if (m.rampPerShot != null) rampPerShot = m.rampPerShot;
    if (m.solarRampMax != null) solarRampMax = m.solarRampMax;
    if (m.silenceResist != null) silenceResist = m.silenceResist;
    if (m.healCastlePerWave != null) healCastlePerWave = m.healCastlePerWave;
    if (m.auraRange != null) auraRange = m.auraRange;
    if (m.sellBonus != null) sellBonus = m.sellBonus;
    if (aura) {
      if (m.auraDamage != null) aura.damage = m.auraDamage;
      if (m.auraRate != null) aura.rate = m.auraRate;
      if (m.rangeBonus) aura.radius += m.rangeBonus;
    }
    if (econ) {
      if (m.waveAsh != null) econ.waveAsh = m.waveAsh;
      if (m.tricklePerSec != null) econ.tricklePerSec = m.tricklePerSec;
      if (m.killBonusAsh != null) econ.killBonusAsh = m.killBonusAsh;
    }
  } else if (lvl >= 3 && !branch) {
    // Fallback generic Tier-3 scaling if upgraded without selecting a branch
    damage *= 1.48;
    rate *= 1.1;
    range += 12;
  }

  damage *= 1 + (tower.buffDamage || 0);
  rate *= 1 + (tower.buffRate || 0);
  range *= 1 + (tower.buffRange || 0);

  return {
    ...def,
    level: lvl,
    branch: branchKey,
    branchId: branch?.id || null,
    branchName: branch?.name || null,
    damage,
    rate,
    range,
    splash,
    chain,
    slow,
    slowTime,
    poison,
    poisonTime,
    stun,
    shred,
    shredTime,
    mark,
    markBonus,
    armorPen,
    projectileSpeed,
    multishot,
    pullBack,
    anchorLock,
    revealRadius,
    heavyBonus,
    stunBonus,
    execute,
    executeBonus,
    rampMax,
    rampPerShot,
    solarRampMax,
    aura,
    econ,
    silenceResist,
    healCastlePerWave,
    auraRange,
    sellBonus,
  };
}
