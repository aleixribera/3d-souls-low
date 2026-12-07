// Moved from js/riot.js by tools/migrate/to-modules.mjs.
import { clamp } from './helpers.js';
import { CONFIG } from './config.js';
import { PLAYER_DEF } from './data/player.js';
import { ES } from './states.js';
import { events } from './events.js';
import { gateBetween } from './character.js';
import { Enemy } from './enemy.js';
import { crowd } from './crowd.js';
import { late } from './late.js';
// ============================================================================
// Riots (pass 387, PLAN S5): a fight whose foes are two sides fighting each other before they fight the player. Nothing
// here names a level or a foe; content opts in:
//   - a level's gated zone:   riot: { start, near, notice, brawl, floor, harm }   (each optional over CONFIG.riot), or true;
//   - each of its `enemies`:  side: '<name>'                               (a riot needs two sides or more);
//   - a foe's def:            moves: { riot: { prey } }                    whom it goes for (js/foe-moves.js):
//                             nearest (the default), weakest (whoever is losing: the lowest share of its bar) or
//                             strongest (the biggest bar of the other side).
// The rule, as the player meets it:
//   - it starts as the player comes within `start` m on its floor (before its foes would notice him);
//   - while the riot holds, each foe fights its prey of another side, and none of them fights the player;
//   - it breaks when the player strikes one of them, or stays `notice` s within `near` m of one (walks in). Walked in,
//     every foe of it turns on the player. Struck first, only the one struck turns: the others keep on their prey, so
//     the one who was winning keeps hitting the man the player now fights;
//   - a foe's blow (a swing, a drop, a thrown ball) meets any body of another side in its way, and the one it meets
//     turns on whoever hit it: roll out of a drop and it lands on the other side; lead a warder's swing onto a prisoner;
//   - a foe whose prey falls turns on the player;
//   - before it breaks, their blows on each other do `brawl` of their damage and never take one below `floor` of its
//     bar; once broken, `harm` of it (pass 456: they kill each other, so a riot left alone thins out).
// Each foe's own fight takes its own turns (js/crowd.js: one group per target, as js/boss-battle.js does).
// Alone in the page (Game.update). Online Story fights (js/lobby-sim.js) don't riot yet: their foes fight the players.
const riot = (() => {
  const mine = [], groups = new Map(), clocks = new Map(), shots = [];
  const settings = z => ({ ...CONFIG.riot, ...(z.riot === true ? {} : z.riot) });
  const zoneOf = e => {
    if (e.riotZone !== undefined) return e.riotZone;
    const z = e.side && e.zone && typeof late.Game !== 'undefined' && late.Game.zones ? late.Game.zones.find(q => q.id === e.zone && q.riot) : null;
    return (e.riotZone = z || null);
  };
  // The zone's riot now (made fresh whenever its fighters are, Game.spawnZone).
  const stateOf = z => {
    if (!z.riotState || z.riotState.actors !== z.actors) z.riotState = { actors: z.actors, broken: false, near: 0, R: settings(z), how: null };
    return z.riotState;
  };
  const rival = (a, b) => b !== a && b.alive() && !!b.side && b.side !== a.side && b.zone === a.zone;
  // The prey `e` goes for among its zone's other side, by its def's `moves.riot.prey`.
  function pick(e, list) {
    const rule = (e.def.moves && e.def.moves.riot && e.def.moves.riot.prey) || 'nearest';
    let best = null, score = Infinity;
    for (const o of list) {
      if (!rival(e, o)) continue;
      const s = rule === 'weakest' ? o.hp / o.def.hp : rule === 'strongest' ? -o.def.hp : Math.hypot(o.x - e.x, o.z - e.z);
      if (s < score) { score = s; best = o; }
    }
    return best;
  }
  function breakIt(z, S, how) {
    if (S.broken) return;
    S.broken = true; S.how = how;
    if (how === 'near') for (const a of z.actors) a.riotPrey = null;   // walked in: all of them on the player
    events.emit('riotBroken', { zone: z.id, how });
  }

  return {
    // Whether level `game` has a riot anywhere (Game.update runs the riot's step then).
    on(game) { return game.kind === 'level' && !!game.zones && game.zones.some(z => z.riot); },
    // The body `e` fights instead of the player (null: the player).
    prey(e) { return e.riotPrey && e.riotPrey.alive() ? e.riotPrey : null; },
    // A foe that fights another side now (no alert of the player spreads from it: Game.spreadAlert).
    busy(e) { return !!this.prey(e); },
    // (pass 397, the riot judge of 387: "show whom each foe targets once the player joins") whether `e` fights the player
    // now in a riot the player has joined (struck one, or walked in): js/foe-kit-fx.js marks it over its head.
    onPlayer(e) { const z = e.side ? zoneOf(e) : null; return !!(z && z.riotState && z.riotState.broken && e.alive() && !this.prey(e)); },
    // How much further off prey `t`'s body keeps a foe than a player's would (its body, what it carries ahead, and a
    // margin for its lean): a foe measures its reach to it from there (Enemy.step), or two big bodies held apart by
    // their size (js/combat.js separatePair) never come within their close blows.
    pad(t) { return Math.max(0, (t.bodyRadius ?? t.radius) + ((t.def && t.def.front) || 0) + CONFIG.riot.padSlack - PLAYER_DEF.radius); },
    // (pass 403) How much further off foe `t`'s body stands from striker `e` than a player's would, which `e`'s blow
    // reaches past: its wider body (bodyRadius over its radius) and what it leans out toward `e` (js/combat.js aheadInto,
    // as separatePair keeps them apart). The striker's own lean holds the player off as well, so its blows already reach
    // past it; a parried reel Hitbox.overlaps adds itself. Pass 398's idea for the Torchboy's fire: wider bodies and
    // leans kept the foes' blows short of each other (pass 401: a riot's blows stopped with the leans at 1.0).
    reach(e, t) {
      const dx = e.x - t.x, dz = e.z - t.z, d = Math.hypot(dx, dz), reel = t.reelOut ? t.reelOut() : 0;
      return Math.max(0, (t.bodyRadius ?? t.radius) - t.radius) + Math.max(0, late.aheadInto(t, dx, dz, d) - reel);
    },
    // Each step, before the foes move: who fights whom.
    think(game, dt) {
      const p = game.player;
      for (const z of game.zones) {
        if (!z.riot || !z.actors.length) continue;
        const S = stateOf(z), R = S.R;
        // it starts as the player comes up to it (within `start` m, on its floor): no riot plays out far off
        if (!S.started) {
          const f = z.floor ?? z.actors[0].home.y;
          S.started = p.alive() && Math.abs(p.y - f) <= CONFIG.height.reach + CONFIG.level.zoneFloorSlack
            && z.actors.some(a => a.alive() && Math.hypot(a.x - p.x, a.z - p.z) <= R.start);
          if (!S.started) continue;
        }
        if (!S.broken) {
          let near = false;
          if (p.alive()) for (const a of z.actors) if (a.alive() && a.side && Math.hypot(a.x - p.x, a.z - p.z) <= R.near && Math.abs(a.y - p.y) <= CONFIG.height.reach) { near = true; break; }
          S.near = near ? S.near + dt : 0;
          if (S.near >= R.notice) breakIt(z, S, 'near');
        }
        for (const a of z.actors) {
          if (!a.alive() || !a.side) continue;
          if (a.riotPrey && !a.riotPrey.alive()) a.riotPrey = null;   // its prey fell: on to the player
          if (!S.broken && !a.riotPrey) a.riotPrey = pick(a, z.actors);
          if (a.riotPrey && !a.asleep && (a.in('unaware') || a.state === ES.DORMANT)) a.wake(a.riotPrey);   // the riot is under way when the player comes
        }
      }
    },
    // The foes' step (in place of Game.update's): the player's own fight, then each prey's.
    update(game, dt, p) {
      this.think(game, dt);
      mine.length = 0;
      for (const g of groups.values()) g.length = 0;
      for (const e of game.enemies) {
        const q = this.prey(e);
        if (!q) { mine.push(e); continue; }
        if (!groups.has(q)) groups.set(q, []);
        groups.get(q).push(e);
      }
      crowd.enemies = mine; crowd.sinceStart += dt; crowd.spread(p);
      for (const e of mine) if (!game.sleeps(e)) e.update(dt, late.abilityPowers.decoy(e) || p);   // a summon may draw it (js/abilities.js)
      const since = crowd.sinceStart, last = crowd.lastStarter;
      for (const [q, list] of groups) {
        if (!list.length) { groups.delete(q); clocks.delete(q); continue; }
        crowd.enemies = list; crowd.sinceStart = (clocks.get(q) ?? Infinity) + dt;
        crowd.spread(q);
        for (const e of list) if (!game.sleeps(e)) e.update(dt, late.abilityPowers.decoy(e) || q);
        clocks.set(q, crowd.sinceStart);
      }
      crowd.enemies = mine; crowd.sinceStart = since; crowd.lastStarter = last;
    },
    // A blow (`strike`, from `owner`) lands on `t`, a foe of another side: at `brawl` of its damage while the riot holds,
    // never below its `floor`; and `t` turns on the one who hit it.
    land(game, strike, owner, t, at, from = owner, projectile = false) {
      const z = zoneOf(t), S = z && stateOf(z), R = S ? S.R : CONFIG.riot;
      // a hold (`seize`, a bear hug) grabs only the player; on a rival it crushes, for its whole grip (dps x time)
      const crush = strike.seize && strike.seize.dps ? strike.seize.dps * (strike.seize.time || 1) : 0;
      // (pass 456) the striker's kind may scale its own blows on rivals (moves.riot.dmg in js/data/hookrock-kinds.js)
      const mul = (owner.def.moves && owner.def.moves.riot && owner.def.moves.riot.dmg) || 1;
      let damage = (strike.damage + crush) * mul * (S && !S.broken ? R.brawl : R.harm);
      if (S && !S.broken) damage = Math.min(damage, Math.max(0, t.hp - R.floor * t.def.hp));
      const s = { ...strike, damage };
      const res = t.takeHit(s, from);
      if (rival(t, owner)) t.riotPrey = owner;
      events.emit('strike', { strike: s, attacker: owner, target: t, at, blocked: !!res.blocked, plated: res.plated, rooted: res.rooted, projectile, riot: true });
      return res;
    },
    // After the player's blows (resolveCombat): each foe's open blow against the bodies of other sides it meets.
    resolve(game) {
      for (const e of game.enemies) {
        const hb = e.hitbox;
        if (!hb || !e.side || !e.alive() || e.frozen > 0) continue;
        for (const t of game.enemies) {
          if (!rival(e, t) || t.invulnerable() || !hb.overlaps(t, this.reach(e, t)) || gateBetween(e, t)) continue;
          hb.markHit(t);
          const c = hb.center();
          this.land(game, hb.payload, e, t, { x: (c.x + t.x) / 2, y: clamp(c.y, t.y + 0.3, t.y + t.height - 0.2), z: (c.z + t.z) / 2 });
          if (!e.hitbox) break;
        }
      }
    },
    // What a foe's shot may meet: `actors` (the players) and the bodies of the other sides in its zone.
    shotActors(game, owner, actors) {
      if (!owner || !owner.side || !zoneOf(owner)) return actors;
      shots.length = 0;
      for (const a of actors) shots.push(a);
      for (const e of game.enemies) if (rival(owner, e)) shots.push(e);
      return shots;
    },
    isFoe(body) { return body instanceof Enemy; },
    // The player struck `e`: it turns on them, and the riot is broken.
    struck(e) {
      const z = zoneOf(e);
      if (!z) return;
      e.riotPrey = null;
      breakIt(z, stateOf(z), 'strike');
    },
    reset() { groups.clear(); clocks.clear(); mine.length = 0; },
  };
})();
// A player's blow on a rioting foe turns it (combat emits, the riot listens; the player's own blows only).
events.on('strike', ({ attacker, target }) => {
  if (target && target.side && attacker && typeof late.Game !== 'undefined' && attacker === late.Game.player) riot.struck(target);
});

late.register({ get riot() { return riot; } });
export { riot };
