// Moved from js/lobby-scene.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { PLAYER_DEF } from './data/player.js';
import { MENU_SCENES } from './data/menu-scenes.js';
import { BUILDERS, MAT, applyAtmosphere, camera, disposeStageObject, flames, loadStage, renderer, scene, stage } from './scene.js';
import { Player } from './player.ts';
import { reducedMotion, visuals } from './visuals.js';
import { propModel } from './props-world.js';
import { Game } from './game.js';
import { multiplayer } from './multiplayer.js';
import { late } from './late.js';
// The menus' scene (pass 165; PLAN S2b). While a menu with a scene is open (the title and its More, Boss Rush's lobby,
// the Story menu) and nothing is being played, a live scene stands behind it: Boss Rush and the title show the party on
// your ship's deck (MENU_SCENES.deck), the Story menu you on the dock by your ship (MENU_SCENES.harbour). Every piece
// is drawn by id (js/data/menu-scenes.js): each prop by its look in PROP_LOOKS, each body as the player's own model
// (PLAYER_DEF.look.model), so a new model for any of them shows here with no work on the menus. One body per player in
// the lobby (up to the scene's slots); the camera drifts slowly (still with reduced motion). On a landscape screen the
// figures stand right of centre (`shift`), clear of the menu low on the left; upright, they stand in the middle.
// Drawing only: no world, no simulation, nothing sent. The scenes are one stage (layout 'menu', js/scene.js loadStage),
// so a fight or level that starts replaces it as any level does. boot.js calls `frame(dt)` on every idle frame (menus).
//
// Built once, a little each frame (pass 267; Aleix: "the render loading slows down the entire main menu for everything
// while loading, going back"): every scene is one group of the same stage, built a few pieces a frame, merged a group a
// frame, its shaders compiled off the main thread (KHR_parallel_shader_compile), then faded in. Until then the menu draws and
// answers over a bare canvas. A switch (title to Story, Back, the lobby) only shows another group: nothing is built
// again until a fight takes the stage or a look changes (`rebuild`). tools/menu-perf.cjs measures it.
const lobbyScene = (() => {
  let bodies = [], bodiesAt = null, on = null, clock = 0, since = 0, cleared = true, model = null, bloomAt = null;
  const look = new THREE.Vector3();
  const TITLE = new Set(['main', 'more']), STORY = new Set(['storyRun', 'storyRunConfirm']);
  const SCENE_OF = { rush: 'deck', story: 'harbour' };
  const BUDGET_MS = 4;   // the pieces built in a frame stop once this is spent (one at least)
  const FADE_S = 0.4;
  // The stage being built (`job`) or built: { def, root, groups: { name: Group }, queue: [[name, piece]], merge: [name],
  // step: 'pieces' | 'merge' | 'stage' | 'compile' | 'ready' }. `gen` names a new stage after `rebuild()`.
  let job = null, gen = 0;
  BUILDERS.menu = def => {
    if (!def.groups) build(def, Infinity);   // loaded straight (not through `frame`): every piece now
    return { group: def.root, gates: [], mergeRoots: def.merged ? [] : Object.values(def.groups) };
  };
  function newJob(first) {
    const def = { id: `menu:${gen}`, layout: 'menu', name: 'menu', atmosphere: MENU_SCENES[first].atmosphere, bonfires: [], scene: MENU_SCENES, root: null, groups: null, merged: false };
    return { def, queue: null, merge: Object.keys(MENU_SCENES), step: 'pieces' };
  }
  // Build pieces until `budget` ms are spent; true when every piece is built. The wanted scene's pieces come first.
  function build(def, budget, first) {
    if (!def.groups) {
      def.root = new THREE.Group(); def.groups = {};
      const names = Object.keys(MENU_SCENES).sort((a, b) => (b === first) - (a === first));
      def.queue = [];
      for (const name of names) {
        const g = def.groups[name] = new THREE.Group(); g.name = `menu:${name}`; def.root.add(g);
        for (const P of MENU_SCENES[name].pieces) def.queue.push([name, P]);
      }
    }
    const t0 = performance.now();
    while (def.queue.length) {
      const [name, P] = def.queue.shift(), g = propModel(P.prop, P);
      g.position.set(P.x || 0, P.y || 0, P.z || 0); g.rotation.y = P.yaw || 0; if (P.scale) g.scale.setScalar(P.scale);
      def.groups[name].add(g);
      if (performance.now() - t0 > budget) break;
    }
    return !def.queue.length;
  }
  // One step of the job a frame: pieces, one scene's merge, the stage, then its shaders (compiled off the main thread).
  function advance(kind) {
    const J = job, def = J.def;
    if (J.step === 'pieces') { if (build(def, BUDGET_MS, SCENE_OF[kind])) J.step = 'merge'; return; }
    if (J.step === 'merge') {
      const name = J.merge.shift();
      if (name) { def.root.updateMatrixWorld(true); visuals.mergeStatic(def.groups[name], new Set()); }
      if (!J.merge.length) { def.merged = true; J.step = 'stage'; }
      return;
    }
    if (J.step === 'stage') {
      loadStage(def);
      J.step = 'compile'; J.since = performance.now();
      for (const g of Object.values(def.groups)) g.visible = true;   // every scene's shaders, not only the one shown
      fit(kind);
      try {
        for (const h of visuals.hooks.beforeDraw) h(visuals.quality());   // what a draw would set first (baked light's define, reflections), so the programs match
        for (const g of Object.values(def.groups)) g.traverse(o => { if (o.material) for (const m of [].concat(o.material)) for (const k in m) if (m[k] && m[k].isTexture) renderer.initTexture(m[k]); });
        // Into where the scene is drawn: the composer's linear target (its programs differ from the canvas's) or, with no
        // post-processing, the canvas.
        const was = renderer.getRenderTarget(), C = visuals.composer;
        renderer.setRenderTarget(visuals.quality().post && C ? C.renderTarget1 : null);
        // Not renderer.compileAsync: its poll throws once a material it waits on is disposed (a fight started meanwhile).
        // With KHR_parallel_shader_compile, compile only starts the programs; `frame` waits until they are linked.
        try { renderer.compile(scene, camera); } finally { renderer.setRenderTarget(was); }
      } catch (e) { J.step = 'ready'; if (on) show(on, true); }
    }
  }
  // Every program the renderer holds is linked (without the parallel-compile extension, isReady is always true).
  function linked() {
    try { return renderer.info.programs.every(p => !p.isReady || p.isReady()); } catch (e) { return true; }
  }
  // Show `kind`'s scene of the built stage: its group, its light, its party; `fade` the canvas in (the first time).
  function show(kind, fade) {
    const name = SCENE_OF[kind], def = job.def;
    for (const [n, g] of Object.entries(def.groups)) g.visible = n === name;
    applyAtmosphere({ atmosphere: MENU_SCENES[name].atmosphere });   // its sun and sky colour: the light, nothing compiled
    fit(kind);
    const c = renderer.domElement;
    if (fade && !reducedMotion()) {
      c.style.transition = `filter 0.6s, opacity ${FADE_S}s`; c.style.opacity = '0';
      requestAnimationFrame(() => requestAnimationFrame(() => { if (on) c.style.opacity = '1'; }));
    } else { c.style.transition = ''; c.style.opacity = ''; }
  }
  // Which scene the screen wants: 'rush' (the lobby, the title), 'story' (the Story menu) or null.
  function wanted() {
    const L = CONFIG.VISUALS.lobbyScene;
    if (typeof multiplayer === 'undefined' || Game.player || Game.mode !== 'menu' || Game.loading > 0 || Game.manualClock
      || innerWidth < L.minWidth || document.hidden) return null;
    const turn = document.getElementById('turnPhone');
    if (turn && !turn.hidden) return null;   // a phone held upright is asked to turn (js/app-shell.js): nothing to draw behind it
    if (multiplayer.panelOpen) return 'rush';
    if (document.getElementById('menu').classList.contains('hidden')) return null;
    return TITLE.has(Game.screen) ? 'rush' : STORY.has(Game.screen) ? 'story' : null;
  }
  // One body per party slot, the first (you) at the front, each facing the camera. Kept from scene to scene: a switch
  // only moves them to the new scene's slots.
  function fit(kind) {
    const S = MENU_SCENES[SCENE_OF[kind]], p = S.party, fx = Math.sin(p.facing), fz = Math.cos(p.facing);   // away from the camera
    const n = kind === 'rush' && multiplayer.panelOpen ? Math.max(1, Math.min(p.slots.length, multiplayer.partySize)) : 1;
    if (model !== PLAYER_DEF.look.model) { disposeBodies(); model = PLAYER_DEF.look.model; }   // a new player model: new bodies
    while (bodies.length > n) bodies.pop().rig.dispose();
    if (bodiesAt !== S) for (const b of bodies) seen(b, false);
    for (let k = 0; k < n; k++) {
      const [side, back] = p.slots[k];
      const x = p.at[0] - fz * side + fx * back, z = p.at[1] + fx * side + fz * back, yaw = p.facing + Math.PI + (k ? (k & 1 ? 1 : -1) * p.turn : 0);
      if (!bodies[k]) { const b = new Player(PLAYER_DEF, x, z, yaw); b.lobbySeed = k * 1.7; bodies.push(b); }
      else if (bodiesAt !== S) { const b = bodies[k]; b.x = x; b.z = z; b.yaw = yaw; seen(b, true); }
    }
    bodiesAt = S;
  }
  function seen(b, v) { b.rig.root.visible = v; b.rig.shadow.visible = v; }   // `place` sets the shadow's again each frame
  function disposeBodies() { for (const b of bodies) b.rig.dispose(); bodies = []; bodiesAt = null; }
  function start(kind) {
    on = kind; clock = 0; since = Infinity; cleared = false;
    document.getElementById('publicLobby').dataset.scene = String(kind === 'rush');   // the lobby's veil opens onto it
    document.getElementById('menu').classList.add('scene');   // the menu's own veil, likewise
    if (job && job.step === 'ready' && (!stage || stage.id !== job.def.id)) job = null;   // the stage went (a level loaded)
    if (!job) job = newJob(SCENE_OF[kind]);
    if (job.step === 'ready') { loadStage(job.def); show(kind, false); }
    else { const c = renderer.domElement; c.style.transition = ''; c.style.opacity = '0'; }   // a bare canvas until it fades in
    // By day only flames and sparks bloom (the style boards' daylight, tools/style-boards.cjs): at the game's threshold
    // every sunlit plank and sail did, and the noon scene washed out. Put back when the scene goes.
    const B = visuals.passes && visuals.passes.bloom;
    if (B && bloomAt === null) { bloomAt = B.threshold; B.threshold = CONFIG.VISUALS.lobbyScene.bloomThreshold; }
    visuals.clearMarks();   // the last fight's blood, rubble and effects stay with that fight
  }
  function release() {   // the scene's marks on the page and the bloom
    on = null;
    document.getElementById('publicLobby').dataset.scene = 'false';
    document.getElementById('menu').classList.remove('scene');
    if (bloomAt !== null) { visuals.passes.bloom.threshold = bloomAt; bloomAt = null; }
    const c = renderer.domElement; c.style.transition = ''; c.style.opacity = '';
  }
  function stop() {
    release();
    for (const b of bodies) seen(b, false);
    bodiesAt = null;
    if (!cleared) { renderer.setRenderTarget(null); renderer.clear(); cleared = true; }   // a menu over a bare canvas, not a frozen frame
  }
  // A fight or level starts straight from a menu (play begins before the next idle frame could see it): its stage
  // takes the scene's place, so the fight draws at the game's bloom and its pause and end screens in the plain theme.
  // The stage it replaced is gone (js/scene.js disposes it): the scenes are built again, a little a frame, next time.
  visuals.hooks.stage.push(def => {
    if (def.layout === 'menu') return;
    if (on) { release(); cleared = true; }
    disposeBodies();
    if (job && job.step !== 'pieces' && job.step !== 'merge') job = null;   // its groups were the stage's; unattached ones wait
  });
  function frame(dt) {
    const kind = wanted();
    if (kind !== on) {
      if (on) stop();
      if (!kind) return;
      start(kind);
    } else if (!kind) return;
    if (job.step === 'compile' && (linked() || performance.now() - job.since > 3000)) { job.step = 'ready'; show(kind, true); }   // or a compile that never answers (a lost context): draw anyway
    if (job.step !== 'ready') { if (job.step !== 'compile') advance(kind); return; }   // nothing drawn until it is built
    const L = CONFIG.VISUALS.lobbyScene, S = MENU_SCENES[SCENE_OF[kind]], p = S.party, C = S.camera;
    clock += dt; since += dt;
    if (since < 1 / L.fps) return;   // the menus idle for minutes: a slow drift needs few frames
    const step = Math.min(since, 0.25); since = 0;
    fit(kind);
    const t = performance.now() / 1000;
    const a = p.facing + (reducedMotion() ? 0 : Math.sin(clock * Math.PI * 2 / C.drift.period) * C.drift.angle);
    // On a phone on its side the figures step further right, past the column and the party.
    const shift = innerWidth > innerHeight ? C.shift * Math.max(1, innerWidth / innerHeight / 1.5) : 0, sx = Math.cos(a) * shift, sz = -Math.sin(a) * shift;   // the camera steps left: the figures stand right
    look.set(p.at[0] + sx, p.floor + C.lookHeight, p.at[1] + sz);
    camera.position.set(p.at[0] - Math.sin(a) * C.distance + sx, p.floor + C.height, p.at[1] - Math.cos(a) * C.distance + sz);
    for (const b of bodies) {
      b.stateTime += step;
      b.rig.place(b.x, p.floor, b.z, b.yaw, 0);
      b.pose(b.stateTime, { t: t + b.lobbySeed, dt: step, yaw: b.yaw, px: camera.position.x, pz: camera.position.z });
    }
    if (camera.fov !== CONFIG.camera.fov) { camera.fov = CONFIG.camera.fov; camera.updateProjectionMatrix(); }
    camera.lookAt(look);
    for (let i = 0; i < flames.length; i++) {   // the fire's flicker, as Game.render draws it
      const f = flames[i], s = f.seed, k = Math.sin(t * 11 + s) * 0.45 + Math.sin(t * 23.7 + s * 1.3) * 0.25 + Math.sin(t * 5.3 + s * 0.7) * 0.35;
      if (f.light) f.light.intensity = f.base * (1 + k * 0.1);
      f.mesh.scale.set(1 + k * 0.08, 1 + k * 0.16, 1 + k * 0.08); f.mesh.rotation.y = t * 2;
    }
    visuals.render(Game, t, step);
  }
  // Finish building now, in this frame (tests and tools that cannot wait for the frames); shaders compile as they draw.
  function finish() {
    const kind = on || 'rush';
    if (!job) job = newJob(SCENE_OF[kind]);
    while (job.step !== 'compile' && job.step !== 'ready') advance(kind);
    if (job.step === 'compile') { job.step = 'ready'; show(kind, false); }
  }
  // Drop the scenes' stage and bodies, so they are built again from their ids (a model or look changed).
  function rebuild() {
    const kind = on;
    if (on) stop();
    disposeBodies();
    if (job && job.def.groups && !(stage && stage.id === job.def.id)) {   // never attached: dispose it here
      const keep = new Set(Object.values(MAT));
      job.def.root.traverse(o => disposeStageObject(o, keep));
    }
    job = null; gen++;
    if (kind) { start(kind); finish(); }
  }
  return { frame, wanted, rebuild, finish, get active() { return !!on; }, get kind() { return on; }, get bodies() { return bodies.length; },
           get ready() { return !!(on && job && job.step === 'ready'); },
           get model() { return bodies.length ? model : null; }, get scene() { return on && SCENE_OF[on]; },
           group: name => job && job.def.groups ? job.def.groups[name] : null };
})();

late.register({ get lobbyScene() { return lobbyScene; } });
export { lobbyScene };
