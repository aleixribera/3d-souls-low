'use strict';
// ============================================================================
// Ground heat (pass 437; docs/story/emberisle-progress.md "The one big idea"): a level's `heat` makes the ground answer
// stillness. Engine; drawn by js/ground-heat-view.js. Run wherever a fight is simulated: Game.update alone, levelStep in
// js/lobby-sim.js with friends (there the server plants the vents and burns the foes, each browser burns its own player).
// ============================================================================
// While a fight is awake near a player (a foe that has noticed anyone within CONFIG.heat.wake m), the ground under a
// player who stays within `still` m of one spot warms: after `fill` s it is lit for good, a vent. Stepping out first
// cools it (the heat starts again wherever he stops next). A vent shakes `shake` s (the tell, red, as long as a heavy
// blow's: CONFIG.area.tell or more), then bursts: every body within `ring` m of it on its ground (`reach` m up or down)
// that is not untouchable takes the burst (the player a share of his bar and a short knock-down; a foe `foe` damage and
// a knock-down) and the ground there burns `patch.time` s, hurting whoever stands in it each second. A level's springs
// (`heat.springs`, outlines) never warm: the roots don't reach them. A foe whose def is `fireproof` walks the burning
// ground untouched and no burst touches it; bosses neither (the boss of a burning island is the fire).
// Foes bring the fire too: a blow's `vent` (m) lights a vent that wide where it lands; a blow's `patch` (m) leaves the
// ground burning there at once. A def's `fireFed` (the Firekeeper): on burning ground it heals `heal` of its bar a second
// and its guard holds (Enemy.guarding); stepping into a spring puts it out, down `douse` s and its guard off until it
// stands in fire again.
// Emits `heat` ({ stage: 'vent'|'burst'|'patch', x, y, z, r, no }) for the view, and the server sends it on.
const groundHeat = (() => {
  let on = null, no = 0;
  const vents = [], patches = [], bodies = new Map(), lit = new Map();
  const springs = L => (L && L.heat && L.heat.springs) || [];
  const inSpring = (L, x, z) => springs(L).some(P => inPoly(P, x, z));
  const unaware = e => e.in('unaware') || e.state === ES.DORMANT;
  const emit = (stage, v) => { if (typeof events !== 'undefined') events.emit('heat', { stage, x: v.x, y: v.y, z: v.z, r: v.r, no: v.no }); };
  const floorAt = (x, y, z) => { const f = typeof world !== 'undefined' && world && world.floorY ? world.floorY(x, z, y + 1) : y; return Number.isFinite(f) ? f : y; };
  function reset() { on = null; vents.length = 0; patches.length = 0; bodies.clear(); lit.clear(); }
  // (at the cap a new vent is refused, never an old one dropped: a dropped vent would never send its burst, and a friend's
  // browser, which removes a vent only on its burst, would draw it for good)
  function vent(x, y, z, r, shake) {
    const C = CONFIG.heat; if (vents.length >= C.max) return null;
    const v = { x, y, z, r, shake: shake ?? C.shake, no: ++no };
    vents.push(v);
    emit('vent', v); return v;
  }
  function patch(x, y, z, r, time) {
    const C = CONFIG.heat, f = { x, y, z, r, time: time ?? C.patch.time, age: 0, no: ++no };
    patches.push(f); if (patches.length > C.max) patches.shift();
    emit('patch', f); return f;
  }
  // The hottest patch this body stands on (caught: past CONFIG.groundFire.kindle), or null.
  function burning(b) {
    if (!b.grounded && b.grounded !== undefined) return null;
    for (const f of patches) if (f.age >= CONFIG.groundFire.kindle && Math.abs(b.y - f.y) < CONFIG.height.stepUp && Math.hypot(b.x - f.x, b.z - f.z) <= f.r + (b.radius || 0.4) * 0.5) return f;
    return null;
  }
  const touchy = b => b.alive() && !(b.invulnerable && b.invulnerable());
  // A player's burst and burns (each machine its own players: `players` here).
  function burnPlayer(p, dt) {
    const C = CONFIG.heat, f = touchy(p) ? burning(p) : null;
    if (!f) { p.heatTick = 0; return; }
    p.loseHp(C.patch.dps * dt);
    if ((p.heatTick = (p.heatTick || 0) + dt) >= CONFIG.hazards.tick) { p.heatTick -= CONFIG.hazards.tick; p.tint = Math.max(p.tint || 0, 0.5); events.emit('hazard', { hazard: f, player: p }); }
    if (p.hp <= 0) { p.die(); events.emit('hazardDeath', { hazard: f, player: p }); }
  }
  function burstOn(v, players, foes) {
    const C = CONFIG.heat, B = C.burst;
    for (const p of players || []) {
      if (!touchy(p) || Math.hypot(p.x - v.x, p.z - v.z) > v.r + (p.radius || 0.4) * 0.5 || Math.abs(p.y - v.y) > B.reach) continue;
      p.loseHp(B.damage * p.maxHp); p.tint = 1;
      events.emit('hazard', { hazard: v, player: p });
      if (p.hp <= 0) { p.die(); events.emit('hazardDeath', { hazard: v, player: p }); continue; }
      p.knockDown(B.down);
    }
    for (const e of foes || []) {
      if (!e.alive() || e.def.fireproof || e.isBoss() || Math.hypot(e.x - v.x, e.z - v.z) > v.r + (e.def.radius || 0.5) * 0.5 || Math.abs(e.y - v.y) > B.reach) continue;
      e.loseHp(B.foe); if (e.hp <= 0) e.die(); else e.knockDown(B.foeDown);
    }
  }
  // Foes' own fire: a blow's `vent` or `patch` as it strikes, once per hit, where its box lands.
  function foeFire(e, level) {
    const hit = e.state === ES.ACTIVE && e.attack ? e.attack.hits[e.hitIndex] : null, key = e.attackNo * 64 + e.hitIndex;
    if (!hit || (!hit.vent && !hit.patch) || lit.get(e) === key) return;
    lit.set(e, key);
    const bx = hit.box || e.attack.box, fwd = bx ? bx.fwd || 0 : 0, x = e.x + Math.sin(e.yaw) * fwd, z = e.z + Math.cos(e.yaw) * fwd, y = floorAt(x, e.y, z);
    if (inSpring(level, x, z)) return;   // the springs never burn, a foe's fire neither
    if (hit.vent) vent(x, y, z, hit.vent, CONFIG.heat.foeShake);
    if (hit.patch) patch(x, y, z, hit.patch);
  }
  // One player's stillness: his warming spot (`bodies`, drawn by the view) filled while he stands still in an awake fight;
  // true when it is full (the caller lights the vent: the step alone or on the server; a friend's browser only draws it).
  function warmUp(level, enemies, p, dt) {
    const C = CONFIG.heat, key = p.id ?? p, b = bodies.get(key) || bodies.set(key, { x: p.x, y: p.y, z: p.z, heat: 0 }).get(key);
    let fight = false;
    if (p.alive()) for (const e of enemies || []) if (e.alive() && !unaware(e) && Math.hypot(e.x - p.x, e.z - p.z) <= C.wake) { fight = true; break; }
    if (!fight || inSpring(level, p.x, p.z)) { b.heat = Math.max(0, b.heat - dt / C.cool); b.x = p.x; b.y = p.y; b.z = p.z; return false; }
    if (Math.hypot(p.x - b.x, p.z - b.z) > C.still) { b.x = p.x; b.y = p.y; b.z = p.z; b.heat = 0; return false; }   // stepped out: it cools, and warms again where he stops
    if (p.grounded === false) return false;   // in the air: held, not warmed
    b.heat = Math.min(1, b.heat + dt / C.fill);
    return b.heat >= 1;
  }
  // A step. `players`: the bodies whose stillness warms the ground (every player); `hurt`: the ones this machine burns
  // (alone: all; on the server with friends: none, each browser its own through `present` and `burn`).
  function step(level, enemies, players, dt, hurt = players) {
    if (!level || !level.heat) { if (on) reset(); return; }
    if (on !== level) { reset(); on = level; }
    const C = CONFIG.heat;
    for (const p of players) {
      if (!warmUp(level, enemies, p, dt)) continue;
      const b = bodies.get(p.id ?? p);
      if (vent(b.x, floorAt(b.x, p.y, b.z), b.z, C.ring)) b.heat = 0;   // (at the cap it stays full and lights once there is room)
    }
    for (const e of enemies || []) if (e.alive()) foeFire(e, level);
    for (let i = vents.length - 1; i >= 0; i--) {
      const v = vents[i];
      if ((v.shake -= dt) > 0) continue;
      vents.splice(i, 1); emit('burst', v);
      burstOn(v, hurt, enemies);
      patch(v.x, v.y, v.z, Math.max(v.r * C.patch.of, 0.8));
    }
    for (let i = patches.length - 1; i >= 0; i--) if ((patches[i].age += dt) >= patches[i].time) patches.splice(i, 1);
    for (const p of hurt) burnPlayer(p, dt);
    for (const e of enemies || []) {
      if (!e.alive() || e.isBoss()) continue;
      const f = burning(e);
      if (e.def.fireFed) {
        const F = e.def.fireFed;
        if (inSpring(level, e.x, e.z) && !e.doused) { e.doused = true; e.fed = false; e.knockDown(F.douse); events.emit('heat', { stage: 'douse', x: e.x, y: e.y, z: e.z, r: 1, no: 0 }); }
        if (f) { e.doused = false; e.fed = true; e.hp = Math.min(e.def.hp, e.hp + F.heal * e.def.hp * dt); }
        else if (!e.doused) e.fed = !!vents.find(v => Math.hypot(e.x - v.x, e.z - v.z) <= v.r);
        else e.fed = false;
        continue;
      }
      if (f && !e.def.fireproof) { e.loseHp(C.patch.foeDps * dt); if (e.hp <= 0) e.die(); }
    }
  }
  // A browser with friends: the server's `heat` event drawn here; a burst burns this browser's own player.
  function present(level, d) {
    if (on !== level) { reset(); on = level; }
    if (d.stage === 'vent') for (const b of bodies.values()) if (Math.hypot(b.x - d.x, b.z - d.z) < 0.5) b.heat = 0;
    if (d.stage === 'vent') vents.push({ x: d.x, y: d.y, z: d.z, r: d.r, shake: CONFIG.heat.shake, no: d.no, far: true });
    if (d.stage === 'patch') patches.push({ x: d.x, y: d.y, z: d.z, r: d.r, time: CONFIG.heat.patch.time, age: 0, no: d.no });
    if (d.stage === 'burst') {
      const i = vents.findIndex(v => v.no === d.no); if (i >= 0) vents.splice(i, 1);
      if (typeof Game !== 'undefined' && Game.player) burstOn(d, [Game.player], null);
    }
    if (typeof events !== 'undefined') events.emit('heat', d);
  }
  // A browser with friends, each step: the vents' tells run down (drawn), the patches age and burn its own player.
  function burn(dt, player, level, enemies) {
    for (const v of vents) v.shake = Math.max(0, v.shake - dt);
    // his warming ring drawn here too (the server lights the vent; its event clears the ring as it lands)
    if (player && level && warmUp(level, enemies, player, dt)) bodies.get(player.id ?? player).heat = 0.999;
    for (let i = patches.length - 1; i >= 0; i--) if ((patches[i].age += dt) >= patches[i].time) patches.splice(i, 1);
    if (player) burnPlayer(player, dt);
  }
  // What the view and the bot read: each player's warming spot, the vents and the patches.
  const warm = () => bodies;
  // The bot's (js/bot.js offFires): vents and patches as fires on the floor ({ x, y, z, r, time, age }).
  const asFires = [];
  function fires() {
    asFires.length = 0;
    for (const v of vents) asFires.push({ x: v.x, y: v.y, z: v.z, r: v.r, time: 99, age: 0 });
    for (const f of patches) asFires.push(f);
    return asFires;
  }
  return { step, present, burn, reset, vent, patch, warm, vents: () => vents, patches: () => patches, fires, inSpring, burning };
})();
