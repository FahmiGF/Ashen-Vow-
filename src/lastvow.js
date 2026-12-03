// Ashen Vow — Phase D (Arc XII): The Last Vow (Rooms 983-994, 12 rooms).
// True Finale Campaign Arc: Ash Regent -> The Last Warden -> The Unbroken Oath (6 phases).
// Unlocks True Ending & Oath Ledger epilogue summary.

export const LASTVOW_ROOM_START = 983;
export const LASTVOW_ROOM_COUNT = 12;
export const LASTVOW_FLOOR_Y = 470;
export const LASTVOW_WORLD_W = 1400;

export const LASTVOW_ZONE = {
  id: 'the_last_vow',
  name: 'The Last Vow',
  localName: 'Sumpah Terakhir · Arc XII',
  color: '#ffe082',
  glow: '#fff4cc',
  music: 'boss',
  bossMusic: 'boss',
  particle: 'ash',
  palette: {
    top: '#0c0806',
    mid: '#23160c',
    low: '#3c2512',
    glow: '#ffe082',
    fog: '#56361c',
  },
};

export const LASTVOW_ENEMY_INFO = {
  lastvow_ash_templar: {
    name: 'Templar of First Ash',
    ai: 'shielder',
    archetype: 'shielder',
    hp: 195,
    speed: 120,
    dmg: 33,
    w: 44,
    h: 58,
    color: '#f2c166',
    reward: 48,
  },
  lastvow_oath_sentinel: {
    name: 'Oathbound Sentinel',
    ai: 'pack',
    archetype: 'pack',
    hp: 155,
    speed: 175,
    dmg: 31,
    w: 40,
    h: 54,
    color: '#ffe599',
    reward: 44,
  },
  lastvow_echo_seraph: {
    name: 'Accord Seraph',
    ai: 'teleporter',
    archetype: 'teleporter',
    hp: 168,
    speed: 162,
    dmg: 34,
    w: 42,
    h: 56,
    color: '#fff0c2',
    reward: 50,
    elite: true,
  },
};

export const LASTVOW_BOSS_INFO = {
  lastvow_ash_regent: {
    name: 'Ash Regent',
    title: 'Pemangku Abu Terakhir · Gerbang Puncak',
    hp: 1900,
    w: 68,
    h: 98,
    color: '#e8b664',
    maxPhases: 3,
    phaseThresholds: [0.66, 0.33],
    speed: 168,
    dmg: 35,
    contact: 30,
    reward: 340,
    music: 'boss',
    dialogue: {
      intro: [{ speaker: 'Ash Regent', text: 'Dua belas arc membawamu kemari. Buktikan bahwa sumpahmu bukan sekadar debu.' }],
      phase2: [{ speaker: 'Ash Regent', text: 'Segala mahkota lama bersatu di bawah titah bara!' }],
      phase3: [{ speaker: 'Ash Regent', text: 'Hanya pewaris sejati yang melangkahi abu ini!' }],
      defeat: [{ speaker: 'Ash Regent', text: 'Jalan terbuka menuju Penjaga Terakhir.' }],
    },
  },
  lastvow_last_warden: {
    name: 'The Last Warden',
    title: 'Penjaga Takhta Terakhir · Kembaran Mordrake',
    hp: 2250,
    w: 74,
    h: 106,
    color: '#ffd166',
    maxPhases: 4,
    phaseThresholds: [0.75, 0.5, 0.25],
    speed: 174,
    dmg: 38,
    contact: 34,
    reward: 400,
    music: 'boss',
    dialogue: {
      intro: [{ speaker: 'The Last Warden', text: 'Di sinilah Warden pertama dan terakhir berdiri menjaga keheningan dunia.' }],
      phase2: [{ speaker: 'The Last Warden', text: 'Perisai tua tak pernah pecah oleh keraguan!' }],
      phase3: [{ speaker: 'The Last Warden', text: 'Sumpah seluruh penjaga bergema di dalam baju besi ini!' }],
      phase4: [{ speaker: 'The Last Warden', text: 'Satu benturan terakhir sebelum Takhta Sumpah Utuh!' }],
      defeat: [{ speaker: 'The Last Warden', text: 'Melangkahlah ke puncak sejati. The Unbroken Oath menunggumu.' }],
    },
  },
  lastvow_unbroken_oath: {
    name: 'The Unbroken Oath',
    title: 'Sumpah Yang Tak Terpatahkan · Final Boss (Arc XII)',
    hp: 3200,
    w: 84,
    h: 120,
    color: '#ffe89c',
    maxPhases: 6,
    phaseThresholds: [0.83, 0.66, 0.5, 0.33, 0.16],
    speed: 186,
    dmg: 42,
    contact: 38,
    reward: 'victory',
    music: 'boss',
    dialogue: {
      intro: [{ speaker: 'The Unbroken Oath', text: 'Akulah Sumpah Pertama sebelum abu, sebelum naga, sebelum celah waktu. Jadilah penutup semua kisah.' }],
      phase2: [{ speaker: 'The Unbroken Oath', text: 'Fase II — Gema Perang Salib dan Yang Terjatuh turun!' }],
      phase3: [{ speaker: 'The Unbroken Oath', text: 'Fase III — Celah Meridian dan Perjanjian Terbuka!' }],
      phase4: [{ speaker: 'The Unbroken Oath', text: 'Fase IV — Gerhana dan Astral menyatukan seluruh langit!' }],
      phase5: [{ speaker: 'The Unbroken Oath', text: 'Fase V — Air Pasang Cistern dan Sembilan Sumbu Orsella menyala!' }],
      phase6: [{ speaker: 'The Unbroken Oath', text: 'Fase VI — Inilah Sumpah Terakhir! Patahkan mahkota atau jadilah abadi!' }],
      defeat: [
        { speaker: 'The Unbroken Oath', text: 'Sumpah pertama selesai ditebus... tidak ada lagi utang di antara abu.' },
        { speaker: 'The Oathbound', text: 'True Ending tercapai. Oath Ledger mencatat seluruh perjalananmu dari Gerbang Abu hingga Sumpah Terakhir.' },
      ],
    },
  },
};

