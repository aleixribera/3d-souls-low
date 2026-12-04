'use strict';
// ============================================================================
// Gull Rock: level 0, the tutorial island (PLAN S4c; STORY.md "The player")
// ============================================================================
// The young pirate's home, a fishing rock in sight of Corvel. The day Corvel burns across the water, a few of Captain
// Brann's Torchboys row over to loot the rock. Three to five minutes, every move taught where the island first needs it
// (js/data/lessons.js cards, js/world-hints.js keys over the foes), all of it out in the open, along a way that winds
// round the rock (x east, z north; Corvel burns off to the east):
//   The cove (y 0)       your hut on its north side: walk, swing, dash. Corvel's smoke on the horizon.
//   The shore path       south-east along the water, bending, down onto the beach.
//   The beach (y 0)      a sandy bay facing south, two Torchboys looting beside the rowboat they came in: lock on, block,
//                        heal.
//   The dune track       north-east, bending, up off the sand onto the green.
//   The village (y 0)    an uneven green ringed by huts on its north and west: the drying rack, the well off to one side,
//                        a fish stall, a cart; three Torchboys at the rack, the well and a hut's door: deflect and
//                        counter, dash into a blow, switch target. Barrels to kick.
//   The cliff path       out of the green's north-east corner, up a flight cut into the rock to a landing, then turning
//                        north up the second onto the headland (y 4).
//   The headland (y 4)   the lookout, Corvel burning in full view; two Torchboys and a Roof Rat: the heavy, the jump attack.
//   The steps            down from the headland's south side, south-south-east, to the slip.
//   The slip (y 0)       old Hob, the dockmaster, spars with you by his shed between you and your boat: the counter, a
//                        blue blow to dash through, the Finishing Blow.
//   The jetty            east-south-east off the slip, your boat along it. Her helm opens the chart: Corvel; Set sail.
// The organic island (pass 247, PLAN S4 "A more organic world"; Aleix: "not that squary and in a row", "squares are fine
// but never bare or symmetric"): no two places on one line, each its own uneven outline, the way between them pieces at
// their own angles joined by overlapping (js/terrain.js shaped regions), every side a rail where no other floor meets it.
// Skippable at any moment (`story.skip`: pause, or the button on screen) straight into Corvel. No result screen (`story.result:
// false`): the jetty opens the moment Hob is down. A greybox draft painted in Bright and Bold (docs/style/board-1-boardc.jpg):
// flat rooms of sand, grass and planks, the harbour kit's sea, rock and boat (js/sea-dress.js), the town's huts.
// Loaded after js/levels/corvel.js (it adds itself to STORY_LEVELS) and before js/data/levels.js.
// Old Hob: a Pillager Brute's figure and moves (js/data/corvel-crew.js), gentler, his own name; a training foe (never in
// Practice's lists).
const HOB = { ...ENEMY_BY_ID.pillagerBrute, id: 'hob', name: 'Old Hob', description: 'The dockmaster. Spars with his shed door for a shield.',
  hp: 420, speed: 1.9, cooldown: [1.4, 2.4],   // (pass 238: 220 fell before his three cards, counter, blue, Finishing Blow, had shown)
  onlyFinisher: true };   // (pass 279, Aleix's note 17) the spar ends on the Finishing Blow: a player has done it once before Corvel
TRAINING_DEFS.push(HOB); ENEMY_BY_ID[HOB.id] = HOB;

