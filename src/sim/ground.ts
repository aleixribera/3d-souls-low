import type { Floor, Level } from './types.ts'

/** Steps and ledges up to this height are walked over. */
const STEP = 0.6

interface Body { x: number; y: number; z: number }
/** What decides which ground is there: how far the boss has broken the arena, and how far the team has come. */
export interface Ground { level: Level; phase: number; encounter: number }

const boxes = new WeakMap<Floor, [number, number, number, number]>()
/** The corners round a floor, worked out once. */
function boxOf(f: Floor): [number, number, number, number] {
  let b = boxes.get(f)
  if (!b) {
    b = [Infinity, Infinity, -Infinity, -Infinity]
    for (const [x, z] of f.points) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z) }
    boxes.set(f, b)
  }
  return b
}
/** Nobody moves this far in a step, so a floor further off than this is not looked at. */
const NEAR = 3
const isNear = (f: Floor, x: number, z: number): boolean => { const b = boxOf(f); return x > b[0] - NEAR && z > b[1] - NEAR && x < b[2] + NEAR && z < b[3] + NEAR }
export const isThere = (f: Floor, encounter: number): boolean => f.after === undefined || encounter > f.after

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
 */
export function moveOnGround({ level, phase, encounter }: Ground, body: Body, x: number, z: number, radius: number): void {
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
    if (!isThere(f, encounter) || !isNear(f, x, z)) continue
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
