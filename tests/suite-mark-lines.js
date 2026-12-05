'use strict';
// ============================================================================
// The marks over a foe, each explained once where it first shows (pass 362, js/mark-lines.js; Aleix's note 6 of
// docs/story/aleix-play-2026-12-05.md: "What is the door's enemy 3 icons above his head? I got confused")
// ============================================================================
// `await __arena.tests.run('Mark lines')`. Each test keeps the player's own known marks and Lessons option.
(function () {
  const A = window.__arena, { Game, CONFIG } = A, { sim, expect, test } = A.tests;
  const K = CONFIG.VISUALS.markLines;
  function aside(fn) {
    let kept = null; try { kept = localStorage.getItem(K.storageKey); } catch (e) { /* none */ }
    const lessonsWas = settings.lessons;
    try { settings.lessons = true; markLines.forget(); fn(); }
    finally {
      settings.lessons = lessonsWas; sim.clearEnemies(); Game.setLock(null);
      markLines.forget();
      try { if (kept === null) localStorage.removeItem(K.storageKey); else localStorage.setItem(K.storageKey, kept); } catch (e) { /* none */ }
      markLines.reload();
    }
  }
  const frames = s => { for (let i = 0, n = Math.round(s / CONFIG.step); i < n; i++) { sim.step(1); Game.render(1, CONFIG.step); } };
  function arena() { Game.startLevel('test-crowd'); sim.begin(); sim.clearEnemies(); sim.place(20, 0); Game.loading = 0; return Game.player; }
  const still = e => { e.notice = 0; e.setState(ES.CHASE); e.cooldown = 99; e.punish = () => null; e.hp = 1e6; };

  test('Mark lines: every mark drawn over a Corvel foe has a short plain line', () => {
    for (const k of ['lock', 'door', 'shout', 'rallied']) expect.ok(typeof MARK_LINES[k] === 'string' && MARK_LINES[k].length <= 60, `${k}: "${MARK_LINES[k]}"`);
  });

  test('Mark lines: the door\'s pips get their line the first time they show, once, beside them', () => aside(() => {
    localStorage.setItem(K.storageKey, '["lock"]'); markLines.reload();   // the lock mark already known (the tutorial's)
    // (pass 364) 6 m out, in view: a foe now holds its ground in reach (Enemy.holdsGround), and at 3 m the Brute's pips stood over the frame's top
    const p = arena(), e = sim.spawn('doorBrute', p.x, p.z + 6); still(e); p.yaw = 0; Game.updateCamera(0, true);
    frames(0.3);
    expect.ok(!markLines.shown, `no pips yet, no line (${JSON.stringify(markLines.shown && markLines.shown.kind)}, lock ${!!Game.lock})`);
    e.guardHits = 1; e.blockTime = 0; Game.render(1, CONFIG.step); Game.render(1, CONFIG.step);
    const s = markLines.shown;
    expect.ok(s && s.kind === 'door' && s.text === MARK_LINES.door && s.enemy === e, `the door's line by its pips (${JSON.stringify(s && s.kind)})`);
    const r = $('markLine').getBoundingClientRect();
    expect.ok(r.width > 40 && r.top >= innerHeight * K.top - r.height && r.bottom <= innerHeight, `on screen (${Math.round(r.left)}, ${Math.round(r.top)})`);
    e.guardHits = 0; frames(K.least + 0.2);
    expect.ok(!markLines.shown, 'the pips gone and its time up: the line goes');
    e.guardHits = 2; e.blockTime = 0; Game.render(1, CONFIG.step); Game.render(1, CONFIG.step);
    expect.ok(!markLines.shown && markLines.known.includes('door'), 'shown once: the pips again, no line');
  }));

  test('Mark lines: the lock mark\'s line, and a foe\'s own mark takes its place; off with the Lessons option', () => aside(() => {
    const p = arena(), e = sim.spawn('doorBrute', p.x, p.z + 3); still(e);
    e.x = p.x; e.z = p.z + 6; e.px = e.x; e.pz = e.z; p.yaw = 0; Game.setLock(e); Game.updateCamera(0, true); frames(0.5);
    expect.ok(markLines.shown && markLines.shown.kind === 'lock', `locked on: its line (${JSON.stringify(markLines.shown && markLines.shown.kind)})`);
    e.guardHits = 1; e.blockTime = 0; Game.render(1, CONFIG.step); Game.render(1, CONFIG.step);
    expect.ok(markLines.shown && markLines.shown.kind === 'door', 'the pips show: the door\'s line takes over');
    markLines.forget(); settings.lessons = false; Game.render(1, CONFIG.step);
    expect.ok(!markLines.shown, 'Lessons off: no line');
  }));
})();
