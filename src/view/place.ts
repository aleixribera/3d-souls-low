import {
  BufferAttribute, BufferGeometry, Color, GLSL3, Mesh, Points, ShaderMaterial, SphereGeometry, BackSide, Vector3, type Group, type Object3D, type Scene,
} from 'three'
import { BELFRY } from '../sim/content/levels.ts'
import { placeOf, trapsOf, clock } from '../sim/trap.ts'
import type { Level, Trap, World } from '../sim/types.ts'
import { inkMaterial, inkUniforms, LAMPS } from './ink.ts'
import { light, THEMES, type Theme } from './themes.ts'
import { waterMaterial } from './water.ts'

interface Piece {
  mesh: Object3D; delay: number; spin: Vector3; home: Vector3; phase: number; fell: number; rises: boolean
  /** Part of a way that comes up once this encounter is cleared, so many seconds after its first part. */
  after?: number; late: number
}

/** One floor of the tower on screen: its stone, its lamps, its sky, and how it comes apart. */
export class Place {
  private readonly root: Group
  private readonly pieces: Piece[] = []
  private readonly lamps: Vector3[] = []
  private readonly material = inkMaterial({ doubleSided: true })
  /** The lights a boss carries: his weapon and his heart. A `reach` of 0 is out. */
  readonly carried = [0, 1].map(() => ({ at: new Vector3(), color: new Color(), reach: 0 }))
  private readonly near: { at: Vector3; d: number }[] = []
  readonly theme: Theme
  private water: Object3D | undefined
  /** The rooms of a long floor: only those near enough to be seen are drawn. */
  private readonly rooms: { mesh: Object3D; at: Vector3; r: number }[] = []
  /** Bells that swing across a room, each turning about the beam it hangs from. */
  private readonly swings: { mesh: Object3D; trap: Trap; long: number; yaw: number; go: number }[] = []
  /** How much of the floor's own light is left, 0 to 1. */
  private lit = 1
  private eyeX = 0
  private eyeZ = 0

