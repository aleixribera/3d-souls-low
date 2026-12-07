// Moved from js/gilt.js by tools/migrate/to-modules.mjs.
import { ES, PS } from './states.js';
import { events } from './events.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The gilt (pass 433; docs/story/aurel-progress.md "The one idea"): what holds still turns to gold
// ============================================================================
// A level's `gilt` makes stillness the danger. Every number is the level's own (its data), checked in js/validate.js:
//   near     m: a player gilds only with a foe awake within this (exploring is never punished; a fight is)
//   still    m/s: under this a body is standing still
//   build    s: a player standing still in a fight gilds from nothing to full in this
//   strike   0..1: the share of that while he strikes in place (a combo on one spot gilds slower than standing)
//   shed     s: moving, from full back to nothing; a dash sheds it all at once
//   lock     s: full, a player is gilded: held where he stands this long (a stagger, his guard down)
//   foe      s: a foe held still by the player (stunned, reeling from a counter, staggered, knocked down) gilds in this
//   foeShed  s: a foe free again sheds it in this
//   statue   s: full, a foe is a gilded statue this long: still, harmless, and the next blow shatters it
//   shatter  0..: the shattering blow's extra damage, a share of the foe's whole bar (1: any foe falls to it)
//   shards   { r, down, gilt }: a shattering throws gold leaf r m round: foes there are knocked down `down` s and gild by `gilt`
//   wash     [{ x, z, r }]: water: wading in, a player's gilt drains in `drain` s and a gilded hold breaks
//   drain    s
// A foe's def may carry `gilt: { rate, statue, shatter }` (gold plate gilds faster; a big foe stands a statue less long,
// takes less of its bar from the shattering). A boss never gilds (Hollis is gold already).
// A foe's hit may carry `gild: { ring, add }`: as the blow strikes, every body standing within `ring` m of where it lands
// (its box's reach ahead of the striker) gilds by `add` (players not in a dash's i-frames; foes but the striker): the
// Coin Merchant's thrown coin, the Mint-Master's stamp, which gilds his own crowd too.
// Run where a fight is simulated: Game.update alone; levelStep in js/lobby-sim.js with friends (the server gilds the foes,
// each browser its own player: `players`). Emits `gilt` ({ body, stage: 'gilded'|'free'|'shatter'|'burst', x, y, z, r })
// for the view (js/gilt-view.js).
const gilt = (() => {
  const HELD = [ES.STAGGER, ES.PARRIED];
  const tell = d => { if (typeof events !== 'undefined') events.emit('gilt', d); };
  const awake = e => e.alive() && !e.training && !e.hiding && e.state !== ES.DORMANT && !e.in('unaware');
  // Wading in water (the level's `wash`)?
  const wet = (G, b) => !!G.wash && G.wash.some(w => Math.hypot(b.x - w.x, b.z - w.z) <= w.r && Math.abs(b.y - (w.y ?? b.y)) < 1.5);

  // The players this machine owns: `list`; `enemies` to know whether a fight is on near them.
  function players(level, list, enemies, dt) {
    const G = level && level.gilt; if (!G) return;
    for (const p of list) {
      if (!p.alive()) { p.gilt = 0; p.gildedFor = 0; continue; }
      if (wet(G, p)) {   // the fountains wash it off, and break the hold
        p.gilt = Math.max(0, (p.gilt || 0) - dt / G.drain);
        if (p.gildedFor > 0) { p.gildedFor = 0; p.gilt = 0; if (p.state === PS.STAGGER) p.setState(PS.IDLE); tell({ body: p, stage: 'free', x: p.x, y: p.y, z: p.z }); }
        continue;
      }
      if (p.gildedFor > 0) {
        // (a blow that lands on him takes him out of the hold: its own hurt or stagger is the cost)
        p.gildedFor = p.state === PS.STAGGER ? Math.max(0, p.gildedFor - dt) : 0;
        if (p.gildedFor === 0) { p.gilt = 0; tell({ body: p, stage: 'free', x: p.x, y: p.y, z: p.z }); }
        continue;
      }
      if (p.state === PS.HELD || p.state === PS.EXECUTE) continue;
      if (p.state === PS.ROLL) { p.gilt = 0; continue; }   // a dash shakes it all off
      const moving = Math.hypot(p.vx || 0, p.vz || 0) > G.still || !p.grounded;
      const fight = moving ? false : enemies.some(e => awake(e) && Math.abs(e.y - p.y) < 4 && Math.hypot(e.x - p.x, e.z - p.z) <= G.near);
      if (moving || !fight) { p.gilt = Math.max(0, (p.gilt || 0) - dt / G.shed); continue; }
      const k = p.state === PS.ATTACK ? G.strike : 1;
      p.gilt = Math.min(1, (p.gilt || 0) + k * dt / G.build);
      if (p.gilt >= 1) gildPlayer(G, p);
    }
  }
  function gildPlayer(G, p) {
    p.gilt = 1; p.gildedFor = G.lock;
    p.hitbox = null; p.usingItem = null; p.stunTime = G.lock; p.setState(PS.STAGGER);
    tell({ body: p, stage: 'gilded', x: p.x, y: p.y, z: p.z });
  }

  // The foes: held still, they gild; a statue's time runs out; a foe's `gild` blow gilds what stands where it lands.
  function foes(level, enemies, players, dt) {
    const G = level && level.gilt; if (!G) return;
    for (const e of enemies) {
      if (!e.alive()) { e.gilt = 0; e.gildedFor = 0; continue; }
      strike(G, e, enemies, players);
      if (e.isBoss() || e.training) continue;
      const O = e.def.gilt || {};
      if (e.gildedFor > 0) {
        // a statue taken out of its hold another way (a takedown, a toll) is gold no more
        e.gildedFor = e.state === ES.STAGGER ? Math.max(0, e.gildedFor - dt) : 0;
        if (e.gildedFor === 0) { e.gilt = 0; tell({ body: e, stage: 'free', x: e.x, y: e.y, z: e.z }); }
        continue;
      }
      if (HELD.includes(e.state)) {
        e.gilt = Math.min(1, (e.gilt || 0) + (O.rate ?? 1) * dt / G.foe);
        if (e.gilt >= 1) statue(G, e);
      } else if (e.gilt > 0) e.gilt = Math.max(0, e.gilt - dt / G.foeShed);
    }
  }
  function statue(G, e) {
    const t = (e.def.gilt && e.def.gilt.statue) ?? G.statue;
    e.gilt = 1; e.gildedFor = t;
    e.hitbox = null; e.setState(ES.STAGGER); e.stunFor = t + 0.05;   // held where it stands, its pose frozen (js/gilt-view.js)
    tell({ body: e, stage: 'gilded', x: e.x, y: e.y, z: e.z });
  }
  // Gilt added to a body from outside (a `gild` blow, a shattering's leaf): full, it is gilded at once.
  function add(G, b, k, foe) {
    if (foe) {   // (a foe in the air, hidden or not yet in the fight is not frozen where it is)
      if (b.isBoss() || b.training || !b.alive() || b.gildedFor > 0 || b.invulnerable() || !b.grounded || b.hiding || !awake(b) || b.state === ES.LEAP) return;
      b.gilt = Math.min(1, (b.gilt || 0) + k * ((b.def.gilt && b.def.gilt.rate) ?? 1));
      if (b.gilt >= 1) statue(G, b);
    } else {
      if (!b.alive() || b.gildedFor > 0 || b.invulnerable() || !b.grounded || b.state === PS.HELD || b.state === PS.EXECUTE) return;
      b.gilt = Math.min(1, (b.gilt || 0) + k);
      if (b.gilt >= 1) gildPlayer(G, b);
    }
  }
  // A foe's hit with `gild` ({ ring, add }), once as it strikes: every grounded body within `ring` m of where it lands.
  function strike(G, e, enemies, players) {
    const hit = e.state === ES.ACTIVE && e.attack ? e.attack.hits[e.hitIndex] : null, A = hit && (hit.gild || (e.hitIndex === 0 && e.attack.gild));
    if (!A) { e.giltStruck = -1; return; }
    if (e.giltStruck === e.hitIndex) return;
    e.giltStruck = e.hitIndex;
    const bx = hit.box || e.attack.box, fwd = bx ? bx.fwd || 0 : 0, x = e.x + Math.sin(e.yaw) * fwd, z = e.z + Math.cos(e.yaw) * fwd;
    const inside = b => Math.hypot(b.x - x, b.z - z) <= A.ring + (b.radius || 0.4) * 0.5 && Math.abs(b.y - e.y) < 2;
    for (const p of players) if (inside(p)) add(G, p, A.add, false);
    for (const o of enemies) if (o !== e && inside(o)) add(G, o, A.add, true);
    tell({ body: e, stage: 'burst', x, y: e.y, z, r: A.ring });
  }

  // A blow on a statue (Enemy.takeHit, before anything else): it shatters. Its own damage and `shatter` of its bar; the
  // gold leaf knocks down the foes round it and gilds them. Returns what takeHit returns.
  function shatter(e, strike, from) {
    const G = (typeof Game !== 'undefined' && Game.level && Game.level.gilt) || null;
    e.gildedFor = 0; e.gilt = 0;
    const k = G ? G.shatter * ((e.def.gilt && e.def.gilt.shatter) ?? 1) : 0;
    e.loseHp(strike.damage + k * e.def.hp); e.struckTime = 0;
    tell({ body: e, stage: 'shatter', x: e.x, y: e.y, z: e.z, r: G ? G.shards.r : 3 });
    if (G && typeof Game !== 'undefined') for (const o of Game.enemies) {
      if (o === e || !o.alive() || o.isBoss() || Math.hypot(o.x - e.x, o.z - e.z) > G.shards.r || Math.abs(o.y - e.y) > 2) continue;
      if (o.gildedFor > 0) continue;
      add(G, o, G.shards.gilt, true);
      if (!(o.gildedFor > 0)) o.knockDown(G.shards.down);
    }
    if (e.hp <= 0 && e.outlast()) return { died: false, shattered: true };
    if (e.hp <= 0) { e.hitbox = null; e.setState(ES.DEAD); return { died: true, shattered: true }; }
    e.hitbox = null; e.setState(ES.STAGGER); e.stunFor = G ? G.shards.down : 1;
    return { died: false, shattered: true };
  }

  function step(level, enemies, list, dt) {
    if (!level || !level.gilt) return;
    foes(level, enemies, list, dt);
    players(level, list, enemies, dt);
  }
  // With friends: the server gilds the foes (`step` with no players); each browser gilds its own player, by standing
  // (`players`) and by the server's foes' `gild` blows as its copies of them strike (state, attack and hitIndex come in
  // each frame), once a blow as alone.
  function struck(level, enemies, list) {
    const G = level && level.gilt; if (!G) return;
    for (const e of enemies) if (e.alive()) strike(G, e, [], list);
  }
  // A body's gilt for the view, 0..1, and whether it is gilded now.
  const of = b => b.gildedFor > 0 ? 1 : (b.gilt || 0);
  return { step, players, struck, shatter, of };
})();

late.register({ get gilt() { return gilt; } });
export { gilt };
