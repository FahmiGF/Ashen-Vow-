import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAVE_SLOTS,
  SAVE_GLOBAL_KEYS,
  SAVE_SLOT_AREAS,
  SaveManager,
  createMemoryStorage,
  computeSaveChecksum,
  legacyKeyForArea,
  slotKeyForArea,
  UNDO_RETENTION_MS,
} from '../src/save.js';

test('SaveManager migrates legacy v0.48.0 keys non-destructively into Slot 1', () => {
  const storage = createMemoryStorage({
    [legacyKeyForArea('progress')]: JSON.stringify({ cleared: [true, true, false], ashes: 240 }),
    [legacyKeyForArea('character')]: JSON.stringify({ name: 'Kael', classId: 'vow_knight' }),
    'ashen-vow-settings-v1': JSON.stringify({ volume: 0.7 }),
  });

  const mgr = new SaveManager(storage, { now: () => 1_700_000_000_000 });
  const mig = mgr.migrateLegacyToSlot1();
  assert.equal(mig.migrated, 2);

  // Legacy keys stay readable while Slot 1 holds migrated copies
  assert.ok(storage.getItem(legacyKeyForArea('progress')));
  assert.equal(mgr.readSlotArea(1, 'progress').ashes, 240);
  assert.equal(mgr.readSlotArea(1, 'character').name, 'Kael');
  assert.equal(mgr.readSlotArea(2, 'progress'), null);
  assert.equal(SAVE_GLOBAL_KEYS.includes('ashen-vow-settings-v1'), true);
});

test('SaveManager supports 3 isolated slots, debounce + synchronous flush', () => {
  let clock = 10_000;
  const storage = createMemoryStorage();
  const mgr = new SaveManager(storage, { now: () => clock, debounceMs: 2000 });

  assert.deepEqual(SAVE_SLOTS, [1, 2, 3]);
  // First write commits immediately; rapid second write within 2000ms is debounced
  mgr.writeSlotArea(2, 'progress', { cleared: [true], ashes: 100 });
  assert.equal(mgr.writeCount, 1);

  clock += 400;
  mgr.writeSlotArea(2, 'progress', { cleared: [true, true], ashes: 350 });
  assert.equal(mgr.writeCount, 1, 'second write inside debounce window is coalesced');
  assert.equal(mgr.readSlotArea(2, 'progress').ashes, 350, 'read sees pending write immediately');

  const flushed = mgr.flush();
  assert.equal(flushed, 1);
  assert.equal(mgr.writeCount, 2);
  assert.equal(JSON.parse(storage.getItem(slotKeyForArea(2, 'progress'))).ashes, 350);
  assert.equal(mgr.readSlotArea(1, 'progress'), null);
});

test('SaveManager checksum export/import rejects tampering and allows 24h delete undo', () => {
  let clock = 50_000;
  const storage = createMemoryStorage();
  const mgr = new SaveManager(storage, { now: () => clock, debounceMs: 0 });
  mgr.writeSlotArea(1, 'progress', { cleared: [true, true, true], ashes: 777, playTimeSeconds: 92 });
  mgr.writeSlotArea(1, 'character', { name: 'Lyra', classId: 'sera' });

  const exported = mgr.exportSlot(1);
  const tampered = exported.replace('777', '999999');
  const badRes = mgr.importSlot(3, tampered);
  assert.equal(badRes.ok, false);
  assert.match(badRes.error, /checksum mismatch/i);

  const corruptRes = mgr.importSlot(3, '{not json');
  assert.equal(corruptRes.ok, false);

  const okRes = mgr.importSlot(3, exported);
  assert.equal(okRes.ok, true);
  assert.equal(mgr.readSlotArea(3, 'progress').ashes, 777);
  assert.equal(mgr.readSlotArea(3, 'character').name, 'Lyra');

  // Summaries reflect metadata cleanly
  const summaries = mgr.listSlotSummaries();
  assert.equal(summaries[0].meta.guardianName, 'Lyra');
  assert.equal(summaries[0].meta.furthestRoom, 2);
  assert.equal(summaries[1].empty, true);

  // Delete requires confirmation, backs up for 24h, and undo restores cleanly
  assert.equal(mgr.deleteSlot(1).ok, false);
  const delRes = mgr.deleteSlot(1, { confirmed: true });
  assert.equal(delRes.ok, true);
  assert.equal(mgr.readSlotArea(1, 'progress'), null);

  const undoRes = mgr.undoDeleteSlot();
  assert.equal(undoRes.ok, true);
  assert.equal(mgr.readSlotArea(1, 'progress').ashes, 777);

  // Past 24h undo window fails
  mgr.deleteSlot(1, { confirmed: true });
  clock += UNDO_RETENTION_MS + 10;
  assert.equal(mgr.undoDeleteSlot().ok, false);
  assert.equal(SAVE_SLOT_AREAS.length >= 10, true);
  assert.match(computeSaveChecksum({ a: 1 }), /^[0-9a-f]{8}$/);
});
