// Ashen Vow v0.46.0 — Sovereign Store, Microtransaction Crowns, Paid Classes,
// High-Quality Consumables & Boss/Stage Unlock Requirements.
// Pure deterministic logic: no DOM, no audio, no storage.

export const STORE_VERSION = 1;

export const STORE_CROWN_PACKS = [
  {
    id: 'pack_pouch',
    name: 'Ashen Crown Pouch',
    crowns: 150,
    priceLabel: '$0.99',
    tag: 'STARTER MTX',
    desc: '150 Ash Crowns (♛) untuk membuka segel Store dan bekal kualitas tinggi.',
  },
  {
    id: 'pack_coffer',
    name: 'Sovereign War Coffer',
    crowns: 650,
    priceLabel: '$4.99',
    tag: 'POPULER',
    desc: '650 Ash Crowns (♛) termasuk +100 Crowns bonus untuk Paid Classes.',
  },
  {
    id: 'pack_vault',
    name: 'Treaty Vault Bundle',
    crowns: 1600,
    priceLabel: '$9.99',
    tag: 'NILAI TERBAIK',
    desc: '1.600 Ash Crowns (♛) untuk membuka seluruh kelas & konsumabel Paid.',
  },
];

// Boss & Stage requirements for every standard and Paid class / consumable.
export const UNLOCK_REQUIREMENTS = {
  // Base classes
  sera: { type: 'stage', stage: 0, label: 'Tersedia sejak awal (Stage 0)' },
  lyna: { type: 'stage', stage: 0, label: 'Tersedia sejak awal (Stage 0)' },
  kael: { type: 'stage', stage: 0, label: 'Tersedia sejak awal (Stage 0)' },
  karn: { type: 'stage', stage: 0, label: 'Tersedia sejak awal (Stage 0)' },
  ignis: { type: 'stage', stage: 0, label: 'Tersedia sejak awal (Stage 0)' },
  warden: { type: 'boss', boss: 'warden', label: 'Kalahkan Sir Mordrake (Bos Tahap 3)' },
  sentinel: { type: 'stage', stage: 2, label: 'Selesaikan Tahap 2 Kampanye' },
  gladiator: { type: 'stage', stage: 3, label: 'Selesaikan Tahap 3 Kampanye' },
  retiarius: { type: 'stage', stage: 4, label: 'Selesaikan Tahap 4 Kampanye' },
  ashwright: { type: 'boss', boss: 'wyrm', label: 'Kalahkan Cinder Wyrm (Bos Tahap 4)' },
  hearthkeeper: { type: 'stage', stage: 5, label: 'Selesaikan Tahap 5 Kampanye' },
  glassblade: { type: 'boss', boss: 'choir', label: 'Kalahkan Hollow Choir (Bos Tahap 7)' },
  stormcaller: { type: 'boss', boss: 'oathbreaker', label: 'Kalahkan The Oathbreaker (Bos Akhir)' },
  dawn_paladin: { type: 'boss', boss: 'crusade_giant_paladin', label: 'Kalahkan Paladin Templar (Arc III)' },
  rift_assassin: { type: 'boss', boss: 'rift_devilish_scum', label: 'Kalahkan The Devilish Scum (Arc IV)' },
  worldroot_druid: { type: 'boss', boss: 'sporebound', label: 'Kalahkan The Sporebound (Mycelial)' },
  chrono_weaver: { type: 'boss', boss: 'astral_architect_of_eternity', label: 'Kalahkan The Architect of Eternity' },
  void_herald: { type: 'boss', boss: 'unwritten_blank_author', label: 'Kalahkan The Blank Author (Unwritten)' },

  // Paid Sovereign Classes (require BOTH achievement + MTX payment in Store)
  sovereign_seraph: { type: 'boss', boss: 'warden', label: 'Kalahkan Sir Mordrake + Bayar 140 ♛ di Store' },
  ashfall_harbinger: { type: 'stage', stage: 4, label: 'Selesaikan Tahap 4+ Kampanye + Bayar 180 ♛ di Store' },
  treaty_inquisitor: { type: 'boss', boss: 'rift_devilish_scum', label: 'Kalahkan The Devilish Scum (Arc IV) + Bayar 240 ♛ di Store' },
  chronos_monarch: { type: 'boss', boss: 'ashfall_treaty_breaker', label: 'Kalahkan The Treaty-Breaker (Arc V) + Bayar 300 ♛ di Store' },

  // Standard consumables (progression info)
  shuriken: { type: 'stage', stage: 0, label: 'Tersedia sejak awal (Stage 0)' },
  knives: { type: 'stage', stage: 1, label: 'Selesaikan Tahap 1 atau masuki Warung Abu' },
  bomb: { type: 'stage', stage: 2, label: 'Selesaikan Tahap 2 Kampanye' },
  tonic: { type: 'stage', stage: 0, label: 'Tersedia sejak awal (Stage 0)' },
  smoke: { type: 'boss', boss: 'warden', label: 'Kalahkan Sir Mordrake (Bos Tahap 3)' },
  whetstone: { type: 'boss', boss: 'wyrm', label: 'Kalahkan Cinder Wyrm (Bos Tahap 4)' },

  // Paid High-Quality Consumables
  elixir_sovereign: { type: 'stage', stage: 3, label: 'Selesaikan Tahap 3+ + Bayar 60 ♛ di Store' },
  vial_ashfall: { type: 'boss', boss: 'warden', label: 'Kalahkan Sir Mordrake + Bayar 85 ♛ di Store' },
  draught_immortal: { type: 'boss', boss: 'oathbreaker', label: 'Kalahkan The Oathbreaker + Bayar 110 ♛ di Store' },
  edict_executioner: { type: 'boss', boss: 'ashfall_accord_herald', label: 'Kalahkan Accord Herald (Arc V) + Bayar 140 ♛ di Store' },
};

