# PRD Plan — Phase 5+: *Convergence, Living Ash & The Road to v1.0* (`v0.49.0` → `v1.0.0`)

> **Date:** 3 December 2026  
> **Live Baseline:** `v0.48.0` (Update XXXVIII — *Wave Defense: The Iron Choir*), branch `feat/boss-voice` @ `b596546`  
> **Supersedes / Reconciles:** Pending roadmap items in [`MASTERPLAN.md`](../../MASTERPLAN.md) (Masterplan 4.0 P1–P5), [`docs/prd/phase-4-through-the-rift.md`](phase-4-through-the-rift.md), and [`docs/archive/MASTERPLAN-3.0.md`](../archive/MASTERPLAN-3.0.md) (Phases 3, 5, 6, 7).

---

## 1. Current Status Audit (Measured from Live Repo at `v0.48.0`)

### 1.1 Git, Branch & Worktree Topology

| Branch / Worktree | Commit | Status vs `HEAD` (`b596546`) | Contents & Implication |
|---|---|---|---|
| `feat/boss-voice` *(active workspace)* | `b596546` | Active `v0.48.0` | Latest shipped tree (`v0.36.0`–`v0.48.0`); contains 1 untracked file `docs/_bossdump.txt`. |
| `main` | `8a9978c` | **19 commits behind** `feat/boss-voice` | Still pinned at `v0.35.0` (*Tidewrought Cistern*); default branch is stale. |
| `swarm-sandbox-1f065582` *(worktree)* | `de2d340` | Branched off `v0.47.0` (`f1812b3`), **unmerged** | Isolated Sandbox Mode (`src/sandbox_core.js`, `src/sandbox_ui.js`, `styles-sandbox.css`, `tests/sandbox.test.js`, +3,560 lines). |
| `swarm-boss-hud-d8035a17` *(worktree)* | `f56193f` | Branched off `v0.47.0` (`f1812b3`), **2 commits unmerged** | Boss HUD, warning/preview/subtitle toast & boss voice hooks (`src/boss_hud.js`, `src/boss_voice.js`, `tests/boss_hud.test.js`, `tests/bossvoice.test.js`). |
| `swarm-defense-content-b81540c3` *(worktree)* | `54c6d15` | Branched off `v0.47.0` (`f1812b3`), **unmerged** | Defense difficulty matrix, 12 branching towers, 10 mobs, 5 bosses, scrollable dock (`src/defense_difficulty.js`, `src/defense_towers.js`, `src/defense_waves.js`, `src/wavedefense.js`, `styles-defense.css`, `tests/defense_content.test.js`, `tests/wavedefense.test.js`). **Overlaps `src/wavedefense.js` from `v0.48.0`.** |
| `swarm-blender-assets-79d2b73a` *(worktree)* | `038419d` | Branched off `v0.47.0` (`f1812b3`), **unmerged** | Blender LOD0/LOD1 WebP ORM pipeline, defense sprite atlases (`assets/sprites/defense/*`), asset lifecycle disposal (116 files changed). **Overlaps `src/blender_assets.js` & `tools/blender-gen.py` from `v0.48.0`.** |
| `feat/cinematic-trailer` | `f17e9f9` | Branched off `v0.36.0` (`41f82b4`), **1 commit unmerged** | `feat(trailer): cut 2 built from live engine footage`. |
| `feat/ui-art-refresh` | `a946aed` | Branched off `v0.36.0`, **3 commits unmerged** | Bestiary index data, portrait studio, illustrated enemy/boss Index, Level Select room thumbnails. |

### 1.2 Shipped Content & Live Engine Totals (`src/core.js`, `src/storymap.js`, `src/wavedefense.js`)

