// Ashen Vow — Peta Kisah model tests.
// The story map is read-only: it must never touch progress, DOM or storage.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STORY_ARCS,
  STORY_ARC_BY_ID,
  STORY_CURRENT_ID,
  STORY_GLYPHS,
  STORY_GUARDIAN_ROLES,
  STORY_KIND_LABELS,
  adjacentStoryArc,
  sanitizeStoryArcId,
  searchStoryArcs,
  storyArcFor,
  storyArcGlyph,
  storyArcIndex,
  storyFinalGuardian,
  storyGlyph,
  storyGlyphSvg,
  storyGuardianRole,
  storyGuardianTally,
  storyGuardians,
  storyKindLabel,
  storyLegend,
  storyMapSummary,
  storyRoster,
  storyRoute,
  storyStatusLabel,
} from '../src/storymap.js';
import { CREDIT_ARCS } from '../src/credits.js';
import { ALL_BOSS_INFO, ALL_ROOMS } from '../src/core.js';
import { COURT_BOSS_INFO } from '../src/court.js';
import { FAIRY_BOSS_INFO } from '../src/fairy.js';
import { FALLEN_BOSS_INFO } from '../src/fallen.js';
import { CRUSADE_BOSS_INFO } from '../src/crusade.js';
import { RIFT_BOSS_INFO } from '../src/rift.js';
import { ASHFALL_BOSS_INFO } from '../src/ashfall.js';
import { UNWRITTEN_BOSS_INFO } from '../src/unwritten.js';
import { ASTRAL_BOSS_INFO } from '../src/astral.js';
import { ATLAS_BOSS_INFO } from '../src/atlas.js';
import { ECLIPSE_BOSS_INFO } from '../src/eclipse.js';
import { CISTERN_BOSS_INFO } from '../src/cistern.js';
import { LANTERN_BOSS_INFO } from '../src/lanternwake.js';
import { VEIL_BOSSES_BY_ID, VEIL_BOSS_IDS } from '../src/veil_data.js';
import { ETERNAL_BOSSES } from '../src/eternal_data.js';

