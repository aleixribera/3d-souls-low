// Moved from js/lamp-light.js by tools/migrate/to-modules.mjs.
import { CONFIG } from './config.js';
import { events } from './events.js';
import { late } from './late.js';
// ============================================================================
// Lamp light (pass 447, PLAN S5; docs/story/starspire-progress.md "The one big idea: only the light is real")
// ============================================================================
// Foes of mirror-glass, solid only where a lamp's beam falls on them. Nothing here names a level or a foe; content
// opts in:
//   - a level's gated zone:  lamps: [{ at: [x, z], y, turn, width, reach, face?, arc?, arms? }]   the lamps that light
//       its fight, each a beam (or `arms` beams, evenly round) from its lens at (x, y, z):
//       turn   rad/s it sweeps;  width  rad the beam spans;  reach  m it lights;
//       face   bearing (atan2(x, z)) it starts at, or, with `arc`, the middle of its swing;
//       arc    rad: it swings back and forth across `arc` round `face` (a searchlight over a ledge), at `turn` rad/s
//              through the middle; unset, it turns round and round (a lighthouse);
//       arms   beams round its lens (1 if unset), evenly spaced.
//   - a foe's def:  glass: true   a reflection: a blow lands on it only while a light falls on it; out of every light
//                   its blows still come (countered, it still reels), but the player's ring off it, harmless (Enemy.takeHit);
//                   glass: { carry: { width, reach } }   a reflection that carries its own lamp, a beam before it along
//                   its facing: any reflection of its zone inside that beam is lit, and so is it, to a blow struck from
//                   inside its beam (its front); from behind it is glass.
// Every lamp of a level turns on one clock from the level's start (`time`), so where a beam points is the same for
// everyone: the server (js/lobby-sim.js) and each browser step it, and the server sends its clock on every
// CONFIG.lamps.sync s (`lamps` event; multiplayer.js present). A boss is never glass.
// Events: glassGlance { enemy, x, y, z } (a blow rang off a reflection in the dark), lamps { time } (the clock, to sync).
const lampLight = (() => {
  let time = 0, since = 0, zonesSeen = null, anyLamps = false, slack = 0;
  const TAU = Math.PI * 2;
  const wrap = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
  // The bearing of lamp L's beam `k` now.
  function bearing(L, k = 0) {
    const f = L.face || 0;
    const a = L.arc ? f + (L.arc / 2) * Math.sin(L.turn * time / (L.arc / 2)) : f + L.turn * time;
    return a + k * TAU / (L.arms || 1);
  }
  // Whether a body at (x, z) of radius r stands in a beam from (ax, az) pointing `b`, `w` rad wide, `reach` m long.
  function inBeam(ax, az, b, w, reach, x, z, r) {
    const dx = x - ax, dz = z - az, d = Math.hypot(dx, dz);
    if (d > reach + r) return false;
    if (d < r + 0.5) return true;   // at the lens itself
    return Math.abs(wrap(Math.atan2(dx, dz) - b)) <= w / 2 + Math.atan2(r, d);
  }
  function litByLamp(L, x, z, r) {
    const w = L.width + 2 * Math.abs(L.turn) * slack;
    for (let k = 0; k < (L.arms || 1); k++) if (inBeam(L.at[0], L.at[1], bearing(L, k), w, L.reach, x, z, r)) return true;
    return false;
  }
  const carryOf = e => e.def.glass && e.def.glass.carry;
  // (pass 447, owner) a beam leaves a foe real for LINGER s: a blow still lands that long after the light has gone
  const LINGER = 1.2;
  const lingering = e => e.lampLitAt != null && time >= e.lampLitAt && time - e.lampLitAt <= LINGER;
  const zoneOf = (game, e) => (game && game.zones && e.zone ? game.zones.find(q => q.id === e.zone) : null);

  return {
    reset() { time = 0; since = 0; },
    // The server judges a browser's claim a little behind the beam that browser drew (its clock came a trip late, the
    // claim takes another): it widens every lamp by what the lamp turns in `s` s (lobby-sim sets CONFIG.lamps.lag).
    set slack(s) { slack = Math.max(0, s || 0); },
    get slack() { return slack; },
    get time() { return time; },
    get linger() { return LINGER; },
    // Whether level `game` has lamps anywhere (Game.update steps the clock then).
    on(game) {
      if (!game || game.kind !== 'level' || !game.zones) return false;
      if (game.zones !== zonesSeen) { zonesSeen = game.zones; anyLamps = game.zones.some(z => Array.isArray(z.lamps) && z.lamps.length); }
      return anyLamps;
    },
    // Steps the lamps' clock; the host that owns the fight tells the clock on every CONFIG.lamps.sync s.
    update(game, dt, tell = false) {
      time += dt;
      this.refresh(game);
      if (tell && (since += dt) >= CONFIG.lamps.sync) { since = 0; events.emit('lamps', { time }); }
    },
    // (pass 447, owner) each step, a foe a lamp falls on keeps the moment: it stays real for LINGER s after the beam leaves
    refresh(game) {
      if (!game || !game.enemies) return;
      for (const e of game.enemies) if (e.def && e.def.glass && !e.isBoss() && this.litNow(e, game, null)) e.lampLitAt = time;
    },
    // A browser playing with friends takes the server's clock (its own steps between).
    present(d) { if (d && Number.isFinite(d.time)) time = d.time; },
    bearing,
    // Whether reflection `e` can be hurt now by a blow from `from` (a body or a point; null: any light will do).
    // Anything not glass always can, and so can glass with no light left to wait for (its zone has no lamps and its
    // carrier has fallen, or it stands in no zone): the fight can always be won.
    lit(e, game, from) {
      if (!e.def.glass || e.isBoss()) return true;
      return this.litNow(e, game, from) || lingering(e);
    },
    // Whether a lamp (or a carrier) falls on `e` this instant, without the linger.
    litNow(e, game, from) {
      if (!e.def.glass || e.isBoss()) return true;
      const r = e.bodyRadius || e.radius || 0.5, z = zoneOf(game, e);
      let light = !!(z && z.lamps && z.lamps.length);
      if (light) for (const L of z.lamps) if (litByLamp(L, e.x, e.z, r)) return true;
      if (game && game.enemies) for (const c of game.enemies) {
        const C = carryOf(c);
        if (!C || !c.alive() || c.zone !== e.zone) continue;
        light = true;
        if (c === e) { if (from && inBeam(c.x, c.z, c.yaw, C.width, C.reach, from.x, from.z, 0.4)) return true; }
        else if (inBeam(c.x, c.z, c.yaw, C.width, C.reach, e.x, e.z, r)) return true;
      }
      return !light;
    },
    // For the view and tests: every beam near (x, z) within `range` m: calls fn(x, y, z, bearing, width, reach, carrier).
    beams(game, x, z, range, fn) {
      if (!game || !game.zones) return;
      for (const q of game.zones) {
        if (!q.lamps) continue;
        for (const L of q.lamps) {
          if (Math.hypot(L.at[0] - x, L.at[1] - z) > range + L.reach) continue;
          for (let k = 0; k < (L.arms || 1); k++) fn(L.at[0], L.y, L.at[1], bearing(L, k), L.width, L.reach, null, L);
        }
      }
      for (const c of game.enemies || []) {
        const C = carryOf(c);
        if (C && c.alive() && Math.hypot(c.x - x, c.z - z) < range + C.reach) fn(c.x, c.y + (C.y ?? 2.4), c.z, c.yaw, C.width, C.reach, c, null);
      }
    },
  };
})();

late.register({ get lampLight() { return lampLight; } });
export { lampLight };
