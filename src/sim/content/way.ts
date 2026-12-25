import { random } from '../math.ts'
import type { Encounter, Floor, Level, Trap } from '../types.ts'
import { FOES } from './foes.ts'

/**
 * Lays out a long level from a list of its rooms: they wind down round the shaft in a spiral, each ring lower than the
 * one outside it, to the arena in the middle, which is in sight from the first step. The way on from a room where there
 * is a fight comes up out of the dark once it is won.
 */

/** The outline of a room. `hall` and `long` lie along the way through it, `wedge` opens towards its far end. */
export type Form = 'round' | 'hall' | 'long' | 'wedge' | 'broken'

export interface Room {
  form?: Form
  /** From its middle to its edge, about. */
  r?: number
  /** Who is in it: kinds with a space between them, waves with a `|`. */
  foes?: string
  /** A bell to rest at stands here, for the fight after it. */
  rest?: true
  press?: number
  say?: string
  /** How many columns it has. */
  posts?: number
  /** How many bells swing across it, and in how many places something comes up through its floor. */
  swing?: number
  burst?: number
}

export interface Way {
  id: string
  name: string
  /** Everything left to chance in it comes from this. */
  seed: number
  /** How far down it goes. */
  deep: number
  might?: number
  gift?: string[]
  rooms: Room[]
}

type At = { x: number; z: number }
interface Laid extends At { room: Room; y: number; into: number; out: number; form: Form; r: number; size: number }

const cm = (v: number): number => Math.round(v * 100) / 100
const along = (p: At, yaw: number, d: number, side = 0): At => ({ x: p.x + Math.sin(yaw) * d + Math.cos(yaw) * side, z: p.z + Math.cos(yaw) * d - Math.sin(yaw) * side })

/** Half the width of the ways between rooms, and how far they reach into them. */
const HALF = 2.3, INTO = 0.45
/** The steepest a way may be, the shortest it may be, and how much space is left between things that do not touch. */
const STEEP = 0.34, SHORT = 5.5, GAP = 2.4
/** The rings of the spiral are this far apart, and the innermost this far from the middle. */
const RING = 24, INNER = 27

const SHAPES: Record<Form, { long: number; wide: number }> = { round: { long: 1, wide: 1 }, broken: { long: 1, wide: 1 }, hall: { long: 1.1, wide: 0.82 }, long: { long: 1.35, wide: 0.66 }, wedge: { long: 1, wide: 1.1 } }
const FORMS: Form[] = ['round', 'hall', 'broken', 'wedge', 'long']

/** From a room's middle to its edge in direction `a`, 0 being the way through it. */
function reach(form: Form, r: number, a: number): number {
  const { long, wide } = SHAPES[form]
  if (form === 'round' || form === 'broken') return r
  const cos = Math.cos(a), sin = Math.abs(Math.sin(a))
  // A wedge is as wide as a hall at its near end.
  const side = form === 'wedge' ? (wide * r * (0.86 + 0.2 * cos)) : wide * r
  return Math.min((long * r) / Math.max(1e-6, Math.abs(cos)), side / Math.max(1e-6, sin))
}
/** The furthest its edge gets. */
const span = (form: Form, r: number): number => Math.max(...Array.from({ length: 48 }, (_, i) => reach(form, r, (i * Math.PI) / 24))) * 1.04

const between = (p: At, a: At, b: At): number => {
  const ex = b.x - a.x, ez = b.z - a.z, k = Math.max(0, Math.min(1, ((p.x - a.x) * ex + (p.z - a.z) * ez) / (ex * ex + ez * ez)))
  return Math.hypot(a.x + ex * k - p.x, a.z + ez * k - p.z)
}

