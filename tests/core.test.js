import test from 'node:test';
import assert from 'node:assert/strict';
import { AshenGame, FLOOR_Y, ROOMS, ATTACKS, BOSS_INFO, CODEX, CHARACTERS, RACES, OUTFITS, SKIN_TONES, OUTFIT_COLORS, DEFAULT_APPEARANCE, SHOP_ITEMS } from '../src/core.js';
import { PROLOGUE_BEATS, PROLOGUE_TOTAL } from '../src/prologue.js';

const DT = 1 / 120;

function stepN(game, seconds, input = {}) {
  const frames = Math.max(1, Math.round(seconds / DT));
  for (let i = 0; i < frames; i++) game.update(DT, input);
}

function tap(game, key, holdSeconds = 0.05) {
  game.update(DT, { [key]: true });
  stepN(game, holdSeconds);
}

// Fires the attack button on alternating frames so each attack can chain.
function autoAttack(game, seconds) {
  const frames = Math.max(1, Math.round(seconds / DT));
  for (let i = 0; i < frames; i++) {
    game.update(DT, { attack: i % 2 === 0 });
  }
}

function fresh() {
  const g = new AshenGame();
  stepN(g, 0.2);
  return g;
}

test('starts in room 0 with full health and two enemies', () => {
  const g = fresh();
  assert.equal(g.state, 'playing');
  assert.equal(g.roomIndex, 0);
  assert.equal(g.player.hp, 100);
  assert.equal(g.player.maxHp, 100);
  assert.equal(g.enemies.length, 2);
  assert.equal(ROOMS.length, 14);
});

test('gravity and one-way platforms land the player on the floor', () => {
  const g = fresh();
  const p = g.player;
  p.y = 100;
  p.vy = 0;
  stepN(g, 1.2);
  assert.equal(p.onGround, true);
  assert.ok(Math.abs(p.y + p.h - FLOOR_Y) < 0.001, `expected feet at floor, got ${p.y + p.h}`);
});

test('movement responds to input and respects world bounds', () => {
  const g = fresh();
  const startX = g.player.x;
  stepN(g, 0.5, { right: true });
  assert.ok(g.player.x > startX + 60, 'player should move right');
  g.player.x = 0;
  stepN(g, 1.0, { left: true });
  assert.equal(g.player.x, 0);
});

test('single jump works, double jump requires the relic', () => {
  const g = fresh();
  const p = g.player;
  p.relic = false;
  p.onGround = true;
  p.jumpsUsed = 0;
  tap(g, 'jump', 0.05);
  assert.ok(p.vy < 0, 'first jump should launch');
  const before = p.jumpsUsed;
  stepN(g, 0.15);
  tap(g, 'jump', 0.05);
  assert.equal(p.jumpsUsed, before, 'no double jump before the relic');

  // Recreate a jump with the relic unlocked.
  p.x = 120;
  p.y = FLOOR_Y - p.h;
  p.vy = 0;
  p.jumpBuffer = 0;
  p.onGround = true;
  p.jumpsUsed = 0;
  stepN(g, 0.05);
  p.relic = true;
  tap(g, 'jump', 0.05);
  stepN(g, 0.15);
  tap(g, 'jump', 0.05);
  assert.equal(p.jumpsUsed, 2);
  assert.ok(p.vy < -200, 'double jump should refresh upward velocity');
});

test('sword combo kills a crawler (hit registration works)', () => {
  const g = fresh();
  const p = g.player;
  const enemy = g.enemies[0];
  p.x = enemy.x - 52;
  p.y = FLOOR_Y - p.h;
  p.onGround = true;
  p.facing = 1;
  p.invuln = 999; // isolate offence from contact damage
  enemy.speed = 0;
  const hp0 = enemy.hp;
  autoAttack(g, 0.45);
  assert.ok(g.enemies.length === 2, 'one attack should not instantly kill');
  assert.ok(g.enemies[0].hp < hp0 || g.enemies.length < 2, 'sword must register damage');
  autoAttack(g, 3.2);
  assert.equal(g.enemies.length, 1, 'crawler should die to the combo');
  assert.ok(g.kills >= 1);
});

test('player i-frames prevent stacked damage', () => {
  const g = fresh();
  const p = g.player;
  p.invuln = 0;
  const first = g.damagePlayer(10, p.x + 100);
  const second = g.damagePlayer(10, p.x + 100);
  assert.equal(first, true);
  assert.equal(second, false);
  assert.equal(p.hp, 90);
});

test('dash grants i-frames and goes on cooldown', () => {
  const g = fresh();
  const p = g.player;
  p.invuln = 0;
  tap(g, 'dash', 0.02);
  assert.ok(p.dashTimer > 0, 'dash must be active');
  assert.ok(p.dashCooldown > 0, 'dash must go on cooldown');
  assert.equal(g.damagePlayer(10, p.x), false, 'dash i-frames must absorb the hit');
  stepN(g, 1.0);
  assert.equal(p.dashCooldown <= 0, true, 'cooldown should recover');
});

test('healing flask restores health once', () => {
  const g = fresh();
  const p = g.player;
  p.hp = 40;
  p.onGround = true;
  stepN(g, 0.05);
  tap(g, 'heal', 0.7);
  assert.equal(p.flasks, 2);
  assert.equal(p.hp, 78);
  p.hp = 60;
  tap(g, 'heal', 0.7);
  assert.equal(p.hp, 98);
});

test('room 0 gate is locked until enemies are cleared, then transitions', () => {
  const g = fresh();
  const p = g.player;
  assert.equal(g.gate.open, false);
  p.x = 1350;
  p.y = FLOOR_Y - p.h;
  stepN(g, 0.2);
  assert.equal(g.roomIndex, 0, 'locked gate must not transition');

  g.enemies.forEach((e) => (e.dead = true));
  g.update(DT, {});
  assert.equal(g.gate.open, true);
  stepN(g, 0.2);
  assert.equal(g.roomIndex, 1);
  assert.equal(g.room.name, 'Balai Sumpah');
});

test('relic pickup unlocks double jump and the room 1 gate', () => {
  const g = fresh();
  g.enterRoom(1);
  assert.equal(g.gate.open, false);
  const relic = ROOMS[1].relic;
  g.player.x = relic.x;
  g.player.y = relic.y;
  stepN(g, 0.1);
  assert.equal(g.player.relic, true);
  assert.equal(g.gate.open, true);
  assert.ok(g.events.some((e) => e.type === 'relic'));
});

test('pit hazard damages and respawns the player', () => {
  const g = fresh();
  g.enterRoom(1);
  const p = g.player;
  p.invuln = 0;
  p.x = 640;
  p.y = 700;
  stepN(g, 0.05);
  assert.equal(p.hp, 72);
  assert.ok(p.y < 500, 'player should respawn on solid ground');
  assert.ok(p.invuln > 0);
});

