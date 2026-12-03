import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_ROOMS, ALL_ENEMY_INFO, ALL_BOSS_INFO } from '../src/core.js';
import { FROSTGLASS_ROOMS, validateFrostglassRooms, createGlassPlatformState, stepGlassLanding, bankAshAtWarung } from '../src/frostglass.js';
import { CINDERMAW_ROOMS, validateCindermawRooms, createLavaTideState, stepLavaTide } from '../src/cindermaw.js';
import { MERIDIAN_ROOMS, validateMeridianRooms } from '../src/meridian.js';
import { LASTVOW_ROOMS, validateLastVowRooms, computeOathLedger } from '../src/lastvow.js';
import { getBossMachine, stepBossMachine } from '../src/boss_machines/index.js';

test('Phase D chapters append rooms 951-994 cleanly with zero overlaps', () => {
  assert.equal(validateFrostglassRooms(), true);
  assert.equal(validateCindermawRooms(), true);
  assert.equal(validateMeridianRooms(), true);
  assert.equal(validateLastVowRooms(), true);
  assert.equal(ALL_ROOMS.length, 995);

  const ids = new Set();
  for (let i = 0; i < ALL_ROOMS.length; i += 1) {
    assert.equal(ALL_ROOMS[i].id, i, `room index ${i} should match room.id`);
    assert.ok(!ids.has(ALL_ROOMS[i].id));
    ids.add(ALL_ROOMS[i].id);
  }
  assert.equal(ALL_ROOMS[951].id, FROSTGLASS_ROOMS[0].id);
  assert.equal(ALL_ROOMS[957].id, CINDERMAW_ROOMS[0].id);
  assert.equal(ALL_ROOMS[963].id, MERIDIAN_ROOMS[0].id);
  assert.equal(ALL_ROOMS[983].id, LASTVOW_ROOMS[0].id);
  assert.equal(ALL_ROOMS[994].boss, 'lastvow_unbroken_oath');
  assert.ok(ALL_BOSS_INFO.lastvow_unbroken_oath.maxPhases === 6);
  assert.ok(ALL_ENEMY_INFO.frostglass_shard_knight);
  assert.ok(ALL_ENEMY_INFO.lastvow_echo_seraph);
});

test('Frostglass glass platforms shatter on 2nd landing and Ash Banking respects difficulty', () => {
  const state = createGlassPlatformState(FROSTGLASS_ROOMS[0].platforms);
  assert.equal(stepGlassLanding(state, 1).shattered, false);
  assert.equal(stepGlassLanding(state, 1).shattered, true);

  const bankNormal = bankAshAtWarung(400, 100, 'normal', 0.25);
  assert.equal(bankNormal.ok, true);
  assert.equal(bankNormal.deposited, 100);
  assert.equal(bankNormal.carriedAsh, 300);
  assert.equal(bankNormal.bankAsh, 200);

  const bankNightmare = bankAshAtWarung(400, 100, 'nightmare', 0.25);
  assert.equal(bankNightmare.ok, false);
  assert.equal(bankNightmare.carriedAsh, 400);
});

test('Cinder Maw lava tide rises and submerges low floor', () => {
  const tide = createLavaTideState(530, 350, 30);
  for (let i = 0; i < 60; i += 1) stepLavaTide(tide, 0.1, 470, 46);
  const res = stepLavaTide(tide, 0.1, 470, 46);
  assert.equal(res.submerged, true);
  assert.ok(res.damage > 0);
});

test('Bespoke boss machines step Orsella and Phase D finale bosses uniquely', () => {
  assert.ok(getBossMachine('orsella'));
  const orsellaP4 = stepBossMachine({ kind: 'orsella', phase: 4 }, 0, { playerX: 700 });
  assert.equal(orsellaP4.attack, 'all_nine_wicks');
  assert.equal(orsellaP4.wicksLit, 9);

  const finalP6 = stepBossMachine({ kind: 'lastvow_unbroken_oath', phase: 6 }, 0);
  assert.equal(finalP6.phase, 6);
  assert.equal(finalP6.attack, 'unbroken_judgment');

  const cleared = [];
  cleared[13] = true;
  cleared[956] = true;
  cleared[962] = true;
  cleared[982] = true;
  cleared[994] = true;
  const ledger = computeOathLedger({ cleared });
  assert.equal(ledger.trueEndingUnlocked, true);
  assert.equal(ledger.titleEarned, 'Bearer of the Unbroken Vow');
});
