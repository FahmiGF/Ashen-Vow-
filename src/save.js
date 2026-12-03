// Ashen Vow — Phase B2: Unified Save Layer (3 Profile Slots, Legacy Migration,
// Rolling Backup, Debounced Writes, and Checksummed JSON Export/Import).
// Pure when injected with a Storage-compatible adapter; safe in Node and browsers.

export const SAVE_SLOTS = Object.freeze([1, 2, 3]);
export const SAVE_META_KEY = 'ashen-vow-slots-meta-v1';
export const SAVE_ACTIVE_SLOT_KEY = 'ashen-vow-active-slot-v1';
export const SAVE_BACKUP_KEY = 'ashen-vow-backup-v1';
export const SAVE_SCHEMA_VERSION = 1;
export const SAVE_DEBOUNCE_MS = 2000;
export const UNDO_RETENTION_MS = 24 * 60 * 60 * 1000;

// Global keys intentionally shared across all profile slots.
export const SAVE_GLOBAL_KEYS = Object.freeze([
  'ashen-vow-settings-v1',
  'ashen-vow-voice-v1',
  'ashen-vow-bossvoice-v1',
  'ashen-vow-bossportrait-v1',
  'ashen-vow-coop-v1',
  'ashen-vow-trailer-seen-v1',
]);

// All per-profile save areas mapped from legacy `ashen-vow-<area>-v1` keys.
export const SAVE_SLOT_AREAS = Object.freeze([
  'progress',
  'character',
  'archive',
  'veil',
  'eternal',
  'dread',
  'horror',
  'horror3d',
  '3dhorror',
  'hunter',
  'secrets',
  'mapeditor',
  'sandbox',
  'labyrinth-checkpoint',
]);

export function sanitizeSlotId(slot) {
  const n = Math.round(Number(slot) || 1);
  return n >= 1 && n <= 3 ? n : 1;
}

export function legacyKeyForArea(area) {
  return `ashen-vow-${area}-v1`;
}

export function slotKeyForArea(slot, area) {
  const id = sanitizeSlotId(slot);
  return `ashen-vow-slot${id}-${area}-v1`;
}

/** Deterministic FNV-1a 32-bit hex digest for save tamper detection. */
export function computeSaveChecksum(payload) {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function safeJsonParse(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function extractSlotMeta(areas = {}, prevMeta = {}, now = Date.now()) {
  const prog = areas.progress && typeof areas.progress === 'object' ? areas.progress : {};
  const char = areas.character && typeof areas.character === 'object' ? areas.character : {};
  const cleared = Array.isArray(prog.cleared) ? prog.cleared : [];
  let furthestRoom = Number(prog.furthestRoom) || 0;
  for (let i = 0; i < cleared.length; i += 1) {
    if (cleared[i]) furthestRoom = Math.max(furthestRoom, i);
  }
  return {
    guardianName: String(char.name || prevMeta.guardianName || 'Oathbound').slice(0, 32),
    classId: String(char.classId || prevMeta.classId || 'sera').slice(0, 24),
    furthestRoom,
    playTimeSeconds: Math.max(0, Number(prog.playTimeSeconds ?? prevMeta.playTimeSeconds ?? 0) || 0),
    lastSavedAt: Number(now) || Date.now(),
  };
}

export function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    keys: () => [...map.keys()],
  };
}

export class SaveManager {
  constructor(storage, { now = () => Date.now(), debounceMs = SAVE_DEBOUNCE_MS, sanitizers = {} } = {}) {
    this.storage = storage || (typeof localStorage !== 'undefined' ? localStorage : createMemoryStorage());
    this.now = now;
    this.debounceMs = Math.max(0, Number(debounceMs) || 0);
    this.sanitizers = sanitizers;
    this.pending = new Map();
    this.lastWriteAt = new Map();
    this.timer = null;
    this.writeCount = 0;
  }

  getActiveSlot() {
    return sanitizeSlotId(this.storage.getItem(SAVE_ACTIVE_SLOT_KEY));
  }

  setActiveSlot(slot) {
    const id = sanitizeSlotId(slot);
    this.storage.setItem(SAVE_ACTIVE_SLOT_KEY, String(id));
    return id;
  }

  _readMetaMap() {
    const parsed = safeJsonParse(this.storage.getItem(SAVE_META_KEY));
    return parsed && typeof parsed === 'object' ? parsed : {};
  }

  _writeMetaMap(metaMap) {
    this.storage.setItem(SAVE_META_KEY, JSON.stringify(metaMap));
  }

  _applySanitizer(area, value) {
    const fn = this.sanitizers[area];
    return typeof fn === 'function' ? fn(value) : value;
  }

