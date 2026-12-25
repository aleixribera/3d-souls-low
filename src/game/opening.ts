import { Quaternion, Vector3, type Mesh, type Object3D } from 'three'
import { groundAt } from '../sim/ground.ts'
import { BELFRY, LEVELS } from '../sim/content/levels.ts'
import { KIND } from '../view/effects.ts'
import { inkMaterial, type InkMaterial } from '../view/ink.ts'
import { Cues, film, type Company, type Shot, type Tale } from './tale.ts'

/** Where the great bell hangs: over the hole the rules already know. */
const HUNG = { x: 13.4, y: 11.2, z: 17.4 }
/** From its yoke to its lip, the second its ropes part, and how it falls. */
const LONG = 4.85, PARTS = 8.1, PULL = 13, FASTEST = 19
const LANDS = PARTS + Math.sqrt((2 * (HUNG.y - LONG)) / PULL)
const LAST = 18.4, HANDS = 2.4

const SHOTS: Shot[] = [
  // From under it, against the moon.
  { until: 5.6, from: [6.4, 1.1, 23.6], to: [7.4, 1.5, 22.4], look: [13.2, 8.0, 17.4], lookTo: [13.4, 8.5, 17.4] },
  // Its yoke and its ropes.
  { until: PARTS + 0.45, from: [18.4, 13.5, 12.0], to: [17.7, 12.9, 12.6], look: [13.4, 10.6, 17.4], lookTo: [13.4, 10.1, 17.4] },
  // The whole floor, from the stair.
  { until: 11.4, from: [-3.6, 5.4, 12.6], to: [-2.8, 5.0, 13.2], look: [13.4, 4.4, 17.4], lookTo: [13.4, 1.6, 17.4] },
  // Down after it.
  { until: 14.2, from: [16.6, 6.8, 13.6], to: [15.6, 4.6, 14.8], look: [13.4, -6, 17.4], lookTo: [13.3, -9, 17.5] },
  // The top of the way down, and whoever takes it.
  overStart(),
]

/** From high behind the first step, with the whole way below it, down to the one who stands there. */
function overStart(): Shot {
  const [level] = LEVELS, { x, z, yaw } = level!.start, y = groundAt(level!, x, z)
  const at = (back: number, side: number, up: number): [number, number, number] => [x - Math.sin(yaw) * back + Math.cos(yaw) * side, y + up, z - Math.cos(yaw) * back - Math.sin(yaw) * side]
  return { until: LAST, from: at(13, 5, 9), to: at(6, 1.6, 3.4), look: at(-16, 0, -4), lookTo: at(-4, 0, 1.2) }
}

const from = new Vector3(), turned = new Quaternion(), at = new Vector3()
interface Stone { mesh: Object3D; home: Vector3; vx: number; vy: number; vz: number; spin: Vector3 }

/** How it began: the great bell of the Belfry tolls by itself three times, tears loose, and falls through the floor. */
export class Opening implements Tale {
  /** What it shows besides the first floor. */
  static readonly models = [BELFRY.id, 'greatbell']
  private t = 0
  private readonly company: Company
  private readonly material: InkMaterial
  private readonly root: Object3D
  private readonly bell: Object3D
  private readonly stones: Stone[] = []
  private readonly cues: Cues
  private drop = 0
  private speed = 0

  constructor(company: Company) {
    this.company = company
    company.tower.go(BELFRY)
    const { assets, sound, hud, stage, effects, tower } = company
    this.material = inkMaterial({ rim: 0.6, doubleSided: true })
    this.root = assets.scene('greatbell').clone()
    this.root.traverse((o) => {
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      mesh.material = this.material
      mesh.castShadow = mesh.receiveShadow = true
    })
    this.bell = this.root.getObjectByName('bell')!
    for (const o of this.root.children) if (o.name.startsWith('stone_')) this.stones.push(stone(o as Mesh))
    stage.scene.add(this.root)
    const toll = (n: number, line: string) => (): void => { sound.toll(n); hud.say(line, 3) }
    const { dust, fire } = tower.place.theme
    this.cues = new Cues([
      [0.1, () => sound.wind(7)],
      [1.3, toll(1, 'One for the dead.')],
      [3.9, toll(2, 'Two for the ones who buried them.')],
      [6.4, toll(3, 'Three, and no one is left to ring it.')],
      [PARTS - 0.35, () => sound.snap()],
      [LANDS, () => {
        sound.slam()
        sound.crumble()
        hud.say('')
        const hole = { x: HUNG.x, y: 0.3, z: HUNG.z }
        effects.burst(KIND.puff, hole, 40, 9, 1.5, 1.5, dust, { flat: 0.3, up: 1.8 })
        effects.burst(KIND.puff, hole, 24, 4, 2.4, 1.2, dust, { up: 5, fall: 2 })
        effects.burst(KIND.spark, hole, 40, 12, 1, 0.06, fire, { up: 6, fall: 14 })
      }],
      ...[1.5, 3.1, 5.0].map((late, i) => [LANDS + late, (): void => { sound.near = 0.5 - i * 0.14; sound.slam(); if (i === 2) sound.toll(3); sound.near = 1 }] as const),
      [SHOTS[2]!.until - 0.4, () => effects.burst(KIND.ember, { x: HUNG.x, y: -5, z: HUNG.z }, 60, 2.4, 3.4, 0.07, fire, { up: 5, fall: -0.6 })],
      [SHOTS[3]!.until, () => company.tower.go(LEVELS[0]!)],
      [15, () => hud.say('You go down after it.', 2.8)],
    ])
  }

