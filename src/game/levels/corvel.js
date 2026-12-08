// Moved from js/levels/corvel.js by tools/migrate/to-modules.mjs.
import { hullDeckOutline, insideRooms, polyBounds, rectAnd, turnedCorners } from '../helpers.js';
import { CONFIG } from '../config.js';
import { ARENA } from './arena.js';
import { STORY_GREYBOX_B, STORY_LEVELS } from './story-greybox.js';
import { CORVEL_FOES } from './corvel-foes.js';
import { late } from '../late.js';
// ============================================================================
// Corvel, burning: the Captain's island, the Story's first level (PLAN S4; Aleix's rebuild of 2026-12-04,
// docs/level1-rebuild.md; plan and log docs/level1-rebuild-progress.md)
// ============================================================================
// (pass 310) Rebuilt big: about three times the old town's walkable ground (passes 264-306, in git history), in open
// places joined by wide ways, one linear road (Aleix: "this is now a linear game"). x east, z north. The walk:
//   The beach (y 0)        you land on a wide beach at the island's south-west; across the bay the town burns on its
//                          hill and Brann's ship lies at the end of the stone pier.
//   The fish quay (y 0)    north along the bay's west side, 20 m wide.
//   The market (y 0)       at the bay's head, open to the water.
//   The terrace (y 6)      up a 14 m stair from the market's north side.
//   The town square (y 6)  the burning town round it; the first lantern where the street climbs out of it.
//   The street (y 6 to 12) east, a long climb.
//   The church square (y 12) the elite's arena; its bell tower comes down in the fight.
//   The cliff road (y 12 to 16) south along the east arm, a causeway over the shore.
//   The fort (y 16)        the harbour fort on the headland: the level's one fight of three.
//   The pier stair (y 16 to 3) and the stone pier into the bay: the second lantern at the gangway.
//   His ship (y 5)         Brann on his deck at sunset.
// Fight places are named spots (`SPOTS`); who stands in them is pass 311's `CORVEL_FOES` (js/levels/corvel-foes.js),
// keyed by spot id, with plain stand-ins here until it lands. Every spot keeps room for 1-3 big foes and the camera.
// Loaded after js/levels/corvel-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS), before
// js/data/levels.js.
const CORVEL = (() => {
  // The town's own air and house kit (until pass 373 taken from the old road's Burning Town, now gone): what look C
  // (pass 263-284) keeps of it below.
  const townAir = { dust: 0.1, debris: 0.1 };
  const town = { townLook: { patterns: ['ends', 'cross', 'rail'], oriels: 0.4, dormers: 0.45 } };
  const dayAir = { ...townAir,
    background: 0x6f9ccb, fog: 0x6f9ccb, fogDensity: 0.0022,   // (darkening, 2026-12-09) the noon blue dimmed to dusk; (pass 229) thinner: the harbour is seen across the water
    moon: { color: 0xfff0d8, intensity: 3.4, position: [40, 62, 26] }, ambient: { color: 0x96a4c4, intensity: 1.35 },
    hemi: { sky: 0x84aed8, ground: 0x6a4c30, intensity: 0.7 }, exposure: 0.6, rim: 0xfff0c0,   // (pass 263) less fill, so shadows keep their bands
    // (pass 276) exposure 0.9 to 0.6: Aleix, 2026-12-04, "too much
    // brightness all over the map, icons, UI, and enemy glowing weapons were not easily visible". tools/brightness-check.cjs.
    grade: { shadowTint: [0.84, 0.9, 1.16], highlightTint: [1.05, 1.0, 0.92], saturation: 1.2 },
    sky: { zenith: 0x2458a8, sun: 0xfff2c8, sunDir: [0.6, 0.55, 0.2] }, embers: 0.6,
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
  const C0 = Math.cos, S0 = Math.sin, r3 = v => Math.round(v * 1000) / 1000, E = Math.PI / 2;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  // ---- The house kit, as js/levels/corvel.js draws its town (pass 264) ----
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

  // ---- The places, in the order you walk them (each outline counter-clockwise; an edge per side) ----
  const BEACH = [[-30, -104], [-10, -112], [20, -112], [40, -104], [46, -90], [44, -70], [40, -62], [24, -60], [0, -62], [-22, -70], [-32, -86]];
  const QUAY = [[24, -60], [40, -62], [44, -40], [46, -10], [48, 2], [22, 4], [20, -30]];
  const MARKET = [[22, 4], [48, 2], [70, 4], [95, 8], [100, 22], [96, 42], [72, 46], [58, 46], [30, 42], [18, 24]];
  const STAIR_T = [58, 72, 46, 58];                                       // the town stair, 14 m wide (0 to 6)
  const TERRACE = [[58, 58], [72, 58], [84, 60], [84, 72], [48, 72], [46, 60]];
  const SQUARE = [[48, 72], [84, 72], [104, 76], [104, 80], [104, 94], [96, 108], [72, 112], [48, 108], [36, 94], [38, 80]];
  const STREET = [104, 140, 80, 94];                                      // the street's climb, 14 m wide (6 to 12)
  const CHURCH = [[140, 80], [150, 68], [182, 64], [196, 64], [204, 92], [196, 114], [172, 120], [150, 112], [140, 94]];
  const ROAD = [182, 196, 20, 64];                                        // the cliff road, 14 m wide (16 at its south end, 12 at its north)
  const FORT = [[170, -62], [220, -64], [226, -30], [220, 0], [204, 20], [196, 20], [182, 20], [168, 4], [166, -32], [166, -52]];
  const PIER_STAIR = [137, 166, -52, -32];                                // down from the fort to the pier, 20 m wide (3 to 16)
  const PIER = [[100, -52], [137, -52], [137, -32], [118, -30], [100, -36], [100, -41], [100, -47]];
  const GANGWAY = [94, 100, -47, -41];                                    // onto his deck (3 to 5)
  const DECK = [80, 94, -66, -22];                                        // his ship's deck, 14 by 44 m, alongside the pier's end (its bounds)
  // His ship (js/sea-dress.js draws her), her bow south to the open sea. (pass 364, Aleix's note 8: "be careful with the
  // ship arena, there are bugs") Her deck is her hull's, not a rect: the rect's bow corners stood 2 m out over the sea.
  const SHIP = { id: 'brann-ship', room: 'deck', at: [87, -44], yaw: r3(Math.PI), len: 50, beam: 15, deck: 5, mast: 26, mastAt: 0.36, gangGap: [-3.4, 3.4] };   // gangGap: her band's gap where the gangway (z -47..-41) comes aboard
  const HOUSE = [80.7, 93.3, -23.1, -19.5], HOUSE_T = 0.083;              // her stern house (sea-dress: B * 0.84 wide, 3.6 deep, 2.3 m in), the deck ending at its face
  const poly = r => [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]];

  // (pass 386, STATE Broken) railGuard: every rail here stands over a drop (the shore under the cliff road, the sea
  // under the pier, the gangway and the deck), and a jump cleared the 0.9 m rail: bodies meet it 3 m higher, unseen.
  const W_ = 'wall', R_ = 'rail', O_ = 'open', railHeight = 0.9, railGuard = 3;
  const sand = { floor: 0xb89a6c, wall: 0x9a7a54, ground: 'sand' }, quayStone = { floor: 0x6d6250, wall: 0x8f826c }, cobble = { floor: 0x635846, wall: 0x8f826c };
  const stone = { floor: 0x5a5146, wall: 0x8f826c }, fortStone = { floor: 0x5e5a52, wall: 0x7a766c }, plank = { floor: 0x9a6a40 };
  const room = (id, outline, y, look, edges, o = {}) => ({ id, outline, ...(y ? { y } : {}), open: true, ...look, edges, railHeight, railGuard, ...o });
  const rooms = [
    room('beach', BEACH, 0, sand, [R_, R_, R_, R_, R_, R_, O_, W_, W_, W_, R_], { height: 7 }),
    room('quay', QUAY, 0, quayStone, [O_, R_, R_, R_, O_, W_, W_], { height: 6 }),
    room('market', MARKET, 0, { ...cobble, floor: 0x7a6a52 }, [O_, R_, R_, R_, W_, W_, O_, W_, W_, W_], { height: 6, light: 0xffb070 }),   // (pass 329) paler stones and a warm fill: the player reads against them
    room('terrace', TERRACE, 6, stone, [O_, R_, W_, O_, W_, R_], { height: 6 }),
    room('town-square', SQUARE, 6, cobble, [O_, W_, W_, O_, W_, W_, W_, W_, W_, W_], { height: 6 }),
    room('church-square', CHURCH, 12, cobble, [W_, W_, O_, W_, W_, W_, W_, W_, O_], { height: 6 }),
    room('fort', FORT, 16, fortStone, [W_, W_, W_, W_, W_, O_, W_, W_, O_, W_], { height: 7, battlements: true }),
    room('pier', PIER, 3, quayStone, [R_, O_, R_, R_, R_, O_, R_], { height: 4 }),
    // His ship's deck (js/sea-dress.js draws her): her gunwale the rail, her mainmast a pillar.
    { id: 'deck', outline: hullDeckOutline(SHIP, { inset: 0.25, half: 7, t0: HOUSE_T, t1: 0.94 }), y: 5, open: true, unseen: true, height: 8, edges: R_, railHeight, railGuard,   // the gangway still joins: a rail opens where a floor meets it
      pillars: [[87, -62, 0.8], [87, -25.9, 1.0, 1.9]], floor: 0xa07850 },   // her mainmast; her wheel (the helm, story.helm), solid to its top (pass 364)
  ];
  const ramps = [
    { id: 'town-stair', rect: STAIR_T, axis: 'z', from: 0, to: 6, stairs: true, height: 6, ...stone },
    { id: 'street', rect: STREET, axis: 'x', from: 6, to: 12, height: 6, edges: { n: W_, s: W_ }, ...stone },
    { id: 'cliff-road', rect: ROAD, axis: 'z', from: 16, to: 12, height: 4, edges: { e: R_, w: R_ }, railHeight, railGuard, ...stone },
    { id: 'pier-stair', rect: PIER_STAIR, axis: 'x', from: 3, to: 16, stairs: true, height: 6, edges: { n: R_, s: R_ }, railHeight, railGuard, ...fortStone },
    { id: 'gangway', rect: GANGWAY, axis: 'x', from: 5, to: 3, height: 3, edges: { n: R_, s: R_ }, railHeight, railGuard, ...plank },
  ];
  // (pass 364) Her stern house, solid: the camera sat inside it (its boom stopped only at the rail behind it). Drawn by
  // sea-dress, so unseen here.
  const blocks = [{ rect: HOUSE, y0: 5, y1: 7.1, unseen: true }];

  // ---- Houses: each place's sides fronted (the kit Corvel drew its town with, pass 264) ----
  const towerAt = ([x, z], s, eaves, o = {}) => ({ kind: 'tower', rect: [x - s, x + s, z - s, z + s], eaves, ...o });
  const church = { rect: [164, 180, 120.4, 132], eaves: 11, ridge: 'x', y: 11.9 };
  const bellTower = towerAt([204, 110], 3.2, 21, { y: 11.9, burning: true });
  // its corner towers and the gate's two, either side of where the cliff road comes in
  const fortTowers = [...[[166, -66], [224, -68], [230, 0], [162, 6]].map(p => towerAt(p, 4, 9, { y: 15.9 })),
    ...[[177, 24.6], [201, 24.6]].map(p => towerAt(p, 4, 25, { y: -0.1 }))];   // the gate's rise from the shore below the causeway
  const solid = [...rooms.map(R => ({ outline: R.outline, rect: R.rect, turn: R.turn, y: R.y || 0 })),
    ...ramps.map(R => ({ rect: R.rect, y: Math.min(R.from, R.to), ramp: true }))];
  const fixed = [church, bellTower, ...fortTowers];
  const houses = [...fixed, ...fit([
    ...around([[0, -62], [-22, -70]], [5, -85], 7, [6, 5], [5, 6]),                                          // fishers' huts over the beach
    // the quay's sheds, low (pass 310b): from the beach the town on its hill shows over them
    ...around([[22, 4], [20, -30], [24, -60]], [32, -30], 7, [6, 7, 5.5], [4.6, 5.4, 5]),
    ...around([[18, 24], [30, 42], [58, 46]], [58, 22], 10, [6, 5, 7, 5.5], [9, 10.5, 8, 11], { burning: true }),
    ...around([[72, 46], [96, 42], [100, 22]], [62, 22], 10, [6, 7, 5], [10, 8.5, 9.5]),
    ...around([[84, 60], [84, 72]], [66, 64], 7, [6], [9]), ...around([[48, 72], [46, 60]], [66, 64], 7, [6], [9.5]),
    ...around([[84, 72], [104, 76]], [72, 92], 9, [6, 5.5], [10, 9]),
    ...around([[104, 94], [96, 108], [72, 112], [48, 108], [36, 94], [38, 80], [48, 72]], [72, 92], 10, [6, 7, 5.5, 6.5], [10.5, 9, 12, 9.5], { burning: true }),
    ...around([[104, 94], [140, 94]], [122, 87], 9, [6, 7, 5.5], [9, 10, 8.5]), ...around([[104, 80], [140, 80]], [122, 87], 9, [6.5, 5.5], [10, 9]),
    ...around([[140, 80], [150, 68], [182, 64]], [172, 92], 9, [6, 7, 5.5], [9.5, 10.5, 9]),
    ...around([[204, 92], [196, 114], [172, 120], [150, 112], [140, 94]], [172, 92], 9, [6, 6.5, 5.5], [10, 9, 11], { burning: true }),
  ], solid, fixed)];

  const props = [
    // The beach: what washed up and what the raiders left as they came ashore.
    // (pass 347) a ketch wrecked on the east shore, her open side to the landing; the raiders' longboats drawn up on the sand
    { kind: 'wreck', x: 38, z: -86, yaw: 0.3 }, { kind: 'beachedBoat', x: 15, z: -91, yaw: -0.5 }, { kind: 'beachedBoat', x: 27, z: -72, yaw: 0.9 },
    { kind: 'boulders', x: -20, z: -96, yaw: 0.4 }, { kind: 'nets', x: -6, z: -66, yaw: 0.1 },
    { kind: 'crates', x: 12, z: -66, yaw: 0.3 }, { kind: 'barrels', x: -14, z: -72, yaw: 0.7 },
    { kind: 'rack', x: -24, z: -82, yaw: 1.2 }, { kind: 'crates', x: 35, z: -77, yaw: 0.9 }, { kind: 'palm', x: -20, z: -78 }, { kind: 'palm', x: 2, z: -64 },
    // (pass 450, tools/camera-walk.cjs) a low rock at the foot of the beach wall's end, where the way turns up onto the quay: a
    // walk hugging that corner put the wall on the boom's line and hid him; round the rock, under his head, the camera keeps the
    // beach behind him (barrels there, taller than his head, crushed the boom onto him as he passed)
    { kind: 'boulders', x: 25, z: -61, yaw: 0 },
    // The quay: the catch and the cargo.
    { kind: 'crane', x: 41, z: -36, yaw: E }, { kind: 'crates', x: 38, z: -18, yaw: 0.2 }, { kind: 'cart', x: 26, z: -40, yaw: 1.3 },
    { kind: 'nets', x: 25, z: -12, yaw: 1.4 }, { kind: 'barrels', x: 40, z: -52, yaw: 0.4 }, { kind: 'heap', x: 26, z: -2, yaw: 0.2 },
    // The market: stalls round a well, some burning.
    { kind: 'awningStall', x: 40, z: 30, yaw: 2.2, color: 0 }, { kind: 'awningStall', x: 82, z: 32, yaw: Math.PI + 0.25, color: 1 },
    { kind: 'awningStall', x: 86, z: 12, yaw: -0.15, color: 2 }, { kind: 'brokenStall', x: 34, z: 14, yaw: 0.9 }, { kind: 'well', x: 48, z: 30 },
    { kind: 'cart', x: 74, z: 10, yaw: 0.7 }, { kind: 'loot', x: 52, z: 12, yaw: 0.6 }, { kind: 'barrels', x: 92, z: 26, yaw: 0.4 }, { kind: 'palm', x: 28, z: 34 },
    // The terrace and the square.
    { kind: 'crates', x: 80, z: 62, yaw: 0.3 }, { kind: 'heap', x: 50, z: 64, yaw: 0.6 },
    { kind: 'well', x: 54, z: 100 }, { kind: 'gibbet', x: 46, z: 98, yaw: 0.5 }, { kind: 'cart', x: 92, z: 100, yaw: -0.2 }, { kind: 'brokenStall', x: 56, z: 84, yaw: 1.1 },
    { kind: 'awningStall', x: 84, z: 104, yaw: -1.9, color: 3 }, { kind: 'barrels', x: 42, z: 86, yaw: 1.3 }, { kind: 'loot', x: 96, z: 84, yaw: 0.3 },
    // The church square: the church's plate on carts.
    { kind: 'cart', x: 160, z: 108, yaw: -0.4 }, { kind: 'loot', x: 186, z: 76, yaw: 0.3 }, { kind: 'crates', x: 150, z: 82, yaw: 0.2 }, { kind: 'palm', x: 196, z: 80 },
    // The fort: its guns along the sea walls, muzzles out; powder, shot and a crane over the wall.
    ...[-52, -40, -28, -16].map(z => ({ kind: 'cannon', x: 219.5, z, yaw: E })), ...[180, 192, 204].map(x => ({ kind: 'cannon', x, z: -59.5, yaw: r3(Math.PI) })),
    { kind: 'barrels', x: 214, z: -46, yaw: 0.2 }, { kind: 'crates', x: 214, z: -22, yaw: 0.5 }, { kind: 'heap', x: 186, z: -54, yaw: 0.2 },
    { kind: 'rack', x: 174, z: -36, yaw: 1.5 }, { kind: 'cart', x: 206, z: 10, yaw: 2.2 }, { kind: 'loot', x: 180, z: -8, yaw: 0.4 },
    { kind: 'barrels', x: 176, z: -54, yaw: 0.3 }, { kind: 'crates', x: 214, z: -56, yaw: 0.2 }, { kind: 'boulders', x: 218, z: -18, yaw: 0.6 },
    { kind: 'crane', x: 212, z: 6, yaw: Math.PI }, { kind: 'cart', x: 178, z: 4, yaw: 0.6 }, { kind: 'crates', x: 172, z: -20, yaw: 1.1 }, { kind: 'heap', x: 206, z: -40, yaw: 0.4 },
    // The pier: his crew's last loads.
    { kind: 'crates', x: 128, z: -49, yaw: 0.3 }, { kind: 'barrels', x: 110, z: -49, yaw: 0.2 }, { kind: 'loot', x: 122, z: -34, yaw: 0.5 },
  ].map(p => ({ ...p, ...(p.y === undefined && p.x > 140 && p.z > 60 ? { y: 12 } : {}), ...(p.y === undefined && p.x > 160 && p.z < 20 ? { y: 16 } : {}),
    ...(p.y === undefined && p.z > 56 && p.x < 104 ? { y: 6 } : {}), ...(p.y === undefined && p.x > 100 && p.x < 137 && p.z < -28 ? { y: 3 } : {}) }));

  // ---- The sea, the land and the ships ----
  const SEA = -1.6;
  const ISLAND = [[-34, -104], [-12, -114], [22, -114], [42, -106], [48, -90], [46, -70], [46, -40], [48, -10], [50, 0], [70, 2], [96, 6], [102, 20],
    [130, 40], [160, 40], [178, 10], [162, -30], [162, -56], [175, -68], [226, -70], [236, -30], [230, 12], [214, 40], [214, 90], [204, 132], [100, 132],
    [20, 122], [8, 60], [12, 20], [14, -30], [-24, -58], [-36, -88]];
  // (pass 310b, PLAN "A more organic world") The coast drawn from ISLAND's corners, each side cut into ~9 m pieces pushed
  // out to sea by 0 to 6 m of smooth noise: coves and points, never into the land (so no floor ever hangs over water).
  const coast = pts => pts.flatMap((p, i) => {
    const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), n = Math.max(1, Math.round(len / 9));
    const ox = dz / len, oz = -dx / len;   // outward, for a counter-clockwise outline
    return Array.from({ length: n }, (_, k) => {
      const t = k / n, x = p[0] + dx * t, z = p[1] + dz * t, w = k ? 3 + 1.8 * S0(x * 0.11 + z * 0.07) + 1.2 * S0(x * 0.23 - z * 0.19 + 1.3) : 0;
      return [r3(x + ox * w), r3(z + oz * w)];
    });
  });
  // (pass 329) The hills' faces drawn the same way: each side cut into ~6 m pieces pushed out 0 to 4 m (never in, so no
  // floor on top ever loses its ground), a piece held back where it would come within 2 m of a lower floor or stair
  // (rooms and ramps, `solid`), so a face over the market or the pier stair stays where it was.
  const inPoly = (P, x, z) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) k = !k; } return k; };
  const lowerNear = (x, z, top) => solid.some(s => s.y < top - 1 && [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([a, b]) => s.rect
    ? x + a >= s.rect[0] && x + a <= s.rect[1] && z + b >= s.rect[2] && z + b <= s.rect[3] : s.outline && inPoly(s.outline, x + a, z + b)));
  const cliff = (pts, top) => pts.flatMap((p, i) => {
    const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz), n = Math.max(1, Math.round(len / 6));
    const ox = dz / len, oz = -dx / len;
    return Array.from({ length: n }, (_, k) => {
      const t = k / n, x = p[0] + dx * t, z = p[1] + dz * t;
      let w = k ? 1.6 + 1.4 * S0(x * 0.17 + z * 0.11 + 2.1) + 1 * S0(x * 0.31 - z * 0.23) : 0;
      while (w > 0.3 && lowerNear(x + ox * w, z + oz * w, top)) w *= 0.5;
      return [r3(x + ox * (w > 0.3 ? w : 0)), r3(z + oz * (w > 0.3 ? w : 0))];
    });
  });
  const HILL6 = [[12, 46], [58, 46], [58, 58], [72, 58], [72, 46], [100, 46], [140, 56], [140, 130], [30, 130], [10, 80]];
  const HILL12 = [[140, 56], [182, 56], [196, 56], [210, 80], [206, 130], [140, 130]];
  const HILL16 = [[166, -66], [226, -68], [234, -30], [228, 10], [208, 22], [168, 22], [166, 6]];
  const under = (rect, top, grow = 0) => ({ rect: [rect[0] - grow, rect[1] + grow, rect[2] - grow, rect[3] + grow], top, kind: 'rock' });
  const harbour = {
    sea: { y: SEA, shallow: 0x52c8dc, mid: 0x2a92d4, deep: 0x1a5cae, foam: 0xffffff, mark: 0xd8f2ff, marks: 0.35, centre: [100, -40], size: 1000, fade: [160, 420] },
    land: [
      { outline: coast(ISLAND), top: -0.03, kind: 'rock' },
      { outline: cliff(HILL6, 5.9), top: 5.9, kind: 'rock' }, { outline: cliff(HILL12, 11.9), top: 11.9, kind: 'rock' }, { outline: cliff(HILL16, 15.9), top: 15.9, kind: 'rock' },
      under([116, 128, 80, 94], 7.8, 1), under([128, 140, 80, 94], 9.8, 1),                       // under the street's climb
      { rect: [178, 200, 32, 50], top: 11.9, kind: 'rock' }, under([182, 196, 18, 36], 14.0, 4),   // the cliff road's causeway (under the road, which is above it here; its cap ends short of the hill's)
      { rect: [137, 153, -53, -31], top: 2.9, kind: 'rock' }, under([152, 166, -52, -32], 9.2, 1),   // under the pier stair (its west edge is the pier's: no shared plane)
      { rect: [99, 136.9, -53, -30], top: 2.9, kind: 'wall' },                                     // the stone pier
    ],
    ships: [
      { ...SHIP,   // (pass 329) her mast far forward (mastAt), behind Brann (z -62): mid-deck it stood between the camera and him
        hull: 0x3a2418, wale: 0x7a2a1a, trim: 0xc89a3a, castle: 0x4a2a1c,
        sail: 0x2a2420, stripe: 0x7a1a14, flag: 0x1a1414, window: 0xff8a3c, spar: 0x2a1e16, rope: 0x2a1e16 },
    ],
    boats: [[24, -116, 0.5], [-6, -118, 2.2], [44, -112, -0.8], [60, -20, -0.3], [104, 10, 1.1], [120, -60, 0.4]],   // your rowboat at the beach; the town's, adrift
    fires: [[-430, 60, 22, 8], [70, 112, 14, 9], [40, 100, 14, 7], [100, 104, 14, 8], [40, 36, 8, 6], [172, 128, 24, 9], [204, 110, 30, 7], [124, 100, 18, 6]],
    islands: [[-330, -200, 70, 22, 34, 0.45], [-120, -320, 90, 26, 40, 0.35], [130, -340, 60, 18, 30, 0.5], [380, -160, 80, 24, 36, 0.42], [400, 120, 70, 20, 30, 0.5], [-200, 60, 60, 18, 30, 0.5]],
    clouds: [[-80, 70, -290, 170, 0], [150, 82, -310, 180, 1], [-260, 66, -60, 150, 2], [360, 86, 170, 150, 3], [40, 92, -240, 130, 4], [-240, 80, 140, 140, 5]],
    colors: { wall: 0x8a7e68, weed: 0x3e6a4a, coping: 0xa0947c, rock: 0xa88458, rock2: 0x967048, rock3: 0xb89464, grass: 0x5a8a54,
      plank: 0x9a6a40, plank2: 0x8a5c36, plank3: 0xa8764a, dark: 0x3a2416, pile: 0x5a3a24, beam: 0x6a4428, bollard: 0x3a3430, post: 0x6a4428, rope: 0xc8a870,
      port: 0x2a1c14, boat: 0x7a5434, boatSeat: 0xa8764a, wheel: 0x8a5430, island: 0x3e6a4a, islandTop: 0x5a8a54,
      charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
  };

  // ---- Fight spots (pass 311 fills them: CORVEL_FOES[id]) ----
  // y the floor's height there; from: where the player comes in (foes face it); way: the way on, lit once the spot is won;
  // lantern (pass 409, the checkpoints: VISION, one in the middle and one right before the boss): where a death brings you
  // back once it is lit, its post on the way on (js/world.js levelLanterns). The market's, the church square's and the
  // fort's checkpoints (passes 338-348) went with the flasks: rally heals between them.
  const SPOTS = [
    { id: 'beach', at: [5, -80], y: 0, r: 14, trigger: BEACH, from: [-4, -94], way: { x: 32, z: -61, along: 'x', width: 16 } },
    { id: 'quay', at: [32, -30], y: 0, r: 10, trigger: QUAY, from: [32, -58], way: { x: 35, z: 3, along: 'x', width: 24 } },
    { id: 'market', at: [60, 20], y: 0, r: 16, trigger: MARKET, from: [35, 6], way: { x: 65, z: 47, along: 'x', width: 14 } },
    { id: 'stair-head', at: [65, 64], y: 6, r: 10, trigger: TERRACE, from: [65, 56], way: { x: 66, z: 72, along: 'x', width: 30 } },
    { id: 'square', at: [65, 90], y: 6, r: 18, trigger: SQUARE, from: [66, 74], way: { x: 104, z: 87, along: 'z', width: 14 },
      lantern: { x: 108, z: 89.5, yaw: E } },   // (pass 457, note 6) nearer the climb out of the square: the walk went by 6.5 m off
    { id: 'elite', at: [172, 92], y: 12, r: 20, trigger: CHURCH, from: [142, 87], way: { x: 189, z: 64, along: 'x', width: 14 } },
    { id: 'cliff', at: [189, 38], y: 14.36, yAt: z => r3(16 - 4 * (z - 20) / 44), r: 12, trigger: poly(ROAD), from: [189, 62], way: { x: 189, z: 21, along: 'x', width: 14 } },
    { id: 'fort', at: [195, -24], y: 16, r: 20, trigger: FORT, from: [189, 16], way: { x: 166, z: -42, along: 'z', width: 20 } },
    { id: 'dock', at: [124, -42], y: 3, r: 12, trigger: PIER, from: [136, -42], way: { x: 101, z: -44, along: 'z', width: 13 },   // (pass 348) the pier's end, wide of the gangway: on it, its bowls hid the player from a camera beside him (tools/camera-walk.cjs)
      lantern: { x: 104, z: -44, yaw: r3(-E) } },
  ];
  // Stand-ins until pass 311's file lands: its sizes (beach 1, quay 1, market 2, stair-head 1, square 2 | elite 1 | cliff 2, fort 3, dock 2).
  const STAND_IN = { beach: 1, quay: 1, market: 2, 'stair-head': 1, square: 2, elite: 1, cliff: 2, fort: 3, dock: 2 };
  const fill = typeof CORVEL_FOES !== 'undefined' ? CORVEL_FOES : {};
  const zoneOf = S => {
    const F = fill[S.id] || { foes: Array.from({ length: STAND_IN[S.id] }, () => ({ enemy: S.id === 'elite' ? 'pillagerBrute' : 'torchboy' })) };
    const n = F.foes.length, toward = r3(face(S.at[0], S.at[1], S.from));
    const enemies = F.foes.map((f, i) => {
      const off = (i - (n - 1) / 2) * 3.2;   // side by side across the way in, centred on the spot
      // `at`: [across, deep] m from the spot in its own frame (pass 364, Aleix's note 7: "one might stand in front of the
      // other"): across the way in, and deeper away from it. In the world's x and z a pair set side by side for one way in
      // stood one behind the other for another (the market's, the dock's, Odo's).
      const [a, d] = f.at || [off, 0], dx = r3(S0(toward + E) * a - S0(toward) * d), dz = r3(C0(toward + E) * a - C0(toward) * d);
      const x = r3(S.at[0] + dx), z = r3(S.at[1] + dz), { enemy, at: _, yaw, ...o } = f;
      return { enemy, spawn: { x, y: S.yAt ? S.yAt(z) : S.y, z, yaw: yaw !== undefined ? yaw : r3(face(x, z, S.from)) }, ...o };
    });
    const { foes: _f, might, why, ...extra } = F;   // anything else pass 311 sets (a view) rides on the zone
    return { id: `cv-${S.id}`, might: might || { damage: 0.7 }, view: { distance: S.r >= 16 ? 1.2 : 1 }, trigger: S.trigger, way: S.way,
      ...(S.lantern ? { lantern: S.lantern } : {}), ...(S.y >= 12 && S.id !== 'cliff' ? { floor: S.y } : {}),
      why: why || `stand-in foes at the ${S.id} until pass 311's are placed`, ...extra, enemies };
  };
  // (pass 455, Aleix: "Don't spam cutscenes everywhere") No scene before a fight: the foes' pans (pass 311's `intro`)
  // are cut, and a fight starts as the player walks into it. Corvel's scenes: the opening, the first lantern, Brann's
  // entrance and Gemini (STORY.md "How it is told").
  const BRANN = [87, 5, -55];
  const brannZone = { id: 'cv-brann', might: { damage: 0.7, pace: 1.6, health: 1.2, rest: 0.55, chain: 0.85, fires: false }, view: { distance: 1.25 },
    trigger: poly(DECK), floor: 5, way: { x: 87, z: -60, along: 'x', width: 10 },
    approach: [95.5, -46.5, -2.4],   // (pass 366) the tools' way into his fight (tools/level-way.cjs): on the gangway, facing him
    // (pass 364, moved into the data by pass 366) his deck as tools/glitch-sweep.cjs --zone roams it: the room, where the player
    // walks in from (the entrance plays on the way), the way over it ([x, z, 1]: a point at or past a rail), the gangway's gap
    ground: { room: 'deck', from: [99, -44], gap: [93, 101, -47.5, -40.5], way: [
      [92.5, -44], [89.6, -58.5], [89.6, -64.6], [84.4, -64.6], [84.4, -59.4], [89.6, -59.4],   // up the gangway, round the mast
      [87, -66, 1], [80, -66, 1], [80, -44, 1], [80, -22, 1], [87, -22, 1], [89.2, -24.4], [89.2, -27.2], [87, -27.2], [94, -22, 1], [94, -44, 1], [94, -66, 1],   // the bow, each rail and corner, the helm
      [87, -50], [82, -30], [92, -30], [87, -62.9, 1], [92.5, -44], [99, -44]] },   // across, into the mast's face, off down the gangway
    why: 'Brann on his own deck at sunset: you came for his ship',
    enemies: [{ enemy: 'pillagerCaptain', spawn: { x: BRANN[0], y: BRANN[1], z: BRANN[2], yaw: r3(face(BRANN[0], BRANN[2], [97, -44])) } }] };

  // Sunset over the burning town (Aleix: "Brann is fought on his ship's deck at sunset"): the sun low in the west, behind
  // his ship as you walk the pier onto her; Corvel's look otherwise.
  const atmosphere = { ...dayAir, background: 0xe0a07a, fog: 0xd8987a, fogDensity: 0.0018,
    moon: { color: 0xffc890, intensity: 3.0, position: [-80, 30, -30] }, ambient: { color: 0xa898b8, intensity: 1.2 },
    hemi: { sky: 0xf0b088, ground: 0x5a3c28, intensity: 0.6 }, exposure: 0.6, rim: 0xffb070,
    // (pass 342) the sky's cool bounce from the east, on the figures that take it (Brann's `front`): the low sun behind him
    // left his front one warm dark mass from the game camera (judges 339)
    front: { color: 0xc8d0ff, intensity: 1.0 },
    grade: { shadowTint: [0.86, 0.84, 1.14], highlightTint: [1.08, 0.98, 0.86], saturation: 1.15 },
    sky: { ...dayAir.sky, zenith: 0x3a4a8c, sun: 0xffb060, sunDir: [-0.9, 0.22, -0.3] } };

  const start = { x: -6, z: -96 };
  return {
    id: 'corvel', layout: 'rooms', alert: true, cull: true, wakeZones: true,
    turns: { at: 1, fighters: 3 },   // one attack turn at a time, three foes in a fight at most (CONFIG.turns; pass 311 relies on it)
    name: 'Corvel, burning',
    description: 'The Pillager Captain\'s crew is sacking the harbour town. Cross the island to his ship.',
    help: 'Light the lanterns on the way: the town square, the pier. A lantern heals you fully, and you wake there if you fall.',
    wallHeight: 6, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, townLook, rooms, ramps, blocks, houses, props, harbour,
    start: { ...start, yaw: r3(face(start.x, start.z, [60, -30])) },   // the bay, his ship and the burning town in one view
    // (pass 310c, tools/camera-walk.cjs) the way across, as the tools walk it: the beach, the quay, the market, up the stair
    // (and down and up again) to the square, the street up to the church, the elite's yard, down the cliff road (and back
    // up and down) past the fort's gate, the fort, down the pier stair (and up and down again), the pier, up the gangway
    // onto his deck. A stair is walked down and back up: its two ends, 2 m out onto the floors they join.
    walk: [[-6, -92], [5, -80], [32, -30], [60, 20], [65, 44], [65, 60], [65, 44], [65, 60], [65, 90], [102, 87], [142, 87],
      [172, 92], [189, 66], [189, 18], [189, 66], [189, 18], [195, -24], [168, -42], [135, -42], [168, -42], [135, -42],
      [124, -42], [102, -44], [90, -44], [87, -50]],
    // (pass 392, Game.nearSight) walking up to them, the camera turns to his gangway's foot, then (after him) her wheel
    sights: [{ id: 'gangway', x: 100, z: -44, r: 14 }, { id: 'helm', x: 87, z: -26, r: 8 }],
    bonfires: [],
    // (pass 409) the lantern's lesson, at the first one (Aleix: "a small tutorial (in-game, not on the tutorial island)")
    lessons: [{ lesson: 'lantern', when: { near: 'cv-square' } }],
    gated: [...SPOTS.map(zoneOf), brannZone],
    dispersed: [],
    shifts: [
      { id: 'tower-falls', at: { zone: 'cv-elite', time: 15 }, warn: 3, hazards: [{ id: 'tower-front', rect: [188, 202, 98, 114], y: 12, dps: 14 }] },
    ],
    story: {
      boss: 'pillagerCaptain', lantern: 'post',
      par: { time: 900, damage: 300 },
      doors: [
        { id: 'cv-to-mosshorn', to: 'mosshorn', island: 'Mosshorn', at: [0.46, 0.22] },   // (pass 400) the built island, for everyone
        { id: 'cv-to-hookrock', to: 'story-giant', island: 'Hook Rock', at: [0.76, 0.5] },
        { id: 'cv-to-hushfall', to: 'story-bell', island: 'Hushfall', at: [0.5, 0.8] },
      ],
      chart: { here: { name: 'Corvel', at: [0.16, 0.52] }, dark: [[0.93, 0.16], [0.95, 0.84], [0.7, 0.06], [0.24, 0.9]] },
      helm: { ship: 'brann-ship', at: [87, -26], trigger: poly([84.5, 89.5, -28.5, -23]) },
      sail: { id: 'cv-sail', ship: 'brann-ship', distance: 120, shots: [
        { time: 2.8, from: [104, 10, -70], to: [106, 10.5, -68], look: [87, 7, -50], lookTo: [87, 7, -40] },
        { time: 3.2, from: [60, 18, -90], to: [56, 18, -88], look: [87, 6, -30], lookTo: [87, 6, 10] },
      ] },
      cutscenes: [
        // The scene's start (Aleix: "a shot from the player to the thing that matters"): from your shoulder across the bay to
        // his ship, then the shot glides back to you (js/story-cutscene.js; pass 455: the pan up the town is cut).
        { id: 'cv-opening', at: 'start', then: { goal: [32, 1.2, -60] }, shots: [
          { time: 3, from: [-9, 3.2, -99], to: [-7, 3.6, -96], look: [87, 7, -44], lookTo: [87, 9, -44], line: 'His ship. He burns what he can\'t carry.' },
        ] },
        // (pass 409) The first lantern lit (Aleix: "a short cinematic works for the first introduced one"): close on its
        // flame catching; it leaves you beside it, facing on up the street (pass 455: the shot up it is cut).
        { id: 'cv-lantern', lantern: 'cv-square', then: { at: [108, 87], goal: [142, 13.2, 87] }, shots: [
          { time: 2.4, from: [107.2, 7.6, 84.6], to: [107.8, 7.9, 85.2], look: [109.8, 8.6, 87], lookTo: [109.8, 8.7, 87], line: 'Lit. If I fall, I wake here.' },
        ] },
        // His entrance (the old wharf's, pass 252, on his own deck now): as you step onto the gangway, him at the deck's
        // far end in the low sun, then closer; it leaves you at the gangway's head, facing him.
        { id: 'cv-brann', trigger: poly(GANGWAY), cast: 'cv-brann', then: { at: [92.5, -44], goal: [BRANN[0], 6.6, BRANN[2]] }, shots: [
          { time: 2.2, from: [99, 6.6, -45], to: [98, 6.8, -46], look: [BRANN[0], 6.8, BRANN[2]], lookTo: [BRANN[0], 7, BRANN[2]], line: 'My ship? Then come and take her — if you can get past the fire.',
            move: { from: BRANN, to: BRANN, yaw: brannZone.enemies[0].spawn.yaw } },
          { time: 2, from: [92.4, 7.5, -48.2], to: [91.8, 7.7, -49.2], look: [BRANN[0], 7.9, BRANN[2]], lookTo: [BRANN[0], 8.2, BRANN[2]],   // (pass 339) back and up: his hat in the frame
            move: { from: BRANN, to: BRANN, yaw: brannZone.enemies[0].spawn.yaw } },
        ] },
        // The one who was watching (STORY.md, "Met early"): on the pier by the gangway when he falls; then it glides
        // back behind you on the deck, facing her helm (pass 283: the ship after a boss; pass 455: no shot of its own).
        // (pass 341, a fresh play: "Gemini unintroduced, Brann's fall unseen") It starts as he drops: the camera glides to him
        // going down, slowed, then glides across to her on the pier, her name over her, and her line.
        { id: 'cv-gemini', at: 'end', delay: 0.3, figures: [{ enemy: 'vesper', at: [108, 3, -40], yaw: -E }],
          then: { at: [87, -36], goal: [87, 6.4, -26] }, shots: [
          // from his side (he faces you, so he falls across the shot), far enough back for all of him
          { time: 2.4, around: 'cv-brann', fall: 0.3, from: [10, 6, 3], to: [8.6, 5.2, 2.6], look: [0, 1.8, 0], lookTo: [0, 0.7, 0] },
          { time: 3, glideIn: 1.3, from: [96, 9, -50], to: [97.5, 7.4, -48.5], look: [108, 4.8, -40], lookTo: [108, 5, -40], title: 'Gemini, the Lightkeeper' },
          { time: 2.6, from: [102.4, 5.6, -41.2], to: [102.9, 5.7, -40.9], look: [108, 6.9, -40], line: 'One paid. Twelve to pay. Then me.' },   // (pass 355) low, up at her mask: she stands 2.4x, her face near 7.4 m
        ] },
      ],
    },
  };
})();
// (pass 400) 'story-hunger' no door leads to any more: kept so a save made in it still loads (Continue), and leaves to Corvel.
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
// (PLAN R5, pass 500) Captain Brann's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in
// js/data/rush.js): the sea wharf's deck and rail on ARENA's own bounds, so the fight and the rush curve are unchanged,
// under Corvel's sunset sky. No `story`: a fight's ground, not a level on any menu (`STORY_LEVELS` only holds it for the lookup).
// (pass 500, R5) Corvel's harbour round the boss arena's rails: the quay ring and the town behind it, a moored ship at the
// jetty's end, mooring posts with lanterns, and stores on the quay. Every box and prop is outside the ring (|x| > 18 or
// |z| > 13), so the combat floor and the walls stay clear. `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const HARBOUR_BACKDROP = (() => {
  const C = CORVEL.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [];
  const block = (cx, cz, w, d, c) => B.push([cx, SEA_Y, cz, w, TOP - SEA_Y, d, c]);
  block(-13.5, 15.6, 21, 2.8, C.coping); block(13.5, 15.6, 21, 2.8, C.coping);   // the quay either side of the jetty
  block(0, -15.6, 48, 2.8, C.coping); block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  block(0, -22, 52, 10, C.wall);                                                 // the town's ground behind the quay
  [-21, -14, -7, 0, 7, 14, 21].forEach((x, i) => {                              // the town: houses with lit windows
    const wallH = 4.2 + (i % 3) * 1.1, c = [C.plank2, C.plank3, C.rock3][i % 3];
    B.push([x, TOP, -21.5, 4.6, wallH, 4.2, c]);
    B.push([x, TOP + wallH, -21.5, 5, 0.6, 4.6, C.dark]);
    B.push([x, TOP + 1.4, -19.3, 0.5, 0.6, 0.1, C.fireGlow, true]);
  });
  B.push([0, SEA_Y, 30.5, 18, 2.8, 4, C.dark]);                                  // a moored ship at the jetty's end
  B.push([0, 1.2, 30.5, 17.4, 0.12, 3.6, C.plank]);
  B.push([-5, 1.32, 30.5, 5, 1.8, 3.2, C.boat]);
  B.push([0, 1.3, 30.5, 0.4, 13, 0.4, C.beam]);
  B.push([0, 11.6, 30.5, 8, 0.3, 0.3, C.beam]);
  for (const [x, z] of [[-19.4, 14.6], [19.4, 14.6], [-19.4, -14.6], [19.4, -14.6]]) {   // mooring posts with lanterns
    B.push([x, TOP, z, 0.3, 1.1, 0.3, C.post]); B.push([x, 1.05, z, 0.36, 0.36, 0.36, C.fireGlow, true]);
  }
  P.push({ kind: 'crates', x: 20.6, z: -15.4, yaw: 0.3 }, { kind: 'barrels', x: -20.4, z: -15.6, yaw: 0 },
    { kind: 'cart', x: -8.5, z: 15.7, yaw: Math.PI / 2 }, { kind: 'cannon', x: 6.5, z: -15.6, yaw: 0.2 },
    { kind: 'nets', x: 6.5, z: 15.6, yaw: 0 }, { kind: 'rack', x: 14.5, z: 15.6, yaw: 0 },
    { kind: 'crates', x: 22.4, z: 6, yaw: 0.8 }, { kind: 'barrels', x: -22.4, z: -5, yaw: 0 }, { kind: 'loot', x: 12, z: -15.6, yaw: 0 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const CORVEL_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'corvel-boss-arena', name: 'Corvel, the harbour',
    description: 'Captain Brann\'s harbour: the sea wharf at sunset, its quay, town and moored ship under Corvel\'s sky.',
    help: 'The sea wharf\'s deck and rails, with Corvel\'s quay, town and ship about it, under the sunset.',
    atmosphere: CORVEL.atmosphere, bonfires: [], dispersed: [], backdrop: HARBOUR_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(CORVEL_BOSS_ARENA);
}

late.register({ get CORVEL() { return CORVEL; }, get CORVEL_DOORS() { return CORVEL_DOORS; }, get HARBOUR_BACKDROP() { return HARBOUR_BACKDROP; } });
export { CORVEL, CORVEL_DOORS, HARBOUR_BACKDROP };
