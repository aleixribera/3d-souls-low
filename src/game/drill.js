// Moved from js/drill.js by tools/migrate/to-modules.mjs.
import { angDiff, turnToward } from './helpers.js';
import { ES } from './states.js';
import { events } from './events.js';
import { late } from './late.js';
// ============================================================================
// Drill (pass 431, PLAN S5; docs/story/frostgate-progress.md "The big idea"): a fight whose foes march and strike as
// ranks on a caller's count. Nothing here names a level or a foe; content opts in:
//   - a level's gated zone:  drill: { beat, count, step, gap, hold, wheel, back }   how its ranks keep time:
//       beat   s a beat;  count  beats to the call (the volley falls on the last);  step  m a rank marches a beat;
//       gap    m between its marines;  hold  m from the player it stops marching and holds for the call;
//       wheel  rad its line turns toward the player a beat (a rank wheels slowly: go round it);
//       back   m its caller keeps behind the line;  curl  (0-1, optional) m its ends stand ahead a metre out (a crescent);
//   - each of its `enemies`: rank: '<name>'   the rank it marches in (its caller has the same name);
//   - a foe's def:  drill: { role: 'rank', volleys: [attack ids] }   it marches in a rank, its shield to the line's
//                   front (its def's `guard` holds only while its rank stands), and on the call strikes with the next
//                   volley in turn, every marine of the rank at once (attacks `when: 'volley'`);
//                   drill: { role: 'caller', quicken }   it calls its rank's beat from behind the line; `quicken` (0-1):
//                   the beat quickens that much as its bar empties.
// The rule, as the player meets it:
//   - once the fight is woken, each rank forms a line facing the player, centred where its marines stand, and keeps it:
//     every beat it marches `step` m on (never nearer than `hold`) and wheels at most `wheel` rad toward him; between
//     beats each marine walks to its place in the line and faces the line's front, not the player;
//   - on the count's last beat every marine of the rank free to strike (chasing, the player in reach) starts the same
//     volley at once: one tell, one answer for the whole line (counter a blue one, dodge a red one);
//   - its caller down, the rank breaks: each of its marines reels (`drillBroken`; a volley still winding up is dropped), its shield wall gone, and fights on
//     as a loose crowd foe (its plain attacks, the crowd's turns);
//   - a caller the player reaches (within its own reach) fights him as any foe; otherwise it keeps behind its line.
// Events: drillBeat { zone, rank, count, of, caller, x, z }, drillVolley { zone, rank, attack, enemies },
// drillBroken { zone, rank, enemies }. Alone in the page (Game.update) and wherever Game.update runs; a host that does
// not run it (no state) leaves every foe fighting as a loose crowd foe, unguarded.
const drill = (() => {
  const role = e => e.def.drill && e.def.drill.role;
  const zoneOf = (game, e) => {
    if (e.drillZone !== undefined) return e.drillZone;
    const z = e.rank != null && e.zone && game && game.zones ? game.zones.find(q => q.id === e.zone && q.drill) : null;
    return (e.drillZone = z || null);
  };
  // A zone's drill state, built again whenever its actors are (a respawn, a checkpoint): its ranks by name, each with its
  // marines and its caller as they stood at spawn, and a scratch list of the living (nothing allocated per step).
  const stateOf = z => {
    if (z.drillState && z.drillState.actors === z.actors) return z.drillState;
    const S = z.drillState = { actors: z.actors, ranks: {}, names: [] };
    for (const a of z.actors) if (a.rank != null && !S.names.includes(a.rank)) S.names.push(a.rank);
    for (const name of S.names) {
      const all = z.actors.filter(a => a.rank === name && role(a) === 'rank'), callers = z.actors.filter(a => a.rank === name && role(a) === 'caller');
      // a rank respawned without its caller (he stays down: a lantern, a rejoin) stands broken from the start
      S.ranks[name] = { name, all, callers, M: [], t: 0, beat: 0, volley: 0, on: false, broken: !callers.length, had: false, ax: 0, az: 0, facing: 0, order: [] };
    }
    return S;
  };
  let onZones = null, onAnswer = false;
  const nearest = (players, C) => {
    if (!Array.isArray(players)) return players && players.alive() ? players : null;
    let p = null, best = Infinity;
    for (const q of players) { if (!q || !q.alive()) continue; const d = Math.hypot(q.x - C.x, q.z - C.z); if (d < best) { best = d; p = q; } }
    return p;
  };
  const R_of = (game, e) => { const z = zoneOf(game, e); return z && z.drillState ? z.drillState.ranks[e.rank] || null : null; };

  // The line's places: its marines in order across it, `gap` m apart, centred on its anchor.
  function lineUp(R, M, D) {
    const px = Math.cos(R.facing), pz = -Math.sin(R.facing);   // across the line (its right)
    R.order = M.slice().sort((a, b) => ((a.x - R.ax) * px + (a.z - R.az) * pz) - ((b.x - R.ax) * px + (b.z - R.az) * pz));
    R.order.forEach((e, i) => { e.drillSlot = (i - (R.order.length - 1) / 2) * D.gap; });
  }
  // A marine's place: `slot` m across the line, and its ends `curl` m ahead a metre out, so the line bends round him
  // and every marine in it is in reach on the call. The bend stops short of wrapping: its ends never come nearer him than
  // `WRAP` of the hold (pass 486: uncapped, the ends stood 2.8 m off him at a 4.5 m hold and the line closed round him).
  const WRAP = 0.75;
  function place(R, e, D) {
    const px = Math.cos(R.facing), pz = -Math.sin(R.facing), ahead = Math.min(Math.abs(e.drillSlot) * (D.curl || 0), D.hold * (1 - WRAP));
    return [R.ax + px * e.drillSlot + Math.sin(R.facing) * ahead, R.az + pz * e.drillSlot + Math.cos(R.facing) * ahead];
  }
  function breakIt(z, R, M) {
    if (R.broken) return;
    R.broken = true; R.on = false;
    for (const e of M) {
      e.drillOrder = null;
      if (e.alive() && (e.state === ES.CHASE || e.state === ES.IDLE || e.state === ES.WINDUP)) e.setState(ES.STAGGER);   // the line's men look about them: who calls now? (a volley not yet loosed is dropped)
    }
    events.emit('drillBroken', { zone: z.id, rank: R.name, enemies: M });
  }
  function onBeat(z, R, D, M, C, p) {
    events.emit('drillBeat', { zone: z.id, rank: R.name, count: R.beat, of: D.count, caller: C, x: C.x, z: C.z });
    if (R.beat < D.count) {   // march: wheel toward him (at most `wheel`), step on (never nearer than `hold`)
      const want = Math.atan2(p.x - R.ax, p.z - R.az), turn = Math.max(-D.wheel, Math.min(D.wheel, angDiff(want, R.facing)));
      R.facing += turn;
      const d = Math.hypot(p.x - R.ax, p.z - R.az), go = Math.max(0, Math.min(D.step, d - D.hold));
      R.ax += Math.sin(R.facing) * go; R.az += Math.cos(R.facing) * go;
      lineUp(R, M, D);
      return;
    }
    // the call: every marine free to strike, the same volley at once (an order not taken last call is void)
    for (const e of M) e.drillOrder = null;
    const vs = (M[0] && M[0].def.drill.volleys) || [], id = vs[R.volley % Math.max(1, vs.length)];
    R.volley++;
    const struck = [];
    for (const e of M) {
      const a = e.def.attacks.find(x => x.id === id);
      if (a && e.state === ES.CHASE && e.playerDist <= a.range && e.playerDist >= (a.minRange || 0)) { e.drillOrder = id; struck.push(e); }
    }
    if (struck.length) events.emit('drillVolley', { zone: z.id, rank: R.name, attack: id, enemies: struck });
  }

  return {
    // Whether level `game` has a drill anywhere (Game.update runs its step then).
    on(game) {
      if (game.kind !== 'level' || !game.zones) return false;
      if (game.zones !== onZones) { onZones = game.zones; onAnswer = game.zones.some(z => z.drill); }
      return onAnswer;
    },
    // `players`: the player, or the party (each rank keeps time on the living one nearest its caller).
    update(game, dt, players) {
      for (const z of game.zones) {
        if (!z.drill || !z.actors || !z.actors.length) continue;
        const S = stateOf(z), D = z.drill;
        for (const name of S.names) {
          const R = S.ranks[name];
          if (R.broken) continue;
          const M = R.M; M.length = 0; for (const a of R.all) if (a.alive()) M.push(a);
          let C = null; for (const a of R.callers) if (a.alive()) { C = a; break; }
          if (!C) { if (R.had) breakIt(z, R, M); continue; }
          R.had = true;
          if (!M.length) { R.on = false; continue; }
          const awake = M.some(a => a.fightingPlayer() && a.state !== ES.RETURN) || C.fightingPlayer();
          const p = nearest(players, C);
          if (!awake || !p) { if (R.on) { R.on = false; for (const e of M) e.drillOrder = null; } continue; }
          if (!R.on) {   // forms up where its men stand, facing him
            R.on = true; R.t = 0; R.beat = 0;
            R.ax = M.reduce((s, a) => s + a.x, 0) / M.length; R.az = M.reduce((s, a) => s + a.z, 0) / M.length;
            R.facing = Math.atan2(p.x - R.ax, p.z - R.az);
            lineUp(R, M, D);
          }
          if (R.order.length !== M.length) lineUp(R, M, D);   // one fell: the line closes up
          const q = C.def.drill.quicken || 0, beat = D.beat * (1 - q * (1 - Math.max(0, C.hp) / C.def.hp));
          R.t += dt;
          while (R.t >= beat) { R.t -= beat; R.beat = R.beat % D.count + 1; onBeat(z, R, D, M, C, p); }
        }
      }
    },
    // What `e` does this step in its rank, from its CHASE (Enemy.step): { attack } the call's volley, { vel: [vx, vz] }
    // its walk to its place (it faces the line's front), or null: it fights on its own.
    order(e, game, player, dist, dt) {
      if (e.rank == null || !role(e)) return null;
      const R = R_of(game, e), D = R && zoneOf(game, e).drill;
      if (!R || !R.on || R.broken || e.drillSlot === undefined && role(e) === 'rank') return null;
      let tx, tz;
      if (role(e) === 'rank') {
        if (e.drillOrder) {
          const a = e.def.attacks.find(x => x.id === e.drillOrder); e.drillOrder = null;
          if (a && dist <= a.range && dist >= (a.minRange || 0)) return { attack: a };
        }
        [tx, tz] = place(R, e, D);
        e.yaw = turnToward(e.yaw, R.facing, e.def.turnRate * dt);   // its shield to the line's front, not to him
      } else {
        if (dist <= e.attackReach.long + 0.5) return null;   // reached: it fights him
        tx = R.ax - Math.sin(R.facing) * D.back; tz = R.az - Math.cos(R.facing) * D.back;
      }
      const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
      if (d < 0.2) return { vel: [0, 0] };
      const sp = Math.min(e.def.speed * e.moveRate(), d * 4);
      return { vel: [dx / d * sp, dz / d * sp] };
    },
    // Whether `e`'s shield wall stands: a rank marine's only while its rank is unbroken (its def's guard holds only then).
    holds(e, game) {
      if (role(e) !== 'rank') return true;
      if (e.rank == null) return false;   // a marine placed loose has no line to hold: he fights as the weak crowd foe he is
      const R = R_of(game, e);
      return !!R && !R.broken;
    },
    // The place `e` walks to in its line now ([x, z]), or null when its rank is not in line: for a view or a test.
    placeOf(game, e) {
      const R = R_of(game, e), D = R && zoneOf(game, e).drill;
      return R && R.on && !R.broken && e.drillSlot !== undefined ? place(R, e, D) : null;
    },
    // The rank's state for a view or a test: { on, broken, beat, of, facing, ax, az }.
    rankState(game, zoneId, name) {
      const z = game.zones && game.zones.find(q => q.id === zoneId), R = z && z.drillState && z.drillState.ranks[name];
      return R ? { on: R.on, broken: R.broken, beat: R.beat, of: z.drill.count, t: R.t, facing: R.facing, ax: R.ax, az: R.az } : null;
    },
  };
})();

late.register({ get drill() { return drill; } });
export { drill };
