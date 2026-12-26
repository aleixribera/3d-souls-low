import { GLSL3, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RGBAFormat, ShaderMaterial, UnsignedByteType, Vector2, WebGLRenderTarget, type Texture, type WebGLRenderer } from 'three'

export const screenVertex = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const head = /* glsl */ `
precision highp float;
uniform sampler2D tFrom;
uniform vec2 uStep;
varying vec2 vUv;
layout(location = 0) out vec4 outColor;`

/** Keeps only what shines (MARK in ink.ts) and has colour, so dust doesn't, a quarter as wide. Colours are square roots, as in the picture itself. */
const pick = /* glsl */ `${head}
vec3 lit(vec2 o) {
  vec4 t = texture(tFrom, vUv + o * uStep);
  vec3 c = t.rgb * t.rgb;
  return c * max(0.0, 1.0 - 2.0 * t.a) * smoothstep(0.22, 0.55, max(c.r, max(c.g, c.b)) - 0.5 * min(c.r, min(c.g, c.b)));
}
void main() { outColor = vec4(sqrt((lit(vec2(-1, -1)) + lit(vec2(1, -1)) + lit(vec2(-1, 1)) + lit(vec2(1, 1))) * 0.25), 1.0); }`

/** One way of a soft blur: thirteen texels in seven reads. */
const spread = /* glsl */ `${head}
vec3 at(float o) { vec3 t = texture(tFrom, vUv + uStep * o).rgb; return t * t; }
void main() {
  vec3 c = at(0.0) * 0.16 + (at(1.45) + at(-1.45)) * 0.24 + (at(3.4) + at(-3.4)) * 0.13 + (at(5.35) + at(-5.35)) * 0.05;
  outColor = vec4(sqrt(c), 1.0);
}`

/** The halo round fire and lamps. All of it together draws fewer pixels than a tenth of the picture. */
export class Glow {
  private readonly quarter = small()
  private readonly across = small()
  private readonly down = small()
  private readonly picking = pass(pick)
  private readonly spreading = pass(spread)
  private readonly quad = new Mesh(new PlaneGeometry(2, 2), this.picking)
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1)

  constructor() { this.quad.frustumCulled = false }

  get texture(): Texture { return this.down.texture }

  resize(w: number, h: number): void {
    this.quarter.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    this.across.setSize(Math.ceil(w / 8), Math.ceil(h / 8))
    this.down.setSize(Math.ceil(w / 8), Math.ceil(h / 8))
  }

  render(r: WebGLRenderer, picture: Texture, texel: Vector2): void {
    this.draw(r, this.picking, picture, texel.x, texel.y, this.quarter)
    // Halved once more without spreading, or thin bright lines would leave stripes.
    this.draw(r, this.spreading, this.quarter.texture, 0, 0, this.down)
    this.draw(r, this.spreading, this.down.texture, 1 / this.down.width, 0, this.across)
    this.draw(r, this.spreading, this.across.texture, 0, 1 / this.down.height, this.down)
  }

  private draw(r: WebGLRenderer, material: ShaderMaterial, from: Texture, x: number, y: number, to: WebGLRenderTarget): void {
    material.uniforms.tFrom!.value = from
    material.uniforms.uStep!.value.set(x, y)
    this.quad.material = material
    r.setRenderTarget(to)
    r.render(this.quad, this.flat)
  }
}

function small(): WebGLRenderTarget {
  return new WebGLRenderTarget(4, 4, { type: UnsignedByteType, format: RGBAFormat, magFilter: LinearFilter, minFilter: LinearFilter, generateMipmaps: false, depthBuffer: false })
}

function pass(fragmentShader: string): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3, depthTest: false, depthWrite: false, vertexShader: screenVertex, fragmentShader,
    uniforms: { tFrom: { value: null }, uStep: { value: new Vector2() } },
  })
}
