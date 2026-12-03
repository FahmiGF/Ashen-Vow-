// Ashen Vow — 3D asset authoring pipeline.
// Generates real binary glTF 2.0 (.glb) files with:
//   · indexed triangle meshes with per-vertex UVs and PBR metallic-roughness materials
//   · a joint hierarchy + skin (JOINTS_0 / WEIGHTS_0) and inverse bind matrices
//   · authored animation clips (Idle / Walk / Attack) as sampled rotation samplers
//   · three LOD variants and a collision proxy mesh per character
// Run: node tools/export-glb.mjs
// Everything is generated from code, so there are no binary source assets in git
// history and the runtime still has zero dependencies.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGLB } from '../src/glb.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'assets', '3d');

// ── vector helpers ────────────────────────────────────────────────────────
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a) => Math.hypot(a[0], a[1], a[2]);
function norm(a) {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
function rotateVec(v, rot) {
  const [rx, ry, rz] = rot;
  let [x, y, z] = v;
  let c = Math.cos(rz);
  let s = Math.sin(rz);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry);
  s = Math.sin(ry);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(rx);
  s = Math.sin(rx);
  [y, z] = [y * c - z * s, y * s + z * c];
  return [x, y, z];
}
function eulerQuat(rx, ry, rz) {
  const cx = Math.cos(rx / 2), sx = Math.sin(rx / 2);
  const cy = Math.cos(ry / 2), sy = Math.sin(ry / 2);
  const cz = Math.cos(rz / 2), sz = Math.sin(rz / 2);
  return [
    sx * cy * cz + cx * sy * sz,
    cx * sy * cz - sx * cy * sz,
    cx * cy * sz + sx * sy * cz,
    cx * cy * cz - sx * sy * sz,
  ];
}

// ── materials ─────────────────────────────────────────────────────────────
const MATERIALS = {
  steel: { base: [0.56, 0.58, 0.62, 1], metallic: 0.92, roughness: 0.32 },
  steelLight: { base: [0.74, 0.76, 0.8, 1], metallic: 0.95, roughness: 0.22 },
  steelDark: { base: [0.3, 0.32, 0.36, 1], metallic: 0.85, roughness: 0.45 },
  gold: { base: [0.85, 0.68, 0.28, 1], metallic: 1, roughness: 0.26, emissive: [0.06, 0.04, 0.01] },
  cloth: { base: [0.52, 0.16, 0.16, 1], metallic: 0, roughness: 0.88 },
  clothBlue: { base: [0.17, 0.24, 0.42, 1], metallic: 0, roughness: 0.9 },
  clothGreen: { base: [0.22, 0.33, 0.22, 1], metallic: 0, roughness: 0.9 },
  leather: { base: [0.28, 0.19, 0.12, 1], metallic: 0.05, roughness: 0.78 },
  skin: { base: [0.66, 0.49, 0.38, 1], metallic: 0, roughness: 0.72 },
  dark: { base: [0.07, 0.07, 0.08, 1], metallic: 0.2, roughness: 0.6 },
  bone: { base: [0.82, 0.79, 0.68, 1], metallic: 0.05, roughness: 0.6 },
  bark: { base: [0.3, 0.22, 0.14, 1], metallic: 0, roughness: 0.94 },
  barkDark: { base: [0.18, 0.13, 0.09, 1], metallic: 0, roughness: 0.96 },
  leaf: { base: [0.2, 0.36, 0.19, 1], metallic: 0, roughness: 0.85 },
  hide: { base: [0.35, 0.22, 0.16, 1], metallic: 0, roughness: 0.82 },
  hideDark: { base: [0.2, 0.13, 0.1, 1], metallic: 0, roughness: 0.86 },
  chitin: { base: [0.31, 0.19, 0.42, 1], metallic: 0.35, roughness: 0.38 },
  chitinLight: { base: [0.48, 0.34, 0.6, 1], metallic: 0.5, roughness: 0.3 },
  glow: { base: [0.5, 0.85, 0.55, 1], metallic: 0, roughness: 0.4, emissive: [0.42, 0.85, 0.36] },
  ember: { base: [0.8, 0.35, 0.12, 1], metallic: 0, roughness: 0.5, emissive: [0.85, 0.3, 0.05] },
  stone: { base: [0.42, 0.43, 0.42, 1], metallic: 0.02, roughness: 0.95 },
  wood: { base: [0.34, 0.24, 0.14, 1], metallic: 0, roughness: 0.92 },
  thatch: { base: [0.48, 0.37, 0.2, 1], metallic: 0, roughness: 0.98 },
  crystal: { base: [0.55, 0.78, 0.95, 1], metallic: 0.1, roughness: 0.12, emissive: [0.18, 0.36, 0.55] },
  // Update XXV — ghost and mode kits.
  shroud: { base: [0.14, 0.14, 0.17, 1], metallic: 0.02, roughness: 0.94 },
  shroudPale: { base: [0.56, 0.58, 0.6, 1], metallic: 0.04, roughness: 0.86 },
  ectoplasm: { base: [0.52, 0.86, 0.92, 1], metallic: 0, roughness: 0.35, emissive: [0.3, 0.72, 0.85] },
  porcelain: { base: [0.86, 0.84, 0.8, 1], metallic: 0.08, roughness: 0.18 },
  wax: { base: [0.9, 0.8, 0.55, 1], metallic: 0, roughness: 0.62, emissive: [0.3, 0.22, 0.08] },
  rust: { base: [0.42, 0.24, 0.16, 1], metallic: 0.7, roughness: 0.55 },
  seawater: { base: [0.13, 0.26, 0.3, 1], metallic: 0.15, roughness: 0.42 },
  iron: { base: [0.24, 0.26, 0.28, 1], metallic: 0.9, roughness: 0.5 },
};

// ── mesh builder ──────────────────────────────────────────────────────────
class Mesh {
  constructor(detail, matIndex) {
    this.detail = detail;
    this.matIndex = matIndex;
    this.pos = [];
    this.nrm = [];
    this.uv = [];
    this.jnt = [];
    this.groups = new Map();
  }

  get segments() {
    return this.detail === 0 ? 14 : this.detail === 1 ? 9 : 5;
  }

  vert(p, n, uv, joint) {
    this.pos.push(p[0], p[1], p[2]);
    this.nrm.push(n[0], n[1], n[2]);
    this.uv.push(uv[0], uv[1]);
    this.jnt.push(joint);
    return this.pos.length / 3 - 1;
  }

  tri(a, b, c, material) {
    const index = this.matIndex(material);
    if (!this.groups.has(index)) this.groups.set(index, []);
    this.groups.get(index).push(a, b, c);
  }

  quad(a, b, c, d, material) {
    this.tri(a, b, c, material);
    this.tri(a, c, d, material);
  }

  // Quad with an explicit normal and UV rectangle; used by boxes and slabs.
  face(p0, p1, p2, p3, normal, material, uvScale = 1) {
    const n = norm(normal);
    const a = this.vert(p0, n, [0, 0], this.currentJoint);
    const b = this.vert(p1, n, [uvScale, 0], this.currentJoint);
    const c = this.vert(p2, n, [uvScale, uvScale], this.currentJoint);
    const d = this.vert(p3, n, [0, uvScale], this.currentJoint);
    this.quad(a, b, c, d, material);
  }

  box(center, size, joint, material, rot = [0, 0, 0]) {
    this.currentJoint = joint;
    const hx = size[0] / 2;
    const hy = size[1] / 2;
    const hz = size[2] / 2;
    const corners = [];
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          corners.push(add(center, rotateVec([sx * hx, sy * hy, sz * hz], rot)));
        }
      }
    }
    // index layout: x*major + y + z with -1 first
    const c = (ix, iy, iz) => corners[ix * 4 + iy * 2 + iz];
    const rotN = (v) => norm(rotateVec(v, rot));
    this.face(c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1), rotN([0, 0, 1]), material); // front
    this.face(c(1, 0, 0), c(0, 0, 0), c(0, 1, 0), c(1, 1, 0), rotN([0, 0, -1]), material); // back
    this.face(c(1, 0, 1), c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), rotN([1, 0, 0]), material); // right
    this.face(c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), c(0, 1, 0), rotN([-1, 0, 0]), material); // left
    this.face(c(0, 1, 1), c(1, 1, 1), c(1, 1, 0), c(0, 1, 0), rotN([0, 1, 0]), material); // top
    this.face(c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1), rotN([0, -1, 0]), material); // bottom
  }

  // Tapered slab between two rectangular cross-sections; used for crests, capes,
  // tree trunks, blades and roots.
  taper(bottomCenter, bottomSize, topCenter, topSize, joint, material) {
    this.currentJoint = joint;
    const ring = (center, size) => {
      const [hx, , hz] = size;
      return [
        [center[0] - hx, center[1], center[2] + hz],
        [center[0] + hx, center[1], center[2] + hz],
        [center[0] + hx, center[1], center[2] - hz],
        [center[0] - hx, center[1], center[2] - hz],
      ];
    };
    const b = ring(bottomCenter, bottomSize);
    const t = ring(topCenter, topSize);
    const up = norm(sub(topCenter, bottomCenter));
    this.face(b[0], b[1], t[1], t[0], [0, 0, 1], material);
    this.face(b[1], b[2], t[2], t[1], [1, 0, 0], material);
    this.face(b[2], b[3], t[3], t[2], [0, 0, -1], material);
    this.face(b[3], b[0], t[0], t[3], [-1, 0, 0], material);
    this.face(t[0], t[1], t[2], t[3], up, material);
    this.face(b[3], b[2], b[1], b[0], mul(up, -1), material);
  }

  cylinder(p0, p1, r0, r1, joint, material, segments = this.segments, caps = true) {
    this.currentJoint = joint;
    const axis = norm(sub(p1, p0));
    const reference = Math.abs(axis[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    const u = norm(cross(reference, axis));
    const v = cross(axis, u);
    const ring = (center, radius) => {
      const out = [];
      for (let i = 0; i < segments; i += 1) {
        const a = (i / segments) * Math.PI * 2;
        const dir = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
        out.push({ p: add(center, mul(dir, radius)), n: dir, uv: [i / segments, 0] });
      }
      return out;
    };
    const low = ring(p0, r0);
    const high = ring(p1, r1);
    for (let i = 0; i < segments; i += 1) {
      const j = (i + 1) % segments;
      const a = this.vert(low[i].p, low[i].n, low[i].uv, joint);
      const b = this.vert(low[j].p, low[j].n, low[j].uv, joint);
      const c = this.vert(high[j].p, high[j].n, high[j].uv, joint);
      const d = this.vert(high[i].p, high[i].n, high[i].uv, joint);
      this.quad(a, b, c, d, material);
    }
    if (caps) {
      const capLow = norm(mul(axis, -1));
      const capHigh = axis;
      const centerLow = this.vert(p0, capLow, [0.5, 0.5], joint);
      const centerHigh = this.vert(p1, capHigh, [0.5, 0.5], joint);
      for (let i = 0; i < segments; i += 1) {
        const j = (i + 1) % segments;
        const a = this.vert(low[i].p, capLow, [0, 0], joint);
        const b = this.vert(low[j].p, capLow, [1, 0], joint);
        this.tri(centerLow, b, a, material);
        const c = this.vert(high[i].p, capHigh, [0, 1], joint);
        const d = this.vert(high[j].p, capHigh, [1, 1], joint);
        this.tri(centerHigh, c, d, material);
      }
    }
  }

  sphere(center, radius, joint, material, squash = [1, 1, 1], segments = this.segments, rings = Math.max(4, Math.round(this.segments / 2))) {
    this.currentJoint = joint;
    const grid = [];
    for (let r = 0; r <= rings; r += 1) {
      const phi = (r / rings) * Math.PI;
      const row = [];
      for (let s = 0; s <= segments; s += 1) {
        const theta = (s / segments) * Math.PI * 2;
        const n = [
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi),
          Math.sin(phi) * Math.sin(theta),
        ];
        const p = [
          center[0] + n[0] * radius * squash[0],
          center[1] + n[1] * radius * squash[1],
          center[2] + n[2] * radius * squash[2],
        ];
        row.push(this.vert(p, n, [s / segments, r / rings], joint));
      }
      grid.push(row);
    }
    for (let r = 0; r < rings; r += 1) {
      for (let s = 0; s < segments; s += 1) {
        this.quad(grid[r][s], grid[r][s + 1], grid[r + 1][s + 1], grid[r + 1][s], material);
      }
    }
  }

  cone(center, radius, height, joint, material) {
    this.cylinder(center, add(center, [0, height, 0]), radius, radius * 0.08, joint, material, this.segments, true);
  }
}

