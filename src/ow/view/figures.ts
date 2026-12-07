// Every humanoid on screen (foes, the captain, the player) drawn from the one shared skeleton: each part's pieces hang
// on its bones, and every piece mesh is one InstancedMesh, so 300 foes cost a draw call per piece mesh, not per foe.
// A pose is computed per figure per frame from what the sim says it is doing (its state, how far through it, its
// speed); nothing is stored per foe but its resolved piece list, rebuilt when the sim builds the foe.
//
// View code: reads the sim, never writes it. Allocates nothing per frame.
import * as THREE from 'three';
import type { OwData, Slot } from '../sim/data.ts';
import type { FoeBuild } from '../sim/foes.ts';

/** What a figure is doing, as the pose reads it. */
export const ACT = { IDLE: 0, RUN: 1, WINDUP: 2, STRIKE: 3, RECOVER: 4, STAGGER: 5, STUN: 6, DOWN: 7, DEAD: 8, COUNTER: 9, DODGE: 10, VAULT: 11, EXECUTE: 12, BLAST: 13, HURT: 14, SAIL: 15, WHIFF: 16 } as const;
/** A weapon's swing. */
export const SWING = { SIDE: 0, OVER: 1, THRUST: 2, THROW: 3 } as const;

export interface Look { pieces: Int32Array; bones: Int32Array; colors: Float32Array; scale: THREE.Vector3; swing: number }

const SWING_OF: Record<string, number> = { blade: SWING.SIDE, heavy: SWING.OVER, reach: SWING.THRUST, thrown: SWING.THROW };

const WHITE_HOT = new THREE.Color(2.2, 2.0, 1.8);

export class Figures {
  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly meshIndex = new Map<string, number>();
  private readonly counts: Int32Array;
  private readonly boneParent: Int32Array;
  private readonly boneAt: Float32Array;
  private readonly boneIndex = new Map<string, number>();
  private readonly nb: number;
  private readonly rot: Float32Array;
  private readonly world: THREE.Matrix4[];
  private readonly root = new THREE.Matrix4();
  private readonly m = new THREE.Matrix4();
  private readonly e = new THREE.Euler();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly c = new THREE.Color();
  readonly d: OwData;

  constructor(scene: THREE.Scene, geoms: Map<string, THREE.BufferGeometry>, d: OwData, capacity = 400) {
    this.d = d;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const names = new Set<string>();
    for (const p of d.parts.values()) for (const [mesh] of p.pieces) names.add(mesh);
    for (const name of [...names].sort()) {
      const g = geoms.get(name);
      if (!g) throw new Error(`open world: part mesh ${name} is not in assets/ow/parts.bin (run tools/blender/ow_parts.py and tools/ow-pack.cjs)`);
      const per = [...d.parts.values()].reduce((n, p) => Math.max(n, p.pieces.filter(x => x[0] === name).length), 1);
      const im = new THREE.InstancedMesh(g, mat, capacity * per);
      im.castShadow = true; im.receiveShadow = true;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.setColorAt(0, new THREE.Color(1, 1, 1));
      im.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      im.count = 0; im.frustumCulled = false;
      this.meshIndex.set(name, this.meshes.length); this.meshes.push(im); scene.add(im);
    }
    this.counts = new Int32Array(this.meshes.length);
    const B = d.skeleton.bones;
    this.nb = B.length;
    this.boneParent = new Int32Array(B.length); this.boneAt = new Float32Array(B.length * 3);
    B.forEach((b, i) => { this.boneIndex.set(b.id, i); });
    B.forEach((b, i) => { this.boneParent[i] = b.parent ? this.boneIndex.get(b.parent)! : -1; this.boneAt.set(b.at, i * 3); });
    this.rot = new Float32Array(B.length * 3);
    this.world = B.map(() => new THREE.Matrix4());
  }

  /** A figure's look: its parts' pieces on their bones, coloured (skin, the region's tint, armour and weapons as made). */
  look(b: FoeBuild, extraTint = 1): Look {
    const pieces: number[] = [], bones: number[] = [], colors: number[] = [];
    const scale = new THREE.Vector3(1, 1, 1);
    for (const s of ['body', 'outfit', 'armour', 'weapon'] as Slot[]) {
      const P = this.d.parts.get(b.parts[s])!;
      if (P.scale) scale.set(P.scale[0], P.scale[1], P.scale[2]);
      const col = s === 'body' ? b.skin : s === 'outfit' ? b.tint : 0xffffff;
      this.c.setHex(col);
      if (s === 'outfit') this.c.multiplyScalar(extraTint);
      for (const [mesh, bone] of P.pieces) { pieces.push(this.meshIndex.get(mesh)!); bones.push(this.boneIndex.get(bone)!); colors.push(this.c.r, this.c.g, this.c.b); }
    }
    scale.multiplyScalar(b.scale);
    return { pieces: Int32Array.from(pieces), bones: Int32Array.from(bones), colors: Float32Array.from(colors), scale, swing: SWING_OF[b.moveset] ?? SWING.SIDE };
  }

