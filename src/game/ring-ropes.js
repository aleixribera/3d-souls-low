// Moved from js/ring-ropes.js by tools/migrate/to-modules.mjs.
import { CONFIG } from './config.js';
import { terrainFor } from './terrain.js';
import { PLAYER_DEF } from './data/player.js';
import { ES, PS } from './states.js';
import { events } from './events.js';
import { Player } from './player.ts';
import { late } from './late.js';
// ============================================================================
// The ring's ropes (pass 444, PLAN S5; docs/story/bellbrawl-progress.md "The one big idea"): in a roped ring, the ropes
// throw back anything that hits them hard. Nothing here names a level or a foe; content opts in:
//   - a level's  ringRopes: { fast, pad, throw: { speed, reach, down }, sling: { gain, max, reach }, bowl: { foe, player, boss,
//                down, slow }, roll: { boost, window } }
//       fast   m/s a body must meet the ropes at to be thrown back (slower, the ropes just stop it);
//       pad    m inside the rope line where a body meets it;
//       throw  a throwing blow (below) sends a foe off at `speed` m/s for `reach` m; he lies `down` s once he lands;
//       sling  off the ropes a body comes back `gain` times as fast (at most `max` m/s), on for `reach` m more;
//       bowl   a flying body bowls over each body it meets: a share of its bar (`foe`, `player`, `boss`), a foe down
//              `down` s (a boss only bleeds); the flyer goes on, `slow` times as fast;
//       roll   the player's dodge into the ropes comes back off them, `boost` m/s faster, and for `window` s his next
//              landed blow throws whatever it lands on;
//   - a gated zone's  ring: '<room id>' (an outline room: its rails, as the terrain stands them, are the ropes; walkers
//                     are stopped by the rail as on any deck, and a join to a gangplank is a gap in them)
//                     or [[x, z], ...] (an outline, every edge roped, nothing stopping a walker: a ring on a deck)
//   - a foe def's  stunToThrow: true   too heavy to throw unless it is reeling from the stun;
//   - an enemy attack's  ropeRun: { speed, fly, dizzy }   through its wind-up it backs into the ropes behind it at
//                `speed` m/s, and as it strikes it comes off them at the player at `fly` m/s, a flying body (it bowls
//                whatever it meets, its own blow's box hits the player); if it ends its flight on nothing, it lies
//                `dizzy` s.
// A throwing blow: the player's heavy, a heavy-feel blow (the combo's finishers, a dash's heavy), a counter, or any blow
// in the `roll.window` after he came off the ropes; landed (not turned by a guard), on a living foe of the ring's fight
// (never a boss).
// Events: ropeBounce { body, x, y, z, nx, nz, ring, seg, at }, ropeThrow { body, by }, ropeBowl { body, victim, x, y, z }.
// Alone in the page (Game.update) and wherever Game.update runs. Online play is Boss Rush and the Weekly Run (AGENTS.md
// rule 7): the lobby's simulation does not step it.
const ringRopes = (() => {
  const isPlayer = b => !!b && typeof Player !== 'undefined' && b instanceof Player;
  const stateOf = game => game.ropeState || (game.ropeState = { rings: null, flights: new Map(), bounces: 0, throws: 0, bowls: 0 });

  // A zone's ring as rope segments: [{ ax, az, bx, bz, nx, nz }] (n the outward normal), its floor y, its outline.
  function ringOf(L, z) {
    const segs = [];
    let P;
    if (typeof z.ring === 'string') {   // a deck: its rails as the terrain stands them (a join to a gangplank is a gap in them)
      const R = L.rooms.find(r => r.id === z.ring);
      if (!R || !R.outline) return null;
      P = R.outline;
      for (const q of terrainFor(L).solids) if (q.kind === 'rail' && q.line && q.region.src === R)
        segs.push({ ax: q.line.x0, az: q.line.z0, bx: q.line.x1, bz: q.line.z1, nx: -q.line.nx, nz: -q.line.nz, i: segs.length });
    } else {
      P = z.ring;
      const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length;
      for (let i = 0; i < P.length; i++) {
        const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], l = Math.hypot(bx - ax, bz - az) || 1;
        let nx = (bz - az) / l, nz = -(bx - ax) / l;
        if (nx * ((ax + bx) / 2 - cx) + nz * ((az + bz) / 2 - cz) < 0) { nx = -nx; nz = -nz; }   // outward, away from the middle
        segs.push({ ax, az, bx, bz, nx, nz, i });
      }
    }
    return { zone: z, segs, outline: P, y: z.floor || 0 };
  }
  function ringsOf(game, S) {
    if (!S.rings) S.rings = game.zones.filter(z => z.ring).map(z => ringOf(game.level, z)).filter(Boolean);
    return S.rings;
  }
  const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  // The rope a body at (x, z), `r` m round, moving (vx, vz) outward faster than `fast`, meets now (or null).
  function meets(R, b, vx, vz, pad, fast) {
    if (Math.abs((b.y || 0) - R.y) > 1.6) return null;
    const r = (b.bodyRadius || b.radius || 0.4) + pad;
    for (const s of R.segs) {
      const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((b.x - s.ax) * dx + (b.z - s.az) * dz) / (dx * dx + dz * dz)));
      const px = s.ax + dx * t, pz = s.az + dz * t;
      if (Math.hypot(b.x - px, b.z - pz) > r) continue;
      if (vx * s.nx + vz * s.nz > fast) return { s, px, pz, t };
    }
    return null;
  }
  function bounce(S, R, b, m, game) {
    S.bounces++;
    events.emit('ropeBounce', { body: b, x: m.px, y: R.y, z: m.pz, nx: m.s.nx, nz: m.s.nz, ring: R.zone.id, seg: m.s.i, at: m.t });
  }
  const reflect = (vx, vz, s) => { const d = vx * s.nx + vz * s.nz; return [vx - 2 * d * s.nx, vz - 2 * d * s.nz]; };

  // A body sent flying: kept at its speed (its knock never fades) until it has gone `left` m.
  function fly(S, body, vx, vz, left, by, o = {}) {
    S.flights.set(body, { vx, vz, left, by, bowled: new Set([body]), bounced: 0, self: !!o.self, dizzy: o.dizzy || 0, R: o.R || null });
  }
  // The share of a bar a bowl takes.
  function bowl(game, S, L, F, flyer, v) {
    const B = L.bowl, boss = v.isBoss && v.isBoss();
    if (isPlayer(v)) {
      if (!v.alive() || v.invulnerable() || F.by === v) return false;   // your own thrown foe never bowls you
      v.takeHit({ damage: Math.round(v.maxHp * B.player), knock: 6, heavy: true, rollOnly: true, poise: 0, hitstop: 0.06 }, flyer, { area: true });
    } else {
      if (!v.alive() || v.invulnerable() || v.training || v.npc) return false;
      v.loseHp(Math.round(v.def.hp * (boss ? B.boss : B.foe))); v.tint = 1; v.recoil = 1; v.struckTime = 0;
      if (v.hp <= 0 && v.outlast()) return true;
      if (v.hp <= 0) { v.die(); return true; }
      if (!boss) { const sp = Math.hypot(F.vx, F.vz) || 1; v.kx += F.vx / sp * 5; v.kz += F.vz / sp * 5; v.knockDown(B.down); }
    }
    S.bowls++;
    events.emit('ropeBowl', { body: flyer, victim: v, x: v.x, y: v.y || 0, z: v.z });
    events.emit('impact', { x: v.x, y: v.y || 0, z: v.z, fx: { ring: 1.4, dust: 8, shake: 0.05 } });
    return true;
  }

  // A landed blow from the player throws (js/combat.js `strike`).
  events.on('strike', d => {
    const game = typeof late.Game !== 'undefined' ? late.Game : null, L = game && game.level && game.level.ringRopes;
    if (!L || !game.zones) return;
    // (review) a rope run's own blow landing on the player is a hit: he does not lie dizzy after it
    if (!isPlayer(d.attacker) && isPlayer(d.target) && game.ropeState) { const F = game.ropeState.flights.get(d.attacker); if (F && F.self) F.hitSome = true; return; }
    if (d.blocked || !isPlayer(d.attacker) || !d.target || isPlayer(d.target)) return;
    const p = d.attacker, e = d.target, S = stateOf(game);
    if (!e.alive() || e.isBoss() || e.training || e.npc || e.state === ES.EXECUTED || S.flights.has(e)) return;   // (review) not one a Finishing Blow holds
    const R = ringsOf(game, S).find(q => q.zone.actors && q.zone.actors.includes(e));
    if (!R) return;
    const M = PLAYER_DEF.moveset, a = d.strike && M.attacks[d.strike.attackId];
    const throws = (d.strike && d.strike.riposte) || (a && (a.feel === 'heavy' || a.id === M.ground.heavy)) || (p.offRopes > 0);
    if (!throws) return;
    // (review) reeling: the stun, a guard broken by this very blow (its stun timer not yet set) or a counter's parry
    if (e.def.stunToThrow && e.state !== ES.STAGGER && e.state !== ES.PARRIED) return;
    const dx = e.x - p.x, dz = e.z - p.z, l = Math.hypot(dx, dz) || 1, T = L.throw;
    if (!e.knockDown(T.down + T.reach / T.speed)) return;
    p.offRopes = 0;
    fly(S, e, dx / l * T.speed, dz / l * T.speed, T.reach, p, { R });
    S.throws++;
    events.emit('ropeThrow', { body: e, by: p });
  });
  // (review) back at the lantern after a death: nothing still flying from before (the foes stand where they started)
  events.on('respawn', () => { const S = typeof late.Game !== 'undefined' && late.Game.ropeState; if (S) S.flights.clear(); });
  // An attack's ropeRun: as it begins, it picks the rope behind it.
  events.on('attackStart', d => {
    const game = typeof late.Game !== 'undefined' ? late.Game : null, e = d.enemy, A = d.attack && d.attack.ropeRun;
    if (!A || !game || !game.level || !game.level.ringRopes || !game.zones) return;
    const S = stateOf(game), R = ringsOf(game, S).find(q => q.zone.actors && q.zone.actors.includes(e));
    if (!R) return;
    const p = game.player, ax = e.x - (p ? p.x : e.x - Math.sin(e.yaw)), az = e.z - (p ? p.z : e.z - Math.cos(e.yaw)), l = Math.hypot(ax, az) || 1;
    e.ropeRun = { A, R, ux: ax / l, uz: az / l, set: false };
  });

  return {
    // A level loaded or left: no flight carries over (Game.load, as stormMark.reset).
    reset(game) { if (game) game.ropeState = null; },
    on(game) { return game.kind === 'level' && !!game.level && !!game.level.ringRopes && !!game.zones && game.zones.some(z => z.ring); },
    update(game, dt, player) {
      const L = game.level.ringRopes, S = stateOf(game), rings = ringsOf(game, S), p = player;
      // The player's dodge into the ropes comes back off them.
      if (p && p.alive()) {
        if (p.offRopes > 0) p.offRopes -= dt;
        const R = rings.find(q => inside(q.outline, p.x, p.z) || q.segs.some(s => Math.hypot(p.x - (s.ax + s.bx) / 2, p.z - (s.az + s.bz) / 2) < 0.1));
        if (R && p.state === PS.ROLL) {
          const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), sp = Math.hypot(p.vx, p.vz);
          const m = meets(R, p, fx * sp, fz * sp, L.pad, Math.min(L.fast, sp * 0.5));
          if (m) {
            const [rx, rz] = reflect(fx, fz, m.s);
            p.yaw = Math.atan2(rx, rz); p.kx = rx * L.roll.boost; p.kz = rz * L.roll.boost;
            p.stateTime = Math.min(p.stateTime, CONFIG.player.rollTime * 0.35);   // the dodge goes on, off the ropes
            p.offRopes = L.roll.window; p.ropeBowled = new Set();
            bounce(S, R, p, m, game);
          }
        } else if (R && !S.flights.has(p)) {   // knocked into them
          const m = meets(R, p, p.kx, p.kz, L.pad, L.fast);
          if (m) {
            let [vx, vz] = reflect(p.kx, p.kz, m.s); const v = Math.min(L.sling.max, Math.hypot(vx, vz) * L.sling.gain), l = Math.hypot(vx, vz) || 1;
            vx = vx / l * v; vz = vz / l * v;
            fly(S, p, vx, vz, L.sling.reach, null, { R }); S.flights.get(p).bounced = 1;
            bounce(S, R, p, m, game);
          }
        }
        // Coming off the ropes in a dodge, the player bowls the first foe he meets.
        if (p.offRopes > 0 && p.state === PS.ROLL && p.ropeBowled) {
          const R2 = R && R.zone.actors ? R.zone.actors : [];
          for (const e of R2) if (e.alive() && !e.isBoss() && !p.ropeBowled.has(e) && Math.hypot(e.x - p.x, e.z - p.z) < (e.bodyRadius || e.radius || 0.5) + p.radius + 0.2) {
            p.ropeBowled.add(e); bowl(game, S, L, { vx: Math.sin(p.yaw), vz: Math.cos(p.yaw), by: p }, p, e);
          }
        }
      }
      // A rope run: backing into the ropes through its wind-up, then off them as it strikes.
      for (const e of game.enemies) {
        const W = e.ropeRun;
        if (!W) continue;
        if (!e.alive() || (e.state !== ES.WINDUP && e.state !== ES.ACTIVE) || !e.attack || e.attack.ropeRun !== W.A) { e.ropeRun = null; continue; }
        if (e.state === ES.WINDUP) {
          const m = meets(W.R, e, W.ux * 10, W.uz * 10, L.pad + 0.4, 0);
          if (!m) { e.kx = W.ux * W.A.speed; e.kz = W.uz * W.A.speed; }
          else { e.kx *= 0.5; e.kz *= 0.5; if (!W.set) { W.set = true; bounce(S, W.R, e, m, game); } }
        } else if (!S.flights.has(e) && !W.flown) {
          W.flown = true;
          const q = game.player || e, dx = q.x - e.x, dz = q.z - e.z, l = Math.hypot(dx, dz) || 1, sp = W.A.fly;
          const hit = e.attack.hits[e.hitIndex] || e.attack.hits[0];
          fly(S, e, dx / l * sp, dz / l * sp, sp * (hit.active || 0.5), null, { self: true, dizzy: W.A.dizzy, R: W.R });
        }
      }
      // Every flying body: kept at its speed; off the ropes faster; bowling whatever it meets.
      for (const [b, F] of S.flights) {
        if (!b.alive() || b.state === ES.EXECUTED || (F.self && !(b.state === ES.ACTIVE || b.state === ES.RECOVER || b.state === ES.STAGGER))) { S.flights.delete(b); continue; }
        const R = F.R || rings.find(q => inside(q.outline, b.x, b.z));
        if (R) {
          const m = meets(R, b, F.vx, F.vz, L.pad, 0);
          if (m) {
            let [vx, vz] = reflect(F.vx, F.vz, m.s); const v = Math.min(L.sling.max, Math.hypot(vx, vz) * (F.bounced ? 1 : L.sling.gain)), l = Math.hypot(vx, vz) || 1;
            F.vx = vx / l * v; F.vz = vz / l * v; F.left = Math.max(F.left, L.sling.reach); F.bounced++;
            F.bowled = new Set([b]);   // off the ropes, it may bowl the same body again
            bounce(S, R, b, m, game);
          }
        }
        const sp = Math.hypot(F.vx, F.vz);
        b.kx = F.vx; b.kz = F.vz;
        if (F.self) b.yaw = Math.atan2(F.vx, F.vz);
        const near = (v, r) => Math.hypot(v.x - b.x, v.z - b.z) < r && Math.abs((v.y || 0) - (b.y || 0)) < 1.6;
        const br = b.bodyRadius || b.radius || 0.5;
        if (!F.self && p && !F.bowled.has(p) && near(p, br + p.radius + 0.15)) { F.bowled.add(p); if (bowl(game, S, L, F, b, p)) { F.vx *= L.bowl.slow; F.vz *= L.bowl.slow; } }
        for (const e of game.enemies) {
          if (e === b || F.bowled.has(e) || !e.alive() || !near(e, br + (e.bodyRadius || e.radius || 0.5) + 0.15)) continue;
          F.bowled.add(e);
          if (bowl(game, S, L, F, b, e)) { F.vx *= L.bowl.slow; F.vz *= L.bowl.slow; if (F.self && !e.isBoss()) F.hitSome = true; }
        }
        F.left -= sp * dt;
        if (F.left <= 0) {
          S.flights.delete(b); b.kx *= 0.3; b.kz *= 0.3;
          if (!isPlayer(b) && b.state === ES.STAGGER && !F.self) b.downFor = b.stateTime + L.throw.down;
          if (F.self && F.dizzy > 0 && !F.hitSome) { b.hitbox = null; b.knockDown(F.dizzy); }
        }
      }
    },
    // Who is flying now (a view's, a test's): the Map of body -> { vx, vz, left, bounced }.
    flying(game) { const S = game && game.ropeState; return S ? S.flights : null; },
    // How many bounces, throws and bowls this level's ropes have dealt (a test's).
    tally(game) { const S = game && game.ropeState; return S ? { bounces: S.bounces, throws: S.throws, bowls: S.bowls } : { bounces: 0, throws: 0, bowls: 0 }; },
    // The rings of a level, for a view: [{ zone, segs, outline, y }].
    rings(game) { return game && game.level && game.level.ringRopes && game.zones ? ringsOf(game, stateOf(game)) : []; },
  };
})();

late.register({ get ringRopes() { return ringRopes; } });
export { ringRopes };
