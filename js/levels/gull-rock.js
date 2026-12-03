'use strict';
// ============================================================================
// Gull Rock: level 0, the tutorial island (PLAN S4c; STORY.md "The player")
// ============================================================================
// The young pirate's home, a fishing rock in sight of Corvel. The day Corvel burns across the water, a few of Captain
// Brann's Torchboys row over to loot the rock. Three to five minutes, every move taught where the island first needs it
// (js/data/lessons.js cards, js/world-hints.js keys over the foes), all of it out in the open, west to east:
//   The cove (y 0)       your hut: walk, swing, dash. Corvel's smoke on the horizon.
//   The beach (y 0)      two Torchboys looting beside the rowboat they came in: lock on, block, heal.
//   The village (y 0)    three more round the green, the drying racks and the well: deflect and counter, dash into a blow,
//                        switch target. Barrels to kick.
//   The headland (y 4)   up the cliff path to the lookout, Corvel burning in full view; two Torchboys and a Roof Rat on the
//                        lookout rock: the heavy, the jump attack.
//   The slip (y 0)       down the steps: old Hob, the dockmaster, spars with you by your boat behind his shed door: the
//                        counter, a blue blow to dash through, the Finishing Blow.
//   The jetty            your boat. Her helm opens the chart: one island in reach, Corvel; Set sail.
// Skippable at any moment (`story.skip`: pause, or the button on screen) straight into Corvel. No result screen (`story.result:
// false`): the jetty opens the moment Hob is down. A greybox draft painted in Bright and Bold (docs/style/board-1-boardc.jpg):
// flat rooms of sand, grass and planks, the harbour kit's sea, rock and boat (js/sea-dress.js), the town's huts.
// Loaded after js/levels/corvel.js (it adds itself to STORY_LEVELS) and before js/data/levels.js.
// Old Hob: a Pillager Brute's figure and moves (js/data/corvel-crew.js), gentler, his own name; a training foe (never in
// Practice's lists).
const HOB = { ...ENEMY_BY_ID.pillagerBrute, id: 'hob', name: 'Old Hob', description: 'The dockmaster. Spars with his shed door for a shield.',
  hp: 420, speed: 1.9, cooldown: [1.4, 2.4] };   // (pass 238: 220 fell before his three cards, counter, blue, Finishing Blow, had shown)
TRAINING_DEFS.push(HOB); ENEMY_BY_ID[HOB.id] = HOB;

