// Moved from js/storm-mark.js by tools/migrate/to-modules.mjs.
import { ES } from './states.js';
import { events } from './events.js';
import { Player } from './player.js';
import { late } from './late.js';
// ============================================================================
// The storm's mark (pass 441, PLAN S5; docs/story/stormhold-progress.md "The one big idea"): in a fight under the storm,
// one body wears the storm at a time, and a landed blow hands it on. Nothing here names a level or a foe; content opts in:
//   - a level's  storm: { first, again, count, pass, guard, bolt: { player, foe, boss }, splash: { radius, share } }
//       first  s from a fight's start until the storm marks its stranger (the player);
//       again  s after a bolt (or a wearer gone) until it marks him again;
//       count  s a fresh mark lasts before the bolt falls on whoever wears it (passing never restarts it);
//       pass   s a passed mark always has left at least (never less than a moment to answer);
//       guard  s after a pass before the new wearer can hand it back (one blow never bounces it twice);
//       back   'red': a marked foe hands it on only with a red blow (one no counter turns: dodge it and he keeps it);
//              left out, with any blow;
//       bolt   what the bolt takes from its wearer: a share of the player's bar, of a foe's, of a boss's;
//       splash radius m round the wearer the bolt also takes `share` of that from every other body (a player in a dodge's
//              i-frames is spared, as from any blow);
//   - a gated zone's  storm: true   its fight is under the storm.
// The rule, as the player meets it:
//   - while one of a storm zone's foes fights the player, the storm marks him `first` s in; the mark runs `count` s;
//   - a blow its wearer lands (not turned by a guard, not a stun, not a takedown: a `strike` event, unblocked) hands it to
//     the body struck, a player or a foe of that fight (a marked foe hands it back with its own blows, at its own pace);
//   - at zero the bolt falls on the wearer and splashes those near; then the sky waits `again` s and marks the player;
//   - a wearer that dies or leaves the fight takes the mark with it (the sky waits `again`); the fight over, it clears.
// Events: stormMark { body, from, left, count }, stormBolt { body, x, y, z, radius, struck }, stormClear { reason }.
// Alone in the page (Game.update) and wherever Game.update runs. Online play is Boss Rush and the Weekly Run (AGENTS.md
// rule 7): the lobby's simulation does not step it.
const stormMark = (() => {
  const isPlayer = b => !!b && typeof Player !== 'undefined' && b instanceof Player;
  const stateOf = game => game.stormState || (game.stormState = { zone: null, holder: null, left: 0, wait: 0, guard: 0, count: 0, marks: 0, bolts: 0 });
  // The fight under the storm: a storm zone one of whose foes fights the player now.
  const fightOf = game => game.zones.find(z => z.storm && z.actors && z.actors.some(e => e.alive() && e.fightingPlayer() && !e.npc)) || null;
  function clear(S, reason, wait) {
    if (S.holder) events.emit('stormClear', { reason, body: S.holder });
    S.holder = null; S.left = 0; S.guard = 0; S.wait = wait;
  }
  function mark(S, L, body, from) {
    S.left = from ? Math.max(S.left, L.pass) : L.count; S.count = L.count;
    S.holder = body; S.guard = from ? L.guard : 0; S.marks++;
    events.emit('stormMark', { body, from: from || null, left: S.left, count: L.count });
  }
  // The bolt's bite on one body: `share` of its bar (a player's, a foe's or a boss's), as a heavy blow from the sky.
  function bite(game, body, L, share, at, holder) {
    if (isPlayer(body)) {
      if (!body.alive() || (!holder && body.invulnerable())) return false;
      const dmg = Math.round(body.maxHp * L.bolt.player * share);
      body.takeHit({ damage: dmg, knock: holder ? 0 : 4, heavy: true, rollOnly: true, poise: 0, hitstop: 0.08 }, at, { area: true });
      return true;
    }
    if (!body.alive() || body.invulnerable() || body.training) return false;
    const boss = body.isBoss(), dmg = Math.round(body.def.hp * (boss ? L.bolt.boss : L.bolt.foe) * share);
    body.loseHp(dmg); body.tint = 1; body.recoil = 1; body.struckTime = 0;
    if (body.hp <= 0 && body.outlast()) return true;
    if (body.hp <= 0) { body.die(); return true; }
    if (!boss && body.state !== ES.DEAD) { body.hitbox = null; body.setState(ES.STAGGER); }   // a foe reels; a boss only bleeds
    return true;
  }
  function bolt(game, S, L, z, players) {
    const W = S.holder, at = { x: W.x, y: (W.y || 0) + 6, z: W.z }, struck = [W];
    bite(game, W, L, 1, at, true);
    const near = (b, r) => b !== W && Math.hypot(b.x - W.x, b.z - W.z) <= r && Math.abs((b.y || 0) - (W.y || 0)) < 2.5;
    for (const p of players) if (near(p, L.splash.radius) && bite(game, p, L, L.splash.share, { x: W.x, y: W.y, z: W.z }, false)) struck.push(p);
    for (const e of z.actors) if (e.alive() && near(e, L.splash.radius + (e.bodyRadius || e.radius || 0.5)) && bite(game, e, L, L.splash.share, at, false)) struck.push(e);
    S.bolts++;
    events.emit('stormBolt', { body: W, x: W.x, y: W.y || 0, z: W.z, radius: L.splash.radius, struck });
    S.holder = null; S.left = 0; S.guard = 0; S.wait = L.again;
  }
  // A landed blow hands the mark on (js/combat.js `strike`; a counter, a combo blow, a zip's blow: any but a stun's).
  events.on('strike', d => {
    const game = typeof late.Game !== 'undefined' ? late.Game : null, S = game && game.stormState;
    if (!S || !S.holder || !S.zone || d.blocked || d.attacker !== S.holder || S.guard > 0 || !d.target || d.target === S.holder) return;
    if (d.strike && d.strike.stun) return;
    if (game.level.storm.back === 'red' && !isPlayer(S.holder) && !(d.strike && d.strike.rollOnly)) return;   // a blue blow, even landed, keeps it on him
    const T = d.target, ok = isPlayer(T) ? T.alive() : T.alive() && S.zone.actors.includes(T) && !T.training;
    if (ok) mark(S, game.level.storm, T, S.holder);
  });

  return {
    // Whether level `game` fights anywhere under the storm (Game.update runs its step then).
    // A level loaded or left: no mark carries over (Game.load, as riot.reset).
    reset(game) { if (game) game.stormState = null; },
    on(game) { return game.kind === 'level' && !!game.level && !!game.level.storm && !!game.zones && game.zones.some(z => z.storm); },
    // `players`: the player (or the party: the storm marks the one nearest the fight's first foe).
    update(game, dt, players) {
      const L = game.level.storm, S = stateOf(game), ps = [].concat(players || []).filter(q => q && q.alive());
      const z = ps.length ? fightOf(game) : null;
      if (!z) { if (S.zone || S.holder) clear(S, 'calm', L.first); S.zone = null; return; }
      if (S.zone !== z) { clear(S, 'calm', L.first); S.zone = z; }
      const W = S.holder;
      if (W && (!W.alive() || (!isPlayer(W) && !z.actors.includes(W)))) clear(S, 'gone', L.again);
      if (!S.holder) {
        S.wait -= dt;
        if (S.wait <= 0) {
          const f = z.actors.find(e => e.alive() && e.fightingPlayer()) || ps[0];
          let p = ps[0]; for (const q of ps) if (Math.hypot(q.x - f.x, q.z - f.z) < Math.hypot(p.x - f.x, p.z - f.z)) p = q;
          mark(S, L, p, null);
        }
        return;
      }
      S.left -= dt; S.guard -= dt;
      // A player out of reach of any blow but a dodge's (a Finishing Blow, a blink, a dive) holds the bolt until he is back:
      // a stagger then would freeze his takedown's foe. A dodge's i-frames never spare the wearer.
      const away = isPlayer(W) && W.invulnerable() && W.iFramesLeft() <= 0;
      if (S.left <= 0 && !away) bolt(game, S, L, z, ps);
      else if (S.left < 0) S.left = 0;
    },
    // Who wears the storm now, and how long it has left: { body, left, count } or null (a view's, a test's).
    wearer(game) { const S = game && game.stormState; return S && S.holder ? { body: S.holder, left: Math.max(0, S.left), count: S.count } : null; },
    // The same for a view, read each frame with nothing allocated: the wearer's body or null, and its clock.
    body(game) { const S = game && game.stormState; return S && S.holder && S.zone ? S.holder : null; },
    left(game) { const S = game.stormState; return Math.max(0, S.left); },
    count(game) { return game.stormState.count; },
    // How many marks and bolts this level's storm has dealt (a test's).
    tally(game) { const S = game && game.stormState; return S ? { marks: S.marks, bolts: S.bolts } : { marks: 0, bolts: 0 }; },
  };
})();

late.register({ get stormMark() { return stormMark; } });
export { stormMark };
