'use strict';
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
      pool.push({ s, line, arc, age: Infinity, kind: 'slash', heavy: false, big: 1, x: 0, y: 0, z: 0 });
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
    if (d.blocked || !a || !a.mark || !d.target || !d.at || (d.strike.riposte && a.cut) || !pool.length) return;
    const K = S(), heavy = a.feel === 'heavy' || !!a.charge, P = heavy ? K.heavy : K.light, t = d.target, at = d.at;
    const M = pool.find(m => m.age === Infinity) || pool.reduce((x, y) => (y.age > x.age ? y : x));
    const dir = typeof ultraFx !== 'undefined' ? ultraFx.dirOf(p, t) : [Math.sin(p.yaw), 0, Math.cos(p.yaw)];
    // (pass 420) the combo's count grows every mark and its sparks, so the flow reads flashier as it climbs
    const flow = Math.min(1, (p.combo || 0) / (2.5 * CONFIG.combo.takedown));
    M.kind = a.mark.kind; M.heavy = heavy; M.age = 0; M.big = Math.max(1, (t.radius || 0.5) / 0.6) ** 0.5 * (d.strike.riposte ? 1.3 : 1) * (1 + 0.45 * flow);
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
    const n = Math.round(P.sparks * (1 + flow) * (reducedMotion() ? 0.4 : 1)), kind = heavy ? 'ember' : 'clash';
    if (M.kind === 'pierce') {
      spot.x = at.x + dir[0] * (t.radius || 0.5); spot.y = at.y; spot.z = at.z + dir[2] * (t.radius || 0.5);
      ultraFx.sparkBurst(spot, n, kind, dir, 0.7, 1.3);
    } else if (M.kind === 'smash') {
      ultraFx.sparkBurst(at, n, kind, [0, -1, 0], 0.4, 1);
      const g = ultraFx.groundBelow(t.x, t.y, t.z);
      ultraFx.dustRing(t.x, g, t.z, K.dust.puffs, K.dust.radius * M.big * (heavy ? 1.4 : 1), undefined, heavy ? 1.3 : 0.9);
      if (heavy) ultraFx.mark(t.x, g, t.z, P.color, K.dust.scorch * M.big, 0.8, 0.7);
    } else {
      ultraFx.sparkBurst(at, n, kind, [dir[2], 0.2, -dir[0]], 0.3, M.kind === 'arc' ? 1.2 : 1);
    }
  }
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
      M.s.material.color.setHex(P.color).multiplyScalar(P.boost * (0.6 + 0.4 * fade));
      M.s.position.set(M.x, M.y, M.z);
    }
  }
  function clear() { for (const M of pool) { M.age = Infinity; M.s.visible = false; } }
  return {
    attach() { make(); Game.renderHooks.push(render); visuals.hooks.clear.push(clear); },
    clear,
    // tests: the marks showing now
    get state() { return pool.filter(m => m.age !== Infinity).map(m => ({ kind: m.kind, heavy: m.heavy, rot: m.s.material.rotation, age: m.age })); },
  };
})();
