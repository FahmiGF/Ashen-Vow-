// Ashen Vow — Bottom-Screen Boss Health HUD, Warning Banner, Wave Preview & Subtitle Toast.
//
// Pure data/sorting helpers are safe to import in Node without a DOM.
// `BossHud` / `createBossHud()` lazily loads `./styles-boss-hud.css` when mounted.

import { ALL_BOSS_INFO } from './core.js';

export const BOSS_HUD_CSS_HREF = './styles-boss-hud.css';
export const BOSS_HUD_MAX_SLOTS = 3;
export const BOSS_HUD_DRAIN_MS = 350;
export const BOSS_HUD_DEFEAT_MS = 400;
export const BOSS_HUD_WARNING_MS = 1200;
export const BOSS_HUD_DEFAULT_PIPS = [66, 33];

export const BOSS_STATUS_META = {
  armor_shred: { id: 'armor_shred', label: 'Armor Shred', icon: '⛨↓' },
  burn: { id: 'burn', label: 'Burn', icon: '🔥' },
  chill: { id: 'chill', label: 'Chill', icon: '❄' },
  enraged: { id: 'enraged', label: 'Enraged', icon: '⚡' },
  poison: { id: 'poison', label: 'Poison', icon: '☠' },
  mark: { id: 'mark', label: 'Marked', icon: '◎' },
  stun: { id: 'stun', label: 'Stunned', icon: '✦' },
  silence: { id: 'silence', label: 'Silenced', icon: '✕' },
  regen: { id: 'regen', label: 'Regen', icon: '✚' },
  shielded: { id: 'shielded', label: 'Barrier', icon: '◈' },
};

const STATUS_ALIASES = {
  shred: 'armor_shred',
  shredTimer: 'armor_shred',
  armorShred: 'armor_shred',
  slow: 'chill',
  slowTimer: 'chill',
  freeze: 'chill',
  burnTimer: 'burn',
  ignite: 'burn',
  enrage: 'enraged',
  frenzy: 'enraged',
  poisonTimer: 'poison',
  markTimer: 'mark',
  stunTimer: 'stun',
};

const WAVE_TAG_CLASS = {
  armored: 'tag-armored',
  stealth: 'tag-stealth',
  air: 'tag-air',
  boss: 'tag-boss',
};

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function laneAngleDeg(lane) {
  if (typeof lane === 'number' && Number.isFinite(lane)) return lane;
  const key = String(lane || 'right').toLowerCase();
  if (key === 'left' || key === 'west' || key === 'w') return 180;
  if (key === 'top' || key === 'up' || key === 'north' || key === 'n') return -90;
  if (key === 'bottom' || key === 'down' || key === 'south' || key === 's') return 90;
  return 0; // right / east default
}

function laneArrowGlyph(lane) {
  if (typeof lane === 'number' && Number.isFinite(lane)) return '➤';
  const key = String(lane || 'right').toLowerCase();
  if (key === 'left' || key === 'west' || key === 'w') return '◀';
  if (key === 'top' || key === 'up' || key === 'north' || key === 'n') return '▲';
  if (key === 'bottom' || key === 'down' || key === 'south' || key === 's') return '▼';
  return '▶';
}

export function normalizeBossStatuses(raw) {
  const out = [];
  const seen = new Set();
  const pushStatus = (rawId, extra = {}) => {
    const mapped = STATUS_ALIASES[rawId] || rawId;
    if (!mapped || seen.has(mapped)) return;
    seen.add(mapped);
    const meta = BOSS_STATUS_META[mapped] || { id: mapped, label: String(mapped), icon: '◆' };
    out.push({
      id: meta.id,
      label: extra.label || meta.label,
      icon: extra.icon || meta.icon,
      stacks: Number.isFinite(Number(extra.stacks)) ? Number(extra.stacks) : null,
      timer: Number.isFinite(Number(extra.timer)) ? Number(extra.timer) : null,
    });
  };

  if (Array.isArray(raw?.statuses)) {
    for (const item of raw.statuses) {
      if (typeof item === 'string') pushStatus(item);
      else if (item && typeof item === 'object') pushStatus(item.id || item.type || item.name, item);
    }
  } else if (raw?.statuses && typeof raw.statuses === 'object') {
    for (const [k, val] of Object.entries(raw.statuses)) {
      if (val) pushStatus(k, typeof val === 'object' ? val : { timer: Number(val) || null });
    }
  }

  // Also infer common Wave Defense / campaign enemy timer fields if passed directly.
  if (Number(raw?.shredTimer) > 0 || raw?.armorShred) pushStatus('armor_shred', { timer: raw?.shredTimer });
  if (Number(raw?.burnTimer) > 0 || raw?.burning) pushStatus('burn', { timer: raw?.burnTimer });
  if (Number(raw?.slowTimer) > 0 || raw?.chilled) pushStatus('chill', { timer: raw?.slowTimer });
  if (raw?.enraged || raw?.enrage) pushStatus('enraged');
  if (Number(raw?.poisonTimer) > 0) pushStatus('poison', { timer: raw?.poisonTimer });
  if (Number(raw?.markTimer) > 0) pushStatus('mark', { timer: raw?.markTimer });
  if (Number(raw?.stunTimer) > 0) pushStatus('stun', { timer: raw?.stunTimer });

  return out;
}