  constructor(scene: Scene, model: Group, level: Level) {
    this.root = model
    this.theme = THEMES[level.id]!
    const last = level.encounters[level.encounters.length - 1]!
    model.traverse((o) => {
      if (o.name.startsWith('lamp_')) this.lamps.push(o.getWorldPosition(new Vector3()))
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      if (o.name === 'water') { mesh.material = waterMaterial(); this.water = o; return }
      mesh.material = this.material
      mesh.receiveShadow = true
      const room = o.name.startsWith('room_')
      mesh.castShadow = o.name === 'still' || room
      if (o.name === 'still' || o.name === 'far') return
      mesh.geometry.computeBoundingSphere()
      if (room) { const { center, radius } = mesh.geometry.boundingSphere!; this.rooms.push({ mesh, at: center, r: radius }); return }
      if (o.name.startsWith('swing_')) {
        const trap = level.traps![Number(o.name.slice(6))]!, long = mesh.geometry.boundingBox?.max.y ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox!.max.y)
        mesh.geometry.translate(-trap.x, -long, -trap.z)
        mesh.position.set(trap.x, long, trap.z)
        mesh.rotation.order = 'YXZ'
        mesh.castShadow = true
        this.swings.push({ mesh, trap, long: long - trap.y - 1.4, yaw: trap.yaw, go: 0 })
        return
      }
      const c = mesh.geometry.boundingSphere!.center.clone()
      // Turn about its own middle, not the world's.
      mesh.geometry.translate(-c.x, -c.y, -c.z)
      mesh.position.copy(c)
      const [sort, n, k] = o.name.split('_'), way = sort === 'way', rises = way || sort === 'rise', phase = sort === 'rise' || sort === 'break' ? Number(n) : 0
      const d = Math.hypot(c.x - last.x, c.z - last.z)
      this.pieces.push({ mesh, delay: phase && !rises ? 0 : 0.5 + d * 0.11 + Math.random() * 0.25, spin: new Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5), home: c, phase, fell: -1, rises, after: way ? Number(n) : undefined, late: way ? Number(k) * 0.09 : 0 })
    })
    this.near = this.lamps.map((at) => ({ at, d: 0 }))
    scene.add(model)
  }

  /** Shows this floor and gives the picture its light. */
  open(): void {
    this.root.visible = true
    this.relight()
  }
  relight(): void { light(this.theme) }
  /** Out of sight, and off the graphics card until it is shown again. */
  shut(): void {
    this.root.visible = false
    this.root.traverse((o) => (o as Mesh).geometry?.dispose())
  }

  /** `phase` is how far the boss has broken the floor; `gone` the seconds since he died, or -1. */
  update(dt: number, x: number, z: number, phase: number, gone: number, encounter = 0): void {
    const far = this.theme.fogRange.y
    this.eyeX = x
    this.eyeZ = z
    for (const r of this.rooms) r.mesh.visible = Math.hypot(r.at.x - x, r.at.z - z) - r.r < far
    for (const p of this.pieces) {
      if (p.after !== undefined) { this.rise(p, dt, encounter > p.after); continue }
      if (p.rises && gone <= p.delay) { this.rise(p, dt, phase >= p.phase); continue }
      const falls = p.phase && !p.rises ? phase >= p.phase : gone > p.delay
      if (!falls) {
        if (p.fell >= 0) { p.fell = -1; p.mesh.position.copy(p.home); p.mesh.rotation.set(0, 0, 0); p.mesh.visible = true }
        // The floor shivers before it goes.
        if (!p.phase && gone >= 0) p.mesh.position.y = p.home.y - 0.05 * Math.max(0, 1 - (p.delay - gone))
        continue
      }
      p.fell = Math.max(0, p.fell) + dt
      const t = p.fell - (p.rises ? 0.34 : 0)
      p.mesh.visible = t < 5
      p.mesh.position.y = p.home.y - 6.5 * t * t
      p.mesh.rotation.set(p.spin.x * t, p.spin.y * t, p.spin.z * t)
    }
    if (this.water) this.water.position.y = gone > 0.6 ? -2.2 * (gone - 0.6) ** 2 : 0
    const out = this.theme.drowns === true && (phase > 0 || gone >= 0)
    this.lit += ((out ? 0 : 1) - this.lit) * Math.min(1, dt * (out ? 1.6 : 9))
    this.material.uniforms.uGlow!.value = 1.6 * (0.02 + 0.98 * this.lit)
    if (this.theme.drowns) inkUniforms.uMoon.value.copy(this.theme.moon).multiplyScalar(0.42 + 0.58 * this.lit)
    if (this.theme.dusk && gone < 90) {
      const to = this.theme.dusk[phase - 1] ?? this.theme, u = inkUniforms, k = Math.min(1, dt * 1.8)
      u.uMoon.value.lerp(to.moon, k)
      u.uShade.value.lerp(to.shade, k)
      u.uFog.value.lerp(to.fog, k)
    }
    this.light(x, z)
  }

  /** Bells swing where the rules say they are; the others have come to rest, or have not begun. */
  swing(dt: number, world: World): void {
    const going = trapsOf(world), time = clock(world)
    for (const s of this.swings) {
      s.go = Math.max(0, Math.min(1, s.go + (going.includes(s.trap) ? dt : -dt * 0.5)))
      const at = placeOf(s.trap, time), off = ((at.x - s.trap.x) * Math.sin(s.yaw) + (at.z - s.trap.z) * Math.cos(s.yaw)) * s.go
      s.mesh.rotation.set(-Math.asin(Math.max(-1, Math.min(1, off / s.long))), s.yaw, 0)
      s.mesh.visible = Math.hypot(s.trap.x - this.eyeX, s.trap.z - this.eyeZ) < this.theme.fogRange.y
    }
  }

  /** Comes up through the floor in a third of a second, and a little too far. */
  private rise(p: Piece, dt: number, up: boolean): void {
    p.fell = up ? Math.min(0.34 + p.late, Math.max(0, p.fell) + dt) : -1
    p.mesh.visible = up && p.fell > p.late && Math.hypot(p.home.x - this.eyeX, p.home.z - this.eyeZ) < this.theme.fogRange.y + 6
    const t = Math.min(1, Math.max(0, p.fell - p.late) / 0.34)
    p.mesh.position.y = p.home.y - 6 * (1 - t) ** 3 + 0.35 * Math.sin(t * Math.PI)
    p.mesh.rotation.set(0, 0, 0)
  }

  /** Gives the picture its lamps: the carried ones first, then the nearest. */
  private light(x: number, z: number): void {
    const at = inkUniforms.uLampAt.value, colors = inkUniforms.uLampColor.value, t = inkUniforms.uTime.value
    let slot = 0
    for (const c of this.carried) {
      if (c.reach <= 0) continue
      at[slot]!.set(c.at.x, c.at.y, c.at.z, c.reach)
      colors[slot++]!.copy(c.color)
    }
    for (const l of this.near) l.d = (l.at.x - x) ** 2 + (l.at.z - z) ** 2
    this.near.sort((a, b) => a.d - b.d)
    for (let i = 0; slot < LAMPS; slot++, i++) {
      const l = this.near[i]
      if (!l) { at[slot]!.set(0, -999, 0, 1); continue }
      // Fades in with distance, so a lamp taking another's place is never seen to switch.
      const k = Math.max(0, Math.min(1, (30 - Math.sqrt(l.d)) / 8)), flicker = 1 + 0.06 * Math.sin(t * 9 + l.at.x) + 0.05 * Math.sin(t * 15.7 + l.at.z)
      at[slot]!.set(l.at.x, l.at.y, l.at.z, 5.6 * flicker)
      colors[slot]!.copy(this.theme.lamp).multiplyScalar(k * this.lit)
    }
  }
}

