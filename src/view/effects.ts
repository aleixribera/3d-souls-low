import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry,
  AddEquation, CustomBlending, Mesh, OneMinusSrcAlphaFactor, PlaneGeometry, RingGeometry, ShaderMaterial, SrcAlphaFactor, Vector3, ZeroFactor, type Scene,
} from 'three'
import { inkUniforms } from './ink.ts'

const MAX = 700
/** Data per particle: place 3, birth, speed 3, life, colour 3, size, kind, fall. */
const A = { place: 4, speed: 4, look: 4, kind: 2 }

export const KIND = { spark: 0, puff: 1, ember: 2, star: 3, streak: 4 }

/** Laid over the picture like paint, and marked as something that shines (MARK in ink.ts). */
export const shining = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor } as const

const info = 'layout(location = 0) out vec4 outColor; layout(location = 1) out vec4 gInfo;'

const particleVertex = /* glsl */ `
attribute vec4 aPlace, aSpeed, aLook;
attribute vec2 aKind;
uniform float uTime, uFlashing;
varying vec2 vAt;
varying vec4 vLook;
varying float vKind;
void main() {
  float age = uTime - aPlace.w, k = age / aSpeed.w;
  vAt = position.xy * 2.0;
  vKind = aKind.x;
  vLook = vec4(aLook.rgb, k);
  if (k < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float drag = aKind.x < 0.5 ? 2.2 : aKind.x < 1.5 ? 3.0 : 0.6;
  float went = (1.0 - exp(-drag * age)) / drag;
  vec3 at = aPlace.xyz + aSpeed.xyz * went + vec3(0.0, -0.5 * aKind.y * age * age, 0.0);
  vec4 v = viewMatrix * vec4(at, 1.0);
  float size = aLook.w;
  if (aKind.x < 0.5 || aKind.x > 3.5) {
    // Drawn out along its flight.
    vec3 now = aSpeed.xyz * exp(-drag * age) + vec3(0.0, -aKind.y * age, 0.0);
    vec2 d = (viewMatrix * vec4(now, 0.0)).xy;
    float fast = length(d);
    d = fast > 0.001 ? d / fast : vec2(0.0, 1.0);
    vec2 p = d * position.y * (size * 2.0 + fast * 0.045) + vec2(-d.y, d.x) * position.x * size * (1.0 - k);
    v.xy += p;
  } else {
    float grow = aKind.x < 1.5 ? 0.45 + 1.1 * sqrt(k) : aKind.x > 2.5 ? uFlashing : 1.0 - k * 0.6;
    v.xy += position.xy * size * grow * 2.0;
  }
  gl_Position = projectionMatrix * v;
}`

const particleFragment = /* glsl */ `
precision highp float;
${info}
varying vec2 vAt;
varying vec4 vLook;
varying float vKind;
void main() {
  float k = vLook.a, d = length(vAt), a;
  if (vKind < 0.5 || vKind > 3.5) a = step(abs(vAt.x), 1.0 - abs(vAt.y));
  else if (vKind < 1.5) {
    // A flat puff that is eaten from inside: ink, not smoke.
    float edge = 0.82 + 0.12 * sin(atan(vAt.y, vAt.x) * 5.0 + vLook.r * 40.0);
    a = step(d, edge) * step(k * 1.15 - 0.12, d + 0.1 * sin(vAt.x * 9.0)) * 0.9;
  } else if (vKind < 2.5) a = step(d, 0.8);
  else {
    float ray = min(abs(vAt.x), abs(vAt.y)) * 9.0 + d;
    a = step(ray, 1.0 - k) ;
  }
  if (a < 0.02) discard;
  outColor = vec4(sqrt(vLook.rgb), a);
  gInfo = vec4(0.0);
}`

const ringFragment = /* glsl */ `
precision highp float;
${info}
uniform vec3 uColor;
uniform float uStrength;
varying vec2 vUv;
void main() {
  outColor = vec4(sqrt(uColor), uStrength);
  gInfo = vec4(0.0);
}`

/** A flat ribbon behind a weapon while it cuts. */
class Trail {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>
  readonly color = new Color()
  private readonly at: BufferAttribute
  private readonly fade: BufferAttribute
  private readonly points: { a: Vector3; b: Vector3; t: number }[] = []
  private readonly pool: { a: Vector3; b: Vector3; t: number }[] = []

