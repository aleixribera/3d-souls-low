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
//   The cutting (y 12)      (pass 252) the ambush on the way down: where the cliff road bends between two outcrops,
//                           his rearguard crouched behind cargo on both springs down round you; a Rat slings from above.
//   The wharf (y 3)         down the harbour stair, his entrance: he leaps from his burning ship onto the wharf. The Captain, out in the open by the water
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
  const { landmark, silhouettes, exposure: townExposure, ...townAir } = town.atmosphere;   // no castle on the horizon, no far towers: the sea; the default exposure (pass 263)
  // Look C (tools/story-looks.cjs, look 'c'): the sky, light and grade over the town's own (its landmark, silhouettes,
  // debris kept), and its plaster and roofs. Streets open to the sky take its stone; rooms indoors keep theirs.
  const atmosphere = { ...townAir,
    background: 0x8ec4f0, fog: 0x8ec4f0, fogDensity: 0.0022,   // (pass 229) thinner: the harbour is seen across the water; (pass 263) the sky's blue, not a milky white
    moon: { color: 0xfff0d8, intensity: 3.4, position: [40, 62, 26] }, ambient: { color: 0xa8b4d0, intensity: 1.35 },
    hemi: { sky: 0x9ccaf8, ground: 0x6a4c30, intensity: 0.7 }, rim: 0xfff0c0,   // (pass 263) the default exposure; less fill, so shadows keep their bands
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
  const YARD = [[124, 57], [126, 50.2], [126.5, 48.5], [137, 45.5], [146.5, 49], [150.5, 57.5], [150.5, 66.5], [144, 75], [131, 77.5], [124, 68]];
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
  // ---- The cutting (pass 252, PLAN S4: his crew's ambush on the way down) ----
  // Where the cliff road bends it runs between two outcrops of the cliff, 3.5 and 4 m high: from the road you see
  // neither their tops nor round the bend. His rearguard waits up there, crouched behind the lip, over the last way down
  // to his wharf; one more bars the stair head. Each outcrop is drawn as rock (harbour.land), solid as a block, its top a
  // floor the crew stands on.
  const CUT_N = [[163.2, 62.2], [164.8, 61.3], [166.4, 61], [168.2, 61.6], [169.8, 62], [170.9, 63.6], [171.4, 65.6], [170.2, 67.9], [167.6, 69.6],
    [165.1, 69.4], [163.4, 68.4], [162.9, 65.2]];
  const CUT_S = [[167.4, 51], [169.6, 51.8], [172.2, 52.3], [175, 53.1], [178, 53.8], [179.2, 52], [179.6, 49.6], [177.9, 47.2], [175.2, 45.8],
    [171.8, 45.6], [168.6, 46.4], [167.5, 48.6]];
  const CUT_N_TOP = [164, 169.5, 62.6, 67.4], CUT_S_TOP = [169, 176.4, 47, 51.2], CUT_N_Y = 15.5, CUT_S_Y = 16;
  const cutting = hull([...roadA.head(2.5), ...roadB.tail(14.5)]);   // the zone: the road from just before the bend to the stair head
  const cuttingCue = hull([roadA.at(14.8, -4), roadA.at(14.8, 4), roadA.at(16.4, -4), roadA.at(16.4, 4)]);   // the cue, just short of it
  // ---- The hill, re-sketched (pass 250, PLAN S4) ----
  // Passes 241 and 244 bent the old hill, and its judges still saw "fountain, church and yard still plazas on one
  // east-west line". Now the three make a triangle, not a row. Out of the tavern's back a lane runs east at the
  // fountain's height (y 8). Two ways climb from it to the church square, a terrace 4 m up, north-east of the fountain
  // (y 12; the church moved with it): a stair that turns (north, a landing, then east) at the lane's west end, and a long
  // straight stair (north) from its middle; they meet in the square. Out of the square's east side a street at the
  // terrace's height winds south-east to the loot yard's north-west corner. And the lane runs on east under that street
  // and climbs to the yard's back, where a portcullis shows you the yard before you can reach it: it opens from the yard
  // side, a way back down.
  const FOUNTAIN = [[0, 50], [3, 47], [8, 47], [16, 47], [20, 47], [26, 47], [30, 51], [30, 67.5], [25.5, 71], [9, 71], [3, 69], [0, 65]];
  const LANE = [[46, 57], [53, 55.5], [62, 57.5], [72, 58], [84, 60.5], [96, 58], [104, 56.5], [104, 63.5], [94, 66], [84, 70], [82, 72], [76, 72],
    [68, 70], [60, 70.5], [51, 68], [46, 68]];
  const CHURCH = [[62, 75], [69, 73.5], [71, 80], [73, 86], [76, 86], [82, 86], [85, 86], [87.5, 92], [88.5, 100], [80, 105], [72, 108], [46, 108], [44, 101], [47, 92],
    [53, 85], [61.5, 83], [62, 80]];
  const STREET = [[87.5, 92], [97, 89], [101, 88.5], [105, 83], [113, 75.5], [124, 68], [131, 77.5], [121, 82], [114, 89], [108, 97], [103, 96], [88.5, 100]];
  const BACK = [[116, 56.5], [121, 54.5], [126, 50.2], [124, 57], [122, 57.6], [120, 62], [116, 63.5]];   // the yard's back, at the lane's top
  const STAIR_A = [46, 51, 68, 75], LANDING_A = [46, 56, 75, 80], STAIR_A2 = [56, 62, 75, 80], STAIR_B = [76, 82, 72, 86], STAIR_C = [104, 116, 56.5, 63.5];
  const CDX = -36, CDZ = 28;   // the church, its gallery, tower and neighbours: from the old square's north side to the new one's
  const CHURCH_ROOMS = ['church-porch', 'gallery', 'church-door', 'church-aisle', 'church-loft', 'church-landing', 'church-walk', 'church-upper', 'church-stair'];
  const moved = r => [r[0] + CDX, r[1] + CDX, r[2] + CDZ, r[3] + CDZ];
  const stone = { floor: 0x7c7468, wall: 0xd6cab4 }, rockTop = { floor: 0xc29a6a, wall: 0xb08458 }, OPEN = { n: 'open', s: 'open', e: 'open', w: 'open' };
  const rooms = town.rooms.filter(R => !['town-gate', 'cliff-road', 'upper-lane', 'upper-street'].includes(R.id))
    .map(R => R.dim ? R : { ...R, ...stone, ...(R.light ? { light: 0xfff0dc } : {}) })
    // (pass 244) The alley opens wide onto the Brute's yard: through the old 3 m passage the bot and the Brute fought
    // nose to wall and the camera ground in the walls (pass 241's run ran the ambush out of time; 242's clips).
    .map(R => R.id === 'yard-passage' ? { ...R, rect: [14, 22, 20, 22] } : R)
    .map(R => CHURCH_ROOMS.includes(R.id) ? { ...R, rect: moved(R.rect) } : R)
    .map(R => water[R.id] ? { ...R, rect: water[R.id], edges: { s: 'rail' }, railHeight }
      : R.id === 'upper-square' ? (({ rect, ...Y }) => ({ ...Y, outline: YARD, edges: 'wall' }))(R)
      : R.id === 'church-square' ? (({ rect, ...Y }) => ({ ...Y, outline: CHURCH, edges: 'wall' }))(R)
      : R.id === 'fountain-square' ? (({ rect, ...Y }) => ({ ...Y, outline: FOUNTAIN, edges: 'wall' }))(R) : R)
    .concat([
      quayside,
      { id: 'church-lane', outline: LANE, y: 8, open: true, edges: 'wall', ...stone },
      { id: 'stair-landing', rect: LANDING_A, y: 10, open: true, height: 4, ...stone },
      { id: 'yard-street', outline: STREET, y: 12, open: true, height: 4.5, edges: 'wall', ...stone },
      { id: 'yard-back', outline: BACK, y: 12, open: true, height: 4.5, edges: 'wall', ...stone },
      { id: 'pier', rect: [59, 67, -44, -15], turn: -0.22, open: true, unseen: true, edges: { e: 'rail', w: 'rail', s: 'rail', n: 'open' }, floor: 0x9a6a40 },
      { id: 'cliff-road', rect: roadA.rect, turn: roadA.turn, y: 12, open: true, height: 4, edges: { n: 'rail', s: 'rail', e: 'open', w: 'open' }, ...stone },
      { id: 'cliff-bend', outline: bend, y: 12, open: true, height: 4, edges: 'rail', ...stone },
      { id: 'cliff-road-b', rect: roadB.rect, turn: roadB.turn, y: 12, open: true, height: 4, edges: { n: 'rail', s: 'rail', e: 'open', w: 'open' }, ...stone },
      { id: 'stair-head', outline: stairTop, y: 12, open: true, height: 4, edges: 'rail', ...stone },
      { id: 'landing', outline: landing, y: 3, open: true, height: 6, edges: 'rail', ...stone },
      { id: 'cutting-north', rect: CUT_N_TOP, y: CUT_N_Y, open: true, height: 4, edges: OPEN, ...rockTop },   // the outcrops' tops
      { id: 'cutting-south', rect: CUT_S_TOP, y: CUT_S_Y, open: true, height: 4, edges: OPEN, ...rockTop },
      // The wharf (pass 234): his fight, 36 by 39 m of open planking over the sea, your ship moored along its north edge.
      { id: 'wharf', rect: WFr([210, 246, 26, 65]), turn: WA, y: 3, open: true, unseen: true, edges: { n: 'rail', e: 'rail', s: 'rail', w: 'rail' }, floor: 0x9a6a40 },
      { id: 'gangway', rect: WFr([220, 224, 64.6, 66.4]), turn: WA, y: 3, open: true, unseen: true, edges: { e: 'rail', w: 'rail', n: 'open', s: 'open' }, floor: 0x9a6a40 },
      // Your ship's deck (js/sea-dress.js draws her): her gunwale the rail, her mast a pillar.
      { id: 'deck', rect: WFr([212.4, 234, 66, 72]), turn: WA, y: 3, open: true, unseen: true, height: 6, edges: { n: 'rail', e: 'rail', s: 'rail', w: 'rail' },
        pillars: [[...WF(224.8, 69), 0.7]], floor: 0xa07850 },
    ]);
  const ramps = town.ramps.filter(R => R.id !== 'church-stairs')
    .map(R => R.floor === 0x3a3028 || R.floor === 0x3a3428 ? R : { ...R, ...stone })
    .map(R => CHURCH_ROOMS.includes(R.id) ? { ...R, rect: moved(R.rect) } : R)
    .concat([
      { id: 'church-stair-a', rect: STAIR_A, axis: 'z', from: 8, to: 10, stairs: true, height: 6, ...stone },     // the stair that turns:
      { id: 'church-stair-a2', rect: STAIR_A2, axis: 'x', from: 10, to: 12, stairs: true, height: 6, ...stone },  // north, a landing, east
      { id: 'church-stair-b', rect: STAIR_B, axis: 'z', from: 8, to: 12, stairs: true, height: 6, ...stone },     // the long stair
      { id: 'yard-back-stair', rect: STAIR_C, axis: 'x', from: 8, to: 12, stairs: true, height: 6, ...stone },
      { id: 'harbour-stair', rect: stair.rect, turn: stair.turn, axis: 'x', from: 12, to: 3, stairs: true, height: 6, edges: { n: 'rail', s: 'rail' }, ...stone }]);
  const blocks = town.blocks.map(B => ({ ...B, rect: moved(B.rect) }))   // the stone under the church's gallery
    .concat([{ rect: CUT_N_TOP, y0: 11.9, y1: CUT_N_Y, wall: 0xc29a6a }, { rect: CUT_S_TOP, y0: 11.9, y1: CUT_S_Y, wall: 0xc29a6a }]);   // and the cutting's rock
  // The loot yard's sides fronted by houses at their angles (pass 241).
  const yardHouses = [
    ...houseLine([126.5, 48.5], [137, 45.5], 7, [5, 6], [8, 9], { burning: true }, 1),
    ...houseLine([137, 45.5], [146.5, 49], 7, [5.5, 4.5], [9.5, 8], {}, 1),
    ...houseLine([144, 75], [131, 77.5], 7, [6, 7], [8.5, 9], {}, 1),
    ...houseLine([150.5, 66.5], [144, 75], 7, [5.5], [10], { burning: true }, 1),
  ].map(H => ({ ...H, y: 12 }));
  // (pass 244) The hill's new sides fronted the same way: the lane's, the stair's, the square's and the yard lane's, each
  // house at its side's angle, then a few square-set blocks filling behind them. A house that would overlap one already
  // placed, or a room, is left out (`fit`), so the lines can be drawn generously and the gaps close up.
  const box4 = H => turnedCorners(H.rect, H.turn || 0);
  const apart = (A, B) => [A, B].some(P => P.some((p, i) => {   // separating axis between two convex quads, touching allowed
    const q = P[(i + 1) % 4], ax = q[1] - p[1], az = p[0] - q[0], pr = Q => Q.map(([x, z]) => x * ax + z * az), a = pr(A), b = pr(B), L = Math.hypot(ax, az);
    return Math.max(...a) <= Math.min(...b) + 0.05 * L || Math.max(...b) <= Math.min(...a) + 0.05 * L;
  }));
  // A house fronting a side (from lineOf or plugs: `tries`, its shapes from the largest down) takes the first shape that
  // fits; any other is placed as it is or left out. One that would front no room (the kit's rule: every house faces a
  // floor) is left out.
  const fit = (list, solid, keep = []) => list.flatMap(H0 => {
    for (const H of H0.tries || [H0]) {
      const Q = box4(H), [cx, cz] = [(H.rect[0] + H.rect[1]) / 2, (H.rect[2] + H.rect[3]) / 2];
      const pts = [...Q.map(([x, z]) => [x + (cx - x) * 0.04, z + (cz - z) * 0.04]), ...Q.map(([x, z], i) => [(x + Q[(i + 1) % 4][0]) / 2 * 0.96 + cx * 0.04, (z + Q[(i + 1) % 4][1]) / 2 * 0.96 + cz * 0.04]), [cx, cz]];
      const f = CONFIG.houses.face, faces = solid.some(R => rectAnd(R.outline ? polyBounds(R.outline) : R.rect, [H.rect[0] - f, H.rect[1] + f, H.rect[2] - f, H.rect[3] + f]));
      if (faces && !pts.some(([x, z]) => insideRooms(solid, x, z, 0)) && !keep.some(K => !apart(box4(K), Q))) {
        if (H.y === undefined) {   // (pass 250) the lowest floor among the rooms it faces, by their bounds as the kit reads them
          const ys = solid.filter(R => R.y !== undefined && rectAnd(R.outline ? polyBounds(R.outline) : R.rect, [H.rect[0] - f, H.rect[1] + f, H.rect[2] - f, H.rect[3] + f])).map(R => R.y);
          H.y = (ys.length ? Math.min(...ys) : 8) - 0.1;
        }
        keep.push(H); return [H];
      }
    }
    return [];
  });
  // Each with its lowest floor: a house given none stands on the lowest it faces (`fit`).
  const hillRooms = [{ outline: LANE, y: 8 }, { outline: CHURCH, y: 12 }, { outline: STREET, y: 12 }, { outline: BACK, y: 12 }, { outline: YARD, y: 12 },
    { outline: FOUNTAIN, y: 8 }, ...[[STAIR_A, 8], [LANDING_A, 10], [STAIR_A2, 10], [STAIR_B, 8], [STAIR_C, 8], [[44, 46, 58, 61], 8], [moved([82, 106, 80, 83]), 17]]
      .map(([rect, y]) => ({ rect, y }))];
  const hillOld = H => (H.rect[3] === 44 && H.rect[0] >= 76 && H.rect[1] <= 116);   // the old square's south row: fronting nothing now
  const churchOf = H => H.rect[0] >= 76 && H.rect[1] <= 116 && H.rect[2] >= 80 && H.rect[3] <= 100;   // the church, its tower, its neighbours
  const oldHouses = town.houses.filter(H => !(H.rect[3] <= -4 && H.rect[0] >= 0) && !(H.rect[0] >= 148 && H.rect[1] <= 154))
    .filter(H => !(H.rect[0] >= 124 && H.rect[1] <= 148 && (H.rect[2] === 38 || H.rect[2] === 74)))
    .filter(H => !hillOld(H))
    // the old hill between the tavern and the yard is drawn again below; the church goes with its square
    .filter(H => churchOf(H) || !(H.rect[0] < 124 && H.rect[1] > 46 && H.rect[2] < 100 && H.rect[3] > 44))
    .map(H => churchOf(H) ? { ...H, rect: moved(H.rect) } : H)
    .filter(H => !(H.rect[2] === 20 && H.rect[3] === 22 && (H.rect[0] === 12 || H.rect[0] === 19)))   // the passage's sides, opened
    .concat([{ rect: [12, 14, 20, 22], eaves: 7, ridge: 'z' }]);
  // Houses fronting the line through pts, as houseLine lays them (lots cut along each side, `depth` deep on its `side`),
  // each able to give way: less deep from its back, a metre at a time down to 3 m, then narrower from either end, where
  // a turning side's lots meet their neighbours'.
  const lineOf = (pts, side, depth, lots, eaves, y, extra = {}) => pts.slice(1).flatMap((b, i) => {
    const a = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, nx = uz * side, nz = -ux * side;
    const turn = Math.atan2(uz, ux), out = [];
    for (let s0 = 0, k = 0; s0 < len - 1.5; k++) {
      const w = Math.min(lots[k % lots.length], len - s0), tries = [];
      for (const [t0, t1] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [0, 2], [2, 2], [3, 0], [0, 3]]) {
        if (w - t0 - t1 < 3) continue;
        for (let d = depth; d >= 3; d--) {
          const m = s0 + t0 + (w - t0 - t1) / 2, cx = a[0] + ux * m + nx * d / 2, cz = a[1] + uz * m + nz * d / 2, hw = (w - t0 - t1) / 2;
          tries.push({ rect: [cx - hw, cx + hw, cz - d / 2, cz + d / 2], turn, eaves: eaves[k % eaves.length], ridge: 'x', y, ...extra });
        }
      }
      out.push({ tries }); s0 += w;
    }
    return out;
  });
  // And a small house tucked into each corner a side turns outward at (the wedge two lines' lots leave open there),
  // the largest of 6, 5, 4 or 3 m that fits.
  const plugs = (pts, side, y, eaves, extra = {}) => pts.flatMap((p, i) => {
    const seg = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l * side, -(b[0] - a[0]) / l * side]; };
    const ns = [i > 0 && seg(pts[i - 1], p), i < pts.length - 1 && seg(p, pts[i + 1])].filter(Boolean);
    let nx = ns.reduce((t, n) => t + n[0], 0), nz = ns.reduce((t, n) => t + n[1], 0); const l = Math.hypot(nx, nz); nx /= l; nz /= l;
    const turn = Math.atan2(nx, -nz);
    return [{ tries: [6, 5, 4, 3].map(d => { const x = p[0] + nx * (d / 2 + 0.3), z = p[1] + nz * (d / 2 + 0.3); return { rect: [x - d / 2, x + d / 2, z - d / 2, z + d / 2], turn, y, eaves: eaves[i % eaves.length], ridge: 'x', ...extra }; }) }];
  });
  // Houses fronting each side of a chain of points, on the side away from `c` (a point on the far side of the way).
  // No `y`: a house stands on the lowest floor it faces, so one between the lane and the terrace rises from the lane.
  const around = (pts, c, depth, lots, eaves, extra = {}) => pts.slice(1).flatMap((b, i) => {
    const a = pts[i], ux = b[0] - a[0], uz = b[1] - a[1], mx = (a[0] + b[0]) / 2 - c[0], mz = (a[1] + b[1]) / 2 - c[1];
    return lineOf([a, b], uz * mx - ux * mz >= 0 ? 1 : -1, depth, lots, eaves, undefined, extra);
  });
  const cornerPlugs = (pts, c, eaves) => { const [a, b] = pts, ux = b[0] - a[0], uz = b[1] - a[1], mx = (a[0] + b[0]) / 2 - c[0], mz = (a[1] + b[1]) / 2 - c[1];
    return plugs(pts, uz * mx - ux * mz >= 0 ? 1 : -1, undefined, eaves).slice(1, -1); };
  const SQ = [66, 92], SQ_W = [[62, 80], [53, 85], [47, 92], [44, 101], [46, 108]], SQ_E = [[88.5, 100], [80, 105], [72, 108]];
  const ST_S = [[87.5, 92], [97, 89], [101, 88.5], [105, 83], [113, 75.5], [124, 68]], ST_N = [[88.5, 100], [103, 96], [108, 97], [114, 89], [121, 82], [131, 77.5]];
  const LANE_S = [[46, 57], [53, 55.5], [62, 57.5], [72, 58], [84, 60.5], [96, 58], [104, 56.5], [116, 56.5], [121, 54.5], [126, 50.2]];
  const LANE_N = [[84, 70], [94, 66], [104, 63.5], [116, 63.5], [121, 62], [124, 57]];
  const hillHouses = fit([
    ...around(SQ_W, SQ, 10, [6, 5, 7], [9, 10.5, 8.5]), ...cornerPlugs(SQ_W, SQ, [9, 10]),
    ...around([[82, 86], [87.5, 92]], SQ, 8, [5], [9.5]), ...around(SQ_E, SQ, 8, [5, 6], [10, 11], { burning: true }),
    ...around(ST_N, [100, 86], 10, [6, 5, 6.5], [9, 10, 8.5]), ...cornerPlugs(ST_N, [100, 86], [9]),
    ...around(ST_S, [112, 92], 11, [5.5, 6, 5], [12, 13.5, 12.5]), ...cornerPlugs(ST_S, [112, 92], [12.5]),
    ...around([[62, 75], [69, 73.5], [71, 80], [76, 86]], SQ, 6, [5, 4.5], [12, 13]),
    ...around([[76, 72], [76, 86]], [79, 79], 8, [5, 4.5], [12, 13]), ...around([[82, 72], [82, 86]], [79, 79], 8, [5, 4.5], [12.5, 11.5]),
    ...around([[46, 80], [56, 80], [62, 80]], [54, 70], 5, [5, 6], [11, 12]),
    ...around([[51, 68], [51, 75]], [48, 72], 5, [4], [11]),
    ...around(LANE_S, [80, 200], 12, [5.5, 6, 4.5], [8, 9, 7.5]), ...cornerPlugs(LANE_S, [80, 200], [8.5]),
    ...around(LANE_N, [100, 0], 10, [5, 6, 5.5], [12, 13, 11.5]),
    ...around([[51, 68], [60, 70.5], [68, 70], [76, 72]], [60, 0], 4, [5, 6], [11, 12]),
    ...around([[124, 57], [124, 68]], [137, 62], 6, [5.5], [9.5]),
    ...plugs([[26, 47], [30, 51]], 1, 7.9, [8]).slice(0, 1), ...plugs([[30, 67.5], [25.5, 71]], 1, 7.9, [8.5]), ...plugs([[3, 69], [0, 65]], 1, 7.9, [9]),
  ], hillRooms, [...oldHouses, ...yardHouses]);
  // A house standing free in the church square, east of its middle (pass 244's judges: one long straight hall): the
  // fight goes round it either side.
  const squareBlock = { rect: [66, 72, 96, 101.5], turn: 0.3, y: 12, eaves: 8.5, ridge: 'x', burning: true };
  const houses = oldHouses
    .concat(hillHouses, [squareBlock], yardHouses,
      [{ kind: 'tower', rect: (([x, z]) => [x - 3, x + 3, z - 3.5, z + 3.5])(roadA.at(9.5, -7.6)), turn: roadA.turn, eaves: 13, y: 11.9 },
       { kind: 'tower', rect: (([x, z]) => [x - 3, x + 3, z - 3.5, z + 3.5])(roadA.at(9.5, 7.6)), turn: roadA.turn, eaves: 13, y: 11.9 }]);
  const props = town.props.filter(P => !(P.kind === 'heap' && P.z < -10) && !(P.x > 124 && P.x < 150))   // it stood against the old houses; now in the barricade's way
    .filter(P => !(P.x > 44 && P.x < 124 && P.z > 44 && P.z < 130))   // the old hill's and church square's, laid again below
    .filter(P => !(P.kind === 'crates' && P.x === 27 && P.z === 68.5))
    .concat([{ kind: 'crates', x: 12, z: -10.4, yaw: 0.3 }, { kind: 'cart', x: 46, z: -11, yaw: Math.PI / 2 + 0.35 },   // cargo along the quay
      { kind: 'cart', x: 134, z: 51, yaw: -0.3 }, { kind: 'crates', x: 131, z: 72.5, yaw: 0.2 }, { kind: 'crates', x: 128, z: 52.5, yaw: -0.5 },   // the loot yard's carts and chests
      { kind: 'heap', x: 144.5, z: 70, yaw: 2.4 },
      // and the yard's own life, off the way across it: its well, a silver-seller's stall, a rack of nets, crates at the road
      { kind: 'well', x: 130.5, z: 57.8, yaw: 0.5 }, { kind: 'stall', x: 141.6, z: 53.6, yaw: -0.42 }, { kind: 'rack', x: 127.4, z: 69.2, yaw: 2.1 },
      { kind: 'crates', x: 146.2, z: 56.4, yaw: 0.4 }, { kind: 'crates', x: 26.6, z: 65.8, yaw: 0.6 },   // the fountain's, off its cut corner
      // (pass 250) The church square's: the cart taking the church's plate by its porch, the smashed stall on the west
      // side, a gibbet before the church front, the well on the east, a rack of nets and crates by the street: none in a row.
      { kind: 'cart', x: 58, z: 101.5, yaw: 0.3 }, { kind: 'brokenStall', x: 49, z: 95, yaw: 1.2 },
      { kind: 'gibbet', x: 51.5, z: 104.5, yaw: 0.5 }, { kind: 'well', x: 79, z: 96.5, yaw: 0.3 },
      { kind: 'rack', x: 56, z: 88, yaw: 0.6 }, { kind: 'crates', x: 83, z: 99.5, yaw: -0.5 },
      // and its life between them: two palms, a candle-seller's stall under the tower, the burnt barricade they broke through
      { kind: 'palm', x: 63, z: 105, yaw: 0.4 }, { kind: 'palm', x: 46.8, z: 97.5, yaw: 1.9 }, { kind: 'stall', x: 75, z: 103.5, yaw: -0.4 },
      { kind: 'heap', x: 66.5, z: 76.5, yaw: 0.8 },
      // the lane under the terrace: crates against a wall, the townsfolk's failed barricade by the back stair
      { kind: 'crates', x: 66, z: 59.6, yaw: 0.2 }, { kind: 'heap', x: 99, z: 59.2, yaw: 0.4 },
      // (pass 252) The cutting's lips: the cargo his rearguard crouches behind, at the road side of each outcrop.
      { kind: 'crates', x: 164.9, z: 63.5, yaw: 0 }, { kind: 'heap', x: 167.6, z: 63.4, yaw: 0 },
      { kind: 'crates', x: 171, z: 50.3, yaw: 0 }, { kind: 'heap', x: 174.4, z: 50.45, yaw: 0 },
      // The wharf's cargo, to circle and break his line: two stacks and a cart, the middle kept open.
      ...[[217, 36, 0], [239, 55, 0], [238, 32, Math.PI / 2]].map(([x, z, yaw], i) => ({ kind: i < 2 ? 'crates' : 'cart', x: WF(x, z)[0], z: WF(x, z)[1], yaw: WFy(yaw) }))]);
  const SEA = -1.6;
  const landRock = (p, top, grow = 1.5) => ({ rect: [p.rect[0] - grow, p.rect[1] + grow, p.rect[2] - grow, p.rect[3] + grow], turn: p.turn, top, kind: 'rock' });
  const harbour = {
    sea: { y: SEA, shallow: 0x52c8dc, mid: 0x2a92d4, deep: 0x1a5cae, foam: 0xffffff, mark: 0xd8f2ff, marks: 0.35, centre: [110, 10], size: 900, fade: [110, 360] },
    land: [
      { outline: [[-16, 47.5], [-16, -18], [-0.6, -18], ...COAST, [92, -9], [92, 47.5]], top: -0.03, kind: 'wall' },   // the sea wall the lower town stands on, along the quay
      // (pass 250) The hill in two steps: the lane's ground at the fountain's height, its sea side under the lane's south
      // houses; the terrace's (the church square, the street, the yard) 4 m higher, cut back round the lane, its stairs
      // and the landing, so none is buried.
      { outline: [[0, 47.5], [69.6, 47.5], [73, 46.5], [79, 43], [87, 43], [93, 45.5], [100, 46], [106, 44], [112, 41.5], [118, 39], [122, 70], [90, 76], [80, 86], [0, 86]], top: 7.9, kind: 'rock' },   // and the fountain terrace's
      { outline: [[28, 84], [44, 81.5], [61.5, 81.5], [61.5, 74.2], [69, 72.8], [75.5, 72.8], [75.5, 86.5], [82.5, 86.5], [82.5, 72.6], [86, 70.8], [94, 66.6], [104, 64.1],
        [116.3, 64.1], [116.3, 56], [117, 50], [118, 39], [126, 38], [136, 37.5], [146, 39], [154, 44], [156.5, 58], [157, 68], [151, 80], [140, 86.5], [126, 86.5],
        [118, 96], [104, 108], [86, 120], [82, 132], [34, 132], [28, 112]], top: 11.9, kind: 'rock' },
      // and under the cliff road and its stair head, one piece (pass 252: the sea's shader sees 12 shores, and the cutting
      // took two)
      { outline: hull([...turnedCorners(roadA.rect, roadA.turn), ...turnedCorners(roadB.rect, roadB.turn), ...stair.tail(0), roadB.at(15, -6), roadB.at(15, 6)]), top: 11.9, kind: 'rock' },
      // stepping down beside the harbour stair, each top under the steps at its low end (a top over them hid the flight);
      // the last with the landing
      landRock(piece(stair.at(4, 0), stair.a, 6, 6), 7.4, 1.6), landRock(piece(stair.at(10, 0), stair.a, 6, 6), 4.9, 1.6),
      { outline: hull([...landing, ...turnedCorners(landRock(piece(stair.at(16, 0), stair.a, 6, 6), 0).rect, stair.a)]), top: 2.9, kind: 'rock' },
      { outline: CUT_N, top: CUT_N_Y - 0.25, kind: 'rock' }, { outline: CUT_S, top: CUT_S_Y - 0.25, kind: 'rock' },   // the cutting's outcrops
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
  // Brann's entrance (pass 252), in the wharf's own layout (WF turns it into place): he waits on his burning ship's deck,
  // by her rail (BRANN_SHIP); as you reach the stair's foot he leaps the water onto the wharf (BRANN), facing you.
  const BRANN_SHIP = [259.5, 1.6, 44], BRANN = [235, 3, 50], BRANN_YAW = Math.atan2(219 - 235, 60 - 50);
  const turned = ({ from, to, look, lookTo, move, ...o }) => ({ ...o, from: WF3(from), to: WF3(to), look: WF3(look), ...(lookTo ? { lookTo: WF3(lookTo) } : {}),
    ...(move ? { move: { ...move, from: WF3(move.from), to: WF3(move.to), yaw: WFy(move.yaw) } } : {}) });
  return {
    ...town, id: 'corvel', alert: true, cull: true, wakeZones: true,
    name: 'Corvel, burning',
    description: 'The Pillager Captain\'s crew is sacking the river town. Fight up through the streets to him.',
    help: 'Every cleared street saves. Kick the barrels; watch the fires.',
    atmosphere, townLook, rooms, ramps, blocks, houses, props, harbour,
    bonfires: [],
    // (pass 250) The yard's back: seen up the back stair from the lane, opened from the yard.
    shortcuts: [...(town.shortcuts || []), { id: 'yard-back', gate: { x: 116.6, z: 60, along: 'z', width: 7.4 }, opensFrom: [118.5, 123, 56, 61.5] }],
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
        enemies: [foe(T, 13, 8, 64.2, S), foe(T, 9, 8, 54, S), foe(T, 25.2, 8, 68.5, 2.6), foe(RAT, 4.5, 8, 51.5, N)] },
      // (pass 250) The square on its terrace: the church's plate going onto a cart, its stall smashed, its well robbed,
      // the Brute in the open between the two stair heads, facing down them. Its barricade holds the street east.
      { id: 'cv-church', trigger: CHURCH, gate: { x: 88, z: 96, along: 1.446, width: 8.4, style: 'barricade' },
        checkpoint: { x: 92, z: 95.5, yaw: 1.97 }, might: { damage: 1.6, pace: 1.2 },
        why: 'the church robbed: its plate on a cart, its well, a stall; the Brute holds it',
        enemies: [foe(T, 60.5, 12, 98.5, -0.69), foe(T, 51.5, 12, 92.5, -0.785), foe(T, 77, 12, 93.5, 0.67), foe(B, 68, 12, 87, 3.0)] },
      { id: 'cv-loot', trigger: YARD, gate: { x: roadA.at(9.5, 0)[0], z: roadA.at(9.5, 0)[1], along: roadA.a + Math.PI / 2, width: 8.4, style: 'barricade' },
        checkpoint: { x: roadA.at(14, 0)[0], z: roadA.at(14, 0)[1], yaw: Math.PI / 2 - roadA.a }, why: 'his crew loading the town\'s silver on carts for his ship',
        enemies: [foe(T, 135.5, 12, 54, -2.68), foe(T, 133.5, 12, 70, -0.79), foe(T, 141.4, 12, 66.4, 0.79)] },
      // (pass 252) The ambush on the way down: his rearguard crouched behind the cargo at the lips of both outcrops springs
      // down round you as you come into the bend, each onto its own spot of the road (`drop`), from both sides at once; the
      // Rat stays up top and slings. Its barricade holds the stair head. Its floor is the road's (the fighters start above).
      { id: 'cv-cutting', trigger: cutting, floor: 12, gate: { x: roadB.at(15.6, 0)[0], z: roadB.at(15.6, 0)[1], along: roadB.a + Math.PI / 2, width: 8.4, style: 'barricade' },
        checkpoint: { x: roadB.at(12, 0)[0], z: roadB.at(12, 0)[1], yaw: Math.PI / 2 - roadB.a },
        why: 'his rearguard crouched behind cargo on both rocks over the bend',
        enemies: [{ ...foe(T, 164.9, CUT_N_Y, 65.9, S), behavior: 'ambush', drop: roadB.at(1, 1.5) }, { ...foe(T, 167.6, CUT_N_Y, 65.9, S), behavior: 'ambush', drop: roadB.at(4.5, 2) },
          { ...foe(T, 171, CUT_S_Y, 48, N), behavior: 'ambush', drop: roadB.at(6, -1.8) }] },
      { id: 'cv-captain', trigger: WFpoly([210, 246, 26, 65]), gate: { x: WF(222, 65.5)[0], z: WF(222, 65.5)[1], along: WA, width: 4 },
        checkpoint: { x: WF(222, 62)[0], z: WF(222, 62)[1], yaw: WFy(N) }, why: 'his ship burns, so he stands between you and yours',
        // tools/story-curve.cjs LEVEL=corvel (pass 217): a new player beats him in 3.4 tries (14/48), a skilled one in 1.5 (16/24)
        might: { damage: 1.8, pace: 1.35, health: 1.3 },
        enemies: [foe('pillagerCaptain', WF(BRANN[0], BRANN[2])[0], 3, WF(BRANN[0], BRANN[2])[1], WFy(BRANN_YAW))] },
    ],
    // Optional: a lookout never holds a barricade shut. They wake with their zone's fight.
    dispersed: [
      { behavior: 'sentry', enemy: RAT, x: 74, y: 7.5, z: 13, yaw: S, zone: 'cv-market' },     // the overlook above the market
      { behavior: 'sentry', enemy: RAT, x: 36, y: 8, z: 31, yaw: S, zone: 'cv-roofs' },         // the balcony over the steep street,
      { behavior: 'sentry', enemy: RAT, x: 42, y: 8, z: 31, yaw: S, zone: 'cv-roofs' },         // up through the stair house
      { behavior: 'sentry', enemy: RAT, x: 62, y: 17, z: 109.5, yaw: S, zone: 'cv-church' },   // the church gallery
      { behavior: 'sentry', enemy: RAT, x: 174.6, y: CUT_S_Y, z: 48.2, yaw: N - 0.3, zone: 'cv-cutting', notice: 10 },   // the cutting's south outcrop:
      // it sees only into the cutting (notice 10), so it never wakes the rearguard from the road above
    ],
    // The arena kit (js/arena-kit.js), each at its floor's height.
    kickables: [
      { id: 'street-1', at: [30, -2] }, { id: 'street-2', at: [30, 2] }, { id: 'street-3', at: [33, 0.5] },
      { id: 'fountain-1', at: [7, 56], y: 8 }, { id: 'fountain-2', at: [21, 67], y: 8 }, { id: 'fountain-3', at: [24, 57.5], y: 8 },
      { id: 'church-1', at: [54, 98], y: 12 }, { id: 'church-2', at: [66, 84], y: 12 }, { id: 'church-3', at: [80, 90], y: 12 },
      ...[[213, 29], [243, 29], [243, 61], [213, 48]].map(([x, z], i) => ({ id: `pitch-${i + 1}`, at: WF(x, z), y: 3 })),
    ],
    ropes: [{ id: 'washing-line', from: [3, 50], to: [26, 69], y: 8, height: 5.5 }],
    shifts: [
      { id: 'market-falls', at: { zone: 'cv-market', time: 12 }, warn: 3,
        hazards: [{ id: 'market-east', rect: [70, 80.6, -19, 10], dps: 14 }] },
      { id: 'tower-falls', at: { zone: 'cv-church', time: 20 }, warn: 3,
        hazards: [{ id: 'tower-front', rect: [68, 80, 98, 107], y: 12, dps: 14 }] },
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
      sail: { id: 'cv-sail', ship: 'brig', distance: 110, shots: [
        // From the wharf, the player at the helm kept near the frame's middle as she gathers way (pass 234).
        { time: 2.8, from: [206, 9, 52], to: [208, 8.6, 53], look: [218, 5, 69], lookTo: [226, 5, 69] },
        { time: 3.4, from: [190, 17, 62], to: [191, 17.6, 63], look: [246, 5, 70], lookTo: [290, 5, 71] },
        // (pass 252) Out at sea ahead of her, looking back: she runs out under full sail, Corvel burning behind.
        { time: 2.8, from: [352, 6.5, 50], to: [354, 7.4, 53], look: [298, 7, 69], lookTo: [326, 8, 69] },
      ].map(({ from, to, look, lookTo, ...o }) => ({ ...o, from: WF3(from), to: WF3(to), look: WF3(look), ...(lookTo ? { lookTo: WF3(lookTo) } : {}) })) },
      cutscenes: [
        // 01: he sees you. His ship burning off the wharf; on the wharf by your ship, then across the town to the lower
        // gate where you stand.
        // (pass 252) He is on his own burning ship, at her rail: he leaps for the wharf only when you get there.
        { id: 'cv-opening', at: 'start', cast: 'cv-captain', shots: [
          ...[{ time: 2.6, from: [292, 9, 12], to: [288, 8, 18], look: [262, 4, 42], lookTo: [258, 4, 44] },
            { time: 3.2, from: [251, 4.4, 47.5], to: [252.2, 4, 47], look: [259.5, 4.2, 44], lookTo: [259.5, 4.5, 44], line: 'Everything that shines is mine!',
              move: { from: BRANN_SHIP, to: BRANN_SHIP, yaw: W } }].map(turned),
          { time: 2.6, from: [1, 4.2, -3.4], to: [7, 3.2, 0.6], look: [30, 1.6, 0], lookTo: [40, 1.6, 0] },
        ] },
        // 04: the ambush. The alley turns; the yard behind it is the Brute's.
        { id: 'cv-ambush', trigger: [20, 22, 22, 27], shots: [
          { time: 3, from: [19.5, 6.4, 27], to: [18.5, 6, 24], look: [17, 5.2, 15], lookTo: [17, 5.6, 16], line: 'Brute! Leave some for us!' },
        ] },
        // 06b: the cutting (pass 252). Round the bend the road runs between two outcrops; something moves on top of them.
        { id: 'cv-cutting', trigger: cuttingCue, shots: [
          { time: 2.4, from: [...roadA.at(13.5, 1), 14.4], to: [...roadA.at(14.8, 0.6), 14.2], look: [...roadB.at(6, 0), 14.8], lookTo: [...roadB.at(7, 0), 15.2],
            line: 'Up, lads! Nobody bothers the Captain!' },
        ].map(({ from, to, look, lookTo, ...o }) => ({ ...o, from: [from[0], from[2], from[1]], to: [to[0], to[2], to[1]], look: [look[0], look[2], look[1]], lookTo: [lookTo[0], lookTo[2], lookTo[1]] })) },
        // 07: his entrance (pass 252). From the wharf: him at his burning ship's rail, looking your way; he leaps the water
        // in one bound and lands on the planks in a crouch, dust and a shake; he stands up, the bill toward your ship. Each
        // camera out over the open planking or the water, never into a wall. It ends with you off the stair's foot, facing
        // him, so his fight opens on him, not the stair's wall (pass 237).
        { id: 'cv-captain', trigger: landing, cast: 'cv-captain', then: { at: WF(224, 57), yaw: WFy(Math.atan2(BRANN[0] - 224, BRANN[2] - 57)) }, shots: [
          { time: 2.2, from: [240, 6.8, 46.5], to: [242, 6.4, 46], look: [259.5, 3.6, 44], lookTo: [259.5, 3.9, 44], line: 'Ha! A ship that floats!',
            move: { from: BRANN_SHIP, to: BRANN_SHIP, yaw: W } },
          { time: 1.5, from: [238, 7, 33.5], to: [237, 6.6, 35], look: [252, 9.5, 45.5], lookTo: [238, 6, 49.5],
            move: { from: BRANN_SHIP, to: BRANN, arc: 6.5, yaw: Math.atan2(BRANN[0] - BRANN_SHIP[0], BRANN[2] - BRANN_SHIP[2]), pose: 'leap' } },
          { time: 0.7, from: [229.6, 3.9, 53.2], to: [229.8, 4, 53], look: [235, 4.4, 50], lookTo: [235, 4.8, 50],
            move: { from: BRANN, to: BRANN, yaw: BRANN_YAW, pose: 'crouch' } },
          { time: 2.4, from: [229.8, 4, 53], to: [230.6, 4.4, 52.5], look: [235, 4.8, 50], lookTo: [235, 5.4, 50], line: 'Nice ship. I\'ll take her!',
            move: { from: BRANN, to: BRANN, yaw: BRANN_YAW } },
        ].map(turned) },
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
