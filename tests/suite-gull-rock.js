'use strict';
// ============================================================================
// Gull Rock: level 0, the tutorial island (PLAN S4c, js/levels/gull-rock.js), and Boss Rush with no tutorial forced
// ============================================================================
// Loaded after tests/suite-corvel.js (only with #dev): `await __arena.tests.run('Gull Rock')`. Each test keeps the
// player's own Story save and seen cutscenes and puts them back after. Fights are settled by script.
(function () {
  const A = window.__arena, { Game, CONFIG } = A, { sim, expect, test } = A.tests;
  const R = CONFIG.storyRun, keys = [R.saveKey, R.seenKey];
  function aside(fn) {
    const kept = keys.map(k => { try { return localStorage.getItem(k); } catch (e) { return null; } });
    try { for (const k of keys) localStorage.removeItem(k); storyCutscene.forget(); storyRun.load(); sim.begin(); fn(); }
    finally {
      storyRun.end(); storyCutscene.stop();
      keys.forEach((k, i) => { try { if (kept[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, kept[i]); } catch (e) { /* none */ } });
      storyCutscene.forget(); storyRun.load(); $('fade').classList.remove('show');
    }
  }
  const L = () => A.ALL_LEVELS.find(l => l.id === 'gull-rock');
  const zone = id => Game.zones.find(z => z.id === id);
  function start() {
    storyRun.newGame();
    expect.ok(storyRun.active() && Game.level.id === 'gull-rock', 'a new Story game starts on Gull Rock, level 0');
    sim.until(() => !storyCutscene.active, 10);
    Game.worldWaiting = false;
  }
  // the middle of an area: a polygon's corners averaged (the island's places are uneven outlines, pass 247), or a rect's
  const middle = a => isPoly(a) ? a.reduce((m, p) => [m[0] + p[0] / a.length, m[1] + p[1] / a.length], [0, 0]) : [(a[0] + a[1]) / 2, (a[2] + a[3]) / 2];
  function win(id) {
    const z = zone(id), [cx, cz] = middle(z.trigger), y = z.actors.length ? z.actors[0].home.y : undefined;
    sim.place(cx, cz, y);
    sim.until(() => !storyCutscene.active, 6);
    for (const a of z.actors) { a.hp = 0; a.die(); }
    expect.ok(sim.until(() => z.gate.open, 3) >= 0, `zone ${id}: its gate opens once its fighters are down`);
  }

  test('Gull Rock: a new Story game opens on home, Corvel burning; four fights out in the open teach what Corvel needs', () => aside(() => {
    storyRun.newGame();
    expect.ok(storyCutscene.active && storyCutscene.id === 'gr-opening', 'the opening plays: Corvel burning, the Torchboys landed');
    const ids = Game.enemies.map(e => e.def.id), n = id => ids.filter(i => i === id).length;
    expect.ok(n('torchboy') === 7 && n('hob') === 1 && n('roofRat') === 1, `the rock's foes: ${ids.join(', ')}`);
    const cps = L().gated.filter(g => g.checkpoint).map(g => g.id).join(', ');
    expect.ok(Game.zones.length === 4 && cps === 'gr-village, gr-headland', `four fights, two checkpoints: mid-way and before Hob (${cps})`);
    expect.ok(L().rooms.filter(r => !r.unseen).every(r => r.open), 'every fight under the sky');
    const taught = L().lessons.map(l => l.lesson);
    // Pass 279 (Aleix's note 17): only what Corvel asks of a player; jump, the jump attack and blue went.
    expect.ok(taught.join() === 'move,light,roll,lock,block,flask,switch,parry,dodge,heavy,counter,finisher', `the island teaches Corvel's moves (${taught})`);
    sim.until(() => !storyCutscene.active, 10);
    expect.ok(Game.player.x < 8, 'control back at your hut');
  }));

  test('Gull Rock: the skip, on screen and in pause, goes straight to Corvel', () => aside(() => {
    start();
    sim.step(2);
    expect.ok(!$('storySkip').hidden && $('storySkipText').textContent === 'Skip to Corvel', `the skip shows on screen (${$('storySkipText').textContent})`);
    const item = Game.screens().pause.items.find(i => i.name === 'Skip to Corvel');
    expect.ok(item, 'pause offers Skip to Corvel');
    item.go();
    expect.ok(sim.until(() => Game.level && Game.level.id === 'corvel', 6) >= 0 && storyRun.active(), 'and Corvel loads as a Story run');
    sim.step(1);
    expect.ok($('storySkip').hidden, 'no skip in Corvel');
    expect.ok(storyRun.data && storyRun.data.level === 'corvel', 'the save is in Corvel');
  }));

  test('Gull Rock: a save on a zone that is no longer a checkpoint loads from the last one that is (pass 266)', () => aside(() => {
    const save = cp => ({ v: R.saveVersion, level: 'gull-rock', checkpoint: cp, cleared: [], zones: ['gr-beach', 'gr-village', 'gr-headland', 'gr-spar'].slice(0, cp === 'gr-beach' ? 1 : 4),
      played: [], time: 10, damage: 5, done: false, resultSeen: false, best: { corvel: { rank: 'B', time: 300, damage: 90 } }, savedAt: 1 });
    for (const [cp, want] of [['gr-beach', null], ['gr-spar', 'gr-headland']]) {
      localStorage.setItem(R.saveKey, JSON.stringify(save(cp))); storyRun.load();
      expect.ok(storyRun.status === 'ok' && storyRun.data.checkpoint === want && storyRun.data.best.corvel, `a save at ${cp} loads, from ${want || 'the start'} (${storyRun.status})`);
    }
  }));

  test('Gull Rock: old Hob down, the jetty opens with no result; the helm charts Corvel and the boat sails there', () => aside(() => {
    start();
    for (const id of ['gr-beach', 'gr-village', 'gr-headland']) win(id);
    sim.place(...middle(L().story.cutscenes.find(c => c.id === 'gr-hob').trigger), 2); sim.step(2);
    expect.ok(storyCutscene.active && storyCutscene.id === 'gr-hob', 'old Hob steps up by the slip');
    sim.until(() => !storyCutscene.active, 5);
    win('gr-spar');
    // (pass 283, Aleix's note 13) Hob down: your boat's scene, then the camera glides back behind you, facing her lit helm
    expect.ok(sim.until(() => storyCutscene.active, R.resultDelay + 1) >= 0 && storyCutscene.id === 'gr-boat', 'Hob down: the scene of your boat plays');
    const boat = L().story.cutscenes.find(c => c.id === 'gr-boat'), glideAt = sim.until(() => storyCutscene.gliding, 5);
    const camFrom = Game.cam.pos.clone();
    sim.step(1);
    const firstStep = Game.cam.pos.distanceTo(camFrom);
    expect.ok(glideAt >= 0 && firstStep < 0.5, `its camera glides back, no cut (first step ${firstStep.toFixed(2)} m)`);
    sim.until(() => !storyCutscene.active, 5); sim.step(2);
    const P = Game.player, g = boat.then.goal, off = Math.abs(((Math.atan2(g[0] - P.x, g[2] - P.z) - P.yaw + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
    expect.ok(off < 0.05 && storyGoal.shown, `and you face her helm, its glow lit (${off.toFixed(3)} rad off)`);
    expect.ok(!storyResult.open && storyRun.run.resultSeen, 'no result screen: the way on is open');
    expect.ok($('storySkip').hidden, 'and the skip steps aside');
    const H = L().story.helm;
    sim.place(H.at[0], H.at[1]); sim.step(2);
    expect.ok(storyChart.open && storyChart.text.includes('Corvel'), `at the helm the chart shows Corvel (${storyChart.text.replace(/\s+/g, ' ')})`);
    storyChart.choose(0);
    document.querySelector('#storyChart .sail').click();
    expect.ok(storyCutscene.active && storyCutscene.id === 'gr-sail', 'Set sail plays the sail out');
    expect.ok(sim.until(() => Game.level.id === 'corvel', 12) >= 0, 'then Corvel loads');
  }));

  test('Boss Rush: a new player taps it and lands in the lobby, never in a tutorial', () => {
    const join = multiplayer.join, spar = sparring.start, before = sparring.before;
    let joined = 0, sparred = 0;
    multiplayer.join = () => { joined++; }; sparring.start = () => { sparred++; }; sparring.before = () => { sparred++; };
    try {
      Game.screens().main.items.find(i => i.name === 'Boss Rush').go();
      expect.ok(joined === 1 && sparred === 0, `Boss Rush opens its lobby (joined ${joined}, sparred ${sparred})`);
    } finally { multiplayer.join = join; sparring.start = spar; sparring.before = before; }
  });
})();
