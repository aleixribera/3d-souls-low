import type { Group } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { FOES, modelOf } from '../sim/content/foes.ts'
import { Clip } from './clips.ts'
import { Figure, type Build } from './figure.ts'

const loader = new GLTFLoader()
const load = async (name: string): Promise<Group> => (await loader.loadAsync(`models/${name}.glb`)).scene

const BUILDS: Record<string, Build> = {
  player: { second: -0.1, point: 1.2, from: 0.35 },
  sexton: { second: -0.28, point: 0.5, from: 0.2, chain: 1.22 },
  ropehand: { second: 0.55, point: 1.75, from: 1.1 },
  verger: { second: 0.5, point: 1.6, from: 1.05 },
  canon: { second: -0.95, point: 3.0, from: 1.9, wade: 1.75, deep: 9 },
  eeler: { second: 0.55, point: 1.75, from: 1.1, wade: 0, deep: 3.4 },
  maudlin: { second: 0.95, point: 2.9, from: 1.9, leaves: 118 },
  slagman: { second: 0.5, point: 1.7, from: 1.0, leaves: 80 },
  raker: { second: 0.6, point: 1.9, from: 1.25 },
  delver: { second: 0.55, point: 1.4, from: 0.95, wade: 0, deep: 3.4 },
  carillonneur: { second: 0.72, point: 2.15, from: 1.4 },
  ferryman: { second: 0.95, point: 5.1, from: 3.9 },
  hammer: { second: 0.52, point: 1.95, from: 1.3 },
  shotfirer: { second: 0.75, point: 2.6, from: 1.6 },
  forerunner: { second: -0.1, point: 1.2, from: 0.35 },
  canary: { second: 0.1, point: 1.25, from: 0.4 },
  hush: { second: 0.75, point: 3.2, from: 1.75 },
  knell: { second: 0.8, point: 3.4, from: 2.0, wade: 0, deep: 7 },
  crier: { second: 0.5, point: 1.85, from: 1.25 },
  bearer: { second: 0.45, point: 1.95, from: 1.2, wade: 0, deep: 3.4 },
  fontbearer: { second: 0.5, point: 1.7, from: 0.95 },
  novice: { second: 0.3, point: 1.05, from: 0.5 },
  fowler: { second: 0.3, point: 0.75, from: 0.25 },
  pavise: { second: 0.2, point: 1.0, from: 0.4 },
  censer: { second: 0.3, point: 1.3, from: 0.9 },
  cantor: { second: 0.45, point: 1.35, from: 0.9 },
  penitent: { second: -0.14, point: 1.5, from: 0.45 },
}

/** The models: the first floor's are loaded before the title shows, the others while it is played. */
export class Assets {
  private readonly models = new Map<string, Group>()
  private clips: Record<string, Clip> = {}

  private readonly coming = new Map<string, Promise<void>>()

  has(names: string[]): boolean { return names.every((n) => this.models.has(n)) }

  /** Asks for models, once; one that failed is asked for again the next time. */
  fetch(names: string[]): void {
    for (const n of names) {
      if (this.models.has(n) || this.coming.has(n)) continue
      this.coming.set(n, load(n).then((m) => { this.models.set(n, m) }, () => new Promise<void>((r) => setTimeout(r, 3000))).finally(() => this.coming.delete(n)))
    }
  }

  async load(names: string[], progress: (share: number) => void): Promise<void> {
    let done = 0
    const tick = <T>(x: T): T => { progress(++done / (names.length + 1)); return x }
    const [clips] = await Promise.all([
      loader.loadAsync('models/clips.glb').then(tick),
      ...names.map(async (n) => { this.models.set(n, tick(await load(n))) }),
    ])
    this.clips = Object.fromEntries(clips.animations.map((a) => [a.name, new Clip(a, clips.scene)]))
  }

  scene(name: string): Group { return this.models.get(name)! }

  /** The body of a kind of foe, or the player's. */
  figure(kind: string): Figure {
    const of = FOES[kind], model = of ? modelOf(kind) : kind
    return new Figure(clone(this.models.get(model)!), this.clips, BUILDS[model]!, of?.size, of?.tint)
  }
}
