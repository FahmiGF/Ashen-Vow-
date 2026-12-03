// Boss voice direction, playback queue, BGM ducking, and subtitle synchronization.
//
// Every campaign boss speaks at intro, each phase, and defeat. Wave Defense and
// custom bosses also trigger stylized barks on appear, phase, defeat, and leak.
//
// Zero-404 fallback chain:
//   1. recorded  — baked recording listed in assets/voice/manifest.json
//                  (manifest is checked BEFORE any audio file request is made)
//   2. ai        — AI speech + cinematic FX, ONLY when enabled in settings
//   3. sting     — procedural wordless vocal swell + stylized text bark
//   4. none      — voice turned off (subtitles may still emit if enabled)
// Plain, unprocessed text-to-speech is never used for bosses.

import { ALL_BOSS_INFO, BOSS_INFO } from './core.js';

export const BOSS_VOICE_SCHEMA = 1;
export const BOSS_VOICE_ROOT = 'assets/voice/boss';
export const BOSS_VOICE_MANIFEST_URL = 'assets/voice/manifest.json';
export const BOSS_VOICE_MODES = ['recorded-first', 'stings-only', 'off'];
export const PLAYER_SPEAKER = 'The Oathbound';

// BGM ducking contract: -6 dB during boss voice with 250 ms attack / 500 ms release.
export const BOSS_VOICE_DUCK_DB = -6;
export const BOSS_VOICE_DUCK_GAIN = Math.pow(10, BOSS_VOICE_DUCK_DB / 20); // ~0.501187
export const BOSS_VOICE_DUCK_ATTACK_MS = 250;
export const BOSS_VOICE_DUCK_RELEASE_MS = 500;
export const BOSS_VOICE_COALESCE_MS = 250;

// Processing profiles. `pitch` is playbackRate (also the sting's base shift),
// `low` a low-shelf boost in dB, `reverb` seconds of tail, `wet` reverb mix,
// `drive` waveshaper amount, `double` a detuned doubling layer (cents, mix),
// `echo` slap-back in ms. `vowel` picks the sting formants.
export const VOICE_ARCHETYPES = {
  titan: {
    label: 'Titan Berzirah', pitch: 0.86, low: 7, reverb: 3.2, wet: 0.34, drive: 0.12, double: [-1200, 0.28], echo: 0,
    vowel: 'o', sting: { base: 55, type: 'sawtooth', voices: 3 },
    direction: 'Baritone dalam dan lelah. Tiap kalimat seperti beban baja yang diangkat. Jangan berteriak; tekan dari dada.',
  },
  wyrm: {
    label: 'Naga / Wyrm', pitch: 0.78, low: 9, reverb: 3.8, wet: 0.38, drive: 0.22, double: [-700, 0.32], echo: 120,
    vowel: 'a', sting: { base: 41, type: 'sawtooth', voices: 4 },
    direction: 'Suara sangat rendah, berdesis di akhir kata. Ambil napas panjang sebelum kalimat; biarkan huruf S memanjang.',
  },
  choir: {
    label: 'Paduan Suara', pitch: 1, low: 2, reverb: 5.5, wet: 0.55, drive: 0, double: [12, 0.45], echo: 180,
    vowel: 'a', sting: { base: 220, type: 'triangle', voices: 5 },
    direction: 'Direkam tiga kali (rendah, tengah, tinggi) lalu ditumpuk. Datar, hampir dinyanyikan, tanpa emosi pribadi.',
  },
  regal: {
    label: 'Bangsawan / Hakim', pitch: 0.94, low: 4, reverb: 2.6, wet: 0.28, drive: 0, double: [0, 0], echo: 0,
    vowel: 'e', sting: { base: 98, type: 'sawtooth', voices: 3 },
    direction: 'Tenang, berwibawa, artikulasi bersih. Bicara seolah hasilnya sudah diputuskan.',
  },
  feral: {
    label: 'Buas', pitch: 0.82, low: 6, reverb: 1.8, wet: 0.22, drive: 0.35, double: [-500, 0.25], echo: 0,
    vowel: 'a', sting: { base: 65, type: 'square', voices: 2 },
    direction: 'Kasar, dari tenggorokan, terengah. Potong kalimat dengan geraman kecil.',
  },
  spectral: {
    label: 'Arwah', pitch: 0.96, low: 0, reverb: 4.6, wet: 0.5, drive: 0, double: [25, 0.4], echo: 260,
    vowel: 'u', sting: { base: 147, type: 'sine', voices: 4 },
    direction: 'Separuh berbisik, dekat mikrofon. Akhir kalimat hilang seperti napas di udara dingin.',
  },
  fae: {
    label: 'Peri Purba', pitch: 1.04, low: 0, reverb: 3.4, wet: 0.42, drive: 0, double: [700, 0.22], echo: 140,
    vowel: 'i', sting: { base: 330, type: 'triangle', voices: 4 },
    direction: 'Ringan dan menggoda, tetapi dingin di bawahnya. Senyum terdengar dalam suara.',
  },
  radiant: {
    label: 'Malaikat Jatuh', pitch: 0.98, low: 2, reverb: 5, wet: 0.48, drive: 0, double: [1200, 0.18], echo: 200,
    vowel: 'a', sting: { base: 196, type: 'sawtooth', voices: 5 },
    direction: 'Agung dan sedih. Terlalu tenang untuk manusia. Setiap kata seperti doa yang tidak lagi dipercaya.',
  },
  abyssal: {
    label: 'Kekosongan', pitch: 0.74, low: 10, reverb: 6, wet: 0.5, drive: 0.18, double: [-1200, 0.4], echo: 320,
    vowel: 'o', sting: { base: 36.7, type: 'sawtooth', voices: 4 },
    direction: 'Sangat pelan dan rendah. Ruang kosong lebih penting dari kata. Jeda panjang sebelum kata terakhir.',
  },
  drowned: {
    label: 'Tenggelam', pitch: 0.84, low: 6, reverb: 4.2, wet: 0.46, drive: 0.08, double: [-300, 0.3], echo: 90,
    vowel: 'u', sting: { base: 49, type: 'sawtooth', voices: 3 },
    direction: 'Basah, berat, seperti bicara dengan air di paru-paru. Gelembung napas di antara frasa.',
  },
  matron: {
    label: 'Ibu / Penjaga Api', pitch: 1, low: 3, reverb: 3, wet: 0.36, drive: 0, double: [-1200, 0.15], echo: 0,
    vowel: 'e', sting: { base: 175, type: 'triangle', voices: 3 },
    direction: 'Alto yang hangat lalu tiba-tiba dingin. Lembut seperti lagu pengantar tidur yang mengancam.',
  },
  hero: {
    label: 'The Oathbound (pemain)', pitch: 1, low: 2, reverb: 1.4, wet: 0.16, drive: 0, double: [0, 0], echo: 0,
    vowel: 'a', sting: null,
    direction: 'Pendek, tegas, sedikit lelah. Bukan pahlawan yang berpidato; prajurit yang menepati janji.',
  },
};