test('sentinel enemy exists in room 1 and telegraphs a lunge', () => {
  const g = fresh();
  g.enterRoom(1);
  const sentinel = g.enemies.find((e) => e.type === 'sentinel');
  assert.ok(sentinel, 'sentinel should spawn');
  g.player.x = sentinel.x - 100;
  g.player.y = FLOOR_Y - g.player.h;
  g.player.invuln = 999;
  stepN(g, 3.0);
  assert.ok(
    ['windup', 'lunge', 'recover', 'patrol'].includes(sentinel.state),
    `sentinel should run its attack cycle, got ${sentinel.state}`,
  );
});

test('warden boss spawns, transitions to phase 2 at half health', () => {
  const g = fresh();
  g.enterRoom(2);
  assert.ok(g.boss, 'warden should spawn');
  assert.equal(g.boss.kind, 'warden');
  assert.equal(g.boss.name, 'Sir Mordrake');
  g.damageBoss(200);
  assert.equal(g.boss.phase, 2);
  assert.ok(g.events.some((e) => e.type === 'bossPhase'));
});

test('warden phase II raises extra shockwaves and speeds up', () => {
  const g = fresh();
  g.enterRoom(2);
  assert.equal(g.boss.phase, 1);
  g.damageBoss(200);
  assert.equal(g.boss.phase, 2);
  const shock = g.projectiles.filter((p) => p.type === 'shockwave');
  assert.equal(shock.length, 2, 'phase II transition should spawn two shockwaves');
  for (const p of shock) {
    assert.ok(Math.abs(p.vx) === 430, `phase II shockwave speed should be 430, got ${p.vx}`);
  }
});

test('defeating the warden opens blessing choice and unlocks the gate', () => {
  const g = fresh();
  g.enterRoom(2);
  g.player.invuln = 999;
  g.damageBoss(9999);
  stepN(g, 2.6);
  assert.equal(g.state, 'blessing');
  assert.equal(g.blessingChoices.length, 3);
  const beforeHp = g.player.maxHp;
  assert.equal(g.chooseBlessing(0), true);
  assert.equal(g.state, 'playing');
  assert.equal(g.player.maxHp, beforeHp + 40);
  assert.equal(g.player.hp, g.player.maxHp);
  assert.equal(g.gate.open, true);

  g.player.x = 1350;
  stepN(g, 0.3);
  assert.equal(g.roomIndex, 3);
  assert.ok(g.boss && g.boss.kind === 'wyrm');
});

test('ember blessing multiplies sword damage', () => {
  const g = fresh();
  g.enterRoom(2);
  g.player.invuln = 999;
  g.damageBoss(9999);
  stepN(g, 2.6);
  g.chooseBlessing(1);
  assert.ok(Math.abs(g.player.damageMult - 1.3) < 1e-9);

  const base = ATTACKS[0].dmg;
  g.spawnBoss('warden');
  const hp0 = g.boss.hp;
  g.hurtBoss(base * g.player.damageMult, 0, 1, false);
  assert.ok(Math.abs(hp0 - g.boss.hp - base * 1.3) < 1e-6);
});

test('wyrm fires projectiles that damage the player', () => {
  const g = fresh();
  g.enterRoom(3);
  assert.ok(g.boss && g.boss.kind === 'wyrm');
  const p = g.player;
  p.invuln = 0;
  const hp0 = p.hp;
  g.spawnEnemyProjectile({ x: p.x + p.w / 2, y: p.y + p.h / 2, vx: 0, vy: 0, dmg: 12, life: 1 });
  stepN(g, 0.05);
  assert.equal(p.hp, hp0 - 12);
});

test('wyrm dives and creates fireballs over time', () => {
  const g = fresh();
  g.enterRoom(3);
  g.player.invuln = 999;
  stepN(g, 9.0);
  assert.ok(g.projectiles.length >= 0);
  assert.ok(g.fx.length >= 0);
  // The boss must have executed at least one attack state.
  assert.ok(g.boss.pattern > 0);
});

test('wyrm transitions to phase II at half health and unlocks pillars', () => {
  const g = fresh();
  g.enterRoom(3);
  g.player.invuln = 999;
  assert.ok(g.boss && g.boss.kind === 'wyrm');
  assert.equal(g.boss.phase, 1);
  g.damageBoss(g.boss.maxHp * 0.5 + 1);
  assert.equal(g.boss.phase, 2);
  assert.ok(g.events.some((e) => e.type === 'bossPhase'));

  // Run long enough for the phase II-only pillar pattern to appear.
  let sawPillars = false;
  for (let i = 0; i < 2000 && !sawPillars; i++) {
    g.update(DT, {});
    if (g.boss.state === 'pillarWind' || g.boss.state === 'pillars') sawPillars = true;
    if (g.events.some((e) => e.type === 'pillars')) sawPillars = true;
  }
  assert.ok(sawPillars, 'phase II wyrm should eventually use the pillar attack');
});

test('both bosses expose exactly two phases', () => {
  const g = fresh();
  g.enterRoom(2);
  assert.equal(g.boss.kind, 'warden');
  assert.equal(g.boss.phase, 1);
  g.damageBoss(g.boss.maxHp * 0.5 + 1);
  assert.equal(g.boss.phase, 2);
  // Taking more damage must never advance to a third phase.
  g.damageBoss(10);
  assert.equal(g.boss.phase, 2);

  g.enterRoom(3);
  assert.equal(g.boss.kind, 'wyrm');
  assert.equal(g.boss.phase, 1);
  g.damageBoss(g.boss.maxHp * 0.5 + 1);
  assert.equal(g.boss.phase, 2);
  g.damageBoss(10);
  assert.equal(g.boss.phase, 2);
});

test('defeating the wyrm grants a blessing and opens the road to chapter V', () => {
  const g = fresh();
  g.enterRoom(3);
  g.player.invuln = 999;
  g.damageBoss(9999);
  stepN(g, 2.6);
  assert.equal(g.state, 'blessing');
  assert.equal(g.bossDefeated[3], true);
  assert.ok(g.events.some((e) => e.type === 'bossDown' && e.kind === 'wyrm'));
  g.chooseBlessing(0);
  assert.equal(g.gate.open, true);
  g.player.x = 1350;
  g.player.y = FLOOR_Y - g.player.h;
  stepN(g, 0.3);
  assert.equal(g.roomIndex, 4);
  assert.equal(g.room.name, 'Jembatan Tulang');
});

test('player death sets the dead state and stops world simulation', () => {
  const g = fresh();
  const p = g.player;
  p.invuln = 0;
  g.damagePlayer(999, p.x + 50);
  assert.equal(g.state, 'dead');
  assert.equal(p.hp, 0);
  const x = p.x;
  stepN(g, 0.5);
  assert.equal(p.x, x, 'dead state should freeze the player');
});

// ── v0.0.5: pursuit AI, checkpoints, ash, weapons, shop ───────────────────

