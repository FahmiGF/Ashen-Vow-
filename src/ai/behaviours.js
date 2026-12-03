// Ashen Vow — Phase C1: Extended Enemy AI Behaviours (7 -> 16 total behaviors).
// Pure & deterministic 120 Hz fixed-step mechanics built to pair with EnemyBrain
// (src/ai_nav.js). Every extended attack enforces >= 0.35 s wind-up telegraph on Normal.

export const LEGACY_AI_BEHAVIOURS = Object.freeze([
  'chaser',
  'lunge',
  'ranged',
  'slam',
  'burrower',
  'spawner',
  'hopper',
]);

export const EXTENDED_BEHAVIOURS = Object.freeze({
  shielder: Object.freeze({
    id: 'shielder',
    profile: 'heavy',
    telegraph: 0.42,
    frontReduction: 0.72,
    counterWindow: 0.65,
    desc: 'Directional front guard; weak to backstabs, flanking, or parries.',
  }),
  pack: Object.freeze({
    id: 'pack',
    profile: 'assassin',
    telegraph: 0.38,
    flankOffset: 115,
    packBonusPerAlly: 0.14,
    desc: 'Coordinates surround vectors (left/right) with nearby pack allies.',
  }),
  sniper: Object.freeze({
    id: 'sniper',
    profile: 'ranged',
    telegraph: 0.75,
    range: 540,
    damage: 24,
    desc: 'Locks laser sight during 0.75 s wind-up; breaking LoS cancels the shot.',
  }),
  mimic: Object.freeze({
    id: 'mimic',
    profile: 'assassin',
    telegraph: 0.45,
    triggerRadius: 120,
    ambushSpeed: 310,
    desc: 'Disguises as a shrine/chest prop until the player enters trigger radius.',
  }),
  support: Object.freeze({
    id: 'support',
    profile: 'magic',
    telegraph: 0.65,
    auraRadius: 210,
    healPerPulse: 10,
    cooldown: 3.4,
    desc: 'Channels an audible restoration pulse to injured allies in radius.',
  }),
  teleporter: Object.freeze({
    id: 'teleporter',
    profile: 'magic',
    telegraph: 0.48,
    blinkDistance: 92,
    cooldown: 4.0,
    desc: 'Places a visible destination sigil >= 0.48 s before blinking behind target.',
  }),
  kamikaze: Object.freeze({
    id: 'kamikaze',
    profile: 'melee',
    telegraph: 0.55,
    detonateRadius: 88,
    blastDamage: 34,
    rushSpeed: 290,
    desc: 'Rushes and arms fuse; knockback interrupts the detonation timer.',
  }),
  trapper: Object.freeze({
    id: 'trapper',
    profile: 'ranged',
    telegraph: 0.44,
    cooldown: 3.6,
    hazardLifetime: 6.5,
    hazardRadius: 34,
    desc: 'Places temporary platform hazards (ink/web/ice) along patrol routes.',
  }),
  'phase-walker': Object.freeze({
    id: 'phase-walker',
    profile: 'elite',
    telegraph: 0.40,
    homePhase: 0,
    desc: 'Anchored to Reality A/B fracture phase; fades partially when out-of-phase.',
  }),
});

export const ALL_AI_BEHAVIOURS = Object.freeze([
  ...LEGACY_AI_BEHAVIOURS,
  ...Object.keys(EXTENDED_BEHAVIOURS),
]);

export function createExtendedAiState(behaviourId, options = {}) {
  const def = EXTENDED_BEHAVIOURS[behaviourId] || null;
  return {
    id: behaviourId,
    telegraphTimer: 0,
    cooldownTimer: 0,
    telegraphDuration: Math.max(0.35, Number(options.telegraph ?? def?.telegraph ?? 0.45)),
    disguised: behaviourId === 'mimic',
    fusing: false,
    fuseInterrupted: false,
    blinkTarget: null,
    aimLocked: false,
    homePhase: Number.isFinite(options.homePhase) ? options.homePhase : 0,
    facing: Number(options.facing) || 1,
    activeHazards: [],
  };
}

/**
 * Resolve incoming player hit damage against a `shielder` (directional block).
 * Returns `{ damage, blocked, guardBroken }`.
 */
export function resolveDirectionalDamage(enemy, attackerX, rawDamage, { parried = false } = {}) {
  const dmg = Math.max(0, Number(rawDamage) || 0);
  if (!enemy || enemy.archetype !== 'shielder') {
    return { damage: dmg, blocked: false, guardBroken: false };
  }
  if (parried || enemy.stunTimer > 0) {
    return { damage: Math.round(dmg * 1.25), blocked: false, guardBroken: true };
  }
  const facing = enemy.facing >= 0 ? 1 : -1;
  const attackerInFront = facing > 0 ? attackerX >= enemy.x : attackerX <= enemy.x;
  if (!attackerInFront) {
    // Backstab punishes directional shielder cleanly
    return { damage: Math.round(dmg * 1.35), blocked: false, guardBroken: false };
  }
  const spec = EXTENDED_BEHAVIOURS.shielder;
  return {
    damage: Math.max(1, Math.round(dmg * (1 - spec.frontReduction))),
    blocked: true,
    guardBroken: false,
  };
}