// Named bosses with a deliberate voice; everything else is assigned by arc.
const BOSS_ARCHETYPE = {
  warden: 'titan',
  wyrm: 'wyrm',
  choir: 'choir',
  oathbreaker: 'regal',
  sporebound: 'feral',
  root: 'abyssal',
  tidebound: 'drowned',
  wickbearer: 'matron',
  fairy_magma_slime: 'feral',
  fairy_spectral_dragon: 'wyrm',
  court_boss_hearthmother: 'matron',
  // Wave Defense & Defense Expansion bosses
  bone_colossus: 'titan',
  ember_wyrm: 'wyrm',
  plague_matriarch: 'matron',
  iron_warden: 'titan',
  frost_titan: 'titan',
  ashen_sovereign: 'regal',
  spiral_tyrant: 'abyssal',
  lantern_devourer: 'feral',
  spiral_choir: 'choir',
  vasska_bellwarden: 'drowned',
  vasska_iron_bellwarden: 'drowned',
  orsella_weaver: 'matron',
  orsella_pale_weaver: 'matron',
  malkor_siegebreaker: 'titan',
  malkor_cinder_siegebreaker: 'titan',
  hollow_choir: 'choir',
  the_hollow_choir: 'choir',
  rift_sovereign: 'abyssal',
};

// Stylized offline barks for Wave Defense bosses and leak events (never alters ALL_BOSS_INFO script count).
export const DEFENSE_BOSS_BARKS = {
  bone_colossus: {
    name: 'Bone Colossus',
    epithet: 'Rangka Pengepungan',
    intro: 'Tulang-tulang lama bangkit menagih gerbangmu.',
    phase: 'Retak hanya membuat langkahku makin berat.',
    defeat: 'Rangka runtuh... namun abu tetap mengingat.',
    leak: 'Gerbangmu pecah di bawah langkah tulang.',
  },
  ember_wyrm: {
    name: 'Ember Wyrm',
    epithet: 'Sayap Bara',
    intro: 'Langit menyala. Tidak ada menara yang cukup tinggi.',
    phase: 'Bara ini membakar batu dan sumpah sekaligus.',
    defeat: 'Sayapku padam... api tinggal di paritmu.',
    leak: 'Aku melintasi bentengmu dalam gelombang api.',
  },
  plague_matriarch: {
    name: 'Plague Matriarch',
    epithet: 'Induk Wabah',
    intro: 'Setiap prajurit yang gugur akan berjalan lagi untukku.',
    phase: 'Dengarkan tanah bernapas — anak-anakku bangkit.',
    defeat: 'Wabah surut, tapi akarnya belum mati.',
    leak: 'Penyakit sudah menembus mahkota terakhirmu.',
  },
  iron_warden: {
    name: 'Iron Warden',
    epithet: 'Benteng Besi Berjalan',
    intro: 'Panahmu berdering sia-sia di atas pelat baja ini.',
    phase: 'Perisai teruji. Saatnya maju tanpa henti.',
    defeat: 'Baja bengkok... penghormatan untuk pertahananmu.',
    leak: 'Tidak ada barikade yang sanggup menahan beban besi.',
  },
  frost_titan: {
    name: 'Frost Titan',
    epithet: 'Gunung Es Berjalan',
    intro: 'Dingin membekukan roda, meriam, dan keberanian.',
    phase: 'Badai salju menelan setiap menara di jalanku.',
    defeat: 'Es retak... musim dingin mundur sejenak.',
    leak: 'Gerbangmu membeku dan pecah seperti kaca.',
  },
  ashen_sovereign: {
    name: 'Ashen Sovereign',
    epithet: 'Raja Abu Terakhir',
    intro: 'Aku datang bukan untuk menawar, melainkan memadamkan.',
    phase: 'Mahkota abu menuntut seluruh benteng ini berlutut.',
    defeat: 'Singgasana abu tumbang... sumpahmu bertahan.',
    leak: 'Mahkota terakhirmu padam di hadapan raja abu.',
  },
  spiral_tyrant: {
    name: 'Spiral Tyrant',
    epithet: 'Tiran Lingkar Abadi',
    intro: 'Lingkar memanggil pasukannya lebih cepat dari detak jantungmu.',
    phase: 'Putaran tak berujung! Maju tanpa jeda!',
    defeat: 'Lingkar terputus... hanya untuk berputar lagi.',
    leak: 'Tiran menembus inti lingkar pertahananmu.',
  },
  lantern_devourer: {
    name: 'Lantern Devourer',
    epithet: 'Pelahap Lentera',
    intro: 'Cahaya lenteramu hanya memanggil rasa laparku.',
    phase: 'Setiap percikan bara menyembuhkan lukaku.',
    defeat: 'Api gelap padam... lenteramu selamat.',
    leak: 'Kegelapan menelan cahaya di balik gerbang.',
  },
  spiral_choir: {
    name: 'Spiral Choir',
    epithet: 'Koor Lingkar',
    intro: 'Kami menyanyikan nama pasukan yang telah kau bunuh.',
    phase: 'Gema berlipat! Cermin bergerak menuju gerbang!',
    defeat: 'Nyanyian berhenti... gema masih bergetar.',
    leak: 'Paduan suara masuk ke ruang takhta.',
  },
  vasska_bellwarden: {
    name: 'Vasska',
    epithet: 'Iron Bellwarden',
    intro: 'Saat lonceng besi berdentang, menaramu membisu.',
    phase: 'Dengarkan gema besi! Tidak ada sihir yang tersisa.',
    defeat: 'Lonceng retak... keheningan kembali.',
    leak: 'Dentang terakhir meruntuhkan gerbangmu.',
  },
  orsella_weaver: {
    name: 'Orsella',
    epithet: 'The Pale Weaver',
    intro: 'Benang pucat menjerat setiap jalan menuju benteng.',
    phase: 'Kepompong terbuka — lihat apa yang kupintal.',
    defeat: 'Tenunan putus... sumbu padam.',
    leak: 'Jaring pucat telah membungkus gerbangmu.',
  },
  malkor_siegebreaker: {
    name: 'Malkor',
    epithet: 'Cinder Siegebreaker',
    intro: 'Pelat bara ini ditempa untuk memecah tembok terakhir.',
    phase: 'Zirah terkelupas — sekarang rasakan amarah bara!',
    defeat: 'Bara padam di atas batu benteng.',
    leak: 'Pendobrak bara telah menghancurkan gerbang.',
  },
  hollow_choir: {
    name: 'The Hollow Choir',
    epithet: 'Twin Resonance',
    intro: 'Dua suara, satu sumpah hampa yang tak terpisahkan.',
    phase: 'Harmoni gelap mengikat luka kami berdua!',
    defeat: 'Dua gema padam bersamaan.',
    leak: 'Koor kembar melampaui garis akhir.',
  },
  rift_sovereign: {
    name: 'Rift Sovereign',
    epithet: 'Penguasa Celah',
    intro: 'Celah dunia terbuka di tengah jalanmu.',
    phase: 'Keluar dari retakan — kawal sang penguasa!',
    defeat: 'Celah menutup... dunia bernapas kembali.',
    leak: 'Celah menelan gerbang pertahananmu.',
  },
};

// Alias map for variant IDs from defense_waves or external callers.
const BOSS_ID_ALIASES = {
  vasska_iron_bellwarden: 'vasska_bellwarden',
  orsella_pale_weaver: 'orsella_weaver',
  malkor_cinder_siegebreaker: 'malkor_siegebreaker',
  the_hollow_choir: 'hollow_choir',
};

