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
  blenderBackdropForMode,
  blenderBackdropForZone,
  blenderBackdropForRoom,
  blenderBossRender,
  blenderTowerRender,
} from '../src/blender_assets.js';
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
