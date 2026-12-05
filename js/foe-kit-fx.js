'use strict';
// ============================================================================
// Level 1's foe mechanics drawn (pass 327; drawing only, never touches combat state)
// ============================================================================
// The Harpooner's line (a hit's `hook`, Player.hookStep): a taut rope from his hands to your chest while it hauls you,
// flying out along his throw through its strike; a burst of fibres when a dash cuts it. Odo's rally (`rally`): a ring at
// his feet as he draws breath (the tell), a wider one and a burst on each crewmate when the shout lands, and embers off
// a rallied crewmate while it lasts. One rope mesh, reused (rule 9: nothing allocated per frame).
const foeKitFx = (() => {
  const V = VIS.foeKit;
  let rope = null, embersT = 0, ringT = 0;
  const P = { x: 0, y: 0, z: 0 }, Q = { x: 0, y: 0, z: 0 };   // scratch points (nothing allocated per frame)
  const chest = (b, o = { x: 0, y: 0, z: 0 }) => { o.x = b.x; o.y = b.y + (b.height || 1.8) * 0.55; o.z = b.z; return o; };
  const hands = (e, o) => { const s = e.def.scale || 1; o.x = e.x + Math.sin(e.yaw) * 0.5 * s; o.y = e.y + 1.15 * s; o.z = e.z + Math.cos(e.yaw) * 0.5 * s; return o; };
  const ensure = () => {
    if (rope) return rope;
    rope = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), new THREE.MeshBasicMaterial({ color: V.rope.color }));
    rope.matrixAutoUpdate = true; rope.visible = false; rope.frustumCulled = false;
    scene.add(rope);
    return rope;
  };
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  function lay(a, b) {
    const m = ensure();
    dir.set(b.x - a.x, b.y - a.y, b.z - a.z);
    const len = dir.length();
    if (len < 0.05) { m.visible = false; return; }
    m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    m.quaternion.setFromUnitVectors(up, dir.divideScalar(len));
    m.scale.set(V.rope.width, len, V.rope.width);
    if (!m.parent) scene.add(m);   // a new stage cleared the scene
    m.visible = true;
  }
  function draw(game) {
    const p = game.player;
    let shown = false;
    if (p && p.hooked && p.hooked.by) { lay(hands(p.hooked.by, P), chest(p, Q)); shown = true; }
    else for (const e of game.enemies || []) {   // the line in flight: out along his throw through the strike
      const h = e.attack && e.state === ES.ACTIVE && e.attack.hits[e.hitIndex];
      if (!h || !h.hook || e.stateTime > h.active + 0.05) continue;
      const a = hands(e, P), box = h.box || e.attack.box, reach = (box.fwd + box.d / 2) * Math.min(1, e.stateTime / Math.max(0.01, h.active));
      Q.x = e.x + Math.sin(e.yaw) * reach; Q.y = a.y; Q.z = e.z + Math.cos(e.yaw) * reach;
      lay(a, Q); shown = true; break;
    }
    if (!shown && rope) rope.visible = false;
    embersT += game.renderDt || 0; ringT += game.renderDt || 0;
    if (embersT >= V.rallied.every) {
      embersT = 0;
      const ring = ringT >= V.rallied.ringEvery;
      if (ring) ringT = 0;
      for (const e of game.enemies || []) if (e.rallyLeft > 0 && e.alive()) {
        spawnBurst(chest(e, P), V.rallied.burst);
        if (ring) groundFx.ring(e.x, e.z, V.rallied.ring * (e.def.scale || 1), V.shout.color, 0.6, e.y);   // a pulse at its feet: rallied
      }
    }
  }
  function register() {
    events.on('hooked', d => spawnBurst(chest(d.body), V.rope.catch));
    events.on('hookCut', d => spawnBurst(chest(d.body), V.rope.cut));
    events.on('attackStart', d => {
      if (d.attack && d.attack.when === 'rally') groundFx.ring(d.enemy.x, d.enemy.z, V.shout.tellRing, V.shout.color, 0.7, d.enemy.y);
    });
    events.on('rally', d => {
      groundFx.ring(d.enemy.x, d.enemy.z, V.shout.ring, V.shout.color, 0.9, d.enemy.y);
      for (const k of d.crew) { spawnBurst(chest(k), V.shout.burst); groundFx.ring(k.x, k.z, 1.4, V.shout.color, 0.8, k.y); }
    });
    events.on('shoutBroken', d => spawnBurst(chest(d.enemy), V.shout.broken));
    Game.renderHooks.push(draw);
  }
  return { register };
})();
foeKitFx.register();
