// Ashen Vow — Blender asset smoke (Update XXXVII).
// Static, zero-dependency verification of the assets declared in
// src/blender_assets.js. It does not pretend to render the game: it proves the
// manifest and the committed files agree, which is what breaks first when a
// render is renamed or a GLB is not committed.
//
//   node tools/blender-smoke.mjs
//
// Exit code 0 means every declared file exists and is non-trivial.

import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';
import {
  BLENDER_CHARACTER_ASSETS,
  BLENDER_BOSS_ASSETS,
  BLENDER_TOWER_ASSETS,
  BLENDER_BACKDROP_ASSETS,
  BLENDER_SCENERY_ASSETS,
} from '../src/blender_assets.js';
import { WAVE_DEFENSE_TOWERS } from '../src/wavedefense.js';
import { ROOMS } from '../src/core.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const checks = [];

function record(ok, label, detail = '') {
  checks.push({ ok, label, detail });
  const mark = ok ? 'PASS' : 'FAIL';
  console.log(`${mark}  ${label}${detail ? ` — ${detail}` : ''}`);
}

async function expectFile(declared, minBytes, label) {
  const target = join(ROOT, declared.replace(/^\.\//, ''));
  try {
    const info = await stat(target);
    const ok = info.isFile() && info.size >= minBytes;
    record(ok, label, `${relative(ROOT, target).replace(/\\/g, '/')} · ${info.size} B`);
    return ok;
  } catch {
    record(false, label, `${declared} tidak ditemukan`);
    return false;
  }
}

const declared = [
  ...BLENDER_CHARACTER_ASSETS.flatMap((asset) => [
    { path: asset.glb, min: 4096, label: `char ${asset.id} · GLB` },
    { path: asset.render, min: 1024, label: `char ${asset.id} · render` },
  ]),
  ...BLENDER_BOSS_ASSETS.flatMap((asset) => [
    { path: asset.glb, min: 4096, label: `boss ${asset.id} · GLB` },
    { path: asset.render, min: 1024, label: `boss ${asset.id} · render` },
  ]),
  ...BLENDER_TOWER_ASSETS.flatMap((asset) => [
    { path: asset.glb, min: 2048, label: `tower ${asset.id} · GLB` },
    { path: asset.render, min: 1024, label: `tower ${asset.id} · render` },
  ]),
  ...Object.values(BLENDER_BACKDROP_ASSETS).map((asset) => ({ path: asset.render, min: 1024, label: `backdrop ${asset.id}` })),
  ...BLENDER_SCENERY_ASSETS.map((asset) => ({ path: asset.glb, min: 2048, label: `scenery ${asset.id}` })),
];

for (const entry of declared) await expectFile(entry.path, entry.min, entry.label);

// Manifest coverage: every playable tower needs both a model and a render.
const towerIds = new Set(BLENDER_TOWER_ASSETS.map((asset) => asset.id));
const missingTowers = WAVE_DEFENSE_TOWERS.map((tower) => tower.id).filter((id) => !towerIds.has(id));
record(missingTowers.length === 0, 'setiap menara Wave Defense punya model Blender', missingTowers.join(', ') || `${towerIds.size} menara`);

// Every original campaign boss needs a rigged model + portrait.
const bossIds = new Set(BLENDER_BOSS_ASSETS.map((asset) => asset.kind));
const campaignBosses = [...new Set(ROOMS.map((room) => room.boss).filter(Boolean))];
const missingBosses = campaignBosses.filter((kind) => !bossIds.has(kind));
record(missingBosses.length === 0, 'setiap bos kampanye punya model Blender', missingBosses.join(', ') || `${bossIds.size} bos`);

// Mode dioramas are addressed through the mode lookup, not by filename.
const modeBackdrops = ['pirate', 'wavedefense', 'moba'];
const missingModes = modeBackdrops.filter((id) => !BLENDER_BACKDROP_ASSETS[id]);
record(missingModes.length === 0, 'setiap mode utama punya latar Blender', missingModes.join(', ') || `${modeBackdrops.length} mode`);

// The GLB container must start with the glTF magic ("glTF").
let magicOk = true;
for (const asset of [...BLENDER_CHARACTER_ASSETS, ...BLENDER_BOSS_ASSETS, ...BLENDER_TOWER_ASSETS, ...BLENDER_SCENERY_ASSETS]) {
  try {
    const buffer = await readFile(join(ROOT, asset.glb.replace(/^\.\//, '')));
    if (buffer.length < 12 || buffer.toString('utf8', 0, 4) !== 'glTF') magicOk = false;
  } catch {
    magicOk = false;
  }
}
record(magicOk, 'semua GLB memakai header glTF yang valid');

const failures = checks.filter((entry) => !entry.ok);
console.log(`\n${checks.length - failures.length}/${checks.length} checks passed`);
if (failures.length) {
  console.error(`\n${failures.length} aset Blender belum siap:`);
  for (const failure of failures) console.error(`- ${failure.label} (${failure.detail})`);
  process.exitCode = 1;
}
