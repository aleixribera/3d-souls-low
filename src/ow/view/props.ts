// The islands' plants and rocks and the pier, built here as faceted low-poly meshes with vertex colours (the cel ramp
// shades them in bands): curved palms with drooping fronds and coconuts, tiered pines, lumpy rocks with moss on top,
// bushes and flower clumps. Each is the same size and origin (on the ground) as the baked prop it replaces.
//
// View code: geometry only.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

type RGB = [number, number, number];
const hex = (h: number): RGB => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

/** A part: its geometry flattened to separate faces, painted one colour, with a per-face shade jitter. */
function paint(g: THREE.BufferGeometry, rgb: RGB, jitter = 0.08, seed = 1, smooth = false): THREE.BufferGeometry {
  let f: THREE.BufferGeometry;
  if (smooth) {
    // rounded: the normals shared across faces before they are split, so the cel ramp shades it in soft bands, not facets
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    const m = mergeVertices(g); m.computeVertexNormals(); f = m.toNonIndexed();
  } else {
    f = g.index ? g.toNonIndexed() : g;
    f.deleteAttribute('uv');
    f.computeVertexNormals();
  }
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

/** A broadleaf jungle tree about 8 m tall: a crooked trunk splitting in two, and a wide crown of leafy lumps. */
export function broadleaf(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bark = hex(0x6a4a30);
  parts.push(paint(new THREE.CylinderGeometry(0.28, 0.42, 3.4, 6, 1, true).translate(0, 1.7, 0), bark, 0.06));
  for (const [ax, az, len] of [[0.45, 0.2, 2.6], [-0.4, -0.25, 2.3]] as const) {
    const b = new THREE.CylinderGeometry(0.14, 0.24, len, 5, 1, true).translate(0, len / 2, 0);
    b.rotateZ(-ax); b.rotateX(az); b.translate(0, 3.2, 0);
    parts.push(paint(b, bark, 0.06, 2));
  }
  const lumps: [number, number, number, number][] = [[0, 6.2, 0, 2.3], [1.6, 5.6, 0.6, 1.7], [-1.5, 5.5, -0.5, 1.8], [0.4, 5.3, -1.6, 1.6], [-0.5, 5.4, 1.6, 1.5], [0.2, 7.2, 0.3, 1.4]];
  lumps.forEach(([x, y, z, r], i) => parts.push(paint(lumpy(new THREE.IcosahedronGeometry(r, 0), 0.14, i * 1.9).scale(1, 0.72, 1).translate(x, y, z), hex(i % 2 ? 0x2e7a32 : 0x3a8c38), 0.09, i + 5)));
  return merge(parts);
}

/** A town's houses, one mesh: whitewashed or pastel walls with a door and windows, a pitched roof of its own colour
 *  with eaves, sat on the ground at each house's lowest corner so no wall floats. `ground` gives the land's height. */
export function houses(list: { x: number; z: number; yaw: number; hw: number; hd: number; h: number; colour: number; roof: number }[], ground: (x: number, z: number) => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const dark = hex(0x3a2a20), glass = hex(0x2a3a4a), trim = hex(0x5a3a26);
  list.forEach((b, i) => {
    const one: THREE.BufferGeometry[] = [];
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
    let low = Infinity;
    for (const [lx, lz] of [[-b.hw, -b.hd], [b.hw, -b.hd], [-b.hw, b.hd], [b.hw, b.hd]]) low = Math.min(low, ground(b.x + lx * c + lz * s, b.z - lx * s + lz * c));
    const sink = 2.5;   // walls run on down into the slope
    one.push(paint(new THREE.BoxGeometry(b.hw * 2, b.h + sink, b.hd * 2).translate(0, (b.h - sink) / 2, 0), hex(b.colour), 0.04, i));
    // a pitched roof: a prism along the house's width, with eaves past the walls
    const rh = 1.4 + b.hd * 0.35, ew = b.hw + 0.45, ed = b.hd + 0.55;
    const roof = new THREE.BufferGeometry();
    const P = [-ew, b.h, -ed, ew, b.h, -ed, ew, b.h + rh, 0, -ew, b.h, -ed, ew, b.h + rh, 0, -ew, b.h + rh, 0,
      -ew, b.h, ed, -ew, b.h + rh, 0, ew, b.h + rh, 0, -ew, b.h, ed, ew, b.h + rh, 0, ew, b.h, ed,
      -b.hw, b.h, -b.hd, -b.hw, b.h + rh * (b.hd / ed), 0, -b.hw, b.h, b.hd, b.hw, b.h, -b.hd, b.hw, b.h, b.hd, b.hw, b.h + rh * (b.hd / ed), 0];
    roof.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const rp = paint(roof, hex(b.roof), 0.06, i + 3);
    // the gable ends take the wall's colour
    const rc = rp.attributes.color as THREE.BufferAttribute, wc = hex(b.colour);
    for (let v = 12; v < 18; v++) rc.setXYZ(v, wc[0], wc[1], wc[2]);
    one.push(rp);
    // a door on the street side (+z) and two windows each long side
    one.push(paint(new THREE.BoxGeometry(1.1, 2.0, 0.12).translate(0, 1.0, b.hd + 0.03), dark, 0.03, i + 7));
    one.push(paint(new THREE.BoxGeometry(1.4, 0.16, 0.2).translate(0, 2.1, b.hd + 0.05), trim, 0.03, i + 8));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (b.hw > 2.6 || sz < 0) {
      one.push(paint(new THREE.BoxGeometry(0.8, 0.8, 0.1).translate(sx * b.hw * 0.55, b.h * 0.6, sz * (b.hd + 0.03)), glass, 0.03, i + 9));
    }
    const g = merge(one);
    g.rotateY(b.yaw); g.translate(b.x, low, b.z);
    parts.push(g);
  });
  return merge(parts);
}

/** A boulder (about 2.8 by 1.6 m) with a smaller one beside it, mossy on top. */
export function rock(): THREE.BufferGeometry {
  const make = (r: number, sx: number, sy: number, sz: number, x: number, z: number, seed: number) => {
    const g = lumpy(new THREE.IcosahedronGeometry(r, 2), 0.16, seed);
    g.scale(sx, sy, sz); g.translate(x, r * sy * 0.45, z);
    const f = paint(g, hex(0x8c877c), 0.06, seed, true);   // (the fifth review: "faceted boulders") rounded, weathered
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
  // (the fifth review: "faceted bushes") five rounded lumps of leaves, soft-shaded
  const at: [number, number, number, number][] = [[0, 0.48, 0, 0.6], [0.45, 0.35, 0.15, 0.45], [-0.3, 0.32, 0.35, 0.42], [-0.2, 0.3, -0.4, 0.4], [0.25, 0.62, -0.2, 0.36]];
  at.forEach(([x, y, z, r], i) => parts.push(paint(lumpy(new THREE.IcosahedronGeometry(r, 1), 0.14, i * 2.3).translate(x, y, z), i % 2 ? [1, 1, 1] : [0.86, 0.9, 0.84], 0.06, i, true)));
  // (the sixth review: "bushes still read as blobs") shade from a dark, cool heart at the foot to sunlit tops, so each
  // reads as a mass of leaves with depth under it, not a flat green lump
  const g = merge(parts), p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, p.getY(i) / 0.95)), k = 0.48 + 0.62 * t * t * (3 - 2 * t);
    c.setXYZ(i, c.getX(i) * k * (1.04 - 0.08 * t), c.getY(i) * k, c.getZ(i) * k * (0.9 + 0.05 * t));
  }
  return g;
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