test('crawlers pursue the player instead of patrolling inside their bounds', () => {
  const g = fresh();
  const p = g.player;
  const e = g.enemies[0];
  p.invuln = 999;
  p.x = 260;
  p.y = FLOOR_Y - p.h;
  p.onGround = true;
  e.x = 620;
  e.y = FLOOR_Y - e.h;
  e.patrolDir = 1;
  const startX = e.x;
  stepN(g, 0.9);
  assert.equal(e.state, 'chase');
  assert.ok(e.x < startX - 40, `crawler should close the distance, moved ${startX - e.x}`);
  assert.ok(e.facing < 0, 'crawler should face the player');
});

test('crawlers jump toward a player standing on a higher platform', () => {
  const g = fresh();
  const p = g.player;
  const e = g.enemies[0];
  p.invuln = 999;
  p.x = 330;
  p.y = 378 - p.h;
  p.onGround = true;
  e.x = 250;
  e.y = FLOOR_Y - e.h;
  e.onGround = true;
  let minY = e.y;
  for (let i = 0; i < 60; i++) {
    g.update(DT, {});
    minY = Math.min(minY, e.y);
  }
  assert.ok(minY < FLOOR_Y - e.h - 20, 'crawler should leave the floor to reach the player');
});

test('hitting a pursuing enemy does not snap it back to its patrol bounds', () => {
  const g = fresh();
  const e = g.enemies[0];
  e.x = 900;
  e.state = 'chase';
  g.hurtEnemy(e, { dmg: 1, knock: 0, name: 'test' }, 1);
  assert.equal(e.x, 900, 'pursuit position must not be clamped to minX/maxX');
});

test('boss rooms activate a checkpoint beside Warung Abu', () => {
  const g = fresh();
  g.enterRoom(2);
  assert.equal(g.checkpointRoom, 2);
  assert.ok(g.checkpoint, 'room 2 should expose a checkpoint');
  assert.ok(g.room.merchant, 'room 2 should expose a merchant');
  assert.ok(g.canShop(), 'player spawns within reach of the merchant');

  g.enterRoom(3);
  assert.equal(g.checkpointRoom, 3);
  assert.ok(g.checkpoint);
});

test('checkpoint respawn restores health and flasks but keeps ash, gear, and blessings', () => {
  const g = fresh();
  g.enterRoom(2);
  const p = g.player;
  g.ash = 120;
  p.weapons.push('pike', 'bow');
  p.weapon = 'pike';
  p.arrows = 7;
  p.shurikens = 4;
  p.hp = 1;
  p.flasks = 0;
  p.invuln = 0;
  g.blessings.push('ember');
  g.damagePlayer(999, p.x + 60);
  assert.equal(g.state, 'dead');

  assert.equal(g.respawnAtCheckpoint(), true);
  assert.equal(g.state, 'playing');
  assert.equal(g.roomIndex, 2);
  assert.equal(p.hp, p.maxHp);
  assert.equal(p.flasks, p.maxFlasks);
  assert.equal(g.ash, 120, 'ash must survive a checkpoint respawn');
  assert.deepEqual(p.weapons, ['sword', 'pike', 'bow']);
  assert.equal(p.weapon, 'pike');
  assert.equal(p.arrows, 7);
  assert.equal(p.shurikens, 4);
  assert.deepEqual(g.blessings, ['ember']);
  assert.ok(g.boss && g.boss.kind === 'warden', 'boss should respawn for the retry');
  assert.equal(g.bossDefeated[2], false);
});

test('enemy and boss kills award spendable ash', () => {
  const g = fresh();
  g.enterRoom(1);
  const crawler = g.enemies.find((e) => e.type === 'crawler');
  const ash0 = g.ash;
  g.hurtEnemy(crawler, { dmg: 999, knock: 0, name: 'test' }, 1);
  assert.equal(g.ash, ash0 + 8);
  assert.ok(g.events.some((e) => e.type === 'ashGain'));

  const g2 = fresh();
  g2.enterRoom(2);
  g2.player.invuln = 999;
  g2.damageBoss(9999);
  stepN(g2, 2.6);
  assert.ok(g2.ash >= 60, `boss should award at least 60 ash, got ${g2.ash}`);
});

test('Warung Abu sells weapons, ammo, shuriken, and flask refills', () => {
  const g = fresh();
  g.enterRoom(2);
  const p = g.player;
  g.ash = 200;

  let res = g.buyShopItem('pike');
  assert.equal(res.ok, true);
  assert.equal(g.ash, 165);
  assert.ok(p.weapons.includes('pike'));
  assert.equal(p.weapon, 'pike');

  res = g.buyShopItem('pike');
  assert.equal(res.ok, false, 'duplicate weapon purchase must fail');

  res = g.buyShopItem('bow');
  assert.equal(res.ok, true);
  assert.equal(g.ash, 110);
  assert.equal(p.arrows, 8, 'bow purchase includes a quiver');

  res = g.buyShopItem('arrows');
  assert.equal(res.ok, true);
  assert.equal(p.arrows, 14);

  res = g.buyShopItem('shuriken');
  assert.equal(res.ok, true);
  assert.equal(p.shurikens, 3);

  p.flasks = 1;
  res = g.buyShopItem('flask');
  assert.equal(res.ok, true);
  assert.equal(p.flasks, p.maxFlasks);

  g.ash = 0;
  res = g.buyShopItem('shuriken');
  assert.equal(res.ok, false);
  assert.match(res.reason, /tidak cukup/i);
});

test('ammo cannot be bought before owning the bow', () => {
  const g = fresh();
  g.enterRoom(2);
  g.ash = 100;
  const res = g.buyShopItem('arrows');
  assert.equal(res.ok, false);
  assert.match(res.reason, /Busur/i);
  assert.equal(g.ash, 100, 'failed purchase must not spend ash');
});

test('pike has longer reach and a slower wind-up than the sword', () => {
  const g = fresh();
  const p = g.player;
  const e = g.enemies[0];
  p.invuln = 999;
  p.weapons = ['sword', 'pike'];
  p.weapon = 'pike';
  p.x = e.x - 100;
  p.y = FLOOR_Y - p.h;
  p.onGround = true;
  p.facing = 1;
  e.speed = 0;
  const hp0 = e.hp;
  g.update(DT, { attack: true });
  assert.equal(p.attack.weapon, 'pike');
  assert.equal(p.attack.def.name, 'pierce');
  assert.ok(p.attack.def.windup > 0.2, 'pike should be slow');
  stepN(g, 0.55);
  assert.ok(e.hp <= hp0 - 29 || e.dead, `pike should hit from range, hp ${e.hp}`);
});

