// Ashen Vow — Phase D (BAB XI): Frostglass Cathedral (Rooms 951-956).
// 4 vaulted cathedral halls + secret Warung Abu bank vault + Ysolde boss chamber.
// Features cracking glass platforms (shatter on 2nd landing) and optional 25% Ash Banking.

export const FROSTGLASS_ROOM_START = 951;
export const FROSTGLASS_ROOM_COUNT = 6;
export const FROSTGLASS_FLOOR_Y = 470;
export const FROSTGLASS_WORLD_W = 1400;

export const FROSTGLASS_ZONE = {
  id: 'frostglass_cathedral',
  name: 'Frostglass Cathedral',
  localName: 'Katedral Kaca Beku',
  color: '#88d4ff',
  glow: '#d8f4ff',
  music: 'frostglass',
  bossMusic: 'boss',
  particle: 'frost',
  palette: {
    top: '#060c14',
    mid: '#102136',
    low: '#1a3552',
    glow: '#8fd8ff',
    fog: '#26496b',
  },
};

export const FROSTGLASS_ENEMY_INFO = {
  frostglass_acolyte: {
    name: 'Glass Choir Acolyte',
    ai: 'sniper',
    archetype: 'sniper',
    hp: 108,
    speed: 122,
    dmg: 22,
    w: 36,
    h: 50,
    color: '#8fd8ff',
    reward: 32,
  },
  frostglass_shard_knight: {
    name: 'Prism Halberdier',
    ai: 'shielder',
    archetype: 'shielder',
    hp: 168,
    speed: 102,
    dmg: 29,
    w: 44,
    h: 58,
    color: '#bdeaff',
    reward: 42,
    elite: true,
  },
};

export const FROSTGLASS_BOSS_INFO = {
  frostglass_ysolde: {
    name: 'Ysolde, the Glass Abbess',
    title: 'Kepala Biara Kaca Beku · Penjaga Sumpah Kristal',
    hp: 1680,
    w: 68,
    h: 100,
    color: '#9ee6ff',
    maxPhases: 3,
    phaseThresholds: [0.66, 0.33],
    speed: 164,
    dmg: 32,
    contact: 28,
    reward: 320,
    music: 'boss',
    dialogue: {
      intro: [{ speaker: 'Ysolde', text: 'Setiap langkah di lantai kaca ini menghitung berat dosamu. Sekali retak, kedua kali pecah.' }],
      phase2: [{ speaker: 'Ysolde', text: 'Lonceng prisma berbunyi! Jangan berdiri terlalu lama di satu pijakan!' }],
      phase3: [{ speaker: 'Ysolde', text: 'Biara ini runtuh bersama gema sumpah terakhir!' }],
      defeat: [{ speaker: 'Ysolde', text: 'Kaca membeku akhirnya luluh... jalan menuju Cinder Maw kini terbuka di bawah altar.' }],
    },
  },
};

export function createGlassPlatformState(platforms = []) {
  return platforms.map((p, idx) => ({
    index: idx,
    crackCount: 0,
    shattered: false,
    crackingGlass: Boolean(p.crackingGlass),
  }));
}

export function stepGlassLanding(glassState, platformIdx) {
  const slot = glassState?.[platformIdx];
  if (!slot || !slot.crackingGlass || slot.shattered) return { cracked: false, shattered: Boolean(slot?.shattered) };
  slot.crackCount += 1;
  if (slot.crackCount >= 2) {
    slot.shattered = true;
    return { cracked: true, shattered: true };
  }
  return { cracked: true, shattered: false };
}

