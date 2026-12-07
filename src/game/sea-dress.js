// Moved from js/sea-dress.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { BAKED } from './baked/store.js';
import { clamp, hullHalfBeam, polyBounds, turnedCorners } from './helpers.js';
import { inRegion, terrainFor } from './terrain.js';
import { addFlame, camera, scene } from './scene.js';
import { bakedGeometry } from './baked.js';
import { groundFx } from './fx.js';
import { COLOR_OUT, VIS, glowSprite, smokeMesh, vTime, visuals } from './visuals.js';
import { Game } from './game.js';
import { storyRun } from './story-run.js';
import { late } from './late.js';
// ============================================================================
// A harbour level's sea and what floats on it (PLAN S4, Corvel; drawing only)
// ============================================================================
// A rooms level's `harbour` block, drawn round its rooms (js/levels/corvel.js is the first):
//   sea      { y, shallow, mid, deep, foam, mark, marks, centre: [x, z], size }: an unlit cel sea, its colour bands
//            stepping from shallow to deep by distance from the shore (the land, the decks, the hulls), foam hugging them,
//            crescent wave marks, fading to the fog far out.
//   land     [{ rect, top, kind: 'wall' | 'rock' }]: what the town stands on, from under the sea to `top`: a stone sea
//            wall (a weed line at the water, a coping on top) or a cliff of banded rock. (pass 241) A piece may be any
//            outline at any angle: `outline` [[x, z], ...] in place of its rect, or a `turn` (radians) turning its rect.
//   decks    [{ room, piles }]: rooms the level marks `unseen` (a rect, turned or not), drawn here as planking (a dark board under the gaps), piles
//            down into the sea (`piles`), bollards at the corners and a rope rail along their 'rail' edges.
//   ships    [{ id, at: [x, z], yaw, len, beam, deck, colours..., burning, list }]: a lofted hull (bow along `yaw`, its deck
//            at y `deck`), a wale, gun ports, a mast with two yards and a bellied sail, stays and a flag. `burning`: blackened,
//            listing by `list` (radians), its sail burnt to rags, fire along the deck and smoke over it. `wreck` (pass 436,
//            the Wreck Throne): an old wreck, still: no stern house, her mast broken off at `mast` with no yards, her sail
//            rags, her hull `keel` m deep under her deck (not down to the sea: she lies on others), pitched by `pitch`.
//            `junk` (pass 444, Bellbrawl): a junk: no stern house, no gun ports, no yards or stays; one mast, set `mastX` m
//            off her middle line, carrying a battened lug sail (`sail` its cloth, `spar` its battens) and a pennant.
//   bridges  [{ rooms, from, to, width, posts }]: rope bridges over `unseen` rooms and ramps (pass 423, ropeBridges below).
//   stacks   [[x, z, r, top]]: columns of rock standing out of the sea, walked by nobody (pass 423).
//   columns  { width, out, drop, rise, crowns } (pass 427): every rock outline (its land and its stacks) drawn as a
//            cluster of basalt columns: prisms about `width` m across, each standing up to `out` m proud of the outline
//            with a crease down its face, its top up to `drop` m under the outline's (a stack's few up to `rise` m over it);
//            the foot dark and wet (`colors.foot`), the tops the weathered cap (`colors.cap`). `crowns`: room ids whose
//            rims show low column tops in the floor. Without it, rock is the pushed cliff of banded rock.
//   pieces   [[model, x, y, z, yaw, scale?]] (pass 427): baked models (js/baked) standing on whatever is there, each mesh
//            `<model>:<part>__<slot>` painted `pieceColors[slot]`, all merged in one draw (Hushfall's huts on its pillars).
//   boats    [[x, z, yaw]]: rowboats.   islands: [[x, z, w, h, d, haze]] far off.   clouds: [[x, y, z, w, seed, colour?]].
//   fires    [[x, z, y, size]]: a town burning far across the water (pass 233, Gull Rock's Corvel): a glow at y and a dark
//            plume of cloud puffs rising from it, `size` m across, read at a distance where smoke particles are specks.
// The Story's helm (story.helm.at) gets its wheel, on the ship it stands on (lit once the level is done: a halo, the wheel
// burning warm, and with `ring` / `beam` a ring pulsing on the deck and a column of light over it, pass 362); a ship sailing (storyRun.sail) is drawn
// where the run has moved it. Nothing here changes the game's state.
const seaDress = (() => {
  const col = h => new THREE.Color(h);
  const lit = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, ...o });
  const painted = () => lit(0xffffff, { vertexColors: true });

  // ---- geometry helpers ---------------------------------------------------------------------------------------------
  // Many small pieces as one mesh: position, normal, uv and a vertex colour per piece (`tint`).
  function merge(parts) {
    const pos = [], nor = [], uv = [], colr = [], idx = [];
    let base = 0;
    for (const { geo, tint } of parts) {
      const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, c = tint !== undefined ? col(tint) : new THREE.Color(1, 1, 1);
      for (let i = 0; i < P.count; i++) {
        pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i));
        uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); colr.push(c.r, c.g, c.b);
      }
      if (geo.index) for (let i = 0; i < geo.index.count; i++) idx.push(base + geo.index.getX(i));
      else for (let i = 0; i < P.count; i++) idx.push(base + i);
      base += P.count;
      geo.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    out.setIndex(idx);
    return out;
  }
  const box = (x, y, z, w, h, d, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
  const cyl = (x, y, z, r, h, seg = 8, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, h, seg); g.translate(x, y, z); return g; };
  // (pass 432) a low timber kerb along a rail that lets foes over: two squared logs laid one on the other along the
  // edge, no posts (a kerb, not a railing: what goes over it is meant to), dark against the boards
  const kerb = (wood, C, ax, az, bx, bz, y) => {
    wood.push({ geo: rod([ax, y + 0.1, az], [bx, y + 0.1, bz], 0.12, 4), tint: C.post }, { geo: rod([ax, y + 0.3, az], [bx, y + 0.3, bz], 0.11, 4), tint: C.post });
  };
  const rod = (a, b, r, seg = 6) => {   // a cylinder from point a to point b
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    return g;
  };
  const mesh = (G, geo, material) => { const m = new THREE.Mesh(geo, material); G.add(m); return m; };
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, z) => {   // smooth value noise, 0..1
    const xi = Math.floor(x), zi = Math.floor(z), u = x - xi, v = z - zi, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
    return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
  };

  // ---- the sea ------------------------------------------------------------------------------------------------------
  const MAX_HULLS = 4, SHORE_FAR = 24, SHORE_CELL = 1, SHORE_MAX = 420;
  const SEA_VERT = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const SEA_FRAG = `#define SHORE_FAR ${SHORE_FAR.toFixed(1)}
uniform vec3 uShallow, uMid, uDeep, uFoam, uMark, uHorizon;
uniform sampler2D uShore; uniform vec4 uShoreBox; uniform vec4 uHulls[${MAX_HULLS}];
uniform vec2 uFade, uBands; uniform float uMarks, uFoamW, uMarkScale, uTime;
varying vec3 vW;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
float sdHull(vec2 p, vec4 s) { vec2 q = (p - s.xy) / s.zw; return (length(q) - 1.0) * min(s.z, s.w); }
float under(float x, float e) { float w = fwidth(x) * 0.75; return 1.0 - smoothstep(e - w, e + w, x); }
void main() {
  vec2 p = vW.xz;
  vec2 su = (p - uShoreBox.xy) / uShoreBox.zw;
  float d = any(lessThan(su, vec2(0.0))) || any(greaterThan(su, vec2(1.0))) ? SHORE_FAR : texture2D(uShore, su).r * SHORE_FAR;
  for (int i = 0; i < ${MAX_HULLS}; i++) d = min(d, sdHull(p, uHulls[i]));
  float dd = d + (n2(p * 0.16) - 0.5) * 2.2 + (n2(p * 0.6) - 0.5) * 0.6;
  vec3 c = mix(uDeep, uMid, under(dd, uBands.y));
  c = mix(c, uShallow, under(dd, uBands.x));
  float lap = sin(uTime * 1.3 + n2(p * 0.4) * 6.0) * 0.12;
  float foam = under(dd - (n2(p * 1.3) - 0.5) * 0.5 - lap, uFoamW);
  float ring = under(abs(dd - uFoamW * 2.8 - lap * 2.0), uFoamW * 0.32) * under(0.55, n2(p * 0.8 + 3.1));
  vec2 g = (p + vec2(uTime * 0.35, uTime * 0.12)) / uMarkScale, id = floor(g), f = fract(g) - 0.5;
  float keep = under(h21(id), uMarks) * (1.0 - under(dd, uFoamW * 3.2));
  vec2 o = (vec2(h21(id + 7.1), h21(id + 3.3)) - 0.5) * 0.45, q = (f - o) * vec2(1.0, 2.8);
  float mark = under(abs(length(q) - 0.2), 0.04) * step(0.04, q.y) * keep;
  c = mix(c, uMark, mark);
  c = mix(c, uFoam, max(foam, ring));
  c = mix(c, uHorizon, smoothstep(uFade.x, uFade.y, distance(p, cameraPosition.xz)));
  gl_FragColor = vec4(c, 1.0);
  ${COLOR_OUT}
}`;
  // A land piece or deck as an outline (pass 241): its `outline`, its rect turned by `turn`, or its rect.
  const outlineOf = o => o.outline ? o.outline : o.turn ? turnedCorners(o.rect, o.turn) : turnedCorners(o.rect, 0);
  // The shore as the sea's shader sees it (pass 241: any outline, where it was 12 boxes): the distance from the land and
  // the decks, in metres up to SHORE_FAR, baked once into a texture over their bounds (SHORE_CELL m a texel), and
  // hulls as ellipses.
  function shoreField(H, L) {
    const polys = [...(H.land || []).map(outlineOf), ...(H.decks || []).map(d => outlineOf(L.rooms.find(R => R.id === d.room)))];
    const b = polys.reduce((a, P) => { const q = polyBounds(P); return [Math.min(a[0], q[0]), Math.max(a[1], q[1]), Math.min(a[2], q[2]), Math.max(a[3], q[3])]; }, [Infinity, -Infinity, Infinity, -Infinity]);
    const m = SHORE_FAR + 2, x0 = b[0] - m, z0 = b[2] - m, w = b[1] - b[0] + 2 * m, d = b[3] - b[2] + 2 * m;
    const nx = Math.min(SHORE_MAX, Math.ceil(w / SHORE_CELL)), nz = Math.min(SHORE_MAX, Math.ceil(d / SHORE_CELL)), data = new Uint8Array(nx * nz);
    // (pass 451) The same field, built edge by edge: each outline's edges reach only the texels within SHORE_FAR of them,
    // and each row's crossings fill the insides (inPoly's own test). Texel by texel against every outline it was 1.3 s
    // of Corvel's load on the laptop; the texture is the same byte for byte (tests/shore-field.cjs).
    const far = new Float64Array(nx * nz).fill(SHORE_FAR), inside = new Uint8Array(nx * nz);
    const xs = new Float64Array(nx), zs = new Float64Array(nz);
    for (let i = 0; i < nx; i++) xs[i] = x0 + (i + 0.5) * w / nx;
    for (let j = 0; j < nz; j++) zs[j] = z0 + (j + 0.5) * d / nz;
    const col0 = v => Math.max(0, Math.floor((v - x0) * nx / w) - 1), col1 = v => Math.min(nx - 1, Math.ceil((v - x0) * nx / w) + 1);
    const row0 = v => Math.max(0, Math.floor((v - z0) * nz / d) - 1), row1 = v => Math.min(nz - 1, Math.ceil((v - z0) * nz / d) + 1);
    for (const P of polys) {
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {   // polyDist's segment distance, kept where it is nearest
        const [ax, az] = P[j], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const c0 = col0(Math.min(ax, bx) - SHORE_FAR), c1 = col1(Math.max(ax, bx) + SHORE_FAR);
        const r0 = row0(Math.min(az, bz) - SHORE_FAR), r1 = row1(Math.max(az, bz) + SHORE_FAR);
        for (let r = r0; r <= r1; r++) { const z = zs[r]; for (let c = c0; c <= c1; c++) {
          const x = xs[c], t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), k = r * nx + c;
          const e = Math.hypot(x - ax - dx * t, z - az - dz * t); if (e < far[k]) far[k] = e;
        } }
      }
      const q = polyBounds(P), cross = [];
      for (let r = row0(q[2]); r <= row1(q[3]); r++) {   // inPoly per row: inside where an odd count of crossings lies past x
        const z = zs[r]; cross.length = 0;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
          const [xi, zi] = P[i], [xj, zj] = P[j];
          if ((zi > z) !== (zj > z)) cross.push((xj - xi) * (z - zi) / (zj - zi) + xi);
        }
        if (!cross.length) continue;
        cross.sort((a, b) => a - b);
        for (let c = 0, n = 0; c < nx; c++) { const x = xs[c]; while (n < cross.length && cross[n] <= x) n++; if ((cross.length - n) & 1) inside[r * nx + c] = 1; }
      }
    }
    for (let k = 0; k < nx * nz; k++) data[k] = inside[k] ? 0 : Math.round(far[k] / SHORE_FAR * 255);
    const tex = new THREE.DataTexture(data, nx, nz, THREE.RedFormat, THREE.UnsignedByteType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    return { tex, box: new THREE.Vector4(x0, z0, w, d) };
  }
  function sea(G, S, shore) {
    const hulls = Array.from({ length: MAX_HULLS }, () => new THREE.Vector4(1e5, 1e5, 1, 1));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(S.size, S.size), new THREE.ShaderMaterial({
      uniforms: {
        uShallow: { value: col(S.shallow) }, uMid: { value: col(S.mid) }, uDeep: { value: col(S.deep) }, uFoam: { value: col(S.foam) },
        uMark: { value: col(S.mark) }, uHorizon: { value: scene.fog ? scene.fog.color.clone() : col(S.deep) },
        uShore: { value: shore.tex }, uShoreBox: { value: shore.box }, uHulls: { value: hulls },
        uFade: { value: new THREE.Vector2(S.fade ? S.fade[0] : 90, S.fade ? S.fade[1] : 300) }, uBands: { value: new THREE.Vector2(...(S.bands || [3.5, 14])) },
        uMarks: { value: S.marks }, uFoamW: { value: S.foamW ?? 0.55 }, uMarkScale: { value: S.markScale ?? 5 }, uTime: vTime,
      },
      vertexShader: SEA_VERT, fragmentShader: SEA_FRAG }));
    m.rotation.x = -Math.PI / 2; m.position.set(S.centre[0], S.y, S.centre[1]); m.renderOrder = -1;
    G.add(m);
    return { mesh: m, hulls };
  }

  // ---- what the town stands on --------------------------------------------------------------------------------------
  // A sea wall: dressed stone, the weed line at the water, a coping along the top. A cliff: a box of rock pushed out by
  // noise on its sides, in sandstone bands, a grass lip on top.
  function land(G, H, seaY) {
    const parts = [];
    for (const l of H.land || []) {
      if (l.outline || l.turn) { shapedLand(G, H, l, seaY); continue; }
      const [x0, x1, z0, z1] = l.rect, y0 = seaY - 3, y1 = l.top, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (l.kind === 'wall') {
        parts.push({ geo: box(cx, (y0 + y1) / 2, cz, x1 - x0, y1 - y0, z1 - z0), tint: H.colors.wall });
        parts.push({ geo: box(cx, seaY + 0.25, cz, x1 - x0 + 0.08, 0.7, z1 - z0 + 0.08), tint: H.colors.weed });
        parts.push({ geo: box(cx, y1 - 0.14, cz, x1 - x0 + 0.3, 0.24, z1 - z0 + 0.3), tint: H.colors.coping });   // (pass 507) top 0.02 under the wall's, not coplanar with it
        continue;
      }
      const w = x1 - x0, d = z1 - z0, h = y1 - y0, sx = Math.max(2, Math.round(w / 2.2)), sz = Math.max(2, Math.round(d / 2.2)), sy = Math.max(3, Math.round(h / 1.6));
      const g = new THREE.BoxGeometry(w, h, d, sx, sy, sz).toNonIndexed(), P = g.attributes.position;
      const colors = new Float32Array(P.count * 3), band = [col(H.colors.rock), col(H.colors.rock2), col(H.colors.rock3)], grass = col(H.colors.grass);
      for (let i = 0; i < P.count; i++) {
        const lx = P.getX(i), ly = P.getY(i), lz = P.getZ(i), wx = cx + lx, wy = (y0 + y1) / 2 + ly, wz = cz + lz;
        const top = ly > h / 2 - 0.01, edge = Math.min(w / 2 - Math.abs(lx), d / 2 - Math.abs(lz));
        if (!top && edge < 0.01) {   // a side: pushed out, more toward the water
          const push = (noise(wx * 0.18 + wy * 0.1, wz * 0.18 - wy * 0.07) - 0.35) * 2.4 * (1 - Math.max(0, wy - (y1 - 1.5)) / 1.5);
          if (Math.abs(lx) >= w / 2 - 0.01) P.setX(i, lx + Math.sign(lx) * push);
          if (Math.abs(lz) >= d / 2 - 0.01) P.setZ(i, lz + Math.sign(lz) * push);
        }
        const k = Math.floor((wy * 0.55 + noise(wx * 0.05, wz * 0.05) * 2.2) % 3 + 3) % 3, c = top || wy > y1 - 0.7 ? grass : band[k];
        colors.set([c.r, c.g, c.b], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.translate(cx, (y0 + y1) / 2, cz); g.computeVertexNormals();   // flat faces: cel bands read each facet of the rock
      mesh(G, g, painted());
    }
    if (parts.length) mesh(G, merge(parts), painted()).name = 'land walls and cliffs (rect)';
  }

  // A land piece of any outline (pass 241): its sides a band of quads every ~2.2 m along and ~1.6 m up, a rock's pushed
  // out by noise along the side's normal (more toward the water), a wall's straight with its weed line and coping.
  function shapedLand(G, H, l, seaY) {
    const P = outlineOf(l), n = P.length, y0 = seaY - 3, y1 = l.top, rock = l.kind !== 'wall';
    let area = 0; for (let i = 0; i < n; i++) area += P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1];
    if (rock && H.columns) return basaltLand(G, H, P, area, y0, y1, l.stack ? H.columns.rise || 0 : 0);
    const pos = [], colors = [], band = [col(H.colors.rock), col(H.colors.rock2), col(H.colors.rock3)], grass = col(H.colors.grass), wallC = col(H.colors.wall);
    const rows = rock ? Math.max(3, Math.round((y1 - y0) / 1.6)) : 1;
    const push = (x, y, z, ox, oz) => { const k = rock ? (noise(x * 0.18 + y * 0.1, z * 0.18 - y * 0.07) - 0.35) * 2.4 * (1 - Math.max(0, y - (y1 - 1.5)) / 1.5) : 0; return [x + ox * k, y, z + oz * k]; };
    const tint = (x, y, z) => !rock ? wallC : y > y1 - 0.7 ? grass : band[Math.floor((y * 0.55 + noise(x * 0.05, z * 0.05) * 2.2) % 3 + 3) % 3];
    for (let i = 0; i < n; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % n], len = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / len, uz = (bz - az) / len;
      const [ox, oz] = area > 0 ? [uz, -ux] : [-uz, ux], cols = Math.max(1, Math.round(len / 2.2));
      const v = (c, r) => { const t = c / cols, y = y0 + (y1 - y0) * r / rows, x = ax + (bx - ax) * t, z = az + (bz - az) * t, edge = c === 0 || c === cols; return push(x, y, z, edge ? 0 : ox, edge ? 0 : oz); };
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        const a = v(c, r), b = v(c + 1, r), cc = v(c + 1, r + 1), d = v(c, r + 1), k = tint(...a);
        const tri = area > 0 ? [a, b, cc, a, cc, d] : [a, cc, b, a, d, cc];
        for (const q of tri) { pos.push(...q); colors.push(k.r, k.g, k.b); }
      }
    }
    const top = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)))).toNonIndexed();
    top.rotateX(-Math.PI / 2); top.translate(0, y1, 0);
    const T = top.attributes.position, topC = rock ? grass : col(H.colors.coping);
    for (let i = 0; i < T.count; i++) { pos.push(T.getX(i), T.getY(i), T.getZ(i)); colors.push(topC.r, topC.g, topC.b); }
    top.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
    mesh(G, g, painted()).name = rock ? 'shapedLand rock (sides and cap)' : 'shapedLand wall (sides and cap)';
    if (!rock) {
      // the weed line at the water: a thin strip along each side (its corners only meet, never overlap)
      const weed = [];
      for (let i = 0; i < n; i++) {
        const [ax, az] = P[i], [bx, bz] = P[(i + 1) % n], len = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
        const [ox, oz] = area > 0 ? [(bz - az) / len, -(bx - ax) / len] : [-(bz - az) / len, (bx - ax) / len];
        // (pass 507) its back a hair off the wall's face (0.02 m), so the two never share a plane
        weed.push({ geo: box((ax + bx) / 2 + ox * 0.06, seaY + 0.25, (az + bz) / 2 + oz * 0.06, len, 0.7, 0.08, ry), tint: H.colors.weed });
      }
      mesh(G, merge(weed), painted()).name = 'shapedLand weed line';
      mesh(G, copingRing(P, area, y1, col(H.colors.coping)), painted()).name = 'shapedLand coping';
    }
  }

  // (pass 507) The coping along a wall's top: a ring of blocks, one per side, mitred at each corner so neighbouring blocks
  // meet on the bisector and never share a coplanar overlap (the old per-side boxes overlapped their neighbours' corners
  // and their tops sat at the cap's own height, so both z-fought). The ring runs from 0.17 m inside the outline to 0.33 m
  // out, its top 0.02 m under the cap's plane and 0.24 m deep, the same size and place as before.
  function copingRing(P0, area, y1, C) {
    const DIN = -0.17, DOUT = 0.33, YT = y1 - 0.02, YB = y1 - 0.26;
    const Q = P0.filter((p, i) => Math.hypot(P0[(i + 1) % P0.length][0] - p[0], P0[(i + 1) % P0.length][1] - p[1]) > 1e-3), m = Q.length;
    const nrm = Q.map((p, i) => { const q = Q[(i + 1) % m], dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz) || 1;
      return area > 0 ? [dz / len, -dx / len] : [-dz / len, dx / len]; });   // outward, as the weed and the rock's push
    const M = Q.map((_, i) => {   // the mitre at vertex i: the bisector scaled so both neighbouring edges' offsets meet there
      const a = nrm[(i - 1 + m) % m], b = nrm[i], dt = 1 + a[0] * b[0] + a[1] * b[1];
      return dt < 0.25 ? b : [(a[0] + b[0]) / dt, (a[1] + b[1]) / dt]; });
    const at = (i, d, y) => { const k = (i % m + m) % m; return [Q[k][0] + d * M[k][0], y, Q[k][1] + d * M[k][1]]; };
    const pos = [], colors = [];
    const quad = (a, b, c, d, N) => {   // two triangles, wound so the face's normal points along N
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const flip = cr[0] * N[0] + cr[1] * N[1] + cr[2] * N[2] < 0, tri = flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
      for (const q of tri) { pos.push(...q); colors.push(C.r, C.g, C.b); }
    };
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, nx = nrm[i][0], nz = nrm[i][1];
      quad(at(i, DIN, YT), at(j, DIN, YT), at(j, DOUT, YT), at(i, DOUT, YT), [0, 1, 0]);      // top
      quad(at(i, DOUT, YB), at(j, DOUT, YB), at(j, DOUT, YT), at(i, DOUT, YT), [nx, 0, nz]);  // outer face
      quad(at(i, DIN, YB), at(j, DIN, YB), at(j, DIN, YT), at(i, DIN, YT), [-nx, 0, -nz]);   // inner face
      quad(at(i, DIN, YB), at(j, DIN, YB), at(j, DOUT, YB), at(i, DOUT, YB), [0, -1, 0]);     // underside
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
    return g;
  }

  // (pass 427) Rock as basalt columns (`columns`): along each side of the outline a row of prisms, each its own depth out
  // and its own top, a crease down its face so the cel bands split it in two; behind them a skirt of the outline's side
  // where a column's top sits low, and the outline's cap on top. Every face wound to its outward normal.
  function basaltLand(G, H, P, area, y0, y1, rise = 0) {
    const C = H.columns, n = P.length, pos = [], colors = [], v3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const band = [col(H.colors.rock), col(H.colors.rock2), col(H.colors.rock3)], foot = col(H.colors.foot ?? H.colors.rock2), cap = col(H.colors.cap ?? H.colors.grass);
    const tri = (a, b, c, ka, kb, kc, want) => {   // wound so its normal points along `want`
      const nn = b.clone().sub(a).cross(c.clone().sub(a));
      const [p, q, r, kp, kq, kr] = nn.dot(want) >= 0 ? [a, b, c, ka, kb, kc] : [a, c, b, ka, kc, kb];
      pos.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z); colors.push(kp.r, kp.g, kp.b, kq.r, kq.g, kq.b, kr.r, kr.g, kr.b);
    };
    const quad = (a, b, c, d, ka, kb, kc, kd, want) => { tri(a, b, c, ka, kb, kc, want); tri(a, c, d, ka, kc, kd, want); };
    const up = v3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % n], len = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / len, uz = (bz - az) / len;
      const [ox, oz] = area > 0 ? [uz, -ux] : [-uz, ux], cols = Math.max(1, Math.round(len / C.width)), out = v3(ox, 0, oz);
      const at = (t, o, y) => v3(ax + ux * t + ox * o, y, az + uz * t + oz * o);
      // the skirt: the outline's own side, down past the lowest top a column may have
      quad(at(0, 0, y1 - C.drop - 0.6), at(len, 0, y1 - C.drop - 0.6), at(len, 0, y1), at(0, 0, y1), band[1], band[1], cap, cap, out);
      const cuts = [0]; for (let c = 1; c < cols; c++) cuts.push(len * (c + (hash(ax * 0.3 + c, az * 0.3 - c) - 0.5) * 0.6) / cols); cuts.push(len);   // uneven widths
      const back = -0.4, fy = y0, wantL = v3(-ux, 0, -uz), wantR = v3(ux, 0, uz), O = [], TOP = [];
      for (let c = 0; c < cols; c++) {
        const h1 = hash(ax + c * 1.7, az - c * 2.3), h2 = hash(az + c * 3.1, ax + c * 0.7);
        O.push(C.out * (0.2 + 0.8 * h1)); TOP.push(y1 - (h2 < 0.35 ? 0 : C.drop * ((h2 - 0.35) / 0.65) ** 1.5) + (h2 < 0.12 ? rise * (1 - h2 / 0.12) : 0));
      }
      // A column's side, only where it shows: past its neighbour's face, and over its neighbour's top. Where two
      // columns meet, both sides in one plane drew twice (glitch-sweep zfight: one pair over 600 m2).
      const side = (t, o, top, nO, nTop, k, want) => {
        if (nO === null) { quad(at(t, back, fy), at(t, o, fy), at(t, o, top), at(t, back, top), foot, foot, k, k, want); return; }
        if (o > nO + 0.01) quad(at(t, nO, fy), at(t, o, fy), at(t, o, top), at(t, nO, top), foot, foot, k, k, want);
        if (top > nTop + 0.01) quad(at(t, back, nTop), at(t, Math.min(o, nO), nTop), at(t, Math.min(o, nO), top), at(t, back, top), k, k, k, k, want);
      };
      for (let c = 0; c < cols; c++) {
        const t0 = cuts[c], t1 = cuts[c + 1], tm = (t0 + t1) / 2, o = O[c], top = TOP[c], bulge = o + (t1 - t0) * 0.28;
        const k = band[(c + i) % 3], kt = k, kf = foot;   // the face its own dark stone up to the top (a lerp to the cap lit tall faces pale)
        // its face, in two halves either side of the crease
        quad(at(t0, o, fy), at(tm, bulge, fy), at(tm, bulge, top), at(t0, o, top), kf, kf, kt, kt, out);
        quad(at(tm, bulge, fy), at(t1, o, fy), at(t1, o, top), at(tm, bulge, top), kf, kf, kt, kt, out);
        // its two sides, from the core out to its face
        side(t0, o, top, c > 0 ? O[c - 1] : null, c > 0 ? TOP[c - 1] : null, k, wantL);
        side(t1, o, top, c < cols - 1 ? O[c + 1] : null, c < cols - 1 ? TOP[c + 1] : null, k, wantR);
        if (top > y1) quad(at(t1, back, y1), at(t0, back, y1), at(t0, back, top), at(t1, back, top), k, k, k, k, out.clone().negate());   // a column over the top: its back
        // its top: the weathered cap
        const from = top > y1 + 0.01 ? back : 0;   // from the outline: at the outline's height the cap is the rest (one plane drawn twice flickered)
        quad(at(t0, from, top), at(t1, from, top), at(t1, o, top), at(t0, o, top), cap, cap, cap, cap, up);
        tri(at(t0, o, top), at(t1, o, top), at(tm, bulge, top), cap, cap, cap, up);
      }
    }
    const topG = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)))).toNonIndexed();
    topG.rotateX(-Math.PI / 2); topG.translate(0, y1, 0);
    const T = topG.attributes.position;
    for (let i = 0; i < T.count; i++) { pos.push(T.getX(i), T.getY(i), T.getZ(i)); colors.push(cap.r, cap.g, cap.b); }
    topG.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
    mesh(G, g, painted());
  }

  // (pass 427) `columns.crowns`: rooms whose rim shows the column tops under the floor, low hexagons of dark basalt in a
  // broken band just inside the outline (none at a doorway, a span's landing, or a post), standing under a step (walked
  // over, no collision): the floor reads as the top of a column cluster, not a paved square.
  function crowns(G, H, L) {
    const C = H.columns, TR = terrainFor(L), parts = [], dark = [H.colors.rock, H.colors.rock2, H.colors.rock3];
    for (const id of C.crowns) {
      const R = TR.regions.find(r => r.src && r.src.id === id), P = R && R.src.outline;
      if (!P) continue;
      let area = 0; for (let i = 0; i < P.length; i++) area += P[i][0] * P[(i + 1) % P.length][1] - P[(i + 1) % P.length][0] * P[i][1];
      const others = TR.regions.filter(O => O !== R), posts = R.src.pillars || [];
      const clear = (x, z) => !others.some(O => [0, 1, 2, 3, 4, 5, 6, 7].some(k => inRegion(O, x + Math.cos(k * Math.PI / 4) * 3.5, z + Math.sin(k * Math.PI / 4) * 3.5)))
        && !posts.some(([px, pz, sz]) => Math.hypot(px - x, pz - z) < (sz || 1) / 2 + 1.6);
      for (let i = 0; i < P.length; i++) {
        const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
        const [ix, iz] = area > 0 ? [-uz, ux] : [uz, -ux];   // inward
        for (let t = 0.6; t < len - 0.6; t += 1.25) for (const row of [0.75, 1.9, 3.1]) {
          const h = hash(ax + t * 1.3 + row, az - t * 0.7 - row);
          if (h < 0.25 + row * 0.18) continue;   // the band thins inward
          const j = hash(az + t, ax - row) - 0.5, x = ax + ux * (t + j * 0.5) + ix * (row + j * 0.4), z = az + uz * (t + j * 0.5) + iz * (row + j * 0.4);
          if (!inRegion(R, x, z) || !clear(x, z)) continue;
          const r = 0.42 + 0.3 * h, ht = 0.06 + 0.2 * hash(x * 2.1, z * 1.7) * (1 - row / 4);
          const g = cyl(x, R.lo + ht / 2 - 0.02, z, r, ht + 0.04, 6);
          parts.push({ geo: g, tint: dark[Math.floor(h * 30) % 3] });
        }
      }
    }
    if (parts.length) mesh(G, merge(parts), painted());
  }

  // (pass 427) Baked models placed by the level (`pieces`), each slot painted from `pieceColors`, all in one mesh.
  function pieces(G, H) {
    const parts = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    for (const [model, x, y, z, yaw, s = 1] of H.pieces) {   // s: a scale, or [x, y, z] (pass 459: a bay stretched to fit its wall)
      M.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(Y, yaw), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
      for (const name of Object.keys(BAKED)) if (name.startsWith(model + ':')) {
        const geo = bakedGeometry(name); geo.applyMatrix4(M);
        parts.push({ geo, tint: H.pieceColors[name.split('__')[1].split('.')[0]] });
      }
    }
    if (parts.length) mesh(G, merge(parts), painted());
  }

  // ---- decks: piers, the jetty, the gangway --------------------------------------------------------------------------
  function decks(G, H, L, seaY) {
    const C = H.colors, planks = [], wood = [], rope = [], rails = terrainFor(L).solids.filter(q => q.kind === 'rail');
    for (const [i, D0] of (H.decks || []).entries()) {
      // (pass 268) the planks' top a hair over the floor they run onto (a jetty's root on the slip) and over the deck
      // before, so two never flicker through each other (tools/glitch-sweep.cjs zfight)
      const D = { ...D0, lift: D0.lift ?? 0.012 * (i + 1) }, R = L.rooms.find(r => r.id === D.room), lift = D.lift;
      if (R.turn) { turnedDeck(G, H, L, D, R, seaY); continue; }
      const [x0, x1, z0, z1] = R.rect, y = R.y || 0, alongX = x1 - x0 > z1 - z0;
      const [a0, a1, b0, b1] = alongX ? [z0, z1, x0, x1] : [x0, x1, z0, z1];   // planks run along b, laid across a
      for (let a = a0 + 0.03, i = 0; a < a1 - 0.1; a += 0.56, i++) {
        const tint = [C.plank, C.plank2, C.plank, C.plank3][i % 4], w = Math.min(0.5, a1 - a - 0.03), m = a + w / 2;
        planks.push({ geo: alongX ? box((b0 + b1) / 2, y - 0.035 + lift, m, b1 - b0 - 0.04, 0.07, w) : box(m, y - 0.035 + lift, (b0 + b1) / 2, w, 0.07, b1 - b0 - 0.04), tint });
      }
      planks.push({ geo: box((x0 + x1) / 2, y - 0.075 + lift, (z0 + z1) / 2, x1 - x0, 0.06, z1 - z0), tint: C.dark });   // its top over the land's (pass 268)
      // Edge beams under the planks; piles to the sea bed every 3 m along the edges; bollards on the corners.
      wood.push({ geo: box((x0 + x1) / 2, y - 0.35, z0 + 0.15, x1 - x0, 0.42, 0.3), tint: C.beam }, { geo: box((x0 + x1) / 2, y - 0.35, z1 - 0.15, x1 - x0, 0.42, 0.3), tint: C.beam },
                { geo: box(x0 + 0.15, y - 0.35, (z0 + z1) / 2, 0.3, 0.42, z1 - z0), tint: C.beam }, { geo: box(x1 - 0.15, y - 0.35, (z0 + z1) / 2, 0.3, 0.42, z1 - z0), tint: C.beam });
      if (D.piles) {
        const len = y - seaY + 3, my = y - 0.2 - len / 2;
        for (let b = b0 + 0.4; b <= b1 - 0.3; b += 3) for (const a of [a0 + 0.25, a1 - 0.25])
          wood.push({ geo: alongX ? cyl(b, my, a, 0.24, len, 8) : cyl(a, my, b, 0.24, len, 8), tint: C.pile });
      }
      for (const [x, z] of D.bollards || []) wood.push({ geo: cyl(x, y + 0.45, z, 0.22, 0.9, 10, 0.26), tint: C.bollard }, { geo: cyl(x, y + 0.92, z, 0.28, 0.08, 10), tint: C.bollard });
      // A rope rail on posts along each 'rail' edge, where the terrain has one: a doorway (a stair's foot, a gangway)
      // stays open (pass 234).
      const seg = { n: z1, s: z0, e: x1, w: x0 };
      for (const r of rails.filter(q => q.region.src === R)) {
        const along = r.edge === 'n' || r.edge === 's', at = seg[r.edge];
        const [[ax, az], [bx, bz]] = along ? [[r.x0, at], [r.x1, at]] : [[at, r.z0], [at, r.z1]], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.6));
        if (R.railLets) { kerb(wood, C, ax, az, bx, bz, y); continue; }   // (pass 432) a kerb (turnedDeck)
        for (let i = 0; i <= n; i++) {
          const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
          wood.push({ geo: cyl(x, y + 0.55, z, 0.09, 1.1, 6), tint: C.post });
          if (i < n) { const x2 = ax + (bx - ax) * (i + 1) / n, z2 = az + (bz - az) * (i + 1) / n;
            for (const h of [0.55, 1.0]) rope.push({ geo: rod([x, y + h, z], [x2, y + h - 0.04, z2], 0.035, 4), tint: C.rope }); }
        }
      }
    }
    if (planks.length) mesh(G, merge(planks), painted());
    if (wood.length) mesh(G, merge(wood), painted());
    if (rope.length) mesh(G, merge(rope), painted());
  }
  // A turned deck (pass 241): the same deck built square about its centre in a group turned with it; its rope rail along
  // the rails the terrain gave it (each with its `line`), turned back into the group's frame.
  function turnedDeck(G, H, L, D, R, seaY) {
    const r = R.rect, cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2, g = new THREE.Group(), c = Math.cos(R.turn), s = Math.sin(R.turn);
    g.position.set(cx, 0, cz); g.rotation.y = -R.turn; G.add(g);
    const local = (x, z) => { const dx = x - cx, dz = z - cz; return [dx * c + dz * s, -dx * s + dz * c]; };
    const room = { ...R, turn: 0, rect: [r[0] - cx, r[1] - cx, r[2] - cz, r[3] - cz], edges: {} };
    decks(g, { ...H, decks: [{ ...D, room: room.id, bollards: (D.bollards || []).map(([x, z]) => local(x, z)) }] }, { ...L, rooms: [room], ramps: [], houses: [], props: [], blocks: [] }, seaY);
    const C = H.colors, wood = [], rope = [], y = R.y || 0;
    for (const q of terrainFor(L).solids.filter(q => q.kind === 'rail' && q.region.src === R && q.line)) {
      const [ax, az] = local(q.line.x0, q.line.z0), [bx, bz] = local(q.line.x1, q.line.z1), n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.6));
      // (pass 432) a rail that lets foes over (`railLets`, js/terrain.js) is a low timber kerb, not a rope rail: what goes
      // over it into the water is seen going over
      if (R.railLets) { kerb(wood, C, ax, az, bx, bz, y); continue; }
      for (let i = 0; i <= n; i++) {
        const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
        wood.push({ geo: cyl(x, y + 0.55, z, 0.09, 1.1, 6), tint: C.post });
        if (i < n) { const x2 = ax + (bx - ax) * (i + 1) / n, z2 = az + (bz - az) * (i + 1) / n;
          for (const h of [0.55, 1.0]) rope.push({ geo: rod([x, y + h, z], [x2, y + h - 0.04, z2], 0.035, 4), tint: C.rope }); }
      }
    }
    if (wood.length) mesh(g, merge(wood), painted());
    if (rope.length) mesh(g, merge(rope), painted());
  }

  // ---- rope bridges (pass 423, Hushfall's spans) ---------------------------------------------------------------------
  // `bridges` [{ rooms, from: [x, z], to: [x, z], width }]: rooms and ramps the level marks `unseen` (each turned along
  // its span, its length on its own x), drawn as a plank deck with gaps to the sea below, a beam under each side, a rope
  // rail on posts along their 'rail' edges, and from a tall post at each corner of the span a hand cable sagging to the
  // middle with hangers down to the deck: a rope bridge, not a causeway. Their collision is the rooms' own.
  function ropeBridges(G, H, L) {
    const C = H.colors, TR = terrainFor(L), planks = [], wood = [], rope = [], lift = 0.03;
    for (const B of H.bridges || []) {
      const regs = TR.regions.filter(R => B.rooms.includes(R.src.id));
      const floor = (x, z) => { let y = -Infinity; for (const R of regs) if (inRegion(R, x, z)) y = Math.max(y, R.floorAt(x, z)); return y; };
      // each piece a hair over the one before, and no plank over a piece already planked (a landing under a span's end):
      // two pieces' planks out of step at one height flickered through each other
      for (const [k, R] of regs.entries()) {   // the planks, laid across each piece in its own frame
        const s = R.src, r = s.rect, turn = s.turn || 0, cx = (r[0] + r[1]) / 2, cz = (r[2] + r[3]) / 2, c = Math.cos(turn), sn = Math.sin(turn);
        const W = r[3] - r[2] - 0.08;
        for (let a = r[0] + 0.04, i = 0; a < r[1] - 0.2; a += 0.56, i++) {
          const len = Math.min(0.48, r[1] - a - 0.04), lx = a + len / 2 - cx, x = cx + lx * c, z = cz + lx * sn;
          if (regs.slice(0, k).some(Q => inRegion(Q, x, z))) continue;
          const y0 = R.floorAt(cx + (a - cx) * c, cz + (a - cx) * sn), y1 = R.floorAt(cx + (a + len - cx) * c, cz + (a + len - cx) * sn), y = (y0 + y1) / 2;
          const g = new THREE.BoxGeometry(len, 0.07, W - (i % 3 === 1 ? 0.3 : 0));
          g.rotateZ(Math.atan2(y1 - y0, len)); g.rotateY(-turn); g.translate(x, y - 0.035 + lift + 0.006 * k, z);
          planks.push({ geo: g, tint: [C.plank, C.plank2, C.plank3, C.plank][i % 4] });
        }
      }
      for (const q of TR.solids.filter(q => q.kind === 'rail' && q.line && B.rooms.includes(q.region.src.id))) {   // the rope rail
        const { x0, z0, x1, z1 } = q.line, n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.4)), R = q.region;
        const pt = i => { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; return [x, R.floorAt(x, z), z]; };
        for (let i = 0; i <= n; i++) {
          const [x, y, z] = pt(i);
          wood.push({ geo: cyl(x, y + 0.55, z, 0.07, 1.1, 6), tint: C.post });
          if (i < n) { const [x2, y2, z2] = pt(i + 1), mx = (x + x2) / 2, mz = (z + z2) / 2, my = (y + y2) / 2;
            for (const h of [0.5, 0.95]) rope.push({ geo: rod([x, y + h, z], [mx, my + h - 0.07, mz], 0.03, 4), tint: C.rope }, { geo: rod([mx, my + h - 0.07, mz], [x2, y2 + h, z2], 0.03, 4), tint: C.rope }); }
        }
      }
      // the span itself: a beam under each side, the tall posts at its corners, the hand cables sagging between them
      const [ax, az] = B.from, [bx, bz] = B.to, L0 = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L0, uz = (bz - az) / L0, nx = -uz, nz = ux, hw = B.width / 2;
      const N = Math.max(4, Math.round(L0 / 1.2)), at = (t, side) => [ax + ux * L0 * t + nx * side, az + uz * L0 * t + nz * side];
      const deck = t => { const [x, z] = at(t, 0); const y = floor(x, z); return y > -Infinity ? y : 0; };
      for (const side of [-hw + 0.2, hw - 0.2]) for (let i = 0; i < N; i++) {
        const [x, z] = at(i / N, side), [x2, z2] = at((i + 1) / N, side);
        wood.push({ geo: rod([x, deck(i / N) - 0.22, z], [x2, deck((i + 1) / N) - 0.22, z2], 0.16, 5), tint: C.beam });
      }
      // (pass 423) the tall posts stand 0.8 m out past the span's edge, on its landing, and no taller than the camera rides
      // over a walk: at the edge and 3.4 m they cut the camera's view as the walk turned off the twin bridges and onto ledge 1
      const TALL = 2.6, LOW = 1.1, OUT = 0.8;
      for (const side of [-hw, hw]) {
        const posts = B.posts || [true, true], top = t => (posts[t < 0.5 ? 0 : 1] ? TALL - 0.15 : LOW);   // an end without its posts (where the walk turns at it)
        for (const t of [0, 1]) { if (!posts[t]) continue; const [x, z] = at(t, side + Math.sign(side) * OUT), y = deck(t);
          wood.push({ geo: cyl(x, y + TALL / 2, z, 0.2, TALL, 7, 0.17), tint: C.post }, { geo: cyl(x, y + TALL + 0.1, z, 0.25, 0.2, 7), tint: C.dark }); }
        const cable = t => { const k = (2 * t - 1) ** 2, out = posts[t < 0.5 ? 0 : 1] ? OUT * k : 0, [x, z] = at(t, side + Math.sign(side) * out); return [x, deck(t) + LOW + (top(t) - LOW) * k, z]; };
        for (let i = 0; i < N; i++) {
          const p = cable(i / N), p2 = cable((i + 1) / N);
          rope.push({ geo: rod(p, p2, 0.05, 5), tint: C.rope });
          if (i % 2 === 0 && i > 0) rope.push({ geo: rod(p, [p[0], deck(i / N) + 0.02, p[2]], 0.022, 3), tint: C.rope });
        }
      }
    }
    if (planks.length) mesh(G, merge(planks), painted());
    if (wood.length) mesh(G, merge(wood), painted());
    if (rope.length) mesh(G, merge(rope), painted());
  }

  // ---- hulls --------------------------------------------------------------------------------------------------------
  // A lofted hull, bow toward -z: `len` long, `beam` wide, `depth` from its gunwale to the keel, the gunwale rising at
  // bow and stern (`sheer`). One indexed grid, so its normals are smooth; the stern closed by a fan.
  const halfBeam = hullHalfBeam;   // (pass 364) shared with a deck you board (hullDeckOutline, js/helpers.js), so it follows her
  function deckGeo(len, beam, inset = 0.25) {
    const shape = new THREE.Shape(), N = 26, zAt = t => len / 2 - t * len + (t === 1 ? inset : 0);
    for (let i = 0; i <= N; i++) { const t = i / N; shape[i ? 'lineTo' : 'moveTo'](Math.max(halfBeam(t, beam) - inset, 0.01), -zAt(t)); }
    for (let i = N; i >= 0; i--) { const t = i / N; shape.lineTo(-Math.max(halfBeam(t, beam) - inset, 0.01), -zAt(t)); }
    const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2);
    return g;
  }
  function hullGeo(len, beam, depth, sheer) {
    const N = 26, M = 16, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, z = len / 2 - t * len, b = Math.max(halfBeam(t, beam), 0.02), top = sheer * ((2 * t - 1) ** 2), deep = depth * (t > 0.8 ? 1 - (t - 0.8) * 1.6 : 1);
      for (let j = 0; j <= M; j++) { const a = -Math.PI / 2 + j / M * Math.PI; pos.push(Math.sin(a) * b, top - deep * Math.pow(Math.cos(a), 0.55), z); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const c0 = pos.length / 3; pos.push(0, sheer * 0.6 - depth * 0.3, len / 2);
    for (let j = 0; j < M; j++) idx.push(c0, j, j + 1);
    return indexed(pos, idx);
  }
  // (pass 364) A band round her side, `depth` tall under her gunwale's line: her wale, her gunwale's cap. They were hulls
  // of their own (hullGeo), a trough spanning her beam: a shallow one rose over the deck where her sheer lifts it (the
  // cap 0.85 m over the deck amidships, 1.5 m at the bow), unseen from above but cutting through the camera's line.
  // (pass 462) `gap` ([z0, z1], her local z, the bow at -z): no band across it, where a gangway comes aboard. Its
  // columns go in at the gap's edges, so the cut is exact, not a quad short or long.
  function bandGeo(len, beam, depth, sheer, gap) {
    const N = 26, pos = [], idx = [], zs = [];
    for (let i = 0; i <= N; i++) zs.push(len / 2 - i / N * len);
    if (gap) zs.push(gap[0], gap[1]);
    zs.sort((a, b) => b - a);
    for (const z of zs) {
      const t = (len / 2 - z) / len, b = Math.max(halfBeam(t, beam), 0.02), top = sheer * ((2 * t - 1) ** 2);
      pos.push(-b, top, z, -b, top - depth, z, b, top - depth, z, b, top, z);
    }
    for (let i = 0; i < zs.length - 1; i++) {
      if (gap && (zs[i] + zs[i + 1]) / 2 > gap[0] && (zs[i] + zs[i + 1]) / 2 < gap[1]) continue;
      const a = i * 4, n = a + 4;
      idx.push(a, n, a + 1, a + 1, n, n + 1);           // port side, facing out
      idx.push(a + 3, a + 2, n + 3, a + 2, n + 2, n + 3); }   // starboard side, facing out
    return indexed(pos, idx);
  }
  function indexed(pos, idx) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(pos.length / 3 * 2).fill(0), 2));
    return g;
  }
  // The deck's planks as a texture, metres in its uvs.
  let deckTex = null;
  function planksTexture(C) {
    if (deckTex) return deckTex;
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256;
    const g = cv.getContext('2d'), tones = [C.plank, C.plank2, C.plank, C.plank3].map(h => '#' + col(h).getHexString());
    for (let i = 0; i < 4; i++) { g.fillStyle = tones[i]; g.fillRect(0, i * 64, 64, 64); g.fillStyle = '#' + col(C.dark).getHexString(); g.fillRect(0, i * 64, 64, 5); }
    deckTex = new THREE.CanvasTexture(cv); deckTex.colorSpace = THREE.SRGBColorSpace; deckTex.wrapS = deckTex.wrapT = THREE.RepeatWrapping;
    deckTex.repeat.set(1 / 2.4, 1 / 2.4);   // four planks of 0.6 m in a tile
    return deckTex;
  }
  // A ship, in its own frame (bow toward -z, the deck at y 0), as a group placed at `at` facing `yaw`.
  function ship(G, S, H, seaY) {
    const C = H.colors, g = new THREE.Group(), L = S.len, B = S.beam, free = S.wreck && S.keel ? Math.min(S.keel, S.deck - seaY) : S.deck - seaY, sheer = 0.9, burnt = !!S.burning || !!S.wreck;
    const wreck = !!S.wreck;
    // (pass 436) a wreck's sides are broken down near her deck: her gangplanks come aboard over them and the camera
    // behind a player crossing one sees the deck, not a wall (tools/camera-walk.cjs)
    const side = wreck || S.junk ? 0.35 : 1.1, rise = wreck || S.junk ? 0.35 : sheer;   // (pass 444) a junk's too: her rings' gangplanks come aboard at her stern
    const hullC = wreck ? S.hull : burnt ? C.charred : S.hull, waleC = wreck ? S.wale : burnt ? C.charredWale : S.wale;
    const hull = mesh(g, hullGeo(L, B, side + free + 1.6, rise), lit(hullC, { side: THREE.DoubleSide })); hull.position.y = side;
    const gap = S.gangGap || null;   // (pass 462) a level's gangway: her wale and gunwale cap stop for it (Corvel's gangway hid the player)
    mesh(g, bandGeo(L * 1.004, B * 1.035, 0.55, rise, gap), lit(waleC)).position.y = -0.05;
    mesh(g, bandGeo(L * 1.006, B * 1.04, 0.3, rise, gap), lit(burnt ? C.charred : S.trim)).position.y = side + 0.05;   // the gunwale's cap
    const deck = mesh(g, deckGeo(L, B), lit(burnt && !wreck ? C.charredDeck : S.deckTint ?? 0xffffff, burnt && !wreck ? {} : { map: planksTexture(C) })); deck.position.y = 0.01;   // (pass 459) deckTint: her planks' own paint (a gun deck's red)
    const parts = [];
    const junk = !!S.junk, mx = S.mastX || 0;
    if (!wreck && !junk) {
      parts.push({ geo: box(0, 1.0, L / 2 - 2.3, B * 0.84, 2.0, 3.6), tint: burnt ? C.charred : S.castle });   // the stern house
      parts.push({ geo: box(0, 2.08, L / 2 - 2.3, B * 0.9, 0.18, 4.0), tint: burnt ? C.charred : S.trim });
    }
    if (!junk) for (let z = -L / 2 + 6; z <= L / 2 - 5; z += 2.8) for (const sx of [-1, 1])   // gun ports, their lids hinged open
      parts.push({ geo: box(sx * (halfBeam((L / 2 - z) / L, B) + 0.02), -0.9, z, 0.12, 0.6, 0.7), tint: C.port },
                 { geo: box(sx * (halfBeam((L / 2 - z) / L, B) + 0.18), -0.45, z, 0.06, 0.32, 0.74), tint: waleC });
    if (!wreck && !junk) {
      for (const z of [L / 2 - 3.4, L / 2 - 1.6]) for (const sx of [-1, 1]) parts.push({ geo: box(sx * B * 0.43, 1.15, z, 0.1, 0.55, 0.8), tint: burnt ? C.fireGlow : S.window });
      parts.push({ geo: box(0, 1.15, L / 2 + 0.02, B * 0.5, 0.55, 0.1), tint: burnt ? C.fireGlow : S.window });   // the stern windows
    }
    if (parts.length) mesh(g, merge(parts), painted());
    const mastH = S.mast || 19, mz = -L * (S.mastAt ?? 0.06);   // `mastAt`: the mast's share of her length from the middle toward the bow
    if (junk) {   // (pass 444) a junk: her mast and a battened lug sail, angled off her length so it reads from her deck and the sea
      const W = 9, Hs = mastH * 0.62, rows = 7, top = mastH - 0.6, ang = 0.55;
      const sail = new THREE.PlaneGeometry(W, Hs, 6, rows * 2), P = sail.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), u = (x + W / 2) / W, v = (y + Hs / 2) / Hs;
        P.setY(i, y - (1 - u) * v * Hs * 0.22);                                        // the peak high at the leech, low at the luff
        P.setZ(i, -0.45 * Math.sin(Math.PI * ((v * rows) % 1)) * (0.4 + 0.6 * Math.sin(Math.PI * u)));   // each panel bellied between its battens
      }
      sail.computeVertexNormals();
      const sg = new THREE.Group(); sg.position.set(mx, top - Hs / 2, mz); sg.rotation.y = Math.PI / 2 - ang; g.add(sg);
      mesh(sg, sail, lit(S.sail, { side: THREE.DoubleSide })).position.x = W * 0.5 - 2.6;   // a third of it forward of the mast
      const ribs = [{ geo: cyl(mx, mastH / 2, mz, 0.3, mastH, 10, 0.2), tint: S.spar }];
      sg.updateMatrix();
      for (let r = 0; r <= rows; r++) {
        const v = r / rows, y0 = -Hs / 2 + v * Hs, a = new THREE.Vector3(-2.6, y0 - v * Hs * 0.22, 0.06), b = new THREE.Vector3(W - 2.6, y0, 0.06);
        a.applyMatrix4(sg.matrix); b.applyMatrix4(sg.matrix);
        ribs.push({ geo: rod([a.x, a.y, a.z], [b.x, b.y, b.z], 0.07, 4), tint: S.spar });
      }
      mesh(g, merge(ribs), painted());
      const flag = new THREE.PlaneGeometry(2.6, 0.7, 6, 1), F = flag.attributes.position;
      for (let i = 0; i < F.count; i++) { F.setZ(i, Math.sin(F.getX(i) * 1.6) * 0.18); F.setY(i, F.getY(i) * (1 - (F.getX(i) + 1.3) / 3.4)); }
      flag.computeVertexNormals();
      const fm = mesh(g, flag, lit(S.flag, { side: THREE.DoubleSide })); fm.position.set(mx + 1.3, mastH + 0.4, mz); fm.rotation.y = Math.PI / 2;
      g.position.set(S.at[0], S.deck, S.at[1]); g.rotation.y = S.yaw + Math.PI;
      G.add(g);
      return g;
    }
    const spars = wreck ? [   // (pass 436) a broken mast, its stump splintered, the bowsprit snapped short
      { geo: cyl(0, mastH / 2, mz, 0.34, mastH, 10, 0.26), tint: S.spar },
      { geo: rod([0.1, mastH - 0.2, mz], [0.5, mastH + 1.2, mz + 0.3], 0.12), tint: S.spar },
      { geo: rod([0, 1.2, -L / 2 + 1.6], [0, 2.6, -L / 2 - 1.8], 0.16), tint: S.spar },
    ] : [
      { geo: cyl(0, mastH / 2, mz, 0.3, mastH, 10, 0.18), tint: S.spar },
      { geo: rod([-6.4, mastH - 2.6, mz], [6.4, mastH - 2.6, mz], 0.14), tint: S.spar },
      { geo: rod([-5.2, mastH - 11.6, mz], [5.2, mastH - 11.6, mz], 0.14), tint: S.spar },
      { geo: rod([0, 1.2, -L / 2 + 1.6], [0, 4.6, -L / 2 - 5.5], 0.16), tint: S.spar },   // the bowsprit
      { geo: box(0, mastH - 5.5, mz, 1.6, 0.25, 1.6), tint: S.spar },                     // the top
    ];
    // A ship the player boards (`room`) keeps no braces from the yardarms: they come down over her gangway, through the
    // camera of a player walking aboard (pass 238).
    const shroud = halfBeam((L / 2 - (mz - 2)) / L, B) - 0.3;   // (pass 329) the shrouds end on her gunwale where the mast stands, forward too
    const braces = S.room ? [] : [[[-6.3, mastH - 2.6, mz], [-B / 2 + 0.3, 1.1, mz + 1.5]], [[6.3, mastH - 2.6, mz], [B / 2 - 0.3, 1.1, mz + 1.5]]];
    if (!burnt && !wreck) for (const [a, b] of [[[0, mastH, mz], [0, 4.4, -L / 2 - 5.2]], [[0, mastH, mz], [0, 2.1, L / 2 - 0.8]], ...braces,
      [[0, mastH - 5.4, mz], [-shroud, 1.1, mz - 2]], [[0, mastH - 5.4, mz], [shroud, 1.1, mz - 2]]])
      spars.push({ geo: rod(a, b, 0.045, 4), tint: S.rope });
    mesh(g, merge(spars), painted());
    // The sail, bellied toward the bow; a broad band across it. A burnt one: rags off the upper yard.
    if (wreck) {   // (pass 436) a wreck: a rag of sail off the stump, nothing more
      const rag = new THREE.PlaneGeometry(3, 4, 3, 4), Rp = rag.attributes.position;
      for (let i = 0; i < Rp.count; i++) { const x = Rp.getX(i), y = Rp.getY(i); Rp.setZ(i, Math.sin(x * 1.3 + y) * 0.25); if (y < 0) Rp.setY(i, y + (noise(x * 1.7, 5) - 0.5) * 1.6); }
      rag.computeVertexNormals();
      mesh(g, rag, lit(S.sail, { side: THREE.DoubleSide })).position.set(0.9, mastH - 2.4, mz + 0.4);
      g.position.set(S.at[0], S.deck, S.at[1]); g.rotation.order = 'YXZ'; g.rotation.y = S.yaw + Math.PI;
      if (S.list) g.rotation.z = S.list;
      if (S.pitch) g.rotation.x = S.pitch;
      G.add(g);
      return g;
    }
    const sailH = burnt ? 3.2 : 8.6, sail = new THREE.PlaneGeometry(12, sailH, 12, 8), P = sail.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), u = x / 6, v = y / (sailH / 2);
      P.setZ(i, -(1 - u * u) * (1 - 0.35 * v * v) * (burnt ? 0.4 : 1.5) - (v + 1) * 0.15);
      P.setX(i, x * (0.86 + 0.14 * (v + 1) / 2));
      if (burnt && v < 0) P.setY(i, y + (noise(x * 0.9, 3) - 0.5) * 2.4 * (1 - v));   // a ragged lower edge
    }
    sail.computeVertexNormals();
    const sm = mesh(g, sail, lit(burnt ? C.charredSail : S.sail, { side: THREE.DoubleSide })); sm.position.set(0, mastH - 2.6 - sailH / 2 - 0.1, mz - 0.15);
    if (!burnt && S.stripe) {
      const band = new THREE.PlaneGeometry(12.06, 1.8, 12, 1), Q = band.attributes.position;
      for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i), u = x / 6, v = y / 4.3;
        Q.setZ(i, -(1 - u * u) * (1 - 0.35 * v * v) * 1.5 - (v + 1) * 0.15 - 0.03); Q.setX(i, x * (0.86 + 0.14 * (v + 1) / 2)); }
      band.computeVertexNormals();
      mesh(g, band, lit(S.stripe, { side: THREE.DoubleSide })).position.copy(sm.position);
    }
    const flag = new THREE.PlaneGeometry(2.6, 1.5, 6, 1), F = flag.attributes.position;
    for (let i = 0; i < F.count; i++) F.setZ(i, Math.sin(F.getX(i) * 1.6) * 0.18);
    flag.computeVertexNormals();
    const fm = mesh(g, flag, lit(burnt ? C.charredSail : S.flag, { side: THREE.DoubleSide })); fm.position.set(1.3, mastH + 0.6, mz); fm.rotation.y = Math.PI / 2;
    g.position.set(S.at[0], S.deck, S.at[1]); g.rotation.y = S.yaw + Math.PI;
    if (S.list) g.rotation.z = S.list;
    G.add(g);
    if (burnt) burn(G, g, S, H);
    return g;
  }
  // Fire along a burning ship's deck and up its stern house, glows over it and smoke from it, in world space.
  function burn(G, g, S, H) {
    g.updateMatrixWorld(true);
    const at = (x, y, z) => g.localToWorld(new THREE.Vector3(x, y, z)), L = S.len, B = S.beam, smoke = [];
    const spots = [[0, 0.3, L / 2 - 2.3, 4.2], [-B * 0.25, 0.2, L * 0.2, 3.4], [B * 0.2, 0.2, -L * 0.05, 3.8], [-B * 0.15, 0.2, -L * 0.28, 3.0],
                   [B * 0.28, 0.2, L * 0.36, 2.6], [0, 2.2, L / 2 - 2.3, 3.6], [0.4, 0.2, -L * 0.4, 2.4]];
    for (const [x, y, z, size] of spots) {
      const p = at(x, y, z);
      addFlame(G, p.x, p.y + size * 0.42, p.z, size, null, 0xff7a30);
      addFlame(G, p.x + 0.5, p.y + size * 0.3, p.z - 0.4, size * 0.6, null, 0xffc060);
      const glow = glowSprite(0xff8a3c, 1.3, size * 1.7, 0.4, null); glow.position.set(p.x, p.y + size * 0.6, p.z); G.add(glow);
    }
    for (const [x, z] of [[0, L / 2 - 2.3], [0, 0], [0, -L * 0.3]]) { const p = at(x, 2, z); smoke.push({ x: p.x, y: p.y, z: p.z, k: 1 }); }
    const sm = smokeMesh(smoke, st.def.atmosphere && st.def.atmosphere.smoke); sm.scale.setScalar(1); G.add(sm);
  }
  // The helm: a spoked wheel on a post, at the stern of the ship it stands on.
  function wheel(G, at, y, yaw, C, glow = 3.2) {
    const g = new THREE.Group(), parts = [];
    parts.push({ geo: box(0, 0.55, 0, 0.32, 1.1, 0.32), tint: C.beam });
    const ring = new THREE.TorusGeometry(0.62, 0.06, 6, 20); ring.translate(0, 1.25, 0.24); parts.push({ geo: ring, tint: C.wheel });
    const hub = new THREE.CylinderGeometry(0.12, 0.12, 0.2, 8); hub.rotateX(Math.PI / 2); hub.translate(0, 1.25, 0.24); parts.push({ geo: hub, tint: C.wheel });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      parts.push({ geo: rod([c * 0.1, 1.25 + s * 0.1, 0.24], [c * 0.85, 1.25 + s * 0.85, 0.24], 0.04, 5), tint: C.wheel });
    }
    const body = mesh(g, merge(parts), painted());
    g.position.set(at[0], y, at[1]); g.rotation.y = yaw;
    G.add(g);
    // Lit once the boss is down (pass 283: in the closing scene's shot of her too): a warm halo over the wheel, the way on.
    const halo = glowSprite(0xffd27a, 1.4, glow, 0.0, null); halo.position.set(at[0], y + 1.4, at[1]); G.add(halo);
    return { group: g, halo, mat: body.material };
  }
  // (pass 362) a helm's `beam`: a column of warm light `h` m tall standing on the wheel while it is lit, fading upward, seen
  // over the ship's house from anywhere on the island. One open cylinder, its fade a small canvas made once.
  let beamTex = null;
  function beam(G, at, h) {
    if (!beamTex) {
      const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64;
      const g = cv.getContext('2d'), grad = g.createLinearGradient(0, 64, 0, 0);
      grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.35, 'rgba(255,255,255,0.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 4, 64);
      beamTex = new THREE.CanvasTexture(cv); beamTex.colorSpace = THREE.SRGBColorSpace;
    }
    const geo = new THREE.CylinderGeometry(VIS.helmBeam.radius, VIS.helmBeam.radius, h, 16, 1, true); geo.translate(0, h / 2, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: beamTex, color: VIS.helmBeam.color, transparent: true, opacity: 0, depthWrite: false,
      side: THREE.DoubleSide, fog: false }));   // not additive: it must read against her white sail and the noon sky
    m.position.set(at[0], 0, at[1]); m.visible = false; G.add(m);
    return m;
  }
  function rowboat(G, x, z, yaw, seaY, C) {
    const g = new THREE.Group(); g.position.set(x, seaY + 0.1, z); g.rotation.y = yaw; G.add(g);
    mesh(g, hullGeo(5, 2.0, 0.9, 0.25), lit(C.boat, { side: THREE.DoubleSide })).position.y = 0.55;
    mesh(g, merge([{ geo: box(0, 0.42, 0.4, 1.7, 0.08, 0.35), tint: C.boatSeat }, { geo: box(0, 0.42, -0.9, 1.5, 0.08, 0.35), tint: C.boatSeat },
                   { geo: rod([-0.6, 0.5, 0.4], [-1.9, 0.0, 1.6], 0.04), tint: C.boatSeat }]), painted());
  }

  // ---- far islands and clouds ---------------------------------------------------------------------------------------
  function islands(G, list, seaY, C) {
    const haze = scene.fog ? scene.fog.color.clone() : col(0xbfdcf4);
    for (const [x, z, w, h, d, k] of list) {
      const geo = new THREE.SphereGeometry(1, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(w / 2, h, d / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col(C.island).lerp(haze, k), fog: false }));
      m.position.set(x, seaY - 0.5, z); G.add(m);
      const top = new THREE.SphereGeometry(1, 16, 5, 0, Math.PI * 2, 0, Math.PI / 3.2); top.scale(w / 2.25, h * 0.98, d / 2.25);
      const t = new THREE.Mesh(top, new THREE.MeshBasicMaterial({ color: col(C.islandTop).lerp(haze, k), fog: false }));
      t.position.set(x - w * 0.06, seaY - 0.5, z + 1.5); G.add(t);
    }
  }
  function cloudTex(seed) {
    const W = 512, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const puffs = [], n = 7;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), x = 70 + t * (W - 140) + (rnd() - 0.5) * 30, r = 52 + Math.sin(t * Math.PI) * 58 + rnd() * 18;
      puffs.push([x, H - 46 - r * 0.8 + (rnd() - 0.5) * 10, r]); }
    const shape = (dy = 0) => { g.beginPath(); for (const [x, y, r] of puffs) { g.moveTo(x + r, y + dy); g.arc(x, y + dy, r, 0, Math.PI * 2); }
      g.rect(puffs[0][0], H - 70 + dy, puffs[n - 1][0] - puffs[0][0], 26); };
    g.fillStyle = '#d6e4f4'; shape(); g.fill();
    g.save(); shape(); g.clip(); g.fillStyle = '#ffffff'; shape(-22); g.fill(); g.restore();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const cloudTexs = new Map();   // one per seed, kept for the page's life (a stage frees materials, not textures)
  function clouds(G, list) {
    for (const [x, y, z, w, seed, color] of list) {   // (pass 419) an optional colour: a storm's grey clouds
      if (!cloudTexs.has(seed)) cloudTexs.set(seed, cloudTex(seed + 1));
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexs.get(seed), color: color ?? 0xffffff, fog: false, depthWrite: false, transparent: true }));
      m.position.set(x, y, z); m.scale.set(w, w / 2, 1); m.renderOrder = -1; G.add(m);
    }
  }

  // A far fire: a glow and a plume of the clouds' puffs, darkened, drifting downwind as it rises. Unfogged, as the islands.
  function fires(G, list) {
    for (const [x, z, y, s] of list) {
      const glow = glowSprite(0xff7a30, 1.5, s * 0.9, 0.75, null); glow.material.fog = false; glow.position.set(x, y + s * 0.15, z); G.add(glow);
      for (let i = 0; i < 4; i++) {
        const seed = 10 + i;
        if (!cloudTexs.has(seed)) cloudTexs.set(seed, cloudTex(seed + 1));
        const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTexs.get(seed), color: i ? 0x5a5258 : 0x3a3034, fog: false, depthWrite: false,
          transparent: true, opacity: 0.92 - i * 0.14 }));
        m.position.set(x + i * s * 0.28, y + s * (0.35 + i * 0.42), z - i * s * 0.1); m.scale.set(s * (0.7 + i * 0.35), s * (0.45 + i * 0.12), 1); G.add(m);
      }
    }
  }

  // ---- the stage and each frame ---------------------------------------------------------------------------------------
  let st = null;   // { def, sea, ships: [{ id, group, base, fwd, hull, ... }], helm }
  const v3 = new THREE.Vector3();
  visuals.hooks.stage.push((def, b) => {
    st = null;
    const H = def.harbour;
    if (!H) return;
    const G = b.group, seaY = H.sea.y;
    st = { def, ships: [], helm: null };
    st.sea = sea(G, H.sea, shoreField(H, def));
    land(G, H, seaY);
    decks(G, H, def, seaY);
    ropeBridges(G, H, def);
    // (pass 423) sea stacks: columns of rock out in the sea, [x, z, r, top], none walked on, drawn as a land cliff (no
    // shore foam: the sea's shader sees only the land and decks)
    for (const [x, z, r, top] of H.stacks || []) shapedLand(G, H, { outline: Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2, k = 0.8 + 0.4 * hash(x + i, z - i);
      return [x + Math.cos(a) * r * k, z + Math.sin(a) * r * k]; }), top, kind: 'rock', stack: true }, seaY);
    if (H.columns && H.columns.crowns) crowns(G, H, def);
    let foam = 0;   // (review, pass 436) the foam's slots go to the sailing ships first; a wreck has one only if any are left
    const order = (H.ships || []).map((S, i) => i).sort((a, b) => !!H.ships[a].wreck - !!H.ships[b].wreck);
    const slot = new Map(order.map(i => [i, foam++]));
    (H.ships || []).forEach((S, i) => {
      const g = ship(G, S, H, seaY), fwd = new THREE.Vector3(Math.sin(S.yaw), 0, Math.cos(S.yaw));
      const along = Math.abs(fwd.x) > Math.abs(fwd.z), hull = st.sea.hulls[slot.get(i)];   // the sea's foam knows the first MAX_HULLS
      if (hull) hull.set(S.at[0], S.at[1], along ? S.len / 2 : S.beam / 2, along ? S.beam / 2 : S.len / 2);
      st.ships.push({ id: S.id, group: g, base: g.position.clone(), fwd, hull, hx: S.at[0], hz: S.at[1], bob: !S.burning && !S.room && !S.wreck, seed: i * 1.7 });
    });
    for (const [x, z, yaw] of H.boats || []) rowboat(G, x, z, yaw, seaY, H.colors);
    if (H.pieces && typeof BAKED !== 'undefined') pieces(G, H);
    if (H.islands) islands(G, H.islands, seaY, H.colors);
    if (H.clouds) clouds(G, H.clouds);
    if (H.fires) fires(G, H.fires);
    const helm = def.story && def.story.helm;
    if (helm) {
      const S = (H.ships || []).find(s => s.id === helm.ship), on = st.ships.find(s => s.id === helm.ship);
      on.group.updateMatrixWorld(true);
      const local = on.group.worldToLocal(new THREE.Vector3(helm.at[0], S.deck, helm.at[1]));   // on the ship: it sails with her
      st.helm = wheel(on.group, [local.x, local.z], 0, 0, H.colors, helm.glow);
      st.helm.ring = helm.ring || 0; st.helm.ringT = Infinity; st.helm.local = local;
      st.helm.beam = helm.beam ? beam(on.group, [local.x, local.z], helm.beam) : null;
      st.helm.halo.removeFromParent(); on.group.add(st.helm.halo); st.helm.halo.position.set(local.x, 1.5, local.z);
    }
    camera.far = Math.max(camera.far, H.far || 420); camera.updateProjectionMatrix();
  });
  visuals.hooks.beforeDraw.push(() => {
    if (!st || typeof Game === 'undefined' || Game.level !== st.def) return;
    const t = vTime.value, sail = typeof storyRun !== 'undefined' ? storyRun.sail : null;
    for (let i = 0; i < st.ships.length; i++) {
      const s = st.ships[i], d = sail && sail.ship === s.id ? sail.offset : 0;
      s.group.position.set(s.base.x + s.fwd.x * d, s.base.y + (s.bob ? Math.sin(t * 0.9 + s.seed) * 0.06 : 0), s.base.z + s.fwd.z * d);
      if (s.bob) s.group.rotation.z = Math.sin(t * 0.7 + s.seed) * 0.012;
      if (s.hull) { s.hull.x = s.hx + s.fwd.x * d; s.hull.y = s.hz + s.fwd.z * d; }
    }
    const lit = !!st.helm && typeof storyRun !== 'undefined' && storyRun.active() && storyRun.run.done;
    if (st.helm) {
      const k = Math.sin(t * 3);
      st.helm.halo.material.opacity = lit ? 0.55 + k * 0.15 : 0;
      // (pass 362) the wheel itself burns warm while lit, so it reads in noon light too
      st.helm.mat.emissive.setHex(VIS.helmBeam.color); st.helm.mat.emissiveIntensity = lit ? VIS.helmBeam.wheel * (0.85 + 0.15 * k) : 0;
      if (st.helm.beam) { st.helm.beam.visible = lit && !sail; st.helm.beam.material.opacity = VIS.helmBeam.opacity * (0.85 + 0.15 * k); }
    }
    // (pass 362) a helm with a `ring`: while lit and moored, a warm ring swells on the deck round the wheel every
    // VIS.helmRing.every s (under 1 Hz), where to stand
    if (lit && st.helm.ring && !sail && (st.helm.ringT += Game.renderDt || 0) >= VIS.helmRing.every) {
      st.helm.ringT = 0;
      const w = st.helm.group.parent.localToWorld(v3.copy(st.helm.local));
      groundFx.ring(w.x, w.z, st.helm.ring, VIS.helmRing.color, VIS.helmRing.peak, w.y + 0.02);
    }
  });
  return { get state() { return st; } };
})();

late.register({ get seaDress() { return seaDress; } });
export { seaDress };