/** The floors, each made the first time it is needed and kept. One is open at a time. */
export class Tower {
  place!: Place
  private readonly places = new Map<string, Place>()
  private readonly scene: Scene
  private readonly model: (name: string) => Group

  constructor(scene: Scene, model: (name: string) => Group) {
    this.scene = scene
    this.model = model
    scene.add(sky(), ash())
    // Behind the title, and where it all began.
    this.go(BELFRY)
  }

  go(level: Level): void {
    let place = this.places.get(level.id)
    if (!place) this.places.set(level.id, place = new Place(this.scene, this.model(level.id), level))
    if (place === this.place) return
    this.place?.shut()
    this.place = place
    place.open()
  }
}

/** Night cloud, a moon like a hole in it, and the breath of the shaft below. Under a roof only the dark is left. */
function sky(): Mesh {
  const m = new Mesh(new SphereGeometry(150, 32, 24), new ShaderMaterial({
    side: BackSide, depthWrite: false, glslVersion: GLSL3, uniforms: { uFog: inkUniforms.uFog, uPit: inkUniforms.uPit, uMoonDir: inkUniforms.uMoonDir, uMoon: inkUniforms.uMoon, uSky: inkUniforms.uSky, uTime: inkUniforms.uTime },
    vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 outColor;
      layout(location = 1) out vec4 gInfo;
      uniform vec3 uFog, uPit, uMoonDir, uMoon;
      uniform float uTime, uSky;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 d = normalize(vDir);
        vec2 p = d.xz / (0.35 + abs(d.y)) * 2.2 + vec2(uTime * 0.015, 0.0);
        float cloud = noise(p) * 0.55 + noise(p * 2.3 + 7.0) * 0.3 + noise(p * 5.1) * 0.15;
        // Cut into three flat tones, like paper.
        float tone = step(0.44, cloud) * 0.5 + step(0.6, cloud) * 0.5;
        vec3 c = mix(uFog * 1.05, uFog * 2.1 + uMoon * 0.022, tone);
        // The moon stands low where the arches can hold it; the light itself falls from higher up.
        vec3 m = normalize(vec3(uMoonDir.x, 0.34, uMoonDir.z));
        float a = dot(d, m);
        c = mix(c, uMoon * 0.16, step(0.972, a) * (0.4 + 0.6 * tone));
        c = mix(c, uMoon * 0.95, step(0.9905, a) * (1.0 - tone * 0.8));
        c = mix(uFog, c, uSky);
        c = mix(c, uPit, smoothstep(0.02, -0.65, d.y) * 0.9);
        outColor = vec4(sqrt(c), 1.0);
        gInfo = vec4(0.5, 0.5, 0.5, 0.0);
      }`,
  }))
  m.frustumCulled = false
  m.renderOrder = 1
  return m
}

/** Snow or drops from above, sparks rising from the shaft: one cloud of points that follows the camera. */
function ash(): Points {
  const count = 700, g = new BufferGeometry(), at = new Float32Array(count * 3)
  for (let i = 0; i < at.length; i++) at[i] = Math.random()
  g.setAttribute('position', new BufferAttribute(at, 3))
  const m = new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, glslVersion: GLSL3, uniforms: { uTime: inkUniforms.uTime, uMoon: inkUniforms.uMoon, uMotes: inkUniforms.uMotes },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vHot;
      void main() {
        vHot = step(0.86, fract(position.x * 57.0));
        vec3 size = vec3(34.0, 20.0, 34.0);
        vec3 drift = mix(vec3(2.6, -2.4, 1.1), vec3(0.8, 1.6, 0.3), vHot) * uTime;
        drift.x += sin(uTime * 0.8 + position.y * 40.0) * 0.6;
        vec3 p = mod(position * size + drift - cameraPosition, size) - size * 0.5 + cameraPosition;
        vec4 v = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * v;
        gl_PointSize = clamp((vHot > 0.5 ? 46.0 : 34.0) * (0.5 + fract(position.z * 31.0)) / -v.z, 1.0, 9.0) * step(1.2, -v.z);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 outColor;
      layout(location = 1) out vec4 gInfo;
      uniform vec3 uMoon, uMotes;
      varying float vHot;
      void main() {
        if (length(gl_PointCoord - 0.5) > 0.5) discard;
        outColor = vec4(sqrt(mix(uMoon * 0.62, uMotes, vHot)), 0.85);
        gInfo = vec4(0.0);
      }`,
  }))
  m.frustumCulled = false
  m.renderOrder = 6
  return m
}
