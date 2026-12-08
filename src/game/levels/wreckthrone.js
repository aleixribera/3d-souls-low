// Moved from js/levels/wreckthrone.js by tools/migrate/to-modules.mjs.
import { hullDeckOutline } from '../helpers.js';
import { ARENA } from './arena.js';
import { STORY_LEVELS } from './story-greybox.js';
import { WRECKTHRONE_FOES } from './wreckthrone-foes.js';
import { late } from '../late.js';
// ============================================================================
// The Wreck Throne: Aldric's island (pass 436; docs/story/wreckthrone-progress.md, island recipe steps 2-6)
// ============================================================================
// A palace of stacked shipwrecks in a ship graveyard. The island's rule (the plan's "nothing stays down"): his old crew
// fall mending and rise again unless finished while they lie there (a zone member's `rise`, js/enemy.js), quicker the
// higher you climb. x east, z north. The walk:
//   The sandbar (y 1)        you land on the south shore of the graveyard, wrecks lying in the surf all round.
//   The spiral (y 2-28)      wreck to wreck up gangplanks, round the stack and in toward it, each deck higher and turned its
//                            own way: the surf hull, the aground, the galley, the hold, the sickbay (the Ship's Surgeon,
//                            the miniboss; lantern 1), the gun deck, the chapel, the stern castle, the mast yard, the crown
//                            (lantern 2).
//   The throne deck (y 31)   decks lashed together on top of the stack, the widest place on the island: Aldric.
// Every walkable deck is a hull js/sea-dress.js draws (`ships`, `wreck: true`), its deck the room's outline
// (hullDeckOutline); the stack under each is wreckage (a heap of land and hulls lying every way, drawing only).
// Who fights at each spot is WRECKTHRONE_FOES (js/levels/wreckthrone-foes.js), keyed by spot id.
// Loaded after js/levels/wreckthrone-foes.js and js/levels/story-greybox.js (it adds itself to STORY_LEVELS), before
// js/data/levels.js.
const WRECKTHRONE = (() => {
  const r3 = v => Math.round(v * 1000) / 1000, S0 = Math.sin, C0 = Math.cos, PI = Math.PI;
  const face = (x, z, at) => Math.atan2(at[0] - x, at[1] - z);
  const inPoly = (P, x, z) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) k = !k; } return k; };
  const exitAt = (P, x, z, ux, uz) => { let t = 0; while (inPoly(P, x + ux * (t + 0.25), z + uz * (t + 0.25)) && t < 200) t += 0.25; return t; };
  const grow = (P, g) => { const c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
    return P.map(([x, z]) => { const d = Math.hypot(x - c[0], z - c[1]) || 1; return [r3(x + (x - c[0]) / d * g), r3(z + (z - c[1]) / d * g)]; }); };
  const blob = ([cx, cz], [rx, rz], rot, seed, n = 16) => Array.from({ length: n }, (_, i) => {
    const a = 2 * PI * i / n + 0.1 * S0(seed * 1.7 + i * 2.3), k = 1 + 0.08 * S0(seed + 3 * a) + 0.06 * S0(seed * 2.1 + 5 * a);
    const lx = C0(a) * rx * k, lz = S0(a) * rz * k;
    return [r3(cx + lx * C0(rot) - lz * S0(rot)), r3(cz + lx * S0(rot) + lz * C0(rot))];
  });

  // ---- The palette: a red-gold sunset through sea haze; wet black-brown wreck timber, salt-white, barnacle grey ----
  const deckWood = { floor: 0x7a5a3c, wall: 0x4a3424 }, throneWood = { floor: 0x8a6440, wall: 0x5a3c24 };
  const sand = { floor: 0xb8986a, wall: 0x8a7050, ground: 'sand' };
  // railGuard (js/terrain.js, as Corvel's and Hushfall's): every rail stands over a drop to the sea, and a knock or a
  // throw must never clear it
  const R_ = 'rail', railHeight = 1.0, railGuard = 3;

  // ---- The wrecks you walk, in the order you walk them: round the stack's centre C, counter-clockwise and in ----
  // th the bearing from C (deg, 0 east, 90 north), R the distance, y the deck, len and beam her size, list a sailor's roll
  // drawn on the hull only (the deck you walk stays level). Her bow points the way on (the spiral's tangent).
  const C = [0, 100];
  const WRECKS = [
    // skew: her bow turned off the spiral's line (rad), so no two lie alike and the ring never reads as a circle of rooms
    { id: 'surf', th: -92, R: 96, y: 2, len: 44, beam: 15, skew: 0.18 },
    { id: 'aground', th: -55, R: 90, y: 4, len: 38, beam: 14, skew: -0.3 },
    { id: 'galley', th: -17, R: 92, y: 7, len: 46, beam: 15, skew: 0.22 },
    { id: 'hold', th: 22, R: 80, y: 10, len: 38, beam: 14, skew: -0.15 },
    { id: 'sickbay', th: 64, R: 84, y: 13, len: 52, beam: 17, skew: 0.3 },   // the Surgeon's: the widest hull on the road
    { id: 'gundeck', th: 110, R: 74, y: 16, len: 44, beam: 15, skew: -0.25 },
    { id: 'chapel', th: 150, R: 76, y: 19, len: 38, beam: 14, skew: 0.2 },
    { id: 'sterncastle', th: 192, R: 64, y: 22, len: 42, beam: 15, skew: -0.2 },
    { id: 'mastyard', th: 236, R: 60, y: 25, len: 38, beam: 14, skew: 0.32 },
    { id: 'crown', th: 282, R: 48, y: 28, len: 40, beam: 14, skew: -0.12 },
  ].map((W, i) => {
    const a = W.th * PI / 180, at = [r3(C[0] + C0(a) * W.R), r3(C[1] + S0(a) * W.R)];
    const yaw = r3(Math.atan2(-S0(a), C0(a)) + W.skew), dir = [S0(yaw), C0(yaw)];   // counter-clockwise round C: the bow along the way on
    const ship = { id: `wt-${W.id}`, room: W.id, at, yaw, len: W.len, beam: W.beam, deck: W.y, wreck: true, keel: 4,
      mast: 9 + (i % 3) * 4, mastAt: 0.3 - (i % 2) * 0.45, list: r3(0.03 * (i % 2 ? 1 : -1)),
      hull: [0x3a2a20, 0x2e241e, 0x42301f][i % 3], wale: [0x5a2a1a, 0x24343a, 0x5a4a2a][i % 3], trim: 0x8a7a5a, castle: 0x3a2a20,
      sail: 0x8a7e66, stripe: 0x6a1a14, flag: 0x1a1414, window: 0xffb050, spar: 0x2a1e16, rope: 0x3a2a1c };
    return { ...W, at, dir, yaw, ship, outline: hullDeckOutline(ship, { inset: 0.3, t0: 0.08, t1: 0.92 }) };
  });
  const WR = Object.fromEntries(WRECKS.map(W => [W.id, W]));

  // ---- The throne deck: decks lashed together on top of the stack, round the stack's centre ----
  const THRONE = { id: 'throne', c: [C[0] + 2, C[1] + 4], y: 31, outline: blob([C[0] + 2, C[1] + 4], [21, 17], 0.35, 9) };
  const SANDBAR = [[-40, -48], [-6, -58], [30, -50], [44, -34], [30, -14], [10, -8], [-18, -10], [-38, -24]];   // clear of the surf wreck's hull

  const rooms = [], ramps = [], land = [];
  const room = (id, outline, y, look, o = {}) => rooms.push({ id, outline, y, open: true, ...look, edges: R_, railHeight, railGuard, height: 8, ...o });
  room('sandbar', SANDBAR, 1, sand, { railHeight: 0.6 });
  land.push({ outline: grow(SANDBAR, 1.5), top: 0.9, kind: 'rock' });
  // each deck the hull's (unseen: js/sea-dress.js draws her); her broken mainmast a pillar
  for (const W of WRECKS) {
    const mz = -W.len * W.ship.mastAt, mx = W.at[0] + W.dir[0] * -mz, mzz = W.at[1] + W.dir[1] * -mz;
    room(W.id, W.outline, W.y, deckWood, { unseen: true, pillars: [[r3(mx), r3(mzz), 0.7]] });
    // the wreckage the deck stands on: a heap of timber and hulls down to the sea (drawing only, the deck's own floor holds you)
    if (W.y - W.ship.keel > 0.5) land.push({ outline: grow(W.outline, -1.2), top: r3(W.y - W.ship.keel + 0.6), kind: 'rock' });   // her keel sunk into it
  }
  // the throne's mainmast behind his seat; (pass 459) its pillars collide unseen, the level's pieces draw the mast and the throne
  room('throne', THRONE.outline, THRONE.y, throneWood, { height: 10, pillars: [[THRONE.c[0] - 2, THRONE.c[1] + 13, 1.1, 9]], unseenPillars: true });
  land.push({ outline: grow(THRONE.outline, 1.5), top: THRONE.y - 0.1, kind: 'rock' });
  // the stack itself, under the throne and between the spiral's turns: the heap of the graveyard's oldest wrecks
  land.push({ outline: blob(C, [30, 26], 0.2, 3, 14), top: 18, kind: 'rock' });

  // ---- The gangplanks: from one wreck's bow quarter to the next one's stern quarter, ramped where they differ ----
  // As Hushfall's spans (js/levels/hushfall.js): a flat piece at each end running 2.5 m onto the deck, a ramp between,
  // all turned along the line; `unseen`, drawn as a gangplank with a rope rail (harbour.bridges, js/sea-dress.js).
  const BRIDGES = [];
  const plank = (id, A, pA, B, pB, w) => {
    const dx = pB[0] - pA[0], dz = pB[1] - pA[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
    const tA = exitAt(A.outline, pA[0], pA[1], ux, uz), tB = L - exitAt(B.outline, pB[0], pB[1], -ux, -uz), turn = Math.atan2(uz, ux);
    const at = t => [pA[0] + ux * t, pA[1] + uz * t];
    const piece = (pid, t0, t1) => { const [cx, cz] = at((t0 + t1) / 2), h = (t1 - t0) / 2;
      return { id: pid, rect: [cx - h, cx + h, cz - w / 2, cz + w / 2].map(r3), turn: r3(turn), ...deckWood, unseen: true }; };
    const n0 = rooms.length, m0 = ramps.length;
    const flat = (pid, t0, t1, y) => rooms.push({ ...piece(pid, t0, t1), y, open: true, height: 8, edges: { n: R_, s: R_, e: 'open', w: 'open' }, railHeight, railGuard });
    const run = Math.abs(B.y - A.y) / 0.36, mid = (tA + tB) / 2, r0 = Math.max(tA + 1, mid - run / 2), r1 = Math.min(tB - 1, mid + run / 2);
    flat(`${id}-a`, tA - 2.5, r0, A.y); flat(`${id}-b`, r1, tB + 2.5, B.y);
    ramps.push({ ...piece(id, r0, r1), axis: 'x', from: A.y, to: B.y, height: 6, edges: { n: R_, s: R_ }, railHeight, railGuard });
    const corners = t => { const [x, z] = at(t); return [[r3(x - nx * w / 2), r3(z - nz * w / 2)], [r3(x + nx * w / 2), r3(z + nz * w / 2)]]; };
    const [p0, p1] = corners(tA), [q0, q1] = corners(tB);
    BRIDGES.push({ rooms: [...rooms.slice(n0), ...ramps.slice(m0)].map(R => R.id), from: at(tA).map(r3), to: at(tB).map(r3), width: w, posts: [false, false] });
    return { from: at(tA).map(r3), to: at(tB).map(r3), dir: [ux, uz], outline: [p0, q0, q1, p1], mid: at((tA + tB) / 2).map(r3) };
  };
  // the half of a gangplank's outline nearer its far end (a fight on the near deck that spills onto the plank's foot sets off nothing)
  const upperHalf = ([p0, q0, q1, p1]) => { const m = (a, b) => [r3((a[0] + b[0]) / 2), r3((a[1] + b[1]) / 2)]; return [m(p0, q0), q0, q1, m(p1, q1)]; };
  const along = (W, k) => [r3(W.at[0] + W.dir[0] * W.len * k), r3(W.at[1] + W.dir[1] * W.len * k)];   // k of her length toward her bow
  const SAND_P = { id: 'sandbar', outline: SANDBAR, y: 1 };
  const PLANKS = {};
  PLANKS.sandbar = plank('plank-sandbar', SAND_P, [8, -28], WR.surf, along(WR.surf, -0.25), 6);
  for (let i = 0; i + 1 < WRECKS.length; i++) {
    const A = WRECKS[i], B = WRECKS[i + 1];
    PLANKS[A.id] = plank(`plank-${A.id}`, A, along(A, 0.28), B, along(B, -0.28), 5);
  }
  PLANKS.crown = plank('plank-crown', WR.crown, along(WR.crown, 0.05), { ...THRONE, outline: THRONE.outline }, THRONE.c, 6);

  // ---- Fight spots (WRECKTHRONE_FOES fills them) ----
  // at the deck's centre; y its floor; r its clear radius; trigger the deck that wakes it; from where the player comes in
  // (the gangplank's landing); way the way on, lit once it is won (the next gangplank's mouth); shot a scene's stand point.
  const way = (P, w, back = 0) => ({ x: r3(P.from[0] - P.dir[0] * back), z: r3(P.from[1] - P.dir[1] * back), along: r3(Math.atan2(P.dir[0], -P.dir[1])), width: w });
  const SPOTS = WRECKS.map((W, i) => {
    const inP = i === 0 ? PLANKS.sandbar : PLANKS[WRECKS[i - 1].id], outP = PLANKS[W.id];
    return { id: W.id, at: W.at, y: W.y, r: Math.min(12, W.beam * 0.8), from: inP.to, via: [inP.from], trigger: W.outline, way: way(outP, 10, 3),
      ...(W.id === 'sickbay' || W.id === 'crown' ? { lantern: { x: r3(outP.from[0] - outP.dir[0] * 4), z: r3(outP.from[1] - outP.dir[1] * 4), yaw: r3(Math.atan2(outP.dir[0], outP.dir[1])) } } : {}) };
  });

  // ---- (pass 459) Each deck what she was: her furniture (tools/blender/wt_places.py, js/baked/wreckthrone-places.js) ----
  // A reader saw the decks as one plank corridor reused. Each wreck now carries the things of her old use, along her sides
  // and at her ends, clear of the fight's middle, the gangplanks' landings, the way across, the lanterns and where the
  // crew stand: the galley's stove and mess tables, the hold's open hatch and cargo, the sickbay's cots, the gun deck's
  // guns, the chapel's pews and altar, the stern castle's cabin and wheel, the mast yard's capstan and fallen spars,
  // lanterns up the crown, Aldric's throne on top. Each wish: [model, side (of her half beam, + to port), ahead (of her
  // length, + to the bow), facing (in, out, fwd, aft, along), collider size m (0: none), its height]. One that would stand
  // in the way tries her other side, then a little fore or aft, else stays out. Collision: her room's pillars (unseen).
  const pieces = [], fill0 = typeof WRECKTHRONE_FOES !== 'undefined' ? WRECKTHRONE_FOES : {};
  const FURNISH = {
    surf: [['wt-cargo', 0.62, 0.08, 'in', 2.2, 1.7], ['wt-spars', -0.6, -0.05, 'along', 0, 0], ['wt-lamp', 0.75, -0.22, 'in', 0.5, 2.6]],
    aground: [['wt-cargo', -0.6, 0.12, 'in', 2.2, 1.7], ['wt-capstan', 0.45, -0.12, 'in', 1.4, 1.3], ['wt-lamp', 0.75, 0.24, 'in', 0.5, 2.6]],
    galley: [['wt-stove', -0.62, 0.02, 'in', 2.0, 1.4], ['wt-table', 0.55, -0.12, 'along', 0, 0], ['wt-table', 0.55, 0.14, 'along', 0, 0], ['wt-lamp', -0.75, 0.25, 'in', 0.5, 2.6]],
    hold: [['wt-hatch', -0.5, -0.24, 'fwd', 3.2, 0.6], ['wt-cargo', -0.6, 0.12, 'in', 2.2, 1.7], ['wt-cargo', 0.62, 0.2, 'in', 2.2, 1.7]],
    sickbay: [['wt-cots', 0.62, -0.12, 'in', 0, 0], ['wt-cots', -0.62, 0.1, 'in', 0, 0], ['wt-lamp', 0.75, 0.12, 'in', 0.5, 2.6], ['wt-lamp', -0.75, -0.14, 'in', 0.5, 2.6]],
    gundeck: [['wt-gun', 0.72, -0.14, 'out', 1.6, 1.2], ['wt-gun', 0.72, 0.12, 'out', 1.6, 1.2], ['wt-gun', -0.72, -0.12, 'out', 1.6, 1.2], ['wt-gun', -0.72, 0.14, 'out', 1.6, 1.2]],
    chapel: [['wt-altar', 0, 0.38, 'aft', 2.0, 1.2], ['wt-pews', -0.66, -0.2, 'fwd', 0, 0], ['wt-pews', -0.66, -0.32, 'fwd', 0, 0], ['wt-pews', -0.66, -0.08, 'fwd', 0, 0]],
    sterncastle: [['wt-sternhouse', 0, 0.45, 'aft', 0, 0], ['wt-cargo', 0.6, 0.18, 'in', 2.2, 1.7], ['wt-lamp', -0.75, 0.05, 'in', 0.5, 2.6]],
    mastyard: [['wt-capstan', 0.45, -0.16, 'in', 1.4, 1.3], ['wt-spars', -0.62, -0.1, 'along', 0, 0], ['wt-cargo', -0.6, 0.3, 'in', 2.2, 1.7]],
    crown: [['wt-lamp', 0.78, -0.25, 'in', 0.5, 2.6], ['wt-lamp', -0.78, -0.08, 'in', 0.5, 2.6], ['wt-lamp', 0.78, 0.1, 'in', 0.5, 2.6], ['wt-lamp', -0.78, 0.26, 'in', 0.5, 2.6]],
  };
  // a piece's footprint: half its length along its own x, and the clearance round that line (m); a collider's is its size
  const REACH = { 'wt-spars': [3.4, 1.2], 'wt-table': [1.6, 1.0], 'wt-cots': [1.2, 1.3], 'wt-pews': [1.3, 1.0], 'wt-hatch': [1.6, 1.6] };
  const AWNED = { 'wt-table': 0.9, 'wt-cots': 0.85, 'wt-pews': 0.8 };   // the awning's scale over each
  const segD = (x, z, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  WRECKS.forEach((W, i) => {
    const inP = i === 0 ? PLANKS.sandbar : PLANKS[WRECKS[i - 1].id], outP = PLANKS[W.id], R = rooms.find(r => r.id === W.id);
    const fx = W.dir[0], fz = W.dir[1], sx = -fz, sz = fx, half = W.beam / 2 - 0.3, F = fill0[W.id] || { foes: [] };
    const foes = F.foes.map(f => { const [s, a] = f.at || [0, 0]; return [W.at[0] + sx * s + fx * a, W.at[1] + sz * s + fz * a]; });
    const lant = SPOTS[i].lantern, placed = [];
    const clear1 = (x, z, r) => inPoly(W.outline, x, z) && Math.hypot(x - inP.to[0], z - inP.to[1]) > 4 + r && Math.hypot(x - outP.from[0], z - outP.from[1]) > 4 + r
      && segD(x, z, inP.to, W.at) > 2 + r && segD(x, z, W.at, outP.from) > 2 + r && (!lant || Math.hypot(x - lant.x, z - lant.z) > 2.5 + r)
      && foes.every(([px, pz]) => Math.hypot(x - px, z - pz) > 1.4 + r) && placed.every(([px, pz, pr]) => Math.hypot(x - px, z - pz) > pr + r + 0.4);
    for (const [model, s0, a0, facing, size, tall] of FURNISH[W.id] || []) {
      const end = model === 'wt-sternhouse', [hl, w] = size ? [0, size / 2] : (REACH[model] || [0, 1]);
      const tries = end ? [[s0, a0]] : [0, 0.06, -0.06, 0.12, -0.12, 0.18, -0.18].flatMap(da => [[s0, a0 + da], [-s0, a0 + da]]);
      const dirOf = s => { const side = s >= 0 ? 1 : -1; return { in: [-sx * side, -sz * side], out: [sx * side, sz * side], fwd: [fx, fz], aft: [-fx, -fz], along: [sx, sz] }[facing]; };
      const at = tries.map(([s, a]) => [s, W.at[0] + sx * s * half + fx * a * W.len, W.at[1] + sz * s * half + fz * a * W.len]).find(([s, x, z]) => {
        if (end) return true;
        const d = dirOf(s), ex = d[1], ez = -d[0];   // the piece's own x, across its facing
        return [-1, 0, 1].every(k => clear1(x + ex * hl * k, z + ez * hl * k, w));
      });
      if (!at) continue;
      const [s, x, z] = at, d = dirOf(s);
      placed.push([x, z, Math.max(hl, w)]);
      pieces.push([model, r3(x), W.y, r3(z), r3(Math.atan2(d[0], d[1])), ...(end ? [0.62] : [])]);
      if (size) R.pillars.push([r3(x), r3(z), size, tall]);
      // (an awning over the galley's tables, the sickbay's cots and the chapel's pews; the hold's derrick over its hatch)
      if (AWNED[model]) pieces.push(['wt-awning', r3(x), W.y, r3(z), r3(Math.atan2(d[0], d[1])), AWNED[model]]);
      if (model === 'wt-hatch') pieces.push(['wt-derrick', r3(x - d[0] * 0.2), W.y, r3(z - d[1] * 0.2), r3(Math.atan2(d[0], d[1]))]);
    }
    // a lantern each side of where her gangplank comes aboard, at her rail: the way in lit, and her paint near the player
    const [lx, lz] = inP.to, ux = inP.dir[0], uz = inP.dir[1];   // across the plank's end, a step aboard
    for (const sgn of [-1, 1]) {
      const x = lx - uz * 3.4 * sgn + ux * 0.8, z = lz + ux * 3.4 * sgn + uz * 0.8;
      if (inPoly(W.outline, x, z) && segD(x, z, inP.to, W.at) > 2 && foes.every(([px, pz]) => Math.hypot(x - px, z - pz) > 2)) pieces.push(['wt-lamp', r3(x), W.y, r3(z), r3(Math.atan2(ux, uz))]);
    }
  });
  // Aldric's throne at the back of his deck, beside his mainmast and clear of the door behind him; lanterns round its rim
  const THRONE_AT = [THRONE.c[0] + 6.5, THRONE.c[1] + 10.5];
  pieces.push(['wt-throne', THRONE_AT[0], THRONE.y, THRONE_AT[1], r3(face(THRONE_AT[0], THRONE_AT[1], [THRONE.c[0], THRONE.c[1] - 6])), 1.6]);   // his size, not a man's
  rooms.find(r => r.id === 'throne').pillars.push([THRONE_AT[0], THRONE_AT[1], 5.2, 8]);
  pieces.push(['wt-mast', THRONE.c[0] - 2, THRONE.y, THRONE.c[1] + 13, 0.4]);
  for (let k = 0; k < 7; k++) {
    const a = 0.6 + k * 0.82, [x, z] = [THRONE.c[0] + Math.cos(a) * 18.4, THRONE.c[1] + Math.sin(a) * 14.6];
    if (Math.hypot(x - PLANKS.crown.to[0], z - PLANKS.crown.to[1]) < 6 || Math.abs(x - THRONE.c[0]) < 4 && z > THRONE.c[1] + 10) continue;
    pieces.push(['wt-lamp', r3(x), THRONE.y, r3(z), r3(face(x, z, THRONE.c))]);
  }
  // the ribs of hulls long broken, out of the surf round the sandbar
  for (const [x, z, yaw, k] of [[-54, -32, 0.7, 1], [52, -18, -0.4, 0.9], [18, -70, 1.9, 1.2], [-30, 18, 2.6, 0.8]]) pieces.push(['wt-ribs', x, 0, z, yaw, k]);
  const pieceColors = { wood: 0x7a5636, darkwood: 0x3e2a1c, iron: 0x1e1e22, brick: 0x8a4430, copper: 0xc8763a, rope: 0xc0a070, sail: 0xb0a080,
    lit: 0xffc060, gold: 0xe0a83a, cloth: 0x5a2470, glass: 0x3a8a5a, bone: 0xece4d0, black: 0x0c0806, canvas: 0xb8442c };

  // (pass 459) each deck's planks her own paint, so none reads as the last: the galley's soot, the hold's tar, the sickbay's
  // limewash, the gun deck's red (to hide the blood), the chapel's dark stain, the stern castle's varnish
  const DECK_PAINT = { surf: 0xd8e0d0, aground: 0xf0d8b0, galley: 0x9a8a80, hold: 0x7a6a60, sickbay: 0xfff4e0, gundeck: 0xd06048,
    chapel: 0x8a6a8a, sterncastle: 0xffc888, mastyard: 0xc8c0a8, crown: 0xffe0a0 };
  for (const W of WRECKS) if (DECK_PAINT[W.id]) W.ship.deckTint = DECK_PAINT[W.id];

  // ---- How each fight's crew mends (the island's rule) ----
  // `rise`: a foe beaten to nothing falls mending for `time` s and stands again with `hp` of its bar, unless a blow lands
  // on it while it lies there (js/enemy.js). Nearer the throne they mend quicker (Call, pass 436: picked by play below).
  const RISE = { slow: { time: 6, hp: 0.5 }, mid: { time: 5, hp: 0.5 }, fast: { time: 4, hp: 0.6 } };
  const KIND = { deckhand: 'wtDeckhand', topman: 'wtTopman', elder: 'wtElder', surgeon: 'wtSurgeon' };
  const fill = typeof WRECKTHRONE_FOES !== 'undefined' ? WRECKTHRONE_FOES : {};
  const zoneOf = (S, i) => {
    const F = fill[S.id] || { foes: [{ kind: 'deckhand', at: [0, 3] }] }, W = WR[S.id];
    // `at`: [side, ahead] m in the deck's own frame (ahead toward her bow, the way on; side to port)
    const fx = W.dir[0], fz = W.dir[1], sx = -fz, sz = fx;
    const rise = RISE[F.rise || (i < 4 ? 'slow' : i < 7 ? 'mid' : 'fast')];
    const enemies = F.foes.map(f => {
      const [s, a] = f.at || [0, 0], x = r3(S.at[0] + sx * s + fx * a), z = r3(S.at[1] + sz * s + fz * a);
      return { enemy: KIND[f.kind], spawn: { x, z, y: S.y, yaw: r3(face(x, z, S.from)) }, ...(f.kind !== 'surgeon' ? { rise } : {}) };
    });
    return { id: `wt-${S.id}`, might: F.might || { damage: 1, health: 1 }, view: { distance: 1.1 }, trigger: S.trigger, way: S.way, floor: S.y,
      ...(S.lantern ? { lantern: S.lantern } : {}), why: (F.why || `a stand-in on the ${S.id}`).slice(0, 90), enemies };
  };
  const ALDRIC = [THRONE.c[0] + 1, THRONE.y, THRONE.c[1] + 6];
  const bossZone = { id: 'wt-throne', might: { damage: 1.25, health: 1.1 }, view: { distance: 1.3 }, trigger: THRONE.outline, floor: THRONE.y,
    way: { x: THRONE.c[0], z: THRONE.c[1] + 15, along: 'x', width: 6 }, why: 'Aldric on his throne deck, at the top of the stack',
    enemies: [{ enemy: 'varn', spawn: { x: ALDRIC[0], y: ALDRIC[1], z: ALDRIC[2], yaw: r3(face(ALDRIC[0], ALDRIC[2], PLANKS.crown.to)) } }] };

  // Sunset through sea haze: a low red-gold sun from the west over the graveyard, the star's gold on the throne.
  const atmosphere = { background: 0xb57e54, fog: 0xa87452, fogDensity: 0.0036,   // (darkening, 2026-12-09) the sunset drawn under storm over the wrecks
    moon: { color: 0xffc888, intensity: 3.0, position: [-80, 30, 40] }, ambient: { color: 0x8a7890, intensity: 1.3 },
    hemi: { sky: 0xd0a078, ground: 0x3a2a24, intensity: 0.7 }, exposure: 0.62, rim: 0xffc070,
    front: { color: 0xd8c8e0, intensity: 0.8 },
    grade: { shadowTint: [0.95, 0.9, 1.08], highlightTint: [1.08, 1.0, 0.88], saturation: 1.1 },
    sky: { zenith: 0x5a6a9a, sun: 0xffb060, sunDir: [-0.85, 0.18, 0.3] }, embers: 0, dust: 0.04,
    surface: { moss: 0.15, grime: 0.45 }, banners: [0x4e1e86, 0xd8a040] };

  // The graveyard: wrecks lying in the surf every way round the stack, and others heaped up it (drawing only).
  const lying = [[-70, 10, 0.6, 30], [95, 30, -1.1, 34], [120, 120, 2.0, 38], [-120, 90, -0.4, 36], [-95, 190, 1.3, 32], [60, 215, 2.6, 40],
    [-40, 240, -2.2, 34], [150, 200, 0.2, 30], [-150, 20, 2.9, 32], [40, -60, 1.6, 28]].map(([x, z, yaw, len], i) => ({
    id: `wt-lying-${i}`, at: [x, z], yaw, len, beam: len * 0.34, deck: 0.4, wreck: true, keel: 3, list: r3((i % 2 ? 1 : -1) * (0.35 + 0.1 * (i % 3))),
    mast: 6 + (i % 4) * 3, mastAt: 0.1, hull: [0x2e241e, 0x3a2a20, 0x26302e][i % 3], wale: 0x4a2a1a, trim: 0x6a6050, castle: 0x2e241e,
    sail: 0x7a6e5a, stripe: 0x5a1a14, flag: 0x1a1414, window: 0x2a1c14, spar: 0x2a1e16, rope: 0x3a2a1c }));
  // jammed into the heap round the throne's rock, bows or sterns up (pitch), out past its foot
  const heaped = [[24, 124, 0.9, 30, 22, 0.5, 0.35], [-26, 86, -0.7, 34, 16, -0.55, -0.3], [28, 80, 2.4, 30, 12, 0.4, 0.4], [-28, 122, 3.6, 32, 14, 0.55, -0.35]]
    .map(([x, z, yaw, len, deck, list, pitch], i) => ({ id: `wt-heap-${i}`, at: [x, z], yaw, len, beam: len * 0.34, deck, wreck: true, keel: 3, list, pitch,
      mast: 8, mastAt: 0.2, hull: 0x2a201a, wale: 0x3a2418, trim: 0x5a5040, castle: 0x2a201a, sail: 0x6a5e4a, stripe: 0x5a1a14, flag: 0x1a1414,
      window: 0x2a1c14, spar: 0x2a1e16, rope: 0x3a2a1c }));

  const start = { x: -6, z: -42 };
  const spotList = SPOTS.map(S => {
    const k = Math.hypot(S.from[0] - S.at[0], S.from[1] - S.at[1]) || 1, ux = (S.from[0] - S.at[0]) / k, uz = (S.from[1] - S.at[1]) / k;
    return { id: S.id, at: S.at, y: S.y, r: S.r, via: S.via, from: S.from.map(r3), shot: [r3(S.at[0] + ux * 9), S.y + 4, r3(S.at[1] + uz * 9)] };
  }).concat([{ id: 'throne', at: [ALDRIC[0], ALDRIC[2]], y: THRONE.y, r: 14, via: [PLANKS.crown.from], from: PLANKS.crown.to, shot: [PLANKS.crown.to[0], THRONE.y + 4, PLANKS.crown.to[1]] }]);
  // (island recipe step 2) the way across as a player walks it: the sandbar, then each deck's way in, across it and out
  const walk = [[start.x, start.z, 1], ...WRECKS.flatMap((W, i) => {
    const inP = i === 0 ? PLANKS.sandbar : PLANKS[WRECKS[i - 1].id], outP = PLANKS[W.id];
    return [[inP.to[0], inP.to[1], W.y], [W.at[0], W.at[1], W.y], [outP.from[0], outP.from[1], W.y]];
  }), [PLANKS.crown.to[0], PLANKS.crown.to[1], THRONE.y], [ALDRIC[0], ALDRIC[2] - 4, THRONE.y]].map(p => p.map(r3));

  return {
    id: 'wreckthrone', layout: 'rooms', alert: true, cull: true, wakeZones: true,
    turns: { at: 1, fighters: 3 },
    name: 'The Wreck Throne',
    description: 'Aldric\'s palace of stacked shipwrecks. His crew will not stay down: finish them where they fall.',
    help: 'Checkpoints save on their own: the sickbay and the crown.',
    wallHeight: 7, gateHeight: 3.2, gateThickness: 0.5,
    atmosphere, rooms, ramps, blocks: [], houses: [], props: [], walk,
    harbour: {
      sea: { y: 0, shallow: 0x7ab0a0, mid: 0x3a7a8c, deep: 0x24506a, foam: 0xf4ece0, mark: 0xf0e0d0, marks: 0.3, centre: [0, 100], size: 1400, fade: [240, 640] },
      far: 900,
      land, bridges: BRIDGES, pieces, pieceColors,
      ships: [...WRECKS.map(W => W.ship), ...heaped, ...lying],
      fires: [[-380, -260, 18, 8]],
      islands: [[-260, 300, 60, 40, 30, 0.6], [280, 160, 50, 36, 24, 0.6], [200, -200, 60, 30, 30, 0.65], [-240, -120, 70, 30, 40, 0.5]],
      clouds: [[-200, 80, 260, 170, 0], [200, 96, 300, 180, 1], [-300, 70, -40, 150, 2], [300, 90, -80, 150, 3]],
      colors: { wall: 0x4a3a30, weed: 0x2e4a3a, coping: 0x6a5a48, rock: 0x3a2c24, rock2: 0x2e241e, rock3: 0x4a3828, grass: 0x4e5a3c,
        plank: 0x7a5a3c, plank2: 0x6a4c32, plank3: 0x86643e, dark: 0x2a1c12, pile: 0x3a2a1a, beam: 0x4a3420, bollard: 0x3a3430, post: 0x4a3420, rope: 0xb89868,
        port: 0x1a120c, boat: 0x5a3e28, boatSeat: 0x8a6440, wheel: 0x6a4428, island: 0x3a3a34, islandTop: 0x4e5a3c,
        charred: 0x2a1e18, charredWale: 0x5a2418, charredDeck: 0x3a2a20, charredSail: 0x3a3028, fireGlow: 0xffa040 },
    },
    start: { ...start, yaw: r3(face(start.x, start.z, PLANKS.sandbar.from)) },
    bonfires: [],
    gated: [...SPOTS.map(zoneOf), bossZone],
    dispersed: [],
    story: {
      boss: 'varn', lantern: 'post',
      par: { time: 1300, damage: 450 },
      twoCheckpoints: true,
      tries: [5, 8],   // tier 4: a step past Frostgate's 4-7
      doors: [{ id: 'wt-to-corvel', x: THRONE.c[0], z: THRONE.c[1] + 15.5, yaw: 0, to: 'emberisle', trigger: [THRONE.c[0] - 1.6, THRONE.c[0] + 1.6, THRONE.c[1] + 14.5, THRONE.c[1] + 16.5] }],
      cutscenes: [
        // The opening: from your shoulder over the graveyard's surf. (pass 455: one shot, STORY.md "How it is told")
        { id: 'wt-opening', at: 'start', then: { goal: [PLANKS.sandbar.from[0], 2.2, PLANKS.sandbar.from[1]] }, shots: [
          { time: 2.8, from: [-10, 4, -52], to: [-9, 4.6, -49], look: [0, 6, 0], lookTo: [10, 10, 40], line: 'The Wreck Throne. Nothing here stays down.' },
        ] },
        // His entrance: as you step off the last gangplank, him at his throne, then closer.
        { id: 'wt-aldric', trigger: upperHalf(PLANKS.crown.outline), then: { goal: [ALDRIC[0], THRONE.y + 3, ALDRIC[2]] }, shots: [
          { time: 2.4, from: [PLANKS.crown.mid[0], THRONE.y + 3, PLANKS.crown.mid[1]], to: [PLANKS.crown.to[0], THRONE.y + 3.4, PLANKS.crown.to[1]],
            look: [ALDRIC[0], THRONE.y + 3.5, ALDRIC[2]], lookTo: [ALDRIC[0], THRONE.y + 4, ALDRIC[2]], line: 'Every wound closes. Mine too.' },
        ] },
        // His fall: round him as he goes down, then the way off the throne deck (the door at its back).
        { id: 'wt-end', at: 'end', delay: 0.3, then: { goal: [THRONE.c[0], THRONE.y + 1.2, THRONE.c[1] + 15.5] }, shots: [
          { time: 2.6, around: 'wt-throne', fall: 0.3, from: [THRONE.c[0] + 12, THRONE.y + 7, THRONE.c[1] - 6], to: [THRONE.c[0] + 10, THRONE.y + 6, THRONE.c[1] - 5],
            look: [THRONE.c[0], THRONE.y + 2.4, THRONE.c[1]], lookTo: [THRONE.c[0], THRONE.y + 1, THRONE.c[1]] },
        ] },
      ],
    },
    spots: spotList,
  };
})();
STORY_LEVELS.push(WRECKTHRONE);
// (pass 504, R5) Varn's boss arena for Boss Rush (alone and online) and Practice (RUSH.arenas in js/data/rush.js): the
// sea wharf's deck and rails on ARENA's own bounds, under the storm's dusk, with a graveyard of shipwrecks, canted masts
// and ribs, and a stormy sea-fort's ramparts about it. No `story`. Every box and prop sits outside the ring (|x| > 18
// or |z| > 13, and clear of the walls). `boxes`: [centre x, base y, centre z, w, h, d, colour, glow?].
const WRECKTHRONE_BACKDROP = (() => {
  const C = WRECKTHRONE.harbour.colors, SEA_Y = -1.6, TOP = -0.05, B = [], P = [];
  const block = (cx, cz, w, d, c, h = null, y = SEA_Y) => B.push([cx, y, cz, w, h === null ? TOP - SEA_Y : h, d, c]);
  block(0, 15.6, 48, 2.8, C.coping); block(0, -15.6, 48, 2.8, C.coping);             // the sunken shore either side of the deck
  block(21.6, 0, 4.8, 28.4, C.coping); block(-21.6, 0, 4.8, 28.4, C.coping);
  const hulk = (x, z, w, d, c, lean) => {                                             // a wreck: its hull in the sea, a mast canted on it, ribs
    B.push([x, SEA_Y, z, w, 2.2, d, c]);
    for (let i = 0; i < 4; i++) B.push([x + lean * i * 0.5, 0.6 + i * 2.2, z, 0.5, 2.2, 0.5, C.beam]);
    for (let k = -1; k <= 1; k++) B.push([x + k * 0.9, SEA_Y + 0.6, z, 0.25, 2.2, d - 0.6, C.rope]);   // ribs along the hull
  };
  hulk(-23, 9, 3, 12, C.plank2, 0.8); hulk(26, -8, 3.4, 11, C.plank3, -0.6); hulk(-22, -14, 2.8, 8, C.plank, 0.5);
  for (let z = -12; z <= 12; z += 4) { B.push([22.5, SEA_Y, z, 2.6, 5.2 - SEA_Y, 2.4, C.rock]); B.push([22.5, 5.2, z, 1.1, 0.8, 1.1, C.rock2]); }   // the sea-fort's rampart, crenelled
  block(-22.5, -4, 2.6, 6, C.rock, 3.8); B.push([-22.5, 2.2, -4, 1.2, 0.8, 1.2, C.rock2]);                                                   // a broken tower of it
  B.push([-22.5, 2.9, -4, 0.5, 0.5, 0.5, C.fireGlow, true]); B.push([22.5, 5.6, -4, 0.5, 0.5, 0.5, C.fireGlow, true]);                              // torches on the tower and the rampart
  P.push({ kind: 'beachedBoat', x: 20.5, z: 11, yaw: 0.3 }, { kind: 'cannon', x: -20.5, z: 12, yaw: Math.PI / 2 },
    { kind: 'nets', x: -20.5, z: -11, yaw: 0 }, { kind: 'heap', x: 19.5, z: -16, yaw: 0.4 });
  return { boxes: B, props: P };
})();
// The sea wharf is ARENA (js/levels/arena.js), loaded before this file in the page; a test that loads this file alone
// has no ARENA, so its boss arena is left out there.
if (typeof ARENA !== "undefined") {
  const WRECKTHRONE_BOSS_ARENA = (({ bonfires, ...arena }) => ({
    ...arena, id: 'wreckthrone-boss-arena', name: 'Wreck Throne, the graveyard',
    description: 'Varn\'s island: the sea wharf\'s deck and rails among the wrecks, with the sea-fort\'s ramparts about it.',
    help: 'The sea wharf\'s deck and rails, with Wreck Throne\'s wrecks, canted masts and sea-fort ramparts about it, under a stormy sky.',
    atmosphere: WRECKTHRONE.atmosphere, bonfires: [], dispersed: [], backdrop: WRECKTHRONE_BACKDROP,
  }))(ARENA);
  STORY_LEVELS.push(WRECKTHRONE_BOSS_ARENA);
}

late.register({ get WRECKTHRONE() { return WRECKTHRONE; }, get WRECKTHRONE_BACKDROP() { return WRECKTHRONE_BACKDROP; } });
export { WRECKTHRONE, WRECKTHRONE_BACKDROP };
