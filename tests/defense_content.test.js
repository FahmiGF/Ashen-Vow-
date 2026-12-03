import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_ENEMY_INFO, ALL_BOSS_INFO } from '../src/core.js';
import {
  DEFENSE_DIFFICULTIES,
  DEFENSE_DIFFICULTY_BY_ID,
  DEFENSE_MUTATORS,
  DEFENSE_MUTATOR_BY_ID,
  createDefenseRng,
  resolveDefenseDifficulty,
  computeDefenseScaling,
  scaleTowerCost,
  computeWaveClearDividend,
} from '../src/defense_difficulty.js';
import {
  DEFENSE_TOWERS,
  DEFENSE_TOWER_BY_ID,
  DEFENSE_TOWER_CATEGORIES,
  DEFENSE_TOWER_ICONS,
  categorizeDefenseTower,
  defenseTowerIconSvg,
  defenseTowerIconDataUrl,
  computeDefenseTowerStats,
  computeDefenseUpgradeCost,
} from '../src/defense_towers.js';
import {
  DEFENSE_MOBS,
  DEFENSE_BOSSES,
  DEFENSE_ENEMY_INFO,
  DEFENSE_BOSS_INFO,
  EXTENDED_ALL_ENEMY_INFO,
  EXTENDED_ALL_BOSS_INFO,
  buildDefenseWaveQueue,
  previewDefenseWave,
} from '../src/defense_waves.js';

test('difficulty matrix implements Pilgrim, Vowbound, Ashborn, Riftforged, and Overdrive scaling', () => {
  assert.deepEqual(
    DEFENSE_DIFFICULTIES.map((d) => d.id),
    ['pilgrim', 'vowbound', 'ashborn', 'riftforged', 'overdrive'],
  );

  const pilgrim = computeDefenseScaling('pilgrim', { wave: 1 });
  assert.equal(pilgrim.hpScale, 0.75);
  assert.equal(pilgrim.armorOffset, -0.15);
  assert.equal(pilgrim.speedScale, 0.9);
  assert.equal(pilgrim.startingAshScale, 1.25);
  assert.equal(pilgrim.bountyScale, 1.15);
  assert.equal(pilgrim.towerCostScale, 0.9);
  assert.equal(pilgrim.sellRefundRate, 0.85);
  assert.equal(pilgrim.lives, 30);
  assert.equal(pilgrim.bossLeakLives, 5);
  assert.equal(pilgrim.bossPhases, 1);

  const vowbound = computeDefenseScaling('vowbound', { wave: 1 });
  assert.equal(vowbound.hpScale, 1.0);
  assert.equal(vowbound.armorOffset, 0);
  assert.equal(vowbound.speedScale, 1.0);
  assert.equal(vowbound.sellRefundRate, 0.75);
  assert.equal(vowbound.lives, 20);
  assert.equal(vowbound.bossLeakLives, 10);
  assert.equal(vowbound.bossPhases, 2);

  const ashborn = computeDefenseScaling('ashborn', { wave: 1 });
  assert.equal(ashborn.hpScale, 1.35);
  assert.equal(ashborn.armorOffset, 0.2);
  assert.equal(ashborn.speedScale, 1.1);
  assert.equal(ashborn.sellRefundRate, 0.7);
  assert.equal(ashborn.lives, 15);
  assert.equal(ashborn.bossLeakLives, 15);
  assert.equal(ashborn.bossPhases, 3);
  assert.equal(ashborn.bossSpawnsAdds, true);

  const riftforged = computeDefenseScaling('riftforged', { wave: 1 });
  assert.equal(riftforged.hpScale, 1.8);
  assert.equal(riftforged.armorOffset, 0.35);
  assert.ok(riftforged.mobRegenPctPer2s > 0);
  assert.equal(riftforged.speedScale, 1.2);
  assert.equal(riftforged.mixedFlanks, true);
  assert.equal(riftforged.sellRefundRate, 0.6);
  assert.equal(riftforged.lives, 10);
  assert.equal(riftforged.bossLeakDefeat, true);
  assert.equal(riftforged.bossTowerDisrupt, true);

  const odWave1 = computeDefenseScaling('overdrive', { wave: 1, mutators: [] });
  const odWave11 = computeDefenseScaling('overdrive', { wave: 11, mutators: ['armored_tide', 'silenced_spires'] });
  assert.ok(Math.abs(odWave11.hpScale / odWave1.hpScale - Math.pow(1.08, 10) * 1.15) < 1e-6);
  assert.ok(odWave11.speedScale <= 1.25);
  assert.equal(odWave11.twinLaneSurges, true);
  assert.equal(odWave11.dualBoss, true);
  assert.equal(odWave1.lives, 5);
  assert.equal(odWave11.lives, 3, 'Overdrive lives link to active mutator count (1-5)');
  assert.ok(scaleTowerCost(100, 'overdrive', { wave: 10, towersBuilt: 12 }) > scaleTowerCost(100, 'overdrive', { wave: 1, towersBuilt: 0 }));
  assert.ok(computeWaveClearDividend(12, 'overdrive') > computeWaveClearDividend(12, 'vowbound'));
});

test('mutators and legacy difficulty aliases resolve deterministically', () => {
  assert.equal(resolveDefenseDifficulty('squire').id, 'pilgrim');
  assert.equal(resolveDefenseDifficulty('knight').id, 'vowbound');
  assert.equal(resolveDefenseDifficulty('warlord').id, 'ashborn');
  assert.equal(resolveDefenseDifficulty('eternal').id, 'riftforged');
  assert.ok(DEFENSE_MUTATORS.length >= 6);
  assert.ok(DEFENSE_MUTATOR_BY_ID.armored_tide);
  assert.ok(DEFENSE_MUTATOR_BY_ID.silenced_spires);
  assert.ok(DEFENSE_MUTATOR_BY_ID.ash_famine);

  const rngA = createDefenseRng(1337);
  const rngB = createDefenseRng(1337);
  for (let i = 0; i < 20; i += 1) assert.equal(rngA(), rngB());
});