  constructor(life: number) {
    this.life = life
    const g = new BufferGeometry()
    this.at = new BufferAttribute(new Float32Array((Trail.LENGTH + 1) * 6), 3).setUsage(DynamicDrawUsage)
    this.fade = new BufferAttribute(new Float32Array((Trail.LENGTH + 1) * 2), 1).setUsage(DynamicDrawUsage)
    g.setAttribute('position', this.at)
    g.setAttribute('fade', this.fade)
    const index: number[] = []
    for (let i = 0; i < Trail.LENGTH; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    g.setIndex(index)
    this.mesh = new Mesh(g, new ShaderMaterial({
      glslVersion: GLSL3, ...shining, side: DoubleSide, uniforms: { uColor: { value: this.color } },
      vertexShader: 'attribute float fade; varying float vFade; varying float vSide; void main() { vFade = fade; vSide = float(gl_VertexID % 2); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `precision highp float; ${info} uniform vec3 uColor; varying float vFade; varying float vSide;
        void main() { float a = step(1.0 - vFade, vSide * 0.98 + 0.02) * step(0.02, vFade); if (a < 0.5) discard; outColor = vec4(sqrt(uColor), 0.82); gInfo = vec4(0.0); }`,
    }))
    this.mesh.frustumCulled = false
  }
  private static readonly KEEP = 24
  /** Points drawn between two frames, on a curve through them: a fast swing is only four or five frames long. */
  private static readonly BETWEEN = 5
  private static readonly LENGTH = Trail.KEEP * Trail.BETWEEN
  private readonly life: number

  leave(): void {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }

  update(dt: number, cutting: boolean, from: Vector3, point: Vector3): void {
    const { points, pool } = this
    for (const p of points) p.t += dt
    while (points.length && points[0]!.t > this.life) pool.push(points.shift()!)
    const newest = points[points.length - 1]
    if (cutting && dt > 0 && (!newest || newest.b.distanceToSquared(point) > 0.0004)) {
      const p = pool.pop() ?? { a: new Vector3(), b: new Vector3(), t: 0 }
      p.a.copy(from); p.b.copy(point); p.t = 0
      points.push(p)
      if (points.length > Trail.KEEP) pool.push(points.shift()!)
    }
    const n = points.length
    this.mesh.visible = n > 1
    if (n < 2) return
    let at = 0
    for (let i = 0; i < n - 1; i++) {
      const p0 = points[Math.max(0, i - 1)]!, p1 = points[i]!, p2 = points[i + 1]!, p3 = points[Math.min(n - 1, i + 2)]!
      const count = i === n - 2 ? Trail.BETWEEN + 1 : Trail.BETWEEN
      for (let j = 0; j < count; j++, at++) {
        const k = j / Trail.BETWEEN, f = 1 - (p1.t + (p2.t - p1.t) * k) / this.life
        curve(p0.a, p1.a, p2.a, p3.a, k)
        this.at.setXYZ(at * 2, spot.x, spot.y, spot.z)
        curve(p0.b, p1.b, p2.b, p3.b, k)
        this.at.setXYZ(at * 2 + 1, spot.x, spot.y, spot.z)
        this.fade.setX(at * 2, f)
        this.fade.setX(at * 2 + 1, f)
      }
    }
    this.mesh.geometry.setDrawRange(0, (at - 1) * 6)
    this.at.needsUpdate = this.fade.needsUpdate = true
  }
}

const spot = new Vector3()

/** The point `k` of the way from b to c on a smooth curve through all four, into `spot`. */
function curve(a: Vector3, b: Vector3, c: Vector3, d: Vector3, k: number): void {
  const one = (p: number, q: number, r: number, s: number): number => 0.5 * (2 * q + (r - p) * k + (2 * p - 5 * q + 4 * r - s) * k * k + (3 * q - p - 3 * r + s) * k * k * k)
  spot.set(one(a.x, b.x, c.x, d.x), one(a.y, b.y, c.y, d.y), one(a.z, b.z, c.z, d.z))
}

export type { Trail }

/** Sparks, dust, embers, ground waves and blade trails. Particles fly on the graphics card; here they are only born. */
export class Effects {
  private readonly geometry = new InstancedBufferGeometry()
  private readonly data: Record<keyof typeof A, InstancedBufferAttribute>
  private next = 0
  private readonly rings: Mesh<RingGeometry, ShaderMaterial>[] = []
  private ringsUsed = 0
  private readonly scene: Scene

  constructor(scene: Scene) {
    this.scene = scene
    const quad = new PlaneGeometry(1, 1)
    this.geometry.index = quad.index
    this.geometry.setAttribute('position', quad.getAttribute('position'))
    this.data = Object.fromEntries(Object.entries(A).map(([k, n]) => [k, new InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(DynamicDrawUsage)])) as typeof this.data
    this.data.place.array.fill(-999)
    this.geometry.setAttribute('aPlace', this.data.place)
    this.geometry.setAttribute('aSpeed', this.data.speed)
    this.geometry.setAttribute('aLook', this.data.look)
    this.geometry.setAttribute('aKind', this.data.kind)
    this.geometry.instanceCount = MAX
    const mesh = new Mesh(this.geometry, new ShaderMaterial({
      glslVersion: GLSL3, vertexShader: particleVertex, fragmentShader: particleFragment, ...shining, side: DoubleSide, uniforms: { uTime: inkUniforms.uTime, uFlashing: inkUniforms.uFlashing },
    }))
    mesh.frustumCulled = false
    mesh.renderOrder = 5
    scene.add(mesh)
  }

  trail(life: number): Trail {
    const t = new Trail(life)
    this.scene.add(t.mesh)
    return t
  }

  born(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: Color, fall = 0): void {
    const i = this.next, d = this.data
    this.next = (this.next + 1) % MAX
    d.place.setXYZW(i, x, y, z, inkUniforms.uTime.value)
    d.speed.setXYZW(i, vx, vy, vz, life)
    d.look.setXYZW(i, color.r, color.g, color.b, size)
    d.kind.setXY(i, kind, fall)
    for (const k in d) d[k as keyof typeof A].needsUpdate = true
  }

  burst(kind: number, at: { x: number; y: number; z: number }, count: number, speed: number, life: number, size: number, color: Color, options: { fall?: number; up?: number; along?: Vector3; flat?: number } = {}): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, h = Math.random() * 2 - 1, r = Math.sqrt(1 - h * h), s = speed * (0.35 + 0.65 * Math.random())
      let x = Math.cos(a) * r * s, y = h * s * (options.flat ?? 1) + (options.up ?? 0), z = Math.sin(a) * r * s
      if (options.along) { x += options.along.x * speed; y += options.along.y * speed; z += options.along.z * speed }
      this.born(kind, at.x, at.y, at.z, x, y, z, life * (0.5 + 0.5 * Math.random()), size * (0.6 + 0.8 * Math.random()), color, options.fall ?? 0)
    }
  }

  /** Rings are drawn afresh each frame from what the rules say: call `ring` for each one, between these two. */
  beginRings(): void { this.ringsUsed = 0 }

  ring(x: number, y: number, z: number, radius: number, width: number, color: Color, strength: number): void {
    let ring = this.rings[this.ringsUsed]
    if (!ring) {
      ring = new Mesh(new RingGeometry(0.5, 1, 64, 1), new ShaderMaterial({
        glslVersion: GLSL3, transparent: true, depthWrite: false, side: DoubleSide,
        uniforms: { uColor: { value: new Color() }, uStrength: { value: 1 }, uInner: { value: 0.9 }, uOuter: { value: 1 }, uTall: { value: 0 } },
        // The ring's inner rim lies on the ground and the outer one stands up a little: a wave, not a decal.
        vertexShader: `uniform float uInner, uOuter, uTall; varying vec2 vUv; void main() { vUv = uv; float r = length(position.xy); vec2 d = position.xy / r;
          float out_ = step(0.75, r); float h = out_ * uTall * (0.75 + 0.25 * sin(atan(d.y, d.x) * 23.0));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(d.x * mix(uInner, uOuter, out_), h, d.y * mix(uInner, uOuter, out_), 1.0); }`,
        fragmentShader: ringFragment,
      }))
      ring.frustumCulled = false
      this.rings.push(ring)
      this.scene.add(ring)
    }
    this.ringsUsed++
    ring.visible = true
    ring.position.set(x, y + 0.06, z)
    const u = ring.material.uniforms
    ;(u.uColor!.value as Color).copy(color)
    u.uStrength!.value = strength
    u.uInner!.value = Math.max(0.01, radius - width / 2)
    u.uOuter!.value = radius + width / 2
    u.uTall!.value = width * 0.9
  }

  endRings(): void { for (let i = this.ringsUsed; i < this.rings.length; i++) this.rings[i]!.visible = false }
}
