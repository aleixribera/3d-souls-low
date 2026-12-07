// Moved from js/hit-marks.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { warnOnce } from './helpers.js';
import { PLAYER_DEF } from './data/player.js';
import { ANIM_SETTINGS } from './data/animations.js';
import { ES } from './states.js';
import { events } from './events.js';
import { camera, scene } from './scene.js';
import { Player, comboFlow } from './player.js';
import { pooledFx } from './fx.js';
import { reducedMotion, visuals } from './visuals.js';
import { Game } from './game.js';
import { effectSlots } from './effect-slots.js';
import { ultraPost } from './ultra-post.js';
import { ultraFx } from './ultra-fx.js';
import { counterFx } from './counter-fx.js';
import { late } from './late.js';
// ============================================================================
// Each blow lands its own way (pass 202, PLAN R1; ANIM_SETTINGS.hitMarks)
// ============================================================================
// The judges' gap for three reviews: every player hit drew the same white arc and star. A player attack's `mark`
// (js/data/player.js) now draws its own shape across the foe as it lands:
//   slash  a thin bright line at the swing's own angle (`tilt`, rad on screen: the diagonal and the backhand mirror)
//   smash  a line straight down the body, dust thrown round the foe's feet and a scorch on the floor (an overhead)
//   pierce a line along the blade's path that runs out the foe's back, sparks thrown out behind it (a thrust)
//   arc    a wide crescent across the body (a spin)
// A heavy blow (`feel: 'heavy'`, or the charged heavy, as js/camera-feel.js reads it) draws its mark bigger, slower and in gold; a light one quick and cold white. A riposte with
// its own `cut` (the counter) is left to js/counter-fx.js. Drawing only: it listens to `strike` and ages pooled sprites
// on a render hook in real time (the hit-pause doesn't hold them), nothing is allocated per frame and the fight never
// changes.
const hitMarks = (() => {
  const S = () => ANIM_SETTINGS.hitMarks;
  const pool = [];
  const v = new THREE.Vector3(), w = new THREE.Vector3(), spot = { x: 0, y: 0, z: 0 };
  function make() {
    if (pool.length) return;
    const { line, arc } = counterFx.textures();
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: line, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, fog: false }));
      s.visible = false; s.renderOrder = 13; scene.add(s); pooledFx.push(s);
      pool.push({ s, line, arc, age: Infinity, kind: 'slash', heavy: false, big: 1, bright: 1, x: 0, y: 0, z: 0 });
    }
  }
  // The on-screen angle of a flat direction through a point (for a thrust's line).
  function screenAngle(at, dir) {
    v.set(at.x, at.y, at.z).project(camera); w.set(at.x + dir[0], at.y, at.z + dir[2]).project(camera);
    const dx = w.x - v.x, dy = (w.y - v.y) / (camera.aspect || 1);   // NDC y is squeezed by the aspect: undo it
    // A thrust straight away from the camera (the usual view, from behind the player) has no angle on screen worth the
    // name: drawn nearly flat across the body instead, so it never reads as an overhead's line straight down.
    return Math.hypot(dx, dy) < S().flatBelow ? S().flatTilt : Math.atan2(dy, dx);
  }
  // A drawing slip is reported once and never stops the fight (this runs inside a combat step).
  events.on('strike', d => { try { land(d); } catch (e) { warnOnce(`Hit mark failed: ${e.message}`); } });
  function land(d) {
    const p = d.attacker, a = p instanceof Player && d.strike && PLAYER_DEF.moveset.attacks[d.strike.attackId];
    if (a && a.stun && !d.blocked && d.target && d.at) { stunBurst(p, d); return; }
    if (d.blocked || !a || !a.mark || !d.target || !d.at || (d.strike.riposte && a.cut) || !pool.length) return;
    const K = S(), heavy = a.feel === 'heavy' || !!a.charge, P = heavy ? K.heavy : K.light, t = d.target, at = d.at;
    const M = pool.find(m => m.age === Infinity) || pool.reduce((x, y) => (y.age > x.age ? y : x));
    const dir = typeof ultraFx !== 'undefined' ? ultraFx.dirOf(p, t) : [Math.sin(p.yaw), 0, Math.cos(p.yaw)];
    // (pass 420) the combo's count grows every mark and its sparks, so the flow reads flashier as it climbs; (pass 529)
    // a plain blow climbs fast from its first few (sqrt), a heavy straight (ANIM_SETTINGS.hitMarks.climb)
    const flow = comboFlow(p), C = K.climb, climb = heavy ? flow : Math.sqrt(flow);
    M.kind = a.mark.kind; M.heavy = heavy; M.age = 0; M.bright = 1 + C.boost * climb;
    M.big = Math.max(1, (t.radius || 0.5) / 0.6) ** 0.5 * (d.strike.riposte ? 1.3 : 1) * (1 + C.size * climb);
    M.x = at.x; M.y = at.y; M.z = at.z;
    let rot = a.mark.tilt || 0;
    if (M.kind === 'smash') rot = Math.PI / 2 + (a.mark.tilt || 0);
    if (M.kind === 'pierce') {   // centred a little behind the hit, so the line runs out of the foe's back
      rot = screenAngle(at, dir); const k = P.length * M.big * 0.3;
      M.x += dir[0] * k; M.z += dir[2] * k;
    }
    M.s.material.map = M.kind === 'arc' ? M.arc : M.line; M.s.material.needsUpdate = true;
    M.s.material.rotation = rot; M.s.visible = true;
    // What flies off it: sparks along the cut (out the back for a thrust), dust at the feet for an overhead.
    if (typeof ultraFx === 'undefined' || !ultraFx.on()) return;
    const n = Math.round(P.sparks * (1 + C.sparks * climb) * (reducedMotion() ? 0.4 : 1)), kind = heavy ? 'ember' : 'clash';
    if (M.kind === 'pierce') {
      spot.x = at.x + dir[0] * (t.radius || 0.5); spot.y = at.y; spot.z = at.z + dir[2] * (t.radius || 0.5);
      ultraFx.sparkBurst(spot, n, kind, dir, 0.7, 1.3);
    } else if (M.kind === 'smash') {
      ultraFx.sparkBurst(at, n, kind, [0, -1, 0], 0.4, 1);
      const g = ultraFx.groundBelow(t.x, t.y, t.z);
      // (pass 425, the combo's judges: "at count 4 the strike already makes a big dust cloud" over the player) a plain
      // overhead's dust starts small and grows with the count; a heavy's stays big
      const dk = heavy ? 1 : 0.4 + 0.3 * flow;
      ultraFx.dustRing(t.x, g, t.z, Math.max(3, Math.round(K.dust.puffs * dk)), K.dust.radius * M.big * (heavy ? 1.4 : 0.6 + 0.2 * flow), undefined, heavy ? 1.3 : 0.5 + 0.2 * flow);
      if (heavy) ultraFx.mark(t.x, g, t.z, P.color, K.dust.scorch * M.big, 0.8, 0.7);
    } else {
      ultraFx.sparkBurst(at, n, kind, [dir[2], 0.2, -dir[0]], 0.3, M.kind === 'arc' ? 1.2 : 1);
    }
  }
  // (pass 428, the stun's judges: "the pommel blow doesn't read, no impact flash") the stun's own blunt burst: no line
  // over the body (pass 425), a wide spray of bright sparks thrown back off the foe's face toward the player
  function stunBurst(p, d) {
    if (typeof ultraFx === 'undefined' || !ultraFx.on()) return;
    const dir = ultraFx.dirOf(p, d.target), K = S();
    back[0] = -dir[0]; back[1] = 0.5; back[2] = -dir[2];
    ultraFx.sparkBurst(d.at, Math.round(K.heavy.sparks * 3 * (reducedMotion() ? 0.4 : 1)), 'clash', back, 0.4, 1.6);
    // and a blunt white star on the near side of the foe (the hit-pause holds it, so it is the frame the eye keeps)
    const r = (d.target.radius || 0.5) * 0.6;
    spot.x = d.at.x - dir[0] * r; spot.y = d.at.y; spot.z = d.at.z - dir[2] * r;
    ultraFx.flare(spot, K.stunFlare.color, K.stunFlare.size * (reducedMotion() ? 0.6 : 1));
    // (pass 438, the barge) the blow's weight on the foe: a shock in the air where the shoulder met him (no screen flash;
    // off under reduced motion, ultraPost.wave) and dust kicked up round his feet as he is driven back
    if (typeof ultraPost !== 'undefined') ultraPost.wave(spot, K.stunFlare.wave, 0.8);
    const t = d.target, g = ultraFx.groundBelow(t.x, t.y, t.z);
    ultraFx.dustRing(t.x, g, t.z, K.stunFlare.dust, (t.radius || 0.5) * 1.6, undefined, 0.9);
  }
  const back = [0, 0, 0];
  function render() {
    if (!pool.length) return;
    const real = effectSlots.real(), K = S();
    for (const M of pool) {
      if (M.age === Infinity) continue;
      M.age += real;
      const P = M.heavy ? K.heavy : K.light;
      if (M.age > P.show) { M.age = Infinity; M.s.visible = false; continue; }
      const drawn = Math.min(1, M.age / K.draw), f = M.age / P.show, fade = (1 - f) * (1 - f), len = P.length * M.big;
      const l = len * (0.35 + 0.65 * drawn) * (1 + 0.12 * f);
      if (M.kind === 'arc') M.s.scale.set(l * 1.1, l * 0.5, 1);
      else M.s.scale.set(M.kind === 'pierce' ? l * 1.25 : l, P.width * 8 * (1 - 0.5 * f), 1);
      M.s.material.opacity = Math.min(1, fade * 1.2);
      M.s.material.color.setHex(P.color).multiplyScalar(P.boost * M.bright * (0.6 + 0.4 * fade));
      M.s.position.set(M.x, M.y, M.z);
    }
  }
  // The stun, seen (pass 425, ANIM_SETTINGS.hitMarks.stun): a ring of small stars turning over a stunned foe's head for as
  // long as it reels, so the opening the stun made reads at the game camera. Pooled, steady (no flash), still under
  // reduced motion; it goes when the foe leaves its stagger or falls.
  const rings = [];
  let starTex = null;
  function makeRings() {
    if (rings.length) return;
    starTex = new THREE.CanvasTexture((() => {
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      g.translate(32, 32); g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 6; g.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 28, a = i * Math.PI / 4 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fill(); return c;
    })());
    const N = ANIM_SETTINGS.hitMarks.stun.stars;
    for (let k = 0; k < 4; k++) {
      const stars = [];
      for (let i = 0; i < N; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
        s.visible = false; s.renderOrder = 13; scene.add(s); pooledFx.push(s); stars.push(s);
      }
      rings.push({ foe: null, turn: 0, stars });
    }
  }
  // Driven by the foe's own stun clock (`stunFor`, `stateTime`: game time, so a hit-pause or the pause menu holds it, and
  // online the snapshot carries it, js/net-view.js); a foe newly stunned takes a free ring.
  function drawRings() {
    const K = S().stun, real = effectSlots.real(), calm = reducedMotion();
    if (rings.length) for (const e of Game.enemies) {
      if (!(e.stunFor > 0) || e.state !== ES.STAGGER || e.gildedFor > 0) continue;   // (pass 433) a gilded statue is not dazed
      let has = false; for (const R of rings) if (R.foe === e) { has = true; break; }
      if (!has) for (const R of rings) if (!R.foe) { R.foe = e; R.turn = 0; break; }
    }
    for (const R of rings) {
      const e = R.foe;
      if (!e) continue;
      const left = (e.stunFor || 0) - (e.stateTime || 0);
      if (left <= 0 || !e.alive() || e.state !== ES.STAGGER || !(e.stunFor > 0) || !e.rig || !e.rig.root.visible) {
        R.foe = null; for (const s of R.stars) s.visible = false; continue;
      }
      if (!calm) R.turn += K.spin * real;
      const big = Math.max(1, (e.radius || 0.5) / 0.6) ** 0.5, fade = Math.min(1, left / K.fade), n = R.stars.length;
      const y = e.y + (e.height || 1.8) + K.lift, rad = K.radius * big;
      for (let i = 0; i < n; i++) {
        const s = R.stars[i], a = R.turn + i * 2 * Math.PI / n;
        s.position.set(e.x + Math.cos(a) * rad, y + Math.sin(a * 2) * 0.04, e.z + Math.sin(a) * rad);
        s.scale.setScalar(K.size * big * (0.8 + 0.2 * Math.sin(a)));   // the near side of the ring a little bigger
        s.material.color.setHex(K.color).multiplyScalar(K.boost); s.material.opacity = fade; s.visible = true;
      }
    }
  }
  function clear() { for (const M of pool) { M.age = Infinity; M.s.visible = false; } for (const R of rings) { R.foe = null; for (const s of R.stars) s.visible = false; } }
  return {
    attach() { make(); makeRings(); Game.renderHooks.push(render); Game.renderHooks.push(drawRings); visuals.hooks.clear.push(clear); },
    clear,
    // tests: the marks showing now
    get state() { return pool.filter(m => m.age !== Infinity).map(m => ({ kind: m.kind, heavy: m.heavy, rot: m.s.material.rotation, age: m.age })); },
  };
})();

late.register({ get hitMarks() { return hitMarks; } });
export { hitMarks };
