// Floating origin for the open sea: positions far from (0, 0) lose float32 precision on the GPU (jittering hulls,
// swimming shadows). The world keeps true positions in doubles (JS numbers); the scene is drawn relative to an origin
// that jumps to the player whenever they sail far enough from it. Every scene object is shifted by the same amount in
// the same frame, so nothing on screen moves.
//
// Pure: it says when and by how much; the caller moves its scene (FloatingOrigin.rebase's listener).

export interface Vec2 { x: number; z: number }

export class FloatingOrigin {
  /** The world position (m) the scene's (0, 0) stands for. */
  readonly origin: Vec2 = { x: 0, z: 0 };
  private readonly listeners: Array<(dx: number, dz: number) => void> = [];

  /** `radius`: how far (m) the focus may stray from the origin before the scene is rebased onto it. */
  private readonly radius: number;
  constructor(radius = 2000) { this.radius = radius; }

  /** Called with the shift (m) every scene position must move by: new local = old local - shift. */
  onRebase(fn: (dx: number, dz: number) => void): void { this.listeners.push(fn); }

  toLocal(world: Vec2, out: Vec2 = { x: 0, z: 0 }): Vec2 { out.x = world.x - this.origin.x; out.z = world.z - this.origin.z; return out; }
  toWorld(local: Vec2, out: Vec2 = { x: 0, z: 0 }): Vec2 { out.x = local.x + this.origin.x; out.z = local.z + this.origin.z; return out; }

  /** Once a frame with the focus's world position: rebases if it strayed past the radius. Returns whether it did. */
  update(focus: Vec2): boolean {
    const dx = focus.x - this.origin.x, dz = focus.z - this.origin.z;
    if (dx * dx + dz * dz <= this.radius * this.radius) return false;
    // snapped to a coarse grid, so rebases land on round numbers and repeat exactly in replays
    const sx = Math.round(dx / 100) * 100, sz = Math.round(dz / 100) * 100;
    this.origin.x += sx; this.origin.z += sz;
    for (const fn of this.listeners) fn(sx, sz);
    return true;
  }
}
