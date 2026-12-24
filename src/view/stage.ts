import {
  Color, DepthTexture, DirectionalLight, GLSL3, Mesh, NearestFilter, LinearFilter, OrthographicCamera, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three'
import { inkUniforms } from './ink.ts'

const SHADOW = 1024
/** Half the width of the ground the moon's shadow covers, round the fight. */
const SHADOW_REACH = 15

/** The final pass: ink lines where depth, facing or object change, then the grade. */
const final = /* glsl */ `
precision highp float;
uniform sampler2D tColor, tInfo;
uniform highp sampler2D tDepth;
uniform vec2 uTexel, uClip;
uniform vec4 uWash;
uniform float uLine;
varying vec2 vUv;
layout(location = 0) out vec4 outColor;
float depthAt(vec2 uv) {
  float z = texture2D(tDepth, uv).x;
  return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
}
void main() {
  vec2 o = uTexel * uLine;
  vec2 a = vUv + vec2(-o.x, -o.y) * 0.5, b = vUv + vec2(o.x, o.y) * 0.5, e = vUv + vec2(o.x, -o.y) * 0.5, f = vUv + vec2(-o.x, o.y) * 0.5;
  float da = depthAt(a), db = depthAt(b), de = depthAt(e), df = depthAt(f), near = min(min(da, db), min(de, df));
  vec4 na = texture2D(tInfo, a), nb = texture2D(tInfo, b), ne = texture2D(tInfo, e), nf = texture2D(tInfo, f);
  // Curvature of depth, not its slope, so a floor seen at a low angle stays clean.
  float step1 = abs(da + db - de - df) / near;
  float jump = (max(max(da, db), max(de, df)) - near) / near;
  float ids = step(0.002, abs(na.a - nb.a) + abs(ne.a - nf.a));
  float turned = max(distance(na.rgb, nb.rgb), distance(ne.rgb, nf.rgb));
  // Joints in a floor seen from afar are thinner than a pixel: let them go before they break into dots.
  float flat_ = min(min(na.b, nb.b), min(ne.b, nf.b)) * 2.0 - 1.0;
  float fine = smoothstep(0.1, 0.32, flat_) * (1.0 - smoothstep(12.0, 30.0, near));
  float line = max(max(smoothstep(0.02, 0.05, step1) * max(fine, step(0.12, step1)), ids), max(smoothstep(0.32, 0.5, turned) * 0.75 * fine, smoothstep(0.1, 0.2, jump)));
  line *= 1.0 - smoothstep(26.0, 60.0, near);
  vec3 c = texture2D(tColor, vUv).rgb;
  // Soften the stairs along a line with its neighbours.
  c = mix(c, (texture2D(tColor, a).rgb + texture2D(tColor, b).rgb + texture2D(tColor, e).rgb + texture2D(tColor, f).rgb) * 0.25, line * 0.5);
  c *= c;
  c *= 1.0 - line * 0.88;
  vec2 v = vUv - 0.5;
  c *= 1.0 - dot(v, v) * 0.75;
  c = mix(c, uWash.rgb, uWash.a);
  // A gentle shoulder, so hot paint stays coloured.
  c = c * (1.0 + c * 0.12) / (1.0 + c * 0.42) * 1.18;
  outColor = vec4(mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0);
}`

/** Owns the canvas, the camera, the moon and the two passes. */
export class Stage {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(52, 1, 0.15, 160)
  readonly renderer: WebGLRenderer
  readonly moon = new DirectionalLight(0xffffff, 1)
  /** A colour laid over the whole picture: rgb and strength. */
  readonly wash = { color: new Color(0, 0, 0), strength: 0 }
  private readonly target: WebGLRenderTarget
  private readonly quad: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly size = new Vector2()
  /** Share of the screen's own resolution that is drawn; lowered only when frames come late. */
  private scale = 1
  private slow = 0
  private readonly spot = new Vector3()

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    this.renderer.info.autoReset = false
    this.moon.castShadow = true
    this.moon.shadow.mapSize.set(SHADOW, SHADOW)
    this.moon.shadow.bias = -0.002
    this.moon.shadow.normalBias = 0.05
    const c = this.moon.shadow.camera
    c.left = c.bottom = -SHADOW_REACH
    c.right = c.top = SHADOW_REACH
    c.near = 1
    c.far = 70
    this.scene.add(this.moon, this.moon.target)
    this.target = new WebGLRenderTarget(4, 4, { count: 2, type: UnsignedByteType, format: RGBAFormat, magFilter: LinearFilter, minFilter: LinearFilter, generateMipmaps: false })
    this.target.textures[1]!.magFilter = this.target.textures[1]!.minFilter = NearestFilter
    this.target.depthTexture = new DepthTexture(4, 4, UnsignedIntType)
    this.quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      glslVersion: GLSL3, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: final,
      uniforms: {
        tColor: { value: this.target.textures[0] }, tInfo: { value: this.target.textures[1] }, tDepth: { value: this.target.depthTexture },
        uTexel: { value: new Vector2() }, uClip: { value: new Vector2(this.camera.near, this.camera.far) }, uLine: { value: 1.5 },
        uWash: { value: [0, 0, 0, 0] },
      },
    }))
    this.quad.frustumCulled = false
    addEventListener('resize', () => this.resize())
    this.resize()
  }

  private resize(): void {
    const w = innerWidth, h = innerHeight, ratio = Math.min(devicePixelRatio, 1.5) * this.scale
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    this.renderer.setSize(w, h, false)
    this.size.set(Math.max(4, Math.round(w * ratio)), Math.max(4, Math.round(h * ratio)))
    this.target.setSize(this.size.x, this.size.y)
    this.quad.material.uniforms.uTexel!.value.set(1 / this.size.x, 1 / this.size.y)
    this.quad.material.uniforms.uLine!.value = Math.max(1.2, this.size.y / 620)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  /** Keeps the frame rate by drawing slightly fewer pixels when frames keep coming late. */
  pace(frame: number): void {
    this.slow = frame > 1 / 50 ? this.slow + 1 : Math.max(0, this.slow - 0.25)
    if (this.slow < 45 || this.scale <= 0.65) return
    this.slow = 0
    this.scale -= 0.1
    this.resize()
  }

  get resolution(): string { return `${this.size.x}x${this.size.y}` }

  /** Puts the moon's shadow over the fight, snapped to its own texels so edges don't crawl. */
  aimMoon(x: number, y: number, z: number): void {
    const texel = (SHADOW_REACH * 2) / SHADOW * 8
    this.spot.set(Math.round(x / texel) * texel, y, Math.round(z / texel) * texel)
    this.moon.target.position.copy(this.spot)
    this.moon.position.copy(this.spot).addScaledVector(inkUniforms.uMoonDir.value, 34)
  }

  render(): void {
    const r = this.renderer, w = this.wash
    r.info.reset()
    this.quad.material.uniforms.uWash!.value = [w.color.r, w.color.g, w.color.b, w.strength]
    r.setRenderTarget(this.target)
    r.setClearColor(0x000000, 0)
    r.clear()
    r.render(this.scene, this.camera)
    r.setRenderTarget(null)
    r.render(this.quad, this.flat)
  }
}
