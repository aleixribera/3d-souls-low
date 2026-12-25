import { Group, type Mesh, type PerspectiveCamera } from 'three'
import type { FoeActor, PlayerActor } from './actors.ts'
import { inkMaterial, inkUniforms } from './ink.ts'

/** The height of one ring of the shaft, as tools/blender/shaft.py builds it. */
const RING = 26
const RINGS = 5
/** Far from any floor, so neither is ever seen from the other. */
const AT = { x: 400, y: 60, z: 400 }
const FASTEST = 34
/** Where the player and up to three others fall. */
const BESIDE = [[0, 0, 0], [-2.3, -1.6, 1.4], [2.5, -2.4, 1.0], [-0.8, -4, 3.2]] as const

/** The fall between floors: the tower's throat goes up past the players, and the dead boss goes down with them. */
export class Descent {
  private readonly rings: Group[] = []
  private went = 0
  private t = 0
  private readonly pitWas = inkUniforms.uFogRange.value.clone()

  constructor(scene: Group['parent'] & object, ring: Group) {
    const material = inkMaterial({ doubleSided: true })
    ring.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).material = material })
    for (let i = 0; i < RINGS; i++) {
      const g = ring.clone()
      g.rotation.y = i * 2.1
      g.visible = false
      this.rings.push(g)
      scene.add(g)
    }
  }

  get on(): boolean { return this.rings[0]!.visible }

  begin(): void {
    this.t = this.went = 0
    for (const r of this.rings) r.visible = true
    // The glow at the bottom starts below the falling, wherever they are.
    inkUniforms.uFogRange.value.set(24, 90, AT.y - 9, 44)
  }

  end(): void {
    if (!this.on) return
    for (const r of this.rings) r.visible = false
    inkUniforms.uFogRange.value.copy(this.pitWas)
  }

  /** Where the player falls, for the effects. */
  get place(): { x: number; y: number; z: number } { return AT }

  update(dt: number, camera: PerspectiveCamera, players: PlayerActor[], boss: FoeActor | undefined): void {
    this.t += dt
    const t = this.t
    this.went += FASTEST * Math.min(1, 0.6 + t * 0.4) * dt
    for (let i = 0; i < RINGS; i++) {
      const up = ((this.went + i * RING) % (RING * RINGS)) - RING * (RINGS - 1.6)
      this.rings[i]!.position.set(AT.x, AT.y + up, AT.z)
    }
    players.forEach((player, i) => {
      const { position, rotation } = player.figure.root, [x, y, z] = BESIDE[i]!, s = t + i * 2.3
      position.set(AT.x + x + Math.sin(s * 0.7) * 0.5, AT.y + y + Math.sin(s * 1.1) * 0.35, AT.z + z + Math.cos(s * 0.6) * 0.4)
      rotation.set(0.35 + Math.sin(s * 0.8) * 0.14, Math.PI + 0.5 + i * 1.7 + Math.sin(s * 0.5) * 0.3, Math.sin(s * 0.9) * 0.16)
    })
    if (boss) {
      const far = 9 + 3.2 * Math.min(t, 40) ** 0.8
      boss.figure.root.position.set(AT.x + 3.4 + Math.sin(t * 0.4), AT.y - far, AT.z + 4.5)
      boss.figure.root.rotation.set(-0.9 + t * 0.22, 0.6 + t * 0.16, 0.35)
      boss.figure.root.visible = far < 46
    }
    camera.position.set(AT.x + Math.sin(t * 0.12) * 1.2, AT.y + 4.6, AT.z - 5.2)
    camera.lookAt(AT.x + 0.4, AT.y - 3.6, AT.z + 2.4)
  }
}
