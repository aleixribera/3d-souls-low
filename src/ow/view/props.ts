// The islands' plants and rocks and the pier, built here as faceted low-poly meshes with vertex colours (the cel ramp
// shades them in bands): curved palms with drooping fronds and coconuts, tiered pines, lumpy rocks with moss on top,
// bushes and flower clumps. Each is the same size and origin (on the ground) as the baked prop it replaces.
//
// View code: geometry only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type RGB = [number, number, number];
const hex = (h: number): RGB => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

/** A part: its geometry flattened to separate faces, painted one colour, with a per-face shade jitter. */
function paint(g: THREE.BufferGeometry, rgb: RGB, jitter = 0.08, seed = 1): THREE.BufferGeometry {
  const f = g.index ? g.toNonIndexed() : g;
  f.deleteAttribute('uv');
  f.computeVertexNormals();
  const n = f.attributes.position.count, col = new Float32Array(n * 3);
  for (let t = 0; t < n; t += 3) {
    const r = Math.sin((t + seed * 97) * 12.9898) * 43758.5453, k = 1 - jitter + (r - Math.floor(r)) * jitter * 2;
    for (let v = t; v < t + 3 && v < n; v++) { col[v * 3] = rgb[0] * k; col[v * 3 + 1] = rgb[1] * k; col[v * 3 + 2] = rgb[2] * k; }
  }
  f.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return f;
}

/** Bends every vertex of `g` by a small seeded noise, so rocks and bushes are lumpy, never perfect spheres. */
function lumpy(g: THREE.BufferGeometry, amt: number, seed: number): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const r = Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 - seed) * Math.sin(v.z * 3.7 + seed * 0.5);
    v.multiplyScalar(1 + r * amt); p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

const merge = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts)!; g.computeBoundingSphere(); return g; };

/** A palm about 7 m tall: a trunk curving away from the wind in ringed segments, eight drooping fronds, coconuts. */
export function palm(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bark = hex(0x8a6440), bark2 = hex(0x6e4e32), leaf = hex(0x3f9a3a), leaf2 = hex(0x2f7d33), nut = hex(0x5a3f22);
  // the trunk: one tube of ringed segments (alternating bark), leaning further as it climbs
  const SEG = 6, SIDES = 6, H = 1.12;
  const axis = (k: number) => new THREE.Vector3(0.06 * k + 0.06 * k * k * 0.5, k * H, 0);
  for (let i = 0; i < SEG; i++) {
    const a = axis(i), b = axis(i + 1), r0 = 0.25 - i * 0.022, r1 = 0.23 - (i + 1) * 0.022, pos: number[] = [];
    for (let k = 0; k < SIDES; k++) {
      const t0 = k / SIDES * Math.PI * 2, t1 = (k + 1) / SIDES * Math.PI * 2;
      const p = (c: THREE.Vector3, r: number, t: number) => [c.x + Math.cos(t) * r, c.y, c.z + Math.sin(t) * r];
      pos.push(...p(a, r0, t0), ...p(b, r1, t0), ...p(a, r0, t1), ...p(a, r0, t1), ...p(b, r1, t0), ...p(b, r1, t1));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    parts.push(paint(g, i % 2 ? bark : bark2, 0.05, i));
  }
  const top = axis(SEG);
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2 + (k % 2) * 0.25, len = 2.6 + (k % 3) * 0.35;
    // a frond: a strip that arches out and droops, wide in the middle, creased down its spine
    const pos: number[] = [], N = 3;
    const ptAt = (s: number, side: number): [number, number, number] => {
      const w = Math.sin(Math.min(1, s * 1.15) * Math.PI) * 0.5 * side, x = s * len, y = Math.sin(s * 2.2) * 0.7 - s * s * 1.6 + (side === 0 ? 0.1 : 0);
      return [x, y, w];
    };
    for (let s = 0; s < N; s++) {
      const s0 = s / N, s1 = (s + 1) / N, a0 = ptAt(s0, -1), b0 = ptAt(s0, 1), a1 = ptAt(s1, -1), b1 = ptAt(s1, 1), m0 = ptAt(s0, 0), m1 = ptAt(s1, 0);
      pos.push(...a0, ...m0, ...a1, ...m0, ...m1, ...a1, ...m0, ...b0, ...m1, ...b0, ...b1, ...m1);
    }
    // both faces, so the frond is never see-through from below
    const back: number[] = [];
    for (let t = 0; t < pos.length; t += 9) back.push(pos[t], pos[t + 1], pos[t + 2], pos[t + 6], pos[t + 7], pos[t + 8], pos[t + 3], pos[t + 4], pos[t + 5]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos.concat(back), 3));
    g.rotateY(a); g.translate(top.x, top.y, top.z);
    parts.push(paint(g, k % 2 ? leaf : leaf2, 0.07, k + 10));
  }
  for (let k = 0; k < 2; k++) {
    const b = new THREE.OctahedronGeometry(0.18, 0); const a = k * 2.6;
    b.translate(top.x + Math.sin(a) * 0.22, top.y - 0.22, top.z + Math.cos(a) * 0.22);
    parts.push(paint(b, nut, 0.1, k + 30));
  }
  return merge(parts);
}