  /**
   * Non-destructively copy legacy `ashen-vow-<area>-v1` keys into Slot 1
   * when Slot 1 has not yet been initialized. Keeps legacy keys intact.
   */
  migrateLegacyToSlot1() {
    let migrated = 0;
    const areas = {};
    for (const area of SAVE_SLOT_AREAS) {
      const slotKey = slotKeyForArea(1, area);
      const existing = this.storage.getItem(slotKey);
      if (existing !== null) {
        const parsed = safeJsonParse(existing);
        if (parsed !== null) areas[area] = parsed;
        continue;
      }
      const legacyRaw = this.storage.getItem(legacyKeyForArea(area));
      if (legacyRaw === null) continue;
      const parsed = safeJsonParse(legacyRaw);
      if (parsed === null) continue;
      const clean = this._applySanitizer(area, parsed);
      this.storage.setItem(slotKey, JSON.stringify(clean));
      areas[area] = clean;
      migrated += 1;
    }
    if (migrated > 0) {
      const metaMap = this._readMetaMap();
      metaMap['1'] = extractSlotMeta(areas, metaMap['1'], this.now());
      this._writeMetaMap(metaMap);
    }
    return { migrated, areasCount: Object.keys(areas).length };
  }

  readSlotArea(slot, area, fallback = null) {
    const id = sanitizeSlotId(slot);
    if (!SAVE_SLOT_AREAS.includes(area)) return fallback;
    const key = slotKeyForArea(id, area);
    if (this.pending.has(key)) {
      return this.pending.get(key).value;
    }
    let parsed = safeJsonParse(this.storage.getItem(key));
    if (parsed === null && id === 1) {
      parsed = safeJsonParse(this.storage.getItem(legacyKeyForArea(area)));
    }
    if (parsed === null) return fallback;
    return this._applySanitizer(area, parsed);
  }

  writeSlotArea(slot, area, value, { immediate = false } = {}) {
    const id = sanitizeSlotId(slot);
    if (!SAVE_SLOT_AREAS.includes(area)) return false;
    const key = slotKeyForArea(id, area);
    const clean = this._applySanitizer(area, value);
    const currentNow = this.now();
    const lastAt = this.lastWriteAt.get(key) ?? -Infinity;
    if (immediate || this.debounceMs === 0 || currentNow - lastAt >= this.debounceMs) {
      this._commitEntry(id, area, key, clean, currentNow);
      return true;
    }
    this.pending.set(key, { slot: id, area, value: clean });
    if (!this.timer && typeof setTimeout === 'function') {
      const delay = Math.max(10, this.debounceMs - (currentNow - lastAt));
      this.timer = setTimeout(() => {
        this.timer = null;
        this.flush();
      }, delay);
      if (this.timer.unref) this.timer.unref();
    }
    return false;
  }

  _commitEntry(slot, area, key, clean, timestamp) {
    this.pending.delete(key);
    this.storage.setItem(key, JSON.stringify(clean));
    this.lastWriteAt.set(key, timestamp);
    this.writeCount += 1;
    const metaMap = this._readMetaMap();
    const areaSnapshot = {
      progress: area === 'progress' ? clean : this.readSlotArea(slot, 'progress', {}),
      character: area === 'character' ? clean : this.readSlotArea(slot, 'character', {}),
    };
    metaMap[String(slot)] = extractSlotMeta(areaSnapshot, metaMap[String(slot)], timestamp);
    this._writeMetaMap(metaMap);
  }

