'use strict';
// Render-only navigation and lighting regressions, registered on the existing browser runner.
(() => {
  const { test, expect, sim } = __arena.tests;
  const start = id => { Game.startLevel(id); Game.loading = 0; sim.begin(); };
  test('Guiding light: coloured attacks light the world with fixed bounded lights on every preset', () => {
    const saved = settings.graphics;
    try {
      sim.begin();
      for (const q of ['bare', 'normal']) {
        visuals.setQuality(q); Game.startFight('rootbound'); Game.loading = 0;
        const e = Game.enemies[0], a = e.baseDef.attacks.find(a => a.spectral);
        e.attack = a; e.hitIndex = 0; e.setState(ES.WINDUP); e.stateTime = a.hits[0].startup / 2;
        e.x = Game.player.x + 3; e.z = Game.player.z; e.rig.root.visible = true;
        for (let i = 0; i < 12; i++) Game.render(1, CONFIG.step);
        const info = effectLighting.info(), lights = effectLighting.lights;
        expect.ok(info.lights.filter(l => l.visible).length === VIS.effectLight.counts[q], `${q}: fixed light count`);
        expect.ok(info.lights.some(l => l.visible && l.intensity > 0), `${q}: spectral weapon casts light`);
        expect.ok(lights.every(l => !l.castShadow), `${q}: no cube shadow maps`);
        expect.ok(lights.some(l => l.intensity > 0 && l.color.r > l.color.b), `${q}: golden light colour`);
        Game.startFight('rootbound'); expect.ok(effectLighting.info().activeEffects === 0, `${q}: clear on same-arena retry`);
        Game.startLevel('test-crowd'); expect.ok(effectLighting.info().activeEffects === 0, `${q}: clear on level change`);
      }
    } finally { settings.graphics = saved; applySettings(); }
  });
  test('Guiding light: with the weapon cast off, a blow lights only as it lands, from the fist (pass 146)', () => {
    const saved = settings.graphics;
    try {
      sim.begin(); visuals.setQuality('normal'); Game.startFight('oswin'); Game.loading = 0;
      const e = Game.enemies[0], p = Game.player;
      e.enterPhase(e.phaseIds.indexOf('uncrowned')); e.rig.concealed = true;
      const a = e.attackById('swornFist'), fist = new THREE.Vector3();
      expect.ok(ultraBoss.look(e) && VIS.effectLight.elements.includes(ultraBoss.look(e).name), 'uncrowned, he burns: an element that lights');
      e.x = p.x + 4; e.z = p.z; e.rig.root.visible = true;
      e.attack = a; e.hitIndex = 0; e.setState(ES.WINDUP); e.stateTime = a.hits[0].startup * 0.8;
      for (let i = 0; i < 12; i++) Game.render(1, CONFIG.step);
      expect.ok(effectLighting.info().activeEffects === 0, 'the wind-up: the fist\'s halo tells it, no light bathes him');
      e.attack = e.attackById('emptyReign'); e.hitIndex = 0; e.attack = { ...e.attack, hits: [{ ...e.attack.hits[0], tell: undefined }] };
      e.setState(ES.ACTIVE); e.stateTime = 0;
      for (let i = 0; i < 30; i++) Game.render(1, CONFIG.step);
      expect.ok(effectLighting.info().activeEffects === 0, 'with no tell and the axe cast down, nothing lights');
      e.attack = a; e.setState(ES.ACTIVE); e.stateTime = 0;
      for (let i = 0; i < 12; i++) Game.render(1, CONFIG.step);
      e.rig.tellGlows.fistR.getWorldPosition(fist);
      const lit = effectLighting.lights.filter(l => l.visible && l.intensity > 0.5);
      expect.ok(lit.some(l => Math.hypot(l.position.x - fist.x, l.position.z - fist.z) < 0.5), 'the blow lights from the fist');
    } finally { settings.graphics = saved; applySettings(); }
  });
  test('Guiding light: a body with no weapon lights and gathers nothing over its wind-up, and lands its blow from the bough (pass 152)', () => {
    const saved = settings.graphics;
    try {
      sim.begin(); visuals.setQuality('normal'); Game.startFight('kindlingTree'); Game.loading = 0;
      const e = Game.enemies[0], p = Game.player, a = e.attackById('kindlingMark'), claw = new THREE.Vector3();
      e.x = p.x + 5; e.z = p.z; e.rig.root.visible = true;
      e.attack = a; e.hitIndex = 0; e.setState(ES.WINDUP); e.stateTime = a.hits[0].startup * 0.8;
      expect.ok(ultraBoss.look(e) && VIS.effectLight.elements.includes(ultraBoss.look(e).name), 'the Kindling Mark burns: an element that lights');
      for (let i = 0; i < 12; i++) Game.render(1, CONFIG.step);
      expect.ok(effectLighting.info().activeEffects === 0, 'the wind-up: its claw\'s halo tells it, no light bathes its trunk');
      expect.ok(ultraBoss.info().glows === 0, 'no gather glow hangs where its unseen weapon is');
      e.setState(ES.ACTIVE); e.stateTime = 0;
      for (let i = 0; i < 12; i++) Game.render(1, CONFIG.step);
      e.rig.tellGlows.boughL.getWorldPosition(claw);
      const lit = effectLighting.lights.filter(l => l.visible && l.intensity > 0.5);
      expect.ok(lit.some(l => Math.hypot(l.position.x - claw.x, l.position.z - claw.z) < 0.5), 'the blow lights from the claw');
    } finally { settings.graphics = saved; applySettings(); }
  });
  test('Baked light: a level volume comes back from the cache, never a whole bake in play, and flicker never bakes in', () => {
    const saved = settings.graphics;
    try {
      visuals.setQuality('normal');
      start('corvel'); Game.render(1, CONFIG.step);
      const first = bakedLight.info();
      start('test-town'); Game.render(1, CONFIG.step);
      for (let i = 0; i < 3; i++) { start('corvel'); for (let k = 0; k < 5; k++) Game.render(1, CONFIG.step); }   // back from the cache, flames flickering
      const back = bakedLight.info();
      expect.ok(back.cells.join() === first.cells.join(), `the level's volume comes back from the cache (${back.cells} vs ${first.cells})`);
      for (let k = 0; k < 10; k++) Game.render(1, CONFIG.step);   // flames flicker: nothing bakes again
      const later = bakedLight.info();
      expect.ok(later.ms === back.ms && later.compact === back.compact, `no bake in play (${back.ms} -> ${later.ms} ms)`);
    } finally { settings.graphics = saved; applySettings(); }
  });

  test('Baked light: Normal lights a level from its baked volume, walls stop the light and cast the moon\'s shadow', () => {
    const saved = settings.graphics, v = new THREE.Vector3(), lum = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    try {
      visuals.setQuality('normal'); start('corvel'); Game.render(1, CONFIG.step);
      const I = bakedLight.info();
      expect.ok(I && I.active && I.lights === stage.lightSources.length, `every light source baked (${I && I.lights})`);
      expect.ok(I.cells[0] * I.cells[1] * I.cells[2] <= VIS.baked.maxVolume && I.ms < 2000, `bounded volume, baked in ${I.ms} ms`);
      expect.ok(!renderer.shadowMap.enabled && stage.lightPool.every(l => !l.visible || l.intensity === 0), 'no shadow map and no pooled light drawn');
      let baked = 0; stage.group.traverse(o => { if (o.isMesh && o.material && o.material.defines && 'BAKED_LIGHT' in o.material.defines) baked++; });
      expect.above(baked, 0, 'the level\'s materials read the volume');
      // Near a light it is lit; a point straight behind a wall from a light gets none of it (another light may reach it).
      const T = terrainFor(Game.level), boxes = T.solids.filter(b => !b.low && b.kind !== 'prop');
      const inBox = (x, y, z) => boxes.some(b => x > b.x0 - 0.4 && x < b.x1 + 0.4 && y > b.y0 - 0.4 && y < b.y1 + 0.4 && z > b.z0 - 0.4 && z < b.z1 + 0.4);
      let lit = 0, dark = 0, behind = 0;
      for (const l of stage.lightSources) {
        l.getWorldPosition(v);
        const a = bakedLight.at(v.x, v.y, v.z); if (a && !a.solid && a.light > 0) lit++;
        for (const b of boxes) {
          if (!(b.y0 < v.y - 0.5 && b.y1 > v.y + 1)) continue;
          for (const [ax, other] of [['x', 'z'], ['z', 'x']]) {
            if (!(v[other] > b[other + '0'] + 0.6 && v[other] < b[other + '1'] - 0.6)) continue;
            const before = b[ax + '0'] - v[ax], after = v[ax] - b[ax + '1'];
            const P = { y: v.y, [other]: v[other], [ax]: before > 0.3 && before < 3 ? b[ax + '1'] + 1.5 : after > 0.3 && after < 3 ? b[ax + '0'] - 1.5 : NaN };
            if (Number.isNaN(P[ax]) || inBox(P.x, P.y, P.z)) continue;
            const s = bakedLight.at(P.x, P.y, P.z); if (!s || s.solid) continue;
            behind++; if (s.light < 0.05 * lum(l.color) * l.intensity / Math.hypot(P.x - v.x, P.z - v.z)) dark++;
          }
        }
      }
      expect.ok(lit === stage.lightSources.length, `lit at every light (${lit}/${stage.lightSources.length})`);
      expect.ok(dark >= 3 && dark * 2 >= behind, `dark behind walls (${dark} of ${behind})`);
      // The moon: the open middle of the arena sees it; the foot of the wall on the moon's side is in its shadow.
      Game.startFight('ostrey'); Game.loading = 0; sim.begin(); Game.render(1, CONFIG.step);
      const x = Math.sign(moonLight.position.x) * (ARENA.halfX - 0.5);   // inside the wall that faces the moon
      expect.ok(bakedLight.at(0, 0.5, 0).moon > 0.95 && bakedLight.at(-x, 0.5, 0).moon > 0.95, 'moonlit in the open and by the far wall');
      // Ostrey's moon is high (~72° up), so the 1.3 m wall shadows only ~0.26 m of floor at its foot: narrower than the
      // 1 m bake cell. The cell beside the wall therefore reads partly shadowed, not fully dark; it must still be darker than open.
      expect.ok(bakedLight.at(x, 0.5, 0).moon < 0.6, `darker at the foot of the moon-side wall (${bakedLight.at(x, 0.5, 0).moon})`);
      visuals.setQuality('bare');
      expect.ok(bakedLight.info() === null && !bakedLight.active(), 'Bare drops the volume');
    } finally { settings.graphics = saved; applySettings(); }
  });
})();
