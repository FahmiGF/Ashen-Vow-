import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_ROOMS,
  ALL_BOSS_INFO,
  ALL_ENEMY_INFO,
  SHOP_ITEMS,
  AshenGame,
} from '../src/core.js';
import {
  ASHFALL_ROOM_START,
  ASHFALL_ROOM_COUNT,
  ASHFALL_FACTIONS,
  ASHFALL_REGIONS,
  ASHFALL_ENEMY_INFO,
  ASHFALL_BOSS_INFO,
  ASHFALL_ROOMS,
  bossForAshfallRoom,
  defaultAshfallProgress,
  sanitizeAshfallProgress,
  ashfallUnlocked,
  recordAshfallRoom,
  recordAshfallBoss,
  ashfallSummary,
  validateAshfallRooms,
} from '../src/ashfall.js';
import {
  STORE_CROWN_PACKS,
  STORE_PAID_CLASSES,
  STORE_PAID_CONSUMABLES,
  defaultStoreProgress,
  sanitizeStoreProgress,
  checkUnlockRequirement,
  storeItemAccess,
  topUpCrowns,
  buyStoreItem,
  storeSummary,
} from '../src/store.js';
import { DIFFICULTIES, DIFFICULTY_BY_ID } from '../src/difficulty.js';

test('Arc V The Ashfall Accord appends 20 rooms (931–950), 6 enemies, and 5 bosses cleanly', () => {
  assert.equal(ASHFALL_ROOM_START, 931);
  assert.equal(ASHFALL_ROOM_COUNT, 20);
  assert.equal(ASHFALL_REGIONS.length, 4);
  assert.equal(Object.keys(ASHFALL_ENEMY_INFO).length, 6);
  assert.equal(Object.keys(ASHFALL_BOSS_INFO).length, 5);
  assert.equal(ASHFALL_ROOMS.length, 20);
  assert.equal(ALL_ROOMS.length, 951);
  assert.equal(ALL_ROOMS[931].id, 931);
  assert.equal(ALL_ROOMS[950].id, 950);
  assert.equal(ALL_ROOMS[950].boss, 'ashfall_treaty_breaker');
  for (const key of Object.keys(ASHFALL_ENEMY_INFO)) {
    assert.ok(ALL_ENEMY_INFO[key], `missing enemy ${key}`);
  }
  for (const key of Object.keys(ASHFALL_BOSS_INFO)) {
    assert.ok(ALL_BOSS_INFO[key], `missing boss ${key}`);
  }
  const check = validateAshfallRooms();
  assert.equal(check.ok, true, check.errors.join('\n'));
});

test('Arc V Faction Choice swaps the Treaty Bridge boss between Seraph Lune and Ser Varga', () => {
  assert.equal(bossForAshfallRoom(940, 'crusade'), 'ashfall_lune');
  assert.equal(bossForAshfallRoom(940, 'fallen'), 'ashfall_varga');

  const g = new AshenGame();
  g.ashfallFaction = 'crusade';
  g.loadRoom(940, true);
  assert.equal(g.boss?.kind, 'ashfall_lune');

  g.ashfallFaction = 'fallen';
  g.loadRoom(940, true);
  assert.equal(g.boss?.kind, 'ashfall_varga');
});

test('Sovereign Store blocks Paid classes/consumables with "Requirements not found" until boss/stage is achieved', () => {
  let progress = { cleared: [], bossDefeated: {}, store: defaultStoreProgress() };
  progress.store = topUpCrowns(progress, 'pack_vault').store;
  assert.equal(progress.store.crowns, 1600);

  // Without defeating Warden or clearing stages, Paid class and Paid consumable return Requirements not found
  const blockedClass = buyStoreItem(progress, 'sovereign_seraph');
  assert.equal(blockedClass.ok, false);
  assert.equal(blockedClass.reason, 'Requirements not found');

  const blockedCons = buyStoreItem(progress, 'elixir_sovereign');
  assert.equal(blockedCons.ok, false);
  assert.equal(blockedCons.reason, 'Requirements not found');

  const gBlocked = new AshenGame();
  gBlocked.ash = 500;
  assert.deepEqual(gBlocked.buyShopItem('elixir_sovereign', progress), { ok: false, reason: 'Requirements not found' });

  // After defeating Sir Mordrake & clearing 4 stages, Store allows paid unlock and Paid class equips
  progress.bossDefeated.warden = true;
  progress.cleared = [true, true, true, true];

  const buyClass = buyStoreItem(progress, 'sovereign_seraph');
  assert.equal(buyClass.ok, true);
  progress.store = buyClass.store;

  const buyCons = buyStoreItem(progress, 'elixir_sovereign');
  assert.equal(buyCons.ok, true);
  progress.store = buyCons.store;

  assert.equal(storeItemAccess('sovereign_seraph', progress).unlocked, true);
  assert.equal(storeItemAccess('elixir_sovereign', progress).unlocked, true);
  assert.ok(STORE_PAID_CLASSES.sovereign_seraph.paid);
  assert.ok(SHOP_ITEMS.some((i) => i.id === 'elixir_sovereign' && i.paid));

  // Paid class applies onto AshenGame and Paid consumable works in combat
  gBlocked.applyCharacter('sovereign_seraph');
  assert.equal(gBlocked.characterId, 'sovereign_seraph');
  assert.equal(gBlocked.player.maxHp, STORE_PAID_CLASSES.sovereign_seraph.maxHp);
  assert.equal(gBlocked.buyShopItem('elixir_sovereign', progress).ok, true);
  gBlocked.player.hp = 20;
  assert.equal(gBlocked.useItem('elixir_sovereign').ok, true);
  assert.equal(gBlocked.player.hp, 95);
  assert.ok(gBlocked.resonance >= 20);
});

test('Rebalanced difficulty profiles scale smoothly from Story/Easy through Abyssal', () => {
  assert.equal(DIFFICULTIES.length, 6);
  assert.equal(DIFFICULTY_BY_ID.story.enemyDamage, 0.5);
  assert.equal(DIFFICULTY_BY_ID.easy.enemyDamage, 0.62);
  assert.equal(DIFFICULTY_BY_ID.easy.recovery, 1.45);
  assert.equal(DIFFICULTY_BY_ID.normal.bossHp, 1);
  assert.equal(DIFFICULTY_BY_ID.hard.reward, 1.25);
  assert.equal(DIFFICULTY_BY_ID.nightmare.reward, 1.45);
  assert.equal(DIFFICULTY_BY_ID.abyssal.reward, 1.75);
});