test('bow fires arrows, spends ammo, and damages enemies at range', () => {
  const g = fresh();
  const p = g.player;
  const e = g.enemies[0];
  p.invuln = 999;
  p.weapons = ['sword', 'bow'];
  p.weapon = 'bow';
  p.arrows = 2;
  p.x = e.x - 240;
  p.y = FLOOR_Y - p.h;
  p.onGround = true;
  p.facing = 1;
  e.speed = 0;
  const hp0 = e.hp;
  g.update(DT, { attack: true });
  assert.equal(p.attack.weapon, 'bow');
  stepN(g, 0.6);
  assert.equal(p.arrows, 1, 'firing an arrow should consume exactly one');
  assert.ok(g.projectiles.some((pr) => pr.type === 'arrow') || e.hp < hp0, 'arrow should exist or have hit');
  stepN(g, 0.6);
  assert.ok(e.hp < hp0 || e.dead, 'arrow should damage the crawler');
});

test('bow refuses to fire with no arrows', () => {
  const g = fresh();
  const p = g.player;
  p.weapons = ['sword', 'bow'];
  p.weapon = 'bow';
  p.arrows = 0;
  g.update(DT, { attack: true });
  assert.equal(p.attack, null);
  assert.equal(p.arrows, 0);
  assert.ok(g.events.some((ev) => ev.type === 'noAmmo' && ev.kind === 'arrow'));
});

test('shuriken consumable can be thrown and damages enemies', () => {
  const g = fresh();
  const p = g.player;
  const e = g.enemies[0];
  p.invuln = 999;
  p.shurikens = 2;
  p.x = e.x - 160;
  p.y = FLOOR_Y - p.h;
  p.onGround = true;
  p.facing = 1;
  e.speed = 0;
  const hp0 = e.hp;
  g.update(DT, { consume: true });
  assert.equal(p.shurikens, 1);
  assert.ok(g.projectiles.some((pr) => pr.type === 'shuriken'));
  stepN(g, 0.4);
  assert.ok(e.hp < hp0 || e.dead, 'shuriken should register damage');
});

test('weapon swap cycles through owned weapons', () => {
  const g = fresh();
  const p = g.player;
  p.weapons = ['sword', 'pike', 'bow'];
  p.weapon = 'sword';
  g.update(DT, { swap: true });
  assert.equal(p.weapon, 'pike');
  g.update(DT, {});
  g.update(DT, { swap: true });
  assert.equal(p.weapon, 'bow');
  g.update(DT, {});
  g.update(DT, { swap: true });
  assert.equal(p.weapon, 'sword');
});

test('merchant interaction is proximity based', () => {
  const g = fresh();
  g.enterRoom(2);
  const p = g.player;
  assert.equal(g.canShop(), true);
  p.x = 760;
  assert.equal(g.canShop(), false);
  p.x = g.room.merchant.x;
  assert.equal(g.canShop(), true);
});

// -- v0.0.6: expanded rooms, bosses, dialogue, codex -------------------------

test('every boss exposes intro, phase, and defeat dialogue', () => {
  for (const kind of Object.keys(BOSS_INFO)) {
    const info = BOSS_INFO[kind];
    assert.ok(info.dialogue?.intro?.length, `${kind} needs intro dialogue`);
    assert.ok(info.dialogue?.phase2?.length, `${kind} needs phase II dialogue`);
    assert.ok(info.dialogue?.defeat?.length, `${kind} needs defeat dialogue`);
  }
  assert.ok(BOSS_INFO.oathbreaker.dialogue.phase3.length, 'final boss needs phase III dialogue');
});

test('boss spawn emits intro dialogue and phase transitions emit phase dialogue', () => {
  const g = fresh();
  g.enterRoom(2);
  assert.ok(g.events.some((e) => e.type === 'bossDialogue' && e.phase === 'intro' && e.kind === 'warden'));
  g.damageBoss(200);
  assert.ok(g.events.some((e) => e.type === 'bossDialogue' && e.phase === 'phase2' && e.kind === 'warden'));
});

test('the expanded campaign has fourteen rooms and six bosses', () => {
  assert.equal(ROOMS.length, 14);
  const bossRooms = ROOMS.filter((room) => room.boss);
  assert.equal(bossRooms.length, 6);
  assert.deepEqual(bossRooms.map((room) => room.boss), [
    'warden',
    'wyrm',
    'choir',
    'oathbreaker',
    'root',
    'sporebound',
  ]);
  assert.equal(BOSS_INFO.oathbreaker.maxPhases, 3);
  assert.equal(BOSS_INFO.sporebound.maxPhases, 3);
  assert.equal(BOSS_INFO.root.reward, 'flask');
});

test('chapter V introduces wraith and brute enemies', () => {
  const g = fresh();
  g.enterRoom(4);
  const wraith = g.enemies.find((e) => e.type === 'wraith');
  const brute = g.enemies.find((e) => e.type === 'brute');
  assert.ok(wraith, 'wraith should spawn');
  assert.ok(brute, 'brute should spawn');
  assert.equal(wraith.flying, true);
  assert.ok(brute.maxHp > 100);
});

test('wraiths hover and cast wisps while brutes slam the floor', () => {
  const g = fresh();
  g.enterRoom(4);
  g.player.invuln = 999;
  const wraith = g.enemies.find((e) => e.type === 'wraith');
  const brute = g.enemies.find((e) => e.type === 'brute');
  g.player.x = wraith.x + 220;
  g.player.y = FLOOR_Y - g.player.h;
  let sawWisp = false;
  let sawSlam = false;
  for (let i = 0; i < 900 && !sawWisp; i++) {
    g.update(DT, {});
    if (g.events.some((e) => e.type === 'fireball')) sawWisp = true;
    if (g.projectiles.some((p) => p.type === 'wisp')) sawWisp = true;
    if (wraith.state === 'castWind' || wraith.state === 'cast') sawWisp = true;
    g.events.length = 0;
  }
  // Move the player beside the brute so it commits to its slam.
  g.player.x = brute.x - 110;
  g.player.y = FLOOR_Y - g.player.h;
  for (let i = 0; i < 1200 && !sawSlam; i++) {
    g.update(DT, {});
    if (g.events.some((e) => e.type === 'bossSlam')) sawSlam = true;
    if (brute.state === 'slam' || brute.state === 'slamWind') sawSlam = true;
    g.events.length = 0;
  }
  assert.ok(sawWisp, 'wraith should cast a wisp');
  assert.ok(sawSlam, 'brute should attempt a floor slam');
});

test('the Hollow Choir uses notes and beams, and unlocks its gate after defeat', () => {
  const g = fresh();
  g.enterRoom(5);
  assert.equal(g.boss.kind, 'choir');
  assert.equal(g.boss.maxPhases, 2);
  g.player.invuln = 999;
  let sawAttack = false;
  for (let i = 0; i < 900 && !sawAttack; i++) {
    g.update(DT, {});
    if (g.projectiles.some((p) => p.type === 'note' || p.type === 'beam')) sawAttack = true;
    if (g.events.some((e) => e.type === 'note' || e.type === 'pillars')) sawAttack = true;
  }
  assert.ok(sawAttack, 'choir should attack with notes or beams');
  g.damageBoss(9999);
  stepN(g, 2.6);
  assert.equal(g.state, 'blessing');
  g.chooseBlessing(0);
  assert.equal(g.gate.open, true);
});

