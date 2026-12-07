// Moved from js/levels/hushfall.js by tools/migrate/to-modules.mjs.
import { ARENA } from './arena.js';
import { STORY_LEVELS } from './story-greybox.js';
import { HUSHFALL_FOES } from './hushfall-foes.js';
import { late } from '../late.js';
// ============================================================================
// Hushfall: the Bell Warden's island, the block-out (pass 371; docs/islands/hushfall/sheet.md, island recipe step 2)
// ============================================================================
// Whole and walkable, shore to boss, before any model or dressing: plain floors in the island's palette (dawn fog, wet
// basalt, bridge timber), its fights placed, its two checkpoints, the bell court sized to him. x east, z north. The walk:
//   The shore (y 2)          a basalt headland; out to sea to the north the pillars climb into the fog, the bell pillar
//                            last and tallest.
//   Eight pillars (y 4-11)   one road out, pillar to pillar over timber spans, each place at its own angle: the gate, the
//                            lantern pillar, the novices' cells, the long bridge, the Belfry Rock (the miniboss; checkpoint
//                            1), the kitchen, the sleeping hall, the twin bridges, the scriptorium.
//   The bell stair (21-42)   a long rising span onto the tall pillar, then three ledges up its face in switchbacks, a
//                            fight on each, the last gate (checkpoint 2) right under the court.
//   The bell court (y 42)    a cramped, uneven top, four bell posts at its edges, open on the sea: the Bell Warden.
// Fight places are named spots (`SPOTS`); who stands in them is HUSHFALL_FOES (js/levels/hushfall-foes.js), keyed by
// spot id. Bells are posts (a room's `pillars`) until the bells become level data (sheet, "Build first" 2).
// Reached by every player out of Hook Rock's yard (pass 415, its `hr-door`; Hook Rock out of Mosshorn since pass 407); Practice
// plays it in #dev; Corvel's chart still offers the stand-in room.
// Loaded after js/levels/hushfall-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS), before
// js/data/levels.js.
const HUSHFALL = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, S0 = Math.sin, C0 = Math.cos, PI = Math.PI;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  // A pillar's top: an uneven outline round (cx, cz), radii rx and rz turned by rot, each corner pushed in or out by
  // smooth noise of its own seed (counter-clockwise, 14 corners): no two the same shape.
  const blob = ([cx, cz], [rx, rz], rot, seed, n = 14) => Array.from({ length: n }, (_, i) => {
    const a = 2 * PI * i / n + 0.12 * S0(seed * 1.7 + i * 2.3), k = 1 + 0.1 * S0(seed + 3 * a) + 0.07 * S0(seed * 2.1 + 5 * a);
    const lx = C0(a) * rx * k, lz = S0(a) * rz * k;
    return [r3(cx + lx * C0(rot) - lz * S0(rot)), r3(cz + lx * S0(rot) + lz * C0(rot))];
  });
  const inPoly = (P, x, z) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) k = !k; } return k; };
  // How far along (ux, uz) from (x, z) the outline P is left (the first step out of it, to 0.25 m).
  // (pass 449) The steps start just short of the ray's nearest crossing of an edge: every step before it is still inside,
  // so the answer is the same, and the huts' 160 rays no longer walked hundreds of steps each (most of the level's load).
  const exitAt = (P, x, z, ux, uz) => {
    let s = Infinity;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [ax, az] = P[j], ex = P[i][0] - ax, ez = P[i][1] - az, den = ux * ez - uz * ex;
      if (!den) continue;
      const t = ((ax - x) * ez - (az - z) * ex) / den, u = ((ax - x) * uz - (az - z) * ux) / den;
      if (t >= -1e-9 && u >= -1e-9 && u <= 1 + 1e-9 && t < s) s = t;   // a hair of slack: a ray through a vertex is never missed
    }
    let t = s < Infinity && inPoly(P, x + ux * 0.25, z + uz * 0.25) ? Math.max(0, Math.min(200, Math.floor(s / 0.25) * 0.25 - 0.5)) : 0;
    while (inPoly(P, x + ux * (t + 0.25), z + uz * (t + 0.25)) && t < 200) t += 0.25;
    return t;
  };
  const grow = (P, g) => { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
    return P.map(([x, z]) => { const d = Math.hypot(x - c[0], z - c[1]) || 1; return [r3(x + (x - c[0]) / d * g), r3(z + (z - c[1]) / d * g)]; }); };

  // ---- The palette (sheet "Look"): dawn fog, wet basalt that pales with distance, bridge timber, the court's sunlit stone ----
  // (pass 427) the tops are weathered pale rock of the island's own (`ground: 'basalt'`, CONFIG.VISUALS.surfaces), the
  // style board's sandy tops over dark columns: a fresh reader read the old grey-violet as Hook Rock's tiled floor
  // (pass 530) the tops darker and cooler: the pale warm floors read as the sand fields the board does not draw; a wet
  // basalt grey now, so the warm rim and the teal sea below it stand out against the tops
  const basalt = { floor: 0x6c7074, wall: 0x1c1d20, ground: 'basalt' }, timber = { floor: 0x6e5a46, wall: 0x4e3c2a }, court = { floor: 0x80858c, wall: 0x6a6258, ground: 'basalt' };
  const ledge = { floor: 0x6a6e72, wall: 0x1c1d20, ground: 'basalt' };
  // (pass 415) railGuard (js/terrain.js, as Corvel's): bodies meet every rail 3 m higher than drawn, an unseen wall no
  // knock or throw clears (fresh-play: the Dogs' Pinning Bite threw the player over the sleeping hall's rail into the sea, twice)
  const R_ = 'rail', railHeight = 0.9, railGuard = 3, APRON = 3;
  // (pass 427; 423 had a 0.5 m kerb, 415 a 0.9 m wall) a top's rim is the rock's own: a broken line of boulders (a 'rock' side at RIM m, js/scene.js
  // buildRockFaces), the drop seen through its gaps from the game camera, an unseen guard over it (`rockGuard`) as over
  // the rails. The reader of pass 423: "flat parade grounds, no drop in view" with a kerb all round.
  const K_ = 'rock', RIM = 0.6;

  // ---- The pillars, in the order you walk them: centre, radii, turn, noise seed, floor height, bell posts ----
  // (pass 423) their tops rise and fall pillar to pillar (2 to 11 m, up and down, where they stepped up 2 to 11), so each span climbs or
  // drops and the chain reads as columns of their own heights, as the style board draws them, not one stepped terrace
  const PILLARS = [
    { id: 'shore', c: [0, 0], r: [21, 15], rot: 0.2, seed: 1, y: 2, bells: [[-10, 8]], frame: 'beam' },
    { id: 'gate', c: [-18, 50], r: [15, 13], rot: 0.6, seed: 2, y: 6, bells: [[-26, 52]], frame: 'torii' },
    { id: 'lantern', c: [18, 90], r: [18, 14], rot: -0.3, seed: 3, y: 4, bells: [[28, 96], [30, 84]], frame: 'lantern' },
    { id: 'cells', c: [-10, 130], r: [16, 12], rot: 0.9, seed: 4, y: 9, bells: [[-18, 136]], frame: 'roof' },
    { id: 'belfry', c: [56, 180], r: [23, 18], rot: 0.3, seed: 5, y: 7, bells: [[50, 194]], frame: 'stone' },   // (pass 395) one great bell: his Bell Strike tolls it; his own five ride on his back
    { id: 'kitchen', c: [106, 154], r: [17, 14], rot: -0.5, seed: 6, y: 10, bells: [[112, 146]], frame: 'aframe' },
    { id: 'hall', c: [142, 192], r: [15, 13], rot: 0.2, seed: 7, y: 9, bells: [[150, 196]], frame: 'strips' },
    { id: 'scriptorium', c: [122, 236], r: [17, 14], rot: -0.7, seed: 8, y: 11, bells: [[130, 242], [114, 228]], frame: 'tower' },
  ].map(P => ({ ...P, outline: blob(P.c, P.r, P.rot, P.seed) }));
  const PIL = Object.fromEntries(PILLARS.map(P => [P.id, P]));

  // ---- The bell stair: three ledges up the tall pillar's south face in switchbacks, the court on top ----
  // Drawn by hand: each stair's ends meet a straight edge of the floor it joins. Each ledge stands on a column of rock
  // of its own, the stair across the gap (12 shores at most for the sea's shader: the shore pillar's rock is the headland's).
  const LEDGE1 = [[56, 296], [80, 294], [100, 298], [108, 306], [102, 314], [66, 316], [46, 316], [42, 306]];                     // y 21, walked west
  const LEDGE2 = [[44, 334], [50, 332], [70, 332], [96, 334], [106, 342], [100, 350], [78, 350], [52, 350], [40, 344]];           // y 28, walked east
  const LEDGE3 = [[64, 368], [86, 366], [100, 366], [106, 374], [98, 384], [74, 384], [52, 384], [46, 376]];                      // y 35, the last gate, walked west
  const COURT = [[52, 398], [68, 398], [76, 400], [80, 408], [76, 418], [64, 422], [52, 418], [48, 408]];                         // y 42, the bell court, 32 x 24: cramped
  const STAIRS = [
    { id: 'stair-a', rect: [50, 58, 316, 332], from: 21, to: 28 },
    { id: 'stair-b', rect: [88, 96, 350, 366], from: 28, to: 35 },
    { id: 'stair-c', rect: [56, 64, 384, 398], from: 35, to: 42 },
  ];
  const FACES = [   // the upper ledges and the court; the notched outlines (pass 371, first form) are no longer drawn
    [LEDGE2, 28, [[40, 316], [50, 316], [50, 332], [58, 332], [58, 316], [108, 316], [108, 342], [100, 351], [52, 351], [38, 344]]],
    [LEDGE3, 35, [[40, 350], [88, 350], [88, 366], [96, 366], [96, 350], [108, 350], [108, 374], [99, 385], [46, 385], [42, 376]]],
    [COURT, 42, [[44, 384], [56, 384], [56, 398], [64, 398], [64, 384], [96, 384], [96, 400], [84, 404], [81, 420], [64, 424], [50, 420], [44, 408]]],
  ];

  const rooms = [], ramps = [], land = [];
  // ---- The bells (pass 391; sheet "The bells fight on your side, fairly", CONFIG.bells): each hangs in a timber frame (two
  // posts across it, the beam drawn with the bell, js/bell-view.js) over a block it stands on. A fight names its own pillar's.
  const BELLS = [], bellOf = {};
  // (pass 423) each pillar's bells hang in a frame of their own (`frame`, js/bell-view.js): the reader of pass 415 found every
  // frame alike, and a player should know where he is by the bell he fights beside
  const hang = (owner, [x, z], frame) => { const id = `${owner}-${(bellOf[owner] = (bellOf[owner] || 0) + 1)}`; BELLS.push({ id, x, z, frame }); return [[x, z, 0.9, 1.2], [x - 1.6, z, 0.35, 3.4], [x + 1.6, z, 0.35, 3.4]]; };
  const BELL_SPOT = { 'ledge-1': 'stair-1', 'ledge-3': 'last-gate' };
  const room = (id, outline, y, look, o = {}) => rooms.push({ id, outline, y, open: true, ...look, edges: outline.map(() => K_), rockHeight: RIM, rockGuard: railGuard, height: 7, ...o });
  for (const P of PILLARS) {
    room(P.id, P.outline, P.y, basalt, P.bells.length ? { pillars: P.bells.flatMap(b => hang(P.id, b, P.frame)), unseenPillars: true } : {});
    if (P.id !== 'shore') land.push({ outline: grow(P.outline, 1.2), top: P.y - 0.1, kind: 'rock' });
  }
  room('ledge-1', LEDGE1, 21, ledge, { pillars: hang('stair-1', [48, 306], 'iron'), unseenPillars: true });
  room('ledge-2', LEDGE2, 28, ledge);
  room('ledge-3', LEDGE3, 35, ledge, { pillars: hang('last-gate', [102, 376], 'gold'), unseenPillars: true });
  room('court', COURT, 42, court, { pillars: [[53, 404, 1], [75, 404, 1], [73, 416, 1], [54, 415, 1]] });
  land.push({ outline: grow(LEDGE1, 1.5), top: 20.9, kind: 'rock' });
  // (camera-walk: a cleft's walls hid the player on its stair 68 steps) each ledge on a column of its own, the stair across the gap
  for (const [P, y] of FACES) land.push({ outline: grow(P, 1.5), top: y - 0.1, kind: 'rock' });
  // (pass 415) the stairs' rails at 0.6 m, as Gull Rock's yard (still over a step): at 0.9 the rail at each stair's foot
  // stood between the camera and the player as he turned onto it from the ledge (camera-walk hidden 6, since pass 371)
  for (const S of STAIRS) ramps.push({ id: S.id, rect: S.rect, axis: 'z', from: S.from, to: S.to, stairs: true, height: 6, edges: { e: R_, w: R_ }, railHeight: 0.6, railGuard, ...ledge });

  // ---- The spans: timber bridges hung between the pillars ----
  // From pillar A to pillar B (their outlines, `side` m off the line between their centres): a flat piece at each end
  // running 2.5 m into its pillar, a ramp between where the heights differ; all turned along the line, so their ends meet
  // exactly. Returns the span's ends (where it leaves A, where it lands on B) and its outline, for spots and triggers.
  // (pass 423) Every piece is `unseen`: the harbour draws the span as a rope bridge (js/sea-dress.js ropeBridges), planks
  // over the drop to the sea, hand cables sagging from tall posts (the style board's bridges; the reader of pass 415 read
  // the solid timber pieces as flat terraces).
  const BRIDGES = [];
  const span = (id, A, B, w, side = 0, Bout = B.outline, By = B.y, Bc = B.c, posts) => {
    const n0 = rooms.length, m0 = ramps.length;
    const dx = Bc[0] - A.c[0], dz = Bc[1] - A.c[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    const ax = A.c[0] + nx * side, az = A.c[1] + nz * side, bx = Bc[0] + nx * side, bz = Bc[1] + nz * side;
    const tA = exitAt(A.outline, ax, az, ux, uz), tB = L - exitAt(Bout, bx, bz, -ux, -uz), turn = Math.atan2(uz, ux);
    const at = t => [ax + ux * t, az + uz * t];
    const piece = (pid, t0, t1, kind) => {   // a rect along the line from t0 to t1, turned: its centre, half length, half width
      const [cx, cz] = at((t0 + t1) / 2), h = (t1 - t0) / 2, rect = [cx - h, cx + h, cz - w / 2, cz + w / 2].map(r3);
      return { id: pid, rect, turn: r3(turn), ...kind, unseen: true };
    };
    const flat = (pid, t0, t1, y) => rooms.push({ ...piece(pid, t0, t1, timber), y, open: true, height: 7, edges: { n: R_, s: R_, e: 'open', w: 'open' }, railHeight, railGuard });
    // (pass 391) a landing at each end, APRON m wider each side, railed all round: a rail stands only where nothing at its
    // height lies past it, so the span's rails end at the landing and a walk leaving at a slant crosses onto the pillar
    // (they ran on to the pillar's rim, a V that caught a slanted walk)
    const apron = (pid, t0, t1, y) => { const p = piece(pid, t0, t1, timber), [cx, cz] = at((t0 + t1) / 2), h = (t1 - t0) / 2, W = w / 2 + APRON;
      rooms.push({ ...p, rect: [cx - h, cx + h, cz - W, cz + W].map(r3), y, open: true, height: 7, edges: { n: R_, s: R_, e: R_, w: R_ }, railHeight, railGuard }); };
    apron(`${id}-landA`, tA - 2.5, tA + 1, A.y); apron(`${id}-landB`, tB - 1, tB + 2.5, By);
    if (A.y === By) flat(id, tA - 2.5, tB + 2.5, A.y);   // 2.5 m into each pillar: its rails stand little on the pillar, its corners still reach it
    else {
      const run = Math.abs(By - A.y) / 0.4, mid = (tA + tB) / 2, r0 = Math.max(tA + w / 2 + 1, mid - run / 2), r1 = Math.min(tB - w / 2 - 1, mid + run / 2);   // clear of each pillar's uneven edge
      flat(`${id}-a`, tA - 2.5, r0, A.y); flat(`${id}-b`, r1, tB + 2.5, By);
      ramps.push({ ...piece(id, r0, r1, timber), axis: 'x', from: A.y, to: By, height: 6, edges: { n: R_, s: R_ }, railHeight, railGuard });
    }
    const corners = t => { const [x, z] = at(t); return [[r3(x - nx * w / 2), r3(z - nz * w / 2)], [r3(x + nx * w / 2), r3(z + nz * w / 2)]]; };
    const [p0, p1] = corners(tA), [q0, q1] = corners(tB);
    BRIDGES.push({ rooms: [...rooms.slice(n0), ...ramps.slice(m0)].map(R => R.id), from: at(tA).map(r3), to: at(tB).map(r3), width: w, ...(posts ? { posts } : {}) });
    return { from: at(tA).map(r3), to: at(tB).map(r3), dir: [ux, uz], outline: [p0, q0, q1, p1], mid: at((tA + tB) / 2).map(r3) };
  };
  const LEDGE1_P = { id: 'ledge-1', c: [92, 306], outline: LEDGE1, y: 21 };
  const SPANS = {
    'shore-gate': span('span-shore-gate', PIL.shore, PIL.gate, 10),
    'gate-lantern': span('span-gate-lantern', PIL.gate, PIL.lantern, 10),
    'lantern-cells': span('span-lantern-cells', PIL.lantern, PIL.cells, 10),
    long: span('span-long', PIL.cells, PIL.belfry, 13),   // the long bridge, a fight on it
    'belfry-kitchen': span('span-belfry-kitchen', PIL.belfry, PIL.kitchen, 10),
    'kitchen-hall': span('span-kitchen-hall', PIL.kitchen, PIL.hall, 10),
    twinW: span('span-twin-w', PIL.hall, PIL.scriptorium, 7, -6),   // the twin bridges, a fight across both
    twinE: span('span-twin-e', PIL.hall, PIL.scriptorium, 7, 6),
    // (pass 423) no tall posts where it lands on ledge 1: the walk turns west hard by them (camera-walk hidden 6)
    'scriptorium-ledge': span('span-scriptorium-ledge', PIL.scriptorium, LEDGE1_P, 10, 0, undefined, undefined, undefined, [true, false]),   // the long climb onto the bell stair
  };

  // ---- The shore: the headland you land on, the land under it ----
  land.push({ outline: [[-60, -60], [40, -70], [70, -40], [44, 6], [26, 22], [-28, 22], [-50, -6]], top: 1.9, kind: 'rock' });   // under the shore pillar too

  // ---- Fight spots (HUSHFALL_FOES fills them) ----
  // at: the spot's centre; y its floor; r its clear radius; trigger the ground that wakes it; from where the player comes
  // in (foes face it, or turn their backs to it at prayer); way: the way on, lit once it is won; shot: a scene's stand
  // point, 9 m back toward the way in and 4 m up.
  const way = (S, w, back = 0) => ({ x: r3(S.from[0] - S.dir[0] * back), z: r3(S.from[1] - S.dir[1] * back), along: r3(Math.atan2(S.dir[0], -S.dir[1])), width: w });   // the line across the span's mouth
  // A pillar's way on: its fire posts 3 m back from the span's mouth on the pillar, 6.5 m either side of its line, clear
  // of the span's rails (pass 388: at the mouth, 4.5 m out, they stood on the line from the camera to the player as he
  // turned onto the kitchen's and the scriptorium's spans, camera-walk hidden 72).
  const out = (P, S) => ({ trigger: P.outline, way: way(S, 14, 3) });
  const pillarSpot = (id, P, inS, outS, o = {}) => ({ id, at: P.c, y: P.y, r: 12, from: inS ? inS.to : [P.c[0], P.c[1] - 10], ...out(P, outS), ...o });
  const SPOTS = [
    pillarSpot('shore', PIL.shore, null, SPANS['shore-gate'], { at: [2, 4] }),
    pillarSpot('gate', PIL.gate, SPANS['shore-gate'], SPANS['gate-lantern']),
    pillarSpot('lantern', PIL.lantern, SPANS['gate-lantern'], SPANS['lantern-cells']),
    pillarSpot('cells', PIL.cells, SPANS['lantern-cells'], SPANS.long),
    { id: 'long-bridge', at: SPANS.long.mid, y: null, ys: 8, r: 6, from: SPANS.long.from, trigger: SPANS.long.outline, way: way({ from: SPANS.long.to, dir: SPANS.long.dir }, 16, -2) },   // its posts 2 m onto the Belfry Rock, clear of the span's rails
    pillarSpot('belfry', PIL.belfry, SPANS.long, SPANS['belfry-kitchen'], { r: 18,
      lantern: { x: r3(SPANS['belfry-kitchen'].from[0] - SPANS['belfry-kitchen'].dir[0] * 3), z: r3(SPANS['belfry-kitchen'].from[1] - SPANS['belfry-kitchen'].dir[1] * 3),
        yaw: r3(Math.atan2(SPANS['belfry-kitchen'].dir[0], SPANS['belfry-kitchen'].dir[1])) } }),
    pillarSpot('kitchen', PIL.kitchen, SPANS['belfry-kitchen'], SPANS['kitchen-hall']),
    pillarSpot('hall', PIL.hall, SPANS['kitchen-hall'], SPANS.twinW),
    // the twin bridges' place is the middle of one of them (the gap between them is the sea); a foe stands on each
    { id: 'twin-bridges', at: SPANS.twinW.mid, y: null, ys: 10, r: 8, from: SPANS.twinW.from, trigger: [SPANS.twinW.outline[0], SPANS.twinW.outline[1], SPANS.twinE.outline[2], SPANS.twinE.outline[3]],
      // its way: one line across both landings, its posts 2 m onto the scriptorium, outside both spans' outer rails (pass 388:
      // one 3 m out on the west span's own line stood between the camera and the player all across the landing, hidden 39)
      way: way({ from: [(SPANS.twinW.to[0] + SPANS.twinE.to[0]) / 2, (SPANS.twinW.to[1] + SPANS.twinE.to[1]) / 2], dir: SPANS.twinW.dir }, 21, -2), sides: [SPANS.twinW, SPANS.twinE] },
    pillarSpot('scriptorium', PIL.scriptorium, SPANS.twinW, SPANS['scriptorium-ledge']),
    { id: 'stair-1', at: [74, 305], y: 21, r: 9, from: SPANS['scriptorium-ledge'].to, trigger: LEDGE1, way: { x: 54, z: 315, along: 'x', width: 8 } },
    { id: 'stair-2', at: [76, 341], y: 28, r: 9, from: [54, 334], trigger: LEDGE2, way: { x: 92, z: 349, along: 'x', width: 8 } },
    { id: 'last-gate', at: [76, 375], y: 35, r: 9, from: [92, 368], trigger: LEDGE3, way: { x: 60, z: 383, along: 'x', width: 8 },
      lantern: { x: 60, z: 380, yaw: 0 } },
  ];

  // ---- Noise, the island's rule (sheet "Noise is the island's rule"; js/game-level.js noise) ----
  // What the player is heard doing, in m: a run (a walk is silent), a dodge, a blow landed, a foe's cry as it notices you;
  // a foe drawn by noise hunts 15 s past its leash, over the span. Near a still fight's foe a push creeps (14 m).
  const NOISE = { run: 10, roll: 8, blow: 22, shout: 30, hunt: 15, creep: 14, toll: 60 };   // toll (pass 391): a bell's, heard on the next pillar (fights stand 40-60 m apart)
  // How each fight starts (HUSHFALL_FOES `start`): at prayer or asleep, stepping in wakes nobody (`still`): creep up and
  // strike first; asleep they hear less and see only what is at arm's length (slumber, ASLEEP_NOTICE m). A chase or a
  // fight already up wakes as you step in, and hears from afar too. The Temple Dogs hear everything (DOG_HEAR x).
  const HEARING = { prayer: { hear: 1, still: true }, asleep: { hear: 0.6, still: true }, chase: { hear: 1 }, open: { hear: 1 } };
  const ASLEEP_NOTICE = 2, DOG_HEAR = 2.5, FOE_DOWN = 2;   // FOE_DOWN (pass 391): s a toll downs a foe (sheet: 2 s)
  // Each kind's own foe (pass 395, js/data/hushfall-kinds.js); Corvel's crew stood in before (pass 371).
  const KIND = { echo: 'hfEcho', timekeeper: 'hfTimekeeper', dog: 'hfDog', carillon: 'hfCarillon' };
  const fill = typeof HUSHFALL_FOES !== 'undefined' ? HUSHFALL_FOES : {};
  const zoneOf = S => {
    const F = fill[S.id] || { foes: [{ kind: 'echo', at: [0, 3] }] }, toward = face(S.at[0], S.at[1], S.from);
    // `at`: [side, ahead] m in the spot's own frame, ahead away from the way in
    const fx = -S0(toward), fz = -C0(toward), sx = -fz, sz = fx;
    const enemies = F.foes.map(f => {
      const [s, a] = f.at || [0, 0];
      let x = r3(S.at[0] + sx * s + fx * a), z = r3(S.at[1] + sz * s + fz * a);
      if (S.sides) { const B = S.sides[s < 0 ? 0 : 1]; x = r3(B.mid[0] + B.dir[0] * a); z = r3(B.mid[1] + B.dir[1] * a); }   // the twin bridges: one on each
      const yaw = r3(F.start === 'prayer' || F.start === 'asleep' ? face(x, z, S.from) + PI : face(x, z, S.from));   // at prayer: backs to the way in
      return { enemy: KIND[f.kind], kind: f.kind, spawn: { x, z, ...(S.y !== null ? { y: S.y } : {}), yaw },
        ...(F.start === 'asleep' ? { behavior: 'slumber', notice: ASLEEP_NOTICE } : {}), ...(f.kind === 'dog' ? { hear: F.dogHear ?? DOG_HEAR } : {}), toll: FOE_DOWN };
    }).map(({ kind, ...m }) => m);
    return { id: `hf-${S.id}`, might: F.might || { damage: 0.9, health: 1.2 }, view: { distance: S.r >= 16 ? 1.2 : 1 }, trigger: S.trigger, way: S.way,
      ...HEARING[F.start || 'open'],
      ...(BELLS.some(b => b.id.startsWith(S.id + '-')) ? { bells: BELLS.filter(b => b.id.startsWith(S.id + '-')).map(b => b.id) } : {}),
      ...(S.lantern ? { lantern: S.lantern } : {}), ...(S.y !== null ? { floor: S.y } : {}),
      why: (F.why || `a stand-in at the ${S.id}`).slice(0, 90), enemies };
  };
  const WARDEN = [64, 42, 412];
  // (pass 402) tier 2's 3-6 tries (story.tries): no blow heavier (the bar's blow share holds), a longer, quicker fight
  const wardenZone = { id: 'hf-warden', might: { damage: 0.78, health: 2.0, pace: 1.3, rest: 2.0, chain: 2.0 }, view: { distance: 1.25 }, trigger: COURT, floor: 42,
    way: { x: 66, z: 419.5, along: 'x', width: 6 }, why: 'the Bell Warden in his bell court, at the top of the stair',
    enemies: [{ enemy: 'bellWarden', spawn: { x: WARDEN[0], y: WARDEN[1], z: WARDEN[2], yaw: r3(face(WARDEN[0], WARDEN[2], [60, 398])) } }] };

  // Dawn in a white sea fog (sheet "Look"): a low gold sun from the east over pale fog; the sun breaks it at the top.
  // (pass 530) a cooler, thinner sea mist: the beige fade bled the far ring into the sand tones; the teal sea reads through it now
  const atmosphere = { background: 0xc4d4d8, fog: 0xbccdd2, fogDensity: 0.0024,   // (pass 427) 0.0042 washed the pillars past the next to pale blurs
    moon: { color: 0xffe2b4, intensity: 3.2, position: [70, 34, 10] }, ambient: { color: 0xb4bccc, intensity: 1.4 },
    hemi: { sky: 0xe8e4d8, ground: 0x4a4a52, intensity: 0.75 }, exposure: 0.62, rim: 0xffe0b0,
    front: { color: 0xc8d4e8, intensity: 0.8 },
    grade: { shadowTint: [0.9, 0.94, 1.08], highlightTint: [1.06, 1.0, 0.9], saturation: 1.1 },
    sky: { zenith: 0x7a9cc8, sun: 0xffd890, sunDir: [0.85, 0.22, 0.25] }, embers: 0, dust: 0.04,
    surface: { moss: 0.2, grime: 0.3 }, banners: [0xa83a24, 0xd8a040] };

  const start = { x: -4, z: -8 };
  const gated = [...SPOTS.map(zoneOf), wardenZone];

  // ---- (pass 427) the monks' huts: red roofs on the pillars, as the style board draws them ----
  // A Blender model (tools/blender/hf_hut.py, js/baked/hushfall-places.js) the harbour places (`pieces`); on a walked top
  // a square unseen pillar under it is its collision, its door turned to the top's middle. Each stands on the rim, its back
  // over the drop (a gap behind it was a pocket the fresh-play bot stuck in: "no path"), as
  // far as it can from the foes' posts, the bells, and the line between the spans it joins, so no fight or walk meets it.
  const HUT = 3.6, HUT_H = 3.2, huts = [];
  const posts = gated.flatMap(z => z.enemies.map(m => [m.spawn.x, m.spawn.z]));
  const segDist = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const hutOn = (P, n) => {
    const halo = grow(P.outline, 4), mouths = Object.values(SPANS).flatMap(S => [S.from, S.to]).filter(([x, z]) => inPoly(halo, x, z));
    const roads = mouths.flatMap((a, i) => mouths.slice(i + 1).map(b => [a, b]));
    for (let k = 0; k < n; k++) {
      let best = null;
      for (let i = 0; i < 32; i++) {
        const a = 2 * PI * i / 32, ux = C0(a), uz = S0(a), d = exitAt(P.outline, P.c[0], P.c[1], ux, uz) - HUT * 0.45, x = P.c[0] + ux * d, z = P.c[1] + uz * d;
        const clear = Math.min(...posts.map(([px, pz]) => Math.hypot(x - px, z - pz)), ...BELLS.map(b => Math.hypot(x - b.x, z - b.z)) , ...mouths.map(([mx, mz]) => Math.hypot(x - mx, z - mz)),
          ...roads.map(([a0, b0]) => segDist(x, z, a0, b0)), ...huts.map(h => Math.hypot(x - h[1], z - h[3])));
        if (!best || clear > best.clear) best = { x, z, clear };
      }
      const yaw = Math.round(Math.atan2(P.c[0] - best.x, P.c[1] - best.z) / (PI / 2)) * (PI / 2);   // squared to the world: its collision is a square
      huts.push(['hf-hut', r3(best.x), P.y, r3(best.z), r3(yaw)]);
      rooms.find(R => R.id === P.id).pillars.push([r3(best.x), r3(best.z), HUT, HUT_H]);
    }
  };
  // the novices' cells, the kitchen, the sleeping hall, the scriptorium: the monastery's own rooms
  hutOn(PIL.cells, 2); hutOn(PIL.kitchen, 1); hutOn(PIL.hall, 1); hutOn(PIL.scriptorium, 1);
  // The sea's other pillars, out from the road on every side, some over it, and a far ring fading into the fog (the
  // board's sea of pillars; pass 427: the far domes read as pale placeholders, so the distance is pillars too).
  const STACKS = [[-45, 30, 6, 10], [20, 40, 5, 4], [-40, 95, 7, 14], [45, 125, 6, 8], [10, 170, 4, 3], [85, 205, 5, 12], [90, 120, 7, 16], [160, 150, 6, 6],
    [175, 230, 8, 18], [140, 265, 5, 9], [150, 290, 7, 24], [20, 260, 6, 15], [10, 340, 8, 28], [130, 370, 6, 20], [-60, 180, 9, 20], [-50, -30, 6, 5], [60, 40, 6, 9],
    [-120, 60, 14, 22], [-150, 200, 18, 34], [-110, 330, 12, 26], [-40, 450, 16, 40], [90, 500, 14, 30], [220, 430, 18, 44], [260, 300, 12, 20],
    [250, 160, 16, 30], [230, 40, 12, 18], [120, -40, 14, 12], [-140, -60, 12, 16], [-230, 120, 20, 26], [-200, 420, 16, 30], [330, 230, 20, 36]];
  // a hut on the stacks wide enough to hold one, near enough to read as the monastery's
  STACKS.forEach(([x, z, r, top], i) => { if (r >= 6 && i % 3 === 0 && Math.hypot(x - 60, z - 200) < 300) huts.push(['hf-hut', x, top, z, r3(i * 0.9)]); });
  const spotList = SPOTS.map(S => {   // the scene stand points, for tools
    const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]) || 1, ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
    const y = S.y !== null ? S.y : null;
    return { id: S.id, at: S.at, y, r: S.r, from: S.from.map(r3), ...(S.via ? { via: S.via } : {}), shot: [r3(S.at[0] + ux * 9), (y === null ? S.ys : y) + 4, r3(S.at[1] + uz * 9)] };   // ys: a span's middle height
  }).concat([{ id: 'warden', at: [WARDEN[0], WARDEN[2]], y: 42, r: 12, from: [60, 401], shot: [60, 46, 401] }]);
  return {
    id: 'hushfall', layout: 'rooms', alert: true, cull: true, wakeZones: true, noise: NOISE, bells: BELLS,
    turns: { at: 1, fighters: 3 },
    name: 'Hushfall',
    description: 'The Bell Warden\'s monastery, pillar to pillar out to sea. Every sound you make is answered.',
    help: 'Checkpoints save on their own: the Belfry Rock and the last gate.',
    wallHeight: 7, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, rooms, ramps, blocks: [], houses: [], props: [],
    harbour: {
      // (pass 423) the sea far under the pillars: each a column of rock rising from it, the spans hung over the drop (the
      // style board's sea pillars; at -1.6 the pillar tops read as terraces a step over the water)
      sea: { y: -16, shallow: 0x6aa8b4, mid: 0x3a7a9c, deep: 0x24507a, foam: 0xf4f4ee, mark: 0xe0eef0, marks: 0.3, centre: [60, 200], size: 1400, fade: [220, 640] },
      far: 900,
      islands: [[-360, 240, 60, 20, 30, 0.5]], fires: [[400, -260, 16, 8]],
      land, bridges: BRIDGES,
      stacks: STACKS,
      // (pass 427) every rock a cluster of basalt columns, their tops weathered pale (js/sea-dress.js basaltLand)
      // the walked tops show their columns' heads at the rim (a reader of pass 427's first frames: "flat sand with a pebble
      // border"), the stacks a few columns standing over their tops so the far skyline is broken rock, not flat discs
      columns: { width: 2.6, out: 1.3, drop: 2.4, rise: 5, crowns: [...PILLARS.map(P => P.id), 'ledge-1', 'ledge-2', 'ledge-3', 'court'] },
      pieces: huts, pieceColors: { plaster: 0xdcd2bc, stone: 0x48484c, timber: 0x3e2818, dark: 0x16100c, roof: 0x9e2416 },
      clouds: [[-80, 90, 300, 170, 0], [180, 96, 380, 180, 1], [-220, 80, 120, 150, 2], [300, 90, -60, 150, 3]],
      // (pass 427) wet basalt, not blue: the board's #2e3238 columns, a darker wet foot, the tops' weathered pale cap
      colors: { wall: 0x4a4850, weed: 0x2e4a40, coping: 0x6a6870, rock: 0x1c1d20, rock2: 0x161719, rock3: 0x26272b, foot: 0x0c0e10, cap: 0x5c6168, grass: 0x5c6168,
        plank: 0x6a5440, plank2: 0x5e4a38, plank3: 0x76604a, dark: 0x2e2218, pile: 0x4a3424, beam: 0x5a3e26, bollard: 0x3a3430, post: 0x5a3e26, rope: 0xc8a870,
        port: 0x2a1c14, boat: 0x6a4a30, boatSeat: 0x9a7048, wheel: 0x7a5030, island: 0x3a3a44, islandTop: 0x4e5a4c,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    start: { ...start, yaw: r3(face(start.x, start.z, SPANS['shore-gate'].from)) },
    bonfires: [],
    gated,
    dispersed: [],
    story: {
      boss: 'bellWarden', lantern: 'bell',
      par: { time: 1200, damage: 400 },
      twoCheckpoints: true,
      tries: [3, 6],   // (pass 402) tier 2's band (PLAN S5: boss tries rise 2-4 to 3-6)
      // Out of the bell court, on to the next island in the road (pass 431: Frostgate, for every player).
      doors: [{ id: 'hf-to-corvel', x: 66, z: 420.6, yaw: r3(PI), to: 'frostgate', trigger: [64.4, 67.6, 419, 421] }],
      cutscenes: [
        // The opening: from your shoulder out along the pillars into the fog. (pass 455: one shot, STORY.md "How it is told")
        { id: 'hf-opening', at: 'start', then: { goal: [SPANS['shore-gate'].from[0], 3.2, SPANS['shore-gate'].from[1]] }, shots: [
          { time: 2.8, from: [-6, 5, -14], to: [-5, 5.4, -11], look: [10, 6, 90], lookTo: [40, 8, 180], line: 'Hushfall. Every sound is answered.' },
        ] },
        // His entrance: as you top the last stair, him in the court among the bell posts, then closer.
        { id: 'hf-warden', trigger: [56, 64, 392, 398], then: { goal: [WARDEN[0], 45, WARDEN[2]] }, shots: [
          { time: 2.4, from: [60, 45, 399], to: [60.6, 45.4, 400.5], look: [WARDEN[0], 45.5, WARDEN[2]], lookTo: [WARDEN[0], 46, WARDEN[2]] },
        ] },
      ],
    },
    spots: spotList,
  };
})();
STORY_LEVELS.push(HUSHFALL);
// (pass 502, R5) The Bell Warden's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in
// js/data/rush.js): the sea wharf's deck and rails on ARENA's own bounds, under Hushfall's misty sky. No `story`.
// Every box and prop sits outside the ring (|x| > 18 or |z| > 13, and clear of the walls), so the combat floor stays clear.
// `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const HUSHFALL_BACKDROP = (() => {
  const C = HUSHFALL.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [];
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  block(-13.5, 15.6, 21, 2.8, C.coping); block(13.5, 15.6, 21, 2.8, C.coping);        // the weathered seawall either side of the jetty
  block(0, -15.6, 48, 2.8, C.coping); block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  block(0, -22, 52, 10, C.wall);                                                      // the monastery's ground behind the wall
  [[-25, -4, 14, 3], [-28, 9, 9, 3], [25, -8, 12, 3], [27, 7, 16, 3], [-6, -20, 10, 3], [10, -22, 13, 3], [0, 21, 8, 3]]
    .forEach(([x, z, h, w], i) => B.push([x, SEA_Y, z, w, h - SEA_Y, w, [C.rock, C.rock2, C.rock3][i % 3]]));   // sea-pillars in the mist
  block(0, -23, 6, 4, C.rock2, 14, TOP);                                              // the bell tower's shaft
  B.push([0, 8.4, -20.9, 2.4, 3, 0.5, C.dark]);                                       // the tower's arch opening
  B.push([0, 11.8, -23, 3.6, 0.3, 0.3, C.beam]);                                      // the bell beam
  B.push([0, 10.6, -23, 1.4, 1.3, 1.4, C.coping]);                                    // the hanging bell
  B.push([-2.6, 1.2, -22.6, 0.4, 0.4, 0.4, C.fireGlow, true]);                         // lit windows at the tower's foot
  P.push({ kind: 'rack', x: -20.4, z: -6, yaw: Math.PI / 2 }, { kind: 'well', x: 20.4, z: 9, yaw: 0 },
    { kind: 'boulders', x: 19, z: -15.5, yaw: 0.4 }, { kind: 'barrels', x: -21.4, z: 15.4, yaw: 0 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const HUSHFALL_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'hushfall-boss-arena', name: 'Hushfall, the bell court',
    description: 'The Bell Warden\'s island: the sea wharf\'s deck and rails in the mist, with the bell tower and the pillars about it.',
    help: 'The sea wharf\'s deck and rails, with Hushfall\'s bell tower, sea-pillars and seawall about it, under the mist.',
    atmosphere: HUSHFALL.atmosphere, bonfires: [], dispersed: [], backdrop: HUSHFALL_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(HUSHFALL_BOSS_ARENA);
}

late.register({ get HUSHFALL() { return HUSHFALL; }, get HUSHFALL_BACKDROP() { return HUSHFALL_BACKDROP; } });
export { HUSHFALL, HUSHFALL_BACKDROP };
