// Moved from js/signal-signs.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { canParryHit, clamp, overheadY } from './helpers.js';
import { CONFIG } from './config.js';
import { ES } from './states.js';
import { scene } from './scene.js';
import { counterOpen, counterWide } from './combat.js';
import { VIS, reducedMotion } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// Freeflow's signs over the head (pass 408, docs/combat-freeflow.md "Signals"; drawing only, never touches combat state)
// ============================================================================
// The one colour language: blue, a counter turns it (tap the counter key); red, nothing does (dodge it, or jump a
// sweep). Every foe shows the colour of the blow it winds up over its head, the Arkham counter sign, from the
// wind-up's first frame until its strike is out (pass 453: blue exactly the counter's window, js/combat.js counterOpen);
// the same colour glows on its weapon (js/rig.js setWarning). Bosses too (pass 477, Aleix: "all blue attacks in the game
// should have the indicator, also the boss' blue attacks, all of them" and the same for red): a boss keeps its weapon
// glow beside the sign. The colour is the attack's `signal` and the hit's (canParryHit), never worked out here.
// A training dummy shows none unless its def opts in (`signs`: Gull Rock's straw dummies, which teach the colours).
// A fixed pool of sprites (rule 9: nothing allocated per frame); the sign swells as the blow nears, steady under
// reduced motion, and never flashes.
const signalSigns = (() => {
  const S = VIS.signalSign;
  let tex = null, made = false;
  const pool = [];
  // Three strokes fanning up from a point, white with a dark outline, tinted by the sprite's colour.
  function texture() {
    if (tex) return tex;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); g.lineCap = 'round';
    const strokes = [[64, 104, 64, 18], [50, 100, 22, 34], [78, 100, 106, 34]];
    for (const [w, col] of [[26, 'rgba(10,6,4,0.9)'], [12, '#ffffff']]) {
      g.strokeStyle = col; g.lineWidth = w;
      for (const [x0, y0, x1, y1] of strokes) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    }
    tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const BLUE = new THREE.Color(S.blue), RED = new THREE.Color(S.red);
  function make() {
    if (made) return; made = true;
    for (let i = 0; i < S.pool; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(), transparent: true, depthWrite: false, depthTest: false, fog: false }));
      s.visible = false; s.renderOrder = 12; scene.add(s); pool.push(s);
    }
  }
  // The colour a foe shows now, or null: 'blue' or 'red' while it winds up a blow or the blow is out.
  function signOf(e) {
    if (!e.alive() || e.npc || e.training && !e.def.signs || !e.attack || e.asleep) return null;
    // (pass 453) blue exactly while the counter key turns it (counterOpen, the one rule); red over the same span
    if (canParryHit(e.attack, e.hitIndex)) return counterOpen(e, counterWide(Game.player)) ? 'blue' : null;
    return e.state === ES.WINDUP || e.state === ES.ACTIVE && e.stateTime < CONFIG.parry.hold ? 'red' : null;
  }
  function render(game) {
    make();
    let used = 0;
    for (const e of game.enemies || []) {
      const sign = used < pool.length ? signOf(e) : null;
      if (!sign) continue;
      const s = pool[used++], q = e.rig && e.rig.root.parent === scene ? e.rig.root.position : e;   // (pass 422) a figure nested in a group (a straw dummy's): its body's own place
      const h = e.attack.hits[e.hitIndex], k = e.state === ES.WINDUP ? clamp(e.stateTime / Math.max(0.05, h.startup), 0, 1) : 1;
      const size = S.size * (reducedMotion() ? 1 : 1 + S.grow * k);
      s.material.color.copy(sign === 'blue' ? BLUE : RED);
      s.position.set(q.x, q.y + overheadY(e) + S.lift + size / 2, q.z); s.scale.set(size, size, 1);
      if (!s.parent) scene.add(s);   // a new stage cleared the scene
      s.visible = true;
    }
    for (let i = used; i < pool.length; i++) pool[i].visible = false;
  }
  Game.renderHooks.push(render);
  // For the tests: each sign shown now, { enemy, sign }.
  return { signOf, live: () => (Game.enemies || []).map(e => ({ e, sign: signOf(e) })).filter(x => x.sign) };
})();

late.register({ get signalSigns() { return signalSigns; } });
export { signalSigns };
