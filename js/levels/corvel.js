'use strict';
// ============================================================================
// Corvel, burning: the Pillager Captain's level, the Story's first (PLAN S4; STORY.md; docs/story/storyboard.md)
// ============================================================================
// Built on the Burning Town's streets (js/levels/burning-town.js, LEVEL_3: Aleix liked its look) in look C, bright and
// bold (Aleix's pick, docs/story/looks.jpg: noon sky, limewash and ochre plaster, red and blue roofs). What happens in
// the streets is new: the Captain's own crew (js/data/corvel-crew.js), the arena kit's mechanics (js/arena-kit.js) in the
// rooms, his entrance, an ambush, his square, Gemini watching from the gate, the result, three doors. A Story run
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
//   His square (y 12)       the Captain; pitch barrels round the edge; at half his health the middle burns for good.
//   The cliff road          three doors: the second tier (STORY.md "The order"), each a stand-in greybox (below) until
//                           its level is built (PLAN S5).
// Loaded after js/levels/story-greybox.js (it adds itself to STORY_LEVELS) and before js/data/levels.js.
const CORVEL = (() => {
  const { bonfires, gated, dispersed, next, lessons, completeHint, ...town } = LEVEL_3;
  // Look C (tools/story-looks.cjs, look 'c'): the sky, light and grade over the town's own (its landmark, silhouettes,
  // debris kept), and its plaster and roofs. Streets open to the sky take its stone; rooms indoors keep theirs.
  const atmosphere = { ...town.atmosphere,
    background: 0x8ec4f0, fog: 0xbfdcf4, fogDensity: 0.0035,
    moon: { color: 0xfff0d8, intensity: 3.4, position: [40, 62, 26] }, ambient: { color: 0xa8b4d0, intensity: 1.35 },
    hemi: { sky: 0x9ccaf8, ground: 0x6a4c30, intensity: 1.0 }, exposure: 1.1, rim: 0xfff0c0,
    grade: { shadowTint: [0.84, 0.9, 1.16], highlightTint: [1.05, 1.0, 0.92], saturation: 1.2 },
    sky: { ...town.atmosphere.sky, zenith: 0x2a74d8, sun: 0xfff2c8, sunDir: [0.6, 0.55, 0.2] }, embers: 0.6,
    surface: { moss: 0.1, grime: 0.45 }, banners: [0xc83a2a, 0x2a5ab0] };
  const townLook = { ...town.townLook, plaster: [0xf4ecd8, 0xf2c45a, 0xec9478, 0xa6d49c, 0x7ab8e0],
    roof: [0xd0402a, 0x2a5aa8, 0xe07a2a, 0x2a9090], timber: [0x4a2a18, 0x2a2420, 0x5a3420] };
  const rooms = town.rooms.map(R => R.dim ? R : { ...R, floor: 0x7c7468, wall: 0xd6cab4, ...(R.light ? { light: 0xfff0dc } : {}) });
  const ramps = town.ramps.map(R => R.floor === 0x3a3028 || R.floor === 0x3a3428 ? R : { ...R, floor: 0x7c7468, wall: 0xd6cab4 });

  const W = -Math.PI / 2, E = Math.PI / 2, N = 0, S = Math.PI;   // facings: west (-x), east (+x), north (+z), south (-z)
  const foe = (enemy, x, y, z, yaw) => ({ enemy, spawn: { x, ...(y ? { y } : {}), z, yaw } });
  const T = 'torchboy', B = 'pillagerBrute', RAT = 'roofRat';
  return {
    ...town, id: 'corvel', alert: true, cull: true, wakeZones: true,
    name: 'Corvel, burning',
    description: 'The Pillager Captain\'s crew is sacking the river town. Fight up through the streets to him.',
    help: 'Every cleared street saves. Kick the barrels; watch the fires.',
    atmosphere, townLook, rooms, ramps,
    bonfires: [],
    gated: [
      { id: 'cv-street', trigger: [26, 52, -4, 4], gate: { x: 52, z: 0, along: 'z', width: 9, style: 'barricade' },
        checkpoint: { x: 49, z: 0, yaw: E },
        enemies: [foe(T, 43, 0, -2, W), foe(T, 46, 0, 0.5, W), foe(T, 49, 0, -1.5, W)] },
      { id: 'cv-market', trigger: [52, 80, -12, 10], gate: { x: 65, z: 10, along: 'x', width: 7, style: 'barricade' },
        checkpoint: { x: 65, z: 7.5, yaw: N },
        enemies: [foe(T, 62, 0, -5, W), foe(T, 64, 0, 5, W), foe(T, 70, 0, -2, W), foe(T, 74, 0, 4, W)] },
      { id: 'cv-roofs', trigger: [22, 68, 22, 28], gate: { x: 22, z: 25, along: 'z', width: 7, style: 'barricade' },
        checkpoint: { x: 24, z: 25, yaw: W },
        enemies: [foe(T, 44, 4, 25, E), foe(T, 50, 4, 24, E), foe(RAT, 34, 4, 26, E)] },
      { id: 'cv-ambush', trigger: [[14, 22, 22, 27], [16, 20, 27, 40]], gate: { x: 18, z: 40, along: 'x', width: 5, style: 'barricade' },
        checkpoint: { x: 18, z: 38, yaw: N }, might: { damage: 1.6, pace: 1.2 },   // the first fight that can down a careless player
        enemies: [foe(T, 17, 4, 31, S), foe(T, 19, 4, 34, S), foe(B, 17, 4, 15, N)] },
      { id: 'cv-fountain', trigger: [0, 30, 47, 71], gate: { x: 30, z: 59.5, along: 'z', width: 4, style: 'barricade' },
        checkpoint: { x: 28, z: 59.5, yaw: E },
        enemies: [foe(T, 10, 8, 58, S), foe(T, 18, 8, 64, W), foe(T, 22, 8, 56, W), foe(RAT, 4, 8, 68, E)] },
      { id: 'cv-church', trigger: [76, 116, 44, 80], gate: { x: 116, z: 62, along: 'z', width: 7, style: 'barricade' },
        checkpoint: { x: 114, z: 62, yaw: E }, might: { damage: 1.6, pace: 1.2 },
        enemies: [foe(T, 88, 12, 56, W), foe(T, 90, 12, 68, W), foe(T, 98, 12, 50, W), foe(B, 104, 12, 62, W)] },
      { id: 'cv-captain', trigger: [124, 148, 50, 74], gate: { x: 148.6, z: 62, along: 'z', width: 6 },
        checkpoint: { x: 152, z: 62, yaw: E },
        // tools/story-curve.cjs LEVEL=corvel (pass 217): a new player beats him in 3.4 tries (14/48), a skilled one in 1.5 (16/24)
        might: { damage: 1.8, pace: 1.35, health: 1.3 },
        enemies: [foe('pillagerCaptain', 140, 12, 62, W)] },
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
      { id: 'pitch-1', at: [127, 53], y: 12 }, { id: 'pitch-2', at: [127, 71], y: 12 }, { id: 'pitch-3', at: [145, 53], y: 12 }, { id: 'pitch-4', at: [145, 71], y: 12 },
    ],
    ropes: [{ id: 'washing-line', from: [3, 50], to: [26, 69], y: 8, height: 5.5 }],
    shifts: [
      { id: 'market-falls', at: { zone: 'cv-market', time: 12 }, warn: 3,
        hazards: [{ id: 'market-east', rect: [70, 80, -12, 10], dps: 14 }] },
      { id: 'tower-falls', at: { zone: 'cv-church', time: 20 }, warn: 3,
        hazards: [{ id: 'tower-front', rect: [104, 116, 70, 80], y: 12, dps: 14 }] },
      { id: 'square-burns', at: { health: 0.5 }, warn: 2.5,
        hazards: [{ id: 'square-middle', rect: [132, 140, 57, 67], y: 12, dps: 16 }] },
    ],
    story: {
      boss: 'pillagerCaptain',
      par: { time: 600, damage: 260 },
      doors: [
        { id: 'cv-door-giant', x: 185.3, z: 58.6, yaw: W, to: 'story-giant', trigger: [183.4, 186, 57.2, 60] },
        { id: 'cv-door-bell', x: 185.3, z: 62, yaw: W, to: 'story-bell', trigger: [183.4, 186, 60.6, 63.4] },
        { id: 'cv-door-hunger', x: 185.3, z: 65.4, yaw: W, to: 'story-hunger', trigger: [183.4, 186, 64, 66.8] },
      ],
      cutscenes: [
        // 01: he sees you. On his square with the town's star on his bill, then down to the lower gate where you stand.
        { id: 'cv-opening', at: 'start', shots: [
          { time: 3.2, from: [128, 15.5, 55], to: [131, 14.4, 58.5], look: [140, 14.2, 62], lookTo: [140, 14.6, 62], line: 'Everything that shines is mine!' },
          { time: 2.6, from: [1, 4.2, -3.4], to: [7, 3.2, 0.6], look: [30, 1.6, 0], lookTo: [40, 1.6, 0] },
        ] },
        // 04: the ambush. The alley turns; the yard behind it is the Brute's.
        { id: 'cv-ambush', trigger: [20, 22, 22, 27], shots: [
          { time: 3, from: [19.5, 6.4, 27], to: [18.5, 6, 24], look: [17, 5.2, 15], lookTo: [17, 5.6, 16], line: 'Brute! Leave some for us!' },
        ] },
        // 07: his square. He has been waiting.
        { id: 'cv-captain', trigger: [116, 124, 59, 65], shots: [
          { time: 3, from: [128, 14.4, 57], to: [132, 14, 59.5], look: [140, 14.2, 62], lookTo: [140, 14.6, 62], line: 'Came all this way to be robbed? Ha!' },
        ] },
        // 09: the one who was watching. In the open gate when he falls; Corvel's star is hers now.
        { id: 'cv-gemini', at: 'end', figures: [{ enemy: 'vesper', at: [151, 12, 62], yaw: W }], shots: [
          { time: 2.4, from: [140, 13.6, 58], to: [143, 13.4, 60], look: [151, 14, 62], lookTo: [151, 14.2, 62], line: 'One down. Twelve to go, and then me.' },
          { time: 2.4, from: [146.5, 13.8, 60.5], to: [147.2, 13.9, 61.2], look: [151, 14.4, 62], line: 'I\'ll keep this one warm.' },
        ] },
      ],
    },
  };
})();
// Behind the doors, until the second tier's levels are built (PLAN S5): the greybox's one room with that door's boss in
// it, then a door back to Corvel. The doors name the boss; nothing else here is the level it will be.
const CORVEL_DOORS = [['story-giant', 'giant', 'The Long Hall'], ['story-bell', 'bellWarden', 'The Tower Bell'], ['story-hunger', 'antlered', 'The Church in the Pass']]
  .map(([id, boss, place]) => ({
    ...STORY_GREYBOX_B, id, name: `${place} (greybox)`,
    description: 'A stand-in room until this level is built. Its boss waits inside.',
    help: 'A stand-in room until this level is built.',
    gated: [{ ...STORY_GREYBOX_B.gated[0], id: id + '-boss', enemies: [{ enemy: boss, spawn: { x: 36, z: 0, yaw: -Math.PI / 2 } }] }],
    story: { boss, par: { time: 150, damage: 90 }, cutscenes: [],
      doors: [{ id: id + '-door', x: 57.4, z: 0, yaw: -Math.PI / 2, to: 'corvel', trigger: [55.6, 58, -1.4, 1.4] }] },
  }));
STORY_LEVELS.push(CORVEL, ...CORVEL_DOORS);
