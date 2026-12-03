// Ashen Vow — Phase D (Arc VII): The Hollow Meridian (Rooms 963-982, 20 rooms).
// Fills the final missing Arc numeral in storymap.js with 4 Future-Echo zones and 5 bosses.

export const MERIDIAN_ROOM_START = 963;
export const MERIDIAN_ROOM_COUNT = 20;
export const MERIDIAN_FLOOR_Y = 470;
export const MERIDIAN_WORLD_W = 1400;

export const MERIDIAN_ZONE = {
  id: 'hollow_meridian',
  name: 'The Hollow Meridian',
  localName: 'Meridian Kosong · Arc VII',
  color: '#6ce6d4',
  glow: '#c6fff6',
  music: 'astral',
  bossMusic: 'boss',
  particle: 'stars',
  palette: {
    top: '#050b12',
    mid: '#0c1f2e',
    low: '#143245',
    glow: '#6ce6d4',
    fog: '#1e4a5f',
  },
};

export const MERIDIAN_ENEMY_INFO = {
  meridian_echo_wraith: {
    name: 'Chrono Wraith',
    ai: 'teleporter',
    archetype: 'teleporter',
    hp: 118,
    speed: 144,
    dmg: 26,
    w: 36,
    h: 52,
    color: '#7ef0e0',
    reward: 36,
  },
  meridian_clock_guard: {
    name: 'Meridian Sentinel',
    ai: 'shielder',
    archetype: 'shielder',
    hp: 175,
    speed: 108,
    dmg: 31,
    w: 44,
    h: 58,
    color: '#9ee6d8',
    reward: 44,
    elite: true,
  },
  meridian_paradox_caster: {
    name: 'Paradox Scribe',
    ai: 'support',
    archetype: 'support',
    hp: 112,
    speed: 116,
    dmg: 25,
    w: 36,
    h: 50,
    color: '#a8b8ff',
    reward: 38,
  },
  meridian_fracture_knight: {
    name: 'Temporal Knight',
    ai: 'phase-walker',
    archetype: 'phase-walker',
    hp: 162,
    speed: 140,
    dmg: 30,
    w: 42,
    h: 56,
    color: '#ff9fe5',
    reward: 45,
    elite: true,
  },
};

export const MERIDIAN_BOSS_INFO = {
  meridian_clockmaid: {
    name: 'Meridian Clockmaid',
    title: 'Penjaga Jarum Pertama · Arc VII',
    hp: 1380,
    w: 62,
    h: 94,
    color: '#6ce6d4',
    maxPhases: 3,
    phaseThresholds: [0.66, 0.33],
    speed: 164,
    dmg: 30,
    contact: 26,
    reward: 240,
    music: 'boss',
    dialogue: {
      intro: [{ speaker: 'Clockmaid', text: 'Jarum menit dunia berhenti di gerbang ini.' }],
      phase2: [{ speaker: 'Clockmaid', text: 'Putaran balik! Langkahmu kuukur sepersekian detik!' }],
      phase3: [{ speaker: 'Clockmaid', text: 'Detik terakhir sebelum waktu retak!' }],
      defeat: [{ speaker: 'Clockmaid', text: 'Jarum patah... gema Mordrake di masa depan telah bangun.' }],
    },
  },
  meridian_future_mordrake: {
    name: 'Future Mordrake',
    title: 'Bayangan Warden Seribu Tahun Kemudian',
    hp: 1520,
    w: 68,
    h: 98,
    color: '#c8a070',
    maxPhases: 3,
    phaseThresholds: [0.66, 0.33],
    speed: 156,
    dmg: 33,
    contact: 28,
    reward: 260,
    music: 'boss',
    dialogue: {
      intro: [{ speaker: 'Future Mordrake', text: 'Di garis waktu ini, Singgasana Bara tak pernah padam—pedangku hanya berkarat oleh abu.' }],
      phase2: [{ speaker: 'Future Mordrake', text: 'Seribu kemenangan palsu menimpamu sekaligus!' }],
      phase3: [{ speaker: 'Future Mordrake', text: 'Jadilah penjaga berikutnya atau runtuhkan aku!' }],
      defeat: [{ speaker: 'Future Mordrake', text: 'Masih secepat dulu... hadapi naga masa depan di langit retak.' }],
    },
  },
  meridian_future_vhael: {
    name: 'Future Vhael',
    title: 'Naga Abu Yang Tak Pernah Mati',
    hp: 1680,
    w: 84,
    h: 102,
    color: '#ff965a',
    maxPhases: 4,
    phaseThresholds: [0.75, 0.5, 0.25],
    speed: 168,
    dmg: 34,
    contact: 30,
    reward: 290,
    music: 'boss',
    dialogue: {
      intro: [{ speaker: 'Future Vhael', text: 'Sayap abu ini telah melintasi kehancuran semua arc!' }],
      phase2: [{ speaker: 'Future Vhael', text: 'Badai skala bintang menyala di atas meridian!' }],
      phase3: [{ speaker: 'Future Vhael', text: 'Gema naga purba turun ke batu!' }],
      phase4: [{ speaker: 'Future Vhael', text: 'Terbakar sampai garis waktu terakhir!' }],
      defeat: [{ speaker: 'Future Vhael', text: 'Napas terakhir padam... Jam Kosong menunggu di menara tengah.' }],
    },
  },
  meridian_hollow_hour: {
    name: 'The Hollow Hour',
    title: 'Jam Keduabelas Tanpa Detak',
    hp: 1840,
    w: 72,
    h: 104,
    color: '#9aa8ff',
    maxPhases: 4,
    phaseThresholds: [0.75, 0.5, 0.25],
    speed: 170,
    dmg: 35,
    contact: 31,
    reward: 320,
    music: 'boss',
    dialogue: {
      intro: [{ speaker: 'The Hollow Hour', text: 'Semua sumpah yang ditunda berkumpul menjadi satu jam hampa.' }],
      phase2: [{ speaker: 'The Hollow Hour', text: 'Tiga lonceng menunda masa depanmu!' }],
      phase3: [{ speaker: 'The Hollow Hour', text: 'Masa lalu dan esok bertabrakan di pusat menara!' }],
      phase4: [{ speaker: 'The Hollow Hour', text: 'Hanya kehendakmu yang sanggup menembus nol!' }],
      defeat: [{ speaker: 'The Hollow Hour', text: 'Detik kembali mengalir ke Sanctum Terakhir.' }],
    },
  },
  meridian_oathbreaker: {
    name: 'Meridian Oathbreaker',
    title: 'Pemutus Sumpah Meridian · Penguasa Arc VII',
    hp: 2150,
    w: 76,
    h: 110,
    color: '#6ce6d4',
    maxPhases: 5,
    phaseThresholds: [0.8, 0.6, 0.4, 0.2],
    speed: 178,
    dmg: 37,
    contact: 34,
    reward: 420,
    music: 'boss',
    dialogue: {
      intro: [{ speaker: 'Meridian Oathbreaker', text: 'Kau menutup celah nomor tujuh? Maka hadapi wujud masa depan sumpahmu sendiri.' }],
      phase2: [{ speaker: 'Meridian Oathbreaker', text: 'Gema seluruh garis waktu membelah ruang ini!' }],
      phase3: [{ speaker: 'Meridian Oathbreaker', text: 'Realitas A dan B melebur dalam tebasan!' }],
      phase4: [{ speaker: 'Meridian Oathbreaker', text: 'Tidak ada masa depan selain yang kaukalahkan sekarang!' }],
      phase5: [{ speaker: 'Meridian Oathbreaker', text: 'Selesaikan Arc VII dan buka jalan menuju Sumpah Terakhir!' }],
      defeat: [{ speaker: 'Meridian Oathbreaker', text: 'Meridian utuh kembali... Gerbang Arc XII kini terlihat di puncak terakhir.' }],
    },
  },
};