/** A pine about 6 m tall: a short trunk and four tiers of needles, each a lumpy cone, darker at the bottom. */
export function pine(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [paint(new THREE.CylinderGeometry(0.16, 0.22, 1.6, 5, 1, true).translate(0, 0.8, 0), hex(0x5a3e2a), 0.05)];
  const tiers: [number, number, number][] = [[1.75, 2.0, 1.2], [1.4, 1.8, 2.3], [1.05, 1.6, 3.3], [0.65, 1.4, 4.25]];
  tiers.forEach(([r, h, y], i) => {
    const c = lumpy(new THREE.ConeGeometry(r, h, 7, 1), 0.08, i * 3.3);
    c.rotateY(i * 0.4); c.translate(0, y + h / 2, 0);
    const g = 0x2f6b3f + i * 0x050805;
    parts.push(paint(c, hex(g), 0.07, i));
  });
  return merge(parts);
}

/** A boulder (about 2.8 by 1.6 m) with a smaller one beside it, mossy on top. */
export function rock(): THREE.BufferGeometry {
  const make = (r: number, sx: number, sy: number, sz: number, x: number, z: number, seed: number) => {
    const g = lumpy(new THREE.IcosahedronGeometry(r, 1), 0.18, seed);
    g.scale(sx, sy, sz); g.translate(x, r * sy * 0.45, z);
    const f = paint(g, hex(0x8c877c), 0.1, seed);
    // moss on the faces that look up
    const nor = f.attributes.normal, col = f.attributes.color as THREE.BufferAttribute, moss = hex(0x6f8a4a);
    for (let t = 0; t < nor.count; t += 3) if (nor.getY(t) > 0.72) for (let v = t; v < t + 3; v++) col.setXYZ(v, moss[0], moss[1], moss[2]);
    return f;
  };
  return merge([make(1.0, 1.4, 0.8, 1.1, 0, 0, 1.7), make(0.6, 1.0, 0.9, 0.9, 1.0, 0.35, 4.1)]);
}

/** A round bush about 1.3 m across, three lumps of leaves (pale: the instance colour gives its green). */
export function bush(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const at: [number, number, number, number][] = [[0, 0.45, 0, 0.62], [0.45, 0.35, 0.15, 0.45], [-0.3, 0.32, 0.35, 0.42]];
  at.forEach(([x, y, z, r], i) => parts.push(paint(lumpy(new THREE.DodecahedronGeometry(r, 0), 0.1, i * 2.3).translate(x, y, z), i ? [1, 1, 1] : [0.86, 0.9, 0.84], 0.1, i)));
  return merge(parts);
}

/** A clump of flowers: a few stems with bright heads (white, its tint comes from the instance colour). */
export function flowers(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 4; k++) {
    const a = k * 2.4, r = 0.18 + (k % 2) * 0.14, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.32 + (k % 3) * 0.08;
    parts.push(paint(new THREE.CylinderGeometry(0.015, 0.02, h, 3, 1, true).translate(x, h / 2, z), hex(0x5f8a3f), 0.05, k));
    parts.push(paint(new THREE.OctahedronGeometry(0.08, 0).translate(x, h + 0.02, z), [1, 1, 1], 0.06, k + 9));
  }
  return merge(parts);
}

/**
 * A pier from the shore out to where the ship moors: planks across two stringers on posts driven into the seabed,
 * a rope rail on posts along both sides, and a mooring post with a coil of rope at the end. Built along +z from the
 * origin, `len` m long; the caller places and turns it.
 */
export function pier(len: number, seed: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const wood = [hex(0x8b6a45), hex(0x7a5a3a), hex(0x96744b)], dark = hex(0x4e3825), rope = hex(0xc9b48a);
  const W = 3.2, PL = 0.32, GAP = 0.05;
  let k = 0;
  for (let z = 0; z < len; z += PL + GAP, k++) {
    const r = Math.sin((k + seed) * 78.233) * 43758.5453, j = r - Math.floor(r);
    const b = new THREE.BoxGeometry(W + (j - 0.5) * 0.25, 0.12, PL);
    b.rotateZ((j - 0.5) * 0.03); b.translate((j - 0.5) * 0.1, 0.06, z + PL / 2);
    parts.push(paint(b, wood[k % 3], 0.05, k));
  }
  for (const x of [-1.1, 1.1]) parts.push(paint(new THREE.BoxGeometry(0.22, 0.24, len).translate(x, -0.12, len / 2), dark, 0.04, 3));
  for (let z = 0.4, i = 0; z < len; z += 3, i++) {
    for (const x of [-1.45, 1.45]) {
      parts.push(paint(new THREE.CylinderGeometry(0.16, 0.18, 5.2, 6).translate(x, -2.4, z), dark, 0.06, i));
      // rail posts every other bay
      if (i % 2 === 0) parts.push(paint(new THREE.CylinderGeometry(0.08, 0.09, 1.1, 5).translate(x, 0.55, z), wood[1], 0.05, i));
    }
  }
  for (const x of [-1.45, 1.45]) {
    const rail = new THREE.CylinderGeometry(0.03, 0.03, Math.floor((len - 0.4) / 6) * 6, 4);
    rail.rotateX(Math.PI / 2); rail.translate(x, 0.95, 0.4 + Math.floor((len - 0.4) / 6) * 3);
    parts.push(paint(rail, rope, 0.03, 7));
  }
  parts.push(paint(new THREE.CylinderGeometry(0.22, 0.25, 1.4, 7).translate(1.2, 0.7, len - 0.5), dark, 0.05, 11));
  parts.push(paint(new THREE.TorusGeometry(0.28, 0.07, 4, 8).rotateX(Math.PI / 2).translate(1.2, 0.95, len - 0.5), rope, 0.05, 12));
  return merge(parts);
}