// ── skeletons ─────────────────────────────────────────────────────────────
const HUMANOID = [
  { name: 'root', parent: null, t: [0, 0.95, 0] },
  { name: 'spine', parent: 'root', t: [0, 0.2, 0] },
  { name: 'chest', parent: 'spine', t: [0, 0.2, 0] },
  { name: 'neck', parent: 'chest', t: [0, 0.18, 0] },
  { name: 'head', parent: 'neck', t: [0, 0.12, 0] },
  { name: 'shoulderL', parent: 'chest', t: [-0.22, 0.12, 0] },
  { name: 'armL', parent: 'shoulderL', t: [0, -0.08, 0] },
  { name: 'forearmL', parent: 'armL', t: [0, -0.26, 0] },
  { name: 'handL', parent: 'forearmL', t: [0, -0.24, 0] },
  { name: 'shoulderR', parent: 'chest', t: [0.22, 0.12, 0] },
  { name: 'armR', parent: 'shoulderR', t: [0, -0.08, 0] },
  { name: 'forearmR', parent: 'armR', t: [0, -0.26, 0] },
  { name: 'handR', parent: 'forearmR', t: [0, -0.24, 0] },
  { name: 'thighL', parent: 'root', t: [-0.11, -0.06, 0] },
  { name: 'shinL', parent: 'thighL', t: [0, -0.42, 0] },
  { name: 'footL', parent: 'shinL', t: [0, -0.4, 0.03] },
  { name: 'thighR', parent: 'root', t: [0.11, -0.06, 0] },
  { name: 'shinR', parent: 'thighR', t: [0, -0.42, 0] },
  { name: 'footR', parent: 'shinR', t: [0, -0.4, 0.03] },
  { name: 'cape', parent: 'chest', t: [0, 0.04, -0.13] },
];
const HUMAN_ANIM = {
  spine: ['spine'], chest: ['chest'], head: ['head'],
  arms: ['armL', 'armR'], legs: ['thighL', 'thighR'], tail: [], wings: [],
};

const BEAST = [
  { name: 'root', parent: null, t: [0, 0.8, 0] },
  { name: 'body', parent: 'root', t: [0, 0.08, 0] },
  { name: 'neck', parent: 'body', t: [0, 0.1, 0.34] },
  { name: 'head', parent: 'neck', t: [0, 0.02, 0.22] },
  { name: 'tail', parent: 'body', t: [0, 0.02, -0.4] },
  { name: 'legFL', parent: 'body', t: [-0.2, -0.06, 0.3] },
  { name: 'shinFL', parent: 'legFL', t: [0, -0.34, 0] },
  { name: 'legFR', parent: 'body', t: [0.2, -0.06, 0.3] },
  { name: 'shinFR', parent: 'legFR', t: [0, -0.34, 0] },
  { name: 'legBL', parent: 'body', t: [-0.2, -0.06, -0.26] },
  { name: 'shinBL', parent: 'legBL', t: [0, -0.34, 0] },
  { name: 'legBR', parent: 'body', t: [0.2, -0.06, -0.26] },
  { name: 'shinBR', parent: 'legBR', t: [0, -0.34, 0] },
];
const BEAST_ANIM = {
  spine: ['body'], chest: ['body'], head: ['head'],
  arms: [], legs: ['legFL', 'legBR', 'legFR', 'legBL'], tail: ['tail'], wings: [],
};

const TITAN = [
  { name: 'root', parent: null, t: [0, 2.1, 0] },
  { name: 'trunk', parent: 'root', t: [0, 1.3, 0] },
  { name: 'chest', parent: 'trunk', t: [0, 1.5, 0] },
  { name: 'head', parent: 'chest', t: [0, 0.95, 0] },
  { name: 'canopy', parent: 'head', t: [0, 0.7, 0] },
  { name: 'armL', parent: 'chest', t: [-1.15, 0.55, 0] },
  { name: 'forearmL', parent: 'armL', t: [-1.3, 0.05, 0] },
  { name: 'armR', parent: 'chest', t: [1.15, 0.55, 0] },
  { name: 'forearmR', parent: 'armR', t: [1.3, 0.05, 0] },
  { name: 'legL', parent: 'root', t: [-0.75, -0.7, 0] },
  { name: 'legR', parent: 'root', t: [0.75, -0.7, 0] },
];
const TITAN_ANIM = {
  spine: ['trunk'], chest: ['chest'], head: ['head'],
  arms: ['armL', 'armR'], legs: ['legL', 'legR'], tail: [], wings: ['canopy'],
};

function jointWorld(skeleton) {
  const byName = new Map(skeleton.map((joint) => [joint.name, joint]));
  const cache = new Map();
  const world = (name) => {
    if (cache.has(name)) return cache.get(name);
    const joint = byName.get(name);
    const parent = joint.parent ? world(joint.parent) : [0, 0, 0];
    const value = add(parent, joint.t);
    cache.set(name, value);
    return value;
  };
  const out = new Map();
  for (const joint of skeleton) out.set(joint.name, world(joint.name));
  return out;
}

// ── character part authoring ──────────────────────────────────────────────
// Every part is authored in bind-pose world space so the inverse bind matrices
// stay exact translations of each joint origin.
function humanoid(m, opts) {
  const d = m.detail;
  const skin = opts.skin || 'skin';
  const plate = opts.plate || 'steel';
  const plateDark = opts.plateDark || 'steelDark';
  const cloth = opts.cloth || 'cloth';
  const trim = opts.trim || 'gold';
  const J = { x: 0 };

  // Pelvis + belt
  m.box([0, 0.93, 0], [0.32, 0.2, 0.24], 'root', plateDark);
  m.box([0, 1.02, 0], [0.34, 0.05, 0.26], 'root', 'leather');
  m.box([0, 1.0, 0.13], [0.09, 0.07, 0.03], 'root', trim);

  // Torso, chest plate and tabard
  m.box([0, 1.22, 0], [0.4, 0.32, 0.26], 'chest', plate);
  if (d < 2) {
    m.box([0, 1.25, 0.135], [0.28, 0.26, 0.035], 'chest', plateDark);
    m.box([0, 1.36, 0.15], [0.3, 0.04, 0.03], 'chest', trim);
  }
  m.taper([0, 1.2, 0.14], [0.13, 0, 0.01], [0, 0.86, 0.15], [0.11, 0, 0.01], 'chest', cloth);

  // Neck
  m.cylinder([0, 1.46, 0], [0, 1.58, 0], 0.07, 0.065, 'neck', skin);

  // Head, helm and visor
  m.box([0, 1.66, 0], [0.21, 0.23, 0.22], 'head', skin);
  m.sphere([0, 1.72, 0], 0.135, 'head', plate, [1, 0.95, 1.02]);
  m.box([0, 1.65, 0.11], [0.19, 0.045, 0.03], 'head', 'dark');
  if (d < 2) {
    m.box([0, 1.79, -0.02], [0.05, 0.09, 0.16], 'head', trim);
    m.taper([0, 1.82, -0.03], [0.06, 0, 0.12], [0, 1.92, -0.06], [0.01, 0, 0.02], 'head', cloth);
  }

  // Pauldrons, arms, gauntlets
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'L' : 'R';
    m.sphere([side * 0.24, 1.42, 0], 0.11, `shoulder${label}`, plate, [1.15, 0.85, 1.1]);
    m.box([side * 0.24, 1.27, 0], [0.12, 0.26, 0.13], `arm${label}`, plateDark);
    m.box([side * 0.24, 1.02, 0], [0.11, 0.24, 0.12], `forearm${label}`, plate);
    m.box([side * 0.24, 0.88, 0], [0.1, 0.1, 0.12], `hand${label}`, 'leather');
    if (d < 2) m.box([side * 0.24, 1.13, 0], [0.13, 0.04, 0.14], `forearm${label}`, trim);
  }

  // Legs and sabatons
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'L' : 'R';
    m.box([side * 0.11, 0.68, 0], [0.16, 0.42, 0.18], `thigh${label}`, plateDark);
    m.box([side * 0.11, 0.28, 0], [0.14, 0.4, 0.15], `shin${label}`, plate);
    m.box([side * 0.11, 0.06, 0.04], [0.15, 0.1, 0.26], `foot${label}`, 'leather');
    if (d < 2) m.box([side * 0.11, 0.5, 0.06], [0.13, 0.05, 0.03], `shin${label}`, trim);
  }

  // Cape: two tapered slabs for a folded silhouette
  m.taper([0, 1.4, -0.13], [0.2, 0, 0.01], [0, 0.72, -0.2], [0.26, 0, 0.02], 'cape', cloth);
  if (d < 2) m.taper([-0.09, 1.36, -0.15], [0.08, 0, 0.01], [-0.1, 0.78, -0.23], [0.1, 0, 0.02], 'cape', 'clothBlue');

  if (opts.weapon === 'sword') {
    m.cylinder([0.24, 0.9, 0.02], [0.24, 0.98, 0.02], 0.022, 0.02, 'handR', 'leather');
    m.box([0.24, 0.99, 0.02], [0.14, 0.03, 0.04], 'handR', trim);
    m.taper([0.24, 1.0, 0.02], [0.045, 0, 0.008], [0.24, 1.5, 0.02], [0.012, 0, 0.004], 'handR', 'steelLight');
  }
  if (opts.weapon === 'staff') {
    m.cylinder([0.24, 1.55, 0.02], [0.24, 0.72, 0.02], 0.018, 0.022, 'handR', 'bark');
    m.sphere([0.24, 1.6, 0.02], 0.06, 'handR', 'glow');
  }
  if (opts.weapon === 'spear') {
    m.cylinder([0.24, 1.65, 0.02], [0.24, 0.75, 0.02], 0.017, 0.02, 'handR', 'bark');
    m.taper([0.24, 1.65, 0.02], [0.03, 0, 0.006], [0.24, 1.82, 0.02], [0.004, 0, 0.004], 'handR', 'steelLight');
  }
  if (opts.shield) {
    m.cylinder([-0.24, 1.05, 0.04], [-0.24, 1.05, 0.09], 0.22, 0.2, 'handL', plateDark, d === 0 ? 12 : 7);
    m.sphere([-0.24, 1.05, 0.1], 0.055, 'handL', trim, [1, 1, 0.6]);
  }
  return J;
}

function prowlerParts(m, opts = {}) {
  const d = m.detail;
  const hide = opts.hide || 'hide';
  const dark = opts.dark || 'hideDark';
  m.sphere([0, 0.86, 0], 0.28, 'body', hide, [0.82, 0.72, 1.5]);
  m.sphere([0, 0.92, 0.2], 0.2, 'body', hide, [1, 1, 1.1]);
  m.sphere([0, 0.95, 0.4], 0.19, 'neck', hide, [0.95, 0.9, 0.9]);
  m.sphere([0, 0.98, 0.56], 0.17, 'head', hide, [1, 0.95, 1.15]);
  m.taper([0, 0.96, 0.62], [0.09, 0, 0.05], [0, 0.9, 0.8], [0.05, 0, 0.02], 'head', dark);
  for (const side of [-1, 1]) {
    m.box([side * 0.07, 1.12, 0.55], [0.07, 0.12, 0.1], 'head', dark);
    if (d < 2) m.cylinder([side * 0.07, 1.2, 0.55], [side * 0.09, 1.36, 0.5], 0.018, 0.008, 'head', 'bone');
  }
  m.taper([0, 0.86, -0.34], [0.07, 0, 0.04], [0, 0.98, -0.78], [0.02, 0, 0.02], 'tail', dark);
  for (const [leg, side, front] of [['legFL', -1, 1], ['legFR', 1, 1], ['legBL', -1, -1], ['legBR', 1, -1]]) {
    const shin = `shin${leg.slice(3)}`;
    const z = front > 0 ? 0.3 : -0.26;
    m.cylinder([side * 0.2, 0.8, z], [side * 0.22, 0.46, z + 0.02], 0.06, 0.045, leg, hide);
    m.cylinder([side * 0.22, 0.46, z + 0.02], [side * 0.22, 0.1, z + 0.04], 0.045, 0.03, shin, dark);
    m.box([side * 0.22, 0.05, z + 0.08], [0.09, 0.07, 0.14], shin, dark);
  }
  if (d < 2) m.sphere([0, 0.9, 0.02], 0.255, 'body', 'glow', [0.35, 0.35, 0.9]);
}

