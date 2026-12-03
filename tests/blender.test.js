// Ashen Vow — Blender asset manifest tests (Update XXXVII extension).
// Pure Node: verifies the manifest covers the campaign bosses, every legacy
// room zone and the three non-campaign mode dioramas, and that every declared
// file is really committed. Rendering itself is exercised by
// `npm run smoke:blender` and `npm run assets:blender`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  BLENDER_CHARACTER_ASSETS,
  BLENDER_BOSS_ASSETS,
  BLENDER_TOWER_ASSETS,
  BLENDER_BACKDROP_ASSETS,
  BLENDER_SCENERY_ASSETS,
  DEFENSE_BOSS_IDS,
  blenderBackdropForMode,
  blenderBackdropForZone,
  blenderBackdropForRoom,
  blenderBossRender,
  blenderBossGlb,
  blenderTowerRender,
  blenderTowerGlb,
  loadDefenseAssets,
  getDefenseAssetsState,
  pickSpriteAngleIndex,
  resolveDefenseSprite,
  drawDefenseTowerSprite,
  drawDefenseBossSprite,
  disposeDefenseAssets,
  disposeMode3dAssets,
  blenderAssetStats,
} from '../src/blender_assets.js';
import { WebGL3D } from '../src/webgl3d.js';
import { ROOMS } from '../src/core.js';
import { parseGLB } from '../src/glb.js';
import {
  PORTRAIT_MODES,
  sanitizePortraitMode,
  portraitPresentation,
} from '../src/boss_portrait.js';

