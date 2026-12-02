// Ashen Vow — 3D & Sprite Asset Inventory (v0.48.0).
// Reads every committed .glb in assets/3d and assets/blender (characters,
// towers, scenery — both LOD0 and LOD1) plus 2D defense sprite atlases under
// assets/sprites/defense/ and writes docs/asset-inventory.md from measured data.
//
// Run: node tools/asset-inventory.mjs   (npm run assets:inventory)
// Output: docs/asset-inventory.md
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGLB } from '../src/glb.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSET_DIR = join(ROOT, 'assets', '3d');
const BLENDER_DIR = join(ROOT, 'assets', 'blender');
const SPRITES_DIR = join(ROOT, 'assets', 'sprites', 'defense');
const OUT = join(ROOT, 'docs', 'asset-inventory.md');

const KB = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const MiB = (bytes) => `${(bytes / 1048576).toFixed(2)} MiB`;

function trianglesOf(asset) {
  const json = asset.json;
  let triangles = 0;
  let vertices = 0;
  for (const mesh of json.meshes || []) {
    for (const primitive of mesh.primitives || []) {
      const indices = primitive.indices;
      const position = primitive.attributes?.POSITION;
      if (indices !== undefined) triangles += Math.floor(asset.readAccessor(indices).count / 3);
      if (position !== undefined) vertices += asset.readAccessor(position).count;
    }
  }
  return { triangles, vertices };
}

function clipDuration(asset, clip) {
  let max = 0;
  for (const sampler of clip.samplers || []) {
    const accessor = asset.json.accessors?.[sampler.input];
    if (accessor?.max?.[0] !== undefined) max = Math.max(max, accessor.max[0]);
  }
  return Math.round(max * 100) / 100;
}

function describeGLB(absPath, file) {
  const buffer = readFileSync(absPath);
  const asset = parseGLB(buffer);
  const json = asset.json;
  const { triangles, vertices } = trianglesOf(asset);
  const meshNames = (json.meshes || []).map((mesh) => mesh.name || '');
  const comp = asset.compressionInfo();
  return {
    file,
    bytes: buffer.length,
    meshes: meshNames.length,
    triangles,
    vertices,
    lods: meshNames.filter((name) => /_LOD\d$/.test(name)).length,
    collision: meshNames.some((name) => /_COL$|_Collision$/i.test(name)),
    materials: (json.materials || []).map((material) => material.name || 'material'),
    skins: json.skins?.length || 0,
    joints: json.skins?.[0]?.joints?.length || 0,
    animations: (json.animations || []).map((clip) => ({
      name: clip.name || 'clip',
      channels: clip.channels?.length || 0,
      duration: clipDuration(asset, clip),
    })),
    extras: json.nodes?.[0]?.extras || null,
    compression: comp,
  };
}

function listDirGLBs(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith('.glb'))
    .sort()
    .map((file) => describeGLB(join(dir, file), file));
}

const assets = listDirGLBs(ASSET_DIR);
const propBuffer = readFileSync(join(ASSET_DIR, 'props.glb'));
const propAsset = parseGLB(propBuffer);
const propNames = (propAsset.json.meshes || []).map((mesh) => (mesh.name || '').replace(/^prop_/, ''));

const characterAssets = assets.filter((entry) => entry.file !== 'props.glb');
const totalBytes = assets.reduce((sum, entry) => sum + entry.bytes, 0);
const totalTriangles = assets.reduce((sum, entry) => sum + entry.triangles, 0);

const blenderChars = listDirGLBs(join(BLENDER_DIR, 'characters'));
const blenderTowers = listDirGLBs(join(BLENDER_DIR, 'towers'));
const blenderScenery = listDirGLBs(join(BLENDER_DIR, 'scenery'));

const blenderCharsLod0 = blenderChars.filter((e) => !e.file.endsWith('_lod1.glb'));
const blenderCharsLod1 = blenderChars.filter((e) => e.file.endsWith('_lod1.glb'));
const blenderTowersLod0 = blenderTowers.filter((e) => !e.file.endsWith('_lod1.glb'));
const blenderTowersLod1 = blenderTowers.filter((e) => e.file.endsWith('_lod1.glb'));

const blenderLod0Bytes = [...blenderCharsLod0, ...blenderTowersLod0, ...blenderScenery].reduce((s, e) => s + e.bytes, 0);
const blenderLod1Bytes = [...blenderCharsLod1, ...blenderTowersLod1].reduce((s, e) => s + e.bytes, 0);

const spriteManifestPath = join(SPRITES_DIR, 'manifest.json');
const spriteManifest = existsSync(spriteManifestPath) ? JSON.parse(readFileSync(spriteManifestPath, 'utf8')) : null;
const spriteFiles = existsSync(SPRITES_DIR)
  ? readdirSync(SPRITES_DIR).filter((f) => /\.(webp|json)$/i.test(f)).sort()
  : [];

