import { attackOf } from '../sim/blows.ts'
import type { Event, World } from '../sim/types.ts'
import type { Hud } from '../ui/hud.ts'
import type { NAMES } from '../ui/names.ts'
import { store } from './store.ts'

type Names = (typeof NAMES)['keys']
interface Lesson { id: string; when: (w: World) => boolean; text: (n: Names) => string; done: (e: Event) => boolean; times: number }

/** One control at a time, only when it is needed, gone for good once it has been used. */
const LESSONS: Lesson[] = [
  { id: 'bronze', when: (w) => w.foes.some((f) => f.rings > 0 && f.state !== 'dead'), text: () => 'Its shell turns every blade. Deflect the last blow of a string to open it', done: (e) => e.type === 'hit' && e.open && e.strike !== 'finish', times: 2 },
  { id: 'echo', when: (w) => w.foes.some((f) => { const a = attackOf(f); return a?.echo && !a.blows[0]!.red }), text: () => 'Its echo strikes too. Deflect both to open it', done: (e) => e.type === 'deflect' && e.last, times: 3 },
  { id: 'call', when: (w) => w.foes.some((f) => attackOf(f)?.call), text: () => 'It rings its blows before it strikes. Deflect in the same time', done: (e) => e.type === 'deflect' && e.last, times: 3 },
  { id: 'deflect', when: (w) => w.awake && w.encounter === 0, text: (n) => `Press ${n.guard} just as a blow lands to deflect it`, done: (e) => e.type === 'deflect', times: 3 },
  { id: 'finish', when: (w) => w.foes.some((f) => f.state === 'broken'), text: (n) => `Its posture is broken: ${n.light} to finish it`, done: (e) => e.type === 'finish', times: 1 },
  { id: 'dash', when: (w) => w.foes.some((f) => attackOf(f)?.blows.some((b) => b.red)), text: (n) => `Red cannot be guarded: ${n.dash} through it`, done: (e) => e.type === 'evade', times: 2 },
  { id: 'move', when: (w) => !w.awake && w.encounter === 0 && w.tick < 60 * 14, text: (n) => `Move with ${n.move}`, done: (e) => e.type === 'wake', times: 1 },
]
const KEY = 'lessons'

export class Lessons {
  private readonly left = new Map(LESSONS.map((l) => [l.id, l.times]))
  private readonly hud: Hud
  private readonly names: () => Names
  private holdFor = 0
  private shown = ''

  constructor(hud: Hud, names: () => Names) {
    this.hud = hud
    this.names = names
    const known = store.read(KEY)
    if (Array.isArray(known)) for (const id of known) this.left.delete(id as string)
  }

  after(world: World, events: readonly Event[]): void {
    for (const l of LESSONS) {
      const left = this.left.get(l.id)
      if (left === undefined || !events.some(l.done)) continue
      if (left > 1) this.left.set(l.id, left - 1)
      else { this.left.delete(l.id); this.save() }
    }
    const now = LESSONS.find((l) => this.left.has(l.id) && l.when(world))
    if (now) { this.shown = now.id; this.holdFor = 90 }
    else if (--this.holdFor <= 0) this.shown = ''
    const lesson = LESSONS.find((l) => l.id === this.shown && this.left.has(l.id))
    this.hud.teach(lesson ? lesson.text(this.names()) : '')
  }

  private save(): void {
    store.set(KEY, JSON.stringify(LESSONS.filter((l) => !this.left.has(l.id)).map((l) => l.id)))
  }
}
