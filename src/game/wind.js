// Moved from js/wind.js by tools/migrate/to-modules.mjs.
import { CONFIG } from './config.js';
import { ES, PS } from './states.js';
import { events } from './events.js';
import { FoeMoves } from './foe-moves.js';
import { late } from './late.js';
// ============================================================================
// The wind (pass 432; docs/story/guststrait-progress.md "The one big idea: the wind"): a level's gusts
// ============================================================================
// A level's `wind` blows in gusts from a direction that changes gust to gust. Each gust is told first (CONFIG.wind.tell
// s: the windmills swing round to it and spin up, streaks run downwind; js/wind-view.js), then blows, rising, holding
// and falling. While it blows every body is pushed downwind:
//   - the player (and every ally) by CONFIG.wind.player of `push`: added to his own movement, so it never carries
//     him over an edge (integrateBody's `wx`, `wz`, stopped at the brink as a walk is);
//   - a foe on its feet the same, by its def's `wind.catch` (1 if unset; 0: anchored), stopped at the brink;
//   - a foe that is loose (staggered, stunned, knocked down, reeling from a parry) is blown as a knock (`kx`, `kz`,
//     `fling` m/s each second), which no brink stops: over an open edge it falls into the water. A def's `wind.topple`
//     (0-1) keeps it reeling that share longer while the gust blows (tall men on stilts);
//   - a def's `wind.ride` (0-2): it runs that much faster with the wind behind it (the Kite Runner).
// A boss is never moved. An attack's `wind: 'call'` (the Weathervane's horn) turns the next gust to blow from the foe at
// the one it faces, told through the attack's wind-up and blowing as it strikes.
// Level data (checked in js/validate.js): wind: { calm: [min, max] s between gusts, gust: [min, max] s a gust blows,
// push m/s, fling m/s², first: s before the first gust's tell, dirs: [rad, ...] the gusts blow toward (else any),
// seed }. Directions are bearings (atan2(x, z)): the wind blows toward (sin d, cos d).
// Run where a fight is simulated: Game.update alone; lobby-sim's levelStep with friends, whose browsers each push their
// own player from the gusts the server sends (`present`, `mine`). Emits `wind` ({ phase, dir, time }) as each phase starts.
const wind = (() => {
  let on = null, S = null, rng = 1;
  const NONE = Object.freeze({});
  const rnd = () => { rng = (rng * 1103515245 + 12345) % 2147483648; return rng / 2147483648; };
  const between = ([a, b]) => a + (b - a) * rnd();
  // A level (re)started: its wind from the start (its first calm), the same gusts every time.
  function reset(level) {
    on = level || null;
    const W = on && on.wind;
    if (!W) { S = null; return; }
    rng = ((W.seed ?? 7) * 2654435761) % 2147483647 || 1;
    S = { phase: 'calm', left: W.first ?? between(W.calm), dir: W.dirs ? W.dirs[0] : 0, length: 0, time: 0, s: 0, called: null, sync: 0 };
  }
  const pick = W => W.dirs ? W.dirs[Math.floor(rnd() * W.dirs.length) % W.dirs.length] : rnd() * Math.PI * 2;
  // The gust's strength this step, 0-1: rising over CONFIG.wind.rise s, holding, falling over its last CONFIG.wind.fall s.
  const strength = () => {
    if (!S || S.phase !== 'gust') return 0;
    const C = CONFIG.wind, t = S.length - S.left;
    return Math.max(0, Math.min(1, t / C.rise, S.left / C.fall));
  };
  function enter(phase, W, o = {}) {
    S.phase = phase; S.time = 0;
    if (phase === 'tell') { S.dir = o.dir ?? pick(W); S.left = o.tell ?? CONFIG.wind.tell; S.called = o.by || null; }
    else if (phase === 'gust') { S.length = S.left = between(W.gust); }
    else { S.left = between(W.calm); S.called = null; }
    tellAll();
  }
  // Its state to whoever listens (the lobby sends it on: as each phase starts, and every CONFIG.wind.sync s, so a
  // browser that joins or reloads mid-gust pushes its player with the server's gust)
  function tellAll() { S.sync = 0; if (typeof events !== 'undefined') events.emit('wind', { phase: S.phase, dir: S.dir, time: S.left, length: S.length, at: S.time, by: S.called }); }
  // The Weathervane's horn: the wind turns to blow from `e` toward its facing, told for `tell` s, then blows.
  function call(e, tell) {
    if (!S || !on || !on.wind) return;
    enter('tell', on.wind, { dir: e.yaw, tell, by: e });
  }
  const loose = e => e.state === ES.STAGGER || e.state === ES.HURT || e.state === ES.PARRIED || e.downFor > 0;
  const still = e => !e.alive() || e.state === ES.EXECUTED || e.state === ES.DORMANT || e.netExec || (typeof FoeMoves !== 'undefined' && FoeMoves.buried(e));
  // Push one ally (a player) for this step: his own movement plus the wind, stopped at the brink by integrateBody.
  function pushAlly(b, s, dx, dz, push) {
    const k = b.alive() && b.state !== PS.EXECUTE && b.state !== PS.HELD ? push * CONFIG.wind.player * s : 0;
    b.wx = dx * k; b.wz = dz * k;
  }
  function step(level, enemies, allies, dt) {
    if (on !== level) reset(level);
    const W = level && level.wind;
    if (!S || !W) return;
    S.left -= dt; S.time += dt; S.sync += dt;
    // a foe's horn (`wind: 'call'`) turns the wind as its wind-up starts
    for (const e of enemies) {
      const a = e.attack;
      if (e.state === ES.WINDUP && a && a.wind === 'call' && e.windCall !== a) { e.windCall = a; call(e, Math.max(0.3, (a.hits[0].startup || 0.8) / (e.tellRate ? Math.max(0.2, e.tellRate()) : 1))); }
      else if (e.state !== ES.WINDUP && e.state !== ES.ACTIVE) e.windCall = null;
    }
    if (S.left <= 0) enter(S.phase === 'calm' ? 'tell' : S.phase === 'tell' ? 'gust' : 'calm', W);
    else if (S.sync >= CONFIG.wind.sync) tellAll();
    const s = S.s = strength(), dx = Math.sin(S.dir), dz = Math.cos(S.dir);
    for (const b of allies || []) pushAlly(b, s, dx, dz, W.push);
    for (const e of enemies) {
      e.wx = e.wz = 0;
      e.overKerb = loose(e) && !e.isBoss() && !still(e);   // a kerb that lets foes (`railLets`) lets this one over now
      if (s <= 0 || e.isBoss() || still(e)) continue;
      const D = e.def.wind || NONE, c = D.catch ?? 1;
      if (c <= 0) continue;
      if (loose(e)) {
        e.kx += dx * W.fling * c * s * dt; e.kz += dz * W.fling * c * s * dt;
        if (D.topple && e.state === ES.STAGGER) e.stateTime -= dt * D.topple * s;   // reels the longer while the gust blows
      } else {
        let k = W.push * c * s;
        if (D.ride) { const v = Math.hypot(e.vx, e.vz), along = v > 0.1 ? (e.vx * dx + e.vz * dz) / v : 0; if (along > 0) k += v * D.ride * along * s; }
        e.wx = dx * k; e.wz = dz * k;
      }
    }
  }
  // With friends: this browser's player, from the gusts the server sends (`present`), between its frames.
  function present(level, d) {
    if (on !== level) reset(level);
    if (!S || !level || !level.wind) return;
    S.phase = d.phase; S.dir = d.dir; S.time = d.at || 0; S.left = d.time; S.length = d.length ?? d.time;
  }
  function mine(dt, player) {
    if (!S || !on || !on.wind) return;
    S.left -= dt; S.time += dt;
    if (S.phase === 'gust' && S.left <= 0) S.phase = 'calm';
    S.s = strength();
    pushAlly(player, S.s, Math.sin(S.dir), Math.cos(S.dir), on.wind.push);
  }
  // The view's read (js/wind-view.js): the phase, the direction, how far into it, the strength now.
  const view = () => S;
  // The world held (the player's death slowing it): nothing blows meanwhile.
  function calm(enemies) { for (const e of enemies) e.wx = e.wz = 0; }
  return { step, call, reset, present, mine, view, strength, calm };
})();

late.register({ get wind() { return wind; } });
export { wind };