const ARCHETYPE_BARKS = {
  titan: {
    intro: 'Langkah baja mengguncang bentengmu.',
    phase: 'Zirah retak, namun amarah masih utuh.',
    defeat: 'Baja akhirnya runtuh ke tanah.',
    leak: 'Tembokmu tidak cukup kuat menahan langkahku.',
  },
  wyrm: {
    intro: 'Napas bara menyapu garis pertahanan.',
    phase: 'Api purba bangkit lebih buas!',
    defeat: 'Sayapku padam di antara abu.',
    leak: 'Api telah melampaui gerbang terakhir.',
  },
  choir: {
    intro: 'Dengarkan nyanyian dari balik kabut.',
    phase: 'Suara kami bersatu tanpa ampun.',
    defeat: 'Koor membisu dalam abu.',
    leak: 'Nyanyian kami menembus ruang dalam.',
  },
  regal: {
    intro: 'Penghakiman telah tiba di gerbangmu.',
    phase: 'Cukup bermain. Rasakan titah terakhir.',
    defeat: 'Mahkota gugur... namun sumpah tetap berat.',
    leak: 'Keputusan telah dijatuhkan atas benteng ini.',
  },
  feral: {
    intro: 'Darah dan abu memanggil pemburunya.',
    phase: 'Tidak ada belas kasihan lagi!',
    defeat: 'Geraman terakhir memudar...',
    leak: 'Mangsa di balik gerbang sudah dekat.',
  },
  spectral: {
    intro: 'Bayangan meluncur melewati penjaga.',
    phase: 'Kau tidak bisa memukul kabut.',
    defeat: 'Arwah kembali larut dalam malam.',
    leak: 'Bisikan dingin telah melewati gerbang.',
  },
  fae: {
    intro: 'Permainan indah dimulai di bawah bulan.',
    phase: 'Menarilah lebih cepat, penjaga kecil.',
    defeat: 'Kilau pudar menjadi debu.',
    leak: 'Gerbangmu terbuka seperti bunga malam.',
  },
  radiant: {
    intro: 'Cahaya yang jatuh datang menuntut janji.',
    phase: 'Langit terbelah di atas kepalamu.',
    defeat: 'Cahaya meredup... doa berakhir.',
    leak: 'Penghakiman cahaya melewati gerbang.',
  },
  abyssal: {
    intro: 'Kekosongan menatap balik ke arahmu.',
    phase: 'Jurang membuka matanya lebih lebar.',
    defeat: 'Hampa menelan dirinya sendiri...',
    leak: 'Kekosongan merembes melewati batas akhir.',
  },
  drowned: {
    intro: 'Pasang hitam naik membawa tenggelam.',
    phase: 'Arus dalam menarik semua ke dasar!',
    defeat: 'Air surut... meninggalkan garam dan abu.',
    leak: 'Gelombang gelap membanjiri gerbangmu.',
  },
  matron: {
    intro: 'Api tua menjaga anak-anak malam.',
    phase: 'Sumbu menyala terang sebelum padam!',
    defeat: 'Lilin padam dengan tenang.',
    leak: 'Api ibu telah mencapai perapianmu.',
  },
};

/** Which voice a boss uses: explicit choice, then its arc, then its body. */
export function archetypeForBoss(kind, info = ALL_BOSS_INFO[kind]) {
  const canonical = BOSS_ID_ALIASES[kind] || kind;
  if (BOSS_ARCHETYPE[kind]) return BOSS_ARCHETYPE[kind];
  if (BOSS_ARCHETYPE[canonical]) return BOSS_ARCHETYPE[canonical];
  if (!info) {
    if (/wyrm|dragon/i.test(kind)) return 'wyrm';
    if (/choir|chorist|cantor|bell/i.test(kind)) return 'choir';
    if (/spirit|wraith|stalker|ghost|spectral|veil/i.test(kind)) return 'spectral';
    if (/rift|void|abyss|sovereign|spiral/i.test(kind)) return 'abyssal';
    if (/tide|drown|cistern/i.test(kind)) return 'drowned';
    if (/matriarch|weaver|wick|mother/i.test(kind)) return 'matron';
    if (/warden|colossus|titan|siege|iron|golem/i.test(kind)) return 'titan';
    return 'regal';
  }
  if (info.fallen) return 'radiant';
  if (info.crusade || info.court || info.pack) return 'regal';
  if (info.astral || info.eclipse || info.godfall) return 'abyssal';
  if (info.fairy) return 'fae';
  if (info.atlas) return info.flying ? 'spectral' : 'titan';
  if (/choir|chorist|cantor|bell/i.test(kind)) return 'choir';
  if (info.mini) return info.flying ? 'spectral' : 'feral';
  if (info.flying) return 'spectral';
  return 'titan';
}

export function voiceLineId(kind, key, index) {
  return `${kind}.${key}.${index + 1}`;
}

export function voiceLinePath(kind, key, index, ext = 'mp3') {
  return `${BOSS_VOICE_ROOT}/${kind}/${key}-${index + 1}.${ext}`;
}

function lineText(line) {
  return typeof line === 'string' ? line : String(line?.text || '');
}

function lineSpeaker(line, info) {
  return typeof line === 'string' ? info.name : String(line?.speaker || info.name);
}

const KEY_ORDER = ['intro', 'phase2', 'phase3', 'phase4', 'phase5', 'defeat'];

let scriptCache = null;

/** Every boss line as a voice-script row (stable order, stable ids). */
export function bossVoiceScript() {
  if (scriptCache) return scriptCache;
  const rows = [];
  for (const [kind, info] of Object.entries(ALL_BOSS_INFO)) {
    const archetype = archetypeForBoss(kind, info);
    const dialogue = info.dialogue || {};
    const keys = [...KEY_ORDER.filter((k) => dialogue[k]), ...Object.keys(dialogue).filter((k) => !KEY_ORDER.includes(k))];
    for (const key of keys) {
      (dialogue[key] || []).forEach((line, index) => {
        const speaker = lineSpeaker(line, info);
        const isPlayer = speaker === PLAYER_SPEAKER;
        rows.push({
          id: voiceLineId(kind, key, index),
          kind,
          boss: info.name,
          legacy: !!BOSS_INFO[kind],
          key,
          index,
          speaker,
          text: lineText(line),
          archetype: isPlayer ? 'hero' : archetype,
          file: voiceLinePath(kind, key, index),
        });
      });
    }
  }
  scriptCache = rows;
  return rows;
}

export function bossVoiceLine(kind, key, index) {
  const id = voiceLineId(kind, key, index);
  return bossVoiceScript().find((row) => row.id === id) || null;
}

export function bossVoiceSummary() {
  const rows = bossVoiceScript();
  const bosses = new Set(rows.map((r) => r.kind));
  const archetypes = {};
  for (const r of rows) archetypes[r.archetype] = (archetypes[r.archetype] || 0) + 1;
  return {
    lines: rows.length,
    bosses: bosses.size,
    bossLines: rows.filter((r) => r.archetype !== 'hero').length,
    playerLines: rows.filter((r) => r.archetype === 'hero').length,
    archetypes,
  };
}