/** A tuft of tall grass about 0.7 m high: a dozen bent blades fanned from one root (pale: the instance colour greens it). */
export function grass(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 12; k++) {
    const a = k * 2.39996, lean = 0.25 + (k % 4) * 0.09, h = 0.45 + ((k * 7) % 5) * 0.07, w = 0.05;
    // a blade: two quads that bend outward, darker at the root
    const g = new THREE.BufferGeometry(), r0 = 0.04 + (k % 3) * 0.03;
    const pts: number[] = [], cs: number[] = [];
    const ring = [[0, 0], [0.55, 0.35], [1, 1]] as const;
    const at = (t: number, side: number) => {
      const out = r0 + lean * ring[t][1] * h, y = ring[t][0] * h, ww = w * (1 - ring[t][0] * 0.85) * side;
      return [Math.sin(a) * out + Math.cos(a) * ww, y, Math.cos(a) * out - Math.sin(a) * ww];
    };
    for (let t = 0; t < 2; t++) {
      const A = at(t, -1), B = at(t, 1), C = at(t + 1, -1), D = at(t + 1, 1);
      // both faces, so the blade shows from either side
      pts.push(...A, ...B, ...D, ...A, ...D, ...C, ...A, ...D, ...B, ...A, ...C, ...D);
      const k0 = 0.72 + 0.16 * t, k1 = 0.72 + 0.16 * (t + 1) + (t ? 0.14 : 0);
      cs.push(k0, k0, k1, k0, k1, k1, k0, k1, k0, k0, k1, k1);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.computeVertexNormals();
    // blades light like the ground under them (up), so the tuft never flashes dark when seen from behind
    const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    const col = new Float32Array(cs.length * 3); cs.forEach((c, i) => { col[i * 3] = c * 0.95; col[i * 3 + 1] = c; col[i * 3 + 2] = c * 0.85; });
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(g);
  }
  return merge(parts);
}

