// Moved from js/levels/mosshorn.js by tools/migrate/to-modules.mjs.
import { turnedCorners } from '../helpers.js';
import { ARENA } from './arena.js';
import { STORY_LEVELS } from './story-greybox.js';
import { MOSSHORN_FOES } from './mosshorn-foes.js';
import { late } from '../late.js';
// ============================================================================
// Mosshorn, the sinkhole that learns you: island 2, the Antlered Hunger's (PLAN S5; docs/islands/mosshorn/sheet.md)
// ============================================================================
// (pass 369) The block-out, recipe step 2 (docs/story/island-recipe.md): the whole level walkable from the rim to the
// boss in plain geometry in the island's palette, its fights placed, before any model or dressing. A new file, built
// from nothing of Corvel's: Corvel crosses a town at sunset; Mosshorn goes DOWN, at night, round the walls of a hole.
// The hole is centred on (0, 0), x east, z north. Angles below (`th`) are compass bearings from the centre, degrees
// clockwise from north; `r` metres from the centre. The walk, one road, every place lower than the one before:
//   The rim landing (y 48)   on the hole's north-west lip; the temple roof far below in the middle of its floor.
//   Hat Hill (y 44)          a knoll of old hats and caps, north.
//   Cap bridges (y 38, 34)   east, two shelves of giant caps along the wall.
//   The Hanging Wreck (y 30) a ship's deck lodged in a dead tree, out over the hole (the miniboss); then the wreck
//                            drops (a later pass's set piece; here a root slide stands in) to
//   The crash site (y 12)    south: checkpoint 1.
//   The Root Stair (12 to 6) a fight on the stair itself; the root hollow (y 6), the glow grotto (y 3), west.
//   The fen floor (y 0)      wraps the temple's north side, west to east, the pools to the south of it open water.
//   The temple steps         its east door: checkpoint 2. The flooded nave (y 1.2), 52 x 26 m: the Antlered Hunger.
// The island's one big idea is a chase (docs/islands/critique-367.md): the Hunger hunts you down the hole between the
// fights and learns how you escape. Its legs, the hiding places and the scene stands are MOSSHORN_PLAN below: data the
// level tools and the chase's own pass read; the engine reads none of it yet.
// Who fights where: MOSSHORN_FOES (js/levels/mosshorn-foes.js), keyed by spot id, stand-ins until foe behaviour is data.
// Loaded after js/levels/corvel.js and js/levels/mosshorn-foes.js (it adds itself to STORY_LEVELS), before
// js/data/levels.js. Corvel's chart sends Mosshorn's course here (pass 400: for every player).
const MOSSHORN_PLAN = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, D = Math.PI / 180;
  const P = (th, r) => [r3(r * Math.sin(th * D)), r3(r * Math.cos(th * D))];   // a point at bearing th, r m out
  const WALL = 76;   // the hole's wall, all the way down; the rim beyond it
  // The inner edge of a shelf: roots and cap rims, never a clean arc (pass 310b, "a more organic world").
  const inner = (th, base) => r3(base + 1.2 * Math.sin(th * 0.21) + 0.8 * Math.sin(th * 0.53 + 1.3));
  // A stair down the wall, tangent to it at bearing th, r m out: `len` along the way, `width` across, from y0 to y1
  // (the way runs clockwise, toward higher bearings). Its rect laid along +x, turned to the tangent (-th): its local -z
  // side faces the hole, its low-x end is where you step on.
  const stair = (id, th, r, len, width, y0, y1) => {
    const [cx, cz] = P(th, r);
    return { id, rect: [r3(cx - len / 2), r3(cx + len / 2), r3(cz - width / 2), r3(cz + width / 2)], turn: r3(-th * D), axis: 'x', from: y0, to: y1, stairs: true };
  };
  // ---- the stairs down the wall, in the order you walk them ----
  const STAIRS = [
    stair('rim-stair', -21, 64, 13, 14, 48, 44), stair('hat-stair', 21.5, 64, 15, 14, 44, 38),
    stair('caps-stair', 65, 64, 13, 14, 38, 34), stair('wreck-stair', 105.5, 64, 12, 14, 34, 30),
    // the root slide: a stand-in for the wreck's drop (sheet: "the branch snaps and the wreck drops 20 m with you on it")
    stair('root-slide', 150, 64, 38, 14, 30, 12),
    stair('root-stair', 200, 64, 14, 16, 12, 6),   // fight 6 is on it: 16 m wide
    stair('grotto-stair', 236, 64, 10, 14, 6, 3),
    // off the grotto's inner edge due west, down onto the fen (x -55 to -47)
    { id: 'fen-way', rect: [-55, -47, -6, 6], axis: 'x', from: 3, to: 0, stairs: true },
  ];
  const ST = Object.fromEntries(STAIRS.map(s => [s.id, s]));
  // A stair's end, inner corner then outer, run out along its own line to the shelf's inner edge and to the wall:
  // a shelf ends exactly where its stair begins, so the two meet edge to edge (a join at a floor more than a step
  // apart must not overlap: js/validate.js).
  const bearing = (p, near) => { let b = Math.atan2(p[0], p[1]) / D; while (b < near - 180) b += 360; while (b > near + 180) b -= 360; return b; };
  const toRadius = (p, q, R, out) => {   // the point on line p->q at R m from the centre: past q (out), or back before p
    const d = [q[0] - p[0], q[1] - p[1]], A = d[0] * d[0] + d[1] * d[1], B = 2 * (p[0] * d[0] + p[1] * d[1]), C = p[0] * p[0] + p[1] * p[1] - R * R;
    const sq = Math.sqrt(Math.max(0, B * B - 4 * A * C)), roots = [(-B - sq) / (2 * A), (-B + sq) / (2 * A)];
    const t = out ? Math.min(...roots.filter(v => v >= 1 - 1e-9)) : Math.max(...roots.filter(v => v <= 1e-9));
    return [r3(p[0] + d[0] * t), r3(p[1] + d[1] * t)];
  };
  // A sector (for triggers and the land under a shelf): bearings a..b, radii r0..r1, counter-clockwise.
  const sector = (a, b, r0, r1, step = 4) => {
    const n = Math.max(2, Math.round((b - a) / step)), pts = [];
    for (let i = 0; i <= n; i++) pts.push(P(a + (b - a) * i / n, r0));
    for (let i = n; i >= 0; i--) pts.push(P(a + (b - a) * i / n, r1));
    return pts;
  };
  const endOf = (st, high) => { const c = turnedCorners(st.rect, st.turn); return high ? [c[1], c[2]] : [c[0], c[3]]; };   // [inner, outer]
  // A shelf along the wall from the stair coming down onto it (`inStair`'s high-x end) to the stair
  // going on (`outStair`'s low-x end): its inner edge at `base` m (bulging `bulge` m in toward the hole round bearing
  // `at`, a fight's room; never a clean arc, pass 310b), its outer side the wall (`out` m). With no stair at an end,
  // a straight cut at bearing `a` or `b`. Counter-clockwise in x-z (bearings run clockwise): the inner edge, the end,
  // the wall back, the other end. `notch`: [bearing from, to, points] spliced into the inner edge (a way off it).
  const shelf = ({ a, b, base, bulge = 0, at, out = WALL, inStair, outStair, notch }) => {
    const mid = at;
    const ends = (st, high, cut) => {
      if (!st) return [P(cut, inner(cut, base)), P(cut, out)];
      const [ci, co] = endOf(st, high);
      return [toRadius(ci, co, inner(bearing(ci, mid), base), false), toRadius(ci, co, out, true)];
    };
    const [Ia, Oa] = ends(inStair, true, a), [Ib, Ob] = ends(outStair, false, b);
    const ba = bearing(Ia, mid), bb = bearing(Ib, mid), wa = bearing(Oa, mid), wb = bearing(Ob, mid);
    const edge = (from, to, rAt, cut) => { const pts = [], n = Math.max(2, Math.round((to - from) / 3));
      for (let i = 1; i < n; i++) { const th = from + (to - from) * i / n; if (cut && th > cut[0] && th < cut[1]) continue; pts.push(P(th, rAt(th))); }
      return pts; };
    const half = (bb - ba) / 2, rIn = th => { const k = Math.max(0, 1 - Math.abs(th - at) / half); return inner(th, base) - bulge * k * k * (3 - 2 * k); };
    let inside = [Ia, ...edge(ba, bb, rIn, notch), Ib];
    if (notch) { const i = inside.findIndex(p => bearing(p, mid) > notch[0]); inside.splice(i, 0, ...notch[2]); }
    const wall = [Ob, ...edge(wa, wb, () => out).reverse(), Oa];
    return { outline: [...inside, ...wall], sides: inside.length - 1, a: ba, b: bb };
  };
  // ---- the shelves, in the order you walk them ----
  const SHELVES = [
    { id: 'rim', y: 48, a: -62, base: 53, bulge: 3, at: -42, out: 92, outStair: ST['rim-stair'] },
    { id: 'hat-hill', y: 44, base: 53, bulge: 6, at: 0, inStair: ST['rim-stair'], outStair: ST['hat-stair'] },
    { id: 'caps-a', y: 38, base: 53, bulge: 5, at: 44, inStair: ST['hat-stair'], outStair: ST['caps-stair'] },
    { id: 'caps-b', y: 34, base: 53, bulge: 5, at: 86, inStair: ST['caps-stair'], outStair: ST['wreck-stair'] },
    { id: 'wreck-root', y: 30, base: 54, at: 122, inStair: ST['wreck-stair'], outStair: ST['root-slide'] },
    { id: 'crash', y: 12, base: 53, bulge: 4, at: 180, inStair: ST['root-slide'], outStair: ST['root-stair'] },
    { id: 'hollow', y: 6, base: 53, bulge: 4, at: 219, inStair: ST['root-stair'], outStair: ST['grotto-stair'] },
    { id: 'grotto', y: 3, base: 55, bulge: 2, at: 254, b: 284, inStair: ST['grotto-stair'], notch: [262, 278, [[-55, -6], [-55, 6]]] },
  ].map(o => ({ ...o, ...shelf(o) }));
  const S = Object.fromEntries(SHELVES.map(s => [s.id, s]));
  // ---- the hole's floor: the fen round the temple's north side (y 0), the temple on its plinth (y 1.2) ----
  // (0.6 m off the temple's walls, which stand outside its floor; round the temple steps' stair at x 26 to 32; its edge stays inside 44 m under the north and east shelves, whose fight bulges reach 46 m: no floor over another)
  const FEN = [[-47, -12], [-26.6, -12], [-26.6, 13.6], [26.6, 13.6], [26.6, 6], [32, 6], [32, -6], [26.6, -6], [26.6, -12], [44, -14], [44, -4], [42, 10], [34, 26], [22, 36],
    [7, 42], [-12, 41], [-26, 34], [-34, 26], [-47, 13]];
  const NAVE = [[-26, -13], [26, -13], [26, 13], [-26, 13]];   // 52 x 26 m, long and narrow: the Hunger's 10 m lunge and its wade
  const WRECK = (() => {   // the wreck's deck: 14 m across, out from the root shelf over the hole, 36 to 58 m from the centre
    const th = 122, [cx, cz] = P(th, 47), len = 22, w = 14;
    return { rect: [r3(cx - len / 2), r3(cx + len / 2), r3(cz - w / 2), r3(cz + w / 2)], turn: r3(Math.atan2(-Math.cos(th * D), -Math.sin(th * D))) };
  })();
  // ---- the fights: spot id, where, floor, the place it wakes in, where you come in from, the way on ----
  // (`from`: the point the foes face; `way`: lit once won; `lantern`: the checkpoint, pass 409: where a death brings you back once it is lit, its post on the way)
  const fenTrigger = (a, b) => sector(a, b, 14, 44.5);
  const spot = (id, at, y, trigger, from, way, o = {}) => ({ id, at, y, trigger, from, way, ...o });
  const stairY = st => (x, z) => {   // a turned stair's floor at (x, z), read in its own frame (as js/terrain.js)
    const cx = (st.rect[0] + st.rect[1]) / 2, cz = (st.rect[2] + st.rect[3]) / 2, c = Math.cos(st.turn), s = Math.sin(st.turn);
    const lx = cx + (x - cx) * c + (z - cz) * s, t = Math.min(1, Math.max(0, (lx - st.rect[0]) / (st.rect[1] - st.rect[0])));
    return r3(st.from + (st.to - st.from) * t);
  };
  const wayAt = (th, r, width) => { const [x, z] = P(th, r); return { x, z, along: r3(Math.PI / 2 - th * D), width }; };   // across the road: in line with the radius
  const SPOTS = [
    spot('rim', P(-40, 62), 48, S.rim.outline, P(-55, 74), wayAt(-24, 64, 14)),
    spot('hat-hill', P(0, 61), 44, S['hat-hill'].outline, P(-14, 64), wayAt(19, 64, 14)),
    spot('caps-a', P(44, 61), 38, S['caps-a'].outline, P(30, 64), wayAt(63, 64, 14)),
    spot('caps-b', P(86, 61), 34, S['caps-b'].outline, P(72, 64), wayAt(104, 64, 14)),
    // the miniboss, on the wreck's deck; won, you wake at the crash site 18 m below (checkpoint 1)
    // (pass 456, Aleix: "Miniboss is easily skippable and easy to pass by") he stands across the road where it meets the
    // wreck, the road and the deck his arena, and the way on is the wreck's own timbers heaped across the road, which
    // topple only when he falls
    spot('wreck', P(124, 61), 30, sector(108, 137, 34, 73), P(106, 64), wayAt(140, 64, 14),
      { lantern: { x: P(170, 64)[0], z: P(170, 64)[1], yaw: 0 }, gate: { ...wayAt(138, 65.5, 16), style: 'barricade' } }),
    spot('root-stair', P(201, 64), 9, turnedCorners(STAIRS[5].rect, STAIRS[5].turn), P(190, 64), wayAt(206, 64, 16), { yAt: stairY(STAIRS[5]) }),
    spot('hollow', P(219, 60), 6, S.hollow.outline, P(208, 64), wayAt(235, 64, 14)),
    spot('grotto', P(254, 61), 3, S.grotto.outline, P(242, 64), { x: -51, z: 0, along: 'z', width: 12 }),
    spot('fen', P(-78, 35), 0, fenTrigger(-100, -50), [-44, 0], wayAt(-40, 36, 18)),
    spot('fen-centre', P(-8, 34), 0, fenTrigger(-50, 22), P(-44, 34), wayAt(30, 36, 18)),
    spot('fen-pools', P(48, 36), 0, fenTrigger(22, 68), P(24, 38), wayAt(80, 38, 16)),
    // the temple steps: won, a death brings you back to the door (checkpoint 2)
    spot('temple-steps', [40, -2], 0, [27, 48, -13.5, 9], P(72, 38), { x: 26, z: 0, along: 'z', width: 12 },
      { lantern: { x: 35, z: 0, yaw: r3(-Math.PI / 2) } }),
  ];
  // The checkpoint at the crash site faces the way on, clockwise along the wall: a facing is atan2(dx, dz), and the way's
  // direction at bearing th is (cos th, -sin th).
  SPOTS[4].lantern.yaw = r3(Math.atan2(Math.cos(170 * D), -Math.sin(170 * D)));
  // ---- the chase (the island's big idea; js/story-chase.js runs it, pass 389) ----
  // Each leg: the fight it follows (`after`, a zone id), its way (`path`: where the Hunger shows, then where it walks
  // before it hunts you), how many times it charges, where you can hide from it (`hide`: a nook against the wall,
  // under roots and caps, ringed by glow-caps; boulders stand in for the roots), where it goes when it is done (`leave`),
  // and what the player sees. A nook is `r` m round its `at`; its boulder stands against the wall just behind it.
  const at3 = (th, r, y) => { const [x, z] = P(th, r); return [x, y, z]; };
  const nook = (th, y, r = 70.5, rock = 3.4) => ({ at: at3(th, r, y), r: 3.2, rock: P(th, r + rock) });   // its boulder `rock` m further out (in, if below 0)
  // (pass 396) `hunt`: the leg's pace hunting you, so a careless runner (slow to react, stopping to look back, never
  // dashing) is caught about 1 in 3 on each leg and an attentive one never (tools/mosshorn-chase-legs.cjs careless):
  // up the caps' stair it runs harder, down the slide softer, and (pass 400) in the fen's open flat softest: at the
  // default 5.4 it caught 8 of 10 careless runners there.
  const CHASE = [
    { id: 'glimpse', after: 'start', trigger: sector(-62, -26, 50, 66), path: [at3(172, 60, 12), at3(182, 60, 12), at3(190, 60, 12)], charges: 0, hide: [],
      what: 'From the rim: the Hunger crosses the crash site far below. Nothing to do but see it.' },
    { id: 'caps-charge', after: 'mh-caps-a', path: [at3(96, 64, 34), at3(78, 64, 34), at3(66, 64, 36)], charges: 2, hunt: 6.3,
      hide: [nook(32, 38), nook(56, 38), nook(80, 34)],
      what: 'It drops onto the far cap shelf and charges back up at you: run back up the stair, or get into a nook under the roots.' },
    // (pass 394) it waits until you are off the deck and at the slide's head (past the first nook), and comes behind you:
    // it showed between the deck and the way on, a dead end only a dash got out of (scripted tries: no dash, caught 6 of
    // 6). The trigger runs on to the crash site, where a death after the wreck brings you back (checkpoint 1).
    { id: 'slide-run', after: 'mh-wreck', trigger: sector(133, 200, 40, 76), path: [at3(110, 64, 30), at3(117, 64, 30)], charges: 2, hunt: 5.1,
      hide: [nook(130, 30), nook(178, 12), nook(186, 12)],
      what: 'The wreck won, it comes down the dead tree behind you: run the slide to the crash site, or hide on the way.' },
    { id: 'fen-stalk', after: 'mh-fen', path: [at3(-40, 40, 0), at3(-20, 38, 0)], charges: 1, hunt: 4.6, leave: [24, 1.2, 0],   // in at the temple door, where it fades (inside, the boss stands)
      hide: [nook(-62, 0, 40), nook(-28, 0, 41, -3.4)],   // the fen's edge, under the north shelves
      what: 'In the fen it comes once more, then wades round into the temple. You follow it in: the boss fight ends the chase.' },
  ];
  // ---- the scene stands: where a shot's camera stands and what it looks at (the scene passes glide between them) ----
  const SHOTS = [
    { id: 'opening', from: at3(-50, 60, 58), look: [0, 0, 0], what: 'over your shoulder at the rim: down the hole to the temple roof' },
    { id: 'glimpse', from: at3(-42, 60, 50), look: at3(184, 60, 13), what: 'down across the hole to the crash site, the Hunger crossing it' },
    { id: 'wreck', from: at3(110, 66, 33), look: at3(122, 46, 31), what: 'the wreck in its dead tree, the Yearling on the deck' },
    { id: 'drop', from: at3(150, 40, 26), look: at3(170, 64, 12), what: 'the branch snaps: down with the wreck to the crash site' },
    { id: 'drag', from: at3(212, 66, 9), look: at3(224, 58, 6), what: 'the Hunger drags a crewman off the path in the hollow' },
    { id: 'lights-out', from: at3(-70, 44, 3), look: at3(-8, 34, 1), what: 'the fen: the caps going dark one by one toward the temple' },
    { id: 'temple-door', from: [44, 4, 8], look: [26, 3, 0], what: 'the temple door, the antlers seen inside' },
    { id: 'antlers', from: [-5.2, 4.6, 3.6], look: [-14, 5.1, 0], what: 'up its antlers: one cap lit per habit the level fed it' },
  ];
  // ---- the way down, as a player walks it (the level's `walk`, read by tools/level-way.cjs and tools/mosshorn-walk.cjs) ----
  // round the wall 64 m out every 6 degrees (shelves and stairs), out onto the wreck's deck and back, then the fen and
  // the temple: [x, z, floor y] (the floor y only marks which floor: the tools find it at or under y + 1). (pass 400) The
  // fen's west fight to its centre goes round the plinth's north-west corner (bearing -50): a straight line grazed it.
  // (the top of the stretch a point is on: a stair's upper floor, so the floor found under it is the right one)
  const ys = th => th < -14 ? 48 : th < 30 ? 44 : th < 71 ? 38 : th < 111 ? 34 : th < 168 ? 30 : th < 207 ? 12 : th < 241 ? 6 : 3;
  const WALK = [];
  for (let th = -52; th <= 116; th += 6) WALK.push([...P(th, 64), ys(th)]);
  WALK.push([...P(122, 62), 30], [...P(122, 50), 30], [...P(122, 62), 30], [...P(128, 64), 30]);
  for (let th = 134; th <= 262; th += 6) WALK.push([...P(th, 64), ys(th)]);
  WALK.push([-58, -1, 3], [-51, 0, 3], [-44, 0, 0], [...SPOTS[8].at, 0], [...P(-50, 36), 0], [...SPOTS[9].at, 0], [...SPOTS[10].at, 0], [40, 4, 0], [34, 0, 0], [28, 0, 1.2], [16, 0, 1.2], [-4, 0, 1.2]);
  return { r3, P, sector, WALL, SHELVES, S, STAIRS, FEN, NAVE, WRECK, SPOTS, CHASE, SHOTS, WALK: WALK.map(q => q.map(r3)) };
})();

