// Moved from js/player-xray.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { ANIM_SETTINGS } from './data/animations.js';
import { rigidSkinning } from './bodykit.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The player seen through what covers them (pass 218, PLAN R1; ANIM_SETTINGS.xray)
// ============================================================================
// Up close a boss stands between the camera and your own figure, and his cape or armour hides your wind-up and your
// guard (pass 214's release reader, docs/scorecard/now/rush-clip-phone.mp4). Where something solid covers the player,
// the player's body shows through it as a flat silhouette lit at its edges, the way action games show a hidden hero.
// The boss is drawn whole, so his own wind-ups stay as readable as before.
// How: each body mesh of the player's rig gets a twin on the same skeleton, drawn with a depth test that passes only
// where something nearer was already drawn. The world (render order 0) draws first, then the twins (1), then the body
// itself (2), so the body covers its own twin and never shows its back arm through its chest. The twins write no
// depth and are left out of the depth pre-passes (`noDepth`), so they never draw ink lines. Drawing only: a render hook
// follows the body's mesh visibility and hides the twins while the body dies or fades; nothing is allocated per frame.
// A twin's depth is drawn `bias` m nearer than the body (pass 259), so only something that far in front shows it: a sole
// dipping into the floor in a crouch did (blue shoes).
const playerXray = (() => {
  let rig = null, rimMat = null, softMat = null;
  const pairs = [];
  function material(rigid) {
    const X = ANIM_SETTINGS.xray;
    const mat = new THREE.MeshBasicMaterial({ color: X.core, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.FrontSide });
    const rim = new THREE.Color(X.rim);
    mat.onBeforeCompile = sh => {
      if (!sh.vertexShader.includes('#include <project_vertex>') || !sh.fragmentShader.includes('#include <opaque_fragment>')) return;
      sh.uniforms.uXrayRim = { value: rim };
      sh.vertexShader = 'varying vec3 vXrayN, vXrayV;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_SKINNING
          vXrayN = transformedNormal;
        #else
          vXrayN = normalMatrix * objectNormal;
        #endif
        vXrayV = -mvPosition.xyz;
        { vec4 xrayQ = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + ${X.bias.toFixed(3)}, 1.0); gl_Position.z = xrayQ.z / xrayQ.w * gl_Position.w; }`);
      sh.fragmentShader = 'uniform vec3 uXrayRim;\nvarying vec3 vXrayN, vXrayV;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `float xrayEdge = 1.0 - abs(dot(normalize(vXrayN), normalize(vXrayV)));
        diffuseColor.rgb = mix(diffuseColor.rgb, uXrayRim, smoothstep(${X.edge[0].toFixed(3)}, ${X.edge[1].toFixed(3)}, xrayEdge));
        #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'playerXray';
    return rigid ? rigidSkinning(mat) : mat;
  }
  function dress(r) {
    for (const q of pairs) q.twin.removeFromParent();
    pairs.length = 0; rig = r;
    if (!r || !r.skeleton || !ANIM_SETTINGS.xray.on) return;
    const glow = new Set(r.fadeMats || []);
    for (const o of [...r.root.children]) {
      if (!o.isSkinnedMesh || glow.has(o.material) || o.material.transparent || o.userData.ink) continue;   // the body and its weapon, not eyes or glows
      const rigid = !(r.modelEntry && r.modelEntry.soft);
      const m = rigid ? (rimMat || (rimMat = material(true))) : (softMat || (softMat = material(false)));
      const twin = new THREE.SkinnedMesh(o.geometry, m);
      twin.bind(r.skeleton, o.bindMatrix);
      twin.boundingSphere = o.boundingSphere; twin.frustumCulled = o.frustumCulled;
      twin.castShadow = twin.receiveShadow = false; twin.renderOrder = 1; twin.userData.noDepth = true; twin.userData.xray = true;
      o.renderOrder = 2;
      r.root.add(twin); pairs.push({ src: o, twin });
    }
  }
  function render(game) {
    const p = game.player, r = p && p.rig;
    if (r !== rig) dress(r);
    if (!pairs.length) return;
    const show = r.alphaK > 0.99 && !(r.dissolve && r.dissolve.value > 0.001) && p.alive();
    for (const q of pairs) q.twin.visible = show && q.src.visible;
  }
  return {
    attach() { Game.renderHooks.push(render); },
    sync: render,   // for tests: the hook, run again after a test changes the body
    get twins() { return pairs.length; },
    get showing() { let n = 0; for (const q of pairs) if (q.twin.visible) n++; return n; },
  };
})();

late.register({ get playerXray() { return playerXray; } });
export { playerXray };
