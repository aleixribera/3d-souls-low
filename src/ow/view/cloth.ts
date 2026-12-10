// Cloth on the figures: a coat's skirt, a cape, a robe, simulated (2026-12-10, after Two Minute Papers on NVIDIA's
// NeDO, "Neural Deformable Optimizer": keep the classic solver loop, and after every update step run the hand-written
// safety pass so the cloth never ends up inside the body. NeDO puts a small network in the update step; that needs
// WebGPU and is too dear for a crowd and a phone, so the step here is the plain position-based one.)
//
// Each piece of cloth is a band of particles between a top curve and a bottom curve round its bone (a part's `cloth`,
// parts.json). Its top row is pinned to the bone; the rest falls under gravity and the air, held by its lengths, and
// every iteration ends with the safety pass: out of the body's capsules (trunk, thighs, shins) and above the ground.
// The figures nearest the camera are simulated; the rest draw the band at rest on the bone, as the baked mesh was.
//
// View code: reads the poses, never the sim. Allocates nothing per frame.
import * as THREE from 'three';
import type { ClothSpec } from '../sim/data.ts';

/** Simulated at once (the nearest figures); the rest hang still. */
const SIMS = 24;
/** Bands of one kind drawn at once. */
const DRAWN = 160;
const ITER = 6;
const STEP = 1 / 60;
const GRAV = -9.8;
/** Capsules per body: trunk, two thighs, two shins. */
const CAPS = 5;

/** One kind of cloth: its rest band (bone frame), its lengths, and its mesh. */
interface Kind {
  spec: ClothSpec; bone: number; cols: number; rows: number; ring: boolean; n: number;
  rest: Float32Array;   // n * 3, bone frame
  /** constraints: pairs of particle indices and rest lengths (bone frame, scaled per figure) */
  ca: Uint16Array; cb: Uint16Array; cl: Float32Array; nc: number;
  mesh: THREE.Mesh; ink: THREE.Mesh; pos: Float32Array; nor: Float32Array; col: Float32Array; edge: Float32Array; drawn: number; perIdx: number;
}

/** A simulated band: which figure, its particles now and a step ago. */
interface Sim { owner: number; kind: number; used: number; x: Float32Array; p: Float32Array; scale: number }

export class Cloth {
  readonly kinds: Kind[] = [];
  private readonly sims: Sim[] = [];
  private readonly simOf = new Map<number, number>();   // figure id * 8 + kind → sim index
  private frame = 0;
  private acc = 0;
  private steps = 0;
  private time = 0;
  private readonly cap = new Float32Array(CAPS * 7);   // ax ay az bx by bz r
  private readonly v = new THREE.Vector3();