/** Finds a place for every room, one after the other, going back a step where the next one does not fit. */
function lay(way: Way, rng: { seed: number }): Laid[] {
  const { rooms, deep } = way, links = rooms.length - 1
  const forms = rooms.map((x, i): Form => x.form ?? (i === links || x.rest ? 'round' : FORMS[Math.floor(random(rng) * FORMS.length)]!)), sizes = rooms.map((x, i) => x.r ?? (i === links ? 14 : x.rest ? 5 : 8))
  const falls = rooms.slice(1).map(() => 0.6 + random(rng) * 0.8), whole = falls.reduce((a, b) => a + b, 0), drops = falls.map((f) => (f / whole) * deep)
  const longs = drops.map((d) => Math.max(SHORT + random(rng) * 2.5, d / STEEP))
  let far = 0
  const gone = rooms.map((_, i) => { if (i) far += longs[i - 1]! + sizes[i - 1]! * 0.95 + sizes[i]! * 0.95; return far })
  // Long enough for every room but the last, which is in the middle.
  const path = gone[links - 1]!, side = random(rng) < 0.5 ? 1 : -1, first = random(rng) * Math.PI * 2
  /** Where the spiral is after so many metres. */
  const spiral = (d: number): At => {
    if (d > path + 1) return { x: 0, z: 0 }
    // The turn still to go when `path - d` metres are left.
    const left = (Math.sqrt(INNER ** 2 + (RING * Math.max(0, path - d)) / Math.PI) - INNER) / RING, yaw = first - side * Math.PI * 2 * left, r = INNER + RING * left
    return { x: Math.sin(yaw) * r, z: Math.cos(yaw) * r }
  }
  const out: Laid[] = [], begin = spiral(0), next = spiral(sizes[0]! * 2)
  let y = deep, tries = 0
  out.push({ room: rooms[0]!, ...begin, y, into: Math.atan2(next.x - begin.x, next.z - begin.z), out: 0, form: forms[0]!, r: sizes[0]!, size: span(forms[0]!, sizes[0]!) })
  const fits = (from: Laid, a: At, to: Omit<Laid, 'out'>): boolean => out.every((o, i) => {
    if (o !== from && (Math.hypot(o.x - to.x, o.z - to.z) < o.size + to.size + GAP || between(o, a, to) < o.size + HALF + GAP)) return false
    if (o === from) return Math.hypot(o.x - to.x, o.z - to.z) > o.size + to.size + 1
    const n = out[i + 1]!, mid = [0, 0.25, 0.5, 0.75, 1].map((k) => ({ x: a.x + (to.x - a.x) * k, z: a.z + (to.z - a.z) * k }))
    return between(to, o, n) > to.size + HALF + GAP && (n === from || mid.every((m) => between(m, o, n) > HALF * 2 + GAP))
  })
  const place = (i: number): boolean => {
    if (i === rooms.length) return true
    if (++tries > 20000) return false
    const from = out[i - 1]!, form = forms[i]!, r = sizes[i]!, drop = drops[i - 1]!, target = spiral(gone[i]!)
    const spread = Array.from({ length: 15 }, (_, k) => {
      const bend = ((k - 7) * Math.PI) / 15, yaw = from.into + bend, exit = reach(from.form, from.r, bend), a = along(from, yaw, exit)
      const at = along(from, yaw, exit + longs[i - 1]! + reach(form, r, Math.PI))
      return { bend, yaw, a, at, off: Math.hypot(at.x - target.x, at.z - target.z) + random(rng) * 2 }
    }).sort((a, b) => a.off - b.off)
    for (const c of spread) {
      const laid = { room: rooms[i]!, ...c.at, y: y - drop, into: c.yaw, form, r, size: span(form, r) }
      if (!fits(from, c.a, laid)) continue
      from.out = c.yaw
      y -= drop
      out.push({ ...laid, out: c.yaw })
      if (place(i + 1)) return true
      out.pop()
      y += drop
    }
    return false
  }
  if (!place(1)) throw new Error(`${way.id}: its rooms do not fit`)
  return out
}

