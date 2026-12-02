// Ashen Vow — boss dialogue 3D portrait.
//
// Plays the Blender-authored GLB that matches the speaking boss inside the
// dialogue panel. It is a deliberately small WebGL2 skinned-mesh renderer:
// one model, two clips (Idle loops, Attack fires once when a line advances),
// a transparent canvas and a PNG fallback owned by the shell.
//
// No DOM work happens at import time, so Node tests can import the module
// safely. The shell creates the canvas and drives show()/attack()/hide().
import {
  parseGLB,
  mat4FromTRS,
  mat4Multiply,
  mat4Perspective,
  mat4LookAt,
  sampleChannel,
} from './glb.js';

const MAX_JOINTS = 16;

export const PORTRAIT_MODES = ['auto', 'off', 'on'];
export const PORTRAIT_MODE_LABELS = { auto: 'AUTO', off: 'OFF', on: 'ON' };

export function sanitizePortraitMode(value) {
  return PORTRAIT_MODES.includes(value) ? value : 'auto';
}

// 'off' keeps the committed PNG. 'auto' follows prefers-reduced-motion: a
// reduced-motion visitor still gets the higher-quality GLB, but as one static
// frame with no looping Idle and no Attack. 'on' always animates.
export function portraitPresentation(mode, reducedMotion = false) {
  const safe = sanitizePortraitMode(mode);
  const reduced = Boolean(reducedMotion);
  if (safe === 'off') return { mode: safe, use3d: false, animate: false, reduced };
  if (safe === 'on') return { mode: safe, use3d: true, animate: true, reduced };
  return { mode: safe, use3d: true, animate: !reduced, reduced };
}

const VERT = `#version 300 es
in vec3 aPos;
in vec3 aNormal;
in vec4 aJoints;
in vec4 aWeights;
uniform mat4 uJoints[${MAX_JOINTS}];
uniform mat4 uViewProj;
uniform mat4 uModel;
out vec3 vNormal;
void main() {
  mat4 skin =
    uJoints[int(aJoints.x)] * aWeights.x +
    uJoints[int(aJoints.y)] * aWeights.y +
    uJoints[int(aJoints.z)] * aWeights.z +
    uJoints[int(aJoints.w)] * aWeights.w;
  vec4 world = uModel * skin * vec4(aPos, 1.0);
  vNormal = normalize(mat3(uModel) * mat3(skin) * aNormal);
  gl_Position = uViewProj * world;
}`;

