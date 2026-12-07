// Sparks where a blow lands: a small burst of glowing chips that fly out, fall and fade. One instanced mesh, a fixed
// pool, no allocation per hit. The colour says what landed: warm for a strike, blue for a counter, red for an Execution.
//
// View code.
import * as THREE from 'three';

const MAX = 256;

export class Sparks {
  readonly mesh: THREE.InstancedMesh;
  private readonly px = new Float32Array(MAX); private readonly py = new Float32Array(MAX); private readonly pz = new Float32Array(MAX);
  private readonly vx = new Float32Array(MAX); private readonly vy = new Float32Array(MAX); private readonly vz = new Float32Array(MAX);
  private readonly life = new Float32Array(MAX); private readonly age = new Float32Array(MAX);
  private readonly col: THREE.Color[] = Array.from({ length: MAX }, () => new THREE.Color());
  private next = 0;
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly v = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  private seed = 1;

  constructor() {
    const g = new THREE.OctahedronGeometry(0.05, 0);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), MAX);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, new THREE.Color());
  }

  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  /** A burst of `n` sparks at (x, y, z), flying out at up to `speed` m/s. */
  burst(x: number, y: number, z: number, color: THREE.ColorRepresentation, n: number, speed: number): void {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (this.next + 1) % MAX;
      const a = this.rnd() * Math.PI * 2, up = this.rnd(), sp = speed * (0.35 + this.rnd() * 0.65);
      this.px[i] = x; this.py[i] = y; this.pz[i] = z;
      this.vx[i] = Math.cos(a) * sp * (1 - up * 0.5); this.vz[i] = Math.sin(a) * sp * (1 - up * 0.5); this.vy[i] = up * sp + 1.5;
      this.life[i] = 0.25 + this.rnd() * 0.35; this.age[i] = 0;
      this.col[i].copy(c).multiplyScalar(1.6 + this.rnd());
    }
  }

  update(dt: number): void {
    let n = 0;
    for (let i = 0; i < MAX; i++) {
      if (this.age[i] >= this.life[i]) continue;
      this.age[i] += dt;
      this.vy[i] -= 14 * dt;
      this.px[i] += this.vx[i] * dt; this.py[i] += this.vy[i] * dt; this.pz[i] += this.vz[i] * dt;
      const f = 1 - this.age[i] / this.life[i];
      if (f <= 0) continue;
      this.m.compose(this.v.set(this.px[i], this.py[i], this.pz[i]), this.q, this.s.set(f, f * 2.2, f));
      this.mesh.setMatrixAt(n, this.m); this.mesh.setColorAt(n, this.col[i]); n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
