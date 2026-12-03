// Ashen Vow v0.48.0 — Blender 5.3.0 asset manifest & runtime image cache.
// 35 GLB models + 50 EEVEE renders live under assets/blender/. The models are
// authored by tools/blender-gen.py (headless bpy): 4 story characters, 6
// campaign bosses, 24 Wave Defense towers and the campaign citadel kit.
// Backdrops cover the campaign zones and the other playable modes.

export const BLENDER_CHARACTER_ASSETS = [
  { id: 'sovereign_seraph', glb: './assets/blender/characters/sovereign_seraph.glb', render: './assets/blender/renders/char_sovereign_seraph.png', bones: 12, clips: ['Idle', 'Walk', 'Attack'], role: 'Paid Class · Aurelia Sovereign' },
  { id: 'devilish_scum', glb: './assets/blender/characters/devilish_scum.glb', render: './assets/blender/renders/char_devilish_scum.png', bones: 12, clips: ['Idle', 'Walk', 'Attack'], role: 'Arc IV Final Boss · The Devilish Scum' },
  { id: 'blank_author', glb: './assets/blender/characters/blank_author.glb', render: './assets/blender/renders/char_blank_author.png', bones: 12, clips: ['Idle', 'Walk', 'Attack'], role: 'Unwritten Expanse Boss · The Blank Author' },
  { id: 'treaty_breaker', glb: './assets/blender/characters/treaty_breaker.glb', render: './assets/blender/renders/char_treaty_breaker.png', bones: 12, clips: ['Idle', 'Walk', 'Attack'], role: 'Arc V Final Boss · The Treaty-Breaker' },
];