/**
 * Step one extended AI enemy deterministically by `dt` seconds.
 * `ctx`: `{ playerX, playerY, allies, lineOfSight, realityPhase, knockbackApplied }`
 */
export function stepExtendedBehaviour(enemy, state, ctx = {}, dt = 1 / 120) {
  if (!enemy || !state) return { action: 'none' };
  const def = EXTENDED_BEHAVIOURS[state.id];
  if (!def) return { action: 'legacy' };

  const playerX = Number(ctx.playerX ?? enemy.x + 120);
  const playerY = Number(ctx.playerY ?? enemy.y);
  const dx = playerX - enemy.x;
  const dy = playerY - enemy.y;
  const dist = Math.hypot(dx, dy);
  const dirToPlayer = dx >= 0 ? 1 : -1;
  const hasLoS = ctx.lineOfSight !== false;
  const out = { action: 'idle', telegraphing: false, events: [] };

  state.cooldownTimer = Math.max(0, state.cooldownTimer - dt);

  switch (state.id) {
    case 'shielder': {
      if (state.telegraphTimer > 0) {
        state.telegraphTimer = Math.max(0, state.telegraphTimer - dt);
        out.telegraphing = true;
        out.action = 'windup';
        if (state.telegraphTimer === 0) {
          state.cooldownTimer = 1.4;
          out.action = 'shield_bash';
          out.events.push({ type: 'attack', kind: 'shield_bash', facing: enemy.facing, damage: 18 });
        }
      } else {
        enemy.facing = dirToPlayer;
        if (dist <= 78 && state.cooldownTimer === 0 && hasLoS) {
          state.telegraphTimer = Math.max(0.35, def.telegraph);
          out.action = 'windup';
          out.telegraphing = true;
        }
      }
      break;
    }

    case 'pack': {
      const allies = Array.isArray(ctx.allies) ? ctx.allies : [];
      const packAllies = allies.filter((a) => a && a !== enemy && !a.dead && a.archetype === 'pack');
      const myIndex = packAllies.filter((a) => a.x < enemy.x).length;
      // Odd members take left flank, even members take right flank.
      const flankSign = myIndex % 2 === 0 ? 1 : -1;
      const desiredX = playerX + flankSign * def.flankOffset;
      const stepDir = desiredX >= enemy.x ? 1 : -1;
      enemy.vx = stepDir * (enemy.speed || 155);
      enemy.x += enemy.vx * dt;
      enemy.facing = dirToPlayer;
      out.flankSign = flankSign;
      out.packCount = packAllies.length + 1;
      out.action = 'flank';
      break;
    }

    case 'sniper': {
      if (state.telegraphTimer > 0) {
        if (!hasLoS) {
          state.telegraphTimer = 0;
          state.aimLocked = false;
          state.cooldownTimer = 1.1;
          out.action = 'cancelled_los';
          out.events.push({ type: 'sniper_cancel' });
          break;
        }
        state.telegraphTimer = Math.max(0, state.telegraphTimer - dt);
        state.aimLocked = true;
        out.telegraphing = true;
        out.action = 'aiming';
        if (state.telegraphTimer === 0) {
          state.aimLocked = false;
          state.cooldownTimer = 2.6;
          out.action = 'sniper_fire';
          out.events.push({ type: 'projectile', kind: 'sniper_bolt', tx: playerX, ty: playerY, damage: def.damage });
        }
      } else if (hasLoS && dist <= def.range && state.cooldownTimer === 0) {
        enemy.facing = dirToPlayer;
        state.telegraphTimer = Math.max(0.35, def.telegraph);
        state.aimLocked = true;
        out.telegraphing = true;
        out.action = 'aiming';
      }
      break;
    }

    case 'mimic': {
      if (state.disguised) {
        if (dist <= def.triggerRadius && hasLoS) {
          state.disguised = false;
          state.telegraphTimer = Math.max(0.35, def.telegraph);
          out.action = 'ambush_reveal';
          out.telegraphing = true;
          out.events.push({ type: 'mimic_reveal' });
        } else {
          out.action = 'disguised';
        }
      } else if (state.telegraphTimer > 0) {
        state.telegraphTimer = Math.max(0, state.telegraphTimer - dt);
        out.telegraphing = true;
        out.action = 'ambush_windup';
        if (state.telegraphTimer === 0) {
          enemy.vx = dirToPlayer * def.ambushSpeed;
          enemy.x += enemy.vx * dt;
          out.action = 'ambush_lunge';
          out.events.push({ type: 'attack', kind: 'mimic_bite', damage: 22 });
        }
      } else {
        enemy.facing = dirToPlayer;
        enemy.x += dirToPlayer * 140 * dt;
        out.action = 'chase';
      }
      break;
    }

    case 'support': {
      if (state.telegraphTimer > 0) {
        state.telegraphTimer = Math.max(0, state.telegraphTimer - dt);
        out.telegraphing = true;
        out.action = 'channel_heal';
        if (state.telegraphTimer === 0) {
          state.cooldownTimer = def.cooldown;
          const healed = [];
          for (const ally of (ctx.allies || [])) {
            if (!ally || ally.dead) continue;
            if (Math.hypot(ally.x - enemy.x, ally.y - enemy.y) <= def.auraRadius && ally.hp < ally.maxHp) {
              ally.hp = Math.min(ally.maxHp, ally.hp + def.healPerPulse);
              healed.push(ally);
            }
          }
          out.action = 'heal_pulse';
          out.healedCount = healed.length;
          out.events.push({ type: 'heal_pulse', count: healed.length, amount: def.healPerPulse });
        }
      } else if (state.cooldownTimer === 0) {
        const needsHeal = (ctx.allies || []).some(
          (a) => a && !a.dead && a.hp < a.maxHp && Math.hypot(a.x - enemy.x, a.y - enemy.y) <= def.auraRadius,
        );
        if (needsHeal) {
          state.telegraphTimer = Math.max(0.35, def.telegraph);
          out.action = 'channel_heal';
          out.telegraphing = true;
        }
      }
      break;
    }

    case 'teleporter': {
      if (state.telegraphTimer > 0) {
        state.telegraphTimer = Math.max(0, state.telegraphTimer - dt);
        out.telegraphing = true;
        out.action = 'sigil_charge';
        out.blinkTarget = state.blinkTarget;
        if (state.telegraphTimer === 0 && state.blinkTarget) {
          enemy.x = state.blinkTarget.x;
          enemy.y = state.blinkTarget.y;
          enemy.facing = playerX >= enemy.x ? 1 : -1;
          state.blinkTarget = null;
          state.cooldownTimer = def.cooldown;
          out.action = 'blinked';
          out.events.push({ type: 'teleport', x: enemy.x, y: enemy.y });
        }
      } else if (state.cooldownTimer === 0 && dist <= 460 && dist >= 70 && hasLoS) {
        // Choose destination behind player relative to enemy
        const behindX = playerX + dirToPlayer * def.blinkDistance;
        state.blinkTarget = { x: behindX, y: playerY };
        state.telegraphTimer = Math.max(0.35, def.telegraph);
        out.action = 'sigil_charge';
        out.telegraphing = true;
        out.blinkTarget = state.blinkTarget;
      }
      break;
    }

    case 'kamikaze': {
      if (ctx.knockbackApplied && state.fusing) {
        state.fusing = false;
        state.telegraphTimer = 0;
        state.fuseInterrupted = true;
        state.cooldownTimer = 1.2;
        out.action = 'fuse_interrupted';
        out.events.push({ type: 'fuse_interrupted' });
        break;
      }
      if (state.fusing) {
        state.telegraphTimer = Math.max(0, state.telegraphTimer - dt);
        out.telegraphing = true;
        out.action = 'fuse_armed';
        if (state.telegraphTimer === 0) {
          state.fusing = false;
          enemy.dead = true;
          out.action = 'detonate';
          out.events.push({
            type: 'explosion',
            x: enemy.x,
            y: enemy.y,
            radius: def.detonateRadius,
            damage: dist <= def.detonateRadius ? def.blastDamage : 0,
          });
        }
      } else if (dist <= def.detonateRadius && state.cooldownTimer === 0) {
        state.fusing = true;
        state.telegraphTimer = Math.max(0.35, def.telegraph);
        out.action = 'fuse_armed';
        out.telegraphing = true;
      } else {
        enemy.facing = dirToPlayer;
        enemy.x += dirToPlayer * def.rushSpeed * dt;
        out.action = 'rush';
      }
      break;
    }

    case 'trapper': {
      // Tick active hazard lifetimes
      for (const h of state.activeHazards) h.life -= dt;
      state.activeHazards = state.activeHazards.filter((h) => h.life > 0);
      if (state.telegraphTimer > 0) {
        state.telegraphTimer = Math.max(0, state.telegraphTimer - dt);
        out.telegraphing = true;
        out.action = 'placing_trap';
        if (state.telegraphTimer === 0) {
          const hazard = {
            kind: ctx.hazardKind || 'ink_snare',
            x: enemy.x + dirToPlayer * 44,
            y: enemy.y,
            radius: def.hazardRadius,
            life: def.hazardLifetime,
          };
          state.activeHazards.push(hazard);
          state.cooldownTimer = def.cooldown;
          out.action = 'trap_placed';
          out.hazard = hazard;
          out.events.push({ type: 'hazard_placed', hazard });
        }
      } else if (state.cooldownTimer === 0 && dist <= 320 && hasLoS) {
        state.telegraphTimer = Math.max(0.35, def.telegraph);
        out.action = 'placing_trap';
        out.telegraphing = true;
      }
      break;
    }

    case 'phase-walker': {
      const worldPhase = Number(ctx.realityPhase ?? 0) & 1;
      const inSync = (state.homePhase & 1) === worldPhase;
      enemy.phasedOut = !inSync;
      enemy.phaseDamageMult = inSync ? 1.0 : 0.35;
      out.inSync = inSync;
      out.phasedOut = !inSync;
      out.action = inSync ? 'phase_synced' : 'phase_shifted';
      break;
    }
  }

  return out;
}