const REGIONS = [
  { id: 'clock_gate', name: 'Gerbang Jam Kosong', boss: 'meridian_clockmaid', enemies: ['meridian_echo_wraith', 'meridian_paradox_caster'] },
  { id: 'future_throne', name: 'Reruntuhan Takhta Masa Depan', boss: 'meridian_future_mordrake', enemies: ['meridian_clock_guard', 'meridian_echo_wraith'] },
  { id: 'dragon_spire', name: 'Puncak Naga Gema', boss: 'meridian_future_vhael', enemies: ['meridian_fracture_knight', 'meridian_paradox_caster'] },
  { id: 'hollow_belltower', name: 'Menara Jam Hampa', boss: 'meridian_hollow_hour', enemies: ['meridian_clock_guard', 'meridian_fracture_knight'] },
  { id: 'meridian_sanctum', name: 'Sanctum Meridian', boss: 'meridian_oathbreaker', enemies: ['meridian_echo_wraith', 'meridian_fracture_knight'] },
];

export const MERIDIAN_ROOMS = [];
let nextId = MERIDIAN_ROOM_START;
for (let r = 0; r < REGIONS.length; r += 1) {
  const reg = REGIONS[r];
  for (let s = 0; s < 4; s += 1) {
    const isBoss = s === 3;
    MERIDIAN_ROOMS.push({
      id: nextId,
      key: `meridian_${r * 4 + s}`,
      index: nextId,
      name: `${reg.name} — ${s + 1}/4`,
      subtitle: `ARC VII · The Hollow Meridian · Ruang ${nextId}`,
      zone: MERIDIAN_ZONE.id,
      biome: 'astral',
      meridian: true,
      futureEchoOverlay: s >= 1,
      worldW: MERIDIAN_WORLD_W,
      spawn: { x: 80, y: MERIDIAN_FLOOR_Y - 46 },
      gate: { x: 1320, y: MERIDIAN_FLOOR_Y - 88, w: 48, h: 88, next: nextId + 1, label: nextId === 982 ? 'Ke Arc XII: The Last Vow' : 'Lanjut Meridian' },
      platforms: [
        { x: 0, y: MERIDIAN_FLOOR_Y, w: 1400, h: 100 },
        { x: 260, y: 365, w: 220, h: 18 },
        { x: 600, y: 300, w: 220, h: 18 },
        { x: 960, y: 365, w: 220, h: 18 },
      ],
      enemies: isBoss
        ? []
        : [
            { type: reg.enemies[0], x: 420, y: MERIDIAN_FLOOR_Y - 52, minX: 120, maxX: 920 },
            { type: reg.enemies[1], x: 820, y: MERIDIAN_FLOOR_Y - 56, minX: 480, maxX: 1280 },
          ],
      boss: isBoss ? reg.boss : null,
      checkpoint: s === 0 || isBoss ? { x: 140, y: MERIDIAN_FLOOR_Y - 44, w: 36, h: 44, name: reg.name } : null,
      npcs: [],
    });
    nextId += 1;
  }
}

export function validateMeridianRooms() {
  return MERIDIAN_ROOMS.length === 20
    && MERIDIAN_ROOMS[0].id === 963
    && MERIDIAN_ROOMS[19].id === 982
    && MERIDIAN_ROOMS[19].boss === 'meridian_oathbreaker';
}