function beetleParts(m) {
  const d = m.detail;
  m.sphere([0, 0.78, 0], 0.3, 'body', 'chitin', [1.05, 0.62, 1.35]);
  m.sphere([0, 0.86, 0], 0.24, 'body', 'chitinLight', [0.9, 0.6, 1.15]);
  m.sphere([0, 0.82, 0.36], 0.16, 'head', 'chitin', [1, 0.85, 1]);
  m.taper([0, 0.9, 0.42], [0.05, 0, 0.04], [0, 1.16, 0.62], [0.015, 0, 0.015], 'head', 'bone');
  for (const side of [-1, 1]) {
    m.cylinder([side * 0.12, 0.78, 0.44], [side * 0.26, 0.7, 0.62], 0.02, 0.012, 'head', 'bone');
  }
  for (const [leg, side, front] of [['legFL', -1, 1], ['legFR', 1, 1], ['legBL', -1, -1], ['legBR', 1, -1]]) {
    const shin = `shin${leg.slice(3)}`;
    const z = front > 0 ? 0.2 : -0.18;
    m.cylinder([side * 0.24, 0.74, z], [side * 0.36, 0.44, z + 0.06], 0.035, 0.025, leg, 'chitin');
    m.cylinder([side * 0.36, 0.44, z + 0.06], [side * 0.4, 0.06, z + 0.1], 0.025, 0.018, shin, 'dark');
  }
  if (d === 0) m.sphere([0, 0.72, 0.05], 0.12, 'body', 'glow', [1, 0.7, 1]);
}

function stalkerParts(m) {
  const d = m.detail;
  m.sphere([0, 1.5, 0], 0.3, 'body', 'barkDark', [0.9, 1.5, 0.9]);
  m.sphere([0, 2.0, 0.02], 0.17, 'head', 'bark', [1, 1.1, 1]);
  m.sphere([0, 2.02, 0.13], 0.07, 'head', 'glow');
  for (const side of [-1, 1]) {
    m.cylinder([side * 0.24, 1.62, 0], [side * 0.6, 1.2, 0.1], 0.07, 0.05, 'body', 'bark');
    if (d < 2) m.cylinder([side * 0.6, 1.2, 0.1], [side * 0.74, 0.86, 0.2], 0.05, 0.02, 'body', 'barkDark');
  }
  for (const [leg, side] of [['legFL', -1], ['legFR', 1], ['legBL', -1], ['legBR', 1]]) {
    const shin = `shin${leg.slice(3)}`;
    const z = leg.includes('F') ? 0.14 : -0.12;
    m.cylinder([side * 0.14, 1.3, z], [side * 0.3, 0.66, z], 0.06, 0.04, leg, 'barkDark');
    m.cylinder([side * 0.3, 0.66, z], [side * 0.24, 0.06, z + 0.05], 0.04, 0.025, shin, 'bark');
  }
  if (d < 2) {
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      m.cylinder(
        [Math.cos(a) * 0.22, 1.6 + i * 0.06, Math.sin(a) * 0.22],
        [Math.cos(a) * 0.44, 1.9 + i * 0.06, Math.sin(a) * 0.44],
        0.03, 0.005, 'body', 'bone',
      );
    }
  }
}

function alphaParts(m) {
  prowlerParts(m, { hide: 'hideDark', dark: 'ember' });
  // Oversized antlers and a scarred mane mark the E3 champion.
  for (const side of [-1, 1]) {
    m.cylinder([side * 0.1, 1.16, 0.5], [side * 0.26, 1.5, 0.42], 0.04, 0.025, 'head', 'bone');
    m.cylinder([side * 0.26, 1.5, 0.42], [side * 0.44, 1.72, 0.3], 0.025, 0.008, 'head', 'bone');
    m.cylinder([side * 0.26, 1.5, 0.42], [side * 0.2, 1.74, 0.52], 0.018, 0.006, 'head', 'bone');
  }
  m.sphere([0, 0.92, 0.02], 0.3, 'body', 'ember', [0.4, 0.42, 0.95]);
}

function titanParts(m) {
  const d = m.detail;
  m.cylinder([0, 0.2, 0], [0, 3.2, 0], 0.85, 0.5, 'trunk', 'bark', d === 0 ? 12 : 7);
  m.cylinder([0, 3.2, 0], [0, 4.4, 0], 0.5, 0.32, 'chest', 'bark', d === 0 ? 12 : 7);
  for (let i = 0; i < 3; i += 1) {
    m.box([0, 1.1 + i * 1.0, 0], [1.5 - i * 0.3, 0.16, 1.3 - i * 0.25], 'trunk', 'barkDark');
  }
  // Face hollow with two ember eyes.
  m.sphere([0, 4.35, 0.2], 0.42, 'head', 'barkDark', [1, 1.1, 0.75]);
  for (const side of [-1, 1]) m.sphere([side * 0.16, 4.4, 0.5], 0.11, 'head', 'glow');
  // Branch arms with claw splays.
  for (const side of [-1, 1]) {
    const arm = side < 0 ? 'armL' : 'armR';
    const fore = side < 0 ? 'forearmL' : 'forearmR';
    m.cylinder([side * 0.6, 4.0, 0], [side * 1.9, 3.5, 0.2], 0.3, 0.2, arm, 'bark', d === 0 ? 10 : 6);
    m.cylinder([side * 1.9, 3.5, 0.2], [side * 2.5, 2.4, 0.5], 0.2, 0.12, fore, 'barkDark', d === 0 ? 10 : 6);
    if (d < 2) {
      for (let i = 0; i < 3; i += 1) {
        m.cylinder([side * 2.5, 2.4, 0.5], [side * (2.7 + i * 0.1), 1.7 + i * 0.15, 0.4 + i * 0.2], 0.06, 0.01, fore, 'bone');
      }
    }
  }
  // Root legs.
  for (const side of [-1, 1]) {
    const leg = side < 0 ? 'legL' : 'legR';
    m.cylinder([side * 0.55, 1.6, 0], [side * 1.1, 0.1, 0.15], 0.3, 0.22, leg, 'barkDark', d === 0 ? 10 : 6);
    if (d < 2) {
      for (let i = 0; i < 3; i += 1) {
        m.cylinder([side * 1.1, 0.12, 0.15], [side * (1.3 + i * 0.2), 0.02, 0.1 + i * 0.25], 0.11, 0.04, leg, 'bark');
      }
    }
  }
  // Canopy crown.
  m.sphere([0, 5.5, 0], 1.5, 'canopy', 'leaf', [1.2, 0.8, 1.2], d === 0 ? 14 : 7);
  if (d < 2) {
    m.sphere([-1.0, 5.1, 0.3], 0.9, 'canopy', 'leaf', [1, 0.7, 1], 8, 5);
    m.sphere([1.0, 5.2, -0.2], 0.95, 'canopy', 'leaf', [1, 0.7, 1], 8, 5);
  }
  m.sphere([0, 2.6, 0.55], 0.35, 'trunk', 'glow', [1, 1.2, 0.5]);
}

// ── ghost kit (Update XXV) ────────────────────────────────────────────────
// Eight Scary Mode ghosts, each authored as a real skinned body on the shared
// humanoid rig. They are deliberately not recolours of one another: the
// silhouette, hood shape, limb length and the accessory set differ per ghost.
function ghostFigure(m, opts = {}) {
  const d = m.detail;
  const robe = opts.robe || 'shroud';
  const trim = opts.trim || 'shroudPale';
  const glow = opts.glow || 'ectoplasm';
  const tall = opts.tall || 1;

  // Ragged hem split across both leg joints, so Walk still deforms it.
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'L' : 'R';
    m.taper(
      [side * 0.12, 0.01, 0], [0.19, 0, 0.17],
      [side * 0.11, 0.9 * tall, 0], [0.15, 0, 0.14],
      `thigh${label}`, robe,
    );
    m.taper(
      [side * 0.2, 0.01, 0.02], [0.05, 0, 0.03],
      [side * 0.17, 0.62 * tall, 0.01], [0.03, 0, 0.02],
      `shin${label}`, trim,
    );
    if (d < 2) {
      for (let i = 0; i < 3; i += 1) {
        const x = side * (0.17 + i * 0.05);
        m.taper(
          [x, 0.02, -0.1 - i * 0.03], [0.02, 0, 0.015],
          [x * 1.15, 0.36 + i * 0.09, -0.15], [0.008, 0, 0.008],
          `thigh${label}`, trim,
        );
      }
    }
  }

  // Torso and exposed ribs.
  m.box([0, 1.18 * tall, 0], [0.3, 0.34, 0.2], 'chest', robe);
  if (d < 2) {
    for (let i = 0; i < 4; i += 1) {
      m.box([0, (1.03 + i * 0.085) * tall, 0.102], [0.22 - i * 0.02, 0.018, 0.02], 'chest', 'bone');
    }
  }

  // Neck, hood and face void.
  m.cylinder([0, 1.42 * tall, 0], [0, 1.56 * tall, 0], 0.055, 0.05, 'neck', trim);
  m.sphere([0, 1.68 * tall, 0], 0.155, 'head', robe, [1.02, 1.1, 1.04]);
  m.sphere([0, 1.655 * tall, 0.085], 0.095, 'head', 'dark', [1, 1.05, 0.55]);
  for (const side of [-1, 1]) {
    m.sphere([side * 0.05, 1.685 * tall, 0.11], 0.022, 'head', glow);
  }
  if (opts.hood) {
    m.sphere([0, 1.76 * tall, -0.02], 0.19, 'head', robe, [1.05, 1.18, 1.1]);
    m.taper([0, 1.88 * tall, -0.03], [0.12, 0, 0.1], [0, 2.02 * tall, -0.09], [0.03, 0, 0.02], 'head', trim);
  }

  // Arms with long fingers.
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'L' : 'R';
    const reach = opts.arms || 1;
    m.cylinder([side * 0.19, 1.36 * tall, 0], [side * 0.23, 1.13 * tall, 0.02], 0.05, 0.04, `arm${label}`, robe);
    m.cylinder([side * 0.23, 1.12 * tall, 0.02], [side * (0.26 + 0.05 * reach), 0.87 * tall, 0.05], 0.04, 0.028, `forearm${label}`, trim);
    m.box([side * (0.27 + 0.05 * reach), 0.84 * tall, 0.05], [0.07, 0.09, 0.06], `hand${label}`, trim);
    if (d < 2) {
      for (let i = 0; i < 3; i += 1) {
        m.cylinder(
          [side * (0.27 + 0.05 * reach), 0.82 * tall, 0.05 + i * 0.02],
          [side * (0.3 + 0.05 * reach), 0.72 * tall, 0.06 + i * 0.03],
          0.012, 0.004, `hand${label}`, 'bone',
        );
      }
    }
  }

  // Tattered cape strips.
  for (let i = 0; i < (d < 2 ? 5 : 2); i += 1) {
    const x = (i - 2) * 0.075;
    m.taper(
      [x, 1.36 * tall, -0.13], [0.05, 0, 0.01],
      [x * 1.4, 0.6 * tall - i * 0.03, -0.22], [0.035, 0, 0.012],
      'cape', i % 2 ? trim : robe,
    );
  }

  // Chest glow marks something that is still burning in there.
  if (opts.core !== false) m.sphere([0, 1.2 * tall, 0.11], 0.055, 'chest', glow, [1, 1.5, 0.6]);
}

function hollowWraithParts(m) {
  ghostFigure(m, { hood: true });
  const d = m.detail;
  if (d < 2) {
    // Frayed trailing shroud behind the body.
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      m.cylinder(
        [Math.cos(a) * 0.2, 0.95, Math.sin(a) * 0.16],
        [Math.cos(a) * 0.42, 0.3 + i * 0.05, Math.sin(a) * 0.3],
        0.03, 0.006, 'cape', 'shroudPale', 5,
      );
    }
  }
}

function nightStalkerParts(m) {
  ghostFigure(m, { robe: 'hideDark', trim: 'iron', glow: 'ember', tall: 1.1, arms: 1.5 });
  for (const side of [-1, 1]) {
    m.cylinder([side * 0.08, 1.86, 0.02], [side * 0.22, 2.08, -0.04], 0.02, 0.006, 'head', 'bone');
    m.cylinder([side * 0.08, 1.86, 0.02], [side * 0.1, 2.12, 0.12], 0.014, 0.004, 'head', 'bone');
  }
}

function silentKnightParts(m) {
  ghostFigure(m, { robe: 'iron', trim: 'steelDark', glow: 'ectoplasm', hood: false });
  // Helm, gorget and a greatsword held point-down.
  m.sphere([0, 1.7, 0], 0.17, 'head', 'steel', [1, 1.05, 1.05]);
  m.box([0, 1.62, 0.13], [0.2, 0.05, 0.04], 'head', 'dark');
  m.box([0, 1.5, 0], [0.26, 0.1, 0.22], 'neck', 'steelDark');
  m.cylinder([0.28, 1.0, 0.06], [0.28, 0.55, 0.06], 0.02, 0.02, 'handR', 'leather');
  m.box([0.28, 1.02, 0.06], [0.15, 0.03, 0.05], 'handR', 'gold');
  m.taper([0.28, 1.03, 0.06], [0.045, 0, 0.01], [0.28, 0.16, 0.06], [0.008, 0, 0.004], 'handR', 'steelLight');
  m.cylinder([-0.26, 1.1, 0.04], [-0.26, 1.1, 0.1], 0.2, 0.18, 'handL', 'steelDark', 8);
}