export function normalizeBossHudEntry(raw = {}) {
  const kind = String(raw.kind || raw.bossId || raw.id || 'warden');
  const catalog = ALL_BOSS_INFO[kind] || null;
  const maxHp = Math.max(1, Number(raw.maxHp ?? catalog?.maxHp ?? 100));
  const hp = clamp(Number(raw.hp ?? maxHp), 0, maxHp);
  const hpRatio = clamp(hp / maxHp, 0, 1);
  const hpPct = Math.round(hpRatio * 1000) / 10;

  const shield = Math.max(0, Number(raw.shield ?? raw.barrier ?? 0));
  const maxShield = Math.max(shield, Number(raw.maxShield ?? raw.maxBarrier ?? maxHp));
  const shieldPct = shield > 0 ? clamp(Math.round((shield / Math.max(1, maxShield)) * 1000) / 10, 0, 100) : 0;

  const maxPhases = Math.max(1, Math.round(Number(raw.maxPhases ?? catalog?.maxPhases ?? 3)));
  const inferredPhase = maxPhases === 1 ? 1 : maxPhases === 2 ? (hpPct <= 50 ? 2 : 1) : (hpPct <= 33 ? 3 : hpPct <= 66 ? 2 : 1);
  const phase = clamp(Math.round(Number(raw.phase ?? inferredPhase)), 1, maxPhases);

  const pips = Array.isArray(raw.pips) && raw.pips.length
    ? raw.pips.map((p) => clamp(Number(p), 1, 99)).sort((a, b) => b - a)
    : [...BOSS_HUD_DEFAULT_PIPS];

  const progress = Number.isFinite(Number(raw.progress))
    ? clamp(Number(raw.progress), 0, 1)
    : Number.isFinite(Number(raw.distanceToExit))
      ? clamp(1 - Number(raw.distanceToExit) / Math.max(1, Number(raw.pathLength) || 1000), 0, 1)
      : null;

  const distanceToExit = Number.isFinite(Number(raw.distanceToExit))
    ? Math.max(0, Number(raw.distanceToExit))
    : progress !== null
      ? Math.max(0, 1 - progress)
      : null;

  return {
    id: String(raw.uid ?? raw.instanceId ?? raw.id ?? kind),
    kind,
    name: String(raw.name || catalog?.name || kind),
    epithet: String(raw.epithet ?? raw.title ?? catalog?.title ?? ''),
    difficulty: String(raw.difficulty || raw.difficultyLabel || ''),
    hp,
    maxHp,
    hpRatio,
    hpPct,
    hpText: `${Math.ceil(hp).toLocaleString('en-US')} / ${Math.ceil(maxHp).toLocaleString('en-US')} (${Math.round(hpPct)}%)`,
    shield,
    maxShield,
    shieldPct,
    phase,
    maxPhases,
    pips,
    statuses: normalizeBossStatuses(raw),
    sigil: String(raw.sigil || raw.glyph || catalog?.glyph || '♛'),
    portraitUrl: raw.portraitUrl || raw.thumbnail || null,
    accent: String(raw.accent || raw.color || '#f0c27b'),
    lane: raw.lane ?? raw.direction ?? 'right',
    progress,
    distanceToExit,
    dead: Boolean(raw.dead || hp <= 0),
  };
}

/**
 * Sort up to 3 active bosses for bottom-screen stacking.
 * Primary slot (bottom-most) gets the lowest-HP or closest-to-exit boss.
 * Returns `{ primary, secondary, ordered }` where `ordered` is top-to-bottom
 * (`secondary` compacted above `primary`).
 */
export function sortBossesForHud(bosses = [], { maxSlots = BOSS_HUD_MAX_SLOTS, sortBy = 'auto' } = {}) {
  const normalized = (Array.isArray(bosses) ? bosses : []).map((b) => normalizeBossHudEntry(b));
  if (!normalized.length) return { primary: null, secondary: [], ordered: [] };

  const hasExitData = normalized.some((b) => b.distanceToExit !== null || b.progress !== null);

  const ranked = [...normalized].sort((a, b) => {
    if (sortBy === 'closest-to-exit' || (sortBy === 'auto' && hasExitData)) {
      const da = a.distanceToExit ?? 1;
      const db = b.distanceToExit ?? 1;
      if (Math.abs(da - db) > 0.001) return da - db;
    }
    if (Math.abs(a.hpRatio - b.hpRatio) > 0.0001) return a.hpRatio - b.hpRatio;
    if (a.hp !== b.hp) return a.hp - b.hp;
    return a.id.localeCompare(b.id);
  });

  const capped = ranked.slice(0, Math.max(1, maxSlots));
  const primary = capped[0];
  const secondary = capped.slice(1);
  // Visual order top-to-bottom: secondary bars compacted above the primary bottom slot.
  const ordered = [...secondary.slice().reverse(), primary];
  return { primary, secondary, ordered };
}

/**
 * Pure damage-drain trail tracker & 66%/33% phase-pip flash detector.
 */
