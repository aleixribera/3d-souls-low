// Moved from js/ground-heat.js by tools/migrate/to-modules.mjs.
import { inPoly } from './helpers.js';
import { CONFIG } from './config.js';
import { ES } from './states.js';
import { events } from './events.js';
import { world } from './world.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// Ground heat (pass 437; docs/story/emberisle-progress.md "The one big idea"): a level's `heat` is a mountain that
// breathes. Engine; drawn by js/ground-heat-view.js. Run wherever a fight is simulated: Game.update alone, levelStep in
// js/lobby-sim.js with friends (there the server lights the flows and burns the foes, each browser burns its own player).
// ============================================================================
// The level's `heat.flows` are lava channels down the slope, each a line [[x0, z0], [x1, z1]]. While a fight is awake
// near a player (a foe that has noticed anyone within CONFIG.heat.wake m), the mountain keeps a beat: every `beat` s one
// channel near the fight floods, the one that has waited longest, so the ground of the fight changes under it. A flood lights
// a row of vents down the channel, `ring` m round each, `gap` rings apart. A vent shakes `shake` s (the tell, red, as long
// as a heavy blow's: CONFIG.area.tell or more), then bursts: every body within `ring` m of it on its ground (`reach` m up or down)
// that is not untouchable takes the burst (the player a share of his bar and a short knock-down; a foe `foe` damage and
// a knock-down) and the ground there burns `patch.time` s, hurting whoever stands in it each second. A level's springs
// (`heat.springs`, outlines) never burn: no flow, no foe's fire. A foe whose def is `fireproof` walks the burning
// ground untouched and no burst touches it; bosses neither (the boss of a burning island is the fire).
// Foes bring the fire too: a blow's `vent` (m) lights a vent that wide where it lands; a blow's `patch` (m) leaves the
// ground burning there at once. A def's `fireFed` (the Firekeeper): on burning ground it heals `heal` of its bar a second
// and its guard holds (Enemy.guarding); stepping into a spring puts it out, down `douse` s and its guard off until it
// stands in fire again.
// Emits `heat` ({ stage: 'rumble'|'vent'|'burst'|'patch', x, y, z, r, no }) for the view, and the server sends it on.
const groundHeat = (() => {
  let on = null, no = 0;
  const vents = [], patches = [], lit = new Map(), when = new Map();   // when: each channel's last flood (its beat)
  let clock = 0, beats = 0;
  const springs = L => (L && L.heat && L.heat.springs) || [];
  const inSpring = (L, x, z) => springs(L).some(P => inPoly(P, x, z));
  const unaware = e => e.in('unaware') || e.state === ES.DORMANT;
  const emit = (stage, v) => { if (typeof events !== 'undefined') events.emit('heat', { stage, x: v.x, y: v.y, z: v.z, r: v.r, no: v.no }); };
  const ABOVE = 500;   // a height over every floor: a channel's floor read from above
  const floorAt = (x, y, z) => { const f = typeof world !== 'undefined' && world && world.floorY ? world.floorY(x, z, y + 1) : y; return Number.isFinite(f) ? f : y; };
  function reset() { on = null; vents.length = 0; patches.length = 0; lit.clear(); when.clear(); clock = 0; beats = 0; }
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
  // The flows near an awake fight: within `wake` m of a player a foe within `wake` m has noticed.
  function nearFlows(level, enemies, players) {
    const C = CONFIG.heat, out = [];
    for (const p of players) {
      if (!p.alive() || !(enemies || []).some(e => e.alive() && !unaware(e) && Math.hypot(e.x - p.x, e.z - p.z) <= C.wake)) continue;
      (level.heat.flows || []).forEach((f, i) => { const mx = (f[0][0] + f[1][0]) / 2, mz = (f[0][1] + f[1][1]) / 2;
        if (!out.includes(i) && Math.hypot(mx - p.x, mz - p.z) <= C.wake) out.push(i); });
    }
    return out.sort((a, b) => a - b);
  }
  // A flood: a row of vents down channel `i` (none in a spring), `gap` rings apart, at the floor under each (read from
  // above, so the channel's own floor whoever's fight woke it: never a player's height, review pass 437).
  function flood(level, i) {
    const C = CONFIG.heat, [[x0, z0], [x1, z1]] = level.heat.flows[i], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / (C.ring * C.gap)));
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (typeof events !== 'undefined') events.emit('heat', { stage: 'rumble', x: mx, y: floorAt(mx, ABOVE, mz), z: mz, r: L / 2, no: i });
    for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n;
      const y = floorAt(x, ABOVE, z); if (y < ABOVE && !inSpring(level, x, z)) vent(x, y, z, C.ring); }   // (no floor found: no vent)
  }
  // A step. `players`: the bodies whose fights wake the mountain (every player); `hurt`: the ones this machine burns
  // (alone: all; on the server with friends: none, each browser its own through `present` and `burn`).
  function step(level, enemies, players, dt, hurt = players) {
    if (!level || !level.heat) { if (on) reset(); return; }
    if (on !== level) { reset(); on = level; }
    const C = CONFIG.heat;
    const near = nearFlows(level, enemies, players);
    if (!near.length) clock = 0;   // no fight awake by a channel: the mountain quiet, its beat starting again at the next
    else if ((clock += dt) >= C.beat) {
      clock -= C.beat;
      // the channel near the fight that has waited longest (never the same twice running while another is near)
      let pick = near[0]; for (const i of near) if ((when.get(i) ?? -1) < (when.get(pick) ?? -1)) pick = i;
      when.set(pick, beats++); flood(level, pick);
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
    if (d.stage === 'vent') vents.push({ x: d.x, y: d.y, z: d.z, r: d.r, shake: CONFIG.heat.shake, no: d.no, far: true });
    if (d.stage === 'patch') { patches.push({ x: d.x, y: d.y, z: d.z, r: d.r, time: CONFIG.heat.patch.time, age: 0, no: d.no }); if (patches.length > CONFIG.heat.max) patches.shift(); }   // capped as the server's (patch)
    if (d.stage === 'burst') {
      const i = vents.findIndex(v => v.no === d.no); if (i >= 0) vents.splice(i, 1);
      if (typeof Game !== 'undefined' && Game.player) burstOn(d, [Game.player], null);
    }
    if (typeof events !== 'undefined') events.emit('heat', d);
  }
  // A browser with friends, each step: the vents' tells run down (drawn), the patches age and burn its own player.
  function burn(dt, player) {
    for (const v of vents) v.shake = Math.max(0, v.shake - dt);
    for (let i = patches.length - 1; i >= 0; i--) if ((patches[i].age += dt) >= patches[i].time) patches.splice(i, 1);
    if (player) burnPlayer(player, dt);
  }
  // The beat's clock (the view's rumble before a flood): 0 just after one, near 1 just before the next; 0 when quiet.
  const due = () => clock / CONFIG.heat.beat;
  // The bot's (js/bot.js offFires): vents and patches as fires on the floor ({ x, y, z, r, time, age }).
  const asFires = [];
  function fires() {
    asFires.length = 0;
    for (const v of vents) asFires.push({ x: v.x, y: v.y, z: v.z, r: v.r, time: 99, age: 0 });
    for (const f of patches) asFires.push(f);
    return asFires;
  }
  return { step, present, burn, reset, vent, patch, flood, due, vents: () => vents, patches: () => patches, fires, inSpring, burning };
})();

late.register({ get groundHeat() { return groundHeat; } });
export { groundHeat };
