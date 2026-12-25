import { Group, Quaternion, Vector3, type Bone as ThreeBone, type Object3D, type SkinnedMesh } from 'three'
import { clamp, lerp, turn } from '../sim/math.ts'
import { B, BONES, PARENT, type Bone, type Clip } from './clips.ts'
import { Cloth, type Leg } from './cloth.ts'
import { inkMaterial, inkUniforms, type InkMaterial } from './ink.ts'
import { P, type PoseData } from './pose.ts'
import { basis, Limb } from './reach.ts'

export interface Build {
  /** Where the second hand holds, in metres along the weapon from the first (+ towards the point). */
  second: number
  /** The weapon's point and the start of its cutting part, in metres from the first hand: the trail runs between them. */
  point: number
  from: number
  /** For one that lives in water: how deep it stands, and how deep it goes. */
  wade?: number
  deep?: number
  /** For one whose front opens: how far its two leaves turn, in degrees. */
  leaves?: number
  /** For a weapon on a chain: how much bigger its parts are than they were drawn. */
  chain?: number
}

const RAD = Math.PI / 180
const LEGS = ['L', 'R'] as const
const UP = new Vector3(0, 1, 0)
const q0 = new Quaternion(), q1 = new Quaternion(), q2 = new Quaternion(), v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3(), pole = new Vector3()

/** Turns the vector for [angle, distance, height] into the figure's space. */
const place = (out: Vector3, a: number, r: number, h: number, size: number): Vector3 => out.set(Math.sin(a * RAD) * r * size, h * size, Math.cos(a * RAD) * r * size)

/** Leaning: turned left, bent forward, tipped, in that order. */
function leaning(out: Quaternion, pitch: number, yaw: number, roll: number): Quaternion {
  out.setFromAxisAngle(UP, yaw * RAD)
  out.multiply(q2.setFromAxisAngle(X, pitch * RAD))
  return out.multiply(q2.setFromAxisAngle(Z, roll * RAD))
}
const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1)

/**
 * One character on screen. Each frame it blends the walk clips, lays the pose over them, reaches hands and feet to
 * their places and lets the cloth swing. The maths works in place and leaves next to nothing to collect.
 */
export class Figure {
  readonly root = new Group()
  readonly material: InkMaterial
  /** Hip height: the unit poses are written in. */
  readonly unit: number
  /** How much bigger it stands than its model was made. */
  readonly size: number
  /** World places the effects and the camera use, fresh after every update. */
  readonly at = { point: new Vector3(), from: new Vector3(), chest: new Vector3(), head: new Vector3(), lamp: new Vector3() }
  phase = Math.random()
  /** How far its leaves are open, 0 to 1 and a little over. */
  open = 0
  private readonly leaves: { bone: ThreeBone; shut: Quaternion; side: number }[] = []
  private readonly clips: Record<string, Clip>
  readonly build: Build
  private readonly bones: ThreeBone[]
  private readonly loose = new Map<string, ThreeBone>()
  private readonly offsets: Vector3[]
  private readonly restTurn: Quaternion[] = []
  private readonly restAt: Vector3[] = []
  private readonly turns = BONES.map(() => new Quaternion())
  private readonly places = BONES.map(() => new Vector3())
  private readonly mixTurns = new Float32Array(BONES.length * 4)
  private readonly mixHips = new Float32Array(3)
  private readonly limbs: Record<'armL' | 'armR' | 'legL' | 'legR', Limb>
  private readonly cloth: Cloth
  private readonly legs: Leg[] = [0, 1, 2, 3].map((i) => ({ a: new Vector3(), b: new Vector3(), r: i % 2 ? 0.1 : 0.13 }))
  private readonly links: ThreeBone[] = []
  private readonly gripAt: Vector3
  private readonly wind = new Vector3()
  private legYaw = 0