/** Sanitize the recorded-file manifest (assets/voice/manifest.json). */
export function sanitizeVoiceManifest(raw) {
  const known = new Set(bossVoiceScript().map((r) => r.id));
  const files = Array.isArray(raw?.files) ? raw.files : [];
  const recorded = [...new Set(files.filter((id) => typeof id === 'string' && known.has(id)))];
  // Optional per-line paths (a recording may be .ogg/.wav/.m4a). Only paths
  // inside the voice folder with an audio extension are accepted.
  const paths = {};
  const rawPaths = raw?.paths && typeof raw.paths === 'object' ? raw.paths : {};
  for (const id of recorded) {
    const path = rawPaths[id];
    if (typeof path === 'string' && path.startsWith(`${BOSS_VOICE_ROOT}/`) && !path.includes('..') && /\.(mp3|ogg|wav|m4a)$/i.test(path)) paths[id] = path;
  }
  return { version: BOSS_VOICE_SCHEMA, files: recorded, paths };
}

export function defaultBossVoiceSettings() {
  return { mode: 'recorded-first', allowAi: false, processing: true, stings: true };
}

export function sanitizeBossVoiceSettings(raw) {
  const d = defaultBossVoiceSettings();
  if (!raw || typeof raw !== 'object') return d;
  return {
    mode: BOSS_VOICE_MODES.includes(raw.mode) ? raw.mode : d.mode,
    allowAi: typeof raw.allowAi === 'boolean' ? raw.allowAi : d.allowAi,
    // AI speech is only ever played through the processing chain.
    processing: raw.allowAi === true ? true : typeof raw.processing === 'boolean' ? raw.processing : d.processing,
    stings: typeof raw.stings === 'boolean' ? raw.stings : d.stings,
  };
}

/**
 * Decide what plays for one line. `recorded` is the sanitized manifest's set
 * of ids; `lineText` lets a run with overridden dialogue (Labyrinth, events)
 * skip a recording whose words no longer match.
 */
export function resolveBossVoiceSource({ settings, recorded, kind, key, index, text = null, aiConfigured = false, online = true, voiceEnabled = true } = {}) {
  const prefs = sanitizeBossVoiceSettings(settings);
  if (!voiceEnabled || prefs.mode === 'off') return 'none';
  const row = bossVoiceLine(kind, key, index);
  const sameWords = row && (text == null || row.text === text);
  if (prefs.mode === 'recorded-first' && row && sameWords && recorded?.has?.(row.id)) return 'recorded';
  if (prefs.mode === 'recorded-first' && prefs.allowAi && aiConfigured && online) return 'ai';
  if (prefs.stings) return 'sting';
  return 'none';
}

export const BOSS_VOICE_SOURCE_LABEL = {
  recorded: 'SUARA: REKAMAN',
  ai: 'SUARA: AI + FX',
  sting: 'SUARA: STING SINEMATIK',
  none: 'SUARA: MATI',
};

// ── Bark & accessibility resolution ────────────────────────────────────────

function eventToScriptKey(event, phaseIndex = 2) {
  if (event === 'appear' || event === 'intro') return 'intro';
  if (event === 'phase') {
    const p = Math.max(2, Math.round(Number(phaseIndex) || 2));
    return `phase${p}`;
  }
  if (event === 'defeat') return 'defeat';
  if (event === 'leak') return 'leak';
  return String(event || 'intro');
}

function findBossLineForEvent(kind, key, preferredIndex) {
  const rows = bossVoiceScript().filter((r) => r.kind === kind && r.key === key);
  if (!rows.length) return null;
  if (Number.isInteger(preferredIndex) && preferredIndex >= 0 && rows[preferredIndex]) {
    return rows[preferredIndex];
  }
  return rows.find((r) => r.archetype !== 'hero') || rows[0];
}

export function resolveBossBark(bossId, event = 'appear', { phaseIndex = 2, index = null, bossInfo = null, text = null, speaker = null, archetype = null } = {}) {
  const kind = String(bossId || 'warden');
  const canonical = BOSS_ID_ALIASES[kind] || kind;
  const key = eventToScriptKey(event, phaseIndex);
  const campaignInfo = ALL_BOSS_INFO[kind] || ALL_BOSS_INFO[canonical] || null;
  const defenseInfo = DEFENSE_BOSS_BARKS[kind] || DEFENSE_BOSS_BARKS[canonical] || null;
  const resolvedArchetype = archetype || bossInfo?.archetype || archetypeForBoss(kind, campaignInfo || bossInfo);
  const archBark = ARCHETYPE_BARKS[resolvedArchetype] || ARCHETYPE_BARKS.regal;

  const row = findBossLineForEvent(kind, key, index) || findBossLineForEvent(canonical, key, index);
  const resolvedSpeaker = speaker
    || bossInfo?.name
    || row?.speaker
    || defenseInfo?.name
    || campaignInfo?.name
    || kind.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const epithet = bossInfo?.epithet || bossInfo?.title || defenseInfo?.epithet || campaignInfo?.title || '';

  let resolvedText = text;
  if (!resolvedText) {
    if (row?.text) {
      resolvedText = row.text;
    } else if (defenseInfo) {
      if (event === 'appear' || event === 'intro') resolvedText = defenseInfo.intro;
      else if (event === 'phase') resolvedText = defenseInfo.phase;
      else if (event === 'defeat') resolvedText = defenseInfo.defeat;
      else if (event === 'leak') resolvedText = defenseInfo.leak;
    }
  }
  if (!resolvedText) {
    if (event === 'appear' || event === 'intro') resolvedText = archBark.intro;
    else if (event === 'phase') resolvedText = archBark.phase;
    else if (event === 'defeat') resolvedText = archBark.defeat;
    else if (event === 'leak') resolvedText = archBark.leak;
    else resolvedText = archBark.intro;
  }

  return {
    bossId: kind,
    event,
    key,
    phaseIndex: event === 'phase' ? Math.max(2, Math.round(Number(phaseIndex) || 2)) : null,
    index: row ? row.index : 0,
    id: row ? row.id : voiceLineId(kind, key, 0),
    file: row ? row.file : voiceLinePath(kind, key, 0),
    speaker: resolvedSpeaker,
    epithet,
    text: String(resolvedText || ''),
    archetype: resolvedArchetype,
    hasScriptRow: Boolean(row),
  };
}

export function extractSubtitleAccessibility(settings = null) {
  const acc = settings?.accessibility || {};
  const audio = settings?.audio || {};
  const subtitleSize = ['small', 'normal', 'large', 'xlarge'].includes(acc.subtitleSize) ? acc.subtitleSize : 'normal';
  const enabled = audio.dialogueSubtitles !== undefined ? Boolean(audio.dialogueSubtitles) : true;
  const antiJumpscare = Boolean(
    settings?.antiJumpscare
    ?? settings?.scary?.antiJumpscare
    ?? settings?.dread?.antiJumpscare
    ?? settings?.veil?.antiJumpscare?.enabled
    ?? acc.antiJumpscare
  );
  const reducedMotion = Boolean(
    settings?.reducedMotion
    ?? acc.reduceShake
    ?? acc.reduceFlashing
    ?? acc.reduceCameraMotion
    ?? settings?.veil?.accessibility?.reducedMotion
  );
  const backgroundOpacity = Number.isFinite(Number(acc.subtitleBackground))
    ? Math.max(0, Math.min(100, Number(acc.subtitleBackground)))
    : 70;
  const offsetMs = Number.isFinite(Number(audio.subtitleOffset))
    ? Math.max(-1000, Math.min(1000, Number(audio.subtitleOffset)))
    : 0;
  return { enabled, subtitleSize, backgroundOpacity, offsetMs, antiJumpscare, reducedMotion };
}