- **Version Truth:** `0.48.0` aligned across `src/version.js`, `package.json`, `src/updates.js`, `CLAUDE.md`, `MASTERPLAN.md`, `README.md`, and `index.html`.
- **Campaign & Arcs (`ALL_ROOMS = 951` rooms, indices `0–950`):**
  - `0–13`: Base Campaign + Mycelial Hollow (14 rooms, 6 bosses)
  - `14–113`: Echoes of the Forgotten World (100 levels, 30 bosses)
  - `114–353`: The Sundered Atlas (240 rooms, 16 bosses)
  - `354–413`: Hearthfall: The Hollow Court (60 rooms, 12 bosses)
  - `414–425`: Taman Peri / Faewood (12 rooms, 2 bosses)
  - `426–484`: Arc II — The Fallen Ones (59 rooms, 15 bosses)
  - `485–504`: Arc III — The Radiant Crusade (20 rooms, 5 bosses)
  - `505–524`: Arc VI — The Astral Dominion (20 rooms, 5 bosses)
  - `525–661`: Arc VIII — Eclipse of the Forgotten Gods + Godfall (37 rooms + Godfall floors, 7 bosses)
  - `662–668`: BAB IX — Tidewrought Cistern (7 rooms, Vasska)
  - `669–673`: BAB X / Arc XI — The Lanternwake (5 rooms, Orsella)
  - `674–773`: Infinite Frontiers Lv 101–200 (100 rooms, 10 bosses ending on Aethron)
  - `774–873`: Overdrive Lv 201–300 (100 rooms, 10 bosses ending on The First God, `[Q]` spell slot, 8 legendaries)
  - `874–900`: Arc IV — The Rift (27 rooms incl. 2 secret vaults, 6 bosses ending on The Devilish Scum, Phase-Shift `[F]`, Oath Resonance)
  - `901–930`: The Unwritten Expanse (30 rooms, 4 bosses ending on The Blank Author, Oath Sigils + Ink Severance `[G]`)
  - `931–950`: Arc V — The Ashfall Accord (20 rooms, 5 bosses ending on The Treaty-Breaker, Faction Choice)
