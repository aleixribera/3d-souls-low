'use strict';
// ============================================================================
// Gull Rock: level 0, the tutorial yard (PLAN S4c, js/levels/gull-rock.js; its course js/course.js since pass 313), and
// Boss Rush with no tutorial forced
// ============================================================================
// Loaded after tests/suite-corvel.js (only with #dev): `await __arena.tests.run('Gull Rock')`. Each test keeps the
// player's own Story save and seen cutscenes and puts them back after.
// Every step of the course has its own test (the shards split them): left undone it stays, and it is done only by doing
// its move, through the player's own keys. `__arena.tests.course` is the driver that does each move as a player would
// (tools/gull-rock-play.cjs plays the whole course with it). It reads every timing from the game's data.
(function () {
  const A = window.__arena, { Game, CONFIG } = A, { sim, expect, test } = A.tests;
  const R = CONFIG.storyRun, keys = [R.saveKey, R.seenKey];
  function aside(fn) {
    const kept = keys.map(k => { try { return localStorage.getItem(k); } catch (e) { return null; } });
    try { for (const k of keys) localStorage.removeItem(k); storyCutscene.forget(); storyRun.load(); sim.begin(); fn(); }
    finally {
      sim.move(null); for (const a of ['block', 'heavy']) sim.release(a);
      storyRun.end(); storyCutscene.stop();
      keys.forEach((k, i) => { try { if (kept[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, kept[i]); } catch (e) { /* none */ } });
      storyCutscene.forget(); storyRun.load(); $('fade').classList.remove('show');
    }
  }
  const L = () => A.ALL_LEVELS.find(l => l.id === 'gull-rock');
  function start() {
    storyRun.newGame();
    expect.ok(storyRun.active() && Game.level.id === 'gull-rock', 'a new Story game starts on Gull Rock, level 0');
    sim.until(() => !storyCutscene.active, 10);
    Game.worldWaiting = false; Game.loading = 0;   // the loading veil lifts on the real clock
  }
  const at = () => course.state.step;

  // ---- the driver: each step's move, done as a player would, its timings read from the data --------------------------
  const P = () => Game.player;
  const dummies = () => Game.enemies.filter(e => e.training && e.alive());
  const nearest = () => dummies().sort((a, b) => Math.hypot(a.x - P().x, a.z - P().z) - Math.hypot(b.x - P().x, b.z - P().z))[0];
  // Walk up to `d` m short of a dummy, facing it.
  function approach(e, d = 1.7) {
    sim.until(() => P().isFree() && !P().comboFrom, 3);   // a blow before it over (a heavy pressed in a light's recovery is the string's finisher)
    const p = P(), dx = p.x - e.x, dz = p.z - e.z, l = Math.hypot(dx, dz) || 1;
    sim.walkTo(e.x + dx / l * d, e.z + dz / l * d, 0.25, 8);
    p.yaw = Math.atan2(e.x - p.x, e.z - p.z); sim.step(2);
  }
  // s left of a dummy's wind-up (Infinity when it is not winding up)
  const left = e => e.state === ES.WINDUP && e.attack ? e.attack.hits[e.hitIndex].startup - e.stateTime : Infinity;
  // Wait for the dummy's next blow and tap block as it lands (inside CONFIG.parry's window).
  function deflect(e) {
    const P0 = CONFIG.parry, w = Math.min(P0.lead, P0.arm) * 0.5;
    if (sim.until(() => left(e) <= w, 8) < 0) return false;
    sim.press('block'); sim.step(1);
    return sim.until(() => e.state !== ES.WINDUP && e.state !== ES.ACTIVE, 2) >= 0;
  }
  const steps = (id, s) => sim.until(() => at() !== id || course.state.done, s) >= 0;
  const DO = {
    move: () => { sim.move(1, 0.1); steps('move', 4); sim.move(null); },
    lock: () => { approach(nearest(), 3); sim.press('lock'); sim.step(3); },
    light: () => { approach(Game.lock || nearest()); for (let i = 0; i < 8 && at() === 'light' && !course.state.done; i++) { sim.press('light'); sim.seconds(1.1); } },
    heavy: () => {
      approach(Game.lock || nearest());
      const H = PLAYER_DEF.moveset.attacks.heavy;
      sim.hold('heavy'); sim.until(() => P().chargeT >= H.charge.hold, 4); sim.release('heavy');   // full: it lets go by itself
      steps('heavy', 3);
    },
    roll: () => { sim.move(0, 1); sim.press('roll'); sim.step(4); sim.move(null); steps('roll', 1); },
    jump: () => { sim.press('jump'); steps('jump', 1.5); },
    dashAttack: () => {   // from a few metres off, dash at the dummy and strike as the dash carries you in
      const e = Game.lock || nearest();
      for (let i = 0; i < 8 && at() === 'dashAttack' && !course.state.done; i++) {
        approach(e, 3.2); sim.until(() => P().isFree(), 2);
        sim.move(e.x - P().x, e.z - P().z); sim.press('roll'); sim.step(2); sim.press('light');
        sim.until(() => P().isFree(), 2); sim.move(null); sim.seconds(0.3);
      }
      steps('dashAttack', 1.5);
    },
    block: () => { approach(Game.lock || nearest()); sim.hold('block'); steps('block', 10); sim.release('block'); },
    parry: () => { const e = Game.lock || nearest(); approach(e); for (let i = 0; i < 4 && at() === 'parry' && !course.state.done; i++) deflect(e); },
    counter: () => {
      const e = Game.lock || nearest(); approach(e);
      for (let i = 0; i < 4 && at() === 'counter' && !course.state.done; i++) { if (deflect(e)) { sim.press('light'); steps('counter', 1.5); } }
    },
    dodge: () => {
      const e = Game.lock || nearest(); approach(e);
      for (let i = 0; i < 4 && at() === 'dodge' && !course.state.done; i++) {
        if (sim.until(() => left(e) <= 0.05, 8) < 0) break;
        sim.move(-Math.cos(P().yaw), Math.sin(P().yaw)); sim.press('roll'); sim.step(3); sim.move(null);
        steps('dodge', 1.5); approach(e);
      }
    },
    finisher: () => {
      const e = Game.lock || nearest(); approach(e);
      for (let i = 0; i < 2 * CONFIG.finisher.cracks + 4 && at() === 'finisher' && !course.state.done; i++) {
        if (deflect(e)) { sim.press('light'); steps('finisher', 1.4); }
        approach(e);
      }
    },
    switch: () => {
      approach(nearest(), 3);
      if (!Game.lock) { sim.press('lock'); sim.step(3); }
      sim.press('switchTarget'); sim.step(3);
    },
    flask: () => {   // (pass 385, flaky after the Menus and Story tests) as a player would: free first, and pressed again if no drink began
      const hp = P().hp;
      for (let i = 0; i < 3 && at() === 'flask' && !course.state.done; i++) {
        sim.until(() => P().isFree() && !P().comboFrom, 3); sim.press('flask');
        if (sim.until(() => P().state === PS.USE_ITEM, 1) >= 0) break;
      }
      steps('flask', 3); sim.until(() => P().hp > hp && P().state !== PS.USE_ITEM, 4);
    },
  };
  // The driver as tools/gull-rock-play.cjs uses it: does the step on screen, true once it is done.
  A.tests.course = { do: id => { DO[id](); return course.state.done || at() !== id; }, approach, nearest };

  test('Gull Rock: a new Story game opens on the yard, Corvel burning; one small static arena, three straw dummies, no foes', () => aside(() => {
    storyRun.newGame();
    expect.ok(storyCutscene.active && storyCutscene.id === 'gr-opening', 'the opening plays: Corvel burning, then the yard');
    const ids = Game.enemies.map(e => e.def.id);
    expect.ok(ids.length === 3 && ids.every(i => i === 'strawDummy') && Game.enemies.every(e => e.training), `only the yard's dummies (${ids})`);
    expect.ok(Game.zones.length === 0 && L().rooms.filter(r => !r.unseen).length === 1 && !L().lessons, 'one place, no fights, no lesson cards but the course');
    expect.ok(course.steps().join() === 'move,lock,light,heavy,roll,dashAttack,jump,block,parry,counter,dodge,finisher,switch,flask', `the course, in order (${course.steps()})`);
    sim.until(() => !storyCutscene.active, 10); Game.loading = 0; sim.step(2); Game.render(1, CONFIG.step);
    expect.ok(at() === 'move' && $('lesson').classList.contains('show') && $('lessonTitle').textContent === 'MOVE', `MOVE first, on the card (${at()})`);
  }));

  // One test per step: left undone it stays; a wrong move does not do it; its own move does, and the next step follows.
  const WRONG = {   // a move near it that is not it
    lock: () => { sim.press('light'); sim.seconds(1); },
    light: () => { sim.press('roll'); sim.seconds(1); },
    heavy: () => { approach(Game.lock || nearest()); sim.press('light'); sim.seconds(1.2); },   // a light on the dummy is not the heavy
    parry: () => { approach(nearest()); sim.hold('block'); sim.seconds(4); sim.release('block'); },   // a held block catches it, deflects nothing
    counter: () => { approach(nearest()); sim.press('light'); sim.seconds(1.2); },   // a plain blow is no counter
    dodge: () => { approach(nearest()); sim.press('roll'); sim.seconds(1); },   // a dash in the open is not into a blow
    finisher: () => { approach(nearest()); sim.press('light'); sim.seconds(1.2); },
    flask: () => { sim.press('light'); sim.seconds(1); },
    dashAttack: () => { approach(nearest()); sim.press('light'); sim.seconds(1.2); },   // a plain blow is no dash attack
  };
  for (const [i, id] of ['move', 'lock', 'light', 'heavy', 'roll', 'dashAttack', 'jump', 'block', 'parry', 'counter', 'dodge', 'finisher', 'switch', 'flask'].entries()) {
    test(`Gull Rock course: ${id} waits for its move and is done by doing it`, () => aside(() => {
      start();
      if (i) { course.jump(i); sim.step(2); }
      if (id === 'switch' || id === 'counter' || id === 'finisher' || id === 'heavy' || id === 'light' || id === 'dashAttack') { approach(nearest(), 3); sim.press('lock'); sim.step(3); }
      expect.ok(at() === id, `on ${id} (${at()})`);
      sim.seconds(4);
      expect.ok(at() === id && !course.state.done, `left undone, ${id} stays (${at()}, done ${course.state.done})`);
      if (WRONG[id]) { WRONG[id](); expect.ok(at() === id && !course.state.done, `a move that is not it leaves ${id} undone (${at()})`); }
      const hp0 = P().hp;
      DO[id]();
      expect.ok(course.state.done || at() !== id, `done by doing it (${at()}, ${JSON.stringify(course.state)})`);
      if (id === 'flask') expect.ok(P().hp > hp0, `the flask healed (${hp0} to ${P().hp}, ${P().state}, flasks ${P().item('flask').count})`);
      if (i < course.steps().length - 1) {
        expect.ok(sim.until(() => at() !== id, CONFIG.course.done + 1) >= 0 && at() === course.steps()[i + 1], `then ${course.steps()[i + 1]} (${at()})`);
        Game.render(1, CONFIG.step);
        expect.ok($('lesson').classList.contains('show') && !$('lesson').classList.contains('done'), 'its card up');
      }
    }));
  }

  test('Gull Rock: the course done, the boat\'s scene; her helm charts Corvel and the boat sails there', () => aside(() => {
    start();
    course.jump(course.steps().length - 1); sim.step(2);
    DO.flask();
    expect.ok(sim.until(() => storyCutscene.active, CONFIG.course.done + R.resultDelay + 1) >= 0 && storyCutscene.id === 'gr-boat', 'the course done: the scene of your boat plays');
    expect.ok(course.state.over, 'and the course is over');
    // (pass 392, fresh-play) the course ends locked on a dummy: the scene lets it go, and play resumes facing her helm
    const dummy = Game.enemies.find(e => e.alive() && !e.figure); Game.setLock(dummy); Game.retarget = true;
    sim.until(() => !storyCutscene.active, 12); sim.step(2); Game.render(1, CONFIG.step);
    { const P = Game.player, goal = L().story.cutscenes.find(c => c.id === 'gr-boat').then.goal, dir = Math.atan2(goal[0] - P.x, goal[2] - P.z);
      sim.step(60);
      expect.ok(!Game.lock, `the lock on the dummy let go (${Game.lock && Game.lock.def.id})`);
      expect.below(Math.abs(angDiff(Game.cam.yaw, dir)), 0.2, `the camera faces her helm a second on (${(angDiff(Game.cam.yaw, dir) * 180 / Math.PI).toFixed(1)} deg off)`); }
    expect.ok(!storyResult.open && storyRun.run.resultSeen && storyGoal.shown, 'no result screen: her helm glows, the way on open');
    expect.ok($('storySkip').hidden && $('lesson').classList.contains('show') && $('lessonTitle').textContent === COURSE_SAIL.title,
      `the skip steps aside; one card says where to go (${$('lessonTitle').textContent})`);
    const helm = seaDress.state.helm;
    expect.ok(helm.beam && helm.beam.visible && helm.mat.emissiveIntensity > 0, 'her wheel lit, a column of light over it');
    const H = L().story.helm;
    sim.place(H.at[0], H.at[1]); sim.step(2); Game.render(1, CONFIG.step);
    expect.ok(!$('lesson').classList.contains('show'), 'at the helm the card goes');
    expect.ok(storyChart.open && storyChart.text.includes('Corvel'), `at the helm the chart shows Corvel (${storyChart.text.replace(/\s+/g, ' ')})`);
    storyChart.choose(0);
    document.querySelector('#storyChart .sail').click();
    expect.ok(storyCutscene.active && storyCutscene.id === 'gr-sail', 'Set sail plays the sail out');
    expect.ok(sim.until(() => Game.level.id === 'corvel', 12) >= 0, 'then Corvel loads');
    expect.ok(!course.active(), 'no course in Corvel');
  }));

  test('Gull Rock: Continue on a save after the course: it stays done, the helm open, its card', () => aside(() => {
    start();
    course.jump(course.steps().length - 1); sim.step(2); DO.flask();
    sim.until(() => storyCutscene.active, CONFIG.course.done + R.resultDelay + 1); sim.until(() => !storyCutscene.active, 12); sim.step(2);
    expect.ok(storyRun.run.resultSeen && storyRun.data && storyRun.data.done, 'the course done and saved');
    storyRun.resume(); sim.until(() => !storyCutscene.active, 6); Game.loading = 0; sim.step(3); Game.render(1, CONFIG.step);
    expect.ok(Game.level.id === 'gull-rock' && storyRun.run.resultSeen, 'back at the yard, the way on open');
    expect.ok(course.state.over && $('lessonTitle').textContent === COURSE_SAIL.title, `the course stays done, only the way to her helm shown (${JSON.stringify(course.state)})`);
  }));

  test('Gull Rock: a death keeps the course\'s step; a new game starts it over', () => aside(() => {
    start();
    course.jump(course.steps().indexOf('parry')); sim.step(2);
    P().hp = 0; P().die(); Game.onPlayerDeath();
    sim.until(() => P().alive() && Game.mode === 'play', 12); sim.step(2);
    expect.ok(at() === 'parry', `back on the same step (${at()})`);
    start();
    expect.ok(at() === 'move', `a new game starts at MOVE (${at()})`);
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

  test('Gull Rock: a save from the old island (its fights gone since pass 313) loads at the yard', () => aside(() => {
    const save = { v: R.saveVersion, level: 'gull-rock', checkpoint: 'gr-headland', cleared: [], zones: ['gr-beach', 'gr-village', 'gr-headland'],
      played: [], time: 10, damage: 5, done: false, resultSeen: false, best: { corvel: { rank: 'B', time: 300, damage: 90 } }, savedAt: 1 };
    localStorage.setItem(R.saveKey, JSON.stringify(save)); storyRun.load();
    expect.ok(storyRun.status === 'ok' && storyRun.data.checkpoint === null && storyRun.data.best.corvel, `it loads, from the start (${storyRun.status}, ${storyRun.data && storyRun.data.checkpoint})`);
  }));

  test('Gull Rock: stopped near her gangway, the camera turns to it and holds; walking on lets go (pass 392, sights)', () => aside(() => {
    start(); sim.step(2);
    const s = L().sights.find(q => q.id === 'gangway'), p = Game.player, c = Game.cam, y0 = world.floorY(s.x, s.z, 40);
    let spot = null;   // on the jetty, 0.6 of its reach short of it, a clear walk to it
    for (let k = 0; k < 24 && !spot; k++) { const a = k * Math.PI / 12, x = s.x - Math.sin(a) * s.r * 0.6, z = s.z - Math.cos(a) * s.r * 0.6, y = world.floorY(x, z, 40);
      if (Number.isFinite(y) && Math.abs(y - y0) < 0.5 && Game.boomFit(x, y + 0.5, z, s.x - x, 0, s.z - z, 0.05) >= 1) spot = [x, z]; }
    expect.ok(!!spot, 'a spot on the jetty in reach of it');
    sim.place(spot[0], spot[1]); const away = Math.atan2(p.x - s.x, p.z - s.z); p.yaw = away; Game.setLock(null); Game.retarget = false; c.yaw = away; c.wayOn = null; c.sightsUsed = null; Game.updateCamera(0, true);
    sim.step(30);
    expect.ok(!!(c.wayOn && c.wayOn.sight), 'standing there, the camera takes the sight');
    sim.step(240);
    const off = angDiff(c.yaw, Math.atan2(s.x - p.x, s.z - p.z));
    expect.below(Math.abs(off), 0.2, `in 4 s it faces the gangway (${(off * 180 / Math.PI).toFixed(1)} deg off) and holds (${!!c.wayOn})`);
    expect.ok(!!c.wayOn, 'still holding while he stands');
    const d0 = Math.hypot(s.x - p.x, s.z - p.z);
    sim.walkTo(s.x + (s.x - p.x) * 0.5, s.z + (s.z - p.z) * 0.5, 0.3, 2.5);   // toward it and on past
    expect.ok(!c.wayOn && Math.hypot(s.x - p.x, s.z - p.z) < d0 - 1, `walking to it lets the hold go (${JSON.stringify(c.wayOn)})`);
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