/** Its edge, with a straight stretch where each way meets it. */
function outline(l: Laid, first: boolean, last: boolean, rng: { seed: number }): [number, number][] {
  const mouths = [...(first ? [] : [Math.PI]), ...(last ? [] : [l.out - l.into])], points: { a: number; d: number }[] = []
  const away = (a: number, b: number): number => Math.abs(((a - b + Math.PI * 5) % (Math.PI * 2)) - Math.PI)
  const corners = l.form === 'round' || l.form === 'broken' ? 12 : 16, rough = l.form === 'broken' ? 0.24 : 0.09
  for (const m of mouths) {
    const d = reach(l.form, l.r, m), half = HALF + 0.35
    for (const s of [-1, 1]) points.push({ a: m + s * Math.atan2(half, d), d: Math.hypot(half, d) })
  }
  for (let i = 0; i < corners; i++) {
    const a = ((i + 0.5) / corners) * Math.PI * 2 - Math.PI, d = reach(l.form, l.r, a)
    if (mouths.some((m) => away(a, m) < Math.atan2(HALF + 0.35, reach(l.form, l.r, m)) + 0.16)) continue
    points.push({ a, d: d * (1.02 - rough * random(rng)) })
  }
  const turn = (a: number): number => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
  return points.sort((a, b) => turn(a.a) - turn(b.a)).map(({ a, d }) => { const p = along(l, l.into + a, d); return [cm(p.x), cm(p.z)] })
}

/** Those who like to be far from a fight wait at the back of the room. */
const isShy = (kind: string): boolean => FOES[kind]!.keep > 6

function people(l: Laid, posts: Level['posts'], rng: { seed: number }): Encounter['foes'] {
  return l.room.foes!.split('|').flatMap((names, wave) => {
    const kinds = names.trim().split(/\s+/), front = kinds.filter((k) => !isShy(k)), back = kinds.filter(isShy), start = random(rng) * Math.PI * 2
    return kinds.map((kind, i) => {
      const row = isShy(kind) ? back : front, k = row === front ? kinds.slice(0, i).filter((x) => !isShy(x)).length : kinds.slice(0, i).filter(isShy).length, lone = row.length === 1
      let at: At
      if (wave) at = along(l, start + (i / kinds.length) * Math.PI * 2, l.r * 0.5)
      else {
        const wide = Math.min(2, (l.r * 0.95) / Math.max(1, row.length - 1))
        at = along(l, l.into, l.r * (row === back ? 0.58 : 0.2) + (k % 2) * 0.7, lone ? 0 : (k - (row.length - 1) / 2) * wide)
      }
      for (const p of posts) {
        const dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz) || 1, need = p.r + FOES[kind]!.radius + 0.4
        if (d < need) at = { x: p.x + (dx / d) * need, z: p.z + (dz / d) * need }
      }
      return { kind, x: cm(at.x), z: cm(at.z), yaw: cm(wave ? Math.atan2(l.x - at.x, l.z - at.z) : l.into + Math.PI), ...(wave ? { wave } : {}) }
    })
  })
}

/** Bells swing across the way through, one behind the other; the places where the floor bursts lie round the middle, and take turns. */
function trapsIn(l: Laid, encounter: number, rng: { seed: number }): Trap[] {
  const { swing = 0, burst = 0 } = l.room, y = cm(l.y), out: Trap[] = []
  // Over a wider floor it needs longer, or nobody would see it come.
  const long = cm(reach(l.form, l.r, Math.PI / 2) * 0.86), beat = Math.max(5, cm(long * 0.62))
  for (let i = 0; i < swing; i++) {
    const at = along(l, l.into, ((i + 1) / (swing + 1) - 0.5) * 2 * SHAPES[l.form].long * l.r * 0.72)
    out.push({ kind: 'swing', encounter, x: cm(at.x), y, z: cm(at.z), yaw: cm(l.into + Math.PI / 2), r: 1, reach: long, period: beat, at: cm((i * beat) / Math.max(1, swing) / 1.5) })
  }
  const start = random(rng) * Math.PI * 2, period = 1.1 * burst + 1
  for (let i = 0; i < burst; i++) {
    const mid = i === 0, at = mid ? l : along(l, start + (i / (burst - 1)) * Math.PI * 2, l.r * 0.56)
    // Not one beside the last one: each turn is somewhere else.
    out.push({ kind: 'burst', encounter, x: cm(at.x), y, z: cm(at.z), yaw: 0, r: 1.9, reach: 0, period: cm(period), at: cm((((i * 2) % burst) + (burst % 2 ? 0 : Math.floor((i * 2) / burst))) * 1.1) })
  }
  return out
}

