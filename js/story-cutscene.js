'use strict';
// ============================================================================
// The Story frame's cutscene player (PLAN S2; js/story-run.js starts it)
// ============================================================================
// A cutscene is a level's data (`story.cutscenes`, js/levels/story-greybox.js): a few shots, each a camera moving from
// one point to another while it looks at a third, eased, with an optional caption. The world holds while it plays (the
// Story run stops the step), the HUD and the touch controls hide, and black bars frame it. The first viewing on this
// device plays to its end; later ones show a skip cap and end on Enter, Space, a click or tap, or an attack, dodge or
// jump press. Esc pauses, as anywhere (the browser gives it to pointer lock, which opens the pause menu).
// (pass 283, Aleix's note 13: "smoothly transition the camera ... no cuts, smooth camera movement") Watched to its end, its
// camera glides from its last shot to the play camera behind the player (CONFIG.storyRun.glide s, the bars drawing back),
// the player already where the scene leaves them (`then`: `at`, and facing `yaw` or its `goal`, the objective, which
// js/story-goal.js marks with a small glow); then control is back. A skip snaps there at once.
// (pass 310c, Aleix: "All camera transitions should move from the player, smoothly, and return to the player, smoothly")
// It starts the same way: its first shot is reached from the play camera behind the player, eased over the first
// CONFIG.storyRun.glide s of it (at most most of that shot), so no scene opens on a cut either.
const storyCutscene = (() => {
  const S = () => CONFIG.storyRun;
  let cur = null;   // { def, shot, t, skippable, onEnd }
  let seen = null;  // ids of the cutscenes watched to their end on this device
  let overlay = null;
  const SKIPPERS = ['light', 'heavy', 'roll', 'jump'];
  const v3 = (a, b, k, out) => out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
  const ease = k => k * k * (3 - 2 * k);
  // A glide between two camera poses: the position along the line, the view turned on the shortest arc (its look point
  // at a blended distance), so it never whips round when the two look points pass near the camera. No allocation.
  const dA = new THREE.Vector3(), dB = new THREE.Vector3(), fullQ = new THREE.Quaternion(), turnQ = new THREE.Quaternion(), noTurn = new THREE.Quaternion();
  function blend(posA, lookA, posB, lookB, k, outPos, outLook) {
    dA.subVectors(lookA, posA); dB.subVectors(lookB, posB);
    const la = dA.length() || 1, lb = dB.length() || 1;
    dA.divideScalar(la); dB.divideScalar(lb);
    fullQ.setFromUnitVectors(dA, dB); turnQ.slerpQuaternions(noTurn, fullQ, k);
    dA.applyQuaternion(turnQ).multiplyScalar(la + (lb - la) * k);
    outPos.lerpVectors(posA, posB, k); outLook.addVectors(outPos, dA);
  }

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
      #storyCut.out .skip{display:none}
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
    overlay = { root, line: root.querySelector('.line'), skip: root.querySelector('.skip'), bars: [...root.querySelectorAll('.bar')] };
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
    o.root.classList.toggle('on', on); o.root.classList.remove('out');
    for (const b of o.bars) b.style.height = '';
    if (typeof hud !== 'undefined') hud.root.classList.toggle('hidden', on);
    if (!on) o.line.textContent = '';
  }
  // `then`: where the player stands when it ends (`at`, walked on during the cut; else where they are), facing `yaw`, or
  // else its `goal` [x, y, z]; then the play camera behind them.
  function placeThen(def) {
    const P = Game.player, then = def.then;
    if (P && then && P.alive()) {
      if (then.at) {   // onto a floor up to a step above (a gangway's head); none found keeps the height
        P.x = P.px = then.at[0]; P.z = P.pz = then.at[1];
        const y = world.floorY(P.x, P.z, P.y + 2); if (Number.isFinite(y)) P.y = P.py = y;
      }
      const yaw = then.yaw ?? (then.goal ? Math.atan2(then.goal[0] - P.x, then.goal[2] - P.z) : P.yaw);
      P.yaw = P.pyaw = yaw; P.vx = P.vz = 0;
    }
    if (P) { Game.cam.yaw = P.yaw; Game.updateCamera(0, true); }
  }
  function finish(skipped) {
    const c = cur;
    if (!c) return;
    cur = null;
    if (!skipped) markSeen(c.def.id);
    show(false);
    input.clear();   // the press that skipped it does nothing in play
    placeThen(c.def);
    if (Game.player) { Game.cam.prevPos.copy(Game.cam.pos); Game.cam.prevLook.copy(Game.cam.look); }
    events.emit('cutsceneEnd', { id: c.def.id, skipped, goal: c.def.then && c.def.then.goal || null });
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
    // `glide: false`: it ends on its last shot (the sail out, which fades to the next level).
    play(def, { onEnd, glide = true } = {}) {
      if (cur) finish(true);
      cur = { def, shot: 0, t: 0, skippable: readSeen().has(def.id), onEnd, glide: glide ? 0 : -1, from: null, to: null, lead: null };
      const c = Game.cam, P = Game.player;
      if (P && P.alive()) {   // the glide in starts at the play camera; one left elsewhere (a level just loaded) is put behind the player first
        if (Math.hypot(c.look.x - P.x, c.look.z - P.z) > 12) { c.yaw = P.yaw; Game.updateCamera(0, true); }
        cur.lead = { pos: c.pos.clone(), look: c.look.clone(), time: Math.min(S().glide, def.shots[0].time * 0.8) };
      }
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
      if (cur.shot === 0 && cur.lead && cur.t < cur.lead.time) {   // the glide in from the play camera
        blend(cur.lead.pos, cur.lead.look, c.pos, c.look, ease(cur.t / cur.lead.time), c.pos, c.look);
      }
      const line = s.line || '';
      if (overlay.line.textContent !== line) overlay.line.textContent = line;
    },
    get gliding() { return !!cur && !!cur.from; },
    // One fixed step: the shot advances; a new shot is a cut (no blend); after the last, the glide. True while it plays.
    step(dt) {
      if (!cur) return false;
      const c = Game.cam;
      c.prevPos.copy(c.pos); c.prevLook.copy(c.look);
      if (cur.skippable) for (const a of SKIPPERS) if (input.peek(a)) { this.skip(); return false; }
      if (cur.from) {   // the glide back: from the last shot's camera to the play camera's, eased
        cur.glide += dt;
        const k = ease(clamp(cur.glide / S().glide, 0, 1));
        blend(cur.from.pos, cur.from.look, cur.to.pos, cur.to.look, k, c.pos, c.look);
        const bar = `${(11 * (1 - k)).toFixed(2)}vh`;   // the bars draw back with it, on the game's clock (a pause holds both)
        for (const b of overlay.bars) b.style.height = bar;
        if (cur.glide >= S().glide) { finish(false); return false; }
        return true;
      }
      cur.t += dt;
      let s = cur.def.shots[cur.shot];
      if (cur.t >= s.time) {
        cur.t -= s.time; cur.shot++;
        if (cur.shot >= cur.def.shots.length) {
          if (cur.glide < 0 || !Game.player || !Game.player.alive()) { finish(false); return false; }
          cur.shot = cur.def.shots.length - 1;   // held on the last shot while it glides
          const from = { pos: c.pos.clone(), look: c.look.clone() };
          placeThen(cur.def);   // the player where it leaves them; the play camera's pose behind them
          cur.to = { pos: c.pos.clone(), look: c.look.clone() }; cur.from = from;
          c.pos.copy(from.pos); c.look.copy(from.look); c.prevPos.copy(c.pos); c.prevLook.copy(c.look);
          overlay.line.textContent = '';
          overlay.root.classList.add('out');
          return true;
        }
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
    // The whole cutscene's length in s, its glide back to play included (`glide: false`: without).
    length: (def, glide = true) => def.shots.reduce((n, s) => n + s.time, 0) + (glide ? S().glide : 0),
  };
  return api;
})();
