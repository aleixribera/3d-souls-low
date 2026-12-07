'use strict';
// ============================================================================
// Aurel: Hollis's golden port (pass 433; docs/story/aurel-progress.md, island recipe step 2)
// ============================================================================
// The island's one idea is the gilt (js/gilt.js): what holds still turns to gold. Stand still in a fight and gold climbs
// you; hold a foe still and it takes him, and a gilded foe shatters at the next blow. Water washes it off: the fountains.
// x east, z north. One road inland and up, away from the sea, through a desert port of white plaster, ochre stone and gold:
//   The quay (y 0)            you land at the golden quay on the south shore; the city climbs away north to the domes.
//   The customs court (0)     through the customs street; the Coin Merchant in his booth.
//   The spice souk (0)        a bend of the market streets.
//   The square of statues (3) up a short stair: the gilded citizens who stopped, and a Guard among them.
//   The Mint yard (3)         the Mint-Master; checkpoint 1 on the way out.
//   The bazaar (6)            up again, the covered bazaar; the narrow way (a fight in the street) to
//   The caravan court (6)     its fountain the first water.
//   The dome stair (6-14)     up to a landing (10), then to the terrace of domes (14).
//   The palace gate (14)      checkpoint 2.
//   The courtyard (15)        the Governor's courtyard of fountains: Hollis.
// Fight places are named spots (`SPOTS`); who stands in them is AUREL_FOES (js/levels/aurel-foes.js), keyed by spot id.
// Loaded after js/levels/aurel-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS), before
// js/data/levels.js.
const AUREL = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, S0 = Math.sin, C0 = Math.cos, PI = Math.PI;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  // A place's outline: an uneven round (cx, cz), radii rx and rz turned by rot, each corner pushed in or out by smooth
  // noise of its own seed (counter-clockwise): no two the same shape (as Hushfall's pillar tops).
  const blob = ([cx, cz], [rx, rz], rot, seed, n = 14) => Array.from({ length: n }, (_, i) => {
    const a = 2 * PI * i / n + 0.1 * S0(seed * 1.7 + i * 2.3), k = 1 + 0.09 * S0(seed + 3 * a) + 0.06 * S0(seed * 2.1 + 5 * a);
    const lx = C0(a) * rx * k, lz = S0(a) * rz * k;
    return [r3(cx + lx * C0(rot) - lz * S0(rot)), r3(cz + lx * S0(rot) + lz * C0(rot))];
  });
  const inPoly = (P, x, z) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) k = !k; } return k; };
  // (a place is round its centre: metre steps, then quarters)
  const exitAt = (P, x, z, ux, uz) => { let t = 0; for (const st of [1, 0.25]) while (inPoly(P, x + ux * (t + st), z + uz * (t + st)) && t < 200) t += st; return t; };
  const grow = (P, g) => { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
    return P.map(([x, z]) => { const d = Math.hypot(x - c[0], z - c[1]) || 1; return [r3(x + (x - c[0]) / d * g), r3(z + (z - c[1]) / d * g)]; }); };

  // ---- The palette (plan "The road"): hard noon, ochre sandstone, white plaster, blue tile, gold on all that holds still ----
  const paving = { floor: 0xc8a878, wall: 0xe0d4bc }, sandstone = { floor: 0xb89466, wall: 0xd8c8a8 }, tile = { floor: 0x9aa4a8, wall: 0xe8dcc4 };
  const quayStone = { floor: 0xa89474, wall: 0xc8b898 }, court = { floor: 0xe0d0b0, wall: 0xf0e4cc };
  const W_ = 'wall', R_ = 'rail', railHeight = 0.9, railGuard = 3;

  // ---- The places, in the order you walk them: centre, radii, turn, noise seed, floor height, look ----
  const PLACES = [
    { id: 'quay', c: [0, 0], r: [30, 15], rot: 0.08, seed: 11, y: 0, look: quayStone, sea: true },
    { id: 'customs', c: [-18, 52], r: [17, 12], rot: 0.5, seed: 12, y: 0, look: paving },
    { id: 'souk', c: [14, 90], r: [16, 11], rot: -0.4, seed: 13, y: 0, look: sandstone },
    { id: 'square', c: [2, 136], r: [25, 18], rot: 0.15, seed: 14, y: 3, look: paving },
    { id: 'mint', c: [50, 176], r: [24, 18], rot: -0.3, seed: 15, y: 3, look: sandstone },
    { id: 'bazaar', c: [28, 222], r: [17, 11], rot: 0.6, seed: 16, y: 6, look: tile },
    { id: 'caravan', c: [80, 256], r: [21, 16], rot: -0.2, seed: 17, y: 6, look: sandstone },
    { id: 'landing', c: [80, 300], r: [14, 10], rot: 0.3, seed: 18, y: 10, look: paving },
    { id: 'terrace', c: [50, 338], r: [24, 16], rot: -0.45, seed: 19, y: 14, look: tile },
    { id: 'gate', c: [28, 374], r: [14, 9], rot: 0.2, seed: 20, y: 14, look: paving },
  ].map(P => ({ ...P, outline: blob(P.c, P.r, P.rot, P.seed) }));
  const PL = Object.fromEntries(PLACES.map(P => [P.id, P]));
  // The Governor's courtyard of fountains: wider than deep, its colonnade's corners cut, open to the sky (Hollis, 3.5 m,
  // and his hanging cuts want room to step out of their lines).
  const COURT = { id: 'court', c: [24, 420], y: 15, look: court,
    outline: [[-6, 400], [12, 398], [38, 398], [54, 402], [60, 416], [56, 434], [40, 442], [10, 442], [-6, 436], [-12, 420]] };
  const WASH = [[8, 410, 2.6], [42, 410, 2.6], [8, 432, 2.6], [42, 432, 2.6]];   // its four pools (the gilt's `wash`)

  const rooms = [], ramps = [], land = [];
  // The rock under the raised floors: the sea's shader sees only a few shores, so one plateau per height (the hull of
  // that height's floors, grown a little), not a piece under each floor. `rise[y]`: the corners standing at y.
  const rise = {}, raise = (y, pts) => { if (y > 0) (rise[y] = rise[y] || []).push(...pts); };
  const hull = P => { const Q = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = []; for (const p of Q) { while (lo.length > 1 && x(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of Q.reverse()) { while (hi.length > 1 && x(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    return [...lo.slice(0, -1), ...hi.slice(0, -1)]; };
  const room = (id, outline, y, look, edges, o = {}) => rooms.push({ id, outline, y, open: true, ...look, edges, railHeight, railGuard, height: 8, ...o });
  for (const P of PLACES) {
    const edges = P.sea ? P.outline.map((p, i) => { const q = P.outline[(i + 1) % P.outline.length]; return (p[1] + q[1]) / 2 < P.c[1] - 3 ? R_ : W_; }) : W_;
    room(P.id, P.outline, P.y, P.look, edges);
    raise(P.y, P.outline);
  }
  room('court', COURT.outline, COURT.y, COURT.look, W_, { height: 10 });
  raise(COURT.y, COURT.outline);

  // ---- The streets: from place A to place B, `w` m wide, along the line between their centres (`side` m off it) ----
  // A flat piece at each end running into its place, a stair between where the heights differ, all turned along the
  // line, walled both sides (the houses front them). Returns its ends, its outline and its middle, for spots and ways.
  const STREETS = [];
  const street = (id, A, B, w, o = {}) => {
    const dx = B.c[0] - A.c[0], dz = B.c[1] - A.c[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    const tA = exitAt(A.outline, A.c[0], A.c[1], ux, uz), tB = L - exitAt(B.outline, B.c[0], B.c[1], -ux, -uz), turn = Math.atan2(uz, ux);
    const at = t => [A.c[0] + ux * t, A.c[1] + uz * t];
    const piece = (pid, t0, t1, look) => { const [cx, cz] = at((t0 + t1) / 2), h = (t1 - t0) / 2;
      return { id: pid, rect: [cx - h, cx + h, cz - w / 2, cz + w / 2].map(r3), turn: r3(turn), ...look }; };
    // Call: each end runs IN m into its place (o.in): where a place's curved rim met a street's side at a graze, its wall
    // stood inside the street (the data check, pass 433); those two streets run further in, where the others' walls would.
    const IN = o.in || 3, look = o.look || paving;
    const flat = (pid, t0, t1, y) => { const R = { ...piece(pid, t0, t1, look), y, open: true, height: 7.8, edges: { n: W_, s: W_, e: 'open', w: 'open' }, railHeight, railGuard };
      rooms.push(R); raise(y, turnedCorners(R.rect, R.turn)); };
    if (A.y === B.y) flat(id, tA - IN, tB + IN, A.y);
    else {
      const run = Math.abs(B.y - A.y) / 0.42, mid = (tA + tB) / 2, r0 = Math.max(tA + 1, mid - run / 2), r1 = Math.min(tB - 1, mid + run / 2);
      flat(`${id}-a`, tA - IN, r0, A.y); flat(`${id}-b`, r1, tB + IN, B.y);
      ramps.push({ ...piece(id, r0, r1, look), axis: 'x', from: A.y, to: B.y, stairs: true, height: 7.8, edges: { n: W_, s: W_ } });
      land.push({ outline: grow(turnedCorners(piece(id, r0, r1, look).rect, turn), 1), top: Math.min(A.y, B.y) - 0.1 - 0.01 * (land.length % 2), kind: 'rock' });   // two stairs' ground on one height overlap: a cm apart
    }
    const corners = t => { const [x, z] = at(t); return [[r3(x - nx * w / 2), r3(z - nz * w / 2)], [r3(x + nx * w / 2), r3(z + nz * w / 2)]]; };
    const [p0, p1] = corners(tA), [q0, q1] = corners(tB);
    const S = { id, from: at(tA).map(r3), to: at(tB).map(r3), dir: [ux, uz], w, outline: [p0, q0, q1, p1], mid: at((tA + tB) / 2).map(r3), line: [at(tA - 3), at(tB + 3)] };
    STREETS.push(S);
    return S;
  };
  const ST = {
    'quay-customs': street('st-quay-customs', PL.quay, PL.customs, 15),
    'customs-souk': street('st-customs-souk', PL.customs, PL.souk, 15),
    'souk-square': street('st-souk-square', PL.souk, PL.square, 15, { in: 5 }),
    'square-mint': street('st-square-mint', PL.square, PL.mint, 16, { in: 6 }),
    'mint-bazaar': street('st-mint-bazaar', PL.mint, PL.bazaar, 15, { look: tile }),
    alley: street('st-alley', PL.bazaar, PL.caravan, 9, { look: sandstone }),   // the narrow way, a fight in it
    'caravan-landing': street('st-caravan-landing', PL.caravan, PL.landing, 15),
    'landing-terrace': street('st-landing-terrace', PL.landing, PL.terrace, 15),
    'terrace-gate': street('st-terrace-gate', PL.terrace, PL.gate, 14, { look: tile, in: 4 }),
    'gate-court': street('st-gate-court', PL.gate, COURT, 14, { look: court }),
  };

  const ISLAND = [[-60, -8], [60, -8], [90, 60], [140, 200], [140, 470], [-50, 470], [-60, 200], [-70, 60]];
  // ---- The city's houses: laid out by the code below, which is slow to run (every simulation a test builds runs each
  // level's script), so its result is baked into js/levels/aurel-houses.js (`node tools/aurel-houses.cjs` writes it;
  // tests/aurel-blockout.cjs fails when it no longer matches). AUREL_REBAKE set runs the layout itself.
  const layout = () => {
    // ---- Houses: every place and street fronted by the city (js/town.js draws them flat-roofed, white and ochre, some domed) ----
    const box4 = H => turnedCorners(H.rect, H.turn || 0);
    // (load cost: no allocation; every house is tested against its neighbours) two turned boxes are apart when one of
    // their eight sides separates them
    const sep = (P, A, B) => { for (let i = 0; i < 4; i++) {
      const p = P[i], q = P[(i + 1) & 3], ax = q[1] - p[1], az = p[0] - q[0], L = Math.hypot(ax, az) * 0.05;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (let k = 0; k < 4; k++) { const u = A[k][0] * ax + A[k][1] * az, v = B[k][0] * ax + B[k][1] * az;
        if (u < a0) a0 = u; if (u > a1) a1 = u; if (v < b0) b0 = v; if (v > b1) b1 = v; }
      if (a1 <= b0 + L || b1 <= a0 + L) return true; } return false; };
    const apart = (A, B) => sep(A, A, B) || sep(B, A, B);
    const pb = P => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [x, z] of P) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return [x0, x1, z0, z1]; };
    // As Corvel's (pass 264/309): a house is kept where none of its points falls on a floor and it meets no kept house.
    // Kept houses by a coarse grid of cells (load cost: a house is tested only against the kept houses in its cells).
    const CELL = 24, grid = new Map(), cellsOf = B => { const out = []; for (let i = Math.floor(B[0] / CELL); i <= Math.floor(B[1] / CELL); i++) for (let j = Math.floor(B[2] / CELL); j <= Math.floor(B[3] / CELL); j++) out.push(i * 1000 + j); return out; };
    const keepQ = (Q, QB) => { for (const c of cellsOf(QB)) { if (!grid.has(c)) grid.set(c, []); grid.get(c).push([Q, QB]); } };
    const clash = (Q, QB) => { for (const c of cellsOf(QB)) for (const [K, KB] of grid.get(c) || []) if (KB[0] <= QB[1] && KB[1] >= QB[0] && KB[2] <= QB[3] && KB[3] >= QB[2] && !apart(K, Q)) return true; return false; };
    const fit = (list, solid, keep = []) => {
      const bounds = solid.map(R => R.outline ? pb(R.outline) : R.turn ? pb(turnedCorners(R.rect, R.turn)) : R.rect);
      for (const K of keep) { const Q = box4(K); keepQ(Q, pb(Q)); }
      return list.flatMap(H0 => {
        for (const H of H0.tries || [H0]) {
          const Q = box4(H), [cx, cz] = [(H.rect[0] + H.rect[1]) / 2, (H.rect[2] + H.rect[3]) / 2];
          const pts = [...Q.map(([x, z]) => [x + (cx - x) * 0.04, z + (cz - z) * 0.04]), ...Q.map(([x, z], i) => [(x + Q[(i + 1) % 4][0]) / 2 * 0.96 + cx * 0.04, (z + Q[(i + 1) % 4][1]) / 2 * 0.96 + cz * 0.04]), [cx, cz]];
          const f = CONFIG.houses.face, grown = [H.rect[0] - f, H.rect[1] + f, H.rect[2] - f, H.rect[3] + f];
          const faces = solid.filter((R, i) => rectAnd(bounds[i], grown));
          if (!faces.length) continue;
          const P = pb(pts), QB = pb(Q), e = 1e-6, meets = (b, B) => b[0] <= B[1] + e && b[1] >= B[0] - e && b[2] <= B[3] + e && b[3] >= B[2] - e;
          const under = solid.filter((R, i) => meets(bounds[i], P));
          if (!pts.some(([x, z]) => insideRooms(under, x, z, 0)) && !clash(Q, QB)) {
            if (H.y === undefined) H.y = Math.min(...faces.map(R => R.y || 0)) - 0.1;
            keep.push(H); keepQ(Q, QB); return [H];
          }
        }
        return [];
      });
    };
    const lineOf = (pts, side, depth, lots, eaves, extra = {}) => pts.slice(1).flatMap((b, i) => {
      const a = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = uz * side, nz = -ux * side;
      const turn = Math.atan2(uz, ux), out = [];
      for (let s0 = 0, k = 0; s0 < len - 1.5; k++) {
        const w = Math.min(lots[k % lots.length], len - s0), tries = [];
        // (load cost: level code runs in every simulation a test builds) a few tries a lot, not Corvel's every metre
        for (const [t0, t1] of [[0, 0], [1.5, 1.5]]) {
          if (w - t0 - t1 < 3) continue;
          for (const d of [depth, depth - 5, 5]) {
            const m = s0 + t0 + (w - t0 - t1) / 2, cx = a[0] + ux * m + nx * d / 2, cz = a[1] + uz * m + nz * d / 2, hw = (w - t0 - t1) / 2;
            tries.push({ rect: [cx - hw, cx + hw, cz - d / 2, cz + d / 2], turn, eaves: eaves[k % eaves.length], ridge: 'x', ...((k * 7 + i * 3) % 5 === 0 ? { dome: true } : {}), ...extra });
          }
        }
        out.push({ tries }); s0 += w;
      }
      return out;
    });
    const around = (pts, c, depth, lots, eaves, extra = {}) => pts.slice(1).flatMap((b, i) => {
      const a = pts[i], ux = b[0] - a[0], uz = b[1] - a[1], mx = (a[0] + b[0]) / 2 - c[0], mz = (a[1] + b[1]) / 2 - c[1];
      return lineOf([a, b], uz * mx - ux * mz >= 0 ? 1 : -1, depth, lots, eaves, extra);
    });
    const solid = [...rooms.map(R => ({ outline: R.outline, rect: R.rect, turn: R.turn, y: R.y || 0 })),
      ...ramps.map(R => ({ rect: R.rect, turn: R.turn, y: Math.min(R.from, R.to), ramp: true }))];
    const ring = P => [...P.outline, P.outline[0]];
    // a street's side (lineOf's `side` k): its line moved out to that wall, half its width off its middle
    const edge = (S, k) => S.line.map(([x, z]) => [x + k * S.dir[1] * S.w / 2, z - k * S.dir[0] * S.w / 2]);
    const LOTS = [7, 6, 8, 6.5], EAVES = [8, 10, 7, 11, 9];
    // Minarets: tall slim towers on the rims of the places, seen from the places before them; each tried round its
    // place's rim from `a` until one stands clear (fitted like the houses: it faces the place, meets no house).
    const minaret = (P, a, h) => ({ tries: Array.from({ length: 12 }, (_, k) => {
      const t = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.18, ux = C0(t), uz = S0(t), d = exitAt(P.outline, P.c[0], P.c[1], ux, uz) + 2.6;
      const x = r3(P.c[0] + ux * d), z = r3(P.c[1] + uz * d);
      return { kind: 'tower', minaret: true, rect: [x - 2.2, x + 2.2, z - 2.2, z + 2.2], eaves: h, turn: r3(t) };
    }) });
    const houses = fit([
      minaret(PL.souk, 0.6, 26), minaret(PL.square, 2.6, 24), minaret(PL.mint, 0.3, 28), minaret(PL.caravan, 0.2, 30),
      minaret(PL.terrace, 0.0, 34), minaret(PL.gate, 2.8, 26), minaret(COURT, 0.5, 30),
      // the streets first: their walls are the city's frontage, the places' deep houses fill in behind
      ...STREETS.flatMap(S => [1, -1].flatMap(k => lineOf(edge(S, k), k, 14, LOTS, EAVES))),
      ...PLACES.filter(P => !P.sea).flatMap(P => around(ring(P), P.c, 14, LOTS, EAVES)),
      ...around(PL.quay.outline.filter(p => p[1] > PL.quay.c[1] - 2), PL.quay.c, 10, [8, 7], [6, 7.5], { stone: true }),   // the quay's warehouses, low
      ...around([...COURT.outline, COURT.outline[0]], COURT.c, 14, [9, 8], [13, 15, 12], { palace: true }),
    ], solid);
    // Every house stands on the ground under the city, its roof where it was: no house hangs over the drop behind a
    // raised place (its front's doors and shops start at the floor it faces: js/town.js).
    // Call (pass 433, the glitch sweep's z-fight): the foot a hair under the street ground and the plateaus (-0.1, -0.13),
    // and the roofs a few cm off the walls' tops and off each neighbour's, so no two faces share a plane.
    const onTop = e => [0, 0.8].some(f => Math.abs(((e - f) % 1 + 1) % 1) < 0.01 || Math.abs(((e - f) % 1 + 1) % 1 - 1) < 0.01);   // a wall's top (y + 8, a street's y + 7.8)
    houses.forEach((H, i) => { H.eaves = r3(H.eaves + H.y + 0.16 + 0.02 * (i % 4)); if (onTop(H.eaves)) H.eaves = r3(H.eaves + 0.03); H.y = -0.15;
      H.rect = [r3(H.rect[0] + 0.04), r3(H.rect[1] - 0.04), r3(H.rect[2] + 0.04), r3(H.rect[3] - 0.04)]; });   // its fronts a hair behind a room's wall face, not on it
    for (const H of houses) H.flat = true;   // the whole city flat-roofed (js/town.js flatRoof)
    return houses;
  };
  const houses = typeof AUREL_HOUSES === 'function' && !(typeof AUREL_REBAKE !== 'undefined' && AUREL_REBAKE) ? AUREL_HOUSES() : layout();


  // ---- Props: the port's goods, the market's stalls, the palms ----
  const props = [
    { kind: 'crates', x: -18, z: -4, yaw: 0.2 }, { kind: 'barrels', x: 16, z: 2, yaw: 0.6 }, { kind: 'loot', x: 6, z: 6, yaw: 0.1 }, { kind: 'crane', x: 18, z: -6, yaw: PI },
    { kind: 'palm', x: -20, z: 4 }, { kind: 'palm', x: 21, z: 5 },
    { kind: 'awningStall', x: -28, z: 50, yaw: 1.2, color: 0 }, { kind: 'cart', x: -6, z: 58, yaw: 0.4 },
    { kind: 'awningStall', x: 24, z: 86, yaw: -1.6, color: 1 }, { kind: 'awningStall', x: 4, z: 94, yaw: 1.4, color: 2 }, { kind: 'barrels', x: 18, z: 86, yaw: 0.3 },
    { kind: 'palm', x: -16, z: 130, y: 3 }, { kind: 'palm', x: 20, z: 146, y: 3 },
    { kind: 'cart', x: 64, z: 168, yaw: 0.8, y: 3 }, { kind: 'loot', x: 38, z: 184, yaw: 0.3, y: 3 }, { kind: 'crates', x: 62, z: 170, yaw: 0.5, y: 3 },
    { kind: 'awningStall', x: 16, z: 220, yaw: 2.2, color: 3, y: 6 }, { kind: 'awningStall', x: 38, z: 220, yaw: -0.9, color: 0, y: 6 },
    { kind: 'cart', x: 92, z: 250, yaw: 1.1, y: 6 }, { kind: 'palm', x: 66, z: 262, y: 6 }, { kind: 'barrels', x: 96, z: 262, yaw: 0.2, y: 6 },
    { kind: 'palm', x: 40, z: 344, y: 14 }, { kind: 'palm', x: 62, z: 330, y: 14 },
    // the Governor's court: palms along its colonnade between the pools, his gold heaped by its sides (the fight's
    // middle stays open; a fresh reader found the court the plainest frame of the island)
    ...[[-4, 410], [-4, 432], [54, 412], [52, 430], [18, 438], [32, 438]].map(([x, z]) => ({ kind: 'palm', x, z, y: 15 })),
    { kind: 'loot', x: -2, z: 426, yaw: 0.6, y: 15 }, { kind: 'loot', x: 52, z: 421, yaw: -0.5, y: 15 }, { kind: 'barrels', x: -8, z: 421, yaw: 0.2, y: 15 },
  ];

  // ---- The sea, the land ----
  land.push({ outline: ISLAND, top: -0.03, kind: 'rock' });
  // (its top a little under the houses' ground storey's, which stand on the sea-level ground: never one plane)
  for (const [y, pts] of Object.entries(rise)) land.push({ outline: grow(hull(pts), 1.5).map(p => p.map(r3)), top: r3(+y - 0.13), kind: 'rock' });

  // ---- Fight spots (AUREL_FOES fills them) ----
  // at: the spot's centre; y its floor; r its clear radius; trigger the ground that wakes it; from where the player comes
  // in (foes face it); way: the way on, lit once it is won (its line across the next street's mouth, 3 m into the place).
  const way = (S, w) => ({ x: r3(S.from[0] - S.dir[0] * 3), z: r3(S.from[1] - S.dir[1] * 3), along: r3(Math.atan2(S.dir[0], -S.dir[1])), width: w });
  const placeSpot = (id, P, inS, outS, o = {}) => ({ id, at: P.c, y: P.y, r: 14, from: inS ? inS.to : [P.c[0], P.c[1] - 10], trigger: P.outline, way: way(outS, outS.w + 3), ...o });
  const lanternOn = (S, back = 4) => ({ x: r3(S.from[0] - S.dir[0] * back), z: r3(S.from[1] - S.dir[1] * back), yaw: r3(Math.atan2(S.dir[0], S.dir[1])) });
  const SPOTS = [
    placeSpot('quay', PL.quay, null, ST['quay-customs'], { at: [0, 2] }),
    placeSpot('customs', PL.customs, ST['quay-customs'], ST['customs-souk']),
    placeSpot('souk', PL.souk, ST['customs-souk'], ST['souk-square']),
    placeSpot('square', PL.square, ST['souk-square'], ST['square-mint'], { r: 18 }),
    placeSpot('mint', PL.mint, ST['square-mint'], ST['mint-bazaar'], { r: 18, lantern: lanternOn(ST['mint-bazaar'], 3.5) }),   // (pass 457, note 6) at the stair's foot, where every way up passes
    placeSpot('bazaar', PL.bazaar, ST['mint-bazaar'], ST.alley),
    { id: 'alley', at: ST.alley.mid, y: 6, r: 7, from: ST.alley.from, trigger: ST.alley.outline, way: { x: r3(ST.alley.to[0] + ST.alley.dir[0] * 2), z: r3(ST.alley.to[1] + ST.alley.dir[1] * 2), along: r3(Math.atan2(ST.alley.dir[0], -ST.alley.dir[1])), width: 16 } },
    placeSpot('caravan', PL.caravan, ST.alley, ST['caravan-landing'], { r: 16 }),
    placeSpot('landing', PL.landing, ST['caravan-landing'], ST['landing-terrace'], { r: 10 }),
    placeSpot('terrace', PL.terrace, ST['landing-terrace'], ST['terrace-gate'], { r: 16 }),
    placeSpot('gate', PL.gate, ST['terrace-gate'], ST['gate-court'], { r: 10, lantern: lanternOn(ST['gate-court']) }),
  ];

  const KIND = { hireling: 'auHireling', guard: 'auGuard', dancer: 'auDancer', merchant: 'auMerchant', mint: 'auMintMaster' };
  const fill = typeof AUREL_FOES !== 'undefined' ? AUREL_FOES : {};
  const zoneOf = S => {
    const F = fill[S.id] || { foes: [{ kind: 'hireling', at: [0, 4] }] }, toward = face(S.at[0], S.at[1], S.from);
    const fx = -S0(toward), fz = -C0(toward), sx = -fz, sz = fx;   // ahead (away from the way in) and to its left
    const enemies = F.foes.map(f => {
      const [s, a] = f.at || [0, 0], x = r3(S.at[0] + sx * s + fx * a), z = r3(S.at[1] + sz * s + fz * a);
      return { enemy: KIND[f.kind], spawn: { x, z, y: S.y, yaw: r3(face(x, z, S.from)) }, ...(f.variant ? { variant: f.variant } : {}) };
    });
    return { id: `au-${S.id}`, might: F.might || { damage: 1.0, health: 1.0 }, view: { distance: S.r >= 16 ? 1.2 : 1 }, trigger: S.trigger, way: S.way,
      ...(S.lantern ? { lantern: S.lantern } : {}), floor: S.y, why: (F.why || `a stand-in at the ${S.id}`).slice(0, 90), enemies };
  };
  const HOLLIS = [25, 15, 428];
  const courtWay = { x: 25, z: 441, along: 'x', width: 8 };
  // Tier 3 (STORY "The order"): Hushfall's Warden took 3-6 tries; Hollis a few more (story.tries).
  const hollisZone = { id: 'au-hollis', might: { damage: 0.8, health: 2.0, pace: 1.3, rest: 1.8, chain: 1.8 }, view: { distance: 1.3 }, trigger: COURT.outline, floor: 15,
    way: courtWay, why: 'Hollis in his courtyard of fountains, at the top of the city',
    enemies: [{ enemy: 'hollis', spawn: { x: HOLLIS[0], y: HOLLIS[1], z: HOLLIS[2], yaw: r3(face(HOLLIS[0], HOLLIS[2], [24, 400])) } }] };

  // Hard desert noon: a high white sun, deep blue shadows, a pale hot sky; the gold everywhere catches it.
  const atmosphere = { background: 0xf0dcb0, fog: 0xead8b4, fogDensity: 0.0024,
    moon: { color: 0xfff0d0, intensity: 3.4, position: [40, 70, -30] }, ambient: { color: 0x9cb0d8, intensity: 1.3 },
    hemi: { sky: 0xb8d4f4, ground: 0x8a6a40, intensity: 0.7 }, exposure: 0.58, rim: 0xfff0c8,
    front: { color: 0xc8d8f8, intensity: 0.8 },
    grade: { shadowTint: [0.82, 0.9, 1.2], highlightTint: [1.08, 1.0, 0.88], saturation: 1.15 },
    sky: { zenith: 0x3a7ad0, sun: 0xfff4d0, sunDir: [0.3, 0.8, -0.4] }, embers: 0, dust: 0.08,
    surface: { moss: 0.02, grime: 0.3 }, banners: [0xc0302a, 0x2a5ab0] };
  // The city's houses (js/town.js `desert`): white and ochre plaster, flat roofs behind parapets, blue and gold domes.
  const townLook = { desert: true, plaster: [0xe8dcc4, 0xe0c89c, 0xd8b88a, 0xf0e4d0, 0xd4a878, 0xe4d0b0], roof: [0x2a5ab0, 0xd8a640, 0x2a8a9a, 0xe0b050],
    timber: [0x6a4a2a, 0x5a3a24], patterns: ['ends'], oriels: 0, dormers: 0,
    shops: { ground: [0xd8c8a8, 0xe0c890, 0xc8b490], paint: [0x2a5ab0, 0x2a8a9a, 0xb83a2a, 0xd8a640], awnings: [0xc0302a, 0x2a5ab0, 0xe8b030, 0x2a9090], awning: 0.6 } };

  const start = { x: -2, z: -8 };
  const spotList = SPOTS.map(S => {
    const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]) || 1, ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
    return { id: S.id, at: S.at, y: S.y, r: S.r, from: S.from.map(r3), shot: [r3(S.at[0] + ux * 9), S.y + 4, r3(S.at[1] + uz * 9)] };
  }).concat([{ id: 'hollis', at: [HOLLIS[0], HOLLIS[2]], y: 15, r: 16, from: [24, 402], shot: [24, 19, 400] }]);
  const courtIn = ST['gate-court'].to;
  return {
    id: 'aurel', layout: 'rooms', alert: true, cull: true, wakeZones: true,
    turns: { at: 1, fighters: 3 },
    name: 'Aurel',
    description: 'Hollis\'s golden port, inland and up to his courtyard of fountains. What holds still turns to gold.',
    help: 'Keep moving: standing still in a fight gilds you. Hold a foe still and the gold takes him; the next blow shatters him. Water washes gold off.',
    wallHeight: 8, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, townLook, rooms, ramps, blocks: [], houses, props,
    harbour: {
      sea: { y: -1.6, shallow: 0x5ad0d0, mid: 0x2a9ac8, deep: 0x1a5ca8, foam: 0xffffff, mark: 0xe0f6ff, marks: 0.3, centre: [0, -80], size: 1200, fade: [180, 520] },
      land,
      fires: [[420, 140, 18, 8]],
      islands: [[-260, -260, 70, 22, 30, 0.4], [280, -220, 60, 18, 26, 0.5], [-320, 120, 90, 30, 40, 0.4]],
      clouds: [[-120, 110, -200, 140, 0], [200, 120, -260, 160, 1], [300, 100, 200, 150, 2]],
      colors: { wall: 0xc8b898, weed: 0x6a8a5a, coping: 0xe0d0b0, rock: 0xc89a64, rock2: 0xb88a58, rock3: 0xd8aa74, grass: 0x9a9a5a,
        plank: 0x9a6a40, plank2: 0x8a5c36, plank3: 0xa8764a, dark: 0x3a2416, pile: 0x5a3a24, beam: 0x6a4428, bollard: 0x3a3430, post: 0x6a4428, rope: 0xc8a870,
        port: 0x2a1c14, boat: 0x7a5434, boatSeat: 0xa8764a, wheel: 0x8a5430, island: 0xc89a64, islandTop: 0xd8b87a,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    // (js/gilt.js) the island's rule: what holds still turns to gold. Numbers picked by play (docs/story/aurel-progress.md).
    gilt: { near: 14, still: 0.9, build: 2.6, strike: 0.45, shed: 1.4, lock: 1.3, foe: 1.4, foeShed: 2.5, statue: 3.0, shatter: 1.0,
      shards: { r: 3.5, down: 1.2, gilt: 0.45 }, wash: [{ x: 80, z: 256, r: 3.2 }, ...WASH.map(([x, z, r]) => ({ x, z, r }))], drain: 0.6 },
    start: { ...start, yaw: r3(face(start.x, start.z, ST['quay-customs'].from)) },
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), hollisZone],
    dispersed: [],
    story: {
      boss: 'hollis', lantern: 'post',
      par: { time: 1300, damage: 450 },
      twoCheckpoints: true,
      tries: [3, 7],   // tier 3: past Hushfall's 3-6
      doors: [{ id: 'au-door', x: 25, z: 441.4, yaw: r3(PI), to: 'wreckthrone', trigger: [23.4, 26.6, 439.8, 441.8] }],
      cutscenes: [
        // The opening: from the quay up the city to the domes and the palace on its rise. (pass 455: one shot, STORY.md "How it is told")
        { id: 'au-opening', at: 'start', then: { goal: [ST['quay-customs'].from[0], 1.2, ST['quay-customs'].from[1]] }, shots: [
          { time: 2.8, from: [-6, 4, -16], to: [-4, 5, -12], look: [0, 6, 60], lookTo: [20, 14, 200], line: 'Aurel. All that holds still is gold.' },
        ] },
        // His entrance: as you come through the gate into his court, him among the fountains.
        { id: 'au-hollis', trigger: [courtIn[0] - 7, courtIn[0] + 7, courtIn[1] - 2, courtIn[1] + 3], then: { goal: [HOLLIS[0], 18, HOLLIS[2]] }, shots: [
          { time: 2.4, from: [24, 19, 402], to: [24.4, 19.4, 404], look: [HOLLIS[0], 18.5, HOLLIS[2]], lookTo: [HOLLIS[0], 19, HOLLIS[2]] },
        ] },
      ],
    },
    spots: spotList,
  };
})();
STORY_LEVELS.push(AUREL);
// (pass 504, R5) Hollis's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in js/data/rush.js): the
// sea wharf's deck and rails on ARENA's own bounds, under Aurel's hard noon sky, with the gold colonnade, the fountain
// court and the gilded domes about it. No `story`. Every box and prop sits outside the ring (|x| > 18 or |z| > 13, and
// clear of the walls), so the combat floor stays clear. `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const AUREL_BACKDROP = (() => {
  const C = AUREL.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [];
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  const column = (x, z, top, c) => B.push([x, SEA_Y, z, 1.2, top - SEA_Y, 1.2, c]);
  block(0, 15.6, 48, 2.8, C.coping); block(0, -15.6, 48, 2.8, C.coping);             // the marble quay either side of the court
  block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  for (let x = -20; x <= 20; x += 4) { column(x, -15.6, 6, C.coping); column(x, 15.6, 6, C.coping); B.push([x, 6, -15.6, 1.6, 0.4, 1.6, C.coping]); B.push([x, 6, 15.6, 1.6, 0.4, 1.6, C.coping]); }
  block(27, 0, 6, 9, C.wall, 1.2);                                                    // the fountain court's raised floor
  B.push([27, -0.4, 0, 2.6, 1.4, 2.6, C.islandTop]);                                 // its gilt basin, on the court's floor
  block(-27, -7, 6, 6, C.coping, 4); B.push([-27, 2.4, -7, 4, 1.4, 4, C.islandTop]);  // gilded domes behind the colonnade
  block(-27, 8, 5, 5, C.coping, 3); B.push([-27, 1.4, 8, 3.2, 1.2, 3.2, C.islandTop]);
  B.push([-20, 6.4, -15.6, 0.5, 0.5, 0.5, C.fireGlow, true]); B.push([20, 6.4, 15.6, 0.5, 0.5, 0.5, C.fireGlow, true]);   // warm plaza lamps on the capitals
  P.push({ kind: 'gildedFountain', x: 21.5, z: 0, yaw: 0 }, { kind: 'stall', x: -21.5, z: -10, yaw: Math.PI / 2 },
    { kind: 'awningStall', x: -21.5, z: 11, yaw: Math.PI / 2 }, { kind: 'crates', x: 21.5, z: -11, yaw: 0 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const AUREL_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'aurel-boss-arena', name: 'Aurel, the gilded court',
    description: 'Hollis\'s island: the sea wharf\'s deck and rails under a white noon, with the gold colonnade and domes about it.',
    help: 'The sea wharf\'s deck and rails, with Aurel\'s marble colonnade, fountain court and gilded domes about it, under a hard sun.',
    atmosphere: AUREL.atmosphere, bonfires: [], dispersed: [], backdrop: AUREL_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(AUREL_BOSS_ARENA);
}