export function bankAshAtWarung(carriedAsh, bankAsh, difficultyId = 'normal', ratio = 0.25) {
  const diff = String(difficultyId || 'normal').toLowerCase();
  if (diff === 'nightmare' || diff === 'abyssal') {
    return { ok: false, reason: 'Ash Banking disabled on Nightmare/Abyssal.', carriedAsh, bankAsh };
  }
  const carried = Math.max(0, Math.floor(Number(carriedAsh) || 0));
  const deposit = Math.floor(carried * Math.max(0, Math.min(0.5, ratio)));
  return {
    ok: true,
    deposited: deposit,
    carriedAsh: carried - deposit,
    bankAsh: Math.max(0, Math.floor(Number(bankAsh) || 0)) + deposit,
  };
}

function makePlatforms(stageIdx) {
  const plats = [
    { x: 0, y: FROSTGLASS_FLOOR_Y, w: 380, h: 100 },
    { x: 420, y: 390, w: 180, h: 16, crackingGlass: true },
    { x: 640, y: 335, w: 190, h: 16, crackingGlass: true },
    { x: 880, y: 390, w: 180, h: 16, crackingGlass: stageIdx < 5 },
    { x: 1060, y: FROSTGLASS_FLOOR_Y, w: 340, h: 100 },
  ];
  return plats;
}

const NAMES = [
  'Serambi Kaca Pertama',
  'Nave Gema Prisma',
  'Transep Loncatan Beku',
  'Galeri Lonceng Kristal',
  'Gudang Abu Biara (Warung Abu)',
  'Altar Ysolde · Puncak Kaca',
];

export const FROSTGLASS_ROOMS = Array.from({ length: FROSTGLASS_ROOM_COUNT }, (_, s) => {
  const id = FROSTGLASS_ROOM_START + s;
  const isBoss = s === FROSTGLASS_ROOM_COUNT - 1;
  const isSanctuary = s === 4;
  return {
    id,
    key: `frostglass_${s}`,
    index: id,
    name: `${NAMES[s]}`,
    subtitle: `BAB XI · Frostglass Cathedral · Tahap ${s + 1}/${FROSTGLASS_ROOM_COUNT}`,
    zone: FROSTGLASS_ZONE.id,
    biome: 'frostglass',
    frostglass: true,
    crackingGlass: true,
    worldW: FROSTGLASS_WORLD_W,
    spawn: { x: 80, y: FROSTGLASS_FLOOR_Y - 46 },
    gate: { x: 1320, y: FROSTGLASS_FLOOR_Y - 88, w: 48, h: 88, next: id + 1, label: isBoss ? 'Ke Cinder Maw' : `Ke ${NAMES[s + 1]}` },
    platforms: makePlatforms(s),
    enemies: isBoss || isSanctuary
      ? []
      : [
          { type: 'frostglass_acolyte', x: 450, y: FROSTGLASS_FLOOR_Y - 50, minX: 120, maxX: 980 },
          { type: 'frostglass_acolyte', x: 740, y: FROSTGLASS_FLOOR_Y - 50, minX: 120, maxX: 1020 },
          { type: 'frostglass_shard_knight', x: 1120, y: FROSTGLASS_FLOOR_Y - 58, minX: 1060, maxX: 1320 },
        ],
    boss: isBoss ? 'frostglass_ysolde' : null,
    checkpoint: s === 0 || isSanctuary || isBoss
      ? { x: 140, y: FROSTGLASS_FLOOR_Y - 44, w: 36, h: 44, name: isSanctuary ? 'Warung Abu Biara (Bank 25%)' : 'Pillar Embun' }
      : null,
    npcs: isSanctuary
      ? [{ name: 'Warung Abu Steward', localName: 'Penjaga Bank Abu', x: 210, y: FROSTGLASS_FLOOR_Y - 46, line: 'Titipkan 25% Abumu di sini sebelum menghadapi Ysolde dan Gharrow.' }]
      : [],
  };
});

export function validateFrostglassRooms() {
  return FROSTGLASS_ROOMS.length === 6
    && FROSTGLASS_ROOMS[0].id === 951
    && FROSTGLASS_ROOMS[5].id === 956
    && FROSTGLASS_ROOMS[5].boss === 'frostglass_ysolde';
}