function forgottenOneParts(m) {
  ghostFigure(m, { robe: 'barkDark', trim: 'bone', glow: 'ember', tall: 1.16, arms: 1.1, core: false });
  const d = m.detail;
  for (const side of [-1, 1]) {
    m.sphere([side * 0.2, 1.42, 0], 0.13, `shoulder${side < 0 ? 'L' : 'R'}`, 'bone', [1.2, 1, 1.1]);
  }
  if (d < 2) {
    // Cracked bone plate over the chest.
    m.box([0, 1.24, 0.11], [0.24, 0.24, 0.04], 'chest', 'bone');
    m.box([0.02, 1.24, 0.135], [0.03, 0.22, 0.02], 'chest', 'dark', [0, 0, 0.3]);
  }
  // Two embers where the face used to be.
  m.sphere([0, 1.66, 0.13], 0.06, 'head', 'ember', [1, 0.7, 0.6]);
}

function weepingMotherParts(m) {
  ghostFigure(m, { robe: 'shroudPale', trim: 'porcelain', glow: 'ectoplasm', tall: 1.02, hood: true });
  const d = m.detail;
  // Long hair strands and a swaddled bundle at the chest.
  for (let i = 0; i < (d < 2 ? 7 : 3); i += 1) {
    const x = (i - 3) * 0.045;
    m.cylinder([x, 1.78, -0.08], [x * 1.5, 1.2 - i * 0.02, -0.14], 0.018, 0.006, 'head', 'shroud', 5, false);
  }
  m.sphere([0, 1.16, 0.16], 0.13, 'chest', 'bone', [1.15, 0.9, 0.8]);
  m.taper([0, 1.26, 0.16], [0.1, 0, 0.02], [0, 1.05, 0.2], [0.12, 0, 0.03], 'chest', 'shroudPale');
  // Tear streaks.
  for (const side of [-1, 1]) {
    m.cylinder([side * 0.05, 1.66, 0.14], [side * 0.05, 1.5, 0.14], 0.012, 0.004, 'head', 'ectoplasm', 4, false);
  }
}

function mirrorDoubleParts(m) {
  ghostFigure(m, { robe: 'porcelain', trim: 'steelLight', glow: 'crystal', hood: false, core: false });
  const d = m.detail;
  // A second, offset face that does not line up with the first.
  m.sphere([0.035, 1.7, 0.1], 0.1, 'head', 'dark', [1, 1.08, 0.5]);
  for (const side of [-1, 1]) m.sphere([side * 0.05, 1.72, 0.14], 0.017, 'head', 'crystal');
  if (d < 2) {
    // Mirror shards orbiting the shoulders.
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      m.box(
        [Math.cos(a) * 0.36, 1.34 + Math.sin(a) * 0.22, -0.04],
        [0.1, 0.14, 0.01], 'chest', 'crystal', [0, a, 0.2],
      );
    }
  }
}

function lanternEaterParts(m) {
  ghostFigure(m, { robe: 'shroud', trim: 'rust', glow: 'wax', hood: true, core: false });
  const d = m.detail;
  // An iron lantern cage fused into the chest.
  m.cylinder([0, 1.12, 0.12], [0, 1.3, 0.12], 0.11, 0.09, 'chest', 'iron', 8);
  m.sphere([0, 1.2, 0.13], 0.06, 'chest', 'wax');
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    m.cylinder(
      [Math.cos(a) * 0.1, 1.1, 0.12 + Math.sin(a) * 0.1],
      [Math.cos(a) * 0.1, 1.32, 0.12 + Math.sin(a) * 0.1],
      0.008, 0.008, 'chest', 'iron', 4, false,
    );
  }
  if (d < 2) {
    // Swallowed wicks stuck along the jaw.
    for (let i = 0; i < 5; i += 1) {
      m.cylinder([(i - 2) * 0.035, 1.58, 0.12], [(i - 2) * 0.04, 1.52, 0.15], 0.008, 0.003, 'head', 'wax', 4, false);
    }
  }
}

function drownedBellParts(m) {
  ghostFigure(m, { robe: 'seawater', trim: 'shroudPale', glow: 'crystal', tall: 1.04, hood: true, core: false });
  const d = m.detail;
  // A drowned bell hanging from the neck.
  m.cylinder([0, 1.5, 0.14], [0, 1.5, 0.14], 0.02, 0.02, 'neck', 'iron', 6);
  m.cylinder([0, 1.48, 0.14], [0, 1.26, 0.14], 0.13, 0.02, 'chest', 'iron', 10);
  m.sphere([0, 1.26, 0.14], 0.035, 'chest', 'crystal');
  if (d < 2) {
    // Water still draining out of the robe.
    for (let i = 0; i < 5; i += 1) {
      const x = (i - 2) * 0.07;
      m.cylinder([x, 0.52, 0.02], [x, 0.3 - i * 0.02, 0.03], 0.012, 0.004, 'thighL', 'crystal', 4, false);
    }
    for (let i = 0; i < 3; i += 1) {
      m.cylinder([(i - 1) * 0.09, 1.72, 0.1], [(i - 1) * 0.1, 1.6, 0.11], 0.01, 0.003, 'head', 'seawater', 4, false);
    }
  }
}

// ── animation clips ───────────────────────────────────────────────────────
function clipsFor(skeleton, groups) {
  const ids = new Map(skeleton.map((joint, index) => [joint.name, index]));
  const rotChannel = (jointName, times, angles) => ({
    joint: ids.get(jointName),
    times,
    quats: angles.map(([rx, ry, rz]) => eulerQuat(rx, ry, rz)),
  });
  // Each clip owns its own channel list; sharing one array would leak walk keys
  // into the idle loop.
  const idle = [];
  const walk = [];
  const attack = [];

  // Idle — 1.8 s breathing loop.
  const idleTimes = [0, 0.9, 1.8];
  for (const jointName of groups.spine) idle.push(rotChannel(jointName, idleTimes, [[0.02, 0, 0], [0.05, 0.02, 0], [0.02, 0, 0]]));
  for (const jointName of groups.chest) idle.push(rotChannel(jointName, idleTimes, [[0, 0, 0], [-0.02, -0.03, 0], [0, 0, 0]]));
  for (const jointName of groups.head) idle.push(rotChannel(jointName, idleTimes, [[0, -0.06, 0], [0.03, 0.08, 0], [0, -0.06, 0]]));
  groups.arms.forEach((jointName, i) => {
    const sign = i === 0 ? 1 : -1;
    idle.push(rotChannel(jointName, idleTimes, [[0.04, 0, sign * 0.05], [0.09, 0, sign * 0.08], [0.04, 0, sign * 0.05]]));
  });
  for (const jointName of groups.tail) idle.push(rotChannel(jointName, idleTimes, [[0, -0.12, 0.05], [0, 0.12, -0.05], [0, -0.12, 0.05]]));
  for (const jointName of groups.wings) idle.push(rotChannel(jointName, idleTimes, [[0, 0.02, 0], [0, -0.02, 0], [0, 0.02, 0]]));

  // Walk — 1.0 s cycle with counter-swinging limbs.
  const walkTimes = [0, 0.25, 0.5, 0.75, 1.0];
  groups.legs.forEach((jointName, i) => {
    const sign = i % 2 === 0 ? 1 : -1;
    walk.push(rotChannel(jointName, walkTimes, [
      [0.5 * sign, 0, 0], [0, 0, 0], [-0.5 * sign, 0, 0], [0, 0, 0], [0.5 * sign, 0, 0],
    ]));
  });
  groups.arms.forEach((jointName, i) => {
    const sign = i === 0 ? -1 : 1;
    walk.push(rotChannel(jointName, walkTimes, [
      [0.42 * sign, 0, 0], [0, 0, 0], [-0.42 * sign, 0, 0], [0, 0, 0], [0.42 * sign, 0, 0],
    ]));
  });
  for (const jointName of groups.spine) walk.push(rotChannel(jointName, walkTimes, [[0, 0.07, 0], [0, 0, 0], [0, -0.07, 0], [0, 0, 0], [0, 0.07, 0]]));

  // Attack — 0.62 s wind-up, strike and recovery.
  const attackTimes = [0, 0.16, 0.3, 0.46, 0.62];
  const rightArm = groups.arms[1] || groups.arms[0];
  if (rightArm) {
    attack.push(rotChannel(rightArm, attackTimes, [
      [0, 0, 0], [-1.5, 0.35, 0], [-1.2, 0.5, 0.1], [0.85, 0.1, 0], [0, 0, 0],
    ]));
  }
  const leftArm = groups.arms[0];
  if (leftArm && groups.arms.length > 1) {
    attack.push(rotChannel(leftArm, attackTimes, [[0, 0, 0], [0.3, -0.3, 0], [0.4, -0.4, 0], [-0.2, 0.2, 0], [0, 0, 0]]));
  }
  for (const jointName of groups.spine) attack.push(rotChannel(jointName, attackTimes, [[0, 0, 0], [0, -0.35, 0], [0, -0.42, 0], [0.1, 0.3, 0], [0, 0, 0]]));
  for (const jointName of groups.head) attack.push(rotChannel(jointName, attackTimes, [[0, 0, 0], [0, 0.2, 0], [0, 0.25, 0], [0.12, -0.2, 0], [0, 0, 0]]));

  return [
    { name: 'Idle', channels: idle, duration: 1.8 },
    { name: 'Walk', channels: walk, duration: 1.0 },
    { name: 'Attack', channels: attack, duration: 0.62 },
  ].filter((clip) => clip.channels.length > 0);
}

// ── GLB packing ───────────────────────────────────────────────────────────
function createPacker() {
  const chunks = [];
  let byteLength = 0;
  const json = {
    asset: { version: '2.0', generator: 'Ashen Vow procedural asset pipeline' },
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [],
    meshes: [],
    materials: [],
    accessors: [],
    bufferViews: [],
    buffers: [],
    skins: [],
    animations: [],
  };

  function align() {
    const pad = (4 - (byteLength % 4)) % 4;
    if (pad) {
      chunks.push(Buffer.alloc(pad));
      byteLength += pad;
    }
  }

  function addView(typedArray, target) {
    align();
    const bytes = Buffer.from(typedArray.buffer, typedArray.byteOffset, typedArray.byteLength);
    const view = { buffer: 0, byteOffset: byteLength, byteLength: bytes.byteLength };
    if (target) view.target = target;
    json.bufferViews.push(view);
    chunks.push(Buffer.from(bytes));
    byteLength += bytes.byteLength;
    return json.bufferViews.length - 1;
  }

  function addAccessor(typedArray, type, componentType, target, extra = {}) {
    const bufferView = addView(typedArray, target);
    const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const accessor = {
      bufferView,
      componentType,
      count: typedArray.length / components,
      type,
      ...extra,
    };
    json.accessors.push(accessor);
    return json.accessors.length - 1;
  }

  function addRawBytes(bytes) {
    align();
    const buf = Buffer.from(bytes);
    const view = { buffer: 0, byteOffset: byteLength, byteLength: buf.byteLength };
    json.bufferViews.push(view);
    chunks.push(buf);
    byteLength += buf.byteLength;
    return json.bufferViews.length - 1;
  }

  function finish() {
    json.buffers.push({ byteLength });
    let jsonText = Buffer.from(JSON.stringify(json), 'utf8');
    const jsonPad = (4 - (jsonText.length % 4)) % 4;
    if (jsonPad) jsonText = Buffer.concat([jsonText, Buffer.alloc(jsonPad, 0x20)]);
    const bin = Buffer.concat(chunks);
    const binPad = (4 - (bin.length % 4)) % 4;
    const binPadded = binPad ? Buffer.concat([bin, Buffer.alloc(binPad)]) : bin;
    const header = Buffer.alloc(12);
    const total = 12 + 8 + jsonText.length + 8 + binPadded.length;
    header.writeUInt32LE(0x46546c67, 0);
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(total, 8);
    const jsonHeader = Buffer.alloc(8);
    jsonHeader.writeUInt32LE(jsonText.length, 0);
    jsonHeader.writeUInt32LE(0x4e4f534a, 4);
    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(binPadded.length, 0);
    binHeader.writeUInt32LE(0x004e4942, 4);
    return Buffer.concat([header, jsonHeader, jsonText, binHeader, binPadded]);
  }

  return { json, addAccessor, addRawBytes, finish };
}

function materialTable(names) {
  const packer = null;
  return names.map((name) => ({
    name,
    pbrMetallicRoughness: {
      baseColorFactor: MATERIALS[name].base,
      metallicFactor: MATERIALS[name].metallic,
      roughnessFactor: MATERIALS[name].roughness,
    },
    ...(MATERIALS[name].emissive ? { emissiveFactor: MATERIALS[name].emissive } : {}),
    doubleSided: false,
  }));
}

