// Ashen Vow v0.46.0 — ARC V: THE ASHFALL ACCORD (Phase 4.3).
//
// A diplomatic war arc between The Radiant Crusade and The Fallen Ones.
// 20 rooms (931-950) across 4 regions x 5 stages, 6 ashfall_* enemies,
// 5 multi-phase bosses with a Faction Choice ('crusade' vs 'fallen') that
// swaps the Region 2 boss (Ser Varga vs Seraph Lune) and culminates in the
// 5-phase Treaty-Breaker.
//
// Pure data + deterministic rules: no DOM, no audio, no storage.

export const ASHFALL_VERSION = 1;
export const ASHFALL_ARC_ID = 'ashfall';
export const ASHFALL_NAME = 'The Ashfall Accord';
export const ASHFALL_LOCAL_NAME = 'Perjanjian Gugur Abu';
export const ASHFALL_SUBTITLE = 'Di antara dua sumpah yang bertikai, satu perjanjian harus ditebus.';

export const ASHFALL_ROOM_START = 931;
export const ASHFALL_REGION_COUNT = 4;
export const ASHFALL_STAGES_PER_REGION = 5;
export const ASHFALL_ROOM_COUNT = ASHFALL_REGION_COUNT * ASHFALL_STAGES_PER_REGION; // 20 (931-950)
export const ASHFALL_FLOOR_Y = 470;
export const ASHFALL_WORLD_W = 1400;

const asInt = (value, fallback = 0) => {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) ? n : fallback;
};

export const ASHFALL_ZONE = {
  id: 'ashfall',
  name: ASHFALL_NAME,
  localName: ASHFALL_LOCAL_NAME,
  color: '#d97b4a',
  glow: '#ffcf96',
  music: 'ashfall',
  bossMusic: 'ashfallBoss',
  particle: 'embers',
  palette: {
    top: '#120806',
    mid: '#2c150f',
    low: '#4a2318',
    glow: '#e88b52',
    fog: '#5e2e20',
  },
};

export const ASHFALL_FACTIONS = {
  crusade: {
    id: 'crusade',
    name: 'The Radiant Accord',
    localName: 'Perjanjian Perang Salib',
    glyph: '⚔',
    bonusLabel: '+12% Damage · Bos Wilayah II: Seraph Lune',
    damageMult: 1.12,
    hpBonus: 0,
    region2Boss: 'ashfall_lune',
  },
  fallen: {
    id: 'fallen',
    name: 'The Fallen Compact',
    localName: 'Pakta Yang Terjatuh',
    glyph: '🪶',
    bonusLabel: '+15 Max HP · Bos Wilayah II: Ser Varga',
    damageMult: 1.0,
    hpBonus: 15,
    region2Boss: 'ashfall_varga',
  },
};

const REGION_SOURCE = [
  {
    id: 'ashen_border',
    name: 'Ashen Border',
    localName: 'Perbatasan Abu',
    subtitle: 'Neutral trench where banners of Heaven and the Crusade burn together',
    gimmick: 'Pilih faksi Perjanjian (Crusade atau Fallen) di Hub sebelum melintasi parit.',
    boss: 'ashfall_accord_herald',
    color: '#d97b4a',
    glyph: '⚑',
    enemies: ['ashfall_envoy', 'ashfall_halberdier', 'ashfall_treaty_hound'],
    hint: 'Dua pasukan saling membidik, tetapi abu dari bawah sudah merayap naik.',
  },
  {
    id: 'treaty_bridge',
    name: 'Treaty Bridge',
    localName: 'Jembatan Perjanjian',
    subtitle: 'Suspended diplomat span guarded by your rival faction champion',
    gimmick: 'Pilihan faksi menentukan lawanmu: Ser Varga (Crusade) atau Seraph Lune (Fallen).',
    boss: 'ashfall_varga',
    color: '#e8b664',
    glyph: '⚖',
    enemies: ['ashfall_halberdier', 'ashfall_pyromancer', 'ashfall_cinder_guard'],
    hint: 'Di tengah jembatan, kesetiaanmu akan ditagih.',
  },
  {
    id: 'cinder_embassy',
    name: 'Cinder Embassy',
    localName: 'Kedutaan Bara',
    subtitle: 'Charred negotiation halls steeped in molten wax seals',
    gimmick: 'Segel lilin panas dan penjaga kedutaan menutup pintu mundur.',
    boss: 'ashfall_diplomat',
    color: '#c95e4a',
    glyph: '📜',
    enemies: ['ashfall_pyromancer', 'ashfall_cinder_guard', 'ashfall_envoy'],
    hint: 'Para diplomat menulis syarat damai di atas kulit yang terbakar.',
  },
  {
    id: 'broken_oaths_hall',
    name: 'Hall of Broken Oaths',
    localName: 'Balai Sumpah Terpecah',
    subtitle: 'Where the Twin Banners fall before The Treaty-Breaker strikes',
    gimmick: 'Dua bos puncak beruntun: Twin Banners (949) lalu The Treaty-Breaker 5 fase (950).',
    boss: 'ashfall_treaty_breaker',
    color: '#ff4f42',
    glyph: '⛓',
    enemies: ['ashfall_oath_breaker', 'ashfall_cinder_guard', 'ashfall_treaty_hound'],
    hint: 'Setiap sumpah yang diingkari berkumpul menjadi satu bilah terakhir.',
  },
];

