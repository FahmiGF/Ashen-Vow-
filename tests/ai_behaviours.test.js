import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_AI_BEHAVIOURS,
  EXTENDED_BEHAVIOURS,
  createExtendedAiState,
  resolveDirectionalDamage,
  stepExtendedBehaviour,
} from '../src/ai/behaviours.js';

test('Enemy AI exposes all 16 archetypes and enforces >= 0.35s telegraph windups', () => {
  assert.equal(ALL_AI_BEHAVIOURS.length, 16);
  for (const [id, def] of Object.entries(EXTENDED_BEHAVIOURS)) {
    assert.ok(def.telegraph >= 0.35, `${id} telegraph (${def.telegraph}) must be >= 0.35s`);
  }
});

test('all 9 new AI behaviours execute their signature action deterministically over 600 ticks', () => {
  const dt = 1 / 120;

  // 1. shielder blocks frontal hits & suffers full backstab damage + bashes after telegraph
  const shielder = { archetype: 'shielder', x: 200, y: 300, facing: 1, stunTimer: 0 };
  assert.equal(resolveDirectionalDamage(shielder, 260, 100).blocked, true);
  assert.equal(resolveDirectionalDamage(shielder, 120, 100).damage, 135);
  const shState = createExtendedAiState('shielder');
  let shBashed = false;
  for (let i = 0; i < 600; i += 1) {
    const res = stepExtendedBehaviour(shielder, shState, { playerX: 250, playerY: 300, lineOfSight: true }, dt);
    if (res.action === 'shield_bash') shBashed = true;
  }
  assert.equal(shBashed, true);

  // 2. pack coordinates distinct left/right flank vectors
  const p1 = { archetype: 'pack', x: 100, y: 300, speed: 150, dead: false };
  const p2 = { archetype: 'pack', x: 160, y: 300, speed: 150, dead: false };
  const r1 = stepExtendedBehaviour(p1, createExtendedAiState('pack'), { playerX: 300, playerY: 300, allies: [p1, p2] }, dt);
  const r2 = stepExtendedBehaviour(p2, createExtendedAiState('pack'), { playerX: 300, playerY: 300, allies: [p1, p2] }, dt);
  assert.notEqual(r1.flankSign, r2.flankSign);

  // 3. sniper cancels shot if LoS breaks mid-aim, fires when LoS holds
  const sniper = { archetype: 'sniper', x: 100, y: 300, facing: 1 };
  const snState = createExtendedAiState('sniper');
  stepExtendedBehaviour(sniper, snState, { playerX: 400, playerY: 300, lineOfSight: true }, dt);
  assert.equal(snState.aimLocked, true);
  const cancelRes = stepExtendedBehaviour(sniper, snState, { playerX: 400, playerY: 300, lineOfSight: false }, dt);
  assert.equal(cancelRes.action, 'cancelled_los');
  snState.cooldownTimer = 0;
  let fired = false;
  for (let i = 0; i < 600; i += 1) {
    const r = stepExtendedBehaviour(sniper, snState, { playerX: 400, playerY: 300, lineOfSight: true }, dt);
    if (r.action === 'sniper_fire') fired = true;
  }
  assert.equal(fired, true);

  // 4. mimic ambushes when player enters trigger radius
  const mimic = { archetype: 'mimic', x: 200, y: 300 };
  const miState = createExtendedAiState('mimic');
  assert.equal(stepExtendedBehaviour(mimic, miState, { playerX: 600, playerY: 300 }, dt).action, 'disguised');
  let bit = false;
  for (let i = 0; i < 600; i += 1) {
    const r = stepExtendedBehaviour(mimic, miState, { playerX: 250, playerY: 300 }, dt);
    if (r.action === 'ambush_lunge') bit = true;
  }
  assert.equal(bit, true);

  // 5. support heals injured nearby allies
  const ally = { x: 260, y: 300, hp: 50, maxHp: 100, dead: false };
  const sup = { archetype: 'support', x: 200, y: 300 };
  const supState = createExtendedAiState('support');
  for (let i = 0; i < 600; i += 1) {
    stepExtendedBehaviour(sup, supState, { playerX: 500, playerY: 300, allies: [ally] }, dt);
  }
  assert.ok(ally.hp > 50, 'support restored ally HP');

  // 6. teleporter shows sigil then blinks behind player
  const tp = { archetype: 'teleporter', x: 100, y: 300, facing: 1 };
  const tpState = createExtendedAiState('teleporter');
  let blinked = false;
  for (let i = 0; i < 600; i += 1) {
    const r = stepExtendedBehaviour(tp, tpState, { playerX: 300, playerY: 300, lineOfSight: true }, dt);
    if (r.action === 'blinked') {
      blinked = true;
      break;
    }
  }
  assert.equal(blinked, true);
  assert.ok(tp.x > 300, 'teleporter blinked behind player');

  // 7. kamikaze fuse can be interrupted by knockback, otherwise detonates
  const kk = { archetype: 'kamikaze', x: 200, y: 300, dead: false };
  const kkState = createExtendedAiState('kamikaze');
  stepExtendedBehaviour(kk, kkState, { playerX: 220, playerY: 300 }, dt);
  assert.equal(kkState.fusing, true);
  const intRes = stepExtendedBehaviour(kk, kkState, { playerX: 220, playerY: 300, knockbackApplied: true }, dt);
  assert.equal(intRes.action, 'fuse_interrupted');
  kkState.cooldownTimer = 0;
  let detonated = false;
  for (let i = 0; i < 600; i += 1) {
    const r = stepExtendedBehaviour(kk, kkState, { playerX: 220, playerY: 300 }, dt);
    if (r.action === 'detonate') { detonated = true; break; }
  }
  assert.equal(detonated, true);

  // 8. trapper places temporary hazard
  const tr = { archetype: 'trapper', x: 200, y: 300 };
  const trState = createExtendedAiState('trapper');
  for (let i = 0; i < 600; i += 1) {
    stepExtendedBehaviour(tr, trState, { playerX: 360, playerY: 300, lineOfSight: true }, dt);
  }
  assert.ok(trState.activeHazards.length >= 1, 'trapper placed hazard');

  // 9. phase-walker shifts solidity between Reality A (0) and Reality B (1)
  const pw = { archetype: 'phase-walker', x: 200, y: 300 };
  const pwState = createExtendedAiState('phase-walker', { homePhase: 0 });
  assert.equal(stepExtendedBehaviour(pw, pwState, { realityPhase: 0 }, dt).inSync, true);
  assert.equal(stepExtendedBehaviour(pw, pwState, { realityPhase: 1 }, dt).phasedOut, true);
});