export const STORE_PAID_CLASSES = {
  sovereign_seraph: {
    id: 'sovereign_seraph',
    name: 'Aurelia Sovereign',
    title: 'Paid · Serafim Perjanjian',
    className: 'Sovereign Seraph',
    glyph: '♛',
    tier: 'paid',
    paid: true,
    priceCrowns: 140,
    requirement: UNLOCK_REQUIREMENTS.sovereign_seraph,
    desc: 'Kelas Paid elit: sayap cahaya emas menggandakan jangkauan Tebasan Sumpah dan memulihkan nyawa tiap tebasan.',
    maxHp: 118,
    speed: 1.1,
    damage: 1.14,
    dash: 0.82,
    build: 1.02,
    appearance: { race: 'elf', skin: '#d8a97f', outfit: '#8b6a1f', armor: 'royal' },
    ability: {
      id: 'oath_sweep',
      name: 'Sovereign Radiance',
      key: 'U / V',
      cooldown: 4.5,
      desc: 'Tebasan cahaya kerajaan berskala tinggi yang menyapu musuh dan memantulkan proyektil.',
    },
  },
  ashfall_harbinger: {
    id: 'ashfall_harbinger',
    name: 'Maelor Harbinger',
    title: 'Paid · Pembawa Perjanjian Abu',
    className: 'Ashfall Harbinger',
    glyph: '❖',
    tier: 'paid',
    paid: true,
    priceCrowns: 180,
    requirement: UNLOCK_REQUIREMENTS.ashfall_harbinger,
    desc: 'Kelas Paid tempur: menerjang dengan api perjanjian ganda dan mematahkan barisan pelindung musuh.',
    maxHp: 124,
    speed: 1.06,
    damage: 1.16,
    dash: 0.8,
    build: 1.06,
    appearance: { race: 'human', skin: '#c98f6a', outfit: '#6d2323', armor: 'medieval' },
    ability: {
      id: 'cinder_rush',
      name: 'Ashfall Charge',
      key: 'U / V',
      cooldown: 4.4,
      desc: 'Terjangan bara berkecepatan tinggi dengan gelombang kejut ganda.',
    },
  },
  treaty_inquisitor: {
    id: 'treaty_inquisitor',
    name: 'Veyra Inquisitor',
    title: 'Paid · Inkuisitor Celah',
    className: 'Treaty Inquisitor',
    glyph: '⚖',
    tier: 'paid',
    paid: true,
    priceCrowns: 240,
    requirement: UNLOCK_REQUIREMENTS.treaty_inquisitor,
    desc: 'Kelas Paid lincah: langkah bayangan instan berbonus Resonance dan hantaman kritikal.',
    maxHp: 108,
    speed: 1.18,
    damage: 1.2,
    dash: 0.72,
    build: 0.96,
    appearance: { race: 'elf', skin: '#c98f6a', outfit: '#2f4a5c', armor: 'modern' },
    ability: {
      id: 'shadow_step',
      name: 'Inquisitor Blink',
      key: 'U / V',
      cooldown: 3.9,
      desc: 'Tebasan bayangan ber-i-frame dengan skala Oath Resonance lebih cepat.',
    },
  },
  chronos_monarch: {
    id: 'chronos_monarch',
    name: 'Solon the Monarch',
    title: 'Paid · Raja Pemutus Perjanjian',
    className: 'Chronos Monarch',
    glyph: '♔',
    tier: 'paid',
    paid: true,
    priceCrowns: 300,
    requirement: UNLOCK_REQUIREMENTS.chronos_monarch,
    desc: 'Kelas Paid puncak: vitalitas raja, ledakan cermin tiga bilah, dan daya rusak tertinggi.',
    maxHp: 136,
    speed: 1.14,
    damage: 1.22,
    dash: 0.74,
    build: 1.0,
    appearance: { race: 'human', skin: '#d8a97f', outfit: '#4b2c5e', armor: 'royal' },
    ability: {
      id: 'mirror_lance',
      name: 'Monarch Verdict',
      key: 'U / V',
      cooldown: 4.0,
      desc: 'Tiga tombak cermin agung menembus musuh dan membuka jendela serangan.',
    },
  },
};

