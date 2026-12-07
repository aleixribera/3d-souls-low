// Moved from js/parade-view.js by tools/migrate/to-modules.mjs.
import { events } from './events.js';
import { spawnBurst } from './fx.js';
import { hud } from './hud.js';
import { late } from './late.js';
// ============================================================================
// The parade's show (pass 440, Confetti Key's rule; js/parade.js, docs/story/confettikey-progress.md): drawing only
// ============================================================================
// A parader that reaches its arch goes out in a burst of confetti in the firework colours, and the HUD says where he
// went: the player sees at once that one got away and that it will cost him at the stage. Read-only: it listens to
// `paradePassed` and never touches the fight. The toast is held back while one is up, so a column filing out reads as one.
const paradeView = (() => {
  const COLORS = [0xff3ca0, 0xffd040, 0x40d8ff, 0xa0ff60, 0xffffff], CONFETTI = { count: 14, speed: 6 };
  let toldAt = -1e9;
  events.on('paradePassed', d => {
    if (typeof spawnBurst === 'function')
      for (let i = 0; i < 3; i++) spawnBurst({ x: d.x, y: d.y + 1.6 + i * 0.6, z: d.z }, { ...CONFETTI, color: COLORS[(i + Math.floor(d.x)) % COLORS.length] });
    const now = performance.now();
    if (typeof hud !== 'undefined' && now - toldAt > 2500) { toldAt = now; hud.toast(`${d.enemy.def.name} gets through to the king's stage`, 2.2); }
  });
  return {};
})();

late.register({ get paradeView() { return paradeView; } });
export { paradeView };