function buildCharacter({ name, skeleton, animGroups, parts, materialNames, extras = {} }) {
  const packer = createPacker();
  const { json, addAccessor } = packer;
  json.materials = materialTable(materialNames);
  const matIndex = (material) => {
    const index = materialNames.indexOf(material);
    return index === -1 ? 0 : index;
  };

  // Joint nodes
  const armatureNode = { name: `${name}_Armature`, children: [], translation: [0, 0, 0] };
  json.nodes.push(armatureNode);
  const nodeByJoint = new Map();
  for (const joint of skeleton) {
    const node = { name: `${name}_${joint.name}`, translation: joint.t, rotation: [0, 0, 0, 1], scale: [1, 1, 1] };
    if (!joint.parent) armatureNode.children.push(json.nodes.length);
    json.nodes.push(node);
    nodeByJoint.set(joint.name, json.nodes.length - 1);
  }
  for (const joint of skeleton) {
    if (!joint.parent) continue;
    const parent = json.nodes[nodeByJoint.get(joint.parent)];
    (parent.children || (parent.children = [])).push(nodeByJoint.get(joint.name));
  }

  // Skinned LOD meshes
  const lodNodes = [];
  for (let lod = 0; lod < 3; lod += 1) {
    const mesh = new Mesh(lod, matIndex);
    parts(mesh, lod);
    const position = new Float32Array(mesh.pos);
    const normal = new Float32Array(mesh.nrm);
    const uv = new Float32Array(mesh.uv);
    const joints = new Uint16Array(mesh.jnt.length * 4);
    const weights = new Float32Array(mesh.jnt.length * 4);
    mesh.jnt.forEach((joint, i) => {
      joints[i * 4] = nodeByJoint.get(joint) ?? 0;
      weights[i * 4] = 1;
    });
    let min = [Infinity, Infinity, Infinity];
    let max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < position.length; i += 3) {
      for (let c = 0; c < 3; c += 1) {
        min[c] = Math.min(min[c], position[i + c]);
        max[c] = Math.max(max[c], position[i + c]);
      }
    }
    const attributes = {
      POSITION: addAccessor(position, 'VEC3', 5126, 34962, { min, max }),
      NORMAL: addAccessor(normal, 'VEC3', 5126, 34962),
      TEXCOORD_0: addAccessor(uv, 'VEC2', 5126, 34962),
      JOINTS_0: addAccessor(joints, 'VEC4', 5123, 34962),
      WEIGHTS_0: addAccessor(weights, 'VEC4', 5126, 34962),
    };
    const primitives = [];
    for (const [material, indexList] of mesh.groups) {
      const indices = new Uint16Array(indexList);
      primitives.push({
        attributes,
        indices: addAccessor(indices, 'SCALAR', 5123, 34963),
        material,
        mode: 4,
      });
    }
    json.meshes.push({ name: `${name}_Mesh_LOD${lod}`, primitives });
    const node = { name: `${name}_LOD${lod}`, mesh: json.meshes.length - 1, skin: 0 };
    json.nodes.push(node);
    lodNodes.push(json.nodes.length - 1);
  }

  // Collision proxy: one low-poly capsule-ish box set, never drawn.
  {
    const mesh = new Mesh(2, matIndex);
    const bounds = characterBounds(parts);
    mesh.box([0, bounds.mid, 0], [bounds.width, bounds.height, bounds.depth], skeleton[0].name, materialNames[0]);
    const position = new Float32Array(mesh.pos);
    const normal = new Float32Array(mesh.nrm);
    const uv = new Float32Array(mesh.uv);
    const indices = new Uint16Array([...mesh.groups.values()].flat());
    json.meshes.push({
      name: `${name}_Collision`,
      primitives: [{
        attributes: {
          POSITION: addAccessor(position, 'VEC3', 5126, 34962),
          NORMAL: addAccessor(normal, 'VEC3', 5126, 34962),
          TEXCOORD_0: addAccessor(uv, 'VEC2', 5126, 34962),
        },
        indices: addAccessor(indices, 'SCALAR', 5123, 34963),
        material: 0,
      }],
    });
    json.nodes.push({ name: `${name}_COL`, mesh: json.meshes.length - 1 });
    json.scenes[0].nodes.push(json.nodes.length - 1);
  }

  // Skin with inverse bind matrices = inverse of each joint's bind world matrix.
  const world = jointWorld(skeleton);
  const ibm = new Float32Array(skeleton.length * 16);
  skeleton.forEach((joint, i) => {
    const p = world.get(joint.name);
    ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1], i * 16);
  });
  json.skins.push({
    name: `${name}_Skin`,
    skeleton: armatureNode.children[0] ?? 1,
    joints: skeleton.map((joint) => nodeByJoint.get(joint.name)),
    inverseBindMatrices: addAccessor(ibm, 'MAT4', 5126),
  });

  // Animation clips
  for (const clip of clipsFor(skeleton, animGroups)) {
    const channels = [];
    const samplers = [];
    for (const channel of clip.channels) {
      if (channel.joint === undefined) continue;
      const timeArray = new Float32Array(channel.times);
      const valueArray = new Float32Array(channel.quats.flat());
      const input = addAccessor(timeArray, 'SCALAR', 5126, null, {
        min: [channel.times[0]],
        max: [channel.times[channel.times.length - 1]],
      });
      const output = addAccessor(valueArray, 'VEC4', 5126);
      samplers.push({ input, output, interpolation: 'LINEAR' });
      channels.push({ sampler: samplers.length - 1, target: { node: channel.joint, path: 'rotation' } });
    }
    if (!channels.length) continue;
    json.animations.push({ name: clip.name, channels, samplers });
  }

  json.scenes[0].nodes.unshift(0);
  json.scenes[0].nodes.push(...lodNodes);
  json.nodes[0].extras = { ...extras, lods: 3, collision: `${name}_COL` };
  return packer.finish();
}

function characterBounds(parts) {
  // Authored bounds are stable per character family; measure the LOD2 build.
  const mesh = new Mesh(2, () => 0);
  parts(mesh, 2);
  let minY = Infinity;
  let maxY = -Infinity;
  let maxX = 0;
  let maxZ = 0;
  for (let i = 0; i < mesh.pos.length; i += 3) {
    minY = Math.min(minY, mesh.pos[i + 1]);
    maxY = Math.max(maxY, mesh.pos[i + 1]);
    maxX = Math.max(maxX, Math.abs(mesh.pos[i]));
    maxZ = Math.max(maxZ, Math.abs(mesh.pos[i + 2]));
  }
  return {
    mid: (minY + maxY) / 2,
    height: maxY - minY,
    width: maxX * 2,
    depth: maxZ * 2,
  };
}

// ── prop kit (static meshes, instanced by the renderer) ───────────────────
function propMesh(name, build, materials) {
  const mesh = new Mesh(0, (material) => (materials.indexOf(material) === -1 ? 0 : materials.indexOf(material)));
  build(mesh);
  return { name, mesh, materials };
}

