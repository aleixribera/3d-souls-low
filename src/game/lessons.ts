import { attackOf } from '../sim/blows.ts'
import { FOES } from '../sim/content/foes.ts'
import { artOf } from '../sim/content/powers.ts'
import type { Event, Foe, Player, World } from '../sim/types.ts'
import type { Hud } from '../ui/hud.ts'
import type { NAMES } from '../ui/names.ts'
import { store } from './store.ts'

type Names = (typeof NAMES)['keys']
interface Lesson {
  id: string
  when: (w: World, p: Player) => boolean
  text: (n: Names) => string
  done: (e: Event) => boolean
  times: number
  /** Time nearly stops at the very moment the control is needed, until it is used. */
  slow?: (w: World, p: Player) => boolean
}

const near = (f: Foe, p: Player, d: number): boolean => Math.hypot(f.x - p.x, f.z - p.z) < d
/** Whether a blow of this colour is about to land on the player: `early` seconds before it does. */
const lands = (w: World, p: Player, red: boolean, early: number): boolean => w.awake && w.foes.some((f) => {
  const a = attackOf(f)
  return a !== undefined && f.target === p.id && near(f, p, 5) && a.blows.some((b) => !b.echo && Boolean(b.red) === red && b.shape.type !== 'bolt' && f.t > b.t - early && f.t < b.t)
})
const strikes = (e: Event): boolean => e.type === 'hit' && e.strike !== 'finish'
const kind = (w: World, test: (f: Foe) => boolean): boolean => w.awake && w.foes.some((f) => f.of === w.encounter && f.state !== 'dead' && f.state !== 'buried' && test(f))

/** One control at a time, only when it is needed, gone for good once it has been used. The first that applies is shown. */
const LESSONS: Lesson[] = [
  { id: 'finish', when: (w) => w.foes.some((f) => f.state === 'broken'), text: (n) => `Its posture is broken: ${n.light} to finish it`, done: (e) => e.type === 'finish', times: 2 },
  { id: 'guard', when: (w) => w.awake && w.foes.some((f) => { const a = attackOf(f); return a !== undefined && !a.blows[0]!.red }), text: (n) => `Press ${n.guard} as the blow lands`, done: (e) => e.type === 'deflect', times: 2, slow: (w, p) => p.guardFor > 0.3 && !p.held.guard && lands(w, p, false, 0.1) },
  { id: 'dash', when: (w) => w.awake && w.foes.some((f) => attackOf(f)?.blows.some((b) => b.red)), text: (n) => `Red cannot be guarded. ${n.dash} through it`, done: (e) => e.type === 'evade', times: 2, slow: (w, p) => p.state !== 'dash' && lands(w, p, true, 0.12) },
  { id: 'bronze', when: (w) => kind(w, (f) => f.rings > 0), text: () => 'Its shell turns every blade. Deflect the last blow of a string to open it', done: (e) => e.type === 'hit' && e.open && e.strike !== 'finish', times: 2 },
  { id: 'echo', when: (w) => w.foes.some((f) => { const a = attackOf(f); return a?.echo && !a.blows[0]!.red }), text: () => 'Its echo strikes too. Deflect both to open it', done: (e) => e.type === 'deflect' && e.last, times: 3 },
  { id: 'call', when: (w) => w.foes.some((f) => attackOf(f)?.call), text: () => 'It rings its blows before it strikes. Deflect in the same time', done: (e) => e.type === 'deflect' && e.last, times: 3 },
  { id: 'shield', when: (w) => kind(w, (f) => FOES[f.kind]!.shield === true), text: (n) => `Behind the door it feels nothing. Deflect it, get behind it, or ${n.heavy}`, done: strikes, times: 3 },
  { id: 'bolt', when: (w) => kind(w, (f) => attackOf(f)?.blows.some((b) => b.shape.type === 'bolt') ?? false), text: () => 'Deflect what is thrown, and it flies back', done: (e) => e.type === 'deflect', times: 2 },
  { id: 'art', when: (w, p) => w.awake && artOf(p.powers) !== '' && p.art >= 1, text: (n) => `Your art is ready: ${n.art}`, done: (e) => e.type === 'art', times: 2 },
  { id: 'heavy', when: (w) => w.awake && w.encounter > 2 && w.foes.filter((f) => f.of === w.encounter && f.state !== 'dead' && f.state !== 'buried').length > 1, text: (n) => `${n.heavy} is slow, and strikes everything before you`, done: (e) => e.type === 'hit' && e.strike.startsWith('heavy'), times: 2 },
  { id: 'strike', when: (w) => w.awake, text: (n) => `Strike with ${n.light}`, done: strikes, times: 3 },
  { id: 'move', when: (w) => !w.awake && w.encounter === 0 && w.stage === 'play', text: (n) => `Move with ${n.move}. Look with ${n.look}`, done: (e) => e.type === 'wake', times: 1 },
]
const KEY = 'lessons'

/** The very first fights leave out what has not been taught. */
export class Lessons {
  /** The player on this screen is being shown something, and time waits for them. */
  slow = false
  private readonly left = new Map(LESSONS.map((l) => [l.id, l.times]))
  private readonly hud: Hud
  private readonly names: () => Names
  private holdFor = 0
  private shown = ''
  private waited = 0

  constructor(hud: Hud, names: () => Names) {
    this.hud = hud
    this.names = names
    const known = store.read(KEY)
    if (Array.isArray(known)) for (const id of known) this.left.delete(id as string)
  }

  after(world: World, me: Player, events: readonly Event[]): void {
    for (const l of LESSONS) {
      const left = this.left.get(l.id)
      if (left === undefined || !events.some(l.done)) continue
      if (left > 1) this.left.set(l.id, left - 1)
      else { this.left.delete(l.id); this.save() }
    }
    const on = me.state !== 'down', now = on ? LESSONS.find((l) => this.left.has(l.id) && l.when(world, me)) : undefined
    if (now) { this.shown = now.id; this.holdFor = 90 }
    else if (--this.holdFor <= 0 || !on) this.shown = ''
    const lesson = LESSONS.find((l) => l.id === this.shown && this.left.has(l.id))
    this.hud.teach(lesson ? lesson.text(this.names()) : '')
    // It waits long enough to read and press, never for ever.
    this.slow = now?.slow?.(world, me) === true && this.waited < 30
    this.waited = this.slow ? this.waited + 1 : 0
    const early = world.depth === 0
    this.hud.spare(early && this.left.has('guard') && world.encounter < 2, early && world.rung === 0 && world.encounter < 3, early && this.left.has('finish') && this.left.has('guard'))
  }

  private save(): void {
    store.set(KEY, JSON.stringify(LESSONS.filter((l) => !this.left.has(l.id)).map((l) => l.id)))
  }
}