test('defense tower catalog ships 12 core towers with dual Tier-3 A/B branches and unique SVG icons', () => {
  assert.equal(DEFENSE_TOWERS.length, 12);
  assert.deepEqual(DEFENSE_TOWER_CATEGORIES, ['All', 'Single', 'AoE', 'Control', 'Support', 'Econ']);

  const expectedIds = [
    ['ash_ballista', 'Siege Rail', 'Twin Volley'],
    ['gatling_repeater', 'Overheat Rotary', 'Flak Shredder'],
    ['pyre_mortar', 'Cinder Rain', 'Thermobaric'],
    ['quake_hammer', 'Faultline', 'Shatter Pulse'],
    ['rime_spire', 'Permafrost', 'Brittle Mist'],
    ['rift_snare', 'Singularity', 'Phase Anchor'],
    ['voltaic_conduit', 'Storm Pylon', 'Arc Overload'],
    ['prism_beam', 'Refraction', 'Solar Lance'],
    ['oath_crypt', 'Bulwark Knights', 'Ashen Hounds'],
    ['bell_of_vigil', 'War Chime', 'Null Ward'],
    ['reveal_lantern', 'True Sight', 'Mark of Ash'],
    ['ash_refinery', 'Soul Forge', 'Salvage Mill'],
  ];

  const seenSvg = new Set();
  for (const [id, branchA, branchB] of expectedIds) {
    const def = DEFENSE_TOWER_BY_ID[id];
    assert.ok(def, `missing tower ${id}`);
    assert.equal(def.branches.A.name, branchA);
    assert.equal(def.branches.B.name, branchB);
    assert.ok(DEFENSE_TOWER_CATEGORIES.includes(categorizeDefenseTower(def)));
    const svg = defenseTowerIconSvg(id, 40);
    assert.match(svg, /^<svg[^>]*viewBox="0 0 40 40"/);
    assert.ok(!seenSvg.has(svg), `duplicate SVG for ${id}`);
    seenSvg.add(svg);
    assert.ok(DEFENSE_TOWER_ICONS[id].startsWith('data:image/svg+xml;utf8,'));
    assert.ok(defenseTowerIconDataUrl(id).length > 50);

    const t1 = computeDefenseTowerStats({ towerId: id, level: 1 }, def);
    const t2 = computeDefenseTowerStats({ towerId: id, level: 2 }, def);
    const t3a = computeDefenseTowerStats({ towerId: id, level: 3, branch: 'A' }, def);
    const t3b = computeDefenseTowerStats({ towerId: id, level: 3, branch: 'B' }, def);
    assert.ok(computeDefenseUpgradeCost({ towerId: id, level: 1 }, def) > 0);
    assert.ok(computeDefenseUpgradeCost({ towerId: id, level: 2 }, def) > 0);
    assert.notDeepEqual(t3a, t3b);
    if (def.damage > 0) assert.ok(t2.damage > t1.damage);
  }
});

test('10 mob archetypes and 5 defense bosses extend ALL_ENEMY_INFO & ALL_BOSS_INFO cleanly', () => {
  const catalogMobs = DEFENSE_MOBS.filter((m) => !m.hiddenFromCatalog);
  assert.equal(catalogMobs.length, 10);
  assert.equal(DEFENSE_BOSSES.length, 5);

  for (const id of [
    'cinder_mite', 'brood_husk', 'ironclad_juggernaut', 'aegis_bearer', 'veil_stalker',
    'ash_drifter', 'phase_blinker', 'choir_cantor', 'sapper_imp', 'banner_carrier',
  ]) {
    assert.ok(DEFENSE_ENEMY_INFO[id], `missing enemy info ${id}`);
    assert.ok(EXTENDED_ALL_ENEMY_INFO[id], `missing extended enemy ${id}`);
  }

  for (const id of [
    'vasska_bellwarden', 'orsella_weaver', 'malkor_siegebreaker', 'hollow_choir_twin', 'rift_sovereign',
  ]) {
    assert.ok(DEFENSE_BOSS_INFO[id], `missing boss info ${id}`);
    assert.ok(EXTENDED_ALL_BOSS_INFO[id], `missing extended boss ${id}`);
    assert.ok(DEFENSE_BOSS_INFO[id].dialogue.intro.length >= 1);
    assert.ok(DEFENSE_BOSS_INFO[id].dialogue.defeat.length >= 1);
  }

  // Ensure core.js objects were not mutated (keeps campaign/docs/voice count tests intact)
  for (const key of Object.keys(ALL_ENEMY_INFO)) assert.ok(EXTENDED_ALL_ENEMY_INFO[key]);
  for (const key of Object.keys(ALL_BOSS_INFO)) assert.ok(EXTENDED_ALL_BOSS_INFO[key]);
  assert.equal(ALL_BOSS_INFO.vasska_bellwarden, undefined);

  const preview = previewDefenseWave(9, { difficulty: 'overdrive' });
  assert.equal(preview.hasBoss, true);
  assert.ok(preview.tags.includes('Boss'));
  const odQueue = buildDefenseWaveQueue(9, { difficulty: 'overdrive' });
  assert.ok(odQueue.some((q) => q.lane === 'twin'), 'Overdrive adds twin-lane surges');
});