- **Live Totals:** **151 bosses** (`ALL_BOSS_INFO`), **386 enemy types** (`ALL_ENEMY_INFO`), **18 base/arc classes** (`CHARACTERS`), **22 selectable 2D classes** (`ALL_SELECTABLE_CLASSES` incl. 4 Paid Sovereign Classes in `src/store.js`) + 15 Frontier 3D classes, **18 weapons**, **29 shop items** (25 standard + 4 Paid consumables).
- **Wave Defense (`v0.48.0`):** 9 maps, **32 campaign waves** (8 boss waves), **24 towers** (with SVG icons & Blender 5.3.0 GLBs/renders), **39 enemies** (28 normal + 11 bosses), 4 difficulties, Infinitower, 8-tier Spiral Chronicle.
- **Scary Mode & Standalone Modes:** All shipped and playable (Nightmare Protocol, Vigil Tree, Hunter's Kit, Dread Beyond, Arc IX Veil, Arc X Eternal Night, Stage Archive, 3D Blackveil; plus 3D Mode, Labyrinth, Online Co-op relay, Fivefold Trials, Puzzle, Riftwar MOBA, Pirate Tide, Realms, Panggung Abadi, Speedrun, Pondok Umpan, Peta Sumpah schema 3, Peta Kisah 16 sagas / 80 guardian icons, Sovereign Store, Trailer, Credits, Admin).

### 1.3 Automated Checks & Asset Inventory

- **Unit tests (`npm test`):** **883 / 883 passing** (0 failures, ~5.6 s).
- **Blender asset smoke (`npm run smoke:blender`):** **89 / 89 checks passing**.
- **3D & Render Assets on disk:**
  - `assets/3d/*.glb`: **16 files**, **4,935,216 B (~4.71 MiB)**
  - `assets/blender/*.glb`: **35 files**, **5,235,352 B (~4.99 MiB)** (4 story characters, 6 campaign bosses, 24 Wave Defense towers, 1 scenery citadel)
  - `assets/blender/*.png`: **50 EEVEE renders**, **11,285,225 B (~10.76 MiB)** (includes 16 diorama backdrops)
- **Voice Manifest (`assets/voice/manifest.json`):** `version: 1`, **0 recorded files** (`files: 0`, `paths: 0`) against the 151-boss script (`docs/voice-script.md`).

### 1.4 Measured Technical Debt & Remaining Gaps

| Area | Current State (`v0.48.0`) | Target / Gap |
|---|---|---|
| `src/main.js` monolith | **927,284 B (~905.5 KB), 21,943 lines**, **68 static imports**, only **3 dynamic `import()`** (`updates.js`, `mapeditor_ui.js`, `storymap_ui.js`) | Masterplan 4.0 P1 target: `main.js` ≤ 120 KB router; cold boot JS ≤ 900 KB (currently `src/*.js` totals **86 files / 4,422,842 B**) |
| Render-blocking CSS | **16 `<link rel="stylesheet">`** in `index.html` (only `styles-mapeditor.css` lazy-loaded) | **1** blocking stylesheet (`styles.css`), mode CSS loaded on demand |
| Title Menu UX | **~35+ menu buttons** on title screen | Consolidate into **7 top-level hubs** (Masterplan 3.0 §8.2) |
| Save Architecture | **18 separate `ashen-vow-*-v1` `localStorage` keys** across `src/*.js`; no slot system, no backup/export | Unified `src/save.js` with **3 save slots**, auto-backup, JSON export/import, debounced writes |
| Enemy & Boss Depth (Phase 3) | Enemies still use **7 core AI archetypes**; Orsella reuses Vasska's `tidebound` machine; Frontiers/Overdrive bosses share 6 pattern families | Enemy AI **7 → 16 behaviors** (`src/ai/behaviours.js`) + wind-up telegraphs; bespoke boss machines in `src/boss_machines/` |
| Story Closure (Phase 6) | **Arc VII** numeral still unused (`storymap.js`); no **BAB XI–XII** or **Arc XII Finale** | Add BAB XI–XII, Arc VII (*The Hollow Meridian*), and Arc XII (*The Last Vow*) + Oath Ledger true ending |
| Doc Drift | `MASTERPLAN.md` §1 table still references `v0.42.0`/`v0.46.0`; `phase-4-through-the-rift.md` still says `v0.47.0` is NEXT; `docs/asset-inventory.md` predates `assets/blender/` | Reconcile docs and room-ID ledger (**next free ID is `951`**, not `936`) |
| Release Gates (Phase 7) | No 30-min soak runner, no 4-player co-op load runner, no ID/EN full localization table, no 3-profile perf report | Automated `tools/soak.mjs`, `tools/coop-load.mjs`, `Low/Medium/High` perf gates, accessibility & i18n |

---

## 2. Strategic Goal & Hard Constraints

**Goal:** Move Ashen Vow from a feature-rich but fragmented `v0.48.0` tree to a fast, modular, story-complete **`v1.0.0`** without breaking existing saves, room IDs (`0–950`), or the zero-build ES-module architecture.

**Hard Constraints (Carried Forward):**
1. **Zero-build vanilla ES modules + `server.js` (no bundler, no runtime dependencies).**
2. **Pure simulation:** `src/core.js`, `src/ai/*`, `src/boss_machines/*`, and all chapter data modules remain free of DOM, Canvas, and WebAudio access, and stay deterministic at `1/120 s`.
3. **Append-only room IDs:** IDs `0–950` are locked forever. New campaign rooms start at **`951`**.
4. **Save preservation:** All 18 existing `ashen-vow-*-v1` keys must migrate cleanly into Slot 1 without data loss; old keys stay readable during the transition release.
5. **Preserve `window.__ashen`:** All existing CDP `smoke:*` scripts must continue to work through lazy proxy getters/methods even after splitting `src/main.js`.

---

## 3. Updated Append-Only Room-ID Ledger (Reconciled for `v0.48.0`)

> **Important Correction:** `MASTERPLAN-3.0.md` §10.1 originally allocated `901–915` to Unwritten Expanse and `916–935` to Arc V, leaving `936` for Arc VII. In shipped `v0.45.0` and `v0.46.0`, Unwritten Expanse took `901–930` (30 rooms) and Arc V took `931–950` (20 rooms). **All subsequent chapters MUST start at `951`.**

| Range | Content | Count | Target Release |
|---|---|---|---|
| `0–950` | All shipped content through `v0.46.0` (`ALL_ROOMS.length === 951`) | 951 | Shipped |
| `951–956` | **BAB XI — Frostglass Cathedral** (4 halls + 2 secret/boss, Ysolde) | 6 | `v0.54.0` |
| `957–962` | **BAB XII — Cinder Maw** (rising lava tide, Gharrow) | 6 | `v0.54.0` |
| `963–982` | **Arc VII — The Hollow Meridian** (future-echo rooms, 5 bosses) | 20 | `v0.55.0` |
| `983–994` | **Arc XII — The Last Vow** (finale, 3 bosses ending on The Unbroken Oath) | 12 | `v0.56.0` |
| `995–1014` | Reserved buffer for optional arc packs (Atlas secret, Undercroft, etc.) | 20 | `v0.57.0` / post-v1 |
| `9600–9644` | Scary: Arc X expansion (`9640–9644` new stages) | 45 | `v0.57.0` |

---

## 4. Phased Release Plan (`v0.49.0` → `v1.0.0`)

### Phase A · `v0.49.0` — *Convergence & Branch Hygiene* (Immediate Priority)

**Problem:** Valuable work from Dec 2 (`sandbox`, `boss-hud`, `defense-content`, `blender-assets`, plus `feat/cinematic-trailer` and `feat/ui-art-refresh`) sits stranded on divergent branches, while `main` lags 19 commits behind `feat/boss-voice`. Delaying integration multiplies merge conflicts in `src/wavedefense.js`, `src/blender_assets.js`, and `src/main.js`.

**Scope (Ordered by Conflict Risk):**
1. **Clean & Fast-Forward `main`:** Resolve or remove untracked `docs/_bossdump.txt`; merge/fast-forward `feat/boss-voice` (`v0.48.0`) onto `main` so `main` becomes the live `v0.48.0` baseline.
2. **Merge Low-Conflict Feature Slices:**
   - Integrate `swarm-sandbox-1f065582` (`src/sandbox_core.js`, `src/sandbox_ui.js`, `styles-sandbox.css`, `tests/sandbox.test.js`) with a lazy-loaded entry point in `main.js`.
   - Integrate `swarm-boss-hud-d8035a17` (`src/boss_hud.js`, `src/boss_voice.js`, `tests/boss_hud.test.js`, `tests/bossvoice.test.js`).
   - Audit and cherry-pick `feat/cinematic-trailer` (`f17e9f9`) and `feat/ui-art-refresh` (`7589ee3..a946aed` — bestiary/thumbnails) if compatible with current UI.
3. **Reconcile `v0.48.0`-Overlapping Swarm Branches:**
   - Merge `swarm-blender-assets-79d2b73a` (LOD0/LOD1 GLBs, WebP ORM / defense sprite atlases, asset disposal) on top of `v0.48.0`'s 4 new tower GLBs (`storm_lance`, `pyre_altar`, `twin_ballista`, `tithe_altar`), regenerating LOD1s for those 4 towers and updating `tools/asset-inventory.mjs` + `docs/asset-inventory.md`.
   - Rebase/reconcile `swarm-defense-content-b81540c3` (difficulty matrix, 12 branching towers, 10 mobs, 5 bosses, scrollable dock) against `v0.48.0`'s 32 waves / 24 towers / 39 enemies, ensuring no mechanic regression on ward/magicResist/revive/burn/tithe.
4. **Docs Truth Sync:** Update `MASTERPLAN.md`, `docs/prd/phase-4-through-the-rift.md`, `CLAUDE.md`, and `src/updates.js` (`v0.49.0`).

**Acceptance Criteria:**
- `main` equals the latest release commit; all merged swarm worktrees are cleanly closed/pruned.
- `npm test` (including `sandbox`, `boss_hud`, `defense_content`, `blender`, `docs`, `updates`) passes 100%.
- `npm run smoke:blender`, `npm run smoke:wavedefense`, `npm run smoke:bossvoice`, and new `smoke:sandbox` pass in headless Chrome with 0 console errors.

---

### Phase B · `v0.50.0` – `v0.51.0` — *Lighter Ash II: Boot Split, 7-Hub Menu & Unified Save Slots*

**Problem:** `src/main.js` has ballooned to **927 KB / 21,943 lines / 68 static imports**, `index.html` loads **16 blocking stylesheets**, the title menu exposes **~35 buttons**, and saves are scattered across **18 `localStorage` keys** with no slots or export.

#### Release B1 — `v0.50.0`: Boot Split & 7-Hub Shell (Masterplan 4.0 P1 completion)
1. **Mode UI Extraction (`src/modes/*_ui.js` + `src/ui/*`):**
   - Extract screen builders and run loops out of `src/main.js` into lazy-loaded modules:
     - Campaign/Core UI: `src/ui/menu.js`, `src/ui/hud.js`, `src/ui/level_select.js`, `src/ui/settings_ui.js`, `src/ui/codex_ui.js`, `src/ui/map_ui.js`, `src/ui/debug_hooks.js`
     - Mode UIs: `src/modes/wavedefense_ui.js`, `pirates_ui.js`, `moba_ui.js`, `court_ui.js`, `atlas_ui.js`, `scary_ui.js`, `mode3d_ui.js`, `labyrinth_ui.js`, `frontiers_ui.js`, `overdrive_ui.js`, `store_ui.js`, etc.
   - Move each mode's `<link rel="stylesheet">` out of `index.html` into on-demand `ensureStylesheet(...)` inside its mode loader. Keep only `styles.css` render-blocking.
   - Keep `window.__ashen` 100% backward-compatible via async proxy hooks in `src/ui/debug_hooks.js`.
2. **7-Hub Main Menu:**
   - Collapse the ~35 title-screen buttons into 7 top-level hubs: **Lanjutkan** · **Kampanye** · **Arc & Ekspansi** · **Scary Mode** · **Mode Arena** · **Arsip & Store** · **Pengaturan**.
   - Preserve keyboard/gamepad focus restoration and existing `btn-*-menu` IDs inside sub-hubs (or alias selectors) so `smoke:*` scripts don't break.
3. **Automated Budget Gate (`tests/budget.test.js`):**
   - Fail CI/unit test if `src/main.js > 120 KB`, if `index.html` has `> 1` local `<link rel="stylesheet">`, or if static boot graph exceeds target.

**Acceptance Criteria (`v0.50.0`):**
- `boot-probe.mjs`: cold boot JS **≤ 900 KB raw** (down from ~3.64 MB / 4.42 MB graph), blocking CSS **1** (`styles.css`), cold time-to-menu **≤ 1.2 s** desktop / **≤ 2.5 s** low profile.
- `src/main.js` ≤ 120 KB; `tests/budget.test.js` & `npm test` green; all mode `smoke:*` scripts green.

#### Release B2 — `v0.51.0`: Unified Save Layer (`src/save.js`) & 3 Save Slots
1. **Create `src/save.js`:** Owns all 18 `ashen-vow-*-v1` keys.
   - 3 player profile slots (`ashen-vow-slot<1..3>-<area>-v1`) + 1 rolling auto-backup (`ashen-vow-backup-v1`).
   - First-boot migration moves legacy `ashen-vow-*-v1` keys into Slot 1 non-destructively (keeps legacy keys read-only for 1 release).
   - Global keys (`settings-v1`, `voice-v1`, `bossvoice-v1`, `bossportrait-v1`) remain cross-slot by design.
   - Debounced writes (`≤ 1 write / 2 s` per key) with synchronous flush on `visibilitychange` and `pagehide`.
2. **Slot Picker & JSON Export/Import UI:**
   - Slot cards display Guardian name/class, furthest arc/room, play time, and last saved timestamp.
   - Versioned, checksummed JSON export/import per slot; every imported payload passes all mode sanitizers before committing.
   - Slot deletion requires confirmation and retains a 24-hour undo backup.

**Acceptance Criteria (`v0.51.0`):**
- `tests/save.test.js` proves v0.48.0 fixture migration into Slot 1, corrupt JSON recovery, checksum rejection on tampered import, and debounce/flush behavior.
- Admin Control Center (`admin.html`) updated with per-slot inspection.

---

### Phase C · `v0.52.0` – `v0.53.0` — *Living Ash: Enemy AI 7→16, Bespoke Boss Machines & Perf Pass*

**Problem:** Masterplan 3.0 Rule 10 requires new content to introduce genuinely distinct behavior rather than reskinning `chaser`/`ranged`/`lunge`/`slam` or sharing boss attack machines (e.g., Orsella running Vasska's `tidebound` machine; Frontiers/Overdrive bosses sharing 6 pattern families).

#### Release C1 — `v0.52.0`: Enemy AI Expansion (`7 → 16`) & Readability Pass
1. **Create `src/ai/behaviours.js` (pure, deterministic):**
   - Implement behaviors 8–16 on top of `EnemyBrain` (`src/ai_nav.js`):
     - `shielder` (directional front block, punished by flank/backstab/parry)
     - `pack` (3–5 units coordinate flank vectors)
     - `sniper` (laser telegraph, line-of-sight break cancels shot)
     - `mimic` (chest/prop disguise ambush)
     - `support` (heal/buff aura for nearby foes)
     - `teleporter` (visible sigil blink behind player)
     - `kamikaze` (rush + knockback-interruptible detonation)
     - `trapper` (places temporary platform hazards: web/ink/ice)
     - `phase-walker` (synced to Arc IV Reality A/B fracture)
2. **Telegraph & Codex Discovery Gating:**
   - Every behavior enforces a **≥ 0.35 s wind-up telegraph** (color flash + audio cue) on Normal.
   - Codex adds optional discovery tracking (unlocks enemy/boss lore details upon encounter/kill, while preserving full view in Sneak Peek/Sandbox).
3. **40-Enemy Sim Benchmark (`bench:sim`):**
   - Extend `tools/sim-bench.mjs` with a 40-enemy scenario; enforce AI budget **≤ 0.6 ms/tick** at 120 Hz and throughput **≥ 20,000 steps/s** via per-room path query caps (≤ 4 A* queries/tick) and broadphase axis rejection.

#### Release C2 — `v0.53.0`: Bespoke Boss Machines & 2D/3D Perf Pass
1. **Create `src/boss_machines/` Registry:**
   - Refactor `src/core.js` boss attack dispatch into pluggable pure state machines (`src/boss_machines/index.js`).
   - **Priority 1:** Give **Orsella, The Wickbearer** (BAB X) her own wick-lance, lantern-ring arena, and Phase 4 *"All Nine Wicks"* machine (retiring `tidebound` reuse).
   - **Priority 2:** Give unique machines to **Frontiers (10 bosses)** and **Overdrive (10 bosses)** per Masterplan 3.0 §6 (e.g., *Chronos* clock-hand sweeps, *Architect of Nothing* room-geometry swaps, *The First God* 8-school cycling).
   - **Priority 3:** Signature moves for Echoes mini-bosses and Atlas guardians.
2. **2D & 3D Performance Pass (Masterplan 4.0 P2–P3):**
   - Apply gradient/halo caching (`0` per-frame gradient allocations across all room types) and offscreen entity culling across Godfall, Riftwar, Wave Defense, and Overdrive.
   - Ensure asset lifecycle disposal (`glb.js` / `webgl3d.js` / `boss_portrait.js`) frees WebGL buffers & textures when exiting 3D/dialogue modes.
   - Target `probe:render` & `profile:frames`: campaign canvas **≤ 8 ms**, `drawBackground` **≤ 4 ms**, `p95` interval **≤ 16.7 ms** desktop / **≤ 33.3 ms** low profile.

**Acceptance Criteria (`v0.52.0`–`v0.53.0`):**
- Every behavior 8–16 has a 600-tick deterministic Node test proving its signature action.
- Every migrated boss has a deterministic Node fight test proving unique phase/attack execution without regressions in `bosscore.test.js`.
- Before/after `bench:sim`, `probe:render`, and `profile:frames` measurements recorded in `UPDATE_LOG`.

---

### Phase D · `v0.54.0` – `v0.56.0` — *The Last Vow: Completing the Story Campaign (`951–994`)*

**Problem:** `storymap.js` still reserves **Arc VII** as an unused numeral, and the campaign lacks its final two side chapters (BAB XI–XII) and the true ending (**Arc XII — The Last Vow**).

| Release | Chapter & Room IDs | New Bosses & Core Mechanics | Key Files |
|---|---|---|---|
| **`v0.54.0`** | **BAB XI — Frostglass Cathedral** (`951–956`) & **BAB XII — Cinder Maw** (`957–962`) | **Ysolde, the Glass Abbess** (3 phases, cracking glass floors on 2nd landing); **Gharrow, Maw of Cinders** (4 phases, rising lava tide timer). Plus **Warung Abu Fast Travel** & optional **25% Ash Banking** (off on Nightmare/Abyssal). | `src/frostglass.js`, `src/cindermaw.js`, `src/core.js`, `src/zones.js`, `tests/frostglass.test.js`, `tests/cindermaw.test.js` |
| **`v0.55.0`** | **Arc VII — The Hollow Meridian** (`963–982`, 20 rooms) | **5 bosses** (*Meridian Clockmaid*, *Future Mordrake*, *Future Vhael*, *The Hollow Hour*, *Meridian Oathbreaker* — 5 phases). Mechanic: **Future-Room Overlays** revisiting decayed future echoes of base rooms. Fills the final missing Arc numeral in `storymap.js` & `credits.js`. | `src/meridian.js`, `src/core.js`, `src/storymap.js`, `src/credits.js`, `tests/meridian.test.js` |
| **`v0.56.0`** | **Arc XII — The Last Vow** (`983–994`, 12 rooms) | **3 bosses**: *Ash Regent* (3 phases), *The Last Warden* (4 phases), and **The Unbroken Oath** (6 phases — cycling mechanics from Arcs I–XI). Unlocks **True Ending** + **Oath Ledger** epilogue screen summarizing every cleared arc, ending, and guardian. | `src/lastvow.js`, `src/core.js`, `src/storymap.js`, `src/credits.js`, `tests/lastvow.test.js` |

**Acceptance Criteria (Phase D):**
- All new rooms respect the 20-body / 4-archetype / 1-elite contract (for standard halls), pass `validate<Chapter>Rooms()` non-overlap checks (`951–994`), and have bespoke `src/boss_machines/` definitions.
- `storymap.js` reaches **100% arc numeral continuity** (Arc I–XII + Prolog + side sagas, zero unused/locked numerals).
- True Ending unlocks only after clearing required prior arcs (with clear progress indicators in the hub) and plays cleanly with zero debug hooks.

---

### Phase E · `v0.57.0` – `v0.58.0` — *Every Door Deepened, Asset Optimization & Voice Baking*

**Scope:**
1. **High-Value Mode Expansions (Selective from Masterplan 3.0 §5):**
   - **Pirate Tide Act III** (+5 routes, +2 islands, sea boss *The Drowned Crown*, gold-bought hull/sail/cannon upgrades).
   - **3D Blackveil Sites 6–7** (*Saint Orra's Bell Tower*, *Blackwater Ferry*, flashlight battery + locker hiding, killable 3-phase *The Keeper of Blackveil*).
   - **Panggung Abadi Boss Rush Ladder** (encore bosses for Vasska, Orsella, Aethron, The First God, The Unbroken Oath + time medals).
   - *(Explicit Cut Line: Do not add new standalone modes or Wonderland/Alien Mode before `v1.0.0`; defer extra Puzzle/MOBA/Realms packs if schedule tightens.)*
2. **3D Asset Budget (`≤ 3.5 MiB` GLB Target):**
   - Apply quantized positions/normals (`export-glb.mjs` / `blender-gen.py`) across all `assets/3d/*.glb` (currently 4.71 MiB) and `assets/blender/*.glb` (currently 4.99 MiB) without breaking skinning, 3 LODs, or collision proxies.
   - Author priority interior/environment prop kits for Blackveil & Campaign (`docs/asset-inventory.md` gap list) within the `≤ 3.5 MiB` per-mode load budget.
3. **Boss & Trailer Voice Pass (`assets/voice/manifest.json`):**
   - Populate `assets/voice/manifest.json` with recorded/baked MP3 assets for at least the **Base Campaign (6 bosses)**, **BAB IX–XII**, **Arc XII Finale**, and **Trailer (`ident.mp3` + narration)** so offline players hear real voiced lines instead of 0/151 manifest coverage.

---

### Phase F · `v0.59.0` → `v1.0.0` — *Oath Kept: Localization, Accessibility & Release Gates*

**Scope:**
1. **Full Bilingual Localization (Indonesian & English):**
   - Extract UI/gameplay strings into `src/i18n/id.js` and `src/i18n/en.js` with a runtime selector in Settings 2.0 and an automated `tests/i18n.test.js` missing-key / placeholder-parity check.
2. **Accessibility Suite:**
   - One-handed control preset, hold-to-toggle for all hold inputs, colorblind telegraph palettes, ghost/boss audio cue captions, and a global *"No Flashing / Reduced Motion"* switch respected across 2D, 3D, and dialogue portraits.
3. **Optional Cloud Save (`server.js` `/api/save`):**
   - Local-account token save sync with `updatedAt` conflict detection and manual side-by-side slot resolution UI (never silently overwrites local progress).
4. **Release Gates (`v1.0.0` Candidate Verification):**
   - **30-min Memory Soak (`tools/soak.mjs`):** Repeated mode enter/exit across 2D, 3D, Wave Defense, Pirate Tide, Scary Mode; heap growth **≤ 10%** post-GC, **0** detached canvases, **0** leaked RAF/audio nodes.
   - **4-Player Co-op Load (`tools/coop-load.mjs`):** 20 Hz snapshots at **≤ 40 KB/s per client**, reconnect + host migration verified.
   - **3-Profile Hardware Benchmarks (`Low / Medium / High`):** Chrome CDP runs with recorded p50/p95/p99 frame intervals, LoAF > 50 ms count, and cold boot metrics.
   - **Clean Full Playthrough:** End-to-end playthrough from `Gerbang Abu` (Room 0) through `The Unbroken Oath` True Ending with `window.__ashen` unused, `audit:gadgets` green across 10 viewports (`320×568` to `1920×1080`), and exact credits preserved (`"Made by SealiusHQ with a lot of support from Contributors"`).

---

## 5. Immediate Actionable Next Tasks (Slice Breakdown for `v0.49.0` & `v0.50.0`)

Each task is sized **S/M (1–5 files)** with explicit verification so work can start immediately:

- [ ] **Task 1 (`S`): Clean working tree & fast-forward `main` to `v0.48.0`**
  - Inspect/delete or commit `docs/_bossdump.txt`; fast-forward `main` to `feat/boss-voice` (`b596546`).
  - *Verify:* `git status` clean; `git rev-parse main` === `git rev-parse feat/boss-voice`; `npm test` green.
- [ ] **Task 2 (`M`): Merge `swarm-boss-hud-d8035a17` & `swarm-sandbox-1f065582`**
  - Cherry-pick/merge `boss_hud` and `sandbox` onto `main`; wire Sandbox lazily into menu & `window.__ashen`.
  - *Verify:* `npm test` green with `tests/boss_hud.test.js`, `tests/bossvoice.test.js`, `tests/sandbox.test.js`; Chrome smoke passes.
- [ ] **Task 3 (`M`): Reconcile `swarm-blender-assets-79d2b73a` & `swarm-defense-content-b81540c3`**
  - Rebase Blender LOD1/atlas pipeline onto `v0.48.0`'s 24 towers; merge Defense content matrix without dropping `v0.48.0` waves 25–32 / Iron Choir mechanics.
  - *Verify:* `npm run smoke:blender`, `npm run smoke:wavedefense`, and `npm test` all pass; regenerate `docs/asset-inventory.md`.
- [ ] **Task 4 (`S`): Reconcile docs & cut `v0.49.0`**
  - Triage `feat/cinematic-trailer` & `feat/ui-art-refresh`, prune merged worktrees, sync `MASTERPLAN.md`, `CLAUDE.md`, `README.md`, `src/updates.js`, `src/version.js`, and `package.json` to `0.49.0`.
  - *Verify:* `tests/docs.test.js` & `tests/updates.test.js` pass.
- [ ] **Task 5 (`M`): First `v0.50.0` vertical slice — extract Wave Defense, Pirate Tide, & MOBA UIs + lazy CSS**
  - Move UI/render bindings out of `src/main.js` into `src/modes/*_ui.js` with `ensureStylesheet(...)` and `src/ui/debug_hooks.js` async proxies.
  - *Verify:* `tools/boot-probe.mjs` shows cold JS & CSS drop; `smoke:wavedefense`, `smoke:pirates`, `smoke:moba` pass.
- [ ] **Task 6 (`M`): Second `v0.50.0` vertical slice — extract Campaign hubs, Scary, 3D, & 7-Hub Menu + `tests/budget.test.js`**
  - Finish splitting `src/main.js` down to `≤ 120 KB`, switch title screen to 7 hubs, enforce `≤ 900 KB` cold JS & `1` blocking CSS in `tests/budget.test.js`.
  - *Verify:* `npm test`, `tools/boot-probe.mjs`, and `npm run audit:gadgets` pass across desktop & `390×844`.

---

## 6. Risks & Explicit Cut Lines

| Risk | Likelihood | Mitigation | Cut Line (If Schedule Tightens) |
|---|---|---|---|
| Merging `swarm-defense-content` overwrites `v0.48.0` Iron Choir wave/tower mechanics | High | Merge file-by-file preserving `WAVE_DEFENSE_TOTAL_WAVES = 32` and all 24 towers + new mechanics; run `tests/wavedefense.test.js` + `tests/defense_content.test.js` together | Defer branching tower upgrades UI if conflicts stall `v0.49.0`, keep `v0.48.0` 32 waves intact |
| Splitting `src/main.js` breaks `window.__ashen` CDP smoke scripts | Medium | Build `src/ui/debug_hooks.js` first; run all `smoke:*` scripts after each vertical slice | — *(cannot cut; P1 prerequisite for clean `v1.0.0`)* |
| 151 bespoke boss machines delay story finale | Medium | Prioritize Orsella, Arc VII, BAB XI–XII, Arc XII, Frontiers (10), and Overdrive (10) first; group minor Echoes mini-bosses by signature modifier | Keep shared pattern families on Echoes/Atlas minor guardians if needed |
| Human voice recording unavailable for all 151 bosses | High | Keep procedural `voice_fx.js` stings + baked ElevenLabs/manifest clips for Base 6 + Finale bosses | Ship full manifest for Trailer + Base/Finale bosses; keep stings for side bosses |
| Scope creep from unscheduled modes | Medium | Lock scope to §4; anything outside (Wonderland, Alien Mode, War Update, Prestige) goes to post-`v1.0` backlog | Cut Phase E standalone packs (Pirate Act III, extra 3D environment interiors) before Phase D finale or Phase F release gates |