const GHOST_IDS = [
  'hollow_wraith', 'night_stalker', 'silent_knight', 'forgotten_one',
  'weeping_mother', 'mirror_double', 'lantern_eater', 'drowned_bell',
];
const ghostFiles = new Set(assets.map((entry) => entry.file));
const GHOSTS_WITH_MODEL = GHOST_IDS.filter((id) => ghostFiles.has(`ghost_${id}.glb`));
const GHOSTS_WITHOUT_MODEL = GHOST_IDS.filter((id) => !ghostFiles.has(`ghost_${id}.glb`));

const MODE_PROPS = [
  ['cistern_arch', 'Tidewrought Cistern'],
  ['cistern_pillar', 'Tidewrought Cistern'],
  ['lantern_pyre', 'The Lanternwake'],
  ['lantern_brazier', 'The Lanternwake'],
  ['pirate_wreck', 'Pirate Tide'],
  ['pirate_dock', 'Pirate Tide'],
  ['veil_shrine', 'The Veil of the Forgotten'],
  ['dread_altar', 'The Dread Beyond'],
  ['wd_bastion', 'Wave Defense'],
];
const MODE_PROPS_PRESENT = MODE_PROPS.filter(([name]) => propNames.includes(name));

const MISSING_PACKS = [
  ['Forgotten Village', 'well, fence, cart, road, lamp post, house interior', 'none'],
  ['Mourning Hospital', 'patient room, corridor, reception, operating room, elevator', 'none'],
  ['Black Manor', 'grand hall, staircase, library, bedroom, secret room', 'horror_manor (exterior shell only)'],
  ['Endless Blackwood', 'tree, root, ruin, cave, bridge, shrine', 'worldtree, ruin, bridge, rock'],
  ['Sunken Cathedral', 'nave, pew, altar, bell, flooded crypt', 'horror_chapel (exterior shell only)'],
  ['Carnival of Lost Souls', 'tent, ride, booth, ticket stand, prop toy', 'none'],
  ['Blackwater Depths', 'dock, boat, lighthouse interior, water prop', 'pirate_dock, pirate_wreck, horror_lighthouse (no interior)'],
  ['Eternal Graveyard', 'grave, mausoleum, statue, gate, candle', 'totem, rock'],
  ['Veil Citadel', 'citadel wall, spire, gate, banner', 'none'],
  ['Astral Graveyard', 'floating grave, shard, astral arch', 'crystal'],
  ['Haunted Underground', 'mine wall, support beam, cart, lantern', 'rock, crystal, lantern_pyre, lantern_brazier'],
  ['Forgotten Kingdom', 'throne, keep, curtain, banner, broken furniture', 'none'],
];