export const STORE_PAID_CONSUMABLES = [
  {
    id: 'elixir_sovereign',
    name: 'Elixir of the Sovereign',
    shortName: 'ELIXIR',
    desc: 'Konsumabel Paid kualitas tinggi. Memulihkan 75 HP, mengisi +20% Oath Resonance, dan kebal 2,5 detik.',
    cost: 42,
    priceCrowns: 60,
    type: 'consumable',
    quality: 'high',
    paid: true,
    glyph: '♛',
    effect: 'Heal 75 + +20 Resonance + 2,5s Kebal',
    requirement: UNLOCK_REQUIREMENTS.elixir_sovereign,
  },
  {
    id: 'vial_ashfall',
    name: 'Ashfall Fury Vial',
    shortName: 'ASHFURY',
    desc: 'Konsumabel Paid kualitas tinggi. Meningkatkan damage +50% selama 30 detik dan menyalakan Resonance.',
    cost: 48,
    priceCrowns: 85,
    type: 'consumable',
    quality: 'high',
    paid: true,
    glyph: '🔥',
    effect: '+50% damage 30 dtk',
    requirement: UNLOCK_REQUIREMENTS.vial_ashfall,
  },
  {
    id: 'draught_immortal',
    name: 'Immortal Accord Draught',
    shortName: 'IMMORTAL',
    desc: 'Konsumabel Paid kualitas tinggi. Kebal penuh selama 5 detik dan memulihkan 60 HP seketika.',
    cost: 55,
    priceCrowns: 110,
    type: 'consumable',
    quality: 'high',
    paid: true,
    glyph: '⛨',
    effect: 'Kebal 5 dtk + Heal 60',
    requirement: UNLOCK_REQUIREMENTS.draught_immortal,
  },
  {
    id: 'edict_executioner',
    name: "Executioner's Edict",
    shortName: 'EDICT',
    desc: 'Konsumabel Paid kualitas tinggi. Melepaskan ledakan tinta-abu yang melukai semua musuh & bos sebesar 90 damage.',
    cost: 64,
    priceCrowns: 140,
    type: 'consumable',
    quality: 'high',
    paid: true,
    glyph: '⚖',
    effect: '90 AoE + Hancur Veil',
    requirement: UNLOCK_REQUIREMENTS.edict_executioner,
  },
];

