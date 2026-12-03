'use strict';
// ============================================================================
// The Story frame's cutscene player (PLAN S2; js/story-run.js starts it)
// ============================================================================
// A cutscene is a level's data (`story.cutscenes`, js/levels/story-greybox.js): a few shots, each a camera moving from
// one point to another while it looks at a third, eased, with an optional caption. The world holds while it plays (the
// Story run stops the step), the HUD and the touch controls hide, and black bars frame it. The first viewing on this
// device plays to its end; later ones show a skip cap and end on Enter, Space, a click or tap, or an attack, dodge or
// jump press. Esc pauses, as anywhere (the browser gives it to pointer lock, which opens the pause menu). When it ends, control is back at once: the camera snaps behind the player and the next
// step plays.
const storyCutscene = (() => {
  const S = () => CONFIG.storyRun;
  let cur = null;   // { def, shot, t, skippable, onEnd }
  let seen = null;  // ids of the cutscenes watched to their end on this device
  let overlay = null;
  const SKIPPERS = ['light', 'heavy', 'roll', 'jump'];
  const v3 = (a, b, k, out) => out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
  const ease = k => k * k * (3 - 2 * k);

  function readSeen() {
    if (seen) return seen;
    seen = new Set();
    try { const raw = JSON.parse(localStorage.getItem(S().seenKey) || '[]'); if (Array.isArray(raw)) for (const id of raw) if (typeof id === 'string') seen.add(id); }
    catch (err) { /* blocked or broken storage: nothing seen yet */ }
    return seen;
  }
  function markSeen(id) {
    readSeen().add(id);
    try { localStorage.setItem(S().seenKey, JSON.stringify([...seen])); } catch (err) { /* kept for this session only */ }
  }

  function build() {
    if (overlay) return overlay;
    const style = document.createElement('style');
    style.textContent = `#storyCut{position:fixed;inset:0;z-index:7;pointer-events:none;display:none}
      #storyCut.on{display:block}
      #storyCut .bar{position:absolute;left:0;right:0;height:11vh;background:#000}
      #storyCut .bar.top{top:0} #storyCut .bar.bottom{bottom:0}
      #storyCut .line{position:absolute;left:0;right:0;bottom:calc(11vh + 18px);margin:0 auto;max-width:min(880px,90vw);padding:0 16px;
        text-align:center;font:400 clamp(19px,2.3vw,27px)/1.35 var(--ui-display);color:var(--ui-ink);text-shadow:0 2px 6px #000,0 0 2px #000;text-wrap:balance}
      #storyCut .skip{position:absolute;right:clamp(16px,3vw,40px);bottom:calc((11vh - 32px) / 2);display:none;align-items:center;gap:10px;margin:0;
        font:500 var(--ui-size-text)/1 var(--ui-text);color:var(--ui-muted);background:transparent;border:0;padding:0}
      #storyCut .skip.on{display:flex}
      #storyCut .skip.on{pointer-events:auto;cursor:pointer}
      html.touch #storyCut .skip{min-height:44px;padding:0 18px;border:1px solid var(--ui-line);color:var(--ui-ink)}
      html.touch #storyCut .skip .ui-key{display:none}`;
    document.head.appendChild(style);
    const root = document.createElement('div');
    root.id = 'storyCut';
    root.innerHTML = '<div class="bar top"></div><div class="bar bottom"></div><p class="line" aria-live="polite"></p>'
      + '<button type="button" class="skip"><span class="ui-key">Enter</span><span>Skip</span></button>';
    document.body.appendChild(root);
    overlay = { root, line: root.querySelector('.line'), skip: root.querySelector('.skip') };
    overlay.skip.addEventListener('click', ev => { ev.preventDefault(); api.skip(); });
    return overlay;
  }

  // Keys first, before the game's own handler: a skippable cutscene ends.
  window.addEventListener('keydown', ev => {
    if (!cur || Game.mode !== 'play' || ev.defaultPrevented) return;   // pause over it keeps its keys
    if (ev.code === 'Enter' || ev.code === 'Space' || ev.code === 'KeyJ') {
      if (!cur.skippable) return;   // a first viewing: Esc pauses as anywhere
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (!ev.repeat) api.skip();
    }
  }, true);

  function show(on) {
    const o = build();
    o.root.classList.toggle('on', on);
    if (typeof hud !== 'undefined') hud.root.classList.toggle('hidden', on);
    if (!on) o.line.textContent = '';
  }
  function finish(skipped) {
    const c = cur;
    if (!c) return;
    cur = null;
    if (!skipped) markSeen(c.def.id);
    show(false);
    input.clear();   // the press that skipped it does nothing in play
    const P = Game.player, then = c.def.then;
    if (P && then && P.alive()) {   // `then`: where the player stands when it ends (walked on during the cut), facing `yaw`
      P.x = P.px = then.at[0]; P.z = P.pz = then.at[1]; P.y = P.py = world.floorY(P.x, P.z, P.y); P.yaw = P.pyaw = then.yaw;
      P.vx = P.vz = 0;
    }
    if (Game.player) { Game.cam.yaw = Game.player.yaw; Game.updateCamera(0, true); Game.cam.prevPos.copy(Game.cam.pos); Game.cam.prevLook.copy(Game.cam.look); }
    events.emit('cutsceneEnd', { id: c.def.id, skipped });
    if (c.onEnd) c.onEnd(skipped);
  }

  const api = {
    get active() { return !!cur; },
    get skippable() { return !!cur && cur.skippable; },
    get id() { return cur ? cur.def.id : null; },
    get def() { return cur ? cur.def : null; },
    get shot() { return cur ? cur.shot : -1; },   // the shot playing and its time in s (js/story-run.js moves a cast by them)
    get shotTime() { return cur ? cur.t : 0; },
    seen(id) { return readSeen().has(id); },
    forget() { seen = new Set(); try { localStorage.removeItem(S().seenKey); } catch (err) { /* nothing kept */ } },
    play(def, { onEnd } = {}) {
      if (cur) finish(true);
      cur = { def, shot: 0, t: 0, skippable: readSeen().has(def.id), onEnd };
      input.clear();   // a press made before it never skips it
      const o = build();
      o.skip.classList.toggle('on', cur.skippable);
      show(true);
      this.pose(0);
      Game.cam.prevPos.copy(Game.cam.pos); Game.cam.prevLook.copy(Game.cam.look);
      events.emit('cutsceneStart', { id: def.id, skippable: cur.skippable });
      return true;
    },
    // The camera for the current shot at its `t`, and its caption.
    pose() {
      const s = cur.def.shots[cur.shot], k = ease(clamp(cur.t / s.time, 0, 1)), c = Game.cam;
      v3(s.from, s.to, k, c.pos);
      v3(s.look, s.lookTo || s.look, k, c.look);
      const line = s.line || '';
      if (overlay.line.textContent !== line) overlay.line.textContent = line;
    },
    // One fixed step: the shot advances; a new shot is a cut (no blend). Returns true while it plays.
    step(dt) {
      if (!cur) return false;
      const c = Game.cam;
      c.prevPos.copy(c.pos); c.prevLook.copy(c.look);
      if (cur.skippable) for (const a of SKIPPERS) if (input.peek(a)) { this.skip(); return false; }
      cur.t += dt;
      let s = cur.def.shots[cur.shot];
      if (cur.t >= s.time) {
        cur.t -= s.time; cur.shot++;
        if (cur.shot >= cur.def.shots.length) { finish(false); return false; }
        s = cur.def.shots[cur.shot];
        this.pose();
        c.prevPos.copy(c.pos); c.prevLook.copy(c.look);   // a cut: no blur between the shots
        return true;
      }
      this.pose();
      return true;
    },
    skip() { if (cur && cur.skippable) { finish(true); return true; } return false; },
    // Ends it at once, watched or not (leaving the level, a test).
    stop() { if (cur) { const c = cur; cur = null; show(false); events.emit('cutsceneEnd', { id: c.def.id, skipped: true, stopped: true }); if (c.onEnd) c.onEnd(true); } },
    // The whole cutscene's length in s.
    length: def => def.shots.reduce((n, s) => n + s.time, 0),
  };
  return api;
})();