function estimateDurationMs(text, source, key) {
  if (source === 'sting') {
    return key === 'defeat' ? 2600 : key === 'intro' ? 2200 : 1800;
  }
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1600, Math.min(4800, 900 + words * 280));
}

// ── Boss Voice Controller (queue, ducking, zero-404, cleanup, subtitles) ───

export class BossVoiceController {
  constructor(options = {}) {
    this.manifestUrl = options.manifestUrl || BOSS_VOICE_MANIFEST_URL;
    this.fetchFn = options.fetch || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    this.coalesceMs = Number.isFinite(Number(options.coalesceMs)) ? Math.max(0, Number(options.coalesceMs)) : BOSS_VOICE_COALESCE_MS;
    this.maxQueue = Number.isFinite(Number(options.maxQueue)) ? Math.max(1, Number(options.maxQueue)) : 4;
    this.nowFn = options.now || (() => Date.now());

    this.settings = sanitizeBossVoiceSettings(options.settings || null);
    this.appSettings = options.appSettings || null;
    this.voiceEnabled = options.voiceEnabled !== undefined ? Boolean(options.voiceEnabled) : true;
    this.aiConfigured = Boolean(options.aiConfigured);
    this.online = options.online !== undefined ? Boolean(options.online) : true;
    this.volume = Number.isFinite(Number(options.volume)) ? Math.max(0, Math.min(1.5, Number(options.volume))) : 0.85;

    this.audio = options.audio || null;
    this.audioCtx = options.audioCtx || options.audio?.ctx || null;
    this.destination = options.destination || null;
    this.voiceFx = options.voiceFx || null;
    this.musicBus = options.musicBus || options.music?.bus || options.audio?.music || null;
    this.musicManager = options.musicManager || options.music || null;
    this.baseMusicGain = Number.isFinite(Number(options.baseMusicGain)) ? Number(options.baseMusicGain) : null;
    this.onDuck = typeof options.onDuck === 'function' ? options.onDuck : null;
    this.onSubtitle = typeof options.onSubtitle === 'function' ? options.onSubtitle : null;
    this.onStateChange = typeof options.onStateChange === 'function' ? options.onStateChange : null;
    this.aiSynthesize = typeof options.aiSynthesize === 'function' ? options.aiSynthesize : null;

    this.manifest = options.manifest ? sanitizeVoiceManifest(options.manifest) : { version: BOSS_VOICE_SCHEMA, files: [], paths: {} };
    this.manifestLoaded = Boolean(options.manifest);
    this.manifestPromise = null;
    this.recorded = new Set(this.manifest.files);
    this.paths = { ...this.manifest.paths };

    this.buffers = new Map();
    this.queue = [];
    this.activeEntry = null;
    this.activeHandle = null;
    this.activeAbort = null;
    this.activeNodes = new Set();
    this.timers = new Set();
    this.subtitleListeners = new Set();
    if (this.onSubtitle) this.subtitleListeners.add(this.onSubtitle);

    this.token = 0;
    this.pumpSeq = 0;
    this.activePumpId = 0;
    this.processing = false;
    this.lastSubtitle = null;
    this.lastPlayed = null;
    this.http404Count = 0;
    this.requestedUrls = [];
    this.duckState = {
      active: false,
      db: 0,
      gainFactor: 1,
      baseGain: 1,
      targetGain: 1,
      attackMs: BOSS_VOICE_DUCK_ATTACK_MS,
      releaseMs: BOSS_VOICE_DUCK_RELEASE_MS,
    };
  }

  configure(patch = {}) {
    if (patch.settings) this.settings = sanitizeBossVoiceSettings({ ...this.settings, ...patch.settings });
    if (patch.appSettings !== undefined) this.appSettings = patch.appSettings;
    if (patch.voiceEnabled !== undefined) this.voiceEnabled = Boolean(patch.voiceEnabled);
    if (patch.aiConfigured !== undefined) this.aiConfigured = Boolean(patch.aiConfigured);
    if (patch.online !== undefined) this.online = Boolean(patch.online);
    if (patch.volume !== undefined && Number.isFinite(Number(patch.volume))) {
      this.volume = Math.max(0, Math.min(1.5, Number(patch.volume)));
    }
    if (patch.audio !== undefined) {
      this.audio = patch.audio;
      if (!this.audioCtx && patch.audio?.ctx) this.audioCtx = patch.audio.ctx;
      if (!this.musicBus && patch.audio?.music) this.musicBus = patch.audio.music;
    }
    if (patch.audioCtx !== undefined) this.audioCtx = patch.audioCtx;
    if (patch.destination !== undefined) this.destination = patch.destination;
    if (patch.voiceFx !== undefined) this.voiceFx = patch.voiceFx;
    if (patch.musicBus !== undefined) this.musicBus = patch.musicBus;
    if (patch.musicManager !== undefined) {
      this.musicManager = patch.musicManager;
      if (!this.musicBus && patch.musicManager?.bus) this.musicBus = patch.musicManager.bus;
    }
    if (patch.baseMusicGain !== undefined) this.baseMusicGain = patch.baseMusicGain;
    if (patch.manifest !== undefined) this.setManifest(patch.manifest);
    return this.getState();
  }

  setManifest(rawManifest) {
    this.manifest = sanitizeVoiceManifest(rawManifest);
    this.recorded = new Set(this.manifest.files);
    this.paths = { ...this.manifest.paths };
    this.manifestLoaded = true;
    return this.recorded.size;
  }

  async loadManifest(force = false) {
    if (this.manifestLoaded && !force) return this.recorded.size;
    if (this.manifestPromise && !force) return this.manifestPromise;
    if (!this.fetchFn) {
      this.manifestLoaded = true;
      return this.recorded.size;
    }
    this.manifestPromise = (async () => {
      try {
        const res = await this.fetchFn(this.manifestUrl, { cache: 'no-cache' });
        if (!res || !res.ok) {
          this.setManifest(null);
          return 0;
        }
        const data = await res.json();
        return this.setManifest(data);
      } catch {
        this.setManifest(null);
        return 0;
      } finally {
        this.manifestPromise = null;
      }
    })();
    return this.manifestPromise;
  }

  subscribeSubtitles(listener) {
    if (typeof listener !== 'function') return () => {};
    this.subtitleListeners.add(listener);
    return () => this.subtitleListeners.delete(listener);
  }

  _emitSubtitle(payload) {
    this.lastSubtitle = payload;
    for (const listener of this.subtitleListeners) {
      try {
        listener(payload);
      } catch {
        /* listener isolation */
      }
    }
  }

  _emitState() {
    if (!this.onStateChange) return;
    try {
      this.onStateChange(this.getState());
    } catch {
      /* state listener isolation */
    }
  }

