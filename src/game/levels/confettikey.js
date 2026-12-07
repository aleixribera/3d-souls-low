// Moved from js/levels/confettikey.js by tools/migrate/to-modules.mjs.
import { rectAnd } from '../helpers.js';
import { CONFIG } from '../config.js';
import { ARENA } from './arena.js';
import { STORY_LEVELS } from './story-greybox.js';
import { HOUSE_ROWS } from './house-rows.js';
import { CONFETTIKEY_FOES } from './confettikey-foes.js';
import { CONFETTIKEY_HOUSES } from './confettikey-houses.js';
import { late } from '../late.js';
// ============================================================================
// Confetti Key: Oswin's island, the carnival town of the parade that never ends (pass 440; docs/story/confettikey-progress.md)
// ============================================================================
// The island's idea is the parade (js/parade.js): every fight is a procession crossing its square on the way to the
// king's stage; its paraders march on whether or not you fight them, and whoever reaches the square's arch stands in
// Oswin's band on the stage. The way goes along: one parade route through the town, level, then down to the sea wall.
// x east, z north. The walk:
//   The quay (y 1)            your boat at the quay where the floats are built; a few revellers dance off east.
//   Ribbon Street (y 2.5)     up the float ramp into a winding street; a column marches up it to its west arch.
//   The Mask Market (y 2.5)   the first stilt-walker's column crosses the market to the east arch.
//   Lantern Row (y 2.5)       a long column under the lantern strings, to the north arch.
//   The Giant's Square (y 2.5) the Paper Giant carried across to the north arch (checkpoint 1 on its way out, east).
//   The Lantern Steps (y 1)   down the steps to a little square; tumblers and stragglers, out by the south arch.
//   The Fountain Plaza (y 1)  two stilt-walkers round the fountain, out by the south-east arch.
//   The Grand Avenue (y 1)    the biggest column, east to the last arch (checkpoint 2 at the stage steps).
//   The parade stage (y 2.5)  on the sea wall: Oswin, and his band: every parader who got through.
// Fight places are named spots (`SPOTS`); who marches in them is CONFETTIKEY_FOES (js/levels/confettikey-foes.js),
// keyed by spot id, each foe placed along its spot's route. Reached out of an earlier island's end (its door, pass 440).
// Loaded after js/levels/confettikey-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS), before
// js/data/levels.js.
const CONFETTIKEY = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, PI = Math.PI;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  const grow = (P, g) => { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
    return P.map(([x, z]) => { const d = Math.hypot(x - c[0], z - c[1]) || 1; return [r3(x + (x - c[0]) / d * g), r3(z + (z - c[1]) / d * g)]; }); };

  // ---- The palette: a carnival dusk; painted house fronts in Oswin's firework colours, cobbles strewn with confetti ----
  const cobble = { floor: 0xa89a88, wall: 0xd86a9a }, quayStone = { floor: 0x8e8a86, wall: 0x6a6470 }, boards = { floor: 0x8a5a3a, wall: 0x6a3e26 };
  const pink = { floor: 0xa89888, wall: 0xe07aa8 }, yellow = { floor: 0xaa9c84, wall: 0xe8c050 }, cyan = { floor: 0x9c9a90, wall: 0x58b8d8 };
  const lime = { floor: 0xa09c88, wall: 0x9ccc58 }, violet = { floor: 0x9e9488, wall: 0x8a5ab8 }, stageBoards = { floor: 0xa0603a, wall: 0x7a1a4a };
  // railGuard (as Frostgate's): bodies meet every rail 3 m higher than drawn, so no knock clears a rail into the sea.
  const R_ = 'rail', W_ = 'wall', O_ = 'open', railHeight = 0.9, railGuard = 3;

  // ---- The floors, in the order you walk them ----
  // Each floor meets the next along a shared straight edge (rooms touch edge to edge, never overlap).
  const QUAY = [[-22, -10], [20, -12], [26, -4], [26, 6], [22, 14], [6, 15], [-6, 15], [-16, 16], [-26, 4]];
  const RIBBON = [[-9, 28], [9, 28], [15, 48], [12, 68], [-6, 68], [-10, 66], [-10, 50]];                          // Ribbon Street, winding north
  const MARKET = [[-6, 68], [12, 68], [34, 82], [34, 104], [40, 110], [10, 110], [-14, 96], [-12, 76]];                                // the Mask Market
  const ROW = [[14, 110], [40, 110], [72, 112], [72, 130], [56, 134], [40, 134], [22, 130]];                      // Lantern Row
  const GIANT = [[72, 104], [112, 98], [130, 116], [130, 134], [124, 146], [116, 152], [100, 152], [90, 150], [72, 140]];   // the Giant's Square
  const LANDING = [[150, 112], [156, 110], [172, 110], [172, 136], [160, 142], [150, 140]];                       // the foot of the Lantern Steps
  const FOUNTAIN = [[172, 110], [176, 104], [196, 104], [204, 100], [216, 116], [216, 138], [212, 144], [188, 150], [172, 140]];   // the Fountain Plaza
  const AVENUE = [[216, 116], [242, 112], [258, 112], [270, 110], [280, 118], [280, 128], [272, 134], [216, 138]];   // the Grand Avenue
  const STAGE = [[226, 58], [276, 56], [286, 78], [274, 98], [232, 98], [220, 78]];                                // the parade stage: his

  const rooms = [], ramps = [], land = [], blocks = [];
  const room = (id, outline, y, look, o = {}) => rooms.push({ id, outline, y, open: true, ...look, edges: outline.map(() => W_), railHeight, railGuard, height: 8, ...o });
  // A procession's arch: a short walled passage out of its square, its open side `open`; the column goes in and is gone.
  // Its mouth, a metre deep, takes its square's walls (its side walls end on the square's wall face, and one material
  // draws that seam once); past it the passage is dark, so a column is seen to file in and go.
  const passage = { floor: 0x5a4a4e, wall: 0x2e1a3a };
  const arch = (id, rect, y, look, open) => {
    const [x0, x1, z0, z1] = rect, back = { n: 's', s: 'n', e: 'w', w: 'e' }[open];
    const mouth = { w: [x0, x0 + 1, z0, z1], e: [x1 - 1, x1, z0, z1], s: [x0, x1, z0, z0 + 1], n: [x0, x1, z1 - 1, z1] }[open];
    const deep = { w: [x0 + 1, x1, z0, z1], e: [x0, x1 - 1, z0, z1], s: [x0, x1, z0 + 1, z1], n: [x0, x1, z0, z1 - 1] }[open];
    rooms.push({ id: `${id}-mouth`, rect: mouth, y, open: true, arch: true, ...look, edges: { n: W_, s: W_, e: W_, w: W_, [open]: O_, [back]: O_ }, height: 6 });
    rooms.push({ id, rect: deep, y, open: true, arch: true, ...passage, edges: { n: W_, s: W_, e: W_, w: W_, [open]: O_ }, height: 6 });
  };
  room('quay', QUAY, 1, quayStone, { edges: QUAY.map(() => R_) });   // the sea round it
  arch('quay-arch', [26, 34, -3, 5], 1, quayStone, 'w');
  room('ribbon', RIBBON, 2.5, pink);
  arch('ribbon-arch', [-20, -10, 56, 64], 2.5, pink, 'e');
  room('market', MARKET, 2.5, cyan, { height: 9 });   // a storey over its neighbours: no two wall tops meet on one plane at its corners
  arch('market-arch', [34, 44, 88, 98], 2.5, cyan, 'w');
  room('row', ROW, 2.5, yellow);
  arch('row-arch', [43, 53, 134, 144], 2.5, yellow, 's');
  room('giant', GIANT, 2.5, cobble, { height: 9 });
  arch('giant-arch', [102, 114, 152, 162], 2.5, cobble, 's');
  room('landing', LANDING, 1, lime);
  arch('landing-arch', [158, 168, 100, 110], 1, lime, 'n');
  room('fountain', FOUNTAIN, 1, violet, { height: 9 });   // its fountain (a prop, below): you go round it
  arch('fountain-arch', [182, 194, 94, 104], 1, violet, 'n');
  room('avenue', AVENUE, 1, pink, { height: 9 });
  arch('avenue-arch', [280, 290, 119, 127], 1, pink, 'w');
  room('stage', STAGE, 2.5, stageBoards, { edges: STAGE.map((_, i) => (i === 4 ? W_ : R_)) });   // out over the sea wall, open to the water

  // ---- The ways between: the float ramp, the Lantern Steps, the stage steps ----
  // A ramp touches the floors it joins edge to edge; a flat piece at each end, at that floor's height, runs into the floor
  // it joins (same height: they join), so no rail stands across the way.
  const ramp = (id, rect, axis, from, to, look, o = {}) => ramps.push({ id, rect, axis, from, to, height: 6, edges: axis === 'z' ? { e: R_, w: R_ } : { n: R_, s: R_ }, railHeight, railGuard, ...look, ...o });
  const flat = (id, rect, y, look, axis) => rooms.push({ id, rect, y, open: true, ...look, edges: axis === 'z' ? { e: R_, w: R_, n: O_, s: O_ } : { n: R_, s: R_, e: O_, w: O_ }, railHeight, railGuard, height: 6 });
  flat('float-ramp-foot', [-6, 6, 15, 18], 1, boards, 'z');
  ramp('float-ramp', [-6, 6, 18, 26], 'z', 1, 2.5, boards);                          // up the floats' ramp off the quay
  flat('float-ramp-head', [-6, 6, 26, 28], 2.5, boards, 'z');
  flat('steps-head', [130, 134, 120, 132], 2.5, cobble, 'x');
  ramp('steps', [134, 146, 120, 132], 'x', 2.5, 1, cobble, { stairs: true });       // the Lantern Steps, down east
  flat('steps-foot', [146, 150, 120, 132], 1, lime, 'x');
  flat('stage-head', [244, 256, 98, 100], 2.5, stageBoards, 'z');
  ramp('stage-steps', [244, 256, 100, 108], 'z', 2.5, 1, stageBoards, { stairs: true });   // down from the avenue onto his stage
  flat('stage-foot', [244, 256, 108, 112], 1, pink, 'z');

  // ---- What stands in the squares: the carnival's stalls and its gilt fountain, off every procession's route ----
  const props = [
    { kind: 'crates', x: -18, z: -6, yaw: 0.3 }, { kind: 'barrels', x: 14, z: -8, yaw: 0.8 }, { kind: 'nets', x: -12, z: 10, yaw: 1.2 },   // the quay
    { kind: 'awningStall', x: 0, z: 74, yaw: 0.4, color: 0 }, { kind: 'awningStall', x: 4, z: 103, yaw: Math.PI - 0.4, color: 2 },   // the Mask Market
    { kind: 'awningStall', x: -8, z: 96, yaw: 2.4, color: 1 }, { kind: 'barrels', x: 28, z: 80, yaw: 0.5 },
    { kind: 'cart', x: 62, z: 127, yaw: 1.4 }, { kind: 'barrels', x: 28, z: 128, yaw: 0.2 },   // Lantern Row
    { kind: 'crates', x: 124, z: 138, yaw: 0.6 }, { kind: 'heap', x: 82, z: 142, yaw: 0.9 },   // the Giant's Square
    { kind: 'gildedFountain', x: 193, z: 124 },   // the Fountain Plaza
    { kind: 'awningStall', x: 226, z: 116, yaw: 0, color: 3 }, { kind: 'awningStall', x: 268, z: 116, yaw: 0, color: 0 },   // the avenue
  ];

  // ---- The town's houses (pass 460: "the streets are coloured walls"): tall, narrow, gable to the street, each painted
  // its own carnival colour, banded and shuttered in cream, dressed for the parade (js/town.js carnivalFront). They front
  // every walled side of the squares, streets, arches and steps, the quay's back and the stage's, and stand on the
  // water where the town meets the sea (the canal houses of a key). Laid out by js/levels/house-rows.js, baked into
  // js/levels/confettikey-houses.js (`node tools/bake-houses.cjs confettikey`; tests/confettikey-blockout.cjs fails when
  // stale): level code runs in every simulation a test builds. CONFETTIKEY_REBAKE set runs the layout itself.
  const layout = () => {
    const solid = [...rooms.map(R => ({ outline: R.outline, rect: R.rect, turn: R.turn, y: R.y || 0 })),
      ...ramps.map(R => ({ rect: R.rect, turn: R.turn, y: Math.min(R.from, R.to), ramp: true }))];
    const { fit, around } = HOUSE_ROWS(solid, { ridge: 'z' });
    const centre = P => P.reduce((c, p) => [c[0] + p[0] / P.length, c[1] + p[1] / P.length], [0, 0]);
    const ring = P => [...P, P[0]], corners = r => [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]];
    // Call: lots narrow and the roofs' eaves over every wall they front (a wall left standing before a house front is a
    // second face a hair from it); each a storey or so apart from its neighbours. Override: a fresh reader at the game
    // camera calling the streets cramped or the houses toy-like.
    const LOTS = [5.5, 6.5, 5, 7, 6], TALL = [9.6, 11.2, 10.2, 12.4, 9.9, 11.6, 10.6], DEPTH = 11;
    const walled = rooms.filter(R => R.outline && R.id !== 'quay' && R.id !== 'stage');
    const boxes = [...rooms, ...ramps].filter(R => R.rect);
    const rows = fit([
      ...walled.flatMap(R => around(ring(R.outline), centre(R.outline), DEPTH, LOTS, TALL)),
      ...boxes.flatMap(R => { const r = R.arch ? [R.rect[0] - 0.3, R.rect[1] + 0.3, R.rect[2] - 0.3, R.rect[3] + 0.3] : R.rect; return around(ring(corners(r)), [(R.rect[0] + R.rect[1]) / 2, (R.rect[2] + R.rect[3]) / 2], DEPTH, LOTS, TALL); }),
      ...around(QUAY.slice(3, 9), centre(QUAY), DEPTH - 2, LOTS, [8.4, 9.2, 7.8, 8.8]),                 // the float builders' sheds behind the quay
      ...around([STAGE[3], STAGE[4], STAGE[5]], centre(STAGE), DEPTH, LOTS, TALL),                     // the stage's back, on the sea wall
    ]);
    // Each house stands on the water (its foot under the sea), its eaves `TALL` over the highest floor it fronts; its
    // fronts a hair behind the walls' faces. Call (pass 433, Aurel): roofs a few cm off each other's planes.
    const SEA = -1.3, f = CONFIG.houses.face, top = H => { const g = [H.rect[0] - f, H.rect[1] + f, H.rect[2] - f, H.rect[3] + f];
      return Math.max(...[...rooms, ...ramps].filter(R => { const B = R.outline ? [Math.min(...R.outline.map(p => p[0])), Math.max(...R.outline.map(p => p[0])), Math.min(...R.outline.map(p => p[1])), Math.max(...R.outline.map(p => p[1]))] : R.rect;
        return rectAnd(B, g); }).map(R => R.y ?? Math.max(R.from, R.to))); };
    return rows.map((H, i) => ({ ...H, rect: H.rect.map((v, k) => r3(v + (k % 2 ? -0.04 : 0.04))), turn: r3(H.turn), y: SEA,
      eaves: r3(top(H) + H.eaves - SEA + 0.02 * (i % 4)) }));
  };
  const houses = typeof CONFETTIKEY_HOUSES === 'function' && !(typeof CONFETTIKEY_REBAKE !== 'undefined' && CONFETTIKEY_REBAKE) ? CONFETTIKEY_HOUSES() : layout();
  // The carnival's colours on the houses (js/town.js `carnival`): fronts in Oswin's firework colours, cream bands and
  // sills, shutters and doors in a second colour, striped awnings over the shops, pennants under every cornice.
  const townLook = { plaster: [0xe07aa8, 0xe8c050, 0x58b8d8, 0x9ccc58, 0x8a5ab8, 0xe8884a, 0x4ac0a8], roof: [0xc84a3a, 0x3a6ab0, 0x7a3a8a, 0x2a8a7a],
    timber: [0x4a2a3a, 0x3a2a24], patterns: ['ends'], oriels: 0, dormers: 0,
    shops: { ground: [0xf0dcc0, 0xe8c8d0, 0xc8e0dc, 0xf0e0a0], paint: [0x2a3a8a, 0xc8146a, 0x1a8a6a, 0xd85a1a], awnings: [0xc8146a, 0xffd040, 0x40b8e8, 0x8a3ab8, 0xe85a2a], awning: 0.75 },
    carnival: { trim: 0xf0e2c8, shutters: [0x2a8a6a, 0x2a4ab0, 0xc8146a, 0xf0b030, 0x6a2a8a], bunting: [0xc8146a, 0xffd040, 0x40d8ff, 0x8ad040, 0xff7a30], balconies: 0.45 } };

  // ---- The land under the floors ----
  land.push({ outline: grow(QUAY, 1), top: 0.9, kind: 'wall' });
  land.push({ outline: [[24, -5], [36, -5], [36, 7], [24, 7]], top: 0.9, kind: 'wall' });   // the quay arch
  land.push({ outline: [[-24, 26.5], [24, 26.5], [46, 70], [70, 96], [136, 94], [136, 150], [118, 166], [56, 148], [16, 136], [-18, 112], [-24, 70]], top: 2.4, kind: 'wall' });   // the upper town, from under the floats' ramp head (its top over the ramp's boards)
  land.push({ outline: [[142, 88], [220, 86], [223.5, 86.2], [230.5, 99.5], [272.5, 99.5], [290, 104], [290, 140], [214, 150], [144, 146]], top: 0.9, kind: 'wall' });   // the lower town (notched at the stage land's foot, where the two outlines overlapped in plan)
  land.push({ outline: grow(STAGE, 1.5), top: 2.4, kind: 'wall' });   // the sea wall under the stage

  // ---- Fight spots (CONFETTIKEY_FOES fills them) ----
  // at: the spot's centre; y its floor; r its clear radius; trigger the ground that wakes it; from: where the player comes in;
  // path: the procession's route, from where its column starts to the end of its arch; way: the way on, lit once it is won;
  // lantern: a checkpoint on its way out.
  const SPOTS = [
    { id: 'quay', at: [2, 2], y: 1, r: 14, from: [-2, -8], trigger: QUAY, path: [[-18, 4], [8, 3], [32, 1]], way: { x: 0, z: 15, along: 'x', width: 12 } },
    { id: 'ribbon', at: [3, 48], y: 2.5, r: 10, from: [0, 30], trigger: RIBBON, path: [[2, 32], [4, 50], [-2, 60], [-18, 60]], way: { x: 3, z: 68, along: 'x', width: 14 } },
    { id: 'market', at: [10, 90], y: 2.5, r: 14, from: [3, 70], trigger: MARKET, path: [[-10, 86], [14, 90], [42, 93]], way: { x: 25, z: 110, along: 'x', width: 14 } },
    { id: 'row', at: [44, 121], y: 2.5, r: 10, from: [24, 114], trigger: ROW, path: [[18, 116], [42, 122], [48, 142]], way: { x: 72, z: 121, along: 'z', width: 14 } },
    { id: 'giant', at: [100, 126], y: 2.5, r: 18, from: [76, 118], trigger: GIANT, path: [[78, 110], [100, 126], [108, 160]], way: { x: 130, z: 126, along: 'z', width: 10 },
      lantern: { x: 126, z: 126, yaw: r3(PI / 2) } },
    { id: 'steps', at: [161, 124], y: 1, r: 10, from: [150, 126], trigger: LANDING, path: [[162, 140], [162, 122], [163, 102]], way: { x: 172, z: 123, along: 'z', width: 12 } },
    { id: 'fountain', at: [184, 134], y: 1, r: 16, from: [174, 124], trigger: FOUNTAIN, path: [[176, 140], [196, 145], [210, 128], [202, 112], [189, 108], [188, 96]],
      way: { x: 216, z: 128, along: 'z', width: 12 } },
    { id: 'avenue', at: [246, 126], y: 1, r: 12, from: [218, 130], trigger: AVENUE, path: [[220, 132], [250, 128], [288, 123]], way: { x: 250, z: 112, along: 'x', width: 12 },
      lantern: { x: 250, z: 115, yaw: r3(PI) } },
  ];

  const KIND = { reveller: 'ckReveller', tumbler: 'ckTumbler', stilt: 'ckStilt', giant: 'ckGiant' };
  // The island's procession: m/s a column marches, m from a parader the player must be for it to break step and fight him.
  const PARADE = { pace: 1.1, near: 4 };
  const fill = typeof CONFETTIKEY_FOES !== 'undefined' ? CONFETTIKEY_FOES : {};
  const along = (P, s, lat) => {   // a point s m along route P, lat m to its left, and the way it heads there
    for (let i = 1; i < P.length; i++) {
      const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (s <= d || i === P.length - 1) {
        const ux = (P[i][0] - P[i - 1][0]) / d, uz = (P[i][1] - P[i - 1][1]) / d, k = Math.min(s, d);
        return { x: r3(P[i - 1][0] + ux * k + uz * lat), z: r3(P[i - 1][1] + uz * k - ux * lat), yaw: r3(Math.atan2(ux, uz)) };
      }
      s -= d;
    }
  };
  const zoneOf = S => {
    const F = fill[S.id] || { foes: [{ kind: 'reveller', at: [4, 0] }] };
    const enemies = F.foes.map(f => { const q = along(S.path, f.at[0], f.at[1]); return { enemy: KIND[f.kind], spawn: { x: q.x, z: q.z, y: S.y, yaw: q.yaw } }; });
    return { id: `ck-${S.id}`, might: F.might || { damage: 1.0, health: 1.3 }, view: { distance: S.r >= 14 ? 1.2 : 1 }, trigger: S.trigger, way: S.way,
      parade: { path: S.path, pace: F.pace || PARADE.pace, near: PARADE.near }, ...(S.lantern ? { lantern: S.lantern } : {}), floor: S.y,
      why: (F.why || `a stand-in at the ${S.id}`).slice(0, 90), enemies };
  };
  // The stage: Oswin at its heart, his band's places round the back of it (filled by whoever got through, js/parade.js).
  // The band plays more than it fights: each passer stands lighter than on the street, so letting them through costs the
  // fight, never closes it (Call, pass 440: story-curve BAND=n).
  const BAND_MIGHT = { damage: 0.5, health: 0.4 };
  const OSWIN = [252, 2.5, 74], BAND = [[236, 66], [244, 62], [260, 62], [268, 66], [232, 78], [272, 78], [240, 88], [264, 88]];
  // His ground: the stage and its steps, so his band is on the stage as his entrance plays (Game.spawnBand on entering).
  const STAGE_GROUND = [[226, 58], [276, 56], [286, 78], [274, 98], [256, 98], [256, 108], [244, 108], [244, 98], [232, 98], [220, 78]];
  const oswinZone = { id: 'ck-oswin', might: { damage: 0.95, health: 1.45 }, view: { distance: 1.3 }, trigger: STAGE_GROUND, floor: 2.5,
    way: { x: 252, z: 59, along: 'x', width: 6 }, why: 'Oswin on his parade stage, his band round him: every parader who got through',
    enemies: [{ enemy: 'oswin', spawn: { x: OSWIN[0], y: OSWIN[1], z: OSWIN[2], yaw: r3(face(OSWIN[0], OSWIN[2], [250, 98])) } },
      ...BAND.map(([x, z]) => ({ enemy: 'ckReveller', band: true, might: BAND_MIGHT, spawn: { x, z, y: 2.5, yaw: r3(face(x, z, [250, 98])) } }))] };

  // A carnival dusk: the sun down behind the sea in the west, the sky magenta to violet, the lanterns warm.
  const atmosphere = { background: 0x7a4a6a, fog: 0x9a6a7a, fogDensity: 0.0034,
    moon: { color: 0xffb07a, intensity: 2.6, position: [-60, 22, -30] }, ambient: { color: 0xd8c4c8, intensity: 1.3 },
    hemi: { sky: 0xe8c0c8, ground: 0x4a3a3a, intensity: 0.8 }, exposure: 0.62, rim: 0xffc0d8,
    front: { color: 0xf0c8e0, intensity: 0.8 },
    grade: { shadowTint: [1.0, 0.95, 1.06], highlightTint: [1.05, 1.0, 0.95], saturation: 1.05 },
    sky: { zenith: 0x3a2a7a, sun: 0xff9a50, sunDir: [-0.7, 0.12, -0.4] }, embers: 0, dust: 0.04,
    surface: { moss: 0, grime: 0.15 }, banners: [0xc8146a, 0xffd040, 0x40d8ff] };

  const start = { x: -2, z: -8 };
  const spotList = SPOTS.map(S => {   // the scene stand points, for tools
    const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]) || 1, ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
    return { id: S.id, at: S.at, y: S.y, r: S.r, from: S.from.map(r3), shot: [r3(S.at[0] + ux * 9), S.y + 4, r3(S.at[1] + uz * 9)] };
  }).concat([{ id: 'oswin', at: [OSWIN[0], OSWIN[2]], y: 2.5, r: 18, from: [250, 96], shot: [250, 7, 94] }]);
  return {
    id: 'confettikey', layout: 'rooms', alert: true, cull: true, wakeZones: true,
    turns: { at: 1, fighters: 3 },
    name: 'Confetti Key',
    description: 'The carnival town where the parade never ends. Stop its paraders before they reach the king\'s stage.',
    help: 'Checkpoints: the lanterns past the Giant\'s Square and at the stage steps.',
    wallHeight: 8, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, townLook, rooms, ramps, blocks, houses, props,
    // The way across, as a player walks it (tools/level-way.cjs): up the float ramp, along the streets and squares, down
    // the Lantern Steps, round the fountain, along the avenue and down the stage steps.
    walk: [[-2, -8, 1], [2, 2, 1], [0, 13, 1], [0, 22, 1.75], [0, 30, 2.5], [3, 48, 2.5], [3, 68, 2.5], [10, 90, 2.5], [25, 109, 2.5], [44, 121, 2.5],
      [72, 121, 2.5], [100, 126, 2.5], [130, 126, 2.5], [140, 126, 1.75], [150, 126, 1], [161, 124, 1], [172, 123, 1], [182, 138, 1], [216, 128, 1], [246, 126, 1],
      [250, 112, 1], [250, 104, 1.75], [250, 98, 2.5], [252, 80, 2.5]],
    harbour: {
      sea: { y: -1.2, shallow: 0x7a6aa0, mid: 0x4a3a7a, deep: 0x241a4a, foam: 0xf8d0e8, mark: 0xf0c0e0, marks: 0.4, centre: [130, 70], size: 1200, fade: [220, 620] },
      far: 900, land, ships: [],
      boats: [[-4, -18, 0.2]],   // your boat at the quay
      fires: [[-400, -200, 18, 8]],
      islands: [[-240, -80, 60, 40, 30, 0.6], [260, -120, 50, 46, 26, 0.6], [380, 160, 70, 60, 34, 0.6], [-160, 260, 50, 40, 30, 0.6]],
      clouds: [[-120, 70, -200, 160, 0], [180, 76, -260, 170, 1], [-40, 64, 360, 150, 2], [360, 70, 40, 140, 3]],
      colors: { wall: 0x8a6a7a, weed: 0x5a4a6a, coping: 0xd8b8c8, rock: 0x7a6a7a, rock2: 0x6a5a6a, rock3: 0x8a7a8a, grass: 0x6a8a5a,
        plank: 0x6a4a3a, plank2: 0x5e4232, plank3: 0x76503a, dark: 0x2e1a24, pile: 0x4a2a24, beam: 0x5a3a26, bollard: 0x3a2a30, post: 0x5a3a26, rope: 0xd8b070,
        port: 0x1a1424, boat: 0x6a4a30, boatSeat: 0x9a7048, wheel: 0x7a5030, island: 0x5a4a6a, islandTop: 0x6a8a5a,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    start: { ...start, yaw: r3(face(start.x, start.z, [2, 4])) },
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), oswinZone],
    dispersed: [],
    story: {
      boss: 'oswin', lantern: 'post',
      par: { time: 1400, damage: 500 },
      twoCheckpoints: true,
      tries: [5, 8],   // tier 4: a step past tier 3's 4-7 (PLAN S5: boss tries rise island by island)
      // The carnival's end sails on to the next island in the road (pass 441: Stormhold, tier 5).
      doors: [{ id: 'ck-door', x: 252, z: 57.8, yaw: 0, to: 'stormhold', trigger: [250.4, 253.6, 57.2, 59.4] }],
      cutscenes: [
        // The opening: from your shoulder over the quay to the first revellers dancing off. (pass 455: one shot, STORY.md "How it is told")
        { id: 'ck-opening', at: 'start', then: { goal: [0, 2, 14] }, shots: [
          { time: 3.4, from: [-6, 4, -14], to: [-5, 4.5, -12], look: [4, 2.5, 4], lookTo: [20, 3, 4], line: 'Confetti Key. The parade marches to the king. Whoever gets there plays for him.' },
        ] },
        // His entrance: down the stage steps, him at its heart and his band round him.
        { id: 'ck-oswin', trigger: [244, 256, 96, 103],   // half way up his steps: his band (Game.spawnBand, on the steps' foot) already on the stage as he shows
          then: { goal: [OSWIN[0], 6, OSWIN[2]] }, shots: [
          { time: 2.6, from: [250, 8, 100], to: [251, 8.5, 97], look: [OSWIN[0], 5, OSWIN[2]], lookTo: [OSWIN[0], 6, OSWIN[2]], line: 'Long live the king!' },
        ] },
        // His fall: round the fallen king, then on to the way out over the sea wall.
        { id: 'ck-end', at: 'end', delay: 0.3, then: { goal: [252, 3.6, 57.8] }, shots: [
          { time: 2.6, around: 'ck-oswin', fall: 0.3, from: [12, 8, 10], to: [10, 7, 9], look: [0, 2.6, 0], lookTo: [0, 1.2, 0] },
        ] },
      ],
    },
    spots: spotList,
  };
})();
STORY_LEVELS.push(CONFETTIKEY);
// (pass 502, R5) Oswin's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in js/data/rush.js): the
// sea wharf's deck and rails on ARENA's own bounds, under Confetti Key's carnival dusk. No `story`. Every box and prop
// sits outside the ring (|x| > 18 or |z| > 13, and clear of the walls). `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const CONFETTIKEY_BACKDROP = (() => {
  const C = CONFETTIKEY.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [];
  const BANNERS = CONFETTIKEY.atmosphere.banners;
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  block(-13.5, 15.6, 21, 2.8, C.coping); block(13.5, 15.6, 21, 2.8, C.coping);        // the painted promenade either side of the jetty
  block(0, -15.6, 48, 2.8, C.coping); block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  block(0, -22, 52, 10, C.wall);                                                      // the carnival ground behind
  [-21, -14, -7, 0, 7, 14, 21].forEach((x, i) => {                                   // the painted town facade: houses with lit windows
    const wallH = 4.4 + (i % 3) * 1.2, c = [C.plank2, C.plank3, C.coping][i % 3];
    B.push([x, TOP, -21.5, 4.6, wallH, 4.2, c]);
    B.push([x, TOP + wallH, -21.5, 5, 0.6, 4.6, C.dark]);
    B.push([x, TOP + 1.6, -19.3, 0.5, 0.7, 0.1, C.fireGlow, true]);
  });
  // the stage arches: two festooned posts either side of the ring, banners along their tops and lanterns on each
  for (const [x, z] of [[-22.6, -6], [-22.6, 6], [22.6, -6], [22.6, 6]]) {
    B.push([x, TOP, z, 0.5, 9, 0.5, C.post]);
    B.push([x, 9, z, 0.6, 0.6, 0.6, C.fireGlow, true]);                                  // a warm lantern at the crown
  }
  BANNERS.forEach((c, i) => B.push([-22.6, 7.2 - i * 0.9, -6 + i * 6, 0.1, 1.2, 5.2, c]));   // the festoons, one per banner
  BANNERS.forEach((c, i) => B.push([22.6, 7.2 - i * 0.9, -6 + i * 6, 0.1, 1.2, 5.2, c]));
  P.push({ kind: 'awningStall', x: -20.2, z: 13.2, yaw: Math.PI / 2 }, { kind: 'stall', x: 20.6, z: -13.2, yaw: -Math.PI / 2 },
    { kind: 'barrels', x: -21.4, z: -13.6, yaw: 0 }, { kind: 'crates', x: 21.8, z: 12.8, yaw: 0.6 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const CONFETTIKEY_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'confettikey-boss-arena', name: 'Confetti Key, the carnival',
    description: 'Oswin\'s island: the sea wharf\'s deck and rails, with the painted town, stage arches and lanterns about it.',
    help: 'The sea wharf\'s deck and rails, with Confetti Key\'s painted town, festooned arches and lanterns about it, under the carnival dusk.',
    atmosphere: CONFETTIKEY.atmosphere, bonfires: [], dispersed: [], backdrop: CONFETTIKEY_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(CONFETTIKEY_BOSS_ARENA);
}

late.register({ get CONFETTIKEY() { return CONFETTIKEY; }, get CONFETTIKEY_BACKDROP() { return CONFETTIKEY_BACKDROP; } });
export { CONFETTIKEY, CONFETTIKEY_BACKDROP };
