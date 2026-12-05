'use strict';
// ============================================================================
// Mend rings (pass 436, the Wreck Throne's rule; docs/story/wreckthrone-progress.md): drawing only
// ============================================================================
// A foe beaten to nothing that falls mending (Enemy.fallMending: alive, down, its `rise` running) wears a gold ring on the
// floor round it: a clock whose lit arc closes as it mends, gone when it stands or is finished. The player reads at a
// glance who is about to get up. It reads state only (mending, stateTime, downFor), so any level whose foes mend gets it.
// One pooled flat mesh per fallen foe (`pool` of them); nothing allocated per frame; steady, never flashing.
const mendRings = (() => {
  const C = VIS.mendRing;
  const frag = `uniform vec3 uColor; uniform float uOpacity, uW, uLeft; varying vec2 vP;
void main() {
  float d = length(vP), x = (d - (1.0 - uW)) / uW;                      // 0 at the band's inner edge, 1 at its outer
  if (x < -0.2 || x > 1.2) discard;
  float a = atan(vP.x, vP.y) / 6.28318 + 0.5;                            // 0..1 round the ring
  float lit = step(a, uLeft);                                            // the time still to mend, lit; the rest dim
  float band = 1.0 - smoothstep(0.8, 1.2, abs(x * 2.0 - 1.0));
  gl_FragColor = vec4(uColor * (0.6 + 0.6 * lit), band * uOpacity * (0.25 + 0.75 * lit));
}`;
  const vert = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const geo = new THREE.PlaneGeometry(2, 2);
  const pool = Array.from({ length: C.pool }, () => {
    const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2,
      uniforms: { uColor: { value: new THREE.Color(C.color) }, uOpacity: { value: C.opacity }, uW: { value: 0.1 }, uLeft: { value: 1 } } });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 2; m.frustumCulled = false; scene.add(m); pooledFx.push(m);
    return m;
  });
  function render(game) {
    let n = 0;
    for (const e of game.enemies) {
      if (n >= pool.length) break;
      if (!e.mending || !e.alive() || !(e.downFor > 0)) continue;
      const m = pool[n++], r = (e.bodyRadius || 0.6) * (e.def.scale || 1) + C.pad, U = m.material.uniforms;
      U.uW.value = C.width / r; U.uLeft.value = clamp(1 - e.stateTime / e.downFor, 0, 1);
      m.scale.set(r, r, 1); m.position.set(e.x, e.y + 0.05, e.z); m.visible = true;
    }
    for (; n < pool.length; n++) pool[n].visible = false;
  }
  Game.renderHooks.push(render);
  return { live: () => pool.filter(m => m.visible).map(m => m.material.uniforms.uLeft.value) };
})();