export function defaultStoreProgress() {
  return {
    version: STORE_VERSION,
    crowns: 0,
    purchasedClasses: [],
    purchasedConsumables: [],
    transactions: [],
  };
}

export function sanitizeStoreProgress(raw) {
  const base = defaultStoreProgress();
  if (!raw || typeof raw !== 'object') return base;
  const crowns = Math.max(0, Math.floor(Number(raw.crowns) || 0));
  const purchasedClasses = Array.isArray(raw.purchasedClasses)
    ? [...new Set(raw.purchasedClasses.filter((id) => !!STORE_PAID_CLASSES[id]))]
    : [];
  const validConsumables = new Set(STORE_PAID_CONSUMABLES.map((c) => c.id));
  const purchasedConsumables = Array.isArray(raw.purchasedConsumables)
    ? [...new Set(raw.purchasedConsumables.filter((id) => validConsumables.has(id)))]
    : [];
  const transactions = Array.isArray(raw.transactions) ? raw.transactions.slice(-30) : [];
  return {
    version: STORE_VERSION,
    crowns,
    purchasedClasses,
    purchasedConsumables,
    transactions,
  };
}

export function hasDefeatedBoss(bossId, progress = {}) {
  if (!bossId || !progress || typeof progress !== 'object') return false;
  if (progress.bossDefeated?.[bossId]) return true;
  if (progress.crusade?.bosses?.[bossId]) return true;
  if (progress.fallen?.bosses?.[bossId]) return true;
  if (progress.astral?.bosses?.[bossId]) return true;
  if (progress.rift?.bosses?.[bossId]) return true;
  if (progress.unwritten?.bosses?.[bossId]) return true;
  if (progress.ashfall?.bosses?.[bossId]) return true;
  // Base room bosses also map from cleared room flags if bossDefeated isn't stamped:
  const bossRoomMap = { warden: 2, wyrm: 3, choir: 6, oathbreaker: 7, sporebound: 13 };
  if (bossRoomMap[bossId] !== undefined && progress.cleared?.[bossRoomMap[bossId]]) return true;
  return false;
}

export function clearedStageCount(progress = {}) {
  const base = Array.isArray(progress?.cleared) ? progress.cleared.filter(Boolean).length : 0;
  const exp = Array.isArray(progress?.expansion?.cleared) ? progress.expansion.cleared.filter(Boolean).length : 0;
  return Math.max(base, exp);
}

export function checkUnlockRequirement(req, progress = {}) {
  if (!req || (req.type === 'stage' && (req.stage || 0) <= 0)) {
    return { met: true, reason: '', label: req?.label || 'Unlocked' };
  }
  if (req.type === 'boss') {
    const ok = hasDefeatedBoss(req.boss, progress);
    return ok
      ? { met: true, reason: '', label: req.label }
      : { met: false, reason: 'Requirements not found', label: req.label };
  }
  if (req.type === 'stage') {
    const count = clearedStageCount(progress);
    const needed = Math.max(1, Number(req.stage) || 1);
    return count >= needed
      ? { met: true, reason: '', label: req.label }
      : { met: false, reason: 'Requirements not found', label: req.label };
  }
  return { met: false, reason: 'Requirements not found', label: req.label || 'Locked' };
}

