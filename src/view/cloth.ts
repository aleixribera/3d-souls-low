import { Quaternion, Vector3, type Bone } from 'three'

interface Joint { at: Vector3; was: Vector3; length: number }
interface Chain { bones: Bone[]; parent: number; rest: Quaternion[]; offsets: Vector3[]; joints: Joint[]; firm: number; heavy: number; legs: boolean }
export interface Leg { a: Vector3; b: Vector3; r: number }

const v = new Vector3(), w = new Vector3(), want = new Vector3(), q = new Quaternion(), parentQ = new Quaternion(), inv = new Quaternion(), now = new Vector3()

/** Hanging things (coat tails, scarves, ropes): each a chain of points that falls, trails and keeps off the legs. */
export class Cloth {
  private readonly chains: Chain[] = []
  private started = false
  private owed = 0
  private readonly size: number

  /** `parentOf` gives the index of the body bone a chain hangs from. */
  constructor(bones: Map<string, Bone>, parentOf: (name: string) => number, unit: number, scale = 1) {
    this.size = unit * scale
    const names = new Set([...bones.keys()].filter((n) => n.startsWith('cloth_')).map((n) => n.slice(0, n.lastIndexOf('_'))))
    for (const name of names) {
      const chain: Bone[] = []
      for (let i = 0; bones.has(`${name}_${i}`); i++) chain.push(bones.get(`${name}_${i}`)!)
      const offsets = chain.map((b) => b.position.clone())
      // The last part is as long as the one before it.
      offsets.push(chain[chain.length - 1]!.position.clone())
      // The first is a place on the body, which is scaled with it; the others are lengths in the world.
      for (let i = 1; i < offsets.length; i++) offsets[i]!.multiplyScalar(scale)
      const rope = /rope|cut|tail|rag|scarf/.test(name)
      this.chains.push({
        bones: chain, parent: parentOf(chain[0]!.parent!.name), rest: chain.map((b) => b.quaternion.clone()), offsets,
        joints: offsets.map((o, i) => ({ at: new Vector3(), was: new Vector3(), length: i === 0 ? 0 : o.length() })),
        firm: rope ? 0.012 : 0.09, heavy: /scarf/.test(name) ? 0.45 : 1, legs: !rope,
      })
    }
  }

  /**
   * `turnOf` and `placeOf` give a body bone in world space; `ground` is the height under the feet.
   */
  update(dt: number, turnOf: (bone: number, out: Quaternion) => Quaternion, placeOf: (bone: number, local: Vector3, out: Vector3) => Vector3, legs: Leg[], ground: number, wind: Vector3): void {
    // Sixty steps a second on any display. Rounding lets a little time be owed or lent, so 60 Hz is one step a frame.
    this.owed = Math.min(this.owed + dt * 60, 3)
    const steps = Math.max(0, Math.round(this.owed))
    this.owed -= steps
    for (const c of this.chains) {
      turnOf(c.parent, parentQ)
      const root = placeOf(c.parent, c.offsets[0]!, v)
      const jump = !this.started || root.distanceToSquared(c.joints[0]!.at) > 9 * this.size
      c.joints[0]!.at.copy(root)
      if (jump) {
        q.copy(parentQ)
        for (let i = 1; i < c.joints.length; i++) {
          q.multiply(c.rest[i - 1]!)
          c.joints[i]!.at.copy(c.offsets[i]!).applyQuaternion(q).add(c.joints[i - 1]!.at)
          c.joints[i]!.was.copy(c.joints[i]!.at)
        }
      }
      for (let s = 0; s < steps; s++) this.fall(c, legs, ground, wind)
      this.aim(c)
    }
    this.started = true
  }

  private fall(c: Chain, legs: Leg[], ground: number, wind: Vector3): void {
    q.copy(parentQ)
    for (let i = 1; i < c.joints.length; i++) {
      const j = c.joints[i]!, up = c.joints[i - 1]!
      q.multiply(c.rest[i - 1]!)
      want.copy(c.offsets[i]!).applyQuaternion(q).add(up.at)
      now.copy(j.at)
      const drag = 0.955
      j.at.addScaledVector(w.subVectors(j.at, j.was), drag)
      j.at.y -= 0.0042 * this.size * c.heavy
      j.at.addScaledVector(wind, (0.0016 * (0.4 + i * 0.3)) / c.heavy)
      j.at.lerp(want, c.firm)
      if (c.legs) for (const leg of legs) push(j.at, leg)
      w.subVectors(j.at, up.at)
      j.at.copy(up.at).addScaledVector(w, j.length / (w.length() || 1))
      if (j.at.y < ground + 0.03) j.at.y = ground + 0.03
      j.was.copy(now)
    }
  }

  private aim(c: Chain): void {
    q.copy(parentQ)
    for (let i = 0; i < c.bones.length; i++) {
      // `q` is the parent's turn; the bone starts from its rest there and swings to its point.
      inv.copy(q).invert()
      q.multiply(c.rest[i]!)
      v.copy(c.offsets[i + 1]!).applyQuaternion(q).normalize()
      w.subVectors(c.joints[i + 1]!.at, c.joints[i]!.at).normalize()
      q.premultiply(swing.setFromUnitVectors(v, w))
      c.bones[i]!.quaternion.copy(inv).multiply(q)
    }
  }
}
const swing = new Quaternion()

function push(p: Vector3, leg: Leg): void {
  v.subVectors(leg.b, leg.a)
  const k = Math.max(0, Math.min(1, w.subVectors(p, leg.a).dot(v) / (v.lengthSq() || 1)))
  v.multiplyScalar(k).add(leg.a)
  w.subVectors(p, v)
  w.y = 0
  const d = w.length()
  if (d < leg.r && d > 1e-5) p.addScaledVector(w, (leg.r - d) / d)
}
