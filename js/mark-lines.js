'use strict';
// ============================================================================
// The marks over a foe, each explained once (pass 362; drawing only)
// ============================================================================
// Aleix's note 6 (docs/story/aleix-play-2026-12-05.md): "What is the door's enemy 3 icons above his head? I got confused
// playing it." Every mark drawn over a foe (the lock mark, and the ones js/foe-kit-fx.js notes as it draws them: the
// door's pips, Odo's shout, a rallied crewmate's chevrons) has a short plain line in MARK_LINES (js/data/lessons.js).
// The first time a mark shows, its line stands beside it, on the camera's right at the mark's height, for at least
// VIS.markLines.least s and at most `hold` s (gone sooner only if the foe dies), one line at a time (a foe's own mark
// takes over from the lock mark's line); then that mark is
// known and never explained again (kept per player, every access wrapped). The Lessons option turns them off, and
// "Show lessons again" brings them back. It never touches the game: the server never loads it.
const markLines = (() => {
  const K = () => VIS.markLines;
  const known = new Set();
  function load() {
    known.clear();
    try { for (const k of JSON.parse(localStorage.getItem(K().storageKey) || '[]')) if (k in MARK_LINES) known.add(k); } catch (e) { /* none known */ }
  }
  load();
  const keep = () => { try { localStorage.setItem(K().storageKey, JSON.stringify([...known])); } catch (e) { /* this window keeps none */ } };
  let el = null, cur = null;   // cur: { kind, e, y, t } the line on screen
  const v = new THREE.Vector3(), right = new THREE.Vector3();
  // Level 0's course card is the one teacher there (its LOCK ON card names the lock mark: known once it is done).
  events.on('courseStep', d => { if (d.step === 'lock' && !known.has('lock')) { known.add('lock'); keep(); } });
  const quiet = g => (typeof course !== 'undefined' && course.owns(g)) || !g.player || !g.player.alive() || g.mode !== 'play' || g.loading > 0 || settings.lessons === false
    || (typeof hud !== 'undefined' && hud.helpOpen()) || (typeof storyCutscene !== 'undefined' && storyCutscene.active);
  // The first mark on screen now whose line has not been shown (foes' own marks before the lock mark).
  function fresh(g) {
    if (typeof foeKitFx !== 'undefined') {
      const list = foeKitFx.marks();
      for (let i = 0; i < foeKitFx.nMarks; i++) { const m = list[i]; if (!known.has(m.kind) && m.kind in MARK_LINES) return m; }
    }
    const L = g.lock;
    if (L && L.alive() && !known.has('lock')) { lockMark.e = L; lockMark.y = L.y + overheadY(L) + CONFIG.lock.markerGap; return lockMark; }
    return null;
  }
  const lockMark = { e: null, kind: 'lock', y: 0 };
  function hide() { if (el) el.classList.remove('show'); }
  function draw(g) {
    if (!el) { el = document.getElementById('markLine'); if (!el) return; }
    const dt = g.renderDt || 0;
    if (quiet(g)) { hide(); return; }
    // a foe's own mark first shown while the lock mark's line stands takes its place (the lock's is the least news)
    if (cur && cur.kind === 'lock') { const m = fresh(g); if (m && m.kind !== 'lock') cur = null; }
    if (!cur) {
      const m = fresh(g);
      if (!m) return;
      cur = { kind: m.kind, e: m.e, y: m.y, t: 0, seen: false };
      el.textContent = MARK_LINES[m.kind]; el.dataset.kind = m.kind;
    } else {
      cur.t += dt;
      // follow the mark while it still shows (its height may bob), then keep the last place
      if (cur.kind === 'lock' && g.lock === cur.e) cur.y = cur.e.y + overheadY(cur.e) + CONFIG.lock.markerGap;
      let still = cur.kind === 'lock' && g.lock === cur.e;
      if (typeof foeKitFx !== 'undefined') { const list = foeKitFx.marks(); for (let i = 0; i < foeKitFx.nMarks; i++) if (list[i].e === cur.e && list[i].kind === cur.kind) { cur.y = list[i].y; still = true; } }
      if (!cur.e.alive() || cur.t >= K().hold || (cur.t >= K().least && !still)) { cur = null; hide(); return; }
    }
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    const q = cur.e.rig ? cur.e.rig.root.position : cur.e;
    v.set(q.x + right.x * K().side, cur.y, q.z + right.z * K().side).project(camera);
    // off screen: a line not yet seen waits for a mark in view (known only once it is drawn on screen)
    if (v.z < -1 || v.z >= 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) { if (!cur.seen) cur = null; hide(); return; }
    if (!cur.seen) { cur.seen = true; known.add(cur.kind); keep(); }   // shown once: known from its first frame on screen
    const w = window.innerWidth, h = window.innerHeight, s = (typeof hud !== 'undefined' && hud.scale) || 1;
    // kept clear of the top bars (the boss's, the player's) and the screen's edges
    const x = Math.min((v.x + 1) / 2 * w, w - 280 * s), y = clamp((1 - v.y) / 2 * h, h * K().top, h * (1 - K().top));
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(0, -50%) scale(${s})`;
    el.classList.add('show');
  }
  Game.renderHooks.push(draw);
  visuals.hooks.stage.push(() => { cur = null; hide(); });   // a new level: no line left over from the last
  return {
    forget() { known.clear(); keep(); cur = null; hide(); },
    reload: load,
    // tests and tools: the line on screen ({ kind, text }) or null, and the marks already explained
    get shown() { return cur && el && el.classList.contains('show') ? { kind: cur.kind, text: el.textContent, enemy: cur.e } : null; },
    get known() { return [...known]; },
  };
})();