export const ASHFALL_REGIONS = REGION_SOURCE.map((region, idx) => ({
  ...region,
  order: idx + 1,
  roomStart: ASHFALL_ROOM_START + idx * ASHFALL_STAGES_PER_REGION,
  roomEnd: ASHFALL_ROOM_START + idx * ASHFALL_STAGES_PER_REGION + ASHFALL_STAGES_PER_REGION - 1,
}));

export const ASHFALL_ENEMY_INFO = {
  ashfall_envoy: {
    name: 'Ashfall Envoy',
    ai: 'chaser',
    hp: 96,
    speed: 155,
    dmg: 20,
    w: 30,
    h: 44,
    color: '#d97b4a',
    reward: 26,
  },
  ashfall_halberdier: {
    name: 'Treaty Halberdier',
    ai: 'lunge',
    hp: 112,
    speed: 145,
    dmg: 23,
    w: 34,
    h: 50,
    color: '#e8b664',
    reward: 28,
  },
  ashfall_pyromancer: {
    name: 'Seal Pyromancer',
    ai: 'ranged',
    hp: 88,
    speed: 108,
    dmg: 22,
    w: 30,
    h: 46,
    color: '#ff7048',
    reward: 30,
  },
  ashfall_treaty_hound: {
    name: 'Ashen Hound',
    ai: 'lunge',
    hp: 102,
    speed: 186,
    dmg: 23,
    w: 38,
    h: 36,
    color: '#c95e4a',
    reward: 29,
  },
  ashfall_cinder_guard: {
    name: 'Cinder Guard',
    ai: 'slam',
    hp: 152,
    speed: 96,
    dmg: 28,
    w: 44,
    h: 58,
    color: '#a8422c',
    reward: 36,
    elite: true,
  },
  ashfall_oath_breaker: {
    name: 'Remnant Oathbreaker',
    ai: 'slam',
    hp: 168,
    speed: 104,
    dmg: 31,
    w: 46,
    h: 60,
    color: '#ff4f42',
    reward: 42,
    elite: true,
  },
};

