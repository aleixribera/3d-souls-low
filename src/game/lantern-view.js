// Moved from js/lantern-view.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { world } from './world.js';
import { camera, scene } from './scene.js';
import { glowSprite, reducedMotion } from './visuals.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// Lanterns, drawn (pass 409; js/world.js levelLanterns, Game.restAtLantern, CONFIG.lantern): drawing only
// ============================================================================
// Each of a level's lanterns, the checkpoints (docs/combat-freeflow.md "Checkpoints: lanterns"): a lamp on a post on the
// way, in the island's own look (`story.lantern`, CONFIG.lantern.looks): Corvel's harbour lamp on a timber post, Mosshorn's
// moss-grown stone lamp, Hook Rock's striped buoy lamp on a pile, Hushfall's lamp under a small bronze bell. Unlit, its
// flame burns low, an ember seen from afar; lit, it burns full with a wide halo, and flares as it catches. Built once per
// level from world.bonfires; each frame only tints and scales what is built (no allocation). Nothing collides.
const lanternView = (() => {
  const C = CONFIG.lantern;
  let built = null, parts = [], mats = [], t = 0;
  const hasLantern = b => b.lantern;
  const box = (g, mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); return m; };
  const cyl = (g, mat, rt, rb, h, x, y, z, n = 10) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, n), mat); m.position.set(x, y, z); g.add(m); return m; };
  const mat = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o }); mats.push(m); return m; };
  // An iron-framed lamp house round its glass, its middle at (x, y, z): four corner bars, a floor and a pointed cap.
  function lampHouse(g, iron, x, y, z, s = 1) {
    const w = 0.34 * s, h = 0.46 * s;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(g, iron, 0.035 * s, h, 0.035 * s, x + dx * w / 2, y, z + dz * w / 2);
    box(g, iron, w + 0.06 * s, 0.05 * s, w + 0.06 * s, x, y - h / 2, z);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.82, 0.2 * s, 4), iron); cap.rotation.y = Math.PI / 4; cap.position.set(x, y + h / 2 + 0.1 * s, z); g.add(cap);
    box(g, iron, 0.1 * s, 0.06 * s, 0.1 * s, x, y + h / 2 + 0.23 * s, z);   // the ring it hangs by
    return { x, y, z, w: w * 0.86, h: h * 0.8 };
  }
  // Each look builds its body into `g` (at the post's foot, facing +z along the way) and returns its glass's place.
  const LOOKS = {
    post(g, L) {
      const wood = mat(L.wood), iron = mat(L.iron, { roughness: 0.5, metalness: 0.6 });
      box(g, wood, 0.2, 2.7, 0.2, 0, 1.35, 0);
      box(g, wood, 0.34, 0.3, 0.34, 0, 0.15, 0);   // its foot
      box(g, wood, 0.12, 0.12, 0.8, 0, 2.55, 0.32);   // the arm, out over the way
      const brace = box(g, wood, 0.08, 0.55, 0.08, 0, 2.3, 0.2); brace.rotation.x = 0.8;
      box(g, iron, 0.03, 0.18, 0.03, 0, 2.4, 0.66);   // the hook
      return lampHouse(g, iron, 0, 2.06, 0.66);
    },
    stone(g, L) {
      const stone = mat(L.stone, { roughness: 0.95 }), moss = mat(L.moss, { roughness: 1 });
      cyl(g, stone, 0.5, 0.6, 0.3, 0, 0.15, 0, 8);
      cyl(g, stone, 0.2, 0.26, 1.2, 0, 0.9, 0, 8);
      cyl(g, moss, 0.27, 0.29, 0.16, 0, 0.42, 0, 8);   // moss round the shaft's foot
      box(g, stone, 0.7, 0.12, 0.7, 0, 1.56, 0);   // the lamp's floor
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(g, stone, 0.1, 0.5, 0.1, dx * 0.26, 1.87, dz * 0.26);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.42, 4), stone); roof.rotation.y = Math.PI / 4; roof.position.set(0, 2.33, 0); g.add(roof);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.12, 4), moss); cap.rotation.y = Math.PI / 4; cap.position.set(0, 2.2, 0); g.add(cap);
      return { x: 0, y: 1.86, z: 0, w: 0.36, h: 0.38 };
    },
    buoy(g, L) {
      const wood = mat(L.wood), iron = mat(L.iron, { roughness: 0.5, metalness: 0.6 }), red = mat(L.buoy, { roughness: 0.6 }), band = mat(L.band, { roughness: 0.6 });
      cyl(g, wood, 0.16, 0.2, 1.1, 0, 0.55, 0, 8);   // the pile it sits on
      const hull = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.55, 12), red); hull.rotation.x = Math.PI; hull.position.set(0, 1.35, 0); g.add(hull);
      cyl(g, band, 0.5, 0.5, 0.18, 0, 1.71, 0, 12);
      cyl(g, red, 0.46, 0.5, 0.22, 0, 1.9, 0, 12);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; box(g, iron, 0.04, 0.7, 0.04, Math.sin(a) * 0.26, 2.36, Math.cos(a) * 0.26); }   // the cage
      cyl(g, iron, 0.3, 0.3, 0.05, 0, 2.72, 0, 8);
      return { x: 0, y: 2.36, z: 0, w: 0.3, h: 0.42 };
    },
    bell(g, L) {
      const wood = mat(L.wood), iron = mat(L.iron, { roughness: 0.5, metalness: 0.6 }), bronze = mat(L.bronze, { roughness: 0.45, metalness: 0.6 });
      box(g, wood, 0.22, 3, 0.22, 0, 1.5, 0);
      box(g, wood, 0.36, 0.3, 0.36, 0, 0.15, 0);
      box(g, wood, 0.14, 0.14, 0.9, 0, 2.9, 0.36);
      const profile = [[0.03, 0.42], [0.18, 0.4], [0.24, 0.26], [0.27, 0.06], [0.33, 0]].map(([r, y]) => new THREE.Vector2(r, y));
      const bell = new THREE.Mesh(new THREE.LatheGeometry(profile, 14), bronze); bell.position.set(0, 2.38, 0.72); g.add(bell);
      box(g, iron, 0.03, 0.12, 0.03, 0, 2.86, 0.72);
      return lampHouse(g, iron, 0, 2.05, 0.72, 0.86);
    },
  };
  function clear() {
    for (const P of parts) { scene.remove(P.g); P.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); P.glassMat.dispose(); P.glow.material.dispose(); }
    for (const m of mats) m.dispose();
    parts = []; mats = []; built = null;
  }
  function build(W) {
    clear(); built = W;
    for (const b of world.bonfires) {
      if (!b.lantern) continue;
      const look = C.looks[b.look] || C.looks.post, y = world.floorY(b.x, b.z, b.y), g = new THREE.Group();
      const at = (LOOKS[b.look] || LOOKS.post)(g, look);
      const glassMat = new THREE.MeshBasicMaterial({ color: look.glass, fog: false });
      const glass = new THREE.Mesh(new THREE.BoxGeometry(at.w, at.h, at.w), glassMat); glass.position.set(at.x, at.y, at.z); g.add(glass);
      const glow = glowSprite(look.glass, 1.4, C.glow, 0.85, 0.6); glow.position.set(at.x, at.y, at.z); g.add(glow);
      g.position.set(b.x, Number.isFinite(y) ? y : 0, b.z); g.rotation.y = b.spawn.yaw;   // its arm out over the way on
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      scene.add(g);
      parts.push({ b, g, glass, glassMat, glow, color: new THREE.Color(look.glass), lit: null, flare: 0, seed: Math.random() * 50 });
    }
  }
  function render(game) {
    const W = game.kind === 'level' ? world : null;   // a world built anew (a level loaded or restarted): its own lanterns
    if (W !== built) { if (W && W.bonfires && W.bonfires.some(hasLantern)) build(W); else { if (built) clear(); built = W; } }
    if (!parts.length) return;
    const dt = game.renderDt || CONFIG.step, still = reducedMotion();
    t += dt;
    for (const P of parts) {
      if (P.lit === false && P.b.lit) P.flare = 1;   // it caught just now
      P.lit = P.b.lit;
      P.flare = Math.max(0, P.flare - dt / 0.7);
      const k = still ? 0 : Math.sin(t * 9 + P.seed) * 0.5 + Math.sin(t * 23 + P.seed * 1.7) * 0.3;
      const level = (P.lit ? 1 : C.dim) * (1 + k * C.flicker) + P.flare * 0.8;
      P.glassMat.color.copy(P.color).multiplyScalar(level * (P.lit ? 2.2 : 1.2));   // past white lit, so bloom catches it
      const near = C.glow * (P.lit ? 1 : 0.7) * (1 + P.flare * (still ? 0.3 : 1)) * (1 + k * C.flicker * 0.5);
      // (pass 457, note 6) seen from afar: the halo keeps a size on screen however far off, an ember down the way
      const far = camera.position.distanceTo(P.g.position) * C.far * (1 + k * C.flicker * 0.5);
      P.glow.scale.setScalar(Math.max(near, far)); P.glow.material.opacity = P.lit ? 0.85 : 0.7;
    }
  }
  Game.renderHooks.push(render);
  return { parts: () => parts };
})();

late.register({ get lanternView() { return lanternView; } });
export { lanternView };