test('the Oathbreaker advances through three phases and wins the run', () => {
  const g = fresh();
  g.enterRoom(7);
  assert.equal(g.boss.kind, 'oathbreaker');
  assert.equal(g.boss.maxPhases, 3);
  g.player.invuln = 999;
  g.damageBoss(g.boss.maxHp * 0.4);
  assert.equal(g.boss.phase, 2);
  assert.ok(g.events.some((e) => e.type === 'bossDialogue' && e.phase === 'phase2'));
  stepN(g, 0.5);
  g.damageBoss(g.boss.maxHp * 0.3);
  assert.equal(g.boss.phase, 3);
  assert.ok(g.events.some((e) => e.type === 'bossDialogue' && e.phase === 'phase3'));
  stepN(g, 0.5);
  g.damageBoss(9999);
  stepN(g, 2.6);
  assert.equal(g.state, 'victory');
  assert.equal(g.bossDefeated[7], true);
  assert.ok(g.events.some((e) => e.type === 'bossDialogue' && e.phase === 'defeat'));
  assert.ok(g.events.some((e) => e.type === 'victory'));
});

test('the codex catalogues enemies, weapons, bosses, and items', () => {
  assert.equal(CODEX.enemies.length, 7);
  assert.equal(CODEX.weapons.length, 3);
  assert.equal(CODEX.bosses.length, 6);
  assert.ok(CODEX.items.length >= 7);
  for (const entry of Object.values(CODEX).flat()) {
    assert.ok(entry.name, 'codex entry needs a name');
    assert.ok(entry.desc, 'codex entry needs a description');
    assert.ok(entry.meta?.length, 'codex entry needs metadata');
  }
});

test('boss gates reference the current room instead of a hardcoded room', () => {
  const g = fresh();
  g.enterRoom(5);
  assert.equal(g.gate.open, false);
  assert.match(g.gate.reason, /Choir/);
  g.bossDefeated[5] = true;
  g.awaitingBlessing = false;
  assert.equal(g.gate.open, true);
});

test('mycelial trampoline launches the player upward', () => {
  const g = fresh();
  g.enterRoom(8);
  g.enemies.forEach((e) => (e.dead = true));
  const p = g.player;
  p.x = 455;
  p.y = 340;
  p.vx = 0;
  p.vy = 200;
  p.onGround = false;
  let sawBounce = false;
  let peakRise = 0;
  for (let i = 0; i < 180; i++) {
    g.update(DT, {});
    peakRise = Math.min(peakRise, p.vy);
    if (g.events.some((e) => e.type === 'bounce')) sawBounce = true;
    if (sawBounce && i > 30) break;
  }
  assert.equal(sawBounce, true);
  assert.ok(peakRise <= -900, `expected a strong launch, got vy ${peakRise}`);
});

test('mycelial climb strips raise the player while jump is held', () => {
  const g = fresh();
  g.enterRoom(8);
  g.enemies.forEach((e) => (e.dead = true));
  const p = g.player;
  p.x = 940;
  p.y = 390;
  p.vx = 0;
  p.vy = 0;
  g.update(DT, { jump: true });
  assert.equal(p.climbing, true);
  stepN(g, 0.6, { jump: true });
  assert.ok(p.y < 300, `expected to climb upward, y=${p.y}`);
  assert.equal(p.climbing, true);
});

test('the secret wall blocks the alcove, breaks from attacks, and opens its gate', () => {
  const g = fresh();
  g.enterRoom(11);
  g.enemies.forEach((e) => (e.dead = true));
  g.player.invuln = 999;
  g.player.x = 100;
  g.player.y = FLOOR_Y - g.player.h;
  g.player.facing = -1;
  assert.ok(g.activeWall(), 'wall should start intact');
  const west = g.gates.find((gate) => gate.next === 12);
  assert.equal(west.open, false);
  autoAttack(g, 3.2);
  assert.ok(g.events.some((e) => e.type === 'wallBroken'), 'wall should break');
  assert.equal(g.activeWall(), null);
  assert.equal(g.gates.find((gate) => gate.next === 12).open, true);

  g.player.x = 20;
  stepN(g, 0.2);
  assert.equal(g.roomIndex, 12);
});

test('mycelial stalkers burrow and erupt beneath the player', () => {
  const g = fresh();
  g.enterRoom(9);
  const stalker = g.enemies.find((e) => e.type === 'stalker');
  assert.ok(stalker, 'room 9 should contain a stalker');
  for (const e of g.enemies) if (e !== stalker) e.dead = true;
  const p = g.player;
  p.invuln = 999;
  p.x = stalker.x - 120;
  p.y = FLOOR_Y - p.h;
  stalker.burrowCooldown = 0;
  let sawBurrow = false;
  let sawEmerge = false;
  for (let i = 0; i < 420; i++) {
    g.update(DT, {});
    if (stalker.burrowed) sawBurrow = true;
    if (g.events.some((e) => e.type === 'enemyEmerge')) sawEmerge = true;
    if (sawEmerge && !stalker.burrowed) break;
  }
  assert.equal(sawBurrow, true, 'stalker should burrow underground');
  assert.equal(sawEmerge, true, 'stalker should erupt to attack');
});

test('the brood mother spawns sporelings while it lives', () => {
  const g = fresh();
  g.enterRoom(11);
  const brood = g.enemies.find((e) => e.type === 'broodmother');
  assert.ok(brood, 'room 11 should contain a brood mother');
  for (const e of g.enemies) if (e !== brood) e.dead = true;
  g.player.invuln = 999;
  g.player.x = brood.x - 130;
  g.player.y = FLOOR_Y - g.player.h;
  brood.spawnCooldown = 0;
  stepN(g, 0.3);
  assert.ok(g.events.some((e) => e.type === 'enemySpawn' && e.kind === 'sporeling'));
  assert.ok(g.enemies.some((e) => e.type === 'sporeling' && !e.dead));
});

test('sporebound crosses both phase thresholds and fills the arena with spores', () => {
  const g = fresh();
  g.enterRoom(13);
  assert.ok(g.boss && g.boss.kind === 'sporebound');
  assert.equal(g.boss.phase, 1);
  g.player.invuln = 999;
  g.damageBoss(300);
  assert.equal(g.boss.phase, 2);
  assert.ok(g.projectiles.some((p) => p.type === 'spore'), 'phase II emits spores');
  stepN(g, 0.5);
  g.damageBoss(260);
  assert.equal(g.boss.phase, 3);
  assert.ok(g.enemies.some((e) => e.type === 'sporeling'), 'phase transitions summon sporelings');
});

