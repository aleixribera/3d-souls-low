// Moved from js/foe-fade.js by tools/migrate/to-modules.mjs.
import { clamp } from './helpers.js';
import { CONFIG } from './config.js';
import { camera } from './scene.js';
import { vTime } from './visuals.js';
import { Game } from './game.js';
import { storyCutscene } from './story-cutscene.js';
import { late } from './late.js';
// ============================================================================
// Foes thinned while they hide what matters (pass 345, docs/camera.md; CONFIG.camera.see)
// ============================================================================
// In a fight of two or three, a foe (a door Brute's door, a Harpooner's back) stood between the camera and the player,
// and hid him (fresh play, pass 343's frames). Each drawn frame, a foe whose body (an upright cylinder, `margin` m wider)
// crosses the line from the camera to the player's chest or head, nearer than he is, thins to `amount`, eased in and out at `rate`. In a scene the line runs
// to the shot's aim instead, so a foe in front of the one who speaks thins too; the foe that is the aim never does.
// The foe he is locked on and a boss stay whole (pass 218: a boss is drawn whole so his wind-ups read, and the player
// shows through him as js/player-xray.js's silhouette).
// Not a foe in front of the one he is locked on: three blind judges each picked the whole pair over the thinned one
// ("a muddy see-through smear", pass 345).
// How (pass 348): a thinned body is drawn as a halftone, dots of its own colours on a fixed screen grid with its edge in
// flat ink (js/bodykit.js seeThrough), writing no depth so the screen's ink draws no lines inside it, and drawn after
// every solid body. Pass 345 drew it see-through (transparent, `amount` opacity): three judges called that "a muddy
// double exposure". A dither that still wrote depth inked every hole (the body went black); a ghost writing depth kept
// its inner ink lines. The halftone is one program with the whole body (a uniform), so nothing compiles when a foe
// thins. Drawing only: nothing is allocated per frame and no game state changes.
const foeFade = (() => {
  const aims = [{ x: 0, y: 0, z: 0, of: null }, { x: 0, y: 0, z: 0, of: null }, { x: 0, y: 0, z: 0, of: null }, { x: 0, y: 0, z: 0, of: null }];
  let last = -1, shown = 0;
  const setAim = (i, x, y, z, of) => { const a = aims[i]; a.x = x; a.y = y; a.z = z; a.of = of; };
  // a body drawn by the model kit (js/bodykit.js): its own cloned materials, its eyes and glows apart (`fadeMats`), and
  // its halftone uniform (`see`, js/bodykit.js seeThrough)
  const fits = rig => !!(rig && rig.dissolve && rig.see && rig.mats && rig.fadeMats);
  // a halftone keeping `a` (0..1) of the screen, or whole as built at 1
  function show(rig, a) {
    const thin = a < 0.995;
    if (thin !== !!rig.seeThin) {
      // its opaque materials as built and the meshes drawn with them, found once (a spectral weapon's own see-through
      // material is left to js/spectral.js)
      const mats = rig.seeMats || (rig.seeMats = rig.mats.filter(m => !m.transparent && !rig.fadeMats.includes(m)));
      if (!rig.seeMeshes) {
        rig.seeMeshes = [];
        rig.root.traverse(o => { if (o.isMesh && !o.userData.ink && !o.userData.xray && mats.includes(o.material)) rig.seeMeshes.push(o); });
        rig.seeOrder = rig.seeMeshes.map(o => o.renderOrder);
      }
      rig.seeThin = thin;
      // Thinned, it writes no depth (the screen's ink, read from depth, draws no lines inside it, and js/player-xray.js's
      // silhouette is not needed: he is seen between the dots) and draws after every solid body, so the dots lie over him.
      // The program stays the same (no transparency): only depth writes and the order change.
      for (const m of mats) m.depthWrite = !thin;
      for (let i = 0; i < rig.seeMeshes.length; i++) rig.seeMeshes[i].renderOrder = thin ? 3 : rig.seeOrder[i];
      if (rig.inkMeshes) for (const o of rig.inkMeshes) o.visible = !thin;   // its own ink shell would show between the dots; the halftone draws its rim
    }
    rig.see.value = thin ? a : 1;
  }
  // whether body e (an upright cylinder of radius r) crosses the line from (cx, cy, cz) to aim a, short of the aim
  function covers(e, cx, cy, cz, a, r) {
    const dx = a.x - cx, dz = a.z - cz, L2 = dx * dx + dz * dz;
    if (L2 < 1e-6) return false;
    const t = ((e.x - cx) * dx + (e.z - cz) * dz) / L2;
    if (t <= 0 || t * Math.sqrt(L2) > Math.sqrt(L2) - 0.3) return false;   // behind the camera, or at or past the aim
    const lx = cx + dx * t - e.x, lz = cz + dz * t - e.z;
    if (lx * lx + lz * lz > r * r) return false;
    const y = cy + (a.y - cy) * t, h = e.height || 1.8;
    return y > e.y - 0.1 && y < e.y + h + 0.1;
  }
  function render(game) {
    const C = CONFIG.camera.see, now = typeof vTime !== 'undefined' ? vTime.value : 0;
    const dt = last < 0 ? 0 : clamp(now - last, 0, 0.1); last = now;
    const p = game.player, cam = camera.position, lock = game.lock;
    let n = 0;
    if (typeof storyCutscene !== 'undefined' && storyCutscene.active) { const l = game.cam.look; setAim(n++, l.x, l.y, l.z, null); }
    else if (p && p.alive()) {
      setAim(n++, p.x, p.y + 1.2, p.z, p); setAim(n++, p.x, p.y + 1.65, p.z, p);
    }
    const k = 1 - Math.exp(-C.rate * dt);
    shown = 0;
    for (const e of game.enemies) {
      const rig = e.rig;
      if (!fits(rig)) continue;
      let want = 1;
      if (e.alive() && !e.figure && e !== lock && !e.isBoss()) {
        const r = (e.bodyRadius ?? e.radius ?? 0.5) + C.margin, h = e.height || 1.8;
        for (let i = 0; i < n; i++) {
          const a = aims[i];
          if (!a.of && Math.hypot(a.x - e.x, a.z - e.z) < r && a.y > e.y - 0.2 && a.y < e.y + h + 0.2) { want = 1; break; }   // the shot's aim is this foe
          if (covers(e, cam.x, cam.y, cam.z, a, r)) want = C.amount;
        }
      }
      const was = rig.seeK ?? 1, s = was + (want - was) * k;
      rig.seeK = Math.abs(s - want) < 0.005 ? want : s;
      show(rig, rig.seeK);
      if (rig.seeK < 0.995) shown++;
    }
  }
  return {
    attach() { Game.renderHooks.push(render); },
    get thinned() { return shown; },   // for tests and tools: how many foes are thinned this frame
  };
})();

late.register({ get foeFade() { return foeFade; } });
export { foeFade };