// The six original campaign bosses. These are the first bosses a new player
// meets, so they get real rigged models and portrait renders.
export const BLENDER_BOSS_ASSETS = [
  { id: 'warden', kind: 'warden', glb: './assets/blender/characters/warden.glb', render: './assets/blender/renders/char_warden.png', bones: 7, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · Sir Mordrake, The Fallen Warden' },
  { id: 'wyrm', kind: 'wyrm', glb: './assets/blender/characters/wyrm.glb', render: './assets/blender/renders/char_wyrm.png', bones: 7, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · Vhael, The Ashen Wyrm' },
  { id: 'choir', kind: 'choir', glb: './assets/blender/characters/choir.glb', render: './assets/blender/renders/char_choir.png', bones: 6, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · The Hollow Choir' },
  { id: 'oathbreaker', kind: 'oathbreaker', glb: './assets/blender/characters/oathbreaker.glb', render: './assets/blender/renders/char_oathbreaker.png', bones: 7, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · The Oathbreaker' },
  { id: 'sporebound', kind: 'sporebound', glb: './assets/blender/characters/sporebound.glb', render: './assets/blender/renders/char_sporebound.png', bones: 7, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · The Sporebound' },
  { id: 'root', kind: 'root', glb: './assets/blender/characters/root.glb', render: './assets/blender/renders/char_root.png', bones: 7, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · Root of the First Vow' },
];

export const BLENDER_TOWER_IDS = [
  'ballista', 'catapult', 'mage_tower', 'frost_spire', 'cannon_tower',
  'trebuchet', 'flame_keep', 'poison_grove', 'tesla_coil', 'sniper_nest',
  'holy_chapel', 'rift_obelisk', 'vow_banner', 'spirit_lantern', 'echo_monolith',
  'grave_bell', 'ash_forge', 'watcher_eye', 'spiral_anchor', 'hourglass',
  'storm_lance', 'pyre_altar', 'twin_ballista', 'tithe_altar',
];

export const BLENDER_TOWER_ASSETS = BLENDER_TOWER_IDS.map((id) => ({
  id,
  glb: `./assets/blender/towers/${id}.glb`,
  render: `./assets/blender/renders/tower_${id}.png`,
  bones: 2,
  clips: ['Idle', 'Fire'],
}));

// One diorama per campaign zone plus the main non-campaign modes.
export const BLENDER_BACKDROP_ASSETS = {
  ashen: { id: 'ashen', render: './assets/blender/renders/bg_ashen.png', label: 'Ashen Hall Cathedral Diorama' },
  mycelial: { id: 'mycelial', render: './assets/blender/renders/bg_mycelial.png', label: 'Mycelial Hollow Spore Arches' },
  cinder: { id: 'cinder', render: './assets/blender/renders/bg_cinder.png', label: 'Cinder Foundry & Lava Cracks' },
  frostglass: { id: 'frostglass', render: './assets/blender/renders/bg_frostglass.png', label: 'Frostglass Crystal Cathedral' },
  cistern: { id: 'cistern', render: './assets/blender/renders/bg_cistern.png', label: 'Tidewrought Cistern Flooded Vaults' },
  faewood: { id: 'faewood', render: './assets/blender/renders/bg_faewood.png', label: 'Faewood Giant Mushroom Grove' },
  court: { id: 'court', render: './assets/blender/renders/bg_court.png', label: 'Hearthfall Hollow Court Hall' },
  rift: { id: 'rift', render: './assets/blender/renders/bg_rift.png', label: 'Arc IV Rift Crystal Spires' },
  unwritten: { id: 'unwritten', render: './assets/blender/renders/bg_unwritten.png', label: 'Unwritten Expanse Ink Monoliths' },
  ashfall: { id: 'ashfall', render: './assets/blender/renders/bg_ashfall.png', label: 'Arc V Ashfall Diplomatic Bridge' },
  pirate: { id: 'pirate', render: './assets/blender/renders/bg_pirate.png', label: 'Pirate Tide Open Sea & Flagship' },
  wavedefense: { id: 'wavedefense', render: './assets/blender/renders/bg_wavedefense.png', label: 'Wave Defense Last Rampart' },
  moba: { id: 'moba', render: './assets/blender/renders/bg_moba.png', label: 'Riftwar Three-Lane Battlefield' },
  veil: { id: 'veil', render: './assets/blender/renders/bg_veil.png', label: 'Veil of the Forgotten Haunted Manor' },
  eclipse: { id: 'eclipse', render: './assets/blender/renders/bg_eclipse.png', label: 'Eclipse of the Forgotten Gods Black Sun' },
  astral: { id: 'astral', render: './assets/blender/renders/bg_astral.png', label: 'Astral Dominion Observatory Ring' },
};

export const BLENDER_SCENERY_ASSETS = [
  { id: 'campaign_citadel', glb: './assets/blender/scenery/campaign_citadel.glb', role: 'Main Campaign 3D Cathedral Kit' },
];

// Zone id → backdrop id. Unknown biome zones deliberately fall back to the
// ashen diorama rather than a missing image.
const ZONE_BACKDROP = {
  ashen: 'ashen',
  mycelial: 'mycelial',
  cinder: 'cinder',
  frostglass: 'frostglass',
  cistern: 'cistern',
  faewood: 'faewood',
  fairy: 'faewood',
  court: 'court',
  hearthfall: 'court',
  glassorchard: 'court',
  hollowcourt: 'court',
  cinderworks: 'court',
  lastvigil: 'court',
  rift: 'rift',
  unwritten: 'unwritten',
  ashfall: 'ashfall',
  haunted: 'veil',
  veil: 'veil',
  dread: 'veil',
  scary: 'veil',
  eclipse: 'eclipse',
  astral: 'astral',
  obsidian_kingdom: 'eclipse',
  celestial_graveyard: 'eclipse',
  shattered_clockwork: 'eclipse',
  hollow_divinity: 'eclipse',
  eternal_eclipse: 'eclipse',
  throne_beyond_creation: 'eclipse',
  starfall_passage: 'astral',
  nebula_gardens: 'astral',
  astral_observatory: 'astral',
  voidbound_citadel: 'astral',
  eternal_throne: 'astral',
};

const MODE_BACKDROP = {
  pirate: 'pirate',
  pirates: 'pirate',
  wavedefense: 'wavedefense',
  wave: 'wavedefense',
  moba: 'moba',
  riftwar: 'moba',
  veil: 'veil',
  eternal: 'veil',
  eclipse: 'eclipse',
  astral: 'astral',
};

const BLENDER_CHAR_MAP = Object.fromEntries(BLENDER_CHARACTER_ASSETS.map((a) => [a.id, a]));
const BLENDER_BOSS_MAP = Object.fromEntries(BLENDER_BOSS_ASSETS.map((a) => [a.id, a]));
const BLENDER_TOWER_MAP = Object.fromEntries(BLENDER_TOWER_ASSETS.map((a) => [a.id, a]));
const _imgCache = new Map();

export function loadBlenderImage(src) {
  if (!src || typeof Image === 'undefined') return null;
  let img = _imgCache.get(src);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = src;
    _imgCache.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function blenderCharacterRender(id) {
  return BLENDER_CHAR_MAP[id]?.render || null;
}

/** Portrait for most bosses: campaign bosses first, then story characters. */
export function blenderBossRender(kind) {
  return BLENDER_BOSS_MAP[kind]?.render || BLENDER_CHAR_MAP[kind]?.render || null;
}

export function blenderBossAsset(kind) {
  if (BLENDER_BOSS_MAP[kind]) return BLENDER_BOSS_MAP[kind];
  const story = BLENDER_CHAR_MAP[kind];
  return story ? { ...story, kind: story.id } : null;
}

export function blenderTowerRender(id) {
  return BLENDER_TOWER_MAP[id]?.render || null;
}

export function blenderBackdropForZone(zone) {
  const key = ZONE_BACKDROP[zone];
  return key && BLENDER_BACKDROP_ASSETS[key] ? BLENDER_BACKDROP_ASSETS[key].render : null;
}

export function blenderBackdropForMode(mode) {
  const key = MODE_BACKDROP[mode];
  return key && BLENDER_BACKDROP_ASSETS[key] ? BLENDER_BACKDROP_ASSETS[key].render : null;
}

export function blenderBackdropForRoom(room) {
  if (!room) return BLENDER_BACKDROP_ASSETS.ashen.render;
  if (room.ashfall) return BLENDER_BACKDROP_ASSETS.ashfall.render;
  if (room.unwritten) return BLENDER_BACKDROP_ASSETS.unwritten.render;
  if (room.rift) return BLENDER_BACKDROP_ASSETS.rift.render;
  if (room.cistern) return BLENDER_BACKDROP_ASSETS.cistern.render;
  const byZone = blenderBackdropForZone(room.zone);
  if (byZone) return byZone;
  if (room.id >= 8 && room.id < 14) return BLENDER_BACKDROP_ASSETS.mycelial.render;
  return BLENDER_BACKDROP_ASSETS.ashen.render;
}
