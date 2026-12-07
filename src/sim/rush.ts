// Boss Rush's climb: how fast the bosses fight after so many wins, the par a fight is measured against, and the share
// of a boss's bar it brings. Rebuilt from the old game's rushPace / rushPar / rushHealth / pacedChance
// (src/game/enemy.js), the same rules, typed. The numbers are CONFIG.pace, CONFIG.swift and CONFIG.endless.
//
// Simulation code: no DOM, no Three, no module state.

export interface PaceTuning {
  /** Every boss's own pace. */
  boss: number;
  /** The first `warm` fights ramp up from `warmFrom` of it. */
  warm: number; warmFrom: number;
  /** Past the warm-up it rises exponentially (`rise`, over `scale` fights) up to `steady` wins, then on at that rate. */
  rise: number; scale: number; steady: number;
  max: number;
}

export interface ParTuning { par: number; late: number; pair: number; max: number }

export interface HealthTuning {
  /** Per warm-up fight, its bar's share. */
  warmHealth: number[];
  /** Shares for the fights right after the warm-up. */
  settle: number[];
  /** Two at once: each one's share. */
  pairHealth: number;
}

/** Boss Rush's pace after `won` fights: a warm-up under the bosses' own pace, then rising with no wall and no ease. */
export function rushPace(won: number, P: PaceTuning): number {
  const n = Math.max(0, Number(won) || 0);
  if (n < P.warm) return P.boss * (P.warmFrom + (1 - P.warmFrom) * n / P.warm);
  const k = Math.exp((Math.min(n, P.steady) - P.warm) / P.scale), past = Math.max(0, n - P.steady);
  return Math.min(P.max, P.boss * (1 + P.rise * (k - 1) + P.rise / P.scale * k * past));
}

/** The par in whole s of a fight after `won` wins, against `bosses` at once, for a party of `might` (its kit: shorter),
 *  with the bars grown by `grown` (longer). Never under the base pace's par for a weaker boss. */
export function rushPar(won: number, P: PaceTuning, S: ParTuning, bosses = 1, might = 0, grown = 1): number {
  const base = won < P.warm ? S.par : S.late, m = Math.max(0, might);
  return Math.min(S.max, Math.round(base * Math.max(1, rushPace(won, P) / P.boss) * (1 + S.pair * (Math.max(1, bosses) - 1)) * (Number(grown) > 0 ? Number(grown) : 1) / (1 + m)));
}

/** A boss's bar share: its own (`own`, Boss Rush's per-boss table), times the pair's share when two come at once, the
 *  warm-up's share in the warm-up, and the settling shares just after it. */
export function rushHealth(own: number, P: PaceTuning, E: HealthTuning, bosses: number, won = Infinity): number {
  const W = P.warm;
  if (bosses > 1) return E.pairHealth * own;
  if (won < W) return own * (E.warmHealth[won] ?? 1);
  return own * (won - W < E.settle.length ? E.settle[won - W] : 1);
}

/** A follow-up's chance at a pace: a faster boss strings more of its moves together. */
export const pacedChance = (chance: number, pace: number): number => chance >= 1 || pace === 1 ? chance : 1 - Math.pow(1 - chance, pace);
