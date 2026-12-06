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
    sim.until(() => P().isFree() && !P().comboFrom, 3);   // a blow before it over
    const p = P(), dx = p.x - e.x, dz = p.z - e.z, l = Math.hypot(dx, dz) || 1;
    sim.walkTo(e.x + dx / l * d, e.z + dz / l * d, 0.25, 8);
    p.yaw = Math.atan2(e.x - p.x, e.z - p.z); sim.step(2);
    // the camera behind him, as a player turns it to see the dummy (it swings only from in view, CONFIG.course.view)
    if (Math.abs(Game.screenAngle(e)) > CONFIG.course.view * 0.8) { sim.keyMoves(() => { sim.press('recenter'); }); sim.until(() => Math.abs(Game.screenAngle(e)) < CONFIG.course.view * 0.8, 2); }
  }
  // s left of a dummy's wind-up (Infinity when it is not winding up)
  const left = e => e.state === ES.WINDUP && e.attack ? e.attack.hits[e.hitIndex].startup - e.stateTime : Infinity;
  const red = e => !canParryHit(e.attack, e.hitIndex);
  // The next blow a dummy winds up at the player: true once one is coming, `s` s or less before it lands.
  const coming = (e, s) => sim.until(() => left(e) <= s, 8) >= 0;
  // Answer one blow as a player would: blue, the counter tapped while its sign shows; red, a dash across it as it lands,
  // or a jump over it. Then wait for it to end.
  function answer(e, how) {
    if (!coming(e, 0.6)) return false;
    const r = red(e), act = how || (r ? 'dodge' : 'counter');
    if (act === 'counter') { sim.press('counter'); }
    else {
      if (!coming(e, act === 'jump' ? 0.12 : 0.05)) return false;
      if (act === 'dodge') sim.move(-Math.cos(P().yaw), Math.sin(P().yaw));
      sim.press(act);
    }
    sim.step(3); sim.move(null);
    return sim.until(() => e.state !== ES.WINDUP && e.state !== ES.ACTIVE, 3) >= 0;
  }
  const steps = (id, s) => sim.until(() => at() !== id || course.state.done, s) >= 0;
  const here = id => at() === id && !course.state.done;
  const DO = {
    // a walk, then a tap of the right key alone: a sidestep
    move: () => {
      sim.move(1, 0.1); sim.seconds(2.5); sim.move(null);
      sim.keyMoves(() => { for (let i = 0; i < 3 && here('move'); i++) { input.down(ACTIONS.right[0]); sim.step(8); input.up(ACTIONS.right[0]); sim.step(20); } });
      steps('move', 1);
    },
    // pushed toward each dummy in turn, one attack each: the leap carries the player to it
    attack: () => {
      const struck = new Set(), note = d => { if (d.attacker === P() && d.target && d.target.training) struck.add(d.target); }, H = events.handlers;
      events.on('strike', note);
      try {
        for (let i = 0; i < 6 && here('attack'); i++) {
          const e = dummies().filter(e => !struck.has(e)).sort((a, b) => Math.hypot(a.x - P().x, a.z - P().z) - Math.hypot(b.x - P().x, b.z - P().z))[0] || nearest();
          sim.until(() => P().isFree(), 3);
          // out of the leap's reach, or a dummy already struck still at the elbow (a push picks the nearer of two that
          // lie the same way): a few steps toward the next first, as a player would
          if (Math.hypot(e.x - P().x, e.z - P().z) > CONFIG.player.zip.range - 1 || dummies().some(o => o !== e && Math.hypot(o.x - P().x, o.z - P().z) < 2.5)) approach(e, 4);
          sim.move(e.x - P().x, e.z - P().z); sim.press('attack'); sim.step(4); sim.move(null);
          sim.until(() => P().isFree(), 3);
        }
      } finally { H.strike = H.strike.filter(f => f !== note); }
      steps('attack', 1.5);
    },
    counter: () => { const e = nearest(); approach(e); for (let i = 0; i < 4 && here('counter'); i++) answer(e, 'counter'); steps('counter', 1.5); },
    dodge: () => { const e = nearest(); approach(e); for (let i = 0; i < 4 && here('dodge'); i++) { answer(e, 'dodge'); approach(e); } steps('dodge', 1.5); },
    jump: () => { const e = nearest(); approach(e); for (let i = 0; i < 4 && here('jump'); i++) { answer(e, 'jump'); sim.until(() => P().isFree(), 2); } steps('jump', 1.5); },
    mixed: () => { const e = nearest(); approach(e); for (let i = 0; i < 4 * COURSE_DRILL && here('mixed'); i++) { answer(e); approach(e); } steps('mixed', 1.5); },
    // the dock thug: blows on him (a counter on his blue, a dodge from his red) until the combo is full, then the stun key
    takedown: () => {
      const foe = () => Game.enemies.find(e => !e.training && e.alive());
      for (let i = 0; i < 120 && here('takedown'); i++) {
        const e = foe(); if (!e) break;
        const to = () => sim.move(e.x - P().x, e.z - P().z);
        if (e.state === ES.WINDUP && e.attack && left(e) < 0.35) {
          if (red(e)) { if (!coming(e, 0.05)) continue; sim.move(-Math.cos(P().yaw), Math.sin(P().yaw)); sim.press('dodge'); }
          else sim.press('counter');
          sim.step(3); sim.move(null); sim.until(() => P().isFree(), 1.5); continue;
        }
        to(); sim.press(P().takedownReady() ? 'stun' : 'attack'); sim.step(3); sim.move(null);
        sim.until(() => P().isFree() || e.state === ES.WINDUP, 1.5);
      }
      steps('takedown', 3);
    },
    rally: () => { const e = nearest(); approach(e); for (let i = 0; i < 4 && here('rally'); i++) { sim.press('attack'); sim.seconds(0.6); } steps('rally', 1.5); },
    // (pass 453) the dock thug dazed once by the stun key, the combo low
    stun: () => {
      for (let i = 0; i < 40 && here('stun'); i++) {
        const e = Game.enemies.find(e => !e.training && e.alive()); if (!e) break;
        if (Math.hypot(e.x - P().x, e.z - P().z) > 3) approach(e);
        sim.move(e.x - P().x, e.z - P().z); sim.press('stun'); sim.step(3); sim.move(null);
        sim.until(() => P().isFree(), 1.5);
      }
      steps('stun', 1);
    },
  };
  const lastLive = () => course.steps().indexOf(course.live().at(-1));
  // The driver as tools/gull-rock-play.cjs uses it: does the step on screen, true once it is done.
  A.tests.course = { do: id => { DO[id](); return course.state.done || at() !== id; }, approach, nearest };

  test('Gull Rock: a new Story game opens on the yard, Corvel burning; one small static arena, three straw dummies, no foes', () => aside(() => {
    storyRun.newGame();
    expect.ok(storyCutscene.active && storyCutscene.id === 'gr-opening', 'the opening plays: Corvel burning, then the yard');
    const ids = Game.enemies.map(e => e.def.id);
    expect.ok(ids.length === 3 && ids.every(i => i === 'strawDummy') && Game.enemies.every(e => e.training), `only the yard's dummies (${ids})`);
    expect.ok(Game.zones.length === 0 && L().rooms.filter(r => !r.unseen).length === 1 && !L().lessons, 'one place, no fights, no lesson cards but the course');
    expect.ok(course.steps().join() === 'move,attack,counter,dodge,jump,mixed,rally,stun,takedown', `the course, in order (${course.steps()})`);
    sim.until(() => !storyCutscene.active, 10); Game.loading = 0; sim.step(2); Game.render(1, CONFIG.step);
    expect.ok(at() === 'move' && $('lesson').classList.contains('show') && $('lessonTitle').textContent === 'MOVE', `MOVE first, on the card (${at()})`);
  }));

  // One test per step: left undone it stays; a wrong move does not do it; its own move does, and the next step follows.
  const WRONG = {   // a move near it that is not it
    attack: () => { sim.press('dodge'); sim.seconds(1); },   // a dash strikes nothing
    counter: () => { const e = nearest(); approach(e); sim.until(() => left(e) === Infinity, 4); sim.press('counter'); sim.seconds(0.4); },   // a counter tapped with no blow coming turns nothing
    dodge: () => { const e = nearest(); approach(e); sim.press('counter'); answer(e, 'counter'); },   // red: a counter turns nothing
    jump: () => { const e = nearest(); approach(e); answer(e, 'dodge'); approach(e); },   // dashed through, not jumped
    rally: () => { sim.press('dodge'); sim.seconds(1); },
  };
  for (const [i, id] of COURSE_STEPS.map(S => S.id).entries()) {
    const doableAt = k => { const S = COURSE_STEPS[k]; return !S.stub && doable(S.keys || LESSONS[S.lesson].keys); };
    test(`Gull Rock course: ${id} waits for its move and is done by doing it`, () => aside(() => {
      start();
      if (!doableAt(i)) { course.jump(i); sim.step(2); expect.ok(at() !== id, `a retired or stub step: passed over (${at()})`); return; }
      if (i) { course.jump(i); sim.step(2); }
      expect.ok(at() === id, `on ${id} (${at()})`);
      sim.seconds(4);
      expect.ok(at() === id && !course.state.done, `left undone, ${id} stays (${at()}, done ${course.state.done})`);
      if (WRONG[id]) { WRONG[id](); expect.ok(at() === id && !course.state.done, `a move that is not it leaves ${id} undone (${at()})`); }
      DO[id]();
      expect.ok(course.state.done || at() !== id, `done by doing it (${at()}, ${JSON.stringify(course.state)})`);
      let n = i + 1; while (n < course.steps().length && !doableAt(n)) n++;
      if (n < course.steps().length) {
        expect.ok(sim.until(() => at() !== id, CONFIG.course.done + 1) >= 0 && at() === course.steps()[n], `then ${course.steps()[n]} (${at()})`);
        Game.render(1, CONFIG.step);
        expect.ok($('lesson').classList.contains('show') && !$('lesson').classList.contains('done'), 'its card up');
      }
    }));
  }

  // (pass 455, STORY.md "How it is told") no scene of the boat: the camera turns to her lit helm in play, its glow on it
  test('Gull Rock: the course done, the camera turns to her helm with no scene; her helm charts Corvel and the boat sails there', () => aside(() => {
    start();
    course.jump(lastLive()); sim.step(2);
    DO[course.steps()[lastLive()]]();
    expect.ok(sim.until(() => course.state.over, CONFIG.course.done + 1) >= 0 && !storyRun.run.resultSeen, 'the course done');
    // (pass 392, fresh-play) the course ends locked on a dummy: the way on lets it go, and play goes on facing her helm
    const dummy = Game.enemies.find(e => e.alive() && !e.figure); Game.setLock(dummy); Game.retarget = true;
    expect.ok(sim.until(() => storyRun.run.resultSeen, R.resultDelay + 1) >= 0, 'then the way on opens');
    expect.ok(!storyCutscene.active && !L().story.cutscenes.some(c => c.at === 'end'), 'with no scene');
    sim.step(2); Game.render(1, CONFIG.step);
    { const P = Game.player, goal = storyGoal.goal, H = L().story.helm, dir = Math.atan2(H.at[0] - P.x, H.at[1] - P.z);
      expect.ok(goal && Math.hypot(goal[0] - H.at[0], goal[2] - H.at[1]) < 0.01, `the glow stands on her helm (${goal})`);
      sim.step(120);   // the way on's turn is damped from up to ~115 deg off (docs/camera.md: facing it within 2 s)
      expect.ok(!Game.lock, `the lock on the dummy let go (${Game.lock && Game.lock.def.id})`);
      expect.below(Math.abs(angDiff(Game.cam.yaw, dir)), 0.2, `the camera faces her helm within 2 s (${(angDiff(Game.cam.yaw, dir) * 180 / Math.PI).toFixed(1)} deg off)`); }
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
    course.jump(lastLive()); sim.step(2); DO[course.steps()[lastLive()]]();
    sim.until(() => storyCutscene.active, CONFIG.course.done + R.resultDelay + 1); sim.until(() => !storyCutscene.active, 12); sim.step(2);
    expect.ok(storyRun.run.resultSeen && storyRun.data && storyRun.data.done, 'the course done and saved');
    storyRun.resume(); sim.until(() => !storyCutscene.active, 6); Game.worldWaiting = false; Game.loading = 0; sim.step(3); Game.render(1, CONFIG.step);   // the veil lifts on the real clock (start)
    expect.ok(Game.level.id === 'gull-rock' && storyRun.run.resultSeen, 'back at the yard, the way on open');
    expect.ok(course.state.over && $('lessonTitle').textContent === COURSE_SAIL.title, `the course stays done, only the way to her helm shown (${JSON.stringify(course.state)} ${$('lessonTitle').textContent})`);
  }));

  test('Gull Rock: a death keeps the course\'s step; a new game starts it over', () => aside(() => {
    start();
    course.jump(course.steps().indexOf('counter')); sim.step(2);
    P().hp = 0; P().die(); Game.onPlayerDeath();
    sim.until(() => P().alive() && Game.mode === 'play', 12); sim.step(2);
    expect.ok(at() === 'counter', `back on the same step (${at()})`);
    start();
    expect.ok(at() === 'move', `a new game starts at MOVE (${at()})`);
  }));

  // (pass 430) the rally step closes on the first blow that wins health back: the grey still left must hold until the next
  // card, never drain to black under the seal (it read as health lost); the takedown's wound shows no grey (its heal is the lesson)
  test('Gull Rock: the rally step\'s grey holds until the step closes', () => aside(() => {
    start();
    course.jump(course.steps().indexOf('rally')); sim.step(2);
    expect.ok(P().rally > 0, `the wound shows grey (${P().rally})`);
    sim.until(() => P().rallyHold <= 0, CONFIG.rally.hold + 1); sim.seconds(0.5);   // a player slow to strike: the grey already draining
    DO.rally();
    const g0 = P().rally;
    expect.ok(course.state.done && g0 > 0, `done with grey still to win (${g0.toFixed(1)}, done ${course.state.done})`);
    let low = g0;
    sim.until(() => { if (at() !== 'rally') return true; low = Math.min(low, P().rally); return false; }, CONFIG.course.done + 1);
    expect.ok(low >= g0 - 1e-6, `the grey held through the seal (${g0.toFixed(1)} to ${low.toFixed(1)})`);
    sim.step(2);
    expect.ok(P().rally < 1e-6 && at() === 'stun', `(pass 453) the stun step next, its bar fresh with no grey (${at()}, grey ${P().rally.toFixed(1)}, hp ${P().hp})`);
  }));

  // (pass 430, the fresh judge) a dummy at the player's elbow, plain on screen beside him, swings: the course reads what
  // the camera shows, not the bearing from the player (a dummy beside him read as behind, "Face the dummy", no blow)
  test('Gull Rock: a dummy beside the player, on screen, swings at him', () => aside(() => {
    start();
    course.jump(course.steps().indexOf('jump')); sim.step(2);
    const e = nearest(), p = P();
    sim.place(e.x - 1.6, e.z); p.yaw = 0; sim.step(1);   // the dummy 1.6 m to his side, he faces +z
    Game.cam.yaw = p.yaw; Game.updateCamera(0, true); Game.render(1, CONFIG.step);
    const cam = Game.cam, fx = cam.look.x - cam.pos.x, fz = cam.look.z - cam.pos.z, dx = e.x - cam.pos.x, dz = e.z - cam.pos.z;
    const fromCam = Math.abs(Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz));
    expect.ok(fromCam < CONFIG.course.view, `the dummy is on screen (${fromCam.toFixed(2)} rad off the view's centre; ${Math.abs(Game.screenAngle(e)).toFixed(2)} from the player)`);
    expect.ok(sim.until(() => e.state === ES.WINDUP, CONFIG.course.gap + 1.5) >= 0, `it winds up at him (${e.state}; hint "${course.state.hint}")`);
  }));

  // (pass 422 review) the takedown's dock thug: no plain blow downs him before the combo is full, and once the course is
  // done a death in the yard brings him back no more
  test('Gull Rock: the takedown\'s thug falls only to the takedown, and stays gone after the course', () => aside(() => {
    start();
    course.jump(course.steps().indexOf('takedown')); sim.step(2);
    const thug = () => Game.enemies.find(e => !e.training && e.alive());
    const e = thug();
    expect.ok(!!e, 'a real foe in the yard for the takedown');
    e.loseHp(e.def.hp * 3); if (e.hp <= 0) e.die(); sim.step(2);   // as a blow that empties a bar (Enemy.takeHit)
    expect.ok(e.alive() && e.hp > 0, `a blow bigger than his bar leaves him standing (${e.hp})`);
    P().hp = 0; P().die(); Game.onPlayerDeath();
    sim.until(() => P().alive() && Game.mode === 'play', 12); Game.worldWaiting = false; Game.loading = 0; sim.step(2);
    expect.ok(at() === 'takedown' && !!thug() && thug() !== e, `a death on the step: back on it, a new thug to take down (${at()})`);
    DO.takedown();
    expect.ok(sim.until(() => course.state.over, CONFIG.course.done + 2) >= 0, 'the takedown ends the course');
    sim.until(() => storyCutscene.active, R.resultDelay + 2); sim.until(() => !storyCutscene.active, 12); sim.step(2);
    P().hp = 0; P().die(); Game.onPlayerDeath();
    sim.until(() => P().alive() && Game.mode === 'play', 12); sim.step(2);
    expect.ok(course.state.over && !thug(), `back in the yard: the course stays done, no thug (${thug() && thug().def.id})`);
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
    const save = { v: R.saveVersion, level: 'gull-rock', checkpoint: 'gr-headland', lit: [], cleared: [], zones: ['gr-beach', 'gr-village', 'gr-headland'],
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
