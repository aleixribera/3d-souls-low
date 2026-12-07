// Moved from js/game-level.js by tools/migrate/to-modules.mjs.
import { inArea, inRect, zoneFighter } from './helpers.js';
import { CONFIG } from './config.js';
import { levelWon } from './terrain.js';
import { PLAYER_DEF } from './data/player.js';
import { ES, PS } from './states.js';
import { events } from './events.js';
import { world } from './world.js';
import { sightLost } from './character.js';
import { FoeMoves } from './foe-moves.js';
import { riot } from './riot.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// 11c. Game: level rules
// ============================================================================
// A level's rules each step: zones and gates, shortcuts, traps, hazards, the next level,
// and alerts. Methods of `Game` (js/game.js).

// The Story frame's foe might (CONFIG.storyRun.foes, pass 266) for enemy `e` in level `L`: every foe of a level with a
// `story` block but its boss (a boss, or the level's `story.boss`, e.g. Gull Rock's Hob); null otherwise.
function storyFoeMight(L, e) {
  return L && L.story && !e.isBoss() && !e.training && e.baseDef.id !== L.story.boss ? CONFIG.storyRun.foes : null;   // (pass 313) level 0's dummies as written
}
// An enemy's whole might in level `L` (Enemy.setMight), with `own` its zone's `might`: the zone's, times the Story frame's foe share. In a Story level (pass 272, Aleix's notes 3-6) a foe's bar is at least
// CONFIG.storyRun.foes.minHp and its poise at least `minPoise` (not a `crowdFoe`), and every blow there is capped at CONFIG.storyRun.blowCap of a full player bar (`cap`, in
// damage). The zone's `rest` (its idle gaps' speed), `chain` (how readily it strings attacks on) and `fires: false` (no
// fire left on the floor) are Story's alone.
// Game.onRoad and tools/story-curve.cjs both use it, so the tool measures what the game spawns.
function levelMight(L, e, own) {
  const m = { pace: 1, health: 1, damage: 1 }, o = own || {}, s = storyFoeMight(L, e) || {};
  let health = m.health * (o.health ?? 1) * (s.health ?? 1);
  // (pass 426, freeflow) a crowd foe (its def's `crowdFoe`: Corvel's Dock Thug) keeps its own small bar and poise: quick
  // to beat is what it is for (docs/combat-freeflow.md "One system for every foe")
  const floor = !e.baseDef.crowdFoe;
  if (s.minHp && floor) health = Math.max(health, s.minHp / e.baseDef.hp);
  const poise = s.minPoise && floor ? Math.max(e.baseDef.poise || 0, s.minPoise) : undefined;
  return { pace: m.pace * (o.pace ?? 1) * (s.pace ?? 1), health, damage: m.damage * (o.damage ?? 1) * (s.damage ?? 1),
    rest: (o.rest ?? 1) * (s.rest ?? 1), chain: o.chain ?? 1, fires: o.fires !== false, poise, cap: L && L.story ? CONFIG.storyRun.blowCap * PLAYER_DEF.stats.maxHp : Infinity };
}