  constructor(scene: THREE.Scene, specs: ClothSpec[], boneIndex: Map<string, number>) {
    const steps = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 255, 255, 255, 255]), 3, 1);
    steps.minFilter = steps.magFilter = THREE.NearestFilter; steps.needsUpdate = true;
    const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps, side: THREE.DoubleSide });
    // the ink, as the figures' (an outline as wide on screen near and far): a sheet has no inside to turn out, so its copy
    // sits just behind it as the camera sees it, and its free edges (the hem, a cape's sides) reach past it
    const ink = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: `attribute vec3 edge;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vec3 n = normalize((modelMatrix * vec4(normal, 0.0)).xyz), toP = wp.xyz - cameraPosition;
          if (dot(n, toP) < 0.0) n = -n;
          float w = clamp(length(toP) * 0.0042, 0.014, 0.07);
          wp.xyz += (n * 0.7 + edge * 1.2) * w;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: 'void main() { gl_FragColor = vec4(0.045, 0.035, 0.03, 1.0); }',
    });
    let maxN = 0;
    for (const spec of specs) {
      const ring = spec.arc[1] - spec.arc[0] >= 360, cols = spec.cols, rows = spec.rows, n = cols * rows;
      maxN = Math.max(maxN, n);
      const rest = new Float32Array(n * 3);
      for (let r = 0; r < rows; r++) {
        const t = r / (rows - 1);
        const y = spec.top[0] + (spec.bottom[0] - spec.top[0]) * t, rx = spec.top[1] + (spec.bottom[1] - spec.top[1]) * t, rz = spec.top[2] + (spec.bottom[2] - spec.top[2]) * t;
        for (let c = 0; c < cols; c++) {
          const a = (spec.arc[0] + (spec.arc[1] - spec.arc[0]) * c / (ring ? cols : cols - 1)) * Math.PI / 180, i = (r * cols + c) * 3;
          rest[i] = Math.sin(a) * rx; rest[i + 1] = y; rest[i + 2] = spec.z + Math.cos(a) * rz;
        }
      }
      // lengths: along the rows (and round, on a ring), down the columns, the diagonals, and two rows down (bending)
      const A: number[] = [], B: number[] = [];
      const id = (r: number, c: number) => r * cols + (ring ? (c + cols) % cols : c);
      const cmax = ring ? cols : cols - 1;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        if (c < cmax) { A.push(id(r, c)); B.push(id(r, c + 1)); }
        if (r < rows - 1) { A.push(id(r, c)); B.push(id(r + 1, c)); }
        if (r < rows - 1 && c < cmax) { A.push(id(r, c)); B.push(id(r + 1, c + 1)); A.push(id(r, c + 1)); B.push(id(r + 1, c)); }
        if (r < rows - 2) { A.push(id(r, c)); B.push(id(r + 2, c)); }
        if (ring || c + 2 < cols) { A.push(id(r, c)); B.push(id(r, c + 2)); }
      }
      const nc = A.length, cl = new Float32Array(nc);
      for (let k = 0; k < nc; k++) { const a = A[k] * 3, b = B[k] * 3; cl[k] = Math.hypot(rest[a] - rest[b], rest[a + 1] - rest[b + 1], rest[a + 2] - rest[b + 2]); }
      // the mesh: DRAWN bands, each its grid of quads
      const quads = (rows - 1) * cmax, idx = new Uint32Array(DRAWN * quads * 6);
      let q = 0;
      for (let s = 0; s < DRAWN; s++) for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cmax; c++) {
        const o = s * n, a = o + id(r, c), b = o + id(r, c + 1), cc = o + id(r + 1, c), dd = o + id(r + 1, c + 1);
        idx[q++] = a; idx[q++] = cc; idx[q++] = b; idx[q++] = b; idx[q++] = cc; idx[q++] = dd;
      }
      const g = new THREE.BufferGeometry();
      const pos = new Float32Array(DRAWN * n * 3), nor = new Float32Array(DRAWN * n * 3), col = new Float32Array(DRAWN * n * 3), edge = new Float32Array(DRAWN * n * 3);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('edge', new THREE.BufferAttribute(edge, 3).setUsage(THREE.DynamicDrawUsage));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      g.setDrawRange(0, 0);
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      const inkMesh = new THREE.Mesh(g, ink);
      inkMesh.frustumCulled = false;
      scene.add(mesh, inkMesh);
      const bone = boneIndex.get(spec.bone);
      if (bone === undefined) throw new Error(`cloth: no bone ${spec.bone}`);
      this.kinds.push({ spec, bone, cols, rows, ring, n, rest, ca: Uint16Array.from(A), cb: Uint16Array.from(B), cl, nc, mesh, ink: inkMesh, pos, nor, col, edge, drawn: 0, perIdx: quads * 6 });
    }
    for (let i = 0; i < SIMS; i++) this.sims.push({ owner: -1, kind: -1, used: -1, x: new Float32Array(maxN * 3), p: new Float32Array(maxN * 3), scale: 1 });
  }

  /** The frame's clock: how many fixed steps the simulated bands take this frame (none while the world is held). */
  begin(dt: number): void {
    this.frame++;
    for (const k of this.kinds) k.drawn = 0;
    this.acc = Math.min(this.acc + dt, STEP * 3);
    this.steps = 0;
    while (this.acc >= STEP) { this.acc -= STEP; this.steps++; }
    this.time += dt;
  }

  /** A figure's cloth of kind `kind`: `world` its bones' world matrices, `sim` whether to simulate it (near the camera),
   *  `gy` the ground under it, the colour its band is drawn in. Call after the bones are posed. */
  draw(kind: number, id: number, world: THREE.Matrix4[], bones: { legL: number; shinL: number; legR: number; shinR: number; hips: number; chest: number },
    sim: boolean, gy: number, scale: number, r: number, g: number, b: number): void {
    const K = this.kinds[kind];
    if (K.drawn >= DRAWN) return;
    const slot = K.drawn++, n = K.n, base = slot * n * 3, P = K.pos, W = world[K.bone].elements, R = K.rest;
    const S = sim ? this.simFor(id, kind, scale) : null;
    if (!S) {
      for (let i = 0; i < n * 3; i += 3) {
        const x = R[i], y = R[i + 1], z = R[i + 2];
        P[base + i] = W[0] * x + W[4] * y + W[8] * z + W[12]; P[base + i + 1] = W[1] * x + W[5] * y + W[9] * z + W[13]; P[base + i + 2] = W[2] * x + W[6] * y + W[10] * z + W[14];
      }
    } else this.step(K, S, W, world, bones, gy, scale, P, base);
    this.normals(K, P, base);
    const C = K.col;
    for (let i = 0; i < n; i++) {
      // the hem a little darker than the yoke: the cloth's weight reads at a glance
      const t = Math.floor(i / K.cols) / (K.rows - 1), k = 1 - 0.16 * t;
      C[base + i * 3] = r * k; C[base + i * 3 + 1] = g * k; C[base + i * 3 + 2] = b * k;
    }
  }

  end(): void {
    for (const K of this.kinds) {
      const g = K.mesh.geometry;
      g.setDrawRange(0, K.drawn * K.perIdx);
      if (!K.drawn) continue;
      for (const name of ['position', 'normal', 'color', 'edge']) {
        const a = g.getAttribute(name) as THREE.BufferAttribute;
        a.clearUpdateRanges(); a.addUpdateRange(0, K.drawn * K.n * 3); a.needsUpdate = true;
      }
    }
  }

  /** The sim of figure `id`'s band, or a free one (or the one least lately used) set to rest; null if all are busy. */
  private simFor(id: number, kind: number, scale: number): Sim | null {
    const key = id * 8 + kind;
    const si = this.simOf.get(key);
    if (si !== undefined && this.sims[si].owner === key) { this.sims[si].used = this.frame; return this.sims[si]; }
    let best = -1;
    for (let i = 0; i < this.sims.length; i++) {
      const s = this.sims[i];
      if (s.used < this.frame - 1 && (best < 0 || s.used < this.sims[best].used)) best = i;
    }
    if (best < 0) return null;
    const s = this.sims[best];
    if (s.owner >= 0) this.simOf.delete(s.owner);
    s.owner = key; s.kind = kind; s.used = this.frame; s.scale = scale; s.x[0] = NaN;   // NaN: set to rest on the first step
    this.simOf.set(key, best);
    return s;
  }

  /** Drops figure `id`'s sims (a new figure in its slot starts at rest). */
  reset(id: number): void {
    for (let k = 0; k < this.kinds.length; k++) { const si = this.simOf.get(id * 8 + k); if (si !== undefined) { this.sims[si].x[0] = NaN; } }
  }

  private step(K: Kind, S: Sim, W: ArrayLike<number>, world: THREE.Matrix4[], bones: { legL: number; shinL: number; legR: number; shinR: number; hips: number; chest: number },
    gy: number, scale: number, P: Float32Array, base: number): void {
    const n = K.n, cols = K.cols, R = K.rest, X = S.x, Q = S.p, spec = K.spec;
    // a figure that jumped (a new slot, a teleport, the first frame): start the band at rest
    this.restAt(W, R, 0, this.v);
    if (Number.isNaN(X[0]) || Math.abs(X[0] - this.v.x) + Math.abs(X[1] - this.v.y) + Math.abs(X[2] - this.v.z) > 1.5 || S.scale !== scale) {
      for (let i = 0; i < n * 3; i += 3) { this.restAt(W, R, i, this.v); X[i] = Q[i] = this.v.x; X[i + 1] = Q[i + 1] = this.v.y; X[i + 2] = Q[i + 2] = this.v.z; }
      S.scale = scale;
    }
    // the body's capsules: the trunk from the hips to the top of the chest, the thighs, the shins
    const cap = this.cap, sc = scale;
    this.capsule(world, 0, bones.hips, -1, -0.62, spec.trunk * sc);
    this.capsule(world, 1, bones.legL, bones.shinL, 0, 0.11 * sc); this.capsule(world, 2, bones.legR, bones.shinR, 0, 0.11 * sc);
    this.capsule(world, 3, bones.shinL, -1, 0.42, 0.085 * sc); this.capsule(world, 4, bones.shinR, -1, 0.42, 0.085 * sc);
    // the air: a slow breeze that gusts, so cloth at rest still lives
    const wind = 0.6 + 0.4 * Math.sin(this.time * 0.7) * Math.sin(this.time * 1.9 + K.bone);
    const wx = 0.35 * wind, wz = 0.2 * wind;
    // a body tumbling head over heels (a roll, a vault) carries its cloth round with it rather than dragging it through
    const up = W[5] / (scale || 1);
    const damp = 0.985, h2 = STEP * STEP, keep = spec.keep + (up < 0.6 ? 0.5 * (0.6 - up) : 0), floor = gy + 0.03;
    for (let s = 0; s < this.steps; s++) {
      // inertia, gravity, the air
      for (let i = cols * 3; i < n * 3; i += 3) {
        const x = X[i], y = X[i + 1], z = X[i + 2];
        X[i] += (x - Q[i]) * damp + wx * h2 * 6; X[i + 1] += (y - Q[i + 1]) * damp + GRAV * h2; X[i + 2] += (z - Q[i + 2]) * damp + wz * h2 * 6;
        Q[i] = x; Q[i + 1] = y; Q[i + 2] = z;
      }
      for (let i = 0; i < cols * 3; i += 3) { this.restAt(W, R, i, this.v); Q[i] = X[i]; Q[i + 1] = X[i + 1]; Q[i + 2] = X[i + 2]; X[i] = this.v.x; X[i + 1] = this.v.y; X[i + 2] = this.v.z; }
      for (let it = 0; it < ITER; it++) {
        // the update step: every length back toward its rest (Gauss-Seidel; pinned particles do not move)
        for (let k = 0; k < K.nc; k++) {
          const a = K.ca[k] * 3, b = K.cb[k] * 3, pa = a < cols * 3, pb = b < cols * 3;
          if (pa && pb) continue;
          const dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, rl = K.cl[k] * sc;
          const f = (d - rl) / d * (pa || pb ? 1 : 0.5);
          if (!pa) { X[a] += dx * f; X[a + 1] += dy * f; X[a + 2] += dz * f; }
          if (!pb) { X[b] -= dx * f; X[b + 1] -= dy * f; X[b + 2] -= dz * f; }
        }
        // a light pull toward the rest shape: a coat keeps its cut, a cape its drape
        if (keep > 0 && it === ITER - 1) for (let i = cols * 3; i < n * 3; i += 3) {
          this.restAt(W, R, i, this.v); X[i] += (this.v.x - X[i]) * keep; X[i + 1] += (this.v.y - X[i + 1]) * keep; X[i + 2] += (this.v.z - X[i + 2]) * keep;
        }
        // the safety pass: out of every capsule, above the ground
        for (let i = cols * 3; i < n * 3; i += 3) {
          for (let c = 0; c < CAPS; c++) {
            const o = c * 7, ax = cap[o], ay = cap[o + 1], az = cap[o + 2], bx = cap[o + 3] - ax, by = cap[o + 4] - ay, bz = cap[o + 5] - az, rad = cap[o + 6];
            const px = X[i] - ax, py = X[i + 1] - ay, pz = X[i + 2] - az;
            const bb = bx * bx + by * by + bz * bz;
            let t = bb > 0 ? (px * bx + py * by + pz * bz) / bb : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
            const qx = px - bx * t, qy = py - by * t, qz = pz - bz * t, d2 = qx * qx + qy * qy + qz * qz;
            if (d2 < rad * rad) {
              const d = Math.sqrt(d2) || 1e-6, push = (rad - d) / d;
              X[i] += qx * push; X[i + 1] += qy * push; X[i + 2] += qz * push;
            }
          }
          if (X[i + 1] < floor) X[i + 1] = floor;
        }
      }
      // never longer than its column allows (a tether to the pinned row): no stretch on a fast turn
      for (let r = 1; r < K.rows; r++) for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 3, t = c * 3;
        const dx = X[i] - X[t], dy = X[i + 1] - X[t + 1], dz = X[i + 2] - X[t + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const max = Math.hypot(R[i] - R[t], R[i + 1] - R[t + 1], R[i + 2] - R[t + 2]) * sc * 1.08;
        if (d > max) { const f = max / d; X[i] = X[t] + dx * f; X[i + 1] = X[t + 1] + dy * f; X[i + 2] = X[t + 2] + dz * f; }
      }
    }
    if (!this.steps) for (let i = 0; i < cols * 3; i += 3) { this.restAt(W, R, i, this.v); X[i] = this.v.x; X[i + 1] = this.v.y; X[i + 2] = this.v.z; }
    for (let i = 0; i < n * 3; i++) P[base + i] = Number.isFinite(X[i]) ? X[i] : 0;
    if (!Number.isFinite(X[3 * cols + 1])) X[0] = NaN;   // blew up: back to rest next frame
  }

  /** Rest particle `i` (bone frame) in the world, by the bone's matrix `W`. */
  private restAt(W: ArrayLike<number>, R: Float32Array, i: number, out: THREE.Vector3): THREE.Vector3 {
    const x = R[i], y = R[i + 1], z = R[i + 2];
    return out.set(W[0] * x + W[4] * y + W[8] * z + W[12], W[1] * x + W[5] * y + W[9] * z + W[13], W[2] * x + W[6] * y + W[10] * z + W[14]);
  }

  /** Capsule `k`: from bone `a`'s joint to bone `b`'s, or (b < 0) `len` down bone `a`'s own -Y (negative: up it). */
  private capsule(world: THREE.Matrix4[], k: number, a: number, b: number, len: number, rad: number): void {
    const A = world[a].elements, o = k * 7, cap = this.cap;
    cap[o] = A[12]; cap[o + 1] = A[13]; cap[o + 2] = A[14];
    if (b >= 0) { const B = world[b].elements; cap[o + 3] = B[12]; cap[o + 4] = B[13]; cap[o + 5] = B[14]; }
    else { cap[o + 3] = A[12] - A[4] * len; cap[o + 4] = A[13] - A[5] * len; cap[o + 5] = A[14] - A[6] * len; }
    cap[o + 6] = rad;
  }

  /** Each particle's normal from its neighbours across and down the band. */
  private normals(K: Kind, P: Float32Array, base: number): void {
    const cols = K.cols, rows = K.rows, N = K.nor;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = base + (r * cols + c) * 3;
      const cl = K.ring ? (c - 1 + cols) % cols : Math.max(0, c - 1), cr = K.ring ? (c + 1) % cols : Math.min(cols - 1, c + 1);
      const ru = Math.max(0, r - 1), rd = Math.min(rows - 1, r + 1);
      const L = base + (r * cols + cl) * 3, Rr = base + (r * cols + cr) * 3, U = base + (ru * cols + c) * 3, D = base + (rd * cols + c) * 3;
      const ux = P[Rr] - P[L], uy = P[Rr + 1] - P[L + 1], uz = P[Rr + 2] - P[L + 2];
      const vx = P[D] - P[U], vy = P[D + 1] - P[U + 1], vz = P[D + 2] - P[U + 2];
      // down × across: out of the body, the faces' own winding
      let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux;
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
      N[i] = nx; N[i + 1] = ny; N[i + 2] = nz;
      // a free edge's outward direction along the cloth (the pinned top row is not one: the body inks it)
      let ex = 0, ey = 0, ez = 0;
      if (r === rows - 1) { ex += P[i] - P[U]; ey += P[i + 1] - P[U + 1]; ez += P[i + 2] - P[U + 2]; }
      if (!K.ring && r > 0 && c === 0) { ex += P[i] - P[Rr]; ey += P[i + 1] - P[Rr + 1]; ez += P[i + 2] - P[Rr + 2]; }
      if (!K.ring && r > 0 && c === cols - 1) { ex += P[i] - P[L]; ey += P[i + 1] - P[L + 1]; ez += P[i + 2] - P[L + 2]; }
      const el = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (el > 1e-6) { ex /= el; ey /= el; ez /= el; }
      const E = K.edge; E[i] = ex; E[i + 1] = ey; E[i + 2] = ez;
    }
  }
}
