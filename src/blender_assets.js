// Ashen Vow v0.49.0 — Blender 5.3.0 asset manifest, multi-angle 2D sprite
// atlases, lazy mode-pack loader, and explicit lifecycle disposal guard.
// All GLB models (LOD0 + 40-50% decimated LOD1 with packed WebP ORM+Albedo+
// Emissive), EEVEE renders, and 2D defense sprite atlases live under
// assets/blender/ and assets/sprites/defense/ (24 towers, 10 characters/bosses, 16 backdrops).

const withLod1 = (glb) => glb.replace(/\.glb$/, '_lod1.glb');

export const BLENDER_CHARACTER_ASSETS = [
  { id: 'sovereign_seraph', glb: './assets/blender/characters/sovereign_seraph.glb', lod1Glb: './assets/blender/characters/sovereign_seraph_lod1.glb', render: './assets/blender/renders/char_sovereign_seraph.png', bones: 12, clips: ['Idle', 'Walk', 'Attack'], role: 'Paid Class · Aurelia Sovereign' },
  { id: 'devilish_scum', glb: './assets/blender/characters/devilish_scum.glb', lod1Glb: './assets/blender/characters/devilish_scum_lod1.glb', render: './assets/blender/renders/char_devilish_scum.png', bones: 12, clips: ['Idle', 'Walk', 'Attack'], role: 'Arc IV Final Boss · The Devilish Scum' },
  { id: 'blank_author', glb: './assets/blender/characters/blank_author.glb', lod1Glb: './assets/blender/characters/blank_author_lod1.glb', render: './assets/blender/renders/char_blank_author.png', bones: 12, clips: ['Idle', 'Walk', 'Attack'], role: 'Unwritten Expanse Boss · The Blank Author' },
  { id: 'treaty_breaker', glb: './assets/blender/characters/treaty_breaker.glb', lod1Glb: './assets/blender/characters/treaty_breaker_lod1.glb', render: './assets/blender/renders/char_treaty_breaker.png', bones: 12, clips: ['Idle', 'Walk', 'Attack'], role: 'Arc V Final Boss · The Treaty-Breaker' },
];

