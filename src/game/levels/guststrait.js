// Moved from js/levels/guststrait.js by tools/migrate/to-modules.mjs.
import { GUSTSTRAIT_KINDS } from '../data/guststrait-kinds.js';
import { ARENA } from './arena.js';
import { STORY_LEVELS } from './story-greybox.js';
import { GUSTSTRAIT_FOES } from './guststrait-foes.js';
import { late } from '../late.js';
// ============================================================================
// Gust Strait: Old Ostrey's toll town, the block-out (pass 432; docs/story/guststrait-progress.md, island recipe step 2)
// ============================================================================
// Across a windy strait, west to east, low over the water: boardwalks on piles, stone lock walls and toll quays, one
// road from the west quay to the great lock gate. The island's rule is the wind (js/wind.js, the level's `wind`): gusts
// from a changing direction push every body downwind and throw loose foes over the kerbs into the water. x east, z north.
//   The quay (y 2.5)          the west shore's stone toll quay you land on.
//   The toll gate (2.5)       boardwalks round a toll booth.
//   Mill One (2)              a stilt deck under the first windmill.
//   Lock One (3)              a stone lock wall, the chamber's water on both sides.
//   The weigh-house (2.5)     boardwalks round the scales.
//   The customs square (3)    a stone square in the strait: the Weathervane (the miniboss); a lantern on the way out.
//   Mill Row (2)              a long deck past a row of windmills.
//   Lock Two (3)              the second lock wall.
//   The toll house (2.5)      the big toll quay's boardwalks.
//   The gate walk (3)         the last boards before the great lock; a lantern at its end, right before him.
//   The great lock (4)        the gate's top, a long stone walk across the strait between two lock chambers: Old Ostrey.
// Fight places are named spots (`SPOTS`); who stands in them is GUSTSTRAIT_FOES (js/levels/guststrait-foes.js), keyed by
// spot id. Loaded after js/levels/guststrait-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS).
const GUSTSTRAIT = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, S0 = Math.sin, C0 = Math.cos, PI = Math.PI;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  // An uneven outline round (cx, cz) (Hushfall's `blob`): radii rx and rz turned by rot, corners pushed by smooth noise.
  const blob = ([cx, cz], [rx, rz], rot, seed, n = 14) => Array.from({ length: n }, (_, i) => {
    const a = 2 * PI * i / n + 0.12 * S0(seed * 1.7 + i * 2.3), k = 1 + 0.1 * S0(seed + 3 * a) + 0.07 * S0(seed * 2.1 + 5 * a);
    const lx = C0(a) * rx * k, lz = S0(a) * rz * k;
    return [r3(cx + lx * C0(rot) - lz * S0(rot)), r3(cz + lx * S0(rot) + lz * C0(rot))];
  });
  // A rect `len` along the direction `turn` (from +x toward +z), `wid` across, round (cx, cz): the room's rect and its corners.
  const rectOf = ([cx, cz], [len, wid]) => [cx - len / 2, cx + len / 2, cz - wid / 2, cz + wid / 2].map(r3);
  const corners = ([cx, cz], [len, wid], turn) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const lx = a * len / 2, lz = b * wid / 2;
    return [r3(cx + lx * C0(turn) - lz * S0(turn)), r3(cz + lx * S0(turn) + lz * C0(turn))];
  });
  const inPoly = (P, x, z) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) k = !k; } return k; };
  const exitAt = (P, x, z, ux, uz) => { let t = 0; while (inPoly(P, x + ux * (t + 0.25), z + uz * (t + 0.25)) && t < 200) t += 0.25; return t; };
  const grow = (P, g) => { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
    return P.map(([x, z]) => { const d = Math.hypot(x - c[0], z - c[1]) || 1; return [r3(x + (x - c[0]) / d * g), r3(z + (z - c[1]) / d * g)]; }); };

  // ---- The palette: a cold bright noon, pale limestone locks, sun-bleached boardwalks, red roofs, white mills ----
  // (pass 445, the readers: the stone places read as Hushfall's grey courts) a Dutch harbour's red clinker brick, white
  // coping and black bollards for the quay, the locks and the square; the great lock's gate a dark weathered grey
  const stone = { floor: 0x925646, wall: 0x6e3c2e }, boards = { floor: 0x9a7a56, wall: 0x6a5038 }, gate = { floor: 0x8a8476, wall: 0x5e5a50 };
  // Every place's edge is a low kerb over the water: the player never goes over it (railGuard holds him), a foe knocked
  // or blown at it goes over into the water (`railLets`, js/terrain.js; the wind, js/wind.js). The ways between are
  // railed boardwalks (rope rails, the guard holding everyone).
  const R_ = 'rail', KERB = 0.5, railGuard = 3, WALK_RAIL = 1.0;
  const kerbed = { railHeight: KERB, railGuard, railLets: 'foes' };

  const rooms = [], ramps = [], land = [], decks = [];
  // A place's boardwalk deck: a turned rect on piles (drawn by the harbour's decks), kerbed all round.
  const deck = (id, c, size, turn, y) => { rooms.push({ id, rect: rectOf(c, size), turn: r3(turn), y, open: true, height: 7, ...boards, unseen: true, edges: { n: R_, s: R_, e: R_, w: R_ }, ...kerbed }); decks.push({ room: id, piles: true }); };
  // A place of stone: an outline on a stone wall out of the water (a lock wall, a quay), kerbed all round.
  const stoneRoom = (id, outline, y, look = stone) => { rooms.push({ id, outline, y, open: true, height: 7, ...look, edges: outline.map(() => R_), ...kerbed }); land.push({ outline: grow(outline, 0.6), top: y - 0.1, kind: 'wall' }); };

  // ---- The places, in the order you walk them: centre, size and turn (a deck or a stone rect), or an outline ----
  const PLACES = [
    { id: 'quay', kind: 'stone', c: [0, 0], outline: blob([0, 0], [24, 17], 0.15, 3), y: 2.5 },
    { id: 'tollgate', kind: 'deck', c: [52, 16], size: [34, 16], turn: 0.3, y: 2.5, extra: [{ c: [58, 29], size: [14, 12], turn: -0.5 }] },
    { id: 'mill-1', kind: 'deck', c: [100, -8], size: [28, 18], turn: -0.35, y: 2, extra: [{ c: [106, -22], size: [16, 12], turn: 0.6 }] },
    { id: 'lock-1', kind: 'stone', c: [146, 18], size: [46, 15], turn: 0.55, y: 3 },
    { id: 'weigh', kind: 'deck', c: [190, 52], size: [30, 20], turn: 0.15, y: 2.5, extra: [{ c: [178, 65], size: [14, 10], turn: 0.9 }] },
    { id: 'vane', kind: 'stone', c: [240, 36], outline: blob([240, 36], [22, 18], -0.2, 6), y: 3 },
    { id: 'mill-2', kind: 'deck', c: [292, 12], size: [40, 15], turn: -0.25, y: 2, extra: [{ c: [300, 0], size: [14, 10], turn: 0.4 }] },
    { id: 'lock-2', kind: 'stone', c: [338, 40], size: [46, 15], turn: 0.7, y: 3 },
    { id: 'tollhouse', kind: 'deck', c: [378, 82], size: [34, 22], turn: 0.1, y: 2.5, extra: [{ c: [392, 70], size: [16, 12], turn: -0.6 }] },
    { id: 'gatewalk', kind: 'deck', c: [398, 130], size: [30, 16], turn: 1.2, y: 3 },
    { id: 'great-lock', kind: 'stone', c: [404, 188], size: [60, 24], turn: PI / 2 + 0.06, y: 4, look: gate },
  ].map(P => ({ ...P, outline: P.outline || corners(P.c, P.size, P.turn) }));
  const PL = Object.fromEntries(PLACES.map(P => [P.id, P]));
  for (const P of PLACES) {
    if (P.kind === 'deck') { deck(P.id, P.c, P.size, P.turn, P.y); (P.extra || []).forEach((X, i) => deck(`${P.id}-${i + 1}`, X.c, X.size, X.turn, P.y)); }
    else stoneRoom(P.id, P.outline, P.y, P.look);
  }

  // ---- The ways between: railed boardwalks on piles (rope rails, the guard holding every body) ----
  // From place A to place B along the line between their centres: a flat deck 2.5 m into each, a ramp between where the
  // heights differ; turned along the line, its ends exact (Hushfall's spans, drawn as decks on piles).
  const walkway = (id, A, B, w = 10) => {
    const dx = B.c[0] - A.c[0], dz = B.c[1] - A.c[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    const tA = exitAt(A.outline, A.c[0], A.c[1], ux, uz), tB = L - exitAt(B.outline, B.c[0], B.c[1], -ux, -uz), turn = Math.atan2(uz, ux);
    const at = t => [A.c[0] + ux * t, A.c[1] + uz * t];
    const piece = (pid, t0, t1) => { const [cx, cz] = at((t0 + t1) / 2); return { id: pid, rect: rectOf([cx, cz], [t1 - t0, w]), turn: r3(turn) }; };
    // its ends railed too: where an end runs past the place's kerb (a slanting join) the rail closes it; over the
    // place's floor (and at the ramp) it is a doorway, no rail
    const flat = (pid, t0, t1, y) => { rooms.push({ ...piece(pid, t0, t1), y, open: true, height: 7, ...boards, unseen: true, edges: { n: R_, s: R_, e: R_, w: R_ }, railHeight: WALK_RAIL, railGuard }); decks.push({ room: pid, piles: true }); };
    if (A.y === B.y) flat(id, tA - 2.5, tB + 2.5, A.y);
    else {
      const run = Math.abs(B.y - A.y) / 0.3, mid = (tA + tB) / 2, r0 = Math.max(tA + 1, mid - run / 2), r1 = Math.min(tB - 1, mid + run / 2);
      flat(`${id}-a`, tA - 2.5, r0, A.y); flat(`${id}-b`, r1, tB + 2.5, B.y);
      ramps.push({ ...piece(id, r0, r1), axis: 'x', from: A.y, to: B.y, height: 6, edges: { n: R_, s: R_ }, railHeight: WALK_RAIL, railGuard, ...boards });
    }
    return { from: at(tA).map(r3), to: at(tB).map(r3), dir: [ux, uz], mid: at((tA + tB) / 2).map(r3) };
  };
  const ORDER = PLACES.map(P => P.id), WALKS = {};
  for (let i = 0; i + 1 < ORDER.length; i++) WALKS[ORDER[i]] = walkway(`walk-${ORDER[i]}`, PL[ORDER[i]], PL[ORDER[i + 1]], ORDER[i + 1] === 'great-lock' ? 12 : 10);

  // ---- The shore you came from, and the locks' far walls (stone out of the water, walked by nobody) ----
  land.push({ outline: [[-90, -60], [-20, -50], [-26, -14], [-30, 14], [-22, 40], [-90, 60]], top: 3.2, kind: 'rock' });   // the west shore behind the quay
  const farWall = (P, off, len = P.size[0]) => { const nx = -S0(P.turn), nz = C0(P.turn); land.push({ outline: corners([P.c[0] + nx * off, P.c[1] + nz * off], [len, 6], P.turn), top: P.y - 0.1, kind: 'wall' }); };
  farWall(PL['lock-1'], 19); farWall(PL['lock-1'], -19); farWall(PL['lock-2'], 19); farWall(PL['lock-2'], -19);
  farWall(PL['great-lock'], 26, 60); farWall(PL['great-lock'], -26, 60);   // to the end walls, not into them (pass 432's glitch sweep: overlapping tops fought)
  // the great lock's two ends: the chamber walls across, north (the way on) and south (the way in) of the gate
  { const G = PL['great-lock'], ux = C0(G.turn), uz = S0(G.turn);
    for (const s of [-1, 1]) for (const side of [-1, 1]) land.push({ outline: corners([G.c[0] + ux * s * 33 - uz * side * 22, G.c[1] + uz * s * 33 + ux * side * 22], [6, 20], G.turn), top: G.y - 0.1, kind: 'wall' }); }

  // ---- Fight spots (GUSTSTRAIT_FOES fills them) ----
  // at: the spot's centre; y its floor; r its clear radius; trigger the ground that wakes it; from where the player comes
  // in (foes face it); way: the line across the next walkway's mouth, lit once the fight is won.
  const way = (W, w, back = 3) => ({ x: r3(W.from[0] - W.dir[0] * back), z: r3(W.from[1] - W.dir[1] * back), along: r3(Math.atan2(W.dir[0], -W.dir[1])), width: w });
  const spot = (id, o = {}) => { const P = PL[id], i = ORDER.indexOf(id), inW = i > 0 ? WALKS[ORDER[i - 1]] : null;
    return { id, at: P.c, y: P.y, r: 12, from: inW ? inW.to : [P.c[0] - 14, P.c[1] - 6], trigger: P.outline, way: way(WALKS[id], 14), ...o }; };
  // a lantern `back` m before the way on and `side` m to its left, off the line the player walks (pass 432's camera walk: one on it hid him)
  // but beside it, so the walk passes it (pass 457, note 6: at 4 m aside the walk to the vane went by it unlit)
  const lanternOut = (id, back = 4, side = 2) => { const W = WALKS[id]; return { x: r3(W.from[0] - W.dir[0] * back - W.dir[1] * side), z: r3(W.from[1] - W.dir[1] * back + W.dir[0] * side), yaw: r3(Math.atan2(W.dir[0], W.dir[1])) }; };
  const SPOTS = [
    spot('quay', { at: [8, 3] }),
    spot('tollgate'), spot('mill-1'), spot('lock-1', { r: 10 }), spot('weigh'),
    spot('vane', { r: 16, lantern: lanternOut('vane') }),
    spot('mill-2'), spot('lock-2', { r: 10 }), spot('tollhouse', { r: 14 }),
    // its way's fire bowls stand clear of the great lock's wider walkway (pass 432's camera walk: one at its mouth hid him)
    spot('gatewalk', { lantern: lanternOut('gatewalk', 5), way: way(WALKS.gatewalk, 18) }),
  ];
  const KIND = typeof GUSTSTRAIT_KINDS !== 'undefined' ? GUSTSTRAIT_KINDS : {};
  const fill = typeof GUSTSTRAIT_FOES !== 'undefined' ? GUSTSTRAIT_FOES : {};
  const zoneOf = S => {
    const F = fill[S.id] || { foes: [{ kind: 'clerk', at: [0, 3] }] }, toward = face(S.at[0], S.at[1], S.from);
    const fx = -S0(toward), fz = -C0(toward), sx = -fz, sz = fx;
    const enemies = F.foes.map(f => {
      const [s, a] = f.at || [0, 0], x = r3(S.at[0] + sx * s + fx * a), z = r3(S.at[1] + sz * s + fz * a);
      return { enemy: KIND[f.kind] || f.kind, spawn: { x, z, y: S.y, yaw: r3(face(x, z, S.from)) }, ...(f.variant ? { variant: f.variant } : {}) };
    });
    return { id: `gs-${S.id}`, might: F.might || { damage: 1, health: 1.2 }, view: { distance: S.r >= 14 ? 1.2 : 1 }, trigger: S.trigger, way: S.way,
      ...(S.lantern ? { lantern: S.lantern } : {}), floor: S.y, why: (F.why || `a stand-in at the ${S.id}`).slice(0, 90), enemies };
  };
  const G = PL['great-lock'], gx = C0(G.turn), gz = S0(G.turn);
  const OSTREY = [r3(G.c[0] + gx * 12), G.y, r3(G.c[1] + gz * 12)];
  const GATE_IN = WALKS.gatewalk.to;
  const ostreyZone = { id: 'gs-ostrey', might: { damage: 0.8, health: 1.6, pace: 1.2, rest: 1.6, chain: 1.6 }, view: { distance: 1.3 }, trigger: G.outline, floor: G.y,
    way: { x: r3(G.c[0] + gx * 29.5), z: r3(G.c[1] + gz * 29.5), along: r3(Math.atan2(gx, -gz)), width: 10 }, why: 'Old Ostrey on the great lock gate, the wind across it',
    enemies: [{ enemy: 'ostrey', spawn: { x: OSTREY[0], y: OSTREY[1], z: OSTREY[2], yaw: r3(face(OSTREY[0], OSTREY[2], GATE_IN)) } }] };

  // A cold, bright, windy noon: a high white sun, a deep blue sky, clouds racing; the water bright teal and blue.
  const atmosphere = { background: 0xa4bcd2, fog: 0xb0c6da, fogDensity: 0.0026,   // (darkening, 2026-12-09) the strait's clear air drawn to storm-grey
    moon: { color: 0xfff4e0, intensity: 3.4, position: [-40, 70, -30] }, ambient: { color: 0xacbcd0, intensity: 1.3 },
    hemi: { sky: 0xc0d4e8, ground: 0x5a6a70, intensity: 0.8 }, exposure: 0.6, rim: 0xf4f8ff,
    front: { color: 0xd8e4f4, intensity: 0.7 },
    grade: { shadowTint: [0.92, 0.98, 1.08], highlightTint: [1.04, 1.02, 0.98], saturation: 1.15 },
    sky: { zenith: 0x3a78c0, sun: 0xfff0d0, sunDir: [-0.4, 0.8, -0.3] }, embers: 0, dust: 0.02,
    surface: { moss: 0.1, grime: 0.2 }, banners: [0xd83a2a, 0x2a5a8a] };

  const start = { x: -12, z: -5 };
  // The windmills (js/wind-view.js): beside every place, out in the water, and far across the strait; the wind's tell.
  const mills = [[22, -22, 4], [78, 34, 4], [118, -30, 4, 0.5], [92, 14, 4], [160, -4, 4], [204, 76, 4], [214, 28, 4], [262, 58, 4],
    [278, -14, 4], [302, 30, 4], [318, -6, 4], [356, 18, 4], [366, 108, 4], [414, 96, 4], [376, 150, 4], [436, 160, 5], [434, 214, 5],
    [-10, 40, 4], [60, -50, 4], [180, -40, 5], [250, 100, 5], [330, 110, 5], [440, 60, 5], [120, 70, 5]];
  // (pass 445) the flags (js/wind-view.js): two tall poles at each place's far kerb, ahead of whoever walks in, so a fight
  // seen from behind the player always has one in view; at the corners, clear of the walkways' mouths
  const flags = [], walks = rooms.filter(R => R.id.startsWith('walk-')).map(R => grow(corners([(R.rect[0] + R.rect[1]) / 2, (R.rect[2] + R.rect[3]) / 2], [R.rect[1] - R.rect[0], R.rect[3] - R.rect[2]], R.turn), 1.5));
  for (const P of PLACES) {
    const i = ORDER.indexOf(P.id), from = i > 0 ? WALKS[ORDER[i - 1]].to : [start.x, start.z], c = P.c;
    const d = ([x, z]) => Math.hypot(x - from[0], z - from[1]), apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    // each corner pulled in off the kerb; one standing in (or by) a walkway's mouth is never picked (review, pass 445)
    const O = P.outline.map(([x, z]) => { const k = Math.hypot(c[0] - x, c[1] - z) || 1; return [r3(x + (c[0] - x) / k * 0.9), r3(z + (c[1] - z) / k * 0.9)]; })
      .filter(([x, z]) => !walks.some(W => inPoly(W, x, z)));
    const A = O.reduce((a, v) => d(v) > d(a) ? v : a);
    const B = O.filter(v => v !== A).reduce((a, v) => d(v) + 0.8 * apart(v, A) > d(a) + 0.8 * apart(a, A) ? v : a);
    for (const [x, z] of [A, B]) flags.push([x, z, P.y]);
  }
  // (pass 445) the stone places' own kit (tools/blender/gs_places.py, js/baked/guststrait-places.js; `harbour.pieces`):
  // black bollards on every stone place's lip outside its kerb; a lock gate across each chamber at each end of the two
  // lock walls, hung from the far wall, its white balance beam lying back on it; a toll booth on each lock's far wall
  // and one on the shore by the quay, its toll bar lowered along the wall. Nobody walks where they stand.
  const pieces = [];
  for (const P of PLACES) if (P.kind === 'stone') {
    const O = P.outline, n = O.length;
    for (let i = 0; i < n; i++) {
      const [ax, az] = O[i], [bx, bz] = O[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.round(L / 7));
      const ox = (bz - az) / L, oz = -(bx - ax) / L, c = P.c, out = Math.sign((ax - c[0]) * ox + (az - c[1]) * oz) || 1;   // the side away from the centre
      for (let j = 0; j < k; j++) { const t = (j + 0.5) / k; pieces.push(['gs-bollard', r3(ax + (bx - ax) * t + ox * out * 0.35), P.y - 0.1, r3(az + (bz - az) * t + oz * out * 0.35), 0]); }
    }
  }
  for (const id of ['lock-1', 'lock-2']) {
    const P = PL[id], ux = C0(P.turn), uz = S0(P.turn), nx = -S0(P.turn), nz = C0(P.turn), half = P.size[0] / 2 - 1.2;
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {   // the leaf from the far wall's face (16 m out) across toward the lock wall
        const hx = P.c[0] + ux * end * half + nx * side * 16, hz = P.c[1] + uz * end * half + nz * side * 16;
        pieces.push(['gs-gate', r3(hx), P.y - 0.1, r3(hz), r3(Math.atan2(nz * side, -nx * side))]);
      }
      const bx = P.c[0] + nx * side * 19, bz = P.c[1] + nz * side * 19;   // a booth on the far wall, its bar along the wall
      pieces.push(['gs-booth', r3(bx - ux * 3), P.y - 0.1, r3(bz - uz * 3), r3(Math.atan2(-uz, ux))]);
    }
  }
  pieces.push(['gs-booth', -27.5, 3.2, 10, -PI / 2]);   // the quay's, on the shore behind its west kerb, its bar along the shore
  const spotList = SPOTS.map(S => {
    const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]) || 1, ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
    return { id: S.id, at: S.at, y: S.y, r: S.r, from: S.from.map(r3), shot: [r3(S.at[0] + ux * 9), S.y + 4, r3(S.at[1] + uz * 9)] };
  }).concat([{ id: 'ostrey', at: [OSTREY[0], OSTREY[2]], y: G.y, r: 14, from: GATE_IN.map(r3), shot: [r3(GATE_IN[0]), G.y + 5, r3(GATE_IN[1])] }]);
  const DOOR = [r3(G.c[0] + gx * 28.8), r3(G.c[1] + gz * 28.8)];
  return {
    id: 'guststrait', layout: 'rooms', alert: true, cull: true, wakeZones: true,
    // (pass 432) the island's rule. Call: a gust every so often, long enough to use (a stun lands in it, a foe flies);
    // the player walks into it at a crawl, never stopped. Override: a reader who never uses it on a foe.
    wind: { calm: [7, 11], gust: [3.5, 5], push: 4.2, fling: 26, first: 4, seed: 6, mills, flags },
    turns: { at: 1, fighters: 3 },
    name: 'Gust Strait',
    description: 'Old Ostrey\'s toll town across a windy strait. The wind takes whatever it can lift.',
    help: 'Checkpoints save on their own: the customs square and the gate walk.',
    wallHeight: 7, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, rooms, ramps, blocks: [], houses: [], props: [],
    harbour: {
      sea: { y: -1.5, shallow: 0x5ac0cc, mid: 0x2a8ab0, deep: 0x1a5a90, foam: 0xf8fcff, mark: 0xe8f6fa, marks: 0.45, centre: [200, 60], size: 1400, fade: [240, 680] },
      far: 900,
      land, decks, pieces,
      pieceColors: { iron: 0x16161a, paint: 0xf2f0ea, tar: 0x2a2018, timber: 0x5a3e28, navy: 0x1e3a70, navy2: 0x142850, dark: 0x1a2028, red: 0xc8281c },
      fires: [[-440, 300, 18, 8]],
      islands: [[-200, 220, 60, 50, 26, 0.6], [260, -200, 80, 40, 30, 0.6], [620, 200, 70, 60, 34, 0.65], [200, 380, 90, 50, 30, 0.7], [-160, -180, 60, 40, 30, 0.5]],
      clouds: [[-60, 110, 160, 190, 0], [160, 120, 260, 200, 1], [360, 100, -80, 170, 2], [500, 110, 200, 180, 3], [100, 130, -160, 200, 4]],
      colors: { wall: 0x8e4a38, weed: 0x3a5a4a, coping: 0xeae6dc, rock: 0x6a6a64, rock2: 0x5a5a56, rock3: 0x7a7a72, grass: 0x6a8a58,
        plank: 0xa07e58, plank2: 0x8e6e4c, plank3: 0xb08c64, dark: 0x3a2a1e, pile: 0x4a3626, beam: 0x5e4430, bollard: 0x3a3430, post: 0x5e4430, rope: 0xd8c08c,
        port: 0x2a1c14, boat: 0x7a5a3a, boatSeat: 0xa07a50, wheel: 0x7a5030, island: 0x5a6a70, islandTop: 0x6a8a58,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    start: { ...start, yaw: r3(face(start.x, start.z, [12, 6])) },
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), ostreyZone],
    dispersed: [],
    story: {
      boss: 'ostrey', lantern: 'post',
      par: { time: 1300, damage: 450 },
      twoCheckpoints: true,
      tries: [4, 7],   // tier 3, as Frostgate (STORY.md tiers; PLAN S5: boss tries rise tier by tier)
      doors: [{ id: 'gs-door', x: DOOR[0], z: DOOR[1], yaw: r3(face(DOOR[0], DOOR[1], [G.c[0], G.c[1]])), to: 'aurel', trigger: [DOOR[0] - 1.6, DOOR[0] + 1.6, DOOR[1] - 1, DOOR[1] + 1] }],   // (pass 433) on to Aurel, the tier's last, which sails to the Wreck Throne
      cutscenes: [
        // The opening: from your shoulder out over the strait, the mills turning, the great lock far off. (pass 455: one shot, STORY.md "How it is told")
        { id: 'gs-opening', at: 'start', then: { goal: [WALKS.quay.from[0], 3.6, WALKS.quay.from[1]] }, shots: [
          { time: 2.8, from: [-18, 6, -12], to: [-16, 6.6, -9], look: [40, 6, 10], lookTo: [120, 10, 10], line: 'Gust Strait. Everything here pays a toll. Everything.' },
        ] },
        // His entrance: onto the great lock's south end, him on the gate, his lantern lit.
        { id: 'gs-ostrey', trigger: [GATE_IN[0] - 6, GATE_IN[0] + 6, GATE_IN[1] - 2, GATE_IN[1] + 6], then: { goal: [OSTREY[0], G.y + 3, OSTREY[2]] }, shots: [
          { time: 2.4, from: [GATE_IN[0], G.y + 3.5, GATE_IN[1] - 2], to: [GATE_IN[0], G.y + 4, GATE_IN[1]], look: [OSTREY[0], G.y + 4, OSTREY[2]], lookTo: [OSTREY[0], G.y + 4.5, OSTREY[2]],
            line: 'The toll is everything you carry. Including the years.' },
        ] },
        // His fall: round him as he goes down on his gate, then the way out (the door along the gate)
        { id: 'gs-end', at: 'end', delay: 0.3, then: { goal: [DOOR[0], G.y + 1.5, DOOR[1]] }, shots: [
          { time: 2.6, around: 'gs-ostrey', fall: 0.3, from: [12, 7, 6], to: [10, 6, 5], look: [0, 2.4, 0], lookTo: [0, 1, 0] },
        ] },
      ],
    },
    spots: spotList,
  };
})();
STORY_LEVELS.push(GUSTSTRAIT);
// (pass 502, R5) Old Ostrey's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in js/data/rush.js):
// the sea wharf's deck and rails on ARENA's own bounds, under Gust Strait's pale sky. No `story`. Every box and prop sits
// outside the ring (|x| > 18 or |z| > 13, and clear of the walls). `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const GUSTSTRAIT_BACKDROP = (() => {
  const C = GUSTSTRAIT.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [];
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  block(-13.5, 15.6, 21, 2.8, C.coping); block(13.5, 15.6, 21, 2.8, C.coping);        // the stone toll quays either side of the jetty
  block(0, -15.6, 48, 2.8, C.coping); block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  block(0, -22, 52, 10, C.wall);                                                      // the town's ground behind the quays
  // the canal's lock: two gate leaves in their walls, a gap between, on the east side of the ring
  block(25.5, -8, 3.2, 9, C.coping, 3.6, TOP); block(25.5, 8, 3.2, 9, C.coping, 3.6, TOP);
  B.push([24.2, TOP, -6.4, 1.0, 5.2, 0.4, C.plank2]); B.push([24.2, TOP, 6.4, 1.0, 5.2, 0.4, C.plank2]);   // the gate leaves
  B.push([24.2, TOP, 0, 0.5, 2.6, 0.5, C.post]);                                       // the lock's bollard between them
  // the windmill on the west, its tower and cross-sails
  block(-27.5, -18, 5, 5, C.rock3, 12, TOP); B.push([-27.5, 12, -18, 3.4, 2.4, 3.4, C.dark]);   // tower and cap
  B.push([-27.5, 12.2, -18, 0.5, 9, 0.4, C.beam]); B.push([-27.5, 12.2, -18, 9, 0.5, 0.4, C.beam]);   // the sails' cross
  B.push([-27.5, 12.2, -15.4, 1.0, 1.0, 0.8, C.post]);                                 // the hub
  // a toll house by the quay with a lit lamp, and the barrier pole
  block(-12.5, 17.5, 4.6, 3.6, C.plank, 3.8, TOP); B.push([-12.5, 4.6, 17.5, 4.8, 0.5, 4, C.dark]);   // the roof
  B.push([-12.5, 3.2, 16.0, 0.4, 0.4, 0.4, C.fireGlow, true]);                          // the toll lamp
  B.push([-19.6, 1.4, 14.6, 0.2, 2.8, 0.2, C.post]);                                    // the toll pole
  P.push({ kind: 'cart', x: 19.6, z: -15.5, yaw: 0.2 }, { kind: 'crates', x: -20.6, z: -5.5, yaw: 0.6 },
    { kind: 'barrels', x: 21.4, z: 9.5, yaw: 0 }, { kind: 'stall', x: -6.5, z: 16.5, yaw: Math.PI });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const GUSTSTRAIT_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'guststrait-boss-arena', name: 'Gust Strait, the toll quay',
    description: 'Old Ostrey\'s island: the sea wharf\'s deck and rails, with the canal lock, windmill and toll quays about it.',
    help: 'The sea wharf\'s deck and rails, with Gust Strait\'s lock gates, windmill and toll quays about it, under a pale sky.',
    atmosphere: GUSTSTRAIT.atmosphere, bonfires: [], dispersed: [], backdrop: GUSTSTRAIT_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(GUSTSTRAIT_BOSS_ARENA);
}

late.register({ get GUSTSTRAIT() { return GUSTSTRAIT; }, get GUSTSTRAIT_BACKDROP() { return GUSTSTRAIT_BACKDROP; } });
export { GUSTSTRAIT, GUSTSTRAIT_BACKDROP };