export function way(spec: Way): Level {
  const rng = { seed: spec.seed }, laid = lay(spec, rng), floors: Floor[] = [], posts: Level['posts'] = [], encounters: Encounter[] = [], rooms: NonNullable<Level['rooms']> = [], ways: NonNullable<Level['ways']> = [], traps: Trap[] = []
  let rest: At | undefined
  laid.forEach((l, i) => {
    const { room } = l, last = i === laid.length - 1, y0 = cm(l.y), mine: Level['posts'] = []
    rooms.push({ floor: floors.length, x: cm(l.x), z: cm(l.z), y: y0, r: cm(l.size), yaw: cm(l.into), form: l.form, encounter: room.foes ? encounters.length : -1 })
    floors.push({ points: outline(l, !i, last, rng), y0 })
    // Columns stand in pairs beside the way through, never on it.
    const angles = [0.95, -0.95, 2.1, -2.1, 1.55, -1.55], count = room.posts ?? (room.rest || !i ? 0 : last ? 0 : Math.floor(random(rng) * 4))
    for (const a of angles) {
      if (mine.length >= count) break
      const off = Math.abs(Math.atan2(Math.sin(a - (l.out - l.into)), Math.cos(a - (l.out - l.into))))
      if (off < 0.75) continue
      const at = along(l, l.into + a, reach(l.form, l.r, a) * 0.72)
      mine.push({ x: cm(at.x), z: cm(at.z), r: cm(0.55 + random(rng) * 0.3) })
    }
    if (room.rest) {
      rest = along(l, l.into, 0, -1.9)
      rest = { x: cm(rest.x), z: cm(rest.z) }
      mine.push({ ...rest, r: 0.7 })
    }
    posts.push(...mine)
    if (room.foes) traps.push(...trapsIn(l, encounters.length, rng))
    if (room.foes) {
      // Where they stand up again: on the way in, or a few steps before it.
      const before = laid[i - 1], half = before ? { x: (before.x + l.x) / 2, z: (before.z + l.z) / 2 } : l
      const mouth = before ? along(before, l.into, reach(before.form, before.r, l.into - before.into) + 1.6) : half
      encounters.push({
        x: cm(l.x), z: cm(l.z), wake: cm(last ? l.r * 0.78 : reach(l.form, l.r, Math.PI) * 0.8), back: { x: cm(mouth.x), z: cm(mouth.z), yaw: cm(l.into) },
        foes: people(l, mine, rng), ...(room.press ? { press: room.press } : {}), ...(room.say ? { say: room.say } : {}), ...(rest ? { rest } : {}),
      })
      rest = undefined
    }
    const next = laid[i + 1]
    if (!next) return
    const a = along(l, l.out, reach(l.form, l.r, l.out - l.into) - INTO), b = along(next, l.out, INTO - reach(next.form, next.r, Math.PI)), long = Math.hypot(b.x - a.x, b.z - a.z), slope = (next.y - l.y) / (long - INTO * 2)
    const sx = slope * Math.sin(l.out), sz = slope * Math.cos(l.out), corner = (p: At, s: number): [number, number] => { const c = along(p, l.out, 0, s * HALF); return [cm(c.x), cm(c.z)] }
    const y = l.y - slope * INTO
    ways.push({ floor: floors.length, encounter: room.foes ? encounters.length - 1 : -1 })
    floors.push({ points: [corner(a, -1), corner(a, 1), corner(b, 1), corner(b, -1)], y0: y - sx * a.x - sz * a.z, sx, sz, ...(room.foes ? { after: encounters.length - 1 } : {}) })
  })
  const [first] = laid, begin = along(first!, first!.into, -first!.r * 0.45)
  return {
    id: spec.id, name: spec.name, start: { x: cm(begin.x), z: cm(begin.z), yaw: cm(first!.into) }, floors, posts, encounters, rooms, ways, ...(traps.length ? { traps } : {}),
    ...(spec.might ? { might: spec.might } : {}), ...(spec.gift ? { gift: spec.gift } : {}),
  }
}