export const ASHFALL_BOSS_INFO = {
  ashfall_accord_herald: {
    name: 'Accord Herald',
    title: 'Pembawa Perjanjian Pertama',
    hp: 960,
    w: 62,
    h: 92,
    color: '#d97b4a',
    maxPhases: 3,
    phaseThresholds: [0.66, 0.33],
    speed: 154,
    dmg: 27,
    contact: 24,
    reward: 190,
    music: 'ashfallBoss',
    dialogue: {
      intro: [{ speaker: 'Accord Herald', text: 'Dua panji turun untuk berunding. Hanya satu yang boleh keluar dari parit ini.' }],
      phase2: [{ speaker: 'Accord Herald', text: 'Segel perbatasan dibuka! Sampaikan namamu dengan pedang!' }],
      phase3: [{ speaker: 'Accord Herald', text: 'Meski aku gugur, pilihan faksimu sudah tercatat!' }],
      defeat: [{ speaker: 'Accord Herald', text: 'Jembatan Perjanjian terbuka. Di sana wakil lawan menunggumu.' }],
    },
  },
  ashfall_varga: {
    name: 'Ser Varga',
    title: 'Panglima Perang Salib · Faksi Lawan',
    hp: 1120,
    w: 66,
    h: 96,
    color: '#e8b664',
    maxPhases: 3,
    phaseThresholds: [0.66, 0.33],
    speed: 160,
    dmg: 30,
    contact: 26,
    reward: 230,
    music: 'ashfallBoss',
    dialogue: {
      intro: [{ speaker: 'Ser Varga', text: 'Kau bersekutu dengan Yang Terjatuh? Maka pedang Perang Salib yang menjawabmu.' }],
      phase2: [{ speaker: 'Ser Varga', text: 'Perjanjian kalian hanyalah pengkhianatan yang diperhalus!' }],
      phase3: [{ speaker: 'Ser Varga', text: 'Demi panji yang tak pernah patah—majulah!' }],
      defeat: [{ speaker: 'Ser Varga', text: 'Jika kau mampu menembusku... mungkin Perang Salib memang harus mendengar suaramu.' }],
    },
  },
  ashfall_lune: {
    name: 'Seraph Lune',
    title: 'Utusan Yang Terjatuh · Faksi Lawan',
    hp: 1080,
    w: 64,
    h: 94,
    color: '#9ee6ff',
    maxPhases: 3,
    phaseThresholds: [0.66, 0.33],
    speed: 166,
    dmg: 29,
    contact: 25,
    reward: 230,
    music: 'ashfallBoss',
    dialogue: {
      intro: [{ speaker: 'Seraph Lune', text: 'Kau memilih berdiri bersama para penindas surga? Baik. Lihat sayap yang mereka patahkan.' }],
      phase2: [{ speaker: 'Seraph Lune', text: 'Cahaya dingin akan membekukan jembatan ini!' }],
      phase3: [{ speaker: 'Seraph Lune', text: 'Tak akan kubiarkan perjanjian berat sebelah itu diteken!' }],
      defeat: [{ speaker: 'Seraph Lune', text: 'Kau bertarung dengan jujur. Pergilah ke Kedutaan Bara.' }],
    },
  },
  ashfall_diplomat: {
    name: 'Ash Diplomat',
    title: 'Penjaga Kedutaan Bara',
    hp: 1200,
    w: 64,
    h: 96,
    color: '#c95e4a',
    maxPhases: 3,
    phaseThresholds: [0.66, 0.33],
    speed: 158,
    dmg: 30,
    contact: 27,
    reward: 250,
    music: 'ashfallBoss',
    dialogue: {
      intro: [{ speaker: 'Ash Diplomat', text: 'Setiap kalimat perjanjian dibayar dengan sekian liter abu. Berapa yang siap kaubayar?' }],
      phase2: [{ speaker: 'Ash Diplomat', text: 'Klausul kedua dimulai—tak ada gencatan senjata!' }],
      phase3: [{ speaker: 'Ash Diplomat', text: 'Bakar mejanya! Biar hanya yang terkuat yang tersisa!' }],
      defeat: [{ speaker: 'Ash Diplomat', text: 'Kedutaan jatuh. Balai Sumpah Terpecah ada di hadapanmu.' }],
    },
  },
  ashfall_treaty_breaker: {
    name: 'The Treaty-Breaker',
    title: 'Pemutus Perjanjian · Pemilik Sumpah Terakhir',
    hp: 1560,
    w: 76,
    h: 110,
    color: '#ff4f42',
    maxPhases: 5,
    phaseThresholds: [0.8, 0.6, 0.4, 0.2],
    speed: 176,
    dmg: 34,
    contact: 32,
    reward: 'victory',
    music: 'ashfallBoss',
    dialogue: {
      intro: [{ speaker: 'The Treaty-Breaker', text: 'Perjanjian dibuat hanya untuk memberi alasan pada pedang berikutnya.' }],
      phase2: [{ speaker: 'The Treaty-Breaker', text: 'Panji Kembar telah kusatukan menjadi satu amarah!' }],
      phase3: [{ speaker: 'The Treaty-Breaker', text: 'Crusade dan Fallen tak pernah benar—hanya abu yang kekal!' }],
      phase4: [{ speaker: 'The Treaty-Breaker', text: 'Fase keempat! Biar seluruh balai runtuh menimpa sumpahmu!' }],
      phase5: [{ speaker: 'The Treaty-Breaker', text: 'Satu nafas terakhir! Tunjukkan siapa yang layak menulis damai!' }],
      defeat: [
        { speaker: 'The Treaty-Breaker', text: 'Perjanjian patah... kini dua kubu hanya memiliki ruang untuk memulai ulang.' },
        { speaker: 'The Oathbound', text: 'Arc V selesai. Sumpah di antara abu kini tenang.' },
      ],
    },
  },
};

