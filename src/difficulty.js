// Ashen Vow — campaign difficulty profiles.
// Pure data so the core simulation, settings UI, and Node tests share one source.
export const DIFFICULTY_VERSION = 1;

export const DIFFICULTIES = [
  {
    id: 'story', name: 'Story Mode', localName: 'Mode Cerita', tag: 'Relaxed',
    desc: 'Fokus pada eksplorasi dan cerita; tekanan musuh ringan dan pemulihan sangat longgar.',
    enemyDamage: 0.5, enemyHp: 0.62, enemySpeed: 0.8, detection: 0.7, attackRate: 0.72,
    reaction: 1.35, aggression: 0.62, bossDamage: 0.5, bossHp: 0.65, bossPatterns: 'reduced',
    recovery: 1.75, resources: 1.6, hazards: 0.5, elite: 0.6, reward: 0.9,
    tutorial: true, unlock: 'always', phaseGrace: 0.22,
  },
  {
    id: 'easy', name: 'Easy', localName: 'Mudah', tag: 'Forgiving',
    desc: 'Kerusakan & HP musuh dikalibrasi ulang lebih ramah pemula; sumber pemulihan lebih melimpah.',
    enemyDamage: 0.62, enemyHp: 0.76, enemySpeed: 0.88, detection: 0.82, attackRate: 0.84,
    reaction: 1.22, aggression: 0.78, bossDamage: 0.65, bossHp: 0.78, bossPatterns: 'standard',
    recovery: 1.45, resources: 1.3, hazards: 0.65, elite: 0.78, reward: 0.95,
    tutorial: true, unlock: 'always', phaseGrace: 0.16,
  },
  {
    id: 'normal', name: 'Normal', localName: 'Normal', tag: 'Recommended',
    desc: 'Keseimbangan inti yang disempurnakan: kurva bos standar, hazard terbaca, dan hadiah abu seimbang.',
    enemyDamage: 1, enemyHp: 1, enemySpeed: 1, detection: 1, attackRate: 1,
    reaction: 1, aggression: 1, bossDamage: 1, bossHp: 1, bossPatterns: 'standard',
    recovery: 1, resources: 1.1, hazards: 0.92, elite: 1, reward: 1,
    tutorial: true, unlock: 'always', phaseGrace: 0.12,
  },
  {
    id: 'hard', name: 'Hard', localName: 'Sulit', tag: 'Demanding',
    desc: 'Musuh lebih agresif, bos lebih tangguh (+16% HP), hadiah Abu dan Crowns lebih tinggi.',
    enemyDamage: 1.18, enemyHp: 1.18, enemySpeed: 1.06, detection: 1.14, attackRate: 1.16,
    reaction: 0.88, aggression: 1.2, bossDamage: 1.2, bossHp: 1.16, bossPatterns: 'advanced',
    recovery: 0.86, resources: 0.95, hazards: 1.14, elite: 1.25, reward: 1.25,
    tutorial: false, unlock: 'always', phaseGrace: 0.07,
  },
  {
    id: 'nightmare', name: 'Nightmare', localName: 'Mimpi Buruk', tag: 'Advanced',
    desc: 'Kombinasi musuh penuh, bos dengan mekanik tambahan, dan imbalan tantangan +45%.',
    enemyDamage: 1.42, enemyHp: 1.34, enemySpeed: 1.15, detection: 1.26, attackRate: 1.28,
    reaction: 0.8, aggression: 1.38, bossDamage: 1.4, bossHp: 1.3, bossPatterns: 'full',
    recovery: 0.76, resources: 0.85, hazards: 1.3, elite: 1.46, reward: 1.45,
    tutorial: false, unlock: 'campaign', phaseGrace: 0.05, challenge: true,
  },
  {
    id: 'abyssal', name: 'Abyssal', localName: 'Abisal', tag: 'Endgame challenge',
    desc: 'Tantangan puncak: kerusakan maksimum, bos (+50% HP), dan hadiah tantangan +75%.',
    enemyDamage: 1.62, enemyHp: 1.55, enemySpeed: 1.24, detection: 1.4, attackRate: 1.38,
    reaction: 0.7, aggression: 1.58, bossDamage: 1.62, bossHp: 1.5, bossPatterns: 'abyssal',
    recovery: 0.65, resources: 0.75, hazards: 1.48, elite: 1.72, reward: 1.75,
    tutorial: false, unlock: 'campaign', phaseGrace: 0.035, challenge: true,
  },
];

export const DIFFICULTY_BY_ID = Object.fromEntries(DIFFICULTIES.map((entry) => [entry.id, entry]));
export const DIFFICULTY_IDS = DIFFICULTIES.map((entry) => entry.id);
export const HIGH_DIFFICULTIES = ['nightmare', 'abyssal'];

export function difficultyConfig(id) {
  return DIFFICULTY_BY_ID[id] || DIFFICULTY_BY_ID.normal;
}

export function difficultyUnlocked(id, progress = {}) {
  const config = difficultyConfig(id);
  if (config.unlock === 'always') return true;
  const cleared = (progress.cleared || []).filter(Boolean).length;
  const eclipse = progress.eclipse?.bosses ? Object.keys(progress.eclipse.bosses).length : 0;
  return cleared >= 3 || eclipse > 0 || Boolean(progress.campaignComplete);
}

export function difficultyWarning(id) {
  const config = difficultyConfig(id);
  if (!config.challenge) return '';
  return `${config.name} mengaktifkan pola bos lanjutan dan hadiah tantangan. Progres kampanye tidak direset, tetapi hadiah cerita biasa dapat berbeda.`;
}

export function describeDifficulty(id) {
  const config = difficultyConfig(id);
  return `${config.name} · damage ×${config.enemyDamage.toFixed(2)} · HP musuh ×${config.enemyHp.toFixed(2)} · deteksi ×${config.detection.toFixed(2)} · agresi ×${config.aggression.toFixed(2)}`;
}
