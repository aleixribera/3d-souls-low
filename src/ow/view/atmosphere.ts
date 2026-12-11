// The open world's air: the sky (a gradient, a cel-shaded sun and drifting toon clouds), the fog that fades far islands
// into the horizon, the sun and sky light, and the cel ramp every lit surface of the world shares. Each ring of the sea
// has its own mood (the Shallows bright and tropical, the Ash Belt amber with volcanic haze, the Deep cold and steely);
// the air eases between them as the ship crosses.
//
// View code: reads only what the page hands it each frame.
import * as THREE from 'three';

/** A ring's mood. Colours are sRGB hex. */
interface Mood {
  top: number; horizon: number; cloud: number; cloudShade: number; cover: number;
  sun: number; sunI: number; sky: number; ground: number; ambI: number;
  deep: number; shallow: number; foam: number;
  fogNear: number; fogFar: number;
  /** toward the sun (a low sun throws long shadows); default SUN_DIR */
  dir?: [number, number, number];
}

const MOODS: Mood[] = [
  // The Shallows: tropical noon, high clouds, turquoise water
  { top: 0x2f7fd6, horizon: 0xbfe3f0, cloud: 0xffffff, cloudShade: 0xb9cfe6, cover: 0.42,
    sun: 0xfff1d6, sunI: 2.6, sky: 0xbfe0ff, ground: 0x8a7a52, ambI: 1.35,
    deep: 0x0f5d8c, shallow: 0x2fc4c0, foam: 0xf4fbff, fogNear: 220, fogFar: 1700 },
  // The Ash Belt: a volcanic sea under an amber haze
  { top: 0x4f6f9e, horizon: 0xe8c39c, cloud: 0xf6e4d2, cloudShade: 0xa08aa0, cover: 0.5,
    sun: 0xffe2c0, sunI: 2.5, sky: 0xd2d4de, ground: 0x6a5048, ambI: 1.3,
    deep: 0x1d4a5e, shallow: 0x3a8f86, foam: 0xf3e6d8, fogNear: 160, fogFar: 1300 },
  // The Deep: cold open ocean, low cloud
  { top: 0x34557e, horizon: 0xa9bccb, cloud: 0xe6edf2, cloudShade: 0x7f90a4, cover: 0.62,
    sun: 0xe8eefc, sunI: 2.2, sky: 0xb5c6da, ground: 0x4c5560, ambI: 1.3,
    deep: 0x0c2f4f, shallow: 0x1f7584, foam: 0xe8f1f6, fogNear: 180, fogFar: 1500 },
];

/**
 * An island's own light (its look's `sky`, drawn from its recipe and biome), over the ring's: the vision's mood darkened
 * island by island, "dusk, storm-light, moonlight, ash" (the seventh review: "every frame is noon on the same field").
 * Each keeps the cel bands readable: the ambient never drops so far that a sign or a glowing blade gets lost.
 */
const SKIES: Record<string, Mood> = {
  noon: MOODS[0],
  // late afternoon: a lower, warmer sun, long shadows, a deeper sky and a golden horizon
  golden: { top: 0x2f62b0, horizon: 0xf0c48a, cloud: 0xfff0dc, cloudShade: 0xc09486, cover: 0.45,
    sun: 0xffe6c4, sunI: 2.4, sky: 0xaccef6, ground: 0x566a48, ambI: 1.14,
    deep: 0x0f4f7c, shallow: 0x2aa6a6, foam: 0xfff3e0, fogNear: 200, fogFar: 1500, dir: [-0.62, 0.68, 0.38] },   // (the tenth review: still "black shadows bigger than the fighters") higher again; (the ninth review: "the ground goes olive-yellow, the shadows bigger than the fighters") a higher, less yellow sun
  // the sun on the sea's rim: violet sky, an ember horizon, everything rim-lit and long-shadowed
  dusk: { top: 0x26346a, horizon: 0xe2845e, cloud: 0xf2b494, cloudShade: 0x684e70, cover: 0.5,
    sun: 0xff9656, sunI: 2.2, sky: 0x7a82b4, ground: 0x4a3838, ambI: 0.98,
    deep: 0x0c3456, shallow: 0x226e7c, foam: 0xf0d8c8, fogNear: 150, fogFar: 1200, dir: [-0.82, 0.22, 0.44] },
  // storm-light: a lid of grey cloud, cold flat light, the far shore lost in rain haze
  storm: { top: 0x36424e, horizon: 0x87929a, cloud: 0xb4bcc2, cloudShade: 0x48525c, cover: 0.82,
    sun: 0xdfe6ee, sunI: 1.55, sky: 0x8a98a6, ground: 0x3c4246, ambI: 1.22,
    deep: 0x123444, shallow: 0x2a6670, foam: 0xe0e8ec, fogNear: 110, fogFar: 850, dir: [-0.4, 0.8, 0.3] },
  // moonlight: a blue night, the moon a pale disc, light enough to fight by
  moon: { top: 0x0e1838, horizon: 0x3c4c76, cloud: 0x7f8fb8, cloudShade: 0x283050, cover: 0.38,
    sun: 0xb0c4ff, sunI: 1.45, sky: 0x6070a8, ground: 0x2c2c3e, ambI: 1.08,
    deep: 0x081a34, shallow: 0x18485c, foam: 0xb8c8e0, fogNear: 120, fogFar: 1000, dir: [0.35, 0.6, -0.5] },
  // ash: a smothered amber sun through falling ash
  ash: { top: 0x46383a, horizon: 0xbe7e5e, cloud: 0xb48e80, cloudShade: 0x58403e, cover: 0.66,
    sun: 0xffae6c, sunI: 1.85, sky: 0x9e8680, ground: 0x483028, ambI: 1.12,
    deep: 0x1d3a4a, shallow: 0x3a6a66, foam: 0xd8c8b8, fogNear: 100, fogFar: 850, dir: [-0.6, 0.45, 0.5] },
};