const GULL_ROCK = (() => {
  const E = Math.PI / 2;
  const foe = (enemy, x, y, z, yaw) => ({ enemy, spawn: { x, ...(y ? { y } : {}), z, yaw } });
  const T = 'torchboy';
  const SAND = { floor: 0xbc9450, wall: 0xa8804c }, WET = { floor: 0x9c7c4a, wall: 0xa8804c }, GRASS = { floor: 0x5c9a4c, wall: 0xa8804c }, PLANK = { floor: 0x9a6a40, wall: 0x6a4428 };   // (pass 284) sand deeper and warmer, not paler: the pale beach was the brightest thing on screen
  const rail = { railHeight: 0.6 };
  const gentle = { damage: 0.5, pace: 0.9 };   // the rock's Torchboys: the Captain's least (times CONFIG.storyRun.foes; pass 272: 9-16% of a bar a fight, the climb's start)
  // (pass 281) the two-Torchboy fights: with turns (pass 273) a light-attack masher lost only 17% there, under note 3's fifth
  const pair = { ...gentle, damage: 0.65 };
  const C0 = Math.cos, S0 = Math.sin, r3 = v => Math.round(v * 1000) / 1000;
  const yawOf = a => E - a;                    // a facing along angle a (radians from +x toward +z)
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  // A straight piece of way: from s at angle a, len long, w wide: its rect (turned about its centre by a) and points on it.
  const piece = (s, a, len, w) => {
    const u = [C0(a), S0(a)], n = [-S0(a), C0(a)], cx = s[0] + u[0] * len / 2, cz = s[1] + u[1] * len / 2;
    const at = (d, k = 0) => [r3(s[0] + u[0] * d + n[0] * k), r3(s[1] + u[1] * d + n[1] * k)];
    return { a, len, w, at, rect: [cx - len / 2, cx + len / 2, cz - w / 2, cz + w / 2].map(r3), turn: a, end: at(len) };
  };
  // A mouth across the way: the two points w/2 either side of p, square to angle a.
  const mouth = (p, a, w) => [[r3(p[0] + S0(a) * w / 2), r3(p[1] - C0(a) * w / 2)], [r3(p[0] - S0(a) * w / 2), r3(p[1] + C0(a) * w / 2)]];
  const hull = pts => {   // the convex hull, counter-clockwise (monotone chain)
    const P = pts.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const p of P) { while (lo.length >= 2 && x(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of P.slice().reverse()) { while (hi.length >= 2 && x(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    return [...lo.slice(0, -1), ...hi.slice(0, -1)].map(([a, b]) => [r3(a), r3(b)]);
  };
  // A polygon grown outward by g (each corner along its bisector), for the land under a place.
  const grow = (P, g) => P.map((p, i) => {
    const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length];
    const d1 = Math.hypot(p[0] - a[0], p[1] - a[1]), d2 = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const n1 = [(p[1] - a[1]) / d1, -(p[0] - a[0]) / d1], n2 = [(b[1] - p[1]) / d2, -(b[0] - p[0]) / d2];   // outward for a counter-clockwise outline
    const m = [n1[0] + n2[0], n1[1] + n2[1]], l = Math.hypot(...m) || 1, k = g / Math.max(0.5, (m[0] * n1[0] + m[1] * n1[1]) / l);
    return [r3(p[0] + m[0] / l * k), r3(p[1] + m[1] / l * k)];
  });

  // ---- The places, west to east, each its own uneven outline (counter-clockwise) ----
  const COVE = [[-4.5, -1], [1, -7], [11, -8], [16.5, -4.5], [16, 3.5], [10.5, 8], [2, 8.5], [-2.5, 5.5]];
  // (pass 254) The beach a bay, its sea side curving in, open to a strip of wet sand (the shallows) and the surf's rocks;
  // the green dented where the field's boulders push in.
  const BEACH = [[20, -12], [21.5, -18], [27, -22.5], [31.5, -21.4], [36, -22.2], [41, -23.6], [46, -21.5], [50, -16.5], [47.5, -10.5], [40, -8], [31, -6.5], [22, -7]];
  const SHALLOWS = [[21.5, -18], [27, -22.5], [31.5, -21.4], [36, -22.2], [41, -23.6], [46, -21.5], [50, -16.5], [53, -17.6], [49, -24.8], [41.5, -27.4], [36, -25.8], [31.5, -25], [26.4, -26.2], [18.8, -19.6]];
  const VILLAGE = [[41, 5.5], [47, 3], [52.5, 7.2], [58, 5.2], [65, 9], [66.5, 20], [62, 29.5], [50, 32.5], [43.5, 29], [38.5, 15.5]];
  // The cliff path up from the green and the steps down to the slip: turned flights, each joined to its floors by a mouth
  // square to it 0.5 m in (a rail piece's length, js/terrain.js PIECE: no rail stub pokes past the join) (a floor within a step of the flight's there, so the join is walked across).
  // The cliff path doglegs (pass 247, judged twice: a gentle bend still read as a chute): up east-north-east to a landing,
  // then turning hard left, north, up onto the headland.
  const climb1 = piece([70, 21.8], 0.45, 7, 5), climb = piece(climb1.at(10.2, 1), 1.75, 7.5, 5), steps = piece([92.83, 25.17], -0.9, 13, 5);
  const LANDING = hull([climb1.at(6.5, -2.6), climb1.at(6.5, 2.6), climb.at(0.5, -2.6), climb.at(0.5, 2.6), climb1.at(12.4, -2.4), climb1.at(10, -3.4)]);
  const HEADLAND = [climb.at(7, -2.6), climb.at(7, -5.5), [89, 23.5], steps.at(0.5, -2.6), steps.at(0.5, 2.6), [97.5, 26], [102, 32], [97, 38.5],
    [88.5, 41], [80.5, 38.5], [74, 37.5], climb.at(7, 2.6)];
  const SLIP = [steps.at(12.5, -2.6), [96, 10], [97, 2], [103, -3], [112, -3.5], [117.5, 3], [116, 10.5], [109.5, 15.5], steps.at(12.5, 2.6)];
  // ---- The way between them: overlapping pieces, each between two mouths, bending at every join ----
  const way = (...m) => hull(m.flatMap(([p, a, w]) => mouth(p, a, w)));
  const SHORE1 = way([[13, -2.5], -0.3, 6], [[20, -4.8], -0.6, 6]), SHORE2 = way([[19.6, -4.6], -0.6, 6], [[26.5, -12], -0.75, 6]);
  // (pass 254: the dune track read as a straight walled chute) it narrows off the beach, then bends hard right and
  // widens onto the green
  const DUNE1 = way([[43, -11.8], 1.74, 8], [[41.6, -3], 1.6, 4.6]), DUNE2 = way([[41.7, -3.4], 1.45, 4.6], [[48.5, 7.5], 0.95, 8]);
  const LANE = hull([...mouth([62.8, 21.2], 0.12, 5.6), climb1.at(0, -2.6), climb1.at(0, 2.6), climb1.at(0.5, -2.6), climb1.at(0.5, 2.6)]);
  const DUNE_IN = [43, -11.8], DUNE_OUT = [41.6, -3], LANE_IN = [62.8, 21.2];
  const dune1A = Math.atan2(DUNE_OUT[1] - DUNE_IN[1], DUNE_OUT[0] - DUNE_IN[0]), laneA = Math.atan2(climb1.at(0.5)[1] - LANE_IN[1], climb1.at(0.5)[0] - LANE_IN[0]);
  const along = (p, q, t) => [r3(p[0] + (q[0] - p[0]) * t), r3(p[1] + (q[1] - p[1]) * t)];
  // ---- The jetty, laid out square (west end 4 m into the slip) and turned about its root ----
  // JF takes a point of the square layout (the jetty along +x from x 148, your boat on its north side) to the island.
  const JA = -0.2, J0 = [118.2, 6.5], jc = C0(JA), js = S0(JA);
  const JF = (x, z) => { const dx = x - 148; return [r3(J0[0] + dx * jc - z * js), r3(J0[1] + dx * js + z * jc)]; };
  const JF3 = ([x, y, z]) => { const [a, b] = JF(x, z); return [a, y, b]; };
  const JFr = r => { const [cx, cz] = JF((r[0] + r[1]) / 2, (r[2] + r[3]) / 2), hx = (r[1] - r[0]) / 2, hz = (r[3] - r[2]) / 2; return [cx - hx, cx + hx, cz - hz, cz + hz].map(r3); };
  const JFpoly = r => [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]].map(([x, z]) => JF(x, z));
  const JFshot = ({ from, to, look, lookTo, ...o }) => ({ ...o, from: JF3(from), to: JF3(to), look: JF3(look), ...(lookTo ? { lookTo: JF3(lookTo) } : {}) });

  const room = (id, outline, look, o = {}) => ({ id, outline, open: true, ...look, ...rail, edges: 'rail', ...o });
  // (pass 254; a judge: "similar walled octagons") Each place its own edges, side by side round its outline: `R` a rail
  // (a low wall), `[h]` the island's rock h m over the floor (a crag over 1.8, a rim of boulders under it). A side where
  // the way or another place joins opens whatever it is.
  const sides = (...k) => ({ edges: k.map(v => Array.isArray(v) ? 'rock' : 'rail'), rockHeight: k.map(v => Array.isArray(v) ? v[0] : null) });
  const R = 'R';
  // A piece of the way (pass 254): its two long sides differ, `left` and `right` of its line at angle a (a rail `R`, or
  // `[h]` rock), its ends whatever (they are joins).
  const waySides = (P, a, left, right) => {
    let area = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; area += p[0] * q[1] - q[0] * p[1]; });
    return sides(...P.map((p, i) => {
      const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, o = area > 0 ? [(q[1] - p[1]) / l, -(q[0] - p[0]) / l] : [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
      const k = o[0] * -S0(a) + o[1] * C0(a);   // its outward side along the line's left
      return k > 0.5 ? left : k < -0.5 ? right : R;
    }));
  };
  const flight = (id, p, from, to, look, edges = { n: 'rail', s: 'rail' }, o = {}) => ({ id, rect: p.rect, turn: p.turn, axis: 'x', from, to, ...(from > to ? { stairs: true } : {}), height: 5, ...look, ...rail, edges, ...o });
  // (pass 254) The cliff path and the steps are cut into the island's rock: on the inland side the rock rises over the
  // way as land (`cliff` m), on the sea's a rim of boulders (`rim` m); both collide as walls (js/terrain.js 'rock').
  // (the upper flight's rock lower: from the lookout it stood over the headland like a wall)
  const cliff = 3.2, rim = 1.0, cut = { edges: { n: 'rock', s: 'rock' }, rockHeight: { s: cliff, n: rim } };
  const CUT = { floor: 0x8c7250, wall: 0xb08458 };   // the cliff path: worn earth, cut into the rock (pass 254)
  // the land (the sea's shader sees at most 12 shores, decks included): the hull of each two places the way joins, grown,
  // the shallows, and the headland's rock
  const landOf = (P, g, top) => ({ outline: grow(P, g), top, kind: 'rock' });
  return {
    id: 'gull-rock', layout: 'rooms', alert: true, cull: true, wakeZones: true, clearGates: true,   // gates lift out of sight: no lintel over open ground
    turns: { at: 1, fighters: 3 },   // (pass 273, Aleix's note 7) the first islands: one attack turn at a time, three foes in the fight at most (CONFIG.turns)
    name: 'Gull Rock',
    description: 'Home. Brann\'s Torchboys have rowed over from burning Corvel. Throw them off, then take your boat.',
    help: 'Every cleared fight saves. Skip to Corvel from the pause menu at any time.',
    wallHeight: 6, gateHeight: 3.4, gateThickness: 0.5,
    // Bright and Bold (look C, as Corvel): noon, full colour.
    atmosphere: { background: 0x8ec4f0, fog: 0x8ec4f0, fogDensity: 0.0018,   // (pass 263) fog and mist the sky's blue, not a milky white
      moon: { color: 0xfff0d8, intensity: 3.4, position: [40, 62, -26] }, ambient: { color: 0xa8b4d0, intensity: 1.35 },
      hemi: { sky: 0x9ccaf8, ground: 0x6a4c30, intensity: 0.7 }, exposure: 0.72, rim: 0xfff0c0,   // (pass 263) less fill, so shadows keep their bands
      // (pass 276) exposure 0.9 to 0.72 (Corvel 0.6: the judges found the open beach hazy that dark): Aleix, 2026-12-04, "too much
      // brightness all over the map, icons, UI, and enemy glowing weapons were not easily visible". tools/brightness-check.cjs.
      grade: { shadowTint: [0.84, 0.9, 1.16], highlightTint: [1.05, 1.0, 0.92], saturation: 1.2 },
      sky: { zenith: 0x2a74d8, sun: 0xfff2c8, sunDir: [0.6, 0.55, -0.2] }, embers: 0, dust: 0.05,
      surface: { moss: 0.1, grime: 0.3 }, banners: [0xc83a2a, 0x2a5ab0] },
    townLook: { plaster: [0xa69a80, 0xf2c45a, 0xec9478, 0x7ab8e0], roof: [0xd0402a, 0x2a5aa8, 0x2a9090],
                timber: [0x4a2a18, 0x5a3420], patterns: ['ends', 'rail'], oriels: 0, dormers: 0.2 },
    start: { x: 3, z: 1, yaw: face(3, 1, [13, -3]) },
    rooms: [
      // the cove: a crag at its back to the south, boulders along the water, a rail by the hut and the shore path
      room('cove', COVE, SAND, sides([0.9], [2.6], [2.4], R, [1.1], R, [0.9], [1.0])), room('shore-1', SHORE1, SAND, waySides(SHORE1, -0.45, [0.9], R)), room('shore-2', SHORE2, SAND, waySides(SHORE2, -0.7, R, [1.0])),
      // the beach: open to the wet sand and the surf's rocks, a crag at each end, a low wall along the dunes
      room('beach', BEACH, SAND, sides([2.2], R, R, R, R, R, R, [2.4], R, R, R, R)), room('shallows', SHALLOWS, WET, { edges: 'rock', rockHeight: 0.8 }),
      // the dune track: banks of boulders off the beach, then a low wall on one side to the green
      room('dune-1', DUNE1, SAND, waySides(DUNE1, 1.67, [0.9], [1.3])), room('dune-2', DUNE2, SAND, waySides(DUNE2, 1.2, R, [1.1])),
      // the green: garden walls by the huts, the field's boulders pushing in to the south, the ground rising to the cliff
      room('village', VILLAGE, GRASS, sides(R, [1.0], [1.1], R, R, [2.4], R, [1.0], R, R)), room('lane', LANE, GRASS),
      room('landing', LANDING, CUT, { y: 2, edges: 'rock', rockHeight: rim }),
      // the lookout: a rail along the drop over the path and over the sea, boulders round its far rim
      room('headland', HEADLAND, GRASS, { y: 4, ...sides(R, R, R, R, R, R, R, R, [1.0], [1.2], [1.0], [0.9]) }),
      // the slip: boulders along the water, a rail by the shed and the jetty, the ground rising behind
      room('slip', SLIP, SAND, sides(R, R, [0.9], [1.0], R, R, [0.9], [2.2], R)),
      { id: 'jetty', rect: JFr([144, 168, -2, 2]), turn: JA, open: true, unseen: true, ...PLANK, edges: { n: 'rail', s: 'rail', e: 'rail', w: 'rail' } },
      { id: 'gangway', rect: JFr([155, 158, 1.6, 3.4]), turn: JA, open: true, unseen: true, ...PLANK, edges: { e: 'rail', w: 'rail' } },
      // Your boat's deck (js/sea-dress.js draws her): her gunwale the rail, her mast a pillar where it stands (her `at` + len
      // x 0.06 toward the bow), a little wider than its 0.6 m, so the camera stops short of it (pass 238: it sat in the mast).
      { id: 'deck', rect: JFr([150, 164, 3, 6.6]), turn: JA, open: true, unseen: true, height: 6, ...PLANK, edges: { n: 'rail', e: 'rail', s: 'rail', w: 'rail' },
        pillars: [[...JF(158.08, 4.8), 0.8]] },
    ],
    ramps: [flight('cliff-path', climb1, 0, 2, CUT, cut.edges, cut), flight('cliff-path-2', climb, 2, 4, CUT, cut.edges, { rockHeight: { s: 2.4, n: rim } }), flight('cliff-steps', steps, 4, 0, GRASS, { n: 'rail', s: 'rock' }, { rockHeight: { s: 2.4 } })],
    // Your hut at the cove; the huts round the green's north and west (one leaning on another, none in a row); Hob's
    // shed on the slip's west side.
    houses: [
      ...houseLine([10.5, 8], [2, 8.5], 6, [8.5], [3.4]),
      ...houseLine([62, 29.5], [50, 32.5], 6.5, [6.5, 5.9], [3.6, 3.1]),
      ...houseLine([43.5, 29], [38.5, 15.5], 6, [8, 6.4], [3.3, 3.8]),
      ...houseLine([96, 10], [97, 2], 5.5, [8], [3.6]),
    ].map(H => ({ ...H, y: 0 })),
    // Every prop a thing someone was doing: your nets, well, crates and handcart at the cove; the beach's sea chest and fish rack, palms for cover; the green's drying rack,
    // its well off to one side, a fish stall and a cart, crates by the huts; the lookout's loot, stacked and dumped; nets, a cart, cargo and rope along
    // the slip's edges, its middle kept open for Hob.
    props: [
      { kind: 'palm', x: 9, z: 4.5 }, { kind: 'rack', x: 10.6, z: -4.6, yaw: 0.6 }, { kind: 'crates', x: 7.6, z: 6.2, yaw: 0.15 }, { kind: 'well', x: -0.6, z: 3.4 }, { kind: 'crates', x: 6.4, z: -3.8, yaw: 0.4 }, { kind: 'cart', x: 8.4, z: 2.8, yaw: -0.7 }, { kind: 'palm', x: 27, z: -10 }, { kind: 'palm', x: 40.5, z: -19 }, { kind: 'palm', x: 24.5, z: -19.5 },
      { kind: 'crates', x: 31, z: -20.8, yaw: 0.35 }, { kind: 'rack', x: 35.4, z: -9.6, yaw: 0.25 },
      { kind: 'rack', x: 45.2, z: 11.6, yaw: -0.3 }, { kind: 'well', x: 55.5, z: 15.6, yaw: 0.5 }, { kind: 'stall', x: 56.6, z: 26, yaw: -2.6 },
      { kind: 'cart', x: 46.4, z: 25.4, yaw: 0.9 }, { kind: 'crates', x: 61.8, z: 11.4, yaw: 0.2 },
      { kind: 'crates', x: 86, z: 35.6, yaw: 0.5 }, { kind: 'palm', x: 83.2, z: 35.2 }, { kind: 'heap', x: 96.6, z: 31, yaw: 1.1 },
      { kind: 'crates', x: 112.4, z: -0.6, yaw: 0.3 }, { kind: 'rack', x: 99.6, z: 4.4, yaw: 1.4 }, { kind: 'cart', x: 105.8, z: 0.2, yaw: -0.55 },
      { kind: 'heap', x: 110.2, z: 11.6, yaw: 0.65 }, { kind: 'crates', x: 101.6, z: 8.8, yaw: -0.2 },
    ],
    kickables: [{ id: 'green-1', at: [59.6, 13.6] }, { id: 'green-2', at: [58.2, 12.2] }, { id: 'green-3', at: [54, 23.4] }],
    bonfires: [],
    // Each foe at what it is doing when you walk in (Aleix: "don't spam them randomly, be thoughtful"), facing it. Two
    // checkpoints (pass 266, Aleix: "one checkpoint before the boss always, and only another one in the middle"): the
    // village's, mid-way, and the headland's, before Hob.
    gated: [
      { id: 'gr-beach', trigger: BEACH, way: { x: along(DUNE_IN, DUNE_OUT, 0.5)[0], z: along(DUNE_IN, DUNE_OUT, 0.5)[1], along: dune1A + E, width: 6.6 },
        might: pair,
        why: 'one drags the village\'s sea chest to their rowboat; one strips the fish rack',
        enemies: [foe(T, 33.4, 0, -18.9, face(33.4, -18.9, [31, -20.8])), foe(T, 34.8, 0, -12.2, face(34.8, -12.2, [35.4, -9.6]))] },
      { id: 'gr-village', trigger: VILLAGE, way: { x: along(LANE_IN, climb1.at(0.5), 0.62)[0], z: along(LANE_IN, climb1.at(0.5), 0.62)[1], along: laneA + E, width: 6.4 },
        checkpoint: { x: along(LANE_IN, climb1.at(0.5), 0.86)[0], z: along(LANE_IN, climb1.at(0.5), 0.86)[1], yaw: yawOf(laneA) }, might: gentle,
        why: 'one tears down the drying rack, one hauls up the well bucket, one kicks in a hut door',
        enemies: [foe(T, 46.9, 0, 13.8, face(46.9, 13.8, [45.2, 11.6])), foe(T, 55.5, 0, 18.2, Math.PI), foe(T, 51.6, 0, 30.2, 0)] },
      { id: 'gr-headland', trigger: HEADLAND, way: { x: steps.at(-0.5)[0], z: steps.at(-0.5)[1], along: steps.a + E, width: 5.6 },
        checkpoint: { x: steps.at(3)[0], z: steps.at(3)[1], yaw: yawOf(steps.a) }, might: pair,
        why: 'one gawks at Corvel burning, one counts their loot; a Rat keeps watch',
        enemies: [foe(T, 99.2, 4, 31.6, E), foe(T, 87.2, 4, 33.2, face(87.2, 33.2, [86, 35.6]))] },
      { id: 'gr-spar', trigger: SLIP, way: { x: JF(148, 0)[0], z: JF(148, 0)[1], along: JA + E, width: 4 },
        might: { damage: 1.5, pace: 1.3, health: 1.5 },   // (pass 272) the rock's peak, 21% of a bar (was 0.5, 0.85, 0.8: he took nothing)
        why: 'old Hob stands between you and your boat, as he always has',
        enemies: [foe('hob', 107, 0, 6.5, face(107, 6.5, steps.at(12.5)))] },
    ],
    // Optional: a Roof Rat slinging from the lookout's far rim. He wakes with the headland's fight.
    dispersed: [{ behavior: 'sentry', enemy: 'roofRat', x: 93.6, y: 4, z: 38.4, yaw: face(93.6, 38.4, climb.at(7)), zone: 'gr-headland' }],
    // The controls, taught where the island first asks for them (js/data/lessons.js): the list is the course. Pass 279
    // (Aleix's note 17: "doesn't teach the player what it needs to know for the later game ... Avoid information
    // overload"): only what Corvel asks of a player, two new moves a fight, each card kept until done once (`practise`).
    // Jump, the jump attack and the blue glint went (the corner's controls and the world's hints still show them).
    practise: true,
    lessons: [
      { lesson: 'move', when: { x: 0 } },
      { lesson: 'light', when: { after: 'move' } },
      { lesson: 'roll', when: { after: 'light' } },
      { lesson: 'lock', when: { zone: 'gr-beach' } },          // the beach: lock on, then block
      { lesson: 'block', when: { glint: 'red' } },
      { lesson: 'flask', when: { hurt: 0.85 } },               // the first wound, a flask's worth
      { lesson: 'switch', when: { zone: 'gr-village' } },      // the village's three: switch, then deflect
      { lesson: 'parry', when: { zone: 'gr-village' } },
      { lesson: 'dodge', when: { zone: 'gr-headland' } },      // the headland: dash into a blow, then the heavy
      { lesson: 'heavy', when: { zone: 'gr-headland' } },
      { lesson: 'counter', when: { zone: 'gr-spar' } },        // Hob: counter, then the Finishing Blow, which alone fells him
      { lesson: 'finisher', when: { cracked: 2 } },
    ],
    // The sea round the rock (js/sea-dress.js); Corvel burning on the eastern horizon, the Captain's ship off it.
    harbour: {
      sea: { y: -1.6, shallow: 0x52c8dc, mid: 0x2a92d4, deep: 0x1a5cae, foam: 0xffffff, mark: 0xd8f2ff, marks: 0.35, centre: [70, 10], size: 1400, fade: [120, 520] },
      far: 900,
      land: [
        // the low rock: the hull of each two places the way joins (the way between them inside it); no two grown alike, or
        // the sides two hulls share draw on one plane and flicker (pass 268, tools/glitch-sweep.cjs zfight)
        landOf(hull([...COVE, ...BEACH]), 2.5, -0.03), landOf(hull([...BEACH, ...VILLAGE]), 2.08, -0.04), landOf(hull(SHALLOWS), 1.2, -0.07),
        landOf(hull([...VILLAGE, ...LANE, ...HEADLAND]), 2, -0.05), landOf(hull([...HEADLAND, ...SLIP]), 1.5, -0.06),
        // the headland, its cliff faces flush with its rails
        { outline: HEADLAND, top: 3.97, kind: 'rock' },
        // (pass 254: the cliff path's and the steps' own rock, js/scene.js buildRockFaces, rises beside them; the flat
        // shoulders of rock here read as blocks, and the slip's camera sat in them)
      ],
      decks: [{ room: 'jetty', piles: true, bollards: [[149, -1.6], [167, -1.6], [167, 1.6]].map(([x, z]) => JF(x, z)) }, { room: 'gangway', piles: false }],
      ships: [
        // Your boat at the jetty, her bow out to sea.
        { id: 'sloop', room: 'deck', at: JF(157, 4.8), yaw: yawOf(JA), len: 18, beam: 6, deck: 0.01, mast: 12, hull: 0x7a4426, wale: 0x2a5aa8, trim: 0xf2c45a, castle: 0x9a5430,
          sail: 0xf4ecd8, stripe: 0xd0402a, flag: 0xd0402a, window: 0xf2c45a, spar: 0x6a4428, rope: 0x3a2a1c },
        // The Captain's, burning off Corvel.
        { id: 'captains', at: [390, -40], yaw: -E, len: 34, beam: 9, deck: 1.4, mast: 21, list: 0.12, burning: true,
          hull: 0x3a2418, wale: 0x7a2a1a, trim: 0x3a2418, castle: 0x3a2418, sail: 0x2a2420, flag: 0x2a2420, window: 0xff8a3c, spar: 0x2a1e16, rope: 0x2a1e16 },
      ],
      boats: [[35, -28.6, 0.35]],   // the Torchboys' rowboat, run up on the beach
      islands: [[470, 10, 200, 34, 90, 0.18], [-160, -260, 90, 22, 40, 0.4], [60, 300, 70, 18, 30, 0.45], [320, 280, 60, 16, 30, 0.5]],
      // Corvel burning: glows and plumes along its shore.
      fires: [[420, -6, 14, 46], [452, 22, 22, 60], [488, -10, 18, 40], [438, 36, 12, 34]],
      clouds: [[-60, 80, -270, 150, 0], [130, 92, -290, 170, 1], [250, 86, 220, 150, 3], [-120, 80, 160, 130, 2]],
      colors: { wall: 0x9c907a, weed: 0x3e6a4a, coping: 0xb0a48c, rock: 0xc29a6a, rock2: 0xb08458, rock3: 0xd4ae7a, grass: 0x6aa86a,
        plank: 0x9a6a40, plank2: 0x8a5c36, plank3: 0xa8764a, dark: 0x3a2416, pile: 0x5a3a24, beam: 0x6a4428, bollard: 0x3a3430, post: 0x6a4428, rope: 0xc8a870,
        port: 0x2a1c14, boat: 0x7a5434, boatSeat: 0xa8764a, wheel: 0x8a5430, island: 0x3e7a52, islandTop: 0x6aa86a,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    story: {
      boss: 'hob',
      twoCheckpoints: true,   // (pass 266) js/validate.js holds it to two: one mid-way, the last before Hob
      par: { time: 300, damage: 200 },
      result: false,     // a tutorial: no rank, the jetty opens as Hob goes down
      skip: 'corvel',    // pause (or the button on screen) goes straight there
      doors: [{ id: 'gr-to-corvel', to: 'corvel', island: 'Corvel', at: [0.58, 0.42] }],
      chart: { here: { name: 'Gull Rock', at: [0.2, 0.56] }, dark: [[0.86, 0.18], [0.9, 0.78], [0.5, 0.86], [0.36, 0.14]] },
      helm: { ship: 'sloop', at: JF(151.2, 4.8), trigger: JFpoly([150, 152.6, 3.2, 6.4]) },
      // Set sail: she pulls away from the jetty and out to sea.
      sail: { id: 'gr-sail', ship: 'sloop', distance: 70, shots: [
        { time: 2.6, from: [152, 3, -4.5], to: [156, 3, -5], look: [157, 2.6, 4.8], lookTo: [166, 2.6, 4.8] },
        { time: 3.2, from: [136, 11, -10], to: [137, 11.5, -9], look: [200, 3, 5], lookTo: [240, 4, 4] },
      ].map(JFshot) },
      cutscenes: [
        // 01: home, and smoke on the horizon. Then who has landed on the beach.
        // (pass 283, Aleix's note 13) Every scene leaves you facing what comes next, its `goal` glowing (js/story-goal.js).
        { id: 'gr-opening', at: 'start', then: { goal: [33, 1.2, -18] }, shots: [
          { time: 3.0, from: [5, 3.2, -2], to: [7, 3.6, -1], look: [470, 30, 10], lookTo: [470, 34, 10], line: 'Corvel is burning.' },
          { time: 3.0, from: [21, 3.4, -6], to: [23.5, 3, -7.5], look: [33, 1.2, -18], lookTo: [34, 1.2, -17], line: 'Oi! The Captain said grab everything that shines!' },
        ] },
        // 02: the lookout, from the top of the cliff path. Corvel in full view, and the Captain's ship burning off it.
        { id: 'gr-lookout', trigger: [climb.at(5, -2.6), climb.at(6.8, -2.6), climb.at(6.8, 2.6), climb.at(5, 2.6)], then: { goal: [93, 5.2, 32.4] }, shots: [
          { time: 2.8, from: [85, 7.5, 34], to: [88, 7.2, 33.5], look: [400, 8, -30], lookTo: [430, 12, -10], line: 'That\'s Captain Brann\'s ship.' },
        ] },
        // 03: old Hob, between you and your boat, as you come down the last steps.
        { id: 'gr-hob', trigger: [steps.at(10, -2.6), steps.at(12.3, -2.6), steps.at(12.3, 2.6), steps.at(10, 2.6)], then: { goal: [107, 1.6, 6.5] }, shots: [
          { time: 2.8, from: [100.5, 2.8, 12.5], to: [102, 2.5, 10.5], look: [107, 2, 6.5], lookTo: [107, 2.2, 6.5], line: 'Off to fight Brann, kid? Get past old Hob first!' },
        ] },
        // 04 (pass 283, Aleix's note 13: "after defeating a boss, the ship animation should pop up"): Hob down, your boat at
        // the jetty, the camera turning to her lit helm; it glides down behind you on the jetty, facing her helm, her gangway ahead.
        { id: 'gr-boat', at: 'end', then: { at: JF(157, -1.2), goal: JF3([151.2, 2.8, 4.8]) }, shots: [
          { time: 3, from: [163, 4.6, -9], to: [161, 4.2, -8], look: [157, 1.6, 4], lookTo: [151.2, 1.8, 4.8] },
        ].map(JFshot) },
      ],
    },
  };
})();
STORY_LEVELS.push(GULL_ROCK);