// ---- Noise (pass 388; docs/islands/hushfall/sheet.md "Noise is the island's rule") ----------------------------------------
// A level's `noise` makes what the players do heard, and what is heard wakes and draws foes by distance. Run wherever a
// fight is simulated: Game.update alone, levelStep in js/lobby-sim.js with friends. The level's data (all m but `hunt`):
//   run    how far a running player is heard (faster than a walk; a walk is silent), every CONFIG.noise.runEvery s
//   roll   how far a dodge is heard, as it starts
//   blow   how far a blow landed is heard (a foe's health fell this step), from the foe
//   shout  how far a foe's cry carries as it notices (unaware to awake, for any reason), so a loud fight spreads
//   hunt   s a foe drawn by noise hunts past its leash (it comes over the span to the noise)
//   creep  (optional) while a `still` zone's foe that has not noticed is this near, a plain push stays a walk; running in
//          takes the dash held (Player.update)
// A fight opts in (its zone): `hear` (0-4: its foes hear a noise within its reach x hear; a Temple Dog's 2.5, asleep 0.6)
// and `still` (true: stepping into its ground does not wake them; noise, a foe that sees you, or a blow does). Any other
// source (a bell's toll) calls noise.make. Emits `noise` ({ x, y, z, r, kind, shown }) for the view and `alert` for each foe it woke.
// (pass 457, Aleix's note 5 of 2026-12-05 night: "Improve the detection areas for all enemies everywhere") Every Story
// level hears by default: a level without its own `noise` runs CONFIG.noise.story, where every foe hears at its `hear`
// (no zone needs to opt in), a fight's blows bring the foes near it that had not noticed, and a foe's cry as it notices
// calls its friends. Only a level's own noise is drawn as rings (`shown`); `noise: false` turns hearing off.
const noise = (() => {
  const heard = [];   // the noises made since the last step (reused); `make` queues only while a level with noise runs
  let n = 0, on = null;
  const bodies = new Map();   // per player (its id, else the body): where it stood last step, mid-dodge, the run's clock;
                              // kept here, as the lobby rebuilds its players' stand-ins every tick (review, pass 388)
  const nearest = (list, x, z) => { let b = null, d = Infinity; for (const p of list) { if (!p.alive()) continue; const q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; b = p; } } return b; };
  // The noise level `L` runs on: its own, or (a Story level) the default; null for none.
  const of = L => !L || L.noise === false ? null : L.noise || (L.story ? CONFIG.noise.story : null);
  function make(x, y, z, r, kind) {
    if (typeof events !== 'undefined') events.emit('noise', { x, y, z, r, kind, shown: !on || !!on.noise });
    if (!on) return;
    const q = heard[n] || (heard[n] = {}); n++;
    q.x = x; q.y = y; q.z = z; q.r = r; q.kind = kind;
  }
  // Has this foe not noticed anyone yet (praying, asleep, crouched)?
  const unaware = e => e.in('unaware') || e.state === ES.DORMANT;
  // A `still` zone's fighters wake on entering only once one of them is up; any other zone's wake as ever.
  const stirs = z => !z.still || z.actors.some(a => a.alive() && !unaware(a));
  function step(level, enemies, players, dt) {
    const N = of(level);
    if (!N) { on = null; n = 0; return; }
    if (on !== level) { on = level; bodies.clear(); }
    for (const p of players) {
      if (!p.alive()) continue;
      const key = p.id ?? p, b = bodies.get(key) || bodies.set(key, { x: p.x, z: p.z, rolled: false, run: 0 }).get(key);
      const rolling = p.state === PS.ROLL;
      if (rolling && !b.rolled && N.roll) make(p.x, p.y, p.z, N.roll, 'roll');
      b.rolled = rolling;
      b.run = Math.max(0, b.run - dt);
      const moved = Math.hypot(p.x - b.x, p.z - b.z) / Math.max(dt, 1e-6), speed = Number.isFinite(p.vx) ? Math.max(Math.hypot(p.vx, p.vz || 0), moved) : moved;
      b.x = p.x; b.z = p.z;
      if (N.run && !rolling && speed > CONFIG.player.walkSpeed * CONFIG.noise.runAbove && speed < CONFIG.noise.runBelow && b.run === 0) { make(p.x, p.y, p.z, N.run, 'run'); b.run = CONFIG.noise.runEvery; }
    }
    for (const e of enemies) {
      if (e.noiseHp !== undefined && e.hp < e.noiseHp - 1e-6 && N.blow) make(e.x, e.y, e.z, N.blow, 'blow');
      e.noiseHp = e.hp;
      // a foe that has just noticed someone near it cries out (one woken far off by a noise or an alert does not: no chain
      // of cries wakes the island)
      const up = e.alive() && !unaware(e), near = up && e.noiseUp === false && N.shout ? nearest(players, e.x, e.z) : null;
      if (near && Math.hypot(near.x - e.x, near.z - e.z) <= (e.notice || CONFIG.alert.radius) + 2) make(e.x, e.y, e.z, N.shout, 'shout');
      e.noiseUp = up;
    }
    for (let i = 0; i < n; i++) {
      const q = heard[i], by = nearest(players, q.x, q.z);
      if (!by) break;
      for (const e of enemies) {
        const hear = e.hear > 0 ? e.hear : level.noise ? 0 : N.hear;   // its zone's hearing; on the default, every foe's
        if (!(hear > 0) || !e.alive() || !unaware(e)) continue;
        if (Math.hypot(e.x - q.x, e.y - q.y, e.z - q.z) > q.r * hear) continue;
        if (e.wake(by)) {
          e.huntTime = Math.max(e.huntTime || 0, N.hunt || 0);
          e.noiseUp = true;   // drawn by a noise: its own cry is the alert's, not a second noise
          // a level with `alert` announces it in Game.spreadAlert (one alert, not two: review, pass 388)
          if (!level.alert && typeof events !== 'undefined') events.emit('alert', { enemy: e, noise: q.kind });
        }
      }
    }
    n = 0;   // heard; a noise made between steps (a bell's toll) waits for the next one
  }
  return { step, make, stirs, unaware, of };
})();

