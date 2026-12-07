// Moved from js/levels/stormhold.js by tools/migrate/to-modules.mjs.
import { ARENA } from './arena.js';
import { STORY_LEVELS } from './story-greybox.js';
import { STORMHOLD_FOES } from './stormhold-foes.js';
import { late } from '../late.js';
// ============================================================================
// Stormhold: Mother Agathe's island, the whaling village in the endless storm (pass 441; docs/story/stormhold-progress.md)
// ============================================================================
// The island's idea is the storm's mark (js/storm-mark.js): in every fight the storm marks one body, a landed blow hands
// it on, and when it runs out lightning falls on whoever wears it. The way goes round a bay and then in: you land under
// the lighthouse on the west horn, walk the stilt village round the bay's head and down the east arm, and from the east
// horn's harbour take the pier out to the flensing deck in the bay's mouth, in view the whole way. x east, z north.
//   The shingle (y 0)          your boat on the stones under the lighthouse; a flenser pack.
//   The point (y 6)            up the rock stair to the lighthouse; a Storm Wife and her flensers.
//   The west walk (y 4)        down onto the stilt-walk: a son, then the net-menders.
//   The rack square (y 4)      the drying racks.
//   The try-works (y 2)        down to the bay's head, the boiling pots; then the chapel yard.
//   The boatshed (y 2)         the Rending Brother (checkpoint 1 on its way out, at the east stair).
//   The east walk (y 4)        up onto the far arm: the fish racks, the net lofts.
//   The harbour (y 3)          the east horn: the biggest crowd (checkpoint 2 at the pier head).
//   The flensing deck (y 3)    out along the pier: Mother Agathe.
// Fight places are named spots (`SPOTS`); who stands in them is STORMHOLD_FOES (js/levels/stormhold-foes.js), keyed by
// spot id. Loaded after js/levels/stormhold-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS),
// before js/data/levels.js.
const STORMHOLD = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, PI = Math.PI, S0 = Math.sin, C0 = Math.cos;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  const grow = (P, g) => { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
    return P.map(([x, z]) => { const d = Math.hypot(x - c[0], z - c[1]) || 1; return [r3(x + (x - c[0]) / d * g), r3(z + (z - c[1]) / d * g)]; }); };

  // ---- The palette: night in the storm. Wet black boardwalk, black rock, slate sea; her yellow oilskins carry the colour ----
  const boards = { floor: 0x5a4a3c, wall: 0x2e2620, ground: 'boards' }, rock = { floor: 0x45474e, wall: 0x2a2c32 }, shingle = { floor: 0x5c5a58, wall: 0x34322e, ground: 'sand' };
  const yard = { floor: 0x4e4438, wall: 0x2a221c, ground: 'boards' }, deck = { floor: 0x6a5240, wall: 0x3a2a1e, ground: 'boards' };
  // railGuard (as Frostgate's): bodies meet every rail 3 m higher than drawn, so no knock or bolt throws one into the sea.
  const R_ = 'rail', O_ = 'open', railHeight = 0.9, railGuard = 3, KERB = 0.5;

  // ---- The floors, in the order you walk them ----
  const SHORE = [[-92, -44], [-64, -46], [-56, -32], [-62, -16], [-82, -14], [-94, -26]];
  const POINT = [[-98, 0], [-62, -2], [-52, 12], [-58, 30], [-82, 32], [-100, 16]];                        // the lighthouse's rock
  const WEST = [[-84, 40], [-56, 38], [-52, 62], [-56, 86], [-76, 90], [-86, 66]];                          // the west stilt-walk
  const RACKS = [[-78, 84], [-50, 82], [-40, 98], [-42, 120], [-66, 122], [-80, 104]];                      // the drying-rack square
  const TRY = [[-28, 94], [-4, 96], [6, 112], [0, 134], [-22, 138], [-30, 118]];                            // the try-works at the bay's head
  const CHAPEL = [[-4, 116], [24, 114], [34, 130], [26, 150], [2, 152], [-8, 136]];                         // the chapel yard
  const SHED = [[28, 110], [58, 106], [72, 122], [66, 146], [40, 150], [28, 134]];                          // the boatshed: the Rending Brother's
  const EAST = [[42, 58], [74, 56], [82, 74], [76, 98], [46, 98], [40, 80]];                                // the east stilt-walk
  const HARBOUR = [[42, 12], [76, 10], [86, 28], [78, 50], [50, 50], [38, 30]];                             // the east horn's harbour
  const DECK = [[-26, 18], [0, 10], [20, 20], [22, 50], [2, 60], [-22, 54], [-32, 36]];                    // the flensing deck: hers

  const rooms = [], ramps = [], land = [];
  const room = (id, outline, y, look, o = {}) => rooms.push({ id, outline, y, open: true, ...look, edges: outline.map(() => R_), railHeight, railGuard, height: 8, ...o });
  room('shore', SHORE, 0, shingle, { railHeight: KERB });
  room('point', POINT, 6, rock);
  room('west', WEST, 4, boards);
  room('racks', RACKS, 4, boards);
  room('try', TRY, 2, yard);
  room('chapel', CHAPEL, 2, yard);
  room('shed', SHED, 2, boards);
  room('east', EAST, 4, boards);
  room('harbour', HARBOUR, 3, boards);
  rooms.push({ id: 'pier', rect: [14, 44, 31, 41], y: 3, open: true, ...boards, edges: { n: R_, s: R_, e: O_, w: O_ }, railHeight, railGuard, height: 6 });
  room('deck', DECK, 3, deck);

  // ---- The ways between: stairs and ramps (a flat piece at each end joins it to its floor; see js/levels/frostgate.js) ----
  const ramp = (id, rect, axis, from, to, look, o = {}) => ramps.push({ id, rect, axis, from, to, height: 6, edges: axis === 'z' ? { e: R_, w: R_ } : { n: R_, s: R_ }, railHeight, railGuard, ...look, ...o });
  const flat = (id, rect, y, look, axis) => rooms.push({ id, rect, y, open: true, ...look, edges: axis === 'z' ? { e: R_, w: R_, n: O_, s: O_ } : { n: R_, s: R_, e: O_, w: O_ }, railHeight, railGuard, height: 6 });
  flat('point-stair-foot', [-80, -70, -18, -14], 0, rock, 'z');
  ramp('point-stair', [-80, -70, -14, -2], 'z', 0, 6, rock, { stairs: true });       // up the rock stair to the lighthouse
  flat('point-stair-head', [-80, -70, -2, 2], 6, rock, 'z');
  flat('west-stair-head', [-76, -66, 26, 30], 6, rock, 'z');
  ramp('west-stair', [-76, -66, 30, 40], 'z', 6, 4, boards, { stairs: true });         // down onto the west stilt-walk
  flat('west-stair-foot', [-76, -66, 40, 44], 4, boards, 'z');
  flat('try-stair-head', [-46, -42, 102, 114], 4, boards, 'x');
  ramp('try-stair', [-42, -32, 102, 114], 'x', 4, 2, boards, { stairs: true });        // down to the try-works
  flat('try-stair-foot', [-32, -27, 102, 114], 2, yard, 'x');
  flat('east-stair-head', [50, 58, 108, 112], 2, boards, 'z');
  ramp('east-stair', [50, 58, 96, 108], 'z', 4, 2, boards, { stairs: true });          // up out of the boatshed onto the east walk
  flat('east-stair-foot', [50, 58, 92, 96], 4, boards, 'z');
  flat('harbour-stair-head', [56, 64, 58, 62], 4, boards, 'z');
  ramp('harbour-stair', [56, 64, 48, 58], 'z', 3, 4, boards, { stairs: true });       // down to the harbour
  flat('harbour-stair-foot', [56, 64, 44, 48], 3, boards, 'z');

  // ---- The land under the floors (the sea's shader sees 12 shores at most) ----
  land.push({ outline: grow(SHORE, 2), top: -0.1, kind: 'rock' });
  land.push({ outline: [[-120, 0], [-81, -1.5], [-69, -1.5], [-58, -8], [-46, 12], [-52, 36], [-65, 36.6], [-65, 29], [-77, 29], [-77, 37.4], [-84, 38], [-120, 24]], top: 5.9, kind: 'rock' });   // clear of both stairs (camera-walk: the camera went into the rock on them)   // the point's rock, the lighthouse on its west cliff
  // under the rock stair: its south edge follows the shore's grown north edge (the two share an edge, never an area; a
  // full rectangle here overlapped the shore's ground at the same height, the zfight the sweep found, pass 469)
  land.push({ outline: [[-84, -13.385], [-82.816, -12.174], [-66, -13.975], [-66, 4], [-84, 4]], top: -0.1, kind: 'rock' });
  land.push({ outline: [[-36, 90], [10, 92], [40, 108], [74, 104], [80, 150], [-10, 158], [-38, 140]], top: 1.0, kind: 'rock' });   // the bay's head, under the try-works and the shed

  // ---- The village (js/baked/stormhold-places.js, tools/blender/sh_places.py): drawn beside the walks, never on them ----
  // [model, x, floor y, z, yaw]: a house's door (+z) and a rack's face turned to the walk it stands by; the lighthouse on
  // the point's west cliff. tests/stormhold-blockout.cjs holds every piece off the walked floors.
  const E_ = r3(PI / 2), W_ = r3(-PI / 2), N_ = 0, S_ = r3(PI);
  const pieces = [
    ['sh-light', -112, 6, 12, E_],
    ['sh-house', -94, 4, 48, E_], ['sh-house', -95, 4, 62, E_], ['sh-house', -93, 4, 77, E_], ['sh-house', -44, 4, 50, W_], ['sh-house', -45, 4, 66, W_],
    ['sh-house', -90, 4, 100, E_], ['sh-house', -86, 4, 116, E_], ['sh-house', -56, 4, 131, S_], ['sh-rack', -70, 4, 127, S_], ['sh-rack', -28, 4, 88, W_],
    ['sh-house', -16, 2, 147, S_], ['sh-rack', -32, 2, 143, S_], ['sh-house', 12, 2, 161, S_], ['sh-house', 36, 2, 158, S_], ['sh-rack', 56, 2, 155, S_],
    ['sh-house', 80, 2, 136, W_], ['sh-house', 92, 4, 86, W_], ['sh-house', 92, 4, 70, W_], ['sh-house', 32, 4, 86, E_], ['sh-rack', 32, 4, 70, E_],
    ['sh-house', 94, 3, 24, W_], ['sh-house', 60, 3, 1, N_], ['sh-house', 44, 3, 2, N_],
  ];
  const pieceColors = { plank: 0x5e5650, post: 0x2a2018, dark: 0x0e0c0c, window: 0xffc860, roof: 0x16161a, stone: 0x4a4a50, meat: 0x8a2a1e,
    wall: 0xe0dcd2, band: 0xa81c14, iron: 0x141418 };

  // ---- Fight spots (STORMHOLD_FOES fills them) ----
  // at: the spot's centre; y its floor; r its clear radius; trigger the ground that wakes it; from: where the player comes
  // in (foes face it); way: the way on, lit once it is won; lantern: a checkpoint on its way out.
  const SPOTS = [
    { id: 'shingle', at: [-76, -30], y: 0, r: 10, from: [-82, -40], trigger: SHORE, way: { x: -75, z: -14, along: 'x', width: 10 } },
    { id: 'lighthouse', at: [-72, 14], y: 6, r: 12, from: [-75, 0], trigger: POINT, way: { x: -71, z: 30, along: 'x', width: 10 } },
    { id: 'stilts', at: [-70, 54], y: 4, r: 11, from: [-71, 42], trigger: [-86, -50, 38, 66], way: { x: -68, z: 66, along: 'x', width: 16 } },
    { id: 'nets', at: [-68, 78], y: 4, r: 10, from: [-69, 66], trigger: [-86, -50, 66, 84], way: { x: -64, z: 88, along: 'x', width: 14 } },
    { id: 'racks', at: [-58, 104], y: 4, r: 13, from: [-64, 88], trigger: RACKS, way: { x: -42, z: 108, along: 'z', width: 12 } },
    { id: 'tryworks', at: [-14, 116], y: 2, r: 12, from: [-26, 108], trigger: TRY, way: { x: -2, z: 128, along: 'z', width: 10 },
      lantern: { x: -4, z: 126, yaw: r3(PI / 2) } },   // the bay's head: the middle of the road
    { id: 'chapel', at: [14, 134], y: 2, r: 12, from: [0, 128], trigger: CHAPEL, way: { x: 30, z: 128, along: 'z', width: 10 } },
    { id: 'boatshed', at: [50, 130], y: 2, r: 14, from: [32, 128], trigger: SHED, way: { x: 54, z: 110, along: 'x', width: 8 } },
    { id: 'fishracks', at: [60, 84], y: 4, r: 12, from: [54, 94], trigger: [40, 82, 74, 98], way: { x: 60, z: 74, along: 'x', width: 14 } },
    { id: 'lofts', at: [60, 68], y: 4, r: 10, from: [60, 78], trigger: [40, 82, 56, 74], way: { x: 60, z: 60, along: 'x', width: 8 } },
    { id: 'harbour', at: [62, 28], y: 3, r: 14, from: [60, 46], trigger: HARBOUR, way: { x: 42, z: 36, along: 'z', width: 10 },
      lantern: { x: 45, z: 36, yaw: r3(-PI / 2) } },
  ];

  // The storm (js/storm-mark.js): how long the sky waits, how long a mark lasts, what its bolt takes. Picked by play
  // (pass 441, `Call:` lines in its commits): long enough to hand it on and to keep it off you, short enough that every
  // fight sees it fall more than once.
  const storm = { first: 1.5, again: 4, count: 9, pass: 2.2, guard: 1, back: 'red', bolt: { player: 0.06, foe: 0.6, boss: 0.05 }, splash: { radius: 3.4, share: 0.5 } };
  const KIND = { flenser: 'shFlenser', whaler: 'shWhaler', gull: 'shGull', wife: 'shStormWife', brother: 'shBrother' };
  const fill = typeof STORMHOLD_FOES !== 'undefined' ? STORMHOLD_FOES : {};
  const zoneOf = S => {
    const F = fill[S.id] || { foes: [{ kind: 'flenser', at: [0, 4] }] }, toward = face(S.at[0], S.at[1], S.from);
    // `at`: [side, ahead] m in the spot's own frame, ahead away from the way in
    const fx = -S0(toward), fz = -C0(toward), sx = -fz, sz = fx;
    const enemies = F.foes.map(f => {
      const [s, a] = f.at || [0, 0], x = r3(S.at[0] + sx * s + fx * a), z = r3(S.at[1] + sz * s + fz * a);
      return { enemy: KIND[f.kind], spawn: { x, z, y: S.y, yaw: r3(face(x, z, S.from)) } };
    });
    return { id: `sh-${S.id}`, might: F.might || { damage: 1.0, health: 1.2 }, view: { distance: S.r >= 13 ? 1.2 : 1.05 }, trigger: S.trigger, way: S.way, storm: true,
      ...(S.lantern ? { lantern: S.lantern } : {}), floor: S.y, why: (F.why || `a stand-in at the ${S.id}`).slice(0, 90), enemies };
  };
  const AGATHE = [-8, 3, 36];
  const bossZone = { id: 'sh-deck', might: { damage: 0.95, health: 2, pace: 1.15 }, view: { distance: 1.3 }, trigger: DECK, floor: 3, storm: true,
    way: { x: -28, z: 36, along: 'z', width: 6 }, why: 'Mother Agathe on the flensing deck at the end of the pier, in her storm',
    enemies: [{ enemy: 'agathe', spawn: { x: AGATHE[0], y: AGATHE[1], z: AGATHE[2], yaw: r3(face(AGATHE[0], AGATHE[2], [16, 36])) } }] };

  // Night in the storm: a cold moon through torn cloud, the lighthouse and the lamp windows warm; never black.
  const atmosphere = { background: 0x2a3444, fog: 0x2e3848, fogDensity: 0.0048,
    moon: { color: 0xc8d8f0, intensity: 2.6, position: [40, 40, -60] }, ambient: { color: 0x7a88a8, intensity: 1.45 },
    hemi: { sky: 0x8a9ac0, ground: 0x2a2a30, intensity: 0.8 }, exposure: 0.64, rim: 0xb8d0ff,
    front: { color: 0xc8d4ec, intensity: 0.9 },
    grade: { shadowTint: [0.9, 0.95, 1.12], highlightTint: [1.04, 1.0, 0.94], saturation: 1.05 },
    sky: { zenith: 0x1a2232, sun: 0xb8c8e8, sunDir: [0.4, 0.35, -0.6] }, embers: 0, dust: 0.02,
    surface: { moss: 0.2, grime: 0.5 }, banners: [0xf0b414, 0x18161e] };

  const start = { x: -82, z: -40 };
  const spotList = SPOTS.map(S => {   // the scene stand points, for tools
    const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]) || 1, ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
    return { id: S.id, at: S.at, y: S.y, r: S.r, from: S.from.map(r3), shot: [r3(S.at[0] + ux * 9), S.y + 4, r3(S.at[1] + uz * 9)] };
  }).concat([{ id: 'deck', at: [AGATHE[0], AGATHE[2]], y: 3, r: 16, from: [16, 36], shot: [18, 7, 36] }]);
  return {
    id: 'stormhold', layout: 'rooms', alert: true, cull: true, wakeZones: true, blockout: true,
    turns: { at: 1, fighters: 3 },
    name: 'Stormhold',
    description: 'Mother Agathe\'s whaling village in the endless storm. The storm marks one of you: a blow hands it on.',
    help: 'Checkpoints: the lanterns at the try-works and at the pier head.',
    wallHeight: 7, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, rooms, ramps, blocks: [], houses: [], props: [], storm,
    realm: { lightning: { every: [5, 10], color: 0xc8dcff }, weather: [{ kind: 'rain', amount: 1.4 }] },
    // The way across, as a player walks it (tools/level-way.cjs): up the rock stair, down the west stair, round the bay's
    // head, up the east stair, down to the harbour, out along the pier.
    walk: [[-82, -40, 0], [-76, -30, 0], [-75, -16, 0], [-75, 0, 6], [-72, 14, 6], [-71, 28, 6], [-71, 42, 4], [-70, 54, 4], [-68, 78, 4], [-62, 92, 4],
      [-58, 104, 4], [-44, 108, 4], [-28, 108, 2], [-14, 116, 2], [0, 128, 2], [14, 134, 2], [32, 128, 2], [50, 128, 2], [54, 110, 2], [54, 94, 4],
      [60, 84, 4], [60, 68, 4], [60, 60, 4], [60, 46, 3], [62, 30, 3], [46, 36, 3], [16, 36, 3], [0, 36, 3]],
    harbour: {
      sea: { y: -1.2, shallow: 0x3a5a6a, mid: 0x26404e, deep: 0x16283a, foam: 0xd8e2ea, mark: 0xc8d4de, marks: 0.6, centre: [-10, 60], size: 1200, fade: [200, 600] },
      far: 900, land, pieces, pieceColors,
      boats: [[-86, -48, 0.3], [70, 4, 2.6], [84, 18, 1.4]],   // your boat on the shingle; whaleboats at the harbour
      fires: [[-420, -200, 18, 8]],
      islands: [[-260, 120, 60, 40, 30, 0.6], [240, 60, 50, 46, 26, 0.6], [200, 420, 70, 60, 34, 0.6], [-200, 380, 50, 40, 30, 0.6]],
      // the storm's own sky: low black-blue cloud over the whole bay, never a fair-weather puff
      clouds: [[-120, 62, 200, 200, 0, 0x262a36], [180, 66, 260, 210, 1, 0x2c303c], [-40, 58, 460, 190, 2, 0x22263a], [260, 62, -40, 180, 3, 0x2a2e3a],
        [-20, 70, 40, 220, 4, 0x1e2230], [-200, 64, -120, 190, 5, 0x262a36], [120, 68, -160, 200, 6, 0x2c303c]],
      colors: { wall: 0x34363c, weed: 0x2e3e3a, coping: 0x4a4c54, rock: 0x3a3c44, rock2: 0x30323a, rock3: 0x4a4c54, grass: 0x3a4a3c,
        plank: 0x5a4a3c, plank2: 0x4e4034, plank3: 0x665444, dark: 0x1e1812, pile: 0x2e241a, beam: 0x3a2c20, bollard: 0x2a2624, post: 0x3a2c20, rope: 0xa89068,
        port: 0x141018, boat: 0x4a3a2c, boatSeat: 0x7a5a3a, wheel: 0x5a4028, island: 0x2a2e34, islandTop: 0x3a443c,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    start: { ...start, yaw: r3(face(start.x, start.z, [-76, -30])) },
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), bossZone],
    dispersed: [],
    story: {
      boss: 'agathe', lantern: 'post',
      par: { time: 1400, damage: 500 },
      twoCheckpoints: true,
      tries: [5, 9],   // tier 5: a step past tier 4's (PLAN S5: boss tries rise island by island)
      // Agathe's end sails on to the next island in the road (pass 446: Brassdeep, tier 5; Brassdeep's end sails on to Starspire).
      doors: [{ id: 'sh-door', x: -29.5, z: 36, yaw: r3(-PI / 2), to: 'brassdeep', trigger: [-31, -28, 34.4, 37.6] }],
      cutscenes: [
        // The opening: from your shoulder up to the lighthouse. (pass 455: one shot, STORY.md "How it is told")
        { id: 'sh-opening', at: 'start', then: { goal: [-75, 1.2, -16] }, shots: [
          { time: 2.8, from: [-86, 3.5, -48], to: [-85, 4, -45], look: [-76, 8, -10], lookTo: [-86, 18, 12], line: 'Stormhold. The storm takes one of you at a time.' },
        ] },
        // Her entrance: off the end of the pier, her on the flensing deck, the hook in both hands.
        { id: 'sh-agathe', trigger: [14, 22, 31, 41], then: { goal: [AGATHE[0], 6, AGATHE[2]] }, shots: [
          { time: 2.4, from: [20, 6, 36], to: [17, 6.4, 36], look: [AGATHE[0], 5, AGATHE[2]], lookTo: [AGATHE[0], 6, AGATHE[2]], line: 'Hold on, child. I never let go.' },
        ] },
      ],
    },
    spots: spotList,
  };
})();
STORY_LEVELS.push(STORMHOLD);
// (pass 509, R5) Agathe's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in js/data/rush.js): the
// sea wharf's deck and rails on ARENA's own bounds, under Stormhold's black-blue storm, with the fortress's crenellated
// walls, a tower, and the lightning beacons on the quays about it. No `story`. Every box and prop sits outside the ring
// (|x| > 18 or |z| > 13, and clear of the walls). `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const STORMHOLD_BACKDROP = (() => {
  const C = STORMHOLD.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [], BOLT = 0xbfd8ff;
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  block(0, 15.6, 48, 2.8, C.coping); block(0, -15.6, 48, 2.8, C.coping);             // the quay either side of the deck
  block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  for (let x = -20; x <= 20; x += 4) { B.push([x, TOP, -15.6, 1.6, 1.4, 1.6, C.wall]); B.push([x, TOP, 15.6, 1.6, 1.4, 1.6, C.wall]); }   // crenellations on the walls
  block(0, -17.4, 48, 1.6, C.wall, 4.6); block(0, 17.4, 48, 1.6, C.wall, 4.6);       // the fortress's outer walls, behind the merlons
  block(-27, -8, 6, 6, C.rock, 12); block(-27, -8, 6.8, 6.8, C.wall, 1.6, 10.4);      // a fortress tower, its battlement cap on top
  for (const [x, z] of [[-30.2, -10.8], [-23.8, -10.8], [-30.2, -5.2], [-23.8, -5.2]]) B.push([x, 12.0, z, 1.2, 1.2, 1.2, C.wall]);   // merlons on its cap (top at y 12)
  block(27, 6, 5, 5, C.wall, 7);                                                       // a squat gatehouse on the east sea
  for (const z of [-10, 10]) {                                                        // lightning beacons on the quays: a column, its glow on top
    B.push([21.6, TOP, z, 1.0, 9, 1.0, C.beam]); B.push([21.6, TOP + 9, z, 1.8, 0.4, 1.8, C.dark]);
    B.push([21.6, TOP + 9.4, z, 0.7, 0.7, 0.7, BOLT, true]);
  }
  B.push([-21.6, TOP, 0, 1.0, 9, 1.0, C.beam]); B.push([-21.6, TOP + 9, 0, 1.8, 0.4, 1.8, C.dark]); B.push([-21.6, TOP + 9.4, 0, 0.7, 0.7, 0.7, BOLT, true]);
  P.push({ kind: 'cannon', x: 20.5, z: -6, yaw: -Math.PI / 2 }, { kind: 'crates', x: -20.5, z: 11, yaw: 0.2 },
    { kind: 'rack', x: -20.5, z: -15, yaw: 0 }, { kind: 'boulders', x: 20.5, z: 13, yaw: 0.8 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const STORMHOLD_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'stormhold-boss-arena', name: 'Stormhold, the storm fortress',
    description: 'Agathe\'s island: the sea wharf\'s deck and rails in a storm, with the fortress walls and lightning beacons about it.',
    help: 'The sea wharf\'s deck and rails, with Stormhold\'s crenellated walls, its tower and lightning beacons about it, under a black-blue storm.',
    atmosphere: STORMHOLD.atmosphere, bonfires: [], dispersed: [], backdrop: STORMHOLD_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(STORMHOLD_BOSS_ARENA);
}

late.register({ get STORMHOLD() { return STORMHOLD; }, get STORMHOLD_BACKDROP() { return STORMHOLD_BACKDROP; } });
export { STORMHOLD, STORMHOLD_BACKDROP };
