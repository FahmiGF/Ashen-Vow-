// Ashen Vow — reproducible Blender asset build.
//
//   npm run assets:blender            # rebuild the whole set
//   npm run assets:blender -- warden  # rebuild one asset
//
// Finds Blender in BLENDER_BIN, on PATH, or in the default 5.3 install
// location, then runs tools/blender-gen.py headlessly. The generator writes
// GLB models, rigs, animation clips and EEVEE renders directly into
// assets/blender/. No Blender UI or MCP socket is required for CI.

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const candidates = [
  process.env.BLENDER_BIN,
  'blender',
  'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe',
  'C:/Program Files/Blender Foundation/Blender 5.4/blender.exe',
  '/Applications/Blender.app/Contents/MacOS/Blender',
  '/usr/bin/blender',
].filter(Boolean);

function findBlender() {
  for (const candidate of candidates) {
    if (candidate === 'blender') {
      const probe = spawnSync(candidate, ['--version'], { stdio: 'ignore' });
      if (probe.status === 0) return candidate;
    } else if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

const blender = findBlender();
if (!blender) {
  console.error('Blender 5.x tidak ditemukan. Set BLENDER_BIN ke blender.exe.');
  process.exit(1);
}

const filters = process.argv.slice(2);
const result = spawnSync(
  blender,
  ['-b', '--factory-startup', '-P', join(ROOT, 'tools', 'blender-gen.py'), '--', ROOT.replace(/\\/g, '/'), ...filters],
  { stdio: 'inherit' },
);

process.exit(result.status ?? 1);
