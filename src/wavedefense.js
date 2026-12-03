// Ashen Vow — Wave Defense: The Last Rampart
// Pure, deterministic castle-defense simulation. No DOM, canvas or audio here.
// The browser shell owns rendering and persistence.
import { blenderTowerRender, blenderBackdropForMode, loadBlenderImage } from './blender_assets.js';
import {
  DEFENSE_DIFFICULTIES,
  DEFENSE_DIFFICULTY_BY_ID,
  DEFENSE_MUTATORS,
  DEFENSE_MUTATOR_BY_ID,
  resolveDefenseDifficulty,
  isLegacyDifficultyId,
  normalizeMutators,
  computeDefenseScaling,
  stepDifficultyMutators,
  scaleTowerCost,
  computeWaveClearDividend,
} from './defense_difficulty.js';
import {
  DEFENSE_TOWERS,
  DEFENSE_TOWER_BY_ID,
  DEFENSE_TOWER_CATEGORIES,
  DEFENSE_TOWER_ICONS,
  categorizeDefenseTower,
  defenseTowerIconSvg,
  defenseTowerIconDataUrl,
  computeDefenseTowerStats,
  computeDefenseUpgradeCost,
} from './defense_towers.js';
import {
  DEFENSE_MOBS,
  DEFENSE_BOSSES,
  DEFENSE_WAVE_ENEMY_TYPES,
  DEFENSE_ACTOR_BY_ID,
  DEFENSE_ENEMY_INFO,
  DEFENSE_BOSS_INFO,
  EXTENDED_ALL_ENEMY_INFO,
  EXTENDED_ALL_BOSS_INFO,
  buildDefenseWaveQueue,
  previewDefenseWave,
} from './defense_waves.js';

export {
  DEFENSE_DIFFICULTIES,
  DEFENSE_DIFFICULTY_BY_ID,
  DEFENSE_MUTATORS,
  DEFENSE_MUTATOR_BY_ID,
  resolveDefenseDifficulty,
  computeDefenseScaling,
  DEFENSE_TOWERS,
  DEFENSE_TOWER_BY_ID,
  DEFENSE_TOWER_CATEGORIES,
  DEFENSE_TOWER_ICONS,
  categorizeDefenseTower,
  defenseTowerIconSvg,
  defenseTowerIconDataUrl,
  DEFENSE_MOBS,
  DEFENSE_BOSSES,
  DEFENSE_WAVE_ENEMY_TYPES,
  DEFENSE_ACTOR_BY_ID,
  DEFENSE_ENEMY_INFO,
  DEFENSE_BOSS_INFO,
  EXTENDED_ALL_ENEMY_INFO,
  EXTENDED_ALL_BOSS_INFO,
  buildDefenseWaveQueue,
  previewDefenseWave,
};

export const WAVE_DEFENSE_VERSION = '0.5.0';
export const WAVE_DEFENSE_TOTAL_WAVES = 32;
export const WAVE_DEFENSE_ENDLESS_WAVES = 999;
export const WAVE_DEFENSE_INFINITOWER_TIER_WAVES = 10;
export const WAVE_DEFENSE_WORLD_W = 960;
export const WAVE_DEFENSE_WORLD_H = 540;
export const WAVE_DEFENSE_MAX_TOWER_LEVEL = 3;
export const WAVE_DEFENSE_MAX_ENEMIES = 120;
export const WAVE_DEFENSE_MAX_PROJECTILES = 180;
export const WAVE_DEFENSE_MAX_EFFECTS = 64;
export const WAVE_DEFENSE_MAX_PARTICLES_BASE = 240;

export const WAVE_DEFENSE_PARTICLE_LEVELS = [
  { id: 'low', label: 'Hemat', scale: 0.45, desc: 'Minimal percikan dan efek ringan untuk FPS maksimal.' },
  { id: 'normal', label: 'Standar', scale: 1, desc: 'Kepadatan partikel standar di menara dan proyektil.' },
  { id: 'high', label: 'Lebat', scale: 2, desc: 'Dua kali lipat percikan tembakan, debu, dan ledakan.' },
  { id: 'ultra', label: 'Badai', scale: 3, desc: 'Tiga kali lipat partikel ledakan, bara, dan aura.' },
  { id: 'overdrive', label: 'Overdrive 4×', scale: 4, desc: 'Kepadatan maksimum empat kali lipat untuk layar penuh aksi.' },
];

const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const asNumber = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);

