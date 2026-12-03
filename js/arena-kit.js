'use strict';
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
// From its start it warns for `warn` s (drawn on the floor and walls), then changes the arena for good:
//   hazards: [{ id, rect: [x0, x1, z0, z1], dps, y? }]   floors that burn whoever stands on them (world.hazards, so
//                       Player.standInHazards, the bots and their route search all see them); a jump clears them
//   bounds: { halfX, halfZ }   (arena layout) the walls close in to these half sizes, sliding over `close` s
//                       (CONFIG.arenaKit.close if left out); bodies outside are pushed in with them (character.js)
// Mechanics 2-6 (things to grab and throw, rooftops and the air, traps that hurt foes, moving ground, ropes): to come,
// each its own field here, in PLAN order (STATE.md).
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
  function attach(def, w) {
    if (!Array.isArray(def.shifts) || !def.shifts.length) { w.kit = null; return w; }
    const base = { minX: w.minX, maxX: w.maxX, halfZ: w.halfZ };
    // each shift's burning floors, made once (their identities key the burn clocks: Player.standInHazards)
    const hazards = def.shifts.map(s => (s.hazards || []).map(h => ({ ...h, y: h.y ?? 0, kind: 'fire', shift: s.id })));
    w.kit = { shifts: def.shifts, hazards, time: 0, starts: [], base, baseHazards: w.hazards || [], timers: new Map(), on: [], stamp: '' };
    apply(w);
    return w;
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
    k.time = 0; k.starts = []; k.timers.clear(); apply(w);
  }
  // One step of the fight, where it is simulated. `body`: a body this step also burns (a fight alone that is not a
  // level, whose own rules burn the player: Game.updateLevel); none on the lobby's simulation (its bots burn there).
  function step(game, dt, body = null) {
    const w = world, k = w && w.kit; if (!k || game.complete) return;
    k.time += dt;
    const next = k.shifts[k.starts.length];
    if (next && (next.at.time !== undefined ? k.time >= next.at.time : bossHealth(game.enemies) <= next.at.health)) {
      k.starts.push(k.time);
      events.emit('arenaShift', { shift: next, index: k.starts.length - 1 });
    }
    apply(w);
    if (body) hurt(body, dt);
  }
  // A browser in the lobby between frames: its clock runs on, so the walls slide smoothly; only a frame starts a shift.
  function follow(w, dt) {
    const k = w && w.kit; if (!k || !k.starts.length) return;
    k.time += dt; apply(w);
  }
  // A body in a burning floor loses its health: a fight alone that is not a level, and a browser's own body online
  // (js/multiplayer.js), which burns in every floor of world.hazards as the server's bots do (js/lobby-sim.js).
  const looseTimers = new Map();
  function hurt(body, dt) {
    if (!world || !body || !body.standInHazards || !world.hazards || !world.hazards.length) return;
    body.standInHazards(dt, world.kit ? world.kit.timers : looseTimers);
  }
  // What a frame carries ({ time, starts }), and a browser copying it.
  const state = w => w && w.kit ? { time: Math.round(w.kit.time * 100) / 100, starts: w.kit.starts.map(s => Math.round(s * 100) / 100) } : null;
  function sync(w, s) {
    const k = w && w.kit; if (!k || !s || !Number.isFinite(s.time) || !Array.isArray(s.starts)) return;
    const was = k.starts.length;
    // its own clock runs on between frames; a server clock held still (an empty lobby) snaps it back only past a beat
    if (k.time < s.time || k.time - s.time > K().resync) k.time = s.time;
    k.starts = s.starts.filter(Number.isFinite).slice(0, k.shifts.length);
    for (let i = was; i < k.starts.length; i++) events.emit('arenaShift', { shift: k.shifts[i], index: i });
    apply(w);
  }
  // The data check (js/validate.js): a level's kit fields.
  function check(L, where, need, num) {
    if (!('shifts' in L)) return;
    need(Array.isArray(L.shifts) && L.shifts.length > 0, `${where}: shifts must be a list of the arena's changes.`);
    const ids = new Set(), rect = r => Array.isArray(r) && r.length === 4 && r.every(num) && r[0] < r[1] && r[2] < r[3];
    for (const s of Array.isArray(L.shifts) ? L.shifts : []) {
      const tag = `${where} shift "${s && s.id}"`;
      need(s && typeof s.id === 'string' && !ids.has(s.id), `${tag}: missing or duplicate id.`); if (!s) continue; ids.add(s.id);
      const a = s.at || {};
      need((num(a.health) && a.health > 0 && a.health < 1 && !('time' in a)) || (num(a.time) && a.time >= 0 && !('health' in a)),
        `${tag}: at must be { health: a share between 0 and 1 } or { time: seconds }.`);
      need(num(s.warn) && s.warn > 0, `${tag}: warn must be seconds above 0 (the warning before the arena changes).`);
      need(!!s.hazards || !!s.bounds, `${tag}: changes nothing (hazards or bounds).`);
      if ('hazards' in s) need(Array.isArray(s.hazards) && s.hazards.length > 0 && s.hazards.every(h => h && typeof h.id === 'string' && rect(h.rect) && num(h.dps) && h.dps > 0 && (!('y' in h) || num(h.y))),
        `${tag}: each hazard needs an id, a rect [x0, x1, z0, z1] and dps above 0 (y, if given, a number).`);
      if ('bounds' in s) need(L.layout === 'arena' && !!s.bounds && num(s.bounds.halfX) && num(s.bounds.halfZ) && s.bounds.halfX >= 4 && s.bounds.halfZ >= 4
        && s.bounds.halfX <= L.halfX && s.bounds.halfZ <= L.halfZ && (!('close' in s) || (num(s.close) && s.close > 0)),
        `${tag}: bounds close an arena layout's walls in: halfX and halfZ at least 4 and inside the arena's (close, if given, seconds above 0).`);
    }
  }
  return { attach, apply, reset, step, follow, hurt, state, sync, check, bossHealth };
})();
