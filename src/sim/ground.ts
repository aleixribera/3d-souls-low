import type { Floor, Level } from './types.ts'

/** Steps and ledges up to this height are walked over. */
const STEP = 0.6

interface Body { x: number; y: number; z: number }

export const heightAt = (f: Floor, x: number, z: number): number => f.y0 + (f.sx ?? 0) * x + (f.sz ?? 0) * z

function inside(f: Floor, x: number, z: number): boolean {
  const p = f.points
  let odd = false
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i]!, b = p[j]!
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd
  }
  return odd
}

/**
 * Moves a body to where it wants to be, or as near as the ground allows: it slides along edges and round posts.
 * `phase` is how far the boss has broken the arena.
 */
export function moveOnGround(level: Level, phase: number, body: Body, x: number, z: number, radius: number): void {
  for (const post of level.posts) {
    if ((post.phase ?? 0) > phase) continue
    const dx = x - post.x, dz = z - post.z, need = post.r + radius, d2 = dx * dx + dz * dz
    if (d2 >= need * need) continue
    const d = Math.sqrt(d2) || 1e-6
    x = post.x + (dx / d) * need
    z = post.z + (dz / d) * need
  }
  let best = Infinity, bx = body.x, by = body.y, bz = body.z
  for (const f of level.floors) {
    if (inside(f, x, z)) {
      const y = heightAt(f, x, z), drop = Math.abs(y - body.y)
      if (drop <= STEP) {
        // Where two floors meet, stand on the higher one.
        if (best > 0 || y > by) { best = 0; bx = x; by = y; bz = z }
        continue
      }
    }
    if (best === 0) continue
    const p = f.points
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const a = p[j]!, b = p[i]!
      const ex = b[0] - a[0], ez = b[1] - a[1]
      const k = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez)))
      const cx = a[0] + ex * k, cz = a[1] + ez * k
      const d = (cx - x) ** 2 + (cz - z) ** 2
      if (d >= best) continue
      const y = heightAt(f, cx, cz)
      if (Math.abs(y - body.y) > STEP) continue
      best = d; bx = cx; by = y; bz = cz
    }
  }
  body.x = bx
  body.y = by
  body.z = bz
}

/** The ground's height under a point, for placing things. Takes the highest floor there, or 0. */
export function groundAt(level: Level, x: number, z: number): number {
  let y = -Infinity
  for (const f of level.floors) if (inside(f, x, z)) y = Math.max(y, heightAt(f, x, z))
  return y === -Infinity ? 0 : y
}

/** Whether a point is on a floor, or within `slack` metres of its edge. */
export function isOnFloor(f: Floor, x: number, z: number, slack = 0): boolean {
  if (inside(f, x, z)) return true
  return slack > 0 && [[slack, 0], [-slack, 0], [0, slack], [0, -slack]].some(([dx, dz]) => inside(f, x + dx!, z + dz!))
}
