'use strict';
// ============================================================================
// Hook Rock: Big Bertil's prison stack, the Story's third island (PLAN S5; the sheet docs/islands/hookrock/sheet.md;
// fight table and log docs/story/hookrock-progress.md). Pass 370's block-out: the whole climb in plain geometry, every
// fight in its place, the two checkpoints, the miniboss's gallery and Bertil's yard, walkable start to boss.
// ============================================================================
// x east, z north. The stack stands in the sea; one road climbs it counter-clockwise, once round, never doubling back,
// from your cell at sea level to the exercise yard on the summit 52 m up. The cliff of the stack rises on the inside
// of every gallery (cell fronts below, bare rock above), the drop and the sea on the outside.
//   Your cell (y 0)            south, at the bottom of a shaft: Bertil's hand drops you in.
//   The Deep Cells (y 0)       the cell row; a Bolter in the cell across.                        fight 1
//   The Flood Hall (y 0)       a sea cave the tide half fills; riot.                             fight 2
//   The Seaward Stair (0-10)   up the east face into the first daylight; a Hound at its head.    fight 3
//   Gallery One (y 10)         north along the east face, cell bars on the left, the sea right.  fights 4, 5
//   The Laundry (y 10)         the north-east corner, wet sheets on poles: the Trusty.           fight 6, checkpoint 1
//   The Laundry Stair (10-18)  west, up to the north face.
//   The Mess Hall (y 18)       the widest room, its tables; riot.                                fight 7
//   The Kitchens (y 18)        the north-west corner, a hearth; riot.                            fight 8
//   The Gale Stair (18-26)     south, up from the Kitchens onto the west wall.
//   The Gale Walls (y 26)      the long west wall, open to the storm on its sea side.            fights 9, 10
//   The Bend Stair (26-34)     east, round the south-west corner.
//   The Wall Walk (y 34)       a Bolter drops from the lighthouse stair.                         fight 11
//   The Lighthouse Foot (y 34) a Turnkey and his Hound.                                          fight 12
//   The Lighthouse Stair (34-42) north, up into the summit's core.
//   The Landing (y 42)         riot.                                                             fight 13, checkpoint 2 in the lamp room
//   The Lamp Room (y 48)       right before the boss.
//   The Yard (y 52)            the summit, 40 x 28 m, the lighthouse biting into its east corner: Big Bertil.
// Fight places are named spots (`SPOTS`); who stands in them is js/levels/hookrock-foes.js, keyed by spot id.
// Reached by every player out of Mosshorn's nave (pass 407, its `mh-out` door); Corvel's chart still offers the stand-in room.
// Loaded after js/levels/hookrock-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS).
const HOOKROCK = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, E = Math.PI / 2;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  // (pass 407) railGuard, as Corvel's (pass 386): every rail here stands over a drop (the sea under the walls, the stack's
  // floors), and a blow carried bodies over the 1.1 m rail: fresh-play fell off Bertil's yard, a riot's Turnkey off the
  // Gale Walls. Bodies meet the rails 3 m higher, unseen.
  const W_ = 'wall', R_ = 'rail', O_ = 'open', K_ = 'rock', railHeight = 1.1, railGuard = 3;
  const poly = r => [[r[0], r[2]], [r[1], r[2]], [r[1], r[3]], [r[0], r[3]]];

  // ---- The places, in the order you walk them (each outline counter-clockwise; an edge per side) ----
  const CELL = [[-5, -106], [5, -106], [5, -94], [3, -94], [-3, -94], [-5, -94]];
  const DEEP = [[-20, -94], [-5, -94], [-3, -94], [3, -94], [5, -94], [44, -94], [44, -76], [4, -76], [-4, -76], [-20, -76]];
  const ACROSS = [[-4, -76], [4, -76], [4, -68], [-4, -68]];                                  // the Bolter's cell, across from yours
  const FLOOD = [[44, -94], [60, -102], [84, -100], [92, -80], [86, -62], [70, -62], [52, -70], [44, -76]];
  const SEAWARD = [70, 86, -62, -38];                                                          // 0 to 10
  const GALLERY = [[70, -38], [86, -38], [92, -10], [90, 20], [86, 46], [64, 46], [66, 20], [66, -10], [70, -30]];
  const LAUNDRY = [[64, 46], [86, 46], [92, 66], [80, 88], [58, 94], [44, 82], [44, 66], [54, 56]];
  const LAUNDRY_STAIR = [28, 44, 66, 82];                                                      // 18 (west) to 10 (east)
  const MESS = [[28, 60], [28, 66], [28, 82], [28, 94], [2, 102], [-28, 96], [-30, 64], [0, 58]];
  const KITCHENS = [[-30, 64], [-28, 96], [-52, 94], [-68, 76], [-66, 48], [-50, 48], [-40, 56]];
  const GALE_STAIR = [-66, -50, 30, 48];                                                       // 26 (south) to 18 (north)
  const GALE = [[-50, 30], [-66, 30], [-76, 20], [-80, -4], [-72, -30], [-60, -54], [-40, -58], [-40, -42], [-48, -16]];
  const BEND_STAIR = [-40, -24, -58, -42];                                                     // 26 (west) to 34 (east)
  const WALK = [[-24, -58], [-4, -64], [-4, -40], [-24, -42]];
  const FOOT = [[-4, -64], [18, -66], [28, -50], [20, -38], [14, -38], [-2, -38], [-4, -40]];
  const LIGHT_STAIR = [-2, 14, -38, -16];                                                      // 34 to 42
  const LANDING = [[-12, -16], [-2, -16], [14, -16], [20, -16], [22, 0], [6, 0], [-6, 0], [-14, -2]];
  const LAMP_STAIR = [-6, 6, 0, 12];                                                           // 42 to 48
  const LAMP = [[-10, 12], [-6, 12], [6, 12], [10, 12], [10, 20], [6, 20], [-6, 20], [-10, 20]];
  const YARD_STAIR = [-6, 6, 20, 28];                                                          // 48 to 52
  const YARD = [[-16, 30], [-6, 28], [6, 28], [16, 30], [22, 40], [18, 54], [-8, 56], [-18, 46]];
  // Two fights share a gallery each: its near and far halves.
  const GALLERY_S = [[70, -38], [86, -38], [92, -10], [90.9, 6], [66, 6], [66, -10], [70, -30]];
  const GALLERY_N = [[66, 6], [90.9, 6], [90, 20], [86, 46], [64, 46], [66, 20]];
  const GALE_N = [[-50, 30], [-66, 30], [-76, 20], [-80, -4], [-79.4, -6], [-48.4, -6]];
  const GALE_S = [[-79.4, -6], [-72, -30], [-60, -54], [-40, -58], [-40, -42], [-48, -16], [-48.4, -6]];

  // Wet whitewash and grey stone (the sheet's palette): each floor a shade of slate, lighter as you climb.
  const cellStone = { floor: 0x4a4e54, wall: 0x6e7278 }, wetStone = { floor: 0x5a6068, wall: 0x8a9098 };
  const whitewash = { floor: 0x646a70, wall: 0xb4b8bc }, yardStone = { floor: 0x6c7076, wall: 0x9a9ea4 };
  const room = (id, outline, y, look, edges, o = {}) => ({ id, outline, ...(y ? { y } : {}), open: true, ...look, edges, railHeight, railGuard, ...o });
  const rooms = [
    room('cell', CELL, 0, cellStone, [W_, W_, W_, O_, W_, W_], { height: 10 }),
    room('deep-cells', DEEP, 0, cellStone, [W_, W_, O_, W_, W_, O_, W_, O_, W_, W_], { height: 10 }),
    room('cell-across', ACROSS, 0, cellStone, [O_, W_, W_, W_], { height: 10 }),
    room('flood-hall', FLOOD, 0, wetStone, [R_, R_, R_, R_, O_, W_, W_, O_], { height: 8 }),
    room('gallery-one', GALLERY, 10, whitewash, [O_, R_, R_, R_, O_, W_, W_, W_, W_], { height: 8 }),
    // the Trusty's gallery: poles for the sheets on their lines
    room('laundry', LAUNDRY, 10, whitewash, [O_, R_, R_, R_, R_, O_, W_, W_], { height: 8,
      pillars: [[62, 66, 0.5], [82, 57, 0.5], [82, 72, 0.5], [70, 82, 0.5], [58, 78, 0.5]], pillarHeight: 4 }),
    room('mess-hall', MESS, 18, whitewash, [W_, O_, W_, R_, R_, O_, W_, W_], { height: 8 }),
    room('kitchens', KITCHENS, 18, wetStone, [O_, R_, R_, R_, O_, K_, K_], { height: 8 }),
    room('gale-walls', GALE, 26, wetStone, [O_, R_, R_, R_, R_, R_, O_, K_, K_], { height: 8 }),
    room('wall-walk', WALK, 34, wetStone, [R_, O_, K_, O_], { height: 8 }),
    room('light-foot', FOOT, 34, wetStone, [R_, R_, R_, K_, O_, K_, O_], { height: 8 }),
    room('landing', LANDING, 42, whitewash, [R_, O_, R_, R_, K_, O_, K_, R_], { height: 6 }),
    room('lamp-room', LAMP, 48, whitewash, [W_, O_, W_, W_, W_, O_, W_, W_], { height: 6 }),
    room('yard', YARD, 52, yardStone, [W_, O_, W_, R_, R_, R_, R_, R_], { height: 6,
      pillars: [[-8, 39.5, 3], [11, 38.5, 3], [-10, 49.5, 3], [13.5, 46.5, 3]], pillarHeight: 3 }),
  ];
  const ramps = [
    { id: 'seaward-stair', rect: SEAWARD, axis: 'z', from: 0, to: 10, stairs: true, height: 8, edges: { e: R_, w: K_ }, railHeight, railGuard, ...wetStone },
    { id: 'laundry-stair', rect: LAUNDRY_STAIR, axis: 'x', from: 18, to: 10, stairs: true, height: 8, edges: { n: R_, s: K_ }, railHeight, railGuard, ...whitewash },
    { id: 'gale-stair', rect: GALE_STAIR, axis: 'z', from: 26, to: 18, stairs: true, height: 8, edges: { w: R_, e: K_ }, railHeight, railGuard, ...wetStone },
    { id: 'bend-stair', rect: BEND_STAIR, axis: 'x', from: 26, to: 34, stairs: true, height: 8, edges: { s: R_, n: K_ }, railHeight, railGuard, ...wetStone },
    { id: 'light-stair', rect: LIGHT_STAIR, axis: 'z', from: 34, to: 42, stairs: true, height: 6, edges: { e: R_, w: R_ }, railHeight, railGuard, ...whitewash },
    { id: 'lamp-stair', rect: LAMP_STAIR, axis: 'z', from: 42, to: 48, stairs: true, height: 6, edges: { e: W_, w: W_ }, ...whitewash },
    { id: 'yard-stair', rect: YARD_STAIR, axis: 'z', from: 48, to: 52, stairs: true, height: 6, edges: { e: W_, w: W_ }, ...yardStone },
  ];
  // What a fight plays round: the Mess Hall's tables (the Chain Gang's chain snags on them; stalls stand in), the
  // Kitchens' hearth, the yard's stone blocks (Bertil's Hide and Seek; its pillars), and the lighthouse's tower over the
  // yard's east corner, its lamp at 66 m.
  const blocks = [{ rect: [20, 28, 20, 28], y0: 33.9, y1: 66, wall: 0xd8d4cc }];
  const props = [
    ...[[-7, 69], [-7, 89], [13, 69], [13, 89]].map(([x, z]) => ({ kind: 'stall', x, z, y: 18, yaw: 0 })),
    { kind: 'barrels', x: -47, z: 87, y: 18, yaw: 0.3 }, { kind: 'crates', x: -40, z: 90, y: 18, yaw: 0.6 },
  ];
  // ---- The stack in the sea: one rock per tier, each under its floors ----
  const harbour = {
    sea: { y: -1.6, shallow: 0x4a8a96, mid: 0x2a5a6e, deep: 0x16303e, foam: 0xe8eef2, mark: 0xb8c8d0, marks: 0.45, centre: [10, 0], size: 1000, fade: [160, 420] },
    land: [
      { outline: [[-24, -110], [8, -110], [44, -96], [60, -104], [86, -102], [94, -80], [96, -40], [96, 20], [94, 66], [82, 92], [58, 98], [2, 106],
        [-30, 100], [-56, 98], [-72, 78], [-70, 48], [-84, -4], [-76, -34], [-62, -60], [-30, -68], [-24, -94]], top: -0.03, kind: 'rock' },
      { outline: [[40, -64], [68, -60], [70, -38], [86, -38], [92, -10], [90, 20], [86, 46], [92, 66], [80, 88], [58, 94], [44, 82], [44, 66], [30, 58],
        [0, 52], [-30, 56], [-46, 40], [-46, -40], [-30, -62], [-6, -66]], top: 9.9, kind: 'rock' },
      { outline: [[28, 60], [28, 94], [2, 102], [-28, 96], [-52, 94], [-68, 76], [-66, 48], [-50, 48], [-40, 40], [-20, 50], [20, 52]], top: 17.9, kind: 'rock' },
      { outline: [[-50, 30], [-66, 30], [-76, 20], [-80, -4], [-72, -30], [-60, -54], [-40, -58], [-40, -42], [-34, -36], [-34, 24]], top: 25.9, kind: 'rock' },
      { outline: [[-24, -58], [-4, -64], [18, -66], [28, -50], [30, -10], [28, 54], [-18, 54], [-36, 30], [-36, -36], [-24, -42]], top: 33.9, kind: 'rock' },
      { outline: [[-12, -16], [20, -16], [22, 0], [10, 12], [-10, 12], [-14, -2]], top: 41.9, kind: 'rock' },
      { rect: [-10, 10, 12, 28], top: 47.9, kind: 'rock' },
      { outline: YARD, top: 51.9, kind: 'rock' },
    ],
    islands: [[-260, -300, 80, 24, 34, 0.4], [320, -220, 60, 18, 28, 0.5], [-300, 200, 70, 20, 30, 0.45]],
    clouds: [[-80, 96, -260, 200, 0], [160, 104, -240, 190, 1], [-240, 92, 40, 180, 2], [300, 110, 160, 170, 3], [40, 120, 260, 190, 4]],
    colors: { wall: 0x7a7e84, weed: 0x34503e, coping: 0x9a9ea4, rock: 0x5a5e64, rock2: 0x4e5258, rock3: 0x686c72, grass: 0x5a625e,
      plank: 0x6a5a48, plank2: 0x5e4e3e, plank3: 0x766452, dark: 0x2a2a2e, pile: 0x3e3a36, beam: 0x4e4438, bollard: 0x2e2e32, post: 0x4e4438, rope: 0xa89878,
      port: 0x1e1e22, boat: 0x5a4a3a, boatSeat: 0x766452, wheel: 0x5e4a36, island: 0x3a4a44, islandTop: 0x56605a,
      charred: 0x2a2624, charredWale: 0x4a2a22, charredDeck: 0x342c26, charredSail: 0x3a3430, fireGlow: 0xffa040 },
  };

  // ---- Fight spots (js/levels/hookrock-foes.js fills them) ----
  // y the floor's height there; from: where the player comes in (foes face it); way: the way on, lit once the spot is won.
  const SPOTS = [
    { id: 'cells', at: [0, -80], y: 0, trigger: DEEP, from: [0, -94], way: { x: 44, z: -85, along: 'z', width: 18 } },
    { id: 'flood', at: [66, -82], y: 0, trigger: FLOOD, from: [44, -85], way: { x: 78, z: -62, along: 'x', width: 16 } },
    { id: 'stair', at: [78, -34], y: 10, trigger: SEAWARD, from: [78, -62], way: { x: 78, z: -38, along: 'x', width: 16 } },
    { id: 'gallery', at: [78, -4], y: 10, trigger: GALLERY_S, from: [78, -38], way: { x: 78, z: 6, along: 'x', width: 24 } },
    { id: 'gallery-end', at: [76, 32], y: 10, trigger: GALLERY_N, from: [78, 6], way: { x: 75, z: 46, along: 'x', width: 22 } },
    // the miniboss; checkpoint 1 at the top of the Laundry Stair, his gallery behind you
    { id: 'laundry', at: [70, 70], y: 10, trigger: LAUNDRY, from: [75, 46], way: { x: 44, z: 74, along: 'z', width: 16 },
      lantern: { x: 47, z: 74, yaw: r3(-E) } },
    { id: 'mess', at: [2, 80], y: 18, trigger: MESS, from: [28, 74], way: { x: -29, z: 80, along: 'z', width: 30 } },
    { id: 'kitchens', at: [-48, 74], y: 18, trigger: KITCHENS, from: [-29, 80], way: { x: -58, z: 48, along: 'x', width: 16 } },
    { id: 'gale', at: [-64, 12], y: 26, trigger: GALE_N, from: [-58, 30], way: { x: -64, z: -6, along: 'x', width: 30 } },
    { id: 'bend', at: [-60, -34], y: 26, trigger: GALE_S, from: [-64, -6], way: { x: -40, z: -50, along: 'z', width: 16 } },
    { id: 'wall-walk', at: [-14, -50], y: 34, trigger: WALK, from: [-24, -50], way: { x: -4, z: -52, along: 'z', width: 24 } },
    { id: 'light-foot', at: [10, -50], y: 34, trigger: FOOT, from: [-4, -52], way: { x: 6, z: -38, along: 'x', width: 16 } },
    // checkpoint 2 in the lamp room, right before the yard
    { id: 'landing', at: [4, -8], y: 42, trigger: LANDING, from: [6, -16], way: { x: 0, z: 0, along: 'x', width: 12 },
      lantern: { x: 0, z: 15, yaw: 0 } },
  ];
  const fill = typeof HOOKROCK_FOES !== 'undefined' ? HOOKROCK_FOES : {};
  const K = kind => (typeof HOOKROCK_KINDS !== 'undefined' && HOOKROCK_KINDS[kind]) || {};
  const standIn = kind => { const k = K(kind); return (k.enemy && typeof ENEMY_BY_ID !== 'undefined' && ENEMY_BY_ID[k.enemy] ? k.enemy : k.standIn) || 'hollow'; };   // (pass 380) its own foe
  const zoneOf = S => {
    const F = fill[S.id] || { foes: [{ kind: 'bolter', at: [0, 0] }] }, toward = face(S.at[0], S.at[1], S.from);
    // (pass 387) the island's big idea: a fight of two sides is a riot (js/riot.js), its foes each on their kind's side
    const riot = new Set(F.foes.map(f => K(f.kind).side).filter(Boolean)).size >= 2;
    // `at` is [across the way in, toward it] from the spot, so a fight reads the same whichever way its place turns
    const enemies = F.foes.map(f => {
      const [a, b] = f.at || [0, 0], x = r3(S.at[0] + Math.cos(toward) * a + Math.sin(toward) * b), z = r3(S.at[1] - Math.sin(toward) * a + Math.cos(toward) * b);
      return { enemy: standIn(f.kind), spawn: { x, y: S.y, z, yaw: f.yaw !== undefined ? f.yaw : r3(face(x, z, S.from)) }, ...(riot ? { side: K(f.kind).side } : {}) };
    });
    return { id: `hr-${S.id}`, might: F.might || { damage: 0.7 }, view: { distance: 1.1 }, trigger: S.trigger, way: S.way,
      ...(riot ? { riot: F.riot || true } : {}),
      ...(S.lantern ? { lantern: S.lantern } : {}), ...(S.y ? { floor: S.y } : {}),
      why: F.why || `a stand-in at the ${S.id}`, enemies };
  };
  const BERTIL = [2, 52, 46];
  // (pass 401) a late island's boss: 3-6 tries for a new player (PLAN S5; tools/story-curve.cjs --level=hookrock). At 0.7 he
  // fell at the first try 15 times in 16; Story tunes with these multipliers, never his stats (Rush shares them).
  const bertilZone = { id: 'hr-bertil', might: { damage: 1.4, health: 1.8, pace: 1.35, rest: 0.7 }, view: { distance: 1.25 }, trigger: YARD, floor: 52, way: { x: 2, z: 52, along: 'x', width: 10 },
    why: 'Big Bertil in his exercise yard, the storm on the summit',
    enemies: [{ enemy: 'giant', spawn: { x: BERTIL[0], y: BERTIL[1], z: BERTIL[2], yaw: r3(face(BERTIL[0], BERTIL[2], [0, 28])) } }] };

  // Where a scene's camera stands for each place, and what it looks at: the player at the place's way in, facing into it
  // (tools/level-frames.cjs takes a frame at each; a fight's scene starts from its place's). [name, [x, z], [look x, z]]
  const views = [
    ['cell', [0, -100], [0, -80]], ['deep-cells', [-2, -90], [44, -80]], ['flood-hall', [46, -85], [70, -80]], ['seaward-stair', [78, -64], [78, -38]],
    ['gallery-one', [78, -36], [78, 0]], ['gallery-end', [78, 6], [76, 40]], ['laundry', [75, 48], [66, 74]], ['laundry-stair', [46, 74], [28, 74]],
    ['mess-hall', [26, 74], [0, 80]], ['kitchens', [-28, 78], [-52, 74]], ['gale-walls', [-58, 28], [-66, 0]], ['bend', [-66, -6], [-56, -46]],
    ['wall-walk', [-26, -50], [-4, -52]], ['light-foot', [-2, -52], [14, -50]], ['light-stair', [6, -40], [6, -16]], ['landing', [6, -14], [0, 0]],
    ['lamp-room', [0, 13], [0, 26]], ['yard', [0, 30], [2, 46]],
  ].map(([name, at, look]) => ({ name, at, look }));
  // The road, start to boss: the points a walk goes through in order, [x, z] or [x, z, floor y] (tools/level-way.cjs).
  const walk = [[0, -100], [0, -90], [30, -84], [66, -82], [78, -64], [78, -36], [78, -4], [76, 32], [75, 48], [70, 70], [46, 74], [28, 74], [2, 80],
    [-28, 80], [-48, 74], [-58, 50], [-58, 28], [-64, 12], [-64, -6], [-60, -34], [-42, -50], [-24, -50], [-14, -50], [10, -50], [6, -40], [6, -16, 42],
    [0, -6, 42], [0, 2, 42], [0, 14, 48], [0, 26, 51], [2, 40, 52]];

  const atmosphere = { background: 0x5c6670, fog: 0x606a74, fogDensity: 0.005,
    moon: { color: 0xe4e8f0, intensity: 2.4, position: [30, 90, -40] }, ambient: { color: 0x8a94a4, intensity: 1.4 },
    hemi: { sky: 0xa4b0c0, ground: 0x3a3a3e, intensity: 0.8 }, exposure: 0.6, rim: 0xc8d4e8, dust: 0, embers: 0, debris: 0,
    grade: { shadowTint: [0.9, 0.96, 1.1], highlightTint: [1.0, 1.0, 1.02], saturation: 0.95 },
    sky: { zenith: 0x3a4452, sun: 0xd8dce4, sunDir: [0.3, 0.8, -0.4] }, surface: { moss: 0.3, grime: 0.5 } };

  const start = { x: 0, z: -100 };
  return {
    id: 'hookrock', layout: 'rooms', alert: true, cull: true, wakeZones: true,
    turns: { at: 1, fighters: 3 },
    name: 'Hook Rock',
    description: 'Big Bertil\'s prison on a rock in the storm. Climb out of your cell to his yard on the summit.',
    help: 'Checkpoints save on their own: the top of the Laundry Stair, the lamp room.',
    wallHeight: 8, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, rooms, ramps, blocks, props, harbour, views, walk,
    start: { ...start, yaw: 0 },
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), bertilZone],
    dispersed: [],
    story: {
      boss: 'giant', lantern: 'buoy', twoCheckpoints: true,
      par: { time: 1000, damage: 340 },
      // Out of the yard, on to the next island in the road (pass 415: Hushfall, for every player).
      doors: [{ id: 'hr-door', x: 2, z: 54.6, yaw: r3(Math.PI), to: 'hushfall', trigger: [0.6, 3.4, 53.4, 55] }],
      cutscenes: [
        // His hand drops you into the cell: down the shaft onto you, then up the stack to the lighthouse on the summit.
        { id: 'hr-opening', at: 'start', then: { goal: [44, 1.2, -85] }, shots: [
          { time: 2.4, from: [0, 30, -108], to: [0, 18, -104], look: [0, 0, -100], lookTo: [0, 0.8, -99], line: 'Another one for my collection.' },
          { time: 2.6, glideIn: 1, from: [-2, 3, -104], to: [-1, 3.4, -102], look: [0, 20, -60], lookTo: [10, 52, 30] },
        ] },
        // His entrance: up the yard stair, him in the rain at the yard's far side.
        { id: 'hr-bertil-in', trigger: YARD_STAIR, cast: 'hr-bertil', then: { at: [0, 30, 52], goal: [BERTIL[0], 56, BERTIL[2]] }, shots: [
          { time: 2.4, from: [-4, 55, 31], to: [-3, 55.6, 33], look: [BERTIL[0], 56, BERTIL[2]], lookTo: [BERTIL[0], 57, BERTIL[2]], line: 'Did one of mine get out?',
            move: { from: BERTIL, to: BERTIL, yaw: bertilZone.enemies[0].spawn.yaw } },
        ] },
        { id: 'hr-end', at: 'end', delay: 0.3, then: { goal: [2, 53.2, 54.6] }, shots: [
          { time: 2.6, around: 'hr-bertil', fall: 0.3, from: [14, 8, 6], to: [12, 7, 5], look: [0, 2.4, 0], lookTo: [0, 1, 0] },
        ] },
      ],
    },
  };
})();
STORY_LEVELS.push(HOOKROCK);
