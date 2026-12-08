// Moved from js/levels/frostgate.js by tools/migrate/to-modules.mjs.
import { ARENA } from './arena.js';
import { STORY_LEVELS } from './story-greybox.js';
import { FROSTGATE_FOES } from './frostgate-foes.js';
import { late } from '../late.js';
// ============================================================================
// Frostgate: the King's Blade's island, the navy's winter fortress (pass 431; docs/story/frostgate-progress.md)
// ============================================================================
// The island's idea is the drill (js/drill.js): its marines fight as ranks that march on a drummer's count and strike
// together on its last beat. The way goes in, from the open frozen harbour to the closed parade ground at the fort's
// heart. x east, z north. The walk:
//   The frozen harbour (y 0)   your boat at the ice's edge; a rank on the ice; the lanes between two ships locked in it
//                              (the Skaters' ground).
//   The frigate (y 3.5)        up her gangplank, a rank across her deck, down off her bow onto the quay.
//   The quay (y 1.5)           under the walls: two ranks crossing.
//   The ravelin (y 7)          up the glacis to the pointed outwork: the Drum Major and his rank (checkpoint 1 on its
//                              way out, at the stair down to the moat).
//   The frozen moat (y 1)      ice again, the Skaters' last ground, under the walls.
//   The rampart (y 10)         up the moat stair onto the narrow wall walk, a rank filling it; the bastion's point.
//   The barracks yard (y 5)    down the bastion stair: the biggest crowd, two ranks (checkpoint 2 at the parade gate).
//   The parade ground (y 5)    the King's Blade, a duel of equals on the frozen square.
// Fight places are named spots (`SPOTS`); who stands in them is FROSTGATE_FOES (js/levels/frostgate-foes.js), keyed by
// spot id. Reached out of Hushfall's bell court (its `hf-to-corvel` door sails here since pass 431).
// Loaded after js/levels/frostgate-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS), before
// js/data/levels.js.
const FROSTGATE = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, PI = Math.PI, S0 = Math.sin, C0 = Math.cos;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);   // a facing from (x, z) toward a point
  const grow = (P, g) => { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
    return P.map(([x, z]) => { const d = Math.hypot(x - c[0], z - c[1]) || 1; return [r3(x + (x - c[0]) / d * g), r3(z + (z - c[1]) / d * g)]; }); };
  const box = (x, z, r) => [r3(x - r), r3(x + r), r3(z - r), r3(z + r)];
  const inPoly = (P, x, z) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) k = !k; } return k; };

  // ---- The palette: a low winter sun on snow and blue ice; the fort's grey stone, the navy's blue and red ----
  const ice = { floor: 0xbcd6e4, wall: 0x9cb8c8 }, stone = { floor: 0x8e9098, wall: 0x6c6e78 }, flag = { floor: 0x9c9a94, wall: 0x6c6e78 };
  const deckWood = { floor: 0x7a5a3e, wall: 0x5a3e28 }, snow = { floor: 0xd8e2ea, wall: 0x8a8c96 };
  // railGuard (as Hushfall's and Corvel's): bodies meet every rail 3 m higher than drawn, so no knock or throw clears a
  // rail off the ice into the sea or off the wall into the moat. KERB: the ice's and the quay's rims, a step high.
  const R_ = 'rail', W_ = 'wall', O_ = 'open', railHeight = 0.9, railGuard = 3, KERB = 0.5;

  // ---- The floors, in the order you walk them ----
  const ICE = [[-34, -24], [20, -28], [44, -10], [35, 24], [35, 56], [60, 58], [64, 80], [60, 84], [22, 84], [22, 93], [8, 93], [8, 99], [-10, 97], [-30, 74], [-15, 66], [-15, 27], [-40, 24], [-44, 6]];   // notched where the brig and the cutter lie locked at its edge   // the frozen harbour
  const DECK = [[22, 90.6], [50, 90.6], [57.5, 96], [50, 101.4], [22, 101.4]];                                                            // the frigate's deck, bow east
  const QUAY = [[30, 110], [60, 108], [78, 114], [84, 128], [66, 140], [40, 138], [28, 126]];
  const RAVELIN = [[40, 154], [72, 152], [82, 166], [62, 192], [34, 186], [30, 166]];                                                     // the pointed outwork, its point south
  const MOAT = [[-36, 158], [18, 160], [18, 184], [-22, 194], [-40, 212], [-62, 212], [-60, 184]];                                          // the frozen moat, under the walls
  const RAMPART = [[-62, 228], [-46, 228], [-40, 250], [-22, 258], [-26, 266], [-56, 266], [-62, 250]];                                    // the wall walk, narrow, at an angle
  const BASTION = [[-34, 254], [-10, 248], [10, 258], [-2, 286], [-28, 280]];                                                                // the bastion's point
  const YARD = [[26, 250], [56, 246], [68, 262], [62, 282], [30, 284], [22, 268]];                                                         // the barracks yard
  const PARADE = [[24, 290], [50, 287], [64, 296], [66, 316], [52, 327], [30, 327], [18, 314], [18, 298]];                                 // the parade ground: his

  const rooms = [], ramps = [], land = [];
  const room = (id, outline, y, look, o = {}) => rooms.push({ id, outline, y, open: true, ...look, edges: outline.map(() => R_), railHeight, railGuard, height: 8, ...o });
  room('ice', ICE, 0, ice, { railHeight: KERB });
  room('deck', DECK, 3.5, deckWood, { unseen: true });
  room('quay', QUAY, 1.5, stone, { railHeight: KERB });
  room('ravelin', RAVELIN, 7, stone);
  // (pass 459) the moat a ditch between walls: its sides walls the fort's scarp draws (they keep the camera in it, as the yard's)
  room('moat', MOAT, 1, ice, { edges: MOAT.map(() => W_), wallsUnseen: true });
  room('rampart', RAMPART, 10, stone);
  room('bastion', BASTION, 10, stone);
  room('yard', YARD, 5, flag, { edges: YARD.map(() => W_), height: 7, wallsUnseen: true });   // (pass 459) the barracks draw its walls
  // the parade gate: a passage from the yard, walled each side
  rooms.push({ id: 'gate', rect: [36, 48, 280, 292], y: 5, open: true, ...flag, edges: { e: W_, w: W_, n: O_, s: O_ }, height: 7, wallsUnseen: true });   // the gatehouse's pylons
  room('parade', PARADE, 5, snow, { edges: PARADE.map(() => W_), height: 7, wallsUnseen: true });

  // ---- The ways between: gangplanks, the glacis, stairs ----
  // A ramp touches the floors it joins edge to edge (floors of other heights never overlap); a flat piece at each end, at
  // that floor's height, runs into the floor it joins (same height: they join), so no rail stands across the way.
  const ramp = (id, rect, axis, from, to, look, o = {}) => ramps.push({ id, rect, axis, from, to, height: 6, edges: axis === 'z' ? { e: R_, w: R_ } : { n: R_, s: R_ }, railHeight, railGuard, ...look, ...o });
  const flat = (id, rect, y, look, axis) => rooms.push({ id, rect, y, open: true, ...look, edges: axis === 'z' ? { e: R_, w: R_, n: O_, s: O_ } : { n: R_, s: R_, e: O_, w: O_ }, railHeight, railGuard, height: 6 });
  ramp('plank-up', [27, 31, 84, 90.6], 'z', 0, 3.5, deckWood);             // up her gangplank amidships, from the ice onto the deck (clear of her stern castle)
  ramp('plank-down', [44, 48, 101.4, 107.4], 'z', 3.5, 1.5, deckWood);     // off her side by the bow onto the quay
  flat('plank-down-foot', [44, 48, 107.4, 111], 1.5, deckWood, 'z');
  flat('glacis-foot', [52, 60, 136, 140], 1.5, snow, 'z');
  ramp('glacis', [52, 60, 140, 152.5], 'z', 1.5, 7, snow);                   // the glacis up to the ravelin
  flat('glacis-head', [52, 60, 152.5, 157], 7, snow, 'z');
  flat('moat-stair-head', [30, 34, 168, 176], 7, stone, 'x');
  ramp('moat-stair', [18, 30, 168, 176], 'x', 1, 7, stone, { stairs: true });   // down into the moat (walked west)
  flat('moat-stair-foot', [14, 18, 168, 176], 1, ice, 'x');
  flat('wall-stair-foot', [-58, -48, 208, 212], 1, ice, 'z');
  ramp('wall-stair', [-58, -48, 212, 228], 'z', 1, 10, stone, { stairs: true }); // up out of the moat onto the rampart
  flat('wall-stair-head', [-58, -48, 228, 232], 10, stone, 'z');
  flat('yard-stair-head', [4.5, 8.5, 262, 269], 10, stone, 'x');
  ramp('yard-stair', [8.5, 22, 262, 269], 'x', 10, 5, stone, { stairs: true });   // down from the bastion into the yard
  flat('yard-stair-foot', [22, 26, 262, 269], 5, flag, 'x');

  // ---- The ships locked in the ice (harbour.ships): their hulls stand in the ice; the frigate's deck is walked ----
  const SHIP = { mast: 22, mastAt: 0.1, hull: 0x2a3550, wale: 0xd8dce4, trim: 0xd8b04a, castle: 0x34405e, sail: 0xe8ecf0, stripe: 0x8a1818,
    flag: 0x1a2a78, window: 0xffd890, spar: 0x3a2a1c, rope: 0x3a2a1c };
  const ships = [
    { ...SHIP, id: 'frigate', room: 'deck', at: [40, 96], yaw: r3(PI / 2), len: 36, beam: 12, deck: 3.5 },
    { ...SHIP, id: 'brig', at: [-22, 46], yaw: 0, len: 30, beam: 10, deck: 3, mast: 18 },
    { ...SHIP, id: 'cutter', at: [42, 40], yaw: r3(PI), len: 24, beam: 8, deck: 2.6, mast: 15, hull: 0x5a2420 },
  ];
  // (the hulls lie in the notches of the ice's edge and under the deck: nothing walks into them)

  // ---- The land under the floors (the sea's shader sees 12 shores at most) ----
  land.push({ outline: grow(ICE, 1), top: -0.1, kind: 'rock' });            // the ice sheet's edge
  land.push({ outline: grow(MOAT, 1.5), top: 0.9, kind: 'rock' });          // the moat's ice
  land.push({ outline: grow(QUAY, 0.6), top: 1.4, kind: 'wall' });
  land.push({ outline: [[44, 134], [66, 134], [66, 156], [44, 156]], top: 1.4, kind: 'rock' });   // the glacis' foot
  land.push({ outline: grow(RAVELIN, 1), top: 6.9, kind: 'wall' });
  land.push({ outline: [[-64, 214], [-44, 214], [-44, 232], [-64, 232]], top: 0.9, kind: 'wall' });   // under the wall stair
  land.push({ outline: [[-66, 227.5], [-40, 227.5], [-30, 246], [-6, 244], [12, 256], [9, 262], [9, 269], [0, 290], [-24, 286], [-54, 268], [-66, 252]], top: 9.9, kind: 'wall' });   // the rampart and bastion (its stairs stand clear of it)
  land.push({ outline: [[20, 244], [60, 240], [72, 262], [72, 300], [70, 322], [54, 332], [28, 332], [12, 316], [12, 292], [16, 268]], top: 4.9, kind: 'wall' });   // the fort's heart

  // ---- (pass 459) The places' own build: the fort in stone and snow (tools/blender/fg_places.py, js/baked/frostgate-places.js) ----
  // The readers saw the yard and the parade ground as plain walled boxes, the moat and the wall walks as bare slabs. Each
  // place now wears its own: the barracks block round the yard and the parade ground (its bays laid along their walls,
  // a door bay on each), the parade gate's pylons and crest, the parapet with its embrasures along every wall walk, the
  // fort's scarp round the outworks and both sides of the moat, sentry turrets on the points, guns in the embrasures,
  // flags, stores under snow, and pressure ridges of pack ice round the harbour's floe. [model, x, y, z, yaw, scale?].
  // Nothing in a fight's floor but what collides (a gun, a heap of stores: their pillars below); tests/frostgate-places.cjs
  // holds the rest off the floors.
  const pieces = [], floorsAt = [...rooms, ...ramps].map(R => ({ R, lo: R.y ?? Math.min(R.from, R.to), hi: R.y ?? Math.max(R.from, R.to),
    bb: R.rect || [Math.min(...R.outline.map(p => p[0])), Math.max(...R.outline.map(p => p[0])), Math.min(...R.outline.map(p => p[1])), Math.max(...R.outline.map(p => p[1]))] }));
  const onAny = (x, z) => floorsAt.some(({ R, bb }) => x > bb[0] && x < bb[1] && z > bb[2] && z < bb[3] && (!R.outline || inPoly(R.outline, x, z)));
  const DEPTH = { 'fg-barracks': 7.7, 'fg-barracksdoor': 7.7, 'fg-parapet': 1.2, 'fg-scarp': 3.1 };   // how far each bay reaches behind its face (its ends within 0.4 m of the next floor may meet a pylon or a stair's wall)
  const onFloor = (x, z, y, not) => floorsAt.some(({ R, lo, hi, bb }) => R !== not && lo - 1 < y && y < hi + 1 && x > bb[0] && x < bb[1] && z > bb[2] && z < bb[3] && (!R.outline || inPoly(R.outline, x, z)));
  // bays of `model` along each side of a floor's outline, face on the side (`out` m past it, + outward), facing in (or out),
  // stretched to fill each run of side between its openings (where the next floor joins), skipping runs under `min` m
  const bays = (id, model, span, o = {}) => {
    const R = rooms.find(r => r.id === id), P = R.outline, n = P.length, y = o.y ?? R.y, min = o.min ?? span * 0.4, laid = [];
    let area = 0; for (let i = 0; i < n; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % n]; area += ax * bz - bx * az; }
    for (let i = 0; i < n; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      const [nx, nz] = area > 0 ? [-uz, ux] : [uz, -ux];   // into the floor
      const shut = t => !onFloor(ax + ux * t - nx * 0.6, az + uz * t - nz * 0.6, R.y, R);   // a wall here, not a join
      const runs = []; let a = null;
      for (let t = 0; t <= L + 1e-6; t += 0.5) { const ok = shut(Math.min(t, L)); if (ok && a === null) a = t; if ((!ok || t + 0.5 > L + 1e-6) && a !== null) { runs.push([a, ok ? L : t - 0.5]); a = null; } }
      for (const [t0, t1] of runs) {
        const len = t1 - t0; if (len < min) continue;
        const k = Math.max(1, Math.round(len / span)), sx = len / (k * span), face = o.outward ? Math.atan2(-nx, -nz) : Math.atan2(nx, nz), off = o.out ?? 0.03;
        for (let j = 0; j < k; j++) {
          const t = t0 + len * (j + 0.5) / k, x = ax + ux * t - nx * off, z = az + uz * t - nz * off;
          const m = o.door && i === o.door[0] && j === Math.min(k - 1, Math.floor(k / 2)) ? o.door[1] : model;
          // as deep as the ground behind it is free of every floor (two wings meeting behind a gate: each shallower), or left out
          const D = DEPTH[model], bx = S0(face), bz = C0(face), cx = bz, cz = -bx, hw = span * sx / 2 - 0.4;
          const free = d => [-hw, 0, hw].every(w => !onAny(x - bx * d + cx * w, z - bz * d + cz * w));
          let d = D; while (d > 0 && !free(d)) d -= 0.5;
          if (d < D * 0.35 || ![0.3, d / 2].every(free)) continue;
          laid.push([m, r3(x), r3(o.foot ?? y), r3(z), r3(face), [r3(sx), r3(o.sy ?? 1), r3(Math.min(1, d / D))]]);
        }
      }
    }
    pieces.push(...laid); return laid;
  };
  // the barracks round the yard and the parade ground (a door bay on the yard's long east side and on the parade's far side,
  // where the story's door to the next island stands)
  bays('yard', 'fg-barracks', 10, { door: [1, 'fg-barracksdoor'] });
  bays('parade', 'fg-barracks', 10, { door: [5, 'fg-barracksdoor'] });
  pieces.push(['fg-gatehouse', 42, 5, 286.4, 0]);
  // the wall walks' parapets, outside their rails; the fort's scarp under them, from the sea (or the moat's ice) up to the walk
  const SCARP_H = 9;
  for (const [id, foot] of [['ravelin', -1.5], ['rampart', -1.5], ['bastion', -1.5]]) {
    const R = rooms.find(r => r.id === id);
    bays(id, 'fg-parapet', 6, { foot: R.y - 0.05 });   // (5 cm sunk: its plate is not coplanar with the walk's floor)
    bays(id, 'fg-scarp', 10, { outward: true, out: 3.4, foot, sy: r3((R.y - foot) / SCARP_H), min: 3 });
  }
  bays('moat', 'fg-scarp', 10, { foot: 0.4, sy: 0.75, out: 0.03, min: 3 });                 // both sides of the ditch, walls to the camera too
  // sentry turrets on the points (the ravelin's south point, the bastion's point, the rampart's outer corner), past the rail
  for (const [x, z, y] of [[62, 193.6, 7], [-1.2, 288.4, 10], [-64, 228.6, 10], [84.2, 165.4, 7]]) pieces.push(['fg-sentry', x, y - 0.05, z, 0]);
  // guns run out through the embrasures of the outworks; flags; stores under snow in the yard and on the quay
  const solidPieces = { ravelin: [], bastion: [], yard: [], quay: [], parade: [] };
  const gunAt = (id, x0, z0) => {   // the parapet bay nearest (x0, z0) on that walk: a gun run out through its embrasure
    const R = rooms.find(r => r.id === id), B = pieces.filter(p => p[0] === 'fg-parapet' && Math.abs(p[2] - R.y) < 0.1).reduce((a, p) => Math.hypot(p[1] - x0, p[3] - z0) < Math.hypot(a[1] - x0, a[3] - z0) ? p : a);
    const [, x, y, z, yaw] = B, fx = S0(yaw), fz = C0(yaw);   // the parapet faces in: the gun stands in from it, facing out
    const gx = r3(x + fx * 1.25), gz = r3(z + fz * 1.25); pieces.push(['fg-cannon', gx, y, gz, r3(yaw + PI)]); solidPieces[id].push([gx, gz, 1.5, 1.2]); };
  gunAt('ravelin', 80, 162); gunAt('ravelin', 74, 178); gunAt('bastion', 1, 280); gunAt('bastion', -16, 284);
  for (const [id, x, z, yaw] of [['yard', 64, 266, -1.9], ['yard', 27, 254, 0.6], ['quay', 76, 118, 2.4], ['quay', 33, 115, -0.4], ['parade', 61, 300, -1.2]]) {
    pieces.push(['fg-stores', x, rooms.find(r => r.id === id).y, z, yaw]); solidPieces[id].push([x, z, 2.6, 1.8]);
  }
  for (const [id, x, z] of [['parade', 21, 301], ['parade', 63.5, 314], ['yard', 58, 250], ['bastion', -24, 280.5], ['ravelin', 38, 186]]) {
    pieces.push(['fg-flag', x, rooms.find(r => r.id === id).y, z, 0]); solidPieces[id].push([x, z, 1.9, 1.6]);
  }
  for (const [id, list] of Object.entries(solidPieces)) { const R = rooms.find(r => r.id === id); R.pillars = list.map(p => p.map(r3)); R.unseenPillars = true; }
  // pack ice heaved up round the floe's edge, out in the water, clear of the ships locked in it and your boat
  {
    const P = ICE, n = P.length;
    for (let i = 0; i < n; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % n], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let t = 6; t < L - 3; t += 13) {
        const x = r3(ax + ux * t + uz * 4.2), z = r3(az + uz * t - ux * 4.2);   // ICE runs clockwise: its outside is to the left
        if (onFloor(x, z, 0) || ships.some(S => Math.hypot(x - S.at[0], z - S.at[1]) < S.len / 2 + 4) || Math.hypot(x + 6, z + 26) < 9) continue;
        pieces.push(['fg-ice', x, -0.4, z, r3((i * 1.7 + t) % (2 * PI)), r3(0.8 + ((i * 7 + t) % 5) / 10)]);
      }
    }
  }
  const pieceColors = { stone: 0xc8ccd4, base: 0x6a6e7c, trim: 0xf4f4f0, glass: 0x1a2440, lit: 0xffd890, navy: 0x1a2a78, slate: 0x4a5468,
    snow: 0xf4f8fc, gold: 0xd8a83a, red: 0x9a1818, iron: 0x1a1a20, wood: 0x6a4a32, ice: 0xc8e4f4, ice2: 0x86b8d8, tarp: 0x8a8060 };

  // ---- Fight spots (FROSTGATE_FOES fills them) ----
  // at: the spot's centre; y its floor; r its clear radius; trigger the ground that wakes it; from: where the player comes
  // in (foes face it); way: the way on, lit once it is won; lantern: a checkpoint on its way out.
  const SPOTS = [
    { id: 'landing', at: [2, 10], y: 0, r: 14, from: [0, -14], trigger: box(2, 6, 22), way: { x: 4, z: 34, along: 'x', width: 16 } },
    { id: 'lanes', at: [10, 52], y: 0, r: 12, from: [4, 30], trigger: [-15, 36, 30, 72], way: { x: 12, z: 88, along: 'z', width: 6 } },
    { id: 'frigate', at: [38, 96], y: 3.5, r: 9, from: [29, 92], via: [[29, 80]], trigger: DECK, way: { x: 46, z: 104, along: 'x', width: 6 } },
    { id: 'quay', at: [56, 124], y: 1.5, r: 14, from: [49, 113], trigger: QUAY, way: { x: 56, z: 137, along: 'x', width: 10 } },
    { id: 'ravelin', at: [56, 170], y: 7, r: 16, from: [56, 156], trigger: RAVELIN, way: { x: 32, z: 172, along: 'z', width: 8 },
      lantern: { x: 36, z: 172, yaw: r3(-PI / 2) } },
    { id: 'moat', at: [-18, 180], y: 1, r: 14, from: [16, 172], trigger: MOAT, way: { x: -53, z: 210, along: 'x', width: 10 } },
    { id: 'rampart', at: [-52, 244], y: 10, r: 7, from: [-53, 230], trigger: RAMPART, way: { x: -30, z: 259, along: 'x', width: 10 } },
    { id: 'bastion', at: [-12, 266], y: 10, r: 13, from: [-28, 262], trigger: BASTION, way: { x: 6, z: 265.5, along: 'z', width: 8 } },
    { id: 'yard', at: [44, 264], y: 5, r: 15, from: [28, 267], trigger: YARD, way: { x: 42, z: 284, along: 'x', width: 12 },
      lantern: { x: 42, z: 282, yaw: 0 } },
  ];

  // How a fight's ranks keep time (js/drill.js): s a beat, beats to the count, m a rank steps a beat, m between marines
  // in it, m from the player it stops marching and holds for the count, rad it wheels a beat, m its drummer keeps behind,
  // how far its ends stand ahead (a crescent round him); the rest each fight's own (FROSTGATE_FOES `drill`).
  const DRILL = { beat: 0.7, count: 4, step: 1.6, gap: 2.8, hold: 4.5, wheel: 0.35, back: 3.5, curl: 0.4 };
  const KIND = { marine: 'fgMarine', drummer: 'fgDrummer', skater: 'fgSkater', major: 'fgDrumMajor' };
  const fill = typeof FROSTGATE_FOES !== 'undefined' ? FROSTGATE_FOES : {};
  const zoneOf = S => {
    const F = fill[S.id] || { foes: [{ kind: 'marine', at: [0, 4] }] }, toward = face(S.at[0], S.at[1], S.from);
    // `at`: [side, ahead] m in the spot's own frame, ahead away from the way in
    const fx = -S0(toward), fz = -C0(toward), sx = -fz, sz = fx;
    const enemies = F.foes.map(f => {
      const [s, a] = f.at || [0, 0], x = r3(S.at[0] + sx * s + fx * a), z = r3(S.at[1] + sz * s + fz * a);
      return { enemy: KIND[f.kind], spawn: { x, z, y: S.y, yaw: r3(face(x, z, S.from)) }, ...(f.rank ? { rank: f.rank } : {}) };
    });
    const ranked = F.foes.some(f => f.rank);
    return { id: `fg-${S.id}`, might: F.might || { damage: 1.0, health: 1.3 }, view: { distance: S.r >= 14 ? 1.2 : 1 }, trigger: S.trigger, way: S.way,
      ...(ranked ? { drill: { ...DRILL, ...(F.drill || {}) } } : {}), ...(S.lantern ? { lantern: S.lantern } : {}), floor: S.y,
      why: (F.why || `a stand-in at the ${S.id}`).slice(0, 90), enemies };
  };
  const BLADE = [43, 5, 314];
  const bladeZone = { id: 'fg-blade', might: { damage: 0.85, health: 1.9, pace: 1.2, rest: 1.6 }, view: { distance: 1.2 }, trigger: PARADE, floor: 5,
    way: { x: 42, z: 325, along: 'x', width: 6 }, why: 'the King\'s Blade on the frozen parade ground, waiting for an equal',
    enemies: [{ enemy: 'kingsBlade', spawn: { x: BLADE[0], y: BLADE[1], z: BLADE[2], yaw: r3(face(BLADE[0], BLADE[2], [42, 290])) } }] };

  // A low winter sun from the south-west over snow and blue ice: clear, cold, bright, never blown out.
  const atmosphere = { background: 0xa9c0d8, fog: 0xb0c4d8, fogDensity: 0.0032,   // (darkening, 2026-12-09) the ice daylight drawn to moonlight
    moon: { color: 0xfff0dc, intensity: 3.0, position: [-60, 30, -40] }, ambient: { color: 0xa0b2c8, intensity: 1.35 },
    hemi: { sky: 0xbcd0e4, ground: 0x5a6070, intensity: 0.8 }, exposure: 0.6, rim: 0xffe8c8,
    front: { color: 0xc8d8ec, intensity: 0.8 },
    grade: { shadowTint: [0.9, 0.96, 1.1], highlightTint: [1.04, 1.02, 0.96], saturation: 1.08 },
    sky: { zenith: 0x6a9ad0, sun: 0xfff0c8, sunDir: [-0.6, 0.25, -0.5] }, embers: 0, dust: 0.03,
    surface: { moss: 0, grime: 0.2 }, banners: [0x1a2a78, 0x8a1818] };

  const WALK = [[0, -16, 0], [2, 10, 0], [6, 34, 0], [10, 52, 0], [10, 76, 0], [29, 80, 0], [29, 88, 1.8], [38, 96, 3.5], [46, 99, 3.5], [46, 110, 1.5],
      [56, 124, 1.5], [56, 137, 1.5], [56, 156, 7], [56, 170, 7], [36, 172, 7], [16, 172, 1], [-18, 180, 1], [-40, 200, 1], [-53, 209, 1], [-53, 230, 10],
      [-52, 244, 10], [-40, 256, 10], [-12, 266, 10], [6, 265.5, 10], [24, 265.5, 5], [44, 264, 5], [42, 284, 5], [42, 300, 5]];
  // ridges heaved up on the ice itself, near its edges and along the moat's walls, away from the fights and the way:
  // something near the player on the open ice (each collides: an unseen pillar)
  const walkD = (x, z) => Math.min(...WALK.slice(1).map((q, i) => { const p = WALK[i], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - p[0] - dx * t, z - p[1] - dz * t); }));
  for (const [id, P, inset, every] of [['ice', ICE, 4, 15], ['moat', MOAT, 3.2, 12]]) {
    const R = rooms.find(r => r.id === id), list = R.pillars || [];
    let area = 0; for (let i = 0; i < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length]; area += ax * bz - bx * az; }
    for (let i = 0; i < P.length; i++) {
      const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, [nx, nz] = area > 0 ? [-uz, ux] : [uz, -ux];
      for (let t = every / 2; t < L - 4; t += every) {
        const x = r3(ax + ux * t + nx * inset), z = r3(az + uz * t + nz * inset);
        if (!inPoly(P, x, z) || SPOTS.some(S => Math.hypot(x - S.at[0], z - S.at[1]) < S.r + 3) || walkD(x, z) < 7 || Math.hypot(x, z + 16) < 8) continue;
        if (list.some(q => Math.hypot(q[0] - x, q[1] - z) < 6)) continue;
        pieces.push(['fg-ice', x, R.y - 0.2, z, r3((x * 0.37 + z * 0.11) % (2 * PI)), 0.7]); list.push([x, z, 3, 1.6]);
      }
    }
    R.pillars = list; R.unseenPillars = true;
  }
  const start = { x: 0, z: -16 };
  const spotList = SPOTS.map(S => {   // the scene stand points, for tools
    const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]) || 1, ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
    return { id: S.id, at: S.at, y: S.y, r: S.r, from: S.from.map(r3), ...(S.via ? { via: S.via } : {}), shot: [r3(S.at[0] + ux * 9), S.y + 4, r3(S.at[1] + uz * 9)] };
  }).concat([{ id: 'blade', at: [BLADE[0], BLADE[2]], y: 5, r: 14, from: [42, 292], shot: [42, 9, 294] }]);
  return {
    id: 'frostgate', layout: 'rooms', alert: true, cull: true, wakeZones: true,
    turns: { at: 1, fighters: 3 },
    name: 'Frostgate',
    description: 'The navy\'s winter fortress on the ice. Its marines fight in step: find the drummer.',
    help: 'Checkpoints: the lanterns on the ravelin and at the parade gate.',
    wallHeight: 7, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, rooms, ramps, blocks: [], houses: [], props: [],
    // The way across, as a player walks it (tools/level-way.cjs): round the brig, up the gangplank, off the bow, up the
    // glacis, down the moat stair, up the wall stair, along the rampart, down the yard stair, through the gate.
    walk: WALK,
    harbour: {
      sea: { y: -1.2, shallow: 0x8ab4c8, mid: 0x5a8aa8, deep: 0x2e5a80, foam: 0xf2f6fa, mark: 0xe8f0f6, marks: 0.5, centre: [10, 160], size: 1200, fade: [200, 600] },
      far: 900, land, ships, pieces, pieceColors,
      boats: [[-6, -26, 0.2]],   // your boat, drawn up at the ice's edge
      fires: [[-420, -60, 18, 8]],
      islands: [[-260, 120, 60, 40, 30, 0.6], [240, 60, 50, 46, 26, 0.6], [200, 420, 70, 60, 34, 0.6], [-200, 420, 50, 40, 30, 0.6]],
      clouds: [[-120, 90, 200, 160, 0], [180, 96, 260, 170, 1], [-40, 84, 460, 150, 2], [260, 90, -40, 140, 3]],
      colors: { wall: 0x8a8c96, weed: 0x6a7a88, coping: 0xb4b8c2, rock: 0xd4e4ee, rock2: 0xbcd0de, rock3: 0xe6f0f6, grass: 0xdce6ee,
        plank: 0x6a5440, plank2: 0x5e4a38, plank3: 0x76604a, dark: 0x2e2218, pile: 0x4a3424, beam: 0x5a3e26, bollard: 0x3a3430, post: 0x5a3e26, rope: 0xc8a870,
        port: 0x1a2030, boat: 0x6a4a30, boatSeat: 0x9a7048, wheel: 0x7a5030, island: 0xd8e4ec, islandTop: 0xf0f4f8,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    start: { ...start, yaw: r3(face(start.x, start.z, [2, 10])) },
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), bladeZone],
    dispersed: [],
    story: {
      boss: 'kingsBlade', lantern: 'post',
      par: { time: 1300, damage: 450 },
      twoCheckpoints: true,
      tries: [4, 7],   // tier 3: a step past tier 2's 3-6 (PLAN S5: boss tries rise island by island)
      doors: [{ id: 'fg-door', x: 42, z: 326.6, yaw: r3(PI), to: 'guststrait', trigger: [40.4, 43.6, 325, 327] }],   // (pass 432) on to Gust Strait, its tier 3 neighbour, which sails on to the Wreck Throne (pass 436's note)
      cutscenes: [
        // The opening: from your shoulder over the ice to the ships locked in it. (pass 455: one shot, STORY.md "How it is told")
        { id: 'fg-opening', at: 'start', then: { goal: [4, 1.2, 34] }, shots: [
          { time: 2.8, from: [-4, 3.5, -22], to: [-3, 4, -19], look: [10, 3, 50], lookTo: [30, 5, 100], line: 'Frostgate. The navy keeps what it takes.' },
        ] },
        // His entrance: through the parade gate, him alone on the square, sword lowered, waiting.
        { id: 'fg-blade', trigger: [36, 48, 286, 292], then: { goal: [BLADE[0], 7, BLADE[2]] }, shots: [
          { time: 2.4, from: [42, 8, 290], to: [42.4, 8.2, 292], look: [BLADE[0], 6.5, BLADE[2]], lookTo: [BLADE[0], 7, BLADE[2]] },
        ] },
      ],
    },
    spots: spotList,
  };
})();
STORY_LEVELS.push(FROSTGATE);
// (pass 509, R5) Kings Blade's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in js/data/rush.js): the
// sea wharf's deck and rails on ARENA's own bounds, under Frostgate's pale ice sky, with the icy bastion's walls, its
// battlemented quay, ice towers and icicles about it. No `story`. Every box and prop sits outside the ring (|x| > 18 or
// |z| > 13, and clear of the walls). `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const FROSTGATE_BACKDROP = (() => {
  const C = FROSTGATE.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [];
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  const icicle = (x, z, top, c) => B.push([x, SEA_Y, z, 0.6, top - SEA_Y, 0.6, c]);
  block(0, 15.6, 48, 2.8, C.coping); block(0, -15.6, 48, 2.8, C.coping);             // the ice quay either side of the deck
  block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  for (let x = -20; x <= 20; x += 4) { B.push([x, TOP, -15.6, 1.6, 1.6, 1.6, C.coping]); B.push([x, TOP, 15.6, 1.6, 1.6, 1.6, C.coping]); }   // battlements along both walls
  block(-27, -8, 6, 8, C.rock, 9); block(-27, -8, 4.4, 6, C.islandTop, 3, 7.4);           // the bastion's ice tower and its keep, on the tower's top
  block(-27, 8, 5, 5, C.rock2, 5); B.push([-27, 3.4, 8, 3.2, 1.0, 3.2, C.islandTop]);     // a smaller tower, its cap of snow on its top
  block(27, 0, 6, 9, C.rock3, 1.6);                                                        // the frozen court's raised floor (its top at y 0)
  B.push([27, 0, 0, 3.0, 1.2, 3.0, C.islandTop]);                                         // a snowdrift heaped on it
  for (const [x, z, top] of [[-22.5, -3, 8], [-31, -12, 11], [-22, 14, 7], [30, -11, 6], [31, 11, 9]]) icicle(x, z, top, C.rock3);   // icicles on the ice
  B.push([-19.4, TOP + 1.6, -15.6, 0.5, 0.5, 0.5, C.fireGlow, true]); B.push([19.4, TOP + 1.6, 15.6, 0.5, 0.5, 0.5, C.fireGlow, true]);   // brazier lamps on the battlements
  P.push({ kind: 'barrels', x: 20.5, z: -11, yaw: 0 }, { kind: 'nets', x: -20.5, z: 11, yaw: Math.PI / 2 },
    { kind: 'boulders', x: 20.5, z: 10, yaw: 0.4 }, { kind: 'cart', x: -20.5, z: -10, yaw: -Math.PI / 2 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const FROSTGATE_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'frostgate-boss-arena', name: 'Frostgate, the ice bastion',
    description: 'Kings Blade\'s island: the sea wharf\'s deck and rails under the ice, with the bastion\'s walls and towers about it.',
    help: 'The sea wharf\'s deck and rails, with Frostgate\'s battlemented ice quay, ice towers and icicles about it, under a pale sky.',
    atmosphere: FROSTGATE.atmosphere, bonfires: [], dispersed: [], backdrop: FROSTGATE_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(FROSTGATE_BOSS_ARENA);
}

late.register({ get FROSTGATE() { return FROSTGATE; }, get FROSTGATE_BACKDROP() { return FROSTGATE_BACKDROP; } });
export { FROSTGATE, FROSTGATE_BACKDROP };
