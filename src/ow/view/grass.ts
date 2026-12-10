// Grass round the player: a ring of tufts on a grid that wraps as the player walks (each slot shows the world cell of
// its own index nearest the player), so only the row or column of tufts the player walked past is placed again each
// frame. Tufts stand only on grass: none on sand, steep rock, paths or under the water. They sway in the wind.
//
// View code: reads the generated island, never the sim's state.
import * as THREE from 'three';
import { heightAt, townGround, type Island } from '../sim/island.ts';

const N = 96;            // slots per side
const CELL = 0.7;       // m between tufts
const HALF = N / 2;

/** A tuft: five thin blades leaning out from one root, darker at the root; each blade both ways round. */
function tuftGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  const tri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => {
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, bx, by, bz);
    for (let k = 0; k < 2; k++) col.push(0.5, 0.56, 0.45, 0.5, 0.56, 0.45, 1.12, 1.15, 0.98);
  };
  for (let k = 0; k < 5; k++) {
    const a = k * 2.4, w = 0.03, h = 0.2 + (k % 3) * 0.06, lean = 0.08 + (k % 2) * 0.04;   // ankle-high (the reviews: knee-high blades hid feet and fights)
    const c = Math.cos(a), s = Math.sin(a), ox = s * 0.05, oz = c * 0.05;
    tri(ox - c * w, 0, oz + s * w, ox + c * w, 0, oz - s * w, ox + s * lean, h, oz + c * lean);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // normals straight up: the blades take the light like the ground under them, never black from behind
  const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}

export class Grass {
  readonly mesh: THREE.InstancedMesh;
  private readonly cellX = new Int32Array(N * N).fill(1 << 30);
  private readonly cellZ = new Int32Array(N * N).fill(1 << 30);
  private readonly time = { value: 0 };
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly c = new THREE.Color();
  private island: Island | null = null;

  constructor() {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = this.time;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        vec3 wp = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float sway = sin(uTime * 1.7 + wp.x * 0.35 + wp.z * 0.21) * 0.5 + sin(uTime * 2.9 + wp.z * 0.5) * 0.25;
        transformed.x += sway * position.y * 0.18; transformed.z += sway * position.y * 0.1;
        // shrinks into the ground toward the ring's edge, so the ring never shows
        transformed *= 1.0 - smoothstep(20.0, 32.0, distance(wp.xz, cameraPosition.xz));`);
    };
    this.mesh = new THREE.InstancedMesh(tuftGeometry(), mat, N * N);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.count = N * N;
    this.m.makeScale(0, 0, 0);
    for (let i = 0; i < N * N; i++) { this.mesh.setMatrixAt(i, this.m); this.mesh.setColorAt(i, this.c.setRGB(0, 0, 0)); }
  }

  /** Once a frame: the player's position and the island under him (null at sea: the grass hides). */
  update(x: number, z: number, I: Island | null, t: number): void {
    this.time.value = t;
    if (I !== this.island) { this.island = I; this.cellX.fill(1 << 30); }
    this.mesh.visible = !!I && !I.placeholder;
    if (!this.mesh.visible) return;
    const pcx = Math.floor(x / CELL), pcz = Math.floor(z / CELL);
    let changed = false;
    for (let a = 0; a < N; a++) {
      // the world cell congruent to slot a (mod N) within [pc - HALF, pc + HALF)
      const cx = pcx - HALF + (((a - (pcx - HALF)) % N) + N) % N;
      for (let b = 0; b < N; b++) {
        const i = a * N + b;
        const cz = pcz - HALF + (((b - (pcz - HALF)) % N) + N) % N;
        if (this.cellX[i] === cx && this.cellZ[i] === cz) continue;
        this.cellX[i] = cx; this.cellZ[i] = cz; changed = true;
        this.place(i, cx, cz, I!);
      }
    }
    if (changed) { this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
  }

  private place(i: number, cx: number, cz: number, I: Island): void {
    // a stable jitter per world cell
    let h = Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const r1 = ((h >>> 0) & 1023) / 1023, r2 = ((h >>> 10) & 1023) / 1023, r3 = ((h >>> 20) & 1023) / 1023;
    const x = (cx + r1) * CELL, z = (cz + r2) * CELL;
    const y = heightAt(I, x, z);
    const slope = Math.abs(heightAt(I, x + 1, z) - y) + Math.abs(heightAt(I, x, z + 1) - y);
    let ok = y > 1.0 && slope < 0.9 && r3 > 0.12;
    if (ok && I.fort && Math.hypot(x - I.fort.x, z - I.fort.z) < I.fort.r + 2) ok = false;
    if (ok) for (const q of I.pois) if (Math.abs(q.x - x) < 7 && Math.abs(q.z - z) < 7) { ok = false; break; }
    if (ok && I.towns.length && townGround(I, x, z)) ok = false;
    const sc = ok ? 0.75 + r3 * 0.45 : 0;
    this.q.setFromAxisAngle(this.up, r1 * 6.283);
    this.m.compose(this.v.set(x, y - 0.03, z), this.q, this.s.setScalar(sc));
    this.mesh.setMatrixAt(i, this.m);
    this.c.set(I.look.grass).multiplyScalar(0.85 + r2 * 0.3);
    this.mesh.setColorAt(i, this.c);
  }
}