const PROPS = [
  propMesh('worldtree', (m) => {
    m.cylinder([0, 0, 0], [0, 7.5, 0], 0.9, 0.55, 'root', 'bark', 12);
    m.cylinder([0, 7.5, 0], [0, 9, 0], 0.55, 0.35, 'root', 'barkDark', 10);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      m.cylinder([Math.cos(a) * 1.4, 0.1, Math.sin(a) * 1.4], [Math.cos(a) * 0.2, 1.4, Math.sin(a) * 0.2], 0.34, 0.16, 'root', 'bark', 6);
    }
    m.sphere([0, 9.4, 0], 2.6, 'root', 'leaf', [1.3, 0.75, 1.3], 10, 6);
    m.sphere([-1.8, 8.6, 0.6], 1.5, 'root', 'leaf', [1, 0.8, 1], 8, 5);
    m.sphere([1.7, 8.8, -0.5], 1.6, 'root', 'leaf', [1, 0.8, 1], 8, 5);
  }, ['bark', 'barkDark', 'leaf']),
  propMesh('hut', (m) => {
    m.cylinder([0, 0, 0], [0, 2.2, 0], 1.9, 1.8, 'root', 'stone', 10);
    m.cylinder([0, 2.2, 0], [0, 2.5, 0], 2.0, 2.0, 'root', 'wood', 10);
    m.cylinder([0, 2.4, 0], [0, 4.1, 0], 2.5, 0.25, 'root', 'thatch', 12);
    m.box([0, 1.1, 1.85], [0.8, 1.5, 0.2], 'root', 'dark');
    m.box([0, 2.6, 1.7], [0.4, 0.4, 0.3], 'root', 'ember');
  }, ['stone', 'wood', 'thatch', 'dark', 'ember']),
  propMesh('ruin', (m) => {
    m.box([-1.6, 2.4, 0], [1.0, 4.8, 1.0], 'root', 'stone');
    m.box([1.6, 2.4, 0], [1.0, 4.8, 1.0], 'root', 'stone');
    m.box([0, 5.1, 0], [4.4, 0.7, 1.2], 'root', 'stone');
    m.box([0, 5.6, 0.1], [3.2, 0.4, 0.9], 'root', 'stone');
    m.box([-1.6, 0.4, 1.2], [1.3, 0.8, 1.3], 'root', 'stone');
  }, ['stone']),
  propMesh('totem', (m) => {
    m.cylinder([0, 0, 0], [0, 3.4, 0], 0.4, 0.34, 'root', 'bark', 8);
    m.box([0, 2.2, 0], [0.9, 0.6, 0.7], 'root', 'bone');
    m.box([0, 2.2, 0.36], [0.2, 0.14, 0.06], 'root', 'ember');
    m.box([0, 1.4, 0], [0.7, 0.5, 0.6], 'root', 'bone');
    m.sphere([0, 3.6, 0], 0.3, 'root', 'ember');
  }, ['bark', 'bone', 'ember']),
  propMesh('crystal', (m) => {
    m.cylinder([0, 0, 0], [0, 3.4, 0], 0.55, 0.06, 'root', 'crystal', 6);
    m.cylinder([0.5, 0, 0.3], [1.1, 1.9, 0.5], 0.26, 0.03, 'root', 'crystal', 5);
    m.cylinder([-0.5, 0, -0.2], [-0.9, 1.5, -0.4], 0.2, 0.03, 'root', 'crystal', 5);
  }, ['crystal']),
  propMesh('rock', (m) => {
    m.sphere([0, 0.35, 0], 1.0, 'root', 'stone', [1.2, 0.6, 1], 8, 4);
  }, ['stone']),
  propMesh('bridge', (m) => {
    for (let i = 0; i < 9; i += 1) m.box([0, 0, i * 0.7 - 2.8], [2.6, 0.14, 0.55], 'root', 'wood');
    m.cylinder([-1.3, 0, -3], [-1.3, 1.1, 3], 0.06, 0.06, 'root', 'wood', 5);
    m.cylinder([1.3, 0, -3], [1.3, 1.1, 3], 0.06, 0.06, 'root', 'wood', 5);
  }, ['wood']),
  // Update XVII — 3D Scary Mode architecture. The renderer instances these
  // static meshes through the same PBR/shadow path as every other prop.
  propMesh('horror_manor', (m) => {
    m.box([0, 2.2, 0], [9, 4.4, 6], 'root', 'stone');
    m.box([-5.2, 1.6, 0], [3, 3.2, 4.5], 'root', 'stone');
    m.box([5.2, 1.6, 0], [3, 3.2, 4.5], 'root', 'stone');
    m.box([0, 4.7, 0], [10, 1.1, 6.8], 'root', 'dark');
    m.box([0, 5.6, -0.4], [7, 1.2, 5.2], 'root', 'dark');
    m.box([-3.6, 6.1, 0], [0.6, 2.2, 0.6], 'root', 'stone');
    m.box([0, 1.1, 3.05], [1.6, 2.2, 0.18], 'root', 'wood');
    for (const x of [-3, 0, 3]) m.box([x, 2.4, 3.04], [0.65, 1.05, 0.12], 'root', 'ember');
  }, ['stone', 'dark', 'wood', 'ember']),
  propMesh('horror_asylum', (m) => {
    m.box([0, 2.4, 0], [13, 4.8, 5], 'root', 'stone');
    m.box([0, 5.25, 0], [13.6, 0.9, 5.6], 'root', 'dark');
    m.box([-4.6, 7.4, 0], [2.4, 10, 3], 'root', 'stone');
    m.box([-4.6, 12.6, 0], [2.8, 1.2, 3.4], 'root', 'dark');
    m.box([0, 1.2, 2.56], [1.8, 2.4, 0.2], 'root', 'wood');
    for (const x of [-4.8, -2.4, 2.4, 4.8]) m.box([x, 2.6, 2.56], [0.55, 0.95, 0.12], 'root', 'ember');
  }, ['stone', 'dark', 'wood', 'ember']),
  propMesh('horror_chapel', (m) => {
    m.box([0, 2.2, 0], [6, 4.4, 10], 'root', 'stone');
    m.box([0, 4.85, 0], [7, 1.1, 11], 'root', 'dark');
    m.box([-4.2, 5.8, 0], [2.1, 8.8, 2.8], 'root', 'stone');
    m.cylinder([-4.2, 10.2, 0], [-4.2, 13.6, 0], 1.1, 0.04, 'root', 'dark', 4);
    m.box([0, 1.2, 5.06], [1.5, 2.4, 0.18], 'root', 'wood');
    for (const z of [-2.5, 0.5, 3]) m.box([3.04, 2.6, z], [0.12, 1.2, 0.7], 'root', 'crystal');
  }, ['stone', 'dark', 'wood', 'crystal']),
  propMesh('horror_mill', (m) => {
    m.cylinder([0, 0, 0], [0, 7.2, 0], 3.6, 2.4, 'root', 'stone', 12);
    m.cylinder([0, 7.2, 0], [0, 8.3, 0], 2.9, 0.1, 'root', 'dark', 12);
    m.box([0, 1.4, 3.5], [1.8, 2.8, 0.18], 'root', 'wood');
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      m.box([Math.cos(a) * 3.4, 9.2, Math.sin(a) * 0.6], [0.35, 4.4, 0.7], 'root', 'wood');
    }
    m.sphere([0, 9.2, 0], 0.8, 'root', 'ember');
  }, ['stone', 'dark', 'wood', 'ember']),
  propMesh('horror_lighthouse', (m) => {
    m.cylinder([0, 0, 0], [0, 10, 0], 2.8, 1.6, 'root', 'stone', 12);
    m.cylinder([0, 10, 0], [0, 11.2, 0], 1.9, 1.9, 'root', 'dark', 8);
    m.box([0, 11.6, 0], [2.2, 0.9, 2.2], 'root', 'crystal');
    m.cylinder([0, 12, 0], [0, 14.2, 0], 2.1, 0.15, 'root', 'dark', 8);
    m.box([0, 1.4, 2.5], [1.4, 2.8, 0.18], 'root', 'wood');
    for (const y of [3, 5.2, 7.4]) m.box([0, y, 2.65], [0.7, 0.8, 0.12], 'root', 'ember');
  }, ['stone', 'dark', 'wood', 'crystal', 'ember']),
  // Update XXV — architecture and landmarks for the other modes. These are
  // static meshes with the same PBR/shadow contract as every prop above.
  propMesh('cistern_arch', (m) => {
    m.box([-1.9, 2.1, 0], [1.1, 4.2, 1.1], 'root', 'stone');
    m.box([1.9, 2.1, 0], [1.1, 4.2, 1.1], 'root', 'stone');
    m.cylinder([-1.9, 4.2, 0], [1.9, 4.2, 0], 1.0, 1.0, 'root', 'stone', 8);
    m.box([0, 4.6, 0], [4.9, 0.5, 1.3], 'root', 'stone');
    for (const x of [-1.9, 1.9]) m.box([x, 0.3, 0], [1.4, 0.6, 1.5], 'root', 'stone');
    m.box([-1.9, 2.5, 0.58], [0.35, 0.9, 0.05], 'root', 'crystal');
  }, ['stone', 'crystal']),
  propMesh('cistern_pillar', (m) => {
    m.cylinder([0, 0, 0], [0, 5.2, 0], 0.62, 0.46, 'root', 'stone', 10);
    m.box([0, 0.2, 0], [1.7, 0.5, 1.7], 'root', 'stone');
    m.box([0, 5.3, 0], [1.5, 0.5, 1.5], 'root', 'stone');
    m.cylinder([0, 5.6, 0], [0, 6.2, 0], 0.34, 0.05, 'root', 'stone', 6);
    m.sphere([0, 4.4, 0.44], 0.16, 'root', 'crystal', [1, 1.6, 0.5]);
  }, ['stone', 'crystal']),
  propMesh('lantern_pyre', (m) => {
    m.cylinder([0, 0, 0], [0, 3.0, 0], 0.34, 0.2, 'root', 'wood', 8);
    m.box([0, 0.3, 0], [1.2, 0.6, 1.2], 'root', 'stone');
    m.box([0, 3.2, 0], [0.9, 0.9, 0.9], 'root', 'iron');
    for (const [x, z] of [[-0.45, 0], [0.45, 0], [0, -0.45], [0, 0.45]]) {
      m.cylinder([x, 3.0, z], [x, 3.4, z], 0.05, 0.05, 'root', 'iron', 4, false);
    }
    m.sphere([0, 3.2, 0], 0.26, 'root', 'wax', [1, 1.35, 1]);
    m.box([0, 3.75, 0], [1.0, 0.12, 1.0], 'root', 'iron');
  }, ['wood', 'stone', 'iron', 'wax']),
  propMesh('lantern_brazier', (m) => {
    m.cylinder([0, 0, 0], [0, 1.1, 0], 0.42, 0.3, 'root', 'iron', 8);
    m.cylinder([0, 1.1, 0], [0, 1.35, 0], 0.55, 0.62, 'root', 'iron', 10);
    m.sphere([0, 1.42, 0], 0.38, 'root', 'wax', [1, 0.75, 1]);
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2;
      m.cylinder([Math.cos(a) * 0.45, 1.2, Math.sin(a) * 0.45], [Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72], 0.07, 0.05, 'root', 'iron', 5);
    }
  }, ['iron', 'wax']),
  propMesh('pirate_wreck', (m) => {
    m.box([0, 1.0, 0], [7.4, 1.5, 3.0], 'root', 'wood', [0.12, 0, 0]);
    m.box([0, 1.9, 0], [6.2, 0.3, 2.4], 'root', 'wood');
    m.cylinder([0, 2.0, 0], [0, 7.0, 0], 0.16, 0.12, 'root', 'wood', 6);
    m.taper([0, 5.2, 0], [1.6, 0, 0.02], [0, 6.6, 0], [1.9, 0, 0.02], 'root', 'shroudPale');
    m.taper([0, 2.6, 0], [1.2, 0, 0.02], [0, 4.2, 0], [1.5, 0, 0.02], 'root', 'shroud');
    for (const x of [-2.4, 2.4]) m.cylinder([x, 0.2, 1.1], [x, 2.2, 1.1], 0.1, 0.08, 'root', 'wood', 5);
    m.sphere([0, 0.2, 2.2], 0.5, 'root', 'seawater', [1.6, 0.25, 1]);
  }, ['wood', 'shroud', 'shroudPale', 'seawater']),
  propMesh('pirate_dock', (m) => {
    for (let i = 0; i < 10; i += 1) m.box([0, 0.1, i * 0.8 - 3.6], [3.2, 0.16, 0.6], 'root', 'wood');
    for (const z of [-3.6, 0, 3.6]) {
      for (const x of [-1.5, 1.5]) m.cylinder([x, 0.1, z], [x, -2.6, z], 0.16, 0.14, 'root', 'wood', 6);
    }
    m.cylinder([1.5, 0.1, 3.4], [1.5, 2.4, 3.4], 0.12, 0.1, 'root', 'rust', 6);
    m.sphere([1.5, 2.5, 3.4], 0.2, 'root', 'ember');
  }, ['wood', 'rust', 'ember']),
  propMesh('veil_shrine', (m) => {
    m.cylinder([0, 0, 0], [0, 0.5, 0], 1.0, 0.85, 'root', 'stone', 10);
    m.cylinder([0, 0.5, 0], [0, 3.1, 0], 0.55, 0.4, 'root', 'stone', 8);
    m.box([0, 3.4, 0], [1.5, 0.45, 1.5], 'root', 'stone');
    m.sphere([0, 3.7, 0], 0.24, 'root', 'ectoplasm', [1, 1.3, 1]);
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      m.cylinder([Math.cos(a) * 1.1, 0.2, Math.sin(a) * 1.1], [Math.cos(a) * 1.1, 1.4, Math.sin(a) * 1.1], 0.05, 0.02, 'root', 'bone', 5);
    }
  }, ['stone', 'ectoplasm', 'bone']),
  propMesh('dread_altar', (m) => {
    m.box([0, 0.6, 0], [3.4, 1.2, 2.2], 'root', 'stone');
    m.box([0, 1.25, 0], [3.8, 0.2, 2.6], 'root', 'stone');
    m.box([0, 1.5, 0], [0.9, 0.4, 0.9], 'root', 'dark');
    m.sphere([0, 1.72, 0], 0.16, 'root', 'ember');
    for (const x of [-1.5, 1.5]) m.cylinder([x, 1.2, 0], [x, 3.0, 0], 0.09, 0.05, 'root', 'bone', 5);
    for (const x of [-1.5, 1.5]) m.sphere([x, 3.05, 0], 0.12, 'root', 'ember', [1, 1.4, 1]);
  }, ['stone', 'dark', 'ember', 'bone']),
  propMesh('wd_bastion', (m) => {
    m.cylinder([0, 0, 0], [0, 3.6, 0], 2.0, 1.75, 'root', 'stone', 10);
    m.cylinder([0, 3.6, 0], [0, 4.3, 0], 2.2, 2.1, 'root', 'stone', 10);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      m.box([Math.cos(a) * 1.9, 4.6, Math.sin(a) * 1.9], [0.6, 0.7, 0.6], 'root', 'stone');
    }
    m.box([0, 2.0, 1.95], [0.9, 1.6, 0.14], 'root', 'wood');
    m.box([0, 5.4, 0], [0.16, 2.0, 0.16], 'root', 'wood');
    m.taper([0.1, 5.2, 0], [0.7, 0, 0.02], [0.1, 4.2, 0], [0.7, 0, 0.02], 'root', 'cloth');
  }, ['stone', 'wood', 'cloth']),
];

function buildPropsFile() {
  const packer = createPacker();
  const { json, addAccessor } = packer;
  const materialNames = [...new Set(PROPS.flatMap((prop) => prop.materials))];
  json.materials = materialTable(materialNames);
  for (const prop of PROPS) {
    const mesh = prop.mesh;
    const position = new Float32Array(mesh.pos);
    const normal = new Float32Array(mesh.nrm);
    const uv = new Float32Array(mesh.uv);
    const attributes = {
      POSITION: addAccessor(position, 'VEC3', 5126, 34962),
      NORMAL: addAccessor(normal, 'VEC3', 5126, 34962),
      TEXCOORD_0: addAccessor(uv, 'VEC2', 5126, 34962),
    };
    const primitives = [];
    for (const [material, indexList] of mesh.groups) {
      primitives.push({
        attributes,
        indices: addAccessor(new Uint16Array(indexList), 'SCALAR', 5123, 34963),
        material,
      });
    }
    json.meshes.push({ name: `prop_${prop.name}`, primitives });
    json.nodes.push({ name: prop.name, mesh: json.meshes.length - 1 });
    json.scenes[0].nodes.push(json.nodes.length - 1);
  }
  return packer.finish();
}

// ── character registry ────────────────────────────────────────────────────
const HUMANOID_MATERIALS = ['steel', 'steelLight', 'steelDark', 'gold', 'cloth', 'clothBlue', 'leather', 'skin', 'dark', 'bone', 'bark', 'glow', 'hide', 'hideDark'];
const BEAST_MATERIALS = ['hide', 'hideDark', 'bone', 'glow', 'ember', 'bark', 'leaf'];
const CHITIN_MATERIALS = ['chitin', 'chitinLight', 'bone', 'dark', 'glow'];
const TITAN_MATERIALS = ['bark', 'barkDark', 'leaf', 'bone', 'glow'];