export class BossDrainTracker {
  constructor({ drainMs = BOSS_HUD_DRAIN_MS } = {}) {
    this.drainMs = Math.max(1, Number(drainMs) || BOSS_HUD_DRAIN_MS);
    this.entries = new Map();
  }

  update(entry, nowMs = Date.now()) {
    const prev = this.entries.get(entry.id);
    if (!prev) {
      const init = {
        hpPct: entry.hpPct,
        trailPct: entry.hpPct,
        fromPct: entry.hpPct,
        drainStartMs: nowMs,
        phase: entry.phase,
        flashingPips: new Set(),
        flashUntilMs: 0,
      };
      this.entries.set(entry.id, init);
      return { trailPct: entry.hpPct, flashingPips: [] };
    }

    // Advance existing drain interpolation up to nowMs before applying new changes.
    if (prev.hpPct < prev.trailPct) {
      const elapsed = Math.max(0, nowMs - prev.drainStartMs);
      const t = clamp(elapsed / this.drainMs, 0, 1);
      prev.trailPct = prev.fromPct + (prev.hpPct - prev.fromPct) * t;
    }

    // Detect crossed pips (e.g. 66%, 33%) or phase transitions.
    if (entry.hpPct < prev.hpPct || entry.phase > prev.phase) {
      let crossed = false;
      for (const pip of entry.pips) {
        if (prev.hpPct > pip && entry.hpPct <= pip) {
          prev.flashingPips.add(pip);
          prev.flashUntilMs = nowMs + 480;
          crossed = true;
        }
      }
      if (!crossed && entry.phase > prev.phase && entry.pips.length) {
        const phasePip = entry.pips[Math.min(entry.pips.length - 1, Math.max(0, entry.phase - 2))];
        if (phasePip !== undefined) {
          prev.flashingPips.add(phasePip);
          prev.flashUntilMs = nowMs + 480;
        }
      }
    }

    if (nowMs >= prev.flashUntilMs) {
      prev.flashingPips.clear();
    }

    if (entry.hpPct > prev.trailPct) {
      prev.trailPct = entry.hpPct;
      prev.fromPct = entry.hpPct;
      prev.drainStartMs = nowMs;
    } else if (entry.hpPct < prev.hpPct) {
      // Restart smooth 350ms trail interpolation from current trailPct.
      prev.fromPct = prev.trailPct;
      prev.drainStartMs = nowMs;
    }

    prev.hpPct = entry.hpPct;
    prev.phase = entry.phase;

    return {
      trailPct: Math.round(prev.trailPct * 10) / 10,
      flashingPips: [...prev.flashingPips],
    };
  }

  delete(id) {
    this.entries.delete(id);
  }

  clear() {
    this.entries.clear();
  }
}

export function computeWarningBannerState(boss = {}, options = {}) {
  const entry = normalizeBossHudEntry(boss);
  const antiJumpscare = Boolean(options.antiJumpscare);
  const reducedMotion = Boolean(options.reducedMotion);
  const skipOnSafe = Boolean(options.skipOnAntiJumpscare || options.skipWarningOnReduced);
  const tonedDown = antiJumpscare || reducedMotion;
  const skipped = tonedDown && skipOnSafe;

  return {
    visible: !skipped,
    skipped,
    tonedDown,
    pulseEnabled: !tonedDown,
    durationMs: tonedDown ? Math.min(BOSS_HUD_WARNING_MS, 900) : BOSS_HUD_WARNING_MS,
    bossId: entry.kind,
    name: entry.name,
    epithet: entry.epithet,
    lane: entry.lane,
    angleDeg: laneAngleDeg(entry.lane),
    arrowGlyph: laneArrowGlyph(entry.lane),
  };
}

export function normalizeWavePreview(preview = null) {
  if (!preview || typeof preview !== 'object') return null;
  const groups = Array.isArray(preview.groups) ? preview.groups : Array.isArray(preview.mobs) ? preview.mobs : [];
  const normalizedGroups = groups.map((g) => {
    const rawTags = Array.isArray(g.tags) ? g.tags : [];
    const inferredTags = [...rawTags];
    if (g.armored && !inferredTags.includes('Armored')) inferredTags.push('Armored');
    if (g.stealth && !inferredTags.includes('Stealth')) inferredTags.push('Stealth');
    if (g.air && !inferredTags.includes('Air')) inferredTags.push('Air');
    if (g.boss && !inferredTags.includes('Boss')) inferredTags.push('Boss');
    return {
      id: String(g.id || g.type || g.name || 'mob'),
      name: String(g.name || g.id || 'Enemy'),
      icon: String(g.icon || g.glyph || (g.boss ? '♛' : '•')),
      count: Math.max(1, Math.round(Number(g.count ?? g.qty ?? 1))),
      tags: inferredTags,
    };
  });
  return {
    wave: Number.isFinite(Number(preview.wave)) ? Number(preview.wave) : null,
    label: String(preview.label || (preview.wave ? `NEXT WAVE ${preview.wave}` : 'INCOMING WAVE')),
    groups: normalizedGroups,
    canCallEarly: Boolean(preview.canCallEarly ?? preview.callEarlyEnabled ?? false),
    callEarlyLabel: String(preview.callEarlyLabel || 'CALL WAVE EARLY'),
  };
}