  constructor(model: Object3D, clips: Record<string, Clip>, build: Build, size = 1, tint?: readonly [number, number, number]) {
    this.size = size
    this.root.scale.setScalar(size)
    this.clips = clips
    this.build = build
    const all = new Map<string, ThreeBone>()
    model.traverse((o) => {
      if ((o as ThreeBone).isBone) all.set(o.name, o as ThreeBone)
    })
    this.bones = BONES.map((b) => all.get(b)!)
    for (const [name, bone] of all) if (!BONES.includes(name as Bone)) this.loose.set(name, bone)
    this.offsets = this.bones.map((b) => b.position.clone())
    this.bones.forEach((bone, i) => {
      const up = PARENT[i]!
      this.restTurn.push(up < 0 ? bone.quaternion.clone() : this.restTurn[up]!.clone().multiply(bone.quaternion))
      this.restAt.push(up < 0 ? bone.position.clone() : bone.position.clone().applyQuaternion(this.restTurn[up]!).add(this.restAt[up]!))
    })
    this.unit = this.restAt[B.hips]!.y
    const limb = (a: Bone, b: Bone, c: Bone, hinge: Vector3): Limb =>
      new Limb(this.restAt[B[a]]!, this.restAt[B[b]]!, this.restAt[B[c]]!, hinge, this.restTurn[B[a]]!, this.restTurn[B[b]]!)
    this.limbs = {
      armL: limb('armL', 'forearmL', 'handL', new Vector3(0, -1, 0)), armR: limb('armR', 'forearmR', 'handR', new Vector3(0, 1, 0)),
      legL: limb('thighL', 'shinL', 'footL', new Vector3(1, 0, 0)), legR: limb('thighR', 'shinR', 'footR', new Vector3(1, 0, 0)),
    }
    // In the figure's space at rest: from the wrist to the middle of the grip.
    this.gripAt = this.loose.get('weapon')!.position.clone().applyQuaternion(this.restTurn[B.handR]!)
    for (let i = 0; this.loose.has(`chain_${i}`); i++) this.links.push(this.loose.get(`chain_${i}`)!)
    for (const s of LEGS) {
      const bone = this.loose.get(`leaf_${s}`)
      if (bone) this.leaves.push({ bone, shut: bone.quaternion.clone(), side: s === 'L' ? 1 : -1 })
    }
    this.cloth = new Cloth(this.loose, (name) => B[name as Bone], this.unit, size)
    this.material = inkMaterial({ rim: 1, doubleSided: true })
    if (tint) (this.material.uniforms.uTint!.value as Vector3).fromArray(tint)
    model.traverse((o) => {
      const mesh = o as SkinnedMesh
      if (!mesh.isSkinnedMesh) return
      mesh.material = this.material
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
    })
    this.root.add(model)
  }

  /**
   * `speed` and `heading` are the ground speed and its direction against the facing; `alone` plays one clip instead of
   * the walk (a death, a fall) at `alone.t`, with the pose laid over it by `armed` (0 to 1).
   */
  update(dt: number, pose: PoseData, speed: number, heading: number, armed: number, alone?: { clip: string; t: number; loop?: boolean }): void {
    this.blendClips(dt, speed, heading, alone)
    this.shape(pose, armed)
    if (armed > 0.01) this.reach(pose, armed)
    this.plant(pose, armed)
    this.write()
    // A leaf's bone runs along its hinge.
    for (const l of this.leaves) l.bone.quaternion.copy(l.shut).multiply(q0.setFromAxisAngle(UP, l.side * this.open * this.build.leaves! * RAD))
    this.swingLoose(dt, pose)
  }

  private blendClips(dt: number, speed: number, heading: number, alone?: { clip: string; t: number; loop?: boolean }): void {
    this.mixTurns.fill(0)
    this.mixHips.fill(0)
    const add = (name: string, time: number, k: number, loop = true): void => {
      if (k > 0.001) this.clips[name]!.add(time, k, this.mixTurns, this.mixHips, loop)
    }
    if (alone) {
      this.legYaw = 0
      add(alone.clip, alone.t, 1, alone.loop ?? false)
      return
    }
    // Legs run where the body goes, the chest keeps facing the foe; going backwards, they run in reverse.
    const back = Math.abs(heading) > 1.75
    const wanted = speed < 0.3 ? 0 : clamp(back ? turn(Math.PI, heading) : heading, -1.2, 1.2)
    this.legYaw += (wanted - this.legYaw) * Math.min(1, dt * 12)
    const s = speed / this.size / (this.unit / 0.92)
    const stride = s < 1.4 ? 1.7 : s < 3.6 ? lerp(1.7, 3.2, (s - 1.4) / 2.2) : lerp(3.2, 4.4, Math.min(1, (s - 3.6) / 2.8))
    this.phase = (this.phase + (dt * s * (back ? -1 : 1)) / stride + 1) % 1
    const walk = clamp(s / 1.4, 0, 1) * clamp((3.6 - s) / 2.2, 0, 1), sprint = clamp((s - 3.6) / 2.8, 0, 1)
    const run = s > 1.4 ? clamp((s - 1.4) / 2.2, 0, 1) * (1 - sprint) : 0
    this.idle += dt * (0.92 / (this.unit * this.size)) ** 0.5
    add('idle', this.idle, clamp(1 - s / 1.4, 0, 1))
    for (const [name, k] of [['walk', walk], ['run', run], ['sprint', sprint]] as const) add(name, this.phase * this.clips[name]!.length, k)
  }
  private idle = Math.random() * 3