  update(dt: number): boolean {
    const { eye, stage, tower, effects } = this.company, before = this.t
    this.t += dt
    const t = this.t
    this.cues.until(t)
    // It swings as if someone still pulled, and stops being a pendulum all at once.
    const swing = 0.17 * Math.sin((t - 0.3) * 2.42) * Math.min(1, t / 1.2)
    if (t < PARTS) this.bell.rotation.set(swing * 0.5, 0, swing)
    else {
      this.speed = Math.min(FASTEST, this.speed + PULL * dt)
      this.drop += this.speed * dt
      this.bell.rotation.x += dt * 0.1
      this.bell.rotation.z += dt * 0.07
    }
    this.bell.position.set(HUNG.x, HUNG.y - this.drop, HUNG.z)
    this.bell.visible = this.drop < 70
    for (const s of this.stones) {
      if (t < LANDS) continue
      const h = t - LANDS
      s.mesh.position.set(s.home.x + s.vx * h, s.home.y + s.vy * h - 6 * h * h, s.home.z + s.vz * h)
      s.mesh.rotation.set(s.spin.x * h, s.spin.y * h, s.spin.z * h)
      s.mesh.visible = h < 4
    }
    const ledge = t > SHOTS[3]!.until, { start } = LEVELS[0]!
    this.company.wait(dt, ledge)
    for (const b of this.company.bodies) b.figure.root.visible = ledge
    const middle = ledge ? { x: start.x, y: groundAt(LEVELS[0]!, start.x, start.z), z: start.z } : { ...HUNG, y: 0 }
    tower.place.update(dt, middle.x, middle.z, 0, -1)
    effects.beginRings()
    effects.endRings()
    stage.aimMoon(middle.x, middle.y, middle.z)
    // The blow is felt through the floor: the picture jumps a little and settles.
    this.camera(eye, dt)
    const since = t - LANDS
    if (since > 0 && since < 0.7 && before > 0) eye.position.y += Math.sin(since * 46) * 0.14 * (1 - since / 0.7) ** 2
    stage.wash.color.setRGB(0, 0, 0)
    stage.wash.strength = Math.max(0, 1 - t / 1.2, ...SHOTS.slice(0, 4).map((s, i) => (i === 3 ? 1 - Math.abs(t - s.until) / 0.35 : 0)))
    return t >= LAST
  }

  /** The last shot ends exactly where the player's own camera begins. */
  private camera(eye: Company['eye'], dt: number): void {
    film(eye, SHOTS, this.t)
    const k = Math.max(0, Math.min(1, (this.t - (LAST - HANDS)) / HANDS))
    if (k <= 0) return
    from.copy(eye.position)
    turned.copy(eye.quaternion)
    this.company.behind(dt)
    const e = k * k * (3 - 2 * k)
    eye.position.copy(at.copy(from).lerp(eye.position, e))
    eye.quaternion.copy(turned.slerp(eye.quaternion, e))
  }

  skip(): void { this.t = LAST; this.cues.pass(LAST) }

  leave(): void {
    this.root.removeFromParent()
    this.material.dispose()
    this.company.stage.wash.strength = 0
    this.company.hud.say('')
  }
}

/** Moves the stone's origin to its own middle, once, so that it turns about itself. */
function stone(mesh: Mesh): Stone {
  mesh.geometry.computeBoundingSphere()
  const c = mesh.geometry.boundingSphere!.center.clone()
  if (c.length() > 0.01) {
    mesh.geometry = mesh.geometry.clone().translate(-c.x, -c.y, -c.z)
    mesh.position.copy(c)
  }
  const x = c.x - HUNG.x, z = c.z - HUNG.z, r = () => Math.random() - 0.5
  return { mesh, home: c, vx: x * 1.3 + r(), vy: 1.5 + Math.random() * 3.5, vz: z * 1.3 + r(), spin: new Vector3(r() * 6, r() * 3, r() * 6) }
}
