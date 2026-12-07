// Many copies of one model (palms, rocks, crates, gulls, a fleet's hulls) drawn in one call: a THREE.InstancedMesh that
// grows as copies are added, removes by swapping the last copy into the hole (no gaps, no reshuffle), and keeps its
// bounding sphere current so three.js culls the whole batch when it is off screen.
//
// Handles are stable: `add` returns one, `remove(handle)` frees it, whatever order copies come and go in.
import * as THREE from 'three';

export class InstanceBatch {
  readonly mesh: THREE.InstancedMesh;
  private readonly handleAt: number[] = [];          // slot -> handle
  private readonly slotOf = new Map<number, number>(); // handle -> slot
  private nextHandle = 1;
  private dirtyBounds = false;
  private readonly tmp = new THREE.Matrix4();

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], capacity = 64) {
    this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, capacity));
    this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }

  get count(): number { return this.mesh.count; }

  add(matrix: THREE.Matrix4): number {
    if (this.mesh.count === this.mesh.instanceMatrix.count) this.grow();
    const slot = this.mesh.count++, handle = this.nextHandle++;
    this.mesh.setMatrixAt(slot, matrix);
    this.handleAt[slot] = handle; this.slotOf.set(handle, slot);
    this.touch();
    return handle;
  }

  set(handle: number, matrix: THREE.Matrix4): void {
    const slot = this.slotOf.get(handle);
    if (slot === undefined) return;
    this.mesh.setMatrixAt(slot, matrix);
    this.touch();
  }

  remove(handle: number): void {
    const slot = this.slotOf.get(handle);
    if (slot === undefined) return;
    const last = --this.mesh.count;
    if (slot !== last) {
      this.mesh.getMatrixAt(last, this.tmp); this.mesh.setMatrixAt(slot, this.tmp);
      const moved = this.handleAt[last];
      this.handleAt[slot] = moved; this.slotOf.set(moved, slot);
    }
    this.handleAt.length = last; this.slotOf.delete(handle);
    this.touch();
  }

  /** Once a frame, before drawing: uploads moved copies and refreshes the culling sphere. */
  commit(): void {
    if (!this.dirtyBounds) return;
    this.dirtyBounds = false;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.count) this.mesh.computeBoundingSphere(); else this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0);
  }

  /** The floating origin moved: every copy shifts by (-dx, -dz). */
  shift(dx: number, dz: number): void {
    const a = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < this.mesh.count; i++) { a[i * 16 + 12] -= dx; a[i * 16 + 14] -= dz; }
    this.touch();
  }

  dispose(): void { this.mesh.dispose(); }

  private touch(): void { this.dirtyBounds = true; }

  private grow(): void {
    const old = this.mesh, size = old.instanceMatrix.count * 2;
    const next = new THREE.InstancedBufferAttribute(new Float32Array(size * 16), 16);
    next.setUsage(THREE.DynamicDrawUsage);
    (next.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
    old.instanceMatrix = next;   // a new attribute: three.js uploads it fresh; the draw is sized by `count`
  }
}