// ---- Bells (pass 391; docs/islands/hushfall/sheet.md "The bells fight on your side, fairly", CONFIG.bells) -------------
// A level's `bells` ([{ id, x, z, y? }]) hang where its fights are; a fight (its zone) names the bells it fights beside
// (`bells: [ids]`): a bell hums only while one of its fights is not yet won, from blows landed on foes within `fill` m.
// Full, it shakes (the tell), then tolls: a wave along the ground out to `ring` m that downs every grounded body its front
// meets, with no damage: the players (Player.knockDown) and each foe whose zone member opts in (`toll`: s it lies down;
// Enemy.knockDown). A dash's i-frames, a jump or standing outside let it by. The toll is a noise (the level's
// `noise.toll` m). Run where a fight is simulated: Game.update alone; levelStep in js/lobby-sim.js with friends, where the
// players are their browsers' own: the server's step downs foes and sends `bell` events, and each browser runs the wave
// on its own player (`present`, `waves`). Emits `bell` ({ id, hum, stage: 'hum'|'shake'|'toll'|'rest' }) for the view.
const bells = (() => {
  let on = null, list = [];
  const byId = new Map();
  // The level's bells as live state, (re)built when the level changes or `reset` is called (a respawn, a new run).
  function build(level, zones) {
    on = level; list = []; byId.clear();
    for (const b of level.bells || []) {
      const B = { id: b.id, x: b.x, z: b.z, y: b.y ?? (typeof world !== 'undefined' && world.floorY ? world.floorY(b.x, b.z, 60) : 0),
        hum: 0, blows: 0, quiet: 0, shake: 0, front: -1, rest: 0, hit: new Set(), zones: (zones || []).filter(z => (z.bells || []).includes(b.id)) };
      if (!Number.isFinite(B.y)) B.y = 0;
      list.push(B); byId.set(b.id, B);
    }
  }
  const tell = (B, stage) => { if (typeof events !== 'undefined') events.emit('bell', { id: B.id, hum: B.hum, stage, x: B.x, y: B.y, z: B.z }); };
  const live = B => B.zones.some(z => !z.gate || !z.gate.open);
  // The wave: its front moves out `ring / wave` m/s; a body is down when the front is on it (within width / 2 and its
  // radius) while it stands on the bell's ground and nothing makes it untouchable.
  function waves(dt, bodies, foes) {
    const C = CONFIG.bells;
    for (const B of list) {
      if (B.front < 0) continue;
      B.front += C.ring / C.wave * dt;
      if (bodies) for (const p of bodies) {
        if (!p.alive() || B.hit.has(p)) continue;
        const d = Math.hypot(p.x - B.x, p.z - B.z);   // outside the drawn ring (its centre past `ring`) is safe (review, pass 391)
        if (d > C.ring || Math.abs(d - B.front) > C.width / 2 + (p.radius || 0.4) || Math.abs(p.y - B.y) > C.reach || !p.grounded) continue;
        if (p.knockDown(C.down)) B.hit.add(p);
      }
      if (foes) for (const e of foes) {
        if (!(e.toll > 0) || !e.alive() || B.hit.has(e)) continue;
        const d = Math.hypot(e.x - B.x, e.z - B.z);
        if (d > C.ring || Math.abs(d - B.front) > C.width / 2 + (e.radius || 0.5) || Math.abs(e.y - B.y) > C.reach) continue;
        if (e.knockDown(e.toll)) B.hit.add(e);
      }
      if (B.front > C.ring) { B.front = -1; B.hit.clear(); }
    }
  }
  // The nearest bell to (x, z) within `r` m that could hum now: not shaking, tolling or resting, its fight not yet won.
  function nearestLive(x, y, z, r) {
    const C = CONFIG.bells; let best = null, bd = r;
    for (const B of list) {
      if (B.shake > 0 || B.front >= 0 || B.rest > 0 || !live(B) || Math.abs(y - B.y) > C.reach * 2) continue;
      const d = Math.hypot(x - B.x, z - B.z); if (d <= bd) { bd = d; best = B; }
    }
    return best;
  }
  function addBlows(B, k) {
    const C = CONFIG.bells;
    B.quiet = 0; B.blows += k;
    while (B.blows >= C.blows && B.hum < C.steps) { B.blows -= C.blows; B.hum++; if (B.hum >= C.steps) { B.shake = C.shake; B.blows = 0; tell(B, 'shake'); } else tell(B, 'hum'); }
  }
  // (pass 395) Foes that ring bells themselves (Hushfall's sheet "Foes"):
  //  - a def's `beat` (Enemy.keepBeat): each tock is a noise `beat.ring` m wide and adds `beat.blows` blows to the nearest
  //    live bell within `beat.reach` m, so a long fight beside him fills it on its own;
  //  - a hit's `bell: 'toll'`: as the blow strikes, the nearest live bell within CONFIG.bells.fill m of where it lands goes
  //    full and shakes (the whole tell, then the toll), at most once each `strike` s per bell.
  function foeRings(level, e, C) {
    if (e.def.beat && (e.tocks || 0) !== (e.tocksHeard || 0)) {
      e.tocksHeard = e.tocks || 0;
      const Bt = e.def.beat;
      if (level.noise && Bt.ring) noise.make(e.x, e.y, e.z, Bt.ring, 'beat');
      const B = nearestLive(e.x, e.y, e.z, Bt.reach);
      if (B) addBlows(B, Bt.blows);
    }
    const hit = e.state === ES.ACTIVE && e.attack ? e.attack.hits[e.hitIndex] : null;
    if (!hit || !hit.bell) { e.bellStruck = false; return; }
    if (e.bellStruck) return;
    e.bellStruck = true;
    const bx = hit.box || e.attack.box, fwd = bx ? bx.fwd || 0 : 0, fx = e.x + Math.sin(e.yaw) * fwd, fz = e.z + Math.cos(e.yaw) * fwd;
    const B = nearestLive(fx, e.y, fz, C.fill);
    if (!B || (B.struck || 0) > 0) return;
    B.struck = C.strike; B.hum = C.steps; B.blows = 0; B.quiet = 0; B.shake = C.shake; tell(B, 'shake');
  }
  // A step: hums from blows, the shake, the toll; `players` the bodies this machine owns ([] on the server with friends).
  function step(level, enemies, players, dt, zones) {
    if (!level || !level.bells) { on = null; list = []; return; }
    if (on !== level) build(level, zones);
    const C = CONFIG.bells;
    for (const e of enemies) {
      foeRings(level, e, C);
      const was = e.bellHp; e.bellHp = e.hp; e.bellGap = Math.max(0, (e.bellGap || 0) - dt);
      if (was === undefined || !(e.hp < was - 1e-6) || e.bellGap > 0) continue;
      e.bellGap = C.gap;   // (review, pass 391) a burn's loss every step is not a string of blows
      for (const B of list) {
        if (B.shake > 0 || B.front >= 0 || B.rest > 0 || B.hum >= C.steps || !live(B)) continue;
        if (Math.hypot(e.x - B.x, e.z - B.z) > C.fill || Math.abs(e.y - B.y) > C.reach * 2) continue;
        B.quiet = 0;
        if (++B.blows >= C.blows) { B.blows = 0; B.hum++; if (B.hum >= C.steps) { B.shake = C.shake; tell(B, 'shake'); } else tell(B, 'hum'); }
      }
    }
    for (const B of list) {
      if (B.struck > 0) B.struck = Math.max(0, B.struck - dt);
      if (B.rest > 0) { B.rest = Math.max(0, B.rest - dt); continue; }
      if (B.shake > 0) {
        B.shake -= dt;
        if (B.shake <= 1e-9) {   // the toll
          B.shake = 0; B.hum = 0; B.blows = 0; B.front = 0; B.hit.clear(); B.rest = C.rest + C.wave;
          tell(B, 'toll');
          if (level.noise && level.noise.toll) noise.make(B.x, B.y, B.z, level.noise.toll, 'toll');
        }
        continue;
      }
      if (B.hum > 0 && (B.quiet += dt) >= C.fade) { B.quiet = 0; B.hum--; B.blows = 0; tell(B, 'hum'); }
    }
    waves(dt, players, enemies);
  }
  // In a browser with friends: the server's `bell` event, shown here; a toll starts the wave on this browser's own player.
  function present(level, d) {
    if (on !== level) build(level, null);
    const B = byId.get(d.id);
    if (!B) return;
    B.hum = d.hum;
    if (d.stage === 'shake') B.shake = CONFIG.bells.shake;
    if (d.stage === 'toll') { B.shake = 0; B.hum = 0; B.front = 0; B.hit.clear(); }
    if (typeof events !== 'undefined') events.emit('bell', d);
  }
  // The view's read (js/bell-view.js): each bell's hum, shake left and wave front.
  const view = () => list;
  const reset = () => { on = null; list = []; byId.clear(); };
  return { step, waves: (dt, bodies) => { for (const B of list) if (B.shake > 0) B.shake = Math.max(0, B.shake - dt); waves(dt, bodies, null); }, present, view, reset };
})();