/** A cluster of three to five half-buried stones about 1.4 m across, grey with moss on their tops. */
export function stones(): THREE.BufferGeometry {
  const at: [number, number, number, number][] = [[0, 0, 0.42, 1], [0.55, 0.2, 0.28, 2], [-0.4, 0.35, 0.22, 3], [0.1, -0.5, 0.18, 4], [-0.55, -0.3, 0.14, 5]];
  return merge(at.map(([x, z, r, seed]) => {
    const g = lumpy(new THREE.IcosahedronGeometry(r, 1), 0.2, seed * 1.9);
    g.scale(1.2, 0.7, 1); g.translate(x, r * 0.25, z);
    const f = paint(g, hex(seed % 2 ? 0x9a9488 : 0x7f7a70), 0.07, seed, true);
    const nor = f.attributes.normal, col = f.attributes.color as THREE.BufferAttribute, moss = hex(0x6a8446);
    // moss blends in by how much each point looks up, so its edge is soft, not a hard-cut patch
    for (let v = 0; v < nor.count; v++) {
      const m = Math.min(1, Math.max(0, (nor.getY(v) - 0.55) / 0.35));
      col.setXYZ(v, col.getX(v) + (moss[0] - col.getX(v)) * m, col.getY(v) + (moss[1] - col.getY(v)) * m, col.getZ(v) + (moss[2] - col.getZ(v)) * m);
    }
    return f;
  }));
}

/** A fallen log about 3.6 m long with a stub branch and pale cut ends, beside a weathered stump. */
export function log(): THREE.BufferGeometry {
  const bark = hex(0x5e4632), cut = hex(0xc9a874), parts: THREE.BufferGeometry[] = [];
  const trunk = lumpy(new THREE.CylinderGeometry(0.3, 0.36, 3.6, 10, 4, true), 0.06, 2.2);
  parts.push(paint(trunk.rotateZ(Math.PI / 2).translate(0, 0.3, 0), bark, 0.1, 3, true));
  for (const sx of [-1.8, 1.8]) {
    const r = sx < 0 ? 0.36 : 0.3;
    parts.push(paint(new THREE.CircleGeometry(r, 10).rotateY(sx < 0 ? -Math.PI / 2 : Math.PI / 2).translate(sx, 0.3, 0), cut, 0.05, 7));
  }
  parts.push(paint(new THREE.CylinderGeometry(0.06, 0.11, 0.9, 6).rotateZ(-0.7).rotateY(0.5).translate(0.5, 0.75, 0.15), bark, 0.1, 8, true));
  // the stump it fell from
  parts.push(paint(lumpy(new THREE.CylinderGeometry(0.4, 0.55, 0.6, 10, 2), 0.05, 5.5).translate(2.6, 0.3, 1.1), bark, 0.1, 9, true));
  parts.push(paint(new THREE.CircleGeometry(0.4, 10).rotateX(-Math.PI / 2).translate(2.6, 0.605, 1.1), cut, 0.05, 10));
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
