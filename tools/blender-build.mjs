// Ashen Vow — reproducible Blender asset build + WebP ORM/Atlas packer.
//
//   npm run assets:blender                      # rebuild & optimize full set
//   npm run assets:blender -- bosses towers     # rebuild specific categories
//   node tools/blender-build.mjs --pack-only    # optimize GLBs & pack atlases
//
// Finds Blender in BLENDER_BIN, on PATH, or in the default 5.3 install
// location, runs tools/blender-gen.py headlessly, optimizes emitted GLBs
// (vertex welding, unused channel pruning, quantized attributes, packed WebP
// ORM + Albedo + Emissive textures), and packs multi-angle 2D defense sprite
// atlases under assets/sprites/defense/.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateOrmPbrTexturesWebP, optimizeGLBBuffer } from './export-glb.mjs';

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

function optimizeBlenderGLBs() {
  const tex512 = generateOrmPbrTexturesWebP(512, 23);
  const tex1024 = generateOrmPbrTexturesWebP(1024, 53);
  const dirs = [
    { dir: join(ROOT, 'assets', 'blender', 'characters'), tex: tex1024, label: 'characters' },
    { dir: join(ROOT, 'assets', 'blender', 'towers'), tex: tex512, label: 'towers' },
    { dir: join(ROOT, 'assets', 'blender', 'scenery'), tex: tex512, label: 'scenery' },
  ];
  let totalBytes = 0;
  let totalRaw = 0;
  let count = 0;
  for (const { dir, tex, label } of dirs) {
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.glb')).sort()) {
      const path = join(dir, file);
      const raw = readFileSync(path);
      totalRaw += raw.length;
      const opt = optimizeGLBBuffer(raw, {
        quantize: true,
        weld: true,
        pruneUnused: true,
        pbrTextures: tex,
        minAnimKeys: 2,
      });
      writeFileSync(path, opt);
      totalBytes += opt.length;
      count += 1;
      console.log(`  opt ${label}/${file.padEnd(28)} ${(opt.length / 1024).toFixed(1)} KB (was ${(raw.length / 1024).toFixed(1)} KB)`);
    }
  }
  console.log(`optimized ${count} Blender GLBs: ${(totalBytes / 1024).toFixed(1)} KB (was ${(totalRaw / 1024).toFixed(1)} KB)`);
}

