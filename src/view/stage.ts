import {
  Color, DepthTexture, Matrix4, DirectionalLight, GLSL3, Mesh, NearestFilter, LinearFilter, OrthographicCamera, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three'
import { Glow, screenVertex } from './glow.ts'
import { inkUniforms, NOISE } from './ink.ts'

const SHADOW = 1024
/** Half the width of the ground the moon's shadow covers, round the fight. */
const SHADOW_REACH = 15

/** The final pass: what still water mirrors, ink lines where depth, facing or object change, the glow, then the grade. */
const final = /* glsl */ `
precision highp float;
uniform sampler2D tColor, tInfo, tGlow;
uniform highp sampler2D tDepth;
uniform vec2 uTexel, uClip;
uniform vec4 uWash;
uniform float uLine, uTime;
uniform mat4 uToWorld, uToScreen;
uniform vec3 uEye;
uniform vec4 uFogRange;
varying vec2 vUv;
layout(location = 0) out vec4 outColor;
float depthAt(vec2 uv) {
  float z = texture2D(tDepth, uv).x;
  return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
}
${NOISE}
/** Follows the mirrored ray through the picture until it goes behind something. */
vec3 mirrored(vec3 under) {
  vec4 w = uToWorld * vec4(vec3(vUv, texture2D(tDepth, vUv).x) * 2.0 - 1.0, 1.0);
  vec3 at = w.xyz / w.w, eye = at - uEye;
  float far = length(eye), seen = 1.0 - smoothstep(uFogRange.x, uFogRange.y, far);
  if (seen < 0.1) return under;
  eye /= far;
  float swell = 0.05 / (1.0 + far * 0.08);
  vec3 n = normalize(vec3((noiseIn(at.xz * 1.3 + uTime * vec2(0.35, 0.2)) - 0.5) * swell, 1.0, (noiseIn(at.xz * 1.7 + uTime * vec2(-0.25, 0.3)) - 0.5) * swell));
  vec3 ray = reflect(eye, n);
  float before = 0.0, t = 0.25;
  for (int i = 0; i < 11; i++) {
    vec4 s = uToScreen * vec4(at + ray * t, 1.0);
    vec2 uv = s.xy / s.w * 0.5 + 0.5;
    if (s.w < 0.1 || uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0) break;
    float gap = s.w - depthAt(uv);
    if (gap > 0.0) {
      if (gap > (t - before) * 1.5 + 0.4) { before = t; t *= 1.5; continue; }
      for (int j = 0; j < 4; j++) {
        float mid = (before + t) * 0.5;
        s = uToScreen * vec4(at + ray * mid, 1.0);
        if (s.w > depthAt(s.xy / s.w * 0.5 + 0.5)) t = mid; else before = mid;
      }
      s = uToScreen * vec4(at + ray * t, 1.0);
      uv = s.xy / s.w * 0.5 + 0.5;
      vec3 c = texture2D(tColor, uv).rgb;
      vec2 rim = smoothstep(0.0, 0.08, uv) * smoothstep(0.0, 0.08, 1.0 - uv);
      float much = 0.25 + 0.6 * pow(1.0 - max(0.0, -eye.y), 3.0);
      return mix(under, c * c, much * rim.x * rim.y * seen);
    }
    before = t;
    t = t * 1.5 + 0.1;
  }
  return under;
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
  vec4 here = texture2D(tColor, vUv);
  vec3 c = here.rgb;
  // Soften the stairs along a line with its neighbours.
  c = mix(c, (texture2D(tColor, a).rgb + texture2D(tColor, b).rgb + texture2D(tColor, e).rgb + texture2D(tColor, f).rgb) * 0.25, line * 0.5);
  c *= c;
  if (abs(here.a - 0.5) < 0.01) c = mirrored(c);
  c *= 1.0 - line * 0.88;
  vec3 halo = texture2D(tGlow, vUv).rgb;
  c += halo * halo * 0.8;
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
  private readonly glow = new Glow()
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
      vertexShader: screenVertex,
      fragmentShader: final,
      uniforms: {
        tColor: { value: this.target.textures[0] }, tInfo: { value: this.target.textures[1] }, tDepth: { value: this.target.depthTexture },
        uTexel: { value: new Vector2() }, uClip: { value: new Vector2(this.camera.near, this.camera.far) }, uLine: { value: 1.5 },
        uWash: { value: [0, 0, 0, 0] }, tGlow: { value: this.glow.texture }, uTime: inkUniforms.uTime, tNoise: inkUniforms.tNoise, uFogRange: inkUniforms.uFogRange,
        uToWorld: { value: new Matrix4() }, uToScreen: { value: new Matrix4() }, uEye: { value: new Vector3() },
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
    this.glow.resize(this.size.x, this.size.y)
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
    const r = this.renderer, w = this.wash, u = this.quad.material.uniforms, { camera } = this
    r.info.reset()
    u.uWash!.value = [w.color.r, w.color.g, w.color.b, w.strength]
    r.setRenderTarget(this.target)
    r.setClearColor(0x000000, 0)
    r.clear()
    r.render(this.scene, camera)
    this.glow.render(r, this.target.textures[0]!, u.uTexel!.value)
    u.uToScreen!.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    u.uToWorld!.value.copy(u.uToScreen!.value).invert()
    u.uEye!.value.setFromMatrixPosition(camera.matrixWorld)
    r.setRenderTarget(null)
    r.render(this.quad, this.flat)
  }
}
