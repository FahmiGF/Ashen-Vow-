// Ashen Vow — Phase D (BAB XII): Cinder Maw (Rooms 957-962).
// 4 obsidian basalt crossings + ash refuge + Gharrow, Maw of Cinders (4 phases, rising lava tide).

export const CINDERMAW_ROOM_START = 957;
export const CINDERMAW_ROOM_COUNT = 6;
export const CINDERMAW_FLOOR_Y = 470;
export const CINDERMAW_WORLD_W = 1400;

export const CINDERMAW_ZONE = {
  id: 'cinder_maw',
  name: 'Cinder Maw',
  localName: 'Rahang Bara',
  color: '#ff7038',
  glow: '#ffb870',
  music: 'cinder',
  bossMusic: 'boss',
  particle: 'embers',
  palette: {
    top: '#140504',
    mid: '#2d0c08',
    low: '#4c180f',
    glow: '#ff6f38',
    fog: '#682414',
  },
};

export const CINDERMAW_ENEMY_INFO = {
  cindermaw_stalker: {
    name: 'Basalt Cinder Stalker',
    ai: 'kamikaze',
    archetype: 'kamikaze',
    hp: 96,
    speed: 190,
    dmg: 25,
    w: 36,
    h: 44,
    color: '#ff8a48',
    reward: 35,
  },
  cindermaw_colossus: {
    name: 'Slag Furnace Guard',
    ai: 'trapper',
    archetype: 'trapper',
    hp: 190,
    speed: 96,
    dmg: 32,
    w: 48,
    h: 64,
    color: '#e84c28',
    reward: 48,
    elite: true,
  },
};

export const CINDERMAW_BOSS_INFO = {
  cindermaw_gharrow: {
    name: 'Gharrow, Maw of Cinders',
    title: 'Penelan Bara Abadi · Tuan Kaldera Terbawah',
    hp: 1950,
    w: 82,
    h: 112,
    color: '#ff5d28',
    maxPhases: 4,
    phaseThresholds: [0.75, 0.5, 0.25],
    speed: 148,
    dmg: 35,
    contact: 32,
    reward: 360,
    music: 'boss',
    dialogue: {
      intro: [{ speaker: 'Gharrow', text: 'Magma di bawah kakimu terus naik. Naiki batu tinggi atau hangus bersama abu lama!' }],
      phase2: [{ speaker: 'Gharrow', text: 'Gelombang lahar kedua membuncah dari rahang gunung!' }],
      phase3: [{ speaker: 'Gharrow', text: 'Tungku inti terbuka—rasakan tekanan kaldera!' }],
      phase4: [{ speaker: 'Gharrow', text: 'Fase terakhir! Biar seluruh Rahang Bara menelanmu!' }],
      defeat: [{ speaker: 'Gharrow', text: 'Rahang membatu... Meridian Kosong memanggil di puncak waktu.' }],
    },
  },
};

export function createLavaTideState(baseY = 530, minY = 330, riseRate = 12) {
  return { lavaY: baseY, baseY, minY, riseRate, rising: true, hazardDamage: 18 };
}

export function stepLavaTide(state, dt = 1 / 60, playerY = 470, playerH = 46) {
  if (!state) return { submerged: false, damage: 0 };
  if (state.rising) {
    state.lavaY = Math.max(state.minY, state.lavaY - state.riseRate * dt);
    if (state.lavaY <= state.minY) state.rising = false;
  } else {
    state.lavaY = Math.min(state.baseY, state.lavaY + state.riseRate * 0.7 * dt);
    if (state.lavaY >= state.baseY) state.rising = true;
  }
  const submerged = playerY + playerH > state.lavaY;
  return { submerged, damage: submerged ? state.hazardDamage : 0, lavaY: state.lavaY };
}

const NAMES = [
  'Tepian Obsidian Pertama',
  'Saluran Magma Naik',
  'Jembatan Tungku Retak',
  'Sumur Uap Kaldera',
  'Celah Perlindungan Abu',
  'Singgasana Gharrow · Kaldera',
];

export const CINDERMAW_ROOMS = Array.from({ length: CINDERMAW_ROOM_COUNT }, (_, s) => {
  const id = CINDERMAW_ROOM_START + s;
  const isBoss = s === CINDERMAW_ROOM_COUNT - 1;
  const isSanctuary = s === 4;
  return {
    id,
    key: `cindermaw_${s}`,
    index: id,
    name: NAMES[s],
    subtitle: `BAB XII · Cinder Maw · Tahap ${s + 1}/${CINDERMAW_ROOM_COUNT}`,
    zone: CINDERMAW_ZONE.id,
    biome: 'cinder',
    cindermaw: true,
    lavaTide: !isSanctuary,
    worldW: CINDERMAW_WORLD_W,
    spawn: { x: 80, y: CINDERMAW_FLOOR_Y - 46 },
    gate: { x: 1320, y: CINDERMAW_FLOOR_Y - 88, w: 48, h: 88, next: id + 1, label: isBoss ? 'Ke Arc VII: The Hollow Meridian' : `Ke ${NAMES[s + 1]}` },
    platforms: [
      { x: 0, y: CINDERMAW_FLOOR_Y, w: 380, h: 100 },
      { x: 380, y: 372, w: 210, h: 18 },
      { x: 650, y: 308, w: 220, h: 18 },
      { x: 930, y: 368, w: 200, h: 18 },
      { x: 1120, y: CINDERMAW_FLOOR_Y, w: 280, h: 100 },
    ],
    enemies: isBoss || isSanctuary
      ? []
      : [
          { type: 'cindermaw_stalker', x: 440, y: 372 - 44, minX: 380, maxX: 590 },
          { type: 'cindermaw_stalker', x: 740, y: 308 - 44, minX: 650, maxX: 870 },
          { type: 'cindermaw_colossus', x: 1160, y: CINDERMAW_FLOOR_Y - 64, minX: 1120, maxX: 1320 },
        ],
    boss: isBoss ? 'cindermaw_gharrow' : null,
    checkpoint: s === 0 || isSanctuary || isBoss
      ? { x: 140, y: CINDERMAW_FLOOR_Y - 44, w: 36, h: 44, name: isSanctuary ? 'Batu Dingin Kaldera' : 'Tungku Batu' }
      : null,
    npcs: [],
  };
});

export function validateCindermawRooms() {
  return CINDERMAW_ROOMS.length === 6
    && CINDERMAW_ROOMS[0].id === 957
    && CINDERMAW_ROOMS[5].id === 962
    && CINDERMAW_ROOMS[5].boss === 'cindermaw_gharrow';
}