function makeAshfallPlatforms(stageIdx) {
  const gap = stageIdx % 2 === 1;
  const platforms = [
    { x: 0, y: ASHFALL_FLOOR_Y, w: gap ? 430 : 1400, h: 100 },
  ];
  if (gap) {
    platforms.push({ x: 540, y: ASHFALL_FLOOR_Y, w: 320, h: 100 });
    platforms.push({ x: 970, y: ASHFALL_FLOOR_Y, w: 430, h: 100 });
  }
  platforms.push({ x: 250, y: 374, w: 190, h: 18 });
  platforms.push({ x: 580, y: 318, w: 220, h: 18 });
  platforms.push({ x: 940, y: 368, w: 190, h: 18 });
  return platforms;
}

function makeAshfallEnemies(region, stageIdx, isBossRoom) {
  if (isBossRoom) return [];
  const pool = region.enemies;
  const count = 4 + (stageIdx % 3);
  const out = [];
  for (let i = 0; i < count; i++) {
    const type = pool[(stageIdx + i) % pool.length];
    const x = 330 + i * 190;
    out.push({
      type,
      x,
      y: ASHFALL_FLOOR_Y - (ASHFALL_ENEMY_INFO[type]?.h || 46),
      minX: Math.max(80, x - 140),
      maxX: Math.min(ASHFALL_WORLD_W - 100, x + 140),
    });
  }
  return out;
}

const ROOM_LIST = [];
let globalIdx = ASHFALL_ROOM_START;

for (let r = 0; r < ASHFALL_REGIONS.length; r++) {
  const region = ASHFALL_REGIONS[r];
  for (let s = 0; s < ASHFALL_STAGES_PER_REGION; s++) {
    const isBossRoom = s === ASHFALL_STAGES_PER_REGION - 1;
    const bossKind = isBossRoom ? region.boss : null;
    const nextIdx = globalIdx < ASHFALL_ROOM_START + ASHFALL_ROOM_COUNT - 1 ? globalIdx + 1 : null;

    ROOM_LIST.push({
      id: globalIdx,
      key: `ashfall_${r * 5 + s}`,
      index: globalIdx,
      name: `${region.name} — Tahap ${s + 1}`,
      subtitle: `${region.localName} · Tahap ${s + 1}/5`,
      zone: 'ashfall',
      biome: 'ashfall',
      ashfall: true,
      ashfallRegion: region.id,
      ashfallFactionBossSlot: r === 1 && isBossRoom,
      weather: 'embers',
      condition: region.gimmick,
      worldW: ASHFALL_WORLD_W,
      spawn: { x: 80, y: ASHFALL_FLOOR_Y - 46 },
      gate: nextIdx
        ? { x: 1318, y: ASHFALL_FLOOR_Y - 88, w: 48, h: 88, next: nextIdx, label: `Ke Tahap ${r * 5 + s + 2}` }
        : null,
      platforms: makeAshfallPlatforms(s),
      enemies: makeAshfallEnemies(region, s, isBossRoom),
      boss: bossKind,
      checkpoint: s === 0 || isBossRoom ? { x: 140, y: ASHFALL_FLOOR_Y - 44, w: 36, h: 44, name: region.localName } : null,
      npcs:
        s === 0
          ? [{ name: 'Accord Envoy', localName: 'Utusan Perjanjian', x: 195, y: ASHFALL_FLOOR_Y - 46, line: region.hint }]
          : [],
    });
    globalIdx += 1;
  }
}

export const ASHFALL_ROOMS = ROOM_LIST;