const CHARACTERS = [
  {
    file: 'sera.glb', name: 'Sera',
    skeleton: HUMANOID, animGroups: HUMAN_ANIM, materialNames: HUMANOID_MATERIALS,
    parts: (m) => humanoid(m, { weapon: 'sword', shield: true }),
    extras: { role: 'knight', class: 'Sera', archetype: 'humanoid' },
  },
  {
    file: 'villager.glb', name: 'Villager',
    skeleton: HUMANOID, animGroups: HUMAN_ANIM, materialNames: HUMANOID_MATERIALS,
    parts: (m) => humanoid(m, { weapon: 'staff', plate: 'clothGreen', plateDark: 'bark', cloth: 'clothGreen' }),
    extras: { role: 'npc', class: 'Villager', archetype: 'humanoid' },
  },
  {
    file: 'prowler.glb', name: 'Prowler',
    skeleton: BEAST, animGroups: BEAST_ANIM, materialNames: BEAST_MATERIALS,
    parts: prowlerParts,
    extras: { role: 'enemy', class: 'Prowler', archetype: 'beast' },
  },
  {
    file: 'beetle.glb', name: 'Beetle',
    skeleton: BEAST, animGroups: BEAST_ANIM, materialNames: CHITIN_MATERIALS,
    parts: beetleParts,
    extras: { role: 'enemy', class: 'Beetle', archetype: 'beast' },
  },
  {
    file: 'stalker.glb', name: 'Stalker',
    skeleton: HUMANOID, animGroups: { ...HUMAN_ANIM, arms: ['shoulderL', 'shoulderR'] }, materialNames: [...CHITIN_MATERIALS, ...BEAST_MATERIALS, 'barkDark'],
    parts: stalkerParts,
    extras: { role: 'enemy', class: 'Stalker', archetype: 'spindly' },
  },
  {
    file: 'alpha.glb', name: 'Alpha',
    skeleton: BEAST, animGroups: BEAST_ANIM, materialNames: [...BEAST_MATERIALS, 'bone'],
    parts: alphaParts,
    extras: { role: 'elite', class: 'Alpha', archetype: 'beast' },
  },
  {
    file: 'yggvar.glb', name: 'Yggvar',
    skeleton: TITAN, animGroups: TITAN_ANIM, materialNames: [...TITAN_MATERIALS, 'stone'],
    parts: titanParts,
    extras: { role: 'boss', class: 'Yggvar', archetype: 'titan', height: 6.4 },
  },
  // Update XXV — the eight Scary Mode ghosts get their own authored models
  // instead of borrowing the stalker rig. Keys match mode3d_horror entities.
  ...[
    ['hollow_wraith', 'Hollow Wraith', hollowWraithParts],
    // (display names stay human-readable; node names are derived from the key)
    ['night_stalker', 'Night Stalker', nightStalkerParts],
    ['silent_knight', 'Silent Knight', silentKnightParts],
    ['forgotten_one', 'Forgotten One', forgottenOneParts],
    ['weeping_mother', 'Weeping Mother', weepingMotherParts],
    ['mirror_double', 'Mirror Double', mirrorDoubleParts],
    ['lantern_eater', 'Lantern Eater', lanternEaterParts],
    ['drowned_bell', 'Drowned Bell', drownedBellParts],
  ].map(([key, display, parts]) => ({
    file: `ghost_${key}.glb`,
    // Node names must stay single-token so the `Name_COL` collision convention
    // holds for every character in the kit.
    name: key.split('_').map((part) => part[0].toUpperCase() + part.slice(1)).join(''),
    skeleton: HUMANOID, animGroups: HUMAN_ANIM,
    materialNames: [...new Set([...HUMANOID_MATERIALS, 'shroud', 'shroudPale', 'ectoplasm', 'porcelain', 'wax', 'rust', 'seawater', 'iron', 'crystal'])],
    parts: (m) => parts(m),
    extras: { role: 'ghost', class: display, archetype: 'spectral', ghost: key },
  })),
];

// ── WebP PBR Texture Packing (ORM: R=AO, G=Roughness, B=Metallic) ──────────
const _pbrWebpCache = new Map();

export function encodePngToWebp(pngBytes, quality = 82) {
  const py = process.env.PYTHON_BIN || 'python';
  const script = [
    'import sys, io',
    'from PIL import Image',
    'raw = sys.stdin.buffer.read()',
    'im = Image.open(io.BytesIO(raw))',
    'buf = io.BytesIO()',
    `im.save(buf, format="WEBP", quality=${Number(quality) || 82}, method=4)`,
    'sys.stdout.buffer.write(buf.getvalue())',
  ].join('; ');
  const res = spawnSync(py, ['-c', script], { input: Buffer.from(pngBytes), maxBuffer: 16 * 1024 * 1024 });
  if (res.status !== 0 || !res.stdout?.length) return null;
  return new Uint8Array(res.stdout);
}

export function generateOrmPbrTexturesWebP(size = 512, seed = 17, accent = [255, 160, 80]) {
  const key = `${size}:${seed}:${accent.join(',')}`;
  if (_pbrWebpCache.has(key)) return _pbrWebpCache.get(key);
  const py = process.env.PYTHON_BIN || 'python';
  const script = `
import sys, io, json, base64, math
from PIL import Image

size = ${Number(size)}
seed = ${Number(seed)}
half = size // 2
# Build deterministic procedural tileable surface micro-grain + UV border AO + rune emissive
albedo = Image.new("RGB", (size, size))
orm = Image.new("RGB", (size, size))
emissive = Image.new("RGB", (size, size))
ap = albedo.load()
op = orm.load()
ep = emissive.load()

for y in range(size):
    ny = y / max(1, size - 1)
    edge_y = min(ny, 1.0 - ny) * 2.0
    by = y // 8
    for x in range(size):
        nx = x / max(1, size - 1)
        edge_x = min(nx, 1.0 - nx) * 2.0
        border = min(1.0, min(edge_x, edge_y) * 3.5)
        bx = x // 8
        h = ((bx * 73856093) ^ (by * 19349663) ^ (seed * 83492791)) & 0xFFFF
        grain = ((h % 31) / 31.0) - 0.5
        wave = math.sin(nx * math.pi * 4.0 + seed) * math.cos(ny * math.pi * 4.0)
        alb = max(226, min(255, int(244 + grain * 10 + wave * 6)))
        ao = max(202, min(255, int(220 + 35 * border + grain * 5)))
        rough = max(214, min(255, int(238 + grain * 12 - wave * 6)))
        metal = max(224, min(255, int(244 + wave * 8 + grain * 6)))
        ap[x, y] = (alb, alb, alb)
        op[x, y] = (ao, rough, metal)
        ring = abs(math.hypot(nx - 0.5, ny - 0.5) - 0.28)
        glow = max(0.0, 1.0 - ring * 16.0)
        em_v = max(185, min(255, int(212 + glow * 43 + wave * 8)))
        ep[x, y] = (em_v, em_v, em_v)

def to_webp(im, q=78):
    b = io.BytesIO()
    im.save(b, format="WEBP", quality=q, method=6)
    return base64.b64encode(b.getvalue()).decode("ascii")

print(json.dumps({
    "albedo": to_webp(albedo, 78),
    "orm": to_webp(orm, 78),
    "emissive": to_webp(emissive, 75),
}))
`.trim();
  const res = spawnSync(py, ['-c', script], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (res.status !== 0 || !res.stdout) return null;
  const parsed = JSON.parse(res.stdout);
  const out = {
    size,
    albedoWebp: new Uint8Array(Buffer.from(parsed.albedo, 'base64')),
    ormWebp: new Uint8Array(Buffer.from(parsed.orm, 'base64')),
    emissiveWebp: new Uint8Array(Buffer.from(parsed.emissive, 'base64')),
  };
  _pbrWebpCache.set(key, out);
  return out;
}

// ── GLB Optimization: vertex welding, unused channel pruning, quantization ──
function quantizePositionsU16(positions) {
  const count = positions.length / 3;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count; i += 1) {
    for (let c = 0; c < 3; c += 1) {
      const v = positions[i * 3 + c];
      if (v < min[c]) min[c] = v;
      if (v > max[c]) max[c] = v;
    }
  }
  const r5 = (v) => Math.round(v * 1e5) / 1e5;
  const rMin = min.map(r5);
  const rScale = [0, 1, 2].map((c) => Math.max(1e-5, r5(max[c] - min[c])));
  const out = new Uint16Array(positions.length);
  for (let i = 0; i < count; i += 1) {
    for (let c = 0; c < 3; c += 1) {
      const n = Math.max(0, Math.min(1, (positions[i * 3 + c] - rMin[c]) / rScale[c]));
      out[i * 3 + c] = Math.round(n * 65535);
    }
  }
  return { data: out, min: rMin, max: max.map(r5), scale: rScale };
}

function quantizeNormalsI8(normals) {
  const out = new Int8Array(normals.length);
  for (let i = 0; i < normals.length; i += 1) {
    out[i] = Math.max(-127, Math.min(127, Math.round(normals[i] * 127)));
  }
  return out;
}

function quantizeUVsU16(uvs) {
  let minU = Infinity, minV = Infinity, maxU = -Infinity, maxV = -Infinity;
  for (let i = 0; i < uvs.length; i += 2) {
    if (uvs[i] < minU) minU = uvs[i];
    if (uvs[i] > maxU) maxU = uvs[i];
    if (uvs[i + 1] < minV) minV = uvs[i + 1];
    if (uvs[i + 1] > maxV) maxV = uvs[i + 1];
  }
  const inUnit = minU >= 0 && minV >= 0 && maxU <= 1 && maxV <= 1;
  const min = inUnit ? [0, 0] : [minU, minV];
  const scale = inUnit ? [1, 1] : [Math.max(1e-6, maxU - minU), Math.max(1e-6, maxV - minV)];
  const out = new Uint16Array(uvs.length);
  for (let i = 0; i < uvs.length; i += 2) {
    out[i] = Math.round(Math.max(0, Math.min(1, (uvs[i] - min[0]) / scale[0])) * 65535);
    out[i + 1] = Math.round(Math.max(0, Math.min(1, (uvs[i + 1] - min[1]) / scale[1])) * 65535);
  }
  return { data: out, dequantize: inUnit ? null : { min, scale } };
}

function quantizeWeightsU8(weights) {
  const out = new Uint8Array(weights.length);
  for (let i = 0; i < weights.length; i += 4) {
    let sum = 0;
    for (let c = 0; c < 4; c += 1) {
      out[i + c] = Math.round(Math.max(0, Math.min(1, weights[i + c])) * 255);
      sum += out[i + c];
    }
    if (sum !== 255 && sum > 0) {
      let maxIdx = 0;
      for (let c = 1; c < 4; c += 1) if (out[i + c] > out[i + maxIdx]) maxIdx = c;
      out[i + maxIdx] = Math.max(0, Math.min(255, out[i + maxIdx] + (255 - sum)));
    }
  }
  return out;
}

function weldPrimitive(primitive) {
  const count = primitive.vertexCount;
  if (!count || !primitive.positions) return primitive;
  const srcIndices = primitive.indices || Uint32Array.from({ length: count }, (_, i) => i);
  const map = new Map();
  const pos = [];
  const nrm = primitive.normals ? [] : null;
  const uv = primitive.uvs ? [] : null;
  const jnt = primitive.joints ? [] : null;
  const wgt = primitive.weights ? [] : null;
  const newIndices = [];
  const q = (v) => Math.round(v * 10000);

  for (let k = 0; k < srcIndices.length; k += 1) {
    const vi = srcIndices[k];
    const px = primitive.positions[vi * 3];
    const py = primitive.positions[vi * 3 + 1];
    const pz = primitive.positions[vi * 3 + 2];
    let key = `${q(px)},${q(py)},${q(pz)}`;
    if (nrm) {
      key += `|${q(primitive.normals[vi * 3])},${q(primitive.normals[vi * 3 + 1])},${q(primitive.normals[vi * 3 + 2])}`;
    }
    if (uv) {
      key += `|${q(primitive.uvs[vi * 2])},${q(primitive.uvs[vi * 2 + 1])}`;
    }
    if (jnt) {
      key += `|${primitive.joints[vi * 4]},${primitive.joints[vi * 4 + 1]},${primitive.joints[vi * 4 + 2]},${primitive.joints[vi * 4 + 3]}`;
    }
    if (wgt) {
      key += `|${q(primitive.weights[vi * 4])},${q(primitive.weights[vi * 4 + 1])},${q(primitive.weights[vi * 4 + 2])},${q(primitive.weights[vi * 4 + 3])}`;
    }
    let idx = map.get(key);
    if (idx === undefined) {
      idx = pos.length / 3;
      map.set(key, idx);
      pos.push(px, py, pz);
      if (nrm) nrm.push(primitive.normals[vi * 3], primitive.normals[vi * 3 + 1], primitive.normals[vi * 3 + 2]);
      if (uv) uv.push(primitive.uvs[vi * 2], primitive.uvs[vi * 2 + 1]);
      if (jnt) jnt.push(primitive.joints[vi * 4], primitive.joints[vi * 4 + 1], primitive.joints[vi * 4 + 2], primitive.joints[vi * 4 + 3]);
      if (wgt) wgt.push(primitive.weights[vi * 4], primitive.weights[vi * 4 + 1], primitive.weights[vi * 4 + 2], primitive.weights[vi * 4 + 3]);
    }
    newIndices.push(idx);
  }

  const outCount = pos.length / 3;
  return {
    ...primitive,
    positions: new Float32Array(pos),
    normals: nrm ? new Float32Array(nrm) : null,
    uvs: uv ? new Float32Array(uv) : null,
    joints: jnt ? (outCount < 65536 && Math.max(...jnt) < 256 ? new Uint8Array(jnt) : new Uint16Array(jnt)) : null,
    weights: wgt ? new Float32Array(wgt) : null,
    indices: outCount < 65536 ? new Uint16Array(newIndices) : new Uint32Array(newIndices),
    vertexCount: outCount,
  };
}