function packDefenseSpriteAtlases() {
  const spriteRoot = join(ROOT, 'assets', 'sprites', 'defense');
  const framesRoot = join(spriteRoot, '_frames');
  if (!existsSync(framesRoot)) {
    console.log('no _frames directory found; skipping atlas pack');
    return;
  }
  mkdirSync(spriteRoot, { recursive: true });
  const py = process.env.PYTHON_BIN || 'python';
  const script = `
import os, json, math
from PIL import Image, ImageDraw

root = ${JSON.stringify(spriteRoot.replace(/\\/g, '/'))}
frames_root = os.path.join(root, "_frames")

def make_shadow(size, rx_ratio=0.34, ry_ratio=0.16):
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    px = im.load()
    cx, cy = size * 0.5, size * 0.64
    rx, ry = size * rx_ratio, size * ry_ratio
    for y in range(size):
        for x in range(size):
            d = math.hypot((x - cx) / rx, (y - cy) / ry)
            if d < 1.0:
                a = int(145 * ((1.0 - d * d) ** 1.6))
                px[x, y] = (6, 6, 10, a)
    return im

def load_rgba(path, size):
    if not os.path.exists(path):
        return Image.new("RGBA", (size, size), (0, 0, 0, 0))
    return Image.open(path).convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)

def extract_emissive(path, size):
    im = load_rgba(path, size)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    src = im.load()
    dst = out.load()
    for y in range(size):
        for x in range(size):
            r, g, b, a = src[x, y]
            lum = max(r, g, b)
            if lum >= 10:
                na = min(255, int(lum * 1.45))
                dst[x, y] = (r, g, b, na)
    return out

def pack_sheet(category, cell_size, out_name):
    cat_dir = os.path.join(frames_root, category)
    if not os.path.isdir(cat_dir):
        return None
    ids = sorted([d for d in os.listdir(cat_dir) if os.path.isdir(os.path.join(cat_dir, d))])
    if not ids:
        return None
    cols = 18  # 0:shadow, 1:base, 2..9:turret[0..7], 10..17:emissive[0..7]
    rows = len(ids)
    sheet = Image.new("RGBA", (cols * cell_size, rows * cell_size), (0, 0, 0, 0))
    shadow = make_shadow(cell_size, 0.34 if category == "towers" else 0.38, 0.16 if category == "towers" else 0.18)
    entries = {}
    for r_idx, eid in enumerate(ids):
        edir = os.path.join(cat_dir, eid)
        y = r_idx * cell_size
        sheet.paste(shadow, (0, y))
        sheet.paste(load_rgba(os.path.join(edir, "base.png"), cell_size), (cell_size, y))
        for ang in range(8):
            sheet.paste(load_rgba(os.path.join(edir, f"turret_{ang}.png"), cell_size), ((2 + ang) * cell_size, y))
            sheet.paste(extract_emissive(os.path.join(edir, f"emissive_{ang}.png"), cell_size), ((10 + ang) * cell_size, y))
        entries[eid] = {
            "row": r_idx,
            "y": y,
            "size": cell_size,
            "shadow": {"x": 0, "y": y, "w": cell_size, "h": cell_size},
            "base": {"x": cell_size, "y": y, "w": cell_size, "h": cell_size},
            "turret": [{"angle": ang * 45, "x": (2 + ang) * cell_size, "y": y, "w": cell_size, "h": cell_size} for ang in range(8)],
            "emissive": [{"angle": ang * 45, "x": (10 + ang) * cell_size, "y": y, "w": cell_size, "h": cell_size} for ang in range(8)],
        }
    out_path = os.path.join(root, out_name)
    sheet.save(out_path, format="WEBP", quality=86, method=6)
    return {
        "image": f"./assets/sprites/defense/{out_name}",
        "width": sheet.width,
        "height": sheet.height,
        "cellSize": cell_size,
        "angles": 8,
        "angleStepDeg": 45,
        "layers": ["shadow", "base", "turret", "emissive"],
        "bytes": os.path.getsize(out_path),
        "entries": entries,
    }

towers = pack_sheet("towers", 64, "towers_atlas.webp")
bosses = pack_sheet("bosses", 80, "bosses_atlas.webp")

tower_aliases = {
    "ash_ballista": "ballista",
    "gatling_repeater": "sniper_nest",
    "pyre_mortar": "catapult",
    "quake_hammer": "cannon_tower",
    "rime_spire": "frost_spire",
    "rift_snare": "rift_obelisk",
    "voltaic_conduit": "tesla_coil",
    "prism_beam": "mage_tower",
    "oath_crypt": "grave_bell",
    "bell_of_vigil": "vow_banner",
    "reveal_lantern": "spirit_lantern",
    "ash_refinery": "ash_forge",
}
boss_aliases = {
    "vasska_iron_bellwarden": "vasska",
    "orsella_pale_weaver": "orsella",
    "malkor_cinder_siegebreaker": "malkor",
    "the_hollow_choir": "hollow_choir",
    "warden": "iron_warden",
    "wyrm": "ember_wyrm",
    "choir": "spiral_choir",
}

manifest = {
    "version": "1.0.0",
    "format": "image/webp",
    "angles": 8,
    "angleStepDeg": 45,
    "layers": ["shadow", "base", "turret", "emissive"],
    "towers": towers,
    "bosses": bosses,
    "aliases": {"towers": tower_aliases, "bosses": boss_aliases},
}
with open(os.path.join(root, "manifest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2)
print("packed atlases:", {
    "towers": len(towers["entries"]) if towers else 0,
    "towersBytes": towers["bytes"] if towers else 0,
    "bosses": len(bosses["entries"]) if bosses else 0,
    "bossesBytes": bosses["bytes"] if bosses else 0,
})
`;
  const res = spawnSync(py, ['-c', script], { stdio: 'inherit' });
  if (res.status !== 0) {
    throw new Error(`sprite atlas packing failed (status ${res.status})`);
  }
  rmSync(framesRoot, { recursive: true, force: true });
}

const args = process.argv.slice(2);
const packOnly = args.includes('--pack-only');
const filters = args.filter((a) => a !== '--pack-only');

if (!packOnly) {
  const blender = findBlender();
  if (!blender) {
    console.error('Blender 5.x tidak ditemukan. Set BLENDER_BIN ke blender.exe.');
    process.exit(1);
  }
  const result = spawnSync(
    blender,
    ['-b', '--factory-startup', '-P', join(ROOT, 'tools', 'blender-gen.py'), '--', ROOT.replace(/\\/g, '/'), ...filters],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}

optimizeBlenderGLBs();
packDefenseSpriteAtlases();
