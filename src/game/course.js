// Moved from js/course.js by tools/migrate/to-modules.mjs.
import { canParryAttack } from './helpers.js';
import { CONFIG } from './config.js';
import { LESSONS } from './data/lessons.js';
import { COURSE_SAIL, COURSE_STEPS } from './data/course.js';
import { ENEMY_BY_ID } from './data/enemies.js';
import { ES, PS } from './states.js';
import { doable, input } from './input.js';
import { events } from './events.js';
import { Enemy } from './enemy.js';
import { reducedMotion } from './visuals.js';
import { hud } from './hud.js';
import { Game } from './game.js';
import { storyCutscene } from './story-cutscene.js';
import { storyChart } from './story-chart.js';
import { storyRun } from './story-run.js';
import { lessons } from './lessons.js';
import { late } from './late.js';
// ============================================================================
// The course (pass 313): level 0's steps on straw dummies, each waiting for the player to do its move
// ============================================================================
// Aleix, 2026-12-04: "Rebuild the tutorial, make it one static small arena, and teach everything with dummies, make sure
// the player performs the key action for each step." A level with `course: true` (Gull Rock) runs COURSE_STEPS
// (js/data/course.js) in order: the step's card (the lesson card, #lesson, its keys from the live bindings for keyboard,
// pad or touch), and nothing moves on until the player has done the move. A done step holds its seal for
// CONFIG.course.done s, then the next shows. In a step that `swings` ('blue', 'red' or 'mixed'), the straw dummy nearest
// the player within its blow's reach swings that colour at them every CONFIG.course.gap s (the dummies are rooted training foes that swing only when told,
// js/levels/gull-rock.js). The last step done, the level is won (`levelComplete`: js/story-run.js turns the camera to her helm (pass 455: no scene)
// and opens the helm, and the boat sails to Corvel). Then one last card (COURSE_SAIL) says where to go, until her helm is taken.
//
// Played alone: online the server owns the dummies, so a party starts past the course (js/story-run.js `together`).
// Progress is kept through a death or a restart of the same visit (the story run), and starts over on a new one.
const course = (() => {
  const C = () => CONFIG.course, $ = id => document.getElementById(id);
  let run = null;   // { visit, i, t (the step's scratch), done (s left of its seal), swingT, far, over }
  const online = () => typeof late.multiplayer !== 'undefined' && late.multiplayer.active();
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
    if (!run.over) begin(g, run.i);   // a course done stays done: a death or restart after it brings back no step and no foe
  }
  // A step the player can do: its keys bound (pass 410: a retired move's step is passed over, unseen) and not a `stub`, a
  // lesson whose move another pass has still to land (pass 422: the combo's takedown, pass 420).
  const live = S => !S.stub && doable(cardOf(S).keys);
  function begin(g, i) {
    while (i + 1 < COURSE_STEPS.length && !live(COURSE_STEPS[i])) i++;
    run.i = i; run.t = scratch(); run.done = 0; run.swingT = 0; run.far = 0; run.hint = ''; run.hintT = 0; run.blows = 0;
    const S = COURSE_STEPS[i], p = g.player;
    if (!live(S)) { run.over = true; events.emit('courseDone', {}); events.emit('levelComplete'); return; }   // the last steps retired or stubs: the course ends here, the player left as he was (no card for them, not one frame)
    for (const e of dummies(g)) { e.hp = e.def.hp; e.cracks = 0; e.posture = 0; }   // whole again for each step
    if (p && p.alive()) {
      // (pass 430) a fresh bar first (the last step's grey, held through its seal, goes); a `grey` step's wound shows whole
      // as grey to win back, any other's as health plainly lost (the takedown's: its heal is what that step shows)
      p.refill();
      if (S.hurt) { p.hp = p.lastHp = Math.round(p.maxHp * S.hurt); if (!S.grey) p.rallyHp = p.hp; }
    }
  }
  // (pass 422) A step with a `foe`: the level's `courseFoe`, a real foe of the crowd, comes into the yard for it, and
  // again whenever he is missing while it shows (a death or a restart rebuilds the level's foes after `reset`). He fights
  // as he would anywhere; the course only keeps him on his feet until the step's own move downs him.
  function foeIn(g) {
    if (run.foe && run.foe.alive() && g.enemies.includes(run.foe)) return;
    const F = g.level.courseFoe;
    // `onlyFinisher`: no plain blow or counter empties his bar before the combo is full (a thug falls to a few)
    run.foe = g.onRoad(new Enemy({ ...ENEMY_BY_ID[F.enemy], onlyFinisher: true }, { ...g.spawnSpec(F, 'sentry'), key: 'course-foe' }));
    run.foeHp = run.foe.hp;
    g.enemies.push(run.foe);
  }
  function seal() {
    if (!run || run.over || run.done > 0) return;
    run.done = C().done;
    events.emit('courseStep', { step: COURSE_STEPS[run.i].id, i: run.i });
  }
  // The blow a step's dummy swings (`swings`): its blue one, its red one, or (`mixed`) one or the other, never the same
  // colour more than twice running so both keep coming.
  const blowOf = (e, S) => {
    const A = e.def.attacks, blue = A.find(a => canParryAttack(a)) || A[0], red = A.find(a => !canParryAttack(a)) || A[0];
    if (S.swings === 'red') return red;
    if (S.swings !== 'mixed') return blue;
    const last = run.lastRed, pick = run.same >= 2 ? !last : Math.random() < 0.5;
    run.same = pick === last ? (run.same || 0) + 1 : 1; run.lastRed = pick;
    return pick ? red : blue;
  };
  // How far the step's blows reach: the shorter of its colours', so a player it swings at stands in reach of either.
  const reachOf = (e, S) => Math.min(...e.def.attacks.filter(a => S.swings === 'mixed' || canParryAttack(a) === (S.swings !== 'red')).map(a => a.box ? a.box.fwd + a.box.d / 2 : a.range));
  function swingAt(e, p, S) {
    if (e.state !== ES.IDLE) return false;
    e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
    e.beginAttack(blowOf(e, S));
    run.blows++;
    return true;
  }
  // One fixed step (Game.update, after the player and the enemies).
  function update(g, dt) {
    if (!run || !owns(g) || !step()) return;
    const p = g.player, S = step();
    if (!p || !p.alive() || g.mode !== 'play') return;
    if (typeof storyCutscene !== 'undefined' && storyCutscene.active) return;
    if (run.done > 0) {
      // (pass 430) a done step's grey holds until the next step begins: the rally step closes on the first blow that wins
      // health back, and grey left to drain under its seal read as health lost (the fresh reader)
      if (p.rally > 0) p.rallyHold = Math.max(p.rallyHold, 2 * dt);
      if ((run.done -= dt) > 0) return;
      if (run.i + 1 < COURSE_STEPS.length) begin(g, run.i + 1);
      else { run.over = true; events.emit('courseDone', {}); events.emit('levelComplete'); }
      return;
    }
    if (!live(S)) { run.over = true; events.emit('courseDone', {}); events.emit('levelComplete'); return; }   // the last step retired (begin)
    const t = run.t;
    if (p.state !== PS.ROLL) t.dist += Math.hypot(p.x - p.px, p.z - p.pz);
    // A dummy's blows never end the course; a step's own wound (`hurt`) stays, never lower than the floor.
    if (p.hp < p.maxHp * C().floor) p.hp = S.hurt ? Math.round(p.maxHp * C().floor) : p.maxHp;
    if (S.foe) foeIn(g);
    if (S.foe && run.foe && run.foe.alive() && run.foe.state !== ES.EXECUTED) run.foe.hp = run.foeHp;   // whole again each step: no blow alone downs him
    // (pass 422) a counter still reels a dummy (`crackable`), but its guard never cracks through: no Finishing Blow takes
    // the player out of a drill that is about the colours
    for (const e of dummies(g)) e.cracks = 0;
    if (S.swings) {
      // A dummy whose blow reaches the player: its hit box's far edge (js/data/enemies.js `box`), not its listed range.
      // (pass 422) Only one the camera shows (within `view` rad of straight ahead): a blow swung from behind the player
      // hides its sign, the thing the step teaches (the blind reader: "I'd have to guess which dummy is attacking").
      // (pass 430) Seen from the camera, not from the player: Game.screenAngle is the bearing from the player, so a dummy
      // right beside him, plain on screen, read as behind and never swung (the fresh judge, told "Face the dummy" with the
      // dummy at his elbow, stood a dozen tries).
      let near = null, nd = Infinity, behind = false;
      const cam = g.cam, fx = cam.look.x - cam.pos.x, fz = cam.look.z - cam.pos.z;
      for (const e of dummies(g)) {
        const reach = reachOf(e, S) + p.radius, d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d > reach || d >= nd) continue;
        const dx = e.x - cam.pos.x, dz = e.z - cam.pos.z;
        if (Math.abs(Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz)) > C().view) { behind = true; continue; }
        near = e; nd = d;
      }
      run.far = near ? 0 : run.far + dt;
      if (run.far >= C().farHint) { t.hint = behind ? 'Walk to a dummy you can see' : 'Step up to a dummy'; run.far = -C().farHint; }
      run.swingT = near && near.state === ES.IDLE ? run.swingT + dt : 0;   // `gap` s of the dummy at rest between blows
      if (near && run.swingT >= C().gap && swingAt(near, p, S)) run.swingT = 0;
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
  // (pass 430) The line under the card: a hint while it lasts, else the step's count so far (`t.count`, "2 of 3"), kept
  // while the step is open (the fresh judge read the count timing out as his progress lost).
  const line = () => run.hintT > 0 ? run.hint : (run.t && run.t.count) || '';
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
    const sig = on ? `${sail ? 'sail' : run.i}|${device}|${input.bindings}|${!sail && run.done > 0}|${!sail ? line() : ''}|${still}` : '';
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
        if (fresh) lessons.restartAnim(box);
      }
      box.classList.toggle('done', !sail && run.done > 0);
      $('lessonHint').textContent = !sail ? line() : '';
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
    live: () => COURSE_STEPS.filter(live).map(s => s.id),   // the steps a player meets (no retired move, no stub)
    jump(i) { if (run) { run.over = false; begin(Game, i); } },   // tests and tools: start that step now
  };
})();

late.register({ get course() { return course; } });
export { course };