Object.assign(Game, {
  // A level's enemy, made as strong as its chapter of the road and its zone (levelMight); unchanged off a level. `own`:
  // its zone's own `might` ({ pace, health, damage, rest, chain, fires }, each a share), e.g. a gentler first fight.
  onRoad(e, own) {
    if (this.kind !== 'level') return e;
    e.setMight(levelMight(this.level, e, own));
    return e;
  },
  // ---- level -------------------------------------------------------------------------------------
  // Gated zones: spawn on entry, lift the gate when all the zone's enemies fall. Complete when all gates are open.
  // Shortcut gates (`opensFrom`) open for good once the player reaches their far side, on the gate's floor; sealed
  // gates never open. Traps: standing on the trap's floor in its trigger starts the warning; when the warning runs
  // out, its collapse area becomes a hole for good (through resting and dying, like an opened shortcut).
  updateLevel(dt) {
    const p = this.player, V = CONFIG.level, party = this.allies().filter(a => a.alive());
    for (const z of this.zones) {
      // a zone may name its floor (pass 252: its fighters start above it)
      const floor = z.floor ?? (z.actors.length ? z.actors[0].home.y : p.y), onFloor = a => Math.abs(a.y - floor) <= CONFIG.height.reach + V.zoneFloorSlack;
      const actor = party.find(a => (typeof z.trigger === 'number' ? a.x > z.trigger : inArea(z.trigger, a.x, a.z)) && onFloor(a));
      const entered = !!actor;
      if (!z.spawned && entered) this.spawnZone(z);   // normally already standing there since the start
      if (entered && z.bandDue) this.spawnBand(z);   // (pass 440) the parades' passers step onto its fight (js/parade.js)
      // `wakeZones` levels (v4.3.1): while the player is in a zone (on its floor), every member and every dispersed enemy
      // tied to it (`zone`: its archers, its gargoyles) is awake and on them, so none sleeps in a corner holding the gate shut.
      // v7.0: one that lost sight of the player (round a house, a pillar) keeps hunting toward where they are now, instead of
      // being flipped back to the chase every step (that froze it in place: the chase loses sight and searches again).
      // (pass 341) held, once started, while the player stays within CONFIG.level.fightHold m of its place (zoneFighter)
      const holder = this.level.wakeZones && !z.gate.open ? zoneFighter(z, party) : null;
      if (holder)
        for (const e of this.enemies) {
          if (e.zone !== z.id || !e.alive()) continue;
          if (typeof riot !== 'undefined' && riot.busy(e)) continue;   // (pass 387) on the other side in its riot (js/riot.js), not hunting the player
          e.huntTime = CONFIG.ai.huntTime;   // its own fight: no leash pulls it home while the player stays in it
          if (e.state === ES.SEARCH) { e.lastSeen = { x: holder.x, z: holder.z }; e.searchLook = 0; e.stateTime = 0; }
          else if (e.hiding) { if (z.actors.every(a => a === e || !a.alive() || a.hiding)) FoeMoves.reveal(e); }   // (pass 374) a hider holds out till it is the last
          else if ((e.in('unaware') || e.state === ES.DORMANT) && noise.stirs(z)) e.wake(holder);   // (pass 388) a `still` fight waits for a noise
        }
      if (((z.actors.length && z.actors.every(a => !a.alive())) || z.beaten) && !z.gate.open) {
        z.gate.open = true; if (z.gate.none) z.gate.lift = 1;   // nothing to lift (pass 283)
        events.emit('gateOpened', { gate: z.gate });
        if (z.way) this.faceWay(z.way);   // (pass 361) the camera turns to the way on (once a lock lets go)
      }
    }
    for (const g of world.gates) {
      if (g.opensFrom && !g.open && party.some(a => inRect(g.opensFrom, a.x, a.z) && Math.abs(a.y - g.y) <= CONFIG.height.reach)) {
        g.open = true;
        events.emit('gateOpened', { gate: g, shortcut: true });
      }
      if (g.open) g.lift = Math.min(1, g.lift + dt / V.gateLiftTime);
    }
    // Hazard floors (a level's `hazards`, Player.standInHazards). Enemies are of the rot and wade through it unharmed.
    p.standInHazards(dt, this.hazardTimers);
    for (const t of world.traps) {
      if (t.state === 'set' && party.some(a => a.alive() && a.grounded && a.state !== PS.EXECUTE && inRect(t.trigger, a.x, a.z) && Math.abs(a.y - t.y) < CONFIG.height.stepUp)) {
        t.state = 'warning'; t.timer = 0;
        events.emit('trapWarning', { trap: t });
      } else if (t.state === 'warning') t.timer += dt;
      else if (t.state === 'sprung') t.dropTime += dt;
      if (t.state === 'warning' && t.timer >= t.warning - 1e-9) {
        t.state = 'sprung'; world.openHole(t.region, t.collapse);
        events.emit('trapSprung', { trap: t });
      }
    }
    if (!this.complete && levelWon(this.level, this.zones)) {
      this.complete = true;
      events.emit('levelComplete');
    }
    // Carry straight on into the next level: wait, fade to black, then load it. A level with an `ending` hands that to
    // its ending (js/finale.js), which loads the next level after its cards.
    const next = this.complete && !this.level.ending && this.nextLevelId();
    if (next && p.alive()) {
      const N = CONFIG.nextLevel;
      this.nextTimer += dt;
      if (this.nextTimer >= N.delay) late.$('fade').classList.add('show');
      if (this.nextTimer >= N.delay + N.fadeTime) {
        this.loadingFirst(...this.levelCard(next), () => this.startLevel(next));
      }
    }
  },

  // Alert (levels with `alert`): each enemy that just noticed the player wakes unaware enemies near it with a clear
  // line between them (props aside), and every enemy of its zone; the woken pass it on. `was`: enemies unaware before this step.
  spreadAlert(was) {
    const R = CONFIG.alert.radius, p = this.player;
    // (pass 387) a rioting foe woke on the other side, not on the player (js/riot.js): it alerts no one
    const queue = this.enemies.filter(e => was.has(e) && e.alive() && !e.in('unaware') && e.state !== ES.DORMANT && !(typeof riot !== 'undefined' && riot.busy(e)));
    for (const e of queue) events.emit('alert', { enemy: e });
    while (queue.length) {
      const a = queue.shift(), target = p;
      for (const e of this.enemies) {
        const mate = !!a.zone && e.zone === a.zone;
        if (e === a || (!mate && (Math.hypot(e.x - a.x, e.z - a.z) > R || sightLost(a, e)))) continue;
        if (e.wake(target)) { events.emit('alert', { enemy: e, by: a }); queue.push(e); }
      }
    }
  },
});

late.register({ get storyFoeMight() { return storyFoeMight; }, set storyFoeMight(v) { storyFoeMight = v; }, get levelMight() { return levelMight; }, set levelMight(v) { levelMight = v; }, get noise() { return noise; }, get bells() { return bells; } });
export { storyFoeMight, levelMight, noise, bells };