const root = fileURLToPath(new URL('..', import.meta.url).href);
const local = (declared) => root + declared.replace(/^\.\//, '');

test('Blender manifest ships six campaign bosses with rigs, clips and portraits', () => {
  assert.equal(BLENDER_BOSS_ASSETS.length, 6);
  const kinds = new Set(BLENDER_BOSS_ASSETS.map((asset) => asset.kind));
  for (const kind of ['warden', 'wyrm', 'choir', 'oathbreaker', 'sporebound', 'root']) {
    assert.ok(kinds.has(kind), `missing campaign boss ${kind}`);
    assert.ok(blenderBossRender(kind)?.endsWith(`char_${kind}.png`));
    const asset = BLENDER_BOSS_ASSETS.find((entry) => entry.kind === kind);
    assert.ok(asset.bones >= 6, `${kind} needs a real skeleton`);
    assert.deepEqual(asset.clips, ['Idle', 'Walk', 'Attack']);
  }
});

test('campaign boss GLBs expose Idle/Attack clips for the dialogue portrait', () => {
  for (const asset of BLENDER_BOSS_ASSETS) {
    const gltf = parseGLB(readFileSync(local(asset.glb)));
    const names = gltf.animationNames();
    assert.ok(names.includes('Idle'), `${asset.id} needs an Idle clip`);
    assert.ok(names.includes('Attack'), `${asset.id} needs an Attack clip`);
    const skin = gltf.getSkin(0);
    assert.ok(skin, `${asset.id} needs a skin`);
    // The dialogue portrait shader supports 16 joints.
    assert.ok(skin.jointCount <= 16, `${asset.id} has too many joints for the portrait shader`);
    assert.ok(gltf.getMesh(0)?.primitives?.length, `${asset.id} has no geometry`);
  }
});

test('every legacy campaign room boss has a Blender portrait', () => {
  const campaignBosses = [...new Set(ROOMS.map((room) => room.boss).filter(Boolean))];
  assert.ok(campaignBosses.length >= 6, 'the campaign still has its bosses');
  for (const kind of campaignBosses) {
    assert.ok(blenderBossRender(kind), `no Blender portrait for campaign boss ${kind}`);
  }
});

test('backdrops cover every legacy room zone and the main non-campaign modes', () => {
  assert.equal(Object.keys(BLENDER_BACKDROP_ASSETS).length, 16);
  // Legacy rooms resolve their zone through ROOM_ZONES, so not every room
  // carries `zone` inline; the backdrop lookup must still answer for all.
  for (const zone of ['ashen', 'mycelial', 'cinder', 'frostglass', 'cistern', 'faewood', 'court', 'rift', 'unwritten', 'ashfall', 'veil', 'eclipse', 'astral']) {
    assert.ok(blenderBackdropForZone(zone), `no backdrop for room zone ${zone}`);
  }
  for (const room of ROOMS) {
    assert.match(blenderBackdropForRoom(room), /\.png$/, `room ${room.id} has no backdrop`);
  }
  assert.match(blenderBackdropForMode('pirate'), /bg_pirate\.png$/);
  assert.match(blenderBackdropForMode('wavedefense'), /bg_wavedefense\.png$/);
  assert.match(blenderBackdropForMode('moba'), /bg_moba\.png$/);
  assert.equal(blenderBackdropForMode('unknown-mode'), null);
  assert.match(blenderBackdropForRoom(ROOMS[0]), /\.png$/);
  assert.match(blenderBackdropForRoom({ zone: 'faewood' }), /bg_faewood\.png$/);
  assert.match(blenderBackdropForRoom({ cistern: true, zone: 'cistern' }), /bg_cistern\.png$/);
});

test('portrait preference sanitizer accepts only auto, off and on', () => {
  assert.deepEqual(PORTRAIT_MODES, ['auto', 'off', 'on']);
  for (const mode of PORTRAIT_MODES) assert.equal(sanitizePortraitMode(mode), mode);
  for (const junk of [undefined, null, 'yes', 42, {}, []]) {
    assert.equal(sanitizePortraitMode(junk), 'auto', `junk ${String(junk)} must fall back to auto`);
  }
});

test('reduced motion freezes the GLB in auto, while off uses the PNG', () => {
  assert.deepEqual(portraitPresentation('auto', false), {
    mode: 'auto', use3d: true, animate: true, reduced: false,
  });
  assert.deepEqual(portraitPresentation('auto', true), {
    mode: 'auto', use3d: true, animate: false, reduced: true,
  });
  // An explicit ON wins over the system preference.
  assert.deepEqual(portraitPresentation('on', true), {
    mode: 'on', use3d: true, animate: true, reduced: true,
  });
  assert.deepEqual(portraitPresentation('off', false), {
    mode: 'off', use3d: false, animate: false, reduced: false,
  });
});

test('every declared Blender GLB and render is committed and valid', () => {
  const glbs = [...BLENDER_CHARACTER_ASSETS, ...BLENDER_BOSS_ASSETS, ...BLENDER_TOWER_ASSETS, ...BLENDER_SCENERY_ASSETS];
  const renders = [
    ...BLENDER_CHARACTER_ASSETS,
    ...BLENDER_BOSS_ASSETS,
    ...BLENDER_TOWER_ASSETS,
    ...Object.values(BLENDER_BACKDROP_ASSETS),
  ];
  for (const asset of glbs) {
    const file = local(asset.glb);
    const buffer = readFileSync(file);
    assert.ok(buffer.length > 4096, `${asset.glb} is suspiciously small`);
    assert.equal(buffer.toString('utf8', 0, 4), 'glTF', `${asset.glb} is not a GLB`);
  }
  for (const asset of renders) {
    assert.ok(statSync(local(asset.render)).size > 1024, `${asset.render} is missing or empty`);
  }
  // Tower ids are unique and the lookup returns the declared portrait.
  const ids = BLENDER_TOWER_ASSETS.map((asset) => asset.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.match(blenderTowerRender(ids[0]), new RegExp(`tower_${ids[0]}\\.png$`));
});

test('Blender bosses and towers ship LOD0/LOD1 budgets, packed WebP ORM textures, and stay <= 3.5 MiB active', () => {
  let lod0Bytes = 0;
  let lod1Bytes = 0;

  for (const asset of [...BLENDER_CHARACTER_ASSETS, ...BLENDER_BOSS_ASSETS]) {
    const lod0Buf = readFileSync(local(asset.glb));
    const lod1Buf = readFileSync(local(asset.lod1Glb));
    lod0Bytes += lod0Buf.length;
    lod1Bytes += lod1Buf.length;
    const g0 = parseGLB(lod0Buf);
    const g1 = parseGLB(lod1Buf);
    const s0 = g0.stats();
    const s1 = g1.stats();
    assert.ok(s0.triangles >= 1500 && s0.triangles <= 4000, `${asset.id} LOD0 tris ${s0.triangles} in [1500, 4000]`);
    const decimation = 1 - s1.triangles / s0.triangles;
    assert.ok(decimation >= 0.40 && decimation <= 0.50, `${asset.id} LOD1 decimation ${(decimation * 100).toFixed(1)}% in [40%, 50%]`);
    const comp = g0.compressionInfo();
    assert.ok(comp.images.length >= 3, `${asset.id} carries WebP Albedo + ORM + Emissive images`);
    assert.ok(comp.ormPackedMaterials >= 1, `${asset.id} binds packed ORM texture`);
    assert.ok(comp.images.every((img) => img.mimeType === 'image/webp'), `${asset.id} textures use WebP`);
    assert.ok(blenderBossGlb(asset.id, { lod: 1 })?.endsWith('_lod1.glb'));
  }

  for (const asset of BLENDER_TOWER_ASSETS) {
    const lod0Buf = readFileSync(local(asset.glb));
    const lod1Buf = readFileSync(local(asset.lod1Glb));
    lod0Bytes += lod0Buf.length;
    lod1Bytes += lod1Buf.length;
    const g0 = parseGLB(lod0Buf);
    const g1 = parseGLB(lod1Buf);
    const s0 = g0.stats();
    const s1 = g1.stats();
    assert.ok(s0.triangles >= 400 && s0.triangles <= 900, `${asset.id} LOD0 tris ${s0.triangles} in [400, 900]`);
    const decimation = 1 - s1.triangles / s0.triangles;
    assert.ok(decimation >= 0.40 && decimation <= 0.50, `${asset.id} LOD1 decimation ${(decimation * 100).toFixed(1)}% in [40%, 50%]`);
    const comp = g0.compressionInfo();
    assert.ok(comp.ormPackedMaterials >= 1 && comp.images.every((img) => img.mimeType === 'image/webp'));
    assert.ok(blenderTowerGlb(asset.id, { lod: 1 })?.endsWith('_lod1.glb'));
  }

  for (const asset of BLENDER_SCENERY_ASSETS) {
    lod0Bytes += statSync(local(asset.glb)).size;
  }

  const MAX_BUDGET = 3.5 * 1024 * 1024;
  assert.ok(lod0Bytes <= MAX_BUDGET, `Blender LOD0 footprint ${lod0Bytes} <= 3.5 MiB`);
  assert.ok(lod1Bytes <= MAX_BUDGET, `Blender LOD1 footprint ${lod1Bytes} <= 3.5 MiB`);
});

test('2D defense sprite atlases cover 24 towers & 14 bosses with lazy load, multi-angle draw, and disposal', async () => {
  disposeDefenseAssets();
  assert.equal(getDefenseAssetsState().state, 'idle', 'defense pack is not loaded on import');

  const manifestPath = local('./assets/sprites/defense/manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.format, 'image/webp');
  assert.equal(manifest.angles, 8);
  assert.deepEqual(manifest.layers, ['shadow', 'base', 'turret', 'emissive']);
  assert.ok(statSync(local(manifest.towers.image)).size > 10000);
  assert.ok(statSync(local(manifest.bosses.image)).size > 10000);
  for (const tower of BLENDER_TOWER_ASSETS) {
    assert.ok(manifest.towers.entries[tower.id], `towers_atlas includes ${tower.id}`);
  }
  for (const bossId of DEFENSE_BOSS_IDS) {
    assert.ok(manifest.bosses.entries[bossId], `bosses_atlas includes ${bossId}`);
  }

  const closedBitmaps = [];
  const fakeFetch = async (url) => {
    if (url.endsWith('manifest.json')) {
      return { ok: true, json: async () => manifest };
    }
    return { ok: true, blob: async () => ({ size: 1024, url }) };
  };
  const fakeCreateBitmap = async (blob) => {
    const bmp = { width: 1152, height: 1280, blob, closed: false, close() { this.closed = true; closedBitmaps.push(this); } };
    return bmp;
  };

  await loadDefenseAssets({ fetchImpl: fakeFetch, createImageBitmapImpl: fakeCreateBitmap });
  const readyState = getDefenseAssetsState();
  assert.equal(readyState.ready, true);
  assert.equal(readyState.towerCount, BLENDER_TOWER_ASSETS.length);
  assert.equal(readyState.bossCount, 14);
  assert.ok(resolveDefenseSprite('towers', 'ash_ballista')?.id === 'ballista', 'resolves Slice 2 tower alias');
  assert.ok(resolveDefenseSprite('bosses', 'vasska_iron_bellwarden')?.id === 'vasska', 'resolves Slice 2 boss alias');
  assert.equal(pickSpriteAngleIndex(0), 0);
  assert.equal(pickSpriteAngleIndex(Math.PI / 2), 2);
  assert.equal(pickSpriteAngleIndex(-Math.PI / 2), 6);

  const calls = [];
  const fakeCtx = {
    globalCompositeOperation: 'source-over',
    globalAlpha: 1,
    save() { calls.push({ op: 'save' }); },
    restore() { calls.push({ op: 'restore' }); },
    drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh) {
      calls.push({ op: 'drawImage', sx, sy, sw, sh, dx, dy, dw, dh, gco: this.globalCompositeOperation });
    },
  };
  assert.equal(drawDefenseTowerSprite(fakeCtx, 'ballista', { x: 100, y: 100, angle: Math.PI / 2, recoil: 0.5 }), true);
  const drawOps = calls.filter((c) => c.op === 'drawImage');
  assert.equal(drawOps.length, 4, 'draws shadow + base + turret + emissive');
  assert.equal(drawOps[3].gco, 'lighter', 'emissive layer composites additively');

  calls.length = 0;
  assert.equal(drawDefenseBossSprite(fakeCtx, 'vasska', { x: 200, y: 150, angle: 0 }), true);
  assert.equal(calls.filter((c) => c.op === 'drawImage').length, 3, 'draws boss shadow + body + emissive');

  const disposed = disposeDefenseAssets();
  assert.equal(disposed.bitmapsClosed, 2);
  assert.equal(closedBitmaps.filter((b) => b.closed).length, 2);
  assert.equal(getDefenseAssetsState().state, 'idle');
  assert.equal(drawDefenseTowerSprite(fakeCtx, 'ballista'), false);
});

test('WebGL3D.dispose and disposeMode3dAssets release all GPU handles on mode exit', () => {
  const deleted = { vaos: 0, buffers: 0, textures: 0, framebuffers: 0, renderbuffers: 0, programs: 0 };
  const fakeGl = {
    deleteVertexArray() { deleted.vaos += 1; },
    deleteBuffer() { deleted.buffers += 1; },
    deleteTexture() { deleted.textures += 1; },
    deleteFramebuffer() { deleted.framebuffers += 1; },
    deleteRenderbuffer() { deleted.renderbuffers += 1; },
    deleteProgram() { deleted.programs += 1; },
  };
  const renderer = new WebGL3D({ canvas: {} });
  renderer.gl = fakeGl;
  renderer.ready = true;
  renderer.emptyVao = {};
  renderer.detailTexture = {};
  renderer.textures.add({});
  renderer.shadow = { texture: {}, framebuffer: {} };
  renderer.hdr = { texture: {}, depth: {}, framebuffer: {} };
  renderer.msaaTarget = { color: {}, depth: {}, framebuffer: {} };
  renderer.ground = { vao: {}, buffers: [{}, {}], instanceBuffer: {} };
  renderer.models = { sera: { lods: [{ primitives: [{ vao: {}, buffers: [{}, {}], indexBuffer: {} }] }] } };
  renderer.props = { hut: { instanceBuffer: {}, primitives: [{ vao: {}, buffers: [{}], indexBuffer: {} }] } };
  renderer.programs = { skin: { program: {} }, post: { program: {} } };

  const stats = disposeMode3dAssets(renderer);
  assert.equal(stats.renderersDisposed, 1);
  assert.equal(deleted.vaos, 4);
  assert.equal(deleted.buffers, 9);
  assert.equal(deleted.textures, 4);
  assert.equal(deleted.framebuffers, 3);
  assert.equal(deleted.renderbuffers, 3);
  assert.equal(deleted.programs, 2);
  assert.equal(renderer.available, false);
  assert.equal(blenderAssetStats().mode3dRenderers, 0);
});
