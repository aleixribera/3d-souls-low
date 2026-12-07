// Moved from js/arena-kit.js by tools/migrate/to-modules.mjs.
import { clamp, inArea, inRect, lerp } from './helpers.js';
import { CONFIG } from './config.js';
import { inRegion, terrainFor } from './terrain.js';
import { ES, PS } from './states.js';
import { events } from './events.js';
import { world } from './world.js';
import { late } from './late.js';
// ============================================================================
// The arena kit (PLAN S3): mechanics that keep coming back, each a field a level opts into
// ============================================================================
// Engine code, run wherever a fight is simulated: Game.update for a fight alone (Practice, Story), and the lobby's
// simulation (js/lobby-sim.js) for Boss Rush online and alone, and Story with friends. The simulation owns the kit's
// state and sends it in each frame (`kit`); a browser in the lobby follows it (follow, sync) and hurts only its own body,
// as it does with the fires enemies leave (each client owns its health). Drawing: js/arena-kit-view.js. Greybox rooms:
// js/levels/kit-*.js.
//
// Mechanic 1, `shifts`: the arena changes mid-fight (Devil May Cry). A level's `shifts` is an ordered list; each waits
// for the one before it, then starts when its `at` is met:
//   at: { health: f }   the fight's bosses (with none, its foes) have `f` of their health left or less, every phase counted
//   at: { time: s }     `s` seconds into the fight
//   at: { zone: id, time? } (pass 217, a level of rooms) `time` s (0 if left out) after a player first stands in that gated
//                       zone's trigger; a zone already won (a death after it, a saved game) has it changed at once
// From its start it warns for `warn` s (drawn on the floor and walls), then changes the arena for good:
//   hazards: [{ id, rect: [x0, x1, z0, z1], dps, y? }]   floors that burn whoever stands on them (world.hazards, so
//                       Player.standInHazards, the bots and their route search all see them); a jump clears them
//   bounds: { halfX, halfZ }   (arena layout) the walls close in to these half sizes, sliding over `close` s
//                       (CONFIG.arenaKit.close if left out); bodies outside are pushed in with them (character.js)
//
// Mechanics 2-6 (pass 211; the crude first form of each, the fuller one in BACKLOG.md):
//   kickables: [{ id, at: [x, z], damage? }]   things to kick: a barrel any player walks or rolls into flies off, away from
//                       them; one that meets a foe in flight strikes it (`damage`, CONFIG.arenaKit.props.damage) and breaks,
//                       back at its place `back` s later. The simulation owns them; frames carry where they are.
//   pads: [{ id, at: [x, z], height, to? }]   the air: a player who steps on one is thrown `height` m up (towards `to`,
//                       landing there); the jump attack from that height is the plunge. Fall damage starts past
//                       CONFIG.fall.safe, so `height` stays under it.
//   spikes: [{ id, rect, period, up, offset?, damage, foeDamage? }]   spikes that hurt foes too: every `period` s (shifted `offset` s)
//                       a plate warns for CONFIG.arenaKit.traps.warn s, then springs for `up` s; each body on it then
//                       (players, the boss, its foes) takes `damage` (a foe `foeDamage`, if given) once a spring. A clock, so a browser draws it alone.
//   belts: [{ id, rect, flow: [vx, vz] }]   moving ground: whoever stands on it (players and foes) is carried at `flow` m/s.
//   ropes: [{ id, from: [x, z], to: [x, z], height }]   a rope slung across the arena: a player who steps on its `from`
//                       end rides it to `to`, hanging CONFIG.arenaKit.ropes.hang m under it; an air attack lets go (a plunge).
// Every one of these may carry `y` (pass 217): the floor it stands on in a level of rooms (`layout: 'rooms'`, its
// floors at several heights; 0 if left out). A body more than a step off that floor passes over or under it; a rope's
// `height` is above its `y`; a barrel flies inside the room (or ramp) it stands in. On an arena layout `y` stays 0.
// The players' own bodies (Game.update's, the lobby's bots, a browser's own body online) get the pads, ropes, belts and
// spikes where they are simulated; the foes everywhere the fight is (never in a browser online: it follows frames).
const arenaKit = (() => {
  const K = () => CONFIG.arenaKit;
  // The share of their health the fight's bosses have left, 0-1: each boss's bars still to come and the one it is on,
  // averaged over the bosses (a fallen one counts 0). A phase begun mid-bar (`at`, `alone`: js/enemy.js) is no bar of
  // its own. With no boss, the foes' bars. 1 with nobody.
  const ownBar = (B, id, i) => i === 0 || !(B.phases[id].at || B.phases[id].alone);
  function bossHealth(enemies) {
    const bosses = enemies.filter(e => e.isBoss && e.isBoss()), list = bosses.length ? bosses : enemies;
    let sum = 0;
    for (const e of list) {
      if (!e.alive()) continue;
      // kneeling between bars (ES.PHASE) its new bar is still filling: count it as filled, or every shift would come due at once
      const ids = e.phaseIds || [null], B = e.baseDef, at = Math.max(0, e.phase || 0);
      const bar = e.state === ES.PHASE ? (e.def.fill ?? 1) : e.def.hp > 0 ? clamp(e.hp / e.def.hp, 0, 1) : 0;
      const bars = e.phaseIds ? ids.filter((id, i) => ownBar(B, id, i)).length : 1;
      const after = e.phaseIds ? ids.filter((id, i) => i > at && ownBar(B, id, i)).length : 0;
      sum += (after + bar) / bars;
    }
    return list.length ? sum / list.length : 1;
  }
  // A world's kit, made with it (makeWorld): null for a level that opts into nothing.
  const FIELDS = ['shifts', 'kickables', 'pads', 'spikes', 'belts', 'ropes'];
  const list = (def, f) => Array.isArray(def[f]) ? def[f] : [];
  function attach(def, w) {
    if (!FIELDS.some(f => list(def, f).length)) { w.kit = null; return w; }
    const base = { minX: w.minX, maxX: w.maxX, halfZ: w.halfZ }, shifts = list(def, 'shifts');
    // each shift's burning floors, made once (their identities key the burn clocks: Player.standInHazards)
    const hazards = shifts.map(s => (s.hazards || []).map(h => ({ ...h, y: h.y ?? 0, kind: 'fire', shift: s.id })));
    w.kit = { shifts, hazards, time: 0, starts: [], base, baseHazards: w.hazards || [], timers: new Map(), on: [], stamp: '',
              props: list(def, 'kickables').map(p => ({ def: p, x: p.at[0], z: p.at[1], y: p.y ?? 0, vx: 0, vz: 0, gone: 0, box: roomOf(def, p) })),
              zoneSeen: new Map(),
              pads: list(def, 'pads'), spikes: list(def, 'spikes'), belts: list(def, 'belts'), ropes: list(def, 'ropes'),
              riders: new WeakMap(), sprung: new WeakMap(), lastPad: new WeakMap() };
    apply(w);
    return w;
  }
  // The room (or ramp) a thing of the kit stands in, on a level of rooms: its rect, which a barrel stays inside.
  function roomOf(def, o) {
    if (def.layout !== 'rooms') return null;
    const y = o.y ?? 0, r = terrainFor(def).regions.find(R => inRegion(R, o.at[0], o.at[1]) && (R.kind === 'ramp' || R.lo === y));
    return r ? r.rect : null;   // a shaped room's bounds (pass 241): a barrel flies inside them
  }
  // world.hazards and the bounds from the kit's clock and the shifts started so far.
  function apply(w) {
    const k = w.kit; if (!k) return;
    const hazards = k.baseHazards.slice();
    let minX = k.base.minX, maxX = k.base.maxX, halfZ = k.base.halfZ;
    k.on.length = 0;
    for (let i = 0; i < k.starts.length; i++) {
      const s = k.shifts[i], t = k.time - k.starts[i], live = t >= s.warn;
      k.on.push(live ? 1 : clamp(t / s.warn, 0, 1) - 1);   // the view's clock: -1..0 warning, 1 changed
      if (live) for (const h of k.hazards[i]) hazards.push(h);
      if (s.bounds && Number.isFinite(minX)) {
        const f = clamp((t - s.warn) / (s.close || K().close), 0, 1);
        minX = lerp(minX, -s.bounds.halfX, f); maxX = lerp(maxX, s.bounds.halfX, f); halfZ = lerp(halfZ, s.bounds.halfZ, f);
      }
    }
    w.hazards = hazards;
    if (Number.isFinite(k.base.minX)) { w.minX = minX; w.maxX = maxX; w.halfZ = halfZ; }
    // what the bots' route grid keys on (js/bot-navigation.js): the floors burning and the walls, to the metre
    k.stamp = hazards.length + ':' + Math.round(minX) + ':' + Math.round(maxX) + ':' + Math.round(halfZ);
  }
  // The fight starts over in the same world (a death or a rest alone: Game.respawnEnemies): the arena as it began.
  function reset(w) {
    const k = w && w.kit; if (!k) return;
    k.time = 0; k.starts = []; k.timers.clear(); k.zoneSeen.clear(); k.riders = new WeakMap(); k.sprung = new WeakMap(); k.lastPad = new WeakMap();
    for (const p of k.props) home(p);
    apply(w);
  }
  // One step of the fight, where it is simulated. `body`: a body this step also burns (a fight alone that is not a
  // level, whose own rules burn the player: Game.updateLevel); none on the lobby's simulation (its bots burn there).
  // `own`: the players' bodies this simulation moves (Game.update's player; the lobby's bots), which get the pads, ropes,
  // belts and spikes; `near`: every player body that can kick a prop (the lobby's people too, where their browsers put them).
  function step(game, dt, body = null, own = null, near = own) {
    const w = world, k = w && w.kit; if (!k || game.complete) return;
    k.time += dt;
    const next = k.shifts[k.starts.length], due = next && dueAt(k, next, game, own);
    if (due) {
      k.starts.push(due === 'won' ? k.time - next.warn - 1e-6 : k.time);   // a zone already won: changed at once, no warning
      events.emit('arenaShift', { shift: next, index: k.starts.length - 1 });
    }
    apply(w);
    if (body) hurt(body, dt);
    else if (own) for (const b of own) if (b) moveOwn(k, b, dt);
    for (const e of game.enemies) if (e.alive()) foeStep(k, e, dt);
    if (k.props.length) kickProps(k, w, dt, near || [], game.enemies);
  }
  // Whether a shift starts this step: true, 'won' (its zone is already won: changed at once), or false.
  function dueAt(k, s, game, own) {
    const a = s.at;
    if (a.zone !== undefined) {
      const z = (game.zones || []).find(q => q.id === a.zone);
      if (!z) return false;
      // won before the clock started over (a death after it, Continue): changed at once; won live, its warning first
      if (z.gate && z.gate.open && !k.zoneSeen.has(s.id)) return 'won';
      const floor = z.floor ?? (z.actors && z.actors.length ? z.actors[0].home.y : null);   // on the zone's floor, as the game's own zone entry (Game.updateLevel)
      const inZone = b => b && b.alive() && inArea(z.trigger, b.x, b.z) && (floor === null || Math.abs(b.y - floor) <= CONFIG.height.reach + CONFIG.level.zoneFloorSlack);
      if (!k.zoneSeen.has(s.id) && (own || []).some(inZone)) k.zoneSeen.set(s.id, k.time);
      if (z.gate && z.gate.open) return true;
      return k.zoneSeen.has(s.id) && k.time - k.zoneSeen.get(s.id) >= (a.time || 0);
    }
    return a.time !== undefined ? k.time >= a.time : bossHealth(game.enemies) <= a.health;
  }
  // A body on the floor a thing of the kit stands on (`y`), within a step of it.
  const onFloor = (b, o) => Math.abs(b.y - (o.y ?? 0)) <= CONFIG.height.stepUp + 0.2;
  // A browser in the lobby between frames: its clock runs on, so the walls slide smoothly and the props fly on; only a
  // frame starts a shift or strikes with a prop.
  function follow(w, dt) {
    const k = w && w.kit; if (!k) return;
    k.time += dt; apply(w);
    for (const p of k.props) {
      if (p.gone > 0) { if ((p.gone -= dt) <= 0) home(p); }   // back at its place, as the simulation puts it
      else flyProp(p, w, dt);
    }
  }

  // ---- the players' bodies: pads, ropes, belts, spikes ----
  const R = () => K().ropes, P = () => K().pads;
  const canStart = b => b.alive() && b.grounded && (b.state === PS.IDLE || b.state === PS.WALK || b.state === PS.ROLL);
  function moveOwn(k, b, dt) {
    if (!b.alive || !b.alive()) { k.riders.delete(b); return; }
    belt(k, b, dt);
    spikes(k, b, false);
    if (!b.alive()) return;
    // a rope: ridden from its `from` end; an air attack (or a blow, a grab) lets go
    const ride = k.riders.get(b);
    if (ride) { hang(k, b, ride, dt); return; }
    for (const r of k.ropes) {
      if (canStart(b) && onFloor(b, r) && Math.hypot(b.x - r.from[0], b.z - r.from[1]) <= R().r) {
        const ride = { rope: r, s: 0 }; k.riders.set(b, ride); b.setState(PS.FALL); hang(k, b, ride, 0);
        events.emit('arenaKit', { what: 'rope', x: b.x, z: b.z }); return;
      }
    }
    // a pad: thrown up, towards its `to`
    for (const p of k.pads) {
      if (!canStart(b) || !onFloor(b, p) || Math.hypot(b.x - p.at[0], b.z - p.at[1]) > P().r || k.time - (k.lastPad.get(b) ?? -Infinity) < P().rest) continue;
      const vy = Math.sqrt(2 * CONFIG.gravity * p.height), flight = 2 * vy / CONFIG.gravity;
      b.vy = vy; b.grounded = false; b.peak = b.y;
      if (p.to) { b.vx = (p.to[0] - b.x) / flight; b.vz = (p.to[1] - b.z) / flight; }
      b.setState(PS.JUMP); k.lastPad.set(b, k.time);
      events.emit('arenaKit', { what: 'pad', x: b.x, z: b.z });
      return;
    }
  }
  function hang(k, b, ride, dt) {
    const r = ride.rope, dx = r.to[0] - r.from[0], dz = r.to[1] - r.from[1], len = Math.hypot(dx, dz) || 1;
    if (b.state !== PS.FALL && b.state !== PS.JUMP) { k.riders.delete(b); return; }   // an air attack: the drop
    ride.s = Math.min(len, ride.s + R().speed * dt);
    const u = ride.s / len;
    b.x = r.from[0] + dx * u; b.z = r.from[1] + dz * u; b.y = (r.y ?? 0) + r.height - R().hang; b.peak = b.y;
    b.vx = dx / len * R().speed; b.vz = dz / len * R().speed; b.vy = 0; b.grounded = false;
    b.yaw = Math.atan2(dx, dz);
    if (ride.s >= len) k.riders.delete(b);   // the far end: it lets go and falls
  }
  // A body on a belt is carried with it (only on the ground: a jump clears it).
  // Pinned bodies stay: a Finishing Blow (both sides), a grip, a rooted or burrowed foe.
  const pinned = b => !!(b.exec || b.held || b.netExec || b.state === PS.EXECUTE || b.state === PS.HELD || b.state === ES.EXECUTED
    || (b.def && b.def.rooted) || (b.burrowed && b.burrowed()));
  function belt(k, b, dt) {
    if (!k.belts.length || b.grounded === false || pinned(b)) return;
    for (const t of k.belts) if (inRect(t.rect, b.x, b.z) && onFloor(b, t)) { b.x += t.flow[0] * dt; b.z += t.flow[1] * dt; late.clampToWorld(b); }
  }
  // Spikes up under a body on the ground strike it once a spring: a player loses the health, a foe takes the blow.
  const springN = (k, t) => Math.floor((k.time + (t.offset || 0)) / t.period);   // which spring of its cycle
  const springAt = (k, t) => { const u = k.time + (t.offset || 0); return u - Math.floor(u / t.period) * t.period; };   // seconds into it
  function spikes(k, b, foe) {
    for (const t of k.spikes) {
      if (springAt(k, t) >= t.up || b.grounded === false || !inRect(t.rect, b.x, b.z) || !onFloor(b, t)) continue;
      const n = springN(k, t);
      let seen = k.sprung.get(b); if (!seen) k.sprung.set(b, seen = new Map());
      if (seen.get(t) === n || b.invulnerable()) continue;   // once a spring, and only a blow that lands counts
      seen.set(t, n);
      events.emit('arenaKit', { what: 'spike', x: b.x, z: b.z });
      if (foe) strikeFoe(b, t.foeDamage ?? t.damage, (t.rect[0] + t.rect[1]) / 2, (t.rect[2] + t.rect[3]) / 2, 'arenaSpikes');
      else {
        b.loseHp(t.damage); b.tint = 1;
        if (b.hp <= 0) { b.die(); events.emit('hazardDeath', { hazard: t, player: b }); }
      }
    }
  }
  function foeStep(k, e, dt) { belt(k, e, dt); spikes(k, e, true); }
  // The arena strikes a foe as a power does (js/abilities.js wound): from behind its facing, so no shield turns it.
  // A small shove away from where the blow came from (x, z), unless the foe is rooted.
  const canStrike = e => e.alive() && !e.invulnerable() && !e.netExec && e.state !== ES.EXECUTED;
  function strikeFoe(e, damage, x, z, attackId) {
    if (!canStrike(e)) return;
    const strike = { attackId, air: false, riposte: false, rollOnly: false, shove: false, charge: 0, damage, poise: damage,
      knock: 0, destined: false, hitstop: 0, power: true };
    const hp = e.hp;
    e.takeHit(strike, { x: e.x - Math.sin(e.yaw), y: e.y, z: e.z - Math.cos(e.yaw) });
    if (!Number.isFinite(e.hp)) e.hp = hp;
    const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz);
    if (d > 1e-3 && !e.def.rooted) { e.kx += dx / d * K().knock; e.kz += dz / d * K().knock; }
    events.emit('arenaKit', { what: 'struck', x: e.x, z: e.z, enemy: e, damage: hp - e.hp });
  }

  // ---- props: kicked by contact, flying until they slow, striking the first foe they meet ----
  function home(p) { p.gone = 0; p.x = p.def.at[0]; p.z = p.def.at[1]; p.vx = p.vz = 0; }
  function flyProp(p, w, dt) {
    const sp = Math.hypot(p.vx, p.vz); if (!sp) return;
    p.x += p.vx * dt; p.z += p.vz * dt;
    const r = K().props.r, B = K().props.bounce;
    if (p.box) {   // a level of rooms: inside the room it stands in
      const [x0, x1, z0, z1] = p.box;
      if (p.x < x0 + r || p.x > x1 - r) { p.x = clamp(p.x, x0 + r, x1 - r); p.vx = -p.vx * B; }
      if (p.z < z0 + r || p.z > z1 - r) { p.z = clamp(p.z, z0 + r, z1 - r); p.vz = -p.vz * B; }
    } else {
      const lo = w.minX + r, hi = w.maxX - r, hz = w.halfZ - r;
      if (Number.isFinite(lo) && (p.x < lo || p.x > hi)) { p.x = clamp(p.x, lo, hi); p.vx = -p.vx * B; }
      if (Number.isFinite(hz) && Math.abs(p.z) > hz) { p.z = Math.sign(p.z) * hz; p.vz = -p.vz * B; }
    }
    const f = Math.exp(-K().props.drag * dt); p.vx *= f; p.vz *= f;
    if (Math.hypot(p.vx, p.vz) < K().props.stop) p.vx = p.vz = 0;
  }
  function kickProps(k, w, dt, near, enemies) {
    const C = K().props;
    for (const p of k.props) {
      if (p.gone > 0) { if ((p.gone -= dt) <= 0) home(p); continue; }
      // a body walking or rolling into it kicks it away
      for (const b of near) {
        if (!b || !b.alive() || b.y - p.y > 1 || p.y - b.y > 0.5) continue;
        const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz);
        if (d < 1e-3 || d > C.r + (b.radius || 0.5) || Math.hypot(p.vx, p.vz) > C.kick * 0.5) continue;
        p.vx = dx / (d || 1) * C.kick; p.vz = dz / (d || 1) * C.kick;
        events.emit('arenaKit', { what: 'kick', x: p.x, z: p.z });
        break;
      }
      flyProp(p, w, dt);
      if (Math.hypot(p.vx, p.vz) < C.hitSpeed) continue;
      for (const e of enemies) {
        if (!canStrike(e) || Math.abs(e.y - p.y) > 1.5 || Math.hypot(e.x - p.x, e.z - p.z) > C.r + e.radius) continue;
        strikeFoe(e, p.def.damage ?? C.damage, p.x, p.z, 'arenaProp');
        p.gone = C.back; p.vx = p.vz = 0;
        break;
      }
    }
  }
  // A body in a burning floor loses its health: a fight alone that is not a level, and a browser's own body online
  // (js/multiplayer.js), which burns in every floor of world.hazards as the server's bots do (js/lobby-sim.js).
  const looseTimers = new Map();
  function hurt(body, dt) {
    if (!world || !body || !body.standInHazards) return;
    if (world.kit && !(typeof late.Game !== 'undefined' && late.Game.hitstop > 0)) moveOwn(world.kit, body, dt);   // a browser's own body online: the pads, ropes, belts and spikes too (frozen in a hit-pause, as alone)
    if (world.hazards && world.hazards.length) body.standInHazards(dt, world.kit ? world.kit.timers : looseTimers);
  }
  // What a frame carries ({ time, starts }), and a browser copying it.
  const r2 = v => Math.round(v * 100) / 100;
  const state = w => w && w.kit ? { time: r2(w.kit.time), starts: w.kit.starts.map(r2),
    ...(w.kit.props.length ? { props: w.kit.props.map(p => [r2(p.x), r2(p.z), r2(p.vx), r2(p.vz), r2(p.gone)]) } : null) } : null;
  function sync(w, s) {
    const k = w && w.kit; if (!k || !s || !Number.isFinite(s.time) || !Array.isArray(s.starts)) return;
    const was = k.starts.length;
    // its own clock runs on between frames; a server clock held still (an empty lobby) snaps it back only past a beat
    if (k.time < s.time || k.time - s.time > K().resync) k.time = s.time;
    k.starts = s.starts.filter(Number.isFinite).slice(0, k.shifts.length);
    for (let i = was; i < k.starts.length; i++) events.emit('arenaShift', { shift: k.shifts[i], index: i });
    if (Array.isArray(s.props) && s.props.length === k.props.length)
      s.props.forEach((q, i) => { if (Array.isArray(q) && q.length === 5 && q.every(Number.isFinite)) Object.assign(k.props[i], { x: q[0], z: q[1], vx: q[2], vz: q[3], gone: q[4] }); });
    apply(w);
  }
  // The data check (js/validate.js): a level's kit fields.
  function check(L, where, need, num) {
    checkMore(L, where, need, num);
    if (!('shifts' in L)) return;
    need(Array.isArray(L.shifts) && L.shifts.length > 0, `${where}: shifts must be a list of the arena's changes.`);
    const ids = new Set(), rect = r => Array.isArray(r) && r.length === 4 && r.every(num) && r[0] < r[1] && r[2] < r[3];
    for (const s of Array.isArray(L.shifts) ? L.shifts : []) {
      const tag = `${where} shift "${s && s.id}"`;
      need(s && typeof s.id === 'string' && !ids.has(s.id), `${tag}: missing or duplicate id.`); if (!s) continue; ids.add(s.id);
      const a = s.at || {};
      need((num(a.health) && a.health > 0 && a.health < 1 && !('time' in a) && !('zone' in a)) || (num(a.time) && a.time >= 0 && !('health' in a) && !('zone' in a))
        || ('zone' in a && !('health' in a) && (L.gated || []).some(z => z.id === a.zone) && (!('time' in a) || (num(a.time) && a.time >= 0))),
        `${tag}: at must be { health: a share between 0 and 1 }, { time: seconds } or { zone: a gated zone's id, time?: seconds }.`);
      need(num(s.warn) && s.warn > 0, `${tag}: warn must be seconds above 0 (the warning before the arena changes).`);
      need(!!s.hazards || !!s.bounds, `${tag}: changes nothing (hazards or bounds).`);
      if ('hazards' in s) need(Array.isArray(s.hazards) && s.hazards.length > 0 && s.hazards.every(h => h && typeof h.id === 'string' && rect(h.rect) && num(h.dps) && h.dps > 0 && (!('y' in h) || num(h.y))),
        `${tag}: each hazard needs an id, a rect [x0, x1, z0, z1] and dps above 0 (y, if given, a number).`);
      // a shift's walls never hide an earlier shift's burning floor: at least 2 m of each stays inside (Aleix, 2026-12-03:
      // the walls closed onto the burning ends' edge and the first shift vanished)
      if (s.bounds) for (const h of (L.shifts.slice(0, L.shifts.indexOf(s)).flatMap(o => (o && o.hazards) || []))) {
        const r = h && h.rect; if (!Array.isArray(r)) continue;
        const wx = Math.min(r[1], s.bounds.halfX) - Math.max(r[0], -s.bounds.halfX), wz = Math.min(r[3], s.bounds.halfZ) - Math.max(r[2], -s.bounds.halfZ);
        need(wx >= 2 && wz >= 2, `${tag}: its walls close over the burning floor "${h.id}" (keep at least 2 m of it inside).`);
      }
      if ('bounds' in s) need(L.layout === 'arena' && !!s.bounds && num(s.bounds.halfX) && num(s.bounds.halfZ) && s.bounds.halfX >= 4 && s.bounds.halfZ >= 4
        && s.bounds.halfX <= L.halfX && s.bounds.halfZ <= L.halfZ && (!('close' in s) || (num(s.close) && s.close > 0)),
        `${tag}: bounds close an arena layout's walls in: halfX and halfZ at least 4 and inside the arena's (close, if given, seconds above 0).`);
    }
  }
  // Mechanics 2-6's fields.
  function checkMore(L, where, need, num) {
    // the flat floor of an arena layout (y 0, inside its walls), or a level of rooms: a room at the thing's `y` holds it
    // (a rect's corners in one room or ramp; a ramp holds any height)
    let rooms = [];
    try { if (L.layout === 'rooms') rooms = terrainFor(L).regions; } catch (e) { /* its rooms' own checks (js/validate.js) say what is wrong */ }
    let Y = 0;   // the floor being checked (null: any floor)
    const inRoom = (x, z) => rooms.some(R => inRegion(R, x, z) && (R.kind === 'ramp' || Y === null || R.lo === Y));
    const inside = (x, z) => L.layout === 'rooms' ? inRoom(x, z) : Math.abs(x) <= L.halfX && Math.abs(z) <= L.halfZ;
    const pt = a => Array.isArray(a) && a.length === 2 && a.every(num) && inside(a[0], a[1]);
    const rect = r => Array.isArray(r) && r.length === 4 && r.every(num) && r[0] < r[1] && r[2] < r[3] && inside(r[0], r[2]) && inside(r[1], r[3]);
    const each = (f, ok0, say) => {
      if (!(f in L)) return;
      const ok = o => { Y = o.y ?? 0; return (!('y' in o) || (num(o.y) && L.layout === 'rooms')) && ok0(o); };
      need(L.layout === 'arena' || L.layout === 'rooms', `${where}: ${f} needs an arena layout or a level of rooms (a floor inside walls).`);
      need(Array.isArray(L[f]) && L[f].length > 0, `${where}: ${f} must be a list.`);
      const ids = new Set();
      for (const o of Array.isArray(L[f]) ? L[f] : []) {
        need(!!o && typeof o.id === 'string' && !ids.has(o.id), `${where} ${f}: missing or duplicate id.`); if (!o) continue; ids.add(o.id);
        need(ok(o), `${where} ${f} "${o.id}": ${say}`);
      }
    };
    each('kickables', o => pt(o.at) && (!('damage' in o) || (num(o.damage) && o.damage > 0)), 'at must be [x, z] inside the arena (damage, if given, above 0).');
    const anyFloor = a => { const was = Y; Y = null; try { return pt(a); } finally { Y = was; } };   // a pad may throw you onto another floor
    each('pads', o => pt(o.at) && num(o.height) && o.height > 0 && o.height < CONFIG.fall.safe && (!('to' in o) || anyFloor(o.to)),
      `at must be [x, z], height between 0 and CONFIG.fall.safe (${CONFIG.fall.safe}), to (if given) [x, z].`);
    each('spikes', o => rect(o.rect) && num(o.period) && num(o.up) && o.up > 0 && o.period >= o.up + K().traps.warn && num(o.damage) && o.damage > 0 && (!('offset' in o) || num(o.offset)) && (!('foeDamage' in o) || (num(o.foeDamage) && o.foeDamage > 0)),
      'rect [x0, x1, z0, z1], up above 0, period at least up plus the warning, damage above 0 (offset, if given, a number).');
    each('belts', o => rect(o.rect) && Array.isArray(o.flow) && o.flow.length === 2 && o.flow.every(num) && Math.hypot(o.flow[0], o.flow[1]) > 0, 'rect [x0, x1, z0, z1] and flow [vx, vz], not still.');
    each('ropes', o => pt(o.from) && pt(o.to) && Math.hypot(o.to[0] - o.from[0], o.to[1] - o.from[1]) >= 4 && num(o.height)
      && o.height - K().ropes.hang > 1 && o.height - K().ropes.hang < CONFIG.fall.safe, `from and to [x, z] at least 4 m apart; height less hang (${K().ropes.hang}) between 1 and CONFIG.fall.safe.`);
  }
  // The spikes' place in their cycle, for drawing: 1 up, -1..0 warning (0 springing), null down.
  function trapPhase(k, t) {
    const at = springAt(k, t), warn = K().traps.warn;
    if (at < t.up) return 1;
    if (at >= t.period - warn) return (at - t.period) / warn;
    return null;
  }
  return { attach, apply, reset, step, follow, hurt, state, sync, check, bossHealth, trapPhase, riding: (w, b) => !!(w && w.kit && w.kit.riders.has(b)) };
})();

late.register({ get arenaKit() { return arenaKit; } });
export { arenaKit };
