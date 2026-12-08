// Moved from js/levels/emberisle.js by tools/migrate/to-modules.mjs.
import { ARENA } from './arena.js';
import { STORY_LEVELS } from './story-greybox.js';
import { EMBERISLE_FOES } from './emberisle-foes.js';
import { late } from '../late.js';
// ============================================================================
// Ember Isle: the Kindling Tree's volcano (pass 437; docs/story/emberisle-progress.md, island recipe steps 2-7)
// ============================================================================
// The island's idea: the mountain breathes (js/ground-heat.js, the level's `heat`): on its beat lava floods a channel
// down the slope through the fight, the next in turn, so each fight's ground changes as it goes. The road spirals round the cone
// and up, from a black-sand beach at its south foot to the caldera at the top, each place at its own angle and height, the
// sea falling away on a different side at each turn. x east, z north; a place's `a` is its bearing from the summit.
//   The beach (y 2)          black sand and steaming surf: the landing, a first crowd.
//   The springs (y 6)        hot pools in the rock: the ground the roots never reach.
//   The coal walk (y 10)     the village lane, a long strip of rock between huts.
//   The village (y 14)       huts above a square: the first Coal Bearers.
//   The fern terraces (18-23) two switchback terraces of giant ferns, sprites among the fronds; a lantern after (the road's middle).
//   The Firekeeper's pool (27) her shrine round the great spring: the miniboss.
//   The lava field (y 31)    a basalt causeway over cooling lava.
//   The ash stair (y 37)     the last climb: the hardest fight, a lantern right before the boss.
//   The caldera (y 43)       the widest arena in the game so far, the rim round it, the tree at its heart.
// Who fights at each place is EMBERISLE_FOES (js/levels/emberisle-foes.js), keyed by spot id. Loaded after it and after
// js/levels/story-greybox.js (it adds itself to STORY_LEVELS), before js/data/levels.js.
const EMBERISLE = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, S0 = Math.sin, C0 = Math.cos, PI = Math.PI, D2R = PI / 180;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);
  // An uneven outline round (cx, cz), radii rx and rz turned by rot, each corner pushed by smooth noise of its own seed.
  const blob = ([cx, cz], [rx, rz], rot, seed, n = 16) => Array.from({ length: n }, (_, i) => {
    const a = 2 * PI * i / n + 0.12 * S0(seed * 1.7 + i * 2.3), k = 1 + 0.1 * S0(seed + 3 * a) + 0.07 * S0(seed * 2.1 + 5 * a);
    const lx = C0(a) * rx * k, lz = S0(a) * rz * k;
    return [r3(cx + lx * C0(rot) - lz * S0(rot)), r3(cz + lx * S0(rot) + lz * C0(rot))];
  });
  const inPoly = (P, x, z) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) k = !k; } return k; };
  const exitAt = (P, x, z, ux, uz) => { let t = 0; while (inPoly(P, x + ux * (t + 0.25), z + uz * (t + 0.25)) && t < 200) t += 0.25; return t; };
  const grow = (P, g) => { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
    return P.map(([x, z]) => { const d = Math.hypot(x - c[0], z - c[1]) || 1; return [r3(x + (x - c[0]) / d * g), r3(z + (z - c[1]) / d * g)]; }); };
  const polar = (d, a) => [r3(d * C0(a * D2R)), r3(d * S0(a * D2R))];

  // ---- The palette (docs/story/emberisle-progress.md "Light"): black basalt, red-brown cinder paths, sand, fern green, turquoise springs ----
  const basalt = { floor: 0x4a3e3a, wall: 0x2a2224 }, cinder = { floor: 0x5a3e34, wall: 0x3a261e }, sand = { floor: 0x3a3438, wall: 0x2a2428 };
  const fern = { floor: 0x4e6a34, wall: 0x2e3e22 }, ash = { floor: 0x6a625e, wall: 0x3e3834 }, crater = { floor: 0x3e302c, wall: 0x241a18 };
  const spring = { floor: 0x6ad0c4, wall: 0x3a8a80 };
  const R_ = 'rail', railGuard = 3, KERB = 0.5, railHeight = 0.9, APRON = 3;

  // ---- The places, in the order you walk them: bearing from the summit (deg), distance, half sizes, turn, floor ----
  const P0 = [
    { id: 'beach', a: -95, d: 128, r: [26, 15], seed: 1, y: 2, look: sand },
    { id: 'springs', a: -60, d: 117, r: [22, 18], seed: 2, y: 6, look: basalt },
    { id: 'coalwalk', a: -27, d: 108, r: [26, 12], seed: 3, y: 9, look: cinder },
    { id: 'village', a: 8, d: 100, r: [24, 20], seed: 4, y: 12, look: cinder },
    { id: 'ferns-1', a: 42, d: 93, r: [20, 14], seed: 5, y: 15, look: fern },
    { id: 'ferns-2', a: 76, d: 86, r: [19, 14], seed: 6, y: 18, look: fern },
    { id: 'pool', a: 118, d: 82, r: [27, 22], seed: 7, y: 21, look: basalt },
    { id: 'lava', a: 160, d: 78, r: [24, 11], seed: 8, y: 24, look: basalt },
    { id: 'ash', a: 204, d: 72, r: [18, 14], seed: 9, y: 28, look: ash },
  ];
  const PLACES = P0.map(P => { const c = polar(P.d, P.a); return { ...P, c, rot: r3((P.a + 90) * D2R), outline: blob(c, P.r, r3((P.a + 90) * D2R), P.seed) }; });
  const PL = Object.fromEntries(PLACES.map(P => [P.id, P]));
  const CALDERA_Y = 32, CALDERA = blob([0, 0], [36, 31], 0.4, 11, 22);

  const rooms = [], ramps = [], land = [], springs = [];
  const room = (id, outline, y, look, o = {}) => rooms.push({ id, outline, y, open: true, ...look, edges: outline.map(() => R_), railHeight: KERB, railGuard, height: 7, ...o });
  for (const P of PLACES) room(P.id, P.outline, P.y, P.look);
  // The caldera: a crater's lip of rail round it (set below, once the stair up to it is laid)
  room('caldera', CALDERA, CALDERA_Y, crater, { height: 4 });
  land.push({ outline: grow(CALDERA, 2), top: CALDERA_Y - 0.1, kind: 'rock' });
  // The cone: a wedge of the mountain under each place, from where its outline starts round the spiral to where the next
  // place's starts, at its height: the trail on to the next place runs over it (rising off it), and the mountain steps
  // up round the spiral, the crater's core over all. (The sea's shader sees 12 land shores at most: one wedge a place.)
  // ---- Springs: hot pools a step proud of the rock, turquoise; no flood and no foe's fire burns them (the level's heat.springs) ----
  const pool = (id, owner, c, r, rot, seed) => { const P = PL[owner], o = blob(c, r, rot, seed, 12);
    rooms.push({ id, outline: o, y: P.y + 0.12, open: true, ...spring, edges: o.map(() => 'open'), height: 7 }); springs.push(o); return o; };
  const at = (P, side, ahead) => { const t = P.rot; return [r3(P.c[0] + C0(t) * ahead - S0(t) * side), r3(P.c[1] + S0(t) * ahead + C0(t) * side)]; };
  pool('spring-a', 'springs', at(PL.springs, -8, -4), [6, 4.5], 0.3, 21);
  pool('spring-b', 'springs', at(PL.springs, 7, 6), [5, 4], 1.1, 22);
  pool('spring-c', 'village', at(PL.village, 10, -8), [4, 3.5], 0.2, 23);
  pool('spring-great', 'pool', PL.pool.c, [9, 7], PL.pool.rot, 24);
  pool('spring-rim', 'ash', at(PL.ash, -4, 2), [3.2, 2.8], 0.5, 25);

  // ---- The trails: from place A to place B, a flat piece into each, a ramp between where they differ, landings at each end ----
  const span = (id, A, B, w, Bout = B.outline, By = B.y, Bc = B.c, look = cinder) => {
    const dx = Bc[0] - A.c[0], dz = Bc[1] - A.c[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    // where the trail leaves A and meets B: the furthest exit across its width, so no ramp runs over either floor
    // (the landings reach back to where the outline is nearest across the trail's width, so no sliver of sea opens between)
    const offs = [-w / 2, -w / 4, 0, w / 4, w / 2], eA = offs.map(o => exitAt(A.outline, A.c[0] + nx * o, A.c[1] + nz * o, ux, uz)),
      eB = offs.map(o => exitAt(Bout, Bc[0] + nx * o, Bc[1] + nz * o, -ux, -uz));
    const tA = Math.max(...eA), tB = L - Math.max(...eB), turn = Math.atan2(uz, ux);
    const backA = Math.max(2.5, tA - Math.min(...eA) + 1), backB = Math.max(2.5, (L - Math.min(...eB)) - tB + 1);
    const pos = t => [A.c[0] + ux * t, A.c[1] + uz * t];
    const piece = (pid, t0, t1) => { const [cx, cz] = pos((t0 + t1) / 2), h = (t1 - t0) / 2; return { id: pid, rect: [cx - h, cx + h, cz - w / 2, cz + w / 2], turn, ...look }; };   // unrounded: pieces end to end meet with no sliver (pass 437)
    const flat = (pid, t0, t1, y) => rooms.push({ ...piece(pid, t0, t1), y, open: true, height: 7, edges: { n: R_, s: R_, e: 'open', w: 'open' }, railHeight: KERB, railGuard });
    const apron = (pid, t0, t1, y) => { const p = piece(pid, t0, t1), [cx, cz] = pos((t0 + t1) / 2), h = (t1 - t0) / 2, W = w / 2 + APRON;
      rooms.push({ ...p, rect: [cx - h, cx + h, cz - W, cz + W], y, open: true, height: 7, edges: { n: R_, s: R_, e: R_, w: R_ }, railHeight: KERB, railGuard }); };
    apron(`${id}-landA`, tA - backA, tA + 1, A.y); apron(`${id}-landB`, tB - 1, tB + backB, By);
    if (A.y === By) flat(id, tA - backA, tB + backB, A.y);
    else {
      const run = Math.abs(By - A.y) / 0.4, mid = (tA + tB) / 2, r0 = Math.max(tA + 1.5, mid - run / 2), r1 = Math.min(tB - 1.5, mid + run / 2);
      flat(`${id}-a`, tA - backA, r0, A.y); flat(`${id}-b`, r1, tB + backB, By);
      ramps.push({ ...piece(id, r0, r1), axis: 'x', from: A.y, to: By, height: 6, edges: { n: R_, s: R_ }, railHeight: KERB, railGuard });
    }
    const corners = t => { const [x, z] = pos(t); return [[r3(x - nx * w / 2), r3(z - nz * w / 2)], [r3(x + nx * w / 2), r3(z + nz * w / 2)]]; };
    const [p0, p1] = corners(tA - 1), [q0, q1] = corners(tB + 1);
    return { from: pos(tA).map(r3), to: pos(tB).map(r3), dir: [ux, uz], outline: [p0, q0, q1, p1], mid: pos((tA + tB) / 2).map(r3) };
  };
  const SPANS = {};
  for (let i = 1; i < PLACES.length; i++) SPANS[PLACES[i].id] = span(`trail-${PLACES[i].id}`, PLACES[i - 1], PLACES[i], 13);
  const CAL = { id: 'caldera', c: [0, 0], outline: CALDERA, y: CALDERA_Y };
  SPANS.caldera = span('trail-caldera', PL.ash, CAL, 12, CALDERA, CALDERA_Y, [0, 0], ash);
  // the rim: a lip of rail all round, opened by the engine only where the stair's floors meet it at the same height
  // (edges opened whole let a body walk off past the stair's width, pass 437)
  Object.assign(rooms.find(r => r.id === 'caldera'), { edges: CALDERA.map(() => R_), railHeight: 1.1, railGuard });

  const startOf = P => P.a - (P.r[0] * 1.2 / P.d) / D2R - 1;   // the bearing where its outline starts
  // (pass 437, the camera walk: the trail up from the pool ran under the lava field's wedge, the rock over the player's head)
  // A wedge starts where the trail into its place has climbed to the place's height, or where its outline starts if later.
  const near = (b, a) => { while (b < a - 180) b += 360; while (b > a + 180) b -= 360; return b; };
  const startAt = P => { const S = SPANS[P.id]; return S ? Math.max(startOf(P), near(Math.atan2(S.to[1], S.to[0]) / D2R + 1, P.a)) : startOf(P); };
  PLACES.forEach((P, i) => {
    const lo = startAt(P), hi = i + 1 < PLACES.length ? startAt(PLACES[i + 1]) : startAt(PLACES[0]) + 360;
    const inner = 25, outer = P.d + P.r[1] * 1.2 + 5, n = Math.max(6, Math.round((hi - lo) / 5)), pts = [];
    for (let k = 0; k <= n; k++) { const b = lo + k * (hi - lo) / n; pts.push(polar(outer + 3 * S0(b * 0.21 + i) + 2 * S0(b * 0.53), b)); }   // a broken shore, not an arc
    for (let k = n; k >= 0; k--) pts.push(polar(inner, lo + k * (hi - lo) / n));
    land.push({ outline: pts, top: P.y - 0.3, kind: 'rock' });
  });

  // ---- Fight spots (EMBERISLE_FOES fills them): at, floor, clear radius, the ground that wakes it, the way in and the way on ----
  const way = (S, w, back = 3) => ({ x: r3(S.from[0] - S.dir[0] * back), z: r3(S.from[1] - S.dir[1] * back), along: r3(Math.atan2(S.dir[0], -S.dir[1])), width: w });
  const spotOf = (P, inS, outS, o = {}) => ({ id: P.id, at: P.c, y: P.y, r: Math.min(...P.r) - 2, from: inS ? inS.to : at(P, 0, -12), trigger: P.outline, way: way(outS, 17, 1), ...o });
  const lanternAt = (S, back = 4) => ({ x: r3(S.from[0] - S.dir[0] * back), z: r3(S.from[1] - S.dir[1] * back), yaw: r3(Math.atan2(S.dir[0], S.dir[1])) });
  const SPOTS = PLACES.map((P, i) => spotOf(P, i ? SPANS[P.id] : null, i + 1 < PLACES.length ? SPANS[PLACES[i + 1].id] : SPANS.caldera,
    P.id === 'ferns-2' ? { lantern: lanternAt(SPANS.pool, 5) } : P.id === 'ash' ? { lantern: lanternAt(SPANS.caldera, 4) } : {}));

  // ---- Dressing: the fire-walkers' huts on the cone behind the coal walk and the village (stone, a glow in the doors),
  // palms on the black sand, the terraces grown over, the lava field and the ash stair strewn with broken basalt ----
  // A place's edge point at a bearing `deg` off its long axis, pushed `out` m past its outline (outside: on the cone).
  const edge = (P, deg, out) => { const t = P.rot + deg * D2R, ux = C0(t), uz = S0(t), e = exitAt(P.outline, P.c[0], P.c[1], ux, uz) + out;
    return [r3(P.c[0] + ux * e), r3(P.c[1] + uz * e), t]; };
  const houses = [];
  const hut = (P, deg, w, d, eaves) => { const [x, z, t] = edge(P, deg, d / 2 + 1.5);
    houses.push({ rect: [x - w / 2, x + w / 2, z - d / 2, z + d / 2].map(r3), turn: r3(t + PI / 2), y: P.y, eaves, ridge: 'x', stone: true, lit: 0.6 }); };
  // the huts stand on the uphill side (towards the summit), clear of the trails in and out
  const up = P => r3(((PI + P.a * D2R) - P.rot) / D2R);
  hut(PL.coalwalk, up(PL.coalwalk) + 8, 6, 5, 2.8); hut(PL.coalwalk, up(PL.coalwalk) + 40, 5, 4.5, 2.6);
  hut(PL.village, up(PL.village) - 12, 6.5, 5, 3); hut(PL.village, up(PL.village) + 14, 7, 5.5, 3.2); hut(PL.village, up(PL.village) + 40, 6, 5, 2.8);
  const props = [];
  const inside = (P, deg, k) => { const t = P.rot + deg * D2R, e = exitAt(P.outline, P.c[0], P.c[1], C0(t), S0(t)) * k; return [r3(P.c[0] + C0(t) * e), r3(P.c[1] + S0(t) * e)]; };
  const strew = (P, kind, degs, k = 0.86) => degs.forEach((g, i) => { const [x, z] = inside(P, g, k); props.push({ kind, x, z, y: P.y, yaw: r3(i * 1.7 + P.seed) }); });
  strew(PL.beach, 'palm', [150, 175, 200, 330, 10]);
  strew(PL['ferns-1'], 'palm', [100, 140, 250, 290]); strew(PL['ferns-2'], 'palm', [80, 120, 260, 300]);
  strew(PL.lava, 'boulders', [55, 200, 235]); strew(PL.ash, 'boulders', [60, 130, 240, 300]);
  strew(PL.village, 'barrels', [150, 210], 0.8); strew(PL.coalwalk, 'rack', [160, 200], 0.8);
  for (const id of ['ferns-1', 'ferns-2']) rooms.find(r => r.id === id).grass = true;

  // ---- The flows: lava channels down the slope across each place, from its uphill edge to its downhill edge; the mountain
  // floods one near a fight on its beat, the next in turn (js/ground-heat.js). Three a place, across its long axis, so a
  // flood cuts the place in two a different way each time (the springs in their path never burn) ----
  const flows = [];
  for (const P of PLACES) {
    const ux = C0(P.a * D2R), uz = S0(P.a * D2R), tx = C0(P.rot), tz = S0(P.rot);
    for (const k of [-0.5, 0, 0.5]) { const ox = P.c[0] + tx * P.r[0] * k, oz = P.c[1] + tz * P.r[0] * k;
      const down = exitAt(P.outline, ox, oz, ux, uz) - 1, upw = exitAt(P.outline, ox, oz, -ux, -uz) - 1;
      if (down + upw > 6) flows.push([[r3(ox - ux * upw), r3(oz - uz * upw)], [r3(ox + ux * down), r3(oz + uz * down)]]); }
  }

  const KIND = { walker: 'eiWalker', sprite: 'eiSprite', bearer: 'eiBearer', keeper: 'eiKeeper' };
  const fill = typeof EMBERISLE_FOES !== 'undefined' ? EMBERISLE_FOES : {};
  // Call (pass 437): the island's fights are crowds, many bodies each, so a fight's blows land softer and its foes fall
  // sooner than one island's few foes at full might; the fresh-play's road from shore to the tree is the measure.
  const CROWD_MIGHT = { damage: 0.75, health: 0.85 };
  const zoneOf = S => {
    const F = fill[S.id] || { foes: [{ kind: 'walker', at: [0, 3] }] }, toward = face(S.at[0], S.at[1], S.from);
    const fx = -S0(toward), fz = -C0(toward), sx = -fz, sz = fx;   // `at`: [side, ahead] m from the spot's centre, ahead away from the way in
    const enemies = F.foes.map(f => {
      const [s, a] = f.at || [0, 0], x = r3(S.at[0] + sx * s + fx * a), z = r3(S.at[1] + sz * s + fz * a);
      return { enemy: KIND[f.kind], spawn: { x, z, y: S.y, yaw: r3(face(x, z, S.from)) }, ...(f.variant ? { variant: f.variant } : {}) };
    });
    return { id: `ei-${S.id}`, might: F.might || CROWD_MIGHT, view: { distance: S.r >= 16 ? 1.2 : 1.05 }, trigger: S.trigger, way: S.way, floor: S.y,
      ...(S.lantern ? { lantern: S.lantern } : {}), why: (F.why || `a stand-in at the ${S.id}`).slice(0, 90), enemies };
  };
  const TREE = [0, CALDERA_Y, 4];
  const DOOR = (() => { const [x, z] = SPANS.caldera.to, k = Math.hypot(x, z); return [r3(-x / k * 30), r3(-z / k * 30)]; })();
  const treeZone = { id: 'ei-tree', might: { damage: 0.85, health: 1.4, pace: 1.1 }, view: { distance: 1.35 }, trigger: CALDERA, floor: CALDERA_Y,
    way: way({ from: SPANS.caldera.to, dir: [-SPANS.caldera.dir[0], -SPANS.caldera.dir[1]] }, 8, -6), why: 'the Kindling Tree rooted in the caldera, the rim round it',
    enemies: [{ enemy: 'kindlingTree', spawn: { x: TREE[0], y: TREE[1], z: TREE[2], yaw: r3(face(TREE[0], TREE[2], SPANS.caldera.to)) } }] };

  // A hot hazy afternoon under the volcano's ash plume: warm gold light, ember sparks in the air, steam over the springs.
  const atmosphere = { background: 0xc99a72, fog: 0xba9270, fogDensity: 0.0036,   // (darkening, 2026-12-09) the warm day drawn to ash-light over the crater
    moon: { color: 0xffd8a0, intensity: 3.3, position: [-60, 40, -50] }, ambient: { color: 0xb09478, intensity: 1.35 },
    hemi: { sky: 0xd4b494, ground: 0x3a2a24, intensity: 0.75 }, exposure: 0.64, rim: 0xffb070,
    front: { color: 0xe8d0c0, intensity: 0.8 },
    grade: { shadowTint: [1.04, 0.94, 0.92], highlightTint: [1.08, 1.0, 0.88], saturation: 1.15 },
    sky: { zenith: 0x6a90b8, sun: 0xffc880, sunDir: [-0.6, 0.35, -0.5] }, embers: 0.6, dust: 0.05,
    surface: { moss: 0.1, grime: 0.35 }, banners: [0xc83c1c, 0xe8a030] };

  const start = { ...at(PL.beach, 0, -12).reduce((o, v, i) => ({ ...o, [i ? 'z' : 'x']: v }), {}) };
  const spotList = SPOTS.map(S => {
    const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]) || 1, ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
    return { id: S.id, at: S.at, y: S.y, r: S.r, from: S.from.map(r3), shot: [r3(S.at[0] + ux * 9), S.y + 4, r3(S.at[1] + uz * 9)] };
  }).concat([{ id: 'tree', at: [TREE[0], TREE[2]], y: CALDERA_Y, r: 30, from: SPANS.caldera.to, shot: [SPANS.caldera.to[0], CALDERA_Y + 5, SPANS.caldera.to[1]] }]);
  return {
    id: 'emberisle', layout: 'rooms', alert: true, cull: true, wakeZones: true,
    heat: { springs, flows },
    turns: { at: 2, fighters: 4 },
    name: 'Ember Isle',
    description: "The Kindling Tree's volcano. The mountain breathes: on its beat, lava floods a channel through the fight.",
    help: 'When the mountain rumbles a channel glows red: get off it before it floods, and lure foes in. The hot springs never burn.',
    wallHeight: 7, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, rooms, ramps, blocks: [], houses, props,
    harbour: {
      sea: { y: -1.6, shallow: 0x58b8b0, mid: 0x2a7890, deep: 0x1a4a6a, foam: 0xf4f0e8, mark: 0xe0ecec, marks: 0.3, centre: [0, 0], size: 1400, fade: [220, 640] },
      far: 900,
      land,
      fires: [[380, -260, 22, 9]],
      islands: [[-260, 200, 50, 60, 30, 0.6], [280, -120, 40, 46, 24, 0.6], [200, 320, 60, 70, 30, 0.65], [-200, -300, 44, 52, 26, 0.7]],
      clouds: [[-120, 110, 300, 170, 0], [180, 116, 380, 180, 1], [-260, 100, 120, 150, 2], [300, 110, -60, 150, 3]],
      colors: { wall: 0x3a2e2c, weed: 0x2e4a30, coping: 0x5a4a44, rock: 0x2a2224, rock2: 0x221c1e, rock3: 0x3a2e2c, grass: 0x4a3c36,
        plank: 0x6a5440, plank2: 0x5e4a38, plank3: 0x76604a, dark: 0x2e2218, pile: 0x4a3424, beam: 0x5a3e26, bollard: 0x3a3430, post: 0x5a3e26, rope: 0xc8a870,
        port: 0x2a1c14, boat: 0x6a4a30, boatSeat: 0x9a7048, wheel: 0x7a5030, island: 0x3a3034, islandTop: 0x4e6a34,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    start: { ...start, yaw: r3(face(start.x, start.z, PL.beach.c)) },
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), treeZone],
    dispersed: [],
    story: {
      boss: 'kindlingTree', lantern: 'stone',
      par: { time: 1500, damage: 500 },
      twoCheckpoints: true,
      tries: [4, 8],
      // Out over the far rim, on to the next island in the road (the door's place: across the caldera from the stair)
      doors: [{ id: 'ei-out', x: DOOR[0], z: DOOR[1], yaw: r3(face(DOOR[0], DOOR[1], [0, 0])), to: 'confettikey', trigger: [DOOR[0] - 1.6, DOOR[0] + 1.6, DOOR[1] - 1.6, DOOR[1] + 1.6].map(r3) }],
      cutscenes: [
        // The opening: from the beach up the cone to the burning crown over the crater, in one shot (pass 455, STORY.md "How it is told").
        { id: 'ei-opening', at: 'start', then: { goal: [PL.beach.c[0], PL.beach.y + 1.2, PL.beach.c[1]] }, shots: [
          { time: 3, from: [start.x - 4, 6, start.z - 6], to: [start.x - 2, 7.4, start.z - 2], look: [PL.beach.c[0], 4, PL.beach.c[1]], lookTo: [TREE[0], 52, TREE[2]], line: "Ember Isle. Don't stand still." },
        ] },
        // Its entrance: the tree over the rim as you top the stair.
        { id: 'ei-tree', trigger: [SPANS.caldera.to[0] - 5, SPANS.caldera.to[0] + 5, SPANS.caldera.to[1] - 5, SPANS.caldera.to[1] + 5].map(r3),
          then: { goal: [TREE[0], CALDERA_Y + 3, TREE[2]] }, shots: [
          { time: 2.6, from: [SPANS.caldera.to[0], CALDERA_Y + 4, SPANS.caldera.to[1]], to: [SPANS.caldera.to[0] * 0.92, CALDERA_Y + 4.6, SPANS.caldera.to[1] * 0.92],
            look: [TREE[0], CALDERA_Y + 4, TREE[2]], lookTo: [TREE[0], CALDERA_Y + 7, TREE[2]] },
        ] },
      ],
    },
    spots: spotList,
  };
})();
STORY_LEVELS.push(EMBERISLE);
// (pass 502, R5) The Kindling Tree's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in
// js/data/rush.js): the sea wharf's deck and rails on ARENA's own bounds, under Ember Isle's ember sky. No `story`.
// Every box and prop sits outside the ring (|x| > 18 or |z| > 13, and clear of the walls). `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const EMBERISLE_BACKDROP = (() => {
  const C = EMBERISLE.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [];
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  block(-13.5, 15.6, 21, 2.8, C.rock); block(13.5, 15.6, 21, 2.8, C.rock);            // the basalt rim either side of the jetty
  block(0, -15.6, 48, 2.8, C.rock2); block(21.6, 0, 4.8, 28.4, C.rock2); block(-21.6, 0, 4.8, 28.4, C.rock2);
  block(0, -23, 52, 10, C.rock3, 6, TOP);                                             // the caldera's rim, black basalt, behind the ring
  // lava fissures: thin glowing seams along the rim's tops and out of the sea
  for (const [x, z, w, d] of [[-10, -15.6, 12, 0.5], [9, -15.6, 9, 0.5], [-21.6, -8, 0.5, 8], [21.6, 9, 0.5, 9], [-13.5, 15.6, 6, 0.5], [16, 15.6, 5, 0.5]])
    B.push([x, TOP + 0.05, z, w, 0.12, d, C.fireGlow, true]);
  // charred spires standing out of the sea, glowing vents at their tops
  [[-25, -4, 14, 3.2], [-28, 10, 16, 3], [25, 6, 10, 3], [26, -12, 14, 3.4], [-9, -21, 11, 3], [12, -19, 16, 3]]
    .forEach(([x, z, h, w], i) => {
      B.push([x, SEA_Y, z, w, h - SEA_Y, w, [C.charred, C.dark, C.rock3][i % 3]]);
      B.push([x, h, z, w * 0.4, 0.4, w * 0.4, C.fireGlow, true]);                     // a vent at the spire's top
    });
  P.push({ kind: 'boulders', x: -20, z: -15.8, yaw: 0.4 }, { kind: 'heap', x: 20.5, z: -15.2, yaw: 0.2 },
    { kind: 'boulders', x: 22.6, z: 14.4, yaw: 1.1 }, { kind: 'barrels', x: -21.4, z: 9.6, yaw: 0 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const EMBERISLE_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'emberisle-boss-arena', name: 'Ember Isle, the caldera',
    description: 'The Kindling Tree\'s island: the sea wharf\'s deck and rails, with the caldera rim, lava seams and charred spires about it.',
    help: 'The sea wharf\'s deck and rails, with Ember Isle\'s basalt rim, lava fissures and charred spires about it, under an ember sky.',
    atmosphere: EMBERISLE.atmosphere, bonfires: [], dispersed: [], backdrop: EMBERISLE_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(EMBERISLE_BOSS_ARENA);
}

late.register({ get EMBERISLE() { return EMBERISLE; }, get EMBERISLE_BACKDROP() { return EMBERISLE_BACKDROP; } });
export { EMBERISLE, EMBERISLE_BACKDROP };
