// Moved from js/parade.js by tools/migrate/to-modules.mjs.
import { CONFIG } from './config.js';
import { ENEMY_BY_ID } from './data/enemies.js';
import { ES } from './states.js';
import { events } from './events.js';
import { late } from './late.js';
// ============================================================================
// The parade (pass 440, PLAN S5; docs/story/confettikey-progress.md "The big idea"): a fight that leaves. Its foes are a
// procession on its way somewhere: woken, they march along their route at its pace whether or not the player fights
// them; one breaks step only while the player is on it, and walks back into step once he leaves; whoever reaches the
// route's end is gone, and stands in the band of a later fight. Nothing here names a level or a foe; content opts in:
//   - a level's gated zone:  parade: { path: [[x, z], ...], pace, near }   its route (world x, z, from where its
//       column starts to its arch), m/s it marches, m from a parader the player must be for it to break step and fight;
//   - a foe's def:  parade: { near }   its own `near` over its zone's (the Paper Giant breaks step for nobody far off);
//   - a later zone's member:  band: true   a place in that fight filled by those who passed, the biggest first
//       (its `enemy` stands in for validation; with none passed the place stays empty).
// The rule, as the player meets it:
//   - once its fight is woken, each parader takes its place on the route (where it stood, its side kept) and marches;
//   - within `near` m of the player it fights him as any foe (its crowd's turns, its own moves); past `near` + `slack`
//     it lets him go and walks back to its place in the column, which has not waited for it;
//   - at the route's end it is gone (not killed: no death to announce, no body), its fight a foe lighter; it is
//     recorded in Game.cleared as 'band:<placement key>|<enemy id>', so a save and a checkpoint keep it; a band place
//     takes it only while its own key is beaten (a fight brought back by a death brings its paraders back too).
// Events: paradeStep { zone, enemies } once a column starts; paradePassed { zone, enemy, x, z, y, band }. Listens to
// enemyDeath: a bandsman killed leaves the band (fell).
// Alone in the page and wherever Enemy.update runs; a host without this file leaves every foe fighting where it stands.
const parade = (() => {
  const SLACK = 2.5, CATCH = 1.2, FUNNEL = 16;   // m past `near` before a parader lets go; m from its place it counts as in step; m before its arch the column closes to file through
  const zoneOf = (game, e) => {
    if (e.paradeZone !== undefined) return e.paradeZone;
    const z = e.zone && game && game.zones ? game.zones.find(q => q.id === e.zone && q.parade) : null;
    return (e.paradeZone = z || null);
  };
  // The route measured once per zone: its legs and their lengths.
  const routeOf = z => {
    if (z.paradeRoute) return z.paradeRoute;
    const P = z.parade.path, legs = [];
    let L = 0;
    for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); legs.push({ a: P[i - 1], b: P[i], s: L, d }); L += d; }
    return (z.paradeRoute = { legs, L });
  };
  // A point `s` m along the route, `lat` m to its left, and the way it heads there.
  function at(R, s, lat) {
    const g = R.legs.find(q => s <= q.s + q.d) || R.legs[R.legs.length - 1], k = Math.max(0, Math.min(1, (s - g.s) / (g.d || 1)));
    const ux = (g.b[0] - g.a[0]) / (g.d || 1), uz = (g.b[1] - g.a[1]) / (g.d || 1);
    return { x: g.a[0] + (g.b[0] - g.a[0]) * k + uz * lat, z: g.a[1] + (g.b[1] - g.a[1]) * k - ux * lat, yaw: Math.atan2(ux, uz) };
  }
  // Where a body stands on the route: its distance along it and to its left.
  function project(R, x, z) {
    let best = null;
    for (const g of R.legs) {
      const ux = (g.b[0] - g.a[0]) / (g.d || 1), uz = (g.b[1] - g.a[1]) / (g.d || 1);
      const k = Math.max(0, Math.min(g.d, (x - g.a[0]) * ux + (z - g.a[1]) * uz)), px = g.a[0] + ux * k, pz = g.a[1] + uz * k, d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) best = { d, s: g.s + k, lat: (x - px) * uz - (z - pz) * ux };
    }
    return best;
  }
  function pass(game, z, e) {
    e.hitbox = null; e.vx = e.vz = 0; e.rewarded = true; e.paraded = true;   // gone, not killed: no death to announce
    e.setState(ES.GONE);
    const mark = e.key ? `band:${e.key}|${e.def.id}` : null;
    if (mark && game.cleared) game.cleared.add(mark);
    events.emit('paradePassed', { zone: z.id, enemy: e, x: e.x, y: e.y, z: e.z, band: mark });
  }

  return {
    // What a woken parader does this step, from Enemy.update (CHASE, SEARCH or RETURN): { vel: [vx, vz], yaw } its march,
    // or null: it fights (the player on it), or it is no parader.
    order(e, game, player, dist, dt) {
      const z = zoneOf(game, e);
      if (!z || !e.alive()) return null;
      if (e.paradeS === undefined) {   // its column starts: it takes its place on the route
        if (e.state !== ES.CHASE && !(e.huntTime > 0)) return null;   // woken: its own fight held (game-level.js huntTime)
        const R0 = routeOf(z), p = project(R0, e.x, e.z);
        e.paradeS = p.s; e.paradeLat = p.lat; e.paradeOn = false;
        if (z.paradeStarted !== z.actors) { z.paradeStarted = z.actors; events.emit('paradeStep', { zone: z.id, enemies: (z.actors || []).filter(a => a.alive()) }); }
      }
      const near = (e.def.parade && e.def.parade.near) ?? z.parade.near;
      if (player && player.alive() && Math.abs(player.y - e.y) <= CONFIG.height.reach && dist <= (e.paradeOn ? near + SLACK : near)) { e.paradeOn = true; if (e.state !== ES.CHASE) e.setState(ES.CHASE); return null; }   // it turns on him, wherever it was
      e.paradeOn = false;
      const R = routeOf(z), side = s => e.paradeLat * Math.max(0, Math.min(1, (R.L - s) / FUNNEL));   // its side kept, closing in at the arch
      const here = at(R, e.paradeS, side(e.paradeS)), dx = here.x - e.x, dz = here.z - e.z, d = Math.hypot(dx, dz);
      const speed = e.def.speed * e.moveRate();
      if (d > CATCH) {   // back into step; a place it cannot reach (a corner, a body in the way) moves in toward the route's middle
        if ((e.paradeStuck = (e.paradeStuck || 0) + dt) > 2) { e.paradeStuck = 0; e.paradeLat *= 0.5; }
        return { vel: [dx / d * speed, dz / d * speed], yaw: Math.atan2(dx, dz) };
      }
      e.paradeStuck = 0;
      e.paradeS += z.parade.pace * dt;
      if (e.paradeS >= R.L) { pass(game, z, e); return { vel: [0, 0], yaw: e.yaw }; }
      const next = at(R, e.paradeS, side(e.paradeS)), mx = next.x - e.x, mz = next.z - e.z, md = Math.hypot(mx, mz) || 1;
      const sp = Math.min(speed, md / dt);
      return { vel: [mx / md * sp, mz / md * sp], yaw: next.yaw };
    },
    // Those who passed and still count (their own fight beaten or still gone): { id, mark }, the biggest first.
    marks(game) {
      const out = [], gone = new Set((game.enemies || []).filter(e => e.paraded && e.key).map(e => e.key));
      for (const k of game.cleared || []) {
        if (typeof k !== 'string' || !k.startsWith('band:')) continue;
        const i = k.lastIndexOf('|'), key = k.slice(5, i), id = k.slice(i + 1);
        if ((game.cleared.has(key) || gone.has(key)) && typeof ENEMY_BY_ID !== 'undefined' && ENEMY_BY_ID[id]) out.push({ id, mark: k });
      }
      return out.sort((a, b) => ENEMY_BY_ID[b.id].hp - ENEMY_BY_ID[a.id].hp);   // the biggest first: a giant let through always stands there
    },
    // Their enemy ids.
    band(game) { return this.marks(game).map(b => b.id); },
    // A zone's members with its band places filled (Game.spawnBand): a place taken by the next who passed (`bandMark` its
    // mark), or left out.
    fill(game, members) {
      if (!members.some(m => m.band)) return members;
      const B = this.marks(game);
      let i = 0;
      return members.map(m => !m.band ? m : i < B.length ? { ...m, enemy: B[i].id, bandMark: B[i++].mark } : null).filter(Boolean);
    },
    // A bandsman cut down in his fight leaves the band for good: the next try at it meets one fewer (a death brings back
    // only those still marked). Game.spawnBand gives each its `bandMark`.
    fell(game, e) { if (e && e.bandMark && game && game.cleared) game.cleared.delete(e.bandMark); },
    // A column's state for a view or a test: { started, route m, marching [enemy, m along] }.
    state(game, zoneId) {
      const z = game.zones && game.zones.find(q => q.id === zoneId && q.parade);
      if (!z) return null;
      return { started: !!z.paradeStarted, length: routeOf(z).L, marching: (z.actors || []).filter(a => a.alive() && a.paradeS !== undefined).map(a => [a, a.paradeS]) };
    },
  };
})();
if (typeof events !== 'undefined') events.on('enemyDeath', d => { if (d && d.enemy && d.enemy.bandMark && typeof late.Game !== 'undefined') parade.fell(late.Game, d.enemy); });

late.register({ get parade() { return parade; } });
export { parade };
