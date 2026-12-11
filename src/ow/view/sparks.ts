// What a blow leaves in the air, all from fixed pools (no allocation per hit), one instanced mesh each:
// - sparks: glowing chips that fly out, fall and fade. The colour says what landed: warm for a strike, blue for a
//   counter, red for an Execution.
// - flashes: camera-facing shapes that live a few frames: a slash (a thin bright streak across the blow), a ring that
//   spreads on the ground (heavy blows), and a glint (a star on a weapon as its wind-up starts: the tell).
// - the trail: a ribbon behind the player's blade while it swings.
//
// View code.
import * as THREE from 'three';

const MAX = 320;
const FMAX = 96;
/** A flash's shape. */
export const FX = { SLASH: 0, RING: 1, GLINT: 2, ARC: 3, GLOW: 4, SMOKE: 5 } as const;
const KINDS = 6;

function shapeTex(kind: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  if (kind === FX.SLASH) {
    // a lens of light, white at its heart
    const grad = g.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(0.5, 'rgba(255,255,255,1)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.beginPath(); g.moveTo(0, 32); g.quadraticCurveTo(32, 22, 64, 32); g.quadraticCurveTo(32, 42, 0, 32); g.fill();
  } else if (kind === FX.RING) {
    g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 5; g.beginPath(); g.arc(32, 32, 27, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 21, 0, Math.PI * 2); g.stroke();
  } else if (kind === FX.ARC) {
    // (the seventh review: "Story's orange slash arc") a wide crescent: thick and white-hot at its middle, thinning to
    // both tips, the outer edge hard and the inner soft
    for (let i = 0; i < 40; i++) {
      const t = i / 39, a0 = Math.PI * (1.05 + 0.9 * t), w = Math.sin(t * Math.PI);
      g.strokeStyle = `rgba(255,255,255,${(0.25 + 0.75 * w).toFixed(3)})`; g.lineWidth = 1 + 6 * w; g.lineCap = 'round';
      g.beginPath(); g.arc(32, 44, 27 - 3 * w, a0, a0 + Math.PI * 0.9 / 39 + 0.02); g.stroke();
    }
    const soft = g.createRadialGradient(32, 44, 10, 32, 44, 28);
    soft.addColorStop(0, 'rgba(255,255,255,0)'); soft.addColorStop(0.8, 'rgba(255,255,255,0.1)'); soft.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = soft; g.beginPath(); g.arc(32, 44, 28, Math.PI, Math.PI * 2); g.fill();
  } else if (kind === FX.GLOW) {
    const glow = g.createRadialGradient(32, 32, 0, 32, 32, 31);
    glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(0.5, 'rgba(255,255,255,0.55)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow; g.fillRect(0, 0, 64, 64);
  } else {
    const glow = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(0.25, 'rgba(255,255,255,0.45)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(32, 0); g.lineTo(35, 29); g.lineTo(64, 32); g.lineTo(35, 35); g.lineTo(32, 64); g.lineTo(29, 35); g.lineTo(0, 32); g.lineTo(29, 29); g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Smoke: soft grey puffs blended over the scene (not added, so they darken); per instance colour = (alpha, grey, seed). */
function smokeMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vC;
      void main() { vUv = uv; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vC;
      void main() {
        // three soft blobs placed by the seed: a billow, not a disc or a star
        vec2 p = (vUv - 0.5) * 2.0; float s = vC.z * 6.2831;
        float d = 0.0;
        for (int i = 0; i < 3; i++) {
          float a = s + float(i) * 2.094; vec2 c = vec2(cos(a), sin(a)) * 0.3;
          d = max(d, 1.0 - length(p - c) / (0.62 - 0.08 * float(i)));
        }
        float a = smoothstep(0.0, 0.55, d) * vC.x;
        if (a < 0.01) discard;
        float g = sqrt(vC.y) * (0.9 + 0.25 * (vUv.y - 0.3));
        gl_FragColor = vec4(vec3(g, g * 0.97, g * 0.92), a);
      }`,
  });
}

export class Sparks {
  readonly mesh: THREE.InstancedMesh;
  /** The flashes, one mesh a shape; add `group` to the scene. */
  readonly group = new THREE.Group();
  private readonly px = new Float32Array(MAX); private readonly py = new Float32Array(MAX); private readonly pz = new Float32Array(MAX);
  private readonly vx = new Float32Array(MAX); private readonly vy = new Float32Array(MAX); private readonly vz = new Float32Array(MAX);
  private readonly life = new Float32Array(MAX); private readonly age = new Float32Array(MAX);
  private readonly col: THREE.Color[] = Array.from({ length: MAX }, () => new THREE.Color());
  private next = 0;
  // flashes: where, what, how big, which way, how old
  private readonly fx: THREE.InstancedMesh[] = [];
  private readonly fKind = new Uint8Array(FMAX); private readonly fx0 = new Float32Array(FMAX); private readonly fy0 = new Float32Array(FMAX); private readonly fz0 = new Float32Array(FMAX);
  private readonly fSize = new Float32Array(FMAX); private readonly fAng = new Float32Array(FMAX); private readonly fLife = new Float32Array(FMAX); private readonly fAge = new Float32Array(FMAX).fill(1);
  private readonly fCol: THREE.Color[] = Array.from({ length: FMAX }, () => new THREE.Color());
  private fNext = 0;
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly q2 = new THREE.Quaternion(); private readonly v = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  private readonly z = new THREE.Vector3(0, 0, 1); private readonly flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  private readonly c = new THREE.Color();
  private seed = 1;
  // the trail: TN samples of the blade's base and tip, newest first
  readonly trail: THREE.Mesh;
  private readonly TN = 14;
  private readonly tBase: Float32Array; private readonly tTip: Float32Array; private readonly tAge: Float32Array;
  private tCount = 0;
  private readonly tPos: THREE.BufferAttribute; private readonly tCol: THREE.BufferAttribute;
  private readonly trailColor = new THREE.Color(1, 0.85, 0.6);

  constructor() {
    const g = new THREE.OctahedronGeometry(0.065, 0);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), MAX);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, new THREE.Color());
    const plane = new THREE.PlaneGeometry(1, 1);
    for (let kind = 0; kind < KINDS; kind++) {
      const mat: THREE.Material = kind === FX.SMOKE ? smokeMat() : new THREE.MeshBasicMaterial({ map: shapeTex(kind), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, side: THREE.DoubleSide });
      const im = new THREE.InstancedMesh(plane, mat, FMAX);
      im.frustumCulled = false; im.count = 0; im.renderOrder = 5; im.setColorAt(0, new THREE.Color());
      this.fx.push(im); this.group.add(im);
    }
    // the trail ribbon
    const tg = new THREE.BufferGeometry();
    this.tBase = new Float32Array(this.TN * 3); this.tTip = new Float32Array(this.TN * 3); this.tAge = new Float32Array(this.TN);
    this.tPos = new THREE.BufferAttribute(new Float32Array(this.TN * 2 * 3), 3); this.tPos.setUsage(THREE.DynamicDrawUsage);
    this.tCol = new THREE.BufferAttribute(new Float32Array(this.TN * 2 * 3), 3); this.tCol.setUsage(THREE.DynamicDrawUsage);
    tg.setAttribute('position', this.tPos); tg.setAttribute('color', this.tCol);
    const idx: number[] = [];
    for (let i = 0; i < this.TN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    tg.setIndex(idx);
    this.trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    this.trail.frustumCulled = false; this.trail.renderOrder = 4; this.trail.visible = false;
    this.group.add(this.trail);
  }

  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  /** A burst of `n` sparks at (x, y, z), flying out at up to `speed` m/s. */
  burst(x: number, y: number, z: number, color: THREE.ColorRepresentation, n: number, speed: number): void {
    this.c.set(color);
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (this.next + 1) % MAX;
      const a = this.rnd() * Math.PI * 2, up = this.rnd(), sp = speed * (0.35 + this.rnd() * 0.65);
      this.px[i] = x; this.py[i] = y; this.pz[i] = z;
      this.vx[i] = Math.cos(a) * sp * (1 - up * 0.5); this.vz[i] = Math.sin(a) * sp * (1 - up * 0.5); this.vy[i] = up * sp + 1.5;
      this.life[i] = 0.25 + this.rnd() * 0.35; this.age[i] = 0;
      this.col[i].copy(this.c).multiplyScalar(1.6 + this.rnd());
    }
  }

  /** A flash (FX) at (x, y, z), `size` m across, living `life` s; `angle`: a slash's tilt on screen (radians). */
  flash(kind: number, x: number, y: number, z: number, color: THREE.ColorRepresentation, size: number, life: number, angle = 0): void {
    const i = this.fNext; this.fNext = (this.fNext + 1) % FMAX;
    this.fKind[i] = kind; this.fx0[i] = x; this.fy0[i] = y; this.fz0[i] = z; this.fSize[i] = size; this.fLife[i] = life; this.fAge[i] = 0; this.fAng[i] = angle;
    this.fCol[i].set(color);
  }

  /** The blade's base and tip this frame, while it swings (`on`); off, the trail fades out. */
  blade(on: boolean, bx: number, by: number, bz: number, tx: number, ty: number, tz: number, color?: THREE.ColorRepresentation): void {
    if (color !== undefined) this.trailColor.set(color);
    for (let i = 0; i < this.TN; i++) this.tAge[i] += 1;
    if (!on) { if (this.tCount > 0 && this.tAge[0] > 3) this.tCount = Math.max(0, this.tCount - 2); return; }
    // newest first
    this.tBase.copyWithin(3, 0, (this.TN - 1) * 3); this.tTip.copyWithin(3, 0, (this.TN - 1) * 3); this.tAge.copyWithin(1, 0, this.TN - 1);
    this.tBase[0] = bx; this.tBase[1] = by; this.tBase[2] = bz; this.tTip[0] = tx; this.tTip[1] = ty; this.tTip[2] = tz; this.tAge[0] = 0;
    this.tCount = Math.min(this.TN, this.tCount + 1);
  }

  /** Ends the trail at once (a new swing starts its own). */
  cut(): void { this.tCount = 0; }

  update(dt: number, camera: THREE.Camera): void {
    let n = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.age[i] >= this.life[i]) continue;
      this.age[i] += dt;
      this.vy[i] -= 14 * dt;
      this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
      const f = 1 - this.age[i] / this.life[i];
      if (f <= 0) continue;
      this.m.compose(this.v.set(this.px[i], this.py[i], this.pz[i]), this.q.identity(), this.s.set(f, f * 2.2, f));
      this.mesh.setMatrixAt(n, this.m); this.mesh.setColorAt(n, this.col[i]); n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    // the flashes
    const cnt = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < FMAX; i++) {
      if (this.fAge[i] >= this.fLife[i]) continue;
      this.fAge[i] += dt;
      const t = Math.min(1, this.fAge[i] / this.fLife[i]), k = this.fKind[i], im = this.fx[k];
      let sx: number, sy: number, a: number;
      if (k === FX.SMOKE) {
        // a puff: swells, drifts up, thins; its colour slot carries (alpha, grey, 0) for the smoke shader
        this.fy0[i] += dt * 0.9; sx = sy = this.fSize[i] * (0.6 + 1.0 * (1 - (1 - t) * (1 - t) * (1 - t)));
        this.q.copy(camera.quaternion); this.q2.setFromAxisAngle(this.z, this.fAng[i] + t * 0.6); this.q.multiply(this.q2);
        this.m.compose(this.v.set(this.fx0[i], this.fy0[i], this.fz0[i]), this.q, this.s.set(sx, sy, 1));
        const j = cnt[k]++; im.setMatrixAt(j, this.m); this.c.setRGB((1 - t) * (t < 0.12 ? t / 0.12 : 1) * 0.75, this.fCol[i].r, this.fAng[i]); im.setColorAt(j, this.c);
        continue;
      }
      if (k === FX.ARC) { const e = 1 - (1 - t) * (1 - t) * (1 - t); sx = sy = this.fSize[i] * (0.7 + 0.45 * e); a = t < 0.15 ? 1 : 1 - (t - 0.15) / 0.85; }
      else if (k === FX.GLOW) { const up = t < 0.75 ? t / 0.75 : 1 - (t - 0.75) / 0.25; sx = sy = this.fSize[i] * (0.5 + 0.6 * up); a = up * (0.8 + 0.2 * Math.sin(this.fAge[i] * 40)); }
      else if (k === FX.SLASH) { sx = this.fSize[i] * (0.6 + 0.6 * Math.min(1, t * 4)); sy = this.fSize[i] * 0.16 * (1 - t); a = 1 - t * t; }
      else if (k === FX.RING) { sx = sy = this.fSize[i] * (0.3 + 1.2 * (1 - (1 - t) * (1 - t))); a = 1 - t; }
      else { const up = t < 0.3 ? t / 0.3 : 1 - (t - 0.3) / 0.7; sx = sy = this.fSize[i] * (0.4 + 0.8 * up); a = up; }
      if (k === FX.RING) this.q.copy(this.flat);
      else { this.q.copy(camera.quaternion); this.q2.setFromAxisAngle(this.z, this.fAng[i] + (k === FX.GLINT ? t * 1.5 : 0)); this.q.multiply(this.q2); }
      this.m.compose(this.v.set(this.fx0[i], this.fy0[i], this.fz0[i]), this.q, this.s.set(sx, sy, 1));
      const j = cnt[k]++;
      im.setMatrixAt(j, this.m); this.c.copy(this.fCol[i]).multiplyScalar(a * (k === FX.ARC ? 0.95 : k === FX.GLOW ? 2.2 : 1.4)); im.setColorAt(j, this.c);
    }
    for (let k = 0; k < KINDS; k++) { const im = this.fx[k]; im.count = cnt[k]; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    // the trail: from the newest sample (bright) to the oldest (gone)
    const tn = this.tCount;
    this.trail.visible = tn > 1;
    if (tn > 1) {
      const P = this.tPos.array as Float32Array, C = this.tCol.array as Float32Array, tc = this.trailColor;
      for (let i = 0; i < this.TN; i++) {
        const j = Math.min(i, tn - 1), f = i < tn ? Math.max(0, 1 - i / (tn - 1)) * Math.max(0, 1 - this.tAge[j] / 10) : 0;
        P[i * 6] = this.tBase[j * 3]; P[i * 6 + 1] = this.tBase[j * 3 + 1]; P[i * 6 + 2] = this.tBase[j * 3 + 2];
        P[i * 6 + 3] = this.tTip[j * 3]; P[i * 6 + 4] = this.tTip[j * 3 + 1]; P[i * 6 + 5] = this.tTip[j * 3 + 2];
        C[i * 6] = tc.r * f * 0.25; C[i * 6 + 1] = tc.g * f * 0.25; C[i * 6 + 2] = tc.b * f * 0.25;
        C[i * 6 + 3] = tc.r * f; C[i * 6 + 4] = tc.g * f; C[i * 6 + 5] = tc.b * f;
      }
      this.tPos.needsUpdate = true; this.tCol.needsUpdate = true;
    }
  }
}
