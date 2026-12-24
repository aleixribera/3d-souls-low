import type { Group } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { Clip } from './clips.ts'
import { Figure, type Build } from './figure.ts'

const loader = new GLTFLoader()
const load = async (name: string): Promise<Group> => (await loader.loadAsync(`models/${name}.glb`)).scene

const BUILDS: Record<string, Build> = {
  player: { second: -0.1, point: 1.2, from: 0.35 },
  sexton: { second: -0.28, point: 0.5, from: 0.2, chain: 1.22 },
  ropehand: { second: 0.55, point: 1.75, from: 1.1 },
  verger: { second: 0.5, point: 1.6, from: 1.05 },
}

/** Everything the first floor needs, loaded before the title shows. */
export class Assets {
  private readonly models = new Map<string, Group>()
  private clips: Record<string, Clip> = {}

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

  figure(kind: string): Figure { return new Figure(clone(this.models.get(kind)!), this.clips, BUILDS[kind]!) }
}
