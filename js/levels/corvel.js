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
  // The waterfront: the lower gate street, the first street and the market run down to the quay's edge (z -12), a
  // parapet along it; the pier off the market. The cliff road goes on down the harbour stair to the wharf and your ship.
  // The loot yard (his square until pass 234, when his fight moved to the wharf): 24 by 36 m, kept that size: an open
  // yard of carts and chests where his crew loads the loot.
  const SQ = [124, 148, 44, 80];
  const QUAY = -12, quay = { s: 'rail' }, railHeight = 0.9;
  const water = { 'lower-gate': [0, 26, QUAY, 4], 'first-street': [26, 52, QUAY, 4], market: [52, 80, QUAY, 10] };
  const rooms = town.rooms.map(R => R.dim ? R : { ...R, floor: 0x7c7468, wall: 0xd6cab4, ...(R.light ? { light: 0xfff0dc } : {}) })
    .map(R => water[R.id] ? { ...R, rect: water[R.id], edges: quay, railHeight } : R.id === 'upper-square' ? { ...R, rect: SQ } : R.id === 'cliff-road' ? { ...R, edges: { n: 'rail', s: 'rail', e: 'rail' } } : R)
    .concat([
      { id: 'pier', rect: [60, 68, -40, QUAY], open: true, unseen: true, edges: { e: 'rail', w: 'rail', s: 'rail' }, floor: 0x9a6a40 },
      // The wharf (pass 234): his fight, 36 by 39 m of open planking over the sea, your ship moored along its north edge.
      { id: 'wharf', rect: [210, 246, 26, 65], y: 3, open: true, unseen: true, edges: { n: 'rail', e: 'rail', s: 'rail', w: 'rail' }, floor: 0x9a6a40 },
      { id: 'gangway', rect: [220, 224, 65, 66], y: 3, open: true, unseen: true, edges: { e: 'rail', w: 'rail' }, floor: 0x9a6a40 },
      // Your ship's deck (js/sea-dress.js draws her): her gunwale the rail, her mast a pillar.
      { id: 'deck', rect: [212.4, 234, 66, 72], y: 3, open: true, unseen: true, height: 6, edges: { n: 'rail', e: 'rail', s: 'rail', w: 'rail' },
        pillars: [[224.8, 69, 0.7]], floor: 0xa07850 },
    ]);
  const ramps = town.ramps.map(R => R.floor === 0x3a3028 || R.floor === 0x3a3428 ? R : { ...R, floor: 0x7c7468, wall: 0xd6cab4 })
    .concat([{ id: 'harbour-stair', rect: [186, 210, 59, 65], axis: 'x', from: 12, to: 3, stairs: true, height: 6, edges: { n: 'rail', s: 'rail' }, floor: 0x7c7468, wall: 0xd6cab4 }]);   // height 6, the wharf's: no lintel at its foot
  // The houses that stood where the quay is now.
  // The loot yard's north and south houses stand 6 m further out (SQ).
  const houses = town.houses.filter(H => !(H.rect[3] <= -4 && H.rect[0] >= 0))
    .map(H => H.rect[0] >= 124 && H.rect[1] <= 148 && H.rect[2] === 38 ? { ...H, rect: [H.rect[0], H.rect[1], 32, 44] }
      : H.rect[0] >= 124 && H.rect[1] <= 148 && H.rect[2] === 74 ? { ...H, rect: [H.rect[0], H.rect[1], 80, 92] } : H);
  const props = town.props.filter(P => !(P.kind === 'heap' && P.z < -10))   // it stood against the old houses; now in the barricade's way
    .concat([{ kind: 'crates', x: 12, z: -10.4 }, { kind: 'cart', x: 46, z: -10, yaw: Math.PI / 2 },   // cargo along the quay
      { kind: 'cart', x: 136, z: 50 }, { kind: 'crates', x: 132, z: 74 },                                // the loot yard's carts and chests
      // The wharf's cargo, to circle and break his line: two stacks and a cart, the middle kept open.
      { kind: 'crates', x: 217, z: 36 }, { kind: 'crates', x: 239, z: 55 }, { kind: 'cart', x: 238, z: 32, yaw: Math.PI / 2 }]);
  const SEA = -1.6;
  const harbour = {
    sea: { y: SEA, shallow: 0x52c8dc, mid: 0x2a92d4, deep: 0x1a5cae, foam: 0xffffff, mark: 0xd8f2ff, marks: 0.35, centre: [110, 10], size: 900, fade: [110, 360] },
    land: [
      { rect: [-16, 92, QUAY - 1, 47.5], top: -0.03, kind: 'wall' },       // the sea wall the lower town stands on
      { rect: [-16, 0, -18, QUAY - 1], top: -0.03, kind: 'wall' },          // under the harbour tower
      { rect: [80, 154, 32, 100], top: 11.9, kind: 'rock' },                // the cliff under the upper town
      { rect: [148, 188, 55, 69], top: 11.9, kind: 'rock' },                // and under the cliff road
      { rect: [0, 80, 47.5, 86], top: 7.9, kind: 'rock' },                  // under the fountain square's terrace
      { rect: [186, 196, 56, 68], top: 7.7, kind: 'rock' },                 // stepping down beside the harbour stair
      { rect: [196, 204, 56, 68], top: 4.7, kind: 'rock' },
      { rect: [204, 210, 56, 68], top: 2.5, kind: 'rock' },
    ],
    decks: [
      { room: 'pier', piles: true, bollards: [[61, -39], [67, -39], [67, -26], [61, -22]] },
      { room: 'wharf', piles: true, bollards: [[211, 26.6], [245.4, 26.6], [245.4, 45], [245.4, 64.4], [230, 64.4], [214, 64.4]] },
      { room: 'gangway', piles: false },
    ],
    ships: [
      // Your ship moored along the wharf, her bow to the open sea.
      { id: 'brig', room: 'deck', at: [223, 69], yaw: Math.PI / 2, len: 30, beam: 8, deck: 3, mast: 19, hull: 0x7a4426, wale: 0x2a5aa8, trim: 0xf2c45a, castle: 0x9a5430,
        sail: 0xf4ecd8, stripe: 0xd0402a, flag: 0xd0402a, window: 0xf2c45a, spar: 0x6a4428, rope: 0x3a2a1c },
      // The Captain's, burning off the wharf's east end: why he fights you for yours.
      { id: 'captains', at: [262, 42], yaw: 0.08, len: 34, beam: 9, deck: 1.4, mast: 21, list: 0.12, burning: true,
        hull: 0x3a2418, wale: 0x7a2a1a, trim: 0x3a2418, castle: 0x3a2418, sail: 0x2a2420, flag: 0x2a2420, window: 0xff8a3c, spar: 0x2a1e16, rope: 0x2a1e16 },
    ],
    boats: [[56, -20, 0.1], [73, -28, -0.25], [-6, -24, 1.2], [200, 50, 0.4]],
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
      { id: 'cv-street', trigger: [26, 52, QUAY, 4], gate: { x: 52, z: -4, along: 'z', width: 17, style: 'barricade' },
        checkpoint: { x: 49, z: 0, yaw: E }, why: 'Torchboys loot the cargo on the quay: a cart, a stack of crates',
        enemies: [foe(T, 36, 0, -0.7, S), foe(T, 44, 0, 1, N), foe(T, 46, 0, -7.6, S)] },
      { id: 'cv-market', trigger: [52, 80, -12, 10], gate: { x: 65, z: 10, along: 'x', width: 7, style: 'barricade' },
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
      { id: 'cv-loot', trigger: SQ, gate: { x: 148.6, z: 62, along: 'z', width: 6, style: 'barricade' },
        checkpoint: { x: 160, z: 62, yaw: E }, why: 'his crew loading the town\'s silver on carts for his ship',
        enemies: [foe(T, 136, 12, 51.9, S), foe(T, 132, 12, 72.1, N), foe(T, 145, 12, 69.8, N)] },
      { id: 'cv-captain', trigger: [210, 246, 26, 65], gate: { x: 222, z: 65.5, along: 'x', width: 4 },
        checkpoint: { x: 222, z: 62, yaw: N }, why: 'his ship burns, so he stands between you and yours',
        // tools/story-curve.cjs LEVEL=corvel (pass 217): a new player beats him in 3.4 tries (14/48), a skilled one in 1.5 (16/24)
        might: { damage: 1.8, pace: 1.35, health: 1.3 },
        enemies: [foe('pillagerCaptain', 226, 3, 56, W)] },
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
      { id: 'pitch-1', at: [213, 29], y: 3 }, { id: 'pitch-2', at: [243, 29], y: 3 }, { id: 'pitch-3', at: [243, 61], y: 3 }, { id: 'pitch-4', at: [213, 48], y: 3 },
    ],
    ropes: [{ id: 'washing-line', from: [3, 50], to: [26, 69], y: 8, height: 5.5 }],
    shifts: [
      { id: 'market-falls', at: { zone: 'cv-market', time: 12 }, warn: 3,
        hazards: [{ id: 'market-east', rect: [70, 80, -12, 10], dps: 14 }] },
      { id: 'tower-falls', at: { zone: 'cv-church', time: 20 }, warn: 3,
        hazards: [{ id: 'tower-front', rect: [104, 116, 70, 80], y: 12, dps: 14 }] },
      // A burning spar off his ship falls across the wharf's middle.
      { id: 'wharf-burns', at: { health: 0.5 }, warn: 2.5,
        hazards: [{ id: 'wharf-middle', rect: [222, 234, 40, 50], y: 3, dps: 16 }] },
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
      helm: { ship: 'brig', at: [214.2, 69], trigger: [212.4, 216, 67.4, 70.6] },
      // Set sail: she pulls away from the wharf and out past the cliff, toward the open sea.
      sail: { id: 'cv-sail', ship: 'brig', distance: 80, shots: [
        // From the wharf, the player at the helm kept near the frame's middle as she gathers way (pass 234).
        { time: 2.8, from: [206, 9, 52], to: [208, 8.6, 53], look: [218, 5, 69], lookTo: [226, 5, 69] },
        { time: 3.4, from: [190, 17, 62], to: [191, 17.6, 63], look: [246, 5, 70], lookTo: [290, 5, 71] },
      ] },
      cutscenes: [
        // 01: he sees you. His ship burning off the wharf; on the wharf by your ship, then across the town to the lower
        // gate where you stand.
        { id: 'cv-opening', at: 'start', shots: [
          { time: 2.6, from: [292, 9, 12], to: [288, 8, 18], look: [262, 4, 42], lookTo: [250, 4.5, 50] },
          { time: 3.2, from: [216, 5.6, 49], to: [218.5, 5, 51.5], look: [226, 4.8, 56], lookTo: [226, 5.2, 56], line: 'Everything that shines is mine!' },
          { time: 2.6, from: [1, 4.2, -3.4], to: [7, 3.2, 0.6], look: [30, 1.6, 0], lookTo: [40, 1.6, 0] },
        ] },
        // 04: the ambush. The alley turns; the yard behind it is the Brute's.
        { id: 'cv-ambush', trigger: [20, 22, 22, 27], shots: [
          { time: 3, from: [19.5, 6.4, 27], to: [18.5, 6, 24], look: [17, 5.2, 15], lookTo: [17, 5.6, 16], line: 'Brute! Leave some for us!' },
        ] },
        // 07: the wharf. He has been waiting by your ship; the camera out over the open planking, never into a wall.
        // He ends it with you off the stair's foot and facing him, so his fight opens on him, not the stair's wall (pass 237).
        { id: 'cv-captain', trigger: [204, 212, 59, 65], then: { at: [219, 60], yaw: Math.atan2(226 - 219, 56 - 60) }, shots: [
          { time: 3, from: [212, 6.2, 46], to: [215, 5.4, 49], look: [226, 4.8, 56], lookTo: [226, 5.2, 56], line: 'Nice ship. I\'ll take her!' },
        ] },
        // 09: the one who was watching. At the foot of the harbour stair when he falls; Corvel's star is hers now.
        { id: 'cv-gemini', at: 'end', figures: [{ enemy: 'vesper', at: [212, 3, 62], yaw: E }], shots: [
          { time: 2.4, from: [222, 5, 57], to: [219.5, 4.8, 58.5], look: [212, 5, 62], lookTo: [212, 5.2, 62], line: 'One down. Twelve to go, and then me.' },
          { time: 2.4, from: [215.5, 4.6, 60.4], to: [214.8, 4.7, 60.9], look: [212, 5.4, 62], line: 'I\'ll keep this one warm.' },
        ] },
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
