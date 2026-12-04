'use strict';
// ============================================================================
// Corvel, burning: the Pillager Captain's level, the Story's first (PLAN S4; STORY.md; docs/story/storyboard.md)
// ============================================================================
// (pass 264) Drawn whole from its own sketch (tools/corvel-plan.cjs, docs/scorecard/now/corvel-plan.jpg): none of the
// Burning Town's rooms or houses (Aleix after v7.275.0: "just a reskin of the other level"). A harbour town round a
// horseshoe bay (STORY.md: "stacked plaster houses round a horseshoe bay, quays ... a bell tower over the square"),
// the way walked once round its rim: in at the west arm's slip, up its quay to the market at the bay's head, up through
// the town on the hill (a straight rope walk, a bending alley, a well square, a lane, two stairs to the church square
// over everything), east along a street to the loot yard, then down the east arm's cliff road to the wharf at its tip.
// His ship burns in the bay's mouth the whole way, in sight from every place. Look C, bright and bold (Aleix's pick,
// docs/story/looks.jpg). A Story run (js/story-run.js), no bonfires; two checkpoints only (Aleix: "reducing the mid checkpoints to 1 or 2
// max"): after the alley's ambush, and at the head of the harbour stair. x east, z north.
//   The slip (y 0)          you come ashore on the west arm, your rowboat beside you.
//   The fish quay (y 0)     a straight town quay along the bay, a crane's jut: Torchboys loot the catch and the cargo.
//   The market (y 0)        at the bay's head, open to the water on two sides: a Torchboy at each stall; 12 s in, its
//                           east end catches fire; a Roof Rat slings from the harbourmaster's roof.
//   The rope walk (y 4)     up a stepped street: a long straight street along the hill, a Rat on a balcony over it.
//   The alley (y 4)         bends north off its end: two Torchboys bar it, a Brute bursts from the cooper's yard.
//   The well square (y 8)   a washing line across it to ride; barrels to kick; a crowd round the well.
//   The lane (y 8)          east under the church terrace; two stairs climb from it, one turning, one long, and meet.
//   The church square (y 12) over the whole town, the bell tower at its corner: the biggest fight, a Brute in the
//                           open between the stair heads; 20 s in, the tower's front comes down in fire.
//   The loot yard (y 12)    down a straight street: his crew loading the town's silver on carts.
//   The cutting (y 12)      the cliff road south down the east arm bends between two outcrops: his rearguard springs.
//   The wharf (y 3)         down the harbour stair, his entrance: he leaps from his burning ship onto the wharf. The
//                           Captain out in the open by the water (Aleix: "better suited for an open space, maybe a
//                           dock, a market"), your ship moored at its east side: he wants her. Then up her gangway to
//                           the helm, the chart, and Set sail out of the bay's mouth.
// Every foe stands where it is for a reason the sketch shows (Aleix: "don't spam them randomly, be thoughtful"): at the
// thing it is looting or burning, facing it, so the player catches them at it; a zone's `why` says it in a line.
// Loaded after js/levels/story-greybox.js (it adds itself to STORY_LEVELS) and before js/data/levels.js.
const CORVEL = (() => {
  const { bonfires, gated, dispersed, next, lessons, completeHint, ...town } = LEVEL_3;
  const { landmark, silhouettes, exposure: townExposure, ...townAir } = town.atmosphere;   // no castle on the horizon, no far towers: the sea; the default exposure (pass 263)
  // Look C (tools/story-looks.cjs, look 'c'): the sky, light and grade over the town's own (its landmark, silhouettes,
  // debris kept), and its plaster and roofs. Streets open to the sky take its stone; rooms indoors keep theirs.
  const atmosphere = { ...townAir,
    background: 0x8ec4f0, fog: 0x8ec4f0, fogDensity: 0.0022,   // (pass 229) thinner: the harbour is seen across the water; (pass 263) the sky's blue, not a milky white
    moon: { color: 0xfff0d8, intensity: 3.4, position: [40, 62, 26] }, ambient: { color: 0xa8b4d0, intensity: 1.35 },
    hemi: { sky: 0x9ccaf8, ground: 0x6a4c30, intensity: 0.7 }, exposure: 0.6, rim: 0xfff0c0,   // (pass 263) less fill, so shadows keep their bands
    // (pass 276) exposure 0.9 to 0.6: Aleix, 2026-12-04, "too much
    // brightness all over the map, icons, UI, and enemy glowing weapons were not easily visible". tools/brightness-check.cjs.
    grade: { shadowTint: [0.84, 0.9, 1.16], highlightTint: [1.05, 1.0, 0.92], saturation: 1.2 },
    sky: { ...town.atmosphere.sky, zenith: 0x2a74d8, sun: 0xfff2c8, sunDir: [0.6, 0.55, 0.2] }, embers: 0.6,
    surface: { moss: 0.1, grime: 0.45 }, banners: [0xc83a2a, 0x2a5ab0],
    // (pass 234) Smoke a light warm grey: the night town's near-black read as smudges from above under the noon sky.
    smoke: { color: 0x9c98a4, light: 0xffb27a, opacity: 0.5 } };
  const townLook = { ...town.townLook, plaster: [0x9c8e74, 0x9a8a6a, 0x9a8250, 0x987260, 0x86927a, 0x7e8ea4],   // low-chroma plasters: look C's grading;
    // (pass 276) two shades deeper: lit at the cel bands they read near-white, so the HUD and a foe's glow washed out on them;
    // (pass 284) a shade deeper again, each a touch more its own hue (never grey): the judges still found the pale walls the brightest thing on screen
    // saturates them (pass 270 clip reader: whole walls of pure blue and yellow read as a toy set); colour rides roofs and shops
    roof: [0xd0402a, 0x2a5aa8, 0xe07a2a, 0x2a9090], timber: [0x4a2a18, 0x2a2420, 0x5a3420],
    // (pass 270, judges: "bare plaster walls") a shop on every ground storey: painted storeys in the board's warm
    // plasters a shade deeper (the clip reader: pure greens and royal blues read as a toy set), doors and shutters in a
    // strong second colour, striped awnings on most
    shops: { ground: [0xc89a80, 0xccae78, 0x9aaabb, 0xa8b498, 0xc09080, 0xb8a488], paint: [0xb8342a, 0x2a4a8a, 0x3a6a4a, 0x8a3a24, 0x2a6a7a],
      awnings: [0xd0402a, 0x2a5aa8, 0xe8b030, 0x2a9090, 0x3a8a3a], awning: 0.65 } };
  // ---- Corvel's own ground (pass 264) ----
  // Aleix: "not everything needs to be organic, some squared things are fine, like a normal town": straight streets
  // and square-ish places where a harbour town has them (the quay, the rope walk, the street to the yard), bends where
  // the coast and the hill force them; no bare symmetric box, no grid of places in a row.
  const C0 = Math.cos, S0 = Math.sin, r3 = v => Math.round(v * 1000) / 1000, E = Math.PI / 2;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  const yawOf = a => E - a;                                        // a facing along angle a (radians from +x toward +z)
  // A straight piece of way: from s, at angle a (radians from +x toward +z), len long, w wide: its rect (turned about
  // its centre by `turn`), points on it, and its end corners pulled `back` m from either end into it.
  const piece = (s, a, len, w) => {
    const u = [C0(a), S0(a)], n = [-S0(a), C0(a)], cx = s[0] + u[0] * len / 2, cz = s[1] + u[1] * len / 2;
    const at = (d, k = 0) => [r3(s[0] + u[0] * d + n[0] * k), r3(s[1] + u[1] * d + n[1] * k)];
    return { a, len, w, at, rect: [cx - len / 2, cx + len / 2, cz - w / 2, cz + w / 2].map(r3), turn: a, end: at(len),
      head: back => [at(len - back, -w / 2), at(len - back, w / 2), at(len, -w / 2), at(len, w / 2)],
      tail: inn => [at(inn, -w / 2), at(inn, w / 2), at(0, -w / 2), at(0, w / 2)] };
  };
  // A piece from p to q (a stair from just inside the floor it leaves to just inside the one it climbs to).
  const between = (p, q, w) => piece(p, Math.atan2(q[1] - p[1], q[0] - p[0]), Math.hypot(q[0] - p[0], q[1] - p[1]), w);
  const hull = pts => {   // the convex hull, counter-clockwise (monotone chain)
    const P = pts.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const p of P) { while (lo.length >= 2 && x(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of P.slice().reverse()) { while (hi.length >= 2 && x(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    return [...lo.slice(0, -1), ...hi.slice(0, -1)].map(([a, b]) => [r3(a), r3(b)]);
  };

  // ---- The places, in the order you walk them (each outline counter-clockwise) ----
  // The west arm: the slip where you land, the fish quay north along the bay (a crane's jut at its middle).
  const SLIP = [[24, -50], [31, -55], [40, -54], [47, -49], [50, -45], [44, -44], [41, -40], [33, -40], [26, -44]];
  const QUAY = [[41, -40], [44, -44], [50, -45], [53, -39], [55, -31], [60, -29], [61, -23], [57, -20], [58, -10], [59.3, -3.3], [48, 1], [45, -10], [43, -22], [40, -33]];
  // The bay's head: the market, the water along its south and east sides (a basin east of it).
  const MARKET = [[48, 1], [59.3, -3.3], [66, -1], [78, -3], [90, -1], [97, 6], [96, 18], [90, 25], [82.5, 26], [75.5, 26], [68, 24], [62, 17], [54, 9]];
  // Up the hill: the rope walk, straight along the hillside; the alley bending north off its west end; the cooper's yard.
  const ROPE = [[36, 36], [54, 37], [70, 35], [75.5, 34.5], [82.5, 34.5], [86, 34], [87, 41], [70, 43], [52, 44], [38.6, 45.6], [32.4, 42.6]];
  const ALLEY = [[32.4, 42.6], [38.6, 45.6], [41, 53], [38, 58], [41, 63.5], [35, 65.5], [31, 60], [34, 54]];
  const COOPER = [[20, 49], [27, 50], [34, 54], [31, 60], [22, 61], [18, 55]];
  // The well square (y 8) and the lane east from it under the church terrace.
  // (pass 270, judges: "symmetric, one straight facade") no two sides alike: the dyer's house juts into its north-east
  // corner, the north side steps back twice at an angle, the west side leans out.
  const WELL = [[30, 77.7], [44.5, 72.9], [50, 74], [53, 82], [51, 86], [47, 86.8], [46, 93.4], [40, 95.4], [36, 92], [31, 91.4], [28, 85.4]];
  const LANE = [[50, 74], [60, 73], [72, 74], [86, 72], [88, 80], [74, 82], [62, 81.5], [53, 82]];
  // The church square (y 12), its south-west corner cut back round the turning stair's landing.
  const CHURCH = [[71.5, 88.6], [78.5, 90.6], [84.5, 90.6], [88, 92], [98, 96], [101, 105], [94, 114], [80, 117], [68, 112], [63, 103], [66, 96.5], [71.5, 95.8]];
  // The street east to the loot yard; the yard itself.
  const STREET = [[98, 96], [108, 90], [120, 87], [123, 96], [110, 99], [101, 105]];
  const LOOT = [[120, 87], [130, 77], [143, 76], [150, 83], [149, 96], [139, 102], [125, 101], [123, 96]];
  // The stairs between them, each ending half a metre inside the floor it climbs to.
  const STAIR_M = [76.5, 81.5, 26, 34.5];                            // the stepped street, market to rope walk (0 to 4)
  const stairAlley = between([38, 64.5], [41.16, 73.99], 5);         // the alley's head up to the well square (4 to 8), square to both
  const STAIR_A = [58, 63, 81, 88], LANDING_A = [56, 65, 88, 94], STAIR_A2 = [65, 71.5, 89, 94];   // the stair that turns: north, a landing, east
  const STAIR_B = [79, 84, 80.4, 90.6];                            // and the long straight one, north from the lane's east end
  // The east arm: the cliff road south out of the yard, a bend between two outcrops (the cutting), the harbour stair.
  const roadA = piece([139, 78.5], -1.62, 23.5, 8), roadB = piece(roadA.end, -1.2, 15, 8), stair = piece(roadB.at(16.4, 0), -1.57, 22, 6);
  const bend = hull([...roadA.head(1.2), ...roadB.tail(1.2)]), stairTop = hull([...roadB.head(1.2), ...stair.tail(0.3)]);
  const CUT_E = [[143.6, 50.2], [146.4, 49.4], [149.6, 50.4], [151.2, 53.6], [151, 57.4], [149, 60], [145.8, 60.6], [143.4, 58.6], [142.9, 54.4]];
  const CUT_W = [[127, 41.6], [130.6, 40.6], [133.8, 41.8], [134.9, 44.8], [134.2, 48.6], [131.4, 50.2], [127.8, 49.8], [125.4, 47.2], [125.6, 44]];
  const CUT_E_TOP = [144.4, 150, 51.2, 58.6], CUT_W_TOP = [126.6, 133.6, 42.4, 48.8], CUT_E_Y = 15.5, CUT_W_Y = 16;
  const cutting = hull([...roadA.head(2.5), ...roadB.tail(14.5)]);   // the zone: the road from just before the bend to the stair head
  const cuttingCue = hull([roadA.at(19, -4), roadA.at(19, 4), roadA.at(20.6, -4), roadA.at(20.6, 4)]);   // the cue, just short of it
  // The wharf and everything on it (his fight, your ship, his) are laid out square, as since pass 234 (stair foot at
  // (206, 62), the wharf east of it), and turned onto the harbour stair's foot: `WF` takes a square-layout point there,
  // `WFy` a facing. The wharf lies off the east arm's tip, the bay to its west, the open sea to its east.
  const FOOT0 = [206, 62], WA = -1.65, foot = stair.end, wc = C0(WA), ws = S0(WA);
  const WF = (x, z) => { const dx = x - FOOT0[0], dz = z - FOOT0[1]; return [r3(foot[0] + dx * wc - dz * ws), r3(foot[1] + dx * ws + dz * wc)]; };
  const WF3 = ([x, y, z]) => { const [a, b] = WF(x, z); return [a, y, b]; };
  const WFy = yaw => yaw - WA, WFr = r => { const [cx, cz] = WF((r[0] + r[1]) / 2, (r[2] + r[3]) / 2), hx = (r[1] - r[0]) / 2, hz = (r[3] - r[2]) / 2; return [cx - hx, cx + hx, cz - hz, cz + hz].map(r3); };
  const WFpoly = r => turnedCorners(r, 0).map(([x, z]) => WF(x, z));
  const QUAY_W = [210, 222.2, 40, 65], WHARF = [222, 246, 40, 65], PIER = [234.5, 245.5, 21, 40.3];   // the quay, his wharf, its pier (square layout)
  const landing = hull([...stair.head(0.3), WF(210.5, 59), WF(210.5, 65), WF(206.5, 58.5), WF(206.5, 65.5)]);

  // ---- Edges, side by side round each outline: 'wall' where houses front it, 'rail' over the water or a drop ----
  const W_ = 'wall', R_ = 'rail', O_ = 'open';
  const stone = { floor: 0x5a5146, wall: 0x8f826c }, cobble = { floor: 0x635846, wall: 0x8f826c }, quayStone = { floor: 0x6d6250, wall: 0x8f826c };   // (pass 276, 284) a shade deeper each: lit at the cel bands they read near-white
  const plank = { floor: 0x9a6a40 }, rockTop = { floor: 0xc29a6a, wall: 0xb08458 }, OPEN = { n: O_, s: O_, e: O_, w: O_ }, railHeight = 0.9;
  const room = (id, outline, y, look, edges, o = {}) => ({ id, outline, ...(y ? { y } : {}), open: true, ...look, edges, railHeight, ...o });
  const rooms = [
    room('slip', SLIP, 0, quayStone, [R_, R_, R_, R_, O_, O_, W_, W_, W_]),
    room('quay', QUAY, 0, quayStone, [O_, O_, R_, R_, R_, R_, R_, R_, R_, O_, W_, W_, W_, W_]),
    room('market', MARKET, 0, cobble, [O_, R_, R_, R_, R_, R_, W_, W_, W_, W_, W_, W_, W_]),
    room('rope-walk', ROPE, 4, stone, [W_, W_, W_, W_, W_, W_, W_, W_, W_, O_, W_], { height: 6 }),
    room('alley', ALLEY, 4, stone, [O_, W_, W_, W_, O_, W_, O_, W_], { height: 6 }),
    room('cooper-yard', COOPER, 4, cobble, [W_, W_, O_, W_, W_, W_], { height: 6 }),
    room('well-square', WELL, 8, cobble, [W_, W_, O_, W_, W_, W_, W_, W_, W_, W_, W_], { height: 6 }),
    room('church-lane', LANE, 8, stone, [W_, W_, W_, W_, W_, W_, W_, O_], { height: 6 }),
    { id: 'stair-landing', rect: LANDING_A, y: 10, open: true, height: 4, edges: { w: R_, n: R_ }, railHeight, ...stone },
    room('church-square', CHURCH, 12, cobble, [W_, W_, W_, W_, O_, W_, W_, W_, W_, W_, W_, W_], { height: 6 }),
    room('yard-street', STREET, 12, stone, [W_, W_, O_, W_, W_, O_], { height: 5 }),
    room('loot-yard', LOOT, 12, cobble, [W_, W_, W_, W_, W_, W_, W_, O_], { height: 5 }),
    { id: 'cliff-road', rect: roadA.rect, turn: roadA.turn, y: 12, open: true, height: 4, edges: { n: R_, s: R_, e: O_, w: O_ }, railHeight, ...stone },
    { id: 'cliff-bend', outline: bend, y: 12, open: true, height: 4, edges: R_, railHeight, ...stone },
    { id: 'cliff-road-b', rect: roadB.rect, turn: roadB.turn, y: 12, open: true, height: 4, edges: { n: R_, s: R_, e: O_, w: O_ }, railHeight, ...stone },
    { id: 'stair-head', outline: stairTop, y: 12, open: true, height: 4, edges: R_, railHeight, ...stone },
    { id: 'landing', outline: landing, y: 3, open: true, height: 6, edges: R_, railHeight, ...stone },
    { id: 'cutting-east', rect: CUT_E_TOP, y: CUT_E_Y, open: true, height: 4, edges: OPEN, ...rockTop },   // the outcrops' tops
    { id: 'cutting-west', rect: CUT_W_TOP, y: CUT_W_Y, open: true, height: 4, edges: OPEN, ...rockTop },
    // The lookouts: the harbourmaster's roof over the market's corner, a balcony over the rope walk.
    { id: 'harbour-roof', rect: [94, 100, 21, 27], y: 5, open: true, height: 4, edges: { n: R_, s: R_, e: R_, w: R_ }, railHeight: 0.7, floor: 0x9a5a3a, wall: 0xb0a48c },
    { id: 'rope-balcony', rect: [56, 64, 44.5, 48], y: 8, open: true, height: 4, edges: { n: R_, s: R_, e: R_, w: R_ }, railHeight: 0.7, floor: 0x7a5434, wall: 0xb0a48c },
    // The wharf (pass 234): his fight, your ship moored along its east side. (pass 270, judges: "still the old railed deck
    // with a ship alongside") A stone quay at the stair's foot, a crane at its corner, then the timber wharf he fights on
    // (24 by 25 m, piles and bollards), and its pier running on out: an L round a notch of water where a boat is tied.
    { id: 'wharf-quay', rect: WFr(QUAY_W), turn: WA, y: 3, open: true, edges: { n: R_, e: O_, s: R_, w: R_ }, ...quayStone },
    { id: 'wharf', rect: WFr(WHARF), turn: WA, y: 3, open: true, unseen: true, edges: { n: R_, e: R_, s: R_, w: O_ }, ...plank },
    { id: 'wharf-pier', rect: WFr(PIER), turn: WA, y: 3, open: true, unseen: true, edges: { n: R_, e: R_, s: R_, w: R_ }, ...plank },
    { id: 'gangway', rect: WFr([220, 224, 64.6, 66.4]), turn: WA, y: 3, open: true, unseen: true, edges: { e: R_, w: R_, n: O_, s: O_ }, ...plank },
    // Your ship's deck (js/sea-dress.js draws her): her gunwale the rail, her mast a pillar.
    { id: 'deck', rect: WFr([212.4, 234, 66, 72]), turn: WA, y: 3, open: true, unseen: true, height: 6, edges: { n: R_, e: R_, s: R_, w: R_ },
      pillars: [[...WF(224.8, 69), 0.7]], floor: 0xa07850 },
  ];
  const ramps = [
    { id: 'market-steps', rect: STAIR_M, axis: 'z', from: 0, to: 4, stairs: true, height: 6, ...stone },
    { id: 'alley-steps', rect: stairAlley.rect, turn: stairAlley.turn, axis: 'x', from: 4, to: 8, stairs: true, height: 6, edges: { n: W_, s: W_ }, ...stone },
    { id: 'church-stair-a', rect: STAIR_A, axis: 'z', from: 8, to: 10, stairs: true, height: 6, ...stone },
    { id: 'church-stair-a2', rect: STAIR_A2, axis: 'x', from: 10, to: 12, stairs: true, height: 6, ...stone },
    { id: 'church-stair-b', rect: STAIR_B, axis: 'z', from: 8, to: 12, stairs: true, height: 6, ...stone },
    { id: 'harbour-stair', rect: stair.rect, turn: stair.turn, axis: 'x', from: 12, to: 3, stairs: true, height: 6, edges: { n: R_, s: R_ }, ...stone },
  ];
  // Solid stone under the lookouts and the outcrops.
  const blocks = [{ rect: [94, 100, 21, 27], y0: -0.1, y1: 5, wall: 0xb0a48c }, { rect: [56, 64, 44.5, 48], y0: 3.9, y1: 8, wall: 0xb0a48c },
    { rect: CUT_E_TOP, y0: 11.9, y1: CUT_E_Y, wall: 0xc29a6a }, { rect: CUT_W_TOP, y0: 11.9, y1: CUT_W_Y, wall: 0xc29a6a }];

  // ---- Houses: each place's sides fronted, each house at its side's angle, the gaps closed up ----
  // A house that would overlap one already placed or any floor is left out (`fit`), so the lines can be drawn
  // generously; each stands on the lowest floor it faces.
  const box4 = H => turnedCorners(H.rect, H.turn || 0);
  const apart = (A, B) => [A, B].some(P => P.some((p, i) => {   // separating axis between two convex quads, touching allowed
    const q = P[(i + 1) % 4], ax = q[1] - p[1], az = p[0] - q[0], pr = Q => Q.map(([x, z]) => x * ax + z * az), a = pr(A), b = pr(B), L = Math.hypot(ax, az);
    return Math.max(...a) <= Math.min(...b) + 0.05 * L || Math.max(...b) <= Math.min(...a) + 0.05 * L;
  }));
  // Bounds first: a house's points are tested only against the floors, and its corners only against the houses, whose
  // bounds meet its own. The same answer as testing them all, at a fraction of the cost: this runs in every simulation
  // a test builds (pass 309).
  const fit = (list, solid, keep = []) => {
    const bounds = solid.map(R => R.outline ? polyBounds(R.outline) : R.turn ? polyBounds(turnedCorners(R.rect, R.turn)) : R.rect);
    const kept = keep.map(K => { const Q = box4(K); return [Q, polyBounds(Q)]; });   // each kept house's corners and bounds
    return list.flatMap(H0 => {
      for (const H of H0.tries || [H0]) {
        const Q = box4(H), [cx, cz] = [(H.rect[0] + H.rect[1]) / 2, (H.rect[2] + H.rect[3]) / 2];
        const pts = [...Q.map(([x, z]) => [x + (cx - x) * 0.04, z + (cz - z) * 0.04]), ...Q.map(([x, z], i) => [(x + Q[(i + 1) % 4][0]) / 2 * 0.96 + cx * 0.04, (z + Q[(i + 1) % 4][1]) / 2 * 0.96 + cz * 0.04]), [cx, cz]];
        const f = CONFIG.houses.face, grown = [H.rect[0] - f, H.rect[1] + f, H.rect[2] - f, H.rect[3] + f];
        const faces = solid.filter((R, i) => rectAnd(bounds[i], grown));
        if (!faces.length) continue;
        const P = polyBounds(pts), QB = polyBounds(Q), e = 1e-6, meets = (b, B) => b[0] <= B[1] + e && b[1] >= B[0] - e && b[2] <= B[3] + e && b[3] >= B[2] - e;
        const under = solid.filter((R, i) => meets(bounds[i], P));
        if (!pts.some(([x, z]) => insideRooms(under, x, z, 0)) && !kept.some(([K, KB]) => meets(KB, QB) && !apart(K, Q))) {
          if (H.y === undefined) H.y = Math.min(...faces.map(R => R.y || 0)) - 0.1;
          keep.push(H); kept.push([Q, QB]); return [H];
        }
      }
      return [];
    });
  };
  // Houses fronting the line through pts, `depth` deep on `side`, each able to give way: less deep from its back, a
  // metre at a time down to 3 m, then narrower from either end, where a turning side's lots meet their neighbours'.
  const lineOf = (pts, side, depth, lots, eaves, extra = {}) => pts.slice(1).flatMap((b, i) => {
    const a = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = uz * side, nz = -ux * side;
    const turn = Math.atan2(uz, ux), out = [];
    for (let s0 = 0, k = 0; s0 < len - 1.5; k++) {
      const w = Math.min(lots[k % lots.length], len - s0), tries = [];
      for (const [t0, t1] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [0, 2], [2, 2], [3, 0], [0, 3]]) {
        if (w - t0 - t1 < 3) continue;
        for (let d = depth; d >= 3; d--) {
          const m = s0 + t0 + (w - t0 - t1) / 2, cx = a[0] + ux * m + nx * d / 2, cz = a[1] + uz * m + nz * d / 2, hw = (w - t0 - t1) / 2;
          tries.push({ rect: [cx - hw, cx + hw, cz - d / 2, cz + d / 2], turn, eaves: eaves[k % eaves.length], ridge: 'x', ...extra });
        }
      }
      out.push({ tries }); s0 += w;
    }
    return out;
  });
  // Houses fronting each side of a chain of points, on the side away from `c` (a point inside the place).
  const around = (pts, c, depth, lots, eaves, extra = {}) => pts.slice(1).flatMap((b, i) => {
    const a = pts[i], ux = b[0] - a[0], uz = b[1] - a[1], mx = (a[0] + b[0]) / 2 - c[0], mz = (a[1] + b[1]) / 2 - c[1];
    return lineOf([a, b], uz * mx - ux * mz >= 0 ? 1 : -1, depth, lots, eaves, extra);
  });
  // The church and its bell tower on the square's north side and corner.
  const church = { rect: (([x, z]) => [x - 7.5, x + 7.5, z - 6, z + 6])([88.4, 121.9]), turn: Math.atan2(114 - 117, 94 - 80) + Math.PI, eaves: 11, ridge: 'x', y: 11.9 };
  const bellTower = { kind: 'tower', rect: (([x, z]) => [x - 3.2, x + 3.2, z - 3.2, z + 3.2])([101.6, 112.4]), turn: Math.atan2(105 - 114, 101 - 94), eaves: 21, y: 11.9, burning: true };
  const roadTowers = [9.5, -9.5].map(k => ({ kind: 'tower', rect: (([x, z]) => [x - 3, x + 3, z - 3.5, z + 3.5])(roadA.at(6, k)), turn: roadA.turn, eaves: 13, y: 11.9 }));
  const solid = [...rooms.map(R => ({ outline: R.outline, rect: R.rect, turn: R.turn, y: R.y || 0 })), ...ramps.map(R => ({ rect: R.rect, turn: R.turn, y: Math.min(R.from, R.to), ramp: true })),
    { outline: CUT_E, y: 12, ramp: true }, { outline: CUT_W, y: 12, ramp: true }];
  const lookouts = [{ rect: [94, 100, 21, 27] }, { rect: [56, 64, 44.5, 48] }];
  const houses = [church, bellTower, ...roadTowers, ...fit([
    // the slip's fishers' huts, low
    ...around([[24, -50], [26, -44], [33, -40]], [36, -47], 6, [6, 5], [4, 4.6]),
    // the quay's warehouses and houses, straight, tall
    ...around([[41, -40], [40, -33], [43, -22], [45, -10], [48, 1]], [52, -22], 10, [6, 7, 5.5], [8.5, 10, 9]),
    // (pass 270) the stepped street up to the rope walk between house sides, not bare stair walls
    ...around([[76.5, 26], [76.5, 34.5]], [79, 30], 5, [4.5, 4], [10.5, 11.5]), ...around([[81.5, 26], [81.5, 34.5]], [79, 30], 5, [4, 4.5], [11, 10.5]),
    // round the market, its waterfront left open
    ...around([[55, 8], [62, 17], [68, 24], [76, 27], [90, 25], [96, 18]], [78, 10], 9, [6, 5, 7, 5.5], [9, 10.5, 8, 11], { burning: true }),
    // the rope walk's north side, the alley's east, the cooper's yard round its back
    ...around([[87, 41], [70, 43], [52, 44], [38, 47]], [62, 38], 14, [6.5, 5.5, 7], [9.5, 8, 10.5]),
    ...around([[86, 34], [87, 41]], [70, 38], 8, [5], [9]),
    ...around([[38, 44], [41, 53], [38, 60], [41, 66]], [35, 55], 9, [5.5, 6], [9, 10]),
    ...around([[34, 54], [27, 50], [20, 49], [18, 55], [22, 61], [32, 62]], [27, 55], 7, [5.5, 6.5], [7.5, 8.5], { burning: true }),
    ...around([[31, 62], [35, 69]], [36, 62], 6, [5], [8]),
    // (pass 270, judges: "bare walls") the alley's stair climbs between house sides, not walls
    ...[2.5, -2.5].flatMap((k, i) => around([stairAlley.at(0, k), stairAlley.at(stairAlley.len, k)], stairAlley.at(stairAlley.len / 2), 6, i ? [5.5, 4.5] : [5, 5.5], i ? [10.5, 9] : [9.5, 11])),
    // the well square's sides; the lane's south (rising from the rope walk's houses) and north between the stairs
    // (pass 270) each side its own height and depth: a low west side, the tall dyer's house in the corner, the north
    // side's two angled steps of different heights
    ...around([[50, 74], [44.5, 72.9]], [40, 84], 8, [5.5], [10]),
    ...around([[44.5, 72.9], [30, 77.7], [28, 85.4]], [40, 84], 8, [5.5, 6.5], [7.5, 8.5]),
    ...around([[28, 85.4], [31, 91.4], [36, 92]], [40, 84], 9, [6, 5], [10.5, 9]),
    ...around([[36, 92], [40, 95.4], [46, 93.4]], [40, 84], 9, [6.5], [12.5]),
    ...around([[46, 93.4], [47, 86.8], [51, 86], [53, 82]], [42, 84], 8, [7, 4.5, 5], [14, 14, 11]),
    ...around([[49, 76], [60, 73], [72, 74], [86, 72]], [70, 78], 16, [6, 7, 5.5], [13, 14.5, 12.5]),
    ...around([[63.5, 81.5], [74, 82], [78.5, 81.8]], [70, 78], 7, [5, 5.5], [8.5, 9]),
    // (pass 270) the two church stairs' outer sides
    ...around([[58, 81.5], [58, 88]], [60.5, 84], 6, [6.5], [10.5]), ...around([[84, 81], [84, 90.6]], [81.5, 85], 6, [5, 5.5], [11, 10]),
    // the church square's west and east sides; the street's two sides; the loot yard round
    ...around([[71.5, 95.8], [66, 96.5], [63, 103], [68, 112], [80, 117]], [82, 103], 9, [6, 7, 5], [9, 10.5, 8.5]),
    ...around([[88, 92], [98, 96], [101, 105]], [88, 103], 7, [5.5, 6], [8.5, 9.5], { burning: true }),
    ...around([[97, 94], [108, 90], [120, 87]], [110, 95], 16, [6, 5.5, 6.5], [9, 10, 8.5]),
    // the cliff road's town side, tall houses stepping down the hill towards the basin
    ...around([roadA.at(2, -4), roadA.at(22, -4)], roadA.at(12, 0), 11, [6.5, 5.5, 7], [12, 14, 11]),
    ...around([[123, 96], [110, 99], [100, 104]], [110, 95], 11, [6.5, 6], [10, 9]),
    ...around([[120, 84], [130, 77]], [135, 90], 8, [6], [9], { burning: true }),
    ...around([[150, 83], [149, 96], [139, 102], [125, 101]], [135, 90], 9, [6, 7, 5.5], [9.5, 8.5, 10.5]),
  ], solid, [church, bellTower, ...roadTowers, ...lookouts])];

  // ---- Props: each a thing someone was doing ----
  const props = [
    { kind: 'crates', x: 27.6, z: -46.6, yaw: 0.3 },   // your landing's own: the fishers' crates (pass 283: off the line to the quay)
    // the fish quay: the crane's net of cargo on the jut, a cart, crates, the catch's rack
    { kind: 'crates', x: 57.6, z: -26.4, yaw: 0.2 }, { kind: 'cart', x: 47.6, z: -31, yaw: 1.3 }, { kind: 'crates', x: 53.4, z: -14, yaw: -0.4 },
    { kind: 'rack', x: 43.6, z: -27.4, yaw: 1.45 }, { kind: 'heap', x: 50.4, z: -3.6, yaw: 0.2 },
    // (pass 270) the crane on the jut that swung the cargo ashore, its jib out over the water; nets drying, barrels
    { kind: 'crane', x: 58.6, z: -23.6, yaw: E }, { kind: 'nets', x: 45.7, z: -14.6, yaw: 1.4 },   // (pass 283) the rack and nets against the houses: down the quay's middle its way on shows { kind: 'barrels', x: 44.8, z: -26, yaw: 0.4 },
    // the market: four stalls round it, never in a row, a well off-centre, crates by the water, a palm
    { kind: 'awningStall', x: 63.4, z: 8.6, yaw: 2.2, color: 0 }, { kind: 'awningStall', x: 74, z: 20.6, yaw: Math.PI + 0.25, color: 1 },
    { kind: 'awningStall', x: 85.6, z: 4.4, yaw: -0.15, color: 2 },
    // (pass 270, judges: "fights on bare floor") the fishwives' nets by the water, barrels off the boats, the haul they
    // were carrying off heaped by the cart
    { kind: 'nets', x: 78, z: -0.4, yaw: 0.1 }, { kind: 'nets', x: 92.6, z: 3.6, yaw: -0.75 }, { kind: 'barrels', x: 60.8, z: 2.4, yaw: 0.3 },
    { kind: 'barrels', x: 87.6, z: 21.2, yaw: 0.4 }, { kind: 'loot', x: 79.4, z: 15, yaw: 0.6 }, { kind: 'awningStall', x: 61, z: 11.4, yaw: 2.35, color: 3 },
    { kind: 'brokenStall', x: 89.8, z: 16, yaw: 0.9 }, { kind: 'well', x: 76.4, z: 9.6 }, { kind: 'crates', x: 70, z: 0.6, yaw: 0.4 }, { kind: 'palm', x: 66.4, z: 16.2 },
    // (pass 264, judges: "the middle bare") an island of dropped goods mid-floor, a cart abandoned across it
    { kind: 'crates', x: 70.4, z: 12.4, yaw: 0.7 }, { kind: 'heap', x: 72.6, z: 14.2, yaw: -0.3 }, { kind: 'cart', x: 82, z: 11.4, yaw: 0.7 },
    // the rope walk: the chandler's carts and coils
    { kind: 'cart', x: 47, z: 40.4, yaw: 0.1 }, { kind: 'rack', x: 72, z: 40.8, yaw: -0.1 }, { kind: 'crates', x: 84, z: 38.4, yaw: 0.3 },
    // the cooper's yard: barrels and staves
    { kind: 'crates', x: 22.6, z: 52.4, yaw: 0.4 }, { kind: 'heap', x: 26.4, z: 58.4, yaw: 0.6 },
    // the well square: its well toward the west corner by a smashed stall, the laundry's crates and baskets heaped east
    // (pass 264, judges: "the well dead centre, mirrored")
    { kind: 'well', x: 35.6, z: 89.4, yaw: 0.4 }, { kind: 'brokenStall', x: 33.4, z: 80.6, yaw: 1.1 }, { kind: 'crates', x: 48.6, z: 83.4, yaw: 0.9 },
    { kind: 'heap', x: 39, z: 92.2, yaw: -0.32 },
    // (pass 270) the dyer's stall in the north-east corner, cut loose; barrels against the west side
    { kind: 'awningStall', x: 43.6, z: 90.2, yaw: -2.33, color: 3 }, { kind: 'barrels', x: 30.4, z: 84.4, yaw: 1.3 },
    // the lane: crates against a wall, a barricade the townsfolk failed to hold
    { kind: 'crates', x: 70, z: 76.6, yaw: 0.2 }, { kind: 'heap', x: 84.4, z: 76.4, yaw: 1.4 },
    // the church square: the cart taking the church's plate by its door, the well robbed, a stall, a gibbet, palms
    { kind: 'cart', x: 86, z: 110.2, yaw: -0.2 }, { kind: 'well', x: 73, z: 104 }, { kind: 'awningStall', x: 92.6, z: 99, yaw: -1.9, color: 2 },   // (pass 283) a low stall: a tall one hid the street out
    { kind: 'gibbet', x: 69, z: 108.6, yaw: 0.5 }, { kind: 'palm', x: 95.8, z: 106.8 }, { kind: 'palm', x: 67.2, z: 99.2 },
    // (pass 264, judges) mid-square, the stall they smashed for the church's candlesticks and the plate they dropped
    { kind: 'brokenStall', x: 82.4, z: 102.4, yaw: 0.5 }, { kind: 'heap', x: 79.4, z: 105.4, yaw: 1.1 },
    // the street: a dropped chest
    { kind: 'crates', x: 114, z: 92.4, yaw: 0.3 },
    // the loot yard: carts loaded with silver, chests, nets
    { kind: 'cart', x: 131, z: 82, yaw: -0.4 }, { kind: 'cart', x: 141.4, z: 94, yaw: 0.6 }, { kind: 'crates', x: 145.6, z: 85.4, yaw: 0.2 },
    { kind: 'crates', x: 127, z: 96.6, yaw: -0.3 }, { kind: 'rack', x: 147.4, z: 88.8, yaw: 1.5 },   // (pass 283) against the yard's east side: at its way in it hid the cliff road
    { kind: 'crates', x: 134.8, z: 90.4, yaw: 0.8 }, { kind: 'heap', x: 137.8, z: 87.2, yaw: -0.4 },   // the silver sorted mid-yard (pass 264)
    // (pass 270, judges: "bare floor") the town's plate and silver heaped for the carts, barrels of its wine
    { kind: 'loot', x: 136.4, z: 94, yaw: 0.3 }, { kind: 'loot', x: 128.4, z: 86.4, yaw: -0.5 }, { kind: 'barrels', x: 146.4, z: 92.2, yaw: 0.2 },
    { kind: 'crates', x: 139.4, z: 79.6, yaw: 0.5 },
    // (pass 252) the cutting's lips: the cargo his rearguard crouches behind, at the road side of each outcrop
    { kind: 'crates', x: 145.2, z: 56.8, y: CUT_E_Y, yaw: 1.2 }, { kind: 'heap', x: 145.4, z: 53.4, y: CUT_E_Y, yaw: 1.2 },
    { kind: 'crates', x: 132.4, z: 45.4, y: CUT_W_Y, yaw: 1.2 },
    // (pass 270, judges: "a corridor of blank walls") rock fallen at the outcrops' feet, cargo dropped on the way down
    ...[['boulders', 9.5, -2.9], ['boulders', 7.6, 3.1], ['barrels', 2.8, 3.1], ['crates', 3, -3.1]].map(([kind, d, k]) => ({ kind, x: roadB.at(d, k)[0], z: roadB.at(d, k)[1], yaw: r3(yawOf(roadB.a)) })),
    { kind: 'boulders', x: 127, z: 48.2, y: CUT_W_Y, yaw: 0.7 }, { kind: 'boulders', x: 132.6, z: 48, y: CUT_W_Y, yaw: -0.4 },   // (pass 252's "flat outcrops", pass 270) broken rock on its top
    // the wharf's cargo, to circle and break his line, the middle kept open (pass 264, 270): the crane at the quay's corner
    // swinging out over the water, cargo landed round its edges, the pier's own barrels and nets
    ...[['crane', 213.6, 43.6, Math.PI], ['crates', 218.4, 42.6, 0.2], ['barrels', 227, 42.4, 0.5], ['crates', 243.4, 58, 0.2], ['nets', 244.2, 47, E],
      ['barrels', 212.4, 48.4, 0.3], ['cart', 237, 61.6, E + 0.1], ['crates', 237.2, 26, 0.3], ['barrels', 242.6, 32.4, 1.2], ['loot', 231, 62, 0.2],
      // (pass 270, judges: "props pushed to the corners") cargo landed out on the planks, lanes kept round him
      ['crates', 227.4, 58.6, 0.4], ['barrels', 240.4, 44.2, -0.3], ['nets', 229, 44, 0.15]]
      .map(([kind, x, z, yaw]) => ({ kind, x: WF(x, z)[0], z: WF(x, z)[1], yaw: WFy(yaw) })),
  ];

  // ---- The land: the island's low ground, the hill in three steps, the east arm's stair and landing, the outcrops ----
  const SEA = -1.6;
  const landRock = (p, top, grow = 1.5) => ({ rect: [p.rect[0] - grow, p.rect[1] + grow, p.rect[2] - grow, p.rect[3] + grow], turn: p.turn, top, kind: 'rock' });
  const ISLAND = [[-12, 0], [10, -40], [16, -46], [24, -52], [31, -57], [41, -56], [49, -50],
    ...QUAY.slice(2, 10), [66, -1], [78, -3], [90, -1], [97, 6], [96.6, 18.6], [104, 21], [116, 26], [128, 27], [137, 23], [139.4, 14.4],
    [146.4, 13.4], [150, 20], [158, 26], [166, 44], [172, 76], [166, 112], [130, 130], [40, 132], [0, 126], [-12, 80]];
  const HILL4 = [[14, 46], [22, 40], [33, 39], [36, 36], [54, 37], [70, 35], [86, 34], [100, 31], [114, 33], [126, 40], [128, 70], [118, 84], [100, 128], [10, 128], [8, 70]];
  const HILL8 = [[8, 84], [22, 80], [30, 77.7], [44.5, 72.9], [50, 74], [60, 73], [72, 74], [86, 72], [92, 76], [96, 128], [8, 128]];
  const HILL12 = [[54, 108], [63, 103], [66, 96.5], [71.5, 95.8], [71.5, 88.6], [78.5, 90.6], [84.5, 90.6], [88, 86], [100, 85], [118, 80], [130, 74.5],
    [134, 60], [135, 42.5], [138.4, 39.4], [147.6, 39.4], [156, 44], [164, 70], [160, 112], [120, 128], [54, 128]];
  const harbour = {
    sea: { y: SEA, shallow: 0x52c8dc, mid: 0x2a92d4, deep: 0x1a5cae, foam: 0xffffff, mark: 0xd8f2ff, marks: 0.35, centre: [90, 0], size: 900, fade: [130, 380] },
    land: [
      { outline: ISLAND, top: -0.03, kind: 'wall' },   // the sea wall the lower town stands on, along the quay and the market
      { outline: HILL4, top: 3.9, kind: 'rock' }, { outline: HILL8, top: 7.9, kind: 'rock' }, { outline: HILL12, top: 11.9, kind: 'rock' },
      // stepping down beside the harbour stair, each top under the steps at its low end; the last with the landing
      landRock(piece(stair.at(4, 0), stair.a, 6, 6), 7.4, 1.6), landRock(piece(stair.at(10, 0), stair.a, 6, 6), 4.9, 1.6),
      // (pass 270) and on under the stone quay at its foot (the sea's shader sees 12 shores at most: one piece for both)
      { outline: hull([...landing, ...turnedCorners(landRock(piece(stair.at(16, 0), stair.a, 6, 6), 0).rect, stair.a), ...WFpoly(QUAY_W)]), top: 2.9, kind: 'rock' },
      { outline: CUT_E, top: CUT_E_Y - 0.25, kind: 'rock' }, { outline: CUT_W, top: CUT_W_Y - 0.25, kind: 'rock' },   // the cutting's outcrops
    ],
    decks: [
      { room: 'wharf', piles: true, bollards: [[223, 40.6], [245.4, 40.6], [245.4, 52], [245.4, 64.4], [230, 64.4]].map(([x, z]) => WF(x, z)) },
      { room: 'wharf-pier', piles: true, bollards: [[235, 21.5], [245, 21.5], [245, 31], [235, 31]].map(([x, z]) => WF(x, z)) },
      { room: 'gangway', piles: false },
    ],
    ships: [
      // Your ship moored along the wharf, her bow to the open sea.
      { id: 'brig', room: 'deck', at: WF(223, 69), yaw: WFy(Math.PI / 2), len: 30, beam: 8, deck: 3, mast: 19, hull: 0x7a4426, wale: 0x2a5aa8, trim: 0xf2c45a, castle: 0x9a5430,
        sail: 0xf4ecd8, stripe: 0xd0402a, flag: 0xd0402a, window: 0xf2c45a, spar: 0x6a4428, rope: 0x3a2a1c },
      // The Captain's, burning in the bay's mouth, in sight from all round the town: why he fights you for yours.
      { id: 'captains', at: WF(262, 42), yaw: WFy(0.08), len: 34, beam: 9, deck: 1.4, mast: 21, list: 0.12, burning: true,
        hull: 0x3a2418, wale: 0x7a2a1a, trim: 0x3a2418, castle: 0x3a2418, sail: 0x2a2420, flag: 0x2a2420, window: 0xff8a3c, spar: 0x2a1e16, rope: 0x2a1e16 },
    ],
    boats: [[36, -59, 0.5], [70, -12, -0.3], [104, 10, 1.1], [20, -60, 2.2], [...WF(228, 31), WFy(0.2)]],   // (pass 270) one in the quay's notch   // your rowboat at the slip; the town's, tied up and adrift
    islands: [[-80, -280, 90, 26, 40, 0.35], [130, -300, 60, 18, 30, 0.5], [360, -140, 80, 24, 36, 0.42], [390, 100, 70, 20, 30, 0.5], [190, -230, 40, 12, 20, 0.55]],
    clouds: [[-60, 80, -270, 150, 0], [130, 92, -290, 170, 1], [350, 72, -60, 130, 2], [360, 86, 170, 150, 3], [40, 98, -220, 120, 4], [300, 90, 40, 120, 5]],
    colors: { wall: 0x9c907a, weed: 0x3e6a4a, coping: 0xb0a48c, rock: 0xc29a6a, rock2: 0xb08458, rock3: 0xd4ae7a, grass: 0x6aa86a,
      plank: 0x9a6a40, plank2: 0x8a5c36, plank3: 0xa8764a, dark: 0x3a2416, pile: 0x5a3a24, beam: 0x6a4428, bollard: 0x3a3430, post: 0x6a4428, rope: 0xc8a870,
      port: 0x2a1c14, boat: 0x7a5434, boatSeat: 0xa8764a, wheel: 0x8a5430, island: 0x3e7a52, islandTop: 0x6aa86a,
      charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
  };

  const N = 0, S = Math.PI;   // facings: north (+z), south (-z)
  const foe = (enemy, x, y, z, yaw) => ({ enemy, spawn: { x, ...(y ? { y } : {}), z, yaw } });
  const at = (enemy, x, y, z, thing) => foe(enemy, x, y, z, r3(face(x, z, thing)));   // facing the thing it is at
  // At a prop: d m from it toward `from` (the side it was worked from), facing it.
  const by = (enemy, y, thing, from, d = 3) => { const l = Math.hypot(from[0] - thing[0], from[1] - thing[1]), x = r3(thing[0] + (from[0] - thing[0]) / l * d), z = r3(thing[1] + (from[1] - thing[1]) / l * d); return at(enemy, x, y, z, thing); };
  const T = 'torchboy', B = 'pillagerBrute', RAT = 'roofRat';
  // (pass 274) Across the alley where it opens on the cooper's yard: from all of it the player sees into the yard.
  const AMBUSH_CUE = [[34.8, 54.2], [41.5, 53.6], [40, 56.4], [33, 56.4]];
  // Brann's entrance (pass 252), in the wharf's own layout (WF turns it into place): he waits on his burning ship's deck,
  // by her rail (BRANN_SHIP); as you reach the stair's foot he leaps the water onto the wharf (BRANN), facing you.
  const BRANN_SHIP = [259.5, 1.6, 44], BRANN = [235, 3, 50], BRANN_YAW = Math.atan2(219 - 235, 60 - 50);
  const turned = ({ from, to, look, lookTo, move, ...o }) => ({ ...o, from: WF3(from), to: WF3(to), look: WF3(look), ...(lookTo ? { lookTo: WF3(lookTo) } : {}),
    ...(move ? { move: { ...move, from: WF3(move.from), to: WF3(move.to), yaw: WFy(move.yaw) } } : {}) });
  const across = (p, a, w, o = {}) => ({ x: p[0], z: p[1], along: r3(a + E), width: w, ...o });   // a way's mouth, square across it at angle a
  return {
    id: 'corvel', layout: 'rooms', alert: true, cull: true, wakeZones: true,
    turns: { at: 1, fighters: 3 },   // (pass 273, Aleix's note 7) the first islands: one attack turn at a time, three foes in the fight at most (CONFIG.turns)
    name: 'Corvel, burning',
    description: 'The Pillager Captain\'s crew is sacking the harbour town. Fight round the bay and up through the streets to him.',
    help: 'Two places save: past the alley, and at the top of the harbour stair. Kick the barrels; watch the fires.',
    wallHeight: 6, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, townLook, rooms, ramps, blocks, houses, props, harbour,
    start: { x: 43.5, z: -47, yaw: r3(face(43.5, -47, [52.2, -7])) },   // (pass 283) where the quay's whole length, and its way on, is in view
    bonfires: [],
    // Each foe at what it is looting or burning, facing it (pass 234): the player walks in on them at it. Each arena's
    // camera fitted to it (`view`, pass 264): pulled back over the market, the church square and his wharf, in close in the
    // alley and the cutting. Only the alley
    // and the cutting carry a checkpoint (pass 264): a death elsewhere sends you back to the last one, the zones won since
    // standing open with their fighters back at their posts.
    // (pass 283, Aleix's note 13: "why is everything locked behind a gate ... the enemies are the roadblocks") No zone has a
    // gate: each one's `way` is the street out of it, lit by a pair of fire bowls (docs/story/way-finding.md).
    // Each zone's `might` (pass 272, Aleix: "one smooth climb" to the Captain) shapes the climb, its group's damage a share of
    // CONFIG.storyRun.foes: `CLIMB=1 LEVEL=gull-rock,corvel node tools/story-curve.cjs 16` has a new player lose 16% of a bar
    // at the quay rising to about 35% by the cutting, and 53% to him.
    gated: [
      { id: 'cv-quay', might: { damage: 0.45 }, trigger: QUAY, way: { x: 53, z: -6, along: 'x', width: 11 },
        why: 'Torchboys loot the fish quay: the crane\'s cargo, a cart, a crate',
        enemies: [by(T, 0, [57.6, -26.4], [53, -27]), by(T, 0, [47.6, -31], [50, -28], 3.8), by(T, 0, [53.4, -14], [51, -16])] },
      { id: 'cv-market', might: { damage: 0.75 }, view: { distance: 1.2 }, trigger: MARKET, way: { x: 79, z: 27.4, along: 'x', width: 5.6 },
        why: 'one Torchboy at each stall; the east end they torch burns down',
        enemies: [by(T, 0, [63.4, 8.6], [66, 6], 3.6), by(T, 0, [74, 20.6], [74, 17]), by(T, 0, [85.6, 4.4], [84, 8]), by(T, 0, [89.8, 16], [86, 14])] },
      { id: 'cv-rope', might: { damage: 1.1 }, trigger: ROPE, way: { x: 35.5, z: 44.1, along: 0.45, width: 6.4 },   // (pass 283) at the alley's mouth, seen down the rope walk
        why: 'Torchboys strip the rope-chandler\'s cart and rack; a Rat dropped off the balcony',
        enemies: [by(T, 4, [47, 40.4], [47, 37]), by(T, 4, [72, 40.8], [72, 37]), at(RAT, 61.4, 4, 39.6, [60, 46])] },
      { id: 'cv-ambush', might: { damage: 0.7 }, view: { distance: 0.85 }, trigger: ALLEY, way: across(stairAlley.at(1.6), stairAlley.a, 5.6),
        checkpoint: { x: stairAlley.at(3)[0], z: stairAlley.at(3)[1], yaw: r3(yawOf(stairAlley.a)) },
        why: 'two Torchboys bar the alley; the Brute bursts from the cooper\'s yard behind',
        // (pass 274, Aleix's note 9) the Brute is `hidden`: he waits in his yard until he and the player see each other
        // through its gap, so the zone waking never sends him through a wall
        enemies: [foe(T, 36, 4, 53, S), foe(T, 37, 4, 57.2, S - 0.3), { ...at(B, 24, 4, 55.4, [36, 53]), hidden: true }] },
      { id: 'cv-well', might: { damage: 0.6 }, trigger: WELL, way: { x: 51.5, z: 78, along: 1.21, width: 7.6 },   // (pass 283) at the lane's mouth, not round its corner
        why: 'at the well\'s bucket, a smashed stall, the washing; a Rat on the steps',
        enemies: [by(T, 8, [35.6, 89.4], [38, 86.4]), by(T, 8, [33.4, 80.6], [36, 79]), by(T, 8, [48.6, 83.4], [45.6, 82.4]), at(RAT, 47.4, 8, 79, [40.5, 74])] },
      // (pass 250's idea, on its own ground) The square over the town: the church's plate going onto a cart, its well
      // robbed, a stall smashed; the Brute in the open between the two stair heads, facing down them.
      { id: 'cv-church', might: { damage: 0.45 }, view: { distance: 1.2 }, trigger: CHURCH, way: { x: 99.5, z: 100.5, along: 1.25, width: 8.4 },   // (pass 283) at the street's mouth
        why: 'the church robbed: its plate on a cart, its well, a stall; the Brute holds the stair heads',
        enemies: [by(T, 12, [86, 110.2], [84, 106]), by(T, 12, [73, 104], [76, 101]), by(T, 12, [92.6, 99], [89, 99.5]), { ...foe(B, 77.4, 12, 95.6, S - 0.5), hidden: true }] },   // (pass 274) never woken through a wall
      { id: 'cv-loot', might: { damage: 1.05 }, view: { distance: 1.1 }, trigger: LOOT, way: across(roadA.at(1.5), roadA.a, 8.4),   // (pass 283) at the cliff road's head
        why: 'his crew loading the town\'s silver on carts for his ship',
        enemies: [by(T, 12, [131, 82], [133, 85]), by(T, 12, [141.4, 94], [138, 91], 3.8), by(T, 12, [145.6, 85.4], [142, 86])] },
      // (pass 252) The ambush on the way down: his rearguard crouched behind the cargo at the lips of both outcrops springs
      // down round you as you come into the bend, each onto its own spot of the road (`drop`), from both sides at once; the
      // Rat stays up top and slings. Its way on is the stair head. Its floor is the road's (the fighters start above).
      { id: 'cv-cutting', might: { damage: 1.1 }, view: { distance: 0.9 }, trigger: cutting, floor: 12, way: across(roadB.at(15.6), roadB.a, 8.4),
        checkpoint: { x: roadB.at(12)[0], z: roadB.at(12)[1], yaw: r3(yawOf(roadB.a)) },
        why: 'his rearguard crouched behind cargo on both rocks over the bend',
        enemies: [{ ...at(T, 147.6, CUT_E_Y, 57.2, roadB.at(1)), behavior: 'ambush', drop: roadB.at(1, 1.5) }, { ...at(T, 147.8, CUT_E_Y, 53.4, roadB.at(4)), behavior: 'ambush', drop: roadB.at(4.5, 2) },
          { ...at(T, 129.8, CUT_W_Y, 46.6, roadB.at(6)), behavior: 'ambush', drop: roadB.at(6, -1.8) }] },
      { id: 'cv-captain', might: { damage: 0.7, pace: 1.6, health: 1.2, rest: 0.55, chain: 0.85, fires: false }, view: { distance: 1.25 }, trigger: hull([...WFpoly(QUAY_W), ...WFpoly(WHARF), ...WFpoly(PIER)]), way: { x: WF(222, 65.5)[0], z: WF(222, 65.5)[1], along: WA, width: 4 },
        why: 'his ship burns, so he stands between you and yours',
        // His Story might (pass 272, Aleix: "4-5 hits", "too much health", "attacks WAAAAY too frequently", "remove the fire";
        // his def is Boss Rush's too, so these are Story's alone): 0.7 of his blows' damage (about a fifth of a full bar each, 4
        // leave you one from death; CONFIG.storyRun.blowCap holds the cleave to a third), 1.2 of his health (was 1.3), idle
        // gaps 1.5x as long as before (pace 1.6 x rest 0.55, was 1.35 x 1), strings no readier (chain 0.85), no fire on the
        // floor; pace 1.6 also quickens his recoveries and steps (his wind-ups 4% shorter than at 1.35). A new player beats him in 1.0 tries (16/16, was 2.0), losing 53% of a bar (tools/story-curve.cjs CLIMB=1).
        enemies: [foe('pillagerCaptain', WF(BRANN[0], BRANN[2])[0], 3, WF(BRANN[0], BRANN[2])[1], WFy(BRANN_YAW))] },
    ],
    // Optional: a lookout is no zone's member. They wake with their zone's fight.
    dispersed: [
      { behavior: 'sentry', enemy: RAT, x: 96.6, y: 5, z: 23.6, yaw: r3(face(96.6, 23.6, [80, 10])), zone: 'cv-market' },   // the harbourmaster's roof
      { behavior: 'sentry', enemy: RAT, x: 60, y: 8, z: 46.2, yaw: S, zone: 'cv-rope' },                                    // the balcony over the rope walk
      { behavior: 'sentry', enemy: RAT, x: 128.6, y: CUT_W_Y, z: 43.6, yaw: r3(face(128.6, 43.6, roadB.at(8))), zone: 'cv-cutting', notice: 10 },   // the cutting's west outcrop:
      // it sees only into the cutting (notice 10), so it never wakes the rearguard from the road above
    ],
    // The arena kit (js/arena-kit.js), each at its floor's height.
    kickables: [
      { id: 'quay-1', at: [46, -37] }, { id: 'quay-2', at: [51, -38.4] }, { id: 'quay-3', at: [49.2, -33.2] },
      { id: 'well-1', at: [34, 86], y: 8 }, { id: 'well-2', at: [45, 80], y: 8 }, { id: 'well-3', at: [40.5, 88.5], y: 8 },
      { id: 'church-1', at: [70, 106.6], y: 12 }, { id: 'church-2', at: [82, 98], y: 12 }, { id: 'church-3', at: [94, 103.6], y: 12 },
      ...[[216, 47.5], [240, 28], [243, 61], [213, 52]].map(([x, z], i) => ({ id: `pitch-${i + 1}`, at: WF(x, z), y: 3 })),
    ],
    ropes: [{ id: 'washing-line', from: [32, 79], to: [45.6, 90.8], y: 8, height: 5.5 }],
    shifts: [
      { id: 'market-falls', at: { zone: 'cv-market', time: 12 }, warn: 3,
        hazards: [{ id: 'market-east', rect: [86, 98, -2, 26], dps: 14 }] },
      { id: 'tower-falls', at: { zone: 'cv-church', time: 20 }, warn: 3,
        hazards: [{ id: 'tower-front', rect: [88, 99, 100, 112], y: 12, dps: 14 }] },
      // A burning spar off his ship falls across the wharf's middle.
      { id: 'wharf-burns', at: { health: 0.5 }, warn: 2.5,
        hazards: [{ id: 'wharf-middle', rect: WFr([222, 234, 47, 57]), y: 3, dps: 16 }] },
    ],
    story: {
      boss: 'pillagerCaptain',
      twoCheckpoints: true,   // (pass 264) past the alley, and at the harbour stair's head right before Brann (js/validate.js)
      par: { time: 600, damage: 260 },
      // The islands in reach (STORY.md "The order", tier 2), on the chart at your helm.
      doors: [
        { id: 'cv-to-mosshorn', to: 'story-hunger', island: 'Mosshorn', at: [0.46, 0.22] },
        { id: 'cv-to-hookrock', to: 'story-giant', island: 'Hook Rock', at: [0.76, 0.5] },
        { id: 'cv-to-hushfall', to: 'story-bell', island: 'Hushfall', at: [0.5, 0.8] },
      ],
      chart: { here: { name: 'Corvel', at: [0.16, 0.52] }, dark: [[0.93, 0.16], [0.95, 0.84], [0.7, 0.06], [0.24, 0.9]] },
      helm: { ship: 'brig', at: WF(214.2, 69), trigger: WFpoly([212.4, 216, 67.4, 70.6]) },
      // Set sail: she pulls away from the wharf and out to the open sea.
      sail: { id: 'cv-sail', ship: 'brig', distance: 110, shots: [
        // From the wharf, the player at the helm kept near the frame's middle as she gathers way (pass 234).
        { time: 2.8, from: [206, 9, 52], to: [208, 8.6, 53], look: [218, 5, 69], lookTo: [226, 5, 69] },
        { time: 3.4, from: [190, 17, 62], to: [191, 17.6, 63], look: [246, 5, 70], lookTo: [290, 5, 71] },
        // (pass 252) Out at sea ahead of her, looking back: she runs out under full sail, Corvel burning behind.
        { time: 2.8, from: [352, 6.5, 50], to: [354, 7.4, 53], look: [298, 7, 69], lookTo: [326, 8, 69] },
      ].map(({ from, to, look, lookTo, ...o }) => ({ ...o, from: WF3(from), to: WF3(to), look: WF3(look), ...(lookTo ? { lookTo: WF3(lookTo) } : {}) })) },
      cutscenes: [
        // 01: he sees you. His ship burning in the bay's mouth; then across the bay to the slip where you land.
        // (pass 252) He is on his own burning ship, at her rail: he leaps for the wharf only when you get there.
        // (pass 283, Aleix's note 13) Every scene leaves you facing what comes next, its `goal` glowing (js/story-goal.js):
        // here the Torchboys looting the quay.
        { id: 'cv-opening', at: 'start', cast: 'cv-captain', then: { goal: [50, 1.2, -30] }, shots: [
          ...[{ time: 2.6, from: [292, 9, 12], to: [288, 8, 18], look: [262, 4, 42], lookTo: [258, 4, 44] },
            { time: 3.2, from: [251, 4.4, 47.5], to: [252.2, 4, 47], look: [259.5, 4.2, 44], lookTo: [259.5, 4.5, 44], line: 'Everything that shines is mine!',
              move: { from: BRANN_SHIP, to: BRANN_SHIP, yaw: -E } }].map(turned),
          { time: 2.6, from: [27, 4.4, -54], to: [30, 3.6, -51], look: [48, 2, -30], lookTo: [52, 2, -24] },
        ] },
        // 04: the ambush. The alley bends; the cooper's yard behind it is the Brute's. (pass 274, Aleix: "blocked by walls, and
        // activates through walls") It plays where the alley opens on the yard, from a camera in the alley looking through
        // the gap at him, so he is seen in the open; he comes only from there (his `hidden`), and you are left facing the gap.
        { id: 'cv-ambush', trigger: AMBUSH_CUE, then: { at: [36, 57.4], yaw: r3(Math.atan2(24 - 36, 55.4 - 57.4)), goal: [24, 5.4, 55.4] }, shots: [
          { time: 3, from: [38.6, 7.4, 55.4], to: [37.8, 7, 55.7], look: [24, 5.4, 55.4], lookTo: [25, 5.6, 55.4], line: 'Brute! Leave some for us!' },
        ] },
        // 06b: the cutting (pass 252). Round the bend the road runs between two outcrops; something moves on top of them.
        { id: 'cv-cutting', trigger: cuttingCue, then: { goal: [roadB.at(6)[0], 13.2, roadB.at(6)[1]] }, shots: [
          { time: 2.4, from: [...roadA.at(17.5, 1), 14.4], to: [...roadA.at(19, 0.6), 14.2], look: [...roadB.at(6, 0), 14.8], lookTo: [...roadB.at(7, 0), 15.2],
            line: 'Up, lads! Nobody bothers the Captain!' },
        ].map(({ from, to, look, lookTo, ...o }) => ({ ...o, from: [from[0], from[2], from[1]], to: [to[0], to[2], to[1]], look: [look[0], look[2], look[1]], lookTo: [lookTo[0], lookTo[2], lookTo[1]] })) },
        // 07: his entrance (pass 252). From the wharf: him at his burning ship's rail, looking your way; he leaps the water
        // in one bound and lands on the planks in a crouch; he stands up, the bill toward your ship. Each camera out over the
        // open planking or the water. It ends with you off the stair's foot, facing him.
        { id: 'cv-captain', trigger: landing, cast: 'cv-captain', then: { at: WF(224, 57), yaw: WFy(Math.atan2(BRANN[0] - 224, BRANN[2] - 57)), goal: WF3([BRANN[0], 4.6, BRANN[2]]) }, shots: [
          { time: 2.2, from: [240, 6.8, 46.5], to: [242, 6.4, 46], look: [259.5, 3.6, 44], lookTo: [259.5, 3.9, 44], line: 'Ha! A ship that floats!',
            move: { from: BRANN_SHIP, to: BRANN_SHIP, yaw: -E } },
          { time: 1.5, from: [238, 7, 33.5], to: [237, 6.6, 35], look: [252, 9.5, 45.5], lookTo: [238, 6, 49.5],
            move: { from: BRANN_SHIP, to: BRANN, arc: 6.5, yaw: Math.atan2(BRANN[0] - BRANN_SHIP[0], BRANN[2] - BRANN_SHIP[2]), pose: 'leap' } },
          { time: 0.7, from: [229.6, 3.9, 53.2], to: [229.8, 4, 53], look: [235, 4.4, 50], lookTo: [235, 4.8, 50],
            move: { from: BRANN, to: BRANN, yaw: BRANN_YAW, pose: 'crouch' } },
          { time: 2.4, from: [229.8, 4, 53], to: [230.6, 4.4, 52.5], look: [235, 4.8, 50], lookTo: [235, 5.4, 50], line: 'Nice ship. I\'ll take her!',
            move: { from: BRANN, to: BRANN, yaw: BRANN_YAW } },
        ].map(turned) },
        // 09: the one who was watching. At the foot of the harbour stair when he falls; Corvel's star is hers now.
        // (pass 283, Aleix's note 13: "after defeating a boss, the ship animation should pop up") Then your ship, the
        // camera turning from her up to her helm, lit; it glides down behind you by the gangway's foot, facing her helm.
        { id: 'cv-gemini', at: 'end', figures: [{ enemy: 'vesper', at: WF3([212, 3, 62]), yaw: WFy(E) }],
          then: { at: WF(222, 58), goal: WF3([214.2, 5.8, 69]) }, shots: [
          { time: 2.4, from: [222, 5, 57], to: [219.5, 4.8, 58.5], look: [212, 5, 62], lookTo: [212, 5.2, 62], line: 'One down. Twelve to go, and then me.' },
          { time: 2.4, from: [215.5, 4.6, 60.4], to: [214.8, 4.7, 60.9], look: [212, 5.4, 62], line: 'I\'ll keep this one warm.' },
          { time: 3, from: [229, 7.4, 55.5], to: [226.5, 7, 56.5], look: [224, 5, 69], lookTo: [215, 4.6, 69] },
        ].map(({ from, to, look, lookTo, ...o }) => ({ ...o, from: WF3(from), to: WF3(to), look: WF3(look), ...(lookTo ? { lookTo: WF3(lookTo) } : {}) })) },
      ],
    },
  };
})();
// The islands on the chart, until the second tier's levels are built (PLAN S5): the greybox's one room with that island's
// boss in it, then a door back to Corvel. Nothing else here is the level it will be.
const CORVEL_DOORS = [['story-giant', 'giant', 'Hook Rock'], ['story-bell', 'bellWarden', 'Hushfall'], ['story-hunger', 'antlered', 'Mosshorn']]
  .map(([id, boss, place]) => ({
    ...STORY_GREYBOX_B, id, name: `${place} (stand-in)`,
    description: 'A stand-in room until this level is built. Its boss waits inside.',
    help: 'A stand-in room until this level is built.',
    gated: [{ ...STORY_GREYBOX_B.gated[0], id: id + '-boss', enemies: [{ enemy: boss, spawn: { x: 36, z: 0, yaw: -Math.PI / 2 } }] }],
    story: { boss, par: { time: 150, damage: 90 }, cutscenes: [],
      doors: [{ id: id + '-door', x: 57.4, z: 0, yaw: -Math.PI / 2, to: 'corvel', trigger: [55.6, 58, -1.4, 1.4] }] },
  }));
STORY_LEVELS.push(CORVEL, ...CORVEL_DOORS);