  /** The trunk and the legs as the clips have them, with the pose's lean laid over. */
  private shape(pose: PoseData, armed: number): void {
    const planted = pose[P.plant]! * armed, { turns, places } = this
    for (let b = 0; b < BONES.length; b++) {
      const i = b * 4, t = turns[b]!, up = PARENT[b]!
      t.set(this.mixTurns[i]!, this.mixTurns[i + 1]!, this.mixTurns[i + 2]!, this.mixTurns[i + 3]!).normalize()
      if (up < 0) {
        const k = this.unit / 0.917
        places[0]!.fromArray(this.mixHips).multiplyScalar(k)
        t.premultiply(q0.setFromAxisAngle(UP, this.legYaw))
        v0.set(pose[P.hips]!, 1 + pose[P.hips + 1]!, pose[P.hips + 2]!).multiplyScalar(this.unit)
        places[0]!.lerp(v0, planted)
        places[0]!.y += (1 - planted) * armed * pose[P.hips + 1]! * this.unit
        t.slerp(leaning(q0, pose[P.lean]! * 0.25, pose[P.turn]!, 0).multiply(this.restTurn[0]!), planted)
        continue
      }
      t.premultiply(turns[up]!)
      places[b]!.copy(this.offsets[b]!).applyQuaternion(turns[up]!).add(places[up]!)
      const share = b === B.spine1 ? 0.45 : b === B.spine2 ? 0.75 : b === B.chest ? 1 : 0
      if (share) {
        const yaw = lerp(pose[P.turn]!, pose[P.lean + 1]!, share)
        t.slerp(leaning(q0, pose[P.lean]! * share, yaw, pose[P.lean + 2]! * share).multiply(this.restTurn[b]!), armed)
      } else if (b === B.neck || b === B.head) {
        const k = b === B.neck ? 0.5 : 1
        t.slerp(leaning(q0, lerp(pose[P.lean]! * 0.4, 0, k) + pose[P.head]! * k, lerp(pose[P.lean + 1]!, pose[P.head + 1]!, k), 0).multiply(this.restTurn[b]!), armed)
      } else if (b === B.shoulderL || b === B.shoulderR) {
        t.slerp(q0.copy(turns[B.chest]!).multiply(q1.copy(this.restTurn[B.chest]!).invert()).multiply(this.restTurn[b]!), armed)
      }
    }
  }

  private carryOn(from: number, count: number): void {
    for (let b = from; b < from + count; b++) this.places[b]!.copy(this.offsets[b]!).applyQuaternion(this.turns[PARENT[b]!]!).add(this.places[PARENT[b]!]!)
  }

