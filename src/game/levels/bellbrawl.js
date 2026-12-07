// Moved from js/levels/bellbrawl.js by tools/migrate/to-modules.mjs.
import { hullDeckOutline } from '../helpers.js';
import { ARENA } from './arena.js';
import { STORY_LEVELS } from './story-greybox.js';
import { BELLBRAWL_FOES } from './bellbrawl-foes.js';
import { late } from '../late.js';
// ============================================================================
// Bellbrawl: the Ringer's island, the fighting island (pass 444; docs/story/bellbrawl-progress.md)
// ============================================================================
// A tournament harbour of moored junks and rafts lashed hull to hull, lit by paper lanterns, a ring on every deck. The
// island's idea is the ropes (js/ring-ropes.js): every fight is in a ring, and the ropes throw back whatever hits them
// hard (a foe you send flying bowls his own side on the way back; a dodge into them flings you back across). Each ring
// is its own shape, so each plays its own angles. x east, z north. The walk:
//   The jetty (y 1)          your boat at the outer jetty; the weigh-in ring on a square raft.
//   The lantern street (1.6) along the quay under the lantern strings, roped between the stalls: a long ring.
//   The raft (y 2.4-4.2)     deck to deck by gangplank, in a zig-zag across the moored boats to their heart: the tea barge
//                            (eight sides), the cook boat (five), the gambling junk (her hull), two junks lashed into one
//                            long ring, the Cannonball's round raft (lantern 1), the drum boat (a triangle), the market
//                            raft (an L), the lantern bridge (high, long), the challengers' junk (lantern 2).
//   The champion's junk (3.6) the great junk at the raft's heart, a ring on her deck, the bell over it: the Ringer.
// Fight places are named spots (`SPOTS`); who stands in them is BELLBRAWL_FOES (js/levels/bellbrawl-foes.js), keyed by
// spot id. Loaded after js/levels/bellbrawl-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS),
// before js/data/levels.js.
const BELLBRAWL = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, PI = Math.PI, S0 = Math.sin, C0 = Math.cos;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);
  // A ring of `n` sides round (cx, cz), `r` m to its corners, the first corner at `rot` rad from east.
  const ngon = (cx, cz, r, n, rot = 0) => Array.from({ length: n }, (_, i) => [r3(cx + C0(rot + 2 * PI * i / n) * r), r3(cz + S0(rot + 2 * PI * i / n) * r)]);
  const grow = (P, g) => { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
    return P.map(([x, z]) => { const d = Math.hypot(x - c[0], z - c[1]) || 1; return [r3(x + (x - c[0]) / d * g), r3(z + (z - c[1]) / d * g)]; }); };

  // ---- The palette: night lit by paper lanterns. Lacquer-red and ochre decks, dark teak, the rope white and red ----
  const raft = { floor: 0x8a5a36, wall: 0x3a2418 }, quay = { floor: 0x6e6258, wall: 0x3a322c }, junk = { floor: 0x9a6a40, wall: 0x4a2c1a };
  const lacquer = { floor: 0x8a3a26, wall: 0x3a1610 }, teak = { floor: 0x7a5236, wall: 0x2e1c12 }, champ = { floor: 0xa07040, wall: 0x4a2c18 };
  // railGuard (as Stormhold's and the Wreck Throne's): bodies meet every rail higher than it is drawn, so no throw ever
  // carries one into the harbour. On a ring's deck the rail is its ropes (js/ring-ropes.js).
  const R_ = 'rail', railGuard = 3, KERB = 0.5;

  // ---- The floors, in the order you walk them ----
  const JETTY = [-3, 3, -16, 5];
  const WEIGHIN = [[-9, 4], [9, 4], [9.5, 22], [-8.5, 22.5]];                                               // the weigh-in raft: a square ring
  const STREET = [[-10, 27], [30, 26], [33, 33], [31, 42], [-8, 43], [-11, 35]];                             // the lantern street: long, roped between the stalls
  const TEA = ngon(49, 35, 11.5, 8, PI / 8);                                                                // the tea barge: eight sides
  const KITCHEN = ngon(48, 64, 11.5, 5, PI / 2);                                                            // the cook boat: five sides, a corner north
  const DICE = { at: [86, 62], yaw: r3(PI / 2), len: 34, beam: 17, mast: 15, mastAt: 0.3 };                                         // the gambling junk: her bow east
  const TWINS = [[74, 80], [101, 80], [101, 104], [86, 104], [84, 101.5], [82, 104], [74, 104]];              // two junks lashed: one long ring, a seam at the bows (pass 466: the west end in 7 m)
  const BARREL = ngon(124, 92, 12.5, 12, PI / 12);                                                         // the Cannonball's round raft
  const DRUM = [[110, 68], [138, 68], [124, 43]];                                                           // the drum boat's bow: a triangle
  const MARKET = [[140, 43], [168, 43], [168, 57], [157, 57], [157, 76], [143, 76], [143, 57], [140, 57]];     // the market raft: an L (pass 466: the bar in, its leg narrowed)
  const BRIDGE = [[141, 86], [157, 86], [158, 103], [157, 120], [141, 120], [140, 103]];                     // the lantern bridge: high and long (pass 466: narrowed to 18 m)
  const LINE = { at: [148, 141], yaw: 0, len: 34, beam: 24, mast: 16, mastAt: 0.3 };                                                // the challengers' junk: her bow north
  const CHAMP = { at: [104, 141], yaw: r3(-PI / 2), len: 52, beam: 36, mast: 21, mastAt: 0.3, mastX: 10 };                                     // the champion's junk: her bow west
  const RING = [[92, 129], [118, 129], [118, 153], [92, 153]];                                              // the champion's ring on her deck
  // the bell gantry over it (bb-gantry, its posts `span` m apart unscaled): its two posts stand outside the ropes, on pillars of her deck
  const GANTRY = { at: [104, 141], scale: 2.3, span: 12 };
  const gantryPosts = [-1, 1].map(k => [GANTRY.at[0], r3(GANTRY.at[1] + k * GANTRY.span / 2 * GANTRY.scale), 1.4]);

  const rooms = [], ramps = [], land = [];
  // a ring's deck: its rails a low apron (KERB) under the ropes (js/ring-ropes-view.js), the guard over them holding bodies in
  const room = (id, outline, y, look, o = {}) => rooms.push({ id, outline, y, open: true, ...look, edges: outline.map(() => R_), railHeight: KERB, railGuard, height: 8, ...o });
  const hull = S => hullDeckOutline(S, { inset: 0.4, t0: 0.06, t1: 0.94, step: 3 });
  // A junk's mast where js/sea-dress.js stands it (her frame turned by yaw + PI, her bow toward -z), a pillar on her deck
  const mastOf = S => { const a = S.yaw + PI, x = S.mastX || 0, z = -S.len * S.mastAt; return [r3(S.at[0] + x * C0(a) + z * S0(a)), r3(S.at[1] - x * S0(a) + z * C0(a)), 0.7]; };
  rooms.push({ id: 'jetty', rect: JETTY, y: 1, open: true, ...raft, edges: { n: 'open', s: R_, e: R_, w: R_ }, railHeight: KERB, railGuard, height: 6 });
  room('weighin', WEIGHIN, 1, raft);
  room('street', STREET, 1.6, quay);
  room('tea', TEA, 2.4, lacquer);
  room('kitchen', KITCHEN, 3, teak);
  room('dice', hull(DICE), 3.4, junk, { unseen: true, pillars: [mastOf(DICE)] });
  room('twins', TWINS, 3.4, raft);
  room('barrel', BARREL, 2.8, raft);
  room('drum', DRUM, 3.2, lacquer);
  room('market', MARKET, 2.6, teak);
  room('bridge', BRIDGE, 4.2, lacquer);
  room('line', hull(LINE), 3.4, junk, { unseen: true, pillars: [mastOf(LINE)] });
  room('champ', hull(CHAMP), 3.6, champ, { unseen: true, pillars: [mastOf(CHAMP), ...gantryPosts] });

  // ---- The gangplanks between: each a plank `rect` along `axis`, `from` y at its low end to `to` at its high end. Its
  // first and last `FLAT` m lie level and reach into the decks they join (a shaped deck meets a plank by overlapping it,
  // as Stormhold's stairs do); between them it slopes. Railed along its sides.
  const FLAT = 2.5;
  const plank = (id, [x0, x1, z0, z1], axis, from, to) => {
    const side = axis === 'z' ? { e: R_, w: R_ } : { n: R_, s: R_ }, ends = axis === 'z' ? { n: 'open', s: 'open' } : { e: 'open', w: 'open' };
    const base = { open: true, ...raft, railHeight: 0.9, railGuard, height: 6 };
    if (Math.abs(from - to) < 1e-6) { rooms.push({ id, rect: [x0, x1, z0, z1], y: from, ...base, edges: { ...side, ...ends } }); return; }
    const a0 = axis === 'z' ? z0 : x0, a1 = axis === 'z' ? z1 : x1, r = (lo, hi) => axis === 'z' ? [x0, x1, lo, hi] : [lo, hi, z0, z1];
    rooms.push({ id: `${id}-foot`, rect: r(a0, a0 + FLAT), y: from, ...base, edges: { ...side, ...ends } });
    ramps.push({ id, rect: r(a0 + FLAT, a1 - FLAT), axis, from, to, height: 6, edges: side, railHeight: 0.9, railGuard, ...raft });
    rooms.push({ id: `${id}-head`, rect: r(a1 - FLAT, a1), y: to, ...base, edges: { ...side, ...ends } });
  };
  plank('to-street', [-3, 3, 20, 30], 'z', 1, 1.6);
  plank('to-tea', [30, 40.5, 32, 38], 'x', 1.6, 2.4);
  plank('to-kitchen', [46, 52, 44, 57], 'z', 2.4, 3);
  plank('to-dice', [54.5, 73, 61, 66], 'x', 3, 3.4);
  plank('to-twins', [80, 86, 67, 82], 'z', 3.4, 3.4);
  plank('to-barrel', [99, 114, 89, 95], 'x', 3.4, 2.8);
  plank('to-drum', [121, 127, 64, 82], 'z', 3.2, 2.8);
  plank('to-market', [125, 143, 53, 59], 'x', 3.2, 2.6);
  plank('to-bridge', [145, 151, 73, 89], 'z', 2.6, 4.2);
  plank('to-line', [145, 151, 117, 129], 'z', 4.2, 3.4);
  plank('to-champ', [124, 139, 138, 144], 'x', 3.6, 3.4);

  // ---- The quay under the street and the jetty's root (the sea's shader sees 12 shores at most) ----
  land.push({ outline: [[-60, 24], [36, 22], [40, 46], [-60, 52]], top: 1.2, kind: 'wall' });
  land.push({ outline: grow([[-12, 2], [11, 2], [12, 24], [-11, 25]], 0.5), top: 0.2, kind: 'rock' });

  // ---- Fight spots (BELLBRAWL_FOES fills them): every one a ring ----
  // at: the spot's centre; y its floor; r its clear radius; trigger the ground that wakes it; from: where the player comes
  // in (foes face it); way: the way on, lit once it is won; ring: the ropes (a room id); lantern: a checkpoint on its way out.
  const SPOTS = [
    { id: 'weighin', at: [0, 14], y: 1, r: 9, from: [0, 5], trigger: WEIGHIN, ring: 'weighin', way: { x: 0, z: 24, along: 'x', width: 6 } },
    { id: 'street', at: [14, 35], y: 1.6, r: 12, from: [2, 31], trigger: STREET, ring: 'street', way: { x: 34, z: 35, along: 'z', width: 6 } },
    { id: 'tea', at: [49, 35], y: 2.4, r: 10, from: [39, 35], trigger: TEA, ring: 'tea', way: { x: 49, z: 47, along: 'x', width: 6 } },
    { id: 'kitchen', at: [48, 64], y: 3, r: 10, from: [49, 54], trigger: KITCHEN, ring: 'kitchen', way: { x: 59, z: 63.5, along: 'z', width: 5 } },
    { id: 'dice', at: [86, 62], y: 3.4, r: 11, from: [72, 63], trigger: hull(DICE), ring: 'dice', way: { x: 83, z: 72, along: 'x', width: 6 } },
    { id: 'twins', at: [84, 92], y: 3.4, r: 13, from: [83, 81], trigger: TWINS, ring: 'twins', way: { x: 102, z: 92, along: 'z', width: 6 } },
    { id: 'barrel', at: [124, 92], y: 2.8, r: 11, from: [112, 92], trigger: BARREL, ring: 'barrel', way: { x: 124, z: 79, along: 'x', width: 6 },
      lantern: { x: 124, z: 82, yaw: r3(PI) } },
    { id: 'drum', at: [124, 59], y: 3.2, r: 9, from: [124, 67], trigger: DRUM, ring: 'drum', way: { x: 134, z: 56, along: 'z', width: 6 } },
    { id: 'market', at: [151, 52], y: 2.6, r: 11, from: [141, 56], trigger: MARKET, ring: 'market', way: { x: 148, z: 77, along: 'x', width: 6 } },
    { id: 'bridge', at: [149, 103], y: 4.2, r: 12, from: [148, 88], trigger: BRIDGE, ring: 'bridge', way: { x: 148, z: 121, along: 'x', width: 6 } },
    { id: 'line', at: [148, 141], y: 3.4, r: 13, from: [148, 127], trigger: hull(LINE), ring: 'line', way: { x: 136, z: 141, along: 'z', width: 6 },
      lantern: { x: 140, z: 146.5, yaw: r3(-PI / 2) } },
  ];

  // The ropes (js/ring-ropes.js). Picked by play (pass 444, `Call:` lines in its commits): a throw carries a foe across
  // most of a ring, so the far rope is in reach; off the ropes he comes back faster, through whoever stands there; a
  // dodge into the ropes is a real way back across.
  const ringRopes = { fast: 5, pad: 0.55, throw: { speed: 15, reach: 14, down: 1.4 }, sling: { gain: 1.35, max: 22, reach: 11 },
    bowl: { foe: 0.3, player: 0.1, boss: 0.03, down: 1.6, slow: 0.8 }, roll: { boost: 7, window: 1.2 } };
  const KIND = { challenger: 'bbChallenger', kicker: 'bbKicker', heavy: 'bbHeavy', cannonball: 'bbCannonball' };
  const fill = typeof BELLBRAWL_FOES !== 'undefined' ? BELLBRAWL_FOES : {};
  const zoneOf = S => {
    const F = fill[S.id] || { foes: [{ kind: 'challenger', at: [0, 4] }] }, toward = face(S.at[0], S.at[1], S.from);
    // `at`: [side, ahead] m in the spot's own frame, ahead away from the way in
    const fx = -S0(toward), fz = -C0(toward), sx = -fz, sz = fx;
    const enemies = F.foes.map(f => {
      const [s, a] = f.at || [0, 0], x = r3(S.at[0] + sx * s + fx * a), z = r3(S.at[1] + sz * s + fz * a);
      return { enemy: KIND[f.kind], spawn: { x, z, y: S.y, yaw: r3(face(x, z, S.from)) } };
    });
    return { id: `bb-${S.id}`, might: F.might || { damage: 1.0, health: 1.2 }, view: { distance: S.r >= 12 ? 1.2 : 1.05 }, trigger: S.trigger, way: S.way, ring: S.ring,
      ...(S.lantern ? { lantern: S.lantern } : {}), floor: S.y, why: (F.why || `a stand-in at the ${S.id}`).slice(0, 90), enemies };
  };
  const RINGER = [104, 3.6, 141];
  const bossZone = { id: 'bb-champ', might: { damage: 0.9, health: 1.9, pace: 1.1, rest: 1.4 }, view: { distance: 1.3 }, trigger: hull(CHAMP), floor: 3.6, ring: RING,
    way: { x: 86, z: 141, along: 'z', width: 6 }, why: 'the Ringer in the champion\'s ring on the great junk, the bell over her',
    ground: { room: 'champ', from: [124, 141], gap: [124, 128, 138, 144], way: [[118, 141], [96, 126, 1], [88, 141], [96, 156, 1], [112, 141]] },
    enemies: [{ enemy: 'ringer', spawn: { x: RINGER[0], y: RINGER[1], z: RINGER[2], yaw: r3(face(RINGER[0], RINGER[2], [124, 141])) } }] };

  // A clear night lit by paper lanterns: a deep teal sky, a low cool moon, warm red-gold pools on every ring.
  const atmosphere = { background: 0x1e3a44, fog: 0x24404a, fogDensity: 0.0042,
    moon: { color: 0xb8c4dc, intensity: 1.9, position: [-50, 50, 70] }, ambient: { color: 0xa89088, intensity: 1.4 },
    // (pass 444) the sky's light a cool grey-blue, not teal: under teal a far tan deck no lantern reached read lime green
    hemi: { sky: 0x8a90a8, ground: 0x4a2a1e, intensity: 0.85 }, exposure: 0.68, rim: 0xffc890,
    front: { color: 0xffd0a0, intensity: 1.0 },
    grade: { shadowTint: [0.92, 1.0, 1.08], highlightTint: [1.08, 1.0, 0.9], saturation: 1.12 },
    sky: { zenith: 0x0e2430, sun: 0xc8c8d0, sunDir: [-0.4, 0.4, 0.6] }, embers: 0, dust: 0.03,
    surface: { moss: 0.05, grime: 0.25 }, banners: [0xd8281e, 0xf0c040] };

  const start = { x: 0, z: -12 };
  const spotList = SPOTS.map(S => {   // the scene stand points, for tools
    const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]) || 1, ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
    return { id: S.id, at: S.at, y: S.y, r: S.r, from: S.from.map(r3), shot: [r3(S.at[0] + ux * 9), S.y + 4, r3(S.at[1] + uz * 9)] };
  }).concat([{ id: 'champ', at: [RINGER[0], RINGER[2]], y: 3.6, r: 18, from: [124, 141], shot: [126, 8, 141] }]);
  const junkC = { hull: 0x3a2014, wale: 0x8a2418, trim: 0xd8a040, castle: 0x3a2014, sail: 0xc86a2a, stripe: 0x6a1a14, flag: 0xd82a1e, window: 0xffb050, spar: 0x2a1a10, rope: 0x3a2a1c };
  // ---- The town round the rings (js/baked/bellbrawl-places.js, tools/blender/bb_places.py): [model, x, floor y, z, yaw,
  // scale?] beside the decks, never on a walked floor (a piece on the champion's deck stands on pillars of hers). Each
  // place its own: stalls on the street and the market, the tea pavilion, the cook stoves, the drum, lanterns on poles
  // round the raft, and the bell over the champion's ring. A piece's front (+z) turned to the ring it serves.
  const E_ = r3(PI / 2), W_ = r3(-PI / 2), N_ = 0, S_ = r3(PI), LAMP_ = 'bb-lantern';
  const pieces = [
    [LAMP_, -10.5, 1, 2.5, N_], [LAMP_, 10.5, 1, 2.5, N_], [LAMP_, 8, 1.2, 24.5, N_], [LAMP_, -13, 1.2, 35, E_],
    ['bb-stall', 0, 1.2, 48, S_], ['bb-stall', 12, 1.2, 48, S_], ['bb-stall', 24, 1.2, 47.5, S_],
    ['bb-pavilion', 49, 1, 19.5, N_],
    ['bb-stove', 33.5, 1, 66, E_], ['bb-stove', 48, 1, 79, S_],
    [LAMP_, 65.5, 3.4, 78.5, N_], [LAMP_, 65.5, 3.4, 105.5, N_], [LAMP_, 102.5, 3.4, 105.5, N_],
    [LAMP_, 124, 2.8, 106, N_], [LAMP_, 110.5, 2.8, 101, N_],
    ['bb-drum', 113.5, 1, 49, E_],
    ['bb-stall', 165, 1, 62, W_], ['bb-stall', 165, 1, 71, W_], ['bb-stall', 156, 1, 36.5, N_],
    [LAMP_, 134.5, 4.2, 113, N_], [LAMP_, 164, 4.2, 92, N_], [LAMP_, 164, 4.2, 113, N_],
    ['bb-gantry', GANTRY.at[0], 3.6, GANTRY.at[1], E_, GANTRY.scale],
  ];
  const pieceColors = { pole: 0xa82418, post: 0x3a2418, lamp: 0xffa04a, gold: 0xd8a03a, plank: 0x6a4428, band: 0xb81c14, cloth: 0xe8dcc0, ware: 0x9a6a34,
    brick: 0x7a3424, iron: 0x141214, lacquer: 0x8a1a10, lacquer2: 0xa8241a, roof: 0x1e3a34, hide: 0xe0d0a8, bronze: 0x9a6a2a };
  const ships = [
    { id: 'bb-dice', room: 'dice', ...DICE, deck: 3.4, junk: true, ...junkC },
    { id: 'bb-line', room: 'line', ...LINE, deck: 3.4, junk: true, ...junkC, wale: 0x1a4a5a },
    { id: 'bb-champ', room: 'champ', ...CHAMP, deck: 3.6, junk: true, ...junkC, wale: 0xb8902a, hull: 0x2a160e },
  ];
  return {
    id: 'bellbrawl', layout: 'rooms', alert: true, cull: true, wakeZones: true, blockout: true,
    turns: { at: 1, fighters: 3 },
    name: 'Bellbrawl',
    description: 'The fighting island: a ring on every deck. The ropes throw back whatever hits them hard: aim your throws.',
    help: 'Checkpoints: the lanterns past the Cannonball\'s raft and before the champion\'s junk.',
    wallHeight: 7, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, rooms, ramps, blocks: [], houses: [], props: [], ringRopes,
    // The way across, as a player walks it (tools/level-way.cjs): every gangplank on the raft, deck to deck.
    walk: [[0, -12, 1], [0, 4, 1], [0, 14, 1], [0, 24, 1.3], [0, 30, 1.6], [11, 35, 1.6], [30, 35, 1.6], [36, 35, 2], [49, 35, 2.4], [49, 46, 2.4],
      [49, 52, 2.9], [48, 64, 3], [58, 63.5, 3], [70, 63.5, 3.4], [86, 62, 3.4], [83, 72, 3.4], [83, 80, 3.4], [84, 92, 3.4], [100, 92, 3.4],
      [112, 92, 2.8], [124, 92, 2.8], [124, 80, 2.8], [124, 68, 3.2], [124, 59, 3.2], [128, 56, 3.2], [140, 56, 2.6], [151, 52, 2.6],
      [148, 66, 2.6], [148, 76, 2.6], [148, 86, 4.2], [149, 103, 4.2], [148, 119, 4.2], [148, 127, 3.4], [148, 141, 3.4], [137, 141, 3.4],
      [126, 141, 3.6], [104, 141, 3.6]],
    harbour: {
      sea: { y: -1.2, shallow: 0x2a5a5a, mid: 0x1a4048, deep: 0x0e2a34, foam: 0xd8e8e0, mark: 0xc8d8d0, marks: 0.45, centre: [90, 80], size: 1200, fade: [220, 620] },
      far: 900, land, ships, pieces, pieceColors,
      boats: [[-2, -20, 0.1], [20, 10, 1.2], [60, 14, 2.2], [176, 30, 0.6]],   // your boat at the jetty; sampans moored round the raft
      fires: [[420, -200, 18, 8]],
      islands: [[-240, 160, 60, 40, 30, 0.6], [300, 40, 50, 46, 26, 0.6], [220, 360, 70, 60, 34, 0.6], [-160, 340, 50, 40, 30, 0.6]],
      clouds: [[-120, 80, 200, 160, 0], [200, 84, 260, 170, 1], [-40, 72, 420, 150, 2], [300, 80, -40, 140, 3]],
      colors: { wall: 0x4a4440, weed: 0x2a3a34, coping: 0x7a6e62, rock: 0x3a3a3a, rock2: 0x32302e, rock3: 0x4a4644, grass: 0x3a4a3a,
        plank: 0x8a5a36, plank2: 0x7a4e2e, plank3: 0x9a6a40, dark: 0x2a1810, pile: 0x3a2618, beam: 0x4a2c1a, bollard: 0x2a1e18, post: 0x8a2418, rope: 0xe8dcc8,
        port: 0x1a0e0a, boat: 0x5a3a24, boatSeat: 0x8a5a34, wheel: 0x6a4028, island: 0x24343a, islandTop: 0x2e443a,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    start: { ...start, yaw: r3(face(start.x, start.z, [0, 14])) },
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), bossZone],
    dispersed: [],
    story: {
      boss: 'ringer', lantern: 'post',
      par: { time: 1400, damage: 500 },
      twoCheckpoints: true,
      tries: [5, 9],   // tier 5, beside Stormhold (PLAN S5: boss tries rise island by island)
      doors: [{ id: 'bb-door', x: 85, z: 141, yaw: r3(-PI / 2), to: 'starspire', trigger: [84, 86.5, 139.4, 142.6] }],
      cutscenes: [
        // The opening: from your shoulder over the weigh-in ring. (pass 455: one shot, STORY.md "How it is told")
        { id: 'bb-opening', at: 'start', then: { goal: [0, 2.2, 14] }, shots: [
          { time: 3.4, from: [-4, 3.5, -20], to: [-3, 4, -17], look: [0, 3, 14], lookTo: [10, 4, 34], line: 'Bellbrawl. Every deck a ring. The ropes give back what you give them.' },
        ] },
        // Her entrance: up the gangplank onto the champion's junk, her in the ring under the bell.
        { id: 'bb-ringer', trigger: [125.5, 131, 138, 144], then: { goal: [RINGER[0], 6, RINGER[2]] }, shots: [
          { time: 2.6, from: [126, 7, 141], to: [123, 7.5, 141], look: [RINGER[0], 5, RINGER[2]], lookTo: [RINGER[0], 7, RINGER[2]], line: 'Nobody rang for you.' },
        ] },
        // Her fall: by her as she goes down, up to the bell over the ring, then the way off the junk (the door at her bow).
        { id: 'bb-end', at: 'end', delay: 0.3, then: { goal: [86, 4.8, 141] }, shots: [
          // around her ([side, up, toward the player] m from her, js/story-cutscene.js): low by her as she drops, rising to the bell
          { time: 2.8, around: 'bb-champ', fall: 0.3, from: [6, 3, 9], to: [4, 7, 8], look: [0, 1.6, 0], lookTo: [0, 10, 0] },
        ] },
      ],
    },
    spots: spotList,
  };
})();
STORY_LEVELS.push(BELLBRAWL);
// (pass 509, R5) Ringer's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in js/data/rush.js): the
// sea wharf's deck and rails on ARENA's own bounds, in the tournament harbour's paper-lantern dusk, with a bell tower,
// moored junks with their masts, and the ring's lanterns on posts about it. No `story`. Every box and prop sits outside
// the ring (|x| > 18 or |z| > 13, and clear of the walls). `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const BELLBRAWL_BACKDROP = (() => {
  const C = BELLBRAWL.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [];
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  const column = (x, z, top, c) => B.push([x, SEA_Y, z, 1.0, top - SEA_Y, 1.0, c]);
  block(0, 15.6, 48, 2.8, C.coping); block(0, -15.6, 48, 2.8, C.coping);             // the quay either side of the harbour
  block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  for (let x = -20; x <= 20; x += 8) { column(x, -15.6, 4.6, C.post); column(x, 15.6, 4.6, C.post); B.push([x, 4.6, -15.6, 0.5, 0.5, 0.5, C.fireGlow, true]); B.push([x, 4.6, 15.6, 0.5, 0.5, 0.5, C.fireGlow, true]); }   // lantern posts
  block(-24, -11, 5, 5, C.wall, 14.6); block(-24, -11, 6.4, 6.4, C.dark, 3, 13);        // the bell tower: its shaft (up to y 13), then the belfry
  B.push([-24, 14.2, -11, 2, 1.6, 2, C.post]); B.push([-24, 16, -11, 2.6, 0.4, 2.6, C.rope]);  // the great bell and its yoke
  for (const [x, z] of [[-26.2, -13.2], [-21.8, -13.2], [-26.2, -8.8], [-21.8, -8.8]]) column(x, z, 16.4, C.beam);   // the belfry's corner posts
  block(-27, 6, 4, 9, C.boat, 1.2); block(-27, 6, 3.2, 8, C.boatSeat, 0.4, -0.4);          // a junk's hull and its deck
  B.push([-27, -0.4, 6, 0.3, 9.6, 0.3, C.beam]); B.push([-27, 4.6, 6, 0.9, 3.2, 0.2, C.rope]);   // its mast and a sail
  block(27, -6, 4, 9, C.boat, 1.2); B.push([27, -0.4, -6, 0.3, 9.6, 0.3, C.beam]);        // a second junk, moored off the quay
  B.push([27, 4.6, -6, 0.2, 3.2, 0.9, C.plank3]);
  block(24, 12, 3, 6, C.boat, 1.0);                                                       // a sampan by the far quay
  P.push({ kind: 'barrels', x: -20.5, z: -15, yaw: 0 }, { kind: 'crates', x: 20.5, z: 11, yaw: 0.3 },
    { kind: 'cart', x: -20.5, z: 8, yaw: Math.PI / 2 }, { kind: 'rack', x: 20.5, z: -10, yaw: -Math.PI / 2 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const BELLBRAWL_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'bellbrawl-boss-arena', name: 'Bellbrawl, the ring harbour',
    description: 'Ringer\'s island: the sea wharf\'s deck and rails in the tournament harbour, with a bell tower and moored junks about it.',
    help: 'The sea wharf\'s deck and rails, with Bellbrawl\'s bell tower, moored junks and paper lanterns about it, at dusk.',
    atmosphere: BELLBRAWL.atmosphere, bonfires: [], dispersed: [], backdrop: BELLBRAWL_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(BELLBRAWL_BOSS_ARENA);
}

late.register({ get BELLBRAWL() { return BELLBRAWL; }, get BELLBRAWL_BACKDROP() { return BELLBRAWL_BACKDROP; } });
export { BELLBRAWL, BELLBRAWL_BACKDROP };