export function ensureBossHudStylesheet(href = BOSS_HUD_CSS_HREF) {
  if (typeof document === 'undefined') return Promise.resolve(null);
  const existing = [...document.querySelectorAll('link[rel="stylesheet"]')].find(
    (el) => el.getAttribute('href') === href || el.dataset.avBossHudCss === '1'
  );
  if (existing) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.avBossHudCss = '1';
    link.onload = () => resolve(link);
    link.onerror = () => {
      link.remove();
      reject(new Error(`Failed to load ${href}`));
    };
    document.head.appendChild(link);
  });
}

export class BossHud {
  constructor(options = {}) {
    this.rootParent = options.root || null;
    this.cssHref = options.cssHref || BOSS_HUD_CSS_HREF;
    this.autoLoadCss = options.autoLoadCss !== false;
    this.maxSlots = Math.max(1, Number(options.maxSlots) || BOSS_HUD_MAX_SLOTS);
    this.sortBy = options.sortBy || 'auto';
    this.drainTracker = new BossDrainTracker({ drainMs: options.drainMs || BOSS_HUD_DRAIN_MS });

    this.antiJumpscare = Boolean(options.antiJumpscare);
    this.reducedMotion = Boolean(options.reducedMotion);
    this.skipOnAntiJumpscare = Boolean(options.skipOnAntiJumpscare);
    this.subtitleSize = options.subtitleSize || 'normal';
    this.subtitlesEnabled = options.subtitlesEnabled !== false;
    this.drawerOpen = false;
    this.drawerOffsetPx = 220;

    this.onDefeat = typeof options.onDefeat === 'function' ? options.onDefeat : null;
    this.onCallWaveEarly = typeof options.onCallWaveEarly === 'function' ? options.onCallWaveEarly : null;

    this.mounted = false;
    this.layerEl = null;
    this.hudEl = null;
    this.warningEl = null;
    this.subtitleEl = null;
    this.wavePreviewEl = null;
    this.slotsEl = null;

    this.cards = new Map(); // bossId -> { el, parts, entry, defeatTimer }
    this.defeating = new Map(); // bossId -> { entry, untilMs }
    this.lastRenderSignature = '';
    this.lastPreviewSignature = '';
    this.warningTimer = null;
    this.subtitleTimer = null;
    this.voiceUnsub = null;
    this.timers = new Set();
    this.activeWavePreview = null;
    this.lastSubtitle = null;
    this.lastWarning = null;
  }

  mount(parent = null) {
    if (typeof document === 'undefined') return this;
    const target = parent || this.rootParent || document.body;
    if (!target) return this;
    this.rootParent = target;

    if (this.autoLoadCss) void ensureBossHudStylesheet(this.cssHref).catch(() => {});

    if (this.mounted && this.layerEl?.isConnected) return this;

    const el = (tag, className, text = '') => {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text) node.textContent = text;
      return node;
    };

    const layer = el('div', 'av-boss-hud-layer');
    layer.setAttribute('aria-live', 'polite');

    const warning = el('div', 'av-boss-warning');
    warning.setAttribute('aria-hidden', 'true');
    const vignette = el('div', 'av-boss-warning-vignette');
    const warnCard = el('div', 'av-boss-warning-card');
    const warnArrow = el('div', 'av-boss-warning-arrow', '➤');
    const warnCopy = el('div', 'av-boss-warning-copy');
    const warnEyebrow = el('span', 'av-boss-warning-eyebrow', 'BOSS APPROACHING');
    const warnName = el('strong', 'av-boss-warning-name');
    const warnEpithet = el('span', 'av-boss-warning-epithet');
    warnCopy.appendChild(warnEyebrow);
    warnCopy.appendChild(warnName);
    warnCopy.appendChild(warnEpithet);
    warnCard.appendChild(warnArrow);
    warnCard.appendChild(warnCopy);
    warning.appendChild(vignette);
    warning.appendChild(warnCard);

    const hud = el('div', 'av-boss-hud');
    hud.dataset.drawerOpen = this.drawerOpen ? 'true' : 'false';

    const subtitle = el('div', 'av-boss-subtitle-toast is-hidden');
    subtitle.dataset.subtitleSize = this.subtitleSize;
    subtitle.dataset.antiJumpscare = this.antiJumpscare ? 'true' : 'false';
    const subSpeaker = el('span', 'av-boss-subtitle-speaker');
    const subText = el('p', 'av-boss-subtitle-text');
    subtitle.appendChild(subSpeaker);
    subtitle.appendChild(subText);

    const wavePreview = el('div', 'av-wave-preview is-hidden');
    const slots = el('div', 'av-boss-slots is-hidden');

    hud.appendChild(subtitle);
    hud.appendChild(wavePreview);
    hud.appendChild(slots);
    layer.appendChild(warning);
    layer.appendChild(hud);
    target.appendChild(layer);

