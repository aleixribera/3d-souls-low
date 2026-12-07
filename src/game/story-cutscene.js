// Moved from js/story-cutscene.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { clamp } from './helpers.js';
import { CONFIG } from './config.js';
import { input } from './input.js';
import { events } from './events.js';
import { world } from './world.js';
import { hud } from './hud.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// The Story frame's cutscene player (PLAN S2; js/story-run.js starts it)
// ============================================================================
// A cutscene is a level's data (`story.cutscenes`, js/levels/story-greybox.js): a few shots, each a camera moving from
// one point to another while it looks at a third, eased, with an optional caption. The world holds while it plays (the
// Story run stops the step), the HUD and the touch controls hide, and black bars frame it. The first viewing on this
// device shows the skip cap too (pass 455, STORY.md "How it is told": every scene skippable) and ends on a deliberate skip
// only: Enter, the interact key or button, or a click or tap on the cap, so a strike mashed as it starts never eats it;
// later ones also end on Space or an attack, dodge or jump press. Esc pauses, as anywhere (the browser gives it to
// pointer lock, which opens the pause menu).
// (pass 283, Aleix's note 13: "smoothly transition the camera ... no cuts, smooth camera movement") Watched to its end, its
// camera glides from its last shot to the play camera behind the player (CONFIG.storyRun.glide s, the bars drawing back),
// the player already where the scene leaves them (`then`: `at`, and facing `yaw` or its `goal`, the objective, which
// js/story-goal.js marks with a small glow); then control is back. A skip snaps there at once.
// (pass 310c, Aleix: "All camera transitions should move from the player, smoothly, and return to the player, smoothly")
// It starts the same way: its first shot is reached from the play camera behind the player, eased over the first
// CONFIG.storyRun.glide s of it (at most most of that shot), so no scene opens on a cut either.
// (pass 341, a fresh play: the ending showed neither Brann's fall nor who Gemini is) A shot may stand `around` a zone's
// first fighter, where he is now (fallen or standing): its from, to, look and lookTo are then [side, up, toward the
// player] m from him, fixed as the scene starts (js/story-run.js plays his fall at `fall` of its speed through it). A shot
// may `glideIn` (s) from where the shot before it ended instead of cutting, and carry a `title`, a name over the scene.
const storyCutscene = (() => {
  const S = () => CONFIG.storyRun;
  let cur = null;   // { def, shot, t, seen (watched before: any skip press ends it), onEnd }
  let seen = null;  // ids of the cutscenes watched to their end on this device
  let overlay = null;
  const SKIPPERS = ['light', 'heavy', 'roll', 'jump'];   // a scene seen before also ends on these; any scene on 'interact'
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

  // (pass 343, the fresh play's frames: Brann's scene opened on the gangway's rail, filling the screen) A glide is kept
  // clear of the world as the play camera is (js/game-view.js boomFit, rails counted): the camera rides a boom from an
  // anchor that slides from the player's head to the shot's camera (in) or back (out), the boom being the play camera's
  // own offset from his head, shrinking to nothing at the shot's end of the glide. The boom's fitted share eases (a
  // critically damped spring, in fast and out slowly, CONFIG.camera.boom) and never passes the hard margin, so a wall
  // coming between them pulls the camera in front of it, as in play. A shot's own camera is the level's to place.
  const shotV = new THREE.Vector3();
  // `first`: the glide in's first step, from the camera where it stands (no jump), held only by the hard margin. `land`
  // (0..1, the glide back's last stretch): the share it must have regained, so it lands on the play camera (which fits).
  function clearGlide(c, ax, ay, az, ox, oy, oz, dt, first, land = 0) {
    if (!world.solids) return;   // room levels only (the arena's camera has its own walls)
    const B = CONFIG.camera.boom;
    // an anchor inside something (a shot's camera behind a wall the level placed it past) holds the line as it is
    const free = Game.boomFit(ax, ay, az, 0, 0, 0, 0) >= 1;
    const want = free ? Math.max(0, Game.boomFit(ax, ay, az, ox, oy, oz)) : 1, hard = free ? Math.max(0, Game.boomFit(ax, ay, az, ox, oy, oz, B.hardMargin)) : 1;
    if (first || cur.fit === undefined) { cur.fit = 1; cur.fitV = 0; }
    else { const w = want < cur.fit ? B.inRate : B.outRate; cur.fitV += (w * w * (want - cur.fit) - 2 * w * cur.fitV) * dt; cur.fit = clamp(cur.fit + cur.fitV * dt, 0, 1); }
    if (land > cur.fit) { cur.fit = land; cur.fitV = Math.max(0, cur.fitV); }
    if (cur.fit > hard) { cur.fit = hard; cur.fitV = Math.min(0, cur.fitV); }
    c.pos.set(ax + ox * cur.fit, ay + oy * cur.fit, az + oz * cur.fit);
  }
  // the player's head, where the play camera's boom starts
  function headOf(P, out) { return out.set(P.x, P.y + CONFIG.camera.lookHeight, P.z); }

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
      #storyCut .title{position:absolute;left:0;right:0;bottom:calc(11vh + 64px);margin:0 auto;max-width:90vw;padding:0 16px;text-align:center;
        font:400 clamp(34px,4.6vw,60px)/1.1 var(--ui-display);color:var(--ui-ink);text-shadow:0 3px 10px #000,0 0 3px #000;opacity:0;transition:opacity .45s}
      #storyCut .title.on{opacity:1}
      #storyCut.out .title{opacity:0}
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
    root.innerHTML = '<div class="bar top"></div><div class="bar bottom"></div><h2 class="title" aria-live="polite"></h2><p class="line" aria-live="polite"></p>'
      + '<button type="button" class="skip" tabindex="-1"><span class="ui-key">Enter</span><span>Skip</span></button>';
    document.body.appendChild(root);
    overlay = { root, line: root.querySelector('.line'), title: root.querySelector('.title'), skip: root.querySelector('.skip'), bars: [...root.querySelectorAll('.bar')] };
    overlay.skip.addEventListener('click', ev => { ev.preventDefault(); ev.currentTarget.blur(); api.skip(); });   // never kept focused: Space on a first viewing must not click it
    return overlay;
  }

  // Keys first, before the game's own handler: a skippable cutscene ends.
  window.addEventListener('keydown', ev => {
    if (!cur || Game.mode !== 'play' || ev.defaultPrevented) return;   // pause over it keeps its keys
    if (ev.code === 'Enter' || ev.code === 'Space' || ev.code === 'KeyJ') {
      if (ev.code !== 'Enter' && !cur.seen) return;   // a first viewing ends on Enter alone (a strike or a jump plays on)
      ev.preventDefault(); ev.stopImmediatePropagation();
      if (!ev.repeat) api.skip();
    }
  }, true);

  function show(on) {
    const o = build();
    o.root.classList.toggle('on', on); o.root.classList.remove('out');
    for (const b of o.bars) b.style.height = '';
    if (typeof hud !== 'undefined') hud.root.classList.toggle('hidden', on);
    if (!on) { o.line.textContent = ''; o.title.textContent = ''; o.title.classList.remove('on'); }
  }
  // Its shots placed in the world: one `around` a zone's first fighter is turned to face the player from him, as he is now.
  function placed(def) {
    if (!def.shots.some(s => s.around)) return def;
    return { ...def, shots: def.shots.map(s => {
      if (!s.around) return s;
      const z = Game.zones.find(q => q.id === s.around), e = z && (z.actors[0] || (z.members[0] && z.members[0].spawn)), P = Game.player;
      if (!e) return s;
      let fx = P ? P.x - e.x : 0, fz = P ? P.z - e.z : 0, l = Math.hypot(fx, fz);
      if (l < 0.5) { fx = Math.sin(e.yaw || 0); fz = Math.cos(e.yaw || 0); l = 1; }   // standing on him: the way he faces
      fx /= l; fz /= l;
      const w = o => [e.x + fz * o[0] + fx * o[2], (e.y || 0) + o[1], e.z - fx * o[0] + fz * o[2]];
      return { ...s, from: w(s.from), to: w(s.to), look: w(s.look), ...(s.lookTo ? { lookTo: w(s.lookTo) } : {}) };
    }) };
  }
  // `then`: where the player stands when it ends (`at`, walked on during the cut; else where they are), facing `yaw`, or
  // else its `goal` [x, y, z]; then the play camera behind them.
  function placeThen(def) {
    const P = Game.player, then = def.then;
    if (P && then && P.alive()) {
      if (then.at) {   // onto a floor up to a step above (a gangway's head), or the floor at its height [x, z, y]; none found keeps the height
        P.x = P.px = then.at[0]; P.z = P.pz = then.at[1];
        // (pass 403) Hook Rock's yard scene starts at the stair's foot and sets him 4 m up in the yard: a step's search kept
        // him under the yard's floor, and he fell through the island (tools/island-walk.cjs hookrock)
        const y = world.floorY(P.x, P.z, then.at.length > 2 ? then.at[2] + 0.5 : P.y + 2); if (Number.isFinite(y)) P.y = P.py = y;
      }
      const yaw = then.yaw ?? (then.goal ? Math.atan2(then.goal[0] - P.x, then.goal[2] - P.z) : P.yaw);
      P.yaw = P.pyaw = yaw; P.vx = P.vz = 0;
    }
    // (pass 392) a goal away from the foe locked on lets the lock go: Gull Rock's boat scene ended still locked on a
    // straw dummy, so the lock framed the dummy and dropped the hold on the boat (fresh-play: the camera faced the yard)
    const L = Game.lock;
    if (P && L && then && then.goal && Math.hypot(L.x - then.goal[0], L.z - then.goal[2]) > S().goalLock) Game.setLock(null);
    if (P) { Game.cam.yaw = P.yaw; Game.updateCamera(0, true); }
    if (P && then && then.goal) Game.faceWay({ x: then.goal[0], z: then.goal[2] });   // (pass 361) the camera holds softly on the goal until he goes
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
    get skippable() { return !!cur; },   // (pass 455) every scene, its first viewing too (on a deliberate skip)
    get seenBefore() { return !!cur && cur.seen; },
    get id() { return cur ? cur.def.id : null; },
    get def() { return cur ? cur.def : null; },
    get shot() { return cur ? cur.shot : -1; },   // the shot playing and its time in s (js/story-run.js moves a cast by them)
    get shotTime() { return cur ? cur.t : 0; },
    seen(id) { return readSeen().has(id); },
    forget() { seen = new Set(); try { localStorage.removeItem(S().seenKey); } catch (err) { /* nothing kept */ } },
    // `glide: false`: it ends on its last shot (the sail out, which fades to the next level).
    play(def, { onEnd, glide = true } = {}) {
      if (cur) finish(true);
      def = placed(def);
      cur = { def, shot: 0, t: 0, age: 0, seen: readSeen().has(def.id), onEnd, glide: glide ? 0 : -1, from: null, to: null, lead: null };
      const c = Game.cam, P = Game.player;
      if (P && P.alive()) {   // the glide in starts at the play camera; one left elsewhere (a level just loaded) is put behind the player first
        if (Math.hypot(c.look.x - P.x, c.look.z - P.z) > 12) { c.yaw = P.yaw; Game.updateCamera(0, true); }
        cur.lead = { pos: c.pos.clone(), look: c.look.clone(), head: headOf(P, new THREE.Vector3()), time: Math.min(S().glide, def.shots[0].time * 0.8), shot: 0 };
      }
      input.clear();   // a press made before it never skips it
      const o = build();
      o.skip.classList.add('on');
      show(true);
      this.pose(0);
      Game.cam.prevPos.copy(Game.cam.pos); Game.cam.prevLook.copy(Game.cam.look);
      events.emit('cutsceneStart', { id: def.id, seen: cur.seen });
      return true;
    },
    // The camera for the current shot at its `t`, and its caption.
    pose(dt = 0) {
      const s = cur.def.shots[cur.shot], k = ease(clamp(cur.t / s.time, 0, 1)), c = Game.cam;
      v3(s.from, s.to, k, c.pos);
      v3(s.look, s.lookTo || s.look, k, c.look);
      if (cur.lead && cur.lead.shot === cur.shot && cur.t < cur.lead.time) {   // the glide in from the play camera (or a `glideIn` from the shot before)
        const L = cur.lead, g = ease(cur.t / L.time);
        shotV.copy(c.pos);
        blend(L.pos, L.look, c.pos, c.look, g, c.pos, c.look);
        if (L.head) clearGlide(c, L.head.x + (shotV.x - L.head.x) * g, L.head.y + (shotV.y - L.head.y) * g, L.head.z + (shotV.z - L.head.z) * g,   // a glideIn runs between the level's own shots
          (L.pos.x - L.head.x) * (1 - g), (L.pos.y - L.head.y) * (1 - g), (L.pos.z - L.head.z) * (1 - g), dt, cur.t === 0);
      }
      const line = typeof late.storyChase !== 'undefined' ? late.storyChase.fill(s.line || '') : s.line || '', title = s.title || '';   // (pass 389) `{chase}`: what the level's chase saw
      if (overlay.line.textContent !== line) overlay.line.textContent = line;
      if (title && overlay.title.textContent !== title) overlay.title.textContent = title;   // kept through its fade out
      overlay.title.classList.toggle('on', !!title);
    },
    get gliding() { return !!cur && !!cur.from; },
    // One fixed step: the shot advances; a new shot is a cut (no blend); after the last, the glide. True while it plays.
    step(dt) {
      if (!cur) return false;
      const c = Game.cam;
      c.prevPos.copy(c.pos); c.prevLook.copy(c.look);
      cur.age += dt;   // a first viewing takes interact as a skip only after a beat: the F that lit a lantern, tapped twice, never eats its scene
      if ((input.peek('interact') && (cur.seen || cur.age > S().skipBeat)) || (cur.seen && SKIPPERS.some(a => input.peek(a)))) { this.skip(); return false; }
      if (cur.from) {   // the glide back: from the last shot's camera to the play camera's, eased
        cur.glide += dt;
        const k = ease(clamp(cur.glide / S().glide, 0, 1));
        blend(cur.from.pos, cur.from.look, cur.to.pos, cur.to.look, k, c.pos, c.look);
        const F = cur.from.pos, H = cur.to.head, A = cur.to.pos;
        clearGlide(c, F.x + (H.x - F.x) * k, F.y + (H.y - F.y) * k, F.z + (H.z - F.z) * k, (A.x - H.x) * k, (A.y - H.y) * k, (A.z - H.z) * k, dt, false, ease(clamp((k - 0.7) / 0.3, 0, 1)));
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
          cur.to = { pos: c.pos.clone(), look: c.look.clone(), head: headOf(Game.player, new THREE.Vector3()) }; cur.from = from; cur.fit = 1; cur.fitV = 0;
          c.pos.copy(from.pos); c.look.copy(from.look); c.prevPos.copy(c.pos); c.prevLook.copy(c.look);
          overlay.line.textContent = '';
          overlay.root.classList.add('out');
          return true;
        }
        s = cur.def.shots[cur.shot];
        if (s.glideIn) cur.lead = { pos: c.pos.clone(), look: c.look.clone(), time: Math.min(s.glideIn, s.time * 0.8), shot: cur.shot };   // from where the last shot ended
        this.pose();
        if (!s.glideIn) { c.prevPos.copy(c.pos); c.prevLook.copy(c.look); }   // a cut: no blur between the shots
        return true;
      }
      this.pose(dt);
      return true;
    },
    skip() { if (cur) { finish(true); return true; } return false; },
    // Ends it at once, watched or not (leaving the level, a test).
    stop() { if (cur) { const c = cur; cur = null; show(false); events.emit('cutsceneEnd', { id: c.def.id, skipped: true, stopped: true }); if (c.onEnd) c.onEnd(true); } },
    // The whole cutscene's length in s, its glide back to play included (`glide: false`: without).
    length: (def, glide = true) => def.shots.reduce((n, s) => n + s.time, 0) + (glide ? S().glide : 0),
  };
  return api;
})();

late.register({ get storyCutscene() { return storyCutscene; } });
export { storyCutscene };