const MOSSHORN = (() => {
  const { r3, P, sector, SHELVES, STAIRS, FEN, NAVE, WRECK, SPOTS, CHASE, SHOTS } = MOSSHORN_PLAN;
  const E = Math.PI / 2;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);
  // The palette (sheet "Look"): blue-black night, sinkhole teal, moss; the glow-caps' cyan and spore pink come with the
  // dressing. Plain floors here, a shade apart per height, so the plan and the frames read the way down.
  const moss = { floor: 0x3e5a46, wall: 0x2a3a3c }, cap = { floor: 0x3a6a70, wall: 0x2a3a3c }, root = { floor: 0x4a3c30, wall: 0x2a2620 };
  const fen = { floor: 0x2e4a48, wall: 0x2a3a3c }, deck = { floor: 0x6a4a30 }, temple = { floor: 0x5a6058, wall: 0x6a7068 };
  const LOOK = { rim: moss, 'hat-hill': moss, 'caps-a': cap, 'caps-b': cap, 'wreck-root': root, crash: root, hollow: root, grotto: cap };
  const R_ = 'rail', K_ = 'rock', O_ = 'open', W_ = 'wall', railHeight = 1.0;
  const wallSide = (s, i) => i > s.sides && i < s.outline.length - 1;   // after the inner edge and its end, before the last end
  // A shelf's sides: its inner edge a rail of roots (n sides), then the ends (open: the stairs join there), the wall rock.
  const shelfRoom = s => ({ id: s.id, outline: s.outline, y: s.y, open: true, height: 8, ...LOOK[s.id], railHeight,
    edges: s.outline.map((_, i) => wallSide(s, i) ? K_ : R_),
    rockHeight: s.outline.map((_, i) => wallSide(s, i) ? 6 : null) });
  // Its outline runs the inner edge first (sides 0 to n - 1, rails), its end, the wall back (rock), its other end.
  const rooms = [
    ...SHELVES.map(shelfRoom),
    { id: 'wreck', rect: WRECK.rect, turn: WRECK.turn, y: 30, open: true, height: 8, ...deck, railHeight, edges: { n: R_, s: R_, e: R_, w: R_ } },
    { id: 'fen', outline: FEN, y: 0, open: true, height: 10, ...fen, railHeight,
      edges: FEN.map((p, i) => { const q = FEN[(i + 1) % FEN.length]; return [p, q].every(([x, z]) => x >= -26.6 && x <= 32 && Math.abs(z) <= 13.6) ? O_ : R_; }) },   // along the temple: open, its plinth's face
    { id: 'nave', outline: NAVE, y: 1.2, open: true, height: 12, ...temple, edges: W_ },
  ];
  const ramps = [
    // a stair's hole side a rail, its wall side the hole's rock (its local n), so no gap shows between it and the wall
    ...STAIRS.map(s => ({ ...s, height: 6, edges: s.turn ? { n: K_, s: R_ } : { n: R_, s: R_ }, railHeight, ...root })),
    { id: 'temple-steps', rect: [26, 32, -6, 6], axis: 'x', from: 1.2, to: 0, stairs: true, height: 6, edges: { n: R_, s: R_ }, railHeight, ...temple },
  ];
  // The hiding places on the chase's legs: boulders against the wall stand in for the roots and caps that will hide you.
  // (pass 389) each nook's boulder just behind it (`rock`)
  const props = CHASE.flatMap(c => c.hide.map(({ at: [, y], rock: [x, z] }, i) => ({ kind: 'boulders', x: r3(x), z: r3(z), y, yaw: r3(0.4 + i) })));

  // ---- the hole: its rim, the rock under each shelf, the fen's black water at the bottom ----
  // `harbour` draws it (js/sea-dress.js): its sea is the water at the hole's foot, its land the rock prisms (at most 12).
  const WATER = -0.7;
  const ring = (a, b) => sector(a, b, 75.5, 260, 6);
  const under = (s, a, b) => ({ outline: sector(a, b, s.base - 1.4, 76, 3), top: r3(s.y - 0.03), kind: 'rock' });
  const sh = Object.fromEntries(SHELVES.map(s => [s.id, s]));
  const harbour = {
    sea: { y: WATER, shallow: 0x1e4a4a, mid: 0x163a40, deep: 0x0c2230, foam: 0x6ab8a8, mark: 0x3a7a78, marks: 0.2, centre: [0, 0], size: 700, fade: [90, 300] },
    far: 600,
    land: [
      // the rim, all round: (pass 404) 4 cm under the rim shelf's own rock (s.y - 0.03), which it overlaps by half a metre
      // (the glitch sweep's largest z-fight, 26 m2 flickering under the rim's edge)
      { outline: ring(-180, 0), top: 47.93, kind: 'rock' }, { outline: ring(0, 180), top: 47.93, kind: 'rock' },
      under(sh.rim, -62, -26), under(sh['hat-hill'], -26, 16), under(sh['caps-a'], 16, 60), under(sh['caps-b'], 60, 101),
      under(sh['wreck-root'], 101, 134), under(sh.crash, 134, 194), under(sh.hollow, 194, 232), under(sh.grotto, 232, 284),
    ],
    ships: [], boats: [], fires: [[-380, 120, 16, 8]], islands: [[-340, -260, 70, 22, 34, 0.45], [360, 200, 60, 18, 30, 0.5]], clouds: [],
    colors: { wall: 0x3a4a48, weed: 0x3e6a4a, coping: 0x4a5a56, rock: 0x2e3e40, rock2: 0x263438, rock3: 0x3a4c4a, grass: 0x3e5a46,
      plank: 0x6a4a30, plank2: 0x5a3e28, plank3: 0x7a5636, dark: 0x1a1410, pile: 0x3a2a1c, beam: 0x4a3424, bollard: 0x2a2a2a, post: 0x4a3424, rope: 0x8a7a5a,
      port: 0x1a1410, boat: 0x4a3424, boatSeat: 0x6a4a30, wheel: 0x5a3a24, island: 0x2e3e40, islandTop: 0x3e5a46,
      charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0x6ae0d0 },
  };

  // ---- the fights (MOSSHORN_FOES fills them; plain stand-ins until it does) ----
  const fill = typeof MOSSHORN_FOES !== 'undefined' ? MOSSHORN_FOES : {};
  const zoneOf = Sp => {
    const F = fill[Sp.id] || { foes: [{ enemy: 'harpooner' }] };
    const n = F.foes.length, toward = face(Sp.at[0], Sp.at[1], Sp.from);
    const enemies = F.foes.map((f, i) => {
      const off = (i - (n - 1) / 2) * 3.4;
      const [dx, dz] = f.at || [r3(Math.sin(toward + E) * off), r3(Math.cos(toward + E) * off)];
      const x = r3(Sp.at[0] + dx), z = r3(Sp.at[1] + dz), { enemy, at: _, yaw, ...o } = f;
      return { enemy, spawn: { x, y: Sp.yAt ? Sp.yAt(x, z) : Sp.y, z, yaw: yaw !== undefined ? yaw : r3(face(x, z, Sp.from)) }, ...o };
    });
    const { foes: _f, might, why, ...extra } = F;
    return { id: `mh-${Sp.id}`, might: might || { damage: 0.7 }, view: { distance: 1.1 }, trigger: Sp.trigger, way: Sp.way,
      ...(Sp.lantern ? { lantern: Sp.lantern } : {}), ...(Sp.gate ? { gate: Sp.gate } : {}), why: why || `stand-in foes at the ${Sp.id}`, ...extra, enemies };
  };
  const HUNGER = [-14, 1.2, 0];
  const hungerZone = { id: 'mh-hunger', might: { damage: 0.7, pace: 1.4, health: 1.1 }, view: { distance: 1.35 },
    trigger: NAVE, floor: 1.2, way: { x: -24, z: 0, along: 'z', width: 10 }, why: 'The Antlered Hunger in the flooded nave: the chase ends here',
    enemies: [{ enemy: 'antlered', spawn: { x: HUNGER[0], y: HUNGER[1], z: HUNGER[2], yaw: E } }] };

  const start = (() => { const [x, z] = P(-56, 80); return { x, z, yaw: r3(face(x, z, [0, 0])) }; })();
  const shot = id => SHOTS.find(s => s.id === id);
  // Night in the hole (sheet "Look"): cool moonlight on the rim, the hole's teal below, mist thickening to the bottom.
  // (pass 384) the Burning Town's atmosphere it was built on left with pass 373's clean slate: its one value not set
  // here, debris 0.1, now inline.
  const atmosphere = { debris: 0.1,
    background: 0x0c1422, fog: 0x10202a, fogDensity: 0.006,
    // (pass 404) a fresh reader: "too dark and all one blue, the player a black shape on a dark floor" (his body 12-19 of
    // 255 by tools/player-contrast-check.cjs). A whiter moon, a teal fill in place of the blue (the style board's floor),
    // and a soft light from the player's side on the figures that take it (`front`: him, the hole's foes, the Hunger), so
    // they keep their own colours at night.
    // The floor stays a night teal and the figures take the light (a brighter fill lifted the floor with them: gap no wider).
    moon: { color: 0xdce8ff, intensity: 2.4, position: [-40, 90, 30] }, ambient: { color: 0x7a9898, intensity: 1.1 },
    hemi: { sky: 0x7aa8b0, ground: 0x3a5a48, intensity: 0.6 }, exposure: 0.8, rim: 0x9ad8e0, embers: 0, dust: 0.25,
    front: { color: 0xf4ece0, intensity: 5 },   // the player takes it in full (his `front` 1), the foes about half
    grade: { shadowTint: [0.92, 1.0, 1.04], highlightTint: [1.0, 1.0, 0.98], saturation: 1.15 },
    sky: { zenith: 0x0a1428, sun: 0xb8d0ff, sunDir: [-0.3, 0.8, 0.2] },
    surface: { moss: 0.5, grime: 0.4 }, banners: [0xa02a2a, 0x2a4a8a] };
  const op = shot('opening'), an = shot('antlers');
  return {
    id: 'mosshorn', layout: 'rooms', alert: true, cull: true, wakeZones: true,
    turns: { at: 1, fighters: 3 },
    name: 'Mosshorn',
    description: 'A sinkhole at night, and something down there learning you. Go down to the temple at its foot.',
    help: 'Checkpoints save on their own: the crash site, the temple door.',
    wallHeight: 8, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, rooms, ramps, blocks: [], houses: [], props, harbour,
    start,
    walk: MOSSHORN_PLAN.WALK,   // the way down for the level tools (pass 366's `walk`)
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), hungerZone],
    dispersed: [],
    story: {
      boss: 'antlered', lantern: 'stone',
      twoCheckpoints: true,
      // (pass 389) The island's one big idea: the Hunger hunts you down the hole between the fights (js/story-chase.js).
      // How you got away is what it knows in the nave: run, its Thicket Charge cuts you off; hide, its Canopy Drop finds
      // you; roll, its Moss Rake follows the roll; jump, its Hat Rack comes again under you. One glow-cap lit on its antlers each.
      chase: { enemy: 'antlered', charge: 'charge', boss: 'mh-hunger', stalk: { speed: 5.4, burst: 13, at: 9 },
        learns: { run: 'charge', hide: 'leap', roll: 'rake', jump: 'hook' },
        reveal: { scene: 'mh-antlers', at: 2.6, gap: 0.9 },   // its caps light one by one up its antlers as you come in
        told: { line: 'It remembers how you got away: {habits}.', none: 'It never saw you get away.', run: 'you ran', hide: 'you hid', roll: 'you rolled', jump: 'you jumped',
          warn: 'Run, or hide in the glowing caps.', glance: 'It can\'t be hurt here.', hidden: 'Hidden. Stay still.' },
        legs: CHASE.map(({ what, ...leg }) => ({ ...leg, hide: leg.hide.map(({ at, r }) => ({ at, r })) })) },
      par: { time: 1080, damage: 360 },
      tries: [3, 6],   // (pass 400) PLAN S5: the tier-2 boss takes a new player 3-6 tries (tools/story-curve.cjs)
      // Out of the nave's far end, on to the next island in the road (pass 407: Hook Rock, for every player).
      doors: [{ id: 'mh-out', to: 'hookrock', x: -24, z: 0, yaw: -E, trigger: [-26, -22, -2, 2] }],
      cutscenes: [
        // The rim: down the hole to the temple, the goal you will circle down to; back to you facing the first fight.
        { id: 'mh-opening', at: 'start', then: { goal: [SPOTS[0].at[0], 49.2, SPOTS[0].at[1]] }, shots: [
          { time: 2.8, from: op.from, to: [op.from[0] + 2, op.from[1] - 1, op.from[2] - 2], look: op.look, lookTo: [0, 0, 0], line: 'Something down there is learning how you move.' },
        ] },
        // (pass 389) In at the temple door: the Hunger the chase led here, then up its antlers, one glow-cap lit for each
        // way it saw you get away, and the words for them (sheet: "the fight opens on a short shot up its antlers").
        { id: 'mh-antlers', trigger: [16, 26, -9, 9], then: { goal: [HUNGER[0], 3, HUNGER[2]] }, shots: [
          { time: 1.8, from: [18, 3.2, 5], to: [12, 3.4, 4], look: [HUNGER[0], 3.6, 0], lookTo: [HUNGER[0], 4.2, 0] },
          { time: 4.4, glideIn: 0.8, from: an.from, to: [an.from[0] - 1.2, an.from[1] + 0.4, an.from[2] - 0.4], look: an.look, lookTo: [an.look[0], an.look[1] + 0.3, an.look[2]], line: '{chase}' },
        ] },
        // The Hunger falls; the camera glides to the nave's far end, the way out.
        { id: 'mh-end', at: 'end', delay: 0.3, then: { goal: [-24, 2.4, 0] }, shots: [
          { time: 2.6, around: 'mh-hunger', fall: 0.3, from: [9, 5, 4], to: [8, 4.4, 3.4], look: [0, 1.8, 0], lookTo: [0, 0.8, 0] },
        ] },
      ],
    },
  };
})();
STORY_LEVELS.push(MOSSHORN);
// (pass 504, R5) The Antlered One's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in
// js/data/rush.js): the sea wharf's deck and rails on ARENA's own bounds, under the grove's misty night, with mossy
// standing stones, gnarled trunks and the canopy's misty blocks about it. No `story`. Every box and prop sits outside
// the ring (|x| > 18 or |z| > 13, and clear of the walls). `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const MOSSHORN_BACKDROP = (() => {
  const C = MOSSHORN.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [];
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  block(0, 15.6, 48, 2.8, C.coping); block(0, -15.6, 48, 2.8, C.coping);             // the moss-grown shore either side of the deck
  block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  [[-24, -8, 9], [-23, 6, 7], [23, -5, 8], [24, 9, 10], [-9, -21, 7], [7, -22, 9], [-13, 19, 6], [13, 19, 7]]
    .forEach(([x, z, h], i) => B.push([x, SEA_Y, z, 1.6, h - SEA_Y, 1.4, [C.rock, C.rock2, C.rock3][i % 3]]));   // standing stones, mossed at the foot
  [[-25, -13, 10], [-26, 3, 12], [25, -13, 9], [25, 3, 11], [-12, -22, 10], [11, -21, 12]].forEach(([x, z, h]) => {
    B.push([x, SEA_Y, z, 1.8, h - SEA_Y, 1.8, C.beam]); B.push([x, SEA_Y, z, 3.2, 0.8, 3.2, C.pile]);      // gnarled trunks, roots flared
    B.push([x, h - 0.8, z, 7.2, 2.4, 7.2, C.weed]);                                                    // the canopy's misty block above
  });
  block(-27, -2, 4, 8, C.dark, 1.6, TOP);                                             // a grove's mound behind the trunks
  B.push([-20.5, 1.2, 2, 0.35, 0.35, 0.35, C.fireGlow, true]); B.push([20.5, 1.2, -2, 0.35, 0.35, 0.35, C.fireGlow, true]);   // spores in the mist
  P.push({ kind: 'boulders', x: -20.5, z: 0, yaw: 0.4 }, { kind: 'heap', x: 21, z: 4, yaw: 0 },
    { kind: 'boulders', x: 19.5, z: -16, yaw: 1.2 }, { kind: 'boulders', x: -19.5, z: 17, yaw: 0.7 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const MOSSHORN_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'mosshorn-boss-arena', name: 'Mosshorn, the grove',
    description: 'The Antlered One\'s island: the sea wharf\'s deck and rails in the misty grove, with standing stones and trunks about it.',
    help: 'The sea wharf\'s deck and rails, with Mosshorn\'s standing stones, gnarled trunks and misty canopy about it, at night.',
    atmosphere: MOSSHORN.atmosphere, bonfires: [], dispersed: [], backdrop: MOSSHORN_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(MOSSHORN_BOSS_ARENA);
}
// (pass 400) Players reach Mosshorn through Corvel's chart (CORVEL.story.doors' 'cv-to-mosshorn'), #dev or not.

late.register({ get MOSSHORN_PLAN() { return MOSSHORN_PLAN; }, get MOSSHORN() { return MOSSHORN; }, get MOSSHORN_BACKDROP() { return MOSSHORN_BACKDROP; } });
export { MOSSHORN_PLAN, MOSSHORN, MOSSHORN_BACKDROP };