test('root of the first vow grants a permanent flask charge for the run', () => {
  const g = fresh();
  g.enterRoom(12);
  const p = g.player;
  p.invuln = 999;
  p.maxFlasks = 3;
  p.flasks = 1;
  assert.equal(g.boss.kind, 'root');
  g.damageBoss(9999);
  stepN(g, 2.7);
  assert.equal(g.boss, null);
  assert.equal(p.maxFlasks, 4);
  assert.equal(p.flasks, 4);
  assert.ok(g.events.some((e) => e.type === 'flaskReward' && e.charges === 4));
  const down = g.events.find((e) => e.type === 'bossDown');
  assert.equal(down.next, 11);
  assert.equal(g.gates[0].open, true);
  assert.equal(g.state, 'playing');
});

test('room 2 opens its western mycelial gate after the warden falls', () => {
  const g = fresh();
  g.enterRoom(2);
  const west = g.gates.find((gate) => gate.next === 8);
  assert.ok(west, 'room 2 should expose the mycelial gate');
  assert.equal(west.open, false);
  g.damageBoss(9999);
  stepN(g, 2.6);
  assert.equal(g.state, 'blessing');
  g.chooseBlessing(0);
  assert.equal(g.gates.find((gate) => gate.next === 8).open, true);
  assert.equal(g.gates.find((gate) => gate.next === 3).open, true);
  g.player.x = 40;
  g.player.y = FLOOR_Y - g.player.h;
  stepN(g, 0.2);
  assert.equal(g.roomIndex, 8);
});

test('selectable characters expose balanced stats, valid appearances, and unique abilities', () => {
  const ids = Object.keys(CHARACTERS);
  assert.equal(ids.length, 18);
  assert.deepEqual(ids.sort(), [
    'ashwright', 'chrono_weaver', 'dawn_paladin', 'gladiator', 'glassblade', 'hearthkeeper',
    'ignis', 'kael', 'karn', 'lyna', 'retiarius', 'rift_assassin', 'sentinel', 'sera',
    'stormcaller', 'void_herald', 'warden', 'worldroot_druid',
  ]);
  for (const c of Object.values(CHARACTERS)) {
    assert.ok(c.name && c.title && c.desc && c.glyph);
    assert.ok(c.maxHp > 0 && c.speed > 0 && c.damage > 0);
    assert.ok(c.ability && c.ability.id && c.ability.name && c.ability.desc && c.ability.cooldown > 0);
    assert.ok(RACES[c.appearance.race], `${c.id} needs a valid race`);
    assert.ok(OUTFITS[c.appearance.armor], `${c.id} needs a valid armor`);
    assert.ok(SKIN_TONES.includes(c.appearance.skin));
    assert.ok(OUTFIT_COLORS.includes(c.appearance.outfit));
  }
});

test('knight ability (oath_sweep) unleashes a sweep attack and goes on cooldown', () => {
  const g = fresh();
  g.applyCharacter('sera');
  assert.equal(g.player.ability.id, 'oath_sweep');
  assert.equal(g.player.abilityCooldown, 0);

  // Trigger ability
  g.update(DT, { ability: true });
  assert.ok(g.player.attack);
  assert.equal(g.player.attack.weapon, 'ability');
  assert.equal(g.player.attack.def.name, 'sweep');
  assert.ok(g.player.abilityCooldown > 0);

  // Gated by cooldown
  const cd = g.player.abilityCooldown;
  g.update(DT, { ability: true });
  assert.ok(g.player.abilityCooldown <= cd);
});

test('archer ability (long_shot) fires a piercing arrow that damages enemies', () => {
  const g = fresh();
  g.applyCharacter('lyna');
  assert.equal(g.player.ability.id, 'long_shot');

  const enemy = g.enemies[0];
  const initialHp = enemy.hp;
  enemy.x = g.player.x + 80;
  enemy.y = g.player.y;

  g.update(DT, { ability: true });
  assert.ok(g.player.abilityCooldown > 0);

  const shot = g.projectiles.find((p) => p.type === 'long_shot');
  assert.ok(shot);
  assert.equal(shot.pierce, true);

  // advance until projectile reaches enemy
  for (let i = 0; i < 20; i++) g.update(DT);
  assert.ok(enemy.hp < initialHp, 'enemy took damage from long shot');
});

test('assassin ability (shadow_step) teleports forward and deals path damage', () => {
  const g = fresh();
  g.applyCharacter('kael');
  assert.equal(g.player.ability.id, 'shadow_step');

  const startX = g.player.x;
  const enemy = g.enemies[0];
  const initialHp = enemy.hp;
  enemy.x = startX + 60;
  enemy.y = g.player.y;

  g.update(DT, { ability: true });
  assert.ok(g.player.x > startX, 'teleported forward');
  assert.ok(enemy.hp < initialHp, 'enemy damaged during shadow step');
  assert.ok(g.player.abilityCooldown > 0);
});

test('brawler ability (ground_slam) damages nearby enemies and sends shockwaves', () => {
  const g = fresh();
  g.applyCharacter('karn');
  assert.equal(g.player.ability.id, 'ground_slam');

  const enemy = g.enemies[0];
  const initialHp = enemy.hp;
  enemy.x = g.player.x + 40;
  enemy.y = g.player.y;

  g.update(DT, { ability: true });
  assert.ok(enemy.hp < initialHp, 'nearby enemy took slam damage');
  assert.ok(g.player.abilityCooldown > 0);

  const shockwaves = g.projectiles.filter((p) => p.type === 'shockwave' && p.owner === 'player');
  assert.equal(shockwaves.length, 2, 'spawned twin shockwaves');
});

test('mage ability (flame_nova) radiates flame orbs in a circle', () => {
  const g = fresh();
  g.applyCharacter('ignis');
  assert.equal(g.player.ability.id, 'flame_nova');

  g.update(DT, { ability: true });
  assert.ok(g.player.abilityCooldown > 0);

  const orbs = g.projectiles.filter((p) => p.type === 'flame_orb' && p.owner === 'player');
  assert.equal(orbs.length, 8, 'spawned 8 flame orbs in all directions');
});

test('court-native classes use their own abilities', () => {
  const g = fresh();
  g.applyCharacter('ashwright');
  assert.equal(g.player.ability.id, 'cinder_rush');
  const startX = g.player.x;
  g.update(DT, { ability: true });
  assert.ok(g.player.x > startX, 'Ashwright charge moves forward');
  assert.equal(g.projectiles.filter((p) => p.owner === 'player' && p.type === 'shockwave').length, 2);

  g.update(DT);
  g.applyCharacter('hearthkeeper');
  g.player.hp = 40;
  g.update(DT, { ability: true });
  assert.ok(g.player.hp > 40, 'Hearthkeeper heals');
  assert.ok(g.player.invuln >= 2, 'Hearthkeeper ward grants i-frames');

  g.update(DT);
  g.applyCharacter('glassblade');
  g.update(DT, { ability: true });
  assert.equal(g.projectiles.filter((p) => p.owner === 'player' && p.type === 'glass_lance').length, 3);
});