export function bossForAshfallRoom(roomIndex, faction = 'crusade') {
  const room = ASHFALL_ROOMS[roomIndex - ASHFALL_ROOM_START];
  if (!room) return null;
  if (room.ashfallFactionBossSlot) {
    return ASHFALL_FACTIONS[faction]?.region2Boss || 'ashfall_lune';
  }
  return room.boss || null;
}

export function defaultAshfallProgress() {
  return {
    version: ASHFALL_VERSION,
    unlocked: false,
    cleared: false,
    faction: 'crusade',
    roomsCleared: {},
    bosses: {},
  };
}

export function sanitizeAshfallProgress(raw) {
  const base = defaultAshfallProgress();
  if (!raw || typeof raw !== 'object') return base;
  const roomsCleared = {};
  if (raw.roomsCleared && typeof raw.roomsCleared === 'object') {
    for (const [k, v] of Object.entries(raw.roomsCleared)) {
      const idx = asInt(k, -1);
      if (idx >= ASHFALL_ROOM_START && idx < ASHFALL_ROOM_START + ASHFALL_ROOM_COUNT && v) {
        roomsCleared[idx] = true;
      }
    }
  }
  const bosses = {};
  if (raw.bosses && typeof raw.bosses === 'object') {
    for (const key of Object.keys(ASHFALL_BOSS_INFO)) {
      if (raw.bosses[key]) bosses[key] = true;
    }
  }
  const faction = ASHFALL_FACTIONS[raw.faction] ? raw.faction : 'crusade';
  return {
    version: ASHFALL_VERSION,
    unlocked: !!raw.unlocked || Object.keys(roomsCleared).length > 0 || Object.keys(bosses).length > 0,
    cleared: !!raw.cleared || !!bosses.ashfall_treaty_breaker,
    faction,
    roomsCleared,
    bosses,
  };
}

export function ashfallUnlocked(progress) {
  if (!progress || typeof progress !== 'object') return false;
  if (progress.ashfall?.unlocked || progress.ashfall?.cleared) return true;
  if (progress.crusade?.cleared || progress.rift?.cleared || progress.unwritten?.cleared || progress.victory) return true;
  return false;
}

export function recordAshfallRoom(progress, roomIndex) {
  const st = sanitizeAshfallProgress(progress?.ashfall);
  if (roomIndex >= ASHFALL_ROOM_START && roomIndex < ASHFALL_ROOM_START + ASHFALL_ROOM_COUNT) {
    st.unlocked = true;
    st.roomsCleared[roomIndex] = true;
  }
  return st;
}

export function recordAshfallBoss(progress, bossKind) {
  const st = sanitizeAshfallProgress(progress?.ashfall);
  if (ASHFALL_BOSS_INFO[bossKind]) {
    st.unlocked = true;
    st.bosses[bossKind] = true;
    if (bossKind === 'ashfall_treaty_breaker') st.cleared = true;
  }
  return st;
}

export function ashfallSummary(progress) {
  const st = sanitizeAshfallProgress(progress?.ashfall);
  return {
    unlocked: ashfallUnlocked(progress),
    cleared: st.cleared,
    faction: st.faction,
    rooms: Object.keys(st.roomsCleared).length,
    totalRooms: ASHFALL_ROOM_COUNT,
    bosses: Object.keys(st.bosses).length,
    totalBosses: Object.keys(ASHFALL_BOSS_INFO).length,
  };
}

export function validateAshfallRooms() {
  const errors = [];
  if (ASHFALL_ROOMS.length !== ASHFALL_ROOM_COUNT) {
    errors.push(`Expected ${ASHFALL_ROOM_COUNT} Ashfall rooms, got ${ASHFALL_ROOMS.length}`);
  }
  for (let i = 0; i < ASHFALL_ROOMS.length; i++) {
    const room = ASHFALL_ROOMS[i];
    if (room.id !== ASHFALL_ROOM_START + i) {
      errors.push(`Room ${room.key} expected id ${ASHFALL_ROOM_START + i}, got ${room.id}`);
    }
    for (const e of room.enemies) {
      if (!ASHFALL_ENEMY_INFO[e.type]) errors.push(`Unknown enemy ${e.type} in ${room.id}`);
    }
    if (room.boss && !ASHFALL_BOSS_INFO[room.boss]) {
      errors.push(`Unknown boss ${room.boss} in ${room.id}`);
    }
  }
  return { ok: errors.length === 0, errors };
}
