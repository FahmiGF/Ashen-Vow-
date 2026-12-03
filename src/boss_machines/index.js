// Ashen Vow — Phase C2: Pluggable Pure Boss State Machines (src/boss_machines/).
// Gives Orsella (BAB X), Frontiers/Overdrive highlights, and Phase D finale
// bosses unique multi-phase attack cycling instead of generic fallback patterns.

export const BOSS_MACHINES = {
  orsella: {
    id: 'orsella',
    phases: [
      { attacks: ['wick_lance', 'lantern_sweep'], interval: 1.55 },
      { attacks: ['wick_lance', 'lantern_ring', 'cinder_step'], interval: 1.32 },
      { attacks: ['lantern_ring', 'nine_wick_salvo', 'wick_lance'], interval: 1.12 },
      { attacks: ['all_nine_wicks', 'lantern_ring', 'wick_lance', 'ember_pyre'], interval: 0.94 },
    ],
    step(boss, phaseIndex, stepIdx, ctx = {}) {
      const idx = Math.max(0, Math.min(this.phases.length - 1, (Number(phaseIndex) || 1) - 1));
      const spec = this.phases[idx];
      const attack = spec.attacks[stepIdx % spec.attacks.length];
      return {
        machine: 'orsella',
        phase: idx + 1,
        attack,
        interval: spec.interval,
        wicksLit: idx === 3 ? 9 : Math.min(9, 2 + idx * 2 + (stepIdx % 2)),
        targetX: ctx.playerX ?? boss?.x ?? 600,
      };
    },
  },
  frostglass_ysolde: {
    id: 'frostglass_ysolde',
    phases: [
      { attacks: ['glass_shard', 'choir_chime'], interval: 1.5 },
      { attacks: ['prism_ring', 'glass_crack_slam', 'glass_shard'], interval: 1.24 },
      { attacks: ['cathedral_shatter', 'prism_ring', 'glass_crack_slam'], interval: 0.98 },
    ],
    step(boss, phaseIndex, stepIdx) {
      const idx = Math.max(0, Math.min(this.phases.length - 1, (Number(phaseIndex) || 1) - 1));
      const spec = this.phases[idx];
      const attack = spec.attacks[stepIdx % spec.attacks.length];
      return { machine: 'frostglass_ysolde', phase: idx + 1, attack, interval: spec.interval, shatterRisk: attack === 'glass_crack_slam' || attack === 'cathedral_shatter' };
    },
  },
  cindermaw_gharrow: {
    id: 'cindermaw_gharrow',
    phases: [
      { attacks: ['cinder_swipe', 'magma_plume'], interval: 1.6 },
      { attacks: ['ash_geyser', 'cinder_swipe', 'lava_surge'], interval: 1.35 },
      { attacks: ['caldera_slam', 'magma_plume', 'lava_surge'], interval: 1.1 },
      { attacks: ['abyssal_eruption', 'caldera_slam', 'lava_surge'], interval: 0.9 },
    ],
    step(boss, phaseIndex, stepIdx) {
      const idx = Math.max(0, Math.min(this.phases.length - 1, (Number(phaseIndex) || 1) - 1));
      const spec = this.phases[idx];
      const attack = spec.attacks[stepIdx % spec.attacks.length];
      return { machine: 'cindermaw_gharrow', phase: idx + 1, attack, interval: spec.interval, raisesTide: attack === 'lava_surge' || attack === 'abyssal_eruption' };
    },
  },
  meridian_oathbreaker: {
    id: 'meridian_oathbreaker',
    phases: [
      { attacks: ['chrono_cleave', 'future_echo'], interval: 1.45 },
      { attacks: ['meridian_split', 'chrono_cleave', 'rewind_slash'], interval: 1.22 },
      { attacks: ['hourglass_shatter', 'meridian_split', 'future_echo_barrage'], interval: 1.04 },
      { attacks: ['paradox_tempest', 'rewind_slash', 'chrono_cleave'], interval: 0.88 },
      { attacks: ['eternal_fracture', 'paradox_tempest', 'future_echo_barrage'], interval: 0.78 },
    ],
    step(boss, phaseIndex, stepIdx) {
      const idx = Math.max(0, Math.min(this.phases.length - 1, (Number(phaseIndex) || 1) - 1));
      const spec = this.phases[idx];
      const attack = spec.attacks[stepIdx % spec.attacks.length];
      return { machine: 'meridian_oathbreaker', phase: idx + 1, attack, interval: spec.interval, overlayShift: idx >= 2 };
    },
  },
  lastvow_unbroken_oath: {
    id: 'lastvow_unbroken_oath',
    // Six phases cycling iconic mechanics across Arcs I-XI
    phases: [
      { arcRef: 'Arc I-II', attacks: ['ashen_cleave', 'fallen_wing_dive'], interval: 1.45 },
      { arcRef: 'Arc III-IV', attacks: ['crusade_lance', 'rift_phase_slice'], interval: 1.25 },
      { arcRef: 'Arc V-VI', attacks: ['accord_decree', 'astral_orbit'], interval: 1.1 },
      { arcRef: 'Arc VII-VIII', attacks: ['meridian_echo', 'eclipse_ray'], interval: 0.98 },
      { arcRef: 'Arc IX-XI', attacks: ['cistern_surge', 'nine_wicks_chorus'], interval: 0.88 },
      { arcRef: 'The Last Vow', attacks: ['unbroken_judgment', 'oath_converge', 'ashen_cleave'], interval: 0.76 },
    ],
    step(boss, phaseIndex, stepIdx) {
      const idx = Math.max(0, Math.min(this.phases.length - 1, (Number(phaseIndex) || 1) - 1));
      const spec = this.phases[idx];
      const attack = spec.attacks[stepIdx % spec.attacks.length];
      return {
        machine: 'lastvow_unbroken_oath',
        phase: idx + 1,
        arcRef: spec.arcRef,
        attack,
        interval: spec.interval,
      };
    },
  },
};

export function getBossMachine(bossKind) {
  return BOSS_MACHINES[bossKind] || null;
}

export function stepBossMachine(boss, stepIdx = 0, ctx = {}) {
  if (!boss) return null;
  const machine = getBossMachine(boss.kind);
  if (!machine) return null;
  return machine.step(boss, boss.phase || 1, stepIdx, ctx);
}
