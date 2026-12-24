export const TAU = Math.PI * 2
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k

/** The signed shortest turn from angle a to angle b, in (-PI, PI]. */
export function turn(a: number, b: number): number {
  let d = (b - a) % TAU
  if (d > Math.PI) d -= TAU
  else if (d <= -Math.PI) d += TAU
  return d
}

/** Angle a moved towards b by at most `step`. */
export const turnTo = (a: number, b: number, step: number): number => a + clamp(turn(a, b), -step, step)

/** Yaw 0 faces +z; yaw grows towards +x. */
export const yawOf = (dx: number, dz: number): number => Math.atan2(dx, dz)

/** Seeded random (mulberry32) whose whole state is one number, so a world can be copied or sent. */
export function random(state: { seed: number }): number {
  state.seed = (state.seed + 0x6d2b79f5) | 0
  let t = Math.imul(state.seed ^ (state.seed >>> 15), 1 | state.seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
