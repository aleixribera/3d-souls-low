// Moved from js/levels/starspire.js by tools/migrate/to-modules.mjs.
import { ARENA } from './arena.js';
import { STORY_LEVELS } from './story-greybox.js';
import { STARSPIRE_FOES } from './starspire-foes.js';
import { late } from '../late.js';
// ============================================================================
// Starspire: Gemini's island, the end of the Story (pass 447; docs/story/starspire-progress.md)
// ============================================================================
// The island's idea is the light (js/lamp-light.js): her reflections are glass, solid only where a lamp's beam falls on
// them, and every fight turns under a lamp. The way goes up, straight at the light: from the sea at the foot, through the
// cloud, out over it, along a ridge of moonstone to the lighthouse on the peak. x east, z north. The walk:
//   The jetty (y 1)          your boat at the foot; a lamp turning on the jetty's end.
//   The shrine (y 6)         up the first stair to a shrine of glass at the cliff's foot.
//   The cloud stair (y 13)   a landing in the mist.  The ledge (y 20): a narrow cliff ledge, statues on it.
//   The breach (y 29)        out of the cloud: the night with no stars, the tower ahead.
//   The orrery (y 33)        the observatory's court: the Lamplighter (checkpoint 1 on its way out).
//   The star bridge (y 33)   over the cloud.  The prism garden (y 40).  The lamp ring (y 47): two lamps crossing.
//   The flank (y 55)         up the spire's flank.  The crown (y 62): the biggest crowd (checkpoint 2 at the gallery stair).
//   The gallery (y 70)       round the lamp room: Gemini.
// Fight places are named spots (`SPOTS`); who stands in them is STARSPIRE_FOES (js/levels/starspire-foes.js), keyed by
// spot id. Reached out of the last tier's end (Stormhold's pier sails here since pass 447). Loaded after
// js/levels/starspire-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS), before js/data/levels.js.
const STARSPIRE = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, PI = Math.PI, S0 = Math.sin, C0 = Math.cos;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  const grow = (P, g) => { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
    return P.map(([x, z]) => { const d = Math.hypot(x - c[0], z - c[1]) || 1; return [r3(x + (x - c[0]) / d * g), r3(z + (z - c[1]) / d * g)]; }); };

  // ---- The palette: the stolen night. Pale moonstone and silver flags under a deep indigo sky; the lamps' warm gold ----
  // (pass 447) dark stone, so a beam's gold reads on it at the game camera (pale floors drowned it)
  const moon = { floor: 0x6c6c7c, wall: 0x50506a }, flags = { floor: 0x646478, wall: 0x4a4a60 }, wet = { floor: 0x585a6c, wall: 0x40404e };
  const glassFloor = { floor: 0x707890, wall: 0x50587a }, gallery = { floor: 0xb0a890, wall: 0x6a6450 };
  // railGuard (as the other islands'): bodies meet every rail 3 m higher than drawn, so no knock or throw clears a rail
  // off the ridge into the cloud.
  const R_ = 'rail', O_ = 'open', railHeight = 1.0, railGuard = 3;

  // ---- The floors, in the order you walk them ----
  const JETTY = [[-16, -14], [10, -16], [18, -4], [16, 14], [10, 24], [-4, 25], [-18, 12], [-20, -2]];
  const SHRINE = [[-6, 41], [12, 38], [28, 46], [30, 60], [22, 70], [4, 72], [-8, 62]];
  const CLOUDSTAIR = [[-22, 89], [6, 88], [12, 100], [4, 112], [-14, 114], [-26, 102]];
  const LEDGE = [[-10, 131], [4, 130], [20, 140], [25, 156], [12, 159], [2, 146], [-10, 139]];   // a narrow cliff ledge, rising north-east
  const BREACH = [[-26, 180], [10, 176], [26, 181], [30, 196], [18, 210], [-10, 213], [-28, 200]];
  const ORRERY = [[-2, 227], [26, 223], [44, 232], [46, 251], [30, 261], [18, 262], [4, 260], [-4, 246]];
  const BRIDGE = [8, 18, 258, 302];   // the star bridge, over the cloud
  const GARDEN = [[-20, 318], [18, 314], [24, 326], [14, 342], [-6, 346], [-26, 335]];
  const RING = [[-28, 365], [6, 360], [22, 368], [25, 384], [12, 396], [-14, 397], [-30, 382]];
  const FLANK = [[-8, 417], [18, 415], [26, 426], [16, 440], [-4, 441], [-12, 429]];
  const CROWN = [[-26, 459], [10, 455], [28, 464], [31, 482], [14, 494], [-14, 495], [-30, 479]];
  const GALLERY = [[-18, 513], [14, 512], [28, 522], [30, 538], [20, 548], [-6, 550], [-24, 545], [-30, 528]];   // the lamp room's gallery: its broad south apron

  const rooms = [], ramps = [], land = [];
  const room = (id, outline, y, look, o = {}) => rooms.push({ id, outline, y, open: true, ...look, edges: outline.map(() => R_), railHeight, railGuard, height: 8, ...o });
  room('jetty', JETTY, 1, wet);
  room('shrine', SHRINE, 6, moon);
  room('cloudstair', CLOUDSTAIR, 13, moon);
  room('ledge', LEDGE, 20, moon);
  room('breach', BREACH, 29, flags);
  room('orrery', ORRERY, 33, flags);
  rooms.push({ id: 'bridge', rect: BRIDGE, y: 33, open: true, ...glassFloor, edges: { e: R_, w: R_, n: O_, s: O_ }, railHeight, railGuard, height: 8 });
  room('garden', GARDEN, 40, glassFloor);
  room('ring', RING, 47, flags);
  room('flank', FLANK, 55, moon);
  room('crown', CROWN, 62, flags);
  room('gallery', GALLERY, 70, gallery);

  // ---- The stairs between: each runs north, a flat piece at each end at that floor's height running into the floor it
  // joins (same height: they join), so no rail stands across the way; floors of other heights never overlap ----
  const flat = (id, rect, y, look) => rooms.push({ id, rect, y, open: true, ...look, edges: { e: R_, w: R_, n: O_, s: O_ }, railHeight, railGuard, height: 6 });
  const stair = (id, x0, x1, z0, z1, y0, y1, look, foot = true) => {
    if (foot) flat(id + '-foot', [x0, x1, z0 - 6, z0], y0, look);
    ramps.push({ id, rect: [x0, x1, z0, z1], axis: 'z', from: y0, to: y1, height: 6, edges: { e: R_, w: R_ }, railHeight, railGuard, stairs: y1 - y0 > 5, ...look });
    flat(id + '-head', [x0, x1, z1, z1 + 6], y1, look);
  };
  stair('stair-a', 0, 8, 27, 38, 1, 6, moon);          // the jetty up to the shrine
  stair('stair-b', 0, 8, 74, 86, 6, 13, moon);         // the shrine up into the mist
  stair('stair-c', -6, 2, 116, 128, 13, 20, moon);     // the cloud stair up to the ledge
  stair('stair-d', 14, 22, 161, 177, 20, 29, moon);    // the ledge up out of the cloud
  stair('stair-e', 10, 18, 212, 222, 29, 33, flags);   // the breach to the orrery
  stair('stair-f', 8, 18, 302, 314, 33, 40, glassFloor, false);   // off the bridge into the garden
  stair('stair-g', -15, -7, 348, 360, 40, 47, flags);  // the garden up to the lamp ring
  stair('stair-h', 0, 8, 399, 413, 47, 55, moon);     // the ring up the flank
  stair('stair-i', -3, 5, 443, 455, 55, 62, moon);     // the flank up to the crown
  stair('stair-j', -4, 4, 496, 510, 62, 70, gallery);  // the crown up to the gallery

  // ---- The rock under the floors: one ridge rising out of the sea (the sea's shader sees 12 shores at most) ----
  for (const P of [JETTY, SHRINE, CLOUDSTAIR, LEDGE, BREACH, ORRERY, GARDEN, RING, FLANK, CROWN].map((P, i) => [P, [1, 6, 13, 20, 29, 33, 40, 47, 55, 62][i]]))
    land.push({ outline: grow(P[0], 1.5), top: P[1] - 0.1, kind: 'rock' });
  land.push({ outline: [[-34, 511], [32, 510], [36, 540], [24, 566], [-24, 568], [-36, 540]], top: 69.9, kind: 'rock' });   // the peak under the gallery and the tower

  // ---- What the climb passes (js/baked/starspire-places.js, tools/blender/ss_places.py): beside the walks, never on
  // them. [model, x, floor y, z, yaw]: the lighthouse on the peak, its door to the gallery; the observatory by its court;
  // arches over the stairs' heads; statues and glass prisms on the rims (tests/starspire-blockout.cjs holds them off the floors).
  const N_ = 0, S_ = r3(PI), E_ = r3(PI / 2), W_ = r3(-PI / 2);
  const pieces = [
    ['ss-tower', 0, 70, 561, S_], ['ss-dome', 56, 33, 243, W_],
    ['ss-arch', 4, 9.5, 82, N_], ['ss-arch', 14, 31, 218, N_], ['ss-arch', 0, 68.5, 507, N_],
    ['ss-statue', 26.5, 20, 147, W_], ['ss-statue', -27.5, 40, 325, E_], ['ss-statue', 25.5, 40, 337, W_], ['ss-statue', -32, 47, 371, E_],
    ['ss-statue', 27.5, 47, 374, W_], ['ss-statue', -32, 62, 468, E_], ['ss-statue', 33, 62, 484, W_],
    ['ss-prism', 32, 6, 52, 0.4], ['ss-prism', -28, 13, 97, 1.1], ['ss-prism', -30, 29, 186, 2.0], ['ss-prism', 31, 29, 203, 0.7], ['ss-prism', -25, 40, 343, 1.5],
    ['ss-prism', 24, 40, 319, 2.6], ['ss-prism', 29, 55, 429, 0.3], ['ss-prism', -34, 70, 534, 1.9], ['ss-prism', 34, 70, 530, 0.9], ['ss-prism', 18, 1, -16, 2.2],
  ];
  const pieceColors = { stone: 0x9c9eba, gold: 0xf2c060, lamp: 0xffe6a0, dark: 0x16162e, glass: 0xb4c8f4 };
  land.push({ outline: [[48, 234], [64, 234], [64, 252], [48, 252]], top: 32.9, kind: 'rock' });   // the observatory's rock

  // ---- Fight spots (STARSPIRE_FOES fills them) ----
  // at: the spot's centre; y its floor; r its clear radius; trigger the ground that wakes it; from: where the player comes
  // in (foes face it); way: the way on, lit once it is won; lantern: a checkpoint on its way out; lamps: its light
  // (js/lamp-light.js), each `lamp` [x, z, how] standing at the place's edge on a pillar `high` m over its floor.
  // widths read by the game camera: a beam wide enough to hold a body or two of the crowd as it passes (`wide`)
  const wide = 1.3, lamp = (x, z, y, o) => ({ at: [x, z], y, ...o, width: r3(o.width * wide) });
  const SPOTS = [
    { id: 'jetty', at: [0, 6], y: 1, r: 12, from: [-2, -10], trigger: JETTY, way: { x: 4, z: 32, along: 'x', width: 8 },
      lamps: [lamp(15, 6, 6, { turn: 0.45, width: 0.85, reach: 30, arms: 2 })] },
    { id: 'shrine', at: [12, 55], y: 6, r: 12, from: [4, 43], trigger: SHRINE, way: { x: 4, z: 80, along: 'x', width: 8 },
      lamps: [lamp(-5, 56, 11, { turn: 0.6, width: 0.8, reach: 34, arc: 2.2, face: r3(PI / 2) })] },
    { id: 'cloudstair', at: [-8, 101], y: 13, r: 11, from: [-1, 91], trigger: CLOUDSTAIR, way: { x: -2, z: 122, along: 'x', width: 8 },
      lamps: [lamp(9, 100, 18, { turn: 0.6, width: 0.85, reach: 28, arms: 2 })] },   // (pass 447) two beams: a third fight, still learning; wider (a beam holds the movers longer: the bot waited out 150 s here)
    { id: 'ledge', at: [11, 146], y: 20, r: 9, from: [-2, 133], trigger: LEDGE, way: { x: 18, z: 168, along: 'x', width: 8 },
      lamps: [lamp(-8, 136, 25, { turn: 0.7, width: 0.6, reach: 34, arc: 1.4, face: r3(face(-8, 136, [14, 150])) })] },
    { id: 'breach', at: [0, 195], y: 29, r: 15, from: [16, 183], trigger: BREACH, way: { x: 14, z: 217, along: 'x', width: 8 },
      lamps: [lamp(-25, 195, 34, { turn: 0.4, width: 0.6, reach: 36, arms: 3 })] },
    { id: 'orrery', at: [22, 243], y: 33, r: 16, from: [15, 229], trigger: ORRERY, way: { x: 13, z: 262, along: 'x', width: 10 },
      lantern: { x: 13, z: 256, yaw: 0 } },   // the Lamplighter's own lamp is the court's only light
    { id: 'bridge', at: [13, 282], y: 33, r: 6, from: [13, 263], trigger: BRIDGE, way: { x: 13, z: 307, along: 'x', width: 10 },
      lamps: [lamp(22, 282, 38, { turn: 0.8, width: 0.6, reach: 28, arc: 2.4, face: r3(-PI / 2) })] },
    { id: 'garden', at: [-2, 331], y: 40, r: 13, from: [12, 318], trigger: GARDEN, way: { x: -11, z: 354, along: 'x', width: 8 },
      lamps: [lamp(-24, 330, 45, { turn: 0.55, width: 0.65, reach: 32, arms: 2 })] },
    { id: 'ring', at: [-2, 380], y: 47, r: 15, from: [-11, 366], trigger: RING, way: { x: 4, z: 405, along: 'x', width: 8 },
      lamps: [lamp(-28, 378, 52, { turn: 0.5, width: 0.85, reach: 34 }), lamp(23, 382, 52, { turn: -0.6, width: 0.85, reach: 34 })] },
    { id: 'flank', at: [7, 429], y: 55, r: 10, from: [5, 418], trigger: FLANK, way: { x: 1, z: 448, along: 'x', width: 8 },
      lamps: [lamp(-10, 428, 60, { turn: 1.0, width: 0.55, reach: 30, arc: 2.0, face: r3(PI / 2) })] },
    { id: 'crown', at: [1, 476], y: 62, r: 15, from: [1, 460], trigger: CROWN, way: { x: 0, z: 503, along: 'x', width: 8 },
      lantern: { x: 0, z: 492, yaw: 0 },
      lamps: [lamp(-28, 476, 67, { turn: 0.5, width: 0.6, reach: 36, arms: 2 }), lamp(29, 474, 67, { turn: -0.45, width: 0.6, reach: 36 })] },
  ];

  const KIND = { glass: 'ssGlassling', flicker: 'ssFlicker', sentinel: 'ssSentinel', lamp: 'ssLamplighter' };
  const fill = typeof STARSPIRE_FOES !== 'undefined' ? STARSPIRE_FOES : {};
  const zoneOf = S => {
    const F = fill[S.id] || { foes: [{ kind: 'glass', at: [0, 4] }] }, toward = face(S.at[0], S.at[1], S.from);
    // `at`: [side, ahead] m in the spot's own frame, ahead away from the way in
    const fx = -S0(toward), fz = -C0(toward), sx = -fz, sz = fx;
    const enemies = F.foes.map(f => {
      const [s, a] = f.at || [0, 0], x = r3(S.at[0] + sx * s + fx * a), z = r3(S.at[1] + sz * s + fz * a);
      return { enemy: KIND[f.kind], spawn: { x, z, y: S.y, yaw: r3(face(x, z, S.from)) } };
    });
    return { id: `ss-${S.id}`, might: F.might || { damage: 1.0, health: 1.3 }, view: { distance: S.r >= 14 ? 1.2 : 1 }, trigger: S.trigger, way: S.way,
      ...(S.lamps ? { lamps: S.lamps } : {}), ...(S.lantern ? { lantern: S.lantern } : {}), floor: S.y,
      why: (F.why || `a stand-in at the ${S.id}`).slice(0, 90), enemies };
  };
  // Gemini on the gallery, the great lamp turning over her (a light for the eye: she is no reflection)
  const GEMINI = [0, 70, 534];
  const geminiZone = { id: 'ss-gemini', might: { damage: 0.9, health: 2.0, pace: 1.2, rest: 1.6 }, view: { distance: 1.3 }, trigger: GALLERY, floor: 70,
    way: { x: 0, z: 547, along: 'x', width: 6 }, why: 'Gemini on the lamp room\'s gallery, the great lens turning over her',
    lamps: [lamp(0, 556, 84, { turn: 0.35, width: 0.3, reach: 60, arms: 2 })],
    enemies: [{ enemy: 'vesper', spawn: { x: GEMINI[0], y: GEMINI[1], z: GEMINI[2], yaw: r3(face(GEMINI[0], GEMINI[2], [0, 514])) } }] };

  // The night of the stolen sky: no stars, deep indigo; a cold pale key from the cloud below; the lamps the only warmth.
  const atmosphere = { background: 0x12122e, fog: 0x1a1a3c, fogDensity: 0.0022,
    moon: { color: 0xdce2ff, intensity: 2.3, position: [40, 60, -30] }, ambient: { color: 0x8a8eb4, intensity: 1.05 },
    hemi: { sky: 0x5a5c88, ground: 0x8a8a9c, intensity: 0.7 }, exposure: 0.56, rim: 0xb8c4ff,
    front: { color: 0xc4c8e8, intensity: 0.8 },
    grade: { shadowTint: [0.94, 0.94, 1.08], highlightTint: [1.06, 1.0, 0.92], saturation: 0.92 },
    sky: { zenith: 0x06061a, sun: 0x2c2c58, sunDir: [0.0, -0.2, 1.0] }, embers: 0, dust: 0.02,
    surface: { moss: 0, grime: 0.12 }, banners: [0x1c1c58, 0xffd47a] };

  // The cloud sea the climb passes through: far out either side of the ridge, under the upper places, dim in the night
  const clouds = [];
  for (let i = 0; i < 12; i++) {   // none beside the jetty: the foot looks out over open sea, the cloud above it
    const z = 60 + i * 44, side = i % 2 ? 1 : -1;
    clouds.push([side * (150 + (i * 37) % 70), 12 + (i * 5) % 6, z, 220 + (i * 29) % 80, i, 0x4a4c7a]);
    clouds.push([-side * (170 + (i * 23) % 80), 10 + (i * 7) % 5, z + 26, 240 + (i * 31) % 70, i + 20, 0x44466e]);
  }

  const start = { x: -2, z: -11 };
  const spotList = SPOTS.map(S => {   // the scene stand points, for tools
    const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]) || 1, ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
    return { id: S.id, at: S.at, y: S.y, r: S.r, from: S.from.map(r3), shot: [r3(S.at[0] + ux * 9), S.y + 4, r3(S.at[1] + uz * 9)] };
  }).concat([{ id: 'gemini', at: [GEMINI[0], GEMINI[2]], y: 70, r: 16, from: [0, 516], shot: [0, 75, 518] }]);
  return {
    id: 'starspire', layout: 'rooms', alert: true, cull: true, wakeZones: true,
    turns: { at: 1, fighters: 3 },
    name: 'Starspire',
    description: 'The lighthouse above the clouds, where the stars are kept. Her reflections are only real in the light.',
    help: 'Checkpoints: the lanterns in the observatory court and on the crown.',
    wallHeight: 7, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, rooms, ramps, blocks: [], houses: [], props: [],
    // The way across, as a player walks it (tools/level-way.cjs): up every stair, over the bridge.
    walk: [[-2, -11, 1], [0, 6, 1], [4, 24, 1], [4, 33, 3.5], [4, 44, 6], [12, 55, 6], [4, 70, 6], [4, 80, 9.5], [-2, 92, 13], [-8, 101, 13], [-2, 114, 13],
      [-2, 122, 16.5], [-2, 133, 20], [11, 146, 20], [18, 158, 20], [18, 168, 24.5], [18, 179, 29], [0, 195, 29], [14, 208, 29], [14, 217, 31], [14, 228, 33],
      [22, 243, 33], [13, 258, 33], [13, 282, 33], [13, 300, 33], [13, 307, 36.5], [12, 318, 40], [-2, 331, 40], [-11, 344, 40], [-11, 354, 43.5], [-11, 366, 47],
      [-2, 380, 47], [4, 395, 47], [4, 405, 51], [4, 418, 55], [7, 429, 55], [1, 439, 55], [1, 448, 58.5], [1, 460, 62], [1, 476, 62], [0, 492, 62],
      [0, 503, 66], [0, 516, 70], [0, 530, 70]],
    harbour: {
      sea: { y: -1.2, shallow: 0x4a5a8a, mid: 0x2a3466, deep: 0x161c44, foam: 0xc8d0f0, mark: 0xa8b4e0, marks: 0.4, centre: [0, 250], size: 1400, fade: [200, 700] },
      far: 900, land, clouds, pieces, pieceColors,
      boats: [[-8, -22, 0.2]],   // your boat, drawn up at the jetty's foot
      islands: [[-320, 200, 60, 30, 30, 0.7], [300, 120, 50, 26, 26, 0.7], [260, 520, 70, 34, 34, 0.7], [-260, 560, 50, 30, 30, 0.7]],
      colors: { wall: 0x5c5e7c, weed: 0x3a4060, coping: 0x9a9cb8, rock: 0x7a7c9c, rock2: 0x6a6c8c, rock3: 0x8c8eac, grass: 0x8a8ca8,
        plank: 0x4a4458, plank2: 0x423c50, plank3: 0x52485e, dark: 0x1a1828, pile: 0x2a2638, beam: 0x3a3448, bollard: 0x2a2838, post: 0x3a3448, rope: 0xa89a7a,
        port: 0x10101c, boat: 0x5a4a3a, boatSeat: 0x8a7050, wheel: 0x6a5030, island: 0x4a4c70, islandTop: 0x8a8cb0,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    start: { ...start, yaw: r3(face(start.x, start.z, [0, 6])) },
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), geminiZone],
    dispersed: [],
    story: {
      boss: 'vesper', lantern: 'post',
      par: { time: 1500, damage: 520 },
      twoCheckpoints: true,
      tries: [6, 10],   // tier 6, the finale: past tier 5's (PLAN S5: boss tries rise island by island)
      doors: [{ id: 'ss-door', x: 0, z: 548.4, yaw: r3(PI), to: 'corvel', trigger: [-1.6, 1.6, 547, 549.2] }],   // the end of the Story: home to Corvel
      cutscenes: [
        // The opening: from your boat up the ridge, the tower on the peak, its beam turning over the cloud. (pass 455: one shot, STORY.md "How it is told")
        { id: 'ss-opening', at: 'start', then: { goal: [4, 2.2, 30] }, shots: [
          { time: 2.8, from: [-6, 3, -24], to: [-5, 4, -20], look: [0, 10, 60], lookTo: [0, 40, 260], line: 'Starspire. Where the stars are kept — and what they keep.' },
        ] },
        // Her entrance: up the last stair, her alone on the gallery under the turning lens.
        { id: 'ss-gemini', trigger: [-4, 4, 512, 516], then: { goal: [GEMINI[0], 73, GEMINI[2]] }, shots: [
          { time: 2.6, from: [0, 74, 514], to: [0.5, 74.5, 517], look: [GEMINI[0], 73, GEMINI[2]], lookTo: [GEMINI[0], 74, GEMINI[2]], line: 'You came all this way to see the stars. Look, then — while you still can.' },
        ] },
      ],
    },
    spots: spotList,
  };
})();
STORY_LEVELS.push(STARSPIRE);
// (pass 509, R5) Vesper's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in js/data/rush.js): the
// sea wharf's deck and rails on ARENA's own bounds, under Starspire's dark sky, with the spire's dark tower, a row of
// obelisks with star-lamps on their tips, and an observatory dome about it. No `story`. Every box and prop sits outside
// the ring (|x| > 18 or |z| > 13, and clear of the walls). `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const STARSPIRE_BACKDROP = (() => {
  const C = STARSPIRE.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [], STAR = 0xb8e0ff;
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  block(0, 15.6, 48, 2.8, C.coping); block(0, -15.6, 48, 2.8, C.coping);             // the coping quay either side of the deck
  block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  for (const z of [-9, 0, 9]) {                                                       // obelisks on the east quay, each with a star-lamp on its tip
    B.push([21.6, TOP, z, 1.6, 12, 1.6, C.islandTop]); B.push([21.6, TOP + 12, z, 0.8, 1.2, 0.8, C.coping]);
    B.push([21.6, TOP + 13.4, z, 0.5, 0.5, 0.5, STAR, true]);
  }
  block(-27, 0, 9, 9, C.wall, 6);                                                     // the observatory's drum, on the sea
  block(-27, 0, 7, 7, C.islandTop, 2, 4.4);                                           // its dome's base
  B.push([-27, 6.4, 0, 4.2, 1.2, 4.2, C.islandTop]); B.push([-27, 7.6, 0, 1.6, 1.2, 1.6, C.dark]);   // the dome and its cupola
  B.push([-27, 8.8, 0, 0.5, 0.5, 0.5, STAR, true]);                                  // a star-lamp on the cupola
  block(27, 0, 6, 6, C.dark, 14);                                                     // the dark spire, its tower on the east quay's far side
  block(27, 0, 4, 4, C.rock2, 2, 12.4); B.push([27, 14.4, 0, 1.4, 1.6, 1.4, C.dark]); B.push([27, 16, 0, 0.5, 0.5, 0.5, STAR, true]);
  P.push({ kind: 'boulders', x: -20.5, z: -11, yaw: 0.6 }, { kind: 'crates', x: -20.5, z: 11, yaw: 0.2 },
    { kind: 'cart', x: 20.5, z: 11, yaw: -Math.PI / 2 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const STARSPIRE_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'starspire-boss-arena', name: 'Starspire, the dark observatory',
    description: 'Vesper\'s island: the sea wharf\'s deck and rails under a starless sky, with obelisks and a dark spire about it.',
    help: 'The sea wharf\'s deck and rails, with Starspire\'s obelisks, observatory dome and dark spire about it, lit by star-lamps.',
    atmosphere: STARSPIRE.atmosphere, bonfires: [], dispersed: [], backdrop: STARSPIRE_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(STARSPIRE_BOSS_ARENA);
}

late.register({ get STARSPIRE() { return STARSPIRE; }, get STARSPIRE_BACKDROP() { return STARSPIRE_BACKDROP; } });
export { STARSPIRE, STARSPIRE_BACKDROP };
