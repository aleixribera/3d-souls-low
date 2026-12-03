'use strict';
// ============================================================================
// Corvel, burning: the Pillager Captain's level, the Story's first (PLAN S4; STORY.md; docs/story/storyboard.md)
// ============================================================================
// Built on the Burning Town's streets (js/levels/burning-town.js, LEVEL_3: Aleix liked its look) in look C, bright and
// bold (Aleix's pick, docs/story/looks.jpg: noon sky, limewash and ochre plaster, red and blue roofs). What happens in
// the streets is new: the Captain's own crew (js/data/corvel-crew.js), the arena kit's mechanics (js/arena-kit.js) in the
// rooms, his entrance, an ambush, his wharf, Gemini watching from the gate, the result, three doors. A Story run
// (js/story-run.js): every won zone is a checkpoint, no bonfires.
//   The street (y 0)        Torchboys down the street; barrels to kick into them.
//   The market (y 0)        a crowd of Torchboys; 12 s in, the east end of the market catches fire for good (a shift
//                           on the zone); a Roof Rat slings from the overlook above (optional).
//   The steep street (y 4)  Torchboys and a Roof Rat; two more Rats sling from the balcony (optional: up through the
//                           stair house; the bot never found the way, pass 217).
//   The alley (y 4)         the ambush: two Torchboys, and a Pillager Brute out of the yard behind them.
//   The fountain (y 8)      a crowd round the fountain; a washing line across the square to ride and drop from;
//                           barrels to kick.
//   The church square (y 12) the biggest fight, a Brute among them and a Rat on the church gallery; 20 s in, the burning
//                           bell tower's front comes down in fire.
//   The loot yard (y 12)    his crew loading the town's silver on carts for the harbour (his old square, pass 234).
//   The wharf (y 3)         down the cliff road and the harbour stair: the Captain, out in the open by the water
//                           (Aleix: "better suited for an open space, maybe a dock, a market"), his own ship burning off
//                           the wharf's end and yours moored at it: he wants her. Cargo to circle, pitch barrels in the
//                           corners; at half his health a burning spar falls across the middle. Once he has fallen, up
//                           the gangway to your ship's helm: the chart of the islands in reach, the second tier
//                           (STORY.md "The order"), each a stand-in greybox (below) until its level is built (PLAN S5);
//                           Set sail and she pulls out.
// Every foe stands where it is for a reason the sketch map shows (Aleix: "don't spam them randomly, be thoughtful"):
// at the thing it is looting or burning, facing it, so the player catches them at it; a zone's `why` says it in a line.
// The harbour (pass 229, PLAN S4: "like pirate town from blox fruits"; look: Bright and Bold, docs/style/board-1-boardc.jpg):
// the lower town is the waterfront, a quay along the sea with a pier into the bay; the Captain's ship burns at anchor off
// it; the town stands on its sea wall and the cliff under the upper town (js/sea-dress.js draws the sea, the land under
// the town, the decks, the ships, the far islands and the clouds). The castle on the horizon and the far towers are gone.
// Loaded after js/levels/story-greybox.js (it adds itself to STORY_LEVELS) and before js/data/levels.js.
const CORVEL = (() => {
  const { bonfires, gated, dispersed, next, lessons, completeHint, ...town } = LEVEL_3;
  const { landmark, silhouettes, ...townAir } = town.atmosphere;   // no castle on the horizon, no far towers: the sea
  // Look C (tools/story-looks.cjs, look 'c'): the sky, light and grade over the town's own (its landmark, silhouettes,
  // debris kept), and its plaster and roofs. Streets open to the sky take its stone; rooms indoors keep theirs.
  const atmosphere = { ...townAir,
    background: 0x8ec4f0, fog: 0xbfdcf4, fogDensity: 0.0022,   // (pass 229) thinner: the harbour is seen across the water
    moon: { color: 0xfff0d8, intensity: 3.4, position: [40, 62, 26] }, ambient: { color: 0xa8b4d0, intensity: 1.35 },
    hemi: { sky: 0x9ccaf8, ground: 0x6a4c30, intensity: 1.0 }, exposure: 1.1, rim: 0xfff0c0,
    grade: { shadowTint: [0.84, 0.9, 1.16], highlightTint: [1.05, 1.0, 0.92], saturation: 1.2 },
    sky: { ...town.atmosphere.sky, zenith: 0x2a74d8, sun: 0xfff2c8, sunDir: [0.6, 0.55, 0.2] }, embers: 0.6,
    surface: { moss: 0.1, grime: 0.45 }, banners: [0xc83a2a, 0x2a5ab0],
    // (pass 234) Smoke a light warm grey: the night town's near-black read as smudges from above under the noon sky.
    smoke: { color: 0x9c98a4, light: 0xffb27a, opacity: 0.5 } };
  const townLook = { ...town.townLook, plaster: [0xf4ecd8, 0xf2c45a, 0xec9478, 0xa6d49c, 0x7ab8e0],
    roof: [0xd0402a, 0x2a5aa8, 0xe07a2a, 0x2a9090], timber: [0x4a2a18, 0x2a2420, 0x5a3420] };
  // ---- The organic town (pass 241, PLAN S4 "A more organic world") ----
  // Aleix: "a bit more organic world, not that squary and in a row"; "squares are fine but never bare or symmetric".
  // The waterfront's sea edge is one bending quay (a shaped room over the streets' south ends); the loot yard is an
  // uneven yard, not a box; the way east no longer runs in a line from the church to the wharf: out of the yard the
  // cliff road bends south-east, then north-east, the harbour stair drops at its own angle onto a stone landing, and
  // the wharf (and both ships) lie turned off that landing. Joints where two pieces meet at an angle are the convex hull
  // of the two ends, so no wedge is left open. Houses front the yard's new sides at their angles (houseLine).
  const C0 = Math.cos, S0 = Math.sin;
  // A straight piece of way: from s, at angle a (radians from +x toward +z), len long, w wide: its rect (turned about
  // its centre by `turn`), and its end corners pulled `back` m from either end into it.
  const piece = (s, a, len, w) => {
    const u = [C0(a), S0(a)], n = [-S0(a), C0(a)], cx = s[0] + u[0] * len / 2, cz = s[1] + u[1] * len / 2;
    const at = (d, k) => [s[0] + u[0] * d + n[0] * k, s[1] + u[1] * d + n[1] * k];
    return { a, len, w, at, rect: [cx - len / 2, cx + len / 2, cz - w / 2, cz + w / 2], turn: a, end: at(len, 0),
      head: back => [at(len - back, -w / 2), at(len - back, w / 2), at(len, -w / 2), at(len, w / 2)],
      tail: inn => [at(inn, -w / 2), at(inn, w / 2), at(0, -w / 2), at(0, w / 2)] };
  };
  const hull = pts => {   // the convex hull, counter-clockwise (monotone chain)
    const P = pts.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]), x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const p of P) { while (lo.length >= 2 && x(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of P.slice().reverse()) { while (hi.length >= 2 && x(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    return [...lo.slice(0, -1), ...hi.slice(0, -1)].map(([a, b]) => [Math.round(a * 1000) / 1000, Math.round(b * 1000) / 1000]);
  };
  // The quay: the lower town's sea edge, bending in and out (a slipway, a jut for the pier), the streets' south ends
  // under it. Its land, the sea wall, follows it.
  const QUAY = -12, railHeight = 0.9;
  const COAST = [[0, -11.2], [6, -13.6], [13, -12.4], [19, -14.8], [27, -15.6], [33, -13.2], [40, -13.6], [46, -16.2], [52, -15],
    [57, -17.4], [66, -18], [73, -15.4], [79, -13.6], [80.6, -9]];
  const quayside = { id: 'quayside', outline: [[0, -5], ...COAST, [80.6, -5]], open: true, edges: 'rail', railHeight, floor: 0x7c7468, wall: 0xd6cab4 };
  const water = { 'lower-gate': [0, 26, -6, 4], 'first-street': [26, 52, -6, 4], market: [52, 80, -6, 10] };
  // The loot yard (his square until pass 234): an uneven yard, wider at its west where the street comes in, its east
  // narrowing to the road out; his crew loads the town's silver on carts there.
  const YARD = [[124, 57], [126.5, 48.5], [137, 45.5], [146.5, 49], [150.5, 57.5], [150.5, 66.5], [144, 75], [131, 77.5], [124, 68]];
  // The way east: the cliff road south-east, a bend, north-east, the harbour stair down at its own angle, a landing.
  // The stair starts 1.4 m past the road's end, so the road's corner (it turns 0.31 rad there) never reaches over the steps.
  const roadA = piece([147, 62.5], -0.38, 19, 8), roadB = piece(roadA.end, 0.27, 15, 8), stair = piece(roadB.at(16.4, 0), -0.04, 22, 6);
  const bend = hull([...roadA.head(1.2), ...roadB.tail(1.2)]), stairTop = hull([...roadB.head(1.2), ...stair.tail(0.3)]);
  // The wharf and everything on it (his fight; your ship; his) as laid out before pass 241, turned about the old stair
  // foot (206, 62), 4 m short of the wharf, and set down at the new one: `W` takes an old point there, `WFy` an old facing.
  const FOOT0 = [206, 62], WA = -0.3, foot = stair.end, wc = C0(WA), ws = S0(WA);
  const WF = (x, z) => { const dx = x - FOOT0[0], dz = z - FOOT0[1]; return [foot[0] + dx * wc - dz * ws, foot[1] + dx * ws + dz * wc]; };
  const WF3 = ([x, y, z]) => { const [a, b] = WF(x, z); return [a, y, b]; };
  const WFy = yaw => yaw - WA, WFr = r => { const [cx, cz] = WF((r[0] + r[1]) / 2, (r[2] + r[3]) / 2), hx = (r[1] - r[0]) / 2, hz = (r[3] - r[2]) / 2; return [cx - hx, cx + hx, cz - hz, cz + hz]; };
  const WFpoly = r => turnedCorners(r, 0).map(([x, z]) => WF(x, z));
  const landing = hull([...stair.head(0.3), WF(210.5, 59), WF(210.5, 65), WF(206.5, 58.5), WF(206.5, 65.5)]);
  const rooms = town.rooms.filter(R => !['town-gate', 'cliff-road'].includes(R.id))
    .map(R => R.dim ? R : { ...R, floor: 0x7c7468, wall: 0xd6cab4, ...(R.light ? { light: 0xfff0dc } : {}) })
    .map(R => water[R.id] ? { ...R, rect: water[R.id], edges: { s: 'rail' }, railHeight }
      : R.id === 'upper-square' ? (({ rect, ...Y }) => ({ ...Y, outline: YARD, edges: 'wall' }))(R) : R)
    .concat([
      quayside,
      { id: 'pier', rect: [59, 67, -44, -15], turn: -0.22, open: true, unseen: true, edges: { e: 'rail', w: 'rail', s: 'rail', n: 'open' }, floor: 0x9a6a40 },
      { id: 'cliff-road', rect: roadA.rect, turn: roadA.turn, y: 12, open: true, height: 4, edges: { n: 'rail', s: 'rail', e: 'open', w: 'open' }, floor: 0x7c7468, wall: 0xd6cab4 },
      { id: 'cliff-bend', outline: bend, y: 12, open: true, height: 4, edges: 'rail', floor: 0x7c7468, wall: 0xd6cab4 },
      { id: 'cliff-road-b', rect: roadB.rect, turn: roadB.turn, y: 12, open: true, height: 4, edges: { n: 'rail', s: 'rail', e: 'open', w: 'open' }, floor: 0x7c7468, wall: 0xd6cab4 },
      { id: 'stair-head', outline: stairTop, y: 12, open: true, height: 4, edges: 'rail', floor: 0x7c7468, wall: 0xd6cab4 },
      { id: 'landing', outline: landing, y: 3, open: true, height: 6, edges: 'rail', floor: 0x7c7468, wall: 0xd6cab4 },
      // The wharf (pass 234): his fight, 36 by 39 m of open planking over the sea, your ship moored along its north edge.
      { id: 'wharf', rect: WFr([210, 246, 26, 65]), turn: WA, y: 3, open: true, unseen: true, edges: { n: 'rail', e: 'rail', s: 'rail', w: 'rail' }, floor: 0x9a6a40 },
      { id: 'gangway', rect: WFr([220, 224, 64.6, 66.4]), turn: WA, y: 3, open: true, unseen: true, edges: { e: 'rail', w: 'rail', n: 'open', s: 'open' }, floor: 0x9a6a40 },
      // Your ship's deck (js/sea-dress.js draws her): her gunwale the rail, her mast a pillar.
      { id: 'deck', rect: WFr([212.4, 234, 66, 72]), turn: WA, y: 3, open: true, unseen: true, height: 6, edges: { n: 'rail', e: 'rail', s: 'rail', w: 'rail' },
        pillars: [[...WF(224.8, 69), 0.7]], floor: 0xa07850 },
    ]);
  const ramps = town.ramps.map(R => R.floor === 0x3a3028 || R.floor === 0x3a3428 ? R : { ...R, floor: 0x7c7468, wall: 0xd6cab4 })
    .concat([{ id: 'harbour-stair', rect: stair.rect, turn: stair.turn, axis: 'x', from: 12, to: 3, stairs: true, height: 6, edges: { n: 'rail', s: 'rail' }, floor: 0x7c7468, wall: 0xd6cab4 }]);
  // The houses that stood where the quay is now, and the upper gate's towers (the road leaves the yard at its own angle).
  // The loot yard's north and south houses stand 6 m further out; its new sides fronted by houses at their angles.
  const yardHouses = [
    ...houseLine([126.5, 48.5], [137, 45.5], 7, [5, 6], [8, 9], { burning: true }, 1),
    ...houseLine([137, 45.5], [146.5, 49], 7, [5.5, 4.5], [9.5, 8], {}, 1),
    ...houseLine([144, 75], [131, 77.5], 7, [6, 7], [8.5, 9], {}, 1),
    ...houseLine([150.5, 66.5], [144, 75], 7, [5.5], [10], { burning: true }, 1),
  ].map(H => ({ ...H, y: 12 }));
  const houses = town.houses.filter(H => !(H.rect[3] <= -4 && H.rect[0] >= 0) && !(H.rect[0] >= 148 && H.rect[1] <= 154))
    .filter(H => !(H.rect[0] >= 124 && H.rect[1] <= 148 && (H.rect[2] === 38 || H.rect[2] === 74)))
    .concat(yardHouses,
      [{ kind: 'tower', rect: (([x, z]) => [x - 3, x + 3, z - 3.5, z + 3.5])(roadA.at(9.5, -7.6)), turn: roadA.turn, eaves: 13, y: 11.9 },
       { kind: 'tower', rect: (([x, z]) => [x - 3, x + 3, z - 3.5, z + 3.5])(roadA.at(9.5, 7.6)), turn: roadA.turn, eaves: 13, y: 11.9 }]);
  const props = town.props.filter(P => !(P.kind === 'heap' && P.z < -10) && !(P.x > 124 && P.x < 150))   // it stood against the old houses; now in the barricade's way
    .concat([{ kind: 'crates', x: 12, z: -10.4, yaw: 0.3 }, { kind: 'cart', x: 46, z: -11, yaw: Math.PI / 2 + 0.35 },   // cargo along the quay
      { kind: 'cart', x: 134, z: 51, yaw: -0.3 }, { kind: 'crates', x: 131, z: 72.5, yaw: 0.2 }, { kind: 'crates', x: 128, z: 52.5, yaw: -0.5 },   // the loot yard's carts and chests
      { kind: 'heap', x: 144.5, z: 70, yaw: 2.4 },
      // and the yard's own life, off the way across it: its well, a silver-seller's stall, a rack of nets, crates at the road
      { kind: 'well', x: 130.5, z: 57.8, yaw: 0.5 }, { kind: 'stall', x: 141.6, z: 53.6, yaw: -0.42 }, { kind: 'rack', x: 127.4, z: 69.2, yaw: 2.1 },
      { kind: 'crates', x: 146.2, z: 56.4, yaw: 0.4 },
      // The wharf's cargo, to circle and break his line: two stacks and a cart, the middle kept open.
      ...[[217, 36, 0], [239, 55, 0], [238, 32, Math.PI / 2]].map(([x, z, yaw], i) => ({ kind: i < 2 ? 'crates' : 'cart', x: WF(x, z)[0], z: WF(x, z)[1], yaw: WFy(yaw) }))]);
  const SEA = -1.6;
  const landRock = (p, top, grow = 1.5) => ({ rect: [p.rect[0] - grow, p.rect[1] + grow, p.rect[2] - grow, p.rect[3] + grow], turn: p.turn, top, kind: 'rock' });
  const harbour = {
    sea: { y: SEA, shallow: 0x52c8dc, mid: 0x2a92d4, deep: 0x1a5cae, foam: 0xffffff, mark: 0xd8f2ff, marks: 0.35, centre: [110, 10], size: 900, fade: [110, 360] },
    land: [
      { outline: [[-16, 47.5], [-16, -18], [-0.6, -18], ...COAST, [92, -9], [92, 47.5]], top: -0.03, kind: 'wall' },   // the sea wall the lower town stands on, along the quay
      { rect: [80, 154, 32, 100], top: 11.9, kind: 'rock' },                // the cliff under the upper town
      { outline: hull([...turnedCorners(roadA.rect, roadA.turn), ...turnedCorners(roadB.rect, roadB.turn)].map(([x, z]) => [x, z])), top: 11.9, kind: 'rock' },   // and under the cliff road
      { outline: hull([...roadB.head(3).map(([x, z]) => [x, z]), ...stair.tail(0).map(([x, z]) => [x, z]), roadB.at(15, -6), roadB.at(15, 6)]), top: 11.9, kind: 'rock' },
      // stepping down beside the harbour stair, each top under the steps at its low end (a top over them hid the flight)
      landRock(piece(stair.at(4, 0), stair.a, 6, 6), 7.4, 1.6), landRock(piece(stair.at(10, 0), stair.a, 6, 6), 4.9, 1.6),
      landRock(piece(stair.at(16, 0), stair.a, 6, 6), 2.6, 1.6),
      { outline: landing, top: 2.9, kind: 'rock' },
      { rect: [0, 80, 47.5, 86], top: 7.9, kind: 'rock' },                  // under the fountain square's terrace
    ],
    decks: [
      { room: 'pier', piles: true, bollards: [[61, -39], [67, -39], [67, -26], [61, -22]].map(([x, z]) => turnedCorners([x, x, z, z], -0.22, [63, -29.5])[0]) },
      { room: 'wharf', piles: true, bollards: [[211, 26.6], [245.4, 26.6], [245.4, 45], [245.4, 64.4], [230, 64.4], [214, 64.4]].map(([x, z]) => WF(x, z)) },
      { room: 'gangway', piles: false },
    ],
    ships: [
      // Your ship moored along the wharf, her bow to the open sea.
      { id: 'brig', room: 'deck', at: WF(223, 69), yaw: WFy(Math.PI / 2), len: 30, beam: 8, deck: 3, mast: 19, hull: 0x7a4426, wale: 0x2a5aa8, trim: 0xf2c45a, castle: 0x9a5430,
        sail: 0xf4ecd8, stripe: 0xd0402a, flag: 0xd0402a, window: 0xf2c45a, spar: 0x6a4428, rope: 0x3a2a1c },
      // The Captain's, burning off the wharf's east end: why he fights you for yours.
      { id: 'captains', at: WF(262, 42), yaw: WFy(0.08), len: 34, beam: 9, deck: 1.4, mast: 21, list: 0.12, burning: true,
        hull: 0x3a2418, wale: 0x7a2a1a, trim: 0x3a2418, castle: 0x3a2418, sail: 0x2a2420, flag: 0x2a2420, window: 0xff8a3c, spar: 0x2a1e16, rope: 0x2a1e16 },
    ],
    boats: [[54, -22, 0.4], [76, -28, -0.25], [-6, -24, 1.2], [...WF(200, 50), 0.1]],
    islands: [[-80, -280, 90, 26, 40, 0.35], [130, -300, 60, 18, 30, 0.5], [360, -140, 80, 24, 36, 0.42], [390, 100, 70, 20, 30, 0.5], [190, -230, 40, 12, 20, 0.55]],
    clouds: [[-60, 80, -270, 150, 0], [130, 92, -290, 170, 1], [350, 72, -60, 130, 2], [360, 86, 170, 150, 3], [40, 98, -220, 120, 4], [300, 90, 40, 120, 5]],
    colors: { wall: 0xb8ac98, weed: 0x3e6a4a, coping: 0xd6cab4, rock: 0xc29a6a, rock2: 0xb08458, rock3: 0xd4ae7a, grass: 0x6aa86a,
      plank: 0x9a6a40, plank2: 0x8a5c36, plank3: 0xa8764a, dark: 0x3a2416, pile: 0x5a3a24, beam: 0x6a4428, bollard: 0x3a3430, post: 0x6a4428, rope: 0xc8a870,
      port: 0x2a1c14, boat: 0x7a5434, boatSeat: 0xa8764a, wheel: 0x8a5430, island: 0x3e7a52, islandTop: 0x6aa86a,
      charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
  };

  const W = -Math.PI / 2, E = Math.PI / 2, N = 0, S = Math.PI;   // facings: west (-x), east (+x), north (+z), south (-z)
  const foe = (enemy, x, y, z, yaw) => ({ enemy, spawn: { x, ...(y ? { y } : {}), z, yaw } });
  const T = 'torchboy', B = 'pillagerBrute', RAT = 'roofRat';
  return {
    ...town, id: 'corvel', alert: true, cull: true, wakeZones: true,
    name: 'Corvel, burning',
    description: 'The Pillager Captain\'s crew is sacking the river town. Fight up through the streets to him.',
    help: 'Every cleared street saves. Kick the barrels; watch the fires.',
    atmosphere, townLook, rooms, ramps, houses, props, harbour,
    bonfires: [],
    // Each foe at what it is looting or burning, facing it (pass 234): the player walks in on them at it.
    gated: [
      { id: 'cv-street', trigger: [26, 52, -17, 4], gate: { x: 52, z: -5.5, along: 'z', width: 21, style: 'barricade' },
        checkpoint: { x: 49, z: 0, yaw: E }, why: 'Torchboys loot the cargo on the quay: a cart, a stack of crates',
        enemies: [foe(T, 36, 0, -0.7, S), foe(T, 44, 0, 1, N), foe(T, 46, 0, -7.6, S)] },
      { id: 'cv-market', trigger: [52, 80.6, -19, 10], gate: { x: 65, z: 10, along: 'x', width: 7, style: 'barricade' },
        checkpoint: { x: 65, z: 7.5, yaw: N }, why: 'one Torchboy at each stall; the east end they torch burns down',
        enemies: [foe(T, 58, 0, -7.2, S), foe(T, 58.5, 0, 5.9, N), foe(T, 75.2, 0, -7, E), foe(T, 72, 0, 5.9, N)] },
      { id: 'cv-roofs', trigger: [22, 68, 22, 28], gate: { x: 22, z: 25, along: 'z', width: 7, style: 'barricade' },
        checkpoint: { x: 24, z: 25, yaw: W }, why: 'Torchboys at a cart and crates; a Rat dropped from the balcony',
        enemies: [foe(T, 60, 4, 25, S), foe(T, 32, 4, 23.6, W), foe(RAT, 39, 4, 27, S)] },
      { id: 'cv-ambush', trigger: [[14, 22, 22, 27], [16, 20, 27, 40]], gate: { x: 18, z: 40, along: 'x', width: 5, style: 'barricade' },
        checkpoint: { x: 18, z: 38, yaw: N }, might: { damage: 1.6, pace: 1.2 },   // the first fight that can down a careless player
        why: 'two Torchboys bar the alley; the Brute bursts from the yard behind',
        enemies: [foe(T, 17, 4, 31, S), foe(T, 19, 4, 34, S), foe(B, 17, 4, 15, N)] },
      { id: 'cv-fountain', trigger: [0, 30, 47, 71], gate: { x: 30, z: 59.5, along: 'z', width: 4, style: 'barricade' },
        checkpoint: { x: 28, z: 59.5, yaw: E }, why: 'fishing coins from the fountain, smashing a stall; a Rat off the line',
        enemies: [foe(T, 13, 8, 64.2, S), foe(T, 9, 8, 54, S), foe(T, 25.2, 8, 68.5, E), foe(RAT, 4.5, 8, 51.5, N)] },
      { id: 'cv-church', trigger: [76, 116, 44, 80], gate: { x: 116, z: 62, along: 'z', width: 7, style: 'barricade' },
        checkpoint: { x: 114, z: 62, yaw: E }, might: { damage: 1.6, pace: 1.2 },
        why: 'the Brute holds the square; Torchboys at a cart, a stall, a crate stack',
        enemies: [foe(T, 84, 12, 51, S), foe(T, 101, 12, 49, S), foe(T, 80.8, 12, 77, W), foe(B, 96, 12, 62, W)] },
      { id: 'cv-loot', trigger: YARD, gate: { x: roadA.at(9.5, 0)[0], z: roadA.at(9.5, 0)[1], along: roadA.a + Math.PI / 2, width: 8.4, style: 'barricade' },
        checkpoint: { x: roadA.at(14, 0)[0], z: roadA.at(14, 0)[1], yaw: Math.PI / 2 - roadA.a }, why: 'his crew loading the town\'s silver on carts for his ship',
        enemies: [foe(T, 135.5, 12, 54, -2.68), foe(T, 133.5, 12, 70, -0.79), foe(T, 141.4, 12, 66.4, 0.79)] },
      { id: 'cv-captain', trigger: WFpoly([210, 246, 26, 65]), gate: { x: WF(222, 65.5)[0], z: WF(222, 65.5)[1], along: WA, width: 4 },
        checkpoint: { x: WF(222, 62)[0], z: WF(222, 62)[1], yaw: WFy(N) }, why: 'his ship burns, so he stands between you and yours',
        // tools/story-curve.cjs LEVEL=corvel (pass 217): a new player beats him in 3.4 tries (14/48), a skilled one in 1.5 (16/24)
        might: { damage: 1.8, pace: 1.35, health: 1.3 },
        enemies: [foe('pillagerCaptain', WF(226, 56)[0], 3, WF(226, 56)[1], WFy(W))] },
    ],
    // Optional: a lookout never holds a barricade shut. They wake with their zone's fight.
    dispersed: [
      { behavior: 'sentry', enemy: RAT, x: 74, y: 7.5, z: 13, yaw: S, zone: 'cv-market' },     // the overlook above the market
      { behavior: 'sentry', enemy: RAT, x: 36, y: 8, z: 31, yaw: S, zone: 'cv-roofs' },         // the balcony over the steep street,
      { behavior: 'sentry', enemy: RAT, x: 42, y: 8, z: 31, yaw: S, zone: 'cv-roofs' },         // up through the stair house
      { behavior: 'sentry', enemy: RAT, x: 98, y: 17, z: 81.5, yaw: S, zone: 'cv-church' },    // the church gallery
    ],
    // The arena kit (js/arena-kit.js), each at its floor's height.
    kickables: [
      { id: 'street-1', at: [30, -2] }, { id: 'street-2', at: [30, 2] }, { id: 'street-3', at: [33, 0.5] },
      { id: 'fountain-1', at: [7, 56], y: 8 }, { id: 'fountain-2', at: [21, 67], y: 8 }, { id: 'fountain-3', at: [24, 57.5], y: 8 },
      { id: 'church-1', at: [82, 50], y: 12 }, { id: 'church-2', at: [82, 74], y: 12 }, { id: 'church-3', at: [100, 72], y: 12 },
      ...[[213, 29], [243, 29], [243, 61], [213, 48]].map(([x, z], i) => ({ id: `pitch-${i + 1}`, at: WF(x, z), y: 3 })),
    ],
    ropes: [{ id: 'washing-line', from: [3, 50], to: [26, 69], y: 8, height: 5.5 }],
    shifts: [
      { id: 'market-falls', at: { zone: 'cv-market', time: 12 }, warn: 3,
        hazards: [{ id: 'market-east', rect: [70, 80.6, -19, 10], dps: 14 }] },
      { id: 'tower-falls', at: { zone: 'cv-church', time: 20 }, warn: 3,
        hazards: [{ id: 'tower-front', rect: [104, 116, 70, 80], y: 12, dps: 14 }] },
      // A burning spar off his ship falls across the wharf's middle.
      { id: 'wharf-burns', at: { health: 0.5 }, warn: 2.5,
        hazards: [{ id: 'wharf-middle', rect: WFr([222, 234, 40, 50]), y: 3, dps: 16 }] },
    ],
    story: {
      boss: 'pillagerCaptain',
      par: { time: 600, damage: 260 },
      // The islands in reach (STORY.md "The order", tier 2), on the chart at your helm.
      doors: [
        { id: 'cv-to-mosshorn', to: 'story-hunger', island: 'Mosshorn', at: [0.46, 0.22] },
        { id: 'cv-to-hookrock', to: 'story-giant', island: 'Hook Rock', at: [0.76, 0.5] },
        { id: 'cv-to-hushfall', to: 'story-bell', island: 'Hushfall', at: [0.5, 0.8] },
      ],
      chart: { here: { name: 'Corvel', at: [0.16, 0.52] }, dark: [[0.93, 0.16], [0.95, 0.84], [0.7, 0.06], [0.24, 0.9]] },
      helm: { ship: 'brig', at: WF(214.2, 69), trigger: WFpoly([212.4, 216, 67.4, 70.6]) },
      // Set sail: she pulls away from the wharf and out past the cliff, toward the open sea.
      sail: { id: 'cv-sail', ship: 'brig', distance: 80, shots: [
        // From the wharf, the player at the helm kept near the frame's middle as she gathers way (pass 234).
        { time: 2.8, from: [206, 9, 52], to: [208, 8.6, 53], look: [218, 5, 69], lookTo: [226, 5, 69] },
        { time: 3.4, from: [190, 17, 62], to: [191, 17.6, 63], look: [246, 5, 70], lookTo: [290, 5, 71] },
      ].map(({ from, to, look, lookTo, ...o }) => ({ ...o, from: WF3(from), to: WF3(to), look: WF3(look), ...(lookTo ? { lookTo: WF3(lookTo) } : {}) })) },
      cutscenes: [
        // 01: he sees you. His ship burning off the wharf; on the wharf by your ship, then across the town to the lower
        // gate where you stand.
        { id: 'cv-opening', at: 'start', shots: [
          ...[{ time: 2.6, from: [292, 9, 12], to: [288, 8, 18], look: [262, 4, 42], lookTo: [250, 4.5, 50] },
            { time: 3.2, from: [216, 5.6, 49], to: [218.5, 5, 51.5], look: [226, 4.8, 56], lookTo: [226, 5.2, 56], line: 'Everything that shines is mine!' }].map(({ from, to, look, lookTo, ...o }) => ({ ...o, from: WF3(from), to: WF3(to), look: WF3(look), ...(lookTo ? { lookTo: WF3(lookTo) } : {}) })),
          { time: 2.6, from: [1, 4.2, -3.4], to: [7, 3.2, 0.6], look: [30, 1.6, 0], lookTo: [40, 1.6, 0] },
        ] },
        // 04: the ambush. The alley turns; the yard behind it is the Brute's.
        { id: 'cv-ambush', trigger: [20, 22, 22, 27], shots: [
          { time: 3, from: [19.5, 6.4, 27], to: [18.5, 6, 24], look: [17, 5.2, 15], lookTo: [17, 5.6, 16], line: 'Brute! Leave some for us!' },
        ] },
        // 07: the wharf. He has been waiting by your ship; the camera out over the open planking, never into a wall.
        // He ends it with you off the stair's foot and facing him, so his fight opens on him, not the stair's wall (pass 237).
        { id: 'cv-captain', trigger: landing, then: { at: WF(219, 60), yaw: WFy(Math.atan2(226 - 219, 56 - 60)) }, shots: [
          { time: 3, from: [212, 6.2, 46], to: [215, 5.4, 49], look: [226, 4.8, 56], lookTo: [226, 5.2, 56], line: 'Nice ship. I\'ll take her!' },
        ].map(({ from, to, look, lookTo, ...o }) => ({ ...o, from: WF3(from), to: WF3(to), look: WF3(look), ...(lookTo ? { lookTo: WF3(lookTo) } : {}) })) },
        // 09: the one who was watching. At the foot of the harbour stair when he falls; Corvel's star is hers now.
        { id: 'cv-gemini', at: 'end', figures: [{ enemy: 'vesper', at: WF3([212, 3, 62]), yaw: WFy(E) }], shots: [
          { time: 2.4, from: [222, 5, 57], to: [219.5, 4.8, 58.5], look: [212, 5, 62], lookTo: [212, 5.2, 62], line: 'One down. Twelve to go, and then me.' },
          { time: 2.4, from: [215.5, 4.6, 60.4], to: [214.8, 4.7, 60.9], look: [212, 5.4, 62], line: 'I\'ll keep this one warm.' },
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
