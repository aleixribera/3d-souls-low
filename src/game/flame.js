// Moved from js/flame.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { lerp } from './helpers.js';
import { CONFIG } from './config.js';
import { ES } from './states.js';
import { scene } from './scene.js';
import { spawnBurst } from './fx.js';
import { clamp01 } from './hud.js';
import { Game } from './game.js';
import { effectSlots } from './effect-slots.js';
import { late } from './late.js';
// ============================================================================
// Flame breath and revealed parts (v5.4): drawing only
// ============================================================================
// An enemy attack with `breath: { len, width, from? }` shows a jet of fire from the off hand (the dragon head) out to
// the far end of its hit's box, from the first strike of hit `from` (default 0) until its recovery; through the first
// wind-up the jet is not drawn (the arm raising is the telegraph). The hitbox is the attack's own box, as for every attack, and the
// jet is aimed along it, so what burns is what is drawn.
// A phase's `reveal: ['<slot>']` shows those material slots of the model (hidden by its `hidden`), from the moment the
// phase's opener (an `invulnerable` attack, the arm chop) strikes, with a burst of fire. A phase's `conceal: ['<slot>' | 'weapon']`
// hides them the same way (v5.5, a boss casting off armour and weapon), with a burst of dust.
const flame = (() => {
  const F = CONFIG.bossPowers.flame, V3 = THREE.Vector3, from = new V3(), to = new V3(), dir = new V3(), Z = new V3(0, 0, 1);
  const coneGeo = (r, len) => new THREE.ConeGeometry(r, len, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, len / 2);
  const UNIT = coneGeo(0.5, 1);
  // Every jet made, by its owner (js/effect-slots.js): dropped, its materials freed, once the owner leaves the game.
  const jets = effectSlots.slots((J, e) => {
    scene.remove(J.g); for (const m of J.g.children) if (m.material) m.material.dispose();
    if (e.rig && e.rig.flameJet === J) e.rig.flameJet = null;
  });
  function jetFor(e) {
    const R = e.rig;
    if (R.flameJet) return R.flameJet;
    return (R.flameJet = jets.acquire(e, makeJet));
  }
  function makeJet() {
    const g = new THREE.Group(), layers = [];
    for (const [color, op, w] of [[F.outer, F.opacity * 0.55, 1], [F.color, F.opacity, 0.7], [F.core, F.opacity, 0.35]]) {
      const m = new THREE.Mesh(UNIT, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.userData = { op, w }; g.add(m); layers.push(m);
    }
    const light = new THREE.PointLight(F.color, 0, F.lightRange); g.add(light);
    light.userData.legacyEffectLight = true; light.visible = false;   // shared effect-light pool
    g.userData.warmUp = true;
    g.visible = false; scene.add(g);
    return { g, layers, light, k: 0 };
  }
  const burningNow = e => {
    const a = e.attack, B = a && a.breath;
    if (!B || !e.alive()) return false;
    if (e.state === ES.ACTIVE) return e.hitIndex >= (B.from ?? 0);
    return e.state === ES.WINDUP && e.hitIndex > (B.from ?? 0);
  };
  function render(game) {
    const dt = effectSlots.dt(), t = effectSlots.time();   // the shared effect clock: hand-stepped tests, hit-pauses
    jets.sweep(game.enemies);
    for (const e of game.enemies) {
      const R = e.rig; if (!R) continue;
      // Grafted parts: hidden until the phase that reveals them has struck its opener.
      const reveal = e.def.reveal;
      if (reveal && R.slotMeshes) {
        const opening = e.attack && e.attack.invulnerable && e.state === ES.WINDUP && e.hitIndex === 0;
        if (!opening && !e.opener && !R.revealed) {   // not while a phase-1 attack still runs (the opener waits for it)
          R.revealed = true;
          for (const sl of reveal) for (const m of [R.slotMeshes[sl], R.weaponSlotMeshes && R.weaponSlotMeshes[sl]]) if (m) m.visible = true;
          // the phase's own `revealBurst` (v7.62.0, a suit put on) bursts from the chest; the default from the off arm (a graft)
          const B = e.def.revealBurst, at = B ? R.chest : R.elbowL;
          if (at) { at.getWorldPosition(from); spawnBurst({ x: from.x, y: from.y, z: from.z }, B || F.revealBurst); }
        }
      }
      // Cast-off parts (a phase's `conceal`, v5.5): hidden once its invulnerable opener has begun and struck ('weapon' = the weapon).
      const conceal = e.def.conceal;
      if (conceal && !R.concealed) {
        const opening = e.attack && e.attack.invulnerable && e.state === ES.WINDUP && e.hitIndex === 0;
        if (!opening && !e.opener) {   // not while a phase-1 attack still runs (the opener waits for it)
          R.concealed = true;
          for (const sl of conceal) {
            if (sl === 'weapon') { for (const m of R.weaponMeshes || []) m.visible = false; if (R.glint) R.glint.sprite.visible = false; }
            else for (const m of [R.slotMeshes && R.slotMeshes[sl], R.weaponSlotMeshes && R.weaponSlotMeshes[sl]]) if (m) m.visible = false;   // a body slot, or one of a baked weapon's (pass 68: the Bell Warden's chains)
          }
          if (R.chest) { R.chest.getWorldPosition(from); spawnBurst({ x: from.x, y: from.y, z: from.z }, F.concealBurst); }
        }
      }
      const a = e.attack, on = burningNow(e);
      if (!on && !R.flameJet) continue;
      const J = jetFor(e);
      J.k = clamp01(J.k + (on ? dt / F.fadeIn : -dt / F.fadeOut));
      J.g.visible = J.k > 0;
      if (!J.g.visible || !a || !a.breath) continue;
      // From the dragon's mouth (the off hand) to the far end of the hit's box.
      const box = a.hits[e.hitIndex].box || a.box, s = Math.sin(e.yaw), c = Math.cos(e.yaw);
      const src = R.breathFrom || R.elbowL;   // the model's `breathFrom` bone (a lantern), else the off hand
      if (src) src.getWorldPosition(from); else from.set(e.x + s, e.y + 1.4, e.z + c);
      to.set(e.x + s * (box.fwd + box.d / 2), e.y + box.y * 0.6, e.z + c * (box.fwd + box.d / 2));
      dir.subVectors(to, from); const len = Math.max(0.5, Math.min(a.breath.len, dir.length()));
      J.g.position.copy(from); J.g.quaternion.setFromUnitVectors(Z, dir.normalize());
      for (let i = 0; i < J.layers.length; i++) {
        const m = J.layers[i];
        const f = 1 + F.flicker * Math.sin(t * (23 + i * 7) + i * 2);
        m.scale.set(a.breath.width * m.userData.w * f, a.breath.width * m.userData.w * f, len * (0.92 + 0.08 * f));
        m.material.opacity = m.userData.op * J.k;
      }
      J.light.position.set(0, 0, len * 0.5); J.light.intensity = F.light * J.k;
      if (on && Math.random() < F.embers * dt) {
        const k = Math.random();
        spawnBurst({ x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k), z: lerp(from.z, to.z, k) }, F.emberBurst);
      }
    }
  }
  return {
    attach() { Game.renderHooks.push(render); },
    prepare(enemies) { jets.sweep(enemies); for (const e of enemies) if (e.baseDef.attacks.some(a => a.breath)) jetFor(e); },
  };
})();

late.register({ get flame() { return flame; } });
export { flame };
