// Ashen Vow — Lazy-Loaded Sandbox UI Drawer & Overlay Layer (v0.48.0, Slice 3)
// Mountable across Wave Defense, Infinitower, Arena, and Peta Sumpah.

import {
  SANDBOX_SAVE_KEY,
  SANDBOX_SPEEDS,
  SANDBOX_DIFFICULTY_TIERS,
  SANDBOX_MUTATOR_FLAGS,
  SANDBOX_LANES,
  SANDBOX_SPAWN_COUNT_MIN,
  SANDBOX_SPAWN_COUNT_MAX,
  SANDBOX_SPAWN_INTERVAL_MIN,
  SANDBOX_SPAWN_INTERVAL_MAX,
  createSandboxController,
  searchSpawnerCatalog,
} from './sandbox_core.js';

let activeMount = null;

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatNumber(n, digits = 0) {
  const num = Number(n) || 0;
  return num.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function ensureSandboxStyles(href = './styles-sandbox.css') {
  if (typeof document === 'undefined' || !document.head) return false;
  const existing = document.querySelector(`link[data-sandbox-css], link[href*="styles-sandbox.css"]`);
  if (existing) return true;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  link.dataset.sandboxCss = '1';
  document.head.appendChild(link);
  return true;
}

/**
 * Draw Range & Targeting overlays directly onto a 2D canvas context.
 */
export function drawSandboxOverlays(ctx, overlayData) {
  if (!ctx || !overlayData) return;
  const { showRange, showTargeting, ranges = [], targets = [] } = overlayData;
  if (!showRange && !showTargeting) return;
  ctx.save();
  if (showRange) {
    for (const r of ranges) {
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.range, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(214, 177, 111, 0.06)';
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = r.color || 'rgba(232, 193, 132, 0.72)';
      ctx.stroke();
    }
  }
  if (showTargeting) {
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.6;
    for (const t of targets) {
      ctx.beginPath();
      ctx.moveTo(t.fromX, t.fromY);
      ctx.lineTo(t.toX, t.toY);
      ctx.strokeStyle = t.color || '#ffd166';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(t.toX, t.toY, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.35)';
      ctx.fill();
    }
  }
  ctx.restore();
}

function renderCatalogItemsHtml(entries, selectedId, selectedSource) {
  if (!entries.length) {
    return `<div class="sbx-empty">No matching mobs or bosses.</div>`;
  }
  return entries
    .map((entry) => {
      const isSelected = entry.id === selectedId && (!selectedSource || entry.source === selectedSource);
      const badge = entry.kind === 'boss' ? 'BOSS' : entry.isTd ? 'TD' : 'MOB';
      return `<button type="button" class="sbx-catalog-item${isSelected ? ' active' : ''}" data-sbx-pick="${esc(entry.id)}" data-sbx-source="${esc(entry.source)}">
        <span class="sbx-badge sbx-badge-${entry.kind === 'boss' ? 'boss' : entry.isTd ? 'td' : 'mob'}">${badge}</span>
        <span class="sbx-item-main">
          <strong>${esc(entry.name)}</strong>
          <small>${esc(entry.id)}${entry.title ? ` · ${esc(entry.title)}` : ''}</small>
        </span>
        <span class="sbx-item-stats">HP ${formatNumber(entry.hp)} · DMG ${formatNumber(entry.dmg)}</span>
      </button>`;
    })
    .join('');
}

function renderSvgOverlay(overlaySvg, overlayData) {
  if (!overlaySvg) return;
  if (!overlayData || (!overlayData.showRange && !overlayData.showTargeting)) {
    overlaySvg.innerHTML = '';
    overlaySvg.classList.add('hidden');
    return;
  }
  overlaySvg.classList.remove('hidden');
  overlaySvg.setAttribute('viewBox', `0 0 ${overlayData.worldWidth || 960} ${overlayData.worldHeight || 540}`);
  const parts = [];
  if (overlayData.showRange) {
    for (const r of overlayData.ranges) {
      parts.push(
        `<circle cx="${r.x}" cy="${r.y}" r="${r.range}" fill="rgba(214,177,111,0.06)" stroke="${esc(r.color || '#e8c184')}" stroke-opacity="0.72" stroke-width="1.3" stroke-dasharray="5 4" />`,
      );
    }
  }
  if (overlayData.showTargeting) {
    for (const t of overlayData.targets) {
      parts.push(
        `<line x1="${t.fromX}" y1="${t.fromY}" x2="${t.toX}" y2="${t.toY}" stroke="${esc(t.color || '#ffd166')}" stroke-width="1.6" stroke-dasharray="4 3" />`,
        `<circle cx="${t.toX}" cy="${t.toY}" r="5" fill="rgba(255,209,102,0.35)" stroke="#ffd166" stroke-width="1" />`,
      );
    }
  }
  overlaySvg.innerHTML = parts.join('');
}

export function getActiveSandbox() {
  return activeMount;
}

/**
 * Unmount any active Sandbox UI drawer, overlays, and listeners.
 */
export function unmountSandbox() {
  if (!activeMount) return false;
  const target = activeMount;
  activeMount = null;
  target._destroy();
  return true;
}

/**
 * Mount the lazy-loaded Sandbox UI drawer onto the given hostApi.
 * Works across Wave Defense, Infinitower, Arena, and Peta Sumpah.
 */
export function mountSandbox(hostApi = {}, options = {}) {
  if (activeMount) unmountSandbox();

  const doc = options.document || (typeof document !== 'undefined' ? document : null);
  const controller = options.controller || createSandboxController(hostApi, options);
  const rootParent = options.container || hostApi.container || doc?.body || null;
  const overlayParent = options.overlayContainer || hostApi.overlayContainer || null;

  let isOpen = Boolean(options.open ?? false);
  let activeTab = options.tab || 'controls';
  let searchQuery = '';
  let catalogFilter = 'all';
  let catalogLimit = 80;
  let presetNameDraft = '';
  let destroyed = false;
  let rafId = 0;

  if (doc && options.injectStyles !== false) {
    ensureSandboxStyles(options.stylesheetHref || './styles-sandbox.css');
  }

  let rootEl = null;
  let overlaySvg = null;
  const cleanups = [];

  if (doc && rootParent) {
    if (overlayParent) {
      overlaySvg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      overlaySvg.setAttribute('class', 'sbx-overlay-svg hidden');
      overlaySvg.setAttribute('aria-hidden', 'true');
      overlayParent.appendChild(overlaySvg);
    }

    rootEl = doc.createElement('aside');
    rootEl.id = 'sandbox-root';
    rootEl.className = 'sbx-root';
    rootEl.setAttribute('aria-label', 'Sandbox Mode Drawer');
    rootParent.appendChild(rootEl);

    buildShellDom();
    bindDomEvents();
    renderAll();

    // Prevent wheel/touch gestures inside the drawer from zooming/panning the battlefield
    const stopProp = (ev) => ev.stopPropagation();
    rootEl.addEventListener('wheel', stopProp, { passive: true });
    rootEl.addEventListener('pointerdown', stopProp);
    cleanups.push(() => {
      rootEl?.removeEventListener('wheel', stopProp);
      rootEl?.removeEventListener('pointerdown', stopProp);
    });
  }

  function buildShellDom() {
    if (!rootEl) return;
    rootEl.innerHTML = `
      <div class="sbx-pill-bar">
        <button type="button" class="sbx-pill-btn" data-sbx-action="toggle-drawer" aria-expanded="${isOpen}">
          <span class="sbx-pill-dot"></span>
          <span>SANDBOX</span>
          <em data-sbx-bind="pill-speed">1×</em>
        </button>
        <button type="button" class="sbx-pill-step" data-sbx-action="step-frame" title="Step +1 Frame (120 Hz)">+1F</button>
      </div>
      <div class="sbx-drawer${isOpen ? ' open' : ''}" role="dialog" aria-label="Sandbox Controls">
        <header class="sbx-header">
          <div class="sbx-title-wrap">
            <strong>SANDBOX</strong>
            <span class="sbx-mode-badge" data-sbx-bind="mode-badge">WAVE DEFENSE</span>
            <span class="sbx-iso-badge" title="Achievements, Sovereign Store, Unlocks & Leaderboards disabled">ISOLATED</span>
          </div>
          <button type="button" class="sbx-close-btn" data-sbx-action="close-drawer" aria-label="Close Sandbox">✕</button>
        </header>
        <nav class="sbx-tabs" role="tablist">
          <button type="button" role="tab" data-sbx-tab="controls" class="active">Controls</button>
          <button type="button" role="tab" data-sbx-tab="spawner">Spawner</button>
          <button type="button" role="tab" data-sbx-tab="towers">Towers</button>
          <button type="button" role="tab" data-sbx-tab="telemetry">Telemetry</button>
        </nav>
        <div class="sbx-body">
          <section class="sbx-panel active" data-sbx-panel="controls"></section>
          <section class="sbx-panel" data-sbx-panel="spawner"></section>
          <section class="sbx-panel" data-sbx-panel="towers"></section>
          <section class="sbx-panel" data-sbx-panel="telemetry"></section>
        </div>
        <footer class="sbx-footer">
          <span class="sbx-status" data-sbx-bind="status-msg">Isolated key: ${SANDBOX_SAVE_KEY}</span>
        </footer>
      </div>
    `;
  }

  function renderControlsPanel(state) {
    const panel = rootEl?.querySelector('[data-sbx-panel="controls"]');
    if (!panel) return;
    const t = state.toggles;
    const ashVal = state.host?.ash ?? state.host?.gold ?? 0;
    const livesVal = state.host?.lives ?? 0;
    const maxLivesVal = state.host?.maxLives ?? 100;

    panel.innerHTML = `
      <div class="sbx-group">
        <div class="sbx-group-head">
          <span>SIMULATION SPEED (120 HZ)</span>
          <em data-sbx-bind="sim-clock">${state.simTime.toFixed(2)}s · F${state.frameCount}</em>
        </div>
        <div class="sbx-speed-row">
          <button type="button" data-sbx-speed="0" class="${state.speed === 0 ? 'active' : ''}">Pause</button>
          <button type="button" data-sbx-action="step-frame" title="Advance exactly 1/120s">Step +1F</button>
          ${SANDBOX_SPEEDS.filter((s) => s > 0).map((s) => `<button type="button" data-sbx-speed="${s}" class="${state.speed === s ? 'active' : ''}">${s}×</button>`).join('')}
        </div>
      </div>

      <div class="sbx-group">
        <div class="sbx-group-head">
          <span>ECONOMY &amp; SURVIVAL</span>
          <em>Ash ${formatNumber(ashVal)} · HP ${formatNumber(livesVal)}/${formatNumber(maxLivesVal)}</em>
        </div>
        <div class="sbx-toggle-grid">
          <label class="sbx-toggle"><input type="checkbox" data-sbx-toggle="infiniteAsh"${t.infiniteAsh ? ' checked' : ''}/> <span>Infinite Ash / Gold</span></label>
          <label class="sbx-toggle"><input type="checkbox" data-sbx-toggle="infiniteLives"${t.infiniteLives ? ' checked' : ''}/> <span>Infinite Lives / God Mode</span></label>
          <label class="sbx-toggle"><input type="checkbox" data-sbx-toggle="freeUpgrades"${t.freeUpgrades ? ' checked' : ''}/> <span>Free Upgrades &amp; Instant Build</span></label>
          <label class="sbx-toggle"><input type="checkbox" data-sbx-toggle="zeroCooldowns"${t.zeroCooldowns ? ' checked' : ''}/> <span>Zero Cooldowns</span></label>
        </div>
        <div class="sbx-ash-row">
          <input type="number" min="0" max="1000000000" step="100" value="${state.customAshAmount}" data-sbx-input="custom-ash" aria-label="Custom Ash Amount" />
          <button type="button" data-sbx-action="apply-ash">Set</button>
          <button type="button" data-sbx-ash-delta="1000">+1,000</button>
          <button type="button" data-sbx-ash-delta="10000">+10,000</button>
          <button type="button" data-sbx-action="reset-ash">Reset</button>
        </div>
      </div>

      <div class="sbx-group">
        <div class="sbx-group-head">
          <span>PRESETS (${SANDBOX_SAVE_KEY})</span>
          <em>${state.presets.length} saved</em>
        </div>
        <div class="sbx-preset-create">
          <input type="text" maxlength="48" placeholder="Preset name..." value="${esc(presetNameDraft)}" data-sbx-input="preset-name" aria-label="Preset Name" />
          <button type="button" data-sbx-action="save-preset">Save</button>
        </div>
        <div class="sbx-preset-list">
          ${state.presets.length
            ? state.presets.map((p) => `<div class="sbx-preset-row">
                <span>${esc(p.name)}</span>
                <div>
                  <button type="button" data-sbx-preset-load="${esc(p.id)}">Load</button>
                  <button type="button" data-sbx-preset-del="${esc(p.id)}" aria-label="Delete ${esc(p.name)}">✕</button>
                </div>
              </div>`).join('')
            : '<div class="sbx-empty">No presets saved yet.</div>'}
        </div>
      </div>
    `;
  }

  function renderSpawnerPanel(state) {
    const panel = rootEl?.querySelector('[data-sbx-panel="spawner"]');
    if (!panel) return;
    const sp = state.spawner;
    const matches = searchSpawnerCatalog(controller.catalog, {
      query: searchQuery,
      filter: catalogFilter,
      limit: catalogLimit,
    });
    const totalMatches = searchSpawnerCatalog(controller.catalog, {
      query: searchQuery,
      filter: catalogFilter,
      limit: 1000,
    }).length;

    panel.innerHTML = `
      <div class="sbx-group">
        <div class="sbx-search-row">
          <input type="search" placeholder="Search ALL_ENEMY_INFO / ALL_BOSS_INFO..." value="${esc(searchQuery)}" data-sbx-input="spawner-search" aria-label="Search Mobs and Bosses" />
        </div>
        <div class="sbx-filter-row">
          ${[
            ['all', 'All'],
            ['mob', 'Mobs'],
            ['boss', 'Bosses'],
            ['td', 'TD Units'],
          ].map(([id, label]) => `<button type="button" data-sbx-filter="${id}" class="${catalogFilter === id ? 'active' : ''}">${label}</button>`).join('')}
          <span class="sbx-count-note">${matches.length}/${totalMatches}</span>
        </div>
        <div class="sbx-catalog-list" data-sbx-catalog-list>
          ${renderCatalogItemsHtml(matches, sp.selectedId, sp.source)}
        </div>
      </div>

      <div class="sbx-group">
        <div class="sbx-form-grid">
          <label>
            <span>Count (1–100)</span>
            <input type="number" min="${SANDBOX_SPAWN_COUNT_MIN}" max="${SANDBOX_SPAWN_COUNT_MAX}" value="${sp.count}" data-sbx-spawner="count" />
          </label>
          <label>
            <span>Interval (0.05–2.0s)</span>
            <input type="number" min="${SANDBOX_SPAWN_INTERVAL_MIN}" max="${SANDBOX_SPAWN_INTERVAL_MAX}" step="0.05" value="${sp.interval}" data-sbx-spawner="interval" />
          </label>
          <label>
            <span>Difficulty Tier</span>
            <select data-sbx-spawner="difficultyTier">
              ${SANDBOX_DIFFICULTY_TIERS.map((t) => `<option value="${esc(t.id)}"${sp.difficultyTier === t.id ? ' selected' : ''}>${esc(t.label)}</option>`).join('')}
            </select>
          </label>
          <label>
            <span>Target Lane</span>
            <select data-sbx-spawner="lane">
              ${SANDBOX_LANES.map((l) => `<option value="${esc(l.id)}"${sp.lane === l.id ? ' selected' : ''}>${esc(l.label)}</option>`).join('')}
            </select>
          </label>
        </div>
        <div class="sbx-mutators">
          ${SANDBOX_MUTATOR_FLAGS.map((m) => {
            const active = m.id === 'elite' ? sp.elite : sp.mutators.includes(m.id);
            return `<label class="sbx-chip${active ? ' active' : ''}"><input type="checkbox" data-sbx-mutator="${esc(m.id)}"${active ? ' checked' : ''}/> <span>${esc(m.label)}</span></label>`;
          }).join('')}
        </div>
        <div class="sbx-action-grid">
          <button type="button" class="sbx-btn-primary" data-sbx-action="spawn-now">Spawn Now</button>
          <button type="button" data-sbx-action="clear-enemies">Clear All Enemies</button>
          <button type="button" data-sbx-action="trigger-boss">Trigger Boss Entrance</button>
          <div class="sbx-wave-jump">
            <input type="number" min="1" max="999" value="${state.jumpWave}" data-sbx-input="jump-wave" aria-label="Wave Number" />
            <button type="button" data-sbx-action="jump-wave">Jump to Wave N</button>
          </div>
        </div>
      </div>
    `;
  }

  function refreshCatalogOnly() {
    const listEl = rootEl?.querySelector('[data-sbx-catalog-list]');
    const countNote = rootEl?.querySelector('.sbx-count-note');
    if (!listEl) return;
    const st = controller.getState();
    const allMatches = searchSpawnerCatalog(controller.catalog, {
      query: searchQuery,
      filter: catalogFilter,
      limit: 1000,
    });
    const visible = allMatches.slice(0, catalogLimit);
    listEl.innerHTML = renderCatalogItemsHtml(visible, st.spawner.selectedId, st.spawner.source);
    if (countNote) countNote.textContent = `${visible.length}/${allMatches.length}`;
  }

  function renderTowersPanel(state) {
    const panel = rootEl?.querySelector('[data-sbx-panel="towers"]');
    if (!panel) return;
    const towers = state.host?.towers || [];
    const slots = state.host?.slots || [];
    const emptySlots = slots.filter((s) => s.towerId === null);
    const selectedSlot = state.host?.selectedSlot ?? -1;
    const t = state.toggles;

    panel.innerHTML = `
      <div class="sbx-group">
        <div class="sbx-group-head">
          <span>CLICK ACTION &amp; OVERLAYS</span>
          <em>${towers.length} towers</em>
        </div>
        <div class="sbx-mode-row">
          ${[
            ['inspect', 'Inspect'],
            ['max3a', 'Click: Max 3A'],
            ['max3b', 'Click: Max 3B'],
            ['relocate', 'Click: Relocate'],
          ].map(([m, label]) => `<button type="button" data-sbx-tower-mode="${m}" class="${state.towerActionMode === m ? 'active' : ''}">${label}</button>`).join('')}
        </div>
        <div class="sbx-toggle-grid">
          <label class="sbx-toggle"><input type="checkbox" data-sbx-toggle="showRangeOverlay"${t.showRangeOverlay ? ' checked' : ''}/> <span>Range Overlay</span></label>
          <label class="sbx-toggle"><input type="checkbox" data-sbx-toggle="showTargetingOverlay"${t.showTargetingOverlay ? ' checked' : ''}/> <span>Targeting Overlay</span></label>
        </div>
        <div class="sbx-action-grid">
          <button type="button" data-sbx-action="max-selected-3a" ${selectedSlot < 0 ? 'disabled' : ''}>Max Selected 3A</button>
          <button type="button" data-sbx-action="max-selected-3b" ${selectedSlot < 0 ? 'disabled' : ''}>Max Selected 3B</button>
          <button type="button" class="sbx-btn-danger" data-sbx-action="wipe-towers">Wipe All Towers</button>
        </div>
      </div>

      <div class="sbx-group">
        <div class="sbx-group-head">
          <span>PLACED TOWERS (${towers.length})</span>
          <em>${state.relocateSourceSlot >= 0 ? `Moving Slot ${state.relocateSourceSlot + 1} → pick slot` : `${emptySlots.length} free slots`}</em>
        </div>
        <div class="sbx-tower-list">
          ${towers.length
            ? towers.map((tw) => `<div class="sbx-tower-row">
                <div>
                  <strong>${esc(tw.name || tw.towerId)}</strong>
                  <small>Slot ${Number(tw.slot) + 1} · Lv${tw.level}${tw.tier3Branch ? ` (${esc(tw.tier3Branch)})` : ''}</small>
                </div>
                <div class="sbx-tower-btns">
                  <button type="button" data-sbx-max-slot="${tw.slot}" data-sbx-branch="3A">3A</button>
                  <button type="button" data-sbx-max-slot="${tw.slot}" data-sbx-branch="3B">3B</button>
                  <button type="button" data-sbx-relocate-from="${tw.slot}" class="${state.relocateSourceSlot === tw.slot ? 'active' : ''}">Move</button>
                </div>
              </div>`).join('')
            : '<div class="sbx-empty">No towers placed (or mode is Arena/Peta Sumpah).</div>'}
        </div>
        ${state.relocateSourceSlot >= 0 && emptySlots.length
          ? `<div class="sbx-slot-picker">
              <span>Move to slot:</span>
              ${emptySlots.slice(0, 12).map((s) => `<button type="button" data-sbx-relocate-to="${s.index}">#${s.index + 1}</button>`).join('')}
            </div>`
          : ''}
      </div>
    `;
  }

  function renderTelemetryPanel(state) {
    const panel = rootEl?.querySelector('[data-sbx-panel="telemetry"]');
    if (!panel) return;
    const tel = state.telemetry;
    panel.innerHTML = `
      <div class="sbx-group">
        <div class="sbx-group-head">
          <span>LIVE TELEMETRY</span>
          <button type="button" class="sbx-mini-btn" data-sbx-action="reset-telemetry">Reset</button>
        </div>
        <div class="sbx-tel-grid">
          <div class="sbx-tel-card"><span>LIVE DPS</span><strong>${formatNumber(tel.liveDps, 1)}</strong></div>
          <div class="sbx-tel-card"><span>TOTAL DMG</span><strong>${formatNumber(tel.totalDamage, 0)}</strong></div>
          <div class="sbx-tel-card"><span>KILLS</span><strong>${formatNumber(tel.kills)}</strong></div>
          <div class="sbx-tel-card"><span>OVERKILL %</span><strong>${formatNumber(tel.overkillPct, 1)}%</strong></div>
          <div class="sbx-tel-card"><span>ENTITIES</span><strong>${formatNumber(tel.activeEntities)}</strong></div>
          <div class="sbx-tel-card"><span>P95 FRAME</span><strong>${formatNumber(tel.p95FrameMs, 2)} ms</strong></div>
        </div>
      </div>

      <div class="sbx-group">
        <div class="sbx-group-head">
          <span>PER-TOWER BREAKDOWN</span>
          <em>${tel.towers.length} active</em>
        </div>
        <div class="sbx-tel-table">
          ${tel.towers.length
            ? tel.towers.map((t) => `<div class="sbx-tel-row">
                <span class="sbx-tel-name">${esc(t.towerName)}</span>
                <span>${formatNumber(t.totalDamage, 0)} dmg</span>
                <span>${formatNumber(t.liveDps, 1)}/s</span>
                <span>${t.kills}k · ${formatNumber(t.overkillPct, 1)}% ok</span>
              </div>`).join('')
            : '<div class="sbx-empty">No damage telemetry recorded yet.</div>'}
        </div>
      </div>
    `;
  }

  function renderAll() {
    if (!rootEl || destroyed) return;
    const state = controller.getState();

    rootEl.querySelectorAll('[data-sbx-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.sbxTab === activeTab);
    });
    rootEl.querySelectorAll('[data-sbx-panel]').forEach((panel) => {
      panel.classList.toggle('active', panel.dataset.sbxPanel === activeTab);
    });

    const drawer = rootEl.querySelector('.sbx-drawer');
    if (drawer) drawer.classList.toggle('open', isOpen);
    const pillBtn = rootEl.querySelector('[data-sbx-action="toggle-drawer"]');
    if (pillBtn) pillBtn.setAttribute('aria-expanded', String(isOpen));

    const pillSpeed = rootEl.querySelector('[data-sbx-bind="pill-speed"]');
    if (pillSpeed) pillSpeed.textContent = state.speed === 0 ? 'PAUSED' : `${state.speed}×`;

    const modeBadge = rootEl.querySelector('[data-sbx-bind="mode-badge"]');
    if (modeBadge) modeBadge.textContent = String(state.mode || 'sandbox').toUpperCase();

    const statusMsg = rootEl.querySelector('[data-sbx-bind="status-msg"]');
    if (statusMsg) statusMsg.textContent = state.lastStatusMessage || `Isolated key: ${SANDBOX_SAVE_KEY}`;

    if (activeTab === 'controls') renderControlsPanel(state);
    else if (activeTab === 'spawner') renderSpawnerPanel(state);
    else if (activeTab === 'towers') renderTowersPanel(state);
    else if (activeTab === 'telemetry') renderTelemetryPanel(state);

    if (overlaySvg) {
      renderSvgOverlay(overlaySvg, controller.getOverlayData());
    }
  }

  function refreshLiveMetrics() {
    if (!rootEl || destroyed) return;
    const state = controller.getState();
    const pillSpeed = rootEl.querySelector('[data-sbx-bind="pill-speed"]');
    if (pillSpeed) pillSpeed.textContent = state.speed === 0 ? 'PAUSED' : `${state.speed}×`;
    const simClock = rootEl.querySelector('[data-sbx-bind="sim-clock"]');
    if (simClock) simClock.textContent = `${state.simTime.toFixed(2)}s · F${state.frameCount}`;
    if (activeTab === 'telemetry') renderTelemetryPanel(state);
    if (overlaySvg) renderSvgOverlay(overlaySvg, controller.getOverlayData());
  }

  function bindDomEvents() {
    if (!rootEl) return;
    const onClick = (ev) => {
      const target = ev.target.closest('button');
      if (!target) return;

      if (target.dataset.sbxTab) {
        activeTab = target.dataset.sbxTab;
        renderAll();
        return;
      }

      const action = target.dataset.sbxAction;
      if (action === 'toggle-drawer') {
        isOpen = !isOpen;
        renderAll();
        return;
      }
      if (action === 'close-drawer') {
        isOpen = false;
        renderAll();
        return;
      }
      if (action === 'step-frame') {
        controller.stepOneFrame();
        renderAll();
        return;
      }
      if (action === 'apply-ash') {
        const input = rootEl.querySelector('[data-sbx-input="custom-ash"]');
        const amt = Number(input?.value ?? controller.getState().customAshAmount);
        controller.setCustomAshAmount(amt);
        controller.setAsh(amt);
        renderAll();
        return;
      }
      if (action === 'reset-ash') {
        controller.resetAsh(0);
        renderAll();
        return;
      }
      if (action === 'save-preset') {
        const name = presetNameDraft || `Preset ${controller.listPresets().length + 1}`;
        controller.savePreset(name);
        presetNameDraft = '';
        renderAll();
        return;
      }
      if (action === 'spawn-now') {
        controller.spawnNow();
        renderAll();
        return;
      }
      if (action === 'clear-enemies') {
        controller.clearAllEnemies();
        renderAll();
        return;
      }
      if (action === 'trigger-boss') {
        controller.triggerBossEntrance();
        renderAll();
        return;
      }
      if (action === 'jump-wave') {
        controller.jumpToWave();
        renderAll();
        return;
      }
      if (action === 'max-selected-3a') {
        const slot = controller.getState().host?.selectedSlot ?? -1;
        if (slot >= 0) controller.instantMaxTower(slot, '3A');
        renderAll();
        return;
      }
      if (action === 'max-selected-3b') {
        const slot = controller.getState().host?.selectedSlot ?? -1;
        if (slot >= 0) controller.instantMaxTower(slot, '3B');
        renderAll();
        return;
      }
      if (action === 'wipe-towers') {
        controller.wipeAllTowers();
        renderAll();
        return;
      }
      if (action === 'reset-telemetry') {
        controller.resetTelemetry();
        renderAll();
        return;
      }

      if (target.dataset.sbxSpeed !== undefined) {
        controller.setSpeed(Number(target.dataset.sbxSpeed));
        renderAll();
        return;
      }
      if (target.dataset.sbxAshDelta !== undefined) {
        controller.addAsh(Number(target.dataset.sbxAshDelta));
        renderAll();
        return;
      }
      if (target.dataset.sbxPresetLoad) {
        controller.loadPreset(target.dataset.sbxPresetLoad);
        renderAll();
        return;
      }
      if (target.dataset.sbxPresetDel) {
        controller.deletePreset(target.dataset.sbxPresetDel);
        renderAll();
        return;
      }
      if (target.dataset.sbxFilter) {
        catalogFilter = target.dataset.sbxFilter;
        renderAll();
        return;
      }
      if (target.dataset.sbxPick) {
        controller.setSpawnerConfig({
          selectedId: target.dataset.sbxPick,
          source: target.dataset.sbxSource || 'enemy',
        });
        refreshCatalogOnly();
        return;
      }
      if (target.dataset.sbxTowerMode) {
        controller.setTowerActionMode(target.dataset.sbxTowerMode);
        renderAll();
        return;
      }
      if (target.dataset.sbxMaxSlot !== undefined) {
        controller.instantMaxTower(Number(target.dataset.sbxMaxSlot), target.dataset.sbxBranch || '3A');
        renderAll();
        return;
      }
      if (target.dataset.sbxRelocateFrom !== undefined) {
        const slot = Number(target.dataset.sbxRelocateFrom);
        controller.setTowerActionMode('relocate');
        controller.handleSlotClick(slot);
        renderAll();
        return;
      }
      if (target.dataset.sbxRelocateTo !== undefined) {
        controller.handleSlotClick(Number(target.dataset.sbxRelocateTo));
        renderAll();
      }
    };

    const onChange = (ev) => {
      const target = ev.target;
      if (target.dataset?.sbxToggle) {
        controller.setToggle(target.dataset.sbxToggle, target.checked);
        renderAll();
        return;
      }
      if (target.dataset?.sbxMutator) {
        const id = target.dataset.sbxMutator;
        const current = controller.getState().spawner;
        const nextMutators = target.checked
          ? [...new Set([...current.mutators, id])]
          : current.mutators.filter((m) => m !== id);
        controller.setSpawnerConfig({
          mutators: nextMutators,
          elite: id === 'elite' ? target.checked : current.elite,
        });
        renderAll();
        return;
      }
      if (target.dataset?.sbxSpawner) {
        const field = target.dataset.sbxSpawner;
        const val = target.type === 'number' ? Number(target.value) : target.value;
        controller.setSpawnerConfig({ [field]: val });
        return;
      }
    };

    const onInput = (ev) => {
      const target = ev.target;
      if (target.dataset?.sbxInput === 'spawner-search') {
        searchQuery = target.value;
        refreshCatalogOnly();
        return;
      }
      if (target.dataset?.sbxInput === 'custom-ash') {
        controller.setCustomAshAmount(target.value);
        return;
      }
      if (target.dataset?.sbxInput === 'preset-name') {
        presetNameDraft = target.value;
        return;
      }
      if (target.dataset?.sbxInput === 'jump-wave') {
        controller.setJumpWave(target.value);
      }
    };

    rootEl.addEventListener('click', onClick);
    rootEl.addEventListener('change', onChange);
    rootEl.addEventListener('input', onInput);
    cleanups.push(() => {
      rootEl?.removeEventListener('click', onClick);
      rootEl?.removeEventListener('change', onChange);
      rootEl?.removeEventListener('input', onInput);
    });
  }

  const handle = {
    controller,
    get isOpen() {
      return isOpen;
    },
    setOpen(next) {
      isOpen = Boolean(next);
      renderAll();
      return isOpen;
    },
    toggleDrawer() {
      isOpen = !isOpen;
      renderAll();
      return isOpen;
    },
    setTab(tab) {
      if (['controls', 'spawner', 'towers', 'telemetry'].includes(tab)) {
        activeTab = tab;
        renderAll();
      }
      return activeTab;
    },
    update(dt = 0) {
      const res = dt > 0 ? controller.tick(dt) : null;
      refreshLiveMetrics();
      return res;
    },
    render: renderAll,
    getState: () => controller.getState(),
    getOverlayData: () => controller.getOverlayData(),
    handleSlotClick: (slotIndex) => {
      const res = controller.handleSlotClick(slotIndex);
      if (res.handled) renderAll();
      return res;
    },
    unmount() {
      if (activeMount === handle) unmountSandbox();
      else handle._destroy();
    },
    _destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      while (cleanups.length) {
        const fn = cleanups.pop();
        try { fn(); } catch { /* ignore */ }
      }
      controller.detach();
      rootEl?.remove();
      overlaySvg?.remove();
      rootEl = null;
      overlaySvg = null;
    },
  };

  activeMount = handle;
  return handle;
}