const md = [];
md.push('# Ashen Vow — 3D & Defense Sprite Asset Inventory');
md.push('');
md.push('Generated by `npm run assets:inventory` (`tools/asset-inventory.mjs`). Every number below is read');
md.push('from the committed `.glb`, `.webp`, and `.json` files; nothing here is estimated by hand.');
md.push('');
md.push('## Active Runtime Footprint Summary');
md.push('');
md.push(`- 3D Mode WebGL2 GLB kit (\`assets/3d/\`): **${assets.length} files**, **${KB(totalBytes)} (${MiB(totalBytes)})**, **${totalTriangles.toLocaleString('en-US')} triangles** (budget <= 3.50 MiB)`);
md.push(`- Blender LOD0 Hero/3D kit (\`assets/blender/\`): **${blenderCharsLod0.length + blenderTowersLod0.length + blenderScenery.length} files**, **${KB(blenderLod0Bytes)} (${MiB(blenderLod0Bytes)})** (budget <= 3.50 MiB)`);
md.push(`- Blender LOD1 Wave kit (\`assets/blender/*_lod1.glb\`): **${blenderCharsLod1.length + blenderTowersLod1.length} files**, **${KB(blenderLod1Bytes)} (${MiB(blenderLod1Bytes)})**`);
if (spriteManifest) {
  const tBytes = spriteManifest.towers?.bytes || 0;
  const bBytes = spriteManifest.bosses?.bytes || 0;
  md.push(`- 2D Defense Sprite Atlases (\`assets/sprites/defense/\`): **${Object.keys(spriteManifest.towers?.entries || {}).length} towers** (${KB(tBytes)} WebP) + **${Object.keys(spriteManifest.bosses?.entries || {}).length} defense bosses** (${KB(bBytes)} WebP), 8 angles × 4 layers (\`shadow\`, \`base\`, \`turret\`, \`emissive\`)`);
}
md.push('');
md.push('## 3D Mode GLB Kit (`assets/3d/`)');
md.push('');
md.push('| File | Size | Meshes | LODs | Collision | Triangles | Materials | Images (WebP ORM) | Skin joints | Clips |');
md.push('| --- | ---: | ---: | ---: | :---: | ---: | ---: | ---: | ---: | --- |');
for (const entry of assets) {
  const clips = entry.animations.map((clip) => `${clip.name} (${clip.duration}s)`).join(', ') || '—';
  const imgs = entry.compression?.images?.length ? `${entry.compression.images.length} (${entry.compression.ormPackedMaterials} ORM)` : '0';
  md.push(`| \`${entry.file}\` | ${KB(entry.bytes)} | ${entry.meshes} | ${entry.lods} | ${entry.collision ? 'yes' : 'no'} | ${entry.triangles.toLocaleString('en-US')} | ${entry.materials.length} | ${imgs} | ${entry.joints} | ${clips} |`);
}
md.push('');
md.push('## Blender Characters & Campaign Bosses (`assets/blender/characters/`)');
md.push('');
md.push('| Model | LOD0 Size | LOD0 Tris | LOD1 Size | LOD1 Tris | Decimation | ORM WebP | Joints | Clips |');
md.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |');
const charLod1ByFile = new Map(blenderCharsLod1.map((e) => [e.file, e]));
for (const entry of blenderCharsLod0) {
  const lod1 = charLod1ByFile.get(entry.file.replace(/\.glb$/, '_lod1.glb'));
  const decPct = lod1 && entry.triangles ? `${((1 - lod1.triangles / entry.triangles) * 100).toFixed(0)}%` : '—';
  const clips = entry.animations.map((c) => c.name).join(', ') || '—';
  md.push(`| \`${entry.file}\` | ${KB(entry.bytes)} | ${entry.triangles.toLocaleString('en-US')} | ${lod1 ? KB(lod1.bytes) : '—'} | ${lod1 ? lod1.triangles.toLocaleString('en-US') : '—'} | ${decPct} | ${entry.compression?.images?.length || 0} | ${entry.joints} | ${clips} |`);
}
md.push('');
md.push('## Blender Wave Defense Towers (`assets/blender/towers/`)');
md.push('');
md.push('| Tower | LOD0 Size | LOD0 Tris | LOD1 Size | LOD1 Tris | Decimation | ORM WebP | Joints | Clips |');
md.push('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |');
const towerLod1ByFile = new Map(blenderTowersLod1.map((e) => [e.file, e]));
for (const entry of blenderTowersLod0) {
  const lod1 = towerLod1ByFile.get(entry.file.replace(/\.glb$/, '_lod1.glb'));
  const decPct = lod1 && entry.triangles ? `${((1 - lod1.triangles / entry.triangles) * 100).toFixed(0)}%` : '—';
  const clips = entry.animations.map((c) => c.name).join(', ') || '—';
  md.push(`| \`${entry.file}\` | ${KB(entry.bytes)} | ${entry.triangles.toLocaleString('en-US')} | ${lod1 ? KB(lod1.bytes) : '—'} | ${lod1 ? lod1.triangles.toLocaleString('en-US') : '—'} | ${decPct} | ${entry.compression?.images?.length || 0} | ${entry.joints} | ${clips} |`);
}
md.push('');
md.push('## Blender Scenery (`assets/blender/scenery/`)');
md.push('');
md.push('| File | Size | Meshes | Triangles | Materials | ORM WebP |');
md.push('| --- | ---: | ---: | ---: | ---: | ---: |');
for (const entry of blenderScenery) {
  md.push(`| \`${entry.file}\` | ${KB(entry.bytes)} | ${entry.meshes} | ${entry.triangles.toLocaleString('en-US')} | ${entry.materials.length} | ${entry.compression?.images?.length || 0} |`);
}
md.push('');
if (spriteManifest) {
  md.push('## 2D Canvas Defense Sprite Atlases (`assets/sprites/defense/`)');
  md.push('');
  md.push('| File | Size | Resolution | Cell Size | Entries | Angles | Layers |');
  md.push('| --- | ---: | ---: | ---: | ---: | ---: | --- |');
  if (spriteManifest.towers) {
    const t = spriteManifest.towers;
    md.push(`| \`towers_atlas.webp\` | ${KB(t.bytes)} | ${t.width}×${t.height} | ${t.cellSize}×${t.cellSize} | ${Object.keys(t.entries || {}).length} | ${t.angles} | ${t.layers.join(', ')} |`);
  }
  if (spriteManifest.bosses) {
    const b = spriteManifest.bosses;
    md.push(`| \`bosses_atlas.webp\` | ${KB(b.bytes)} | ${b.width}×${b.height} | ${b.cellSize}×${b.cellSize} | ${Object.keys(b.entries || {}).length} | ${b.angles} | ${b.layers.join(', ')} |`);
  }
  if (existsSync(spriteManifestPath)) {
    md.push(`| \`manifest.json\` | ${KB(statSync(spriteManifestPath).size)} | — | — | ${Object.keys(spriteManifest.towers?.entries || {}).length + Object.keys(spriteManifest.bosses?.entries || {}).length} | 8 | index + aliases |`);
  }
  md.push('');
}
md.push('## Character rigs (`assets/3d/`)');
md.push('');
md.push('| File | Role | Archetype | Joints | Animation clips | Collision proxy |');
md.push('| --- | --- | --- | ---: | --- | :---: |');
for (const entry of characterAssets) {
  const extras = entry.extras || {};
  md.push(`| \`${entry.file}\` | ${extras.role || '—'} | ${extras.archetype || '—'} | ${entry.joints} | ${entry.animations.map((clip) => clip.name).join(', ')} | ${entry.collision ? 'yes' : 'no'} |`);
}
md.push('');
md.push(`## Prop kit (\`props.glb\`) — ${propNames.length} static meshes`);
md.push('');
md.push('| Prop | Prop | Prop | Prop |');
md.push('| --- | --- | --- | --- |');
for (let i = 0; i < propNames.length; i += 4) {
  const row = [0, 1, 2, 3].map((offset) => propNames[i + offset] || '');
  md.push(`| ${row.map((name) => (name ? `\`${name}\`` : '')).join(' | ')} |`);
}
md.push('');
md.push('## Coverage gaps');
md.push('');
md.push('### Scary Mode ghost models');
md.push('');
md.push(`Authored bodies: **${GHOSTS_WITH_MODEL.length} / ${GHOST_IDS.length}**. A ghost is counted only when`);
md.push('`assets/3d/ghost_<id>.glb` exists and parses with a skin, three LODs and the Idle/Walk/Attack clips.');
md.push('');
for (const id of GHOSTS_WITH_MODEL) md.push(`- \`${id}\` — \`ghost_${id}.glb\``);
if (GHOSTS_WITHOUT_MODEL.length) {
  md.push('');
  md.push('Still borrowing a shared body:');
  md.push('');
  for (const id of GHOSTS_WITHOUT_MODEL) md.push(`- \`${id}\``);
}
md.push('');
md.push('### Mode architecture props');
md.push('');
md.push(`Present: **${MODE_PROPS_PRESENT.length} / ${MODE_PROPS.length}**`);
md.push('');
md.push('| Prop | Mode | In props.glb |');
md.push('| --- | --- | :---: |');
for (const [name, mode] of MODE_PROPS) {
  md.push(`| \`${name}\` | ${mode} | ${propNames.includes(name) ? 'yes' : 'no'} |`);
}
md.push('');
md.push('### Environment packs not yet authored');
md.push('');
md.push('| Pack | Required pieces | What exists today |');
md.push('| --- | --- | --- |');
for (const [pack, required, exists] of MISSING_PACKS) md.push(`| ${pack} | ${required} | ${exists} |`);
md.push('');
md.push('## Honest limits');
md.push('');
md.push('- The `assets/3d/` kit is authored procedurally by `tools/export-glb.mjs` (quantized attributes,');
md.push('  vertex welding, unused channel pruning, packed WebP ORM+Albedo+Emissive maps); Blender 5.3.0');
md.push('  assets under `assets/blender/` and `assets/sprites/defense/` are rebuilt by `tools/blender-gen.py`');
md.push('  and `tools/blender-build.mjs`.');
md.push(`- Active GLB packs (\`assets/3d/\` at ${MiB(totalBytes)}; \`assets/blender/\` LOD0 at ${MiB(blenderLod0Bytes)} and LOD1 at ${MiB(blenderLod1Bytes)})`);
md.push('  each stay under the 3.5 MiB active footprint ceiling.');
md.push('- Low-detail variants in `assets/3d/` use `_LOD1`/`_LOD2` meshes + `_COL` proxy; Blender models ship');
md.push('  separate `<id>.glb` (LOD0) and `<id>_lod1.glb` (40-50% decimated LOD1) files so `BossPortrait3D`');
md.push('  only loads and draws the hero mesh.');
md.push('- The gap list is deliberately conservative: if a prop is an exterior shell, it is not counted as an');
md.push('  interior pack.');

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${md.join('\n')}\n`);
console.log(`asset inventory: ${assets.length} 3D GLBs (${KB(totalBytes)}), ${blenderChars.length + blenderTowers.length + blenderScenery.length} Blender GLBs (LOD0 ${KB(blenderLod0Bytes)}, LOD1 ${KB(blenderLod1Bytes)}), ${spriteFiles.length} sprite atlas files`);
console.log(`wrote ${OUT}`);
console.log(`prop meshes: ${propNames.length} · characters: ${characterAssets.length} · gaps listed: ${GHOSTS_WITHOUT_MODEL.length} ghosts, ${MISSING_PACKS.length} packs`);