  flush() {
    if (this.timer && typeof clearTimeout === 'function') {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const entries = [...this.pending.entries()];
    if (entries.length === 0) return 0;
    const timestamp = this.now();
    for (const [key, item] of entries) {
      this._commitEntry(item.slot, item.area, key, item.value, timestamp);
    }
    return entries.length;
  }

  readSlotAreas(slot) {
    const id = sanitizeSlotId(slot);
    const areas = {};
    for (const area of SAVE_SLOT_AREAS) {
      const val = this.readSlotArea(id, area, null);
      if (val !== null) areas[area] = val;
    }
    return areas;
  }

  writeRollingBackup(slot, reason = 'auto') {
    const id = sanitizeSlotId(slot);
    const areas = this.readSlotAreas(id);
    const metaMap = this._readMetaMap();
    const record = {
      schema: SAVE_SCHEMA_VERSION,
      slot: id,
      reason,
      savedAt: this.now(),
      meta: metaMap[String(id)] || extractSlotMeta(areas, {}, this.now()),
      areas,
    };
    this.storage.setItem(SAVE_BACKUP_KEY, JSON.stringify(record));
    return record;
  }

  exportSlot(slot) {
    this.flush();
    const id = sanitizeSlotId(slot);
    const areas = this.readSlotAreas(id);
    const metaMap = this._readMetaMap();
    const meta = metaMap[String(id)] || extractSlotMeta(areas, {}, this.now());
    const body = {
      schema: SAVE_SCHEMA_VERSION,
      slot: id,
      exportedAt: this.now(),
      meta,
      areas,
    };
    const checksum = computeSaveChecksum(body);
    return JSON.stringify({ ...body, checksum }, null, 2);
  }

  importSlot(slot, rawJson) {
    const id = sanitizeSlotId(slot);
    const parsed = safeJsonParse(rawJson);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Invalid JSON payload.' };
    }
    if (parsed.schema !== SAVE_SCHEMA_VERSION || !parsed.areas || typeof parsed.areas !== 'object') {
      return { ok: false, error: 'Unsupported save schema or missing areas.' };
    }
    const { checksum, ...body } = parsed;
    const expected = computeSaveChecksum(body);
    if (!checksum || checksum !== expected) {
      return { ok: false, error: 'Save checksum mismatch (tampered or corrupted).' };
    }
    // Backup current slot before overwriting.
    this.writeRollingBackup(id, 'pre-import');
    let importedAreas = 0;
    for (const area of SAVE_SLOT_AREAS) {
      const key = slotKeyForArea(id, area);
      this.pending.delete(key);
      if (Object.prototype.hasOwnProperty.call(parsed.areas, area) && parsed.areas[area] != null) {
        const clean = this._applySanitizer(area, parsed.areas[area]);
        this.storage.setItem(key, JSON.stringify(clean));
        importedAreas += 1;
      } else {
        this.storage.removeItem(key);
      }
    }
    const metaMap = this._readMetaMap();
    metaMap[String(id)] = extractSlotMeta(parsed.areas, parsed.meta, this.now());
    this._writeMetaMap(metaMap);
    return { ok: true, slot: id, importedAreas, meta: metaMap[String(id)] };
  }

  deleteSlot(slot, { confirmed = false } = {}) {
    if (!confirmed) return { ok: false, error: 'Deletion requires confirmation.' };
    this.flush();
    const id = sanitizeSlotId(slot);
    const backup = this.writeRollingBackup(id, 'delete-undo');
    for (const area of SAVE_SLOT_AREAS) {
      const key = slotKeyForArea(id, area);
      this.pending.delete(key);
      this.storage.removeItem(key);
    }
    const metaMap = this._readMetaMap();
    delete metaMap[String(id)];
    this._writeMetaMap(metaMap);
    return { ok: true, slot: id, undoUntil: backup.savedAt + UNDO_RETENTION_MS };
  }

  undoDeleteSlot() {
    const backup = safeJsonParse(this.storage.getItem(SAVE_BACKUP_KEY));
    if (!backup || backup.reason !== 'delete-undo') {
      return { ok: false, error: 'No deleted slot backup available.' };
    }
    if (this.now() - Number(backup.savedAt || 0) > UNDO_RETENTION_MS) {
      return { ok: false, error: 'Undo window expired (>24 hours).' };
    }
    const id = sanitizeSlotId(backup.slot);
    for (const area of SAVE_SLOT_AREAS) {
      if (backup.areas && backup.areas[area] != null) {
        this.storage.setItem(slotKeyForArea(id, area), JSON.stringify(backup.areas[area]));
      }
    }
    const metaMap = this._readMetaMap();
    metaMap[String(id)] = backup.meta || extractSlotMeta(backup.areas, {}, this.now());
    this._writeMetaMap(metaMap);
    return { ok: true, slot: id };
  }

  listSlotSummaries() {
    const metaMap = this._readMetaMap();
    const active = this.getActiveSlot();
    return SAVE_SLOTS.map((slot) => {
      const areas = this.readSlotAreas(slot);
      const hasData = Object.keys(areas).length > 0;
      const storedMeta = metaMap[String(slot)] || null;
      const meta = hasData ? extractSlotMeta(areas, storedMeta || {}, storedMeta?.lastSavedAt || 0) : null;
      return {
        slot,
        active: slot === active,
        empty: !hasData,
        meta,
        areasCount: Object.keys(areas).length,
      };
    });
  }
}

export function attachLifecycleFlush(saveManager, doc = typeof document !== 'undefined' ? document : null, win = typeof window !== 'undefined' ? window : null) {
  if (!saveManager) return () => {};
  const onVis = () => {
    if (doc?.visibilityState === 'hidden') saveManager.flush();
  };
  const onHide = () => saveManager.flush();
  doc?.addEventListener?.('visibilitychange', onVis);
  win?.addEventListener?.('pagehide', onHide);
  return () => {
    doc?.removeEventListener?.('visibilitychange', onVis);
    win?.removeEventListener?.('pagehide', onHide);
  };
}
