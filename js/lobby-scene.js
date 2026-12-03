'use strict';
// The lobby's scene (pass 165, PLAN Later item 2: the cel style carried to the levels). While the lobby is open with no
// run on, the party stands in the duel arena among its Blender ruins against the sunset, one wanderer per player (up to
// CONFIG.VISUALS.lobbyScene.slots), drawn in the game's style between the lobby's columns; the camera drifts slowly
// (still with reduced motion). Drawing only: no world, no simulation, nothing sent. It reuses the arena's stage, so a
// Boss Rush started from here loads no second copy; a run that loads another level replaces it as any level does.
// boot.js calls `frame(dt)` on every frame the simulation is idle (menus); the scene draws only while `wanted()`.
// PLAN S2b (direction A, "verbs over the world"): the same scene stands behind the title and its More, and the Story
// menu has its own: the wanderer in Corvel's street (CONFIG.VISUALS.lobbyScene.story). On a landscape screen the
// figures stand right of centre (`shift`), clear of the menu low on the left; upright, they stand in the middle above it.
const lobbyScene = (() => {
  let bodies = [], on = null, clock = 0, since = 0, cleared = true;
  const look = new THREE.Vector3();
  const TITLE = new Set(['main', 'more']), STORY = new Set(['storyRun', 'storyRunConfirm']);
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
  const look_ = kind => kind === 'story' ? { ...CONFIG.VISUALS.lobbyScene, ...CONFIG.VISUALS.lobbyScene.story } : CONFIG.VISUALS.lobbyScene;
  function fit(n, L) {   // one body per party slot, the first (you) at the front, each facing the camera
    const fx = Math.sin(L.facing), fz = Math.cos(L.facing);   // away from the camera
    while (bodies.length > n) bodies.pop().rig.dispose();
    while (bodies.length < n) {
      const k = bodies.length, [side, back] = L.slots[k];
      const x = L.at[0] - fz * side + fx * back, z = L.at[1] + fx * side + fz * back;
      const b = new Player(PLAYER_DEF, x, z, L.facing + Math.PI + (k ? (k & 1 ? 1 : -1) * L.turn : 0));
      b.lobbySeed = k * 1.7; bodies.push(b);
    }
  }
  function start(kind) {
    on = kind; clock = 0; since = Infinity; cleared = false;
    document.getElementById('publicLobby').dataset.scene = String(kind === 'rush');   // the lobby's veil opens onto it
    document.getElementById('menu').classList.add('scene');   // the menu's own veil, likewise
    loadStage(kind === 'story' ? ALL_LEVELS.find(l => l.id === CONFIG.VISUALS.lobbyScene.story.level) : ARENA);   // Rush: the stage a fight builds, a no-op when it stands
    if (typeof lockMarker !== 'undefined') lockMarker.visible = false;
    visuals.clearMarks();   // the last fight's blood, rubble and effects stay with that fight
  }
  function stop() {
    on = null;
    document.getElementById('publicLobby').dataset.scene = 'false';
    document.getElementById('menu').classList.remove('scene');
    for (const b of bodies) b.rig.dispose();
    bodies = [];
    if (!cleared) { renderer.setRenderTarget(null); renderer.clear(); cleared = true; }   // a menu over a bare canvas, not a frozen frame
  }
  function frame(dt) {
    const kind = wanted();
    if (kind !== on) { if (on) stop(); if (!kind) return; start(kind); }
    if (!kind) return;
    const L = look_(kind);
    clock += dt; since += dt;
    if (since < 1 / L.fps) return;   // the menus idle for minutes: a slow drift needs few frames
    const step = Math.min(since, 0.25); since = 0;
    fit(kind === 'rush' && multiplayer.panelOpen ? Math.max(1, Math.min(L.slots.length, multiplayer.partySize)) : 1, L);
    const t = performance.now() / 1000;
    const a = L.facing + (reducedMotion() ? 0 : Math.sin(clock * Math.PI * 2 / L.drift.period) * L.drift.angle);
    const shift = innerWidth > innerHeight ? L.shift : 0, sx = Math.cos(a) * shift, sz = -Math.sin(a) * shift;   // the camera steps left: the figures stand right
    look.set(L.at[0] + sx, L.lookHeight, L.at[1] + sz);
    camera.position.set(L.at[0] - Math.sin(a) * L.distance + sx, L.height, L.at[1] - Math.cos(a) * L.distance + sz);
    for (const b of bodies) {
      b.stateTime += step;
      b.rig.place(b.x, L.floor || 0, b.z, b.yaw, 0);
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
  return { frame, wanted, get active() { return !!on; }, get kind() { return on; }, get bodies() { return bodies.length; } };
})();