    this.layerEl = layer;
    this.warningEl = warning;
    this.warnArrowEl = warnArrow;
    this.warnNameEl = warnName;
    this.warnEpithetEl = warnEpithet;
    this.hudEl = hud;
    this.subtitleEl = subtitle;
    this.subSpeakerEl = subSpeaker;
    this.subTextEl = subText;
    this.wavePreviewEl = wavePreview;
    this.slotsEl = slots;
    this.mounted = true;

    this._applyDrawerState();
    return this;
  }

  _trackTimer(fn, ms) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, Math.max(0, ms));
    this.timers.add(id);
    return id;
  }

  setAccessibility({ antiJumpscare, reducedMotion, skipOnAntiJumpscare, subtitleSize, subtitlesEnabled, backgroundOpacity } = {}) {
    if (antiJumpscare !== undefined) this.antiJumpscare = Boolean(antiJumpscare);
    if (reducedMotion !== undefined) this.reducedMotion = Boolean(reducedMotion);
    if (skipOnAntiJumpscare !== undefined) this.skipOnAntiJumpscare = Boolean(skipOnAntiJumpscare);
    if (subtitleSize !== undefined && ['small', 'normal', 'large', 'xlarge'].includes(subtitleSize)) {
      this.subtitleSize = subtitleSize;
    }
    if (subtitlesEnabled !== undefined) this.subtitlesEnabled = Boolean(subtitlesEnabled);
    if (this.subtitleEl) {
      this.subtitleEl.dataset.subtitleSize = this.subtitleSize;
      this.subtitleEl.dataset.antiJumpscare = this.antiJumpscare ? 'true' : 'false';
      if (Number.isFinite(Number(backgroundOpacity)) && this.layerEl) {
        this.layerEl.style.setProperty('--av-subtitle-bg-alpha', String(clamp(Number(backgroundOpacity) / 100, 0, 1)));
      }
      if (!this.subtitlesEnabled) this.clearSubtitle();
    }
  }

  _applyDrawerState() {
    if (!this.hudEl) return;
    this.hudEl.dataset.drawerOpen = this.drawerOpen ? 'true' : 'false';
    const lift = this.drawerOpen ? `-${Math.max(0, Math.round(this.drawerOffsetPx))}px` : '0px';
    this.hudEl.style.setProperty('--av-boss-drawer-lift', lift);
  }

  setDrawerOpen(open, offsetPx = 220) {
    this.drawerOpen = Boolean(open);
    if (Number.isFinite(Number(offsetPx)) && Number(offsetPx) > 0) {
      this.drawerOffsetPx = Number(offsetPx);
    }
    this._applyDrawerState();
  }

  triggerWarning(boss, options = {}) {
    const state = computeWarningBannerState(boss, {
      antiJumpscare: options.antiJumpscare ?? this.antiJumpscare,
      reducedMotion: options.reducedMotion ?? this.reducedMotion,
      skipOnAntiJumpscare: options.skipOnAntiJumpscare ?? this.skipOnAntiJumpscare,
    });
    this.lastWarning = state;
    if (!this.mounted) this.mount();
    if (!this.warningEl || state.skipped) return state;

    clearTimeout(this.warningTimer);
    this.timers.delete(this.warningTimer);

    const arrow = this.warnArrowEl || this.warningEl.querySelector('.av-boss-warning-arrow');
    const nameEl = this.warnNameEl || this.warningEl.querySelector('.av-boss-warning-name');
    const epithetEl = this.warnEpithetEl || this.warningEl.querySelector('.av-boss-warning-epithet');
    if (arrow) {
      arrow.textContent = state.arrowGlyph;
      arrow.style.setProperty('--av-lane-angle', `${state.angleDeg}deg`);
    }
    if (nameEl) nameEl.textContent = state.name;
    if (epithetEl) epithetEl.textContent = state.epithet;

    this.warningEl.classList.toggle('is-toned-down', state.tonedDown);
    this.warningEl.classList.remove('is-active');
    // Force reflow only on explicit 1.2s warning trigger so animation restarts cleanly.
    void this.warningEl.offsetWidth;
    this.warningEl.classList.add('is-active');

    this.warningTimer = this._trackTimer(() => {
      this.warningEl?.classList.remove('is-active');
    }, state.durationMs);

    return state;
  }

  showSubtitle(payload) {
    if (!payload || !payload.text) {
      this.clearSubtitle();
      return;
    }
    this.lastSubtitle = payload;
    const enabled = this.subtitlesEnabled && payload.enabled !== false;
    if (!enabled) {
      this.clearSubtitle();
      return;
    }
    if (!this.mounted) this.mount();
    if (!this.subtitleEl) return;

    clearTimeout(this.subtitleTimer);
    this.timers.delete(this.subtitleTimer);

    const size = payload.subtitleSize || this.subtitleSize;
    const anti = payload.antiJumpscare ?? this.antiJumpscare;
    this.subtitleEl.dataset.subtitleSize = size;
    this.subtitleEl.dataset.antiJumpscare = anti ? 'true' : 'false';
    if (Number.isFinite(Number(payload.backgroundOpacity)) && this.layerEl) {
      this.layerEl.style.setProperty('--av-subtitle-bg-alpha', String(clamp(Number(payload.backgroundOpacity) / 100, 0, 1)));
    }

    const speakerEl = this.subSpeakerEl || this.subtitleEl.querySelector('.av-boss-subtitle-speaker');
    const textEl = this.subTextEl || this.subtitleEl.querySelector('.av-boss-subtitle-text');
    if (speakerEl) speakerEl.textContent = payload.speaker || '';
    if (textEl) textEl.textContent = payload.text || '';

    this.subtitleEl.classList.remove('is-hidden');
    this.subtitleEl.classList.add('is-visible');

    if (Number.isFinite(Number(payload.durationMs)) && Number(payload.durationMs) > 0) {
      this.subtitleTimer = this._trackTimer(() => this.clearSubtitle(), Number(payload.durationMs) + 350);
    }
  }

  clearSubtitle() {
    clearTimeout(this.subtitleTimer);
    this.timers.delete(this.subtitleTimer);
    this.lastSubtitle = null;
    if (!this.subtitleEl) return;
    this.subtitleEl.classList.remove('is-visible');
    this.subtitleEl.classList.add('is-hidden');
  }

  bindVoiceController(controller) {
    if (this.voiceUnsub) {
      this.voiceUnsub();
      this.voiceUnsub = null;
    }
    if (!controller || typeof controller.subscribeSubtitles !== 'function') return () => {};
    this.voiceUnsub = controller.subscribeSubtitles((payload) => this.showSubtitle(payload));
    return this.voiceUnsub;
  }

  setWavePreview(preview) {
    const normalized = normalizeWavePreview(preview);
    this.activeWavePreview = normalized;
    if (!this.mounted && normalized) this.mount();
    if (!this.wavePreviewEl) return normalized;

    if (!normalized || !normalized.groups.length) {
      if (this.lastPreviewSignature !== 'hidden') {
        this.lastPreviewSignature = 'hidden';
        this.wavePreviewEl.classList.add('is-hidden');
        this.wavePreviewEl.innerHTML = '';
      }
      return normalized;
    }

    const sig = JSON.stringify(normalized);
    if (sig === this.lastPreviewSignature) return normalized;
    this.lastPreviewSignature = sig;

    const makeEl = (tag, className, text = '') => {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text) node.textContent = text;
      return node;
    };
    const meta = makeEl('div', 'av-wave-preview-meta');
    meta.appendChild(makeEl('span', 'av-wave-preview-title', normalized.label));
    const mobs = makeEl('div', 'av-wave-preview-mobs');
    for (const g of normalized.groups) {
      const chip = makeEl('span', 'av-wave-mob-chip');
      chip.appendChild(makeEl('i', '', g.icon));
      chip.appendChild(makeEl('b', '', `×${g.count}`));
      chip.appendChild(makeEl('em', '', g.name));
      for (const tag of g.tags) {
        const cls = WAVE_TAG_CLASS[String(tag).toLowerCase()] || '';
        chip.appendChild(makeEl('span', `av-wave-mob-tag ${cls}`, tag));
      }
      mobs.appendChild(chip);
    }
    meta.appendChild(mobs);
    this.wavePreviewEl.innerHTML = '';
    this.wavePreviewEl.appendChild(meta);
    let earlyBtn = null;
    if (normalized.canCallEarly) {
      earlyBtn = makeEl('button', 'av-wave-early-btn', normalized.callEarlyLabel);
      earlyBtn.setAttribute('type', 'button');
      this.wavePreviewEl.appendChild(earlyBtn);
    }
    this.wavePreviewEl.classList.remove('is-hidden');

    if (earlyBtn) {
      earlyBtn.addEventListener('click', () => {
        this.onCallWaveEarly?.(normalized);
        this.layerEl?.dispatchEvent(new CustomEvent('av:call-wave-early', { detail: normalized, bubbles: true }));
      });
    }
    return normalized;
  }

  triggerDefeat(bossOrId, options = {}) {
    const now = Date.now();
    const id = typeof bossOrId === 'string' ? bossOrId : String(bossOrId?.uid ?? bossOrId?.id ?? bossOrId?.kind ?? '');
    const existing = this.cards.get(id)?.entry;
    const baseEntry = typeof bossOrId === 'object' && bossOrId !== null
      ? normalizeBossHudEntry({ ...bossOrId, hp: 0, dead: true })
      : existing
        ? { ...existing, hp: 0, hpRatio: 0, hpPct: 0, hpText: `0 / ${Math.ceil(existing.maxHp).toLocaleString('en-US')} (0%)`, dead: true }
        : normalizeBossHudEntry({ id, hp: 0, maxHp: 100, dead: true });

    if (Array.isArray(this._lastLiveBosses)) {
      this._lastLiveBosses = this._lastLiveBosses.filter(
        (b) => String(b?.uid ?? b?.instanceId ?? b?.id ?? b?.kind ?? '') !== id
      );
    }
    if (!this.defeating.has(id)) {
      const flourishMs = Number.isFinite(Number(options.durationMs)) ? Number(options.durationMs) : BOSS_HUD_DEFEAT_MS;
      this.defeating.set(id, { entry: baseEntry, untilMs: now + flourishMs });
      const detail = { bossId: baseEntry.kind, id: baseEntry.id, name: baseEntry.name, at: now, durationMs: flourishMs };
      this.onDefeat?.(detail);
      this.layerEl?.dispatchEvent(new CustomEvent('av:boss-defeat', { detail, bubbles: true }));
      this._trackTimer(() => {
        this.defeating.delete(id);
        this.drainTracker.delete(id);
        if (this.mounted) this._renderBosses(this._lastLiveBosses || []);
      }, flourishMs);
    }
    if (options.render !== false && this.mounted) this._renderBosses(this._lastLiveBosses || []);
  }

  _createCardElement(entry) {
    const makeEl = (tag, className) => {
      const node = document.createElement(tag);
      if (className) node.className = className;
      return node;
    };
    const el = makeEl('article', 'av-boss-card');
    el.dataset.bossId = entry.id;

    const header = makeEl('header', 'av-boss-header');
    const left = makeEl('div', 'av-boss-left');
    const sigil = makeEl('div', 'av-boss-sigil');
    const identity = makeEl('div', 'av-boss-identity');
    const name = makeEl('strong', 'av-boss-name');
    const epithet = makeEl('span', 'av-boss-epithet');
    identity.appendChild(name);
    identity.appendChild(epithet);
    left.appendChild(sigil);
    left.appendChild(identity);

    const right = makeEl('div', 'av-boss-right');
    const statuses = makeEl('div', 'av-boss-statuses');
    const difficulty = makeEl('span', 'av-boss-difficulty');
    right.appendChild(statuses);
    right.appendChild(difficulty);
    header.appendChild(left);
    header.appendChild(right);

    const track = makeEl('div', 'av-boss-track');
    const trail = makeEl('div', 'av-boss-fill-trail');
    const hp = makeEl('div', 'av-boss-fill-hp');
    const shield = makeEl('div', 'av-boss-fill-shield');
    track.appendChild(trail);
    track.appendChild(hp);
    track.appendChild(shield);

    const footer = makeEl('footer', 'av-boss-footer');
    const readout = makeEl('span', 'av-boss-readout');
    const phase = makeEl('span', 'av-boss-phase-readout');
    footer.appendChild(readout);
    footer.appendChild(phase);

    el.appendChild(header);
    el.appendChild(track);
    el.appendChild(footer);

    return {
      el,
      sigil,
      name,
      epithet,
      statuses,
      difficulty,
      track,
      trail,
      hp,
      shield,
      readout,
      phase,
      pipKey: '',
      statusKey: '',
      sigilKey: '',
    };
  }

  _updateCardElement(card, entry, isPrimary, isDefeated, nowMs) {
    const { trailPct, flashingPips } = this.drainTracker.update(entry, nowMs);

    card.el.classList.toggle('is-primary', isPrimary);
    card.el.classList.toggle('is-secondary', !isPrimary);
    card.el.classList.toggle('is-defeated', isDefeated);
    card.el.style.setProperty('--av-boss-accent', entry.accent);

    const sigilKey = `${entry.portraitUrl || ''}|${entry.sigil}`;
    if (sigilKey !== card.sigilKey) {
      card.sigilKey = sigilKey;
      card.sigil.innerHTML = '';
      card.sigil.textContent = '';
      if (entry.portraitUrl) {
        const img = document.createElement('img');
        img.setAttribute('src', entry.portraitUrl);
        img.setAttribute('alt', entry.name);
        card.sigil.appendChild(img);
      } else {
        card.sigil.textContent = entry.sigil;
      }
    }

    if (card.name.textContent !== entry.name) card.name.textContent = entry.name;
    if (card.epithet.textContent !== entry.epithet) card.epithet.textContent = entry.epithet;

    if (entry.difficulty) {
      card.difficulty.style.display = '';
      if (card.difficulty.textContent !== entry.difficulty) card.difficulty.textContent = entry.difficulty;
    } else {
      card.difficulty.style.display = 'none';
    }

    const statusKey = entry.statuses.map((s) => `${s.id}:${s.stacks ?? ''}`).join('|');
    if (statusKey !== card.statusKey) {
      card.statusKey = statusKey;
      card.statuses.innerHTML = '';
      for (const s of entry.statuses) {
        const badge = document.createElement('span');
        badge.className = `av-boss-status status-${s.id}`;
        badge.setAttribute('title', s.label);
        badge.setAttribute('aria-label', s.label);
        badge.textContent = s.icon;
        if (s.stacks) {
          const sup = document.createElement('sup');
          sup.textContent = String(s.stacks);
          badge.appendChild(sup);
        }
        card.statuses.appendChild(badge);
      }
    }

    card.hp.style.width = `${entry.hpPct}%`;
    card.trail.style.width = `${Math.max(entry.hpPct, trailPct)}%`;
    card.shield.style.width = `${entry.shieldPct}%`;
    card.shield.style.display = entry.shieldPct > 0 ? '' : 'none';

    // Phase pips at 66% / 33% (or custom thresholds).
    const pipKey = entry.pips.join(',');
    if (pipKey !== card.pipKey) {
      card.pipKey = pipKey;
      card.track.querySelectorAll('.av-boss-pip').forEach((n) => n.remove());
      for (const pip of entry.pips) {
        const mark = document.createElement('i');
        mark.className = 'av-boss-pip';
        mark.dataset.pip = String(pip);
        mark.style.left = `${pip}%`;
        card.track.appendChild(mark);
      }
    }
    card.track.querySelectorAll('.av-boss-pip').forEach((mark) => {
      const pipVal = Number(mark.dataset.pip);
      mark.classList.toggle('is-crossed', entry.hpPct <= pipVal);
      mark.classList.toggle('is-flashing', flashingPips.includes(pipVal));
    });

    const shieldSuffix = entry.shield > 0 ? ` +${Math.ceil(entry.shield)} SHD` : '';
    const readoutText = `${entry.hpText}${shieldSuffix}`;
    if (card.readout.textContent !== readoutText) card.readout.textContent = readoutText;

    const phaseText = `PHASE ${entry.phase} / ${entry.maxPhases}`;
    if (card.phase.textContent !== phaseText) card.phase.textContent = phaseText;
    card.entry = entry;
  }

  _renderBosses(bosses = []) {
    if (!this.slotsEl) return;
    const nowMs = Date.now();
    const liveList = Array.isArray(bosses) ? bosses : [];

    // Detect newly defeated bosses that were alive in the previous update.
    const liveIds = new Set();
    const activeEntries = [];
    for (const raw of liveList) {
      const norm = normalizeBossHudEntry(raw);
      liveIds.add(norm.id);
      if (norm.dead) {
        if (!this.defeating.has(norm.id)) this.triggerDefeat(norm, { render: false });
      } else {
        activeEntries.push(norm);
      }
    }
    for (const [prevId, card] of this.cards.entries()) {
      if (!liveIds.has(prevId) && !this.defeating.has(prevId) && card.entry && !card.entry.dead) {
        this.triggerDefeat(card.entry, { render: false });
      }
    }

    // Merge defeating entries still in their 400ms fade-out window.
    const combined = [...activeEntries];
    for (const [id, info] of this.defeating.entries()) {
      if (nowMs < info.untilMs && !combined.some((e) => e.id === id)) {
        combined.push(info.entry);
      }
    }

    const sorted = sortBossesForHud(combined, { maxSlots: this.maxSlots, sortBy: this.sortBy });
    if (!sorted.ordered.length) {
      this.slotsEl.classList.add('is-hidden');
      for (const [id, card] of this.cards.entries()) {
        card.el.remove();
        this.cards.delete(id);
      }
      return;
    }

    this.slotsEl.classList.remove('is-hidden');
    const keepIds = new Set(sorted.ordered.map((e) => e.id));
    for (const [id, card] of this.cards.entries()) {
      if (!keepIds.has(id)) {
        card.el.remove();
        this.cards.delete(id);
      }
    }

    // Reorder DOM nodes to match [secondary..., primary] without recreating elements.
    sorted.ordered.forEach((entry, idx) => {
      let card = this.cards.get(entry.id);
      if (!card) {
        card = this._createCardElement(entry);
        this.cards.set(entry.id, card);
      }
      const isPrimary = idx === sorted.ordered.length - 1;
      const isDefeated = this.defeating.has(entry.id);
      this._updateCardElement(card, entry, isPrimary, isDefeated, nowMs);
      if (this.slotsEl.children[idx] !== card.el) {
        this.slotsEl.appendChild(card.el);
      }
    });
  }

  update(bossesOrState = [], extra = {}) {
    let bosses = bossesOrState;
    let state = extra;
    if (bossesOrState && !Array.isArray(bossesOrState) && typeof bossesOrState === 'object') {
      bosses = bossesOrState.bosses || [];
      state = bossesOrState;
    }

    this._lastLiveBosses = Array.isArray(bosses) ? bosses : [];
    if (!this.mounted && (this._lastLiveBosses.length > 0 || state.wavePreview)) {
      this.mount();
    }

    if (state.drawerOpen !== undefined) {
      this.setDrawerOpen(state.drawerOpen, state.drawerOffsetPx);
    }
    if (state.accessibility) {
      this.setAccessibility(state.accessibility);
    }
    if (state.wavePreview !== undefined) {
      this.setWavePreview(state.wavePreview);
    }
    if (this.mounted) {
      this._renderBosses(this._lastLiveBosses);
    }
  }

  cleanup() {
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
    this.defeating.clear();
    this.drainTracker.clear();
    this._lastLiveBosses = [];
    this.clearSubtitle();
    this.warningEl?.classList.remove('is-active');
    if (this.slotsEl) {
      this.slotsEl.classList.add('is-hidden');
      this.slotsEl.innerHTML = '';
    }
    this.cards.clear();
    this.setWavePreview(null);
  }

  destroy() {
    this.cleanup();
    if (this.voiceUnsub) {
      this.voiceUnsub();
      this.voiceUnsub = null;
    }
    this.layerEl?.remove();
    this.layerEl = null;
    this.hudEl = null;
    this.warningEl = null;
    this.subtitleEl = null;
    this.wavePreviewEl = null;
    this.slotsEl = null;
    this.mounted = false;
  }
}

export function createBossHud(options = {}) {
  return new BossHud(options);
}
