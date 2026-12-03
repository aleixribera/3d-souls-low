'use strict';
// The menus' scene (pass 165; PLAN S2b). While a menu with a scene is open (the title and its More, Boss Rush's lobby,
// the Story menu) and nothing is being played, a live scene stands behind it: Boss Rush and the title show the party on
// your ship's deck (MENU_SCENES.deck), the Story menu you on the dock by your ship (MENU_SCENES.harbour). Every piece
// is drawn by id (js/data/menu-scenes.js): each prop by its look in PROP_LOOKS, each body as the player's own model
// (PLAYER_DEF.look.model), so a new model for any of them shows here with no work on the menus. One body per player in
// the lobby (up to the scene's slots); the camera drifts slowly (still with reduced motion). On a landscape screen the
// figures stand right of centre (`shift`), clear of the menu low on the left; upright, they stand in the middle.
// Drawing only: no world, no simulation, nothing sent. A scene is a stage (layout 'menu', js/scene.js loadStage), so a
// fight or level that starts replaces it as any level does. boot.js calls `frame(dt)` on every idle frame (menus).
const lobbyScene = (() => {
  let bodies = [], on = null, clock = 0, since = 0, cleared = true, model = null, bloomAt = null;
  const look = new THREE.Vector3();
  const TITLE = new Set(['main', 'more']), STORY = new Set(['storyRun', 'storyRunConfirm', 'storyPick']);
  const SCENE_OF = { rush: 'deck', story: 'harbour' };
  // A scene's stage, built from its pieces by id. Kept per scene: loadStage builds it again only when another stage
  // came between (a fight), and `rebuild()` drops it so a changed look shows at once.
  let defs = {}, gen = 0;
  const stageDef = name => defs[name] || (defs[name] = { id: `menu:${name}:${gen}`, layout: 'menu', name, atmosphere: MENU_SCENES[name].atmosphere, bonfires: [], scene: MENU_SCENES[name] });
  BUILDERS.menu = def => {
    const G = new THREE.Group();
    for (const P of def.scene.pieces) {
      const g = propModel(P.prop, P);
      g.position.set(P.x || 0, P.y || 0, P.z || 0); g.rotation.y = P.yaw || 0; if (P.scale) g.scale.setScalar(P.scale);
      G.add(g);
    }
    return { group: G, gates: [] };
  };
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
  function fit(n, S) {   // one body per party slot, the first (you) at the front, each facing the camera
    const p = S.party, fx = Math.sin(p.facing), fz = Math.cos(p.facing);   // away from the camera
    if (model !== PLAYER_DEF.look.model) { while (bodies.length) bodies.pop().rig.dispose(); model = PLAYER_DEF.look.model; }   // a new player model: new bodies
    while (bodies.length > n) bodies.pop().rig.dispose();
    while (bodies.length < n) {
      const k = bodies.length, [side, back] = p.slots[k];
      const x = p.at[0] - fz * side + fx * back, z = p.at[1] + fx * side + fz * back;
      const b = new Player(PLAYER_DEF, x, z, p.facing + Math.PI + (k ? (k & 1 ? 1 : -1) * p.turn : 0));
      b.lobbySeed = k * 1.7; bodies.push(b);
    }
  }
  function start(kind) {
    on = kind; clock = 0; since = Infinity; cleared = false;
    for (const b of bodies) b.rig.dispose();
    bodies = [];
    document.getElementById('publicLobby').dataset.scene = String(kind === 'rush');   // the lobby's veil opens onto it
    document.getElementById('menu').classList.add('scene');   // the menu's own veil, likewise
    loadStage(stageDef(SCENE_OF[kind]));
    // By day only flames and sparks bloom (the style boards' daylight, tools/style-boards.cjs): at the game's threshold
    // every sunlit plank and sail did, and the noon scene washed out. Put back when the scene goes.
    const B = visuals.passes && visuals.passes.bloom;
    if (B && bloomAt === null) { bloomAt = B.threshold; B.threshold = CONFIG.VISUALS.lobbyScene.bloomThreshold; }
    if (typeof lockMarker !== 'undefined') lockMarker.visible = false;
    visuals.clearMarks();   // the last fight's blood, rubble and effects stay with that fight
  }
  function release() {   // the scene's marks on the page and the bloom, and its bodies
    on = null;
    document.getElementById('publicLobby').dataset.scene = 'false';
    document.getElementById('menu').classList.remove('scene');
    if (bloomAt !== null) { visuals.passes.bloom.threshold = bloomAt; bloomAt = null; }
    for (const b of bodies) b.rig.dispose();
    bodies = [];
  }
  function stop() {
    release();
    if (!cleared) { renderer.setRenderTarget(null); renderer.clear(); cleared = true; }   // a menu over a bare canvas, not a frozen frame
  }
  // A fight or level starts straight from a menu (play begins before the next idle frame could see it): its stage
  // takes the scene's place, so the fight draws at the game's bloom and its pause and end screens in the plain theme.
  visuals.hooks.stage.push(def => { if (on && def.layout !== 'menu') { release(); cleared = true; } });
  function frame(dt) {
    const kind = wanted();
    if (kind !== on) { if (on) stop(); if (!kind) return; start(kind); }
    if (!kind) return;
    const L = CONFIG.VISUALS.lobbyScene, S = MENU_SCENES[SCENE_OF[kind]], p = S.party, C = S.camera;
    clock += dt; since += dt;
    if (since < 1 / L.fps) return;   // the menus idle for minutes: a slow drift needs few frames
    const step = Math.min(since, 0.25); since = 0;
    fit(kind === 'rush' && multiplayer.panelOpen ? Math.max(1, Math.min(p.slots.length, multiplayer.partySize)) : 1, S);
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
  // Drop the scenes' stages and bodies, so the next frame builds them again from their ids (a model or look changed).
  function rebuild() {
    defs = {}; gen++;
    if (on) { const kind = on; stop(); start(kind); }
  }
  return { frame, wanted, rebuild, get active() { return !!on; }, get kind() { return on; }, get bodies() { return bodies.length; },
           get model() { return bodies.length ? model : null; }, get scene() { return on && SCENE_OF[on]; } };
})();