test('every story arc has a unique id and readable copy', () => {
  assert.ok(STORY_ARCS.length >= 12, 'the map covers the whole campaign');

  const ids = new Set();
  for (const arc of STORY_ARCS) {
    assert.ok(arc.id && !ids.has(arc.id), `duplicate or missing id: ${arc.id}`);
    ids.add(arc.id);

    assert.ok(arc.numeral, `${arc.id} needs a numeral badge`);
    assert.ok(arc.title && arc.title.length > 2, `${arc.id} needs a title`);
    assert.ok(arc.subtitle && arc.subtitle.length > 8, `${arc.id} needs a subtitle`);
    assert.ok(arc.summary && arc.summary.length > 80, `${arc.id} needs a real summary`);
    assert.ok(Array.isArray(arc.beats) && arc.beats.length >= 3, `${arc.id} needs at least three beats`);
    assert.ok(Array.isArray(arc.cast) && arc.cast.length >= 1, `${arc.id} needs a cast`);
    assert.ok(KIND_LABELS_HAS(arc.kind), `${arc.id} has an unknown kind: ${arc.kind}`);
    assert.match(arc.color, /^#[0-9a-f]{6}$/i, `${arc.id} needs a hex colour`);
  }
});

test('the current arc is last and flagged as the newest', () => {
  const current = storyArcFor(STORY_CURRENT_ID);
  assert.ok(current, 'current arc resolves');
  assert.equal(STORY_ARCS[STORY_ARCS.length - 1].id, STORY_CURRENT_ID);
  assert.equal(storyStatusLabel(current), 'TERBARU');
  assert.equal(storyArcIndex(STORY_CURRENT_ID), STORY_ARCS.length - 1);
});

test('arc numerals follow the canonical campaign numbering', () => {
  const numeral = (id) => storyArcFor(id).numeral;
  assert.equal(numeral('arc1'), 'ARC I');
  assert.equal(numeral('fallen'), 'ARC II');
  assert.equal(numeral('crusade'), 'ARC III');
  assert.equal(numeral('rift'), 'ARC IV');
  assert.equal(numeral('astral'), 'ARC VI');
  assert.equal(numeral('eclipse'), 'ARC VIII');
  assert.equal(numeral('veil'), 'ARC IX');
  assert.equal(numeral('eternal'), 'ARC X');
  assert.equal(numeral('arc11'), 'ARC XI');
});

test('the canonical credits arcs are all represented in the story map', () => {
  for (const credit of CREDIT_ARCS) {
    const arc = STORY_ARC_BY_ID[credit.id];
    assert.ok(arc, `credits arc "${credit.id}" is missing from the story map`);
    // Numbered arcs must use the exact campaign numeral; side sagas carry
    // their own badge on purpose ("GEMA", "ATLAS", "TAMAN PERI", "PROLOG").
    if (/^ARC [IVX]+$/.test(credit.numeral)) {
      assert.equal(arc.numeral, credit.numeral, `${credit.id} numeral must match the credits`);
    }
  }
});

test('Arc IV The Rift is now unlocked and playable alongside the other arcs', () => {
  const locked = STORY_ARCS.filter((arc) => arc.kind === 'locked');
  assert.equal(locked.length, 0);
  const rift = storyArcFor('rift');
  assert.ok(rift);
  assert.equal(rift.kind, 'main');
  assert.equal(rift.bosses, 6);
  assert.equal(rift.chapters, 5);
  assert.equal(storyStatusLabel(rift), 'RILIS');
});

test('shipped arcs claim rooms that exist in ALL_ROOMS', () => {
  const roomCount = ALL_ROOMS.length;
  assert.equal(roomCount, 995, 'the room table is the reference count');

  const claims = STORY_ARCS.filter((arc) => /\d+ ruang/.test(arc.scope));
  assert.ok(claims.length >= 11);

  let total = 0;
  for (const arc of claims) {
    const count = Number(arc.scope.match(/(\d+)\s+ruang/)[1]);
    assert.ok(Number.isFinite(count) && count > 0, `${arc.id} room count is broken`);
    total += count;
  }

  // 474 authored arc rooms + 27 Arc IV Rift (874-900) + 30 Unwritten (901-930) + 20 Arc V Ashfall (931-950)
  // + 6 Frostglass (951-956) + 6 Cinder Maw (957-962) + 20 Arc VII Meridian (963-982) + 12 Arc XII Last Vow (983-994)
  // + 100 Echoes (14-113) + 100 Godfall (562-661) + 100 Frontiers (674-773) + 100 Overdrive (774-873) = 995.
  assert.equal(total, 595);
  const echoes = storyArcFor('echoes');
  assert.match(echoes.scope, /100 level/);
  assert.equal(total + 100 + 100 + 100 + 100, roomCount);
});

test('the summary counts the campaign without mutating it', () => {
  const summary = storyMapSummary();
  assert.equal(summary.total, STORY_ARCS.length);
  assert.equal(summary.locked, 0);
  assert.equal(summary.shipped, STORY_ARCS.length);
  assert.ok(summary.main >= 8);
  assert.ok(summary.bosses >= 100, 'the map totals every boss in the game');
  assert.equal(summary.current, STORY_CURRENT_ID);
  assert.equal(summary.currentIndex, STORY_ARCS.length - 1);
});

test('navigation helpers clamp instead of throwing', () => {
  assert.equal(storyArcFor('nope'), null);
  assert.equal(sanitizeStoryArcId('nope'), STORY_ARCS[0].id);
  assert.equal(sanitizeStoryArcId('fallen'), 'fallen');

  assert.equal(adjacentStoryArc('nope', 1), null);
  assert.equal(adjacentStoryArc(STORY_ARCS[0].id, -1), null);
  assert.equal(adjacentStoryArc(STORY_CURRENT_ID, 1), null);
  assert.equal(adjacentStoryArc('arc1', 1).id, 'echoes');

  assert.equal(storyKindLabel(null), '');
  assert.equal(storyStatusLabel(null), '');
});

function KIND_LABELS_HAS(kind) {
  return Object.hasOwn(STORY_KIND_LABELS, kind);
}

// ── Guardian icons ─────────────────────────────────────────────────────────

function bossPhases(boss) {
  if (!boss) return 0;
  if (Number.isFinite(boss.maxPhases)) return boss.maxPhases;
  if (Array.isArray(boss.phaseThresholds)) return boss.phaseThresholds.length + 1;
  if (Array.isArray(boss.phases)) return boss.phases.length;
  if (Number.isFinite(boss.phases)) return boss.phases;
  return 2; // core.js defaults warden/wyrm/choir to a two-phase fight
}

function realBossTable() {
  const table = new Map();
  const add = (info) => {
    if (!info) return;
    for (const boss of Object.values(info)) {
      if (boss && boss.name) table.set(boss.name, boss);
    }
  };
  add(ALL_BOSS_INFO);
  add(COURT_BOSS_INFO);
  add(FAIRY_BOSS_INFO);
  add(FALLEN_BOSS_INFO);
  add(CRUSADE_BOSS_INFO);
  add(RIFT_BOSS_INFO);
  add(ASHFALL_BOSS_INFO);
  add(UNWRITTEN_BOSS_INFO);
  add(ASTRAL_BOSS_INFO);
  add(ATLAS_BOSS_INFO);
  add(ECLIPSE_BOSS_INFO);
  add(CISTERN_BOSS_INFO);
  add(LANTERN_BOSS_INFO);
  for (const id of VEIL_BOSS_IDS) {
    const boss = VEIL_BOSSES_BY_ID[id];
    if (boss?.name) table.set(boss.name, boss);
  }
  for (const boss of ETERNAL_BOSSES) {
    if (boss?.name) table.set(boss.name, boss);
  }
  return table;
}

test('every arc carries a guardian roster with exactly one final boss', () => {
  for (const arc of STORY_ARCS) {
    const guardians = storyGuardians(arc);
    assert.ok(guardians.length >= 1, `${arc.id} needs at least one guardian icon`);
    const finals = guardians.filter((guardian) => guardian.role === 'final');
    assert.equal(finals.length, 1, `${arc.id} must have exactly one final guardian`);
    for (const guardian of guardians) {
      assert.ok(guardian.name && guardian.name.length > 2, `${arc.id} guardian needs a name`);
      assert.ok(Object.hasOwn(STORY_GUARDIAN_ROLES, guardian.role), `${arc.id}/${guardian.name} has an unknown role`);
      assert.ok(Object.hasOwn(STORY_GLYPHS, guardian.glyph), `${arc.id}/${guardian.name} has an unknown glyph`);
      assert.ok(Number.isInteger(guardian.phases) && guardian.phases >= 1 && guardian.phases <= 6,
        `${arc.id}/${guardian.name} needs a phase count between 1 and 6`);
    }
  }
});

test('guardian names resolve to real bosses and phases match the boss tables', () => {
  const table = realBossTable();
  assert.ok(table.size >= 150, 'the boss tables should hold the full roster');
  for (const arc of STORY_ARCS) {
    for (const guardian of storyGuardians(arc)) {
      const boss = table.get(guardian.name);
      assert.ok(boss, `${arc.id} lists "${guardian.name}" but no boss table has that name`);
      assert.equal(guardian.phases, bossPhases(boss),
        `${arc.id}/${guardian.name} phases must match the live boss`);
    }
  }
});

test('glyph helpers always return renderable SVG', () => {
  assert.ok(Object.keys(STORY_GLYPHS).length >= 12, 'the glyph catalogue should be broad');
  for (const [id, glyph] of Object.entries(STORY_GLYPHS)) {
    assert.ok(glyph.label, `${id} needs a label`);
    assert.match(glyph.body, /^<path|^<circle/, `${id} needs SVG primitives`);
    const svg = storyGlyphSvg(id, { size: 18, color: '#fff' });
    assert.match(svg, /^<svg /);
    assert.match(svg, /viewBox="0 0 24 24"/);
    assert.match(svg, /width="18"/);
  }
  // Unknown ids fall back instead of throwing.
  assert.equal(storyGlyph('nope').label, STORY_GLYPHS.crown.label);
  assert.match(storyGlyphSvg('nope'), /<svg /);
});

test('legend and role helpers expose the icon vocabulary', () => {
  const legend = storyLegend();
  assert.equal(legend.length, Object.keys(STORY_GUARDIAN_ROLES).length);
  assert.ok(legend.some((entry) => entry.id === 'final'));
  for (const entry of legend) {
    assert.ok(entry.label && entry.hint, `${entry.id} legend entry needs copy`);
    assert.match(entry.tone, /^#[0-9a-f]{6}$/i);
    assert.ok(Object.hasOwn(STORY_GLYPHS, entry.glyph));
  }
  assert.equal(storyGuardianRole('final').label, 'BOSS AKHIR');
  assert.equal(storyGuardianRole('nope').label, STORY_GUARDIAN_ROLES.story.label);
});

test('arc glyph and tally derive from the guardian roster', () => {
  for (const arc of STORY_ARCS) {
    const final = storyFinalGuardian(arc);
    assert.ok(final, `${arc.id} needs a final guardian`);
    assert.equal(storyArcGlyph(arc), final.glyph);
    const tally = storyGuardianTally(arc);
    assert.equal(tally.total, storyGuardians(arc).length);
    assert.equal(tally.final, 1);
    const roles = tally.final + tally.story + tally.optional + tally.mini + tally.secret;
    assert.equal(roles, tally.total, `${arc.id} tally must account for every role`);
    assert.ok(tally.phases >= 2, `${arc.id} peak phase count should be at least 2`);
  }
  // Empty arcs never throw.
  assert.deepEqual(storyGuardians(null), []);
  assert.equal(storyFinalGuardian(null), null);
  assert.equal(storyArcGlyph(null), 'crown');
  assert.equal(storyGuardianTally({}).total, 0);
});

test('search matches arcs, cast and guardian names', () => {
  assert.equal(searchStoryArcs('').length, STORY_ARCS.length);
  assert.equal(searchStoryArcs('   ').length, STORY_ARCS.length);

  const byGuardian = searchStoryArcs('mordrake');
  assert.ok(byGuardian.some((arc) => arc.id === 'arc1'), 'boss names are searchable');

  const byTitle = searchStoryArcs('rift');
  assert.ok(byTitle.some((arc) => arc.id === 'rift'));

  const byCast = searchStoryArcs('Sera');
  assert.ok(byCast.length >= 1, 'cast names are searchable');

  assert.deepEqual(searchStoryArcs('zzzz-not-a-real-arc'), []);
  // Search must never mutate the catalogue.
  assert.equal(searchStoryArcs('mordrake')[0], STORY_ARCS.find((arc) => searchStoryArcs('mordrake').includes(arc)));
});

test('the summary reports the guardian and glyph totals', () => {
  const summary = storyMapSummary();
  const expected = STORY_ARCS.reduce((sum, arc) => sum + storyGuardians(arc).length, 0);
  assert.equal(summary.guardians, expected);
  assert.ok(summary.guardians >= STORY_ARCS.length);
  assert.equal(summary.glyphs, Object.keys(STORY_GLYPHS).length);
});

test('the route strip and roster expose the same catalogue', () => {
  const route = storyRoute();
  assert.equal(route.length, STORY_ARCS.length);
  assert.equal(new Set(route.map((node) => node.id)).size, STORY_ARCS.length);
  for (const node of route) {
    const arc = storyArcFor(node.id);
    assert.equal(node.numeral, arc.numeral);
    assert.equal(node.title, arc.title);
    assert.equal(node.glyph, storyArcGlyph(arc));
    assert.ok(Object.hasOwn(STORY_GLYPHS, node.glyph));
    assert.equal(node.status, storyStatusLabel(arc));
    assert.equal(node.locked, arc.kind === 'locked');
    assert.match(node.color, /^#[0-9a-f]{6}$/i);
  }

  const roster = storyRoster();
  assert.equal(roster.length, storyMapSummary().guardians);
  for (const guardian of roster) {
    assert.ok(storyArcFor(guardian.arc), `${guardian.name} needs a real arc`);
    assert.ok(guardian.roleLabel, `${guardian.name} needs a role label`);
    assert.ok(guardian.arcNumeral && guardian.arcTitle);
  }
  // The route and roster must be fresh arrays every call, never shared state.
  assert.notEqual(storyRoute(), storyRoute());
  assert.notEqual(storyRoster(), storyRoster());
});


