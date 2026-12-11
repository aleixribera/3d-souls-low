// What the camera's boom may not pass through, besides the ground, the fort's walls and the ship: the island's props
// (tents round a camp's fire, towers, ruins, wrecks, totems, tree trunks and crowns, rocks), as simple upright shapes
// in a coarse grid. The camera sat inside tents and trees with the player hidden (the first fresh review, 2026-12-08).
// Bushes are not solid: they fade near the camera and the player (islands.ts). View code; built once per island.
import type { Island } from '../sim/island.ts';
import { heightAt } from '../sim/island.ts';

/** A shape: an upright ring (rIn..rOut) from y0 to y1 above the ground at its centre, standing (dx, dz) off the prop's
 *  origin in its own frame (turned with it). rIn 0 is a plain cylinder. */
type Shape = [number, number, number, number, number?, number?];
// the camp's tents, crates, barrels and rack one by one (tools/blender/ow_parts.py, three's axes): a ring round the fire
// pulled the boom into the player's head whenever he fought inside the camp (the sixth review: "the camera is inside the
// camp's props and the player is out of sight")
const TENT = (k: number): Shape => { const a = k / 3 * Math.PI * 2 + 0.4; return [0, 1.25, 0, 1.45, Math.sin(a) * 4.2, -Math.cos(a) * 4.2]; };
const SHAPES: Record<string, Shape[]> = {
  'poi-camp': [TENT(0), TENT(1), TENT(2), [0, 0.65, 0, 1.25, -3.1, 2.8], [0, 0.65, 0, 0.85, 3.75, -1.0], [0, 1.0, 0, 1.75, 0.6, -3.2]],
  'poi-tower': [[0, 2.1, 6.7, 9.8], [0, 1.6, 0, 6.7]],
  'poi-ruin': [[0, 3.4, 0, 5.2]],
  'poi-wreck': [[0, 4.6, 0, 3.4]],
  'poi-totem': [[0, 0.7, 0, 4.0]],
  'prop-palm': [[0, 0.45, 0, 7.5]],
  'prop-pine': [[0, 1.5, 0.8, 6.5]],
  'prop-broadleaf': [[0, 0.5, 0, 4.2], [0, 2.6, 4.2, 7.8]],
  'prop-rock': [[0, 1.3, 0, 1.2]],
};
const CELL = 12;

export class Solids {
  private readonly grid = new Map<number, number[]>();
  /** per solid: x, z, ground y, rIn, rOut, y0, y1 */
  private readonly s: number[] = [];
  constructor(I: Island) {
    // a town's houses, each as an upright cylinder about its footprint (walls and roof)
    const props = [...I.props];
    for (const b of I.blocks) props.push({ kind: '#house', x: b.x, z: b.z, yaw: b.yaw, s: 1, house: [0, Math.min(b.hw, b.hd) + 0.6, -1, b.h + 1.4 + b.hd * 0.35] } as never);
    for (const p of props as (typeof I.props[number] & { house?: Shape })[]) {
      const shapes: Shape[] | undefined = p.house ? [p.house] : SHAPES[p.kind];
      if (!shapes) continue;
      const c = Math.cos(p.yaw || 0), sn = Math.sin(p.yaw || 0);
      for (const [rIn, rOut, y0, y1, ox = 0, oz = 0] of shapes) {
        // the offset turned as the mesh is (rotation about +y by yaw) and scaled with it
        const x = p.x + (ox * c + oz * sn) * p.s, z = p.z + (-ox * sn + oz * c) * p.s, g = heightAt(I, x, z);
        const k = this.s.length / 7, R = rOut * p.s;
        this.s.push(x, z, g, rIn * p.s, R, y0 * p.s, y1 * p.s);
        for (let cx = Math.floor((x - R) / CELL); cx <= Math.floor((x + R) / CELL); cx++)
          for (let cz = Math.floor((z - R) / CELL); cz <= Math.floor((z + R) / CELL); cz++) {
            const key = cx * 73856093 ^ cz * 19349663;
            let l = this.grid.get(key); if (!l) this.grid.set(key, l = []);
            l.push(k);
          }
      }
    }
  }
  /** Whether (x, y, z) is inside a prop. */
  at(x: number, y: number, z: number): boolean {
    const l = this.grid.get(Math.floor(x / CELL) * 73856093 ^ Math.floor(z / CELL) * 19349663);
    if (!l) return false;
    const s = this.s;
    for (const k of l) {
      const o = k * 7, dx = x - s[o], dz = z - s[o + 1], d = Math.sqrt(dx * dx + dz * dz), h = y - s[o + 2];
      if (d < s[o + 4] && d >= s[o + 3] && h >= s[o + 5] && h <= s[o + 6]) return true;
    }
    return false;
  }
}