// The six original campaign bosses. These are the first bosses a new player
// meets, so they get real rigged models (LOD0 + LOD1) and portrait renders.
export const BLENDER_BOSS_ASSETS = [
  { id: 'warden', kind: 'warden', glb: './assets/blender/characters/warden.glb', lod1Glb: './assets/blender/characters/warden_lod1.glb', render: './assets/blender/renders/char_warden.png', bones: 7, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · Sir Mordrake, The Fallen Warden' },
  { id: 'wyrm', kind: 'wyrm', glb: './assets/blender/characters/wyrm.glb', lod1Glb: './assets/blender/characters/wyrm_lod1.glb', render: './assets/blender/renders/char_wyrm.png', bones: 7, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · Vhael, The Ashen Wyrm' },
  { id: 'choir', kind: 'choir', glb: './assets/blender/characters/choir.glb', lod1Glb: './assets/blender/characters/choir_lod1.glb', render: './assets/blender/renders/char_choir.png', bones: 6, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · The Hollow Choir' },
  { id: 'oathbreaker', kind: 'oathbreaker', glb: './assets/blender/characters/oathbreaker.glb', lod1Glb: './assets/blender/characters/oathbreaker_lod1.glb', render: './assets/blender/renders/char_oathbreaker.png', bones: 7, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · The Oathbreaker' },
  { id: 'sporebound', kind: 'sporebound', glb: './assets/blender/characters/sporebound.glb', lod1Glb: './assets/blender/characters/sporebound_lod1.glb', render: './assets/blender/renders/char_sporebound.png', bones: 7, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · The Sporebound' },
  { id: 'root', kind: 'root', glb: './assets/blender/characters/root.glb', lod1Glb: './assets/blender/characters/root_lod1.glb', render: './assets/blender/renders/char_root.png', bones: 7, clips: ['Idle', 'Walk', 'Attack'], role: 'Kampanye · Root of the First Vow' },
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
  lod1Glb: `./assets/blender/towers/${id}_lod1.glb`,
  render: `./assets/blender/renders/tower_${id}.png`,
  bones: 2,
  clips: ['Idle', 'Fire'],
}));

export const DEFENSE_BOSS_IDS = [
  'bone_colossus', 'ember_wyrm', 'plague_matriarch', 'iron_warden', 'frost_titan',
  'ashen_sovereign', 'spiral_tyrant', 'lantern_devourer', 'spiral_choir',
  'vasska', 'orsella', 'malkor', 'hollow_choir', 'rift_sovereign',
];

export const DEFENSE_SPRITE_MANIFEST_URL = './assets/sprites/defense/manifest.json';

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
  frostglass_cathedral: 'frostglass',
  cinder_maw: 'cinder',
  hollow_meridian: 'astral',
  the_last_vow: 'ashfall',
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

// Tagged image cache so defense vs 3D assets can be disposed independently.
const _imgCache = new Map();
const _imgTags = new Map();

function inferImageTag(src) {
  if (!src) return 'other';
  if (src.includes('/tower_') || src.includes('bg_wavedefense') || src.includes('/sprites/defense/')) return 'defense';
  if (src.includes('/char_') || src.includes('/bg_')) return 'mode3d';
  return 'other';
}

export function loadBlenderImage(src, tag = null) {
  if (!src || typeof Image === 'undefined') return null;
  let img = _imgCache.get(src);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = src;
    _imgCache.set(src, img);
    _imgTags.set(src, tag || inferImageTag(src));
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

export function blenderBossGlb(kind, { lod = 0 } = {}) {
  const asset = blenderBossAsset(kind);
  if (!asset) return null;
  return lod >= 1 ? (asset.lod1Glb || withLod1(asset.glb)) : asset.glb;
}

export function blenderTowerRender(id) {
  return BLENDER_TOWER_MAP[id]?.render || null;
}

export function blenderTowerGlb(id, { lod = 0 } = {}) {
  const asset = BLENDER_TOWER_MAP[id];
  if (!asset) return null;
  return lod >= 1 ? (asset.lod1Glb || withLod1(asset.glb)) : asset.glb;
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

// ── Lazy 2D Defense Sprite Atlas Loader & Lifecycle Guard ──────────────────
const _defensePack = {
  state: 'idle', // idle | loading | ready | failed
  epoch: 0,
  promise: null,
  manifest: null,
  towersImage: null,
  bossesImage: null,
  bitmaps: new Set(),
  objectUrls: new Set(),
  error: null,
};

const _mode3dRenderers = new Set();
const _mode3dBitmaps = new Set();
const _mode3dObjectUrls = new Set();

export function registerMode3dRenderer(renderer) {
  if (renderer && typeof renderer.dispose === 'function') {
    _mode3dRenderers.add(renderer);
  }
  return renderer;
}

async function decodeAtlasBlob(blob, { createImageBitmapImpl, urlImpl, ImageImpl } = {}) {
  const createBitmap = createImageBitmapImpl ?? (typeof createImageBitmap === 'function' ? createImageBitmap : null);
  if (createBitmap) {
    const bitmap = await createBitmap(blob);
    _defensePack.bitmaps.add(bitmap);
    return { image: bitmap, url: null };
  }
  const urlApi = urlImpl ?? (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' ? URL : null);
  const Img = ImageImpl ?? (typeof Image !== 'undefined' ? Image : null);
  if (urlApi && Img) {
    const url = urlApi.createObjectURL(blob);
    _defensePack.objectUrls.add(url);
    const img = new Img();
    img.decoding = 'async';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('atlas image decode failed'));
      img.src = url;
    });
    return { image: img, url };
  }
  return { image: null, url: null };
}

export async function loadDefenseAssets(options = {}) {
  if (_defensePack.state === 'ready' && _defensePack.manifest) {
    return _defensePack;
  }
  if (_defensePack.state === 'loading' && _defensePack.promise) {
    return _defensePack.promise;
  }
  const fetchFn = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : null);
  if (!fetchFn) {
    _defensePack.state = 'failed';
    _defensePack.error = 'fetch unavailable';
    return _defensePack;
  }

  const baseDir = (options.baseUrl || './assets/sprites/defense/').replace(/\/?$/, '/');
  const epoch = ++_defensePack.epoch;
  _defensePack.state = 'loading';
  _defensePack.error = null;

  _defensePack.promise = (async () => {
    try {
      const mRes = await fetchFn(`${baseDir}manifest.json`, { cache: 'no-cache' });
      if (!mRes.ok) throw new Error(`manifest HTTP ${mRes.status}`);
      const manifest = await mRes.json();
      if (epoch !== _defensePack.epoch) return _defensePack;

      const loadSheet = async (sheetMeta, fallbackName) => {
        if (!sheetMeta) return null;
        const imgUrl = sheetMeta.image ? sheetMeta.image.replace(/^\.\/assets\/sprites\/defense\//, baseDir) : `${baseDir}${fallbackName}`;
        const res = await fetchFn(imgUrl, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`${fallbackName} HTTP ${res.status}`);
        const blob = await res.blob();
        if (epoch !== _defensePack.epoch) return null;
        const decoded = await decodeAtlasBlob(blob, options);
        if (epoch !== _defensePack.epoch) {
          decoded.image?.close?.();
          if (decoded.url && typeof URL !== 'undefined') URL.revokeObjectURL?.(decoded.url);
          return null;
        }
        return decoded.image;
      };

      const [towersImage, bossesImage] = await Promise.all([
        loadSheet(manifest.towers, 'towers_atlas.webp'),
        loadSheet(manifest.bosses, 'bosses_atlas.webp'),
      ]);
      if (epoch !== _defensePack.epoch) return _defensePack;

      _defensePack.manifest = manifest;
      _defensePack.towersImage = towersImage;
      _defensePack.bossesImage = bossesImage;
      _defensePack.state = 'ready';
      return _defensePack;
    } catch (err) {
      if (epoch === _defensePack.epoch) {
        _defensePack.state = 'failed';
        _defensePack.error = String(err?.message || err);
      }
      return _defensePack;
    } finally {
      if (epoch === _defensePack.epoch) {
        _defensePack.promise = null;
      }
    }
  })();

  return _defensePack.promise;
}

export function getDefenseAssetsState() {
  return {
    state: _defensePack.state,
    ready: _defensePack.state === 'ready',
    hasTowersAtlas: Boolean(_defensePack.towersImage),
    hasBossesAtlas: Boolean(_defensePack.bossesImage),
    towerCount: _defensePack.manifest?.towers ? Object.keys(_defensePack.manifest.towers.entries || {}).length : 0,
    bossCount: _defensePack.manifest?.bosses ? Object.keys(_defensePack.manifest.bosses.entries || {}).length : 0,
    error: _defensePack.error,
  };
}

export function pickSpriteAngleIndex(angleRad = 0) {
  const TAU = Math.PI * 2;
  const normalized = (((Number(angleRad) || 0) % TAU) + TAU) % TAU;
  return Math.round((normalized / TAU) * 8) % 8;
}

export function resolveDefenseSprite(kind, id) {
  if (_defensePack.state !== 'ready' || !_defensePack.manifest) return null;
  const category = kind === 'boss' || kind === 'bosses' ? 'bosses' : 'towers';
  const sheet = _defensePack.manifest[category];
  const image = category === 'bosses' ? _defensePack.bossesImage : _defensePack.towersImage;
  if (!sheet || !image) return null;
  const aliases = _defensePack.manifest.aliases?.[category] || {};
  const resolvedId = sheet.entries?.[id] ? id : aliases[id];
  const entry = resolvedId ? sheet.entries?.[resolvedId] : null;
  if (!entry) return null;
  return { id: resolvedId, image, sheet, entry };
}

function drawAtlasCell(ctx, image, cell, dx, dy, drawW, drawH) {
  ctx.drawImage(image, cell.x, cell.y, cell.w, cell.h, dx, dy, drawW, drawH);
}

/**
 * Render a pre-baked multi-angle defense tower from assets/sprites/defense/towers_atlas.webp.
 * Draws: contact shadow -> static plinth base -> quantized-angle turret head -> additive emissive glow.
 */
export function drawDefenseTowerSprite(ctx, id, options = {}) {
  if (!ctx) return false;
  const resolved = resolveDefenseSprite('towers', id);
  if (!resolved) return false;
  const {
    x = 0,
    y = 0,
    angle = 0,
    recoil = 0,
    emissive = 1,
    shadow = true,
    size = 48,
  } = options;
  const { image, entry } = resolved;
  const angleIdx = pickSpriteAngleIndex(angle);
  const half = size * 0.5;
  const rx = recoil ? -Math.cos(angle) * recoil * 2.6 : 0;
  const ry = recoil ? -Math.sin(angle) * recoil * 2.6 : 0;

  if (shadow && entry.shadow) {
    drawAtlasCell(ctx, image, entry.shadow, x - half, y - half, size, size);
  }
  if (entry.base) {
    drawAtlasCell(ctx, image, entry.base, x - half, y - half, size, size);
  }
  const turretCell = entry.turret?.[angleIdx];
  if (turretCell) {
    drawAtlasCell(ctx, image, turretCell, x - half + rx, y - half + ry, size, size);
  }
  const emCell = entry.emissive?.[angleIdx];
  if (emCell && emissive > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, Math.min(1, emissive));
    drawAtlasCell(ctx, image, emCell, x - half + rx, y - half + ry, size, size);
    ctx.restore();
  }
  return true;
}

/**
 * Render a pre-baked multi-angle defense boss from assets/sprites/defense/bosses_atlas.webp.
 */
export function drawDefenseBossSprite(ctx, id, options = {}) {
  if (!ctx) return false;
  const resolved = resolveDefenseSprite('bosses', id);
  if (!resolved) return false;
  const {
    x = 0,
    y = 0,
    angle = 0,
    emissive = 1,
    shadow = true,
    size = 64,
  } = options;
  const { image, entry } = resolved;
  const angleIdx = pickSpriteAngleIndex(angle);
  const half = size * 0.5;

  if (shadow && entry.shadow) {
    drawAtlasCell(ctx, image, entry.shadow, x - half, y - half, size, size);
  }
  const bodyCell = entry.turret?.[angleIdx] || entry.base;
  if (bodyCell) {
    drawAtlasCell(ctx, image, bodyCell, x - half, y - half, size, size);
  }
  const emCell = entry.emissive?.[angleIdx];
  if (emCell && emissive > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, Math.min(1, emissive));
    drawAtlasCell(ctx, image, emCell, x - half, y - half, size, size);
    ctx.restore();
  }
  return true;
}

function clearTaggedImages(tagToMatch) {
  let cleared = 0;
  for (const [src, tag] of Array.from(_imgTags.entries())) {
    if (tag !== tagToMatch) continue;
    const img = _imgCache.get(src);
    if (img) {
      try { img.src = ''; } catch { /* ignore */ }
    }
    _imgCache.delete(src);
    _imgTags.delete(src);
    cleared += 1;
  }
  return cleared;
}

export function disposeDefenseAssets(options = {}) {
  _defensePack.epoch += 1;
  let bitmapsClosed = 0;
  for (const bitmap of _defensePack.bitmaps) {
    try { bitmap?.close?.(); } catch { /* ignore */ }
    bitmapsClosed += 1;
  }
  _defensePack.bitmaps.clear();

  let urlsRevoked = 0;
  const urlApi = options.urlImpl ?? (typeof URL !== 'undefined' ? URL : null);
  for (const url of _defensePack.objectUrls) {
    try { urlApi?.revokeObjectURL?.(url); } catch { /* ignore */ }
    urlsRevoked += 1;
  }
  _defensePack.objectUrls.clear();

  const imagesCleared = clearTaggedImages('defense');
  _defensePack.manifest = null;
  _defensePack.towersImage = null;
  _defensePack.bossesImage = null;
  _defensePack.promise = null;
  _defensePack.error = null;
  _defensePack.state = 'idle';

  return { bitmapsClosed, urlsRevoked, imagesCleared };
}

export function disposeMode3dAssets(renderer = null, options = {}) {
  const targets = new Set(_mode3dRenderers);
  if (renderer) targets.add(renderer);
  let renderersDisposed = 0;
  const gpuTotals = { vaosDeleted: 0, buffersDeleted: 0, texturesDeleted: 0, programsDeleted: 0 };
  for (const r of targets) {
    if (typeof r?.dispose === 'function') {
      const res = r.dispose();
      if (res && typeof res === 'object') {
        gpuTotals.vaosDeleted += res.vaosDeleted || 0;
        gpuTotals.buffersDeleted += res.buffersDeleted || 0;
        gpuTotals.texturesDeleted += res.texturesDeleted || 0;
        gpuTotals.programsDeleted += res.programsDeleted || 0;
      }
      renderersDisposed += 1;
    }
    _mode3dRenderers.delete(r);
  }

  let bitmapsClosed = 0;
  for (const bitmap of _mode3dBitmaps) {
    try { bitmap?.close?.(); } catch { /* ignore */ }
    bitmapsClosed += 1;
  }
  _mode3dBitmaps.clear();

  let urlsRevoked = 0;
  const urlApi = options.urlImpl ?? (typeof URL !== 'undefined' ? URL : null);
  for (const url of _mode3dObjectUrls) {
    try { urlApi?.revokeObjectURL?.(url); } catch { /* ignore */ }
    urlsRevoked += 1;
  }
  _mode3dObjectUrls.clear();

  const imagesCleared = clearTaggedImages('mode3d');
  return { renderersDisposed, ...gpuTotals, bitmapsClosed, urlsRevoked, imagesCleared };
}

export function blenderAssetStats() {
  return {
    cachedImages: _imgCache.size,
    defenseState: _defensePack.state,
    defenseBitmaps: _defensePack.bitmaps.size,
    defenseObjectUrls: _defensePack.objectUrls.size,
    mode3dRenderers: _mode3dRenderers.size,
    mode3dBitmaps: _mode3dBitmaps.size,
    mode3dObjectUrls: _mode3dObjectUrls.size,
  };
}