const ACTS = [
  { id: 'pilgrims_stair', name: 'Tangga Peziarah Terakhir', boss: 'lastvow_ash_regent', enemies: ['lastvow_oath_sentinel', 'lastvow_ash_templar'] },
  { id: 'keepers_bastion', name: 'Benteng Penjaga Terakhir', boss: 'lastvow_last_warden', enemies: ['lastvow_ash_templar', 'lastvow_echo_seraph'] },
  { id: 'crown_of_oaths', name: 'Takhta Sumpah Abadi', boss: 'lastvow_unbroken_oath', enemies: ['lastvow_oath_sentinel', 'lastvow_echo_seraph'] },
];

export const LASTVOW_ROOMS = [];
let gid = LASTVOW_ROOM_START;
for (let a = 0; a < ACTS.length; a += 1) {
  const act = ACTS[a];
  for (let s = 0; s < 4; s += 1) {
    const isBoss = s === 3;
    const isFinalRoom = gid === LASTVOW_ROOM_START + LASTVOW_ROOM_COUNT - 1;
    LASTVOW_ROOMS.push({
      id: gid,
      key: `lastvow_${a * 4 + s}`,
      index: gid,
      name: `${act.name} — ${s + 1}/4`,
      subtitle: `ARC XII · The Last Vow · Ruang ${gid}`,
      zone: LASTVOW_ZONE.id,
      biome: 'ashen',
      lastvow: true,
      trueEndingRoom: isFinalRoom,
      worldW: LASTVOW_WORLD_W,
      spawn: { x: 80, y: LASTVOW_FLOOR_Y - 46 },
      gate: isFinalRoom
        ? null
        : { x: 1320, y: LASTVOW_FLOOR_Y - 88, w: 48, h: 88, next: gid + 1, label: 'Menuju Takhta Sumpah' },
      platforms: [
        { x: 0, y: LASTVOW_FLOOR_Y, w: 1400, h: 100 },
        { x: 240, y: 368, w: 220, h: 18 },
        { x: 580, y: 298, w: 240, h: 18 },
        { x: 940, y: 368, w: 220, h: 18 },
      ],
      enemies: isBoss
        ? []
        : [
            { type: act.enemies[0], x: 460, y: LASTVOW_FLOOR_Y - 56, minX: 140, maxX: 960 },
            { type: act.enemies[1], x: 900, y: LASTVOW_FLOOR_Y - 58, minX: 420, maxX: 1280 },
          ],
      boss: isBoss ? act.boss : null,
      checkpoint: s === 0 || isBoss ? { x: 140, y: LASTVOW_FLOOR_Y - 44, w: 36, h: 44, name: act.name } : null,
      npcs: isFinalRoom ? [{ name: 'Oath Chronicle', localName: 'Kronik Sumpah Terakhir', x: 205, y: LASTVOW_FLOOR_Y - 46, line: 'Kalahkan The Unbroken Oath untuk membuka True Ending & Oath Ledger.' }] : [],
    });
    gid += 1;
  }
}

export function computeOathLedger(progress = {}) {
  const cleared = Array.isArray(progress?.cleared) ? progress.cleared : [];
  const clearedCount = cleared.filter(Boolean).length;
  const trueEndingUnlocked = Boolean(cleared[994]);
  const bossesDefeated = [
    { id: 'oathbreaker', cleared: Boolean(cleared[13]) },
    { id: 'frostglass_ysolde', cleared: Boolean(cleared[956]) },
    { id: 'cindermaw_gharrow', cleared: Boolean(cleared[962]) },
    { id: 'meridian_oathbreaker', cleared: Boolean(cleared[982]) },
    { id: 'lastvow_unbroken_oath', cleared: trueEndingUnlocked },
  ];
  return {
    trueEndingUnlocked,
    clearedRooms: clearedCount,
    totalCampaignRooms: 995,
    bossesDefeated,
    titleEarned: trueEndingUnlocked ? 'Bearer of the Unbroken Vow' : 'Oathbound Pilgrim',
  };
}

export function validateLastVowRooms() {
  return LASTVOW_ROOMS.length === 12
    && LASTVOW_ROOMS[0].id === 983
    && LASTVOW_ROOMS[11].id === 994
    && LASTVOW_ROOMS[11].boss === 'lastvow_unbroken_oath';
}
