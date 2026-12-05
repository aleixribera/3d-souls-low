'use strict';
// ============================================================================
// The course (pass 313): level 0's steps on straw dummies, each waiting for the player to do its move
// ============================================================================
// Aleix, 2026-12-04: "Rebuild the tutorial, make it one static small arena, and teach everything with dummies, make sure
// the player performs the key action for each step." A level with `course: true` (Gull Rock) runs COURSE_STEPS
// (js/data/course.js) in order: the step's card (the lesson card, #lesson, its keys from the live bindings for keyboard,
// pad or touch), and nothing moves on until the player has done the move. A done step holds its seal for
// CONFIG.course.done s, then the next shows. In a step that `swings`, the straw dummy nearest the player within its blow's
// reach swings at them every CONFIG.course.gap s (the dummies are rooted training foes that swing only when told,
// js/levels/gull-rock.js). The last step done, the level is won (`levelComplete`: js/story-run.js plays the boat's scene
// and opens the helm, and the boat sails to Corvel). Then one last card (COURSE_SAIL) says where to go, until her helm is taken.
//
// Played alone: online the server owns the dummies, so a party starts past the course (js/story-run.js `together`).
// Progress is kept through a death or a restart of the same visit (the story run), and starts over on a new one.
const course = (() => {
  const C = () => CONFIG.course, $ = id => document.getElementById(id);
  let run = null;   // { visit, i, t (the step's scratch), done (s left of its seal), swingT, far, over }
  const online = () => typeof multiplayer !== 'undefined' && multiplayer.active();
  const owns = g => !!g && g.kind === 'level' && !!g.level && g.level.course === true && !online();
  // A visit whose course was done before (Continue on a save after it, the helm already open): over at once. Checked
  // lazily: the save is restored after the level's reset.
  const settled = () => { if (run && !run.over && typeof storyRun !== 'undefined' && storyRun.run === run.visit && storyRun.run.done) run.over = true; };
  const step = () => { settled(); return run && !run.over ? COURSE_STEPS[run.i] : null; };
  // A step's card: its own fields over its lesson's.
  const cardOf = S => { const L = S.lesson ? LESSONS[S.lesson] : {}; return { title: S.title || L.title, keys: S.keys || L.keys, text: S.text || L.text }; };
  const scratch = () => ({ flags: {}, dist: 0, hint: null, n: 0 });
  const dummies = g => g.enemies.filter(e => e.training && e.alive());
  const visitOf = g => (typeof storyRun !== 'undefined' && storyRun.run) || g.level;

  function reset(g) {
    if (!owns(g)) { run = null; return; }
    const visit = visitOf(g);
    if (!run || run.visit !== visit) run = { visit, i: 0, over: false };
    begin(g, run.i);
  }
  function begin(g, i) {
    while (i + 1 < COURSE_STEPS.length && !doable(cardOf(COURSE_STEPS[i]).keys)) i++;   // (pass 410) a retired move's step: passed over, unseen
    run.i = i; run.t = scratch(); run.done = 0; run.swingT = 0; run.far = 0; run.hint = ''; run.hintT = 0;
    const S = COURSE_STEPS[i], p = g.player;
    if (!doable(cardOf(S).keys)) return;   // the last step retired: update ends the course, the player left as he was
    for (const e of dummies(g)) { e.hp = e.def.hp; e.cracks = 0; e.posture = 0; }   // whole again for each step
    if (p && p.alive()) {
      p.hp = S.hurt ? Math.round(p.maxHp * S.hurt) : p.maxHp; p.lastHp = p.hp;
    }
  }
  function seal() {
    if (!run || run.over || run.done > 0) return;
    run.done = C().done;
    events.emit('courseStep', { step: COURSE_STEPS[run.i].id, i: run.i });
  }
  function swingAt(e, p) {
    if (e.state !== ES.IDLE) return false;
    e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
    e.beginAttack(e.def.attacks[0]);
    return true;
  }
  // One fixed step (Game.update, after the player and the enemies).
  function update(g, dt) {
    if (!run || !owns(g) || !step()) return;
    const p = g.player, S = step();
    if (!p || !p.alive() || g.mode !== 'play') return;
    if (typeof storyCutscene !== 'undefined' && storyCutscene.active) return;
    if (run.done > 0) {
      if ((run.done -= dt) > 0) return;
      if (run.i + 1 < COURSE_STEPS.length) begin(g, run.i + 1);
      else { run.over = true; events.emit('courseDone', {}); events.emit('levelComplete'); }
      return;
    }
    if (!doable(cardOf(S).keys)) { run.over = true; events.emit('courseDone', {}); events.emit('levelComplete'); return; }   // the last step retired (begin)
    const t = run.t;
    if (p.state !== PS.ROLL) t.dist += Math.hypot(p.x - p.px, p.z - p.pz);
    // A dummy's blows never end the course; a step's own wound (`hurt`) stays.
    if (!S.hurt && p.hp < p.maxHp * C().floor) p.hp = p.maxHp;
    if (S.swings) {
      // A dummy whose blow reaches the player: its hit box's far edge (js/data/enemies.js `box`), not its listed range. The
      // one locked on first, so the blow deflected is on the dummy the counter goes to (its cracks are its own).
      let near = null, nd = Infinity;
      for (const e of dummies(g)) {
        const a = e.def.attacks[0], reach = (a.box ? a.box.fwd + a.box.d / 2 : a.range) + p.radius, d = Math.hypot(e.x - p.x, e.z - p.z) - (e === g.lock ? 1e3 : 0);
        if (d <= reach && d < nd) { near = e; nd = d; }
      }
      run.far = near ? 0 : run.far + dt;
      if (run.far >= C().farHint) { t.hint = 'Step up to a dummy'; run.far = -C().farHint; }
      run.swingT = near && near.state === ES.IDLE ? run.swingT + dt : 0;   // `gap` s of the dummy at rest between blows
      if (near && run.swingT >= C().gap && swingAt(near, p)) run.swingT = 0;
    }
    if (S.dummies) {   // switching needs a lock to move: a player not locked on is told so
      run.far = g.lock ? 0 : run.far + dt;
      if (run.far >= C().farHint) { t.hint = 'Lock on first'; run.far = -C().farHint; }
    }
    const L = S.lesson ? LESSONS[S.lesson] : null, check = S.check || (L && L.check);
    if (check && check(g, t)) seal();
    if (t.hint) { run.hint = t.hint; run.hintT = CONFIG.lessons.hintTime; t.hint = null; }
    run.hintT = Math.max(0, run.hintT - dt);
  }
  events.onAny((type, d) => {
    if (!run || run.over || run.done > 0 || !Game.player || !owns(Game)) return;
    const S = step(), L = S.lesson ? LESSONS[S.lesson] : null, on = S.on || (L && L.on);
    if (on && on(type, d, run.t, Game)) seal();
  });

  // ---- the card (drawing only) -----------------------------------------------------------------------------------
  let drawn = '';
  const playing = g => g.mode === 'play' && g.loading <= 0 && !!g.player && g.player.alive() && g.player.state !== PS.EXECUTE
    && !(typeof hud !== 'undefined' && hud.helpOpen()) && !(typeof storyCutscene !== 'undefined' && storyCutscene.active);
  // The course over, its level's helm open and not yet taken (no chart, no sail): the last card, COURSE_SAIL.
  const toSail = g => !!run && run.over && !!g.level.story && !!g.level.story.helm && typeof storyRun !== 'undefined' && storyRun.active()
    && !!storyRun.run && storyRun.run.resultSeen && !storyRun.sail && !(typeof storyChart !== 'undefined' && storyChart.open);
  function draw(g) {
    const box = $('lesson');
    if (!box) return;
    const sail = owns(g) && toSail(g), S = sail ? COURSE_SAIL : step(), on = !!S && owns(g) && playing(g), still = reducedMotion();
    const device = lessons.onTouch() ? 'touch' : input.device;
    const sig = on ? `${sail ? 'sail' : run.i}|${device}|${input.bindings}|${!sail && run.done > 0}|${!sail && run.hintT > 0 ? run.hint : ''}|${still}` : '';
    if (sig === drawn) return;
    const was = drawn; drawn = sig;
    if (!on && !was) return;
    box.classList.toggle('still', still);
    box.classList.toggle('show', on);
    box.setAttribute('aria-hidden', String(!on));
    if (on) {
      const key = `course:${sail ? 'sail' : run.i}`;
      if (box.dataset.lesson !== key || box.dataset.device !== device || box.dataset.keys !== String(input.bindings)) {
        const fresh = box.dataset.lesson !== key;
        lessons.fill(cardOf(S)); box.dataset.lesson = key; box.dataset.device = device; box.dataset.keys = String(input.bindings);
        if (fresh) { box.classList.remove('enter'); void box.offsetWidth; box.classList.add('enter'); }
      }
      box.classList.toggle('done', !sail && run.done > 0);
      $('lessonHint').textContent = !sail && run.hintT > 0 ? run.hint : '';
      lessons.teach(lessons.onTouch() && (sail || !(run.done > 0)) ? lessons.touchIds(cardOf(S).keys) : []);
    } else { box.classList.remove('done'); delete box.dataset.lesson; lessons.teach([]); }
  }
  Game.renderHooks.push(draw);

  return {
    reset, update, owns,
    active: g => !!run && !run.over && owns(g || Game),
    // tests and tools: where the course stands
    get state() { return run && { step: step() ? step().id : null, i: run.i, done: run.done > 0, over: run.over, hint: run.hintT > 0 ? run.hint : '', sail: owns(Game) && toSail(Game) }; },
    steps: () => COURSE_STEPS.map(s => s.id),
    jump(i) { if (run) { run.over = false; begin(Game, i); } },   // tests and tools: start that step now
  };
})();
