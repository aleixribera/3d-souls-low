// What the camera's boom may not pass through, besides the ground, the fort's walls and the ship: the island's props
// (tents round a camp's fire, towers, ruins, wrecks, totems, tree trunks and crowns, rocks), as simple upright shapes
// in a coarse grid. The camera sat inside tents and trees with the player hidden (the first fresh review, 2026-12-08).
// Bushes are not solid: they fade near the camera and the player (islands.ts). View code; built once per island.
import type { Island } from '../sim/island.ts';
import { heightAt } from '../sim/island.ts';

/** A shape: an upright ring (rIn..rOut) from y0 to y1 above the ground at its centre. rIn 0 is a plain cylinder. */
const SHAPES: Record<string, [number, number, number, number][]> = {
  'poi-camp': [[2.9, 5.5, 0, 2.3]],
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
    for (const p of props as (typeof I.props[number] & { house?: [number, number, number, number] })[]) {
      const shapes = p.house ? [p.house] : SHAPES[p.kind];
      if (!shapes) continue;
      const g = heightAt(I, p.x, p.z);
      for (const [rIn, rOut, y0, y1] of shapes) {
        const k = this.s.length / 7, R = rOut * p.s;
        this.s.push(p.x, p.z, g, rIn * p.s, R, y0 * p.s, y1 * p.s);
        for (let cx = Math.floor((p.x - R) / CELL); cx <= Math.floor((p.x + R) / CELL); cx++)
          for (let cz = Math.floor((p.z - R) / CELL); cz <= Math.floor((p.z + R) / CELL); cz++) {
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