/** Where the sun stands at noon (unit vector toward it). */
export const SUN_DIR = new THREE.Vector3(-0.55, 0.75, 0.38).normalize();

let ramp: THREE.DataTexture | null = null;
/** The cel ramp: lit surfaces fall into three bands (shadow, mid, lit). Shared by the land, props and grass. */
export function toonRamp(): THREE.DataTexture {
  if (ramp) return ramp;
  const v = [92, 168, 255];
  const data = new Uint8Array(v.length * 4);
  v.forEach((x, i) => data.set([x, x, x, 255], i * 4));
  ramp = new THREE.DataTexture(data, v.length, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.generateMipmaps = false; ramp.needsUpdate = true;
  return ramp;
}

/** The colours the sea takes from the air, eased with it (linear, as the shaders want them). */
export interface SeaColours { deep: THREE.Color; shallow: THREE.Color; foam: THREE.Color; horizon: THREE.Color; top: THREE.Color; sun: THREE.Color; /** toward the sun, shared live */ sunDir?: THREE.Vector3 }

export class Atmosphere {
  readonly sun: THREE.DirectionalLight;
  readonly hemi: THREE.HemisphereLight;
  readonly sky: THREE.Mesh;
  readonly fog: THREE.Fog;
  readonly sea: SeaColours;
  private readonly u = {
    uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() },
    uCloudShade: { value: new THREE.Color() }, uCover: { value: 0.4 }, uSun: { value: SUN_DIR.clone() },
    uSunCol: { value: new THREE.Color() }, uTime: { value: 0 },
  };
  private readonly cur: Record<string, number> = {};
  private readonly tmpA = new THREE.Color();
  private first = true;
  /** toward the sun now (eased between skies) */
  readonly sunDir = SUN_DIR.clone();

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer, shadows: boolean) {
    // Neutral tone mapping keeps the cel palette's colours (ACES pushed the greens to olive and the sea to grey)
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
    this.fog = new THREE.Fog(0xffffff, 200, 1600);
    scene.fog = this.fog;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    if (shadows) {
      this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
      const c = this.sun.shadow.camera; c.left = c.bottom = -45; c.right = c.top = 45; c.near = 1; c.far = 260;
      this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.6;
      // a shadow is a cool shade of the ground, never a black hole beside the fighters (the tenth review)
      this.sun.shadow.intensity = 0.7;
    }
    scene.add(this.hemi, this.sun, this.sun.target);
    this.sea = { deep: new THREE.Color(), shallow: new THREE.Color(), foam: new THREE.Color(), horizon: this.u.uHorizon.value, top: this.u.uTop.value, sun: this.u.uSunCol.value, sunDir: this.sunDir };
    this.sky = this.makeSky();
    scene.add(this.sky);
    this.update(0, 0, 0, 0, 0);
  }

  /**
   * Once a frame: the ring the ship is in (its mood is eased toward), where the shadow box centres (the player or
   * the ship), the frame's dt and the clock, and the local haze of the island underfoot (0 to 1).
   */
  update(ring: number, fx: number, fz: number, dt: number, t: number, haze = 0, sky?: string): void {
    const M = (sky && SKIES[sky]) || MOODS[Math.max(0, Math.min(MOODS.length - 1, ring))], k = this.first ? 1 : 1 - Math.exp(-dt * 0.6);
    this.first = false;
    const ease = (name: string, to: number) => (this.cur[name] = this.cur[name] === undefined ? to : this.cur[name] + (to - this.cur[name]) * k);
    const D = M.dir || [SUN_DIR.x, SUN_DIR.y, SUN_DIR.z];
    this.sunDir.set(ease('dx', D[0]), ease('dy', D[1]), ease('dz', D[2])).normalize();
    this.u.uSun.value.copy(this.sunDir);
    const col = (out: THREE.Color, name: keyof Mood) => {
      // each colour eased in its own slot (as three numbers), so mixing never allocates
      const c = this.tmpA.setHex(M[name] as number);
      out.setRGB(ease(name + 'r', c.r), ease(name + 'g', c.g), ease(name + 'b', c.b));
      return out;
    };
    const u = this.u;
    col(u.uTop.value, 'top'); col(u.uHorizon.value, 'horizon'); col(u.uCloud.value, 'cloud'); col(u.uCloudShade.value, 'cloudShade');
    col(u.uSunCol.value, 'sun'); u.uCover.value = ease('cover', M.cover); u.uTime.value = t;
    col(this.sun.color, 'sun'); this.sun.intensity = ease('sunI', M.sunI);
    col(this.hemi.color, 'sky'); col(this.hemi.groundColor, 'ground'); this.hemi.intensity = ease('ambI', M.ambI);
    col(this.sea.deep, 'deep'); col(this.sea.shallow, 'shallow'); col(this.sea.foam, 'foam');
    // the fog is the horizon's colour, so far islands melt into the sky; an island's own haze pulls it in
    const h = ease('haze', haze);
    this.fog.color.copy(u.uHorizon.value);
    this.fog.near = ease('fogNear', M.fogNear) * (1 - h * 0.6); this.fog.far = ease('fogFar', M.fogFar) * (1 - h * 0.55);
    // the sun's shadow box follows the player, snapped to its texels so shadow edges do not crawl
    const snapTo = 90 / 2048, sx = Math.round(fx / snapTo) * snapTo, sz = Math.round(fz / snapTo) * snapTo;
    const L = this.sunDir;
    this.sun.target.position.set(sx, 0, sz); this.sun.position.set(sx + L.x * 150, L.y * 150, sz + L.z * 150);
  }

  /** The sky dome: the gradient, a hard-edged sun with a soft halo, and banded toon clouds drifting on the wind. */
  private makeSky(): THREE.Mesh {
    const g = new THREE.SphereGeometry(3500, 32, 16);
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }',
      fragmentShader: `uniform vec3 uTop, uHorizon, uCloud, uCloudShade, uSun, uSunCol; uniform float uCover, uTime; varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++){ v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
        void main(){
          vec3 d = normalize(vDir); float h = max(d.y, 0.0);
          vec3 c = mix(uHorizon, uTop, pow(h, 0.5));
          // the sun: a hard disc, a soft halo, and the horizon warmed on its side
          float s = max(dot(d, uSun), 0.0);
          c += uSunCol * (pow(s, 6.0) * 0.18 + smoothstep(0.9985, 0.9992, s) * 1.6 + pow(s, 64.0) * 0.25);
          // clouds on a plane overhead, seen in perspective; cel-banded: a lit body, a shaded underside, a bright rim
          if (d.y > 0.02) {
            vec2 p = d.xz / (d.y + 0.08) * 1.4 + vec2(uTime * 0.012, uTime * 0.004);
            float n = fbm(p), cov = 1.0 - uCover;
            float body = smoothstep(cov, cov + 0.04, n), core = smoothstep(cov + 0.1, cov + 0.14, n);
            vec3 cl = mix(uCloudShade, uCloud, mix(0.35, 1.0, core));
            cl += uSunCol * pow(s, 4.0) * 0.25;
            float fade = smoothstep(0.02, 0.22, d.y);
            c = mix(c, cl, body * fade * 0.95);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1;
    mesh.onBeforeRender = (_r, _s, cam) => { mesh.position.copy(cam.position); };
    return mesh;
  }
}
