// Lazy-loaded controller for PETA KISAH (storyline map).
import {
  STORY_ARCS,
  STORY_CURRENT_ID,
  STORY_GUARDIAN_ROLES,
  adjacentStoryArc,
  sanitizeStoryArcId,
  searchStoryArcs,
  storyArcFor,
  storyArcGlyph,
  storyGlyphSvg,
  storyGuardianRole,
  storyGuardians,
  storyKindLabel,
  storyLegend,
  storyMapSummary,
  storyRoster,
  storyRoute,
  storyStatusLabel,
} from './storymap.js';

export function createStoryMapController(ctx) {
  const {
    $,
    esc,
    getMenuView,
    setMenuView,
    setStarted,
    setPaused,
    clearShellOverlays,
    clearHeldKeys,
    syncScreens,
    showMenu,
  } = ctx;

  let storyArcId = STORY_CURRENT_ID;
  let storySearch = '';
  let storyView = 'arc'; // 'arc' | 'guardians'
  let roleFilter = null; // guardian role id or null
  let domBound = false;

  function storyMetaCell(label, value) {
    return `<div class="storymap-meta-cell"><span>${esc(label)}</span><strong>${esc(String(value))}</strong></div>`;
  }

  function guardianCard(guardian, { showArc = null } = {}) {
    const role = storyGuardianRole(guardian.role);
    const phases = Math.max(1, Number(guardian.phases) || 1);
    const pips = '<i></i>'.repeat(phases);
    const dim = roleFilter && roleFilter !== guardian.role ? ' is-dim' : '';
    return `
      <figure class="storymap-guardian is-${esc(guardian.role)}${dim}" style="--role-color:${role.tone}"
        data-guardian-role="${esc(guardian.role)}" data-guardian-name="${esc(guardian.name)}">
        <span class="storymap-guardian-glyph">${storyGlyphSvg(guardian.glyph, { size: 20 })}</span>
        <figcaption>
          <strong>${esc(guardian.name)}</strong>
          <span class="storymap-guardian-title">${esc(guardian.title || '')}</span>
          <em>${esc(role.label)}</em>
          ${showArc ? `<span class="storymap-guardian-arc">${esc(showArc.numeral)} · ${esc(showArc.title)}</span>` : ''}
          <span class="storymap-pips" aria-label="${phases} fase" title="${phases} fase">${pips}</span>
        </figcaption>
      </figure>`;
  }

  function renderStoryArc() {
    const detail = $('storymap-detail');
    if (!detail) return;
    const arc = storyArcFor(storyArcId) || STORY_ARCS[0];
    const index = STORY_ARCS.findIndex((entry) => entry.id === arc.id);
    const prev = adjacentStoryArc(arc.id, -1);
    const next = adjacentStoryArc(arc.id, 1);
    const guardians = storyGuardians(arc);
    detail.style.setProperty('--arc-color', arc.color);

    detail.innerHTML = `
      <header class="storymap-arc-head">
        <div class="storymap-arc-titleblock">
          <p class="storymap-arc-num">${esc(arc.numeral)}<i>${esc(storyKindLabel(arc))}</i></p>
          <h3>${esc(arc.title)}</h3>
          <p class="storymap-arc-sub">${esc(arc.subtitle)}</p>
        </div>
        <div class="storymap-arc-side">
          <span class="storymap-arc-glyph" aria-hidden="true">${storyGlyphSvg(storyArcGlyph(arc), { size: 26 })}</span>
          <span class="storymap-badge${arc.kind === 'locked' ? ' locked' : ''}">${esc(storyStatusLabel(arc))}</span>
        </div>
      </header>
      <div class="storymap-meta">
        ${storyMetaCell('RILIS', arc.era)}
        ${storyMetaCell('CAKUPAN', arc.scope)}
        ${storyMetaCell('BAB', arc.chapters || '—')}
        ${storyMetaCell('BOSS', arc.bosses || '—')}
      </div>
      <p class="storymap-summary-text">${esc(arc.summary)}</p>
      <h4 class="storymap-heading">ALUR CERITA</h4>
      <ol class="storymap-beats">
        ${arc.beats.map((beat) => `<li>${esc(beat)}</li>`).join('')}
      </ol>
      ${guardians.length ? `
        <h4 class="storymap-heading">PENJAGA ARC
          <span class="storymap-heading-count">${guardians.length} dari ${arc.bosses || guardians.length} bos</span>
        </h4>
        <div class="storymap-guardians">
          ${guardians.map(guardianCard).join('')}
        </div>` : ''}
      <h4 class="storymap-heading">TOKOH &amp; PENJAGA</h4>
      <div class="storymap-cast">
        ${arc.cast.map((name) => `<span>${esc(name)}</span>`).join('')}
      </div>
      <p class="storymap-note">${esc(arc.note)}</p>
      <nav class="storymap-nav" aria-label="Pindah arc">
        <button class="btn btn-ghost btn-small" type="button" data-story-step="-1"${prev ? '' : ' disabled'}>
          ${prev ? `← ${esc(prev.numeral)}` : '← AWAL'}
        </button>
        <span>${index + 1} / ${STORY_ARCS.length}</span>
        <button class="btn btn-ghost btn-small" type="button" data-story-step="1"${next ? '' : ' disabled'}>
          ${next ? `${esc(next.numeral)} →` : 'AKHIR →'}
        </button>
      </nav>
    `;
  }

  function buildLegend() {
    const legend = $('storymap-legend');
    if (!legend) return;
    legend.innerHTML = `
      <span class="storymap-legend-title">LEGENDA IKON</span>
      ${storyLegend().map((role) => `
        <button class="storymap-legend-item${roleFilter === role.id ? ' is-active' : ''}" type="button"
          data-story-role="${esc(role.id)}" aria-pressed="${roleFilter === role.id}"
          style="--role-color:${role.tone}" title="${esc(role.hint)}">
          ${storyGlyphSvg(role.glyph, { size: 14 })}
          <span>${esc(role.label)}</span>
        </button>`).join('')}
      <span class="storymap-legend-item storymap-legend-pips" title="Jumlah fase pertarungan">
        <span class="storymap-pips" aria-hidden="true"><i></i><i></i><i></i></span>
        <span>FASE</span>
      </span>
      ${roleFilter ? '<button class="storymap-legend-clear" type="button" data-story-role="">SEMUA</button>' : ''}
    `;
  }

  function guardianMatches(arcOrId) {
    if (!roleFilter) return true;
    const arc = typeof arcOrId === 'string' ? storyArcFor(arcOrId) : arcOrId;
    return storyGuardians(arc).some((guardian) => guardian.role === roleFilter);
  }

  function buildRail() {
    const rail = $('storymap-rail');
    if (!rail) return;
    const list = searchStoryArcs(storySearch);
    if (!list.length) {
      rail.innerHTML = '<p class="storymap-empty">Tidak ada arc, bos, atau tokoh yang cocok.</p>';
      return;
    }
    rail.innerHTML = list.map((arc) => {
      const dim = roleFilter && !guardianMatches(arc) ? ' no-role' : '';
      return `
      <button class="storymap-chip${arc.id === storyArcId ? ' active' : ''}${arc.kind === 'locked' ? ' locked' : ''}${dim}"
        type="button" data-story-arc="${esc(arc.id)}" style="--arc-color:${arc.color}">
        <span class="storymap-chip-num">${storyGlyphSvg(storyArcGlyph(arc), { size: 12 })}${esc(arc.numeral)}</span>
        <span class="storymap-chip-title">${esc(arc.title)}</span>
        <span class="storymap-chip-meta">${esc(storyKindLabel(arc))} · ${esc(storyStatusLabel(arc))}</span>
        <span class="storymap-chip-bosses" title="${arc.bosses || 0} bos">${arc.bosses || 0}</span>
      </button>`;
    }).join('');
  }

  // ── Route strip: the whole timeline as glyph nodes ───────────────────────
  function buildRoute() {
    const route = $('storymap-route');
    if (!route) return;
    const matches = new Set(searchStoryArcs(storySearch).map((arc) => arc.id));
    route.innerHTML = storyRoute().map((node) => {
      const dim = (roleFilter && !guardianMatches(node.id)) || !matches.has(node.id) ? ' is-dim' : '';
      return `
      <button class="storymap-node${node.id === storyArcId ? ' is-active' : ''}${node.locked ? ' is-locked' : ''}${dim}"
        type="button" data-story-arc="${esc(node.id)}" data-route-node="${esc(node.id)}"
        style="--arc-color:${node.color}" title="${esc(node.numeral)} · ${esc(node.title)}"
        aria-label="${esc(node.numeral)} ${esc(node.title)}">
        <span class="storymap-node-glyph">${storyGlyphSvg(node.glyph, { size: 14 })}</span>
        <span class="storymap-node-num">${esc(node.numeral)}</span>
      </button>`;
    }).join('<span class="storymap-node-link" aria-hidden="true"></span>');
  }

  function syncRoute() {
    const route = $('storymap-route');
    route?.querySelectorAll('[data-route-node]').forEach((node) => {
      node.classList.toggle('is-active', node.dataset.routeNode === storyArcId);
    });
  }

  // ── Guardian index view ──────────────────────────────────────────────────
  function renderGuardianIndex() {
    const detail = $('storymap-detail');
    if (!detail) return;
    const rows = STORY_ARCS.map((arc) => ({
      arc,
      guardians: storyGuardians(arc).filter((guardian) => !roleFilter || guardian.role === roleFilter),
    })).filter((row) => row.guardians.length);
    const total = rows.reduce((sum, row) => sum + row.guardians.length, 0);
    detail.style.setProperty('--arc-color', '#c99a56');
    detail.innerHTML = `
      <header class="storymap-arc-head">
        <div class="storymap-arc-titleblock">
          <p class="storymap-arc-num">INDEKS<i>${esc(roleFilter ? storyGuardianRole(roleFilter).label : 'SEMUA PERAN')}</i></p>
          <h3>PENJAGA ASHEN VOW</h3>
          <p class="storymap-arc-sub">Setiap bos yang tampil di Peta Kisah, dikelompokkan menurut arc asalnya.</p>
        </div>
        <div class="storymap-arc-side">
          <span class="storymap-arc-glyph" aria-hidden="true">${storyGlyphSvg(roleFilter ? storyGuardianRole(roleFilter).glyph : 'crown', { size: 26 })}</span>
          <span class="storymap-badge">${total} PENJAGA</span>
        </div>
      </header>
      ${rows.map(({ arc, guardians }) => `
        <section class="storymap-index-group" style="--arc-color:${arc.color}">
          <h4 class="storymap-heading">${esc(arc.numeral)} · ${esc(arc.title)}
            <span class="storymap-heading-count">${guardians.length} ikon</span>
          </h4>
          <div class="storymap-guardians">
            ${guardians.map((guardian) => guardianCard(guardian, { showArc: null })).join('')}
          </div>
        </section>`).join('')}
      ${rows.length ? '' : '<p class="storymap-empty">Tidak ada penjaga dengan peran itu.</p>'}
      <nav class="storymap-nav" aria-label="Pindah tampilan">
        <button class="btn btn-ghost btn-small" type="button" data-story-view="arc">← KEMBALI KE ARC</button>
        <span>${rows.length} / ${STORY_ARCS.length} arc</span>
        <button class="btn btn-ghost btn-small" type="button" data-story-role="">SEMUA PERAN</button>
      </nav>
    `;
  }

  function buildStoryMap() {
    const summary = storyMapSummary();
    const summaryEl = $('storymap-summary');
    if (summaryEl) {
      summaryEl.innerHTML = [
        ['SAGA', summary.total],
        ['RILIS', summary.shipped],
        ['ARC UTAMA', summary.main],
        ['BOSS', summary.bosses],
        ['PENJAGA', summary.guardians],
      ].map(([label, value]) => storyMetaCell(label, value)).join('');
    }

    const list = searchStoryArcs(storySearch);
    if (list.length && !list.some((arc) => arc.id === storyArcId)) {
      storyArcId = list[0].id;
    }

    buildLegend();
    buildRoute();
    buildRail();
    syncViewButtons();
    if (storyView === 'guardians') renderGuardianIndex();
    else renderStoryArc();
  }

  function syncViewButtons() {
    document.querySelectorAll('[data-story-view]').forEach((button) => {
      if (!button.classList.contains('storymap-view')) return;
      const active = button.dataset.storyView === storyView;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function setStoryView(view) {
    storyView = view === 'guardians' ? 'guardians' : 'arc';
    buildStoryMap();
    $('storymap-detail')?.scrollTo?.({ top: 0 });
  }

  function toggleRoleFilter(role) {
    const next = role && role !== roleFilter ? role : null;
    roleFilter = Object.hasOwn(STORY_GUARDIAN_ROLES, next || '') ? next : null;
    buildStoryMap();
  }

  function selectStoryArc(id) {
    storyArcId = sanitizeStoryArcId(id);
    storyView = 'arc';
    const rail = $('storymap-rail');
    rail?.querySelectorAll('[data-story-arc]').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.storyArc === storyArcId);
    });
    syncRoute();
    syncViewButtons();
    renderStoryArc();
    $('storymap-detail')?.scrollTo?.({ top: 0, behavior: 'smooth' });
  }

  function open(arcId) {
    clearShellOverlays();
    setStarted(false);
    setPaused(false);
    setMenuView('storymap');
    storyArcId = sanitizeStoryArcId(arcId || storyArcId || STORY_CURRENT_ID);
    storySearch = '';
    storyView = 'arc';
    roleFilter = null;
    const search = $('storymap-search');
    if (search) search.value = '';
    clearHeldKeys();
    buildStoryMap();
    syncScreens();
    return true;
  }

  function close() {
    showMenu();
  }

  function bindDom() {
    if (domBound) return;
    domBound = true;
    $('storymap-rail')?.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-story-arc]');
      if (chip) selectStoryArc(chip.dataset.storyArc);
    });
    $('storymap-route')?.addEventListener('click', (event) => {
      const node = event.target.closest('[data-story-arc]');
      if (node) selectStoryArc(node.dataset.storyArc);
    });
    $('storymap-detail')?.addEventListener('click', (event) => {
      const view = event.target.closest('[data-story-view]');
      if (view) { setStoryView(view.dataset.storyView); return; }
      const role = event.target.closest('[data-story-role]');
      if (role) { toggleRoleFilter(role.dataset.storyRole || null); return; }
      const step = event.target.closest('[data-story-step]');
      if (!step) return;
      const target = adjacentStoryArc(storyArcId, Number(step.dataset.storyStep));
      if (target) selectStoryArc(target.id);
    });
    $('storymap-legend')?.addEventListener('click', (event) => {
      const role = event.target.closest('[data-story-role]');
      if (!role) return;
      toggleRoleFilter(role.dataset.storyRole || null);
    });
    document.querySelectorAll('[data-story-view]').forEach((button) => {
      if (!button.classList.contains('storymap-view')) return;
      button.addEventListener('click', () => setStoryView(button.dataset.storyView));
    });
    $('storymap-search')?.addEventListener('input', (event) => {
      storySearch = event.target.value || '';
      buildStoryMap();
    });
    document.addEventListener('keydown', (event) => {
      if (getMenuView() !== 'storymap') return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || event.target?.isContentEditable) return;
      if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        selectStoryArc(event.key === 'Home' ? STORY_ARCS[0].id : STORY_ARCS[STORY_ARCS.length - 1].id);
        return;
      }
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      const target = adjacentStoryArc(storyArcId, step);
      if (!target) return;
      event.preventDefault();
      selectStoryArc(target.id);
    });
  }

  function snapshot() {
    const arc = storyArcFor(storyArcId) || STORY_ARCS[0];
    return {
      loaded: true,
      open: getMenuView() === 'storymap',
      selected: storyArcId,
      view: storyView,
      roleFilter,
      query: storySearch,
      results: searchStoryArcs(storySearch).map((entry) => entry.id),
      summary: storyMapSummary(),
      legend: storyLegend(),
      guardians: storyGuardians(arc).map((guardian) => ({
        ...guardian,
        roleLabel: storyGuardianRole(guardian.role).label,
      })),
      roster: storyRoster(),
      arcs: STORY_ARCS.map((entry) => ({ ...entry, status: storyStatusLabel(entry), kindLabel: storyKindLabel(entry) })),
      arc: { ...arc, status: storyStatusLabel(arc), kindLabel: storyKindLabel(arc) },
    };
  }

  return {
    bindDom,
    open,
    close,
    selectStoryArc,
    setStoryView,
    toggleRoleFilter,
    snapshot,
  };
}