const FRAG = `#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec4 uBaseColor;
uniform vec3 uEmissive;
uniform float uRim;
out vec4 outColor;
void main() {
  vec3 N = normalize(vNormal);
  vec3 keyDir = normalize(vec3(-0.45, 0.85, 0.75));
  vec3 fillDir = normalize(vec3(0.85, 0.18, 0.45));
  float key = max(dot(N, keyDir), 0.0);
  float fill = max(dot(N, fillDir), 0.0);
  float rim = pow(1.0 - clamp(abs(N.z), 0.0, 1.0), 2.2);
  vec3 col = uBaseColor.rgb * (0.36 + 1.05 * key + 0.24 * fill);
  col += uBaseColor.rgb * rim * uRim;
  col += uEmissive;
  outColor = vec4(col, uBaseColor.a);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || 'shader compile failed');
  }
  return shader;
}

function program(gl, vertexSource, fragmentSource) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || 'program link failed');
  }
  return prog;
}

function indexType(gl, array) {
  if (array instanceof Uint32Array) return gl.UNSIGNED_INT;
  if (array instanceof Uint8Array) return gl.UNSIGNED_BYTE;
  return gl.UNSIGNED_SHORT;
}

function jointType(gl, array) {
  if (!array) return gl.UNSIGNED_BYTE;
  return array instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.UNSIGNED_SHORT;
}

export class BossPortrait3D {
  constructor(canvas, { size = 160 } = {}) {
    this.canvas = canvas;
    this.size = size;
    this.gl = null;
    this.ready = false;
    this.visible = false;
    this.failed = false;
    this.url = '';
    this.token = 0;
    this.action = 'Idle';
    this.actionTime = 0;
    this.duration = 1;
    this.attackDuration = 1;
    this.raf = 0;
    this.last = 0;
    this.animate = true;
    this.primitives = [];
    this._init();
  }

  _init() {
    if (!this.canvas) return;
    try {
      this.canvas.width = this.size;
      this.canvas.height = this.size;
      this.gl = this.canvas.getContext('webgl2', {
        alpha: true,
        antialias: true,
        depth: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
      });
    } catch {
      this.gl = null;
    }
    if (!this.gl) {
      this.failed = true;
      return;
    }
    const gl = this.gl;
    try {
      this.prog = program(gl, VERT, FRAG);
    } catch {
      this.gl = null;
      this.failed = true;
      return;
    }
    this.attrib = {
      pos: gl.getAttribLocation(this.prog, 'aPos'),
      normal: gl.getAttribLocation(this.prog, 'aNormal'),
      joints: gl.getAttribLocation(this.prog, 'aJoints'),
      weights: gl.getAttribLocation(this.prog, 'aWeights'),
    };
    this.uniform = {
      joints: gl.getUniformLocation(this.prog, 'uJoints'),
      viewProj: gl.getUniformLocation(this.prog, 'uViewProj'),
      model: gl.getUniformLocation(this.prog, 'uModel'),
      baseColor: gl.getUniformLocation(this.prog, 'uBaseColor'),
      emissive: gl.getUniformLocation(this.prog, 'uEmissive'),
      rim: gl.getUniformLocation(this.prog, 'uRim'),
    };
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
    this.model = mat4FromTRS([0, 0, 0], [0, 0, 0, 1], [1, 1, 1]);
    this.bind = this._startLoop.bind(this);
  }

  _releaseModel() {
    const gl = this.gl;
    if (!gl) return;
    for (const primitive of this.primitives) {
      gl.deleteVertexArray(primitive.vao);
      if (primitive.indexBuffer) gl.deleteBuffer(primitive.indexBuffer);
    }
    this.primitives = [];
  }

  _build(asset) {
    const gl = this.gl;
    this._releaseModel();
    const nodes = asset.getNodes();
    const parent = new Int16Array(nodes.length).fill(-1);
    for (const node of nodes) {
      for (const child of node.children) parent[child] = node.index;
    }
    const order = [];
    const visit = (index) => {
      if (order.includes(index)) return;
      order.push(index);
      for (const child of nodes[index].children) visit(child);
    };
    nodes.forEach((node) => {
      if (parent[node.index] === -1) visit(node.index);
    });
    for (let i = 0; i < nodes.length; i += 1) if (!order.includes(i)) order.push(i);
    const skin = asset.getSkin(0);
    const clipMap = new Map();
    for (const animation of asset.getAnimations()) {
      const channels = new Map();
      for (const channel of animation.channels) {
        if (!channels.has(channel.node)) channels.set(channel.node, {});
        channels.get(channel.node)[channel.path] = channel;
      }
      clipMap.set(animation.name, { duration: Math.max(0.1, animation.duration), channels });
    }
    this.rig = {
      nodes,
      parent,
      order,
      skin,
      ibm: skin?.inverseBindMatrices || null,
      local: new Float32Array(nodes.length * 16),
      world: new Float32Array(nodes.length * 16),
      palette: new Float32Array(Math.max(skin?.jointCount || 0, 1) * 16),
      jointMatrices: new Float32Array(Math.max(skin?.jointCount || 0, 1) * 16),
    };
    this.clips = clipMap;
    this.duration = clipMap.get('Idle')?.duration || 1;
    this.attackDuration = clipMap.get('Attack')?.duration || 0.9;

    const materials = asset.getMaterials();
    const bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    const meshes = nodes.filter((node) => node.mesh >= 0);
    for (const node of meshes) {
      const mesh = asset.getMesh(node.mesh);
      if (!mesh) continue;
      for (const primitive of mesh.primitives) {
        if (!primitive.positions) continue;
        for (let i = 0; i < primitive.positions.length; i += 3) {
          for (let axis = 0; axis < 3; axis += 1) {
            const value = primitive.positions[i + axis];
            if (value < bounds.min[axis]) bounds.min[axis] = value;
            if (value > bounds.max[axis]) bounds.max[axis] = value;
          }
        }
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const attach = (loc, data, components, type = gl.FLOAT, normalized = false) => {
          if (loc < 0 || !data) return;
          const buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, components, type, normalized, 0, 0);
        };
        attach(this.attrib.pos, primitive.positions, 3);
        attach(this.attrib.normal, primitive.normals, 3);
        attach(this.attrib.joints, primitive.joints, 4, jointType(gl, primitive.joints));
        attach(this.attrib.weights, primitive.weights, 4);
        let indexBuffer = null;
        let count = primitive.vertexCount;
        if (primitive.indices) {
          indexBuffer = gl.createBuffer();
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, primitive.indices, gl.STATIC_DRAW);
          count = primitive.indices.length;
        }
        gl.bindVertexArray(null);
        const material = materials[primitive.material] || materials[0] || { baseColor: [0.7, 0.7, 0.7, 1], emissive: [0, 0, 0] };
        this.primitives.push({
          vao,
          indexBuffer,
          count,
          indexType: primitive.indices ? indexType(gl, primitive.indices) : null,
          baseColor: material.baseColor || [0.7, 0.7, 0.7, 1],
          emissive: material.emissive || [0, 0, 0],
        });
      }
    }

    if (!Number.isFinite(bounds.min[0])) {
      bounds.min = [-1, 0, -1];
      bounds.max = [1, 2, 1];
    }
    const center = [0, 1, 2].map((axis) => (bounds.min[axis] + bounds.max[axis]) / 2);
    const radius = Math.max(
      0.8,
      0.5 * Math.hypot(
        bounds.max[0] - bounds.min[0],
        bounds.max[1] - bounds.min[1],
        bounds.max[2] - bounds.min[2],
      ),
    );
    const fov = (35 * Math.PI) / 180;
    const distance = (radius / Math.sin(fov / 2)) * 1.05;
    const direction = [0.26, 0.16, 0.95];
    const length = Math.hypot(...direction) || 1;
    const eye = center.map((value, axis) => value + (direction[axis] / length) * distance);
    const proj = mat4Perspective(fov, 1, 0.05, distance * 6);
    const view = mat4LookAt(eye, center, [0, 1, 0]);
    this.viewProj = mat4Multiply(proj, view);
    this.ready = true;
  }

  _pose() {
    const rig = this.rig;
    const clip = this.clips.get(this.action) || this.clips.get('Idle');
    const t = clip ? this.actionTime % clip.duration : 0;
    for (const node of rig.nodes) {
      let translation = node.translation;
      let rotation = node.rotation;
      let scale = node.scale;
      const channels = clip?.channels.get(node.index);
      if (channels) {
        if (channels.rotation) rotation = sampleChannel(channels.rotation, t) || rotation;
        if (channels.translation) translation = sampleChannel(channels.translation, t) || translation;
        if (channels.scale) scale = sampleChannel(channels.scale, t) || scale;
      }
      rig.local.set(mat4FromTRS(translation, rotation, scale), node.index * 16);
    }
    for (const index of rig.order) {
      const parent = rig.parent[index];
      const local = rig.local.subarray(index * 16, index * 16 + 16);
      const out = rig.world.subarray(index * 16, index * 16 + 16);
      if (parent >= 0) {
        mat4MultiplyInto(out, rig.world.subarray(parent * 16, parent * 16 + 16), local);
      } else {
        out.set(local);
      }
    }
    if (!rig.skin) return rig.jointMatrices;
    const joints = Math.min(rig.skin.jointCount, MAX_JOINTS);
    for (let i = 0; i < joints; i += 1) {
      const nodeIndex = rig.skin.joints[i];
      const world = rig.world.subarray(nodeIndex * 16, nodeIndex * 16 + 16);
      const ibm = rig.ibm.subarray(i * 16, i * 16 + 16);
      mat4MultiplyInto(rig.jointMatrices.subarray(i * 16, i * 16 + 16), world, ibm);
    }
    return rig.jointMatrices;
  }

  _draw() {
    const gl = this.gl;
    if (!gl || !this.ready) return;
    gl.viewport(0, 0, this.size, this.size);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.uniform.viewProj, false, this.viewProj);
    gl.uniformMatrix4fv(this.uniform.model, false, this.model);
    const palette = this._pose();
    gl.uniformMatrix4fv(this.uniform.joints, false, palette);
    for (const primitive of this.primitives) {
      gl.uniform4fv(this.uniform.baseColor, primitive.baseColor);
      gl.uniform3fv(this.uniform.emissive, primitive.emissive);
      gl.uniform1f(this.uniform.rim, 0.95);
      gl.bindVertexArray(primitive.vao);
      if (primitive.indexBuffer) gl.drawElements(gl.TRIANGLES, primitive.count, primitive.indexType, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, primitive.count);
    }
    gl.bindVertexArray(null);
  }

  async show(url, { animate = true } = {}) {
    if (!this.gl) return false;
    this.animate = animate !== false;
    if (this.url === url && this.ready) {
      this.visible = true;
      this.action = 'Idle';
      this.actionTime = 0;
      this._startLoop();
      return true;
    }
    this.visible = true;
    this.ready = false;
    this.failed = false;
    this.url = url;
    const token = ++this.token;
    try {
      const response = await fetch(url, { cache: 'force-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = await response.arrayBuffer();
      if (token !== this.token) return false;
      this._build(parseGLB(buffer));
      this.action = 'Idle';
      this.actionTime = 0;
      this._startLoop();
      return true;
    } catch {
      if (token === this.token) {
        this.failed = true;
        this.ready = false;
      }
      return false;
    }
  }

  playAttack() {
    if (!this.animate || !this.ready || !this.clips?.get('Attack')) return false;
    this.action = 'Attack';
    this.actionTime = 0;
    return true;
  }

  reset() {
    this.action = 'Idle';
    this.actionTime = 0;
    this._drawOnce();
  }

  reveal() {
    this.visible = true;
    this._startLoop();
  }

  setAnimate(animate) {
    const next = animate !== false;
    if (this.animate === next) {
      if (next && this.visible && this.ready && !this.raf) this._startLoop();
      return;
    }
    this.animate = next;
    if (!next) {
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.action = 'Idle';
      this.actionTime = 0;
      this._drawOnce();
    } else if (this.visible && this.ready) {
      this._startLoop();
    }
  }

  _drawOnce() {
    if (this.ready && this.visible) this._draw();
  }

  _startLoop() {
    if (!this.visible || !this.ready) return;
    if (!this.animate) {
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.action = 'Idle';
      this.actionTime = 0;
      this._draw();
      return;
    }
    if (this.raf) return;
    this.last = performance.now();
    const tick = (now) => {
      if (!this.visible || !this.ready) {
        this.raf = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.actionTime += dt;
      if (this.action === 'Attack' && this.actionTime >= this.attackDuration) {
        this.action = 'Idle';
        this.actionTime = 0;
      }
      this._draw();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  hide() {
    this.visible = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  dispose() {
    this.hide();
    this._releaseModel();
    this.gl = null;
    this.ready = false;
  }
}

// Local mat4 multiply (column-major) to avoid allocating in the draw loop.
function mat4MultiplyInto(out, a, b) {
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      out[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}
