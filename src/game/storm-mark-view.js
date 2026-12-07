// Moved from js/storm-mark-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp } from './helpers.js';
import { events } from './events.js';
import { camera, scene } from './scene.js';
import { stormMark } from './storm-mark.js';
import { pooledFx, spawnBurst } from './fx.js';
import { VIS, reducedMotion } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The storm's mark, drawn (pass 441, Stormhold's rule, js/storm-mark.js; docs/story/stormhold-progress.md): drawing only
// ============================================================================
// - The crown: over whoever wears the storm, a ring of cold light at head height, its lit arc draining as the mark runs
//   down; a second ring a hand above it, turning, so it reads at any camera angle. White-blue while there is time, red
//   for the last `warn` s: the bolt is coming.
// - The splash: a ring on the floor round the wearer, as wide as the bolt's splash, faint blue, then red with the crown:
//   be outside it when it falls (a red signal: get away).
// - The bolt: a jagged column of light from the clouds onto the wearer, and a burst where it lands.
// Steady, never flashing; reducedMotion() stills the turning ring and the bolt's jitter. Nothing allocated per frame.
const stormMarkView = (() => {
  const C = VIS.stormMark, SEG = 6;
  const add = o => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });
  const arcFrag = `uniform vec3 uColor; uniform float uOpacity, uLeft, uIn; varying vec2 vP;
void main() {
  float d = length(vP); if (d > 1.0 || d < uIn) discard;
  float a = atan(vP.x, vP.y) / 6.28318 + 0.5, lit = step(a, uLeft);
  gl_FragColor = vec4(uColor * (0.5 + 0.8 * lit), uOpacity * (0.18 + 0.82 * lit));
}`;
  const vert = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const ring = (inner, order) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: arcFrag, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3,
      uniforms: { uColor: { value: new THREE.Color(C.color) }, uOpacity: { value: 1 }, uLeft: { value: 1 }, uIn: { value: inner } } }));
    m.rotation.x = -Math.PI / 2; m.visible = false; m.frustumCulled = false; m.renderOrder = order; scene.add(m); pooledFx.push(m);
    return m;
  };
  const crown = ring(0.5, 3), halo = ring(0.7, 3), floor = ring(0.9, 2);
  // the bolt: segments of a soft strip, white at its spine (as js/storm-rend.js draws Agathe's)
  const tex = (() => {
    const c = document.createElement('canvas'); c.width = 32; c.height = 4;
    const g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 32, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(0.42, 'rgba(255,255,255,0.5)'); grd.addColorStop(0.5, 'rgba(255,255,255,1)');
    grd.addColorStop(0.58, 'rgba(255,255,255,0.5)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 32, 4);
    return new THREE.CanvasTexture(c);
  })();
  const segGeo = new THREE.PlaneGeometry(1, 1); segGeo.translate(0, 0.5, 0);
  const segs = Array.from({ length: SEG * 2 }, () => {
    const m = new THREE.Mesh(segGeo, add({ map: tex, side: THREE.DoubleSide, color: C.bolt }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 3; scene.add(m); pooledFx.push(m);
    return m;
  });
  const blue = new THREE.Color(C.color), red = new THREE.Color(C.warnColor), col = new THREE.Color();
  const pts = Array.from({ length: SEG + 1 }, () => new THREE.Vector3()), a = new THREE.Vector3(), b = new THREE.Vector3();
  const dir = new THREE.Vector3(), n0 = new THREE.Vector3(), cv = new THREE.Vector3(), x0 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const strike = { x: 0, y: 0, z: 0, t: -1 }, BURST = { color: C.bolt, count: 22, speed: 7 }, at = { x: 0, y: 0, z: 0 };
  let spin = 0;
  events.on('stormBolt', d => {
    strike.x = d.x; strike.y = d.y; strike.z = d.z; strike.t = 0;
    const still = reducedMotion();
    for (let i = 0; i <= SEG; i++) {   // a jagged line from the clouds to the wearer's feet, fixed for its life
      const k = i / SEG, j = still || i === SEG ? 0 : C.jitter * (1 - k * 0.6);
      pts[i].set(d.x + (Math.random() - 0.5) * j, d.y + C.height * (1 - k), d.z + (Math.random() - 0.5) * j);
    }
    at.x = d.x; at.y = d.y + 0.3; at.z = d.z;
    if (typeof spawnBurst === 'function') spawnBurst(at, BURST);
  });
  function render(game) {
    const B = typeof stormMark !== 'undefined' && stormMark.on(game) ? stormMark.body(game) : null, dt = game.renderDt || 0;
    if (B && B.alive()) {
      const L = stormMark.left(game), h = (B.height || 1.8) + C.lift, left = clamp(L / Math.max(0.01, stormMark.count(game)), 0, 1), warn = L <= C.warn;
      col.copy(warn ? red : blue);
      crown.material.uniforms.uColor.value.copy(col); halo.material.uniforms.uColor.value.copy(col);
      floor.material.uniforms.uColor.value.copy(col);
      crown.material.uniforms.uLeft.value = left; halo.material.uniforms.uLeft.value = 1;
      crown.scale.set(C.crown, C.crown, 1); crown.position.set(B.x, B.y + h, B.z); crown.visible = true;
      if (!reducedMotion()) spin += dt * C.spin;
      halo.scale.set(C.crown * 0.7, C.crown * 0.7, 1); halo.position.set(B.x, B.y + h + 0.32, B.z); halo.rotation.z = spin; halo.visible = true;
      halo.material.uniforms.uOpacity.value = 0.55;
      const r = game.level && game.level.storm ? game.level.storm.splash.radius : 3;
      floor.scale.set(r, r, 1); floor.position.set(B.x, B.y + 0.06, B.z); floor.visible = true;
      floor.material.uniforms.uLeft.value = 1; floor.material.uniforms.uOpacity.value = warn ? C.floorWarn : C.floor;
    } else crown.visible = halo.visible = floor.visible = false;
    // the bolt, lit for its life and fading
    if (strike.t >= 0 && strike.t < C.life) {
      strike.t += dt;
      const f = 1 - strike.t / C.life, cam = typeof camera !== 'undefined' ? camera.position : null;
      for (let i = 0; i < SEG; i++) {
        a.copy(pts[i]); b.copy(pts[i + 1]);
        const len = a.distanceTo(b); dir.subVectors(a, b).normalize();
        q1.setFromUnitVectors(UP, dir); n0.set(0, 0, 1).applyQuaternion(q1);
        if (cam) { cv.subVectors(cam, b); cv.addScaledVector(dir, -cv.dot(dir)).normalize(); x0.crossVectors(n0, cv); q2.setFromAxisAngle(dir, Math.atan2(dir.dot(x0), n0.dot(cv))); q1.premultiply(q2); }
        for (let k = 0; k < 2; k++) {   // the spine, and a wider glow round it
          const m = segs[i * 2 + k];
          m.position.copy(b); m.quaternion.copy(q1); m.scale.set(k ? C.width * 3 : C.width, len, 1);
          m.material.opacity = f * (k ? 0.35 : 1); m.visible = true;
        }
      }
    } else if (strike.t >= C.life) { strike.t = -1; for (const m of segs) m.visible = false; }
  }
  Game.renderHooks.push(render);
  return { live: () => ({ crown: crown.visible, floor: floor.visible, bolt: strike.t >= 0 }) };
})();

late.register({ get stormMarkView() { return stormMarkView; } });
export { stormMarkView };