const GULL_ROCK = (() => {
  const W = -Math.PI / 2, E = Math.PI / 2, N = 0, S = Math.PI;
  const foe = (enemy, x, y, z, yaw) => ({ enemy, spawn: { x, ...(y ? { y } : {}), z, yaw } });
  const T = 'torchboy';
  const SAND = { floor: 0xc8a466, wall: 0xa8804c }, GRASS = { floor: 0x5c9a4c, wall: 0xa8804c }, PLANK = { floor: 0x9a6a40, wall: 0x6a4428 };
  const rail = { railHeight: 0.6 };
  const gentle = { damage: 0.5, pace: 0.8 };   // the rock's Torchboys: the Captain's least
  return {
    id: 'gull-rock', layout: 'rooms', alert: true, cull: true, wakeZones: true, clearGates: true,   // gates lift out of sight: no lintel over open ground
    name: 'Gull Rock',
    description: 'Home. Brann\'s Torchboys have rowed over from burning Corvel. Throw them off, then take your boat.',
    help: 'Every cleared fight saves. Skip to Corvel from the pause menu at any time.',
    wallHeight: 6, gateHeight: 3.4, gateThickness: 0.5,
    // Bright and Bold (look C, as Corvel): noon, full colour.
    atmosphere: { background: 0x8ec4f0, fog: 0xbfdcf4, fogDensity: 0.0018,
      moon: { color: 0xfff0d8, intensity: 3.4, position: [40, 62, -26] }, ambient: { color: 0xa8b4d0, intensity: 1.35 },
      hemi: { sky: 0x9ccaf8, ground: 0x6a4c30, intensity: 1.0 }, exposure: 1.1, rim: 0xfff0c0,
      grade: { shadowTint: [0.84, 0.9, 1.16], highlightTint: [1.05, 1.0, 0.92], saturation: 1.2 },
      sky: { zenith: 0x2a74d8, sun: 0xfff2c8, sunDir: [0.6, 0.55, -0.2] }, embers: 0, dust: 0.05,
      surface: { moss: 0.1, grime: 0.3 }, banners: [0xc83a2a, 0x2a5ab0] },
    townLook: { plaster: [0xf4ecd8, 0xf2c45a, 0xec9478, 0x7ab8e0], roof: [0xd0402a, 0x2a5aa8, 0x2a9090],
                timber: [0x4a2a18, 0x5a3420], patterns: ['ends', 'rail'], oriels: 0, dormers: 0.2 },
    start: { x: 4, z: 0, yaw: E },
    rooms: [
      { id: 'cove', rect: [0, 22, -9, 9], open: true, ...SAND, ...rail, edges: { n: 'rail', s: 'rail', e: 'rail', w: 'rail' } },
      { id: 'beach', rect: [22, 52, -11, 11], open: true, ...SAND, ...rail, edges: { n: 'rail', s: 'rail', e: 'rail', w: 'rail' } },
      { id: 'path', rect: [52, 58, -3, 3], open: true, ...SAND, ...rail, edges: { n: 'rail', s: 'rail', e: 'rail', w: 'rail' } },
      { id: 'village', rect: [58, 84, -13, 13], open: true, ...GRASS, ...rail, edges: { n: 'rail', s: 'rail', e: 'rail', w: 'rail' } },
      { id: 'headland', rect: [96, 118, -11, 11], y: 4, open: true, ...GRASS, ...rail, edges: { n: 'rail', s: 'rail', e: 'rail', w: 'rail' } },
      { id: 'slip', rect: [128, 148, -10, 10], open: true, ...SAND, ...rail, edges: { n: 'rail', s: 'rail', e: 'rail', w: 'rail' } },
      { id: 'jetty', rect: [148, 168, -2, 2], open: true, unseen: true, ...PLANK, edges: { n: 'rail', s: 'rail', e: 'rail', w: 'rail' } },
      { id: 'gangway', rect: [155, 158, 2, 3], open: true, unseen: true, ...PLANK, edges: { e: 'rail', w: 'rail' } },
      // Your boat's deck (js/sea-dress.js draws her): her gunwale the rail, her mast a pillar where it stands (her `at` + len
      // x 0.06 toward the bow), a little wider than its 0.6 m, so the camera stops short of it (pass 238: it sat in the mast).
      { id: 'deck', rect: [150, 164, 3, 6.6], open: true, unseen: true, height: 6, ...PLANK, edges: { n: 'rail', e: 'rail', s: 'rail', w: 'rail' },
        pillars: [[158.08, 4.8, 0.8]] },
    ],
    ramps: [
      { id: 'cliff-path', rect: [84, 96, -3, 3], axis: 'x', from: 0, to: 4, height: 5, ...GRASS, edges: { n: 'rail', s: 'rail' } },
      { id: 'cliff-steps', rect: [118, 128, -3, 3], axis: 'x', from: 4, to: 0, stairs: true, height: 5, ...GRASS, edges: { n: 'rail', s: 'rail' } },
    ],
    // The huts behind the cove and round the green, and Hob's shed by the slip.
    houses: [
      { rect: [3, 10, 9, 14.5], eaves: 3.4, ridge: 'x' },
      { rect: [61, 68, 13, 18.5], eaves: 3.6, ridge: 'x' }, { rect: [72, 80, 13, 18], eaves: 3.2, ridge: 'z' },
      { rect: [131, 139, 10, 15], eaves: 3.6, ridge: 'x' },
    ],
    // Palms for cover on the beach; the drying racks, the well and nets on the green; crates by the slip.
    props: [
      { kind: 'palm', x: 27, z: -7 }, { kind: 'palm', x: 31, z: 7.5 }, { kind: 'palm', x: 47, z: 8.5 }, { kind: 'palm', x: 15, z: 6.5 },
      { kind: 'stall', x: 64, z: 9 }, { kind: 'stall', x: 70, z: 9 }, { kind: 'well', x: 72, z: -5 }, { kind: 'crates', x: 61, z: -10.5 },
      { kind: 'crates', x: 145, z: 7.5 }, { kind: 'cart', x: 132, z: -7.5, yaw: E },
    ],
    kickables: [{ id: 'green-1', at: [62, -6] }, { id: 'green-2', at: [63.5, -7] }, { id: 'green-3', at: [80, 6] }],
    bonfires: [],
    gated: [
      { id: 'gr-beach', trigger: [26, 52, -11, 11], gate: { x: 52, z: 0, along: 'z', width: 6, style: 'barricade' },
        checkpoint: { x: 50, z: 0, yaw: E }, might: gentle,
        // Two of them, ransacking the beach by the boat they came in.
        enemies: [foe(T, 38, 0, -6, W), foe(T, 44, 0, 2.5, W)] },
      { id: 'gr-village', trigger: [58, 84, -13, 13], gate: { x: 84, z: 0, along: 'z', width: 6, style: 'barricade' },
        checkpoint: { x: 82, z: 0, yaw: E }, might: gentle,
        // Round the green: at the drying racks, at the well, at a hut's door.
        enemies: [foe(T, 66, 0, 6, S), foe(T, 74, 0, -2, W), foe(T, 79, 0, 10, W)] },
      { id: 'gr-headland', trigger: [96, 118, -11, 11], gate: { x: 118, z: 0, along: 'z', width: 6, style: 'barricade' },
        checkpoint: { x: 116, z: 0, yaw: E }, might: gentle,
        // Up at the lookout, staring at Corvel burning.
        enemies: [foe(T, 106, 4, -3, E), foe(T, 110, 4, 4, E)] },
      { id: 'gr-spar', trigger: [131, 148, -10, 10], gate: { x: 148, z: 0, along: 'z', width: 4 },
        checkpoint: { x: 150, z: 0, yaw: E }, might: { damage: 0.5, pace: 0.85, health: 0.8 },
        enemies: [foe('hob', 142, 0, 0, W)] },
    ],
    // Optional: a Roof Rat slinging from the lookout rock. He wakes with the headland's fight.
    dispersed: [{ behavior: 'sentry', enemy: 'roofRat', x: 115, y: 4, z: -8, yaw: W, zone: 'gr-headland' }],
    // The controls, taught where the island first asks for them (js/data/lessons.js): the list is the course.
    lessons: [
      { lesson: 'move', when: { x: 0 } },
      { lesson: 'light', when: { after: 'move' } },
      { lesson: 'roll', when: { after: 'light' } },
      { lesson: 'lock', when: { zone: 'gr-beach' } },
      { lesson: 'block', when: { glint: 'red' } },
      { lesson: 'flask', when: { hurt: 0.6 } },
      { lesson: 'parry', when: { zone: 'gr-village' } },
      { lesson: 'dodge', when: { after: 'parry' } },
      { lesson: 'switch', when: { group: 2 } },
      { lesson: 'heavy', when: { zone: 'gr-headland' } },
      { lesson: 'jumpAttack', when: { after: 'heavy' } },
      { lesson: 'counter', when: { zone: 'gr-spar' } },
      { lesson: 'blue', when: { glint: 'blue' } },
      { lesson: 'finisher', when: { cracked: 2 } },
    ],
    // The sea round the rock (js/sea-dress.js); Corvel burning on the eastern horizon, the Captain's ship off it.
    harbour: {
      sea: { y: -1.6, shallow: 0x52c8dc, mid: 0x2a92d4, deep: 0x1a5cae, foam: 0xffffff, mark: 0xd8f2ff, marks: 0.35, centre: [150, 0], size: 1400, fade: [120, 520] },
      far: 900,
      land: [
        { rect: [-4, 148, -15, 19], top: -0.03, kind: 'rock' },     // the low rock: cove, beach, village, slip
        { rect: [96, 118, -13, 13], top: 3.97, kind: 'rock' },      // the headland
        { rect: [84, 96, -13, -3], top: 3.97, kind: 'rock' },       // the cliff either side of the path up
        { rect: [84, 96, 3, 13], top: 3.97, kind: 'rock' },
        { rect: [118, 128, -13, -3], top: 3.97, kind: 'rock' },     // and of the steps down
        { rect: [118, 128, 3, 13], top: 3.97, kind: 'rock' },
      ],
      decks: [{ room: 'jetty', piles: true, bollards: [[149, -1.6], [167, -1.6], [167, 1.6]] }, { room: 'gangway', piles: false }],
      ships: [
        // Your boat at the jetty, her bow to Corvel.
        { id: 'sloop', room: 'deck', at: [157, 4.8], yaw: E, len: 18, beam: 6, deck: 0.01, mast: 12, hull: 0x7a4426, wale: 0x2a5aa8, trim: 0xf2c45a, castle: 0x9a5430,
          sail: 0xf4ecd8, stripe: 0xd0402a, flag: 0xd0402a, window: 0xf2c45a, spar: 0x6a4428, rope: 0x3a2a1c },
        // The Captain's, burning off Corvel.
        { id: 'captains', at: [390, -40], yaw: W, len: 34, beam: 9, deck: 1.4, mast: 21, list: 0.12, burning: true,
          hull: 0x3a2418, wale: 0x7a2a1a, trim: 0x3a2418, castle: 0x3a2418, sail: 0x2a2420, flag: 0x2a2420, window: 0xff8a3c, spar: 0x2a1e16, rope: 0x2a1e16 },
      ],
      boats: [[37, -15.5, 0.4]],   // the Torchboys' rowboat, beached
      islands: [[470, 10, 200, 34, 90, 0.18], [-160, -260, 90, 22, 40, 0.4], [60, 300, 70, 18, 30, 0.45], [320, 280, 60, 16, 30, 0.5]],
      // Corvel burning: glows and plumes along its shore.
      fires: [[420, -6, 14, 46], [452, 22, 22, 60], [488, -10, 18, 40], [438, 36, 12, 34]],
      clouds: [[-60, 80, -270, 150, 0], [130, 92, -290, 170, 1], [250, 86, 220, 150, 3], [-120, 80, 160, 130, 2]],
      colors: { wall: 0xb8ac98, weed: 0x3e6a4a, coping: 0xd6cab4, rock: 0xc29a6a, rock2: 0xb08458, rock3: 0xd4ae7a, grass: 0x6aa86a,
        plank: 0x9a6a40, plank2: 0x8a5c36, plank3: 0xa8764a, dark: 0x3a2416, pile: 0x5a3a24, beam: 0x6a4428, bollard: 0x3a3430, post: 0x6a4428, rope: 0xc8a870,
        port: 0x2a1c14, boat: 0x7a5434, boatSeat: 0xa8764a, wheel: 0x8a5430, island: 0x3e7a52, islandTop: 0x6aa86a,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    story: {
      boss: 'hob',
      par: { time: 300, damage: 200 },
      result: false,     // a tutorial: no rank, the jetty opens as Hob goes down
      skip: 'corvel',    // pause (or the button on screen) goes straight there
      doors: [{ id: 'gr-to-corvel', to: 'corvel', island: 'Corvel', at: [0.58, 0.42] }],
      chart: { here: { name: 'Gull Rock', at: [0.2, 0.56] }, dark: [[0.86, 0.18], [0.9, 0.78], [0.5, 0.86], [0.36, 0.14]] },
      helm: { ship: 'sloop', at: [151.2, 4.8], trigger: [150, 152.6, 3.2, 6.4] },
      // Set sail: she pulls away from the jetty toward Corvel's smoke.
      sail: { id: 'gr-sail', ship: 'sloop', distance: 70, shots: [
        { time: 2.6, from: [152, 3, -4.5], to: [156, 3, -5], look: [157, 2.6, 4.8], lookTo: [166, 2.6, 4.8] },
        { time: 3.2, from: [136, 11, -10], to: [137, 11.5, -9], look: [200, 3, 5], lookTo: [240, 4, 4] },
      ] },
      cutscenes: [
        // 01: home, and smoke on the horizon. Then who has landed on the beach.
        { id: 'gr-opening', at: 'start', shots: [
          { time: 3.0, from: [6, 3.2, -4], to: [8, 3.6, -3], look: [470, 30, 10], lookTo: [470, 34, 10], line: 'Corvel is burning.' },
          { time: 3.0, from: [24, 3.4, -9], to: [27, 3, -8], look: [40, 1.2, -3], lookTo: [41, 1.2, -2], line: 'Oi! The Captain said grab everything that shines!' },
        ] },
        // 02: the lookout. Corvel in full view, and the Captain's ship burning off it.
        { id: 'gr-lookout', trigger: [96, 99, -11, 11], shots: [
          { time: 2.8, from: [100, 7.5, 1], to: [103, 7.2, 0.5], look: [400, 8, -30], lookTo: [430, 12, -10], line: 'That\'s Captain Brann\'s ship.' },
        ] },
        // 03: old Hob, between you and your boat.
        { id: 'gr-hob', trigger: [128, 131, -10, 10], shots: [
          { time: 2.8, from: [133, 2.6, -4.5], to: [135.5, 2.4, -3], look: [142, 2, 0], lookTo: [142, 2.2, 0], line: 'Off to fight Brann, kid? Get past old Hob first!' },
        ] },
      ],
    },
  };
})();
STORY_LEVELS.push(GULL_ROCK);
