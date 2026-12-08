// Moved from js/levels/brassdeep.js by tools/migrate/to-modules.mjs.
import { ARENA } from './arena.js';
import { STORY_LEVELS } from './story-greybox.js';
import { BRASSDEEP_FOES } from './brassdeep-foes.js';
import { late } from '../late.js';
// ============================================================================
// Brassdeep: Hale and Harrow's island, the salvage town over a drowned city (pass 446; docs/story/brassdeep-progress.md)
// ============================================================================
// The island's idea is the air line (js/airline.js): its divers work in pairs, two helmets on one line, and a wound on
// one is pumped back out of him unless his partner is struck too; the last of a line suits up. The road goes out across
// the water from the boat landing, raft to drowned roof to raft, toward the great crane and the great diving bell under
// it, the drowned city's belfry, dome and the crane pier the only high ground. x east, z north.
//   The landing (y 1)        the boat landing raft; a pair of mudlarks.
//   The pump rafts (y 1)     the town's pumps: two pairs.
//   The drowned roof (y 3.5) up onto a drowned house's flat roof: a Bellhead and his Tender.
//   The belfry (y 7)         the drowned belfry's gallery, a crane hand on it.
//   The market (y 1)         down the long stair to the floating market.
//   The crane barge (y 1.6)  Old Ironlung and his line (checkpoint 1 on its way out).
//   The dome (y 5)           the drowned dome's drum.
//   The salvage yard (y 1)   the hauled-up wrecks; crane hands on two sides.
//   The ropewalk (y 1)       the long raft where the hoses are laid out; the tenders.
//   The bell rafts (y 1)     diving bells hung on their frames.
//   The crane pier (y 8)     up the great crane's pier.
//   The causeway (y 1)       the pontoon causeway to the great bell: the biggest crowd (checkpoint 2 at its end).
//   The great bell (y 2.4)   the great diving bell's deck: Hale and Harrow, on one line.
// Fight places are named spots (`SPOTS`); who stands in them is BRASSDEEP_FOES (js/levels/brassdeep-foes.js), keyed by
// spot id. Loaded after js/levels/brassdeep-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS),
// before js/data/levels.js.
const BRASSDEEP = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, S0 = Math.sin, C0 = Math.cos, PI = Math.PI;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  const blob = ([cx, cz], [rx, rz], rot, seed, n = 14) => Array.from({ length: n }, (_, i) => {
    const a = 2 * PI * i / n + 0.12 * S0(seed * 1.7 + i * 2.3), k = 1 + 0.08 * S0(seed + 3 * a) + 0.06 * S0(seed * 2.1 + 5 * a);
    const lx = C0(a) * rx * k, lz = S0(a) * rz * k;
    return [r3(cx + lx * C0(rot) - lz * S0(rot)), r3(cz + lx * S0(rot) + lz * C0(rot))];
  });
  const ring = ([cx, cz], r, n, rot = 0) => Array.from({ length: n }, (_, i) => [r3(cx + r * C0(rot + 2 * PI * i / n)), r3(cz + r * S0(rot + 2 * PI * i / n))]);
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

  // ---- The palette: a white overcast noon over sea-green water; wet raft planks, green drowned tiles, brass ----
  const raft = { floor: 0x8a7458, wall: 0x5a4a38 }, tiles = { floor: 0x4e8a76, wall: 0x2e5a4e }, gallery = { floor: 0xa8a090, wall: 0x6e6a5e };
  const barge = { floor: 0x5a5048, wall: 0x3a3430 }, copper = { floor: 0x5aa890, wall: 0x2e6a5a }, steel = { floor: 0x6a6e72, wall: 0x44484c };
  const brass = { floor: 0x7c6234, wall: 0x5a4220, ground: 'metal' };   // riveted plate, dulled by the sea (a bright brass read as a flat orange disk)
  // Every edge a rail or a kerb over the water; railGuard (as Stormhold's): bodies meet every rail 3 m higher than drawn,
  // so no knock or throw carries one into the sea.
  const R_ = 'rail', KERB = 0.5, railGuard = 3, WALK_RAIL = 1.0;
  const kerbed = { railHeight: KERB, railGuard };

  const rooms = [], ramps = [], land = [], decks = [];
  // A raft: a turned rect of planks over drums (drawn by the harbour's decks), kerbed all round.
  const deck = (id, c, size, turn, y, look = raft) => { rooms.push({ id, rect: rectOf(c, size), turn: r3(turn), y, open: true, height: 7, ...look, unseen: true, edges: { n: R_, s: R_, e: R_, w: R_ }, ...kerbed }); decks.push({ room: id, piles: true }); };
  // A place of the drowned city: an outline on its stone walls out of the water (a roof, a gallery, a drum), railed.
  const stoneRoom = (id, outline, y, look) => { rooms.push({ id, outline, y, open: true, height: 7, ...look, edges: outline.map(() => R_), railHeight: 1.0, railGuard }); land.push({ outline: grow(outline, 0.6), top: y - 0.1, kind: 'wall' }); };

  // ---- The places, in the order you walk them ----
  const PLACES = [
    { id: 'landing', kind: 'deck', c: [0, 0], size: [26, 20], turn: 0.15, y: 1 },
    { id: 'pumps', kind: 'deck', c: [8, 40], size: [32, 22], turn: -0.25, y: 1, extra: [{ c: [-8, 50], size: [12, 10], turn: 0.5 }] },
    { id: 'roofs', kind: 'stone', c: [-8, 82], outline: blob([-8, 82], [17, 13], 0.2, 4), y: 3.5, look: tiles },
    { id: 'belfry', kind: 'stone', c: [-34, 116], outline: corners([-34, 116], [24, 24], PI / 4), y: 7, look: gallery },
    { id: 'market', kind: 'deck', c: [-6, 172], size: [34, 24], turn: 0.3, y: 1, extra: [{ c: [-26, 180], size: [14, 16], turn: -0.2 }, { c: [-28, 160], size: [10, 10], turn: 0.7 }] },
    { id: 'cranes', kind: 'deck', c: [28, 196], size: [38, 22], turn: -0.35, y: 1.6, look: barge },
    { id: 'dome', kind: 'stone', c: [60, 234], outline: ring([60, 234], 15, 10, 0.2), y: 5, look: copper },
    { id: 'hulls', kind: 'deck', c: [46, 276], size: [38, 26], turn: 0.2, y: 1 },
    { id: 'ropewalk', kind: 'deck', c: [6, 304], size: [46, 16], turn: 2.6, y: 1 },
    { id: 'bells', kind: 'deck', c: [-30, 330], size: [30, 28], turn: 0.4, y: 1 },
    { id: 'gantry', kind: 'stone', c: [-48, 392], outline: corners([-48, 392], [40, 16], PI / 2 + 0.15), y: 8, look: steel },
    { id: 'causeway', kind: 'deck', c: [-22, 456], size: [44, 22], turn: 1.19, y: 1 },
  ].map(P => ({ ...P, outline: P.outline || corners(P.c, P.size, P.turn) }));
  const PL = Object.fromEntries(PLACES.map(P => [P.id, P]));
  for (const P of PLACES) {
    if (P.kind === 'deck') { deck(P.id, P.c, P.size, P.turn, P.y, P.look); (P.extra || []).forEach((X, i) => deck(`${P.id}-${i + 1}`, X.c, X.size, X.turn, P.y, P.look)); }
    else stoneRoom(P.id, P.outline, P.y, P.look);
  }
  // The great bell: its round brass deck, the widest arena on the road (two sisters twice your height)
  const BELL = { id: 'greatbell', c: [14, 506], r: 29, y: 2.4 };   // Call: wider than Stormhold's flensing deck, the widest duel before it
  BELL.outline = ring(BELL.c, BELL.r, 20, 0.08);
  rooms.push({ id: 'greatbell', outline: BELL.outline, y: BELL.y, open: true, height: 8, ...brass, edges: BELL.outline.map(() => R_), railHeight: 1.0, railGuard });

  // ---- The ways between: railed gangways on drums, a ramp or a stair where the heights differ ----
  const walkway = (id, A, B, w = 10) => {
    const dx = B.c[0] - A.c[0], dz = B.c[1] - A.c[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    const tA = exitAt(A.outline, A.c[0], A.c[1], ux, uz), tB = L - exitAt(B.outline, B.c[0], B.c[1], -ux, -uz), turn = Math.atan2(uz, ux);
    const at = t => [A.c[0] + ux * t, A.c[1] + uz * t];
    const piece = (pid, t0, t1) => { const [cx, cz] = at((t0 + t1) / 2); return { id: pid, rect: rectOf([cx, cz], [t1 - t0, w]), turn: r3(turn) }; };
    const flat = (pid, t0, t1, y) => { rooms.push({ ...piece(pid, t0, t1), y, open: true, height: 7, ...raft, unseen: true, edges: { n: R_, s: R_, e: R_, w: R_ }, railHeight: WALK_RAIL, railGuard }); decks.push({ room: pid, piles: true }); };
    if (A.y === B.y) flat(id, tA - 2.5, tB + 2.5, A.y);
    else {
      const run = Math.abs(B.y - A.y) / 0.32, mid = (tA + tB) / 2, r0 = Math.max(tA + 1, mid - run / 2), r1 = Math.min(tB - 1, mid + run / 2);
      flat(`${id}-a`, tA - 2.5, r0, A.y); flat(`${id}-b`, r1, tB + 2.5, B.y);
      ramps.push({ ...piece(id, r0, r1), axis: 'x', from: A.y, to: B.y, height: 6, edges: { n: R_, s: R_ }, railHeight: WALK_RAIL, railGuard, ...raft, stairs: Math.abs(B.y - A.y) > 3 });
    }
    return { from: at(tA).map(r3), to: at(tB).map(r3), dir: [ux, uz], mid: at((tA + tB) / 2).map(r3) };
  };
  const ORDER = PLACES.map(P => P.id), WALKS = {};
  for (let i = 0; i + 1 < ORDER.length; i++) WALKS[ORDER[i]] = walkway(`walk-${ORDER[i]}`, PL[ORDER[i]], PL[ORDER[i + 1]]);
  WALKS.causeway = walkway('walk-causeway', PL.causeway, BELL, 12);

  // ---- Fight spots (BRASSDEEP_FOES fills them) ----
  // at: the spot's centre; y its floor; r its clear radius; trigger the ground that wakes it; from where the player comes
  // in (foes face it); way: the line across the next gangway's mouth, lit once the fight is won.
  const way = (W, w, back = 3) => ({ x: r3(W.from[0] - W.dir[0] * back), z: r3(W.from[1] - W.dir[1] * back), along: r3(Math.atan2(W.dir[0], -W.dir[1])), width: w });
  const spot = (id, o = {}) => { const P = PL[id], i = ORDER.indexOf(id), inW = i > 0 ? WALKS[ORDER[i - 1]] : null;
    return { id, at: P.c, y: P.y, r: 12, from: inW ? inW.to : [P.c[0] - 2, P.c[1] - 9], trigger: P.outline, way: way(WALKS[id], 14), ...o }; };
  // a lantern `back` m before the way on and `side` m to its left, off the line the player walks
  const lanternOut = (id, back = 4, side = 4) => { const W = WALKS[id]; return { x: r3(W.from[0] - W.dir[0] * back - W.dir[1] * side), z: r3(W.from[1] - W.dir[1] * back + W.dir[0] * side), yaw: r3(Math.atan2(W.dir[0], W.dir[1])) }; };
  const SPOTS = [
    spot('landing', { r: 10 }), spot('pumps'), spot('roofs'), spot('belfry', { r: 11 }), spot('market', { r: 13 }),
    spot('cranes', { r: 14, lantern: lanternOut('cranes') }),
    spot('dome', { r: 13 }), spot('hulls', { r: 13 }), spot('ropewalk', { r: 12 }), spot('bells', { r: 13 }), spot('gantry', { r: 10 }),
    spot('causeway', { r: 14, lantern: lanternOut('causeway', 5) }),
  ];

  // The air line (js/airline.js): how long a wound waits for the partner's blow, how fast it pumps back, what the last
  // of a line gains. Picked by play (pass 446, `Call:` lines in its commits).
  // Call (fresh-play): the first pump took a wound back in a breath, and a fight against one foe at a time ran past the
  // limit; now it waits longer for the partner's blow and seeps back, so focusing one costs time, not the fight. The pump
  // a share of the wound, not of the bar: the sisters' wounds came back as fast as a mudlark's whole bar.
  const airline = { hold: 3.2, pump: 0.3, suit: { pace: 1.3, damage: 1.25, poise: 1.6 } };
  const KIND = { mudlark: 'bdMudlark', bellhead: 'bdBellhead', tender: 'bdTender', craneman: 'bdCraneman', ironlung: 'bdIronlung' };
  const fill = typeof BRASSDEEP_FOES !== 'undefined' ? BRASSDEEP_FOES : {};
  const zoneOf = S => {
    const F = fill[S.id] || { foes: [{ kind: 'mudlark', at: [-2, 4], line: 'a' }, { kind: 'mudlark', at: [2, 4], line: 'a' }] }, toward = face(S.at[0], S.at[1], S.from);
    // `at`: [side, ahead] m in the spot's own frame, ahead away from the way in
    const fx = -S0(toward), fz = -C0(toward), sx = -fz, sz = fx;
    const enemies = F.foes.map(f => {
      const [s, a] = f.at || [0, 0], x = r3(S.at[0] + sx * s + fx * a), z = r3(S.at[1] + sz * s + fz * a);
      return { enemy: KIND[f.kind], spawn: { x, z, y: S.y, yaw: r3(face(x, z, S.from)) }, ...(f.line ? { line: f.line } : {}) };
    });
    return { id: `bd-${S.id}`, might: F.might || { damage: 1, health: 1 }, view: { distance: S.r >= 13 ? 1.2 : 1.05 }, trigger: S.trigger, way: S.way,
      ...(S.lantern ? { lantern: S.lantern } : {}), floor: S.y, why: (F.why || `a stand-in at the ${S.id}`).slice(0, 90), enemies };
  };
  const BELL_IN = WALKS.causeway.to, bx = (BELL.c[0] - BELL_IN[0]), bz = (BELL.c[1] - BELL_IN[1]), bl = Math.hypot(bx, bz), bu = [bx / bl, bz / bl];
  const HALE = [r3(BELL.c[0] + bu[0] * 6 - bu[1] * 5), r3(BELL.c[1] + bu[1] * 6 + bu[0] * 5)], HARROW = [r3(BELL.c[0] + bu[0] * 6 + bu[1] * 5), r3(BELL.c[1] + bu[1] * 6 - bu[0] * 5)];
  // Call (pass 446): the sisters on one line too: the island's rule held to the end. Override: story-curve past tier 5.
  // Call (fresh-play): at damage 0.8 the sisters took a try past tier 5's guide with the line on; a little softer.
  const bossZone = { id: 'bd-greatbell', might: { damage: 0.7, health: 1.0, pace: 1.1, rest: 1.3 }, view: { distance: 1.35 }, trigger: BELL.outline, floor: BELL.y,
    way: { x: r3(BELL.c[0] + bu[0] * (BELL.r - 3)), z: r3(BELL.c[1] + bu[1] * (BELL.r - 3)), along: r3(Math.atan2(bu[0], -bu[1])), width: 6 }, why: 'Hale and Harrow on the great diving bell\'s deck, one suit and one line between them',
    enemies: [
      { enemy: 'hale', line: 'sisters', spawn: { x: HALE[0], y: BELL.y, z: HALE[1], yaw: r3(face(HALE[0], HALE[1], BELL_IN)) } },
      { enemy: 'harrow', line: 'sisters', spawn: { x: HARROW[0], y: BELL.y, z: HARROW[1], yaw: r3(face(HARROW[0], HARROW[1], BELL_IN)) } },
    ] };

  // A white overcast noon: a high pale sun through cloud, the sea bright sea-green, brass and verdigris catching it.
  const atmosphere = { background: 0xa9bcb8, fog: 0xa4b6b0, fogDensity: 0.003,   // (darkening, 2026-12-09) the pale day drawn to storm-grey over the water
    moon: { color: 0xfff6e8, intensity: 3.0, position: [30, 80, -40] }, ambient: { color: 0xa8bcb4, intensity: 1.35 },
    hemi: { sky: 0xccdcd6, ground: 0x4a6a60, intensity: 0.85 }, exposure: 0.6, rim: 0xfff0d0,
    front: { color: 0xe0e8e4, intensity: 0.75 },
    grade: { shadowTint: [0.92, 1.02, 1.0], highlightTint: [1.04, 1.02, 0.96], saturation: 1.12 },
    sky: { zenith: 0x9ab4b8, sun: 0xfff8e8, sunDir: [0.3, 0.85, -0.3] }, embers: 0, dust: 0.02,
    surface: { moss: 0.25, grime: 0.3 }, banners: [0xe8461c, 0x2cc0a0] };

  // ---- The salvage town (js/baked/brassdeep-places.js, tools/blender/bd_places.py): drawn beside the walks, never on them ----
  // [model, x, floor y, z, yaw, scale?]: cranes and pumps on their own rafts, diving bells on frames, the drowned city's
  // spires out of the water, the great bell's body under its deck. tests/brassdeep-blockout.cjs holds them off the floors.
  const pieces = [
    ['bd-pump', 26, 1, 52, 0.4], ['bd-pump', -22, 1, 30, -0.5], ['bd-shack', 30, 1, 22, 1.2], ['bd-shack', -24, 1, 6, -0.3],
    ['bd-spire', -36, -0.5, 70, 0], ['bd-spire', 20, -0.5, 92, 0.8, 1.2], ['bd-spire', -60, -0.5, 136, 0.3, 1.4],
    ['bd-crane', 8, 1, 130, 2.2], ['bd-shack', -36, 1, 196, 0.3], ['bd-pump', 20, 1, 152, 1.5],
    ['bd-crane', 56, 1.6, 172, -0.4, 1.2], ['bd-crane', 2, 1.6, 214, 2.6],
    ['bd-spire', 92, -0.5, 222, 0.5, 1.5], ['bd-spire', 30, -0.5, 248, 1.1],
    ['bd-crane', 76, 1, 296, -0.9], ['bd-bell', 70, 1, 258, 0.2],
    ['bd-bell', -48, 1, 312, 0.5], ['bd-bell', -10, 1, 350, -0.4], ['bd-pump', -58, 1, 358, 1.0], ['bd-shack', 34, 1, 322, 0.2],
    ['bd-crane', -26, 8, 410, 1.6, 1.8], ['bd-spire', -84, -0.5, 380, 0.2, 1.6], ['bd-spire', -72, -0.5, 440, 1.3, 1.2],
    ['bd-crane', 40, 1, 480, -2.4, 2.4], ['bd-greatbell', BELL.c[0], BELL.y, BELL.c[1], 0, r3(BELL.r / 22)],   // the bell modelled for a 22 m deck
    // round the great bell, clear of the way in: the salvage fleet's derricks over its rim, drowned belfries, a bell on its frame
    ...[[0.5, 'bd-crane', 1, 2.0], [1.5, 'bd-spire', -0.5, 1.5], [2.5, 'bd-bell', 1, 1.6], [3.1, 'bd-crane', 1, 1.7], [5.2, 'bd-spire', -0.5, 1.3], [5.9, 'bd-shack', 1, 1.2]]
      .map(([a, m, y, s]) => [m, r3(BELL.c[0] + Math.cos(a) * (BELL.r + 10)), y, r3(BELL.c[1] + Math.sin(a) * (BELL.r + 10)), r3(Math.PI / 2 - a), s]),
  ];
  const pieceColors = { brass: 0xc8902e, verd: 0x3aa890, iron: 0x2e3236, steel: 0x6a7076, wood: 0x6a5038, plank: 0x8a7458, tin: 0x8a9aa0, roof: 0x9a4a2a,
    stone: 0x8a8a7e, tile: 0x3e7a66, glass: 0x1a3a34, rope: 0xc8a870, hose: 0xe8461c, dark: 0x1a1614, window: 0xfff0c0 };
  // the hauled-up wrecks: lying on the salvage yard's rafts and hanging off the cranes (js/sea-dress.js `wreck` hulls)
  const wreck = (i, at, yaw, len, deck, list, pitch = 0) => ({ id: `bd-wreck-${i}`, at, yaw, len, beam: len * 0.34, deck, wreck: true, keel: 3, list, pitch,
    mast: 5 + (i % 3) * 3, mastAt: 0.15, hull: [0x2e3a36, 0x3a2e24, 0x2a3434][i % 3], wale: 0x2a6a5a, trim: 0x6a7a6a, castle: 0x2e2a24,
    sail: 0x6a7a6e, stripe: 0x2a5a4a, flag: 0x1a1414, window: 0x1a2420, spar: 0x2a221a, rope: 0x4a3a2a });
  const ships = [wreck(0, [72, 284], 1.4, 26, 1.2, 0.35, 0.1), wreck(1, [20, 262], -0.6, 22, 1.0, -0.4), wreck(2, [-56, 300], 2.2, 24, 0.8, 0.5, -0.2),
    wreck(3, [82, 190], 0.4, 20, 4, 0.2, 0.35), wreck(4, [-70, 410], 1.2, 30, 0.6, -0.3)];

  const start = { x: -2, z: -6 };
  const spotList = SPOTS.map(S => {
    const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]) || 1, ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
    return { id: S.id, at: S.at, y: S.y, r: S.r, from: S.from.map(r3), shot: [r3(S.at[0] + ux * 9), S.y + 4, r3(S.at[1] + uz * 9)] };
  }).concat([{ id: 'greatbell', at: BELL.c, y: BELL.y, r: BELL.r - 4, from: BELL_IN.map(r3), shot: [r3(BELL_IN[0]), BELL.y + 5, r3(BELL_IN[1])] }]);
  const DOOR = [r3(BELL.c[0] + bu[0] * (BELL.r - 2.5)), r3(BELL.c[1] + bu[1] * (BELL.r - 2.5))];
  return {
    id: 'brassdeep', layout: 'rooms', alert: true, cull: true, wakeZones: true, blockout: true,
    airline,
    turns: { at: 1, fighters: 3 },
    name: 'Brassdeep',
    description: 'Hale and Harrow\'s salvage town over a drowned city. Its divers come in pairs on one air line: strike both.',
    help: 'Checkpoints: the lanterns at the crane barge and at the causeway\'s end.',
    wallHeight: 7, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, rooms, ramps, blocks: [], houses: [], props: [],
    harbour: {
      sea: { y: -0.6, shallow: 0x6ac8b0, mid: 0x3a9a90, deep: 0x1e6a6e, foam: 0xf4fbf6, mark: 0xe0f2ea, marks: 0.35, centre: [0, 240], size: 1400, fade: [240, 660] },
      far: 900,
      land, decks, ships, pieces, pieceColors,
      boats: [[-8, -16, 0.2], [24, 6, 1.6], [-30, 160, 2.4], [44, 300, 0.9]],
      fires: [[-380, -340, 18, 8]],
      islands: [[-260, 200, 60, 40, 30, 0.6], [280, 120, 70, 50, 30, 0.6], [240, 560, 70, 60, 34, 0.65], [-220, 520, 60, 40, 30, 0.6]],
      clouds: [[-120, 90, 200, 180, 0], [180, 100, 300, 200, 1], [-40, 90, 520, 170, 2], [260, 96, 40, 160, 3]],
      colors: { wall: 0x7a7e72, weed: 0x2e6a52, coping: 0xa8a696, rock: 0x5a5e58, rock2: 0x4a4e4a, rock3: 0x6a6e66, grass: 0x5a7a58,
        plank: 0x8a7458, plank2: 0x7a6448, plank3: 0x9a8262, dark: 0x2a2018, pile: 0x3e3226, beam: 0x4e3e2c, bollard: 0x3a3430, post: 0x4e3e2c, rope: 0xc8a870,
        port: 0x1a1410, boat: 0x6a5038, boatSeat: 0x9a7a50, wheel: 0x6a4a2a, island: 0x5a6a66, islandTop: 0x5a7a58,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    start: { ...start, yaw: r3(face(start.x, start.z, [4, 6])) },
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), bossZone],
    dispersed: [],
    // The way across, as a player walks it (tools/level-way.cjs): each place's way in, across it and out.
    walk: [[start.x, start.z, 1], ...ORDER.flatMap((id, i) => {
      const P = PL[id], inW = i > 0 ? WALKS[ORDER[i - 1]] : null, out = WALKS[id];
      return [...(inW ? [[inW.to[0], inW.to[1], P.y]] : []), [P.c[0], P.c[1], P.y], [out.from[0], out.from[1], P.y]];
    }), [BELL_IN[0], BELL_IN[1], BELL.y], [BELL.c[0], BELL.c[1], BELL.y]].map(p => p.map(r3)),
    story: {
      boss: 'hale', lantern: 'post',
      par: { time: 1500, damage: 550 },
      twoCheckpoints: true,
      tries: [5, 9],   // tier 5, as Stormhold (STORY.md tiers; PLAN S5: boss tries rise tier by tier)
      // (pass 444) Brassdeep's end sails on to Bellbrawl, tier 5 as it is; Bellbrawl's sails on to Starspire
      doors: [{ id: 'bd-door', x: DOOR[0], z: DOOR[1], yaw: r3(face(DOOR[0], DOOR[1], BELL.c)), to: 'bellbrawl', trigger: [DOOR[0] - 1.6, DOOR[0] + 1.6, DOOR[1] - 1.6, DOOR[1] + 1.6].map(r3) }],
      cutscenes: [
        // The opening: from your shoulder out over the rafts and the drowned spires to the great crane on the horizon. (pass 455: one shot, STORY.md "How it is told")
        { id: 'bd-opening', at: 'start', then: { goal: [WALKS.landing.from[0], 2.2, WALKS.landing.from[1]] }, shots: [
          { time: 2.8, from: [-8, 5, -18], to: [-7, 5.6, -15], look: [4, 3, 20], lookTo: [0, 8, 90], line: 'Brassdeep. Nobody dives alone. Nobody surfaces alone.' },
        ] },
        // Their entrance: off the end of the causeway, the two of them on the bell's deck, the hose between them.
        { id: 'bd-sisters', trigger: [BELL_IN[0] - 6, BELL_IN[0] + 6, BELL_IN[1] - 6, BELL_IN[1] + 2].map(r3), then: { goal: [BELL.c[0], BELL.y + 3, BELL.c[1]] }, shots: [
          { time: 2.6, from: [BELL_IN[0], BELL.y + 3.5, BELL_IN[1]], to: [r3(BELL_IN[0] + bu[0] * 2), BELL.y + 4, r3(BELL_IN[1] + bu[1] * 2)],
            look: [BELL.c[0], BELL.y + 4, BELL.c[1]], lookTo: [BELL.c[0], BELL.y + 4.5, BELL.c[1]], line: 'One suit. One star. Two of us — until there aren\'t two.' },
        ] },
        // Their fall: round the bell's deck as the last goes down, then the way off it (the door at its far side).
        { id: 'bd-end', at: 'end', delay: 0.3, then: { goal: [DOOR[0], BELL.y + 1.5, DOOR[1]] }, shots: [
          { time: 2.6, around: 'bd-greatbell', fall: 0.3, from: [12, 7, 6], to: [10, 6, 5], look: [0, 2.4, 0], lookTo: [0, 1, 0] },
        ] },
      ],
    },
    spots: spotList,
  };
})();
STORY_LEVELS.push(BRASSDEEP);
// (pass 504, R5) Hale's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in js/data/rush.js): the
// sea wharf's deck and rails on ARENA's own bounds, under the foundry's pale sky, with a brass-clad quay, smokestacks,
// boiler tanks and furnace-glow vents about it. No `story`. Every box and prop sits outside the ring (|x| > 18 or
// |z| > 13, and clear of the walls). `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const BRASSDEEP_BACKDROP = (() => {
  const C = BRASSDEEP.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [];
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  block(0, 15.6, 48, 2.8, C.coping); block(0, -15.6, 48, 2.8, C.coping);             // the brass-clad quay either side of the deck
  block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  [[-24, -12, 20], [25, -11, 18], [-25, 9, 17]].forEach(([x, z, h]) => {               // smokestacks, a cap and a band each
    B.push([x, SEA_Y, z, 1.8, h - SEA_Y, 1.8, C.wall]); B.push([x, h, z, 2.4, 0.6, 2.4, C.dark]); B.push([x, h - 4, z, 2.0, 0.5, 2.0, C.beam]);
  });
  [[-21.5, -3, 3.6], [22.5, 3, 3.2]].forEach(([x, z, h]) => {                         // boiler tanks, riveted, their bands
    B.push([x, SEA_Y, z, 4, h - SEA_Y, 4, C.plank3]); B.push([x, h - 1, z, 4.2, 0.3, 4.2, C.beam]);
  });
  [[-23.4, 2, 1.6], [21, -13, 1.4], [-21.5, 13.5, 1.3]].forEach(([x, z, h]) => B.push([x, SEA_Y, z, 1.4, h - SEA_Y, 1.4, C.beam]));   // vent pipes
  B.push([22, TOP, 0, 1.4, 0.3, 1.4, C.fireGlow, true]); B.push([-23, TOP, -6, 1.2, 0.3, 1.2, C.fireGlow, true]);   // furnace-glow vents in the quay
  B.push([22, TOP, -14, 1.2, 0.3, 1.2, C.fireGlow, true]);
  P.push({ kind: 'crane', x: -20.5, z: 8, yaw: Math.PI / 2 }, { kind: 'crates', x: 20.5, z: 11, yaw: 0.3 },
    { kind: 'cannon', x: 20.5, z: -6, yaw: -Math.PI / 2 }, { kind: 'barrels', x: -20.5, z: -15, yaw: 0 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const BRASSDEEP_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'brassdeep-boss-arena', name: 'Brassdeep, the foundry quay',
    description: 'Hale\'s island: the sea wharf\'s deck and rails by the foundry, with smokestacks and boiler tanks about it.',
    help: 'The sea wharf\'s deck and rails, with Brassdeep\'s brass-clad quay, smokestacks and boiler tanks about it, the furnace glowing.',
    atmosphere: BRASSDEEP.atmosphere, bonfires: [], dispersed: [], backdrop: BRASSDEEP_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(BRASSDEEP_BOSS_ARENA);
}

late.register({ get BRASSDEEP() { return BRASSDEEP; }, get BRASSDEEP_BACKDROP() { return BRASSDEEP_BACKDROP; } });
export { BRASSDEEP, BRASSDEEP_BACKDROP };