  begin(): void { this.counts.fill(0); }

  /** Poses and draws one figure. `p`: 0..1 through the action (or seconds, for the timed ones); `run`: the run cycle's
   *  phase (radians); `speed`: m/s; `alt`: which swing of a combo (alternates sides). */
  /** `flash`: 0..1, a hit's white flash over the whole figure. */
  draw(L: Look, x: number, y: number, z: number, yaw: number, act: number, p: number, run: number, speed: number, alt: number, flash = 0): void {
    const R = this.rot;
    R.fill(0);
    let lift = 0, pitch = 0, roll = 0;
    // the run cycle under everything that moves the feet
    const stride = Math.min(1, speed / 6), sw = Math.sin(run) * 0.75 * stride;
    const legs = () => {
      this.set('legL', sw, 0, 0); this.set('legR', -sw, 0, 0);
      this.set('shinL', Math.max(0, -Math.cos(run)) * 1.1 * stride, 0, 0); this.set('shinR', Math.max(0, Math.cos(run)) * 1.1 * stride, 0, 0);
      lift = Math.abs(Math.cos(run)) * 0.06 * stride;
    };
    const armsIdle = () => {
      this.set('armL', -sw * 0.8, 0, 0.12); this.set('armR', sw * 0.8 - 0.25, 0, -0.12);
      this.set('foreL', -0.3 - stride * 0.4, 0, 0); this.set('foreR', -0.5 - stride * 0.4, 0, 0);
    };
    const swing = (k: number, from: boolean) => {
      // k: -1 raised (wind-up), 0..1 the blow sweeping through
      const side = alt & 1 ? -1 : 1;
      switch (L.swing) {
        case SWING.OVER: {
          const a = from ? -2.9 * k : -2.9 + 2.5 * k;
          this.set('armR', a, 0, -0.15); this.set('armL', a * 0.9, 0, 0.15); this.set('foreR', -0.3, 0, 0); this.set('foreL', -0.3, 0, 0);
          this.set('spine', from ? 0.25 * k : 0.25 - 0.6 * k, 0, 0);
          break;
        }
        case SWING.THRUST: {
          const a = from ? 0.5 * k : 0.5 - 2.1 * k;
          this.set('armR', a, 0, -0.1); this.set('foreR', from ? -1.6 * k : -1.6 + 1.6 * k, 0, 0); this.set('armL', -0.9, 0, 0.2); this.set('foreL', -1.2, 0, 0);
          this.set('spine', 0, from ? 0.5 * k : 0.5 - 0.9 * k, 0);
          break;
        }
        case SWING.THROW: {
          const a = from ? -2.6 * k : -2.6 + 2.2 * k;
          this.set('armR', a, 0, -0.2); this.set('foreR', from ? -0.9 * k : -0.9 + 0.9 * k, 0, 0); this.set('armL', -1.2, 0, 0.3);
          this.set('spine', from ? 0.2 * k : 0.2 - 0.5 * k, from ? 0.4 * k : 0.4 - 0.8 * k, 0);
          break;
        }
        default: {
          const s = side, a = from ? k : 1 - k;   // a: 1 wound up, 0 through
          this.set('armR', -1.2 - 0.6 * a, 0, -1.4 * a * s - 0.2);
          this.set('foreR', -0.4 * a, 0, 0);
          this.set('spine', 0, s * (0.9 * a - 0.6 * (1 - a)), 0); this.set('chest', 0, s * (0.3 * a - 0.3 * (1 - a)), 0);
          this.set('armL', -0.6, 0, 0.3); this.set('foreL', -0.9, 0, 0);
        }
      }
    };
    switch (act) {
      case ACT.RUN: case ACT.IDLE: legs(); armsIdle(); this.set('spine', 0.08 * stride, 0, 0); this.set('chest', 0, Math.sin(run) * 0.15 * stride, 0); break;
      case ACT.WINDUP: legs(); swing(Math.min(1, p), true); break;
      case ACT.STRIKE: case ACT.COUNTER: case ACT.WHIFF: legs(); swing(Math.min(1, p), false); this.set('legL', -0.5, 0, 0); this.set('legR', 0.4, 0, 0); break;
      case ACT.RECOVER: legs(); swing(1 - Math.min(1, p) * 0.0, false); this.set('armR', -0.6 * (1 - p), 0, -0.2); break;
      case ACT.STAGGER: case ACT.HURT: armsIdle(); pitch = -0.35 * Math.sin(Math.min(1, p) * Math.PI); this.set('head', -0.4, 0, 0); this.set('legL', -0.3, 0, 0); this.set('shinL', 0.4, 0, 0); break;
      case ACT.STUN: {
        const w = Math.sin(p * 5);
        armsIdle(); roll = w * 0.12; this.set('head', 0.5, w * 0.3, 0); this.set('armL', 0.2, 0, 0.2); this.set('armR', 0.2, 0, -0.2); this.set('legL', -0.2, 0, 0); this.set('shinL', 0.5, 0, 0); this.set('shinR', 0.5, 0, 0);
        lift = -0.12; break;
      }
      case ACT.DOWN: case ACT.DEAD: {
        const f = Math.min(1, p / 0.4);
        pitch = -1.45 * f; lift = -0.85 * f - (act === ACT.DEAD ? Math.max(0, p - 3) * 0.25 : 0);
        this.set('armL', -2.6 * f, 0, 0.6 * f); this.set('armR', -2.6 * f, 0, -0.6 * f); this.set('legL', 0.2 * f, 0, 0); this.set('shinR', 0.6 * f, 0, 0);
        break;
      }
      case ACT.DODGE: { const f = Math.min(1, p); pitch = f * Math.PI * 2; lift = -0.5 * Math.sin(f * Math.PI); this.set('legL', -1.6, 0, 0); this.set('legR', -1.6, 0, 0); this.set('shinL', 2.2, 0, 0); this.set('shinR', 2.2, 0, 0); this.set('armL', -1, 0, 0); this.set('armR', -1, 0, 0); break; }
      case ACT.VAULT: { const f = Math.min(1, p); pitch = f * Math.PI * 2; lift = 1.7 * Math.sin(f * Math.PI); this.set('legL', -1.2, 0, 0); this.set('legR', -1.2, 0, 0); this.set('shinL', 1.8, 0, 0); this.set('shinR', 1.8, 0, 0); this.set('armL', -2.6, 0, 0.3); this.set('armR', -2.6, 0, -0.3); break; }
      case ACT.EXECUTE: { const f = Math.min(1, p); const k = f < 0.55 ? f / 0.55 : 1 - (f - 0.55) / 0.45 * 1.4; this.set('armR', -2.9 * k + (f >= 0.55 ? -0.3 : 0), 0, -0.1); this.set('armL', -2.9 * k, 0, 0.1); this.set('spine', 0.4 * Math.sin(f * Math.PI) - 0.3 * (f > 0.55 ? 1 : 0), 0, 0); lift = 0.5 * Math.sin(Math.min(1, f / 0.55) * Math.PI) * (f < 0.55 ? 1 : 0); this.set('legL', -0.6, 0, 0); this.set('shinL', 0.8, 0, 0); break; }
      case ACT.BLAST: { const f = Math.min(1, p); this.set('armL', -1.5, 0, 1.4 * f); this.set('armR', -1.5, 0, -1.4 * f); this.set('spine', -0.3 * f, 0, 0); this.set('legL', -0.4, 0, 0.3); this.set('legR', 0.1, 0, -0.3); lift = -0.15 * f; break; }
      case ACT.SAIL: armsIdle(); this.set('armR', -1.4, 0, -0.2); this.set('armL', -1.4, 0, 0.2); break;
    }
    // the bones' world matrices, root first
    const S = L.scale;
    this.e.set(pitch, yaw, roll, 'YXZ'); this.q.setFromEuler(this.e);
    this.v.set(x, y + lift * S.y, z);
    this.root.compose(this.v, this.q, S);
    const A = this.boneAt;
    for (let i = 0; i < this.nb; i++) {
      this.e.set(R[i * 3], R[i * 3 + 1], R[i * 3 + 2], 'YXZ'); this.q.setFromEuler(this.e);
      this.v.set(A[i * 3], A[i * 3 + 1], A[i * 3 + 2]);
      this.m.compose(this.v, this.q, this.one);
      const par = this.boneParent[i];
      this.world[i].multiplyMatrices(par < 0 ? this.root : this.world[par], this.m);
    }
    for (let k = 0; k < L.pieces.length; k++) {
      const mi = L.pieces[k], im = this.meshes[mi], n = this.counts[mi]++;
      if (n >= im.instanceMatrix.count) { this.counts[mi]--; continue; }
      im.setMatrixAt(n, this.world[L.bones[k]]);
      this.c.setRGB(L.colors[k * 3], L.colors[k * 3 + 1], L.colors[k * 3 + 2]);
      if (flash > 0) this.c.lerp(WHITE_HOT, flash);
      im.setColorAt(n, this.c);
    }
  }

  end(): void {
    for (let i = 0; i < this.meshes.length; i++) {
      const im = this.meshes[i];
      im.count = this.counts[i];
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  }

  /** Where a bone is right now on the last figure drawn (for the sign over a head). */
  boneWorld(id: string, out: THREE.Vector3): THREE.Vector3 { return out.setFromMatrixPosition(this.world[this.boneIndex.get(id)!]); }

  private set(bone: string, x: number, y: number, z: number): void {
    const i = this.boneIndex.get(bone)!;
    this.rot[i * 3] = x; this.rot[i * 3 + 1] = y; this.rot[i * 3 + 2] = z;
  }
}
