'use strict';
// ============================================================================
// Rendering audit regressions: stage disposal, the model cache, lightning, reduced motion, the shared effect clock
// ============================================================================
// Loaded after tests/suite.js (only with #dev); registered on the same runner: `await __arena.tests.run('Render audit')`.
(() => {
  const { test, expect, sim } = __arena.tests;
  const start = id => { Game.startLevel(id); Game.loading = 0; sim.begin(); };
  const restoreQuality = () => { applySettings.graphics = undefined; applySettings(); };
  const frames = n => { for (let i = 0; i < n; i++) Game.render(1, CONFIG.step); };
  const disposed = new WeakSet(), watch = m => { if (m && !m.userData.renderAuditWatched) { m.userData.renderAuditWatched = true; m.addEventListener('dispose', () => disposed.add(m)); } };

  // Aleix on his iPhone (2026-12-02): "the iphone screen is stretched". Safari's rotation sends its resize while
  // innerWidth/innerHeight still read the old shape; the drawing must follow the canvas's own box. tools/phone-aspect.cjs
  // plays the same on the iPhone 15 Pro's profile with frames.
  test('Render audit: the picture keeps the shape of the canvas box when the sizes read stale (an iPhone turned), never stretched', async () => {
    const c = canvas, frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const shape = () => { const box = c.clientWidth / c.clientHeight; return { cam: camera.aspect / box, buffer: c.width / c.height / box }; };
    const stale = { w: innerWidth, h: innerHeight };
    const own = ['innerWidth', 'innerHeight'].map(k => [k, Object.getOwnPropertyDescriptor(window, k)]);
    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => stale.w });
      Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => stale.h });
      c.style.width = '50%'; c.style.height = '90%';   // the box turns to a new shape
      window.dispatchEvent(new Event('resize'));       // its event, with the old sizes
      await frame();
      const s = shape();
      expect.ok(Math.abs(s.cam - 1) < 0.01 && Math.abs(s.buffer - 1) < 0.01, `camera x${s.cam.toFixed(3)}, buffer x${s.buffer.toFixed(3)} of the box's shape`);
    } finally {
      for (const [k, d] of own) { if (d) Object.defineProperty(window, k, d); else delete window[k]; }
      c.style.width = c.style.height = ''; window.dispatchEvent(new Event('resize')); await frame();
    }
    const s = shape();
    expect.ok(Math.abs(s.cam - 1) < 0.01, `back to the full window: camera x${s.cam.toFixed(3)}`);
  });

  test('Render audit: a lost WebGL context holds the game behind Graphics stopped, and its return draws again', async () => {
    const gl = renderer.getContext(), lose = gl.getExtension('WEBGL_lose_context');
    expect.ok(!!lose, 'WEBGL_lose_context is there to test with');
    // An event, or a readable failure after 10 s (a refused restore would otherwise hang the shard).
    const event = name => new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`no ${name} within 10 s`)), 10000);
      canvas.addEventListener(name, () => { clearTimeout(t); resolve(); }, { once: true });
    });
    try {
      start('long-hall'); Game.enterPlay(); frames(2);
      const lost = event('webglcontextlost'); lose.loseContext(); await lost;
      expect.ok(Game.graphicsLost && Game.screen === 'graphicsLost' && Game.mode === 'pause', `held behind Graphics stopped (${Game.screen}, ${Game.mode})`);
      expect.ok($('menuTitle').textContent === 'Graphics stopped', 'its title');
      Game.resume(); expect.ok(Game.screen === 'graphicsLost', 'Resume cannot leave while nothing can be drawn');
      start('long-hall'); Game.enterPlay();
      expect.ok(Game.screen === 'graphicsLost' && Game.mode === 'pause', `a level that finishes loading meanwhile holds there too (${Game.screen}, ${Game.mode})`);
      frames(2);   // drawing with no context neither throws nor changes the screen
      // Restoring at once, while the browser still tears the old context down, is refused and crashes the page (headless
      // Edge): a real restore comes from the browser when it is ready, so wait as it would.
      await new Promise(r => setTimeout(r, 500));
      const back = event('webglcontextrestored'); lose.restoreContext(); await back;
      expect.ok(!Game.graphicsLost && Game.screen === 'pause', `back to Pause once restored (${Game.screen})`);
      Game.resume(); frames(2);
      while (gl.getError() !== gl.NO_ERROR) { /* the loss's CONTEXT_LOST_WEBGL may still be queued */ }
      renderer.render(scene, camera);
      expect.ok(!gl.isContextLost() && renderer.info.render.calls > 0, `the world draws again (${renderer.info.render.calls} draws)`);
      const px = new Uint8Array(4); gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      expect.ok(gl.getError() === gl.NO_ERROR, 'no GL error after the restore');
    } finally { Game.graphicsLost = Game.graphicsInGame = false; Game.showMenu('main'); }
  });

  test('Render audit: a stage change frees its points, sprites and banner materials but keeps the shared banner cloth', () => {
    start('long-hall');
    const points = [], sprites = [], banners = [];
    stage.group.traverse(o => {
      if (o.isPoints) points.push(o.material); else if (o.isSprite) sprites.push(o.material);
      else if (o.isInstancedMesh && o.material.customProgramCacheKey && o.material.customProgramCacheKey() === 'banner') banners.push(o.material);
    });
    expect.ok(points.length > 0 && sprites.length > 0 && banners.length > 0, `long-hall has dust/embers (${points.length}), glows (${sprites.length}) and banners (${banners.length})`);
    for (const m of [...points, ...sprites, ...banners]) watch(m);
    const cloth = banners[0].map;
    let clothGone = false; cloth.addEventListener('dispose', () => { clothGone = true; });
    start('sunken-keep');
    visuals.draw();   // the old stage goes after the new one's first draw: its shader programs serve the new stage first
    expect.ok(points.every(m => disposed.has(m)), 'stage points materials freed');
    expect.ok(sprites.every(m => disposed.has(m)), 'stage sprite materials freed');
    expect.ok(banners.every(m => disposed.has(m)), 'banner materials freed');
    expect.ok(!clothGone, 'the shared banner texture is never disposed');
    start('long-hall');
    let again = null;
    stage.group.traverse(o => { if (o.isInstancedMesh && o.material.customProgramCacheKey && o.material.customProgramCacheKey() === 'banner') again = o.material.map; });
    expect.ok(again === cloth, 'every level reuses one banner texture');
  });

  test('Render audit: the per-frame matrix walk keeps skinned bodies on their bones and the camera view current', () => {
    start('final-castle');
    frames(2);
    const I = new THREE.Matrix4(), M = new THREE.Matrix4(), off = (a, b) => a.elements.reduce((s, v, i) => Math.max(s, Math.abs(v - b.elements[i])), 0);
    const visible = o => { for (let a = o; a; a = a.parent) if (!a.visible) return false; return true; };
    const skinned = [];
    scene.traverse(o => { if (o.isSkinnedMesh && o.bindMode === THREE.AttachedBindMode && visible(o)) skinned.push(o); });
    expect.ok(skinned.length > 0, `skinned bodies on screen (${skinned.length})`);
    const stale = skinned.filter(o => off(M.multiplyMatrices(o.bindMatrixInverse, o.matrixWorld), I) > 1e-3);
    expect.ok(stale.length === 0, `every skinned body's bind inverse follows its place (${stale.length} stale: ${stale.slice(0, 3).map(o => o.name || o.parent?.name).join(', ')})`);
    let mine = 0; Game.player.rig.root.traverse(o => { if (o.isSkinnedMesh && skinned.includes(o)) mine++; });
    expect.ok(mine > 0, 'the player is drawn with a skinned body');
    expect.ok(off(M.multiplyMatrices(camera.matrixWorldInverse, camera.matrixWorld), I) < 1e-3, 'the camera view matrix matches its place');
    // A hidden bone still poses its skin (the finale hides a boss's weapon bone; the blade is skinned to it, not under it).
    const e = Game.enemies.find(q => q.rig && q.rig.weapon && q.rig.weapon.isBone && q.rig.root.visible);
    expect.ok(!!e, 'an enemy with a weapon bone on screen');
    e.rig.weapon.visible = false;
    const x0 = e.x;
    try {
      e.x += 3; frames(1);
      expect.ok(Math.abs(e.rig.root.position.x - x0) > 2, 'the rig moved');
      const got = e.rig.weapon.matrixWorld.clone(); e.rig.weapon.updateWorldMatrix(true, false);
      expect.ok(off(got, e.rig.weapon.matrixWorld) < 1e-4, 'a hidden weapon bone follows its rig');
    } finally { e.rig.weapon.visible = true; e.x = x0; }
  });

  test('Render audit: models of another detail leave the cache once no body uses them; live bodies keep theirs', () => {
    const was = KIT.detail(), Q = CONFIG.VISUALS.quality;
    try {
      start('long-hall');
      const live = KIT.modelParts(PLAYER_DEF.look.model);   // the player's body was built at the current detail
      const other = JSON.stringify(was) === JSON.stringify(Q.ultra.modelDetail) ? Q.normal.modelDetail : Q.ultra.modelDetail;
      KIT.setDetail(other);
      const temp = KIT.modelParts('oswinFirstCrown');
      let freed = 0; for (const p of temp.parts) p.geo.addEventListener('dispose', () => freed++);
      expect.ok([...KIT.cache.values()].includes(temp), 'built and cached at the trial detail');
      KIT.setDetail(was);
      expect.ok(![...KIT.cache.values()].includes(temp) && freed === temp.parts.length, 'unused entry of the old detail dropped and freed');
      expect.ok([...KIT.cache.values()].includes(live), 'the live player body keeps its entry');
      // A rig built at a trial detail holds its entry until disposed (the Auto benchmark's pattern).
      KIT.setDetail(other, { prewarm: false, evict: false });
      const entry = KIT.modelParts('oldOstrey'), rig = new Rig({ model: 'oldOstrey', scale: 1, bulk: 1 });
      KIT.setDetail(was, { prewarm: false, evict: false });
      expect.ok(entry.users === 1 && [...KIT.cache.values()].includes(entry), 'the trial rig keeps its model while alive');
      rig.dispose();
      expect.ok(![...KIT.cache.values()].includes(entry), 'released with its last rig');
    } finally { KIT.setDetail(was); }
  });

  test('Render audit: lightning flashes at most twice a second, from pooled bolts kept out of the depth pass', () => {
    const saved = settings.cameraMotion;
    try {
      settings.cameraMotion = true; reducedMotion.force(false);
      visuals.setQuality('ultra'); start('saltgrave'); frames(2);
      const st = realms.state, objects = st.group.children.length;
      expect.ok(st.bolts.length === CONFIG.VISUALS.realms.lightning.pool, 'a fixed pool of bolts');
      expect.ok(st.bolts.every(b => ultraPost.excluded(b.m)), 'bolts are in the no-depth set');
      const onsets = [];
      realms.strike();
      let prev = 0;
      for (let i = 0; i < 60; i++) {   // one second at 60 frames
        frames(1);
        if (st.flashK > prev + 0.05) onsets.push(i * CONFIG.step);
        prev = st.flashK;
      }
      expect.ok(st.group.children.length === objects, 'a strike builds nothing');
      expect.ok(onsets.length >= 1 && onsets.length <= 2, `one or two pulses (${onsets.length})`);
      for (let i = 1; i < onsets.length; i++) expect.above(onsets[i] - onsets[i - 1], 1 / 3, 'pulses under 3 Hz');
      // Reduced motion: one pulse, capped.
      reducedMotion.force(true);
      for (let i = 0; i < 90; i++) frames(1);
      realms.strike();
      let peak = 0, rises = 0; prev = 0;
      for (let i = 0; i < 60; i++) { frames(1); peak = Math.max(peak, st.flashK); if (st.flashK > prev + 0.02) rises++; prev = st.flashK; }
      expect.ok(peak > 0 && peak <= CONFIG.VISUALS.reducedMotion.lightning + 1e-6, `capped flash (${peak.toFixed(3)})`);
      expect.ok(rises === 1, `a single pulse (${rises})`);
    } finally { reducedMotion.force(null); settings.cameraMotion = saved; restoreQuality(); }
  });

  test('Render audit: reduced motion softens screen flashes and stops refraction (option or OS setting)', () => {
    const saved = settings.cameraMotion, R = CONFIG.VISUALS.reducedMotion;
    try {
      visuals.setQuality('ultra'); start('long-hall'); frames(1);
      const flashNow = () => visuals.passes.grade.uniforms.uFlash.value;
      const measure = () => {
        visuals.setQuality('ultra'); frames(1);   // clears pulses and waves
        ultraPost.pulse({ flash: 1, color: 0xffffff, hurt: 1 }); ultraPost.wave(Game.player, 1, 1);
        const waves = ultraPost.info().waves; frames(1);
        return { flash: flashNow(), waves };
      };
      settings.cameraMotion = true; reducedMotion.force(false);
      const full = measure();
      expect.ok(full.flash > 0.5 && full.waves === 1, `normal: full flash (${full.flash.toFixed(2)}) and a wave`);
      settings.cameraMotion = false;
      const option = measure();
      expect.ok(option.flash > 0 && option.flash <= R.flash + 1e-6 && option.waves === 0, `Camera motion off: subtle flash (${option.flash.toFixed(2)}), no wave`);
      settings.cameraMotion = true; reducedMotion.force(true);
      const os = measure();
      expect.ok(os.flash > 0 && os.flash <= R.flash + 1e-6 && os.waves === 0, 'OS reduced motion: the same');
    } finally { reducedMotion.force(null); settings.cameraMotion = saved; restoreQuality(); }
  });

  test('Render audit: effect slots sweep departed actors and the effect clock honours hand-stepping and hit-pause', () => {
    const hit = Game.hitstop;
    try {
      start('long-hall');   // its own stage: a shard may run it first, with no level loaded
      expect.ok(effectSlots.real() === CONFIG.step, 'a hand-stepped frame is one fixed step');
      Game.hitstop = 0.1;
      expect.near(effectSlots.dt(), CONFIG.step * CONFIG.VISUALS.effectClock.hitstop, 1e-9, 'a hit-pause slows drawn effects');
      Game.hitstop = 0;
      const t0 = effectSlots.time(); Game.render(1, CONFIG.step);
      expect.near(effectSlots.time() - t0, CONFIG.step, 1e-9, 'effect time advances once per frame');
      const released = [], slots = effectSlots.slots((s, a) => released.push(a)), a = {}, b = {};
      expect.ok(slots.acquire(a, () => 1) === 1 && slots.acquire(a, () => 2) === 1, 'one slot per actor');
      slots.acquire(b, () => 3);
      slots.sweep([b]);
      expect.ok(released.length === 1 && released[0] === a && slots.size === 1, 'departed actors released');
      // A boss effect owner leaving the game frees its drawing (a flame jet: the opt-in `breath`, on no boss since v7.54.0).
      visuals.setQuality('bare'); Game.startFight('hale'); Game.loading = 0; sim.begin();
      const e = Game.enemies[0]; e.baseDef = { ...e.baseDef, attacks: [...e.baseDef.attacks, { ...e.baseDef.attacks[0], breath: { len: 6, width: 1.5 } }] };
      flame.prepare(Game.enemies);
      const jet = e.rig.flameJet; watch(jet.layers[0].material);
      Game.enemies.length = 0; Game.render(1, CONFIG.step);
      expect.ok(disposed.has(jet.layers[0].material) && !jet.g.parent && e.rig.flameJet === null, 'jet removed with its owner');
      e.rig.dispose();   // dropped from the list only: its figure would stay in the scene for every later test
    } finally { Game.hitstop = hit; restoreQuality(); }
  });

  test('Render audit: blood decals are one instanced draw, and bolts in flight come from one reused list', () => {
    start('long-hall');
    const D = visuals.decals;
    D.clear();
    for (let i = 0; i < 3; i++) visuals.blood({ x: Game.player.x + i, y: Game.player.y + 1, z: Game.player.z }, 1, false);
    expect.ok(D.mesh.isInstancedMesh && D.count() === 3 && D.mesh.visible, `three splats in one mesh (${D.count()})`);
    D.update(CONFIG.VISUALS.blood.life + 1);
    expect.ok(D.count() === 0 && !D.mesh.visible, 'expired splats leave nothing drawn');
    expect.ok(projectiles.flying() === projectiles.flying(), 'one reused list of flying bolts');
  });
})();
