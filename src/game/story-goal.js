// Moved from js/story-goal.js by tools/migrate/to-modules.mjs.
import { CONFIG } from './config.js';
import { events } from './events.js';
import { VIS, glowSprite, vTime, visuals } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The objective's glow after a Story cutscene (pass 283; drawing only)
// ============================================================================
// Aleix's note 13 (docs/story/aleix-play-2026-12-04.md): "the player's orientation should be orientated to the important
// thing, the objective, and a small glowing marker doesn't hurt." A cutscene whose `then` names a `goal` [x, y, z] leaves
// the player facing it (js/story-cutscene.js); here a small warm glow stands there, breathing, until the player comes
// within `near` m of it, a fight wakes round them (after `least` s, so it is seen), or another cutscene starts. Not an
// arrow (note 12): a glow the size of a lantern, at the thing itself. Tuning: VIS.storyGoal.
const storyGoal = (() => {
  const K = () => VIS.storyGoal;
  let glow = null, goal = null, shown = 0;
  const hide = () => { goal = null; if (glow) glow.visible = false; };
  // A foe awake within `fight` m of the player: the fight is the objective now.
  const fighting = p => Game.enemies.some(e => e.alive() && !e.figure && !e.offstage && !e.in('unaware') && Math.hypot(e.x - p.x, e.z - p.z) < K().fight);
  events.on('cutsceneStart', hide);
  const show = g => { if (!glow) return; goal = g; shown = 0; glow.position.set(g[0], g[1], g[2]); glow.visible = true; };
  events.on('cutsceneEnd', d => { if (!d.goal || d.stopped || !glow) hide(); else show(d.goal); });
  visuals.hooks.stage.push((def, b) => {
    goal = null;
    glow = glowSprite(K().color, K().boost, K().size, 0, null);
    glow.visible = false; glow.renderOrder = 5;
    b.group.add(glow);
  });
  visuals.hooks.beforeDraw.push(() => {
    if (!glow || !goal) return;
    const p = Game.player, k = K(), dt = Game.renderDt || CONFIG.step;
    shown += dt;
    if (!p || !p.alive() || Math.hypot(p.x - goal[0], p.z - goal[2]) < k.near || (shown > k.least && fighting(p))) { hide(); return; }
    glow.material.opacity = Math.min(1, shown / k.fadeIn) * (k.opacity + Math.sin(vTime.value * k.pulse) * k.breathe);
  });
  // (pass 455) `show(goal)`: the same glow with no scene before it (js/story-run.js wayOn, a level won with no closing scene)
  return { get goal() { return goal; }, get shown() { return !!goal && !!glow && glow.visible; }, show };
})();

late.register({ get storyGoal() { return storyGoal; } });
export { storyGoal };
