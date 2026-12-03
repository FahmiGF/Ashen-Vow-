// Canvas renderer — procedural medieval art, no external assets.
import {
  VIEW_W,
  VIEW_H,
  WORLD_W,
  FLOOR_Y,
  ROOMS,
  ATTACKS,
  BOSS_INFO,
  RACES,
  CHARACTERS,
  FACES,
  BODIES,
  HAIRS,
  DEFAULT_APPEARANCE,
} from './core.js';
import { blenderBackdropForRoom, loadBlenderImage } from './blender_assets.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;

const PALETTES = [
  { top: '#0c0a09', mid: '#1b1410', low: '#2a1a11', glow: '#d07a35', fog: '#3a2a1f' },
  { top: '#090b0e', mid: '#151317', low: '#241712', glow: '#b9562f', fog: '#2c2530' },
  { top: '#120806', mid: '#24110c', low: '#3a180e', glow: '#e0913c', fog: '#4a2415' },
  { top: '#080a10', mid: '#131019', low: '#2a1214', glow: '#cf5a45', fog: '#301c25' },
  { top: '#0b0907', mid: '#1d1712', low: '#2b2118', glow: '#b88c5c', fog: '#3a2d21' },
  { top: '#0a0912', mid: '#171426', low: '#241b30', glow: '#9a8fd0', fog: '#312744' },
  { top: '#0c0a08', mid: '#211a12', low: '#332515', glow: '#d6ac66', fog: '#44331f' },
  { top: '#0d0806', mid: '#25140e', low: '#3d1a10', glow: '#e8b46a', fog: '#4d2617' },
  { top: '#0d0614', mid: '#1d0f2b', low: '#2a1640', glow: '#b07be8', fog: '#38224f' },
  { top: '#0c0512', mid: '#1a0d26', low: '#2d1743', glow: '#a86bd8', fog: '#3a2452' },
  { top: '#0b0510', mid: '#170c22', low: '#28143c', glow: '#9b6ac7', fog: '#33204a' },
  { top: '#0f0717', mid: '#22102f', low: '#341b49', glow: '#c084e0', fog: '#432a5c' },
  { top: '#100a08', mid: '#201410', low: '#332018', glow: '#d8a35c', fog: '#4a3020' },
  { top: '#0a0411', mid: '#190b25', low: '#2b1540', glow: '#8f5bcf', fog: '#36204e' },
];

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.previewSparkles = [];
    this.previewTransition = 0;
    this.lastPreviewChar = null;
    this.lastPreviewLook = null;
    // Pre-rendered layers (sky, parallax silhouettes, vignette) keyed by palette.
    // They are static art, so paying for the gradients once instead of every
    // frame removes the largest slice of the frame budget.
    this._layers = new Map();
    this.pixelScale = 1;
    this.options = {
      shakeScale: 1,
      reduceFlashing: false,
      highContrast: false,
      colorblind: false,
      antiAliasing: true,
      fov: 100,
      renderDistance: 100,
      qualityBias: 55,
      particleScale: 1,
      resolutionScale: 1,
    };
    this.resize();
  }

  resize() {
    const bias = clamp(Number(this.options?.qualityBias ?? 55), 0, 100);
    // Canvas is CSS-scaled anyway; 2x backing stores burn 4x the pixels for art
    // that is already soft. High quality gets a mild 1.25x for crispness.
    const cap = bias < 25 ? 0.85 : bias < 65 ? 1 : 1.25;
    const base = Math.min(cap, window.devicePixelRatio || 1);
    const userScale = clamp(Number(this.options?.resolutionScale ?? 1), 0.5, 1.15);
    // pixelScale lets the loop trade resolution for frame rate on slow GPUs;
    // resolutionScale is the player's explicit Low/Ultra override on top.
    const dpr = clamp(base * (this.pixelScale || 1) * userScale, 0.5, 2);
    this.dpr = dpr;
    this.canvas.width = Math.round(VIEW_W * dpr);
    this.canvas.height = Math.round(VIEW_H * dpr);
  }

  setPixelScale(scale) {
    const next = clamp(Number(scale) || 1, 0.7, 1);
    if (Math.abs(next - this.pixelScale) < 0.01) return;
    this.pixelScale = next;
    this.resize();
  }

  /** Build (or reuse) a 1x offscreen canvas for static artwork. */
  layer(key, w, h, paint) {
    let cached = this._layers.get(key);
    if (cached) return cached;
    if (typeof document === 'undefined') return null;
    cached = document.createElement('canvas');
    cached.width = Math.max(1, Math.ceil(w));
    cached.height = Math.max(1, Math.ceil(h));
    const c = cached.getContext('2d');
    paint(c, cached.width, cached.height);
    if (this._layers.size > 24) this._layers.clear();
    this._layers.set(key, cached);
    return cached;
  }

  /**
   * A hidden rune. No label, no marker, no bounce: just a faint glyph that is
   * easy to walk past. It is drawn before entities so the player can stand on
   * it without covering the art.
   */
  drawSecretRune(ctx, game, t) {
    const rune = game.secretRune;
    if (!rune || rune.found) return;
    const pulse = 0.42 + 0.24 * Math.sin((t || 0) * 1.7);
    ctx.save();
    ctx.translate(rune.x, rune.y);
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 54);
    halo.addColorStop(0, this.alpha('#ffe0a0', 0.32));
    halo.addColorStop(0.45, this.alpha('#c99a52', 0.12));
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-56, -56, 112, 112);
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = '#e8c98c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(11, 0);
    ctx.lineTo(0, 15);
    ctx.lineTo(-11, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.font = '14px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f3dfb9';
    ctx.fillText(rune.glyph || 'ᛉ', 0, 1);
    ctx.restore();
  }

  render(game, opts = {}) {
    const ctx = this.ctx;
    const dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.imageSmoothingEnabled = this.options?.antiAliasing !== false && this.pixelScale > 0.99;

    const spectate = !!opts.spectate;
    const t = game.time;
    const room = game.room || ROOMS[game.roomIndex];
    // Boss phase arenas (Faewood's heaven and hell forms) override the room
    // palette without touching the room data itself.
    const pal = {
      ...(PALETTES[game.roomIndex] || PALETTES[0]),
      ...(room.palette || {}),
      ...(game.arenaTheme?.palette || {}),
    };
    // Palette background is a CSS gradient; changing it only on room change
    // avoids a full-screen canvas fill while keeping per-zone colours.
    const skyKey = `${pal.top}|${pal.mid}|${pal.low}`;
    if (skyKey !== this._skyKey) {
      this._skyKey = skyKey;
      this.canvas.style.background = `linear-gradient(180deg, ${pal.top} 0%, ${pal.mid} 55%, ${pal.low} 100%)`;
    }

    const p = game.player;
    const followCam = clamp(p.x + p.w / 2 - VIEW_W / 2, 0, WORLD_W - VIEW_W);
    const targetCam =
      opts.cameraX === undefined ? followCam : clamp(opts.cameraX, 0, WORLD_W - VIEW_W);
    const shakeAmt = spectate ? 0 : game.shake * (this.options?.shakeScale ?? 1);
    const sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 20 : 0;
    const sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 12 : 0;

    this.drawBackground(ctx, room, pal, targetCam, t, game);

    ctx.save();
    const fov = clamp(Number(this.options?.fov ?? 100), 80, 120);
    const zoom = 1 + (fov - 100) / 220;
    if (zoom !== 1) {
      ctx.translate(VIEW_W / 2, VIEW_H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-VIEW_W / 2, -VIEW_H / 2);
    }
    ctx.translate(-targetCam + sx, sy);
    this.drawGate(ctx, game, t);
    this.drawCheckpoint(ctx, game, t);
    this.drawRelic(ctx, game, t);
    this.drawPlatforms(ctx, room, pal, t);
    this.drawSecretRune(ctx, game, t);
    this.drawRoomProps(ctx, game, room, t);
    this.drawFairies(ctx, game, t);
    this.drawHazards(ctx, game, t);
    this.drawCollectibles(ctx, game, t);
    this.drawProjectiles(ctx, game, t);
    if (this.options?.colorblind || this.options?.highContrast) {
      this.drawProjectileMarkers(ctx, game);
    }
    this.drawEnemies(ctx, game, t);
    this.drawBoss(ctx, game, t);
    if (!spectate) this.drawPlayer(ctx, game, t);
    if (!spectate && Array.isArray(game.allies)) {
      for (const ally of game.allies) this.drawAlly(ctx, ally, t);
    }
    this.drawFx(ctx, game);
    ctx.restore();

    this.drawForeground(ctx, game, pal, t, targetCam, spectate);

    const distance = clamp(Number(this.options?.renderDistance ?? 100), 50, 100);
    if (distance < 100) {
      const fog = (100 - distance) / 100;
      const left = ctx.createLinearGradient(0, 0, VIEW_W * 0.35, 0);
      left.addColorStop(0, `rgba(4,4,6,${0.18 + fog * 0.4})`);
      left.addColorStop(1, 'rgba(4,4,6,0)');
      ctx.fillStyle = left;
      ctx.fillRect(0, 0, VIEW_W * 0.35, VIEW_H);
      const right = ctx.createLinearGradient(VIEW_W, 0, VIEW_W * 0.65, 0);
      right.addColorStop(0, `rgba(4,4,6,${0.18 + fog * 0.4})`);
      right.addColorStop(1, 'rgba(4,4,6,0)');
      ctx.fillStyle = right;
      ctx.fillRect(VIEW_W * 0.65, 0, VIEW_W * 0.35, VIEW_H);
    }
    if (opts.horror) this.drawHorrorAtmosphere(ctx, opts.horror);
    if (opts.dread) this.drawDreadWorld(ctx, opts.dread, VIEW_W, VIEW_H);
    if (opts.aiDebug) this.drawAiDebugOverlay(ctx, game, targetCam);
    if (opts.scare) this.drawScareOverlay(ctx, opts.scare);
  }

  // ── Scary Mode 2.0 atmosphere layer ──────────────────────────────────────
  /**
   * Ambient horror only: fog, darkness, vignette, desaturation and distant
   * presences. It never flashes, never scales the camera and never covers the
   * HUD; those belong to the jumpscare overlay, which can be disabled outright.
   */
  drawHorrorAtmosphere(ctx, layer, width = VIEW_W, height = VIEW_H) {
    if (!layer || !layer.enabled) return;
    const v = layer.visual || {};
    const preset = layer.presence;
    ctx.save();
    if (v.desaturation > 0) {
      ctx.globalCompositeOperation = 'saturation';
      ctx.globalAlpha = Math.min(0.55, v.desaturation / 220);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    const darkness = Math.min(0.45, (v.darkness || 0) / 260);
    if (darkness > 0) {
      ctx.fillStyle = `rgba(3,4,6,${darkness})`;
      ctx.fillRect(0, 0, width, height);
    }
    if (v.fog > 0) {
      const fog = Math.min(0.4, v.fog / 260);
      const top = ctx.createLinearGradient(0, 0, 0, height * 0.4);
      top.addColorStop(0, `rgba(10,12,14,${fog})`);
      top.addColorStop(1, 'rgba(10,12,14,0)');
      ctx.fillStyle = top;
      ctx.fillRect(0, 0, width, height * 0.4);
      const bottom = ctx.createLinearGradient(0, height, 0, height * 0.55);
      bottom.addColorStop(0, `rgba(8,10,12,${fog * 0.9})`);
      bottom.addColorStop(1, 'rgba(8,10,12,0)');
      ctx.fillStyle = bottom;
      ctx.fillRect(0, height * 0.55, width, height * 0.45);
    }
    if (v.vignette > 0) {
      const strength = Math.min(0.62, v.vignette / 150);
      const radial = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.32, width / 2, height / 2, Math.max(width, height) * 0.72);
      radial.addColorStop(0, 'rgba(0,0,0,0)');
      radial.addColorStop(1, `rgba(0,0,0,${strength})`);
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);
    }
    if (layer.event) this.drawHorrorEventOverlay(ctx, layer.event, width, height);
    if (v.distortion > 0.4) {
      ctx.globalAlpha = Math.min(0.12, v.distortion * 0.12);
      for (let i = 0; i < 5; i += 1) {
        ctx.fillStyle = i % 2 ? '#8fd8ff' : '#ff7a6a';
        ctx.fillRect(0, height * (0.18 + i * 0.16), width, 2);
      }
      ctx.globalAlpha = 1;
    }
    if (preset && preset.alpha > 0.01) {
      const size = preset.size || 46;
      ctx.globalAlpha = Math.min(0.8, preset.alpha) * Math.max(0.25, (v.silhouette || 60) / 100);
      ctx.fillStyle = preset.color || '#0b0d10';
      ctx.beginPath();
      ctx.ellipse(preset.x, preset.y, size * 0.16, size * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(preset.x, preset.y - size * 0.56, size * 0.15, 0, Math.PI * 2);
      ctx.fill();
      if (v.flicker) {
        ctx.globalAlpha *= 0.55 + Math.abs(Math.sin(performance.now() / 420)) * 0.45;
      }
    }
    ctx.restore();
  }

  /** New jumpscare screens. Only reaches here when the event is allowed. */
  drawHorrorEventOverlay(ctx, event, width = VIEW_W, height = VIEW_H) {
    if (!event) return;
    const t = performance.now() / 1000;
    if (event.lighting === 'blackout') {
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.fillRect(0, 0, width, height);
    } else if (event.lighting === 'inverted') {
      ctx.fillStyle = 'rgba(28,12,44,0.28)';
      ctx.fillRect(0, 0, width, height);
    } else if (event.lighting === 'haunted') {
      ctx.fillStyle = 'rgba(110,52,18,0.12)';
      ctx.fillRect(0, 0, width, height);
    }
    const screen = event.screen;
    if (!screen || screen === 'restore') return;
    ctx.save();
    if (screen === 'double_shadow') {
      ctx.fillStyle = 'rgba(2,3,5,0.68)';
      for (const [x, s] of [[width * 0.68, 1], [width * 0.74, 0.78]]) {
        ctx.beginPath();
        ctx.ellipse(x, height * 0.82, 38 * s, 126 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, height * 0.58, 22 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (screen === 'floor_hand' || screen === 'floor_face') {
      const x = width * 0.52;
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = '#050607';
      ctx.beginPath();
      ctx.ellipse(x, height * 0.96, 72, 34, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.roundRect(x + i * 17 - 6, height * 0.9, 12, 70 + Math.abs(i) * -10, 6);
        ctx.fill();
      }
      if (screen === 'floor_face') {
        ctx.fillStyle = '#c9c1ac';
        ctx.beginPath();
        ctx.ellipse(x, height * 0.9, 24, 31, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#171316';
        ctx.beginPath();
        ctx.arc(x - 8, height * 0.885, 3, 0, Math.PI * 2);
        ctx.arc(x + 8, height * 0.885, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (screen === 'window_face' || screen === 'mirror_guest' || screen === 'mirror_hall') {
      const x = screen === 'window_face' ? width * 0.8 : width * 0.78;
      const y = screen === 'window_face' ? height * 0.28 : height * 0.46;
      const w = screen === 'mirror_hall' ? 150 : 112;
      const h = screen === 'window_face' ? 130 : 190;
      ctx.strokeStyle = 'rgba(168,190,196,0.4)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x - w / 2, y - h / 2, w, h);
      ctx.fillStyle = 'rgba(198,190,170,0.22)';
      ctx.fillRect(x - w / 2, y - h / 2, w, h);
      ctx.fillStyle = '#0b0c0e';
      ctx.beginPath();
      ctx.ellipse(x, y + 8, 31, 45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ddd5c2';
      ctx.beginPath();
      ctx.ellipse(x, y - 2, 17, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#191216';
      ctx.beginPath();
      ctx.arc(x - 6, y - 5, 2.2, 0, Math.PI * 2);
      ctx.arc(x + 6, y - 5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (screen === 'mirror_hall') {
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#bcd6e8';
        ctx.fillRect(x - w / 2 - 18, 0, 2, height);
      }
    } else if (screen === 'inverted') {
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#b54f61';
      for (let i = 0; i < 7; i += 1) {
        ctx.fillRect(0, height * (i / 7), width, 2);
      }
      ctx.fillStyle = '#050609';
      ctx.fillRect(0, height * 0.48, width, 4);
    } else if (screen === 'reflection') {
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = '#bfd7e4';
      ctx.fillRect(width * 0.18, 0, width * 0.12, height);
      ctx.fillStyle = '#07090b';
      ctx.beginPath();
      ctx.ellipse(width * 0.24, height * 0.52, 28, 74, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (screen === 'glitch') {
      ctx.globalAlpha = 0.2;
      for (let i = 0; i < 12; i += 1) {
        ctx.fillStyle = i % 3 === 0 ? '#d95b4d' : '#86c8d8';
        ctx.fillRect(0, (height / 12) * i + Math.sin(t * 9 + i) * 4, width, 2);
      }
    } else if (screen === 'tint') {
      ctx.fillStyle = 'rgba(118,38,42,0.16)';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }

  // ── Update XII: The Dread Beyond environment layer ──────────────────────
  /**
   * Five procedurally drawn horror environments. Every shape is deterministic
   * (no per-frame randomness), so nothing flickers unless the horror settings
   * explicitly ask for it. Purely presentational: no gameplay state is read or
   * written here.
   */
  drawDreadWorld(ctx, layer, width = VIEW_W, height = VIEW_H) {
    const env = layer && layer.environment;
    if (!env || !env.id) return;
    const palette = env.palette || {};
    const cameraX = Number(layer.cameraX) || 0;
    const horizon = height * 0.78;
    ctx.save();
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, palette.sky || '#07090b');
    sky.addColorStop(0.72, palette.fog || '#101518');
    sky.addColorStop(1, '#040506');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Deterministic pseudo-random from the environment id, not from Math.random.
    let seed = 0;
    for (let i = 0; i < env.id.length; i += 1) seed = (seed * 31 + env.id.charCodeAt(i)) >>> 0;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    ctx.globalAlpha = 0.9;
    if (env.id === 'forgotten_village' || env.id === 'black_manor') {
      const count = env.id === 'black_manor' ? 5 : 7;
      for (let i = 0; i < count; i += 1) {
        const x = i * (width / count) - (cameraX * 0.25) % (width / count);
        const w = width / count * (0.55 + rand() * 0.2);
        const h = height * (0.22 + rand() * 0.16);
        ctx.fillStyle = palette.fog || '#12161a';
        ctx.fillRect(x, horizon - h, w, h);
        ctx.beginPath();
        ctx.moveTo(x - 8, horizon - h);
        ctx.lineTo(x + w / 2, horizon - h - 26);
        ctx.lineTo(x + w + 8, horizon - h);
        ctx.closePath();
        ctx.fill();
        if (env.id === 'forgotten_village') {
          ctx.fillStyle = palette.light || '#ffcf86';
          ctx.globalAlpha = 0.28;
          ctx.fillRect(x + w * 0.24, horizon - h * 0.62, 12, 16);
          ctx.fillRect(x + w * 0.62, horizon - h * 0.62, 12, 16);
          ctx.globalAlpha = 0.9;
        } else {
          ctx.strokeStyle = palette.accent || '#b48b5f';
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 2;
          ctx.strokeRect(x + w * 0.3, horizon - h * 0.7, w * 0.4, h * 0.45);
          ctx.globalAlpha = 0.9;
        }
      }
    } else if (env.id === 'hollow_hospital') {
      ctx.strokeStyle = palette.accent || '#8fb8a8';
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 3;
      for (let i = 0; i < 6; i += 1) {
        const x = i * (width / 5) - (cameraX * 0.35) % (width / 5);
        ctx.beginPath();
        ctx.arc(x, horizon - 40, 42, Math.PI, 0);
        ctx.stroke();
        ctx.strokeRect(x - 34, horizon - 40, 68, height - horizon + 40);
      }
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = palette.light || '#d7f0e4';
      for (let i = 0; i < 4; i += 1) ctx.fillRect(60 + i * 210 - (cameraX * 0.1) % 210, 46, 92, 7);
    } else if (env.id === 'silent_underground') {
      ctx.strokeStyle = palette.accent || '#7f9ab0';
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 4;
      for (let i = 0; i < 5; i += 1) {
        const x = i * (width / 4) - (cameraX * 0.5) % (width / 4);
        ctx.beginPath();
        ctx.arc(x, horizon - 10, 66, Math.PI, 0);
        ctx.stroke();
      }
      ctx.strokeStyle = '#2b3138';
      ctx.globalAlpha = 0.7;
      for (let i = 0; i < 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(0, horizon + 22 + i * 14);
        ctx.lineTo(width, horizon + 22 + i * 14);
        ctx.stroke();
      }
      ctx.fillStyle = palette.light || '#bcd6e8';
      ctx.globalAlpha = 0.22;
      for (let i = 0; i < 3; i += 1) ctx.fillRect(120 + i * 320 - (cameraX * 0.2) % 320, 40, 54, 4);
    } else {
      // Endless Forest: layered trunks with a low canopy.
      for (let i = 0; i < 14; i += 1) {
        const x = i * (width / 12) - (cameraX * 0.4) % (width / 12);
        const trunk = 14 + rand() * 18;
        ctx.globalAlpha = 0.35 + rand() * 0.35;
        ctx.fillStyle = '#0b100d';
        ctx.fillRect(x, horizon - height * 0.6, trunk, height * 0.6);
        ctx.beginPath();
        ctx.moveTo(x + trunk / 2, horizon - height * 0.6);
        ctx.lineTo(x - 26, horizon - height * 0.42);
        ctx.moveTo(x + trunk / 2, horizon - height * 0.56);
        ctx.lineTo(x + trunk + 30, horizon - height * 0.36);
        ctx.strokeStyle = '#0b100d';
        ctx.lineWidth = 6;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Ceiling shadow for the Ceiling Dweller, and a mirror sheen for the Twin.
    if (layer.ceilingShadow) {
      const shadow = ctx.createLinearGradient(0, 0, 0, 90);
      shadow.addColorStop(0, 'rgba(0,0,0,0.55)');
      shadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shadow;
      ctx.fillRect(0, 0, width, 90);
    }
    if (layer.mirror) {
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#bcd6e8';
      ctx.fillRect(width * 0.5, 0, width * 0.02, height);
      ctx.globalAlpha = 1;
    }
    const fog = ctx.createLinearGradient(0, height * 0.5, 0, height);
    fog.addColorStop(0, 'rgba(8,10,12,0)');
    fog.addColorStop(1, `rgba(6,8,10,${Math.min(0.6, (layer.fog || 0) / 160)})`);
    ctx.fillStyle = fog;
    ctx.fillRect(0, height * 0.5, width, height * 0.5);
    if (layer.event?.lighting === 'blackout') {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(0, 0, width, height);
    }
    if (layer.event?.screen === 'floor_face' || layer.event?.screen === 'mirror_hall') {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#d4cbb7';
      if (layer.event.screen === 'floor_face') {
        ctx.beginPath();
        ctx.ellipse(width * 0.54, height * 0.92, 28, 36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#151113';
        ctx.beginPath();
        ctx.arc(width * 0.54 - 9, height * 0.91, 3, 0, Math.PI * 2);
        ctx.arc(width * 0.54 + 9, height * 0.91, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(188,214,226,0.16)';
        ctx.fillRect(width * 0.72, height * 0.18, 120, height * 0.62);
        ctx.fillStyle = '#080a0b';
        ctx.beginPath();
        ctx.ellipse(width * 0.78, height * 0.5, 26, 72, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // ── Update X: Scary Mode overlay + AI debug visualisation ────────────────

  drawScareSilhouette(ctx, kind, x, y, size, color, alpha, motion) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (motion === 'lunge-zoom') ctx.scale(1 + (1 - alpha) * 0.3, 1 + (1 - alpha) * 0.3);
    if (motion === 'silhouette-blink') ctx.rotate(Math.sin(alpha * 20) * 0.03);
    ctx.fillStyle = color;
    const s = size / 2;
    if (kind === 'helmet') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.6, s * 0.5);
      ctx.lineTo(-s * 0.7, -s * 0.2);
      ctx.quadraticCurveTo(0, -s * 0.95, s * 0.7, -s * 0.2);
      ctx.lineTo(s * 0.6, s * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(10,4,2,0.85)';
      ctx.fillRect(-s * 0.42, -s * 0.2, s * 0.3, s * 0.11);
      ctx.fillRect(s * 0.12, -s * 0.2, s * 0.3, s * 0.11);
    } else if (kind === 'spectral') {
      for (let i = 0; i < 4; i += 1) {
        ctx.globalAlpha = alpha * (0.35 - i * 0.06);
        ctx.beginPath();
        ctx.ellipse(0, -i * 14, s * 0.7, s * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'golem') {
      ctx.fillRect(-s * 0.8, -s * 0.9, s * 1.6, s * 1.5);
      ctx.fillStyle = 'rgba(255,120,40,0.8)';
      ctx.fillRect(-s * 0.42, -s * 0.55, s * 0.26, s * 0.14);
      ctx.fillRect(s * 0.16, -s * 0.55, s * 0.26, s * 0.14);
    } else if (kind === 'crown' || kind === 'dragon') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.8, s * 0.6);
      ctx.lineTo(-s * 0.5, -s * 0.7);
      ctx.lineTo(-s * 0.2, -s * 0.15);
      ctx.lineTo(0, -s * 0.95);
      ctx.lineTo(s * 0.2, -s * 0.15);
      ctx.lineTo(s * 0.5, -s * 0.7);
      ctx.lineTo(s * 0.8, s * 0.6);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'swarm' || kind === 'bloom' || kind === 'nest') {
      const count = kind === 'swarm' ? 14 : 9;
      for (let i = 0; i < count; i += 1) {
        const a = (Math.PI * 2 * i) / count;
        const r = s * (0.35 + (i % 4) * 0.16);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, s * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.55, s * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(230,240,255,0.9)';
      ctx.beginPath();
      ctx.arc(-s * 0.2, -s * 0.25, s * 0.09, 0, Math.PI * 2);
      ctx.arc(s * 0.2, -s * 0.25, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Presentation-only scare layer. Never hides the player for long. */
  drawScareOverlay(ctx, effect, width = VIEW_W, height = VIEW_H) {
    if (!effect || effect.duration <= 0) return;
    const progress = Math.min(1, Math.max(0, effect.elapsed / effect.duration));
    const fade = Math.max(0, 1 - progress);
    if (effect.accessibility?.silent) return;
    const w = Math.max(1, Number(width) || VIEW_W);
    const h = Math.max(1, Number(height) || VIEW_H);
    const cx = w / 2;
    const cy = h * 0.52;

    if (effect.flash > 0) {
      ctx.fillStyle = `rgba(255,238,226,${(effect.flash * fade * 0.45).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    const vignette = ctx.createRadialGradient(cx, cy, h * 0.2, cx, cy, h * 0.9);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, `rgba(8,0,0,${(0.75 * fade).toFixed(3)})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);

    if (effect.profile) {
      const scale = 1 + (1 - fade) * 0.22;
      this.drawScareSilhouette(
        ctx,
        effect.profile.portrait,
        cx + Math.sin(progress * Math.PI * 5) * effect.shake * 12,
        cy + 26,
        Math.min(150, h / 3.6) * scale,
        effect.profile.color,
        Math.min(0.92, fade * 1.15),
        effect.motion,
      );
    }

    if (effect.distortion > 0) {
      ctx.save();
      ctx.globalAlpha = effect.distortion * fade * 0.35;
      ctx.strokeStyle = '#e8d9c0';
      ctx.lineWidth = 1;
      for (let i = 0; i < 9; i += 1) {
        const y = (h / 9) * i + Math.sin(progress * 12 + i) * 5;
        const off = Math.sin(progress * 18 + i * 2) * 18 * effect.distortion;
        ctx.beginPath();
        ctx.moveTo(off, y);
        ctx.lineTo(w + off, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (effect.chromatic > 0) {
      ctx.save();
      ctx.globalAlpha = effect.chromatic * fade * 0.25;
      ctx.fillStyle = '#ff3b2f';
      ctx.fillRect(0, 0, w, h * 0.02);
      ctx.fillStyle = '#2f9bff';
      ctx.fillRect(0, h * 0.98, w, h * 0.02);
      ctx.restore();
    }
  }

  /** Developer-only: enemy states, paths, detection and attack ranges. */
  drawAiDebugOverlay(ctx, game, cameraX = 0) {
    if (!game) return;
    const cam = Number.isFinite(cameraX) ? cameraX : 0;
    ctx.save();
    ctx.font = '10px monospace';
    ctx.lineWidth = 1;
    for (const enemy of game.enemies || []) {
      if (enemy.dead) continue;
      const ex = enemy.x + enemy.w / 2 - cam;
      const ey = enemy.y + enemy.h / 2;
      const brain = enemy.brain;
      const state = enemy.aiState || brain?.state || enemy.state;
      ctx.strokeStyle = brain && brain.stuckEvents > 0 ? '#ff7b5a' : '#7fe3c8';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(ex, ey, brain?.profile?.attackRange ? brain.profile.attackRange : 60, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(ex, ey, brain?.profile?.aggroRange || 540, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (brain && Array.isArray(brain.path) && brain.path.length && game.nav) {
        ctx.strokeStyle = 'rgba(127,227,200,0.8)';
        ctx.beginPath();
        for (let i = brain.pathIndex; i < brain.path.length; i += 1) {
          const node = game.nav.node(brain.path[i]);
          if (!node) continue;
          if (i === brain.pathIndex) ctx.moveTo(node.x - cam, node.y - 6);
          else ctx.lineTo(node.x - cam, node.y - 6);
        }
        ctx.stroke();
      }
      ctx.fillStyle = '#dff6ee';
      ctx.fillText(`${state} ${enemy.hp}/${enemy.maxHp}`, ex + 14, ey - 16);
      if (brain && brain.lastKnown) {
        ctx.strokeStyle = 'rgba(255,120,90,0.7)';
        const lx = brain.lastKnown.x - cam;
        ctx.beginPath();
        ctx.moveTo(lx - 5, brain.lastKnown.y - 16);
        ctx.lineTo(lx + 5, brain.lastKnown.y - 6);
        ctx.moveTo(lx + 5, brain.lastKnown.y - 16);
        ctx.lineTo(lx - 5, brain.lastKnown.y - 6);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ── background ───────────────────────────────────────────────────────────
  _moonLayer(pal) {
    return this.layer(`moon|${pal.glow}|${pal.top}`, 400, 400, (c) => {
      const halo = c.createRadialGradient(200, 200, 8, 200, 200, 190);
      halo.addColorStop(0, this.alpha(pal.glow, 0.34));
      halo.addColorStop(0.4, this.alpha(pal.glow, 0.1));
      halo.addColorStop(1, this.alpha(pal.glow, 0));
      c.fillStyle = halo;
      c.fillRect(0, 0, 400, 400);
      c.beginPath();
      c.arc(200, 200, 46, 0, Math.PI * 2);
      c.fillStyle = this.alpha('#e8c895', 0.22);
      c.fill();
      c.beginPath();
      c.arc(186, 192, 38, 0, Math.PI * 2);
      c.fillStyle = this.alpha(pal.top, 0.55);
      c.fill();
    });
  }

  _archesLayer(pal) {
    // Moon, arches and columns share one strip and one parallax factor: a single
    // cropped alpha blit per frame instead of three full-screen composites.
    return this.layer(`backdrop|${pal.fog}|${pal.glow}|${pal.top}`, 2600, VIEW_H, (c) => {
      const moon = this._moonLayer(pal);
      if (moon) c.drawImage(moon, 560, -96);
      for (let i = 0; i < 9; i++) {
        const x = i * 300 - 120;
        this.drawArch(c, x, 120, 190, 400, '#0f0c0b', 0.9);
        this.drawArch(c, x + 46, 180, 100, 350, this.alpha(pal.fog, 0.35), 1);
      }
      for (let i = 0; i < 7; i++) {
        const x = i * 360 + 80;
        c.fillStyle = '#0d0a09';
        c.fillRect(x, 80, 34, 390);
        c.fillStyle = this.alpha('#4a3a2c', 0.5);
        c.fillRect(x + 4, 80, 4, 390);
        c.fillStyle = '#0b0808';
        c.fillRect(x - 10, 70, 54, 18);
        c.strokeStyle = this.alpha('#5b4d3c', 0.55);
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x + 16, 86);
        c.quadraticCurveTo(x + 22, 150, x + 16, 214);
        c.stroke();
      }
    });
  }

  /** Blit the visible slice of a parallax strip instead of the whole 2600px image. */
  _blitParallax(ctx, image, offset) {
    if (!image) return;
    const sx = Math.max(0, -offset);
    const sw = Math.min(VIEW_W, image.width - sx);
    if (sw <= 0) return;
    ctx.drawImage(image, sx, 0, sw, VIEW_H, offset + sx, 0, sw, VIEW_H);
  }

  drawBackground(ctx, room, pal, camX, t, game) {
    // Subtle Blender EEVEE architectural backdrop rendered behind procedural layers
    const blenderBgPath = blenderBackdropForRoom(room);
    const blenderBg = blenderBgPath ? loadBlenderImage(blenderBgPath) : null;
    if (blenderBg) {
      ctx.save();
      ctx.globalAlpha = 0.34;
      const offsetX = clamp(-camX * 0.14, -120, 0);
      ctx.drawImage(blenderBg, offsetX, 0, VIEW_W + 120, VIEW_H);
      ctx.restore();
    }

    // The sky gradient lives in CSS (`background` set in render), so the canvas
    // stays transparent and skips a full-screen fill every frame.
    if (room.biome && room.parallax) {
      this.drawBiomeBackground(ctx, room, pal, camX, t, game);
      return;
    }

    if (room.id >= 8 && room.id < 14) {
      this.drawMycelialBackground(ctx, room, pal, camX, t);
      return;
    }

    if (room.cistern || room.zone === 'cistern') {
      this.drawCisternBackground(ctx, room, pal, camX, t);
      return;
    }

    this._blitParallax(ctx, this._archesLayer(pal), -camX * 0.38);

    // drifting ash
    ctx.fillStyle = this.alpha('#e5b678', 0.5);
    for (let i = 0; i < 48; i++) {
      const seed = i * 97.3;
      const drift = (t * (14 + (i % 7) * 4) + seed) % (VIEW_W + 60);
      const x = VIEW_W + 30 - ((drift + i * 41) % (VIEW_W + 60));
      const y = ((seed * 3.1 + Math.sin(t * 0.7 + i) * 30) % 470) + 20;
      const s = 1 + (i % 3) * 0.7;
      ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t * 0.9 + i));
      ctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Tidewrought Cistern: flooded vaults under the ashen gate. Two parallax
   * arch rows, light shafts through the grate, a waterline with caustics and
   * slow drips. Everything is deterministic in `t`, so it never flickers
   * between frames with the same timestamp.
   */
  /** Reuse a gradient object across frames: the geometry only depends on the palette. */
  cachedGradient(key, build) {
    if (!this._gradCache) this._gradCache = new Map();
    const cached = this._gradCache.get(key);
    if (cached) return cached;
    if (this._gradCache.size > 64) this._gradCache.clear();
    const made = build(this.ctx);
    this._gradCache.set(key, made);
    return made;
  }

  cisternGradient(key, build) {
    return this.cachedGradient(`cistern:${key}`, build);
  }

  drawCisternBackground(ctx, room, pal, camX, t) {
    // Deep glow pooling behind the arches. Baked once at its real pixel size and
    // blitted 1:1: scaling a cached glow up 4x measured 8.1 ms/frame in software
    // raster versus 0.2 ms for the same layer drawn at native size.
    const glow = this.layer(`cisternGlow:${pal.glow}`, 840, 840, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 16, w / 2, h / 2, w / 2);
      g.addColorStop(0, this.alpha(pal.glow, 0.2));
      g.addColorStop(0.5, this.alpha(pal.glow, 0.07));
      g.addColorStop(1, this.alpha(pal.glow, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    });
    if (glow) ctx.drawImage(glow, VIEW_W * 0.52 - 420, -300);

    // Far arches.
    ctx.save();
    ctx.translate(-camX * 0.22, 0);
    for (let i = 0; i < 7; i += 1) {
      const x = i * 250 - 120;
      ctx.strokeStyle = this.alpha(pal.fog, 0.5);
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(x, 470);
      ctx.lineTo(x, 190);
      ctx.quadraticCurveTo(x + 62, 96, x + 124, 190);
      ctx.lineTo(x + 124, 470);
      ctx.stroke();
    }
    ctx.restore();

    // Near pillars with waterline staining.
    const shade = this.cisternGradient(`pillar:${pal.glow}`, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 470);
      g.addColorStop(0, this.alpha('#0a1c1a', 0.85));
      g.addColorStop(0.62, this.alpha('#123330', 0.7));
      g.addColorStop(1, this.alpha('#0b2422', 0.85));
      return g;
    });
    ctx.save();
    ctx.translate(-camX * 0.44, 0);
    for (let i = 0; i < 6; i += 1) {
      const x = i * 300 - 60;
      ctx.fillStyle = shade;
      ctx.fillRect(x, 96, 46, 380);
      ctx.fillStyle = this.alpha(pal.glow, 0.12);
      ctx.fillRect(x, 300, 46, 3);
      ctx.fillRect(x, 366, 46, 2);
    }
    ctx.restore();

    // Light shafts through the grate above.
    for (let i = 0; i < 3; i += 1) {
      const x = 180 + i * 380 - camX * 0.12;
      const sway = Math.sin(t * 0.4 + i) * 14;
      const shaft = this.cisternGradient(`shaft:${pal.glow}`, (c) => {
        const g = c.createLinearGradient(0, 0, 0, 470);
        g.addColorStop(0, this.alpha(pal.glow, 0.16));
        g.addColorStop(1, this.alpha(pal.glow, 0));
        return g;
      });
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 58, 0);
      ctx.lineTo(x + 86 + sway, 470);
      ctx.lineTo(x - 18 + sway, 470);
      ctx.closePath();
      ctx.fill();
    }

    // Waterline with caustic ripples just above the floor. The gradient is
    // vertical only, so an 8px strip is stretched across the full width.
    const water = this.cisternGradient(`water:${pal.glow}`, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 68);
      g.addColorStop(0, this.alpha(pal.glow, 0));
      g.addColorStop(0.55, this.alpha(pal.glow, 0.1));
      g.addColorStop(1, this.alpha(pal.glow, 0.2));
      return g;
    });
    ctx.fillStyle = water;
    ctx.fillRect(0, 402, VIEW_W, 68);
    ctx.strokeStyle = this.alpha(pal.glow, 0.16);
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i += 1) {
      const y = 414 + i * 11;
      ctx.beginPath();
      for (let x = -20; x <= VIEW_W + 20; x += 24) {
        const wy = y + Math.sin(x * 0.045 + t * 1.6 + i) * 2.4;
        if (x === -20) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Slow drips from the ceiling.
    ctx.strokeStyle = this.alpha('#bfeff0', 0.2);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 10; i += 1) {
      const seed = i * 61.7;
      const x = (seed * 2.3 + camX * 0.06) % (VIEW_W + 80) - 40;
      const fall = (t * 74 + seed * 9) % 300;
      ctx.beginPath();
      ctx.moveTo(x, 40 + fall * 0.4);
      ctx.lineTo(x, 52 + fall * 0.4);
      ctx.stroke();
    }
  }

  drawMycelialBackground(ctx, room, pal, camX, t) {
    // A huge luminous spore sac deep in the hollow (cached at native size).
    const glowX = 720 - camX * 0.1;
    const glowY = 150;
    const haloLayer = this.layer(`mycelialHalo:${pal.glow}`, 520, 520, (c, w, h) => {
      const halo = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 260);
      halo.addColorStop(0, this.alpha(pal.glow, 0.36));
      halo.addColorStop(0.45, this.alpha(pal.glow, 0.1));
      halo.addColorStop(1, this.alpha(pal.glow, 0));
      c.fillStyle = halo;
      c.fillRect(0, 0, w, h);
    });
    if (haloLayer) ctx.drawImage(haloLayer, glowX - 260, glowY - 260);

    // Distant mushroom silhouettes.
    ctx.save();
    ctx.translate(-camX * 0.18, 0);
    for (let i = 0; i < 8; i++) {
      const x = i * 260 - 100;
      const h = 150 + ((i * 53) % 90);
      const sway = Math.sin(t * 0.5 + i) * 7;
      ctx.strokeStyle = this.alpha('#1a0c26', 0.9);
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(x + sway, 520);
      ctx.quadraticCurveTo(x - 18 + sway, 360, x + 6 + sway, 250);
      ctx.stroke();
      ctx.fillStyle = this.alpha('#241034', 0.85);
      ctx.beginPath();
      ctx.ellipse(x + 6 + sway, 246, 74, 27, 0, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = this.alpha(pal.glow, 0.12);
      ctx.lineWidth = 2;
      for (let g = -56; g <= 56; g += 18) {
        ctx.beginPath();
        ctx.moveTo(x + 6 + g * 0.8 + sway, 246);
        ctx.quadraticCurveTo(x + 6 + g + sway, 246 + h * 0.14, x + 6 + g * 1.1 + sway, 246 + h * 0.3);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Hanging roots from the ceiling.
    ctx.save();
    ctx.translate(-camX * 0.42, 0);
    for (let i = 0; i < 14; i++) {
      const x = i * 128 - 40;
      const len = 120 + ((i * 71) % 190);
      const sway = Math.sin(t * 0.6 + i * 1.7) * 12;
      ctx.strokeStyle = this.alpha('#311a45', 0.7);
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + sway * 0.4, len * 0.35, x - sway * 0.5, len * 0.7, x + sway, len);
      ctx.stroke();
      ctx.fillStyle = this.alpha(pal.glow, 0.16);
      ctx.beginPath();
      ctx.arc(x + sway, len, 3 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Mycelial veins crawling along the cave walls.
    ctx.save();
    ctx.translate(-camX * 0.62, 0);
    ctx.strokeStyle = this.alpha(pal.glow, 0.13);
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = 280 + i * 44;
      ctx.beginPath();
      ctx.moveTo(-40, y);
      for (let x = 0; x < VIEW_W + 300; x += 30) {
        ctx.lineTo(x, y + Math.sin(x * 0.02 + i + t * 0.5) * 12);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Fog bands (cached gradient per palette).
    const fg = this.cachedGradient(`mycelialFog:${pal.fog}`, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 80);
      g.addColorStop(0, this.alpha(pal.fog, 0));
      g.addColorStop(0.5, this.alpha(pal.fog, 0.14));
      g.addColorStop(1, this.alpha(pal.fog, 0));
      return g;
    });
    for (let i = 0; i < 3; i++) {
      const y = 300 + i * 70;
      ctx.save();
      ctx.translate(0, y);
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, VIEW_W, 80);
      ctx.restore();
    }

    // Drifting spores replace the ash.
    for (let i = 0; i < 54; i++) {
      const seed = i * 83.7;
      const drift = (t * (10 + (i % 6) * 5) + seed) % (VIEW_W + 80);
      const x = VIEW_W + 40 - ((drift + i * 37) % (VIEW_W + 80));
      const y = ((seed * 2.7 + Math.sin(t * 0.6 + i) * 34) % 470) + 20;
      const s = 1.2 + (i % 4) * 0.8;
      ctx.globalAlpha = 0.18 + 0.32 * Math.abs(Math.sin(t * 0.8 + i));
      ctx.fillStyle = i % 5 === 0 ? '#e8ccff' : pal.glow;
      ctx.beginPath();
      ctx.arc(x, y, s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ── expansion biomes ─────────────────────────────────────────────────────
  drawBiomeBackground(ctx, room, pal, camX, t) {
    const style = room.parallax;
    const glow = pal.glow;
    const moonX = 760 - camX * 0.1;
    const haloLayer = this.layer(`biomeHalo:${glow}`, 440, 440, (c, w, h) => {
      const halo = c.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, 220);
      halo.addColorStop(0, this.alpha(glow, 0.3));
      halo.addColorStop(0.45, this.alpha(glow, 0.08));
      halo.addColorStop(1, this.alpha(glow, 0));
      c.fillStyle = halo;
      c.fillRect(0, 0, w, h);
    });
    if (haloLayer) ctx.drawImage(haloLayer, moonX - 220, 108 - 220);
    ctx.beginPath();
    ctx.arc(moonX, 108, style === 'throne' ? 62 : 44, 0, Math.PI * 2);
    ctx.fillStyle = this.alpha('#f0d9a8', 0.18);
    ctx.fill();

    if (style === 'forest') {
      ctx.save();
      ctx.translate(-camX * 0.18, 0);
      for (let i = 0; i < 9; i++) {
        const x = i * 190 - 60;
        ctx.fillStyle = this.alpha(pal.fog, 0.42);
        ctx.fillRect(x, 120, 26, 380);
        ctx.beginPath();
        ctx.moveTo(x - 40, 150);
        ctx.lineTo(x + 13, 60 + (i % 3) * 20);
        ctx.lineTo(x + 66, 150);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.save();
      ctx.translate(-camX * 0.44, 0);
      for (let i = 0; i < 7; i++) {
        const x = i * 260 + 40;
        ctx.fillStyle = '#120d0a';
        ctx.fillRect(x, 150, 42, 350);
        ctx.strokeStyle = this.alpha(glow, 0.22);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 8, 190);
        ctx.lineTo(x + 30, 260);
        ctx.lineTo(x + 14, 330);
        ctx.stroke();
        ctx.fillStyle = this.alpha(glow, 0.3);
        ctx.beginPath();
        ctx.arc(x + 21, 178, 4 + Math.sin(t * 2 + i) * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (style === 'marsh') {
      for (let layer = 0; layer < 3; layer++) {
        ctx.save();
        ctx.translate(-camX * (0.12 + layer * 0.16), 0);
        for (let i = 0; i < 8; i++) {
          const x = i * 210 + layer * 60;
          const y = 250 + layer * 62;
          ctx.strokeStyle = this.alpha(layer === 0 ? pal.fog : glow, 0.16 + layer * 0.06);
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let k = 0; k <= 40; k++) {
            const wx = x + k * 8;
            const wy = y + Math.sin(k * 0.4 + t * 0.8 + i) * (4 + layer * 2);
            if (k === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.stroke();
          if (layer === 2) {
            ctx.strokeStyle = this.alpha(pal.glow, 0.24);
            for (let r = 0; r < 5; r++) {
              const rx = x + 18 + r * 26;
              ctx.beginPath();
              ctx.moveTo(rx, y + 6);
              ctx.lineTo(rx + Math.sin(t + r) * 6, y - 34 - r * 3);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }
    } else if (style === 'crater') {
      ctx.save();
      ctx.translate(-camX * 0.22, 0);
      ctx.fillStyle = '#1c0805';
      ctx.beginPath();
      ctx.moveTo(-80, 470);
      ctx.lineTo(180, 190);
      ctx.lineTo(360, 300);
      ctx.lineTo(560, 150);
      ctx.lineTo(820, 300);
      ctx.lineTo(1040, 200);
      ctx.lineTo(1300, 470);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = this.alpha('#ff6a2a', 0.55);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(540, 168);
      ctx.lineTo(580, 240);
      ctx.lineTo(530, 300);
      ctx.stroke();
      ctx.restore();
      const lava = ctx.createLinearGradient(0, 400, 0, VIEW_H);
      lava.addColorStop(0, this.alpha('#ff5a20', 0));
      lava.addColorStop(0.6, this.alpha('#ff5a20', 0.18 + 0.05 * Math.sin(t * 2.2)));
      lava.addColorStop(1, this.alpha('#ffb060', 0.4));
      ctx.fillStyle = lava;
      ctx.fillRect(0, 400, VIEW_W, VIEW_H - 400);
    } else if (style === 'city') {
      ctx.save();
      ctx.translate(-camX * 0.2, 0);
      for (let i = 0; i < 8; i++) {
        const x = i * 200 - 40;
        const h = 180 + ((i * 73) % 170);
        ctx.fillStyle = '#0e0b08';
        ctx.fillRect(x, 470 - h, 104, h);
        ctx.fillStyle = this.alpha(glow, 0.2);
        for (let wy = 470 - h + 22; wy < 440; wy += 30) {
          for (let wx = x + 14; wx < x + 92; wx += 24) {
            if ((wx + wy + i) % 3 !== 0) continue;
            ctx.fillRect(wx, wy, 6, 10);
          }
        }
        ctx.beginPath();
        ctx.moveTo(x - 8, 470 - h);
        ctx.lineTo(x + 52, 470 - h - 42);
        ctx.lineTo(x + 112, 470 - h);
        ctx.closePath();
        ctx.fillStyle = '#0b0906';
        ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = this.alpha(glow, 0.2);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(720 - camX * 0.35, 220, 38 + Math.sin(t * 1.4) * 3, 0, Math.PI * 2);
      ctx.stroke();
    } else if (style === 'crystal') {
      ctx.save();
      ctx.translate(-camX * 0.24, 0);
      for (let i = 0; i < 10; i++) {
        const x = i * 160 - 40;
        const h = 110 + ((i * 47) % 150);
        const w = 34 + (i % 3) * 16;
        const grad = ctx.createLinearGradient(x, 470, x + w, 470 - h);
        grad.addColorStop(0, this.alpha(pal.glow, 0.08));
        grad.addColorStop(0.55, this.alpha(pal.glow, 0.3));
        grad.addColorStop(1, this.alpha('#e8fbff', 0.5));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x, 470);
        ctx.lineTo(x + w * 0.3, 470 - h * 0.72);
        ctx.lineTo(x + w * 0.55, 470 - h);
        ctx.lineTo(x + w * 0.8, 470 - h * 0.64);
        ctx.lineTo(x + w, 470);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = this.alpha('#d8f6ff', 0.28);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'storm') {
      const flash = !this.options?.reduceFlashing && Math.sin(t * 1.7) > 0.985;
      if (flash) {
        ctx.fillStyle = 'rgba(190,220,255,0.16)';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
      ctx.save();
      ctx.translate(-camX * 0.16, 0);
      for (let i = 0; i < 6; i++) {
        const x = i * 230 - 80;
        const y = 90 + (i % 3) * 46;
        ctx.fillStyle = this.alpha('#0a1220', 0.85);
        ctx.beginPath();
        ctx.ellipse(x + 100, y, 130, 36, 0, 0, Math.PI * 2);
        ctx.ellipse(x + 160, y - 18, 90, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        if (i === 2 && Math.sin(t * 1.7) > 0.93) {
          ctx.strokeStyle = this.alpha('#cfe8ff', 0.7);
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x + 120, y);
          ctx.lineTo(x + 98, y + 60);
          ctx.lineTo(x + 118, y + 58);
          ctx.lineTo(x + 88, y + 132);
          ctx.stroke();
        }
      }
      ctx.restore();
    } else if (style === 'roots') {
      ctx.save();
      ctx.translate(-camX * 0.2, 0);
      for (let i = 0; i < 6; i++) {
        const x = i * 250 - 60;
        ctx.strokeStyle = this.alpha(pal.fog, 0.5);
        ctx.lineWidth = 22 + (i % 3) * 10;
        ctx.beginPath();
        ctx.moveTo(x, -20);
        ctx.bezierCurveTo(x + 70, 150, x - 50, 300, x + 30, 480);
        ctx.stroke();
        ctx.strokeStyle = this.alpha(glow, 0.2);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 4, -10);
        ctx.bezierCurveTo(x + 72, 160, x - 46, 300, x + 34, 480);
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'sea') {
      for (let layer = 0; layer < 3; layer++) {
        ctx.save();
        ctx.translate(-camX * (0.1 + layer * 0.15), 0);
        for (let i = 0; i < 7; i++) {
          const x = i * 240 + layer * 50;
          const y = 320 + layer * 54;
          ctx.strokeStyle = this.alpha(layer === 0 ? pal.fog : glow, 0.2 + layer * 0.08);
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let k = 0; k <= 32; k++) {
            const wx = x + k * 9;
            const wy = y + Math.sin(k * 0.5 + t * (0.7 + layer * 0.2) + i) * 8;
            if (k === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      ctx.translate(-camX * 0.3, 0);
      ctx.fillStyle = '#0a1010';
      ctx.fillRect(880, 250, 26, 220);
      ctx.fillStyle = this.alpha(glow, 0.5);
      ctx.beginPath();
      ctx.arc(893, 246, 8 + Math.sin(t * 2) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (style === 'clockwork') {
      ctx.save();
      ctx.translate(-camX * 0.2, 0);
      for (let i = 0; i < 7; i++) {
        const cx = i * 210 - 30;
        const cy = 160 + (i % 3) * 80;
        const r = 52 + (i % 4) * 18;
        ctx.strokeStyle = this.alpha(pal.fog, 0.6);
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = this.alpha(glow, 0.25);
        ctx.lineWidth = 2;
        const rot = t * (0.15 + (i % 3) * 0.1) * (i % 2 ? -1 : 1);
        for (let k = 0; k < 8; k++) {
          const a = rot + (Math.PI * 2 * k) / 8;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
          ctx.lineTo(cx + Math.cos(a) * (r + 10), cy + Math.sin(a) * (r + 10));
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(rot * 2) * r * 0.6, cy + Math.sin(rot * 2) * r * 0.6);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // forgotten throne
      ctx.save();
      ctx.translate(-camX * 0.16, 0);
      for (let i = 0; i < 6; i++) {
        const x = i * 290 - 80;
        this.drawArch(ctx, x, 100, 200, 400, '#100b07', 0.9);
        ctx.fillStyle = this.alpha(glow, 0.12);
        ctx.fillRect(x + 70, 260, 60, 210);
      }
      ctx.restore();
      ctx.strokeStyle = this.alpha('#f0d9a8', 0.35);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(moonX, 108, 70, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 26; i++) {
        const x = (i * 137 - camX * 0.08) % VIEW_W;
        const y = 40 + ((i * 53) % 180);
        ctx.globalAlpha = 0.2 + 0.3 * Math.abs(Math.sin(t * 0.8 + i));
        ctx.fillStyle = '#ffe2a8';
        ctx.fillRect(x, y, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;
    }

    // common mist bands (cached gradient per palette)
    const fg = this.cachedGradient(`biomeFog:${pal.fog}`, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 90);
      g.addColorStop(0, this.alpha(pal.fog, 0));
      g.addColorStop(0.5, this.alpha(pal.fog, 0.12));
      g.addColorStop(1, this.alpha(pal.fog, 0));
      return g;
    });
    for (let i = 0; i < 3; i++) {
      const y = 300 + i * 66;
      ctx.save();
      ctx.translate(0, y);
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, VIEW_W, 90);
      ctx.restore();
    }
  }

  drawBiomePlatforms(ctx, room, pal, t, game = null) {
    const activePhase = game?.fracturePhase ?? 0;
    for (const plat of room.platforms) {
      const inactive =
        (plat.reality === 'a' && activePhase !== 0) ||
        (plat.reality === 'b' && activePhase !== 1);
      if (inactive) {
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.strokeStyle = plat.reality === 'a' ? '#ff6b8b' : '#7de8ff';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
        ctx.fillStyle = plat.reality === 'a' ? 'rgba(255, 107, 139, 0.14)' : 'rgba(125, 232, 255, 0.14)';
        ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
        ctx.restore();
        continue;
      }
      const isFloor = plat.h > 40;
      const g = this.cachedGradient(`plat:${pal.mid}:${pal.low}:${pal.top}:${plat.y}:${plat.h}`, (c) => {
        const grad = c.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
        grad.addColorStop(0, pal.mid);
        grad.addColorStop(0.14, pal.low);
        grad.addColorStop(1, pal.top);
        return grad;
      });
      ctx.fillStyle = g;
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

      ctx.fillStyle = this.alpha(pal.glow, 0.75);
      ctx.fillRect(plat.x, plat.y, plat.w, 3);
      ctx.fillStyle = this.alpha('#f4e6c8', 0.2);
      ctx.fillRect(plat.x, plat.y, plat.w, 1);

      ctx.strokeStyle = this.alpha(pal.glow, 0.2);
      ctx.lineWidth = 1.4;
      for (let x = plat.x + 26; x < plat.x + plat.w; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, plat.y + 5);
        ctx.lineTo(x + 12, plat.y + (isFloor ? 24 : 9));
        ctx.lineTo(x + 4, plat.y + (isFloor ? 42 : 14));
        ctx.stroke();
      }

      if (!isFloor) {
        ctx.strokeStyle = this.alpha(pal.fog, 0.65);
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const x = plat.x + 24 + (i * (plat.w - 48)) / 3;
          const len = 22 + ((i * 17 + plat.x) % 34);
          const sway = Math.sin(t * 1.2 + i + plat.x * 0.02) * 5;
          ctx.beginPath();
          ctx.moveTo(x, plat.y + plat.h - 1);
          ctx.quadraticCurveTo(x + sway, plat.y + plat.h + len * 0.6, x + sway * 1.4, plat.y + plat.h + len);
          ctx.stroke();
        }
      } else {
        for (let x = plat.x + 110; x < plat.x + plat.w - 60; x += 300) {
          const pulse = 0.4 + Math.sin(t * 2 + x * 0.03) * 0.18;
          ctx.fillStyle = this.alpha(pal.glow, pulse);
          ctx.beginPath();
          ctx.arc(x, plat.y - 3, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    const floorSlabs = room.platforms.filter((pl) => pl.h > 40).sort((a, b) => a.x - b.x);
    for (let i = 0; i < floorSlabs.length - 1; i++) {
      const a = floorSlabs[i];
      const b = floorSlabs[i + 1];
      if (b.x <= a.x + a.w + 10) continue;
      const g = this.cachedGradient(`gap:${pal.top}:${pal.low}:${pal.glow}`, (c) => {
        const grad = c.createLinearGradient(0, FLOOR_Y, 0, VIEW_H + 120);
        grad.addColorStop(0, this.alpha(pal.top, 0.95));
        grad.addColorStop(0.6, this.alpha(pal.low, 0.9));
        grad.addColorStop(1, this.alpha(pal.glow, 0.22));
        return grad;
      });
      ctx.fillStyle = g;
      ctx.fillRect(a.x + a.w, FLOOR_Y, b.x - (a.x + a.w), VIEW_H + 140 - FLOOR_Y);
    }
  }

  drawExpansionProps(ctx, game, room, t) {
    if (!room.chapterNumeral) return;
    const x = 214;
    const base = FLOOR_Y;
    const accent = room.accent || '#d07a35';
    ctx.save();
    ctx.fillStyle = '#1b1510';
    ctx.beginPath();
    ctx.moveTo(x - 15, base);
    ctx.lineTo(x - 9, base - 92);
    ctx.lineTo(x + 9, base - 92);
    ctx.lineTo(x + 15, base);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = this.alpha(accent, 0.55);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = this.alpha(accent, 0.9);
    ctx.font = '700 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(room.chapterNumeral, x, base - 50);
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 2.2);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x, base - 104, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawHazards(ctx, game, t) {
    const hazards = game.room?.hazards || [];
    if (!hazards.length) return;
    hazards.forEach((hazard, index) => {
      const state = game.hazardState?.[index] || {};
      if (hazard.type === 'wind') {
        ctx.save();
        ctx.strokeStyle = this.alpha('#e8dcc0', 0.22);
        ctx.lineWidth = 2;
        for (let i = 0; i < 14; i++) {
          const y = hazard.y + ((i * 47 + t * 90) % hazard.h);
          const x = hazard.x + ((i * 83 + t * 140) % hazard.w);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 34 + (i % 4) * 14, y + 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (hazard.type === 'fog') {
        const g = ctx.createLinearGradient(0, hazard.y, 0, hazard.y + hazard.h);
        g.addColorStop(0, this.alpha('#c8d4c8', 0.02));
        g.addColorStop(0.5, this.alpha('#c8d4c8', 0.12 + (hazard.density || 0.5) * 0.1));
        g.addColorStop(1, this.alpha('#c8d4c8', 0.02));
        ctx.fillStyle = g;
        ctx.fillRect(hazard.x, hazard.y, hazard.w, hazard.h);
      } else if (hazard.type === 'saw') {
        const x = state.x ?? hazard.x;
        const cx = x + hazard.w / 2;
        const cy = hazard.y + hazard.h / 2;
        const rot = t * 5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.fillStyle = '#6b6258';
        for (let i = 0; i < 10; i++) {
          const a = (Math.PI * 2 * i) / 10;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
          ctx.lineTo(Math.cos(a + 0.18) * 32, Math.sin(a + 0.18) * 32);
          ctx.lineTo(Math.cos(a + 0.36) * 20, Math.sin(a + 0.36) * 20);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#2a2520';
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = this.alpha('#d6ac66', 0.7);
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (hazard.type === 'geyser') {
        const active = state.active;
        if (active) {
          const g = ctx.createLinearGradient(0, hazard.y, 0, hazard.y + hazard.h);
          g.addColorStop(0, this.alpha('#ffd08a', 0.75));
          g.addColorStop(0.6, this.alpha('#ff6a2a', 0.5));
          g.addColorStop(1, this.alpha('#ff6a2a', 0));
          ctx.fillStyle = g;
          ctx.fillRect(hazard.x, hazard.y, hazard.w, hazard.h);
        } else {
          ctx.strokeStyle = this.alpha('#ff8a45', 0.4 + 0.2 * Math.sin(t * 4));
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(hazard.x + hazard.w / 2, hazard.y + hazard.h, hazard.w * 0.7, 6, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (hazard.type === 'beam') {
        if (state.active) {
          const g = ctx.createLinearGradient(hazard.x, 0, hazard.x + hazard.w, 0);
          g.addColorStop(0, this.alpha('#d8f6ff', 0));
          g.addColorStop(0.5, this.alpha('#d8f6ff', 0.65));
          g.addColorStop(1, this.alpha('#d8f6ff', 0));
          ctx.fillStyle = g;
          ctx.fillRect(hazard.x, hazard.y, hazard.w, hazard.h);
        } else {
          ctx.strokeStyle = this.alpha('#9fdcff', 0.25);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(hazard.x + hazard.w / 2, hazard.y);
          ctx.lineTo(hazard.x + hazard.w / 2, hazard.y + hazard.h);
          ctx.stroke();
        }
      } else if (hazard.type === 'spore') {
        const active = state.active;
        for (let i = 0; i < 7; i++) {
          const x = hazard.x + ((i * 61 + t * 14) % hazard.w);
          const y = hazard.y + 30 + ((i * 43 + t * 10) % (hazard.h - 30));
          const r = 16 + (i % 4) * 7;
          ctx.fillStyle = this.alpha('#c9a0f0', active ? 0.2 : 0.08);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (hazard.type === 'void') {
        const active = state.active;
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
        const g = ctx.createRadialGradient(
          hazard.x + hazard.w / 2,
          hazard.y + hazard.h / 2,
          8,
          hazard.x + hazard.w / 2,
          hazard.y + hazard.h / 2,
          Math.max(hazard.w, hazard.h) * 0.6,
        );
        g.addColorStop(0, `rgba(8,4,12,${active ? 0.9 : 0.55})`);
        g.addColorStop(0.6, `rgba(40,20,60,${active ? 0.5 : 0.2})`);
        g.addColorStop(1, 'rgba(10,6,16,0)');
        ctx.fillStyle = g;
        ctx.fillRect(hazard.x, hazard.y, hazard.w, hazard.h);
        ctx.strokeStyle = this.alpha('#c9a0f0', 0.25 + pulse * 0.25);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(
          hazard.x + hazard.w / 2,
          hazard.y + hazard.h / 2,
          hazard.w * 0.3 + pulse * 8,
          hazard.h * 0.16 + pulse * 6,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }
    });
  }

  drawCollectibles(ctx, game, t) {
    const list = game.room?.collectibles || [];
    for (const item of list) {
      if (game.collected?.[item.id] || game.knownCollectibles?.has?.(item.id)) continue;
      const cx = item.x + item.w / 2;
      const cy = item.y + item.h / 2 + Math.sin(t * 2.2 + item.x) * 5;
      const color = item.color || '#ffe2a8';
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
      glow.addColorStop(0, this.alpha(color, 0.5));
      glow.addColorStop(0.5, this.alpha(color, 0.16));
      glow.addColorStop(1, this.alpha(color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(t * 1.4 + item.x) * 0.15);
      ctx.strokeStyle = this.alpha(color, 0.8);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = '700 18px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.glyph || '✦', 0, 1);
      ctx.restore();
    }
  }

  drawExpansionEnemy(ctx, game, e, t) {
    const accents = ['#d07a35', '#8fae6a', '#e0553b', '#c9a25c', '#7fc9e8', '#6fa8dc', '#a86bd8', '#8ba8a0', '#d6ac66', '#e8b46a'];
    const parsed = Number((e.species || '').split('_')[1]) - 1;
    const chapter = clamp(Number.isFinite(e.chapter) ? e.chapter - 1 : parsed, 0, accents.length - 1);
    const accent = e.color || accents[Number.isFinite(chapter) ? chapter : 0];
    const cx = e.x + e.w / 2;
    const feet = e.y + e.h;
    const flash = e.hitFlash > 0;

    if (e.burrowed) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = this.alpha(accent, 0.5);
      ctx.beginPath();
      ctx.ellipse(cx, FLOOR_Y - 2, 24, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = this.alpha(accent, 0.5);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, FLOOR_Y - 3, 15 + Math.sin(t * 8) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(cx, feet + 2, e.w * 0.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const scale = e.w / 46;
    ctx.save();
    ctx.translate(cx, feet);
    ctx.scale(e.facing * scale, scale);
    const body = flash ? '#fff2d8' : this.alpha(accent, 0.85);

    if (e.ai === 'crawler') {
      const wob = Math.sin(t * 11 + e.x) * 2;
      ctx.strokeStyle = this.alpha(accent, 0.55);
      ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) {
        const swing = Math.sin(t * 13 + i * 1.7 + e.x) * 4;
        ctx.beginPath();
        ctx.moveTo(i * 9, -18);
        ctx.lineTo(i * 9 + swing, -9);
        ctx.lineTo(i * 9 + swing * 1.6, 0);
        ctx.stroke();
      }
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, -20 + wob, 22, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#fff' : this.alpha(accent, 0.55);
      ctx.beginPath();
      ctx.ellipse(5, -22 + wob, 12, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe2a8';
      ctx.beginPath();
      ctx.arc(13, -24 + wob, 2.4, 0, Math.PI * 2);
      ctx.arc(6, -25 + wob, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.ai === 'sentinel') {
      const lunge = e.state === 'lunge' || e.state === 'wind';
      ctx.fillStyle = '#241c18';
      ctx.fillRect(-12, -40, 9, 40);
      ctx.fillRect(4, -40, 9, 40);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(-18, -78);
      ctx.lineTo(16, -78);
      ctx.lineTo(22, -34);
      ctx.lineTo(-22, -34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#3a2a20';
      ctx.beginPath();
      ctx.arc(0, -88, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(4, -90, 7, 3);
      ctx.save();
      ctx.translate(18, -60);
      ctx.rotate(lunge ? -0.1 : -0.7);
      ctx.fillStyle = '#5a4030';
      ctx.fillRect(0, -2, 42, 4);
      ctx.fillStyle = '#cfd8dd';
      ctx.beginPath();
      ctx.moveTo(42, -5);
      ctx.lineTo(56, 0);
      ctx.lineTo(42, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (e.ai === 'wraith') {
      const drift = Math.sin(t * 2.2 + e.x * 0.02) * 5;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(-20, -46 + drift);
      ctx.quadraticCurveTo(-29, -18, -15, -1 + drift);
      ctx.quadraticCurveTo(-4, -12, 0, -4 + drift);
      ctx.quadraticCurveTo(6, -16, 18, -2 + drift);
      ctx.quadraticCurveTo(28, -24, 19, -46 + drift);
      ctx.closePath();
      const robe = ctx.createLinearGradient(0, -62, 0, -2);
      robe.addColorStop(0, flash ? '#fff' : this.alpha(accent, 0.7));
      robe.addColorStop(1, this.alpha('#0c0810', 0.9));
      ctx.fillStyle = robe;
      ctx.fill();
      ctx.fillStyle = flash ? '#fff' : '#1a1220';
      ctx.beginPath();
      ctx.ellipse(0, -56 + drift, 13, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe2a8';
      ctx.beginPath();
      ctx.arc(5, -58 + drift, 2.2, 0, Math.PI * 2);
      ctx.arc(-2, -58 + drift, 2.2, 0, Math.PI * 2);
      ctx.fill();
      const orb = 0.5 + 0.5 * Math.sin(t * 4);
      ctx.fillStyle = this.alpha(accent, 0.4 + orb * 0.4);
      ctx.beginPath();
      ctx.arc(20, -44, 5 + orb * 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.ai === 'brute') {
      const slam = e.state === 'slamWind' || e.state === 'slam';
      ctx.fillStyle = '#241a16';
      ctx.fillRect(-20, -36, 14, 36);
      ctx.fillRect(8, -36, 14, 36);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(-30, -86);
      ctx.quadraticCurveTo(0, -100, 30, -86);
      ctx.lineTo(24, -34);
      ctx.lineTo(-24, -34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = flash ? '#fff' : this.alpha(accent, 0.5);
      ctx.beginPath();
      ctx.arc(0, -92, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe2a8';
      ctx.beginPath();
      ctx.arc(6, -94, 2.4, 0, Math.PI * 2);
      ctx.arc(-4, -94, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this.alpha(accent, 0.7);
      ctx.beginPath();
      ctx.arc(-30, slam ? -18 : -48, 10, 0, Math.PI * 2);
      ctx.arc(30, slam ? -18 : -48, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.ai === 'stalker') {
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, -22, 26, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#fff' : this.alpha(accent, 0.55);
      ctx.beginPath();
      ctx.ellipse(16, -28, 12, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = this.alpha(accent, 0.8);
      ctx.lineWidth = 2.4;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(-6 + i * 10, -14);
        ctx.lineTo(-12 + i * 12, 0);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffe2a8';
      ctx.beginPath();
      ctx.arc(22, -30, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.ai === 'broodmother') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + e.x);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, -30, 32, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = this.alpha(accent, 0.4 + pulse * 0.4);
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI * 2 * i) / 4 + t * 0.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 16, -30 + Math.sin(a) * 12, 5 + pulse * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffe2a8';
      ctx.beginPath();
      ctx.arc(12, -38, 2.4, 0, Math.PI * 2);
      ctx.arc(4, -40, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const hop = e.state === 'hop' ? -Math.abs(Math.sin(t * 10)) * 8 : 0;
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, -16 + hop, 17, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#fff' : this.alpha(accent, 0.55);
      ctx.beginPath();
      ctx.ellipse(6, -20 + hop, 9, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe2a8';
      ctx.beginPath();
      ctx.arc(10, -22 + hop, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawEchoBoss(ctx, game, b, t, cx, feet) {
    const accents = ['#d07a35', '#8fae6a', '#e0553b', '#c9a25c', '#7fc9e8', '#6fa8dc', '#a86bd8', '#8ba8a0', '#d6ac66', '#e8b46a'];
    const chapter = clamp(b.chapter || 0, 0, accents.length - 1);
    const accent = b.color || accents[chapter];
    const flash = b.hitFlash > 0;
    const phase2 = b.phase >= 2;
    const scale = b.w / 92;
    const bob = Math.sin(t * 2.4) * 3;

    // aura
    const aura = ctx.createRadialGradient(cx, feet - b.h * 0.5, 10, cx, feet - b.h * 0.5, b.w * 1.4);
    aura.addColorStop(0, this.alpha(accent, 0.28));
    aura.addColorStop(0.55, this.alpha(accent, 0.08));
    aura.addColorStop(1, this.alpha(accent, 0));
    ctx.fillStyle = aura;
    ctx.fillRect(cx - b.w * 1.6, feet - b.h * 1.8, b.w * 3.2, b.h * 2.2);

    ctx.save();
    ctx.translate(cx, feet + bob);
    ctx.scale(b.facing * scale, scale);

    // legs / lower body
    ctx.fillStyle = '#18120e';
    ctx.fillRect(-24, -38, 18, 38);
    ctx.fillRect(8, -38, 18, 38);
    // cloak
    ctx.beginPath();
    ctx.moveTo(-14, -100);
    ctx.quadraticCurveTo(-58, -70, -46, -4);
    ctx.lineTo(-22, -18);
    ctx.lineTo(-10, -4);
    ctx.lineTo(2, -16);
    ctx.lineTo(16, -4);
    ctx.quadraticCurveTo(44, -70, 16, -100);
    ctx.closePath();
    const cloak = ctx.createLinearGradient(-40, -100, 20, -6);
    cloak.addColorStop(0, flash ? '#fff' : this.alpha(accent, 0.65));
    cloak.addColorStop(1, '#140d0a');
    ctx.fillStyle = cloak;
    ctx.fill();

    // torso armor
    const armor = ctx.createLinearGradient(-30, -110, 30, -40);
    armor.addColorStop(0, flash ? '#fff2d8' : this.alpha(accent, 0.85));
    armor.addColorStop(0.6, this.alpha(accent, 0.45));
    armor.addColorStop(1, '#1b1310');
    ctx.fillStyle = armor;
    rr(ctx, -30, -106, 60, 66, 9);
    ctx.fill();
    ctx.strokeStyle = this.alpha('#f4e6c8', 0.35);
    ctx.lineWidth = 2;
    ctx.stroke();

    // head / helm
    ctx.fillStyle = flash ? '#fff' : '#241a14';
    ctx.beginPath();
    ctx.arc(0, -120, 17, 0, Math.PI * 2);
    ctx.fill();
    // crown / horns
    ctx.fillStyle = this.alpha(accent, 0.9);
    if (b.mini) {
      ctx.beginPath();
      ctx.moveTo(-16, -130);
      ctx.lineTo(-26, -154);
      ctx.lineTo(-6, -136);
      ctx.lineTo(6, -156);
      ctx.lineTo(16, -134);
      ctx.lineTo(26, -150);
      ctx.lineTo(20, -126);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-18, -130);
      ctx.lineTo(-30, -158);
      ctx.lineTo(-10, -138);
      ctx.lineTo(0, -164);
      ctx.lineTo(12, -138);
      ctx.lineTo(30, -158);
      ctx.lineTo(18, -130);
      ctx.closePath();
      ctx.fill();
    }
    // eyes
    ctx.fillStyle = phase2 ? '#ff8a45' : '#ffe2a8';
    ctx.beginPath();
    ctx.arc(7, -122, 2.8, 0, Math.PI * 2);
    ctx.arc(-2, -122, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // weapon silhouette
    ctx.save();
    ctx.translate(26, -78);
    ctx.rotate(b.state === 'echoCharge' ? 0.1 : -0.55);
    ctx.fillStyle = '#3a2a20';
    ctx.fillRect(0, -3, 58, 6);
    ctx.fillStyle = this.alpha(accent, 0.9);
    ctx.beginPath();
    ctx.moveTo(58, -8);
    ctx.lineTo(78, 0);
    ctx.lineTo(58, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();

    // floating glyph
    const glyphY = feet - b.h - 42 + Math.sin(t * 2) * 5;
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.3 * Math.sin(t * 3);
    ctx.fillStyle = accent;
    ctx.font = `700 ${b.mini ? 22 : 30}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText(b.mini ? '⛨' : ['♛', '☠', '✹', '♜', '◈', '⚡', '❋', '≋', '⌛', '✺'][chapter], cx, glyphY);
    ctx.restore();

    // telegraphs for echo states
    if (b.state === 'echoSlamWind') {
      const a = 1 - Math.min(1, b.timer / 0.7);
      ctx.strokeStyle = `rgba(255,120,50,${0.25 + a * 0.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, FLOOR_Y, 40 + a * 190, 0, Math.PI * 2);
      ctx.stroke();
    } else if (b.state === 'echoChargeWind' || b.state === 'echoCharge') {
      ctx.strokeStyle = this.alpha(accent, 0.35);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, FLOOR_Y - 10);
      ctx.lineTo(b.targetX ?? game.player.x + game.player.w / 2, FLOOR_Y - 10);
      ctx.stroke();
    } else if (b.state === 'echoRingWind') {
      const a = 1 - Math.min(1, b.timer / 0.55);
      ctx.strokeStyle = this.alpha(accent, 0.3 + a * 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, feet - b.h * 0.5, 50 + a * 120, 0, Math.PI * 2);
      ctx.stroke();
    } else if (b.state === 'echoVolleyWind') {
      const px = game.player.x + game.player.w / 2;
      ctx.strokeStyle = 'rgba(255,150,80,0.4)';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx, feet - b.h * 0.6);
        ctx.lineTo(px + i * 74, game.player.y + game.player.h * 0.6);
        ctx.stroke();
      }
    } else if (b.state === 'echoSummonWind') {
      ctx.strokeStyle = this.alpha(accent, 0.5);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, feet - 4, 70 + Math.sin(t * 8) * 8, 0, Math.PI * 2);
      ctx.stroke();
    } else if (b.state === 'echoRainWind') {
      ctx.fillStyle = this.alpha(accent, 0.12 + 0.08 * Math.sin(t * 6));
      ctx.fillRect(cx - 260, 0, 520, VIEW_H);
    }
  }

  drawWeather(ctx, game, pal, t, camX) {
    const particle = game.arenaTheme?.particle || game.room?.particle;
    if (!particle) return;
    const scale = Number(this.options?.particleScale ?? 1)
      * Number(this.options?.particleMultiplier ?? 1)
      * (0.55 + (Number(this.options?.qualityBias ?? 55) / 100) * 0.65)
      * (Number(this.options?.renderDistance ?? 100) / 100);
    const count = Math.max(0, Math.min(260, Math.round(52 * scale)));
    if (!count) return;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const seed = i * 97.3;
      let x;
      let y;
      let size;
      let color;
      if (particle === 'rain') {
        x = (seed * 3 + t * 520) % (VIEW_W + 160) - 80;
        y = (seed * 5 + t * 620) % (VIEW_H + 120);
        ctx.strokeStyle = this.alpha('#9fdcff', 0.28);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 8, y + 22);
        ctx.stroke();
        continue;
      } else if (particle === 'embers') {
        x = (seed * 2.7 - t * 40) % (VIEW_W + 80);
        y = VIEW_H - ((seed * 4 + t * 90) % (VIEW_H + 80));
        size = 1.4 + (i % 4) * 0.8;
        color = i % 3 === 0 ? '#ffd08a' : '#ff7a3c';
      } else if (particle === 'mist') {
        x = (seed * 3.1 + t * 18) % (VIEW_W + 120) - 60;
        y = 220 + ((seed * 2.3) % 300);
        size = 18 + (i % 5) * 10;
        ctx.fillStyle = this.alpha(pal.fog, 0.05);
        ctx.beginPath();
        ctx.ellipse(x, y, size, size * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        continue;
      } else if (particle === 'shards') {
        x = (seed * 2.2 + t * 30) % (VIEW_W + 60) - 30;
        y = (seed * 3.4 + t * 46) % (VIEW_H + 40);
        size = 2 + (i % 3);
        color = '#9fdcff';
      } else if (particle === 'spores') {
        x = (seed * 2.4 + Math.sin(t * 0.5 + i) * 40) % (VIEW_W + 80);
        y = (seed * 3.7 + t * 12) % (VIEW_H + 60);
        size = 1.2 + (i % 4) * 0.8;
        color = i % 5 === 0 ? '#e8ccff' : pal.glow;
      } else if (particle === 'bubbles') {
        x = (seed * 2.6 + Math.sin(t * 0.6 + i) * 26) % (VIEW_W + 80);
        y = VIEW_H + 30 - ((seed * 3.9 + t * (32 + (i % 5) * 9)) % (VIEW_H + 70));
        size = 1.4 + (i % 4) * 0.9;
        color = i % 4 === 0 ? '#e9fffb' : pal.glow;
        ctx.globalAlpha = 0.16 + 0.22 * Math.abs(Math.sin(t * 0.7 + i));
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, size + 1.8, 0, Math.PI * 2);
        ctx.stroke();
        // Rings only: a second filled arc doubles the path cost per bubble for
        // a fill that is almost invisible under the water tint.
        continue;
      } else if (particle === 'gears') {
        x = (seed * 2.9 + t * 26) % (VIEW_W + 80);
        y = (seed * 4.1 + t * 34) % (VIEW_H + 60);
        ctx.strokeStyle = this.alpha(pal.glow, 0.2);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, 5 + (i % 4) * 3, 0, Math.PI * 2);
        ctx.stroke();
        continue;
      } else if (particle === 'stars') {
        x = (seed * 3.3) % VIEW_W;
        y = (seed * 2.1) % 260;
        ctx.globalAlpha = 0.2 + 0.4 * Math.abs(Math.sin(t * 0.9 + i));
        ctx.fillStyle = '#ffe2a8';
        ctx.fillRect(x, y, 1.6, 1.6);
        continue;
      } else {
        // ash / dust
        x = (seed * 2.5 + t * (12 + (i % 5) * 4)) % (VIEW_W + 80);
        y = (seed * 3.9 + t * 8) % (VIEW_H + 60);
        size = 1.2 + (i % 4) * 0.7;
        color = i % 6 === 0 ? '#e8dcc0' : pal.glow;
      }
      ctx.globalAlpha = 0.18 + 0.3 * Math.abs(Math.sin(t * 0.8 + i));
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawArch(ctx, x, y, w, h, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + w / 2);
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    const inset = 18;
    ctx.beginPath();
    ctx.moveTo(x + inset, y + h);
    ctx.lineTo(x + inset, y + w / 2);
    ctx.arc(x + w / 2, y + w / 2, w / 2 - inset, Math.PI, 0);
    ctx.lineTo(x + w - inset, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ── world objects ────────────────────────────────────────────────────────
  drawPlatforms(ctx, room, pal, t) {
    if (room.biome) {
      this.drawBiomePlatforms(ctx, room, pal, t, game);
      return;
    }
    if (room.id >= 8 && room.id < 14) {
      this.drawMycelialPlatforms(ctx, room, pal, t);
      return;
    }
    for (const plat of room.platforms) {
      const isFloor = plat.h > 40;
      const g = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
      g.addColorStop(0, '#3a342c');
      g.addColorStop(0.12, '#292319');
      g.addColorStop(1, '#0d0b09');
      ctx.fillStyle = g;
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

      // stone top lip
      ctx.fillStyle = '#5a5040';
      ctx.fillRect(plat.x, plat.y, plat.w, 4);
      ctx.fillStyle = this.alpha('#c9b07a', 0.35);
      ctx.fillRect(plat.x, plat.y, plat.w, 2);

      // cracks / ember veins
      ctx.strokeStyle = this.alpha(pal.glow, 0.22);
      ctx.lineWidth = 1.5;
      for (let x = plat.x + 30; x < plat.x + plat.w; x += 92) {
        ctx.beginPath();
        ctx.moveTo(x, plat.y + 6);
        ctx.lineTo(x + 12, plat.y + (isFloor ? 26 : 10));
        ctx.lineTo(x + 4, plat.y + (isFloor ? 46 : 16));
        ctx.stroke();
      }
      // bricks
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      const rows = isFloor ? 3 : 1;
      for (let r = 0; r < rows; r++) {
        const y = plat.y + 8 + r * 20;
        ctx.beginPath();
        ctx.moveTo(plat.x, y);
        ctx.lineTo(plat.x + plat.w, y);
        ctx.stroke();
      }

      // torch sconces on floor platforms
      if (isFloor) {
        for (let x = plat.x + 160; x < plat.x + plat.w; x += 380) {
          this.drawTorch(ctx, x, plat.y, t);
        }
      }
    }

    // glowing chasm
    const gaps = [];
    const floorSlabs = room.platforms.filter((pl) => pl.h > 40).sort((a, b) => a.x - b.x);
    for (let i = 0; i < floorSlabs.length - 1; i++) {
      const a = floorSlabs[i];
      const b = floorSlabs[i + 1];
      if (b.x > a.x + a.w + 10) gaps.push([a.x + a.w, b.x]);
    }
    for (const [x0, x1] of gaps) {
      const g = ctx.createLinearGradient(0, FLOOR_Y, 0, VIEW_H + 120);
      g.addColorStop(0, 'rgba(6,4,3,0.9)');
      g.addColorStop(0.6, 'rgba(30,8,4,0.9)');
      const glowingChasm = room.id === 3 || room.id === 4 || room.id === 7;
      g.addColorStop(1, glowingChasm ? 'rgba(180,60,20,0.55)' : 'rgba(10,4,3,0.95)');
      ctx.fillStyle = g;
      ctx.fillRect(x0, FLOOR_Y, x1 - x0, VIEW_H + 140 - FLOOR_Y);
      if (glowingChasm) {
        ctx.fillStyle = `rgba(255,110,40,${0.18 + 0.06 * Math.sin(t * 3)})`;
        ctx.fillRect(x0, VIEW_H - 8, x1 - x0, 10);
      }
    }
  }

  drawMycelialPlatforms(ctx, room, pal, t) {
    for (const plat of room.platforms) {
      const isFloor = plat.h > 40;
      const g = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
      g.addColorStop(0, '#3b2554');
      g.addColorStop(0.16, '#271238');
      g.addColorStop(1, '#12081c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(plat.x, plat.y + 8);
      ctx.quadraticCurveTo(plat.x + 18, plat.y - 4, plat.x + 44, plat.y + 2);
      ctx.lineTo(plat.x + plat.w - 44, plat.y + 2);
      ctx.quadraticCurveTo(plat.x + plat.w - 16, plat.y - 3, plat.x + plat.w, plat.y + 9);
      ctx.lineTo(plat.x + plat.w, plat.y + plat.h);
      ctx.lineTo(plat.x, plat.y + plat.h);
      ctx.closePath();
      ctx.fill();

      // luminous moss lip
      ctx.strokeStyle = this.alpha(pal.glow, 0.55);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(plat.x + 4, plat.y + 0.5);
      ctx.quadraticCurveTo(plat.x + plat.w * 0.5, plat.y - 4, plat.x + plat.w - 4, plat.y + 1);
      ctx.stroke();
      ctx.strokeStyle = this.alpha('#e0c4ff', 0.3);
      ctx.lineWidth = 1;
      ctx.stroke();

      // root veins
      ctx.strokeStyle = this.alpha(pal.glow, 0.2);
      ctx.lineWidth = 1.5;
      for (let x = plat.x + 34; x < plat.x + plat.w; x += 108) {
        ctx.beginPath();
        ctx.moveTo(x, plat.y + 7);
        ctx.bezierCurveTo(x + 14, plat.y + 22, x - 10, plat.y + (isFloor ? 40 : 12), x + 18, plat.y + (isFloor ? 58 : 18));
        ctx.stroke();
      }

      if (!isFloor) {
        // Hanging tendrils beneath floating shelves.
        ctx.strokeStyle = this.alpha('#6f4a8f', 0.55);
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const x = plat.x + 24 + i * (plat.w - 48) / 3;
          const len = 26 + ((i * 17 + plat.x) % 38);
          const sway = Math.sin(t * 1.1 + i + plat.x * 0.02) * 5;
          ctx.beginPath();
          ctx.moveTo(x, plat.y + plat.h - 1);
          ctx.quadraticCurveTo(x + sway, plat.y + plat.h + len * 0.6, x + sway * 1.4, plat.y + plat.h + len);
          ctx.stroke();
        }
      } else {
        // Glowing mushroom clusters on the cavern floor.
        for (let x = plat.x + 90; x < plat.x + plat.w - 60; x += 260) {
          const h = 22 + ((x * 13) % 20);
          ctx.strokeStyle = '#40265a';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(x, plat.y + 2);
          ctx.quadraticCurveTo(x + 5, plat.y - h * 0.6, x + 2, plat.y - h);
          ctx.stroke();
          ctx.fillStyle = this.alpha(pal.glow, 0.4);
          ctx.beginPath();
          ctx.ellipse(x + 2, plat.y - h, 15, 6, 0, Math.PI, 0);
          ctx.fill();
          ctx.strokeStyle = this.alpha('#e0c4ff', 0.3);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    // Glowing chasm between floor slabs.
    const floorSlabs = room.platforms.filter((pl) => pl.h > 40).sort((a, b) => a.x - b.x);
    for (let i = 0; i < floorSlabs.length - 1; i++) {
      const a = floorSlabs[i];
      const b = floorSlabs[i + 1];
      if (b.x <= a.x + a.w + 10) continue;
      const g = ctx.createLinearGradient(0, FLOOR_Y, 0, VIEW_H + 120);
      g.addColorStop(0, 'rgba(8,3,12,0.92)');
      g.addColorStop(0.55, 'rgba(33,14,46,0.92)');
      g.addColorStop(1, `rgba(120,70,170,${0.34 + 0.08 * Math.sin(t * 2)})`);
      ctx.fillStyle = g;
      ctx.fillRect(a.x + a.w, FLOOR_Y, b.x - (a.x + a.w), VIEW_H + 140 - FLOOR_Y);
    }
  }

  drawRoomProps(ctx, game, room, t) {
    if (room.ocean) {
      this.drawOceanProps(ctx, game, room, t);
      return;
    }
    if (room.biome) {
      this.drawExpansionProps(ctx, game, room, t);
      return;
    }
    if (room.id < 8 || room.id >= 14) return;
    // Spore trampolines.
    for (const pad of room.bounce || []) {
      const cx = pad.x + pad.w / 2;
      const pulse = 0.65 + Math.sin(t * 4 + pad.x) * 0.2;
      const glow = ctx.createRadialGradient(cx, pad.y, 3, cx, pad.y, 74);
      glow.addColorStop(0, `rgba(200,160,240,${0.34 * pulse})`);
      glow.addColorStop(1, 'rgba(150,90,210,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, pad.y, 74, 0, Math.PI * 2);
      ctx.fill();
      // stalk
      ctx.fillStyle = '#3a2550';
      ctx.beginPath();
      ctx.moveTo(cx - 9, pad.y + 8);
      ctx.lineTo(cx - 4, pad.y + 2);
      ctx.lineTo(cx + 4, pad.y + 2);
      ctx.lineTo(cx + 9, pad.y + 8);
      ctx.closePath();
      ctx.fill();
      // cap
      const cap = ctx.createLinearGradient(0, pad.y - 18, 0, pad.y + 4);
      cap.addColorStop(0, '#c9a0f0');
      cap.addColorStop(1, '#6e3d9b');
      ctx.fillStyle = cap;
      ctx.beginPath();
      ctx.ellipse(cx, pad.y, pad.w / 2, 16, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = this.alpha('#f0e2ff', 0.75);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(cx + i * 13, pad.y - 8 - Math.abs(i) * 2, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Climbable mycelium strips.
    for (const zone of room.climbs || []) {
      const cx = zone.x + zone.w / 2;
      ctx.strokeStyle = 'rgba(120,80,160,0.5)';
      ctx.lineWidth = zone.w + 8;
      ctx.beginPath();
      ctx.moveTo(cx, zone.y);
      ctx.quadraticCurveTo(cx + 10, zone.y + zone.h * 0.5, cx, zone.y + zone.h);
      ctx.stroke();
      ctx.strokeStyle = this.alpha('#c9a0f0', 0.7);
      ctx.lineWidth = 2;
      for (let y = zone.y + 10; y < zone.y + zone.h; y += 18) {
        const sway = Math.sin(t * 1.4 + y * 0.05) * 3;
        ctx.beginPath();
        ctx.moveTo(cx - 10 + sway, y);
        ctx.quadraticCurveTo(cx + sway, y + 5, cx + 10 + sway, y + 2);
        ctx.stroke();
      }
    }

    // Breakable secret wall.
    const wall = game.activeWall ? game.activeWall() : null;
    if (wall) {
      const hpRatio = clamp(wall.hp / wall.maxHp, 0, 1);
      const flash = wall.hitFlash > 0;
      const g = ctx.createLinearGradient(wall.x, 0, wall.x + wall.w, 0);
      g.addColorStop(0, flash ? '#e8d0ff' : '#3a2350');
      g.addColorStop(0.5, flash ? '#c9a0f0' : '#22122f');
      g.addColorStop(1, '#5b3577');
      ctx.fillStyle = g;
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = this.alpha('#c9a0f0', 0.45 + 0.2 * Math.sin(t * 3));
      ctx.lineWidth = 2;
      for (let y = 12; y < wall.h; y += 34) {
        ctx.beginPath();
        ctx.moveTo(wall.x + 4, y);
        ctx.bezierCurveTo(wall.x + wall.w * 0.4, y + 8, wall.x + wall.w * 0.6, y - 8, wall.x + wall.w - 4, y + 4);
        ctx.stroke();
      }
      // pulsing core
      const pulse = 0.5 + Math.sin(t * 3.4) * 0.25;
      ctx.fillStyle = `rgba(220,170,255,${pulse})`;
      ctx.beginPath();
      ctx.ellipse(wall.x + wall.w / 2, wall.h * 0.45, 10, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      // damage cracks
      ctx.strokeStyle = 'rgba(255,235,255,0.7)';
      ctx.lineWidth = 1.4;
      const cracks = Math.round((1 - hpRatio) * 7);
      for (let i = 0; i < cracks; i++) {
        const y = 24 + i * 58;
        ctx.beginPath();
        ctx.moveTo(wall.x + 8, y);
        ctx.lineTo(wall.x + wall.w * 0.45, y + 14);
        ctx.lineTo(wall.x + wall.w - 10, y + 3);
        ctx.stroke();
      }
    }
  }

  // ── Ocean Odyssey props ──────────────────────────────────────────────────
  drawOceanProps(ctx, game, room, t) {
    const ocean = game.ocean;
    const glow = room.palette?.glow || '#62c4d8';
    // Hull / deck.
    const deck = ctx.createLinearGradient(0, 470, 0, 540);
    deck.addColorStop(0, '#3a2a1c');
    deck.addColorStop(0.25, '#2a1d14');
    deck.addColorStop(1, '#140d09');
    ctx.fillStyle = deck;
    ctx.fillRect(0, 470, 1400, 70);
    ctx.strokeStyle = 'rgba(210,170,120,0.18)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 1400; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, 470);
      ctx.lineTo(x + 18, 540);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 468, 1400, 5);
    // Gunwale and rails.
    ctx.strokeStyle = 'rgba(180,140,95,0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 462);
    ctx.lineTo(1400, 462);
    ctx.stroke();
    for (let x = 30; x < 1400; x += 120) {
      ctx.fillStyle = '#241a12';
      ctx.fillRect(x, 436, 7, 32);
    }
    // Masts and rigging.
    for (const mast of [{ x: 640, h: 300 }, { x: 1120, h: 220 }]) {
      const sway = Math.sin(t * 0.7 + mast.x) * 3;
      ctx.fillStyle = '#2c2016';
      ctx.fillRect(mast.x, 470 - mast.h, 12, mast.h);
      ctx.fillStyle = 'rgba(220,190,150,0.18)';
      ctx.fillRect(mast.x + 3, 470 - mast.h, 3, mast.h);
      ctx.strokeStyle = 'rgba(210,180,140,0.2)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(mast.x + 6, 470 - mast.h + 16);
      ctx.quadraticCurveTo(mast.x + 90 + sway, 280, mast.x + 170, 300);
      ctx.stroke();
      // sail
      ctx.fillStyle = this.alpha(room.palette?.fog || '#245060', 0.42);
      ctx.beginPath();
      ctx.moveTo(mast.x + 10, 470 - mast.h + 30);
      ctx.quadraticCurveTo(mast.x + 110 + sway, 300, mast.x + 10, 330);
      ctx.closePath();
      ctx.fill();
    }
    // Bow lantern.
    const lanternX = 1320;
    const flick = 0.7 + Math.sin(t * 7) * 0.16;
    const lantern = ctx.createRadialGradient(lanternX, 400, 3, lanternX, 400, 90 * flick);
    lantern.addColorStop(0, this.alpha('#ffd08a', 0.55));
    lantern.addColorStop(1, this.alpha('#ffd08a', 0));
    ctx.fillStyle = lantern;
    ctx.beginPath();
    ctx.arc(lanternX, 400, 90 * flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcf7a';
    ctx.beginPath();
    ctx.arc(lanternX, 400, 5, 0, Math.PI * 2);
    ctx.fill();

    if (ocean) {
      for (const cannon of ocean.cannons) this.drawOceanCannon(ctx, cannon, t);
      for (const spot of ocean.fishing) this.drawFishingSpot(ctx, spot, t, glow);
      if (ocean.creature && !ocean.creature.dead) this.drawOceanCreature(ctx, ocean.creature, t);
    }
  }

  drawOceanCannon(ctx, cannon, t) {
    const recoil = cannon.recoil > 0 ? cannon.recoil / 0.22 : 0;
    const cx = cannon.x + cannon.w / 2;
    const cy = cannon.y + cannon.h * 0.6;
    const angle = cannon.side > 0 ? -0.5 : -Math.PI + 0.5;
    ctx.save();
    ctx.translate(cx - cannon.side * recoil * 10, cy);
    // base
    ctx.fillStyle = '#2a2018';
    ctx.fillRect(-20, 0, 40, 18);
    ctx.fillStyle = '#4a3522';
    ctx.fillRect(-14, -4, 28, 8);
    ctx.rotate(angle);
    // barrel
    const barrel = ctx.createLinearGradient(0, -8, 34, 8);
    barrel.addColorStop(0, '#5a4430');
    barrel.addColorStop(0.5, '#8a6a45');
    barrel.addColorStop(1, '#2a2018');
    ctx.fillStyle = barrel;
    ctx.fillRect(0, -7, 36, 14);
    ctx.fillStyle = '#1a1410';
    ctx.beginPath();
    ctx.arc(36, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,200,150,0.4)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(2, -7, 30, 14);
    if (cannon.flash > 0) {
      const a = cannon.flash / 0.16;
      const flash = ctx.createRadialGradient(42, 0, 2, 42, 0, 34 * a);
      flash.addColorStop(0, 'rgba(255,245,210,0.95)');
      flash.addColorStop(0.4, 'rgba(255,180,90,0.6)');
      flash.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = flash;
      ctx.beginPath();
      ctx.arc(42, 0, 34 * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // ready lamp
    const ready = cannon.cooldown <= 0;
    ctx.fillStyle = ready ? 'rgba(120,240,190,0.9)' : 'rgba(200,120,80,0.5)';
    ctx.beginPath();
    ctx.arc(cx, cy - 18, 3 + Math.sin(t * 6 + cannon.x) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  drawFishingSpot(ctx, spot, t, glow) {
    const cx = spot.x + spot.w / 2;
    const cy = spot.y + spot.h;
    const active = !spot.used;
    ctx.save();
    ctx.globalAlpha = active ? 1 : 0.28;
    for (let i = 0; i < 3; i++) {
      const r = 14 + i * 12 + Math.sin(t * 2 + i) * 4;
      ctx.strokeStyle = this.alpha(glow, 0.4 - i * 0.1);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 4, r, r * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#d8c08a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 30);
    ctx.lineTo(cx + 12, cy - 50);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220,240,255,0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy - 50);
    ctx.lineTo(cx + 20, cy - 6);
    ctx.stroke();
    ctx.fillStyle = this.alpha(glow, 0.85);
    ctx.beginPath();
    ctx.arc(cx + 12, cy - 50, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawOceanCreature(ctx, creature, t) {
    const c = creature;
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h / 2;
    const pulse = 0.6 + Math.sin(t * 1.8 + c.homeX) * 0.2;
    const color = c.def.color || '#62c4d8';
    ctx.save();
    ctx.globalAlpha = c.state === 'retreat' ? 0.55 : 0.9;
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, c.w * 0.9);
    aura.addColorStop(0, this.alpha(color, 0.24 * pulse));
    aura.addColorStop(1, this.alpha(color, 0));
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, c.w * 0.9, 0, Math.PI * 2);
    ctx.fill();
    // body
    const body = ctx.createLinearGradient(0, c.y, 0, c.y + c.h);
    body.addColorStop(0, this.alpha(color, 0.9));
    body.addColorStop(1, '#081018');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(cx, cy, c.w * 0.42, c.h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // fins
    ctx.fillStyle = this.alpha(color, 0.6);
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * c.w * 0.22, cy);
      ctx.lineTo(cx + dir * c.w * 0.55, cy - c.h * 0.18);
      ctx.lineTo(cx + dir * c.w * 0.5, cy + c.h * 0.2);
      ctx.closePath();
      ctx.fill();
    }
    // eye
    ctx.fillStyle = '#eaffff';
    ctx.beginPath();
    ctx.arc(cx + c.facing * c.w * 0.2, cy - c.h * 0.12, 4 + Math.sin(t * 3) * 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#081018';
    ctx.beginPath();
    ctx.arc(cx + c.facing * c.w * 0.22, cy - c.h * 0.12, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // glyph brand
    ctx.fillStyle = this.alpha('#f0e2ff', 0.75);
    ctx.font = '700 18px Cinzel, serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.def.glyph || '◉', cx, cy + 6);
    // health
    if (c.hp < c.maxHp || c.state !== 'roam') {
      const w = c.w * 0.8;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(cx - w / 2, c.y - 14, w, 6);
      ctx.fillStyle = color;
      ctx.fillRect(cx - w / 2, c.y - 14, w * clamp(c.hp / c.maxHp, 0, 1), 6);
    }
    ctx.restore();
  }

  drawOceanBoss(ctx, game, b, t, cx, feet) {
    const flash = b.hitFlash > 0;
    const dying = b.dying;
    const phase = b.phase || 1;
    const color = phase >= 3 ? '#ff9a5c' : phase >= 2 ? '#8fe8ff' : '#62c4d8';
    const vulnerable = b.vulnerable > 0;
    ctx.save();
    ctx.globalAlpha = dying ? clamp(b.deathTimer / 1.25, 0, 1) : 1;
    // aura
    const aura = ctx.createRadialGradient(cx, b.y + b.h / 2, 10, cx, b.y + b.h / 2, b.w);
    aura.addColorStop(0, this.alpha(color, vulnerable ? 0.4 : 0.22));
    aura.addColorStop(1, this.alpha(color, 0));
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, b.y + b.h / 2, b.w, 0, Math.PI * 2);
    ctx.fill();
    // tail
    ctx.strokeStyle = this.alpha(color, 0.55);
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - b.facing * b.w * 0.1, b.y + b.h * 0.65);
    ctx.bezierCurveTo(
      cx - b.facing * b.w * 0.8, b.y + b.h * 0.9,
      cx - b.facing * b.w * 1.1, b.y + b.h * 0.2,
      cx - b.facing * b.w * 1.25, b.y + b.h * 0.45,
    );
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.strokeStyle = this.alpha('#eaffff', 0.3);
    ctx.stroke();
    // body
    const body = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    body.addColorStop(0, flash ? '#ffffff' : this.alpha(color, 0.95));
    body.addColorStop(0.55, flash ? '#dff8ff' : '#0d2430');
    body.addColorStop(1, '#061018');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(cx, b.y + b.h * 0.52, b.w * 0.46, b.h * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // fins / crown
    ctx.fillStyle = this.alpha(color, 0.65);
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * b.w * 0.28, b.y + b.h * 0.45);
      ctx.lineTo(cx + dir * b.w * 0.7, b.y + b.h * 0.18);
      ctx.lineTo(cx + dir * b.w * 0.58, b.y + b.h * 0.62);
      ctx.closePath();
      ctx.fill();
    }
    if (b.kind === 'ocean_boss_3' || b.kind === 'ocean_boss_weekly') {
      ctx.fillStyle = '#e9b949';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 18 - 6, b.y + 8);
        ctx.lineTo(cx + i * 18, b.y - 18 - Math.abs(i) * 4);
        ctx.lineTo(cx + i * 18 + 6, b.y + 8);
        ctx.closePath();
        ctx.fill();
      }
    }
    // head + eyes
    const hx = cx + b.facing * b.w * 0.3;
    const hy = b.y + b.h * 0.34;
    ctx.fillStyle = flash ? '#ffffff' : '#0a1a24';
    ctx.beginPath();
    ctx.ellipse(hx, hy, b.w * 0.2, b.h * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const dir of [-1, 1]) {
      ctx.fillStyle = vulnerable ? '#fff0b8' : color;
      ctx.beginPath();
      ctx.arc(hx + dir * 7, hy - 2, vulnerable ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#081018';
      ctx.beginPath();
      ctx.arc(hx + dir * 7, hy - 2, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // armor / vulnerability ring
    if (vulnerable) {
      ctx.strokeStyle = `rgba(255,240,180,${0.55 + Math.sin(t * 10) * 0.25})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(cx, b.y + b.h * 0.5, b.w * 0.58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,240,180,0.85)';
      ctx.font = '700 10px Cinzel, serif';
      ctx.textAlign = 'center';
      ctx.fillText('TARGET TERBUKA', cx, b.y - 12);
    } else {
      ctx.strokeStyle = this.alpha(color, 0.35);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, b.y + b.h * 0.5, b.w * 0.52, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    if (b.state === 'ocBarrageWind' || b.state === 'ocDiveWind' || b.state === 'ocSummonWind') {
      const a = 1 - Math.min(1, b.timer / 0.85);
      ctx.strokeStyle = `rgba(255,120,80,${0.25 + a * 0.55})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, b.y + b.h / 2, 30 + a * 130, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawTorch(ctx, x, floorY, t) {
    ctx.fillStyle = '#241c14';
    ctx.fillRect(x - 3, floorY - 74, 6, 74);
    ctx.fillStyle = '#4b3a25';
    ctx.fillRect(x - 9, floorY - 80, 18, 8);
    const flick = 0.7 + Math.sin(t * 9 + x) * 0.18 + Math.sin(t * 23 + x * 2) * 0.08;
    const r = 16 * flick;
    const glow = ctx.createRadialGradient(x, floorY - 88, 2, x, floorY - 88, r * 3.6);
    glow.addColorStop(0, 'rgba(255,190,100,0.5)');
    glow.addColorStop(0.5, 'rgba(220,110,40,0.16)');
    glow.addColorStop(1, 'rgba(220,110,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, floorY - 88, r * 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, floorY - 90, 5 + flick * 3, 12 * flick, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ffcf7a';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, floorY - 92, 2.4, 7 * flick, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3cf';
    ctx.fill();
  }

  drawGate(ctx, game, t) {
    const mycelial = game.room?.biome === 'roottemple' || (game.roomIndex >= 8 && game.roomIndex < 14);
    for (const g of game.gates || []) this.drawGateShape(ctx, g, t, mycelial);
  }

  drawGateShape(ctx, g, t, mycelial = false) {
    const x = g.x;
    const y = g.y;
    const w = g.w;
    const h = g.h;

    // arch frame
    ctx.fillStyle = mycelial ? '#170b22' : '#1b1712';
    ctx.beginPath();
    ctx.moveTo(x - 16, y + h);
    ctx.lineTo(x - 16, y + 32);
    ctx.quadraticCurveTo(x + w / 2, y - 34, x + w + 16, y + 32);
    ctx.lineTo(x + w + 16, y + h);
    ctx.closePath();
    ctx.fill();

    if (g.open) {
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      if (mycelial) {
        grad.addColorStop(0, 'rgba(80,45,110,0.15)');
        grad.addColorStop(0.5, `rgba(200,160,240,${0.2 + 0.08 * Math.sin(t * 2.4)})`);
        grad.addColorStop(1, 'rgba(40,20,60,0.15)');
      } else {
        grad.addColorStop(0, 'rgba(120,70,40,0.15)');
        grad.addColorStop(0.5, `rgba(255,180,100,${0.18 + 0.08 * Math.sin(t * 2.4)})`);
        grad.addColorStop(1, 'rgba(60,30,20,0.15)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + 34);
      ctx.quadraticCurveTo(x + w / 2, y + 4, x + w, y + 34);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = mycelial ? 'rgba(220,185,255,0.6)' : 'rgba(255,205,140,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const py = y + 40 + ((t * 26 + i * 33) % (h - 50));
        ctx.globalAlpha = 0.3 + 0.3 * Math.sin(t * 2 + i);
        ctx.fillStyle = mycelial ? '#d9b8ff' : '#ffd79a';
        ctx.fillRect(x + w / 2 + Math.sin(t * 1.6 + i * 2) * 10, py, 2, 5);
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = mycelial ? '#090410' : '#0a0807';
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + 34);
      ctx.quadraticCurveTo(x + w / 2, y + 4, x + w, y + 34);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
      // bars
      ctx.strokeStyle = mycelial ? '#5b4272' : '#4d453a';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const bx = x + 5 + i * (w - 10) / 3;
        ctx.beginPath();
        ctx.moveTo(bx, y + 20);
        ctx.lineTo(bx, y + h);
        ctx.stroke();
      }
      // rune seal
      const pulse = 0.55 + Math.sin(t * 3) * 0.25;
      ctx.strokeStyle = mycelial ? `rgba(190,120,240,${pulse})` : `rgba(200,90,60,${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h * 0.46, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + w / 2 - 8, y + h * 0.46 - 6);
      ctx.lineTo(x + w / 2 + 8, y + h * 0.46 + 6);
      ctx.moveTo(x + w / 2 + 8, y + h * 0.46 - 6);
      ctx.lineTo(x + w / 2 - 8, y + h * 0.46 + 6);
      ctx.stroke();
    }
  }

  // Tiny ambient NPCs of Faewood: a glowing mote with moth wings and a cap.
  drawFairies(ctx, game, t) {
    const npcs = game.room?.npcs;
    if (!Array.isArray(npcs)) return;
    for (let i = 0; i < npcs.length; i += 1) {
      const npc = npcs[i];
      const bob = Math.sin(t * 2.2 + i * 1.7) * 6;
      const cx = npc.x + 18;
      const base = (npc.y ?? FLOOR_Y - 30) + bob;
      const color = npc.color || '#f0c8ff';
      ctx.save();
      const glow = ctx.createRadialGradient(cx, base - 12, 2, cx, base - 12, 56);
      glow.addColorStop(0, this.alpha(color, 0.35));
      glow.addColorStop(1, this.alpha(color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, base - 12, 56, 0, Math.PI * 2);
      ctx.fill();
      // wings
      const flap = Math.sin(t * 9 + i) * 0.5;
      ctx.fillStyle = this.alpha(color, 0.55);
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + dir * 8, base - 20, 9, 4 + flap * 2, dir * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      // body
      ctx.fillStyle = '#2b3a30';
      ctx.beginPath();
      ctx.ellipse(cx, base - 12, 6, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      // mushroom cap
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(cx, base - 22, 9, 5, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      // eyes
      ctx.fillStyle = '#0c1410';
      ctx.fillRect(cx - 3, base - 14, 1.6, 2);
      ctx.fillRect(cx + 2, base - 14, 1.6, 2);
      // sparkle
      const spark = 0.35 + 0.35 * Math.abs(Math.sin(t * 3 + i));
      ctx.fillStyle = this.alpha('#fff4ff', spark);
      ctx.beginPath();
      ctx.arc(cx + 12, base - 28, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawCheckpoint(ctx, game, t) {
    const c = game.checkpoint;
    if (!c) return;
    const cx = c.x + c.w / 2;
    const base = c.y + c.h;
    const pulse = 0.55 + Math.sin(t * 2.4) * 0.2;

    const glow = ctx.createRadialGradient(cx, base - 30, 3, cx, base - 30, 86);
    glow.addColorStop(0, `rgba(255,196,110,${0.4 * pulse})`);
    glow.addColorStop(0.5, 'rgba(220,130,60,0.12)');
    glow.addColorStop(1, 'rgba(220,130,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, base - 30, 86, 0, Math.PI * 2);
    ctx.fill();

    // stone shrine
    ctx.fillStyle = '#2b241d';
    ctx.beginPath();
    ctx.moveTo(cx - 20, base);
    ctx.lineTo(cx - 14, base - 52);
    ctx.lineTo(cx - 7, base - 60);
    ctx.lineTo(cx + 7, base - 60);
    ctx.lineTo(cx + 14, base - 52);
    ctx.lineTo(cx + 20, base);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,162,92,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // ember bowl
    ctx.fillStyle = '#4b3524';
    ctx.beginPath();
    ctx.ellipse(cx, base - 58, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const flame = ctx.createLinearGradient(cx, base - 82, cx, base - 56);
    flame.addColorStop(0, `rgba(255,238,180,${0.9 * pulse})`);
    flame.addColorStop(0.55, 'rgba(255,146,60,0.8)');
    flame.addColorStop(1, 'rgba(180,60,20,0.15)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(cx - 8, base - 58);
    ctx.quadraticCurveTo(cx - 9, base - 74, cx + Math.sin(t * 5) * 3, base - 84);
    ctx.quadraticCurveTo(cx + 10, base - 70, cx + 8, base - 58);
    ctx.closePath();
    ctx.fill();

    const m = game.room.merchant;
    if (m) {
      const mx = m.x + m.w / 2;
      const my = m.y + m.h;
      // merchant shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(mx, my + 2, 20, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // cloak
      ctx.fillStyle = '#3e3a2c';
      ctx.beginPath();
      ctx.moveTo(mx - 16, my);
      ctx.lineTo(mx - 11, my - 46);
      ctx.quadraticCurveTo(mx, my - 62, mx + 11, my - 46);
      ctx.lineTo(mx + 16, my);
      ctx.closePath();
      ctx.fill();
      // hood
      ctx.fillStyle = '#24211a';
      ctx.beginPath();
      ctx.ellipse(mx, my - 52, 11, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      // eyes
      ctx.fillStyle = '#ffbe76';
      ctx.fillRect(mx - 5, my - 53, 3, 2);
      ctx.fillRect(mx + 2, my - 53, 3, 2);
      // lantern
      const lx = mx + 21;
      const ly = my - 30 + Math.sin(t * 2) * 2;
      ctx.strokeStyle = '#6b5840';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx + 14, my - 48);
      ctx.lineTo(lx, ly - 10);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,190,100,${0.4 + pulse * 0.4})`;
      ctx.beginPath();
      ctx.arc(lx, ly, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawRelic(ctx, game, t) {
    const relic = game.room.relic;
    if (!relic || game.player.relic) return;
    const cx = relic.x + relic.w / 2;
    const cy = relic.y + relic.h / 2 + Math.sin(t * 2.2) * 6;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 54);
    glow.addColorStop(0, 'rgba(255,220,150,0.55)');
    glow.addColorStop(0.4, 'rgba(230,150,60,0.18)');
    glow.addColorStop(1, 'rgba(230,150,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 54, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(t * 1.4) * 0.18);
    // feather / ember quill
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.quadraticCurveTo(13, -4, 2, 15);
    ctx.quadraticCurveTo(-3, 4, 0, -16);
    ctx.fillStyle = '#f6c87e';
    ctx.fill();
    ctx.strokeStyle = '#fff0c8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(1, 14);
    ctx.stroke();
    ctx.restore();

    // pedestal
    ctx.fillStyle = '#2a231b';
    ctx.fillRect(cx - 17, relic.y + relic.h + 4, 34, 9);
    ctx.fillStyle = '#4b3e2d';
    ctx.fillRect(cx - 22, relic.y + relic.h + 13, 44, 5);
  }

  drawProjectiles(ctx, game, t) {
    for (const pr of game.projectiles) {
      if (pr.type === 'fireball') {
        const glow = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.r * 3.2);
        glow.addColorStop(0, 'rgba(255,240,190,0.9)');
        glow.addColorStop(0.35, 'rgba(255,140,60,0.6)');
        glow.addColorStop(1, 'rgba(255,90,30,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pr.x - pr.vx * 0.02, pr.y - pr.vy * 0.02, pr.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd08a';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = '#fff8e2';
        ctx.fill();
      } else if (pr.type === 'cannonball') {
        const color = pr.ammoColor || '#d8c08a';
        const glow = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.r * 3.4);
        glow.addColorStop(0, this.alpha(color, 0.85));
        glow.addColorStop(0.4, this.alpha(color, 0.35));
        glow.addColorStop(1, this.alpha(color, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pr.x - pr.vx * 0.015, pr.y - pr.vy * 0.015, pr.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = this.alpha(color, 0.5);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pr.x - pr.vx * 0.03, pr.y - pr.vy * 0.03);
        ctx.lineTo(pr.x - pr.vx * 0.075, pr.y - pr.vy * 0.075);
        ctx.stroke();
        ctx.fillStyle = '#2a2e33';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(pr.x - pr.r * 0.25, pr.y - pr.r * 0.25, pr.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.type === 'waterbolt') {
        const color = pr.color || '#62c4d8';
        const glow = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, pr.r * 3);
        glow.addColorStop(0, 'rgba(240,255,255,0.95)');
        glow.addColorStop(0.35, this.alpha(color, 0.7));
        glow.addColorStop(1, this.alpha(color, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#eaffff';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = this.alpha(color, 0.55);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 1.5 + Math.sin(t * 8 + pr.x) * 2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pr.type === 'arrow') {
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.scale(pr.vx < 0 ? -1 : 1, 1);
        ctx.strokeStyle = '#d9c9a2';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();
        ctx.fillStyle = '#e8dcc0';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(8, -4);
        ctx.lineTo(8, 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#9a7440';
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-20, -4);
        ctx.moveTo(-16, 0);
        ctx.lineTo(-20, 4);
        ctx.stroke();
        ctx.restore();
      } else if (pr.type === 'long_shot') {
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.scale(pr.vx < 0 ? -1 : 1, 1);
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
        glow.addColorStop(0, 'rgba(125,249,255,0.95)');
        glow.addColorStop(0.4, 'rgba(0,180,216,0.6)');
        glow.addColorStop(1, 'rgba(0,119,182,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-32, 0);
        ctx.lineTo(16, 0);
        ctx.stroke();

        ctx.fillStyle = '#7df9ff';
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.lineTo(12, -7);
        ctx.lineTo(12, 7);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-32, 0);
        ctx.lineTo(-40, -8);
        ctx.moveTo(-32, 0);
        ctx.lineTo(-40, 8);
        ctx.stroke();
        ctx.restore();
      } else if (pr.type === 'flame_orb') {
        const glow = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, pr.r * 2.8);
        glow.addColorStop(0, 'rgba(255,240,160,0.95)');
        glow.addColorStop(0.45, 'rgba(255,100,20,0.65)');
        glow.addColorStop(1, 'rgba(255,40,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff4cc';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.type === 'spirit_bane') {
        ctx.save();
        const dir = pr.vx < 0 ? -1 : 1;
        ctx.translate(pr.x, pr.y);
        ctx.scale(dir, 1);
        const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 24);
        glow.addColorStop(0, 'rgba(240,250,255,0.95)');
        glow.addColorStop(0.45, 'rgba(160,220,255,0.55)');
        glow.addColorStop(1, 'rgba(110,180,255,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e8f6ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-5, -3);
        ctx.lineTo(-10, 0);
        ctx.lineTo(-5, 3);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = '#d8b96c';
        ctx.fillRect(-12, -1.5, 5, 3);
        ctx.restore();
      } else if (pr.type === 'shuriken') {
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(t * 18 * (pr.vx < 0 ? -1 : 1));
        ctx.fillStyle = '#cfd6dd';
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(0, -2);
          ctx.lineTo(9, 0);
          ctx.lineTo(0, 2);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#8f6d3c';
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (pr.type === 'knife') {
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(t * 10 * (pr.vx < 0 ? -1 : 1));
        const dir = pr.vx < 0 ? -1 : 1;
        ctx.scale(dir, 1);
        const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 18);
        glow.addColorStop(0, 'rgba(230,240,255,0.55)');
        glow.addColorStop(1, 'rgba(180,200,230,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dfe7f2';
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-4, -3.2);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-4, 3.2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#7a5a34';
        ctx.fillRect(-12, -2, 7, 4);
        ctx.restore();
      } else if (pr.type === 'bomb') {
        const pulse = 1 + Math.sin(t * 22) * 0.12;
        const glow = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.r * 2.4 * pulse);
        glow.addColorStop(0, 'rgba(255,220,150,0.85)');
        glow.addColorStop(0.4, 'rgba(255,120,50,0.5)');
        glow.addColorStop(1, 'rgba(180,40,10,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 2.4 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3a2b22';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c9a25c';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffb14d';
        ctx.beginPath();
        ctx.arc(pr.x + pr.r * 0.55, pr.y - pr.r * 0.75, 2.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.type === 'net') {
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(t * 3);
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, pr.r * 2.2);
        glow.addColorStop(0, 'rgba(160,230,220,0.35)');
        glow.addColorStop(1, 'rgba(80,160,150,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(180,235,225,0.85)';
        ctx.lineWidth = 1.3;
        const size = pr.r;
        ctx.beginPath();
        for (let i = -1; i <= 1; i++) {
          ctx.moveTo(-size, i * size * 0.55);
          ctx.lineTo(size, i * size * 0.55);
          ctx.moveTo(i * size * 0.55, -size);
          ctx.lineTo(i * size * 0.55, size);
        }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(220,250,245,0.6)';
        ctx.beginPath();
        ctx.arc(0, 0, size, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (pr.type === 'thorn') {
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = '#6f9a4a';
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-6, -4);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-6, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#cfe8a8';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(0, -1.6);
        ctx.lineTo(0, 1.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,170,80,0.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-4, -3);
        ctx.lineTo(-11, -6);
        ctx.moveTo(-4, 3);
        ctx.lineTo(-11, 6);
        ctx.stroke();
        ctx.restore();
      } else if (pr.type === 'note') {
        const glow = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, pr.r * 3);
        glow.addColorStop(0, 'rgba(245,235,255,0.95)');
        glow.addColorStop(0.4, 'rgba(174,145,255,0.55)');
        glow.addColorStop(1, 'rgba(110,80,220,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#efe8ff';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(205,185,255,0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 1.45, t * 4, t * 4 + Math.PI * 1.3);
        ctx.stroke();
      } else if (pr.type === 'wisp') {
        const glow = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, pr.r * 3.4);
        glow.addColorStop(0, 'rgba(240,230,255,0.9)');
        glow.addColorStop(0.35, 'rgba(155,130,225,0.55)');
        glow.addColorStop(1, 'rgba(100,70,190,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e9e2ff';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.type === 'spore' || pr.type === 'sporeCloud') {
        const radius = pr.type === 'sporeCloud' ? pr.r : pr.r * 3.4;
        const glow = ctx.createRadialGradient(pr.x, pr.y, 1, pr.x, pr.y, radius);
        if (pr.type === 'sporeCloud') {
          glow.addColorStop(0, `rgba(205,170,240,${0.18 + 0.05 * Math.sin(t * 3 + pr.x)})`);
          glow.addColorStop(0.6, 'rgba(150,100,200,0.16)');
          glow.addColorStop(1, 'rgba(100,60,150,0)');
        } else {
          glow.addColorStop(0, 'rgba(250,242,255,0.95)');
          glow.addColorStop(0.35, 'rgba(190,150,240,0.65)');
          glow.addColorStop(1, 'rgba(120,70,190,0)');
        }
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, radius, 0, Math.PI * 2);
        ctx.fill();
        if (pr.type === 'sporeCloud') {
          for (let i = 0; i < 5; i++) {
            const a = t * 0.6 + i * 1.7;
            const rr2 = 16 + i * 7;
            ctx.fillStyle = `rgba(210,180,245,${0.1 + 0.05 * Math.sin(t * 2 + i)})`;
            ctx.beginPath();
            ctx.arc(pr.x + Math.cos(a) * rr2, pr.y + Math.sin(a * 1.3) * rr2 * 0.6, 13 + i * 2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = '#efe2ff';
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.r * 0.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(205,175,250,0.5)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.r * 1.6, t * 5, t * 5 + Math.PI * 1.2);
          ctx.stroke();
        }
      } else if (pr.type === 'beam') {
        if (pr.warmup > 0) {
          const a = 1 - pr.warmup / 0.4;
          ctx.fillStyle = `rgba(150,120,240,${0.08 + a * 0.12})`;
          ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
          ctx.strokeStyle = `rgba(205,185,255,${0.25 + a * 0.5})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 7]);
          ctx.strokeRect(pr.x, pr.y, pr.w, pr.h);
          ctx.setLineDash([]);
        } else {
          const life = clamp(pr.life / 1.25, 0, 1);
          const grad = ctx.createLinearGradient(pr.x, pr.y, pr.x, pr.y + pr.h);
          grad.addColorStop(0, `rgba(190,170,255,${0.08 * life})`);
          grad.addColorStop(0.45, `rgba(160,130,255,${0.45 * life})`);
          grad.addColorStop(1, `rgba(245,235,255,${0.85 * life})`);
          ctx.fillStyle = grad;
          ctx.fillRect(pr.x + Math.sin(t * 22 + pr.x) * 3, pr.y, pr.w, pr.h);
          ctx.fillStyle = `rgba(250,245,255,${0.62 * life})`;
          ctx.fillRect(pr.x + pr.w / 2 - 5, pr.y, 10, pr.h);
        }
      } else if (pr.type === 'shockwave') {
        const y = pr.y;
        ctx.save();
        ctx.translate(pr.x + pr.w / 2, y + pr.h);
        const dir = pr.vx > 0 ? 1 : -1;
        ctx.scale(dir, 1);
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(10, -pr.h - 6);
        ctx.lineTo(24, -pr.h * 0.4);
        ctx.lineTo(18, 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(230,150,80,0.45)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,200,130,0.7)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (pr.type === 'pillar') {
        if (pr.warmup > 0) {
          const a = 1 - pr.warmup / 0.5;
          ctx.fillStyle = `rgba(220,80,40,${0.12 + a * 0.18})`;
          ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
          ctx.strokeStyle = `rgba(255,120,60,${0.3 + a * 0.5})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(pr.x, pr.y, pr.w, pr.h);
        } else {
          const life = clamp(pr.life / 1.0, 0, 1);
          const grad = ctx.createLinearGradient(pr.x, pr.y, pr.x, pr.y + pr.h);
          grad.addColorStop(0, `rgba(255,180,80,${0.15 * life})`);
          grad.addColorStop(0.5, `rgba(255,120,50,${0.55 * life})`);
          grad.addColorStop(1, `rgba(255,220,140,${0.8 * life})`);
          ctx.fillStyle = grad;
          ctx.fillRect(pr.x + Math.sin(t * 18 + pr.x) * 3, pr.y, pr.w, pr.h);
          ctx.fillStyle = `rgba(255,240,200,${0.5 * life})`;
          ctx.fillRect(pr.x + pr.w / 2 - 4, pr.y, 8, pr.h);
        }
      }
    }
  }

  // Accessibility overlay: hostile projectiles read as blue and the player's
  // as yellow in colourblind mode; high-contrast mode adds a strong ring.
  drawProjectileMarkers(ctx, game) {
    for (const pr of game.projectiles) {
      const hostile = pr.owner === 'boss' || pr.owner === 'enemy';
      const color = this.options.colorblind
        ? hostile
          ? '#4da3ff'
          : '#ffe066'
        : hostile
          ? '#ffb27a'
          : '#9fe8ff';
      const radius = Math.max(7, (pr.r || 6) + 4);
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = color;
      ctx.lineWidth = this.options.highContrast ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ── actors ───────────────────────────────────────────────────────────────
  /** Hair is split into a back layer (behind the face) and a front cap. */
  drawHair(ctx, layer, { def, color, bob }) {
    const style = def?.style || 'none';
    if (style === 'none' || !color) return;
    ctx.save();
    ctx.fillStyle = color;
    if (layer === 'back') {
      if (style === 'long') {
        ctx.beginPath();
        ctx.moveTo(-10, -56 + bob);
        ctx.quadraticCurveTo(-15, -44 + bob, -12, -26 + bob);
        ctx.lineTo(-4, -30 + bob);
        ctx.lineTo(-2, -56 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(10, -56 + bob);
        ctx.quadraticCurveTo(15, -44 + bob, 12, -26 + bob);
        ctx.lineTo(4, -30 + bob);
        ctx.lineTo(2, -56 + bob);
        ctx.closePath();
        ctx.fill();
      } else if (style === 'braid') {
        ctx.beginPath();
        ctx.moveTo(-8, -52 + bob);
        ctx.quadraticCurveTo(-16, -44 + bob, -14, -30 + bob);
        ctx.lineTo(-8, -30 + bob);
        ctx.quadraticCurveTo(-9, -42 + bob, -5, -50 + bob);
        ctx.closePath();
        ctx.fill();
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.ellipse(-13 + i * 0.4, -28 + i * 4 + bob, 3, 2.6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (style === 'wild') {
        ctx.beginPath();
        ctx.moveTo(-11, -52 + bob);
        ctx.lineTo(-17, -58 + bob);
        ctx.lineTo(-13, -62 + bob);
        ctx.lineTo(-9, -56 + bob);
        ctx.lineTo(-4, -65 + bob);
        ctx.lineTo(0, -57 + bob);
        ctx.lineTo(5, -66 + bob);
        ctx.lineTo(8, -56 + bob);
        ctx.lineTo(13, -62 + bob);
        ctx.lineTo(16, -57 + bob);
        ctx.lineTo(11, -51 + bob);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    if (style === 'short' || style === 'long' || style === 'braid' || style === 'wild') {
      ctx.beginPath();
      ctx.moveTo(-10, -50 + bob);
      ctx.quadraticCurveTo(-11, -61 + bob, 0, -62 + bob);
      ctx.quadraticCurveTo(11, -61 + bob, 10, -50 + bob);
      ctx.quadraticCurveTo(6, -56 + bob, 0, -56 + bob);
      ctx.quadraticCurveTo(-6, -56 + bob, -10, -50 + bob);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'mohawk') {
      ctx.beginPath();
      ctx.moveTo(-3, -60 + bob);
      ctx.lineTo(-8, -72 + bob);
      ctx.lineTo(-1, -66 + bob);
      ctx.lineTo(1, -76 + bob);
      ctx.lineTo(4, -66 + bob);
      ctx.lineTo(9, -72 + bob);
      ctx.lineTo(3, -60 + bob);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /** Scar, war paint, oath tattoo or ash smudge on the chosen face. */
  drawFaceMark(ctx, mark, { outfit, faceX, faceW, faceTop, faceH }) {
    if (!mark || mark === 'none') return;
    ctx.save();
    if (mark === 'scar') {
      ctx.strokeStyle = 'rgba(126,62,52,0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(faceX + faceW * 0.3, faceTop + faceH * 0.18);
      ctx.lineTo(faceX + faceW * 0.72, faceTop + faceH * 0.78);
      ctx.stroke();
    } else if (mark === 'paint') {
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = outfit;
      ctx.fillRect(faceX + 1, faceTop + faceH * 0.55, faceW - 2, 2.4);
      ctx.globalAlpha = 1;
    } else if (mark === 'tattoo') {
      ctx.strokeStyle = '#d8c8a0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(faceX + faceW * 0.6, faceTop + faceH * 0.62);
      ctx.lineTo(faceX + faceW * 0.68, faceTop + faceH * 0.72);
      ctx.lineTo(faceX + faceW * 0.58, faceTop + faceH * 0.76);
      ctx.stroke();
    } else if (mark === 'ash') {
      ctx.fillStyle = 'rgba(205,196,186,0.5)';
      ctx.beginPath();
      ctx.ellipse(faceX + faceW * 0.5, faceTop + faceH * 0.16, faceW * 0.32, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawAlly(ctx, ally, t) {
    if (!ally) return;
    const cx = ally.x + ally.w / 2;
    const baseY = ally.y + ally.h;
    const color = ally.color || '#8ec5fc';
    const look = ally.appearance || DEFAULT_APPEARANCE;
    const race = RACES[look.race] || RACES.human;
    const skin = look.skin || race.skin;
    const outfit = look.outfit || '#6d2323';
    const armor = look.armor || 'medieval';
    const bodyDef = BODIES[look.body] || BODIES.athletic;
    const faceDef = FACES[look.face] || FACES.oval;
    const hairDef = HAIRS[look.hair] || HAIRS.short;
    const hairColor = look.hairColor || '#2b2118';
    const eyeColor = look.eyes || race.eye || '#ffb060';
    const facing = ally.facing || 1;
    ctx.save();
    ctx.globalAlpha = ally.downed ? 0.4 : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 2, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // The ally is drawn from the same appearance data as the player, so a
    // teammate's face, build and hair are recognisable in the room.
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(facing, 1);
    const legW = 6 * bodyDef.limb;
    const legGap = 3 * bodyDef.limb;
    ctx.fillStyle = armor === 'modern' ? '#2b3038' : armor === 'tribal' ? '#5a422c' : '#2c3138';
    rr(ctx, -legGap - legW, -18, legW, 18, 3);
    ctx.fill();
    rr(ctx, legGap, -18, legW, 18, 3);
    ctx.fill();
    ctx.fillStyle = armor === 'royal' ? '#6b5322' : '#1b1e22';
    rr(ctx, -legGap - legW - 1, -4, legW + 2, 4, 2);
    ctx.fill();
    rr(ctx, legGap - 1, -4, legW + 2, 4, 2);
    ctx.fill();

    const torsoW = 22 * bodyDef.torso;
    const bodyFill = ctx.createLinearGradient(-torsoW / 2, -40, torsoW / 2, -16);
    bodyFill.addColorStop(0, this.shade(outfit, 0.22));
    bodyFill.addColorStop(1, this.shade(outfit, -0.35));
    ctx.fillStyle = bodyFill;
    rr(ctx, -torsoW / 2, -40, torsoW, 24, 5);
    ctx.fill();
    const shoulderX = 11 * bodyDef.shoulder;
    ctx.fillStyle = armor === 'royal' ? '#c9a25c' : armor === 'modern' ? '#46505a' : armor === 'ashen' ? '#4a423a' : armor === 'tribal' ? '#8a6238' : '#98a6b2';
    ctx.beginPath();
    ctx.ellipse(-shoulderX, -38, 6, 4.4, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(shoulderX, -38, 6, 4.4, 0.25, 0, Math.PI * 2);
    ctx.fill();

    this.drawHair(ctx, 'back', { def: hairDef, color: hairColor, bob: 0 });
    const faceW = 17 * faceDef.width;
    const faceH = 16 * faceDef.height;
    const faceTop = -55 - (faceH - 16) * 0.45;
    if (race.id === 'elf') {
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-8, faceTop + 6);
      ctx.lineTo(-17, faceTop + 1);
      ctx.lineTo(-8, faceTop + 12);
      ctx.moveTo(8, faceTop + 6);
      ctx.lineTo(17, faceTop + 1);
      ctx.lineTo(8, faceTop + 12);
      ctx.fill();
    } else if (race.id === 'goblin' || race.id === 'orc') {
      ctx.fillStyle = skin;
      const reach = race.id === 'goblin' ? 20 : 14;
      ctx.beginPath();
      ctx.moveTo(-8, faceTop + 7);
      ctx.lineTo(-reach, faceTop - 3);
      ctx.lineTo(-8, faceTop + 12);
      ctx.moveTo(8, faceTop + 7);
      ctx.lineTo(reach, faceTop - 3);
      ctx.lineTo(8, faceTop + 12);
      ctx.fill();
    }
    ctx.fillStyle = skin;
    rr(ctx, -faceW / 2, faceTop, faceW, faceH, 6 * faceDef.jaw);
    ctx.fill();
    const eyeY = faceTop + faceH * 0.45;
    ctx.fillStyle = eyeColor;
    ctx.fillRect(1, eyeY, 4.2, 2);
    ctx.fillStyle = 'rgba(20,16,14,0.55)';
    ctx.fillRect(-5.6, eyeY, 4.2, 1.3);
    this.drawHair(ctx, 'front', { def: hairDef, color: hairColor, bob: 0 });
    if (look.mark && look.mark !== 'none') {
      this.drawFaceMark(ctx, look.mark, { outfit, faceX: -faceW / 2, faceW, faceTop, faceH });
    }
    // weapon arm keeps the party accent colour readable at a glance
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(9, -32);
    ctx.lineTo(24, -44);
    ctx.stroke();
    ctx.restore();
    if (ally.downed) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(20,10,14,0.8)';
      ctx.fillRect(cx - 30, baseY - 68, 60, 6);
      ctx.fillStyle = '#b07be8';
      ctx.fillRect(cx - 30, baseY - 68, 60 * Math.min(1, (ally.reviveProgress || 0) / 2.2), 6);
    }
    ctx.globalAlpha = 1;
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = ally.downed ? '#c98a8a' : color;
    ctx.fillText((ally.name || 'ALLY').toUpperCase(), cx, baseY - 58);
    ctx.restore();
  }

  drawPlayer(ctx, game, t) {
    const p = game.player;
    if (game.state === 'dead' && game.deathTimer > 1.4) return;
    const cx = p.x + p.w / 2;
    const baseY = p.y + p.h;
    const flip = p.facing < 0 ? -1 : 1;

    if (game.activeSkin?.aura) {
      const aura = ctx.createRadialGradient(cx, baseY - 26, 4, cx, baseY - 26, 56);
      aura.addColorStop(0, this.alpha(game.activeSkin.aura, 0.3));
      aura.addColorStop(0.55, this.alpha(game.activeSkin.aura, 0.12));
      aura.addColorStop(1, this.alpha(game.activeSkin.aura, 0));
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, baseY - 26, 56, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = t * 1.4 + (Math.PI * 2 * i) / 5;
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 3 + i);
        ctx.fillStyle = game.activeSkin.aura;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 28, baseY - 30 + Math.sin(a) * 20, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // shadow
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 2, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(cx, baseY);
    const look = p.appearance || DEFAULT_APPEARANCE;
    const race = RACES[look.race] || RACES.human;
    const skin = look.skin || race.skin;
    const eye = race.eye || '#ffb060';
    const armor = look.armor || 'medieval';
    const outfit = look.outfit || '#6d2323';
    const faceDef = FACES[look.face] || FACES.oval;
    const bodyDef = BODIES[look.body] || BODIES.athletic;
    const hairDef = HAIRS[look.hair] || HAIRS.short;
    const hairColor = look.hairColor || '#2b2118';
    const eyeColor = look.eyes || eye;
    const mark = look.mark || 'none';
    const build = p.build || 1;
    ctx.scale(flip * build, build);
    if (p.invuln > 0 && p.dashTimer <= 0 && Math.floor(t * 30) % 2 === 0) ctx.globalAlpha = 0.55;

    const run = Math.abs(p.vx) > 20 && p.onGround;
    const bob = run ? Math.sin(t * 16) * 1.5 : Math.sin(t * 2.4) * 1;
    const legSwing = run ? Math.sin(t * 16) * 5 : 0;

    // cape / back cloth
    ctx.beginPath();
    ctx.moveTo(2, -40);
    ctx.quadraticCurveTo(-14 - p.vx * 0.03, -26, -16 - p.vx * 0.035, -5 + bob);
    ctx.quadraticCurveTo(-4, -12, 4, -18);
    ctx.closePath();
    const capeG = ctx.createLinearGradient(-16, -40, 4, -8);
    capeG.addColorStop(0, armor === 'royal' ? '#c9a25c' : outfit);
    capeG.addColorStop(1, armor === 'ashen' ? '#211d1a' : this.shade(outfit, -0.45));
    ctx.fillStyle = capeG;
    ctx.fill();

    // legs — width follows the body build so slim and heavy read differently
    const legColor = armor === 'modern' ? '#2b3038' : armor === 'tribal' ? '#5a422c' : '#2c3138';
    const legGap = 3 * bodyDef.limb;
    const legW = 6 * bodyDef.limb;
    ctx.fillStyle = legColor;
    rr(ctx, -legGap - legW + legSwing, -18, legW, 18, 3);
    ctx.fill();
    rr(ctx, legGap - legSwing, -18, legW, 18, 3);
    ctx.fill();
    ctx.fillStyle = armor === 'royal' ? '#6b5322' : '#1b1e22';
    rr(ctx, -legGap - legW - 1 + legSwing, -4, legW + 2, 4, 2);
    ctx.fill();
    rr(ctx, legGap - 1 - legSwing, -4, legW + 2, 4, 2);
    ctx.fill();

    // body per outfit style
    const body = ctx.createLinearGradient(-12, -42, 12, -16);
    if (armor === 'medieval') {
      body.addColorStop(0, '#aebcc7');
      body.addColorStop(0.55, '#717f8b');
      body.addColorStop(1, '#3d474f');
    } else if (armor === 'modern') {
      body.addColorStop(0, '#59636e');
      body.addColorStop(0.55, '#333b44');
      body.addColorStop(1, '#1b2025');
    } else if (armor === 'tribal') {
      body.addColorStop(0, '#b98a58');
      body.addColorStop(0.55, '#7c5836');
      body.addColorStop(1, '#4a3220');
    } else if (armor === 'royal') {
      body.addColorStop(0, '#f0d69a');
      body.addColorStop(0.55, '#b8913f');
      body.addColorStop(1, '#6b4f1c');
    } else {
      body.addColorStop(0, '#7b6f63');
      body.addColorStop(0.55, '#4b423a');
      body.addColorStop(1, '#26201c');
    }
    ctx.fillStyle = body;
    const torsoW = 24 * bodyDef.torso;
    rr(ctx, -torsoW / 2, -40 + bob, torsoW, 24, 5);
    ctx.fill();

    // chest detail — drawn in a horizontally scaled space so every armour style
    // keeps its embroidery while the torso widens or narrows.
    ctx.save();
    ctx.scale(bodyDef.torso, 1);
    if (armor === 'medieval') {
      ctx.fillStyle = outfit;
      ctx.beginPath();
      ctx.moveTo(-7, -36 + bob);
      ctx.lineTo(7, -36 + bob);
      ctx.lineTo(5, -18);
      ctx.lineTo(0, -14);
      ctx.lineTo(-5, -18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(220,190,140,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -35 + bob);
      ctx.lineTo(0, -17);
      ctx.stroke();
    } else if (armor === 'modern') {
      ctx.fillStyle = outfit;
      rr(ctx, -9, -35 + bob, 18, 5, 2);
      ctx.fill();
      rr(ctx, -3, -33 + bob, 6, 15, 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(180,200,215,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-8, -40 + bob);
      ctx.lineTo(-4, -17);
      ctx.moveTo(7, -40 + bob);
      ctx.lineTo(5, -18);
      ctx.stroke();
    } else if (armor === 'tribal') {
      ctx.strokeStyle = this.alpha(outfit, 0.9);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, -36 + bob);
      ctx.lineTo(8, -30 + bob);
      ctx.moveTo(-8, -26 + bob);
      ctx.lineTo(7, -20);
      ctx.stroke();
      ctx.fillStyle = '#d8c8a0';
      ctx.beginPath();
      ctx.arc(0, -25 + bob, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (armor === 'royal') {
      ctx.strokeStyle = outfit;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, -36 + bob);
      ctx.quadraticCurveTo(0, -30 + bob, 9, -36 + bob);
      ctx.stroke();
      ctx.fillStyle = '#f5e3b0';
      rr(ctx, -3, -38 + bob, 6, 10, 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(255,140,70,${0.35 + 0.25 * Math.sin(t * 5)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-7, -37 + bob);
      ctx.lineTo(-2, -27 + bob);
      ctx.lineTo(-6, -18);
      ctx.moveTo(6, -37 + bob);
      ctx.lineTo(2, -26 + bob);
      ctx.lineTo(7, -19);
      ctx.stroke();
    }

    ctx.restore();

    // pauldrons sit on the shoulder line, which the body build moves outwards
    const pauldron = armor === 'royal' ? '#d6b268' : armor === 'tribal' ? '#8a6238' : armor === 'modern' ? '#46505a' : armor === 'ashen' ? '#574d44' : '#8b99a5';
    const shoulderX = 12 * bodyDef.shoulder;
    ctx.fillStyle = pauldron;
    ctx.beginPath();
    ctx.ellipse(-shoulderX, -38 + bob, 7 * bodyDef.shoulder, 5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(shoulderX, -38 + bob, 7 * bodyDef.shoulder, 5, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // head and racial features
    if (race.id === 'elf') {
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-8, -49 + bob);
      ctx.lineTo(-19, -54 + bob);
      ctx.lineTo(-8, -43 + bob);
      ctx.moveTo(8, -49 + bob);
      ctx.lineTo(19, -54 + bob);
      ctx.lineTo(8, -43 + bob);
      ctx.fill();
    } else if (race.id === 'goblin') {
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-8, -48 + bob);
      ctx.lineTo(-25, -58 + bob);
      ctx.lineTo(-9, -40 + bob);
      ctx.moveTo(8, -48 + bob);
      ctx.lineTo(25, -58 + bob);
      ctx.lineTo(9, -40 + bob);
      ctx.fill();
    } else if (race.id === 'orc') {
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(-8, -48 + bob);
      ctx.lineTo(-17, -51 + bob);
      ctx.lineTo(-8, -42 + bob);
      ctx.moveTo(8, -48 + bob);
      ctx.lineTo(17, -51 + bob);
      ctx.lineTo(8, -42 + bob);
      ctx.fill();
    }

    // hair silhouette behind the head, then the face itself
    this.drawHair(ctx, 'back', { def: hairDef, color: hairColor, bob });
    const faceW = 18 * faceDef.width;
    const faceH = 17 * faceDef.height;
    const faceX = -faceW / 2;
    const faceTop = -55 + bob - (faceH - 17) * 0.45;
    ctx.fillStyle = skin;
    rr(ctx, faceX, faceTop, faceW, faceH, 7 * faceDef.jaw);
    ctx.fill();
    // jaw shadow hints at the chosen chin without changing the hitbox
    ctx.fillStyle = 'rgba(0,0,0,0.13)';
    rr(ctx, faceX + faceW * 0.18, faceTop + faceH * 0.66, faceW * 0.64, faceH * 0.28, 4 * faceDef.jaw);
    ctx.fill();
    // eyes use the chosen iris colour, falling back to the racial eye
    const eyeY = faceTop + faceH * 0.45;
    ctx.fillStyle = eyeColor;
    ctx.fillRect(1, eyeY, 4.6, 2);
    ctx.fillStyle = 'rgba(20,16,14,0.55)';
    ctx.fillRect(-6.4, eyeY, 4.6, 1.4);
    // fringe / cap, drawn before headgear so helmets hide it naturally
    this.drawHair(ctx, 'front', { def: hairDef, color: hairColor, bob });
    this.drawFaceMark(ctx, mark, { outfit, faceX, faceW, faceTop, faceH });

    // tusks / horns / headgear
    if (race.id === 'orc') {
      ctx.fillStyle = '#e8dcc0';
      ctx.beginPath();
      ctx.moveTo(-6, -41 + bob);
      ctx.lineTo(-4, -35 + bob);
      ctx.lineTo(-2, -41 + bob);
      ctx.moveTo(6, -41 + bob);
      ctx.lineTo(4, -35 + bob);
      ctx.lineTo(2, -41 + bob);
      ctx.fill();
    }
    if (race.id === 'devil') {
      ctx.fillStyle = '#3b1a16';
      ctx.beginPath();
      ctx.moveTo(-7, -55 + bob);
      ctx.quadraticCurveTo(-16, -68 + bob, -20, -57 + bob);
      ctx.quadraticCurveTo(-11, -60 + bob, -5, -53 + bob);
      ctx.moveTo(7, -55 + bob);
      ctx.quadraticCurveTo(16, -68 + bob, 20, -57 + bob);
      ctx.quadraticCurveTo(11, -60 + bob, 5, -53 + bob);
      ctx.fill();
    }

    if (armor === 'medieval') {
      ctx.fillStyle = '#9dabb6';
      ctx.beginPath();
      ctx.moveTo(-10, -53 + bob);
      ctx.quadraticCurveTo(0, -63 + bob, 10, -53 + bob);
      ctx.lineTo(10, -49 + bob);
      ctx.lineTo(-10, -49 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6d7a85';
      ctx.fillRect(-1.5, -55 + bob, 3, 8);
    } else if (armor === 'royal') {
      ctx.fillStyle = '#e3c27a';
      ctx.beginPath();
      ctx.moveTo(-9, -54 + bob);
      ctx.lineTo(-9, -63 + bob);
      ctx.lineTo(-3, -58 + bob);
      ctx.lineTo(0, -66 + bob);
      ctx.lineTo(3, -58 + bob);
      ctx.lineTo(9, -63 + bob);
      ctx.lineTo(9, -54 + bob);
      ctx.closePath();
      ctx.fill();
    } else if (armor === 'tribal') {
      ctx.fillStyle = outfit;
      ctx.fillRect(-9, -55 + bob, 18, 3);
      ctx.strokeStyle = '#d8c8a0';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(8, -55 + bob);
      ctx.quadraticCurveTo(14, -66 + bob, 20, -62 + bob);
      ctx.stroke();
    } else if (armor === 'modern') {
      ctx.fillStyle = '#22282e';
      rr(ctx, -10, -55 + bob, 20, 6, 2);
      ctx.fill();
      ctx.fillStyle = this.alpha(eye, 0.8);
      ctx.fillRect(-6, -53 + bob, 12, 1.6);
    } else {
      // ashen hood
      ctx.fillStyle = '#3a332d';
      ctx.beginPath();
      ctx.moveTo(-11, -43 + bob);
      ctx.quadraticCurveTo(-13, -62 + bob, 0, -65 + bob);
      ctx.quadraticCurveTo(13, -62 + bob, 11, -43 + bob);
      ctx.lineTo(7, -50 + bob);
      ctx.lineTo(-7, -50 + bob);
      ctx.closePath();
      ctx.fill();
    }

    if (armor === 'medieval') {
      // plume
      ctx.beginPath();
      ctx.moveTo(-2, -55 + bob);
      ctx.quadraticCurveTo(-4, -66, -14, -63);
      ctx.quadraticCurveTo(-6, -60, -3, -54);
      ctx.fillStyle = outfit;
      ctx.fill();
    }

    // shield arm
    ctx.fillStyle = '#5c4a32';
    ctx.beginPath();
    ctx.ellipse(-13, -27, 7, 10, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a98b52';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // weapon + swing arc
    const atk = p.attack;
    const weapon = p.weapon || 'sword';
    const def = atk ? atk.def || ATTACKS[atk.combo] || ATTACKS[0] : ATTACKS[0];
    let angle = -0.15 + Math.sin(t * 2.2) * 0.03;
    let weaponLen = weapon === 'pike' ? 104 : weapon === 'bow' ? 30 : 46;
    if (atk) {
      if (weapon === 'pike') weaponLen = 112;
      else if (def.name === 'sweep' || atk.weapon === 'ability') weaponLen = 78;
      else if (weapon === 'sword') weaponLen = atk.combo === 2 ? 56 : 46;
      const total = def.windup + def.active + def.recover;
      if (atk.t < def.windup) {
        angle = lerp(-0.2, -2.1, atk.t / def.windup);
      } else if (atk.t < def.windup + def.active) {
        const a = (atk.t - def.windup) / def.active;
        angle = lerp(-2.1, 1.25, a * (0.55 + a * 0.45));
      } else {
        const a = (atk.t - def.windup - def.active) / Math.max(0.001, def.recover);
        angle = lerp(1.25, -0.15, a);
      }
      if (
        weapon !== 'bow' &&
        atk.t >= def.windup &&
        atk.t < def.windup + def.active + 0.08
      ) {
        ctx.save();
        const isSweep = def.name === 'sweep' || atk.weapon === 'ability';
        const arcRadius = isSweep ? weaponLen + 55 : weaponLen + 26;
        const arc = ctx.createRadialGradient(6, -26, 12, 6, -26, arcRadius);
        arc.addColorStop(0, 'rgba(255,230,180,0)');
        arc.addColorStop(
          0.7,
          isSweep
            ? 'rgba(255,215,0,0.65)'
            : def.name === 'heavy' || def.name === 'pierce'
            ? 'rgba(255,150,70,0.38)'
            : 'rgba(230,220,200,0.28)',
        );
        arc.addColorStop(1, isSweep ? 'rgba(255,140,0,0.08)' : 'rgba(255,220,160,0)');
        ctx.fillStyle = arc;
        ctx.beginPath();
        ctx.arc(6, -26, arcRadius, isSweep ? -2.6 : -2.2, angle + (isSweep ? 0.45 : 0.3));
        ctx.lineTo(6, -26);
        ctx.closePath();
        ctx.fill();
        if (isSweep) {
          ctx.strokeStyle = '#fff4ba';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(6, -26, arcRadius - 4, -2.5, angle + 0.4);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    if (weapon === 'bow') {
      ctx.save();
      ctx.translate(9, -28 + bob);
      ctx.rotate(atk ? angle * 0.18 - 0.1 : angle);
      ctx.strokeStyle = '#9b7640';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 25, -1.15, 1.15);
      ctx.stroke();
      ctx.strokeStyle = '#d9c9a2';
      ctx.lineWidth = 1;
      const draw = atk && atk.t < def.windup ? 5 + (atk.t / def.windup) * 8 : 4;
      ctx.beginPath();
      ctx.moveTo(11, -23);
      ctx.lineTo(11 - draw, 0);
      ctx.lineTo(11, 23);
      ctx.stroke();
      if (atk && !atk.shot) {
        ctx.strokeStyle = '#e8dcc0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(11 - draw, 0);
        ctx.lineTo(38, 0);
        ctx.stroke();
        ctx.fillStyle = '#e8dcc0';
        ctx.beginPath();
        ctx.moveTo(44, 0);
        ctx.lineTo(36, -3.5);
        ctx.lineTo(36, 3.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(9, -28 + bob);
      ctx.rotate(angle);
      if (weapon === 'pike') {
        ctx.fillStyle = '#5a432a';
        ctx.fillRect(-12, -2.5, weaponLen - 14, 5);
        ctx.fillStyle = '#b78b3e';
        ctx.fillRect(weaponLen - 26, -5, 4, 10);
        const blade = ctx.createLinearGradient(weaponLen - 20, 0, weaponLen + 20, 0);
        blade.addColorStop(0, '#cfd8df');
        blade.addColorStop(0.7, '#f2f6f8');
        blade.addColorStop(1, '#ffffff');
        ctx.fillStyle = blade;
        ctx.beginPath();
        ctx.moveTo(weaponLen - 22, -4);
        ctx.lineTo(weaponLen + 16, -1.5);
        ctx.lineTo(weaponLen + 26, 0);
        ctx.lineTo(weaponLen + 16, 1.5);
        ctx.lineTo(weaponLen - 22, 4);
        ctx.closePath();
        ctx.fill();
      } else {
        // blade
        const blade = ctx.createLinearGradient(0, 0, weaponLen, 0);
        blade.addColorStop(0, '#8e9aa4');
        blade.addColorStop(0.6, '#e6edf2');
        blade.addColorStop(1, '#ffffff');
        ctx.fillStyle = blade;
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.lineTo(weaponLen - 8, -3);
        ctx.lineTo(weaponLen, 0);
        ctx.lineTo(weaponLen - 8, 3);
        ctx.lineTo(0, 3);
        ctx.closePath();
        ctx.fill();
        // guard + hilt
        ctx.fillStyle = '#b78b3e';
        ctx.fillRect(-2, -7, 4, 14);
        ctx.fillStyle = '#4b3427';
        ctx.fillRect(-10, -2.5, 9, 5);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  drawScaryAura(ctx, enemy, t) {
    const kind = enemy.scaryKind;
    if (!kind) return;
    ctx.save();
    if (kind === 'mirror_double') {
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = '#d7e6ef';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i += 1) {
        const a = t * 0.8 + i * 1.6;
        ctx.beginPath();
        ctx.moveTo(-30, -54 + i * 12);
        ctx.lineTo(28, -54 + i * 12);
        ctx.stroke();
        ctx.fillStyle = '#bfd8e6';
        ctx.fillRect(-18 - Math.cos(a) * 14, -62 + Math.sin(a) * 10, 3, 3);
      }
    } else if (kind === 'lantern_eater') {
      ctx.globalAlpha = 0.18 + Math.abs(Math.sin(t * 2)) * 0.08;
      ctx.fillStyle = '#ffca74';
      ctx.beginPath();
      ctx.arc(0, -26, 24 + Math.sin(t * 2.4) * 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'drowned_bell') {
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#8bb7bc';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const r = 18 + ((t * 24 + i * 18) % 52);
        ctx.beginPath();
        ctx.arc(0, -24, r, Math.PI * 0.92, Math.PI * 2.08);
        ctx.stroke();
      }
    } else if (kind === 'weeping_mother') {
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = '#b8c7d9';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(-8 + i * 9, -38 + Math.sin(t * 2 + i) * 18, 2, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawEnemies(ctx, game, t) {
    for (const e of game.enemies) {
      if (e.expansion) {
        this.drawExpansionEnemy(ctx, game, e, t);
        continue;
      }
      if (e.burrowed) {
        // Burrowed stalkers only show a trembling mound.
        const bx = e.x + e.w / 2;
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = '#2b1738';
        ctx.beginPath();
        ctx.ellipse(bx, FLOOR_Y - 2, 24, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(190,145,235,0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, FLOOR_Y - 3, 15 + Math.sin(t * 8) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      const cx = e.x + e.w / 2;
      const feet = e.y + e.h;
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(cx, feet + 2, e.w * 0.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, feet);
      ctx.scale(e.facing, 1);
      if (e.hitFlash > 0) {
        ctx.globalCompositeOperation = 'source-over';
      }
      const flash = e.hitFlash > 0;
      if (e.scaryKind) this.drawScaryAura(ctx, e, t);
      if (Number.isFinite(e.ghostAlpha)) ctx.globalAlpha *= Math.max(0.04, e.ghostAlpha);

      if (e.type === 'crawler') {
        const wob = Math.sin(t * 12 + e.x) * 2;
        // legs
        ctx.strokeStyle = '#3a2c24';
        ctx.lineWidth = 3;
        for (let i = -2; i <= 2; i++) {
          const lx = i * 9;
          const swing = Math.sin(t * 14 + i * 1.7 + e.x) * 4;
          ctx.beginPath();
          ctx.moveTo(lx, -18);
          ctx.lineTo(lx + swing, -10);
          ctx.lineTo(lx + swing * 1.6, 0);
          ctx.stroke();
        }
        // body
        ctx.fillStyle = flash ? '#ffd9a8' : '#4a352a';
        ctx.beginPath();
        ctx.ellipse(0, -20 + wob, 22, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = flash ? '#fff' : '#33241d';
        ctx.beginPath();
        ctx.ellipse(4, -22 + wob, 12, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        // ember cracks
        ctx.strokeStyle = 'rgba(230,120,50,0.75)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-14, -24);
        ctx.lineTo(-6, -19);
        ctx.lineTo(-10, -14);
        ctx.moveTo(10, -26);
        ctx.lineTo(6, -18);
        ctx.stroke();
        // eyes
        ctx.fillStyle = '#ffb060';
        ctx.beginPath();
        ctx.arc(13, -24 + wob, 2.4, 0, Math.PI * 2);
        ctx.arc(6, -25 + wob, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'wraith') {
        const drift = Math.sin(t * 2.2 + e.x * 0.02) * 5;
        const cast = e.state === 'castWind' || e.state === 'cast';
        ctx.globalAlpha = 0.82;
        // tattered lower body
        ctx.beginPath();
        ctx.moveTo(-20, -46 + drift);
        ctx.quadraticCurveTo(-29, -18, -15, -1 + drift);
        ctx.quadraticCurveTo(-4, -12, 0, -4 + drift);
        ctx.quadraticCurveTo(6, -16, 18, -2 + drift);
        ctx.quadraticCurveTo(28, -24, 19, -46 + drift);
        ctx.closePath();
        const robe = ctx.createLinearGradient(0, -62, 0, -2);
        robe.addColorStop(0, flash ? '#e8e0ff' : '#8f88a8');
        robe.addColorStop(0.55, flash ? '#c9b8ff' : '#4e4762');
        robe.addColorStop(1, 'rgba(20,17,30,0.15)');
        ctx.fillStyle = robe;
        ctx.fill();
        ctx.strokeStyle = 'rgba(180,165,230,0.35)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // tattered hood
        ctx.beginPath();
        ctx.moveTo(-14, -48 + drift);
        ctx.quadraticCurveTo(-17, -70 + drift, 0, -73 + drift);
        ctx.quadraticCurveTo(17, -70 + drift, 14, -48 + drift);
        ctx.closePath();
        ctx.fillStyle = flash ? '#fff' : '#3d384d';
        ctx.fill();
        // mask
        ctx.fillStyle = '#d8cfbc';
        ctx.beginPath();
        ctx.ellipse(0, -57 + drift, 8, 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#241f2e';
        ctx.beginPath();
        ctx.ellipse(-3, -58 + drift, 1.8, 3.4, 0, 0, Math.PI * 2);
        ctx.ellipse(3, -58 + drift, 1.8, 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
        // wisp in hand
        if (cast) {
          const pulse = 0.6 + Math.sin(t * 16) * 0.3;
          ctx.fillStyle = `rgba(205,185,255,${pulse})`;
          ctx.beginPath();
          ctx.arc(20, -34 + drift, 6 + pulse * 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (e.type === 'brute') {
        const wind = e.state === 'slamWind';
        const slam = e.state === 'slam';
        const stomp = slam ? 1 : Math.sin(t * 3 + e.x) * 0.5;
        // massive legs
        ctx.fillStyle = '#30251c';
        ctx.fillRect(-24, -26, 17, 26);
        ctx.fillRect(7, -26, 17, 26);
        ctx.fillStyle = '#17110d';
        ctx.fillRect(-28, -5, 23, 5);
        ctx.fillRect(5, -5, 24, 5);
        // body
        const body = ctx.createLinearGradient(-30, -70, 30, -25);
        body.addColorStop(0, flash ? '#fff4d8' : '#a86a3d');
        body.addColorStop(0.6, flash ? '#ffd9a0' : '#67351e');
        body.addColorStop(1, '#2a150d');
        ctx.fillStyle = body;
        rr(ctx, -31, -69, 62, 45, 10);
        ctx.fill();
        ctx.strokeStyle = '#b98b4e';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // arms
        ctx.fillStyle = flash ? '#fff0c8' : '#5a2e1a';
        rr(ctx, -44, -65 - stomp * 4, 17, 36, 7);
        ctx.fill();
        rr(ctx, 27, -65 + stomp * 4, 17, 36, 7);
        ctx.fill();
        // ember seams
        ctx.strokeStyle = `rgba(255,130,50,${0.55 + 0.25 * Math.sin(t * 7)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, -62);
        ctx.lineTo(-4, -48);
        ctx.lineTo(-13, -34);
        ctx.moveTo(13, -61);
        ctx.lineTo(5, -45);
        ctx.lineTo(15, -31);
        ctx.stroke();
        // head
        ctx.fillStyle = flash ? '#fff' : '#4a2b19';
        rr(ctx, -17, -91, 34, 26, 8);
        ctx.fill();
        ctx.fillStyle = wind ? '#ffcf6a' : '#ff8038';
        ctx.fillRect(-10, -82, 8, 4);
        ctx.fillRect(4, -82, 8, 4);
        // horns
        ctx.fillStyle = '#c2a170';
        ctx.beginPath();
        ctx.moveTo(-14, -89);
        ctx.lineTo(-27, -101);
        ctx.lineTo(-9, -94);
        ctx.moveTo(14, -89);
        ctx.lineTo(27, -101);
        ctx.lineTo(9, -94);
        ctx.fill();
      } else if (e.type === 'sporeling') {
        const hop = e.onGround ? 0 : clamp(-e.vy / 500, -1, 1);
        const squash = e.onGround ? 1 + Math.sin(t * 8 + e.x) * 0.06 : 1;
        // root legs
        ctx.strokeStyle = flash ? '#fff0ff' : '#432a58';
        ctx.lineWidth = 3;
        for (const side of [-1, 1]) {
          const swing = e.onGround ? Math.sin(t * 12 + e.x + side) * 3 : side * 4;
          ctx.beginPath();
          ctx.moveTo(side * 5, -12);
          ctx.quadraticCurveTo(side * 9 + swing, -5, side * 8 + swing, 0);
          ctx.stroke();
        }
        // stem
        ctx.fillStyle = flash ? '#fff' : '#7a5596';
        ctx.beginPath();
        ctx.moveTo(-4, -12);
        ctx.quadraticCurveTo(-3, -22, 0, -23);
        ctx.quadraticCurveTo(3, -22, 4, -12);
        ctx.closePath();
        ctx.fill();
        // cap
        const cap = ctx.createLinearGradient(0, -30, 0, -16);
        cap.addColorStop(0, flash ? '#fff6ff' : '#c9a0f0');
        cap.addColorStop(0.7, flash ? '#ffe0ff' : '#8f5bbf');
        cap.addColorStop(1, flash ? '#ffd0ff' : '#5a3478');
        ctx.fillStyle = cap;
        ctx.save();
        ctx.scale(1, squash + hop * 0.08);
        ctx.beginPath();
        ctx.ellipse(0, -22, 17, 10, 0, Math.PI, 0);
        ctx.fill();
        ctx.strokeStyle = 'rgba(235,215,255,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        // gills + eyes
        ctx.fillStyle = flash ? '#fff' : '#e8d4ff';
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.arc(i * 5, -20, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#2a1638';
        ctx.beginPath();
        ctx.arc(4, -13, 2, 0, Math.PI * 2);
        ctx.arc(-2, -13, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'stalker') {
        const wind = e.state === 'burrowWind' || e.state === 'emergeWind';
        const lunge = e.state === 'lunge';
        const crouch = lunge ? 0.85 : 1;
        // long root limbs
        ctx.strokeStyle = flash ? '#fff0ff' : '#3b244c';
        ctx.lineWidth = 4;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * 10, -18);
          ctx.quadraticCurveTo(side * 20, -10, side * (16 + (lunge ? 12 : 0)), 0);
          ctx.stroke();
        }
        // hunched body
        ctx.save();
        ctx.scale(1, crouch);
        const body = ctx.createLinearGradient(-18, -46, 18, -12);
        body.addColorStop(0, flash ? '#fff0ff' : '#6b4785');
        body.addColorStop(1, flash ? '#ffd9ff' : '#2a1638');
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.moveTo(-16, -16);
        ctx.quadraticCurveTo(-22, -38, -6, -46);
        ctx.quadraticCurveTo(14, -50, 18, -30);
        ctx.quadraticCurveTo(20, -18, 10, -12);
        ctx.closePath();
        ctx.fill();
        // long head
        ctx.fillStyle = flash ? '#fff' : '#4a2f60';
        ctx.beginPath();
        ctx.ellipse(12, -42, 13, 9, -0.2, 0, Math.PI * 2);
        ctx.fill();
        // bone mask
        ctx.fillStyle = '#d8c8b0';
        ctx.beginPath();
        ctx.ellipse(15, -43, 7, 6, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#201126';
        ctx.beginPath();
        ctx.ellipse(17, -44, 1.8, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
        // claws
        ctx.strokeStyle = '#c9b49a';
        ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(18 + i * 3, -28);
          ctx.lineTo(30 + i * 4, -24 + i * 3);
          ctx.stroke();
        }
        // spore glow while surfacing
        if (wind) {
          ctx.fillStyle = `rgba(200,155,240,${0.25 + 0.2 * Math.sin(t * 12)})`;
          ctx.beginPath();
          ctx.arc(0, -20, 28, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (e.type === 'broodmother') {
        const pulse = 0.5 + Math.sin(t * 2.2 + e.x) * 0.5;
        // roots
        ctx.strokeStyle = flash ? '#fff0ff' : '#3a2348';
        ctx.lineWidth = 6;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 12, -24);
          ctx.quadraticCurveTo(i * 20, -10, i * 22, 0);
          ctx.stroke();
        }
        // sac body
        const body = ctx.createRadialGradient(-8, -38, 4, 0, -32, 44);
        body.addColorStop(0, flash ? '#fff6ff' : '#b884d4');
        body.addColorStop(0.55, flash ? '#ffe0ff' : '#6b3f86');
        body.addColorStop(1, flash ? '#ffd0ff' : '#2c1739');
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.ellipse(0, -32, 34 + pulse * 2, 28 + pulse * 2, 0, 0, Math.PI * 2);
        ctx.fill();
        // glowing egg clusters
        for (let i = 0; i < 5; i++) {
          const a = i * 1.3 + t * 0.2;
          const ex = Math.cos(a) * 15;
          const ey = -32 + Math.sin(a) * 11;
          ctx.fillStyle = `rgba(240,215,255,${0.35 + 0.35 * Math.abs(Math.sin(t * 2 + i))})`;
          ctx.beginPath();
          ctx.ellipse(ex, ey, 4.5, 6, a, 0, Math.PI * 2);
          ctx.fill();
        }
        // maw
        ctx.fillStyle = '#1a0c22';
        ctx.beginPath();
        ctx.ellipse(0, -14, 12, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e0c4ff';
        ctx.lineWidth = 1.5;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(i * 4, -20);
          ctx.lineTo(i * 4, -9);
          ctx.stroke();
        }
        // crown tendrils
        ctx.strokeStyle = '#a97fc4';
        ctx.lineWidth = 2;
        for (let i = -2; i <= 2; i++) {
          const sway = Math.sin(t * 1.6 + i) * 5;
          ctx.beginPath();
          ctx.moveTo(i * 10, -55);
          ctx.quadraticCurveTo(i * 13 + sway, -68, i * 16 + sway, -80);
          ctx.stroke();
          ctx.fillStyle = 'rgba(210,170,245,0.7)';
          ctx.beginPath();
          ctx.arc(i * 16 + sway, -80, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const wind = e.state === 'windup';
        const lunge = e.state === 'lunge';
        const bob = Math.sin(t * 3 + e.x) * 1.2;
        // legs
        ctx.fillStyle = '#2d2b26';
        ctx.fillRect(-11, -20, 8, 20);
        ctx.fillRect(4, -20, 8, 20);
        // body
        ctx.fillStyle = flash ? '#ffe0b0' : '#5b584e';
        rr(ctx, -15, -48 + bob, 30, 30, 5);
        ctx.fill();
        ctx.strokeStyle = '#8c8068';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // rib lines
        ctx.strokeStyle = 'rgba(20,18,15,0.6)';
        ctx.beginPath();
        ctx.moveTo(-11, -40 + bob);
        ctx.lineTo(11, -40 + bob);
        ctx.moveTo(-11, -33 + bob);
        ctx.lineTo(11, -33 + bob);
        ctx.stroke();
        // helm
        ctx.fillStyle = flash ? '#fff' : '#3f3d36';
        rr(ctx, -9, -60 + bob, 18, 14, 5);
        ctx.fill();
        ctx.fillStyle = wind ? '#ff7a3a' : '#d2a253';
        ctx.fillRect(0, -55 + bob, 7, 2.5);
        // spear
        ctx.save();
        ctx.translate(13, -44 + bob);
        const sa = wind ? -0.9 : lunge ? 0.05 : -0.35;
        ctx.rotate(sa);
        ctx.fillStyle = '#4a3524';
        ctx.fillRect(0, -2, 48, 4);
        ctx.fillStyle = '#cfd8dd';
        ctx.beginPath();
        ctx.moveTo(48, -4);
        ctx.lineTo(60, 0);
        ctx.lineTo(48, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        if (wind) {
          ctx.strokeStyle = `rgba(255,120,60,${0.35 + 0.2 * Math.sin(t * 14)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(12, -30, 28, -1.2, 0.7);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  drawBoss(ctx, game, t) {
    const b = game.boss;
    if (!b) return;
    const cx = b.x + b.w / 2;
    const feet = b.y + b.h;

    if (b.ocean) this.drawOceanBoss(ctx, game, b, t, cx, feet);
    else if (b.expansion && b.patternType) this.drawEchoBoss(ctx, game, b, t, cx, feet);
    else if (b.kind === 'warden') this.drawWarden(ctx, game, b, t, cx, feet);
    else if (b.kind === 'wyrm') this.drawWyrm(ctx, game, b, t, cx, b.y + b.h / 2);
    else if (b.kind === 'choir') this.drawChoir(ctx, game, b, t, cx, b.y + b.h / 2);
    else if (b.kind === 'sporebound') this.drawSporebound(ctx, game, b, t, cx, feet);
    else if (b.kind === 'root') this.drawRoot(ctx, game, b, t, cx, feet);
    else if (b.kind === 'tidebound') this.drawTidebound(ctx, game, b, t, cx, feet);
    else this.drawOathbreaker(ctx, game, b, t, cx, feet);

    // telegraphs
    if (b.state === 'slamWind') {
      const a = 1 - Math.min(1, b.timer / 0.66);
      ctx.strokeStyle = `rgba(255,120,50,${0.25 + a * 0.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, FLOOR_Y, 40 + a * 150, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (b.state === 'slashWind') {
      ctx.save();
      ctx.globalAlpha = 0.28 + 0.2 * Math.sin(t * 20);
      ctx.fillStyle = '#ff7a45';
      const dir = b.facing > 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(cx, feet);
      ctx.arc(cx, feet - 40, 150, dir > 0 ? -1.1 : Math.PI - 1.1, dir > 0 ? 0.45 : Math.PI + 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (b.state === 'diveWind') {
      ctx.strokeStyle = `rgba(255,110,70,${0.4 + 0.25 * Math.sin(t * 18)})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(cx, feet);
      ctx.lineTo(b.targetX, FLOOR_Y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(b.targetX, FLOOR_Y - 4, 34, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (b.state === 'beamWind') {
      ctx.strokeStyle = `rgba(185,165,255,${0.35 + 0.3 * Math.sin(t * 20)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(b.targetX, b.y + b.h);
      ctx.lineTo(b.targetX, FLOOR_Y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(b.targetX, FLOOR_Y - 4, 40, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (b.state === 'chordWind' || b.state === 'echoWind') {
      ctx.strokeStyle = `rgba(205,185,255,${0.25 + 0.25 * Math.sin(t * 14)})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(cx, b.y + b.h / 2, 48 + i * 32 + (t * 60) % 32, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (b.state === 'dashWind') {
      ctx.fillStyle = `rgba(255,150,80,${0.12 + 0.1 * Math.sin(t * 16)})`;
      ctx.fillRect(b.targetX - 50, b.y, 100, b.h);
      ctx.strokeStyle = 'rgba(255,190,120,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.targetX - 50, b.y, 100, b.h);
    }
    if (b.state === 'novaWind') {
      const a = 1 - Math.min(1, b.timer / 0.55);
      ctx.strokeStyle = `rgba(255,140,70,${0.25 + a * 0.55})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, FLOOR_Y - 20, 50 + a * 190, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawWarden(ctx, game, b, t, cx, feet) {
    const flash = b.hitFlash > 0;
    const phase2 = b.phase === 2;
    const bob = b.state === 'chase' ? Math.sin(t * 4) * 2 : 0;
    const dying = b.dying;

    ctx.save();
    ctx.globalAlpha = dying ? clamp(b.deathTimer / 1.25, 0, 1) : 1;
    // shadow
    ctx.globalAlpha *= 0.4;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(cx, FLOOR_Y + 2, 54, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = dying ? clamp(b.deathTimer / 1.25, 0, 1) : 1;

    ctx.translate(cx, feet);
    ctx.scale(b.facing, 1);

    // tattered cape
    ctx.beginPath();
    ctx.moveTo(-12, -96);
    ctx.quadraticCurveTo(-52, -74, -44, -8);
    ctx.lineTo(-26, -18);
    ctx.lineTo(-16, -6);
    ctx.quadraticCurveTo(0, -52, 8, -92);
    ctx.closePath();
    const cape = ctx.createLinearGradient(-44, -90, 0, -10);
    cape.addColorStop(0, '#4a1717');
    cape.addColorStop(1, '#1d0808');
    ctx.fillStyle = cape;
    ctx.fill();

    // legs
    ctx.fillStyle = '#2a2e33';
    rr(ctx, -24, -40, 18, 40, 4);
    ctx.fill();
    rr(ctx, 8, -40, 18, 40, 4);
    ctx.fill();
    ctx.fillStyle = '#171a1d';
    rr(ctx, -28, -9, 26, 9, 3);
    ctx.fill();
    rr(ctx, 4, -9, 28, 9, 3);
    ctx.fill();

    // torso
    const armor = ctx.createLinearGradient(-30, -100, 30, -34);
    armor.addColorStop(0, flash ? '#fff2d8' : '#78848d');
    armor.addColorStop(0.5, flash ? '#ffd9a0' : '#4b555e');
    armor.addColorStop(1, '#232a30');
    ctx.fillStyle = armor;
    rr(ctx, -30, -96, 60, 62, 9);
    ctx.fill();
    ctx.strokeStyle = '#a88b4b';
    ctx.lineWidth = 2;
    ctx.stroke();

    // ember cracks in phase 2
    if (phase2) {
      ctx.strokeStyle = `rgba(255,120,45,${0.5 + 0.3 * Math.sin(t * 6)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, -90);
      ctx.lineTo(-6, -74);
      ctx.lineTo(-14, -58);
      ctx.moveTo(14, -88);
      ctx.lineTo(6, -70);
      ctx.lineTo(16, -52);
      ctx.stroke();
    }

    // pauldrons
    ctx.fillStyle = '#59646d';
    ctx.beginPath();
    ctx.ellipse(-32, -86, 17, 12, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(32, -86, 17, 12, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b1904c';
    ctx.lineWidth = 2;
    ctx.stroke();

    // helm
    ctx.fillStyle = flash ? '#fff' : '#3c454d';
    rr(ctx, -17, -126, 34, 34, 12);
    ctx.fill();
    ctx.strokeStyle = '#a88b4b';
    ctx.stroke();
    // horns
    ctx.fillStyle = '#c9b483';
    ctx.beginPath();
    ctx.moveTo(-14, -120);
    ctx.quadraticCurveTo(-34, -136, -28, -152);
    ctx.quadraticCurveTo(-16, -140, -7, -126);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -120);
    ctx.quadraticCurveTo(34, -136, 28, -152);
    ctx.quadraticCurveTo(16, -140, 7, -126);
    ctx.fill();
    // visor
    ctx.fillStyle = phase2 ? '#ff7a35' : '#e2a24e';
    ctx.fillRect(-6, -116, 20, 4);
    ctx.fillStyle = 'rgba(255,200,120,0.3)';
    ctx.fillRect(-6, -115, 20, 2);

    // greatsword
    const angle = this.wardenSwordAngle(b, t);
    ctx.save();
    ctx.translate(24, -82 + bob);
    ctx.rotate(angle);
    // blade
    const blade = ctx.createLinearGradient(0, 0, 96, 0);
    blade.addColorStop(0, '#7d8992');
    blade.addColorStop(0.5, '#dfe7ec');
    blade.addColorStop(1, '#f7fbfd');
    ctx.fillStyle = blade;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(82, -5);
    ctx.lineTo(100, 0);
    ctx.lineTo(82, 5);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,60,30,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // guard
    ctx.fillStyle = '#b08c45';
    ctx.fillRect(-4, -14, 7, 28);
    ctx.fillStyle = '#3a2a1e';
    ctx.fillRect(-22, -4, 20, 8);
    ctx.restore();

    ctx.restore();
  }

  wardenSwordAngle(b, t) {
    switch (b.state) {
      case 'chase':
        return -0.5 + Math.sin(t * 2.4) * 0.05;
      case 'slashWind': {
        const prog = 1 - clamp(b.timer / (b.phase === 2 ? 0.32 : 0.46), 0, 1);
        return lerp(-0.6, -2.3, prog);
      }
      case 'slashActive':
        return 1.1;
      case 'recover':
        return lerp(1.1, -0.5, clamp(1 - b.timer / 0.5, 0, 1));
      case 'slamWind': {
        const prog = 1 - clamp(b.timer / 0.66, 0, 1);
        return lerp(-0.5, -1.7, prog);
      }
      default:
        return -0.5;
    }
  }

  drawWyrm(ctx, game, b, t, cx, cy) {
    const flash = b.hitFlash > 0;
    const phase2 = b.phase === 2;
    const dying = b.dying;
    const alpha = dying ? clamp(b.deathTimer / 1.25, 0, 1) : 1;
    const face = b.facing;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.scale(face, 1);

    // wings
    const flap = Math.sin(t * 4.2) * 0.25;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, side);
      ctx.rotate(0.2 + flap * side);
      ctx.beginPath();
      ctx.moveTo(-6, -10);
      ctx.quadraticCurveTo(-56, -80, -104, -40);
      ctx.quadraticCurveTo(-70, -30, -88, -8);
      ctx.quadraticCurveTo(-54, -16, -44, 2);
      ctx.quadraticCurveTo(-26, -10, -6, -10);
      const wg = ctx.createLinearGradient(-90, -50, -10, 0);
      wg.addColorStop(0, phase2 ? 'rgba(120,36,28,0.85)' : 'rgba(70,44,50,0.85)');
      wg.addColorStop(1, 'rgba(30,14,16,0.9)');
      ctx.fillStyle = wg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(190,140,100,0.3)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // segmented tail / body
    const segments = 9;
    for (let i = segments - 1; i >= 0; i--) {
      const f = i / segments;
      const sx = -12 - i * 20;
      const sy = Math.sin(t * 3.4 - i * 0.55) * (6 + i * 2.2) - i * 2;
      const r = 17 - i * 1.1;
      // membrane / body
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(5, r), 0, Math.PI * 2);
      const seg = ctx.createRadialGradient(sx - 4, sy - 4, 2, sx, sy, r);
      seg.addColorStop(0, flash ? '#fff2dc' : phase2 ? '#b4563c' : '#8a6a58');
      seg.addColorStop(0.6, flash ? '#ffd9a0' : phase2 ? '#6e2a22' : '#4b372f');
      seg.addColorStop(1, '#22120e');
      ctx.fillStyle = seg;
      ctx.fill();
      if (i % 2 === 0) {
        ctx.strokeStyle = phase2 ? 'rgba(255,120,55,0.65)' : 'rgba(220,170,110,0.32)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.5, sy - r * 0.5);
        ctx.lineTo(sx + r * 0.4, sy + r * 0.2);
        ctx.stroke();
      }
    }

    // neck + head
    ctx.beginPath();
    ctx.moveTo(-22, -12);
    ctx.quadraticCurveTo(12, -34, 34, -14);
    ctx.quadraticCurveTo(24, 8, -12, 10);
    ctx.closePath();
    const head = ctx.createLinearGradient(0, -30, 30, 10);
    head.addColorStop(0, flash ? '#fff' : phase2 ? '#c96848' : '#9a7863');
    head.addColorStop(1, '#2a1611');
    ctx.fillStyle = head;
    ctx.fill();

    // snout
    ctx.beginPath();
    ctx.moveTo(24, -22);
    ctx.quadraticCurveTo(64, -18, 74, -4);
    ctx.quadraticCurveTo(56, 6, 26, 2);
    ctx.closePath();
    ctx.fillStyle = flash ? '#fff' : '#7a5a48';
    ctx.fill();
    // jaw
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(66, 0);
    ctx.lineTo(50, 10);
    ctx.lineTo(28, 8);
    ctx.closePath();
    ctx.fillStyle = '#3a241c';
    ctx.fill();

    // teeth
    ctx.fillStyle = '#e8dcc0';
    for (let i = 0; i < 5; i++) {
      const x = 34 + i * 7;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 3, 5);
      ctx.lineTo(x + 6, 0);
      ctx.fill();
    }

    // eye
    const eyePulse = 0.7 + Math.sin(t * 6) * 0.3;
    const eyeG = ctx.createRadialGradient(34, -16, 1, 34, -16, 12);
    eyeG.addColorStop(0, '#fff4cf');
    eyeG.addColorStop(0.4, phase2 ? '#ff6b2e' : '#ffb04e');
    eyeG.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = eyeG;
    ctx.beginPath();
    ctx.arc(34, -16, 12 * eyePulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a0d05';
    ctx.beginPath();
    ctx.ellipse(34, -16, 2, 5, 0.4, 0, Math.PI * 2);
    ctx.fill();

    // horns
    ctx.strokeStyle = phase2 ? '#ffb47a' : '#c9b48c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(6, -30);
    ctx.quadraticCurveTo(-4, -50, -20, -52);
    ctx.moveTo(18, -30);
    ctx.quadraticCurveTo(16, -52, 2, -58);
    ctx.stroke();

    // maw charge glow
    if (b.state === 'volley' && b.timer > 0) {
      const a = 1 - b.timer / 0.5;
      const g = ctx.createRadialGradient(62, -4, 2, 62, -4, 22 + a * 16);
      g.addColorStop(0, 'rgba(255,240,190,0.95)');
      g.addColorStop(0.4, 'rgba(255,140,50,0.55)');
      g.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(62, -4, 22 + a * 16, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawChoir(ctx, game, b, t, cx, cy) {
    const flash = b.hitFlash > 0;
    const phase2 = b.phase === 2;
    const dying = b.dying;
    const alpha = dying ? clamp(b.deathTimer / 1.25, 0, 1) : 1;
    const drift = Math.sin(t * 1.4) * 8;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy + drift);
    ctx.scale(b.facing, 1);

    // outer spectral ring
    const ringGlow = ctx.createRadialGradient(0, 0, 10, 0, 0, 100);
    ringGlow.addColorStop(0, phase2 ? 'rgba(220,120,180,0.2)' : 'rgba(150,130,235,0.18)');
    ringGlow.addColorStop(1, 'rgba(100,80,190,0)');
    ctx.fillStyle = ringGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 100, 0, Math.PI * 2);
    ctx.fill();

    // rotating masks
    for (let i = 0; i < 6; i++) {
      const a = t * 0.55 + (Math.PI * 2 * i) / 6;
      const mx = Math.cos(a) * 66;
      const my = Math.sin(a) * 34;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.sin(a) * 0.22);
      ctx.fillStyle = flash ? '#fff4dc' : phase2 ? '#d6a0ae' : '#c9c2d8';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a1424';
      ctx.beginPath();
      ctx.ellipse(-2.6, -1, 1.4, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(2.6, -1, 1.4, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // floating robe
    ctx.beginPath();
    ctx.moveTo(-30, -58);
    ctx.quadraticCurveTo(-48, 8, -26, 54);
    ctx.quadraticCurveTo(-10, 30, 0, 52);
    ctx.quadraticCurveTo(12, 26, 28, 56);
    ctx.quadraticCurveTo(50, 4, 30, -58);
    ctx.closePath();
    const robe = ctx.createLinearGradient(0, -70, 0, 55);
    robe.addColorStop(0, flash ? '#fff' : phase2 ? '#b56174' : '#77719b');
    robe.addColorStop(0.5, flash ? '#ffe6f0' : phase2 ? '#63293f' : '#3b3556');
    robe.addColorStop(1, 'rgba(14,11,22,0.18)');
    ctx.fillStyle = robe;
    ctx.fill();
    ctx.strokeStyle = phase2 ? 'rgba(255,160,190,0.4)' : 'rgba(190,175,245,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // inner glowing seams
    ctx.strokeStyle = phase2
      ? `rgba(255,140,180,${0.45 + 0.3 * Math.sin(t * 5)})`
      : `rgba(180,160,255,${0.4 + 0.25 * Math.sin(t * 4)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -52);
    ctx.lineTo(-4, -20);
    ctx.lineTo(-14, 10);
    ctx.moveTo(13, -50);
    ctx.lineTo(5, -16);
    ctx.lineTo(16, 16);
    ctx.stroke();

    // hood and central mask
    ctx.beginPath();
    ctx.moveTo(-25, -44);
    ctx.quadraticCurveTo(-32, -96, 0, -108);
    ctx.quadraticCurveTo(32, -96, 25, -44);
    ctx.closePath();
    ctx.fillStyle = flash ? '#fff' : phase2 ? '#3d1c2b' : '#29243d';
    ctx.fill();
    ctx.fillStyle = flash ? '#fff' : phase2 ? '#f0c7d2' : '#ddd8e8';
    ctx.beginPath();
    ctx.ellipse(0, -72, 15, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#231b31';
    ctx.beginPath();
    ctx.ellipse(-5, -75, 2.4, 5.4, 0, 0, Math.PI * 2);
    ctx.ellipse(5, -75, 2.4, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // singing mouth
    ctx.fillStyle = b.state === 'beamWind' || b.state === 'chordWind' ? '#ff9bc2' : '#4c3857';
    ctx.beginPath();
    ctx.ellipse(0, -61, 4, 7 + Math.sin(t * 9) * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // halo
    ctx.strokeStyle = phase2 ? 'rgba(255,150,180,0.75)' : 'rgba(205,190,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -112, 34, 9, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  drawOathbreaker(ctx, game, b, t, cx, feet) {
    const flash = b.hitFlash > 0;
    const phase = b.phase;
    const dying = b.dying;
    const alpha = dying ? clamp(b.deathTimer / 1.25, 0, 1) : 1;
    const bob = b.state === 'chase' ? Math.sin(t * 4.5) * 2 : 0;
    const glow = phase >= 3 ? '#ff6b3d' : phase === 2 ? '#e09a4a' : '#d8bd80';

    ctx.save();
    ctx.globalAlpha = alpha;
    // floor shadow
    ctx.globalAlpha *= 0.45;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(cx, FLOOR_Y + 2, 58, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;

    ctx.translate(cx, feet);
    ctx.scale(b.facing, 1);

    // broken cape
    ctx.beginPath();
    ctx.moveTo(-10, -112);
    ctx.quadraticCurveTo(-66, -80, -58, 2);
    ctx.lineTo(-34, -18);
    ctx.lineTo(-20, 6);
    ctx.lineTo(-2, -28);
    ctx.closePath();
    const cape = ctx.createLinearGradient(-58, -100, 0, 0);
    cape.addColorStop(0, phase >= 3 ? '#7a2318' : '#4a2020');
    cape.addColorStop(1, '#140807');
    ctx.fillStyle = cape;
    ctx.fill();

    // legs and boots
    ctx.fillStyle = '#202126';
    rr(ctx, -27, -46, 20, 46, 4);
    ctx.fill();
    rr(ctx, 9, -46, 20, 46, 4);
    ctx.fill();
    ctx.fillStyle = '#0e0e10';
    rr(ctx, -32, -10, 29, 10, 3);
    ctx.fill();
    rr(ctx, 5, -10, 30, 10, 3);
    ctx.fill();

    // torso
    const armor = ctx.createLinearGradient(-34, -112, 34, -40);
    armor.addColorStop(0, flash ? '#fff5dc' : '#8b7b5d');
    armor.addColorStop(0.45, flash ? '#ffdca6' : '#46392c');
    armor.addColorStop(1, '#181410');
    ctx.fillStyle = armor;
    rr(ctx, -34, -110, 68, 68, 10);
    ctx.fill();
    ctx.strokeStyle = glow;
    ctx.lineWidth = 2;
    ctx.stroke();

    // gold ribs
    ctx.strokeStyle = `rgba(232,193,132,${0.45 + 0.2 * Math.sin(t * 3)})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-24, -100 + i * 15);
      ctx.quadraticCurveTo(0, -92 + i * 15, 24, -100 + i * 15);
      ctx.stroke();
    }

    // pauldrons with spikes
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = flash ? '#fff' : '#3a3025';
      ctx.beginPath();
      ctx.ellipse(38, -101, 21, 14, 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = glow;
      ctx.stroke();
      ctx.fillStyle = '#c6ab79';
      ctx.beginPath();
      ctx.moveTo(36, -112);
      ctx.lineTo(52, -132);
      ctx.lineTo(48, -108);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // helm with broken crown
    ctx.fillStyle = flash ? '#fff' : '#2c2724';
    rr(ctx, -20, -148, 40, 40, 12);
    ctx.fill();
    ctx.strokeStyle = glow;
    ctx.stroke();
    ctx.fillStyle = glow;
    ctx.fillRect(-10, -133, 22, 4);
    ctx.fillStyle = '#c9b07a';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 13 - 5, -148);
      ctx.lineTo(i * 13, -168 - Math.abs(i) * 3);
      ctx.lineTo(i * 13 + 5, -148);
      ctx.closePath();
      ctx.fill();
    }

    // greatsword
    const angle = b.state === 'slashActive'
      ? 1.15
      : b.state === 'slashWind'
        ? lerp(-0.7, -2.2, 1 - clamp(b.timer / (phase >= 3 ? 0.2 : phase === 2 ? 0.3 : 0.44), 0, 1))
        : -0.55 + Math.sin(t * 2.6) * 0.06;
    ctx.save();
    ctx.translate(28, -92 + bob);
    ctx.rotate(angle);
    const blade = ctx.createLinearGradient(0, 0, 112, 0);
    blade.addColorStop(0, '#6c655d');
    blade.addColorStop(0.45, '#e9ddc6');
    blade.addColorStop(1, '#fff8e8');
    ctx.fillStyle = blade;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(96, -6);
    ctx.lineTo(118, 0);
    ctx.lineTo(96, 6);
    ctx.lineTo(0, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = phase >= 3 ? 'rgba(255,130,70,0.8)' : 'rgba(220,180,120,0.45)';
    ctx.stroke();
    ctx.fillStyle = '#b28a48';
    ctx.fillRect(-4, -16, 8, 32);
    ctx.fillStyle = '#34251a';
    ctx.fillRect(-25, -5, 23, 10);
    ctx.restore();

    // phase III halo cracks
    if (phase >= 3) {
      ctx.strokeStyle = `rgba(255,110,60,${0.45 + 0.3 * Math.sin(t * 8)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -130, 54, -2.5, -0.6);
      ctx.arc(0, -130, 54, 0.6, 2.5);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawSporebound(ctx, game, b, t, cx, feet) {
    const flash = b.hitFlash > 0;
    const phase = b.phase || 1;
    const pulse = 0.5 + Math.sin(t * 2.6) * 0.5;
    const swing = b.state === 'swipe' || b.state === 'swipeWind'
      ? (b.state === 'swipe' ? 1 : 0.35) * b.facing
      : 0;
    const cast = b.state === 'volleyWind' || b.state === 'summonWind';

    ctx.save();
    ctx.translate(cx, feet);

    // Ground aura.
    const aura = ctx.createRadialGradient(0, -8, 6, 0, -8, 110);
    aura.addColorStop(0, `rgba(190,130,240,${0.28 + pulse * 0.12})`);
    aura.addColorStop(1, 'rgba(120,60,180,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(0, -6, 110, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(b.facing, 1);

    // Root legs.
    ctx.strokeStyle = flash ? '#fff0ff' : '#3a2148';
    ctx.lineWidth = 11;
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue;
      const sway = Math.sin(t * 1.8 + i) * 4;
      ctx.beginPath();
      ctx.moveTo(i * 16, -46);
      ctx.quadraticCurveTo(i * 30 + sway, -24, i * 34 + sway, 0);
      ctx.stroke();
    }

    // Body: woven mycelial mass.
    const body = ctx.createLinearGradient(-48, -108, 42, -18);
    body.addColorStop(0, flash ? '#fff6ff' : phase >= 3 ? '#d8a35c' : phase === 2 ? '#a86bd8' : '#7b4a9c');
    body.addColorStop(0.55, flash ? '#ffe0ff' : phase >= 3 ? '#8f5b2f' : '#4b2a62');
    body.addColorStop(1, '#1c0d28');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-42, -18);
    ctx.quadraticCurveTo(-56, -64, -34, -98);
    ctx.quadraticCurveTo(-12, -126, 22, -108);
    ctx.quadraticCurveTo(52, -88, 46, -42);
    ctx.quadraticCurveTo(44, -22, 26, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = this.alpha('#e0c4ff', 0.35);
    ctx.lineWidth = 2;
    ctx.stroke();

    // Rib-like gills.
    ctx.strokeStyle = this.alpha('#e0c4ff', 0.28);
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(-30 + i * 14, -88);
      ctx.quadraticCurveTo(-18 + i * 10, -58, -22 + i * 8, -22);
      ctx.stroke();
    }

    // Left arm.
    ctx.strokeStyle = flash ? '#fff' : '#5a3573';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-36, -82);
    ctx.quadraticCurveTo(-58, -62, -54 + (cast ? -6 : 0), -36);
    ctx.stroke();
    ctx.strokeStyle = '#c9a0f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-57, -38);
    ctx.lineTo(-68, -24);
    ctx.stroke();

    // Right blade arm — extends during a swipe.
    ctx.save();
    ctx.translate(34, -74);
    ctx.rotate(swing * 0.9 - (b.state === 'swipeWind' ? 0.5 : 0.15));
    ctx.strokeStyle = flash ? '#fff' : '#5a3573';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(28, 8, 52, -4);
    ctx.stroke();
    // blade of hardened spore
    const blade = ctx.createLinearGradient(42, -10, 88, 2);
    blade.addColorStop(0, '#d8b8f8');
    blade.addColorStop(0.6, '#8f5bbf');
    blade.addColorStop(1, '#f0e2ff');
    ctx.fillStyle = blade;
    ctx.beginPath();
    ctx.moveTo(44, -8);
    ctx.quadraticCurveTo(74, -18, 96, -2);
    ctx.quadraticCurveTo(74, 8, 44, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Head.
    const head = ctx.createRadialGradient(2, -104, 4, 2, -98, 30);
    head.addColorStop(0, flash ? '#fff' : '#8f5bbf');
    head.addColorStop(1, '#241130');
    ctx.fillStyle = head;
    ctx.beginPath();
    ctx.ellipse(2, -100, 28, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    // bone mask
    ctx.fillStyle = '#d9c8b2';
    ctx.beginPath();
    ctx.ellipse(5, -101, 17, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c0d22';
    ctx.beginPath();
    ctx.ellipse(0, -102, 3, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(12, -102, 3, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = phase >= 3 ? '#ffd08a' : '#e8c4ff';
    ctx.beginPath();
    ctx.arc(0, -102, 1.5, 0, Math.PI * 2);
    ctx.arc(12, -102, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Crown of mushroom caps.
    for (let i = -2; i <= 2; i++) {
      const sway = Math.sin(t * 1.4 + i) * 4;
      const h = 20 + (2 - Math.abs(i)) * 10;
      ctx.strokeStyle = '#5a3573';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(i * 11, -118);
      ctx.quadraticCurveTo(i * 14 + sway, -118 - h * 0.6, i * 15 + sway, -118 - h);
      ctx.stroke();
      const cap = ctx.createLinearGradient(0, -118 - h - 10, 0, -118 - h + 6);
      cap.addColorStop(0, phase >= 3 ? '#ffd08a' : '#d8b0f5');
      cap.addColorStop(1, '#6b3f86');
      ctx.fillStyle = cap;
      ctx.beginPath();
      ctx.ellipse(i * 15 + sway, -118 - h, 12 - Math.abs(i) * 2, 6, 0, Math.PI, 0);
      ctx.fill();
    }

    // Volatile spores orbiting in phase 2+.
    if (phase >= 2) {
      for (let i = 0; i < 7; i++) {
        const a = t * (0.8 + phase * 0.2) + i * 0.9;
        const rx = 60 + Math.sin(t + i) * 10;
        ctx.fillStyle = `rgba(225,195,255,${0.35 + 0.3 * Math.sin(t * 3 + i)})`;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rx, -62 + Math.sin(a) * 34, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawRoot(ctx, game, b, t, cx, feet) {
    const flash = b.hitFlash > 0;
    const phase = b.phase || 1;
    const sweep = b.state === 'sweep' ? 1 : b.state === 'sweepWind' ? 0.35 : 0;
    const pulse = 0.5 + Math.sin(t * 2.2) * 0.5;

    ctx.save();
    ctx.translate(cx, feet);
    ctx.scale(b.facing, 1);

    // Ground cracks.
    ctx.strokeStyle = `rgba(216,163,92,${0.25 + pulse * 0.2})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(-80 + i * 28, 0);
      ctx.lineTo(-92 + i * 30, 8 + (i % 3) * 4);
      ctx.stroke();
    }

    // Root mass.
    const mass = ctx.createLinearGradient(-56, -96, 44, -8);
    mass.addColorStop(0, flash ? '#fff6e0' : '#8a5a32');
    mass.addColorStop(0.5, flash ? '#ffe8c0' : '#4a2b18');
    mass.addColorStop(1, '#1d0f08');
    ctx.fillStyle = mass;
    ctx.beginPath();
    ctx.moveTo(-58, 0);
    ctx.quadraticCurveTo(-66, -50, -36, -82);
    ctx.quadraticCurveTo(0, -108, 34, -82);
    ctx.quadraticCurveTo(64, -50, 54, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = this.alpha('#d8a35c', 0.35);
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bark ridges.
    ctx.strokeStyle = 'rgba(20,10,6,0.55)';
    ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 14, -4);
      ctx.quadraticCurveTo(i * 18, -48, i * 12, -88);
      ctx.stroke();
    }

    // Sweeping root arms.
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      const extend = 30 + sweep * 150;
      ctx.strokeStyle = flash ? '#fff' : '#5a341c';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(30, -48);
      ctx.quadraticCurveTo(40 + extend * 0.5, -28, 30 + extend, -6 + Math.sin(t * 5) * 3);
      ctx.stroke();
      ctx.strokeStyle = '#d8a35c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(30 + extend, -6);
      ctx.lineTo(42 + extend, 0);
      ctx.stroke();
      // bark spikes
      ctx.fillStyle = '#3a2010';
      for (let i = 1; i <= 3; i++) {
        const px = 32 + (extend * i) / 3;
        ctx.beginPath();
        ctx.moveTo(px, -18);
        ctx.lineTo(px + 8, -28);
        ctx.lineTo(px + 12, -12);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Face carved into the root.
    ctx.fillStyle = '#1a0c06';
    ctx.beginPath();
    ctx.ellipse(-14, -62, 10, 16, -0.2, 0, Math.PI * 2);
    ctx.ellipse(16, -62, 9, 15, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = phase >= 2 ? '#ffcf7a' : '#e8b46a';
    ctx.beginPath();
    ctx.ellipse(-14, -64, 4, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(16, -64, 3.6, 6.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Mouth
    ctx.strokeStyle = '#0e0703';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-16, -30);
    ctx.quadraticCurveTo(0, -22, 18, -32);
    ctx.stroke();

    // Glowing vow runes.
    ctx.strokeStyle = `rgba(216,163,92,${0.45 + pulse * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -88, 12, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -94);
    ctx.lineTo(0, -78);
    ctx.lineTo(8, -94);
    ctx.stroke();

    // Floating root motes.
    for (let i = 0; i < 6; i++) {
      const a = t * 0.7 + i;
      ctx.fillStyle = `rgba(232,180,106,${0.25 + 0.3 * Math.sin(t * 2 + i)})`;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 58, -40 + Math.sin(a) * 46, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Vasska, the Tidebound Regent: a drowned regent with a trident and a tide aura. */
  drawTidebound(ctx, game, b, t, cx, feet) {
    const flash = b.hitFlash > 0;
    const phase = b.phase || 1;
    const swing = b.state === 'trident' ? 1 : b.state === 'tridentWind' ? 0.35 : 0;
    const cast = b.state === 'harpoonWind' || b.state === 'surgeWind' ? 1 : 0;
    const breathe = Math.sin(t * 1.8) * 3;

    ctx.save();
    ctx.translate(cx, feet);
    ctx.scale(b.facing, 1);

    // Tide aura pooling at the feet.
    const aura = ctx.createRadialGradient(0, -6, 6, 0, -6, 118 + phase * 16);
    aura.addColorStop(0, this.alpha('#5fd3c2', 0.28 + (b.state === 'surgeWind' ? 0.2 : 0)));
    aura.addColorStop(0.55, this.alpha('#2f8f86', 0.12));
    aura.addColorStop(1, this.alpha('#2f8f86', 0));
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(0, -6, 118 + phase * 16, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.alpha('#9ff0e2', 0.3);
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(0, -6, 44 + i * 26 + Math.sin(t * 1.4 + i) * 4, 9 + i * 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Tattered regent robe.
    const robe = ctx.createLinearGradient(-46, -106, 40, -4);
    robe.addColorStop(0, flash ? '#ffffff' : '#1f4f4b');
    robe.addColorStop(0.45, flash ? '#dffff9' : '#123634');
    robe.addColorStop(1, '#081a1a');
    ctx.fillStyle = robe;
    ctx.beginPath();
    ctx.moveTo(-34, -18);
    ctx.quadraticCurveTo(-50, -70, -26, -104 + breathe);
    ctx.quadraticCurveTo(0, -120, 26, -104 + breathe);
    ctx.quadraticCurveTo(50, -70, 34, -18);
    const hem = 4 + phase * 3;
    ctx.lineTo(26, -hem);
    ctx.lineTo(18, -16);
    ctx.lineTo(8, -hem + 2);
    ctx.lineTo(-2, -16);
    ctx.lineTo(-14, -hem + 1);
    ctx.lineTo(-24, -16);
    ctx.lineTo(-34, -18);
    ctx.closePath();
    ctx.fill();

    // Barnacle trim.
    ctx.fillStyle = this.alpha('#7fe6d4', 0.35);
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.arc(-26 + i * 13, -60 + (i % 2) * 6, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Coral crown.
    ctx.strokeStyle = flash ? '#fff' : '#63c9bd';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      const hgt = 16 - Math.abs(i) * 3;
      ctx.beginPath();
      ctx.moveTo(i * 11, -104 + breathe);
      ctx.lineTo(i * 13, -104 - hgt + breathe);
      ctx.stroke();
    }

    // Eyes under the crown.
    ctx.fillStyle = phase >= 3 ? '#e9fffb' : '#9ff0e2';
    ctx.beginPath();
    ctx.ellipse(-11, -88 + breathe, 4.2, 3, 0, 0, Math.PI * 2);
    ctx.ellipse(12, -88 + breathe, 4.2, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trident: still while casting, thrusting while sweeping.
    ctx.save();
    ctx.translate(24, -70 + breathe);
    ctx.rotate(-0.5 + swing * 1.15);
    ctx.strokeStyle = flash ? '#ffffff' : '#8d7a52';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-6, 30);
    ctx.lineTo(6, -52);
    ctx.stroke();
    ctx.strokeStyle = cast ? '#e9fffb' : '#9ff0e2';
    ctx.lineWidth = 4;
    for (const off of [-9, 0, 9]) {
      ctx.beginPath();
      ctx.moveTo(6, -52);
      ctx.lineTo(6 + off, -74);
      ctx.stroke();
    }
    if (swing > 0) {
      const arc = ctx.createLinearGradient(0, -90, 90, -40);
      arc.addColorStop(0, this.alpha('#e9fffb', 0.45));
      arc.addColorStop(1, this.alpha('#5fd3c2', 0));
      ctx.strokeStyle = arc;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(8, -46, 74, -1.5, 0.5);
      ctx.stroke();
    }
    ctx.restore();

    // Rising tide droplets during the surge wind-up.
    if (b.state === 'surgeWind') {
      ctx.fillStyle = this.alpha('#9ff0e2', 0.6);
      for (let i = 0; i < 8; i += 1) {
        const px = -70 + i * 19;
        const py = -8 - ((t * 90 + i * 17) % 70);
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawFx(ctx, game) {
    for (const f of game.fx) {
      const a = clamp(f.life / f.maxLife, 0, 1);
      if (f.type === 'dash') {
        ctx.globalAlpha = a * 0.3;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y, f.size * a, f.size * 1.4 * a, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (f.type === 'dust') {
        ctx.globalAlpha = a * 0.5;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size * (1.4 - a * 0.4), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = a;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size * a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  drawForeground(ctx, game, pal, t, camX, spectate = false) {
    // Expansion biomes carry `biome`; the Tidewrought Cistern carries its
    // `particle` mood directly, so its bubbles still render.
    if (game.room?.biome || game.room?.particle) this.drawWeather(ctx, game, pal, t, camX);

    if (game.fog) {
      const fog = this.layer('fogOverlay', VIEW_W, VIEW_H, (c) => {
        const g = c.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 90, VIEW_W / 2, VIEW_H / 2, 460);
        g.addColorStop(0, 'rgba(8,8,10,0)');
        g.addColorStop(0.55, 'rgba(8,8,10,0.45)');
        g.addColorStop(1, 'rgba(8,8,10,0.88)');
        c.fillStyle = g;
        c.fillRect(0, 0, VIEW_W, VIEW_H);
      });
      if (fog) ctx.drawImage(fog, 0, 0);
    }

    // Vignette and bottom haze are CSS layers over the canvas now; keeping them
    // out of the 2D context avoids two full-screen alpha blends every frame.

    // damage vignette when low hp
    const p = game.player;
    if (!spectate && p.hp / p.maxHp < 0.34 && game.state === 'playing') {
      const pulse = this.options?.reduceFlashing ? 0.14 : 0.12 + 0.1 * Math.sin(t * 5);
      const d = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 180, VIEW_W / 2, VIEW_H / 2, 600);
      d.addColorStop(0, 'rgba(120,10,10,0)');
      d.addColorStop(1, `rgba(140,16,16,${pulse})`);
      ctx.fillStyle = d;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    // gate direction chevrons when far from gate and open
    const gate = game.gate;
    if (!spectate && gate && gate.open) {
      const gateScreen = gate.x - camX;
      if (gateScreen > VIEW_W - 40) {
        ctx.globalAlpha = this.options?.reduceFlashing ? 0.65 : 0.5 + 0.3 * Math.sin(t * 4);
        ctx.fillStyle = '#e8c184';
        for (let i = 0; i < 3; i++) {
          const x = VIEW_W - 46 + i * 10;
          ctx.beginPath();
          ctx.moveTo(x, VIEW_H / 2 - 10);
          ctx.lineTo(x + 8, VIEW_H / 2);
          ctx.lineTo(x, VIEW_H / 2 + 10);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    if (game.state === 'dead') {
      ctx.fillStyle = `rgba(40,4,4,${clamp(game.deathTimer * 0.5, 0, 0.55)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    // Arc IV: Dual-Reality Fracture warning tint during final 1.5s before auto-flip
    if (!spectate && game.room?.rift && game.state === 'playing') {
      const remaining = Math.max(0, (game.fractureInterval || 8) - (game.fractureTimer || 0));
      if (remaining <= 1.5 && !this.options?.reduceFlashing) {
        const alpha = 0.06 + 0.06 * Math.sin(t * 14);
        ctx.fillStyle = game.fracturePhase === 0 ? `rgba(125,232,255,${alpha})` : `rgba(255,92,116,${alpha})`;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
    }
  }

  triggerPreviewSparkle(count = 38, color = null) {
    this.previewTransition = 1.0;
    const w = 260;
    const h = 330;
    const colors = color
      ? [color, '#ffffff', '#ffd700']
      : ['#ffd700', '#ffaa44', '#7df9ff', '#ffffff', '#e8c07a'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = 45 + Math.random() * 135;
      this.previewSparkles.push({
        x: w / 2 + (Math.random() - 0.5) * 28,
        y: h * 0.62 + (Math.random() - 0.5) * 36,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 32,
        size: 2.2 + Math.random() * 4.8,
        life: 0.65 + Math.random() * 0.65,
        maxLife: 0.65 + Math.random() * 0.65,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 8,
        kind: Math.random() < 0.65 ? 'star' : 'ember',
      });
    }
  }

  drawGlitterStar(ctx, x, y, r, color, alpha, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // Outer aura
    const g = ctx.createRadialGradient(0, 0, 0.5, 0, 0, r * 2.8);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.8, 0, Math.PI * 2);
    ctx.fill();

    // 4-pointed sparkling diamond star
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.9);
    ctx.quadraticCurveTo(0, 0, r * 0.32, 0);
    ctx.quadraticCurveTo(0, 0, 0, r * 1.9);
    ctx.quadraticCurveTo(0, 0, -r * 0.32, 0);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-r * 1.9, 0);
    ctx.quadraticCurveTo(0, 0, 0, r * 0.32);
    ctx.quadraticCurveTo(0, 0, r * 1.9, 0);
    ctx.quadraticCurveTo(0, 0, 0, -r * 0.32);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  drawCharacterPreview(ctx, appearance, characterId, t) {
    const dpr = ctx.getTransform().a || 1;
    const w = ctx.canvas.width / dpr;
    const h = ctx.canvas.height / dpr;
    ctx.clearRect(0, 0, w, h);

    // Character theme colors
    const themeColors = {
      sera: '#ffd700',
      lyna: '#7df9ff',
      kael: '#a855f7',
      karn: '#f97316',
      ignis: '#ef4444',
      gladiator: '#e8b04a',
      retiarius: '#63c7b8',
      stormcaller: '#8fb8ff',
      sentinel: '#c9d8e8',
      warden: '#8fbf6a',
    };
    const activeColor = themeColors[characterId] || '#d07a35';

    // Detect switch / appearance change
    const lookKey = `${characterId}_${appearance?.race}_${appearance?.armor}_${appearance?.skin}_${appearance?.outfit}`;
    if (this.lastPreviewLook && this.lastPreviewLook !== lookKey) {
      this.triggerPreviewSparkle(38, activeColor);
    }
    this.lastPreviewLook = lookKey;
    this.lastPreviewChar = characterId;

    // Background glow
    const glow = ctx.createRadialGradient(w / 2, h * 0.44, 10, w / 2, h * 0.44, w * 0.65);
    glow.addColorStop(0, this.alpha(activeColor, 0.22));
    glow.addColorStop(0.5, 'rgba(208,122,53,0.08)');
    glow.addColorStop(1, 'rgba(10,8,6,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Glowing runic pedestal
    const pedX = w / 2;
    const pedY = h * 0.88;
    const pedRadius = w * 0.28;

    // Floor shadow
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(pedX, pedY + 4, pedRadius * 0.85, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Concentric glowing rings on floor
    ctx.save();
    ctx.translate(pedX, pedY);
    ctx.scale(1, 0.28);

    // Outer magical ring
    ctx.strokeStyle = this.alpha(activeColor, 0.45);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, pedRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating dashed rune ring
    ctx.save();
    ctx.rotate(t * 0.6);
    ctx.strokeStyle = this.alpha('#ffffff', 0.5);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, pedRadius * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner glowing ring
    ctx.strokeStyle = this.alpha(activeColor, 0.7);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, pedRadius * 0.52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Transition shockwave ring and radiant aura
    if (this.previewTransition > 0) {
      this.previewTransition = Math.max(0, this.previewTransition - 0.024);
      const prog = 1 - this.previewTransition;
      const waveR = pedRadius * (0.4 + prog * 1.6);
      ctx.save();
      ctx.translate(pedX, pedY);
      ctx.scale(1, 0.32);
      ctx.strokeStyle = this.alpha(activeColor, this.previewTransition * 0.85);
      ctx.lineWidth = 4 * this.previewTransition;
      ctx.beginPath();
      ctx.arc(0, 0, waveR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Radiant light flare behind character
      const flare = ctx.createRadialGradient(pedX, h * 0.56, 4, pedX, h * 0.56, 115);
      flare.addColorStop(0, this.alpha('#ffffff', this.previewTransition * 0.45));
      flare.addColorStop(0.35, this.alpha(activeColor, this.previewTransition * 0.35));
      flare.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, w, h);
    }

    // Ambient floating sparkles (spawn new ones if below target)
    if (this.previewSparkles.length < 22) {
      this.previewSparkles.push({
        x: w * (0.2 + Math.random() * 0.6),
        y: h * (0.35 + Math.random() * 0.5),
        vx: (Math.random() - 0.5) * 16,
        vy: -20 - Math.random() * 35,
        size: 1.8 + Math.random() * 3.6,
        life: 0.9 + Math.random() * 0.9,
        maxLife: 0.9 + Math.random() * 0.9,
        color: Math.random() < 0.6 ? activeColor : '#ffffff',
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 4,
        kind: Math.random() < 0.7 ? 'star' : 'ember',
      });
    }

    // Update and draw sparkles (behind character)
    const dtPreview = 0.016;
    for (let i = this.previewSparkles.length - 1; i >= 0; i--) {
      const sp = this.previewSparkles[i];
      sp.life -= dtPreview;
      if (sp.life <= 0) {
        this.previewSparkles.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dtPreview;
      sp.y += sp.vy * dtPreview;
      sp.rot += sp.rotSpeed * dtPreview;
      const alpha = Math.min(1, sp.life / (sp.maxLife * 0.35));
      if (sp.kind === 'star') {
        this.drawGlitterStar(ctx, sp.x, sp.y, sp.size, sp.color, alpha, sp.rot);
      } else {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Character drawing with transition pulse
    const fake = {
      state: 'playing',
      deathTimer: 0,
      player: {
        x: 0,
        y: 0,
        w: 30,
        h: 46,
        vx: 0,
        vy: 0,
        facing: 1,
        onGround: true,
        attack: null,
        weapon: 'sword',
        invuln: 0,
        dashTimer: 0,
        characterId,
        build: CHARACTERS[characterId]?.build || 1,
        appearance,
      },
    };

    ctx.save();
    ctx.translate(w / 2, pedY);
    const pulse = 1 + Math.sin(this.previewTransition * Math.PI) * 0.08;
    const baseScale = Math.min(w / 120, h / 150) * (CHARACTERS[characterId]?.build || 1);
    const scale = baseScale * pulse;
    ctx.scale(scale, scale);
    this.drawPlayer(ctx, fake, t);
    ctx.restore();
  }

  shade(hex, amount) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));
    const r = clampByte(((n >> 16) & 255) * (1 + amount));
    const g = clampByte(((n >> 8) & 255) * (1 + amount));
    const b = clampByte((n & 255) * (1 + amount));
    return `rgb(${r},${g},${b})`;
  }

  alpha(hex, a) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
}

// Update XIII — The Veil of the Forgotten. Drawn after the world so the sanity
// pressure reads as atmosphere, never as a UI block. Uses the canvas pixel
// space directly; no camera transform and no gameplay collision.
export function drawVeilAtmosphere(ctx, layer, width, height, dpr = 1) {
  if (!ctx || !layer || layer.visible === false) return;
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const sanity = clamp(Number(layer.sanity ?? 100), 0, 100);
  const stress = clamp(1 - sanity / 100, 0, 1);
  const time = Number(layer.time) || 0;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(0.72, `rgba(10,6,16,${0.12 + stress * 0.28})`);
  vignette.addColorStop(1, `rgba(6,3,10,${0.3 + stress * 0.45})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  if (layer.distortion && stress > 0.25) {
    const lines = Math.round(3 + stress * 9);
    ctx.globalAlpha = 0.05 + stress * 0.1;
    ctx.fillStyle = '#b79ad6';
    for (let i = 0; i < lines; i += 1) {
      const y = (h * (i + 0.5)) / lines + Math.sin(time * 0.9 + i * 1.7) * 4;
      ctx.fillRect(0, y, w, 1);
    }
    ctx.globalAlpha = 1;
  }

  if (layer.touched) {
    ctx.fillStyle = 'rgba(80,20,60,0.12)';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

export const RENDER_META = { PALETTES, BOSS_INFO };
