// Moved from js/impact.js by tools/migrate/to-modules.mjs.
import { clamp } from './helpers.js';
import { CONFIG } from './config.js';
import { ES } from './states.js';
import { events } from './events.js';
import { Player } from './player.ts';
import { makeSwordTrail } from './fx.js';
import { reducedMotion, visuals } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// Impact feel: camera shake by hit strength, the struck body's shudder during hit-pause, the squash pop along the blow
// (pass 521), enemy weapon trails
// ============================================================================
// Listens to combat events and draws; it never changes the fight (the hit-pause itself is Game.hitstop).
// The squash pop is a visual scale on the rig's root only: the body's own scale (its stature, bulk and fit) is captured
// when the pop starts and restored exactly when it ends.
const impactFx = (() => {
  const F = CONFIG.fx, trails = new Map(), spare = [];
  // The pop's tuning: how far the body stretches along the blow at its peak (a fraction), how long it lasts (s). A boss
  // keeps its weight, so its pop is subtler.
  const POP = { blow: 0.2, boss: 0.07, time: 0.16 };
  const pops = [], popSpare = [];   // live pops (each: body, start, amplitude, axis and the captured base scale); pooled
  const clock = () => performance.now() / 1000;
  let struck = null, struckK = 0, made = 0, roster = null;
  events.on('strike', d => {
    if (d.blocked) return;
    const S = F.strikeShake, dmg = d.strike.damage / (d.attacker instanceof Player ? S.player : 1), k = clamp((dmg - S.from) / (S.full - S.from), 0, 1);
    if (k > 0 && (d.target === Game.player || d.attacker === Game.player || Game.kind === 'bossBattle')) Game.addShake(S.time, S.amp * k);
    struck = d.target; struckK = clamp(dmg / S.full, 0.35, 1);
    if (d.target && d.target !== Game.player) squashPop(d.target, d.attacker, struckK);
  });
  const trailFor = e => {
    let t = trails.get(e);
    if (!t && (t = spare.pop() || (made < F.enemyTrail.trails && (made++, makeSwordTrail(F.enemyTrail.color, F.enemyTrail.opacity))))) trails.set(e, t);
    return t;
  };
  // Starts (or restarts) a body's pop: it stretches along the axis the blow travels, squashes across it and settles.
  // `from` is the attacker (or null); `k` scales the pop by the blow's weight. Reduced motion: no pop at all.
  function squashPop(b, from, k, now = clock()) {
    const root = b.rig && b.rig.root;
    if (!root || reducedMotion()) return;
    let p = null;
    for (let i = 0; i < pops.length; i++) if (pops[i].b === b) { p = pops[i]; break; }
    if (!p) {
      p = popSpare.pop() || { b: null, t0: 0, a: 0, axis: 2, bx: 1, by: 1, bz: 1 };
      p.b = b; p.bx = root.scale.x; p.by = root.scale.y; p.bz = root.scale.z;   // the base scale, kept for the restore
      pops.push(p);
    }
    // The blow's direction in the body's own frame: forward is (sin yaw, cos yaw), across is (cos yaw, -sin yaw).
    const yaw = b.yaw || 0;
    const dx = from ? b.x - from.x : 0, dz = from ? b.z - from.z : 0;
    const fwd = dx * Math.sin(yaw) + dz * Math.cos(yaw), across = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    p.axis = Math.abs(fwd) >= Math.abs(across) ? 2 : 0;
    p.a = (b.isBoss && b.isBoss() ? POP.boss : POP.blow) * k;
    p.t0 = now;
  }
  // Each frame (real time, so it plays out through a hit-pause too): every live pop eases off and restores its base.
  // Allocates nothing: the pops are a pooled array and the scale is set in place.
  function stepPops(now = clock()) {
    const calm = pops.length > 0 && reducedMotion();
    for (let i = 0; i < pops.length;) {
      const p = pops[i], root = p.b.rig && p.b.rig.root, u = (now - p.t0) / POP.time;
      if (u >= 1 || calm || !root || !p.b.alive()) {
        if (root) root.scale.set(p.bx, p.by, p.bz);
        pops[i] = pops[pops.length - 1]; pops.pop();
        p.b = null; popSpare.push(p);
        continue;
      }
      const e = p.a * (1 - u) * (1 - u), stretch = 1 + e, squash = 1 - 0.5 * e;   // a fast peak, a long settle
      if (p.axis === 2) root.scale.set(p.bx * squash, p.by * (1 - 0.3 * e), p.bz * stretch);
      else root.scale.set(p.bx * stretch, p.by * (1 - 0.3 * e), p.bz * squash);
      i++;
    }
  }
  Game.renderHooks.push((game, placed) => {
    if (roster !== game.enemies) {
      for (const t of trails.values()) { t.clear(); spare.push(t); }
      trails.clear(); struck = null;
      stepPops(Infinity);   // the old roster's bodies get their base scale back
    }
    roster = game.enemies;
    stepPops();
    for (const [b] of placed) {
      if (b === game.player) continue;
      const on = !visuals.quality().combatFx && b.state === ES.ACTIVE && !!b.hitbox && !b.asleep;
      const t = on ? trailFor(b) : trails.get(b);
      if (!t) continue;
      t.update(on, b.rig);
      if (!on && !t.busy()) { trails.delete(b); spare.push(t); }
    }
    if (game.hitstop > 0 && struck && struck.alive()) {   // shudder in place while the world is frozen
      const J = F.hitJitter, a = J.amp * struckK * Math.sin(performance.now() / 1000 * J.rate);
      struck.rig.root.position.x += a * Math.cos(struck.yaw); struck.rig.root.position.z -= a * Math.sin(struck.yaw);
    } else struck = null;
  });
  return { trails, squashPop, stepPops, pops, POP };
})();

late.register({ get impactFx() { return impactFx; } });
export { impactFx };