export function optimizeGLBBuffer(buffer, options = {}) {
  const {
    quantize = true,
    weld = true,
    pruneUnused = true,
    pbrTextures = null,
    minAnimKeys = 3,
    transcodeImagesToWebp = true,
  } = options;

  const asset = parseGLB(buffer);
  const srcJson = asset.json;
  const packer = createPacker();
  const { json, addAccessor } = packer;
  json.asset = {
    version: '2.0',
    generator: srcJson.asset?.generator || 'Ashen Vow GLB optimizer',
    extras: {
      ...(srcJson.asset?.extras || {}),
      optimization: {
        pipeline: 'ashen-vow-v0.48',
        welded: Boolean(weld),
        quantized: Boolean(quantize),
        channelPruned: Boolean(pruneUnused),
        ormPacked: Boolean(pbrTextures),
        textureFormat: 'image/webp',
      },
    },
  };

  // Remap materials (pruning unused materials when requested)
  const usedMatSet = new Set();
  for (const m of srcJson.meshes || []) {
    for (const p of m.primitives || []) {
      if (p.material !== undefined && p.material >= 0) usedMatSet.add(p.material);
    }
  }
  const srcMats = srcJson.materials || [];
  const matRemap = new Map();
  if (pruneUnused && usedMatSet.size > 0) {
    [...usedMatSet].sort((a, b) => a - b).forEach((oldIdx) => {
      matRemap.set(oldIdx, json.materials.length);
      json.materials.push(structuredClone(srcMats[oldIdx]));
    });
  } else {
    srcMats.forEach((m, oldIdx) => {
      matRemap.set(oldIdx, oldIdx);
      json.materials.push(structuredClone(m));
    });
  }

  // Handle images / textures (preserve+transcode or embed packed ORM + Albedo + Emissive WebP)
  const srcImages = asset.getImages();
  const extensionsUsed = new Set(srcJson.extensionsUsed || []);
  const addWebpImage = (name, bytes, extra = {}) => {
    const pad = (4 - (packer._byteLength?.() ?? 0) % 4) % 4;
    void pad;
    const bv = packer.addRawBytes(bytes);
    json.images = json.images || [];
    json.images.push({ name, bufferView: bv, mimeType: 'image/webp', extras: extra });
    return json.images.length - 1;
  };
  const addTextureForImage = (imgIdx) => {
    json.samplers = json.samplers || [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }];
    json.textures = json.textures || [];
    json.textures.push({
      sampler: 0,
      source: imgIdx,
      extensions: { EXT_texture_webp: { source: imgIdx } },
    });
    extensionsUsed.add('EXT_texture_webp');
    return json.textures.length - 1;
  };

  if (srcImages.length > 0) {
    const imgRemap = new Map();
    for (const img of srcImages) {
      if (!img.bytes) continue;
      let bytes = img.bytes;
      let mime = img.mimeType;
      if (transcodeImagesToWebp && mime !== 'image/webp') {
        const webp = encodePngToWebp(bytes, 82);
        if (webp) {
          bytes = webp;
          mime = 'image/webp';
        }
      }
      const bv = packer.addRawBytes(bytes);
      json.images = json.images || [];
      imgRemap.set(img.index, json.images.length);
      json.images.push({ name: img.name, bufferView: bv, mimeType: mime, ...(img.extras ? { extras: img.extras } : {}) });
    }
    if (srcJson.samplers?.length) json.samplers = structuredClone(srcJson.samplers);
    if (srcJson.textures?.length) {
      json.textures = srcJson.textures.map((t) => {
        const src = t.extensions?.EXT_texture_webp?.source ?? t.source;
        const mapped = imgRemap.get(src) ?? 0;
        const isWebp = json.images?.[mapped]?.mimeType === 'image/webp';
        if (isWebp) extensionsUsed.add('EXT_texture_webp');
        return {
          sampler: t.sampler ?? 0,
          source: mapped,
          ...(isWebp ? { extensions: { EXT_texture_webp: { source: mapped } } } : {}),
        };
      });
    }
  } else if (pbrTextures && json.materials.length > 0) {
    const albImg = addWebpImage('albedo', pbrTextures.albedoWebp, { role: 'albedo', size: pbrTextures.size });
    const ormImg = addWebpImage('orm', pbrTextures.ormWebp, { role: 'orm', channels: 'R=AO,G=Roughness,B=Metallic', size: pbrTextures.size });
    const emImg = addWebpImage('emissive', pbrTextures.emissiveWebp, { role: 'emissive', size: pbrTextures.size });
    const albTex = addTextureForImage(albImg);
    const ormTex = addTextureForImage(ormImg);
    const emTex = addTextureForImage(emImg);
    for (const mat of json.materials) {
      mat.pbrMetallicRoughness = mat.pbrMetallicRoughness || {};
      mat.pbrMetallicRoughness.baseColorTexture = { index: albTex };
      mat.pbrMetallicRoughness.metallicRoughnessTexture = { index: ormTex };
      mat.occlusionTexture = { index: ormTex, strength: 0.85 };
      if (mat.emissiveFactor && (mat.emissiveFactor[0] > 0 || mat.emissiveFactor[1] > 0 || mat.emissiveFactor[2] > 0)) {
        mat.emissiveTexture = { index: emTex };
      }
    }
  }

  // Track which meshes are skinned
  const skinnedMeshes = new Set();
  for (const node of srcJson.nodes || []) {
    if (node.mesh !== undefined && node.skin !== undefined) skinnedMeshes.add(node.mesh);
  }

  // Copy & optimize meshes
  for (let mi = 0; mi < asset.meshCount(); mi += 1) {
    const srcMesh = asset.getMesh(mi);
    const isSkinned = skinnedMeshes.has(mi);
    const outPrims = [];
    for (const rawPrim of srcMesh.primitives) {
      const prim = weld ? weldPrimitive(rawPrim) : rawPrim;
      const attrs = {};
      if (prim.positions) {
        if (quantize) {
          const qp = quantizePositionsU16(prim.positions);
          attrs.POSITION = addAccessor(qp.data, 'VEC3', 5123, 34962, {
            normalized: true,
            extras: { dequantize: { min: qp.min, scale: qp.scale } },
          });
        } else {
          attrs.POSITION = addAccessor(prim.positions, 'VEC3', 5126, 34962);
        }
      }
      if (prim.normals) {
        if (quantize) {
          attrs.NORMAL = addAccessor(quantizeNormalsI8(prim.normals), 'VEC3', 5120, 34962, { normalized: true });
        } else {
          attrs.NORMAL = addAccessor(prim.normals, 'VEC3', 5126, 34962);
        }
      }
      if (prim.uvs) {
        if (quantize) {
          const qu = quantizeUVsU16(prim.uvs);
          attrs.TEXCOORD_0 = addAccessor(qu.data, 'VEC2', 5123, 34962, {
            normalized: true,
            ...(qu.dequantize ? { extras: { dequantize: qu.dequantize } } : {}),
          });
        } else {
          attrs.TEXCOORD_0 = addAccessor(prim.uvs, 'VEC2', 5126, 34962);
        }
      }
      if (isSkinned && prim.joints && prim.weights) {
        const maxJ = prim.joints.reduce((m, v) => Math.max(m, v), 0);
        const jArr = maxJ < 256 ? new Uint8Array(prim.joints) : new Uint16Array(prim.joints);
        attrs.JOINTS_0 = addAccessor(jArr, 'VEC4', maxJ < 256 ? 5121 : 5123, 34962);
        attrs.WEIGHTS_0 = quantize
          ? addAccessor(quantizeWeightsU8(prim.weights), 'VEC4', 5121, 34962, { normalized: true })
          : addAccessor(prim.weights, 'VEC4', 5126, 34962);
      }
      // Note: unused channels like COLOR_0 / TANGENT are pruned unless explicitly present in shader
      const outPrim = {
        attributes: attrs,
        material: matRemap.get(prim.material) ?? 0,
        mode: prim.mode ?? 4,
      };
      if (prim.indices) {
        const idxArr = prim.vertexCount < 65536 ? new Uint16Array(prim.indices) : new Uint32Array(prim.indices);
        outPrim.indices = addAccessor(idxArr, 'SCALAR', prim.vertexCount < 65536 ? 5123 : 5125, 34963);
      }
      outPrims.push(outPrim);
    }
    json.meshes.push({ name: srcMesh.name, primitives: outPrims });
  }

  // Copy nodes & scene
  json.nodes = structuredClone(srcJson.nodes || []);
  json.scenes = structuredClone(srcJson.scenes || [{ nodes: [] }]);
  json.scene = srcJson.scene ?? 0;

  // Copy skins
  for (let si = 0; si < (srcJson.skins?.length || 0); si += 1) {
    const skin = asset.getSkin(si);
    json.skins.push({
      name: srcJson.skins[si].name || `skin_${si}`,
      skeleton: skin.skeleton,
      joints: skin.joints,
      ...(skin.inverseBindMatrices ? { inverseBindMatrices: addAccessor(new Float32Array(skin.inverseBindMatrices), 'MAT4', 5126) } : {}),
    });
  }

  // Copy animations with unused/redundant channel pruning + int16 quaternion quantization
  for (const clip of asset.getAnimations()) {
    const channels = [];
    const samplers = [];
    for (const ch of clip.channels) {
      let times = ch.times;
      let values = ch.values;
      const comps = ch.valueComponents;
      if (pruneUnused && times.length > minAnimKeys) {
        const keep = [0];
        for (let i = 1; i < times.length - 1; i += 1) {
          let changed = false;
          for (let c = 0; c < comps; c += 1) {
            if (Math.abs(values[i * comps + c] - values[(i - 1) * comps + c]) > 1e-4) {
              changed = true;
              break;
            }
          }
          if (changed || keep.length + (times.length - i) <= minAnimKeys) keep.push(i);
        }
        keep.push(times.length - 1);
        if (keep.length < times.length && keep.length >= minAnimKeys) {
          times = keep.map((idx) => times[idx]);
          values = keep.flatMap((idx) => values.slice(idx * comps, idx * comps + comps));
        }
      }
      const timeArr = new Float32Array(times);
      const inputAcc = addAccessor(timeArr, 'SCALAR', 5126, null, { min: [times[0]], max: [times[times.length - 1]] });
      let outputAcc;
      if (quantize && ch.path === 'rotation') {
        const qOut = new Int16Array(values.length);
        for (let i = 0; i < values.length; i += 1) {
          qOut[i] = Math.max(-32767, Math.min(32767, Math.round(values[i] * 32767)));
        }
        outputAcc = addAccessor(qOut, 'VEC4', 5122, null, { normalized: true });
      } else {
        const vecType = comps === 4 ? 'VEC4' : comps === 3 ? 'VEC3' : comps === 2 ? 'VEC2' : 'SCALAR';
        outputAcc = addAccessor(new Float32Array(values), vecType, 5126);
      }
      samplers.push({ input: inputAcc, output: outputAcc, interpolation: ch.interpolation || 'LINEAR' });
      channels.push({ sampler: samplers.length - 1, target: { node: ch.node, path: ch.path } });
    }
    if (channels.length > 0) json.animations.push({ name: clip.name, channels, samplers });
  }

  if (extensionsUsed.size > 0) json.extensionsUsed = [...extensionsUsed];
  return packer.finish();
}

const isMain = process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (isMain) {
  mkdirSync(OUT_DIR, { recursive: true });
  const tex512 = generateOrmPbrTexturesWebP(512, 17);
  const tex1024 = generateOrmPbrTexturesWebP(1024, 42);
  let total = 0;
  for (const character of CHARACTERS) {
    const rawBuffer = buildCharacter(character);
    const isBoss = character.extras?.role === 'boss' || character.extras?.role === 'elite';
    const pbrTextures = isBoss ? tex1024 : tex512;
    const buffer = optimizeGLBBuffer(rawBuffer, { quantize: true, weld: true, pruneUnused: true, pbrTextures, minAnimKeys: 3 });
    writeFileSync(join(OUT_DIR, character.file), buffer);
    total += buffer.length;
    console.log(`  ${character.file.padEnd(24)} ${(buffer.length / 1024).toFixed(1)} KB (raw ${(rawBuffer.length / 1024).toFixed(1)} KB)`);
  }
  const rawProps = buildPropsFile();
  const propsBuffer = optimizeGLBBuffer(rawProps, { quantize: true, weld: true, pruneUnused: true, pbrTextures: tex512 });
  writeFileSync(join(OUT_DIR, 'props.glb'), propsBuffer);
  total += propsBuffer.length;
  console.log(`  ${'props.glb'.padEnd(24)} ${(propsBuffer.length / 1024).toFixed(1)} KB (raw ${(rawProps.length / 1024).toFixed(1)} KB)`);
  console.log(`exported ${CHARACTERS.length + 1} GLB files, ${(total / 1024).toFixed(1)} KB (${(total / 1048576).toFixed(2)} MiB) total into assets/3d/`);
}