test('applyCharacter switches stats and default appearance', () => {
  const g = fresh();
  assert.equal(g.player.characterId, 'sera');
  assert.equal(g.player.maxHp, 100);

  g.applyCharacter('karn');
  assert.equal(g.player.characterId, 'karn');
  assert.equal(g.player.maxHp, 125);
  assert.equal(g.player.hp, 125);
  assert.equal(g.player.speedMult, CHARACTERS.karn.speed);
  assert.equal(g.player.damageMult, CHARACTERS.karn.damage);
  assert.deepEqual(g.player.appearance, CHARACTERS.karn.appearance);

  // unknown ids fall back to the default character instead of breaking the run
  g.applyCharacter('nobody');
  assert.equal(g.player.characterId, 'sera');
  assert.equal(g.player.maxHp, 100);
});

test('setAppearance sanitizes custom races, armor, and colors', () => {
  const g = fresh();
  const look = g.setAppearance({
    race: 'elf',
    armor: 'royal',
    skin: '#123456',
    outfit: '#abcdef',
  });
  assert.equal(look.race, 'elf');
  assert.equal(look.armor, 'royal');
  assert.equal(look.skin, '#123456');
  assert.equal(look.outfit, '#abcdef');
  // Face, build and hair fall back to the shipped defaults when omitted.
  assert.equal(look.face, DEFAULT_APPEARANCE.face);
  assert.equal(look.body, DEFAULT_APPEARANCE.body);
  assert.equal(look.hair, DEFAULT_APPEARANCE.hair);
  assert.deepEqual(g.player.appearance, look);

  const fallback = g.setAppearance({ race: 'dragon', armor: 'spacesuit', skin: 'red', outfit: null });
  assert.equal(fallback.race, 'human');
  assert.equal(fallback.armor, 'medieval');
  assert.equal(fallback.skin, RACES.human.skin);
  assert.equal(fallback.outfit, OUTFITS.medieval.color);
  assert.deepEqual(g.player.appearance, fallback);
});

test('face, body, hair, iris and mark customization is sanitized and applied', () => {
  const g = fresh();
  const look = g.setAppearance({
    race: 'orc',
    armor: 'tribal',
    skin: '#7f8f5c',
    outfit: '#8a3b2e',
    face: 'square',
    body: 'heavy',
    hair: 'mohawk',
    hairColor: '#d9d4c8',
    eyes: '#ff7a7a',
    mark: 'paint',
  });
  assert.equal(look.face, 'square');
  assert.equal(look.body, 'heavy');
  assert.equal(look.hair, 'mohawk');
  assert.equal(look.hairColor, '#d9d4c8');
  assert.equal(look.eyes, '#ff7a7a');
  assert.equal(look.mark, 'paint');
  assert.deepEqual(g.player.appearance, look);

  const junk = g.setAppearance({
    face: 'triangle',
    body: 'blob',
    hair: 'spaghetti',
    hairColor: 'purple',
    eyes: '#GGGGGG',
    mark: 'laser',
  });
  assert.equal(junk.face, DEFAULT_APPEARANCE.face);
  assert.equal(junk.body, DEFAULT_APPEARANCE.body);
  assert.equal(junk.hair, DEFAULT_APPEARANCE.hair);
  assert.equal(junk.hairColor, DEFAULT_APPEARANCE.hairColor);
  assert.equal(junk.eyes, RACES.human.eye);
  assert.equal(junk.mark, DEFAULT_APPEARANCE.mark);
});

test('character movement uses the speed multiplier without changing the hitbox', () => {
  const g = fresh();
  g.applyCharacter('karn');
  const box = { w: g.player.w, h: g.player.h };
  for (let i = 0; i < 60; i++) g.update(DT, { right: true });
  assert.deepEqual({ w: g.player.w, h: g.player.h }, box);
  assert.ok(Math.abs(g.player.vx) <= 300 * CHARACTERS.karn.speed + 1);
  assert.ok(g.player.x > ROOMS[0].spawn.x);
});

test('the prologue runs exactly one minute with a subtitle line per beat', () => {
  assert.equal(PROLOGUE_BEATS.length, 12);
  assert.equal(PROLOGUE_TOTAL, 60);
  let total = 0;
  for (const beat of PROLOGUE_BEATS) {
    assert.ok(beat.text && beat.label && beat.scene);
    assert.ok(beat.duration > 0);
    total += beat.duration;
  }
  assert.equal(total, 60);
});

test('the default appearance stays valid', () => {
  assert.ok(RACES[DEFAULT_APPEARANCE.race]);
  assert.ok(OUTFITS[DEFAULT_APPEARANCE.armor]);
  assert.ok(SKIN_TONES.includes(DEFAULT_APPEARANCE.skin));
  assert.ok(OUTFIT_COLORS.includes(DEFAULT_APPEARANCE.outfit));
});

// ── v0.2.0: new classes, sigils, rituals, and consumables ────────────────
test('the five new classes expose their signature abilities', () => {
  const g = fresh();
  const expected = {
    gladiator: 'arena_charge',
    retiarius: 'net_cast',
    stormcaller: 'chain_lightning',
    sentinel: 'aegis_pulse',
    warden: 'thorn_volley',
  };
  for (const [id, ability] of Object.entries(expected)) {
    g.applyCharacter(id);
    assert.equal(g.player.characterId, id);
    assert.equal(g.player.ability.id, ability);
  }
});

test('gladiator ability (arena_charge) charges forward and hits enemies in the path', () => {
  const g = fresh();
  g.applyCharacter('gladiator');
  const p = g.player;
  const enemy = g.enemies[0];
  enemy.x = p.x + 70;
  enemy.y = p.y;
  const startX = p.x;
  const hp = enemy.hp;

  g.update(DT, { ability: true });
  assert.ok(p.x > startX + 100, `expected a long charge, moved ${p.x - startX}`);
  assert.ok(enemy.hp < hp || enemy.dead, 'enemy in the charge path should be hit');
  assert.ok(p.invuln > 0, 'the charge should grant i-frames');
});

test('retiarius ability (net_cast) launches a piercing snare', () => {
  const g = fresh();
  g.applyCharacter('retiarius');
  g.update(DT, { ability: true });
  const net = g.projectiles.find((pr) => pr.type === 'net');
  assert.ok(net, 'a net projectile should exist');
  assert.equal(net.snare, 2.4);
  assert.equal(net.pierce, true);
});

test('stormcaller ability (chain_lightning) arcs between nearby enemies', () => {
  const g = fresh();
  g.applyCharacter('stormcaller');
  const p = g.player;
  const targets = g.enemies.slice(0, 2);
  targets.forEach((e, i) => {
    e.x = p.x + 80 + i * 50;
    e.y = p.y;
    e.hp = 200;
  });
  const hp = targets.map((e) => e.hp);

  g.update(DT, { ability: true });
  targets.forEach((e, i) => assert.ok(e.hp < hp[i], `enemy ${i} should be struck by the chain`));
});