export function storeItemAccess(itemId, progress = {}) {
  const store = sanitizeStoreProgress(progress?.store);
  const paidClass = STORE_PAID_CLASSES[itemId];
  const paidConsumable = STORE_PAID_CONSUMABLES.find((c) => c.id === itemId);
  const entry = paidClass || paidConsumable;
  const req = entry?.requirement || UNLOCK_REQUIREMENTS[itemId];
  const reqStatus = checkUnlockRequirement(req, progress);

  if (!reqStatus.met) {
    return {
      unlocked: false,
      owned: false,
      paid: !!entry?.paid,
      priceCrowns: entry?.priceCrowns || 0,
      reason: 'Requirements not found',
      requirementLabel: reqStatus.label,
    };
  }

  if (paidClass) {
    const owned = store.purchasedClasses.includes(itemId);
    return {
      unlocked: owned,
      owned,
      paid: true,
      priceCrowns: paidClass.priceCrowns,
      reason: owned ? '' : `Pay ${paidClass.priceCrowns} ♛`,
      requirementLabel: reqStatus.label,
    };
  }

  if (paidConsumable) {
    const owned = store.purchasedConsumables.includes(itemId);
    return {
      unlocked: owned,
      owned,
      paid: true,
      priceCrowns: paidConsumable.priceCrowns,
      reason: owned ? '' : `Pay ${paidConsumable.priceCrowns} ♛`,
      requirementLabel: reqStatus.label,
    };
  }

  return {
    unlocked: true,
    owned: true,
    paid: false,
    priceCrowns: 0,
    reason: '',
    requirementLabel: reqStatus.label,
  };
}

export function topUpCrowns(progress, packId) {
  const pack = STORE_CROWN_PACKS.find((p) => p.id === packId);
  if (!pack) return { ok: false, reason: 'Pack not found' };
  const store = sanitizeStoreProgress(progress?.store);
  store.crowns += pack.crowns;
  store.transactions.push({
    type: 'topup',
    id: pack.id,
    crowns: pack.crowns,
    priceLabel: pack.priceLabel,
    at: Date.now(),
  });
  return { ok: true, pack, store };
}

export function buyStoreItem(progress, itemId) {
  const store = sanitizeStoreProgress(progress?.store);
  const paidClass = STORE_PAID_CLASSES[itemId];
  const paidConsumable = STORE_PAID_CONSUMABLES.find((c) => c.id === itemId);
  const entry = paidClass || paidConsumable;
  if (!entry) return { ok: false, reason: 'Item not found in Store.' };

  const reqStatus = checkUnlockRequirement(entry.requirement, progress);
  if (!reqStatus.met) {
    return { ok: false, reason: 'Requirements not found', requirementLabel: reqStatus.label };
  }

  const listKey = paidClass ? 'purchasedClasses' : 'purchasedConsumables';
  if (store[listKey].includes(itemId)) {
    return { ok: false, reason: 'Already owned.' };
  }
  if (store.crowns < entry.priceCrowns) {
    return { ok: false, reason: `Insufficient Ash Crowns (need ${entry.priceCrowns} ♛).` };
  }

  store.crowns -= entry.priceCrowns;
  store[listKey].push(itemId);
  store.transactions.push({
    type: paidClass ? 'class' : 'consumable',
    id: itemId,
    crowns: -entry.priceCrowns,
    at: Date.now(),
  });
  return { ok: true, item: entry, store };
}

export function storeSummary(progress = {}) {
  const store = sanitizeStoreProgress(progress?.store);
  return {
    crowns: store.crowns,
    ownedClasses: store.purchasedClasses.length,
    totalPaidClasses: Object.keys(STORE_PAID_CLASSES).length,
    ownedConsumables: store.purchasedConsumables.length,
    totalPaidConsumables: STORE_PAID_CONSUMABLES.length,
  };
}