function makeRng(seed) {
  let state = (Number(seed) >>> 0) || 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Enemy roster ───────────────────────────────────────────────────────────
export const WAVE_DEFENSE_ENEMY_TYPES = [
  { id: 'ashen_ghoul', name: 'Ashen Ghoul', glyph: '☠', hp: 62, speed: 38, bounty: 5, damage: 2, armor: 0, radius: 10, color: '#a8b0a1', desc: 'Pejalan lambat yang bangkit dari parit abu.' },
  { id: 'ash_runner', name: 'Ash Runner', glyph: '➤', hp: 38, speed: 70, bounty: 4, damage: 1, armor: 0, radius: 8, color: '#d5a36a', desc: 'Berlari cepat menuju gerbang tanpa memedulikan menara.' },
  { id: 'bone_shield', name: 'Bone Shield', glyph: '▣', hp: 135, speed: 29, bounty: 8, damage: 3, armor: 0.35, radius: 12, color: '#d8c69b', desc: 'Perisai tulang menahan sebagian besar damage fisik.' },
  { id: 'cinder_brute', name: 'Cinder Brute', glyph: '●', hp: 245, speed: 24, bounty: 12, damage: 6, armor: 0.18, radius: 15, color: '#c56a3d', desc: 'Raksasa bara yang memecah barikade dengan satu pukulan.' },
  { id: 'grave_bat', name: 'Grave Bat', glyph: '⌁', hp: 48, speed: 66, bounty: 5, damage: 2, armor: 0, radius: 8, color: '#8876a8', desc: 'Terbang di atas jalan dan sulit ditangkap menara lambat.' },
  { id: 'plague_cultist', name: 'Plague Cultist', glyph: '✚', hp: 76, speed: 34, bounty: 9, damage: 2, armor: 0, radius: 9, color: '#76a65a', healAura: 10, desc: 'Memulihkan luka pasukan di sekitarnya setiap beberapa detik.' },
  { id: 'iron_ogre', name: 'Iron Ogre', glyph: '♜', hp: 390, speed: 22, bounty: 15, damage: 8, armor: 0.3, radius: 17, color: '#78818f', desc: 'Baju besi tebal dan langkah yang mengguncang tanah.' },
  { id: 'frost_wraith', name: 'Frost Wraith', glyph: '❄', hp: 94, speed: 47, bounty: 8, damage: 3, armor: 0.05, radius: 10, color: '#83c7dc', desc: 'Tubuh beku yang kebal terhadap sebagian sihir.' },
  { id: 'siege_ram', name: 'Siege Ram', glyph: '▰', hp: 540, speed: 18, bounty: 20, damage: 13, armor: 0.42, radius: 19, color: '#9a6c48', desc: 'Mesin pendobrak yang menghancurkan gerbang dengan cepat.' },
  { id: 'shadow_stalker', name: 'Shadow Stalker', glyph: '◈', hp: 88, speed: 74, bounty: 9, damage: 3, armor: 0.08, radius: 9, color: '#735d9b', desc: 'Bergerak di sela bayangan menuju tembok terlemah.' },
  { id: 'ember_hound', name: 'Ember Hound', glyph: '◆', hp: 116, speed: 57, bounty: 7, damage: 3, armor: 0.05, radius: 10, color: '#e08a45', desc: 'Anjing bara yang mengejar celah pertahanan.' },
  { id: 'void_priest', name: 'Void Priest', glyph: '✧', hp: 158, speed: 31, bounty: 12, damage: 4, armor: 0.12, radius: 11, color: '#9b6bd6', desc: 'Memberi perlindungan gelap kepada gerombolan di dekatnya.' },
  { id: 'drowned_reaver', name: 'Drowned Reaver', glyph: '⚔', hp: 96, speed: 61, bounty: 8, damage: 4, armor: 0.16, radius: 10, color: '#6fa3a8', desc: 'Perampas dari jalur karam: cepat dan berlapis karat.' },
  { id: 'bone_herald', name: 'Bone Herald', glyph: '♞', hp: 210, speed: 28, bounty: 13, damage: 5, armor: 0.22, radius: 13, color: '#cbbf96', armorAura: 0.12, desc: 'Membagikan pelat tulang: musuh di dekatnya mendapat +12% armor.' },
  { id: 'mirror_thrall', name: 'Mirror Thrall', glyph: '◫', hp: 74, speed: 52, bounty: 7, damage: 2, armor: 0.04, radius: 9, color: '#9fc8d8', split: 'ash_runner', splitCount: 2, unlockTier: 1, desc: 'Pecah menjadi dua Ash Runner saat gugur; menara area lebih berharga.' },
  { id: 'cinder_wraith', name: 'Cinder Wraith', glyph: '❂', hp: 108, speed: 68, bounty: 9, damage: 3, armor: 0.1, radius: 9, color: '#ff9f6a', slowImmune: true, unlockTier: 2, desc: 'Tubuh bara yang menolak semua efek perlambatan.' },
  { id: 'grave_chorister', name: 'Grave Chorister', glyph: '♫', hp: 132, speed: 30, bounty: 11, damage: 3, armor: 0.06, radius: 10, color: '#b6a6e0', hasteAura: 0.22, unlockTier: 2, desc: 'Nyanyian kubur mempercepat musuh di sekitarnya hingga +22%.' },
  { id: 'tower_breaker', name: 'Tower Breaker', glyph: '⛏', hp: 186, speed: 36, bounty: 14, damage: 5, armor: 0.24, radius: 12, color: '#d98a5a', disabler: { radius: 96, cooldown: 3.6, duration: 2.4 }, unlockTier: 3, desc: 'Melumpuhkan menara terdekat selama 2,4 detik setiap 3,6 detik.' },
  { id: 'obsidian_golem', name: 'Obsidian Golem', glyph: '⛰', hp: 640, speed: 20, bounty: 22, damage: 9, armor: 0.45, radius: 17, color: '#8f8fb0', regen: 16, unlockTier: 4, desc: 'Obsidian hidup: armor tebal dan memulihkan 16 HP setiap dua detik.' },
  { id: 'rift_hopper', name: 'Rift Hopper', glyph: '⤳', hp: 66, speed: 62, bounty: 8, damage: 2, armor: 0, radius: 9, color: '#b39cff', blink: { interval: 3.6, distance: 34 }, unlockTier: 2, desc: 'Melompat ke depan sepanjang jalan setiap 3,6 detik; menara berjangkauan pendek kehilangan target.' },
  { id: 'lantern_moth', name: 'Lantern Moth', glyph: '✺', hp: 58, speed: 74, bounty: 7, damage: 2, armor: 0.04, radius: 8, color: '#ffe19a', deathBlind: { radius: 100, duration: 1.6 }, unlockTier: 3, desc: 'Saat mati, sayapnya membutakan menara di sekitarnya selama 1,6 detik.' },
  { id: 'grave_taxer', name: 'Grave Taxer', glyph: '¤', hp: 152, speed: 47, bounty: 10, damage: 4, armor: 0.12, radius: 11, color: '#c9d18a', toll: 14, unlockTier: 4, desc: 'Jika mencapai gerbang, ia merampas 14 emas selain merusak kastil.' },
  { id: 'bone_colossus', name: 'Bone Colossus', glyph: '♛', hp: 1900, speed: 18, bounty: 60, damage: 16, armor: 0.2, radius: 24, color: '#efe2bb', boss: true, desc: 'BOS · Rangka raksasa yang memimpin gelombang keempat.' },
  { id: 'ember_wyrm', name: 'Ember Wyrm', glyph: '♨', hp: 3100, speed: 20, bounty: 90, damage: 19, armor: 0.15, radius: 25, color: '#ff7a45', boss: true, desc: 'BOS · Sayap bara yang membakar jalan di belakangnya.' },
  { id: 'plague_matriarch', name: 'Plague Matriarch', glyph: '✹', hp: 4400, speed: 18, bounty: 115, damage: 21, armor: 0.12, radius: 26, color: '#8ccf66', boss: true, desc: 'BOS · Induk wabah yang memanggil kultus dari tanah.' },
  { id: 'iron_warden', name: 'Iron Warden', glyph: '⛨', hp: 6500, speed: 16, bounty: 150, damage: 26, armor: 0.38, radius: 27, color: '#aab7c8', boss: true, desc: 'BOS · Penjaga baja dengan perisai yang hampir tak tertembus.' },
  { id: 'frost_titan', name: 'Frost Titan', glyph: '✵', hp: 8800, speed: 15, bounty: 190, damage: 30, armor: 0.25, radius: 29, color: '#a6e6ff', boss: true, desc: 'BOS · Gunung es berjalan yang membekukan menara di sekitarnya.' },
  { id: 'ashen_sovereign', name: 'Ashen Sovereign', glyph: '♚', hp: 12500, speed: 14, bounty: 280, damage: 42, armor: 0.3, radius: 32, color: '#ffd166', boss: true, desc: 'BOS · Raja abu yang datang untuk memadamkan sumpah terakhir.' },
  { id: 'spiral_tyrant', name: 'Spiral Tyrant', glyph: '♜', hp: 15800, speed: 16, bounty: 320, damage: 46, armor: 0.32, radius: 30, color: '#c9a9ff', boss: true, hasteAura: 0.18, desc: 'BOS INFINITOWER · Tiran lingkar abadi yang mempercepat seluruh pasukannya.' },
  { id: 'lantern_devourer', name: 'Lantern Devourer', glyph: '☄', hp: 21000, speed: 17, bounty: 380, damage: 52, armor: 0.26, radius: 31, color: '#ffcf7a', boss: true, slowImmune: true, regen: 55, desc: 'BOS INFINITOWER · Pelahap lentera yang pulih 55 HP tiap dua detik dan menolak perlambatan.' },
  { id: 'spiral_choir', name: 'Spiral Choir', glyph: '❈', hp: 18500, speed: 15, bounty: 350, damage: 48, armor: 0.22, radius: 31, color: '#c8d4ff', boss: true, summon: { type: 'mirror_thrall', count: 2, cooldown: 7 }, desc: 'BOS INFINITOWER · Koor lingkar yang memanggil dua Mirror Thrall setiap tujuh detik dan menyanyikan gelombang yang sudah mati.' },
  { id: 'ward_sentinel', name: 'Ward Sentinel', glyph: '⛨', hp: 240, speed: 33, bounty: 12, damage: 4, armor: 0.18, radius: 12, color: '#b9c8d6', ward: 110, unlockTier: 1, desc: 'Cangkang sumpah menyerap 110 damage sebelum tubuhnya benar-benar tersentuh.' },
  { id: 'null_priest', name: 'Null Priest', glyph: '⊘', hp: 168, speed: 30, bounty: 12, damage: 3, armor: 0.05, radius: 10, color: '#8fa4d8', magicResist: 0.55, healAura: 12, unlockTier: 2, desc: 'Menolak 55% damage sihir dan merawat gerombolan di sekitarnya; menara fisik lebih diandalkan.' },
  { id: 'revenant_knight', name: 'Revenant Knight', glyph: '♜', hp: 330, speed: 38, bounty: 16, damage: 5, armor: 0.26, radius: 12, color: '#c9b7a0', revive: { hp: 0.45 }, unlockTier: 2, desc: 'Bangkit sekali dengan 45% HP setelah tubuhnya jatuh; butuh tembakan penutup kedua.' },
  { id: 'frenzy_hound', name: 'Frenzy Hound', glyph: '◆', hp: 150, speed: 56, bounty: 9, damage: 3, armor: 0.04, radius: 10, color: '#e88a5a', enrage: 0.55, unlockTier: 3, desc: 'Makin cepat saat sekarat: kecepatannya naik 55% di bawah 40% HP.' },
  { id: 'choir_acolyte', name: 'Choir Acolyte', glyph: '♪', hp: 160, speed: 42, bounty: 12, damage: 3, armor: 0.06, radius: 10, color: '#b8a8e8', hasteAura: 0.28, unlockTier: 3, desc: 'Nyanyian cepat memberi +28% kecepatan kepada musuh di sekitarnya.' },
  { id: 'bone_archon', name: 'Bone Archon', glyph: '♝', hp: 560, speed: 26, bounty: 20, damage: 6, armor: 0.2, radius: 14, color: '#d9cfa6', armorAura: 0.16, healAura: 8, unlockTier: 4, desc: 'Uskup tulang: memberi +16% armor dan memulihkan pasukan di dekatnya.' },
  { id: 'choir_regent', name: 'Choir Regent', glyph: '❈', hp: 24000, speed: 16, bounty: 340, damage: 46, armor: 0.22, radius: 30, color: '#b0c4ff', boss: true, summon: { type: 'choir_acolyte', count: 3, cooldown: 6 }, hasteAura: 0.2, desc: 'BOS · Bupati koor yang memanggil tiga akolit setiap enam detik dan mempercepat seluruh barisan.' },
  { id: 'iron_choir', name: 'The Iron Choir', glyph: '✥', hp: 26000, speed: 11, bounty: 420, damage: 56, armor: 0.34, radius: 33, color: '#e8d39a', boss: true, magicResist: 0.35, summon: { type: 'revenant_knight', count: 2, cooldown: 8 }, revive: { hp: 0.35 }, desc: 'BOS AKHIR · Koor besi yang menolak sihir, memanggil ksatria bangkit, dan bangkit sekali sebelum padam.' },
];

export const WAVE_DEFENSE_ENEMY_BY_ID = Object.fromEntries(WAVE_DEFENSE_ENEMY_TYPES.map((enemy) => [enemy.id, enemy]));
export const WAVE_DEFENSE_BOSSES = WAVE_DEFENSE_ENEMY_TYPES.filter((enemy) => enemy.boss);

// ── Tower roster ───────────────────────────────────────────────────────────
export const WAVE_DEFENSE_TOWERS = [
  { id: 'ballista', name: 'Ballista', glyph: '➶', cost: 70, damage: 34, rate: 1.05, range: 154, projectileSpeed: 560, color: '#d6b16f', shape: 'bolt', desc: 'Panah raksasa: damage tunggal tinggi dan jangkauan menengah.' },
  { id: 'catapult', name: 'Catapult', glyph: '◉', cost: 95, damage: 27, rate: 0.68, range: 172, splash: 46, projectileSpeed: 360, color: '#b98a5a', shape: 'lob', desc: 'Batu lambat dengan ledakan area kecil; efektif melawan gerombolan.' },
  { id: 'mage_tower', name: 'Mage Tower', glyph: '✦', cost: 110, damage: 38, rate: 1, range: 148, projectileSpeed: 520, magic: true, color: '#8a86e8', shape: 'orb', desc: 'Bola arkana yang mengabaikan sebagian besar armor.' },
  { id: 'frost_spire', name: 'Frost Spire', glyph: '❄', cost: 90, damage: 15, rate: 0.95, range: 136, projectileSpeed: 500, magic: true, slow: 0.55, slowTime: 2.1, color: '#7ac8e8', shape: 'spire', desc: 'Memperlambat musuh hingga 45% selama dua detik.' },
  { id: 'cannon_tower', name: 'Cannon Tower', glyph: '●', cost: 150, damage: 52, rate: 0.55, range: 158, splash: 42, projectileSpeed: 430, color: '#bb7650', shape: 'cannon', desc: 'Meriam mesiu: damage area dan hentakan yang kuat.' },
  { id: 'trebuchet', name: 'Trebuchet', glyph: '◒', cost: 170, damage: 82, rate: 0.38, range: 238, splash: 66, projectileSpeed: 310, color: '#c9a36a', shape: 'lob', desc: 'Lemparan jarak jauh dengan ledakan besar dan cooldown panjang.' },
  { id: 'flame_keep', name: 'Flame Keep', glyph: '▲', cost: 125, damage: 23, rate: 1.7, range: 108, splash: 34, projectileSpeed: 470, color: '#f0844f', shape: 'flame', desc: 'Semburan api cepat untuk menahan gelombang rapat.' },
  { id: 'poison_grove', name: 'Poison Grove', glyph: '☘', cost: 105, damage: 13, rate: 0.75, range: 142, projectileSpeed: 440, poison: 11, poisonTime: 4, magic: true, color: '#77b95b', shape: 'vine', desc: 'Racun yang terus menggerus musuh selama empat detik.' },
  { id: 'tesla_coil', name: 'Tesla Coil', glyph: 'ϟ', cost: 160, damage: 40, rate: 0.82, range: 146, projectileSpeed: 700, chain: 2, magic: true, color: '#7ed8e7', shape: 'coil', desc: 'Petir yang melompat ke dua musuh terdekat.' },
  { id: 'sniper_nest', name: "Sniper's Nest", glyph: '✜', cost: 180, damage: 98, rate: 0.33, range: 278, projectileSpeed: 850, color: '#d8d2b5', shape: 'sniper', desc: 'Tembakan sangat jauh; setiap tembakan keempat menjadi kritikal.' },
  { id: 'holy_chapel', name: 'Holy Chapel', glyph: '✚', cost: 150, damage: 31, rate: 0.72, range: 154, projectileSpeed: 500, magic: true, healCastle: 0.7, color: '#f0d58a', shape: 'holy', desc: 'Cahaya suci yang memulihkan sedikit HP kastil setiap tembakan.' },
  { id: 'rift_obelisk', name: 'Rift Obelisk', glyph: '◎', cost: 220, damage: 70, rate: 0.6, range: 188, splash: 32, projectileSpeed: 480, magic: true, slow: 0.82, slowTime: 1.1, color: '#b67bdf', shape: 'rift', desc: 'Ledakan dimensi yang memperlambat semua musuh di area.' },
  { id: 'vow_banner', name: 'Panji Sumpah', glyph: '⚑', cost: 190, damage: 0, rate: 0.1, range: 0, projectileSpeed: 0, support: true, aura: { radius: 136, damage: 0.2, rate: 0.12 }, color: '#e3c37c', shape: 'banner', desc: 'Tidak menembak. Menara lain dalam radius mendapat +20% damage dan +12% laju tembak per level.' },
  { id: 'spirit_lantern', name: 'Lentera Roh', glyph: '✶', cost: 165, damage: 18, rate: 0.9, range: 138, projectileSpeed: 640, magic: true, mark: 4, color: '#a9e6d6', shape: 'lantern', desc: 'Menandai musuh selama empat detik; target bertanda menerima 20% damage lebih banyak.' },
  { id: 'echo_monolith', name: 'Monolit Gema', glyph: '◈', cost: 175, damage: 34, rate: 0.62, range: 170, projectileSpeed: 600, chain: 3, magic: true, color: '#b6a4ff', shape: 'monolith', desc: 'Gema melompat ke tiga musuh berurutan; damage sihir dengan jangkauan lebar.' },
  { id: 'grave_bell', name: 'Lonceng Kubur', glyph: '♪', cost: 140, damage: 14, rate: 0.8, range: 132, splash: 34, projectileSpeed: 420, magic: true, stun: 0.9, color: '#d8c48a', shape: 'bell', desc: 'Gelombang bunyi menghentikan gerak musuh di area selama 0,9 detik.' },
  { id: 'ash_forge', name: 'Tempa Abu', glyph: '⚒', cost: 130, damage: 20, rate: 0.9, range: 132, splash: 28, projectileSpeed: 480, shred: 0.2, shredTime: 5, color: '#e58a5c', shape: 'forge', desc: 'Menghancurkan armor target sebesar 20% selama lima detik; musuh berpelat jadi rapuh.' },
  { id: 'watcher_eye', name: 'Mata Pengawas', glyph: '⊙', cost: 205, damage: 46, rate: 0.55, range: 224, projectileSpeed: 780, execute: 0.35, executeBonus: 2.4, color: '#f0a878', shape: 'eye', desc: 'Menembak jauh dan menghabisi musuh di bawah 35% HP dengan damage 2,4 kali.' },
  { id: 'spiral_anchor', name: 'Jangkar Lingkar', glyph: '⚓', cost: 160, damage: 26, rate: 0.9, range: 150, splash: 40, projectileSpeed: 500, magic: true, slow: 0.62, slowTime: 2.4, color: '#8fb6ff', shape: 'anchor', desc: 'Jangkar sihir yang meledak di area dan memperlambat semua yang tertangkap hingga 62% selama 2,4 detik.' },
  { id: 'hourglass', name: 'Jam Pasir Ketiga', glyph: '⧗', cost: 185, damage: 0, rate: 0.1, range: 0, projectileSpeed: 0, support: true, field: { radius: 148, slow: 0.24 }, color: '#d8c0ff', shape: 'hourglass', desc: 'Tidak menembak. Medan waktu di radius 148 memperlambat setiap musuh 24% selama menara ini berdiri.' },
  { id: 'storm_lance', name: 'Tombak Badai', glyph: '⌁', cost: 200, damage: 56, rate: 0.6, range: 214, projectileSpeed: 920, pierce: 3, magic: true, color: '#8fd0ff', shape: 'lance', desc: 'Tombak petir menembus tiga musuh dalam satu garis imbasan; damage sihir berjangkauan panjang.' },
  { id: 'pyre_altar', name: 'Altar Bara', glyph: '☼', cost: 175, damage: 0, rate: 0.1, range: 0, projectileSpeed: 0, support: true, field: { radius: 136, dps: 16 }, color: '#f08a52', shape: 'pyre', desc: 'Tidak menembak. Api abadi membakar setiap musuh dalam radius 136 sebesar 16 damage per detik.' },
  { id: 'twin_ballista', name: 'Balista Kembar', glyph: '⋔', cost: 195, damage: 30, rate: 0.74, range: 172, projectileSpeed: 580, multiShot: 2, color: '#e0b98a', shape: 'twin', desc: 'Melepas dua anak panah sekaligus ke dua target berbeda; tekanan konstan di jalan lebar.' },
  { id: 'tithe_altar', name: 'Altar Persepuluhan', glyph: '¤', cost: 150, damage: 24, rate: 0.9, range: 128, projectileSpeed: 540, tithe: 0.25, color: '#e8cf7a', shape: 'tithe', desc: 'Tanda persepuluhan membuat musuh yang gugur memberi 25% emas lebih banyak selama enam detik.' },
];

export const WAVE_DEFENSE_TOWER_BY_ID = Object.fromEntries(WAVE_DEFENSE_TOWERS.map((tower) => [tower.id, tower]));

// ── Bespoke SVG tower icons ────────────────────────────────────────────────
const TOWER_ICON_PATHS = {
  ballista: (c) => `<path d="M9 28 L31 10" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/><path d="M12 13 C18 8 28 11 29 22" fill="none" stroke="#f2e1be" stroke-width="2.2"/><path d="M29 10 L32 15 L26 14 Z" fill="#fff0cb"/>`,
  catapult: (c) => `<rect x="8" y="26" width="24" height="5" rx="2" fill="${c}"/><path d="M12 26 L26 12" stroke="#f2e1be" stroke-width="3" stroke-linecap="round"/><circle cx="27" cy="11" r="4.5" fill="${c}" stroke="#f2e1be" stroke-width="1.3"/>`,
  mage_tower: (c) => `<polygon points="20,6 27,20 20,27 13,20" fill="${c}" stroke="#e7dcff" stroke-width="1.5"/><circle cx="20" cy="16" r="3.4" fill="#fff"/><path d="M12 31 H28" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`,
  frost_spire: (c) => `<polygon points="20,5 28,29 12,29" fill="${c}" opacity="0.88" stroke="#e4fbff" stroke-width="1.4"/><path d="M20 11 V26 M15 18 H25" stroke="#fff" stroke-width="1.6"/>`,
  cannon_tower: (c) => `<rect x="13" y="8" width="14" height="17" rx="3" fill="${c}" stroke="#f2e1be" stroke-width="1.3"/><rect x="10" y="7" width="20" height="4" rx="1.5" fill="#fff0cb"/><circle cx="20" cy="28" r="6.5" fill="${c}" stroke="#251a14" stroke-width="1.5"/>`,
  trebuchet: (c) => `<path d="M10 30 L20 10 L30 30" fill="none" stroke="${c}" stroke-width="2.6" stroke-linejoin="round"/><path d="M8 17 L32 11" stroke="#f2e1be" stroke-width="2.8" stroke-linecap="round"/><rect x="8" y="19" width="6" height="7" rx="1" fill="${c}"/>`,
  flame_keep: (c) => `<path d="M20 6 C28 14 29 24 20 31 C11 24 12 14 20 6 Z" fill="${c}"/><path d="M20 14 C24 19 24 25 20 29 C16 25 16 19 20 14 Z" fill="#fff0cb"/>`,
  poison_grove: (c) => `<circle cx="15" cy="18" r="6" fill="${c}"/><circle cx="25" cy="18" r="6" fill="${c}"/><circle cx="20" cy="12" r="6" fill="${c}" stroke="#dfffe0" stroke-width="1.2"/><rect x="18" y="21" width="4" height="11" fill="#5e8c49"/>`,
  tesla_coil: (c) => `<path d="M20 7 V29" stroke="#d4f7ff" stroke-width="2.6"/><ellipse cx="20" cy="14" rx="9" ry="3.2" fill="none" stroke="${c}" stroke-width="2"/><ellipse cx="20" cy="21" rx="7" ry="2.6" fill="none" stroke="${c}" stroke-width="2"/><circle cx="20" cy="8" r="4" fill="#fff" stroke="${c}" stroke-width="2"/>`,
  sniper_nest: (c) => `<circle cx="20" cy="20" r="10" fill="none" stroke="${c}" stroke-width="2"/><circle cx="20" cy="20" r="3.5" fill="#fff0cb"/><path d="M20 6 V14 M20 26 V34 M6 20 H14 M26 20 H34" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`,
  holy_chapel: (c) => `<rect x="16" y="7" width="8" height="25" rx="1.5" fill="${c}"/><rect x="9" y="14" width="22" height="7" rx="1.5" fill="${c}"/><circle cx="20" cy="17.5" r="2.8" fill="#fff"/>`,
  rift_obelisk: (c) => `<polygon points="20,5 26,18 23,32 17,32 14,18" fill="${c}" stroke="#f3dcff" stroke-width="1.4"/><circle cx="20" cy="18" r="4.2" fill="#13081c" stroke="#fff" stroke-width="1.3"/>`,
  vow_banner: (c) => `<rect x="10" y="7" width="3.5" height="26" rx="1.2" fill="#f2e1be"/><path d="M13.5 8 L31 13 L25 18 L31 23 L13.5 24 Z" fill="${c}" stroke="#fff0cb" stroke-width="1.1"/>`,
  spirit_lantern: (c) => `<path d="M13 11 H27" stroke="#f2e1be" stroke-width="2.4" stroke-linecap="round"/><rect x="14" y="13" width="12" height="15" rx="4" fill="${c}" stroke="#eafff8" stroke-width="1.4"/><circle cx="20" cy="20.5" r="3.5" fill="#fff"/>`,
  echo_monolith: (c) => `<polygon points="15,8 25,8 28,31 12,31" fill="${c}" stroke="#ece6ff" stroke-width="1.3"/><circle cx="20" cy="18" r="5" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="20" cy="18" r="2" fill="#fff"/>`,
  grave_bell: (c) => `<path d="M20 8 C26 10 28 19 29 25 H11 C12 19 14 10 20 8 Z" fill="${c}" stroke="#fff0cb" stroke-width="1.3"/><rect x="10" y="25" width="20" height="3" rx="1.5" fill="${c}"/><circle cx="20" cy="30" r="2.6" fill="#fff0cb"/>`,
  ash_forge: (c) => `<path d="M9 17 H31 L27 25 H13 Z" fill="${c}" stroke="#ffd7bf" stroke-width="1.3"/><rect x="14" y="25" width="12" height="6" rx="1" fill="#9a5638"/><polygon points="20,7 24,14 16,14" fill="#fff0cb"/>`,
  watcher_eye: (c) => `<path d="M6 20 Q20 8 34 20 Q20 32 6 20 Z" fill="${c}" stroke="#fff0cb" stroke-width="1.4"/><circle cx="20" cy="20" r="5" fill="#1d130e"/><circle cx="21" cy="19" r="2" fill="#fff"/>`,
  spiral_anchor: (c) => `<path d="M20 8 V29" stroke="${c}" stroke-width="3" stroke-linecap="round"/><path d="M13 14 H27" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/><path d="M10 22 C11 30 29 30 30 22" fill="none" stroke="#e4eeff" stroke-width="2.4" stroke-linecap="round"/><circle cx="20" cy="9" r="3" fill="none" stroke="#fff" stroke-width="1.5"/>`,
  hourglass: (c) => `<path d="M11 8 H29 L20 20 Z M20 20 L11 32 H29 Z" fill="${c}" fill-opacity="0.72" stroke="#f3e8ff" stroke-width="1.6" stroke-linejoin="round"/><circle cx="20" cy="20" r="2.2" fill="#fff"/>`,
  storm_lance: (c) => `<path d="M8 30 L31 8" stroke="${c}" stroke-width="3" stroke-linecap="round"/><path d="M22 8 H32 V18" fill="none" stroke="#e8f7ff" stroke-width="2.2" stroke-linejoin="round"/><path d="M12 24 L17 20 M17 28 L22 24" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>`,
  pyre_altar: (c) => `<path d="M20 7 C28 15 29 25 20 32 C11 25 12 15 20 7 Z" fill="${c}"/><path d="M20 15 C24 20 24 26 20 30 C16 26 16 20 20 15 Z" fill="#fff0cb"/><path d="M9 31 H31" stroke="#f2e1be" stroke-width="2.4" stroke-linecap="round"/>`,
  twin_ballista: (c) => `<path d="M7 26 L20 11" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/><path d="M20 26 L32 11" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/><path d="M8 15 C14 9 20 12 21 20" fill="none" stroke="#f2e1be" stroke-width="2"/><path d="M31 14 C26 9 22 11 20 19" fill="none" stroke="#f2e1be" stroke-width="2"/><circle cx="20" cy="28" r="3.4" fill="#fff0cb"/>`,
  tithe_altar: (c) => `<circle cx="20" cy="20" r="11" fill="none" stroke="${c}" stroke-width="2.4"/><circle cx="20" cy="20" r="5.6" fill="${c}" fill-opacity="0.8"/><path d="M20 6 V11 M20 29 V34 M6 20 H11 M29 20 H34" stroke="#fff0cb" stroke-width="1.8" stroke-linecap="round"/>`,
};

export function resolveTowerDef(towerId) {
  return WAVE_DEFENSE_TOWER_BY_ID[towerId] || DEFENSE_TOWER_BY_ID[towerId] || null;
}

export function resolveEnemyDef(enemyId) {
  return WAVE_DEFENSE_ENEMY_BY_ID[enemyId] || DEFENSE_ACTOR_BY_ID[enemyId] || null;
}

export function waveDefenseTowerIconSvg(towerId, size = 36) {
  if (DEFENSE_TOWER_BY_ID[towerId] && !WAVE_DEFENSE_TOWER_BY_ID[towerId]) {
    return defenseTowerIconSvg(towerId, size);
  }
  const def = WAVE_DEFENSE_TOWER_BY_ID[towerId] || WAVE_DEFENSE_TOWERS[0];
  const color = def?.color || '#d6b16f';
  const art = (TOWER_ICON_PATHS[def?.id] || TOWER_ICON_PATHS.ballista)(color);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="g-${def.id}" cx="50%" cy="35%" r="65%"><stop offset="0%" stop-color="${color}" stop-opacity="0.34"/><stop offset="100%" stop-color="#0b0d0c" stop-opacity="0.96"/></radialGradient></defs><rect x="1.5" y="1.5" width="37" height="37" rx="7" fill="url(#g-${def.id})" stroke="${color}" stroke-opacity="0.52" stroke-width="1.4"/>${art}</svg>`;
}

export function waveDefenseTowerIconDataUrl(towerId) {
  if (DEFENSE_TOWER_BY_ID[towerId] && !WAVE_DEFENSE_TOWER_BY_ID[towerId]) {
    return defenseTowerIconDataUrl(towerId);
  }
  return `data:image/svg+xml;utf8,${encodeURIComponent(waveDefenseTowerIconSvg(towerId, 40))}`;
}

export const WAVE_DEFENSE_TOWER_ICONS = Object.freeze(
  Object.fromEntries(WAVE_DEFENSE_TOWERS.map((tower) => [tower.id, waveDefenseTowerIconDataUrl(tower.id)])),
);

export const WAVE_DEFENSE_DIFFICULTIES = [
  { id: 'squire', name: 'SQUIRE', hp: 0.82, speed: 0.92, gold: 320, castle: 140, desc: 'Gelombang lebih ringan dan kas kastil lebih longgar.' },
  { id: 'knight', name: 'KNIGHT', hp: 1, speed: 1, gold: 270, castle: 120, desc: 'Pengalaman standar: setiap gelombang menuntut menara baru.' },
  { id: 'warlord', name: 'WARLORD', hp: 1.35, speed: 1.1, gold: 225, castle: 100, desc: 'Musuh lebih tebal dan cepat; hanya ekonomi presisi yang bertahan.' },
  { id: 'eternal', name: 'ETERNAL', hp: 1.75, speed: 1.22, gold: 195, castle: 80, desc: 'Tingkat terberat: musuh 75% lebih tebal, 22% lebih cepat, dan mahkota hanya 80 HP.' },
];

export const WAVE_DEFENSE_DIFFICULTY_BY_ID = Object.fromEntries(WAVE_DEFENSE_DIFFICULTIES.map((entry) => [entry.id, entry]));

// ── Procedural rigs ────────────────────────────────────────────────────────
// Bodies are no longer single glyphs: each one is drawn from a small
// articulated rig (legs, arms, head, body bob). The rig is pure data so the
// pose can be unit-tested in Node without a canvas.
export const WAVE_DEFENSE_RIGS = {
  humanoid: { legs: 2, arms: 2, bob: 1.6, stride: 0.34, lean: 0.06, head: 0.55 },
  hound: { legs: 4, arms: 0, bob: 1.1, stride: 0.42, lean: 0.12, head: 0.42 },
  wraith: { legs: 0, arms: 2, bob: 2.4, stride: 0.1, lean: 0.04, head: 0.5, float: true },
  brute: { legs: 2, arms: 2, bob: 1.2, stride: 0.2, lean: 0.09, head: 0.46 },
  colossus: { legs: 2, arms: 2, bob: 0.9, stride: 0.16, lean: 0.05, head: 0.4 },
};

const RIG_FAMILY = {
  ashen_ghoul: 'humanoid', ash_runner: 'humanoid', bone_shield: 'humanoid',
  cinder_brute: 'brute', grave_bat: 'wraith', plague_cultist: 'humanoid',
  iron_ogre: 'brute', frost_wraith: 'wraith', siege_ram: 'brute',
  shadow_stalker: 'humanoid', ember_hound: 'hound', void_priest: 'humanoid',
  drowned_reaver: 'humanoid', bone_herald: 'humanoid', mirror_thrall: 'wraith',
  cinder_wraith: 'wraith', grave_chorister: 'humanoid', tower_breaker: 'brute',
  obsidian_golem: 'colossus', rift_hopper: 'humanoid', lantern_moth: 'wraith',
  grave_taxer: 'humanoid',
  ward_sentinel: 'humanoid', null_priest: 'humanoid', revenant_knight: 'humanoid',
  frenzy_hound: 'hound', choir_acolyte: 'wraith', bone_archon: 'brute',
  bone_colossus: 'colossus', ember_wyrm: 'brute', plague_matriarch: 'brute',
  iron_warden: 'colossus', frost_titan: 'colossus', ashen_sovereign: 'colossus',
  spiral_tyrant: 'colossus', lantern_devourer: 'brute', spiral_choir: 'wraith',
  choir_regent: 'wraith', iron_choir: 'colossus',
  cinder_mite: 'hound', brood_husk: 'brute', ironclad_juggernaut: 'colossus',
  aegis_bearer: 'humanoid', veil_stalker: 'humanoid', ash_drifter: 'wraith',
  phase_blinker: 'wraith', choir_cantor: 'humanoid', sapper_imp: 'hound',
  banner_carrier: 'humanoid', web_cocoon: 'wraith',
  vasska_bellwarden: 'colossus', orsella_weaver: 'wraith', malkor_siegebreaker: 'brute',
  hollow_choir_twin: 'wraith', rift_sovereign: 'colossus',
};

export function waveDefenseRigFor(kind) {
  const family = RIG_FAMILY[kind] || DEFENSE_ACTOR_BY_ID[kind]?.rig || 'humanoid';
  return WAVE_DEFENSE_RIGS[family];
}

// Deterministic pose: the same kind and time always returns the same rig frame,
// so a capture or a test never sees a random walk cycle.
export function rigPoseFor(kind, time = 0, { moving = true, boss = false } = {}) {
  const rig = waveDefenseRigFor(kind);
  const t = Math.max(0, Number(time) || 0);
  const cadence = rig.float ? 1.2 : 6.2;
  const phase = t * cadence;
  const swing = moving ? Math.sin(phase) : Math.sin(phase) * 0.12;
  return {
    family: RIG_FAMILY[kind] || 'humanoid',
    bob: Math.sin(phase * 2) * rig.bob * (moving ? 1 : 0.25) - (boss ? 1 : 0),
    stride: swing * rig.stride,
    arm: -swing * rig.stride * 0.8,
    lean: rig.lean * (moving ? 1 : 0.4),
    float: !!rig.float,
    legs: rig.legs,
    arms: rig.arms,
  };
}

// ── The Spiral Chronicle ───────────────────────────────────────────────────
// Infinitower is the only mode without a victory, so the story is told in
// tiers instead of chapters: every new tier opens one line of the chronicle.
export const SPIRAL_STORY = [
  { tier: 1, title: 'Lingkar Pertama', line: 'Setiap menara yang kau dirikan menulis satu baris di dinding lingkar.', boss: null },
  { tier: 2, title: 'Nyanyian di Bawah Lantai', line: 'Koor mulai bernyanyi, dan tubuh yang kau bunuh meminjam tubuh baru.', boss: 'spiral_tyrant' },
  { tier: 3, title: 'Ngengat Membawa Lentera', line: 'Cahaya kecil membutakan penjaga; lingkar belajar memadamkan matamu.', boss: 'spiral_choir' },
  { tier: 4, title: 'Pemungut dari Kubur', line: 'Mereka tidak hanya merusak gerbang — mereka menagih upah dari emasmu.', boss: 'lantern_devourer' },
  { tier: 5, title: 'Tingkat Tanpa Nama', line: 'Peta berhenti berarti. Hanya jalan, menara, dan napas yang tersisa.', boss: 'spiral_tyrant' },
  { tier: 6, title: 'Lingkar yang Menutup', line: 'Tidak ada puncak. Hanya kamu, malam, dan satu gelombang lagi.', boss: null },
  { tier: 7, title: 'Koor yang Menjawab', line: 'Nyanyian di bawah lantai kini punya wajah, dan wajah itu mengingat namamu.', boss: 'choir_regent' },
  { tier: 8, title: 'Besi yang Berdoa', line: 'Lingkar terakhir bukan batu, melainkan koor besi yang berdoa agar kau bertahan selamanya.', boss: 'iron_choir' },
];

export function spiralStoryForTier(tier) {
  const index = Math.min(SPIRAL_STORY.length - 1, Math.max(0, Math.floor(Number(tier) || 1) - 1));
  return SPIRAL_STORY[index];
}

// ── Maps and build sites ───────────────────────────────────────────────────
function distPointSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  const x = ax + dx * t;
  const y = ay + dy * t;
  return Math.hypot(px - x, py - y);
}

function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return total;
}

function makeSlots(path, castle, wanted = 24) {
  const candidates = [];
  for (let segment = 0; segment < path.length - 1; segment += 1) {
    const a = path[segment];
    const b = path[segment + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let t = 0.18; t < 0.92; t += 0.17) {
      for (const side of [-1, 1]) {
        const x = a.x + dx * t + nx * 56 * side;
        const y = a.y + dy * t + ny * 56 * side;
        if (x < 44 || x > 912 || y < 70 || y > 482) continue;
        if (Math.hypot(x - castle.x, y - castle.y) < 78) continue;
        let pathGap = Infinity;
        for (let s = 0; s < path.length - 1; s += 1) {
          pathGap = Math.min(pathGap, distPointSegment(x, y, path[s].x, path[s].y, path[s + 1].x, path[s + 1].y));
        }
        if (pathGap < 38) continue;
        if (candidates.some((slot) => Math.hypot(slot.x - x, slot.y - y) < 52)) continue;
        candidates.push({ x: Math.round(x), y: Math.round(y) });
      }
    }
  }
  if (candidates.length > wanted) {
    const stride = candidates.length / wanted;
    return Array.from({ length: wanted }, (_, index) => candidates[Math.floor(index * stride)]);
  }
  return candidates;
}

const MAP_BLUEPRINTS = [
  {
    id: 'ashen_keep',
    stage: 1,
    ambientParticle: 'ash',
    name: 'ASHEN KEEP',
    subtitle: 'Benteng Terakhir',
    lore: 'Jalan batu tua berkelok menuju gerbang utama. Dua belas menara pertama menemukan rumahnya di sini.',
    theme: { ground: '#101412', earth: '#31291e', path: '#52402b', edge: '#0b0d0c', accent: '#d8ac67', mist: '#6b7b6a' },
    castle: { x: 895, y: 270 },
    path: [
      { x: -30, y: 270 }, { x: 126, y: 270 }, { x: 126, y: 112 }, { x: 306, y: 112 },
      { x: 306, y: 426 }, { x: 522, y: 426 }, { x: 522, y: 184 }, { x: 714, y: 184 },
      { x: 714, y: 334 }, { x: 846, y: 334 },
    ],
  },
  {
    id: 'ember_bastion',
    stage: 2,
    ambientParticle: 'embers',
    name: 'EMBER BASTION',
    subtitle: 'Benteng Api',
    lore: 'Parit bara dan jalan sempit memaksa musuh melewati setiap menara dua kali.',
    theme: { ground: '#17100d', earth: '#3e2418', path: '#65402a', edge: '#100907', accent: '#f09a55', mist: '#8f5b38' },
    castle: { x: 892, y: 250 },
    path: [
      { x: -30, y: 118 }, { x: 186, y: 118 }, { x: 186, y: 430 }, { x: 388, y: 430 },
      { x: 388, y: 164 }, { x: 590, y: 164 }, { x: 590, y: 446 }, { x: 786, y: 446 },
      { x: 786, y: 250 }, { x: 846, y: 250 },
    ],
  },
  {
    id: 'sunken_causeway',
    stage: 3,
    ambientParticle: 'spores',
    name: 'SUNKEN CAUSEWAY',
    subtitle: 'Jalan Karam',
    lore: 'Jalan tenggelam berkelok di antara menara tua; setiap tikungan menutup satu jalur pelarian.',
    theme: { ground: '#0c1416', earth: '#1e3336', path: '#3d5a5c', edge: '#070f11', accent: '#b6d9c4', mist: '#5f8a86' },
    castle: { x: 884, y: 300 },
    path: [
      { x: -30, y: 470 }, { x: 150, y: 470 }, { x: 150, y: 96 }, { x: 348, y: 96 },
      { x: 348, y: 300 }, { x: 520, y: 300 }, { x: 520, y: 470 }, { x: 704, y: 470 },
      { x: 704, y: 150 }, { x: 842, y: 150 }, { x: 842, y: 300 }, { x: 878, y: 300 },
    ],
  },
  {
    id: 'frostgate',
    stage: 4,
    ambientParticle: 'snow',
    name: 'FROSTGATE CITADEL',
    subtitle: 'Benteng Beku',
    lore: 'Tembok es menahan laju musuh, tetapi setiap lorong membuka jalan baru menuju mahkota.',
    theme: { ground: '#0b1318', earth: '#1d3038', path: '#36535d', edge: '#071014', accent: '#9fdef0', mist: '#6f9bae' },
    castle: { x: 890, y: 270 },
    path: [
      { x: -30, y: 432 }, { x: 148, y: 432 }, { x: 148, y: 162 }, { x: 326, y: 162 },
      { x: 326, y: 334 }, { x: 508, y: 334 }, { x: 508, y: 120 }, { x: 686, y: 120 },
      { x: 686, y: 402 }, { x: 826, y: 402 }, { x: 826, y: 270 }, { x: 852, y: 270 },
    ],
  },
  {
    id: 'rift_chasm',
    stage: 5,
    ambientParticle: 'stars',
    name: 'RIFT CHASM',
    subtitle: 'Jurang Retak',
    lore: 'Dua jembatan batu melintasi celah ungu tua. Pulau tengah menjadi titik tembak silang terkuat.',
    theme: { ground: '#0e0917', earth: '#271a3b', path: '#4a3269', edge: '#07040d', accent: '#d28aff', mist: '#6f4e99' },
    castle: { x: 892, y: 148 },
    path: [
      { x: -30, y: 148 }, { x: 240, y: 148 }, { x: 240, y: 438 }, { x: 468, y: 438 },
      { x: 468, y: 268 }, { x: 680, y: 268 }, { x: 680, y: 438 }, { x: 824, y: 438 },
      { x: 824, y: 148 }, { x: 856, y: 148 },
    ],
  },
  {
    id: 'moonlit_cloister',
    stage: 6,
    ambientParticle: 'mist',
    name: 'MOONLIT CLOISTER',
    subtitle: 'Biara Bulan',
    lore: 'Lorong kembar biara tua memantulkan cahaya lentera, mengundang formasi menara rapat di beranda tengah.',
    theme: { ground: '#09121a', earth: '#182b3b', path: '#2e4d63', edge: '#050a10', accent: '#9ad4ff', mist: '#517fa1' },
    castle: { x: 894, y: 392 },
    path: [
      { x: -30, y: 392 }, { x: 140, y: 392 }, { x: 140, y: 110 }, { x: 480, y: 110 },
      { x: 480, y: 274 }, { x: 290, y: 274 }, { x: 290, y: 444 }, { x: 676, y: 444 },
      { x: 676, y: 170 }, { x: 824, y: 170 }, { x: 824, y: 392 }, { x: 858, y: 392 },
    ],
  },
  {
    id: 'clockwork_viaduct',
    stage: 7,
    ambientParticle: 'gears',
    name: 'CLOCKWORK VIADUCT',
    subtitle: 'Viaduk Jam Abadi',
    lore: 'Saluran kuningan bertingkat dari Ekspanse Jam. Setiap tikungan siku menggandakan jangkauan petir dan perlambatan.',
    theme: { ground: '#141008', earth: '#332714', path: '#5c4623', edge: '#0a0804', accent: '#ffb703', mist: '#8a6d2e' },
    castle: { x: 892, y: 132 },
    path: [
      { x: -30, y: 446 }, { x: 210, y: 446 }, { x: 210, y: 108 }, { x: 396, y: 108 },
      { x: 396, y: 368 }, { x: 590, y: 368 }, { x: 590, y: 108 }, { x: 774, y: 108 },
      { x: 774, y: 374 }, { x: 842, y: 374 }, { x: 842, y: 132 }, { x: 860, y: 132 },
    ],
  },
  {
    id: 'throne_approaches',
    stage: 8,
    ambientParticle: 'embers',
    name: 'THRONESIDE GATE',
    subtitle: 'Gerbang Takhta Pertama',
    lore: 'Serambi kerajaan terakhir sebelum takhta Abu Abadi. Jalur panjang melingkari benteng kerajaan.',
    theme: { ground: '#14090d', earth: '#33161f', path: '#5b2836', edge: '#0a0406', accent: '#ff7096', mist: '#8c3f57' },
    castle: { x: 890, y: 270 },
    path: [
      { x: -30, y: 98 }, { x: 760, y: 98 }, { x: 760, y: 214 }, { x: 162, y: 214 },
      { x: 162, y: 344 }, { x: 644, y: 344 }, { x: 644, y: 454 }, { x: 270, y: 454 },
      { x: 270, y: 270 }, { x: 852, y: 270 },
    ],
  },
  {
    id: 'eternal_spiral',
    stage: 9,
    ambientParticle: 'stars',
    name: 'ETERNAL SPIRAL',
    subtitle: 'Lingkar Tanpa Ujung',
    lore: 'Jalan memutar ke dalam tanpa ujung. Setiap sepuluh gelombang lingkar menebal; tidak ada kemenangan, hanya seberapa lama mahkota bertahan.',
    theme: { ground: '#0d0c15', earth: '#2a2340', path: '#4b3d66', edge: '#07060d', accent: '#c8a9ff', mist: '#77679f' },
    castle: { x: 620, y: 260 },
    path: [
      { x: -30, y: 80 }, { x: 840, y: 80 }, { x: 840, y: 460 }, { x: 110, y: 460 },
      { x: 110, y: 175 }, { x: 700, y: 175 }, { x: 700, y: 365 }, { x: 255, y: 365 },
      { x: 255, y: 260 }, { x: 620, y: 260 },
    ],
  },
];

export const WAVE_DEFENSE_MAPS = MAP_BLUEPRINTS.map((map) => ({
  ...map,
  pathLength: pathLength(map.path),
  slots: makeSlots(map.path, map.castle),
}));
export const WAVE_DEFENSE_MAP_BY_ID = Object.fromEntries(WAVE_DEFENSE_MAPS.map((map) => [map.id, map]));

// ── 32 hand-authored waves, eight bosses ──────────────────────────────────
export const WAVE_DEFENSE_WAVES = [
  { label: 'Debu di Jalan', groups: [['ashen_ghoul', 6, 0.92]] },
  { label: 'Lari Sebelum Fajar', groups: [['ash_runner', 8, 0.62]] },
  { label: 'Perisai Tulang', groups: [['ashen_ghoul', 8, 0.72], ['bone_shield', 3, 1.15, 3.4]] },
  { label: 'Rangka Raksasa', groups: [['bone_colossus', 1, 1, 1.1], ['ashen_ghoul', 4, 0.9, 3.6]] },
  { label: 'Sayap Malam', groups: [['grave_bat', 10, 0.52]] },
  { label: 'Bara dan Bastion', groups: [['ember_hound', 8, 0.62], ['bone_shield', 4, 1, 2.8], ['drowned_reaver', 6, 0.55, 1.8]] },
  { label: 'Wabah Berjalan', groups: [['plague_cultist', 4, 1.2], ['ashen_ghoul', 10, 0.58, 2]] },
  { label: 'Naga Bara', groups: [['ember_wyrm', 1, 1, 1], ['ash_runner', 6, 0.58, 3.8]] },
  { label: 'Langkah Besi', groups: [['iron_ogre', 4, 1.45], ['bone_shield', 6, 0.82, 3]] },
  { label: 'Kabut Beku', groups: [['frost_wraith', 10, 0.62], ['grave_bat', 8, 0.55, 2.6]] },
  { label: 'Bayangan di Parit', groups: [['shadow_stalker', 10, 0.52], ['ember_hound', 8, 0.68, 2.4]] },
  { label: 'Induk Wabah', groups: [['plague_matriarch', 1, 1, 1], ['plague_cultist', 4, 0.9, 4.2]] },
  { label: 'Pendobrak Gerbang', groups: [['siege_ram', 3, 2.1], ['bone_shield', 8, 0.8, 2.2]] },
  { label: 'Doa Hampa', groups: [['void_priest', 4, 1.3], ['iron_ogre', 5, 1.3, 3]] },
  { label: 'Langit Hitam', groups: [['grave_bat', 14, 0.38], ['frost_wraith', 10, 0.52, 2.5]] },
  { label: 'Warden Baja', groups: [['iron_warden', 1, 1, 1], ['bone_shield', 8, 0.7, 4.2]] },
  { label: 'Perburuan Bara', groups: [['ember_hound', 12, 0.5], ['shadow_stalker', 10, 0.48, 2.3]] },
  { label: 'Gunung Berjalan', groups: [['iron_ogre', 8, 1.1], ['plague_cultist', 6, 0.9, 3.2]] },
  { label: 'Mesin Pengepung', groups: [['siege_ram', 5, 1.6], ['void_priest', 6, 0.9, 2.8], ['bone_herald', 3, 1.2, 2.4]] },
  { label: 'Titan Es', groups: [['frost_titan', 1, 1, 1], ['frost_wraith', 10, 0.52, 4.4]] },
  { label: 'Malam Tanpa Menara', groups: [['shadow_stalker', 16, 0.34], ['grave_bat', 12, 0.4, 2.7]] },
  { label: 'Tembok Retak', groups: [['iron_ogre', 10, 0.9], ['siege_ram', 5, 1.5, 2.2]] },
  { label: 'Pasukan Terakhir', groups: [['bone_shield', 12, 0.55], ['ember_hound', 12, 0.5, 1.8], ['void_priest', 6, 0.9, 4.4]] },
  { label: 'Raja Abu', groups: [['ashen_sovereign', 1, 1, 1], ['iron_ogre', 6, 1.1, 4.4], ['plague_cultist', 4, 0.9, 6]] },
  { label: 'Sisa Raja', groups: [['ashen_ghoul', 10, 0.6], ['bone_shield', 8, 0.8, 2.4], ['ward_sentinel', 2, 1.4, 3.4]] },
  { label: 'Penjaga Segel', groups: [['ward_sentinel', 6, 1.1], ['null_priest', 3, 1.5, 2.8]] },
  { label: 'Ksatria yang Kembali', groups: [['revenant_knight', 5, 1.3], ['cinder_brute', 3, 1.8, 3.8]] },
  { label: 'Bupati Koor', groups: [['choir_regent', 1, 1, 1], ['choir_acolyte', 5, 0.9, 4.2], ['void_priest', 2, 1.4, 6.4]] },
  { label: 'Anjing Kegilaan', groups: [['frenzy_hound', 12, 0.5], ['ember_hound', 8, 0.6, 2.2]] },
  { label: 'Uskup Tulang', groups: [['bone_archon', 4, 1.6], ['bone_shield', 10, 0.7, 2.6], ['choir_acolyte', 4, 1, 4]] },
  { label: 'Paduan Suara Besi', groups: [['null_priest', 6, 1.1], ['revenant_knight', 6, 1.1, 2.2], ['choir_acolyte', 6, 0.9, 4.4]] },
  { label: 'Koor Besi', groups: [['iron_choir', 1, 1, 1], ['bone_archon', 2, 1.8, 4.2], ['revenant_knight', 4, 1.2, 6], ['choir_acolyte', 4, 0.9, 8]] },
];

// Past wave 24 (or immediately, once the campaign is done) the endless mode
// builds waves from the whole roster with a deterministic composition.
function endlessWaveDef(wave) {
  const pool = WAVE_DEFENSE_ENEMY_TYPES.filter((enemy) => !enemy.boss);
  const groups = [];
  const base = 8 + Math.floor(wave / 3);
  for (let i = 0; i < 3; i += 1) {
    const type = pool[(wave * 3 + i * 7) % pool.length];
    groups.push([type.id, Math.max(3, Math.round(base / (i + 1))), 0.42 + i * 0.09, i * 1.5]);
  }
  if (wave % 5 === 0) {
    groups.unshift([WAVE_DEFENSE_BOSSES[(wave / 5) % WAVE_DEFENSE_BOSSES.length].id, 1, 1, 0.6]);
  }
  return { label: `Tanpa Akhir ${wave}`, groups };
}

// Infinitower: a spiral level with no victory state. Every ten waves is a new
// "tingkat" (tier) that unlocks heavier bodies and scales HP, bounty and speed.
export function infinitowerTierFor(wave) {
  return 1 + Math.floor(Math.max(0, asNumber(wave, 1) - 1) / WAVE_DEFENSE_INFINITOWER_TIER_WAVES);
}

function infinitowerWaveDef(wave) {
  const tier = infinitowerTierFor(wave);
  const pool = WAVE_DEFENSE_ENEMY_TYPES.filter((enemy) => !enemy.boss && (enemy.unlockTier || 1) <= tier);
  const groups = [];
  const base = 9 + tier * 2 + Math.floor(wave / 2);
  for (let i = 0; i < 3; i += 1) {
    const type = pool[(wave * 5 + i * 3) % pool.length];
    groups.push([type.id, Math.max(3, Math.round(base / (i + 1))), Math.max(0.3, 0.46 - tier * 0.02), i * 1.4]);
  }
  if (tier >= 3) {
    const elite = pool[(wave * 7 + 1) % pool.length];
    groups.push([elite.id, 1 + Math.floor(tier / 3), 1.1, 2.2]);
  }
  if (wave % 5 === 0) {
    groups.unshift([WAVE_DEFENSE_BOSSES[(wave / 5) % WAVE_DEFENSE_BOSSES.length].id, 1, 1, 0.6]);
  }
  return { label: `Infinitower ${wave} · Tingkat ${tier}`, groups };
}

function waveDefFor(match) {
  if (match.mode === 'infinitower') return infinitowerWaveDef(match.wave);
  return WAVE_DEFENSE_WAVES[match.wave - 1] || (match.endless ? endlessWaveDef(match.wave) : null);
}

function buildWaveQueue(match) {
  if (typeof match.waveBuilder === 'function') {
    return match.waveBuilder(match.wave, match);
  }
  if (match.useDefenseRoster) {
    return buildDefenseWaveQueue(match.wave, {
      difficulty: match.difficulty,
      mutators: match.mutators,
    });
  }
  const def = waveDefFor(match);
  const queue = [];
  if (!def) return queue;
  for (const [type, count, gap, delay = 0] of def.groups) {
    for (let i = 0; i < count; i += 1) queue.push({ type, at: delay + i * gap });
  }
  queue.sort((a, b) => a.at - b.at || a.type.localeCompare(b.type));
  return queue;
}

function emitMatchHook(match, hookName, ...args) {
  const fn = match?.hooks?.[hookName];
  if (typeof fn === 'function') {
    return fn(...args);
  }
  return undefined;
}

function bossPayload(boss, match) {
  if (!boss) return null;
  const def = resolveEnemyDef(boss.type);
  return {
    id: boss.id,
    kind: boss.type,
    bossId: boss.type,
    name: boss.name,
    epithet: def?.epithet || def?.title || '',
    hp: Math.max(0, boss.hp),
    maxHp: boss.maxHp,
    barrier: boss.barrier || 0,
    maxBarrier: boss.maxBarrier || 0,
    phase: boss.phase || 1,
    maxPhases: boss.maxPhases || 2,
    difficulty: match?.difficulty || 'knight',
    enraged: (boss.enrageTimer || 0) > 0,
    traveled: boss.traveled || 0,
    pathLength: match?.map?.pathLength || 1,
    tags: def?.tags || ['Boss'],
  };
}

// ── Match lifecycle ────────────────────────────────────────────────────────
export function createWaveDefense({
  mapId = 'ashen_keep',
  difficulty = 'knight',
  seed = 1,
  endless = false,
  infinitower = false,
  particleScale = 1,
  mutators = [],
  useDefenseRoster = false,
  useDifficultyMatrix = false,
  hooks = null,
  sandbox = null,
  waveBuilder = null,
} = {}) {
  const mode = infinitower ? 'infinitower' : (endless ? 'endless' : 'campaign');
  const map = mode === 'infinitower'
    ? WAVE_DEFENSE_MAP_BY_ID.eternal_spiral
    : (WAVE_DEFENSE_MAP_BY_ID[mapId] || WAVE_DEFENSE_MAPS[0]);

  const rawDiffId = String(difficulty || 'knight').toLowerCase();
  const normalizedMutators = normalizeMutators(mutators);
  const usesMatrix = Boolean(
    useDifficultyMatrix
    || (DEFENSE_DIFFICULTY_BY_ID[rawDiffId] && !isLegacyDifficultyId(rawDiffId))
    || normalizedMutators.length > 0,
  );
  const scaling = computeDefenseScaling(rawDiffId, { wave: 1, mutators: normalizedMutators, mode });
  const legacyDiff = WAVE_DEFENSE_DIFFICULTY_BY_ID[rawDiffId]
    || WAVE_DEFENSE_DIFFICULTY_BY_ID[scaling.legacyId]
    || WAVE_DEFENSE_DIFFICULTY_BY_ID.knight;

  const maxHp = Math.round(usesMatrix ? scaling.castleHp : legacyDiff.castle);
  const startGold = usesMatrix ? scaling.startingAsh : legacyDiff.gold;
  const startLives = usesMatrix ? scaling.lives : maxHp;
  const clampedParticleScale = clamp(asNumber(particleScale, 1), 0.25, 4);

  return {
    version: WAVE_DEFENSE_VERSION,
    mapId: map.id,
    map,
    difficulty: usesMatrix ? scaling.difficultyId : legacyDiff.id,
    mutators: normalizedMutators,
    usesDifficultyMatrix: usesMatrix,
    difficultyScaling: scaling,
    useDefenseRoster: Boolean(useDefenseRoster || usesMatrix),
    waveBuilder: typeof waveBuilder === 'function' ? waveBuilder : null,
    hooks: hooks ? { ...hooks } : {},
    sandbox: sandbox ? { ...sandbox } : null,
    rng: makeRng(seed),
    nextId: 1,
    time: 0,
    speed: 1,
    particleScale: clampedParticleScale,
    maxParticles: Math.round(WAVE_DEFENSE_MAX_PARTICLES_BASE * clampedParticleScale),
    ambientTimer: 0,
    wave: 0,
    mode,
    endless: mode !== 'campaign',
    infinitower: mode === 'infinitower',
    tier: 1,
    storyTier: 1,
    story: spiralStoryForTier(1),
    storyLog: [],
    totalWaves: mode === 'campaign' ? WAVE_DEFENSE_TOTAL_WAVES : WAVE_DEFENSE_ENDLESS_WAVES,
    auraTimer: 0,
    phase: 'prep',
    prepTimer: 12,
    waveTime: 0,
    spawnCursor: 0,
    spawnQueue: [],
    splitQueue: [],
    castle: { x: map.castle.x, y: map.castle.y, hp: maxHp, maxHp, flash: 0 },
    lives: startLives,
    maxLives: startLives,
    gold: startGold,
    score: 0,
    enemies: [],
    towers: [],
    summons: [],
    projectiles: [],
    effects: [],
    particles: [],
    slots: map.slots.map((slot, index) => ({ index, x: slot.x, y: slot.y, towerId: null })),
    selectedSlot: -1,
    buildTowerId: useDefenseRoster || usesMatrix ? DEFENSE_TOWERS[0].id : 'ballista',
    stats: { kills: 0, leaks: 0, towersBuilt: 0, goldEarned: 0, damage: 0, spawned: 0, bossesDown: 0 },
    telemetry: { totalDamage: 0, kills: 0, overkillDamage: 0, byTower: {} },
    _sellBonus: 0,
    result: null,
    endedAt: 0,
    texts: [],
  };
}

export function setWaveDefenseHooks(match, hooks = {}) {
  if (!match) return null;
  match.hooks = { ...(match.hooks || {}), ...(hooks || {}) };
  return match.hooks;
}

export function setWaveDefenseSandbox(match, sandbox = {}) {
  if (!match) return null;
  match.sandbox = { ...(match.sandbox || {}), ...(sandbox || {}) };
  if (match.sandbox.infiniteAsh && match.gold < 999999) match.gold = 999999;
  return match.sandbox;
}

function pushText(match, text, color = '#f0d7a4') {
  match.texts.push({ text, color, at: match.time });
  if (match.texts.length > 6) match.texts.shift();
}

function updateScore(match) {
  const mult = match.usesDifficultyMatrix ? (match.difficultyScaling?.scoreMultiplier || 1) : 1;
  match.score = Math.round((match.stats.kills * 10 + match.wave * 120 + match.castle.hp * 4 + match.stats.bossesDown * 250) * mult);
}

function spawnEnemy(match, typeId, traveled = 0, { summoned = false, lane = 'main', elite = false } = {}) {
  const def = resolveEnemyDef(typeId);
  if (!def || match.enemies.length >= WAVE_DEFENSE_MAX_ENEMIES) return null;
  const tier = match.mode === 'infinitower' ? infinitowerTierFor(match.wave) : 1;
  const tierScale = 1 + (tier - 1) * 0.16;

  let hpMult = 1;
  let speedMult = 1;
  let armorOffset = 0;
  let bountyMult = 1;
  let mobRegenPct = 0;
  let bossPhases = 2;

  if (match.usesDifficultyMatrix) {
    const scaling = computeDefenseScaling(match.difficulty, {
      wave: Math.max(1, match.wave),
      mutators: match.mutators,
      towersBuilt: match.towers.length,
      mode: match.mode,
    });
    match.difficultyScaling = scaling;
    hpMult = scaling.hpScale * (def.boss ? 1 : 1 + Math.max(0, match.wave - 1) * 0.04);
    speedMult = scaling.speedScale;
    armorOffset = scaling.armorOffset;
    bountyMult = def.boss ? (scaling.bountyScale * (scaling.bossBountyScale || 1)) : scaling.bountyScale;
    mobRegenPct = scaling.mobRegenPctPer2s || 0;
    bossPhases = scaling.bossPhases || 2;
  } else {
    const diff = WAVE_DEFENSE_DIFFICULTY_BY_ID[match.difficulty] || WAVE_DEFENSE_DIFFICULTY_BY_ID.knight;
    const waveScale = 1 + Math.max(0, match.wave - 1) * (def.boss ? 0.035 : 0.085);
    hpMult = waveScale * diff.hp * tierScale;
    speedMult = diff.speed * (1 + Math.min(0.2, match.wave * 0.004) + Math.min(0.12, (tier - 1) * 0.02));
  }

  const hp = Math.max(1, Math.round(def.hp * hpMult * (elite ? 1.5 : 1)));
  const baseBarrier = Math.round((def.barrier || 0) * (match.usesDifficultyMatrix ? Math.max(1, hpMult * 0.7) : 1));
  const armor = clamp((def.armor || 0) + armorOffset, 0, 0.85);
  const bounty = Math.max(1, Math.round((def.bounty + Math.floor(match.wave / 6) + (tier - 1) * 2) * bountyMult));

  const enemy = {
    id: match.nextId++,
    type: def.id,
    name: def.name,
    glyph: def.glyph,
    boss: !!def.boss,
    twinBoss: !!def.twinBoss,
    lane,
    elite: !!elite,
    x: match.map.path[0].x,
    y: match.map.path[0].y,
    radius: def.radius,
    color: def.color,
    hp,
    maxHp: hp,
    barrier: baseBarrier,
    maxBarrier: baseBarrier,
    barrierRegen: def.barrierRegen || 0,
    barrierDelay: 0,
    speed: def.speed * speedMult,
    bounty,
    damage: def.damage + Math.floor(match.wave / 5) + (tier - 1),
    armor,
    flatPhysDr: def.flatPhysDr || 0,
    armorAura: def.armorAura || 0,
    armorBonus: 0,
    ward: def.ward || 0,
    magicResist: def.magicResist || 0,
    revive: def.revive || null,
    revived: false,
    enrage: def.enrage || 0,
    markTimer: 0,
    tithe: 0,
    titheTimer: 0,
    burnDps: 0,
    markBonus: 0.2,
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
    stunImmune: !!def.stunImmune,
    stunImmuneAura: def.stunImmuneAura || 0,
    stunImmuneBonus: false,
    stealth: !!def.stealth,
    revealedTimer: 0,
    aerial: !!def.aerial,
    ignoresGroundBlockers: !!def.ignoresGroundBlockers,
    shred: 0,
    shredTimer: 0,
    regen: (def.regen || 0) + (mobRegenPct > 0 ? Math.max(1, Math.round(hp * mobRegenPct)) : 0),
    regenTimer: 2,
    disabler: def.disabler
      ? { radius: def.disabler.radius, cooldown: def.disabler.cooldown, duration: def.disabler.duration, timer: def.disabler.cooldown * 0.6 }
      : null,
    fieldSlow: 0,
    blink: def.blink || null,
    blinkTimer: def.blink ? def.blink.interval * 0.6 : 0,
    halfHpBlink: def.halfHpBlink || 0,
    halfHpBlinked: false,
    phaseAnchoredTimer: 0,
    deathBlind: def.deathBlind || null,
    toll: def.toll || 0,
    summon: def.summon || null,
    summonTimer: def.summon ? def.summon.cooldown : 0,
    bossAbility: def.bossAbility ? { ...def.bossAbility } : null,
    bossAbilityTimer: def.bossAbility?.interval || def.bossAbility?.enrageInterval || 10,
    phase: 1,
    maxPhases: def.boss ? bossPhases : 1,
    _shedStage: 0,
    enrageTimer: 0,
    hitFlash: 0,
    summoned: !!summoned,
    pathIndex: 1,
    traveled,
    dead: false,
    leaked: false,
    angle: 0,
  };
  placeEnemyAt(match, enemy, traveled);
  match.enemies.push(enemy);
  match.stats.spawned += 1;
  if (def.boss) {
    pushText(match, `${def.name} memasuki medan!`, def.color);
    emitMatchHook(match, 'onBossAppear', bossPayload(enemy, match));
  }
  return enemy;
}

function placeEnemyAt(match, enemy, traveled) {
  let remaining = Math.max(0, traveled);
  for (let i = 1; i < match.map.path.length; i += 1) {
    const a = match.map.path[i - 1];
    const b = match.map.path[i];
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    if (remaining <= dist) {
      const t = dist ? remaining / dist : 1;
      const flankOffset = enemy.lane === 'flank' ? 10 : enemy.lane === 'twin' ? -10 : 0;
      const nx = dist ? -(b.y - a.y) / dist : 0;
      const ny = dist ? (b.x - a.x) / dist : 0;
      enemy.x = a.x + (b.x - a.x) * t + nx * flankOffset;
      enemy.y = a.y + (b.y - a.y) * t + ny * flankOffset;
      enemy.pathIndex = i;
      enemy.angle = Math.atan2(b.y - a.y, b.x - a.x);
      return;
    }
    remaining -= dist;
  }
  const last = match.map.path[match.map.path.length - 1];
  enemy.x = last.x;
  enemy.y = last.y;
  enemy.pathIndex = match.map.path.length;
}

export function waveDefenseNextWave(match) {
  if (!match || match.phase !== 'prep' || match.wave >= match.totalWaves) return false;
  const bonus = Math.max(0, Math.round(match.prepTimer * 2));
  if (bonus > 0) {
    match.gold += bonus;
    match.stats.goldEarned += bonus;
  }
  match.wave += 1;
  match.phase = 'wave';
  match.waveTime = 0;
  match.spawnCursor = 0;
  match.spawnQueue = buildWaveQueue(match);
  match.prepTimer = 0;
  if (match.usesDifficultyMatrix) {
    match.difficultyScaling = computeDefenseScaling(match.difficulty, {
      wave: match.wave,
      mutators: match.mutators,
      towersBuilt: match.towers.length,
      mode: match.mode,
    });
  }
  if (match.mode === 'infinitower') {
    match.tier = infinitowerTierFor(match.wave);
    const chapter = spiralStoryForTier(match.tier);
    if (chapter.tier !== match.storyTier) {
      match.storyTier = chapter.tier;
      match.story = chapter;
      match.storyLog.push(chapter.tier);
      pushText(match, `TINGKAT ${chapter.tier} — ${chapter.title}`, '#c8b4ff');
    }
  }
  const def = waveDefFor(match);
  const prefix = match.mode === 'infinitower' ? `INFINITOWER ${match.wave}` : match.endless ? 'TANPA AKHIR' : 'GELOMBANG';
  pushText(match, `${prefix} ${match.wave} — ${def?.label || '?'}`, '#ffd78d');
  emitMatchHook(match, 'onWaveStart', { wave: match.wave, queueLength: match.spawnQueue.length });
  return true;
}

function towerBuildCost(match, def) {
  if (!def) return 0;
  if (match?.sandbox?.freeUpgrades || match?.sandbox?.infiniteAsh) return 0;
  if (match?.usesDifficultyMatrix) {
    return scaleTowerCost(def.cost, match.difficulty, {
      wave: Math.max(1, match.wave),
      mutators: match.mutators,
      towersBuilt: match.towers.length,
      mode: match.mode,
    });
  }
  return def.cost;
}

export function waveDefenseBuild(match, slotIndex, towerId = match?.buildTowerId) {
  if (!match || match.phase === 'ended') return null;
  const slot = match.slots[Number(slotIndex)];
  const def = resolveTowerDef(towerId);
  if (!slot || !def || slot.towerId !== null) return null;
  const cost = towerBuildCost(match, def);
  if (match.gold < cost && !match.sandbox?.infiniteAsh) return null;
  const tower = {
    id: match.nextId++,
    towerId: def.id,
    slot: slot.index,
    x: slot.x,
    y: slot.y,
    level: 1,
    branch: null,
    cooldown: match.sandbox?.zeroCooldowns ? 0 : 0.15,
    disabled: 0,
    invested: cost,
    shots: 0,
    recoil: 0,
    muzzleFlash: 0,
    rampStacks: 0,
    solarStacks: 0,
    lastTargetId: null,
    angle: -Math.PI / 2,
    totalDamage: 0,
    kills: 0,
  };
  slot.towerId = tower.id;
  match.towers.push(tower);
  if (!match.sandbox?.infiniteAsh) match.gold -= cost;
  match.stats.towersBuilt += 1;
  match.selectedSlot = slot.index;
  pushText(match, `${def.name} dibangun di pos ${slot.index + 1}.`, def.color);
  updateScore(match);
  return tower;
}

function selectedTower(match) {
  const slot = match?.slots[match.selectedSlot];
  if (!slot || slot.towerId === null) return null;
  return match.towers.find((tower) => tower.id === slot.towerId) || null;
}

export function waveDefenseUpgradeCost(tower, match = null) {
  const def = resolveTowerDef(tower?.towerId);
  if (!def || !tower || tower.level >= WAVE_DEFENSE_MAX_TOWER_LEVEL) return 0;
  if (match?.sandbox?.freeUpgrades) return 0;
  const costScale = match?.usesDifficultyMatrix
    ? computeDefenseScaling(match.difficulty, { wave: Math.max(1, match.wave), mutators: match.mutators, towersBuilt: match.towers.length }).towerCostScale
    : 1;
  if (DEFENSE_TOWER_BY_ID[def.id] && !WAVE_DEFENSE_TOWER_BY_ID[def.id]) {
    return computeDefenseUpgradeCost(tower, def, costScale);
  }
  return Math.round(def.cost * (tower.level === 1 ? 0.9 : 1.35) * costScale);
}

export function waveDefenseSellValue(tower, match = null) {
  if (!tower) return 0;
  if (match?.usesDifficultyMatrix) {
    const rate = clamp((match.difficultyScaling?.sellRefundRate ?? 0.75) + (match._sellBonus || 0), 0.35, 0.95);
    return Math.floor((tower.invested || 0) * rate);
  }
  return Math.floor((tower.invested || 0) * (0.62 + (match?._sellBonus || 0)));
}

export function waveDefenseUpgrade(match, branch = null) {
  const tower = selectedTower(match);
  if (!tower || tower.level >= WAVE_DEFENSE_MAX_TOWER_LEVEL) return null;
  const cost = waveDefenseUpgradeCost(tower, match);
  if (match.gold < cost && !match.sandbox?.infiniteAsh) return null;
  if (!match.sandbox?.infiniteAsh) match.gold -= cost;
  tower.invested += cost;
  tower.level += 1;
  if (tower.level >= 3 && (branch === 'A' || branch === 'B')) {
    tower.branch = branch;
  } else if (tower.level >= 3 && !tower.branch && DEFENSE_TOWER_BY_ID[tower.towerId]) {
    tower.branch = 'A';
  }
  const branchName = tower.branch ? DEFENSE_TOWER_BY_ID[tower.towerId]?.branches?.[tower.branch]?.name : null;
  pushText(match, branchName ? `Menara naik ke Tier 3: ${branchName}.` : `Menara naik ke level ${tower.level}.`, '#f2cf86');
  updateScore(match);
  return tower;
}

export function waveDefenseUpgradeBranch(match, branch = 'A') {
  return waveDefenseUpgrade(match, branch === 'B' ? 'B' : 'A');
}

export function waveDefenseSell(match) {
  const tower = selectedTower(match);
  if (!tower) return 0;
  const refund = waveDefenseSellValue(tower, match);
  match.gold += refund;
  const slot = match.slots[tower.slot];
  if (slot) slot.towerId = null;
  match.towers = match.towers.filter((entry) => entry.id !== tower.id);
  match.selectedSlot = -1;
  pushText(match, `Menara dijual: +${refund} emas.`, '#cfcfb4');
  updateScore(match);
  return refund;
}

export function waveDefenseSelect(match, slotIndex) {
  const slot = match?.slots[Number(slotIndex)];
  if (!slot) return false;
  match.selectedSlot = slot.index;
  return true;
}

export function waveDefenseSelectTower(match, towerId) {
  if (!match || !resolveTowerDef(towerId)) return false;
  match.buildTowerId = towerId;
  return true;
}

export function waveDefenseSetSpeed(match, speed) {
  if (!match) return false;
  const maxSpeed = match.sandbox ? 4 : 3;
  match.speed = clamp(asNumber(speed, 1), match.sandbox ? 0 : 1, maxSpeed);
  return true;
}

export function waveDefenseSetParticleScale(match, scale) {
  if (!match) return false;
  const next = clamp(asNumber(scale, 1), 0.25, 4);
  match.particleScale = next;
  match.maxParticles = Math.round(WAVE_DEFENSE_MAX_PARTICLES_BASE * next);
  if (Array.isArray(match.particles) && match.particles.length > match.maxParticles) {
    match.particles.length = match.maxParticles;
  }
  return true;
}

// ── Sandbox bridge helpers (Slice 3) ───────────────────────────────────────
export function waveDefenseSpawnNow(match, typeId, count = 1, { traveled = 0, elite = false, lane = 'main' } = {}) {
  if (!match) return [];
  const spawned = [];
  const n = Math.max(1, Math.min(100, Math.floor(asNumber(count, 1))));
  for (let i = 0; i < n; i += 1) {
    const e = spawnEnemy(match, typeId, Math.max(0, traveled - i * 10), { elite, lane });
    if (e) spawned.push(e);
  }
  return spawned;
}

export function waveDefenseClearEnemies(match) {
  if (!match) return 0;
  const count = match.enemies.length;
  match.enemies.length = 0;
  match.splitQueue.length = 0;
  match.projectiles.length = 0;
  return count;
}

export function waveDefenseJumpToWave(match, waveNumber) {
  if (!match) return false;
  const target = clamp(Math.floor(asNumber(waveNumber, 1)), 1, match.totalWaves);
  match.enemies.length = 0;
  match.splitQueue.length = 0;
  match.projectiles.length = 0;
  match.wave = target - 1;
  match.phase = 'prep';
  match.prepTimer = 0;
  return waveDefenseNextWave(match);
}

export function waveDefenseRelocateTower(match, fromSlot, toSlot) {
  if (!match) return null;
  const src = match.slots[Number(fromSlot)];
  const dst = match.slots[Number(toSlot)];
  if (!src || !dst || src.towerId === null || dst.towerId !== null) return null;
  const tower = match.towers.find((t) => t.id === src.towerId);
  if (!tower) return null;
  src.towerId = null;
  dst.towerId = tower.id;
  tower.slot = dst.index;
  tower.x = dst.x;
  tower.y = dst.y;
  match.selectedSlot = dst.index;
  return tower;
}

export function waveDefenseWipeTowers(match) {
  if (!match) return 0;
  const count = match.towers.length;
  match.towers.length = 0;
  match.summons.length = 0;
  for (const slot of match.slots) slot.towerId = null;
  match.selectedSlot = -1;
  return count;
}

export function waveDefenseSetTowerBranch(match, slotIndex, level = 3, branch = 'A') {
  if (!match) return null;
  const slot = match.slots[Number(slotIndex)];
  if (!slot || slot.towerId === null) return null;
  const tower = match.towers.find((t) => t.id === slot.towerId);
  if (!tower) return null;
  tower.level = clamp(Math.floor(level), 1, WAVE_DEFENSE_MAX_TOWER_LEVEL);
  tower.branch = tower.level >= 3 ? (branch === 'B' ? 'B' : 'A') : null;
  return tower;
}

function towerStats(tower, match = null) {
  const legacy = WAVE_DEFENSE_TOWER_BY_ID[tower.towerId];
  if (legacy) {
    const level = tower.level - 1;
    const dmgScale = match?.usesDifficultyMatrix ? (match.difficultyScaling?.towerDamageScale || 1) : 1;
    return {
      ...legacy,
      damage: legacy.damage * Math.pow(1.48, level) * (1 + (tower.buffDamage || 0)) * dmgScale,
      rate: legacy.rate * Math.pow(1.1, level) * (1 + (tower.buffRate || 0)),
      range: legacy.range * (1 + level * 0.055) * (1 + (tower.buffRange || 0)),
      splash: legacy.splash ? legacy.splash * (1 + level * 0.08) : 0,
    };
  }
  const def = DEFENSE_TOWER_BY_ID[tower.towerId];
  if (!def) return null;
  const stats = computeDefenseTowerStats(tower, def);
  if (match?.usesDifficultyMatrix && match.difficultyScaling?.towerDamageScale) {
    stats.damage *= match.difficultyScaling.towerDamageScale;
  }
  return stats;
}

// Banners & Bell of Vigil do not shoot; they buff every damage tower inside their radius.
// Recomputed each tick so selling or losing a support tower never leaves stale buffs.
export function waveDefenseRefreshAuras(match) {
  if (!match) return match;
  let sellBonus = 0;
  for (const tower of match.towers) {
    tower.buffDamage = 0;
    tower.buffRate = 0;
    tower.buffRange = 0;
    tower.silenceResist = 0;
    const stats = towerStats(tower);
    if (stats?.sellBonus) sellBonus += stats.sellBonus;
  }
  match._sellBonus = Math.min(0.25, sellBonus);

  for (const banner of match.towers) {
    if (banner.disabled > 0) continue;
    const stats = towerStats(banner);
    const aura = stats?.aura;
    const auraRange = stats?.auraRange || 0;
    if (!aura && !auraRange) continue;
    const radius = aura?.radius || stats.range || 140;
    const radius2 = radius * radius;
    const isLegacy = !!WAVE_DEFENSE_TOWER_BY_ID[banner.towerId];
    for (const tower of match.towers) {
      if (tower === banner) continue;
      const tDef = resolveTowerDef(tower.towerId);
      if (!tDef?.damage && !stats?.silenceResist) continue;
      const dx = tower.x - banner.x;
      const dy = tower.y - banner.y;
      if (dx * dx + dy * dy > radius2) continue;
      if (aura) {
        tower.buffDamage += isLegacy ? aura.damage * banner.level : aura.damage;
        tower.buffRate += isLegacy ? aura.rate * banner.level : aura.rate;
      }
      if (auraRange > 0) tower.buffRange = Math.max(tower.buffRange, auraRange);
      if (stats?.silenceResist) tower.silenceResist = Math.max(tower.silenceResist, stats.silenceResist);
    }
  }
  return match;
}

// Hourglass slow fields & Reveal Lantern true-sight fields.
export function waveDefenseRefreshFields(match) {
  if (!match) return match;
  let hasField = false;
  for (const enemy of match.enemies) {
    enemy.fieldSlow = 0;
    enemy.burnDps = 0;
  }
  for (const tower of match.towers) {
    if (tower.disabled > 0) continue;
    const stats = towerStats(tower);
    if (stats?.field || stats?.revealRadius > 0) {
      hasField = true;
      break;
    }
  }
  if (!hasField) return match;

  for (const tower of match.towers) {
    if (tower.disabled > 0) continue;
    const stats = towerStats(tower);
    const field = stats?.field;
    if (field) {
      const radius2 = field.radius * field.radius;
      const slow = field.slow ? Math.min(0.6, field.slow * tower.level) : 0;
      const burn = field.dps ? field.dps * tower.level : 0;
      for (const enemy of match.enemies) {
        if (enemy.dead) continue;
        const dx = enemy.x - tower.x;
        const dy = enemy.y - tower.y;
        if (dx * dx + dy * dy > radius2) continue;
        if (slow > 0) enemy.fieldSlow = Math.max(enemy.fieldSlow, slow);
        if (burn > 0) enemy.burnDps = Math.max(enemy.burnDps, burn);
      }
    }
    if (stats?.revealRadius > 0) {
      const r2 = stats.revealRadius * stats.revealRadius;
      for (const enemy of match.enemies) {
        if (enemy.dead || !enemy.stealth) continue;
        const dx = enemy.x - tower.x;
        const dy = enemy.y - tower.y;
        if (dx * dx + dy * dy <= r2) {
          enemy.revealedTimer = Math.max(enemy.revealedTimer || 0, 0.45);
        }
      }
    }
  }
  return match;
}

// The whole damage pipeline in one pure step: lantern mark bonus, flat physical DR,
// armour (magic ignores 75%, armorPen pierces up to armorPen fraction, forge shred strips flat),
// herald armour aura, and an enemy's own magic resistance.
export function waveDefenseIncomingDamage(amount, enemy, { magic = false, armorPen = 0 } = {}) {
  if (!enemy) return 0;
  const markBonus = enemy.markBonus || 0.2;
  let raw = Math.max(1, Number(amount) || 1) * (enemy.markTimer > 0 ? (1 + markBonus) : 1);
  if (!magic && enemy.flatPhysDr > 0) {
    const effectiveDr = enemy.flatPhysDr * (1 - clamp(armorPen, 0, 1));
    raw = Math.max(1, raw - effectiveDr);
  }
  const shred = enemy.shredTimer > 0 ? (enemy.shred || 0) : 0;
  const baseArmor = (enemy.armor || 0) * (1 - clamp(armorPen, 0, 1));
  const base = (magic ? baseArmor * 0.25 : baseArmor) - shred;
  const armor = Math.min(0.85, Math.max(0, base) + (enemy.armorBonus || 0) * (magic ? 0.5 : 1));
  const resist = magic ? Math.min(0.8, enemy.magicResist || 0) : 0;
  return Math.max(1, raw * (1 - armor) * (1 - resist));
}

export function waveDefenseTowerStats(tower, match = null) {
  return tower ? towerStats(tower, match) : null;
}

// Public wrapper so death-triggered mechanics (split, blind, bounty) can be
// exercised directly in tests without running a whole wave.
export function waveDefenseDamageEnemy(match, enemy, amount, options = {}) {
  return damageEnemy(match, enemy, amount, options);
}

function nearestTarget(match, tower, range) {
  let best = null;
  let bestRemain = Infinity;
  const range2 = range * range;
  for (const enemy of match.enemies) {
    if (enemy.dead) continue;
    if (enemy.stealth && !(enemy.revealedTimer > 0)) continue;
    const dx = enemy.x - tower.x;
    const dy = enemy.y - tower.y;
    if (dx * dx + dy * dy > range2) continue;
    const remain = match.map.pathLength - enemy.traveled;
    if (remain < bestRemain) {
      bestRemain = remain;
      best = enemy;
    }
  }
  return best;
}

function addEffect(match, x, y, radius, color, life = 0.32) {
  if (match.effects.length >= WAVE_DEFENSE_MAX_EFFECTS) match.effects.shift();
  match.effects.push({ x, y, radius, color, life, maxLife: life });
}

function addParticles(match, x, y, baseCount, color, { speed = 72, spread = TAU, angle = 0, size = 2.6, life = 0.48, glow = false } = {}) {
  const scale = clamp(asNumber(match?.particleScale, 1), 0.25, 4);
  const max = match?.maxParticles || Math.round(WAVE_DEFENSE_MAX_PARTICLES_BASE * scale);
  const count = Math.max(1, Math.round(baseCount * scale));
  if (!Array.isArray(match.particles)) match.particles = [];
  for (let i = 0; i < count; i += 1) {
    if (match.particles.length >= max) match.particles.shift();
    const rAngle = angle + (match.rng() - 0.5) * spread;
    const rSpeed = speed * (0.45 + match.rng() * 0.85);
    const pLife = life * (0.6 + match.rng() * 0.65);
    match.particles.push({
      x,
      y,
      vx: Math.cos(rAngle) * rSpeed,
      vy: Math.sin(rAngle) * rSpeed,
      size: size * (0.65 + match.rng() * 0.7),
      color,
      life: pLife,
      maxLife: pLife,
      glow,
    });
  }
}

function recordTelemetryHit(match, tower, effectiveDamage, overkill, killed) {
  if (!match?.telemetry) return;
  match.telemetry.totalDamage += effectiveDamage;
  match.telemetry.overkillDamage += overkill;
  if (killed) match.telemetry.kills += 1;
  if (tower) {
    tower.totalDamage = (tower.totalDamage || 0) + effectiveDamage;
    if (killed) tower.kills = (tower.kills || 0) + 1;
    let entry = match.telemetry.byTower[tower.id];
    if (!entry) {
      entry = { id: tower.id, towerId: tower.towerId, slot: tower.slot, totalDamage: 0, kills: 0, overkillDamage: 0 };
      match.telemetry.byTower[tower.id] = entry;
    }
    entry.totalDamage += effectiveDamage;
    entry.overkillDamage += overkill;
    if (killed) entry.kills += 1;
  }
}

function advanceBossPhaseIfNeeded(match, enemy) {
  if (!enemy?.boss || enemy.dead) return;
  const hpRatio = enemy.hp / Math.max(1, enemy.maxHp);
  const nextPhase = hpRatio <= 0.33 && enemy.maxPhases >= 3
    ? 3
    : hpRatio <= 0.66 && enemy.maxPhases >= 2
      ? 2
      : enemy.phase;

  while (enemy.phase < nextPhase) {
    enemy.phase += 1;
    const ability = enemy.bossAbility;
    if (ability?.type === 'shed_plates') {
      enemy.armor = Math.max(0, enemy.armor - (ability.armorDrop || 0.12));
      enemy.speed *= 1 + (ability.speedBoost || 0.18);
      const count = ability.spawnCount || 3;
      for (let i = 0; i < count; i += 1) {
        match.splitQueue.push({ type: ability.spawnType || 'cinder_mite', traveled: Math.max(0, enemy.traveled - 12 - i * 8) });
      }
      addEffect(match, enemy.x, enemy.y, 44, '#ff7a45', 0.45);
    }
    if (match.usesDifficultyMatrix && match.difficultyScaling?.bossSpawnsAdds) {
      for (let i = 0; i < 2; i += 1) {
        match.splitQueue.push({ type: match.useDefenseRoster ? 'cinder_mite' : 'ashen_ghoul', traveled: Math.max(0, enemy.traveled - 14 - i * 8) });
      }
    }
    if (match.usesDifficultyMatrix && match.difficultyScaling?.bossTowerDisrupt && match.towers.length > 0) {
      let nearest = null;
      let nearestDist = Infinity;
      for (const tower of match.towers) {
        const d = Math.hypot(tower.x - enemy.x, tower.y - enemy.y);
        if (d < nearestDist) { nearestDist = d; nearest = tower; }
      }
      if (nearest) {
        const dur = 2.2 * (1 - (nearest.silenceResist || 0));
        nearest.disabled = Math.max(nearest.disabled || 0, dur);
        addEffect(match, nearest.x, nearest.y, 26, '#c77dff', 0.4);
      }
    }
    pushText(match, `${enemy.name} memasuki Fase ${enemy.phase}!`, enemy.color);
    emitMatchHook(match, 'onBossPhase', bossPayload(enemy, match), enemy.phase);
  }
}

function damageEnemy(match, enemy, amount, { magic = false, armorPen = 0, source = null, tower = null, revealedBySplash = false, stunBonus = 1 } = {}) {
  if (!enemy || enemy.dead) return 0;
  let scaledAmount = amount;
  if (stunBonus > 1 && (enemy.stunTimer > 0 || enemy.armor >= 0.25)) {
    scaledAmount *= stunBonus;
  }
  const rawDealt = waveDefenseIncomingDamage(scaledAmount, enemy, { magic, armorPen });
  let dealt = rawDealt;
  let absorbed = 0;
  enemy.hitFlash = 0.14;
  if (revealedBySplash && enemy.stealth) {
    enemy.revealedTimer = Math.max(enemy.revealedTimer || 0, 1.5);
  }

  if (enemy.ward > 0) {
    const wardAbsorb = Math.min(enemy.ward, dealt);
    enemy.ward -= wardAbsorb;
    dealt -= wardAbsorb;
    absorbed += wardAbsorb;
  }

  if (enemy.barrier > 0 && dealt > 0) {
    const barrierAbsorb = Math.min(enemy.barrier, dealt);
    enemy.barrier -= barrierAbsorb;
    enemy.barrierDelay = 2.4;
    dealt -= barrierAbsorb;
    absorbed += barrierAbsorb;
  }

  const hpBefore = Math.max(0, enemy.hp);
  enemy.hp -= dealt;
  const effectiveHit = Math.min(hpBefore, dealt) + absorbed;
  const overkill = Math.max(0, dealt - hpBefore);
  match.stats.damage += dealt + absorbed;

  if (enemy.hp <= 0) {
    const def = resolveEnemyDef(enemy.type);
    // A Revenant (or the Iron Choir) gets one second wind before the kill counts.
    if (def?.revive && !enemy.revived) {
      enemy.revived = true;
      enemy.hp = Math.max(1, Math.round(enemy.maxHp * def.revive.hp));
      enemy.ward = 0;
      enemy.poisonTimer = 0;
      enemy.burnDps = 0;
      enemy.stunTimer = 0;
      enemy.markTimer = 0;
      addEffect(match, enemy.x, enemy.y, 34, def.color || enemy.color, 0.5);
      addParticles(match, enemy.x, enemy.y, 12, def.color || enemy.color, {
        speed: 92,
        size: 3,
        life: 0.62,
        glow: true,
      });
      pushText(match, `${enemy.name} bangkit kembali!`, '#d8c0ff');
      return dealt;
    }
    enemy.dead = true;
    recordTelemetryHit(match, tower, effectiveHit, overkill, true);
    const bounty = Math.round(enemy.bounty * (1 + (enemy.tithe || 0)));
    match.gold += bounty;
    match.stats.goldEarned += bounty;
    match.stats.kills += 1;

    // Soul Forge bonus Ash on kills inside refinery aura
    for (const t of match.towers) {
      if (t.disabled > 0) continue;
      const tStats = towerStats(t, match);
      if (tStats?.econ?.killBonusAsh > 0) {
        const r = tStats.econ.auraRadius || tStats.range || 132;
        if (Math.hypot(t.x - enemy.x, t.y - enemy.y) <= r) {
          match.gold += tStats.econ.killBonusAsh;
          match.stats.goldEarned += tStats.econ.killBonusAsh;
        }
      }
    }
    if (def?.split && !enemy.summoned) {
      const minSplit = def.splitCount || 2;
      const maxSplit = def.splitMaxCount || minSplit;
      const count = maxSplit > minSplit
        ? minSplit + Math.floor((match.rng ? match.rng() : 0.5) * (maxSplit - minSplit + 1))
        : minSplit;
      for (let i = 0; i < count; i += 1) {
        match.splitQueue.push({ type: def.split, traveled: Math.max(0, enemy.traveled - 6 - i * 4) });
      }
    }
    if (enemy.deathBlind) {
      for (const t of match.towers) {
        if (Math.hypot(t.x - enemy.x, t.y - enemy.y) > enemy.deathBlind.radius) continue;
        const dur = enemy.deathBlind.duration * (1 - (t.silenceResist || 0));
        t.disabled = Math.max(t.disabled || 0, dur);
      }
      addEffect(match, enemy.x, enemy.y, enemy.deathBlind.radius, '#ffe19a', 0.4);
    }
    if (enemy.boss) {
      match.stats.bossesDown += 1;
      const killBounty = Math.round(enemy.bounty * (1 + (enemy.tithe || 0)));
      pushText(match, `${enemy.name} gugur! +${killBounty} emas`, '#ffd166');
      emitMatchHook(match, 'onBossDefeat', bossPayload(enemy, match));
    }
    addEffect(match, enemy.x, enemy.y, enemy.boss ? 55 : 20, enemy.color, 0.45);
    addParticles(match, enemy.x, enemy.y, enemy.boss ? 28 : 9, enemy.color, {
      speed: enemy.boss ? 128 : 68,
      size: enemy.boss ? 4 : 2.6,
      life: enemy.boss ? 0.75 : 0.45,
      glow: true,
    });
    if (source?.healCastle) healCastle(match, source.healCastle);
  } else {
    recordTelemetryHit(match, tower, effectiveHit, 0, false);
    if (enemy.halfHpBlink > 0 && !enemy.halfHpBlinked && enemy.hp <= enemy.maxHp * 0.5 && !(enemy.phaseAnchoredTimer > 0)) {
      enemy.halfHpBlinked = true;
      enemy.traveled += enemy.halfHpBlink;
      placeEnemyAt(match, enemy, enemy.traveled);
      addEffect(match, enemy.x, enemy.y, 18, '#c08cff', 0.3);
    }
    if (enemy.boss) advanceBossPhaseIfNeeded(match, enemy);
  }
  return rawDealt;
}

function healCastle(match, amount) {
  match.castle.hp = Math.min(match.castle.maxHp, match.castle.hp + amount);
}

// Fixed-size trail buffer helper to avoid per-frame array allocations.
const PROJECTILE_TRAIL_MAX = 5;
function pushProjectileTrail(p) {
  if (!p.trail) p.trail = [];
  if (p.trail.length < PROJECTILE_TRAIL_MAX) {
    p.trail.push({ x: p.x, y: p.y });
  } else {
    const recycled = p.trail.shift();
    recycled.x = p.x;
    recycled.y = p.y;
    p.trail.push(recycled);
  }
}

function fireTower(match, tower, target, stats) {
  tower.angle = Math.atan2(target.y - tower.y, target.x - tower.x);
  tower.shots += 1;
  tower.recoil = 1;
  tower.muzzleFlash = 0.09;

  if (tower.lastTargetId === target.id) {
    if (stats.rampMax > 0) {
      tower.rampStacks = Math.min(stats.rampMax, (tower.rampStacks || 0) + (stats.rampPerShot || 0.08));
    }
    if (stats.solarRampMax > 0) {
      tower.solarStacks = Math.min(stats.solarRampMax, (tower.solarStacks || 0) + 0.2);
    }
  } else {
    tower.lastTargetId = target.id;
    tower.rampStacks = 0;
    tower.solarStacks = 0;
  }

  let damage = stats.damage * (1 + (tower.solarStacks || 0));
  if (stats.shape === 'sniper' && tower.shots % 4 === 0) damage *= 2.25;
  if (stats.heavyBonus > 1 && (target.boss || target.armor >= 0.22)) damage *= stats.heavyBonus;
  if (stats.execute && target.hp / target.maxHp <= stats.execute) damage *= stats.executeBonus || 2;
  if (stats.healCastle) healCastle(match, stats.healCastle);

  // Point-blank ground AoE (Quake Hammer) slams immediately without projectile travel
  if (stats.pbaoe) {
    for (const enemy of match.enemies) {
      if (enemy.dead || enemy.aerial) continue;
      if (Math.hypot(enemy.x - tower.x, enemy.y - tower.y) <= (stats.splash || stats.range)) {
        damageEnemy(match, enemy, damage, { magic: stats.magic, armorPen: stats.armorPen || 0, tower, revealedBySplash: true, stunBonus: stats.stunBonus || 1 });
        applyStatus(match, enemy, stats);
      }
    }
    addEffect(match, tower.x, tower.y, stats.splash || stats.range, stats.color, 0.34);
    return;
  }

  addParticles(match, tower.x + Math.cos(tower.angle) * 14, tower.y - 6 + Math.sin(tower.angle) * 14, 3, stats.color, {
    speed: 62,
    spread: 0.7,
    angle: tower.angle,
    size: 2.2,
    life: 0.24,
    glow: true,
  });
  // Twin ballistas (multiShot) fire at distinct in-range targets; spread multishot looses parallel bolts.
  const distinctShots = Math.max(1, Math.floor(stats.multiShot || 1));
  const targets = [target];
  if (distinctShots > 1) {
    for (const other of match.enemies) {
      if (targets.length >= distinctShots) break;
      if (other.dead || targets.includes(other)) continue;
      if (Math.hypot(other.x - tower.x, other.y - tower.y) > stats.range) continue;
      targets.push(other);
    }
  }
  const spreadShots = Math.max(1, Math.floor(stats.multishot || 1));
  for (const shotTarget of targets) {
    let shotDmg = damage;
    if (distinctShots > 1 && stats.execute && shotTarget.hp / shotTarget.maxHp <= stats.execute) {
      shotDmg = stats.damage * (stats.executeBonus || 2);
    }
    for (let s = 0; s < spreadShots; s += 1) {
      const spreadOffset = spreadShots > 1 ? (s - (spreadShots - 1) / 2) * 8 : 0;
      const payload = {
        x: tower.x + Math.cos(tower.angle + Math.PI / 2) * spreadOffset,
        y: tower.y - 9 + Math.sin(tower.angle + Math.PI / 2) * spreadOffset,
        lastX: tower.x,
        lastY: tower.y - 9,
        trail: [{ x: tower.x, y: tower.y - 9 }],
        target: shotTarget,
        tower,
        speed: stats.projectileSpeed || 500,
        damage: shotDmg,
        splash: stats.splash || 0,
        magic: !!stats.magic,
        armorPen: stats.armorPen || 0,
        slow: stats.slow || 1,
        slowTime: stats.slowTime || 0,
        poison: stats.poison || 0,
        poisonTime: stats.poisonTime || 0,
        mark: stats.mark || 0,
        markBonus: stats.markBonus || 0.2,
        stun: stats.stun || 0,
        shred: stats.shred || 0,
        shredTime: stats.shredTime || 0,
        chain: stats.chain || 0,
        pierce: stats.pierce || 0,
        tithe: stats.tithe || 0,
        pullBack: stats.pullBack || 0,
        anchorLock: stats.anchorLock || 0,
        stunBonus: stats.stunBonus || 1,
        color: stats.color,
        element: stats.element || 'kinetic',
        shape: stats.shape,
        life: 2.6,
      };
      if (match.projectiles.length >= WAVE_DEFENSE_MAX_PROJECTILES) {
        impactProjectile(match, { ...payload, x: shotTarget.x, y: shotTarget.y });
      } else {
        match.projectiles.push(payload);
      }
    }
  }
}

function impactProjectile(match, projectile) {
  const { target, tower } = projectile;
  if (projectile.splash > 0) {
    for (const enemy of match.enemies) {
      if (enemy.dead) continue;
      if (Math.hypot(enemy.x - projectile.x, enemy.y - projectile.y) <= projectile.splash) {
        damageEnemy(match, enemy, projectile.damage, {
          magic: projectile.magic,
          armorPen: projectile.armorPen || 0,
          tower,
          revealedBySplash: true,
          stunBonus: projectile.stunBonus || 1,
        });
        applyStatus(match, enemy, projectile);
      }
    }
    addEffect(match, projectile.x, projectile.y, projectile.splash, projectile.color, 0.34);
    addParticles(match, projectile.x, projectile.y, 11, projectile.color, {
      speed: 96,
      size: 3.1,
      life: 0.46,
      glow: true,
    });
  } else if (target && !target.dead) {
    damageEnemy(match, target, projectile.damage, {
      magic: projectile.magic,
      armorPen: projectile.armorPen || 0,
      tower,
      stunBonus: projectile.stunBonus || 1,
    });
    applyStatus(match, target, projectile);
    addEffect(match, target.x, target.y, 10, projectile.color, 0.2);
    addParticles(match, target.x, target.y, 4, projectile.color, {
      speed: 58,
      size: 2.2,
      life: 0.28,
    });
  }
  // Storm lances punch through a short line of bodies behind the first target.
  if (projectile.pierce > 0) {
    let pierced = 0;
    for (const enemy of match.enemies) {
      if (pierced >= projectile.pierce) break;
      if (enemy.dead || enemy === target) continue;
      if (Math.hypot(enemy.x - projectile.x, enemy.y - projectile.y) > 74) continue;
      damageEnemy(match, enemy, projectile.damage * 0.8, { magic: true });
      applyStatus(match, enemy, projectile);
      addEffect(match, enemy.x, enemy.y, 12, projectile.color, 0.22);
      pierced += 1;
    }
  }
  if (projectile.chain > 0) {
    let source = target && !target.dead ? target : null;
    const hit = new Set(source ? [source.id] : []);
    for (let jump = 0; jump < projectile.chain; jump += 1) {
      let next = null;
      let nextDist = 135;
      for (const enemy of match.enemies) {
        if (enemy.dead || hit.has(enemy.id) || !source) continue;
        if (enemy.stealth && !(enemy.revealedTimer > 0)) continue;
        const d = Math.hypot(enemy.x - source.x, enemy.y - source.y);
        if (d < nextDist) { nextDist = d; next = enemy; }
      }
      if (!next) break;
      hit.add(next.id);
      damageEnemy(match, next, projectile.damage * 0.55, { magic: true, tower });
      applyStatus(match, next, projectile);
      addEffect(match, next.x, next.y, 12, '#9fe9ff', 0.22);
      source = next;
    }
  }
}

function applyStatus(match, enemy, projectile) {
  if (!enemy || enemy.dead) return;
  if (projectile.slow < 1 && !enemy.slowImmune) {
    enemy.slowTimer = Math.max(enemy.slowTimer, projectile.slowTime || 1.5);
    enemy.slowFactor = Math.min(enemy.slowFactor, projectile.slow);
  }
  if (projectile.poison > 0) {
    enemy.poisonTimer = Math.max(enemy.poisonTimer, projectile.poisonTime || 3);
    enemy.poisonDps = Math.max(enemy.poisonDps, projectile.poison);
  }
  if (projectile.mark > 0) {
    enemy.markTimer = Math.max(enemy.markTimer || 0, projectile.mark);
    if (projectile.markBonus) enemy.markBonus = Math.max(enemy.markBonus || 0.2, projectile.markBonus);
  }
  if (projectile.stun > 0 && !enemy.stunImmune && !enemy.stunImmuneBonus) {
    enemy.stunTimer = Math.max(enemy.stunTimer || 0, projectile.stun);
  }
  if (projectile.shred > 0) {
    enemy.shred = Math.max(enemy.shred || 0, projectile.shred);
    enemy.shredTimer = Math.max(enemy.shredTimer || 0, projectile.shredTime || 4);
  }
  if (projectile.tithe > 0) {
    enemy.tithe = Math.max(enemy.tithe || 0, projectile.tithe);
    enemy.titheTimer = Math.max(enemy.titheTimer || 0, 6);
  }
  if (projectile.anchorLock > 0) {
    enemy.phaseAnchoredTimer = Math.max(enemy.phaseAnchoredTimer || 0, projectile.anchorLock);
    if (enemy.blinkTimer > 0) enemy.blinkTimer += 1.5;
  }
  if (projectile.pullBack > 0 && !enemy.boss) {
    enemy.traveled = Math.max(0, enemy.traveled - projectile.pullBack);
    placeEnemyAt(match, enemy, enemy.traveled);
  }
}

function updateTowers(match, dt) {
  for (const tower of match.towers) {
    tower.recoil = Math.max(0, (tower.recoil || 0) - dt * 4.5);
    if (tower.muzzleFlash > 0) tower.muzzleFlash = Math.max(0, tower.muzzleFlash - dt);
    if (tower.disabled > 0) {
      tower.disabled = Math.max(0, tower.disabled - dt);
      continue;
    }
    const stats = towerStats(tower, match);
    if (stats?.econ?.tricklePerSec > 0 && match.phase === 'wave') {
      tower._econAccum = (tower._econAccum || 0) + stats.econ.tricklePerSec * dt;
      if (tower._econAccum >= 1) {
        const gain = Math.floor(tower._econAccum);
        tower._econAccum -= gain;
        match.gold += gain;
        match.stats.goldEarned += gain;
      }
    }
    if (match.sandbox?.zeroCooldowns) tower.cooldown = 0;
    else tower.cooldown -= dt;
    if (tower.cooldown > 0) continue;
    if (stats?.support) { tower.cooldown = 0.5; continue; }
    const target = nearestTarget(match, tower, stats.range);
    if (!target) {
      tower.cooldown = 0;
      tower.rampStacks = Math.max(0, (tower.rampStacks || 0) - dt * 0.4);
      continue;
    }
    fireTower(match, tower, target, stats);
    const effectiveRate = stats.rate * (1 + (tower.rampStacks || 0));
    tower.cooldown = match.sandbox?.zeroCooldowns ? 0 : (1 / Math.max(0.05, effectiveRate));
  }
}

function updateProjectiles(match, dt) {
  let write = 0;
  for (let read = 0; read < match.projectiles.length; read += 1) {
    const p = match.projectiles[read];
    p.life -= dt;
    if (p.life <= 0) continue;
    p.lastX = p.x;
    p.lastY = p.y;
    let tx = p.x;
    let ty = p.y;
    if (p.target && !p.target.dead) {
      tx = p.target.x;
      ty = p.target.y;
    }
    const dx = tx - p.x;
    const dy = ty - p.y;
    const dist = Math.hypot(dx, dy);
    const step = p.speed * dt;
    if (dist <= step + 10) {
      p.x = tx;
      p.y = ty;
      impactProjectile(match, p);
      continue;
    }
    if (dist > 0) {
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
      pushProjectileTrail(p);
    }
    match.projectiles[write] = p;
    write += 1;
  }
  match.projectiles.length = write;
}

function completeWave(match) {
  match.projectiles.length = 0;
  let reward = match.usesDifficultyMatrix
    ? computeWaveClearDividend(match.wave, match.difficulty, match.mutators)
    : (18 + match.wave * 3);
  for (const tower of match.towers) {
    if (tower.disabled > 0) continue;
    const stats = towerStats(tower, match);
    if (stats?.econ?.waveAsh > 0) reward += stats.econ.waveAsh;
    if (stats?.healCastlePerWave > 0) {
      healCastle(match, stats.healCastlePerWave * 4);
      if (match.lives < match.maxLives) match.lives = Math.min(match.maxLives, match.lives + stats.healCastlePerWave);
    }
  }
  match.gold += reward;
  match.stats.goldEarned += reward;
  match.waveTime = 0;
  emitMatchHook(match, 'onWaveComplete', { wave: match.wave, reward });
  if (!match.endless && match.wave >= match.totalWaves) {
    match.castle.hp = Math.min(match.castle.maxHp, match.castle.hp + 8);
    endWaveDefense(match, 'victory');
    return;
  }
  match.phase = 'prep';
  match.prepTimer = match.mode === 'infinitower' ? Math.max(4, 8.5 - (match.tier || 1) * 0.4) : 8.5;
  pushText(match, `Gelombang ${match.wave} hancur. +${reward} emas.`, '#cfe8ad');
  updateScore(match);
}

// Herald armour, chorister haste, and Banner Carrier stun-immunity auras
// are recomputed on a 0.5 s budget instead of every frame.
export function waveDefenseRefreshArmor(match) {
  if (!match) return match;
  let aura = false;
  for (const enemy of match.enemies) {
    enemy.armorBonus = 0;
    enemy.hasteBonus = 0;
    enemy.stunImmuneBonus = false;
    if (!enemy.dead && (enemy.armorAura > 0 || enemy.hasteAura > 0 || enemy.stunImmuneAura > 0)) aura = true;
  }
  if (!aura) return match;
  for (const source of match.enemies) {
    if (source.dead || (!(source.armorAura > 0) && !(source.hasteAura > 0) && !(source.stunImmuneAura > 0))) continue;
    const radius = Math.max(96, source.stunImmuneAura || 0);
    for (const other of match.enemies) {
      if (other === source || other.dead) continue;
      const d = Math.hypot(other.x - source.x, other.y - source.y);
      if (d <= 96) {
        if (source.armorAura > 0) other.armorBonus = Math.max(other.armorBonus, source.armorAura);
        if (source.hasteAura > 0) other.hasteBonus = Math.max(other.hasteBonus, source.hasteAura);
      }
      if (source.stunImmuneAura > 0 && d <= radius) {
        other.stunImmuneBonus = true;
      }
    }
  }
  return match;
}

function refreshArmorAura(match, dt) {
  match.auraTimer = (match.auraTimer || 0) - dt;
  if (match.auraTimer > 0) return;
  match.auraTimer = 0.5;
  waveDefenseRefreshArmor(match);
}

function triggerBossAbility(match, enemy) {
  const ab = enemy.bossAbility;
  if (!ab) return;
  if (ab.type === 'silence_nearest') {
    const candidates = match.towers
      .map((t) => ({ t, d: Math.hypot(t.x - enemy.x, t.y - enemy.y) }))
      .filter((entry) => entry.d <= (ab.range || 260))
      .sort((a, b) => a.d - b.d)
      .slice(0, ab.count || 2);
    for (const { t } of candidates) {
      const dur = (ab.duration || 3.4) * (1 - (t.silenceResist || 0));
      t.disabled = Math.max(t.disabled || 0, dur);
      addEffect(match, t.x, t.y, 28, '#ff9b6a', 0.4);
    }
    if (candidates.length) pushText(match, `${enemy.name} membungkam ${candidates.length} menara!`, '#c9b382');
  } else if (ab.type === 'spawn_cocoons') {
    for (let i = 0; i < (ab.count || 2); i += 1) {
      match.splitQueue.push({ type: ab.spawnType || 'web_cocoon', traveled: Math.max(0, enemy.traveled - 18 - i * 14) });
    }
    addEffect(match, enemy.x, enemy.y, 40, '#d9ecea', 0.4);
  } else if (ab.type === 'twin_link') {
    enemy.enrageTimer = ab.enrageDuration || 3.5;
    const healRatio = ab.healLinkRatio || 0.25;
    for (const other of match.enemies) {
      if (other.dead || !other.twinBoss) continue;
      other.hp = Math.min(other.maxHp, other.hp + Math.round((other.maxHp - other.hp) * healRatio));
      other.enrageTimer = Math.max(other.enrageTimer || 0, ab.enrageDuration || 3.5);
    }
    addEffect(match, enemy.x, enemy.y, 50, '#c8b4ff', 0.45);
  } else if (ab.type === 'rift_tear') {
    const midTraveled = Math.max(enemy.traveled, (match.map?.pathLength || 800) * 0.48);
    const escort = ab.escort || ['phase_blinker', 'veil_stalker', 'cinder_mite'];
    for (let i = 0; i < escort.length; i += 1) {
      match.splitQueue.push({ type: escort[i], traveled: Math.max(0, midTraveled - i * 16) });
    }
    addEffect(match, enemy.x, enemy.y, 52, '#d28aff', 0.45);
    pushText(match, `${enemy.name} membuka Retakan di tengah jalur!`, '#d28aff');
  }
}

function updateEnemies(match, dt) {
  refreshArmorAura(match, dt);
  waveDefenseRefreshFields(match);

  // Check if any Oath Crypt towers project ground stalls
  let hasStallers = false;
  for (const t of match.towers) {
    if (t.disabled > 0) continue;
    if (t.towerId === 'oath_crypt') { hasStallers = true; break; }
  }

  let write = 0;
  for (let read = 0; read < match.enemies.length; read += 1) {
    const enemy = match.enemies[read];
    if (enemy.dead) continue;
    if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
    if (enemy.revealedTimer > 0) enemy.revealedTimer = Math.max(0, enemy.revealedTimer - dt);
    if (enemy.phaseAnchoredTimer > 0) enemy.phaseAnchoredTimer = Math.max(0, enemy.phaseAnchoredTimer - dt);
    if (enemy.enrageTimer > 0) enemy.enrageTimer = Math.max(0, enemy.enrageTimer - dt);
    if (enemy.slowTimer > 0) enemy.slowTimer -= dt;
    else enemy.slowFactor = 1;
    if (enemy.markTimer > 0) enemy.markTimer = Math.max(0, enemy.markTimer - dt);
    if (enemy.titheTimer > 0) {
      enemy.titheTimer = Math.max(0, enemy.titheTimer - dt);
      if (enemy.titheTimer <= 0) enemy.tithe = 0;
    }
    if (enemy.shredTimer > 0) {
      enemy.shredTimer -= dt;
      if (enemy.shredTimer <= 0) enemy.shred = 0;
    }
    if (enemy.barrierDelay > 0) enemy.barrierDelay = Math.max(0, enemy.barrierDelay - dt);
    else if (enemy.barrierRegen > 0 && enemy.barrier < enemy.maxBarrier) {
      enemy.barrier = Math.min(enemy.maxBarrier, enemy.barrier + enemy.barrierRegen * dt);
    }
    if (enemy.regen > 0) {
      enemy.regenTimer -= dt;
      if (enemy.regenTimer <= 0) {
        enemy.regenTimer = 2;
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.regen);
      }
    }
    if (enemy.poisonTimer > 0) {
      enemy.poisonTimer -= dt;
      damageEnemy(match, enemy, enemy.poisonDps * dt, { magic: true });
      if (enemy.dead) continue;
    }
    if (enemy.burnDps > 0) {
      damageEnemy(match, enemy, enemy.burnDps * dt, { magic: true });
      if (enemy.dead) continue;
    }
    // Tower Breakers pick the closest live turret and silence it for a moment.
    if (enemy.disabler) {
      enemy.disabler.timer -= dt;
      if (enemy.disabler.timer <= 0) {
        enemy.disabler.timer = enemy.disabler.cooldown;
        let victim = null;
        let victimDist = enemy.disabler.radius;
        for (const tower of match.towers) {
          const d = Math.hypot(tower.x - enemy.x, tower.y - enemy.y);
          if (d < victimDist) { victimDist = d; victim = tower; }
        }
        if (victim) {
          const dur = enemy.disabler.duration * (1 - (victim.silenceResist || 0));
          victim.disabled = Math.max(victim.disabled || 0, dur);
          addEffect(match, victim.x, victim.y, 26, '#ff9b6a', 0.4);
          pushText(match, `${resolveTowerDef(victim.towerId)?.name || 'Menara'} dilumpuhkan!`, '#ff9b6a');
        }
      }
    }
    if (enemy.healAura > 0) {
      enemy.healTimer -= dt;
      if (enemy.healTimer <= 0) {
        enemy.healTimer = 2.2;
        for (const other of match.enemies) {
          if (other.dead || other === enemy) continue;
          if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 84) {
            other.hp = Math.min(other.maxHp, other.hp + enemy.healAura);
          }
        }
        addEffect(match, enemy.x, enemy.y, 48, '#87c56b', 0.32);
      }
    }
    // The Spiral Choir sings dead bodies back onto the road.
    if (enemy.summon) {
      enemy.summonTimer -= dt;
      if (enemy.summonTimer <= 0) {
        enemy.summonTimer = enemy.summon.cooldown;
        for (let i = 0; i < enemy.summon.count; i += 1) {
          match.splitQueue.push({ type: enemy.summon.type, traveled: Math.max(0, enemy.traveled - 14 - i * 8) });
        }
        addEffect(match, enemy.x, enemy.y, 46, '#c8b4ff', 0.4);
        pushText(match, `${enemy.name} memanggil bala bantuan.`, '#c8b4ff');
      }
    }
    // Defense Boss periodic abilities (silence nearest, spawn cocoons, twin link, rift tear)
    if (enemy.bossAbility && enemy.bossAbility.type !== 'shed_plates') {
      enemy.bossAbilityTimer -= dt;
      if (enemy.bossAbilityTimer <= 0) {
        enemy.bossAbilityTimer = enemy.bossAbility.interval || enemy.bossAbility.enrageInterval || 10;
        triggerBossAbility(match, enemy);
      }
    }

    if (enemy.stunTimer > 0) {
      enemy.stunTimer = Math.max(0, enemy.stunTimer - dt);
      if (!enemy.dead) match.enemies[write++] = enemy;
      continue;
    }

    // Rift Hoppers skip a chunk of the road, which punishes short-range nests.
    if (enemy.blink && !(enemy.phaseAnchoredTimer > 0) && enemy.pathIndex < match.map.path.length - 1 && enemy.blinkTimer > 0) {
      enemy.blinkTimer -= dt;
      if (enemy.blinkTimer <= 0) {
        enemy.blinkTimer = enemy.blink.interval;
        enemy.traveled += enemy.blink.distance;
        placeEnemyAt(match, enemy, enemy.traveled);
        addEffect(match, enemy.x, enemy.y, 16, '#b39cff', 0.28);
      }
    }

    let stallFactor = 1;
    if (hasStallers && !enemy.aerial && !enemy.ignoresGroundBlockers) {
      for (const t of match.towers) {
        if (t.disabled > 0 || t.towerId !== 'oath_crypt') continue;
        const stats = towerStats(t, match);
        if (Math.hypot(enemy.x - t.x, enemy.y - t.y) <= (stats?.range || 148) * 0.65) {
          stallFactor = Math.min(stallFactor, t.branch === 'A' ? 0.52 : 0.72);
        }
      }
    }

    const enrageMult = enemy.enrageTimer > 0 ? 1.28 : 1;
    const pilgrimBossSlow = (enemy.boss && match.usesDifficultyMatrix && match.difficultyScaling?.bossMode === 'telegraphed_slow') ? 0.88 : 1;
    const fieldFactor = 1 - Math.min(0.7, enemy.fieldSlow || 0);
    const enrage = enemy.enrage > 0 && enemy.hp / enemy.maxHp <= 0.4 ? 1 + enemy.enrage : 1;
    let step = enemy.speed * enrage * (1 + (enemy.hasteBonus || 0)) * enemy.slowFactor * fieldFactor * stallFactor * enrageMult * pilgrimBossSlow * dt;
    while (step > 0 && enemy.pathIndex < match.map.path.length) {
      const target = match.map.path[enemy.pathIndex];
      const dx = target.x - enemy.x;
      const dy = target.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= step) {
        enemy.x = target.x;
        enemy.y = target.y;
        enemy.traveled += dist;
        step -= dist;
        enemy.pathIndex += 1;
        if (enemy.pathIndex < match.map.path.length) {
          const next = match.map.path[enemy.pathIndex];
          enemy.angle = Math.atan2(next.y - target.y, next.x - target.x);
        }
      } else {
        enemy.x += (dx / dist) * step;
        enemy.y += (dy / dist) * step;
        enemy.traveled += step;
        enemy.angle = Math.atan2(dy, dx);
        step = 0;
      }
    }
    if (enemy.pathIndex >= match.map.path.length) {
      enemy.dead = true;
      enemy.leaked = true;
      match.stats.leaks += 1;
      const godMode = Boolean(match.sandbox?.infiniteLives || match.sandbox?.godMode);
      if (!godMode) {
        match.castle.hp = Math.max(0, match.castle.hp - enemy.damage);
        if (match.usesDifficultyMatrix) {
          const penalty = enemy.boss
            ? (match.difficultyScaling?.bossLeakLives || 10)
            : (match.difficultyScaling?.mobLeakLives || 1);
          match.lives = Math.max(0, (match.lives || 0) - penalty);
        }
      }
      match.castle.flash = 0.5;
      addEffect(match, match.castle.x, match.castle.y, 32, '#ff7b62', 0.4);
      if (enemy.toll > 0 && match.gold > 0) {
        const stolen = Math.min(match.gold, enemy.toll);
        match.gold -= stolen;
        pushText(match, `${enemy.name} merampas ${stolen} emas!`, '#c9d18a');
      }
      if (enemy.boss) emitMatchHook(match, 'onBossLeak', bossPayload(enemy, match));
      pushText(match, `${enemy.name} menabrak gerbang — ${enemy.damage} damage!`, '#ff8a72');
      if (!godMode) {
        if (enemy.boss && match.usesDifficultyMatrix && match.difficultyScaling?.bossLeakDefeat) {
          match.lives = 0;
          match.castle.hp = 0;
          endWaveDefense(match, 'defeat');
        } else if (match.castle.hp <= 0 || (match.usesDifficultyMatrix && match.lives <= 0)) {
          endWaveDefense(match, 'defeat');
        }
      }
      continue;
    }
    if (!enemy.dead) match.enemies[write++] = enemy;
  }
  match.enemies.length = write;
}

function updateEffects(match, dt) {
  let write = 0;
  for (let read = 0; read < match.effects.length; read += 1) {
    const effect = match.effects[read];
    effect.life -= dt;
    if (effect.life > 0) match.effects[write++] = effect;
  }
  match.effects.length = write;
}

function updateParticles(match, dt) {
  if (!Array.isArray(match.particles)) match.particles = [];
  const scale = clamp(asNumber(match.particleScale, 1), 0.25, 4);
  match.ambientTimer = (match.ambientTimer || 0) - dt * scale;
  if (match.ambientTimer <= 0) {
    match.ambientTimer = 0.09;
    const accent = match.map?.theme?.accent || '#d8ac67';
    const x = match.rng() * WAVE_DEFENSE_WORLD_W;
    const y = match.rng() * WAVE_DEFENSE_WORLD_H;
    addParticles(match, x, y, 1, accent, {
      speed: 24,
      angle: -Math.PI / 2,
      spread: Math.PI,
      size: 1.9,
      life: 1.15,
      glow: false,
    });
  }
  let write = 0;
  for (let read = 0; read < match.particles.length; read += 1) {
    const p = match.particles[read];
    p.life -= dt;
    if (p.life <= 0) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    match.particles[write++] = p;
  }
  match.particles.length = write;
}

export function endWaveDefense(match, result = 'defeat') {
  if (!match || match.phase === 'ended') return match;
  match.phase = 'ended';
  match.result = result === 'victory' ? 'victory' : 'defeat';
  match.endedAt = match.time;
  if (match.castle.flash <= 0) match.castle.flash = 0.01;
  updateScore(match);
  emitMatchHook(match, 'onMatchEnd', { result: match.result, wave: match.wave, score: match.score });
  return match;
}

export function updateWaveDefense(match, dt, input = {}) {
  if (!match || match.phase === 'ended') return match;
  const scaled = Math.min(0.05, Math.max(0, asNumber(dt))) * match.speed;
  if (scaled <= 0) return match;
  if (match.sandbox?.infiniteAsh && match.gold < 999999) match.gold = 999999;
  match.time += scaled;
  if (match.castle.flash > 0) match.castle.flash = Math.max(0, match.castle.flash - scaled);
  if (input.pause) return match;

  if (match.phase === 'prep') {
    match.prepTimer -= scaled;
    if (match.prepTimer <= 0) waveDefenseNextWave(match);
  }

  if (match.phase === 'wave') {
    match.waveTime += scaled;
    while (match.spawnCursor < match.spawnQueue.length && match.spawnQueue[match.spawnCursor].at <= match.waveTime) {
      const entry = match.spawnQueue[match.spawnCursor];
      spawnEnemy(match, entry.type, 0, { lane: entry.lane || 'main' });
      match.spawnCursor += 1;
    }
    if (match.usesDifficultyMatrix && match.difficultyScaling?.silenceMutator) {
      const silenced = stepDifficultyMutators(match, scaled);
      if (silenced?.length) {
        for (const t of silenced) addEffect(match, t.x, t.y, 26, '#c77dff', 0.4);
      }
    }
    updateEnemies(match, scaled);
    if (match.phase !== 'ended' && match.splitQueue.length) {
      const pending = match.splitQueue;
      match.splitQueue = [];
      for (const chunk of pending) spawnEnemy(match, chunk.type, chunk.traveled, { summoned: true });
    }
    if (match.phase !== 'ended') {
      waveDefenseRefreshAuras(match);
      waveDefenseRefreshFields(match);
      updateTowers(match, scaled);
    }
    if (match.phase !== 'ended') updateProjectiles(match, scaled);
    if (match.phase !== 'ended' && match.spawnCursor >= match.spawnQueue.length && match.enemies.length === 0) completeWave(match);
  }

  updateEffects(match, scaled);
  updateParticles(match, scaled);
  updateScore(match);
  return match;
}

// ── Progress and records ───────────────────────────────────────────────────
function freshMapRecord() {
  return { runs: 0, wins: 0, bestWave: 0, bestScore: 0 };
}

export function defaultWaveDefenseProgress() {
  return {
    version: 1,
    runs: 0,
    wins: 0,
    losses: 0,
    bestWave: 0,
    bestScore: 0,
    bestTime: 0,
    totalKills: 0,
    totalLeaks: 0,
    towersBuilt: 0,
    maps: {},
    endless: { runs: 0, bestWave: 0, bestScore: 0, bestKills: 0, bestTime: 0 },
    infinitower: { runs: 0, bestWave: 0, bestTier: 0, bestScore: 0, bestKills: 0, bestTime: 0 },
  };
}

export function sanitizeWaveDefenseProgress(raw) {
  const base = defaultWaveDefenseProgress();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const safe = (value, cap = 1e9) => Math.max(0, Math.min(cap, Math.floor(asNumber(value, 0))));
  const endlessRaw = raw.endless && typeof raw.endless === 'object' && !Array.isArray(raw.endless) ? raw.endless : {};
  const endless = {
    runs: safe(endlessRaw.runs),
    bestWave: Math.min(WAVE_DEFENSE_ENDLESS_WAVES, safe(endlessRaw.bestWave)),
    bestScore: safe(endlessRaw.bestScore),
    bestKills: safe(endlessRaw.bestKills),
    bestTime: Math.max(0, Math.min(86400, asNumber(endlessRaw.bestTime, 0))),
  };
  const towerRaw = raw.infinitower && typeof raw.infinitower === 'object' && !Array.isArray(raw.infinitower) ? raw.infinitower : {};
  const infinitower = {
    runs: safe(towerRaw.runs),
    bestWave: Math.min(WAVE_DEFENSE_ENDLESS_WAVES, safe(towerRaw.bestWave)),
    bestTier: Math.min(Math.ceil(WAVE_DEFENSE_ENDLESS_WAVES / WAVE_DEFENSE_INFINITOWER_TIER_WAVES), safe(towerRaw.bestTier)),
    bestScore: safe(towerRaw.bestScore),
    bestKills: safe(towerRaw.bestKills),
    bestTime: Math.max(0, Math.min(86400, asNumber(towerRaw.bestTime, 0))),
  };
  const maps = {};
  if (raw.maps && typeof raw.maps === 'object') {
    for (const map of WAVE_DEFENSE_MAPS) {
      const entry = raw.maps[map.id];
      if (!entry || typeof entry !== 'object') continue;
      maps[map.id] = {
        runs: safe(entry.runs),
        wins: safe(entry.wins),
        bestWave: Math.min(WAVE_DEFENSE_TOTAL_WAVES, safe(entry.bestWave)),
        bestScore: safe(entry.bestScore),
      };
    }
  }
  return {
    ...base,
    ...raw,
    version: 1,
    runs: safe(raw.runs),
    wins: safe(raw.wins),
    losses: safe(raw.losses),
    bestWave: Math.min(WAVE_DEFENSE_TOTAL_WAVES, safe(raw.bestWave)),
    bestScore: safe(raw.bestScore),
    bestTime: Math.max(0, Math.min(86400, asNumber(raw.bestTime, 0))),
    totalKills: safe(raw.totalKills),
    totalLeaks: safe(raw.totalLeaks),
    towersBuilt: safe(raw.towersBuilt),
    maps,
    endless,
    infinitower,
  };
}

export function recordWaveDefense(progress, match) {
  const p = sanitizeWaveDefenseProgress(progress);
  if (!match) return { progress: p, isRecord: false };
  if (match.mode === 'infinitower') {
    const tier = infinitowerTierFor(match.wave);
    const isRecord = match.wave > p.infinitower.bestWave || match.score > p.infinitower.bestScore;
    p.infinitower.runs += 1;
    p.infinitower.bestWave = Math.max(p.infinitower.bestWave, Math.min(WAVE_DEFENSE_ENDLESS_WAVES, match.wave));
    p.infinitower.bestTier = Math.max(p.infinitower.bestTier, tier);
    p.infinitower.bestScore = Math.max(p.infinitower.bestScore, match.score);
    p.infinitower.bestKills = Math.max(p.infinitower.bestKills, match.stats.kills);
    p.infinitower.bestTime = Math.max(p.infinitower.bestTime, Math.round(match.time * 10) / 10);
    p.totalKills += match.stats.kills;
    p.totalLeaks += match.stats.leaks;
    p.towersBuilt += match.stats.towersBuilt;
    return { progress: p, isRecord, win: false, infinitower: true, endless: true, wave: match.wave, tier, score: match.score };
  }
  if (match.endless) {
    const isRecord = match.wave > p.endless.bestWave || match.score > p.endless.bestScore;
    p.endless.runs += 1;
    p.endless.bestWave = Math.max(p.endless.bestWave, Math.min(WAVE_DEFENSE_ENDLESS_WAVES, match.wave));
    p.endless.bestScore = Math.max(p.endless.bestScore, match.score);
    p.endless.bestKills = Math.max(p.endless.bestKills, match.stats.kills);
    p.endless.bestTime = Math.max(p.endless.bestTime, Math.round(match.time * 10) / 10);
    p.totalKills += match.stats.kills;
    p.totalLeaks += match.stats.leaks;
    p.towersBuilt += match.stats.towersBuilt;
    return { progress: p, isRecord, win: false, endless: true, wave: match.wave, score: match.score };
  }
  const win = match.result === 'victory';
  const isRecord = match.score > p.bestScore || match.wave > p.bestWave;
  p.runs += 1;
  if (win) p.wins += 1;
  else p.losses += 1;
  p.bestWave = Math.max(p.bestWave, match.wave);
  p.bestScore = Math.max(p.bestScore, match.score);
  if (win && (!p.bestTime || match.time < p.bestTime)) p.bestTime = match.time;
  p.totalKills += match.stats.kills;
  p.totalLeaks += match.stats.leaks;
  p.towersBuilt += match.stats.towersBuilt;
  const map = p.maps[match.mapId] || freshMapRecord();
  map.runs += 1;
  if (win) map.wins += 1;
  map.bestWave = Math.max(map.bestWave, match.wave);
  map.bestScore = Math.max(map.bestScore, match.score);
  p.maps[match.mapId] = map;
  return {
    progress: p,
    isRecord,
    win,
    wave: match.wave,
    score: match.score,
  };
}

export function waveDefenseSummary(progress) {
  const p = sanitizeWaveDefenseProgress(progress);
  const mapsPlayed = Object.values(p.maps).filter((map) => map.runs > 0).length;
  return {
    ...p,
    winRate: p.runs ? Math.round((p.wins / p.runs) * 100) : 0,
    mapsPlayed,
    mapsTotal: WAVE_DEFENSE_MAPS.length,
    towers: WAVE_DEFENSE_TOWERS.length,
    enemies: WAVE_DEFENSE_ENEMY_TYPES.length,
    bosses: WAVE_DEFENSE_BOSSES.length,
    defenseTowers: DEFENSE_TOWERS.length,
    defenseEnemies: DEFENSE_MOBS.filter((m) => !m.hiddenFromCatalog).length,
    defenseBosses: DEFENSE_BOSSES.length,
    defenseDifficulties: DEFENSE_DIFFICULTIES.length,
    endlessBest: { ...p.endless },
    infinitowerBest: { ...p.infinitower },
  };
}

export function waveDefenseSnapshot(match) {
  if (!match) return null;
  const selected = selectedTower(match);
  const selectedDef = selected ? resolveTowerDef(selected.towerId) : null;
  const activeBoss = match.enemies.find((enemy) => enemy.boss && !enemy.dead) || null;
  return {
    mapId: match.mapId,
    mapName: match.map.name,
    difficulty: match.difficulty,
    mutators: [...(match.mutators || [])],
    wave: match.wave,
    totalWaves: match.totalWaves,
    mode: match.mode || (match.endless ? 'endless' : 'campaign'),
    endless: !!match.endless,
    infinitower: !!match.infinitower,
    tier: match.mode === 'infinitower' ? infinitowerTierFor(match.wave) : 1,
    story: match.story ? { tier: match.story.tier, title: match.story.title, line: match.story.line } : null,
    phase: match.phase,
    prepTimer: Math.max(0, match.prepTimer),
    time: match.time,
    speed: match.speed,
    particleScale: match.particleScale ?? 1,
    particleCount: match.particles?.length ?? 0,
    gold: match.gold,
    score: match.score,
    lives: match.lives ?? match.castle.hp,
    maxLives: match.maxLives ?? match.castle.maxHp,
    castle: { hp: match.castle.hp, maxHp: match.castle.maxHp },
    selectedSlot: match.selectedSlot,
    buildTowerId: match.buildTowerId,
    selectedTower: selected ? {
      towerId: selected.towerId,
      name: selectedDef?.name,
      slot: selected.slot,
      level: selected.level,
      branch: selected.branch || null,
      branchName: selected.branch ? selectedDef?.branches?.[selected.branch]?.name || null : null,
      upgradeCost: waveDefenseUpgradeCost(selected, match),
      sellValue: waveDefenseSellValue(selected, match),
      totalDamage: Math.round(selected.totalDamage || 0),
      kills: selected.kills || 0,
    } : null,
    enemies: match.enemies.length,
    enemyList: match.enemies.map((enemy) => ({
      id: enemy.id,
      type: enemy.type,
      x: enemy.x,
      y: enemy.y,
      hp: enemy.hp,
      maxHp: enemy.maxHp,
      barrier: enemy.barrier || 0,
      boss: enemy.boss,
      stealth: !!enemy.stealth && !(enemy.revealedTimer > 0),
      aerial: !!enemy.aerial,
    })),
    boss: activeBoss ? { ...activeBoss, ...bossPayload(activeBoss, match) } : null,
    bosses: match.enemies.filter((e) => e.boss && !e.dead).map((b) => bossPayload(b, match)),
    towers: match.towers.map((tower) => ({
      id: tower.id,
      towerId: tower.towerId,
      slot: tower.slot,
      level: tower.level,
      branch: tower.branch || null,
      totalDamage: Math.round(tower.totalDamage || 0),
      kills: tower.kills || 0,
    })),
    slots: match.slots.map((slot) => ({ index: slot.index, x: slot.x, y: slot.y, towerId: slot.towerId })),
    stats: { ...match.stats },
    telemetry: match.telemetry ? {
      totalDamage: Math.round(match.telemetry.totalDamage || 0),
      kills: match.telemetry.kills || 0,
      overkillDamage: Math.round(match.telemetry.overkillDamage || 0),
      byTower: { ...match.telemetry.byTower },
    } : null,
    result: match.result,
    texts: match.texts.slice(-4).map((entry) => ({ ...entry })),
  };
}

// ── Canvas renderer & asset disposal ───────────────────────────────────────
let backgroundCache = null;

export function disposeWaveDefenseAssets() {
  if (backgroundCache?.canvas) {
    backgroundCache.canvas.width = 0;
    backgroundCache.canvas.height = 0;
  }
  backgroundCache = null;
  if (typeof globalThis !== 'undefined' && typeof globalThis.__ashenDisposeBlenderDefenseAssets === 'function') {
    try { globalThis.__ashenDisposeBlenderDefenseAssets(); } catch { /* ignore */ }
  }
}

export function disposeDefenseGraphics() {
  disposeWaveDefenseAssets();
}

function buildBackground(map, width, height) {
  if (typeof document === 'undefined') return null;
  if (backgroundCache && backgroundCache.key === map.id && backgroundCache.width === width && backgroundCache.height === height) {
    return backgroundCache.canvas;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const theme = map.theme;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, theme.ground);
  grad.addColorStop(1, theme.edge);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  // Blender EEVEE rampart diorama behind every Wave Defense map.
  const blenderBg = loadBlenderImage(blenderBackdropForMode('wavedefense'));
  if (blenderBg) {
    ctx.save();
    ctx.globalAlpha = 0.30;
    ctx.drawImage(blenderBg, 0, 0, width, height);
    ctx.restore();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.025)';
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
  }
  for (let y = 0; y < height; y += 48) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }

  // Static ruins and tree silhouettes keep the arena readable without assets.
  ctx.fillStyle = 'rgba(255,255,255,0.022)';
  for (let i = 0; i < 22; i += 1) {
    const x = (i * 193 + 67) % width;
    const y = (i * 97 + 43) % height;
    ctx.beginPath();
    ctx.arc(x, y, 12 + (i % 5) * 5, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(210,180,120,0.07)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const x = 54 + i * 104;
    const y = i % 2 ? 494 : 52;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 14, y - 20);
    ctx.stroke();
  }

  // Road.
  const drawPath = (lineWidth, color, dash = []) => {
    ctx.beginPath();
    ctx.moveTo(map.path[0].x, map.path[0].y);
    for (let i = 1; i < map.path.length; i += 1) ctx.lineTo(map.path[i].x, map.path[i].y);
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  drawPath(52, theme.edge);
  drawPath(42, theme.earth);
  drawPath(32, theme.path);
  drawPath(4, 'rgba(255,235,190,0.14)', [10, 21]);

  for (const slot of map.slots) {
    ctx.fillStyle = 'rgba(5,8,8,0.55)';
    ctx.beginPath(); ctx.arc(slot.x, slot.y, 17, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(220,190,130,0.26)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(220,190,130,0.46)';
    ctx.font = '700 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(map.slots.indexOf(slot) + 1), slot.x, slot.y + 3);
  }

  // Castle silhouette.
  const c = map.castle;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + 58, 72, 18, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#24262a';
  ctx.fillRect(c.x - 46, c.y - 50, 76, 100);
  ctx.fillStyle = '#30343a';
  ctx.fillRect(c.x - 58, c.y - 36, 20, 86);
  ctx.fillRect(c.x + 20, c.y - 36, 20, 86);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(c.x - 58, c.y - 40, 20, 5);
  ctx.fillRect(c.x + 20, c.y - 40, 20, 5);
  ctx.fillStyle = '#141417';
  ctx.beginPath();
  ctx.moveTo(c.x - 10, c.y + 50);
  ctx.lineTo(c.x - 10, c.y + 14);
  ctx.quadraticCurveTo(c.x + 2, c.y - 2, c.x + 14, c.y + 14);
  ctx.lineTo(c.x + 14, c.y + 50);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,180,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(c.x - 46, c.y - 50, 76, 100);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(c.x - 1, c.y - 86, 2, 38);
  ctx.beginPath();
  ctx.moveTo(c.x + 1, c.y - 86);
  ctx.lineTo(c.x + 30, c.y - 76);
  ctx.lineTo(c.x + 1, c.y - 64);
  ctx.closePath();
  ctx.fill();

  const start = map.path[0];
  ctx.fillStyle = 'rgba(255,120,95,0.12)';
  ctx.beginPath(); ctx.arc(start.x + 22, start.y, 34, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,180,155,0.5)';
  ctx.font = '700 8px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GERBANG MUSUH', 14, start.y - 36);
  ctx.fillStyle = 'rgba(240,210,155,0.35)';
  ctx.font = '700 9px sans-serif';
  ctx.fillText(map.name, 18, height - 18);

  backgroundCache = { key: map.id, width, height, canvas };
  return canvas;
}

const ELEMENT_RIM_COLOR = {
  kinetic: 'rgba(255, 226, 165, 0.72)',
  fire: 'rgba(255, 148, 86, 0.85)',
  earth: 'rgba(222, 166, 110, 0.78)',
  frost: 'rgba(155, 232, 255, 0.85)',
  rift: 'rgba(216, 148, 255, 0.85)',
  arcane: 'rgba(148, 235, 255, 0.85)',
  solar: 'rgba(255, 240, 150, 0.9)',
  summon: 'rgba(190, 210, 255, 0.82)',
  holy: 'rgba(255, 234, 158, 0.88)',
  light: 'rgba(182, 252, 232, 0.86)',
  econ: 'rgba(255, 218, 114, 0.88)',
};

function drawTowerPlinth(ctx, tower, def) {
  const tier = Math.max(1, Math.min(4, (tower.level || 1) + (tower.branch === 'B' ? 1 : 0)));
  const rim = ELEMENT_RIM_COLOR[def.element] || 'rgba(255,230,185,0.45)';

  // Soft layered contact shadow under plinth (no per-frame canvas readbacks)
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(tower.x, tower.y + 13, 22, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(tower.x, tower.y + 12, 17, 6.5, 0, 0, TAU); ctx.fill();

  // Static plinth base across Tiers 1-4
  ctx.fillStyle = tier >= 3 ? '#26231e' : '#1e1d19';
  ctx.strokeStyle = tier >= 3 ? rim : 'rgba(255,230,185,0.34)';
  ctx.lineWidth = tier >= 3 ? 1.8 : 1.2;
  ctx.beginPath();
  if (tier >= 2) {
    // Octagonal reinforced dais for Tier 2+
    const r = tier >= 3 ? 18 : 16.5;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const px = tower.x + Math.cos(a) * r;
      const py = tower.y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.arc(tower.x, tower.y, 15.5, 0, TAU);
  }
  ctx.fill();
  ctx.stroke();

  if (tier >= 3) {
    // Tier 3A / 3B elemental rune ring on static plinth
    ctx.strokeStyle = def.color;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(tower.x, tower.y, 12.5, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawTower(ctx, tower, def, selected) {
  const color = def.color;
  const rim = ELEMENT_RIM_COLOR[def.element] || 'rgba(255,236,195,0.65)';

  // 1. Draw static plinth first (never rotates with turret head)
  drawTowerPlinth(ctx, tower, def);

  // 2. Draw rotating turret head with directional recoil along turret axis
  const recoilDist = (tower.recoil || 0) * 3.8;
  const rx = -Math.cos(tower.angle) * recoilDist;
  const ry = -Math.sin(tower.angle) * recoilDist;

  ctx.save();
  ctx.translate(tower.x + rx, tower.y + ry);
  ctx.rotate(tower.angle + Math.PI / 2);

  // Element rim-lighting arc on turret carriage
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 11.5, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.stroke();

  const blenderSprite = loadBlenderImage(blenderTowerRender(def.id));
  if (blenderSprite) {
    ctx.drawImage(blenderSprite, -24, -26, 48, 48);
  } else {
    ctx.fillStyle = color;
    if (def.shape === 'lob' || def.shape === 'cannon') {
      ctx.fillRect(-5, -21, 10, 23);
      ctx.beginPath(); ctx.arc(0, 3, 10, 0, TAU); ctx.fill();
    } else if (def.shape === 'rotary') {
      ctx.fillRect(-6, -24, 3, 24);
      ctx.fillRect(-1.5, -26, 3, 26);
      ctx.fillRect(3, -24, 3, 24);
      ctx.beginPath(); ctx.arc(0, 4, 9, 0, TAU); ctx.fill();
    } else if (def.shape === 'hammer') {
      ctx.fillRect(-10, -20, 20, 9);
      ctx.fillRect(-2.5, -11, 5, 17);
    } else if (def.shape === 'spire' || def.shape === 'coil' || def.shape === 'rift') {
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.lineTo(9, 7);
      ctx.lineTo(-9, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath(); ctx.arc(0, -8, 4, 0, TAU); ctx.fill();
    } else if (def.shape === 'sniper') {
      ctx.fillRect(-3, -27, 6, 30);
      ctx.beginPath(); ctx.arc(0, 5, 9, 0, TAU); ctx.fill();
    } else if (def.shape === 'holy') {
      ctx.fillRect(-4, -19, 8, 25);
      ctx.fillRect(-13, -8, 26, 7);
    } else if (def.shape === 'flame' || def.shape === 'vine') {
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(12, -4, 0, 9);
      ctx.quadraticCurveTo(-12, -4, 0, -24);
      ctx.fill();
    } else if (def.shape === 'banner') {
      ctx.fillRect(-2, -30, 4, 38);
      ctx.beginPath();
      ctx.moveTo(2, -29);
      ctx.lineTo(22, -22);
      ctx.lineTo(2, -12);
      ctx.closePath();
      ctx.fill();
    } else if (def.shape === 'lantern') {
      ctx.fillRect(-1.5, -30, 3, 14);
      ctx.beginPath();
      ctx.arc(0, -10, 8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(0, -10, 3.4, 0, TAU);
      ctx.fill();
    } else if (def.shape === 'monolith') {
      ctx.fillRect(-8, -22, 16, 30);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-8, -22, 16, 4);
      ctx.beginPath(); ctx.arc(0, -6, 4.5, 0, TAU); ctx.fill();
    } else if (def.shape === 'bell') {
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.quadraticCurveTo(13, -12, 11, 4);
      ctx.lineTo(-11, 4);
      ctx.quadraticCurveTo(-13, -12, 0, -26);
      ctx.fill();
      ctx.fillRect(-3, 4, 6, 6);
    } else if (def.shape === 'forge') {
      ctx.fillRect(-10, -12, 20, 20);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(7, -13);
      ctx.lineTo(-7, -13);
      ctx.closePath();
      ctx.fill();
    } else if (def.shape === 'eye') {
      ctx.beginPath();
      ctx.ellipse(0, -8, 14, 9, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#241a13';
      ctx.beginPath(); ctx.arc(0, -8, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = color;
      ctx.fillRect(-2, -30, 4, 12);
    } else if (def.shape === 'anchor') {
      ctx.fillRect(-2.5, -30, 5, 32);
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(0, 2, 12, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.fillRect(-10, -16, 20, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(0, -27, 4, 0, TAU); ctx.fill();
    } else if (def.shape === 'hourglass') {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(-12, -28); ctx.lineTo(12, -28); ctx.lineTo(0, -2); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12, 8); ctx.lineTo(12, 8); ctx.lineTo(0, -2); ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(0, -2, 3, 0, TAU); ctx.fill();
    } else if (def.shape === 'lance') {
      ctx.fillRect(-2.5, -29, 5, 34);
      ctx.beginPath();
      ctx.moveTo(0, -32); ctx.lineTo(8, -22); ctx.lineTo(-8, -22); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(230,248,255,0.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(9, -6); ctx.stroke();
    } else if (def.shape === 'pyre') {
      ctx.fillRect(-11, 2, 22, 8);
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.quadraticCurveTo(13, -8, 0, 6);
      ctx.quadraticCurveTo(-13, -8, 0, -28);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,244,200,0.75)';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.quadraticCurveTo(6, -8, 0, 2);
      ctx.quadraticCurveTo(-6, -8, 0, -18);
      ctx.fill();
    } else if (def.shape === 'twin') {
      ctx.fillRect(-9, -6, 18, 12);
      ctx.fillRect(-6.5, -22, 3, 18);
      ctx.fillRect(3.5, -22, 3, 18);
      ctx.beginPath(); ctx.arc(0, 4, 8, 0, TAU); ctx.fill();
    } else if (def.shape === 'tithe') {
      ctx.fillRect(-10, 0, 20, 8);
      ctx.beginPath(); ctx.arc(0, -9, 10, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,244,203,0.85)';
      ctx.beginPath(); ctx.arc(0, -9, 4, 0, TAU); ctx.fill();
    } else {
      ctx.fillRect(-4, -24, 8, 28);
      ctx.beginPath(); ctx.arc(0, 4, 9, 0, TAU); ctx.fill();
    }
  }

  // Directional muzzle flash cone on turret barrel tip
  if (tower.muzzleFlash > 0) {
    const a = Math.min(1, tower.muzzleFlash / 0.09);
    ctx.globalAlpha = a * 0.9;
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(-5 * a, -36 - 5 * a);
    ctx.lineTo(5 * a, -36 - 5 * a);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  if (tower.disabled > 0) {
    ctx.strokeStyle = 'rgba(255,120,90,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.arc(tower.x, tower.y, 20, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
  }

  if (selected) {
    ctx.strokeStyle = 'rgba(255,226,155,0.75)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(tower.x, tower.y, 24, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
  }
  for (let i = 0; i < tower.level; i += 1) {
    ctx.fillStyle = tower.branch === 'B' && i === 2 ? '#c77dff' : '#ffd166';
    ctx.beginPath(); ctx.arc(tower.x - 8 + i * 8, tower.y + 20, 2, 0, TAU); ctx.fill();
  }
}

function drawEnemy(ctx, enemy, time = 0) {
  const scale = enemy.boss ? 1.35 : 1;
  const r = enemy.radius;
  const pose = rigPoseFor(enemy.type, time + enemy.id * 0.37, { moving: !(enemy.stunTimer > 0), boss: enemy.boss });
  const x = enemy.x;
  const y = enemy.y + pose.bob * 0.5 - (enemy.aerial ? 9 : 0);
  const cloaked = enemy.stealth && !(enemy.revealedTimer > 0);
  const baseAlpha = cloaked ? 0.42 : 1;

  // Soft contact shadow on road
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(enemy.x, enemy.y + 9 * scale, 12 * scale, 4.8 * scale, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(enemy.x, enemy.y + 8 * scale, 9 * scale, 3.6 * scale, 0, 0, TAU); ctx.fill();

  // ── rig: legs / wisps, then arms, then the torso ────────────────────────
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = baseAlpha;
  ctx.strokeStyle = enemy.color;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.3, r * 0.22);
  if (pose.legs > 0) {
    for (let i = 0; i < Math.min(4, pose.legs); i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const back = i > 1 ? 0.55 : 1;
      const swing = pose.stride * side * r * 1.7 * back;
      ctx.globalAlpha = baseAlpha * (i > 1 ? 0.55 : 0.9);
      ctx.beginPath();
      ctx.moveTo(side * r * 0.36, r * 0.4);
      ctx.lineTo(side * r * 0.36 + swing, r * (1.15 + back * 0.1));
      ctx.stroke();
    }
  } else {
    ctx.globalAlpha = baseAlpha * 0.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, r * 0.35);
    ctx.quadraticCurveTo(0, r * 1.6 + Math.sin(time * 2) * 2, r * 0.5, r * 0.35);
    ctx.stroke();
  }
  ctx.globalAlpha = baseAlpha;
  if (pose.arms > 0) {
    for (const side of [-1, 1]) {
      const swing = pose.arm * side * r * 1.2;
      ctx.globalAlpha = baseAlpha * 0.75;
      ctx.beginPath();
      ctx.moveTo(side * r * 0.7, -r * 0.15);
      ctx.lineTo(side * r * 0.95 + swing, r * 0.45);
      ctx.stroke();
    }
    ctx.globalAlpha = baseAlpha;
  }

  ctx.fillStyle = enemy.hitFlash > 0 ? '#fff5dc' : enemy.color;
  ctx.strokeStyle = enemy.enrageTimer > 0 ? '#ff6a6a' : (enemy.boss ? '#ffe6a0' : 'rgba(16,18,18,0.8)');
  ctx.lineWidth = enemy.boss ? 2.2 : 1;
  ctx.beginPath();
  if (enemy.boss) {
    ctx.moveTo(0, -r - 2);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
  } else {
    ctx.arc(0, 0, r, 0, TAU);
  }
  ctx.fill();
  ctx.stroke();

  // Head and lit eye make the facing direction readable.
  const headX = Math.cos(enemy.angle) * r * 0.34;
  const headY = -r * 0.78 + pose.bob * 0.25;
  ctx.fillStyle = enemy.hitFlash > 0 ? '#fff5dc' : enemy.color;
  ctx.beginPath(); ctx.arc(headX, headY, r * 0.42, 0, TAU); ctx.fill();
  ctx.stroke();
  ctx.fillStyle = enemy.boss ? '#fff4c8' : 'rgba(255,240,214,0.85)';
  ctx.beginPath(); ctx.arc(headX + r * 0.18, headY - r * 0.05, Math.max(1.2, r * 0.12), 0, TAU); ctx.fill();
  ctx.restore();

  if (enemy.barrier > 0) {
    ctx.strokeStyle = 'rgba(99, 210, 232, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, enemy.radius + 4, 0, TAU); ctx.stroke();
  }
  if (enemy.slowTimer > 0) {
    ctx.strokeStyle = 'rgba(140,225,255,0.75)';
    ctx.beginPath(); ctx.arc(x, y, enemy.radius + 3, 0, TAU); ctx.stroke();
  }
  if (enemy.poisonTimer > 0) {
    ctx.fillStyle = 'rgba(126,210,90,0.75)';
    ctx.beginPath(); ctx.arc(x + 7, y - 9, 2.4, 0, TAU); ctx.fill();
  }
  if (enemy.markTimer > 0) {
    ctx.strokeStyle = 'rgba(178,240,222,0.8)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.arc(x, y, enemy.radius + 5, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (enemy.ward > 0) {
    const maxWard = resolveEnemyDef(enemy.type)?.ward || enemy.ward;
    ctx.strokeStyle = 'rgba(180,220,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, enemy.radius + 4, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, enemy.ward / maxWard));
    ctx.stroke();
  }
  if (enemy.burnDps > 0) {
    ctx.fillStyle = 'rgba(255,150,80,0.85)';
    ctx.beginPath(); ctx.arc(enemy.x - 7, enemy.y - 10, 2.4, 0, TAU); ctx.fill();
  }
  if (enemy.titheTimer > 0) {
    ctx.fillStyle = 'rgba(240,214,110,0.9)';
    ctx.beginPath(); ctx.arc(enemy.x + 8, enemy.y - 10, 2.2, 0, TAU); ctx.fill();
  }
  if (enemy.hp < enemy.maxHp || enemy.barrier > 0) {
    const width = enemy.boss ? 42 : 22;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(x - width / 2, y - enemy.radius - 12, width, enemy.boss ? 4 : 3);
    ctx.fillStyle = enemy.boss ? '#ffb45c' : '#d9685f';
    ctx.fillRect(x - width / 2, y - enemy.radius - 12, width * Math.max(0, enemy.hp / enemy.maxHp), enemy.boss ? 4 : 3);
    if (enemy.maxBarrier > 0 && enemy.barrier > 0) {
      ctx.fillStyle = '#63d2e8';
      ctx.fillRect(x - width / 2, y - enemy.radius - 15, width * Math.max(0, enemy.barrier / enemy.maxBarrier), 2);
    }
  }
}

export function renderWaveDefense(ctx, match, { width = WAVE_DEFENSE_WORLD_W, height = WAVE_DEFENSE_WORLD_H, time = 0 } = {}) {
  if (!ctx) return;
  ctx.clearRect(0, 0, width, height);
  if (!match) return;
  const map = match.map;
  const background = buildBackground(map, width, height);
  if (background) ctx.drawImage(background, 0, 0, width, height);
  else {
    ctx.fillStyle = map.theme.ground;
    ctx.fillRect(0, 0, width, height);
  }

  const selected = match.slots[match.selectedSlot];
  const selectedTower = selected ? match.towers.find((tower) => tower.id === selected.towerId) : null;
  if (selectedTower) {
    const stats = towerStats(selectedTower, match);
    ctx.fillStyle = 'rgba(255,224,160,0.035)';
    ctx.beginPath(); ctx.arc(selectedTower.x, selectedTower.y, stats.range, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,224,160,0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(selectedTower.x, selectedTower.y, stats.range, 0, TAU); ctx.stroke();
  }

  const buildDef = resolveTowerDef(match.buildTowerId);
  for (const slot of match.slots) {
    if (slot.towerId !== null) continue;
    const affordable = match.phase !== 'ended' && match.gold >= (buildDef?.cost || 0);
    ctx.strokeStyle = affordable ? 'rgba(160,220,150,0.55)' : 'rgba(210,190,150,0.2)';
    ctx.lineWidth = match.selectedSlot === slot.index ? 2 : 1;
    ctx.beginPath(); ctx.arc(slot.x, slot.y, 18, 0, TAU); ctx.stroke();
    if (match.selectedSlot === slot.index) {
      ctx.fillStyle = 'rgba(255,220,150,0.1)';
      ctx.beginPath(); ctx.arc(slot.x, slot.y, 18, 0, TAU); ctx.fill();
    }
  }

  const castle = match.castle;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(castle.x - 52, castle.y - 68, 104, 7);
  ctx.fillStyle = castle.hp / castle.maxHp > 0.35 ? '#d8bc6c' : '#e06158';
  ctx.fillRect(castle.x - 52, castle.y - 68, 104 * Math.max(0, castle.hp / castle.maxHp), 7);
  if (castle.flash > 0) {
    ctx.fillStyle = `rgba(255,90,70,${Math.min(0.45, castle.flash)})`;
    ctx.fillRect(castle.x - 70, castle.y - 70, 140, 140);
  }

  for (const tower of match.towers) {
    const def = resolveTowerDef(tower.towerId);
    if (def) drawTower(ctx, tower, def, selectedTower === tower);
  }

  for (const p of match.projectiles) {
    if (Array.isArray(p.trail) && p.trail.length > 1) {
      for (let i = 1; i < p.trail.length; i += 1) {
        const a = i / p.trail.length;
        ctx.globalAlpha = a * 0.48;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, (p.splash ? 3 : 2) * a);
        ctx.beginPath();
        ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = p.color;
    ctx.lineWidth = p.splash ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(p.lastX, p.lastY);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.splash ? 3 : 2, 0, TAU); ctx.fill();
  }

  // Hourglass slow fields & Reveal Lantern true-sight rings
  for (const tower of match.towers) {
    if (tower.disabled > 0) continue;
    const stats = towerStats(tower, match);
    if (stats?.field) {
      ctx.fillStyle = 'rgba(200,180,255,0.045)';
      ctx.beginPath(); ctx.arc(tower.x, tower.y, stats.field.radius, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(200,180,255,0.28)';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.arc(tower.x, tower.y, stats.field.radius, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (stats?.revealRadius > 0) {
      ctx.strokeStyle = 'rgba(169,230,214,0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.arc(tower.x, tower.y, stats.revealRadius, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  for (const enemy of match.enemies) {
    if (enemy.dead) continue;
    drawEnemy(ctx, enemy, time);
  }

  for (const effect of match.effects) {
    const t = Math.max(0, effect.life / effect.maxLife);
    ctx.strokeStyle = effect.color;
    ctx.globalAlpha = t;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(effect.x, effect.y, effect.radius * (1.15 - t * 0.6), 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (Array.isArray(match.particles) && match.particles.length) {
    for (const p of match.particles) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = p.glow ? t * 0.9 : t * 0.6;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.8, p.size * (0.4 + t * 0.6)), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (match.phase === 'prep' && match.wave < match.totalWaves) {
    ctx.fillStyle = 'rgba(4,8,8,0.55)';
    ctx.fillRect(width / 2 - 118, 66, 236, 44);
    ctx.strokeStyle = 'rgba(255,220,160,0.24)';
    ctx.strokeRect(width / 2 - 118, 66, 236, 44);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4dfb6';
    ctx.font = '700 10px sans-serif';
    ctx.fillText(match.infinitower
      ? `INFINITOWER · GELOMBANG ${match.wave + 1} · T${infinitowerTierFor(match.wave + 1)}`
      : match.endless ? `TANPA AKHIR · GELOMBANG ${match.wave + 1}` : `GELOMBANG ${match.wave + 1} / ${match.totalWaves}`, width / 2, 83);
    ctx.fillStyle = '#9fc5a3';
    ctx.font = '700 8px sans-serif';
    ctx.fillText(`MULAI DALAM ${Math.max(0, match.prepTimer).toFixed(1)} DETIK`, width / 2, 99);
  }

  if (match.phase === 'wave' && match.enemies.length === 0 && match.spawnCursor < match.spawnQueue.length) {
    ctx.fillStyle = 'rgba(255,220,160,0.5)';
    ctx.font = '700 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PASUKAN BERGERAK MENUJU GERBANG', width / 2, 88);
  }

  // A shared clock keeps waves visibly alive while the DOM HUD updates at 8 Hz.
  if (match.phase === 'wave') {
    const pulse = 0.4 + Math.sin(time * 4) * 0.12;
    ctx.fillStyle = `rgba(255,186,105,${pulse})`;
    ctx.beginPath(); ctx.arc(18, 18, 3, 0, TAU); ctx.fill();
  }
}

// ── Scrollable Tower Dock UI Controller ────────────────────────────────────
/**
 * Mounts the v0.48.0 Scrollable Tower Dock into `container` with:
 * - Sticky category filter tabs (All, Single, AoE, Control, Support, Econ)
 * - Dirty-checked tower cards (affordability updated only on Ash threshold changes)
 * - Top/bottom scroll fade masks
 * - Wheel zoom prevention, touch drag-scroll + tap-to-select ghost, keyboard paging (Q/E or [/])
 * - Mobile drawer toggle exposing `.defense-drawer-open` + `--defense-drawer-offset`
 */
export function mountDefenseTowerDock({
  container,
  battleEl = null,
  getMatch = () => null,
  onSelectTower = null,
  onArmGhost = null,
  catalog = DEFENSE_TOWERS,
  bindWindowKeys = true,
} = {}) {
  if (!container || typeof document === 'undefined') return null;

  let activeCategory = 'All';
  let drawerOpen = false;
  let ghostArmedTowerId = null;
  let lastGold = null;
  let lastSelectedId = null;
  let lastCardSig = '';
  const cardNodes = new Map();

  container.classList.add('defense-dock');
  container.innerHTML = '';

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'defense-dock-toggle';
  toggleBtn.setAttribute('aria-expanded', 'false');
  toggleBtn.textContent = 'TOWERS ▾';

  const header = document.createElement('div');
  header.className = 'defense-dock-header';
  const title = document.createElement('span');
  title.className = 'defense-dock-title';
  title.textContent = 'TOWER DOCK';
  const paging = document.createElement('div');
  paging.className = 'defense-dock-paging';
  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'defense-dock-page-btn';
  prevBtn.dataset.dockPage = '-1';
  prevBtn.title = 'Previous Category (Q / [)';
  prevBtn.textContent = 'Q';
  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'defense-dock-page-btn';
  nextBtn.dataset.dockPage = '1';
  nextBtn.title = 'Next Category (E / ])';
  nextBtn.textContent = 'E';
  paging.append(prevBtn, nextBtn);
  header.append(title, paging);

  const body = document.createElement('div');
  body.className = 'defense-dock-body';

  const tabsEl = document.createElement('div');
  tabsEl.className = 'defense-dock-tabs';
  tabsEl.setAttribute('role', 'tablist');
  for (const cat of DEFENSE_TOWER_CATEGORIES) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = `defense-dock-tab${cat === activeCategory ? ' active' : ''}`;
    tab.dataset.dockCategory = cat;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', cat === activeCategory ? 'true' : 'false');
    tab.textContent = cat;
    tabsEl.appendChild(tab);
  }

  const scrollEl = document.createElement('div');
  scrollEl.className = 'defense-dock-scroll';

  const ghostBanner = document.createElement('div');
  ghostBanner.className = 'defense-dock-ghost';

  body.append(tabsEl, scrollEl, ghostBanner);
  container.append(toggleBtn, header, body);

  const filteredTowers = () => (
    activeCategory === 'All'
      ? catalog
      : catalog.filter((t) => categorizeDefenseTower(t) === activeCategory)
  );

  const updateScrollMasks = () => {
    const top = scrollEl.scrollTop > 2;
    const bottom = scrollEl.scrollTop + scrollEl.clientHeight < scrollEl.scrollHeight - 2;
    scrollEl.classList.toggle('fade-top', top);
    scrollEl.classList.toggle('fade-bottom', bottom);
  };

  const renderCards = () => {
    const list = filteredTowers();
    const sig = `${activeCategory}:${list.map((t) => t.id).join(',')}`;
    if (sig === lastCardSig) return;
    lastCardSig = sig;
    scrollEl.innerHTML = '';
    cardNodes.clear();

    list.forEach((tower, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'defense-dock-card';
      btn.dataset.wdTower = tower.id;
      btn.dataset.dockCategory = categorizeDefenseTower(tower);
      btn.style.setProperty('--tower-color', tower.color || '#d6b16f');

      const img = document.createElement('img');
      img.className = 'dd-thumb';
      img.alt = tower.name;
      img.src = blenderTowerRender(tower.id) || waveDefenseTowerIconDataUrl(tower.id);

      const meta = document.createElement('div');
      meta.className = 'dd-meta';
      const nameEl = document.createElement('span');
      nameEl.className = 'dd-name';
      nameEl.textContent = tower.name;
      const roleEl = document.createElement('span');
      roleEl.className = 'dd-role';
      const roleIcon = document.createElement('i');
      roleIcon.className = 'dd-role-icon';
      roleIcon.textContent = tower.roleIcon || tower.glyph || '•';
      const dpsVal = tower.damage > 0 ? `${Math.round(tower.damage * (tower.rate || 1))} DPS` : categorizeDefenseTower(tower);
      const roleText = document.createTextNode(dpsVal);
      roleEl.append(roleIcon, roleText);
      meta.append(nameEl, roleEl);

      const right = document.createElement('div');
      right.className = 'dd-right';
      const costBadge = document.createElement('span');
      costBadge.className = 'dd-cost';
      costBadge.textContent = String(tower.cost);
      right.appendChild(costBadge);
      const hk = idx < 9 ? String(idx + 1) : (tower.hotkey || '');
      if (hk && /^[1-9]$/.test(String(hk))) {
        const hkBadge = document.createElement('span');
        hkBadge.className = 'dd-hotkey';
        hkBadge.textContent = String(hk);
        right.appendChild(hkBadge);
      }

      btn.append(img, meta, right);
      scrollEl.appendChild(btn);
      cardNodes.set(tower.id, { btn, tower, costBadge, affordable: null, selected: null });
    });
    lastGold = null;
    lastSelectedId = null;
    updateScrollMasks();
  };

  const sync = (state = {}) => {
    const match = state.match || getMatch?.();
    const gold = state.gold ?? match?.gold ?? 0;
    const selectedId = state.buildTowerId ?? match?.buildTowerId ?? null;
    if (gold === lastGold && selectedId === lastSelectedId) return false;
    lastGold = gold;
    lastSelectedId = selectedId;

    let changed = false;
    for (const [id, entry] of cardNodes.entries()) {
      const cost = match ? towerBuildCost(match, entry.tower) : entry.tower.cost;
      const affordable = gold >= cost || Boolean(match?.sandbox?.infiniteAsh);
      const isSelected = id === selectedId;
      if (entry.costBadge.textContent !== String(cost)) {
        entry.costBadge.textContent = String(cost);
        changed = true;
      }
      if (entry.affordable !== affordable) {
        entry.affordable = affordable;
        entry.btn.classList.toggle('is-unaffordable', !affordable);
        entry.btn.classList.toggle('disabled', !affordable);
        changed = true;
      }
      if (entry.selected !== isSelected) {
        entry.selected = isSelected;
        entry.btn.classList.toggle('is-selected', isSelected);
        entry.btn.classList.toggle('active', isSelected);
        changed = true;
      }
    }
    return changed;
  };

  const setFilter = (category) => {
    if (!DEFENSE_TOWER_CATEGORIES.includes(category) || category === activeCategory) return activeCategory;
    activeCategory = category;
    tabsEl.querySelectorAll('.defense-dock-tab').forEach((tab) => {
      const active = tab.dataset.dockCategory === category;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    renderCards();
    sync();
    return activeCategory;
  };

  const pageCategory = (delta = 1) => {
    const idx = DEFENSE_TOWER_CATEGORIES.indexOf(activeCategory);
    const nextIdx = (idx + delta + DEFENSE_TOWER_CATEGORIES.length) % DEFENSE_TOWER_CATEGORIES.length;
    return setFilter(DEFENSE_TOWER_CATEGORIES[nextIdx]);
  };

  const setDrawerOpen = (open) => {
    drawerOpen = !!open;
    container.classList.toggle('is-open', drawerOpen);
    container.setAttribute('data-drawer-open', drawerOpen ? 'true' : 'false');
    toggleBtn.setAttribute('aria-expanded', drawerOpen ? 'true' : 'false');
    toggleBtn.textContent = drawerOpen ? 'TOWERS ▴' : 'TOWERS ▾';
    const root = document.documentElement;
    root.classList.toggle('defense-drawer-open', drawerOpen);
    root.classList.toggle('wd-drawer-open', drawerOpen);
    root.setAttribute?.('data-drawer-open', drawerOpen ? 'true' : 'false');
    root.style.setProperty('--defense-drawer-offset', drawerOpen ? '-264px' : '0px');
    root.style.setProperty('--av-boss-drawer-lift', drawerOpen ? '-264px' : '0px');
    if (document.body?.classList) document.body.classList.toggle('wd-drawer-open', drawerOpen);
    if (battleEl) {
      battleEl.classList.toggle('defense-drawer-open', drawerOpen);
      battleEl.classList.toggle('drawer-open', drawerOpen);
    }
    return drawerOpen;
  };

  const selectTower = (towerId, { armGhost = false } = {}) => {
    const match = getMatch?.();
    if (match) waveDefenseSelectTower(match, towerId);
    if (typeof onSelectTower === 'function') onSelectTower(towerId);
    if (armGhost) {
      ghostArmedTowerId = towerId;
      ghostBanner.textContent = `TAP LANE SLOT TO PLACE: ${resolveTowerDef(towerId)?.name || towerId}`;
      ghostBanner.classList.add('is-armed');
      if (typeof onArmGhost === 'function') onArmGhost(towerId);
    }
    sync({ buildTowerId: towerId });
  };

  let touchStartY = 0;
  let touchMoved = false;

  const onTouchStart = (e) => {
    touchStartY = e.touches?.[0]?.clientY ?? 0;
    touchMoved = false;
  };
  const onTouchMove = (e) => {
    const y = e.touches?.[0]?.clientY ?? touchStartY;
    if (Math.abs(y - touchStartY) > 6) touchMoved = true;
  };
  const onWheel = (e) => {
    // Prevent canvas map zoom while scrolling inside tower dock
    e.stopPropagation();
  };
  const onClick = (e) => {
    const pageBtn = e.target.closest('[data-dock-page]');
    if (pageBtn) {
      pageCategory(Number(pageBtn.dataset.dockPage) || 1);
      return;
    }
    const tabBtn = e.target.closest('[data-dock-category]');
    if (tabBtn && tabBtn.classList.contains('defense-dock-tab')) {
      setFilter(tabBtn.dataset.dockCategory);
      return;
    }
    if (e.target.closest('.defense-dock-toggle')) {
      setDrawerOpen(!drawerOpen);
      return;
    }
    const card = e.target.closest('.defense-dock-card');
    if (card && !touchMoved) {
      selectTower(card.dataset.wdTower, { armGhost: true });
    }
  };
  const onKeyDown = (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const key = e.key;
    if (key === 'q' || key === 'Q' || key === '[') pageCategory(-1);
    else if (key === 'e' || key === 'E' || key === ']') pageCategory(1);
    else if (/^[1-9]$/.test(key)) {
      const list = filteredTowers();
      const target = list[Number(key) - 1];
      if (target) selectTower(target.id, { armGhost: false });
    }
  };

  container.addEventListener('wheel', onWheel, { passive: true });
  scrollEl.addEventListener('scroll', updateScrollMasks, { passive: true });
  scrollEl.addEventListener('touchstart', onTouchStart, { passive: true });
  scrollEl.addEventListener('touchmove', onTouchMove, { passive: true });
  container.addEventListener('click', onClick);
  if (bindWindowKeys && typeof window !== 'undefined') window.addEventListener('keydown', onKeyDown);

  renderCards();
  sync();

  return {
    element: container,
    sync,
    setFilter,
    pageCategory,
    setDrawerOpen,
    toggleDrawer: () => setDrawerOpen(!drawerOpen),
    selectTower,
    getState: () => ({
      category: activeCategory,
      drawerOpen,
      ghostArmedTowerId,
      cardCount: cardNodes.size,
      fadeTop: scrollEl.classList.contains('fade-top'),
      fadeBottom: scrollEl.classList.contains('fade-bottom'),
    }),
    unmount: () => {
      container.removeEventListener('wheel', onWheel);
      scrollEl.removeEventListener('scroll', updateScrollMasks);
      scrollEl.removeEventListener('touchstart', onTouchStart);
      scrollEl.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('click', onClick);
      if (bindWindowKeys && typeof window !== 'undefined') window.removeEventListener('keydown', onKeyDown);
      setDrawerOpen(false);
      cardNodes.clear();
    },
  };
}