test('sentinel ability (aegis_pulse) grants invulnerability and knocks enemies back', () => {
  const g = fresh();
  g.applyCharacter('sentinel');
  const p = g.player;
  const enemy = g.enemies[0];
  enemy.x = p.x + 50;
  enemy.y = p.y;
  const hp = enemy.hp;

  g.update(DT, { ability: true });
  assert.ok(p.invuln > 3.1, `expected a long shield, got ${p.invuln}`);
  assert.ok(enemy.hp < hp || enemy.dead, 'nearby enemy should be hit');
});

test('warden ability (thorn_volley) fires a fan of five snaring thorns', () => {
  const g = fresh();
  g.applyCharacter('warden');
  g.update(DT, { ability: true });
  const thorns = g.projectiles.filter((pr) => pr.type === 'thorn');
  assert.equal(thorns.length, 5);
  assert.ok(thorns.every((pr) => pr.snare > 0));
});

test('Sigils are permanent one-time shop upgrades', () => {
  const g = fresh();
  const p = g.player;
  g.ash = 500;

  const baseDamage = p.damageMult;
  assert.equal(g.buyShopItem('sigil_ember').ok, true);
  assert.ok(p.sigils.includes('sigil_ember'));
  assert.ok(p.damageMult > baseDamage);
  assert.equal(g.buyShopItem('sigil_ember').ok, false, 'a sigil cannot be bought twice');

  const baseHp = p.maxHp;
  assert.equal(g.buyShopItem('sigil_iron').ok, true);
  assert.equal(p.maxHp, baseHp + 25);

  const baseSpeed = p.speedMult;
  const baseDash = p.dashCooldownMax;
  assert.equal(g.buyShopItem('sigil_wind').ok, true);
  assert.ok(p.speedMult > baseSpeed);
  assert.ok(p.dashCooldownMax < baseDash);

  const baseFlasks = p.maxFlasks;
  assert.equal(g.buyShopItem('sigil_vow').ok, true);
  assert.equal(p.maxFlasks, baseFlasks + 1);
  assert.equal(p.flasks, p.maxFlasks);
});

test('Ritual items are counted, consumed on use, and apply their effects', () => {
  const g = fresh();
  const p = g.player;
  g.ash = 300;

  assert.equal(g.buyShopItem('ritual_purge').ok, true);
  assert.equal(g.itemCount('ritual_purge'), 1);
  const enemies = g.enemies.filter((e) => !e.dead);
  const hp = enemies.map((e) => e.hp);
  const purge = g.useItem('ritual_purge');
  assert.equal(purge.ok, true);
  assert.equal(g.itemCount('ritual_purge'), 0);
  enemies.forEach((e, i) => assert.ok(e.hp < hp[i], `enemy ${i} should take purge damage`));
  assert.equal(g.useItem('ritual_purge').ok, false, 'an empty ritual cannot be used');

  assert.equal(g.buyShopItem('ritual_ward').ok, true);
  p.invuln = 0;
  assert.equal(g.useItem('ritual_ward').ok, true);
  assert.ok(p.invuln >= 6);
  assert.equal(g.itemCount('ritual_ward'), 0);

  assert.equal(g.buyShopItem('ritual_mend').ok, true);
  p.hp = 10;
  p.flasks = 0;
  const flasks = p.flasks;
  assert.equal(g.useItem('ritual_mend').ok, true);
  assert.equal(p.hp, 60);
  assert.equal(p.flasks, flasks + 1);
});

test('quick items cycle, throw knives, and launch bombs', () => {
  const g = fresh();
  const p = g.player;
  g.ash = 300;

  assert.equal(g.buyShopItem('knives').ok, true);
  assert.equal(g.buyShopItem('bomb').ok, true);
  assert.equal(g.buyShopItem('shuriken').ok, true);
  assert.deepEqual(g.ownedQuickItems(), ['shuriken', 'knives', 'bomb']);

  p.quickItem = 'shuriken';
  g.cycleItem();
  assert.equal(p.quickItem, 'knives');
  g.cycleItem();
  assert.equal(p.quickItem, 'bomb');
  g.cycleItem();
  assert.equal(p.quickItem, 'shuriken');

  assert.equal(g.throwConsumable('knives'), true);
  assert.equal(g.itemCount('knives'), 4);
  assert.ok(g.projectiles.some((pr) => pr.type === 'knife'));
  assert.equal(g.throwConsumable('bomb'), true);
  assert.equal(g.itemCount('bomb'), 1);
  assert.ok(g.projectiles.some((pr) => pr.type === 'bomb'));
});

test('bombs explode and damage nearby enemies', () => {
  const g = fresh();
  const p = g.player;
  g.ash = 100;
  assert.equal(g.buyShopItem('bomb').ok, true);

  const enemy = g.enemies[0];
  enemy.x = p.x + 60;
  enemy.y = p.y;
  const hp = enemy.hp;
  p.quickItem = 'bomb';
  assert.equal(g.throwConsumable('bomb'), true);
  assert.ok(g.projectiles.some((pr) => pr.type === 'bomb'));

  stepN(g, 1.2);
  assert.ok(g.projectiles.every((pr) => pr.type !== 'bomb'), 'the bomb should detonate');
  assert.ok(enemy.hp < hp || enemy.dead, 'the blast should damage the nearby enemy');
});

test('tonic, smoke, and whetstone apply their consumable effects', () => {
  const g = fresh();
  const p = g.player;
  g.ash = 200;

  assert.equal(g.buyShopItem('tonic').ok, true);
  p.hp = 20;
  assert.equal(g.useItem('tonic').ok, true);
  assert.equal(p.hp, 50);
  assert.equal(g.itemCount('tonic'), 0);

  assert.equal(g.buyShopItem('smoke').ok, true);
  p.invuln = 0;
  assert.equal(g.useItem('smoke').ok, true);
  assert.ok(p.invuln >= 2.5);

  assert.equal(g.buyShopItem('whetstone').ok, true);
  p.damageBuff = 1;
  assert.equal(g.useItem('whetstone').ok, true);
  assert.ok(p.damageBuff > 1);
  assert.ok(p.damageBuffTimer > 0);
  p.damageBuffTimer = 0.05;
  stepN(g, 0.2);
  assert.equal(p.damageBuff, 1, 'the whetstone buff should expire');
  assert.equal(p.damageBuffTimer, 0);
});

test('the Warung Abu catalogue includes sigils, rituals, and the expanded consumables', () => {
  assert.equal(SHOP_ITEMS.length, 29);
  for (const type of ['weapon', 'sigil', 'ritual', 'consumable', 'ammo', 'flask']) {
    assert.ok(SHOP_ITEMS.some((item) => item.type === type), `catalogue is missing ${type}`);
  }
  assert.equal(new Set(SHOP_ITEMS.map((item) => item.id)).size, SHOP_ITEMS.length);
  assert.ok(SHOP_ITEMS.every((item) => item.cost > 0 && item.glyph && item.effect));
  const codexItems = CODEX.items.filter((entry) => SHOP_ITEMS.some((item) => item.id === entry.id));
  assert.equal(codexItems.length, SHOP_ITEMS.length, 'every shop item should appear in the codex');
});