  _trackTimer(fn, delayMs) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, Math.max(0, delayMs));
    this.timers.add(id);
    return id;
  }

  _clearTimers() {
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
  }

  _resolveBaseMusicGain() {
    if (Number.isFinite(this.baseMusicGain)) return Math.max(0.0001, this.baseMusicGain);
    if (Number.isFinite(this.musicManager?.volume)) return Math.max(0.0001, this.musicManager.volume);
    if (Number.isFinite(this.audio?.channels?.music)) return Math.max(0.0001, this.audio.channels.music);
    const current = this.musicBus?.gain?.value;
    if (Number.isFinite(current) && current > 0) return current;
    return 1;
  }

  _applyDuck(active) {
    const bus = this.musicBus || this.musicManager?.bus || this.audio?.music || null;
    const ctx = this.audioCtx || this.audio?.ctx || this.musicManager?.kit?.ctx || this.voiceFx?.ctx || null;

    if (active) {
      if (!this.duckState.active) {
        this.duckState.baseGain = this._resolveBaseMusicGain();
      }
      const target = this.duckState.baseGain * BOSS_VOICE_DUCK_GAIN;
      this.duckState = {
        ...this.duckState,
        active: true,
        db: BOSS_VOICE_DUCK_DB,
        gainFactor: BOSS_VOICE_DUCK_GAIN,
        targetGain: target,
      };
      if (bus?.gain && ctx && typeof bus.gain.linearRampToValueAtTime === 'function') {
        const now = Number(ctx.currentTime) || 0;
        const cur = Number.isFinite(bus.gain.value) ? bus.gain.value : this.duckState.baseGain;
        bus.gain.cancelScheduledValues?.(now);
        bus.gain.setValueAtTime?.(cur, now);
        bus.gain.linearRampToValueAtTime(target, now + BOSS_VOICE_DUCK_ATTACK_MS / 1000);
      } else if (bus?.gain) {
        bus.gain.value = target;
      }
      this.onDuck?.({ ...this.duckState });
      return;
    }

    if (!this.duckState.active && this.duckState.db === 0) return;
    const restore = this.duckState.baseGain;
    this.duckState = {
      ...this.duckState,
      active: false,
      db: 0,
      gainFactor: 1,
      targetGain: restore,
    };
    if (bus?.gain && ctx && typeof bus.gain.linearRampToValueAtTime === 'function') {
      const now = Number(ctx.currentTime) || 0;
      const cur = Number.isFinite(bus.gain.value) ? bus.gain.value : restore * BOSS_VOICE_DUCK_GAIN;
      bus.gain.cancelScheduledValues?.(now);
      bus.gain.setValueAtTime?.(cur, now);
      bus.gain.linearRampToValueAtTime(restore, now + BOSS_VOICE_DUCK_RELEASE_MS / 1000);
    } else if (bus?.gain) {
      bus.gain.value = restore;
    }
    this.onDuck?.({ ...this.duckState });
  }

  async _ensureVoiceFx() {
    if (this.voiceFx) return this.voiceFx;
    const ctx = this.audioCtx || this.audio?.ctx || null;
    if (!ctx) {
      this.audio?.init?.();
      this.audioCtx = this.audio?.ctx || null;
    }
    const activeCtx = this.audioCtx || this.audio?.ctx || null;
    if (!activeCtx) return null;
    const supportsFullFx = typeof activeCtx.createDynamicsCompressor === 'function'
      && typeof activeCtx.createConvolver === 'function'
      && typeof activeCtx.createBiquadFilter === 'function';
    if (!supportsFullFx) return null;
    const dest = this.destination || this.audio?.busFor?.('dialogue') || activeCtx.destination;
    const mod = await import('./voice_fx.js');
    this.voiceFx = new mod.VoiceFX(activeCtx, dest);
    return this.voiceFx;
  }

  _playFallbackSting(bark, durationMs) {
    const ctx = this.audioCtx || this.audio?.ctx || null;
    if (!ctx || typeof ctx.createOscillator !== 'function' || typeof ctx.createGain !== 'function') {
      let resolveEnded;
      const ended = new Promise((r) => { resolveEnded = r; });
      const timer = this._trackTimer(() => resolveEnded(), Math.min(durationMs, 800));
      return {
        nodes: [],
        ended,
        stop: () => {
          clearTimeout(timer);
          this.timers.delete(timer);
          resolveEnded();
        },
      };
    }

    const profile = VOICE_ARCHETYPES[bark.archetype] || VOICE_ARCHETYPES.regal;
    const base = profile.sting?.base || 82;
    const durSec = Math.max(0.4, durationMs / 1000);
    const now = Number(ctx.currentTime) || 0;
    const dest = this.destination || this.audio?.busFor?.('dialogue') || ctx.destination;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = profile.sting?.type || 'sawtooth';
    if (osc.frequency?.setValueAtTime) osc.frequency.setValueAtTime(base, now);
    else if (osc.frequency) osc.frequency.value = base;

    if (gain.gain?.setValueAtTime && gain.gain?.linearRampToValueAtTime) {
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.18 * this.volume, now + 0.12);
      gain.gain.linearRampToValueAtTime(0.0001, now + durSec);
    } else if (gain.gain) {
      gain.gain.value = 0.15 * this.volume;
    }

    osc.connect?.(gain);
    gain.connect?.(dest);
    osc.start?.(now);
    osc.stop?.(now + durSec + 0.05);

    this.activeNodes.add(osc);
    this.activeNodes.add(gain);

    let settled = false;
    let resolveEnded;
    const ended = new Promise((r) => { resolveEnded = r; });
    const cleanupNodes = () => {
      if (settled) return;
      settled = true;
      try { osc.stop?.(); } catch { /* already stopped */ }
      try { osc.disconnect?.(); } catch { /* disconnected */ }
      try { gain.disconnect?.(); } catch { /* disconnected */ }
      this.activeNodes.delete(osc);
      this.activeNodes.delete(gain);
      resolveEnded();
    };
    const timer = this._trackTimer(cleanupNodes, durationMs);
    return {
      nodes: [osc, gain],
      ended,
      stop: () => {
        clearTimeout(timer);
        this.timers.delete(timer);
        cleanupNodes();
      },
    };
  }

  async _decodeBuffer(ctx, arrayBuffer) {
    if (!ctx || typeof ctx.decodeAudioData !== 'function') return null;
    return await new Promise((resolve, reject) => {
      const p = ctx.decodeAudioData(arrayBuffer, resolve, reject);
      if (p && typeof p.then === 'function') p.then(resolve, reject);
    });
  }

  _tryCoalesce(entry) {
    const now = this.nowFn();
    // Coalesce simultaneous twin-boss spawns (same appear/intro batch within coalesceMs).
    if (entry.event === 'appear') {
      if (
        this.activeEntry
        && this.activeEntry.event === 'appear'
        && (now - this.activeEntry.startedAt) <= this.coalesceMs
      ) {
        if (!this.activeEntry.coalescedBossIds.includes(entry.bossId)) {
          this.activeEntry.coalescedBossIds.push(entry.bossId);
          this.activeEntry.coalescedNames.push(entry.bark.speaker);
          this._emitCoalescedSubtitle(this.activeEntry);
        }
        return this.activeEntry.promise;
      }
      const queuedAppear = this.queue.find(
        (q) => q.event === 'appear' && (now - q.enqueuedAt) <= this.coalesceMs
      );
      if (queuedAppear) {
        if (!queuedAppear.coalescedBossIds.includes(entry.bossId)) {
          queuedAppear.coalescedBossIds.push(entry.bossId);
          queuedAppear.coalescedNames.push(entry.bark.speaker);
        }
        return queuedAppear.promise;
      }
    }

    // Deduplicate identical event already waiting in the queue.
    const dup = this.queue.find(
      (q) => q.bossId === entry.bossId && q.event === entry.event && q.phaseIndex === entry.phaseIndex
    );
    if (dup) return dup.promise;

    return null;
  }

  _emitCoalescedSubtitle(entry) {
    const acc = extractSubtitleAccessibility(this.appSettings);
    if (!acc.enabled || !entry.bark.text) return;
    const names = entry.coalescedNames.filter(Boolean);
    const speaker = names.length > 1 ? names.join(' & ') : entry.bark.speaker;
    this._emitSubtitle({
      bossId: entry.bossId,
      coalescedBossIds: [...entry.coalescedBossIds],
      event: entry.event,
      key: entry.bark.key,
      speaker,
      epithet: entry.bark.epithet,
      text: entry.bark.text,
      source: entry.resolvedSource || 'sting',
      archetype: entry.bark.archetype,
      durationMs: entry.durationMs,
      subtitleSize: acc.subtitleSize,
      backgroundOpacity: acc.backgroundOpacity,
      antiJumpscare: acc.antiJumpscare,
      reducedMotion: acc.reducedMotion,
      timestamp: this.nowFn(),
    });
  }

  _enqueue(bossId, event, options = {}) {
    const phaseIndex = event === 'phase' ? Math.max(2, Math.round(Number(options.phaseIndex) || 2)) : null;
    const bark = resolveBossBark(bossId, event, { ...options, phaseIndex });
    let resolvePromise;
    const promise = new Promise((resolve) => { resolvePromise = resolve; });
    const entry = {
      bossId: bark.bossId,
      event,
      phaseIndex,
      options,
      bark,
      enqueuedAt: this.nowFn(),
      startedAt: 0,
      durationMs: estimateDurationMs(bark.text, 'sting', bark.key),
      coalescedBossIds: [bark.bossId],
      coalescedNames: [bark.speaker],
      resolvedSource: 'none',
      promise,
      resolve: resolvePromise,
    };

    const coalesced = this._tryCoalesce(entry);
    if (coalesced) {
      this._emitState();
      return coalesced;
    }

    if (this.queue.length >= this.maxQueue) {
      // Keep the queue bounded without dropping high-priority defeat/leak cues if possible.
      const dropIdx = this.queue.findIndex((item) => item.event !== 'defeat' && item.event !== 'leak');
      const dropped = this.queue.splice(dropIdx >= 0 ? dropIdx : 0, 1)[0];
      dropped?.resolve({ played: false, coalesced: false, dropped: true, source: 'none', bossId: dropped.bossId });
    }
    this.queue.push(entry);
    this._emitState();
    void this._pumpQueue();
    return promise;
  }

  async _pumpQueue() {
    if (this.processing) return;
    this.processing = true;
    const myToken = this.token;
    const myPumpId = ++this.pumpSeq;
    this.activePumpId = myPumpId;
    try {
      while (this.queue.length > 0 && myToken === this.token) {
        const entry = this.queue.shift();
        this.activeEntry = entry;
        entry.startedAt = this.nowFn();
        this._emitState();
        const result = await this._playEntry(entry, myToken);
        entry.resolve(result);
        if (myToken !== this.token) break;
        this.activeEntry = null;
        this.activeHandle = null;
        this.activeAbort = null;
      }
    } finally {
      if (this.activePumpId === myPumpId) {
        this.processing = false;
        this.activePumpId = 0;
        if (myToken === this.token && !this.activeEntry && this.queue.length === 0) {
          this._applyDuck(false);
          this._emitSubtitle(null);
        }
        this._emitState();
      }
      if (this.queue.length > 0 && !this.processing) {
        void this._pumpQueue();
      }
    }
  }

  async _playEntry(entry, myToken) {
    if (!this.manifestLoaded) {
      await this.loadManifest();
      if (myToken !== this.token) return { played: false, cancelled: true, source: 'none', bossId: entry.bossId };
    }

    const { bark, options } = entry;
    const effectiveSettings = options.settings ? sanitizeBossVoiceSettings({ ...this.settings, ...options.settings }) : this.settings;
    let source = resolveBossVoiceSource({
      settings: effectiveSettings,
      recorded: this.recorded,
      kind: bark.bossId,
      key: bark.key,
      index: bark.index,
      text: options.text ?? null,
      aiConfigured: this.aiConfigured,
      online: this.online,
      voiceEnabled: this.voiceEnabled,
    });

    // Never request unmanifested audio files; double-guard the recorded path.
    if (source === 'recorded' && !this.recorded.has(bark.id)) {
      source = effectiveSettings.allowAi && this.aiConfigured && this.online ? 'ai' : effectiveSettings.stings ? 'sting' : 'none';
    }

    const acc = extractSubtitleAccessibility(options.appSettings || this.appSettings);
    const durationMs = estimateDurationMs(bark.text, source, bark.key);
    entry.durationMs = durationMs;
    entry.resolvedSource = source;

    const emitSub = () => {
      if (acc.enabled && bark.text) {
        const names = entry.coalescedNames.filter(Boolean);
        const speaker = names.length > 1 ? names.join(' & ') : bark.speaker;
        this._emitSubtitle({
          bossId: entry.bossId,
          coalescedBossIds: [...entry.coalescedBossIds],
          event: entry.event,
          key: bark.key,
          speaker,
          epithet: bark.epithet,
          text: bark.text,
          source,
          archetype: bark.archetype,
          durationMs,
          subtitleSize: acc.subtitleSize,
          backgroundOpacity: acc.backgroundOpacity,
          antiJumpscare: acc.antiJumpscare,
          reducedMotion: acc.reducedMotion,
          timestamp: this.nowFn(),
        });
      }
    };

    if (acc.offsetMs > 0) {
      this._trackTimer(() => { if (myToken === this.token && this.activeEntry === entry) emitSub(); }, acc.offsetMs);
    } else {
      emitSub();
    }

    if (source === 'none') {
      this.lastPlayed = { bossId: entry.bossId, event: entry.event, key: bark.key, source: 'none', archetype: bark.archetype, text: bark.text };
      return { played: false, source: 'none', bossId: entry.bossId, bark };
    }

    this._applyDuck(true);
    const fx = await this._ensureVoiceFx();
    if (myToken !== this.token) return { played: false, cancelled: true, source: 'none', bossId: entry.bossId };

    let handle = null;
    try {
      if (source === 'recorded' || source === 'ai') {
        let buffer = source === 'recorded' ? this.buffers.get(bark.id) : null;
        if (!buffer) {
          if (source === 'recorded') {
            const url = this.paths[bark.id] || bark.file;
            if (!this.fetchFn) throw new Error('fetch unavailable');
            this.requestedUrls.push(url);
            const res = await this.fetchFn(url);
            if (!res || !res.ok) {
              if (res?.status === 404) this.http404Count += 1;
              throw new Error(`voice HTTP ${res?.status ?? 'error'}`);
            }
            const ctx = this.audioCtx || this.audio?.ctx || fx?.ctx;
            buffer = await this._decodeBuffer(ctx, await res.arrayBuffer());
            if (buffer) {
              this.buffers.set(bark.id, buffer);
              if (this.buffers.size > 48) this.buffers.delete(this.buffers.keys().next().value);
            }
          } else {
            if (this.aiSynthesize) {
              buffer = await this.aiSynthesize({ bossId: bark.bossId, text: bark.text, archetype: bark.archetype, key: bark.key });
            } else if (this.fetchFn) {
              this.requestedUrls.push('/api/voice');
              const res = await this.fetchFn('/api/voice', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: bark.text, cast: bark.bossId, archetype: bark.archetype }),
              });
              if (!res || !res.ok) {
                if (res?.status === 404) this.http404Count += 1;
                throw new Error(`voice HTTP ${res?.status ?? 'error'}`);
              }
              const ctx = this.audioCtx || this.audio?.ctx || fx?.ctx;
              buffer = await this._decodeBuffer(ctx, await res.arrayBuffer());
            }
          }
        }
        if (myToken !== this.token) return { played: false, cancelled: true, source: 'none', bossId: entry.bossId };
        if (buffer && fx) {
          handle = fx.play(buffer, bark.archetype, { volume: this.volume, processing: source === 'ai' ? true : effectiveSettings.processing });
        } else {
          throw new Error('no decoded buffer or voiceFx');
        }
      } else {
        handle = fx ? fx.sting(bark.archetype, bark.key, { volume: this.volume * 0.8 }) : this._playFallbackSting(bark, durationMs);
      }
    } catch {
      // Degrade cleanly to cinematic sting + stylized text bark; never plain TTS.
      source = effectiveSettings.stings ? 'sting' : 'none';
      entry.resolvedSource = source;
      if (myToken === this.token && source === 'sting') {
        handle = fx ? fx.sting(bark.archetype, bark.key, { volume: this.volume * 0.8 }) : this._playFallbackSting(bark, durationMs);
        emitSub();
      }
    }

    this.activeHandle = handle;
    this.lastPlayed = {
      bossId: entry.bossId,
      coalescedBossIds: [...entry.coalescedBossIds],
      event: entry.event,
      key: bark.key,
      source,
      archetype: bark.archetype,
      text: bark.text,
    };

    if (handle?.ended) {
      await Promise.race([
        handle.ended,
        new Promise((resolve) => { this.activeAbort = resolve; }),
      ]);
      if (myToken !== this.token) {
        return { played: false, cancelled: true, source: 'none', bossId: entry.bossId };
      }
    } else if (source !== 'none') {
      await Promise.race([
        new Promise((resolve) => this._trackTimer(resolve, Math.min(durationMs, 1000))),
        new Promise((resolve) => { this.activeAbort = resolve; }),
      ]);
      if (myToken !== this.token) {
        return { played: false, cancelled: true, source: 'none', bossId: entry.bossId };
      }
    }

    return {
      played: source !== 'none',
      source,
      bossId: entry.bossId,
      coalescedBossIds: [...entry.coalescedBossIds],
      event: entry.event,
      key: bark.key,
      archetype: bark.archetype,
      text: bark.text,
    };
  }

  onBossAppear(bossId, options = {}) {
    return this._enqueue(bossId, 'appear', options);
  }

  onBossPhase(bossId, phaseIndex = 2, options = {}) {
    return this._enqueue(bossId, 'phase', { ...options, phaseIndex });
  }

  onBossDefeat(bossId, options = {}) {
    return this._enqueue(bossId, 'defeat', options);
  }

  onBossLeak(bossId, options = {}) {
    return this._enqueue(bossId, 'leak', options);
  }

  /** Stop all active AudioNode instances, clear queue, restore BGM, clear subtitles. */
  cleanup() {
    this.token += 1;
    this._clearTimers();

    const pending = this.queue.splice(0, this.queue.length);
    for (const entry of pending) {
      entry.resolve({ played: false, cancelled: true, source: 'none', bossId: entry.bossId });
    }

    if (this.activeHandle) {
      try { this.activeHandle.stop?.(); } catch { /* already stopped */ }
      if (Array.isArray(this.activeHandle.sources)) {
        for (const s of this.activeHandle.sources) {
          try { s.stop?.(); } catch { /* already stopped */ }
          try { s.disconnect?.(); } catch { /* disconnected */ }
        }
      }
      this.activeHandle = null;
    }

    if (this.voiceFx?.stopAll) {
      try { this.voiceFx.stopAll(); } catch { /* stopped */ }
    }

    for (const node of this.activeNodes) {
      try { node.stop?.(); } catch { /* already stopped */ }
      try { node.disconnect?.(); } catch { /* disconnected */ }
    }
    this.activeNodes.clear();

    this.activeEntry = null;
    if (this.activeAbort) {
      const abort = this.activeAbort;
      this.activeAbort = null;
      abort();
    }
    this.activePumpId = 0;
    this.processing = false;
    this._applyDuck(false);
    this._emitSubtitle(null);
    this._emitState();
  }

  stop() {
    this.cleanup();
  }

  dispose() {
    this.cleanup();
    this.subtitleListeners.clear();
  }

  getState() {
    return {
      settings: { ...this.settings },
      manifestLoaded: this.manifestLoaded,
      recorded: this.recorded.size,
      active: this.activeEntry ? {
        bossId: this.activeEntry.bossId,
        event: this.activeEntry.event,
        key: this.activeEntry.bark.key,
        coalescedBossIds: [...this.activeEntry.coalescedBossIds],
        source: this.activeEntry.resolvedSource,
      } : null,
      activeNodes: this.activeNodes.size + (this.voiceFx?.active?.size || 0),
      queueLength: this.queue.length,
      ducking: { ...this.duckState },
      lastSubtitle: this.lastSubtitle,
      lastPlayed: this.lastPlayed,
      http404Count: this.http404Count,
    };
  }
}

export function createBossVoiceController(options = {}) {
  return new BossVoiceController(options);
}

let defaultController = null;

export function getBossVoiceController() {
  if (!defaultController) defaultController = new BossVoiceController();
  return defaultController;
}

export function configureBossVoice(options = {}) {
  return getBossVoiceController().configure(options);
}

export function onBossAppear(bossId, options = {}) {
  return getBossVoiceController().onBossAppear(bossId, options);
}

export function onBossPhase(bossId, phaseIndex = 2, options = {}) {
  return getBossVoiceController().onBossPhase(bossId, phaseIndex, options);
}

export function onBossDefeat(bossId, options = {}) {
  return getBossVoiceController().onBossDefeat(bossId, options);
}

export function onBossLeak(bossId, options = {}) {
  return getBossVoiceController().onBossLeak(bossId, options);
}

export function cleanupBossVoice() {
  if (defaultController) defaultController.cleanup();
}

export function onBossSubtitle(listener) {
  return getBossVoiceController().subscribeSubtitles(listener);
}
