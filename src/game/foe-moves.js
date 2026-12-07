// Moved from js/foe-moves.js by tools/migrate/to-modules.mjs.
import { angDiff, clamp, rand, turnToward } from './helpers.js';
import { CONFIG } from './config.js';
import { ES } from './states.js';
import { events } from './events.js';
import { late } from './late.js';
// Foe movement as data (pass 374, PLAN S5: "foe behaviour becomes data"). A foe's def opts into building blocks under
// `moves`; nothing here names a foe. Each block is checked in js/validate.js (`Enemy "<id>": moves ...`).
//
//   moves: {
//     approach: { style, ... }   how it moves while it fights (CHASE, not striking):
//       walk                       the default: closes to its hold distance, circles to its place (Enemy.holdVelocity)
//       stalk  { speed, burst }    walks in at `speed` times its own, then comes in at `burst` times when it steps in
//       dart   { speed, time, rest, side }   bursts of `speed` m/s for `time` s, standing `rest` [min, max] s between;
//                                  each burst mixes in (toward its hold distance) and sideways (`side` 0..1 of it),
//                                  mostly the other side from the last (a zig-zag, now and then the same way twice)
//       sidestep { speed }         only ever moves sideways to its own body (a crab), `speed` m/s, circling the player
//                                  and closing in that way; its strike ready and the player near, it squares up
//                                  and comes straight in to strike
//       circle { speed, flip }     always orbits the player at its hold distance, `speed` times its own, turning back
//                                  every `flip` [min, max] s
//       still                      never takes a step: turns and strikes where it stands (and stays where it was left)
//     pounce { min, max, chance, rest }   between `min` and `max` m from the player it springs in a leap that lands it
//                                  just inside its shortest reach, `chance` per second, at most every `rest` s; it
//                                  strikes as it lands
//     flank  { at, weight }        works round the player toward `at` rad from where the player faces (PI: behind,
//                                  PI / 2: the side), `weight` 0..1 of its speed
//     pack   { weight }            foes of its own kind fighting together spread evenly round the player (two take
//                                  opposite sides), `weight` 0..1 of its speed
//     hide   { as, near, rise }    hidden until the player comes within `near` m (or strikes it): `buried` under the
//                                  floor, unseen and untouchable, bursting up with a hop over `rise` s; `still` stood
//                                  as part of the place (a statue, a mushroom), no zone alert stirs it. It hides again
//                                  once it has gone home.
//     raise  { range, speed, time }   (pass 436, the Wreck Throne's Surgeon) while one of its own fight lies mending (a
//                                  zone member's `rise`, Enemy.fallMending) within `range` m, it goes to the body at `speed`
//                                  times its own and, stood over it `time` s unstruck, stands it up at once (Enemy.riseNow)
//     watch  { below, still, moving }   (pass 433, Aleix's Aurel: what holds still turns to gold) it moves at `still` times
//                                  its pace while the player stands still (slower than `below` m/s), `moving` times while he
//                                  moves: Aurel's Gilded Guard creaks forward while you run and rushes the moment you stop
//     riot   { prey, dmg }        (pass 387) whom it goes for in a riot (a zone's `riot`, js/riot.js): `nearest`, `weakest`
//                                  (whoever is losing: the lowest share of its bar) or `strongest` (the biggest bar);
//                                  `dmg` (pass 456) times the damage of its blows on rivals there (default 1)
//   }
//
// Note 12 (VISION, Aleix 2026-12-05: "push you back through attacks, danger, them parrying, blocking, not by moving
// centimeters out"): no block here moves a foe outward from the player. Closing in, round and across only.
const FoeMoves = (() => {
  const STYLES = ['walk', 'stalk', 'dart', 'sidestep', 'circle', 'still'];
  const HIDES = ['buried', 'still'];
  const style = e => (e.def.moves && e.def.moves.approach && e.def.moves.approach.style) || 'walk';

  // Placed: a hiding foe starts hidden (a buried one lying under the floor, DORMANT; a still one stood IDLE).
  function setup(e) {
    const H = e.def.moves && e.def.moves.hide;
    e.dartLeft = 0; e.dartRest = 0; e.dartIn = 0; e.dartSide = 0; e.pounceRest = 0; e.pouncing = false;
    e.circleTurn = 0;
    // `still` never walks a patrol or leaps from a lurk: it stands where it was put
    if (style(e) === 'still' && !e.training && (e.state === ES.PATROL || e.state === ES.LURK)) e.state = e.home.state = ES.IDLE;
    if (!H || e.training) { e.hiding = false; return; }
    const s = H.as === 'buried' ? ES.DORMANT : ES.IDLE;
    e.hiding = true; e.state = s; e.home.state = s;
  }
  // Under the floor: not drawn (Game's draw loop) and no blow reaches it (Enemy.invulnerable). Read from the state, so
  // a client drawing the server's foe agrees.
  const buried = e => !!(e.def.moves && e.def.moves.hide && e.def.moves.hide.as === 'buried' && e.state === ES.DORMANT && e.alive());
  // Each step while it hides: true while it stays hidden (the caller runs no state). The player near (seen or not: it
  // feels the steps) brings it out.
  // `near`: the player is within its `near` m and one it could fight (alive, on its level, in its arena, no wall between).
  function keepHidden(e, near) {
    if (!e.hiding) return false;
    if (e.state !== ES.DORMANT && e.state !== ES.IDLE) { e.hiding = false; return false; }
    if (!near) { e.vx = e.vz = 0; return true; }
    reveal(e);
    return false;
  }
  // Out it comes: a buried one bursts up (RISE, a hop), a still one turns to fight.
  function reveal(e) {
    if (!e.hiding) return;
    const H = e.def.moves.hide;
    e.hiding = false;
    if (H.as === 'buried') { e.setState(ES.RISE); e.vy = Math.sqrt(2 * CONFIG.gravity * 0.6); }
    else e.setState(ES.CHASE);
    e.cooldown = Math.min(e.cooldown, e.def.cooldown[0]);
    events.emit('foeReveal', { enemy: e, as: H.as });
  }
  // Home again after a fight: it hides once more.
  function home(e) { if (e.def.moves && e.def.moves.hide && !e.training) e.hiding = true; }
  // RISE for a buried one runs `rise` s, not CONFIG.enemy.riseTime.
  const riseTime = e => (e.def.moves && e.def.moves.hide && e.def.moves.hide.as === 'buried' && e.def.moves.hide.rise) || CONFIG.enemy.riseTime;

  // Its turn bearing toward `bearing` (rad, from the player) as a velocity along the circle round the player, in m/s.
  function toward(e, player, bearing, weight, dist, out) {
    const a = Math.atan2(e.x - player.x, e.z - player.z), k = clamp(angDiff(bearing, a) * dist * 0.6, -1, 1) * weight * e.def.speed;
    out[0] += Math.cos(a) * k; out[1] += -Math.sin(a) * k;
  }
  // Nothing outward: the part of (vx, vz) leading away from the player is dropped (note 12).
  function inward(e, player, v) {
    const dx = e.x - player.x, dz = e.z - player.z, d = Math.hypot(dx, dz) || 1, o = (v[0] * dx + v[1] * dz) / d;
    if (o > 0) { v[0] -= o * dx / d; v[1] -= o * dz / d; }
    return v;
  }
  const V = [0, 0];
  // A step along an arc round the player: `inn` m/s in toward them, `side` m/s round them (+: the bearing grows). The
  // velocity that lands it on the arc after `dt` (a straight step along the tangent would drift it outward).
  function arc(e, player, dist, a, inn, side, dt, out) {
    // (pass 407) the arc runs round the bodies' true distance: `dist` is less a riot prey's pad (js/riot.js pad, the reach
    // to a wider body), and aimed at that, every step pulled the foe in by the pad (25-40 m/s into its prey)
    dist = Math.hypot(e.x - player.x, e.z - player.z);
    const r = Math.max(0.3, dist - inn * dt), b = a + side * dt / Math.max(0.3, dist);
    out[0] = (player.x + Math.sin(b) * r - e.x) / dt; out[1] = (player.z + Math.cos(b) * r - e.z) / dt;
    // (pass 407) and never faster than the move itself (a net under the above: Hook Rock's riots slid a Turnkey and two
    // darting Bolters along the Gale Walls at 40 m/s, off its sea side).
    const top = Math.hypot(inn, side), v = Math.hypot(out[0], out[1]);
    if (v > top && v > 0) { out[0] *= top / v; out[1] *= top / v; }
    return out;
  }

  // CHASE, not striking: the wanted velocity [x, z] from the walk's (tx, tz) and its blocks. May begin a pounce.
  function chase(e, player, dist, dt, tx, tz) {
    const M = e.def.moves, A = M.approach, s = style(e), want = e.holdDistance();
    if (M.raise && raise(e, dt)) return V;
    e.pounceRest = Math.max(0, e.pounceRest - dt);
    if (M.pounce && s !== 'still' && pounce(e, player, dist, dt)) { V[0] = e.vx; V[1] = e.vz; return V; }
    const a = Math.atan2(e.x - player.x, e.z - player.z), rx = Math.sin(a), rz = Math.cos(a), ux = Math.cos(a), uz = -Math.sin(a);
    // Where round the player it works toward (`flank`: the player's side or back, the nearer way; `pack`: its place in
    // its kind spread evenly round the player, in a fixed order), or null.
    let goal = null;
    if (M.flank && player.yaw !== undefined) {
      const b1 = player.yaw + M.flank.at, b2 = player.yaw - M.flank.at, now = Math.atan2(e.x - player.x, e.z - player.z);
      goal = Math.abs(angDiff(b1, now)) < Math.abs(angDiff(b2, now)) ? b1 : b2;
    } else if (M.pack) {
      let n = 0, i = 0, lead = null;
      for (const o of late.crowd.enemies) {
        if (o.baseDef.id !== e.baseDef.id || !o.alive() || o.asleep || o.state === ES.EXECUTED || !o.fightingPlayer()) continue;
        if (!lead) lead = o;
        if (o === e) i = n;
        n++;
      }
      if (n > 1 && lead !== e) goal = Math.atan2(lead.x - player.x, lead.z - player.z) + i * 2 * Math.PI / n;
    }
    V[0] = tx; V[1] = tz;
    if (s === 'still') { V[0] = V[1] = 0; return V; }
    if (s === 'stalk') { const k = e.stepIn ? A.burst : A.speed; V[0] *= k; V[1] *= k; }
    else if (s === 'dart') {
      // A burst holds its share in and to its side, taken round the player each step (an arc, not a straight line
      // that would carry it outward past the player).
      if (e.dartLeft <= 0 && (e.dartRest -= dt) <= 0) {   // a new dart: in toward its hold distance (all the way, stepping in), and to one side
        const to = e.stepIn ? e.attackReach.short : want, inn = dist > to ? Math.min(1, (dist - to) / 2) : 0;
        const off = goal === null ? 0 : angDiff(goal, a), side = (Math.abs(off) > 0.3 ? Math.sign(off) : (Math.sign(e.dartSide) || 1) * (Math.random() < 0.8 ? -1 : 1)) * A.side * (e.stepIn ? 0.4 : 1), l = Math.hypot(inn, side) || 1;
        e.dartIn = inn / l; e.dartSide = side / l; e.dartLeft = A.time; e.dartRest = rand(A.rest[0], A.rest[1]);
      }
      if (e.dartLeft > 0) {
        e.dartLeft -= dt;
        const inn = dist > (e.stepIn ? e.attackReach.short : want) ? e.dartIn : 0;   // there: no further in
        arc(e, player, dist, a, inn * A.speed, e.dartSide * A.speed, dt, V);
        e.vx = V[0]; e.vz = V[1];   // a burst: full speed at once, held on its arc
        if (e.dartLeft <= 0) { e.vx = e.vz = 0; V[0] = V[1] = 0; }   // and it stops dead
      } else { V[0] = V[1] = 0; }
    } else if (s === 'circle' || s === 'sidestep') {
      const sp = s === 'circle' ? e.def.speed * A.speed : A.speed;
      if (goal !== null && Math.abs(angDiff(goal, a)) > 0.3) e.circleDir = Math.sign(angDiff(goal, a));   // the way to its goal
      else if ((e.circleTurn -= dt) <= 0) { e.circleDir = -e.circleDir; e.circleTurn = A.flip ? rand(A.flip[0], A.flip[1]) : rand(2, 4); }
      const inn = dist > want ? Math.min(1, (dist - want) * 0.8) : 0;
      if (s === 'sidestep' && e.cooldown <= 0 && dist <= e.attackReach.close + CONFIG.ai.commitReach + 0.5) { if (e.crabbing) { e.crabbing = false; e.vx = e.vz = 0; } return inward(e, player, V); }   // its strike ready: it stops dead, squares up and comes straight in
      const l = Math.hypot(inn, 1);
      arc(e, player, dist, a, inn * sp / l, e.circleDir * sp / l, dt, V);
      if (s === 'sidestep') {   // its side leads: the body turns square to its way, its front to the player's side
        const way = Math.atan2(V[0], V[1]), face = Math.atan2(-rx, -rz);
        const y1 = way + Math.PI / 2, y2 = way - Math.PI / 2;
        const yaw = Math.abs(angDiff(y1, face)) < Math.abs(angDiff(y2, face)) ? y1 : y2;
        // CHASE's own turn to the player would fight this one: it turns on from where it turned last step
        const from = e.crabbing && Math.abs(e.stateTime - dt - e.crabAt) < 1e-6 ? e.crabYaw : e.yaw;
        e.yaw = e.crabYaw = turnToward(from, yaw, e.def.turnRate * 3 * dt);   // quick on its feet: it keeps square as it circles
        e.crabbing = true; e.crabAt = e.stateTime;
        e.vx = V[0]; e.vz = V[1];   // quick feet: no slow build-up or slide, it scuttles
      }
    }
    if (goal !== null) toward(e, player, goal, M.flank ? M.flank.weight : M.pack.weight, dist, V);
    if (M.watch) { const k = Math.hypot(player.vx || 0, player.vz || 0) < M.watch.below ? M.watch.still : M.watch.moving; V[0] *= k; V[1] *= k; }   // (pass 433)
    return inward(e, player, V);
  }
  // (pass 436) `raise`: to the nearest of its own fight lying mending, and over it; true while it goes to one (V its velocity).
  function raise(e, dt) {
    const R = e.def.moves.raise;
    let to = null, best = R.range;
    for (const k of e.kin || []) if (k !== e && k.mending && k.alive()) { const d = Math.hypot(k.x - e.x, k.z - e.z); if (d < best) { best = d; to = k; } }
    if (!to) { e.raiseT = 0; e.raiseOf = null; return false; }
    if (to !== e.raiseOf) { e.raiseT = 0; e.raiseOf = to; }   // (review) a new body starts its own raising
    e.yaw = turnToward(e.yaw, Math.atan2(to.x - e.x, to.z - e.z), e.def.turnRate * dt);
    if (best > CONFIG.enemy.raiseReach) {
      const k = e.def.speed * R.speed / best; V[0] = (to.x - e.x) * k; V[1] = (to.z - e.z) * k; e.raiseT = 0;
      return true;
    }
    V[0] = V[1] = 0; e.vx = e.vz = 0;
    if ((e.raiseT += dt) >= R.time) { e.raiseT = 0; to.riseNow(); events.emit('foeRaised', { enemy: to, by: e }); }
    return true;
  }
  // A pounce: a leap that lands it just inside its shortest reach, facing the player.
  function pounce(e, player, dist, dt) {
    const P = e.def.moves.pounce;
    if (e.pounceRest > 0 || dist < P.min || dist > P.max || !e.grounded || Math.random() >= P.chance * dt) return false;
    if (Math.abs(angDiff(Math.atan2(player.x - e.x, player.z - e.z), e.yaw)) > 0.6) return false;   // only one it faces
    const far = Math.max(0, dist - Math.max(0.6, e.attackReach.short * 0.8)), g = CONFIG.gravity, T = Math.max(0.35, Math.min(0.8, far / 9));
    const dx = (player.x - e.x) / dist, dz = (player.z - e.z) / dist;
    e.vy = g * T / 2; e.vx = dx * far / T; e.vz = dz * far / T;
    e.yaw = Math.atan2(dx, dz); e.pounceRest = P.rest; e.pouncing = true; e.stepIn = false;
    e.setState(ES.LEAP);
    events.emit('foePounce', { enemy: e, time: T });
    return true;
  }
  // Out of a pounce's leap: it stops where it lands and strikes at once.
  function landed(e) { if (e.pouncing) { e.pouncing = false; e.cooldown = 0; e.vx = e.vz = 0; } }
  // Searching or going home: a still one never walks (home is where it stands).
  function stays(e) { return style(e) === 'still'; }

  return { STYLES, HIDES, setup, buried, keepHidden, reveal, home, riseTime, chase, landed, stays, style };
})();

late.register({ get FoeMoves() { return FoeMoves; } });
export { FoeMoves };