  /** Both hands to their places; the weapon points where the pose says. */
  private reach(pose: PoseData, armed: number): void {
    const { turns, places } = this
    const a = pose[P.blade]! * RAD, up = pose[P.blade + 1]! * RAD
    const blade = v2.set(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up))
    place(v0, pose[P.hand]!, pose[P.hand + 1]!, pose[P.hand + 2]!, this.unit)
    pole.set(-0.7, -0.75, -0.25)
    this.limbs.armR.solve(places[B.armR]!, v0, pole, q0, q1)
    turns[B.armR]!.slerp(q0, armed)
    turns[B.forearmR]!.slerp(q1, armed)
    this.carryOn(B.armR, 3)
    v1.subVectors(places[B.handR]!, places[B.forearmR]!).normalize()
    this.hold(B.handR, blade, v1, armed)
    const free = pose[P.free]! * armed, grip = pose[P.grip]! * armed
    if (free + grip < 0.01) return
    // The point both hands hold: the first hand's grip, then along the weapon.
    v0.copy(this.gripAt).applyQuaternion(q0.copy(turns[B.handR]!).multiply(q1.copy(this.restTurn[B.handR]!).invert())).add(places[B.handR]!)
    v0.addScaledVector(blade, this.build.second)
    v1.subVectors(v0, places[B.armL]!)
    v0.addScaledVector(v1, -this.gripAt.length() / (v1.length() || 1))
    if (free > 0) v0.lerp(place(v1, pose[P.off]!, pose[P.off + 1]!, pose[P.off + 2]!, this.unit), free / (free + grip))
    pole.set(0.7, -0.75, -0.2)
    this.limbs.armL.solve(places[B.armL]!, v0, pole, q0, q1)
    turns[B.armL]!.slerp(q0, free + grip)
    turns[B.forearmL]!.slerp(q1, free + grip)
    this.carryOn(B.armL, 3)
    turns[B.handL]!.slerp(q0.copy(turns[B.forearmL]!).multiply(q1.copy(this.restTurn[B.forearmL]!).invert()).multiply(this.restTurn[B.handL]!), free + grip)
    if (grip > 0) this.hold(B.handL, blade, v1.subVectors(places[B.handL]!, places[B.forearmL]!).normalize(), grip)
  }

  /** A fist round the weapon: at rest the weapon points ahead and the hand runs out sideways. */
  private hold(hand: number, blade: Vector3, arm: Vector3, k: number): void {
    const out = hand === B.handR ? -1 : 1
    basis(q0, blade, Math.abs(arm.dot(blade)) > 0.985 ? UP : arm)
    basis(q1, Z, pole.set(out, 0, 0))
    this.turns[hand]!.slerp(q0.multiply(q1.invert()).multiply(this.restTurn[hand]!), k)
  }

  private plant(pose: PoseData, armed: number): void {
    const k = pose[P.plant]! * armed, { turns, places, unit } = this
    for (const s of LEGS) {
      const thigh = B[`thigh${s}`], from = s === 'L' ? P.footL : P.footR
      this.carryOn(thigh, 4)
      if (k < 0.01) continue
      const ankle = this.restAt[B[`foot${s}`]]!.y, a = pose[from + 2]! * RAD, lift = pose[from + 3]! * unit
      v0.set(pose[from]! * unit, ankle + lift, pose[from + 1]! * unit)
      pole.set(Math.sin(a) * 1, 0.1, Math.cos(a) * 1)
      this.limbs[`leg${s}`].solve(places[thigh]!, v0, pole, q0, q1)
      turns[thigh]!.slerp(q0, k)
      turns[thigh + 1]!.slerp(q1, k)
      q0.setFromAxisAngle(UP, a).multiply(q1.setFromAxisAngle(X, clamp(lift * 1.2, 0, 0.6)))
      turns[thigh + 2]!.slerp(q1.copy(q0).multiply(this.restTurn[thigh + 2]!), k)
      turns[thigh + 3]!.slerp(q0.multiply(this.restTurn[thigh + 3]!), k)
      this.carryOn(thigh, 4)
    }
  }

  private write(): void {
    for (let b = 0; b < BONES.length; b++) {
      const up = PARENT[b]!, bone = this.bones[b]!
      if (up < 0) {
        bone.position.copy(this.places[0]!)
        bone.quaternion.copy(this.turns[0]!)
      } else bone.quaternion.copy(q0.copy(this.turns[up]!).invert()).multiply(this.turns[b]!)
    }
  }

  private readonly turnOf = (b: number, out: Quaternion): Quaternion => out.copy(this.turns[b]!).premultiply(this.root.quaternion)
  private readonly placeOf = (b: number, local: Vector3, out: Vector3): Vector3 => out.copy(local).applyQuaternion(this.turns[b]!).add(this.places[b]!).multiplyScalar(this.size).applyQuaternion(this.root.quaternion).add(this.root.position)
  private readonly toWorld = (v: Vector3): Vector3 => v.multiplyScalar(this.size).applyQuaternion(this.root.quaternion).add(this.root.position)

  private swingLoose(dt: number, pose: PoseData): void {
    const { at, places } = this
    this.root.updateMatrix()
    this.legs[0]!.a.copy(places[B.thighL]!); this.legs[0]!.b.copy(places[B.shinL]!)
    this.legs[1]!.a.copy(places[B.shinL]!); this.legs[1]!.b.copy(places[B.footL]!)
    this.legs[2]!.a.copy(places[B.thighR]!); this.legs[2]!.b.copy(places[B.shinR]!)
    this.legs[3]!.a.copy(places[B.shinR]!); this.legs[3]!.b.copy(places[B.footR]!)
    this.legs.forEach((leg, i) => { this.toWorld(leg.a); this.toWorld(leg.b); leg.r = (i % 2 ? 0.13 : 0.17) * this.unit * this.size })
    const t = inkUniforms.uTime.value
    this.wind.set(Math.sin(t * 0.9) * 0.5 + 0.8, 0, Math.sin(t * 0.63 + 1) * 0.6).multiplyScalar(0.6 + 0.4 * Math.sin(t * 2.3))
    this.cloth.update(dt, this.turnOf, this.placeOf, this.legs, this.root.position.y, this.wind)
    // The weapon, for trails and sparks.
    q0.copy(this.turns[B.handR]!).multiply(q1.copy(this.restTurn[B.handR]!).invert())
    v0.copy(this.gripAt).applyQuaternion(q0).add(places[B.handR]!)
    v1.set(0, 0, 1).applyQuaternion(q0)
    this.toWorld(at.point.copy(v0).addScaledVector(v1, this.build.point))
    this.toWorld(at.from.copy(v0).addScaledVector(v1, this.build.from))
    this.toWorld(at.chest.copy(places[B.chest]!))
    this.toWorld(at.head.copy(places[B.head]!))
    if (this.links.length) this.stringUp(pose)
    else at.lamp.copy(at.point).lerp(at.from, 0.45)
  }

  /** The clapper goes where the pose says, and the chain hangs between it and the haft. */
  private stringUp(pose: PoseData): void {
    const big = this.build.chain ?? 1, from = v0.addScaledVector(v1, 0.52 * big)
    const tip = place(v2, pose[P.tip]!, pose[P.tip + 1]!, pose[P.tip + 2]!, this.unit)
    tip.y = Math.max(tip.y, 0.46 * big)
    const d = from.distanceTo(tip), slack = Math.sqrt(Math.max(0, 9.5 - d * d)) * 0.38, n = this.links.length
    const hips = q1.copy(this.turns[0]!).invert(), size = clamp(d / n / (0.15 * big), 1, 1.7)
    const at = (k: number, out: Vector3): Vector3 => {
      out.copy(from).lerp(tip, k)
      out.y = Math.max(0.05, out.y - slack * 4 * k * (1 - k))
      return out
    }
    for (let i = 0; i < n; i++) {
      const link = this.links[i]!
      at(i / n, pole)
      at((i + 1) / n, dirV).sub(pole).normalize()
      link.quaternion.copy(hips).multiply(q0.setFromUnitVectors(Z, dirV)).multiply(LINK)
      link.position.copy(pole).sub(this.places[0]!).applyQuaternion(hips)
      link.scale.setScalar(size)
    }
    const clapper = this.loose.get('clapper')!
    at(0.96, dirV)
    dirV.subVectors(tip, dirV).normalize()
    clapper.quaternion.copy(hips).multiply(q0.setFromUnitVectors(Z, dirV)).multiply(LINK)
    clapper.position.copy(tip).addScaledVector(dirV, -0.42 * big).sub(this.places[0]!).applyQuaternion(hips)
    this.toWorld(this.at.lamp.copy(tip))
    this.at.point.copy(this.at.lamp)
    this.at.from.copy(pole.copy(from).lerp(tip, 0.72))
    this.toWorld(this.at.from)
  }

  /** The chain's bones were built pointing ahead; this is how such a bone lies at rest. */
  private static linkRest(): Quaternion {
    // Blender's bone along -Y, exported: its own y axis points at +z.
    return new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0, 0, 1))
  }
  static readonly LINK = Figure.linkRest()
}
const LINK = Figure.LINK, dirV = new Vector3()
