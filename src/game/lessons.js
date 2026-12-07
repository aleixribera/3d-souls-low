// Moved from js/lessons.js by tools/migrate/to-modules.mjs.
import * as THREE from 'three';
import { canParryHit, inArea } from './helpers.js';
import { CONFIG } from './config.js';
import { LESSONS } from './data/lessons.js';
import { ES, PS } from './states.js';
import { ACTIONS, doable, input, isKeyCode, isPadCode, keyLabel, settings, usingMouse, usingPad } from './input.js';
import { gamepad } from './gamepad.js';
import { events } from './events.js';
import { world } from './world.js';
import { scene } from './scene.js';
import { reducedMotion } from './visuals.js';
import { hud } from './hud.js';
import { Game } from './game.js';
import { late } from './late.js';
// ============================================================================
// Lessons (v7.19.0): the cards that teach the controls inside the levels
// ============================================================================
// A level opts in with `lessons: [{ lesson, when }]` (js/data/lessons.js). This only reads the game and listens to
// events: it never writes to the simulation and never pauses, so it plays the same solo and online, and the server
// never loads it. Its own state: the learned set (kept per player, every access wrapped), this level's plan, the queue
// and the card on screen. update() runs on the fixed step (Game.update), draw() on each frame (a render hook).
// v7.19.1: a level's list is its course, in teaching order. Of the lessons whose moment has come, the earliest in the
// list shows first (urgent ones before it), so the essentials always come before the finer points; a card is done only
// by doing its move while it shows, and one left waiting too long (`CONFIG.lessons.stale`) is dropped, not shown late.
const lessons = (() => {
  const L = () => CONFIG.lessons, $ = id => document.getElementById(id);
  const learned = new Set();
  let plan = [];        // this level's entries: { lesson, when, fired }
  let queue = [];       // lesson ids waiting their turn, with how long each has waited (waited[id], seconds)
  let card = null;      // the card on screen: { id, t: { flags, dist, hint }, age, done, hint, hintTimer }
  let seen = new Set(), waited = {};   // this run: lessons already shown (an `after` may follow them)
  let gap = 0, drawn = '', arrow = null, calm = 0;   // calm: seconds with no foe awake near (a `fight` card goes)
  let fought = new Set();   // fight cards that have had a foe near since they were queued or shown: only those go with the calm
  let tries = {};           // a practising level's (`practise`, level 0): times each card has stepped aside undone
  function load() {   // what this player has learned, from storage
    learned.clear();
    try { for (const id of JSON.parse(localStorage.getItem(CONFIG.lessons.storageKey) || '[]')) if (LESSONS[id]) learned.add(id); } catch (e) { /* none learned */ }
  }
  load();
  const keep = () => { try { localStorage.setItem(L().storageKey, JSON.stringify([...learned])); } catch (e) { /* this window keeps none */ } };
  const scratch = () => ({ flags: {}, dist: 0, hint: null });

  const enabled = () => settings.lessons !== false;
  // Whether lessons run here: a level that has them, with the option on (the CONTROLS panel steps aside for them).
  const owns = g => enabled() && g.kind === 'level' && !!g.level && !!g.level.lessons;
  const practise = g => !!g.level && g.level.practise === true;   // every card stays until done once (pass 279)
  const ready = (id, g) => doable(LESSONS[id].keys) && (!LESSONS[id].ready || !!LESSONS[id].ready(g));   // its move can be made now (and has a key: pass 410)
  function reset(g) {
    plan = owns(g) ? g.level.lessons.map(e => ({ ...e, fired: false })) : [];
    queue = []; card = null; seen = new Set(); waited = {}; gap = 0; calm = 0; fought = new Set(); tries = {};
    // A level whose cards point at a bonfire has its arrow in the scene from the start, hidden: the loading screen's
    // warm-up (visuals.warmUp draws a `warmUp` group's meshes) compiles its shader, not the frame its card shows (pass 301:
    // a 117 ms frame at Gull Rock's first card on the laptop).
    if (plan.some(e => LESSONS[e.lesson] && LESSONS[e.lesson].arrow)) { makeArrow(); arrow.visible = false; if (!arrow.parent) scene.add(arrow); }
  }
  function learn(id) { if (!learned.has(id)) { learned.add(id); keep(); } }

  // ---- triggers ------------------------------------------------------------------------------------------------
  const near = (p, e, range) => Math.hypot(e.x - p.x, e.z - p.z) <= range && Math.abs((e.y || 0) - (p.y || 0)) <= CONFIG.height.reach + 1;
  const awake = e => e.alive() && !e.asleep && !e.npc;
  function fires(w, entry, g) {
    const p = g.player, C = L();
    if ('x' in w) return p.x > w.x;
    if ('zone' in w) {   // standing in its fight (where the player is, not the zone's own state: online the server owns it)
      const z = g.zones.find(z => z.id === w.zone);
      return !!z && !(z.gate && z.gate.open) && (typeof z.trigger === 'number' ? p.x > z.trigger : inArea(z.trigger, p.x, p.z));
    }
    if ('near' in w) { const b = world.bonfires.find(b => b.id === w.near); return !!b && near(p, b, C.nearRange); }
    if ('enemy' in w) return g.enemies.some(e => awake(e) && (e.baseDef || e.def).id === w.enemy && near(p, e, C.seeRange));
    if ('glint' in w) return g.enemies.some(e => awake(e) && e.state === ES.WINDUP && e.attack && near(p, e, C.seeRange)
      && (canParryHit(e.attack, e.hitIndex) ? 'blue' : 'red') === w.glint);   // (pass 408) freeflow's colours: blue is countered
    if ('kneel' in w) return g.enemies.some(e => awake(e) && (e.execReady || e.state === ES.BROKEN && near(p, e, C.kneelRange)));
    if ('cracked' in w) return g.enemies.some(e => awake(e) && (e.cracks || 0) >= w.cracked && near(p, e, C.seeRange));
    if ('held' in w) return p.state === PS.HELD;
    if ('hurt' in w) return p.hp < p.maxHp * w.hurt;
    if ('after' in w) {   // that lesson has had its turn: shown (done or not) this run, or learned before
      const before = plan.find(e => e.lesson === w.after);
      return !!before && before.fired && (seen.has(w.after) || learned.has(w.after)) && !(card && card.id === w.after) && !queue.includes(w.after);
    }
    return false;
  }

  // ---- the card --------------------------------------------------------------------------------------------------
  function show(id) { fought.delete(id); card = { id, t: scratch(), age: 0, done: 0, hint: '', hintTimer: 0 }; queue = queue.filter(q => q !== id); delete waited[id]; }
  function complete() { learn(card.id); card.done = L().done; events.emit('lessonLearned', { lesson: card.id }); }
  const close = () => { seen.add(card.id); card = null; gap = L().gap; };
  // Stepped aside undone: on a practising level it waits its turn again, after the cards not yet tried.
  function stepAside(g) {
    const id = card.id; close();
    if (!practise(g)) return;
    tries[id] = (tries[id] || 0) + 1;
    if (!queue.includes(id)) { queue.push(id); waited[id] = 0; }
  }
  // Only the card on screen listens: doing a move before its card shows does not skip the card (it is done at once).
  function onEvent(type, d) {
    if (!card || card.done || !plan.length || !Game.player) return;
    const def = LESSONS[card.id];
    if (def.on && def.on(type, d, card.t, Game)) complete();
  }
  // What shows next: the least tried (a practising level's), then an urgent lesson, otherwise the earliest in the level's list.
  const order = id => plan.findIndex(e => e.lesson === id);
  const next = (from = queue) => [...from].sort((a, b) => (tries[a] || 0) - (tries[b] || 0)
    || (LESSONS[b].urgent ? 1 : 0) - (LESSONS[a].urgent ? 1 : 0) || order(a) - order(b))[0];
  // Cards wait (their clocks stopped) while the game is not in plain play: menus, loading, death, an execution, help.
  const playing = g => g.mode === 'play' && g.loading <= 0 && !!g.player && g.player.alive() && g.player.state !== PS.EXECUTE && !hud.helpOpen();
  function update(g, dt) {
    if (!plan.length || !owns(g) || !playing(g)) return;
    for (const e of plan) if (!e.fired && fires(e.when, e, g)) { e.fired = true; if (!learned.has(e.lesson) && !queue.includes(e.lesson)) { queue.push(e.lesson); waited[e.lesson] = 0; } }
    for (const id of queue) waited[id] += dt;
    // A fight round the player: a foe awake within fightRange (pass 238).
    const C = L(), p = g.player, fighting = g.enemies.some(e => awake(e) && Math.hypot(e.x - p.x, e.z - p.z) <= C.fightRange && Math.abs((e.y || 0) - (p.y || 0)) <= CONFIG.height.reach + 1);
    calm = fighting ? 0 : calm + dt;
    if (fighting) { for (const id of queue) fought.add(id); if (card) fought.add(card.id); }
    // A fight's moves still waiting their turn once it is over: their moment has passed. (One queued before its foes come
    // near waits for them: a fight card is only ever let go after a fight.)
    // (A practising level keeps them for the next fight.)
    const keepAll = practise(g);
    if (calm >= C.calm && !keepAll) queue = queue.filter(id => !(LESSONS[id].fight && fought.has(id)));
    // Learned, or waited so long its moment has passed (urgent ones wait for as long as it takes): dropped, unseen.
    queue = queue.filter(id => !learned.has(id) && (keepAll || LESSONS[id].urgent || waited[id] < L().stale));
    if (card) {
      card.age += dt;
      const p = g.player;
      if (p.state !== PS.ROLL) card.t.dist += Math.hypot(p.x - p.px, p.z - p.pz);
      if (card.t.hint) { card.hint = card.t.hint; card.hintTimer = L().hintTime; card.t.hint = null; }
      card.hintTimer = Math.max(0, card.hintTimer - dt);
      if (card.done > 0) { if ((card.done -= dt) <= 0) close(); }
      else if (learned.has(card.id)) card.done = L().done;   // learned elsewhere meanwhile
      else {
        const def = LESSONS[card.id];
        if (def.check && def.check(g, card.t)) complete();
        else if (card.age >= C.show || def.fight && fought.has(card.id) && calm >= C.calm || !ready(card.id, g)) stepAside(g);   // stepped aside unlearned (or its fight is over, or its move can't be made now): it comes again another time
        else {   // an urgent card (one not tried yet) takes over; the calm one waits again, from the start
          const urgent = queue.find(id => LESSONS[id].urgent && !tries[id] && ready(id, g));
          if (urgent && !LESSONS[card.id].urgent) { const back = card.id; show(urgent); queue.push(back); waited[back] = 0; }
        }
      }
    }
    if (gap > 0) gap -= dt;
    if (!card && gap <= 0 && queue.length) {   // a fight's move waits for a foe near (its clock still runs)
      const id = next(queue.filter(id => (!LESSONS[id].fight || calm === 0) && ready(id, g)));
      if (id) show(id);
    }
  }

  // ---- drawing ---------------------------------------------------------------------------------------------------
  // Keycaps from the live bindings: the keyboard's first key and its mouse button (or the one key a lesson names), or the
  // controller's buttons.
  const NAMES = { move: 'Move', camera: 'Look', block: 'Block', parry: 'Counter', counter: 'Counter', jump: 'Jump', heavy: 'Heavy', light: 'Attack', attack: 'Attack', roll: 'Dash', dodge: 'Dodge', stun: 'Stun', interact: 'Interact' };
  const FACE = { PadA: 'a', PadB: 'b', PadX: 'x', PadY: 'y' };   // the face buttons by place (bottom, right, left, top)
  const cap = label => label.length === 1 ? label.toUpperCase() : label;
  // On a phone (pass 262: the cards named no button there, so a player had to guess which icon each move was): the
  // button's own icon (js/touch.js), the button itself ringed while its card shows. A lesson's action -> its button.
  const onTouch = () => typeof late.touch !== 'undefined' && late.touch.enabled && !usingPad();
  const TOUCH_OF = { light: 'light', heavy: 'heavy', roll: 'dodge', block: 'deflect', parry: 'deflect', jump: 'jump', rest: 'interact',
    attack: 'light', counter: 'deflect', dodge: 'dodge', stun: 'heavy', interact: 'interact' };   // (pass 410) the named actions, js/data/actions.js
  function touchCaps(key) {
    if (key === 'move') return [{ text: 'Left thumb', kind: 'stick' }];
    if (key === 'camera') return [{ text: 'Drag right', kind: 'stick' }];
    if (key === 'switchTarget') return [{ text: 'Tap a foe', kind: 'stick' }];
    const id = TOUCH_OF[key];
    return id && late.TOUCH_ICONS[id] ? [{ icon: id, kind: 'touch' }] : [];
  }
  let taught = [];   // the touch buttons ringed for the card on screen
  function teach(ids) {
    if (!ids.length && !taught.length) return;
    for (const el of taught) el.classList.remove('teach');
    taught = typeof late.touch === 'undefined' ? [] : late.touch.buttons.filter(b => ids.includes(b.def.id)).map(b => b.el);
    for (const el of taught) el.classList.add('teach');
  }
  function caps(key) {
    if (onTouch()) return touchCaps(typeof key === 'object' ? key.action : key);
    if (typeof key === 'object') {   // { action, key }: that one key on a keyboard, while it is still bound
      if (!usingPad() && !usingMouse() && ACTIONS[key.action].includes(key.key)) return [{ text: cap(keyLabel(key.key)), kind: 'key' }];
      key = key.action;
    }
    if (key === 'move') return usingPad() ? [{ text: 'Left stick', kind: 'stick' }] : ['up', 'left', 'down', 'right'].map(a => ({ text: cap(keyLabel(ACTIONS[a][0])), kind: 'key' }));
    if (key === 'camera') return usingPad() ? [{ text: 'Right stick', kind: 'stick' }] : usingMouse() ? [{ text: 'Mouse', kind: 'stick' }] : [];   // the keyboard's view follows the walk (pass 274)
    const codes = ACTIONS[key];
    if (usingPad()) {
      const pad = codes.filter(isPadCode);
      if (key === 'switchTarget') return [{ text: 'Flick right stick', kind: 'stick' }];
      return pad.map(c => FACE[c] ? { text: keyLabel(c), kind: `face face-${FACE[c]}${gamepad.family === 'ps' ? ' ps' : ''}`, title: keyLabel(c) } : { text: keyLabel(c), kind: 'pad' });
    }
    const k = usingMouse() && codes.find(c => c.startsWith('Mouse')) || codes.find(isKeyCode);   // the keyboard way alone (pass 274, Aleix: both hands on the keyboard); the mouse's button after a click (pass 410)
    return k ? [{ text: cap(keyLabel(k)), kind: 'key' }] : [];
  }
  function fill(def) {
    $('lessonTitle').textContent = def.title;
    const keys = $('lessonKeys'); keys.textContent = '';
    const shown = def.keys.map(k => [k, caps(k)]).filter(([, c]) => c.length);   // a key with nothing to press here (the keyboard's view) is left out
    shown.forEach(([k, list], i) => {
      if (i) { const sep = document.createElement('span'); sep.className = 'lesson-sep'; sep.setAttribute('aria-hidden', 'true'); keys.appendChild(sep); }
      const group = document.createElement('span'); group.className = 'lesson-group';
      if (shown.length > 1) { const name = document.createElement('span'); name.className = 'lesson-name'; name.textContent = NAMES[k.action || k] || k.action || k; group.appendChild(name); }
      for (const c of list) {
        const el = document.createElement('kbd'); el.className = `lesson-cap ${c.kind}`;
        if (c.icon) el.innerHTML = `<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">${late.TOUCH_ICONS[c.icon]}</svg>`;   // our own constant
        else el.textContent = c.text;
        if (c.title) el.title = c.title;
        group.appendChild(el);
      }
      keys.appendChild(group);
    });
    $('lessonText').textContent = def.text();
  }
  function draw(g) {
    const box = $('lesson');
    if (!box) return;
    const on = !!card && owns(g) && playing(g), still = reducedMotion();
    const sig = on ? `${card.id}|${input.device}|${onTouch()}|${input.bindings}|${card.done > 0}|${card.hintTimer > 0 ? card.hint : ''}|${still}` : '';
    if (sig !== drawn) {
      drawn = sig;
      box.classList.toggle('still', still);   // Camera motion Off or the OS preference: plain fades only
      box.classList.toggle('show', on);
      box.setAttribute('aria-hidden', String(!on));
      if (on) {
        const device = onTouch() ? 'touch' : input.device;
        if (box.dataset.lesson !== card.id || box.dataset.device !== device) { fill(LESSONS[card.id]); box.dataset.lesson = card.id; box.dataset.device = device; restartAnim(box); }
        else if (box.dataset.keys !== String(input.bindings)) fill(LESSONS[card.id]);   // a key changed in Controls
        box.dataset.keys = String(input.bindings);
        box.classList.toggle('done', card.done > 0);
        $('lessonHint').textContent = card.hintTimer > 0 ? card.hint : '';
      } else { box.classList.remove('done'); delete box.dataset.lesson; }
      teach(on && onTouch() ? LESSONS[card.id].keys.map(k => TOUCH_OF[typeof k === 'object' ? k.action : k]).filter(Boolean) : []);
    }
    drawArrow(g, on && LESSONS[card.id].arrow ? plan.find(e => e.lesson === card.id) : null);
  }
  // The entry animation again: on if off, else its running animations back to their start. (pass 418) Not by reading
  // offsetWidth, which laid out the whole page in the middle of the frame (24-30 ms on the laptop as Gull Rock's opening ended).
  const restartAnim = el => { if (!el.classList.contains('enter')) el.classList.add('enter'); else for (const a of el.getAnimations()) { a.cancel(); a.play(); } };
  // A glowing arrow bobs over the bonfire of a card that names one (`arrow`, its `near` trigger): drawing only.
  function drawArrow(g, entry) {
    const b = entry && entry.when.near && !(card && card.done > 0) ? world.bonfires.find(b => b.id === entry.when.near) : null;
    if (!arrow) {
      if (!b) return;
      makeArrow();
    }
    arrow.visible = !!b;
    if (!b) return;
    if (!arrow.parent) scene.add(arrow);   // a level rebuild may have cleared the scene
    const A = L().restArrow, t = performance.now() / 1000;
    const bob = reducedMotion() ? 0 : Math.sin(t * A.bobSpeed) * A.bob;
    arrow.position.set(b.x, world.floorY(b.x, b.z, b.y) + A.height + bob, b.z);
    arrow.rotation.y = reducedMotion() ? 0 : t * 1.5;
  }
  function makeArrow() {
    if (arrow) return;
    const A = L().restArrow, mat = new THREE.MeshBasicMaterial({ color: A.color, transparent: true, opacity: 0.9, depthTest: false });
    const grp = new THREE.Group(), head = new THREE.Mesh(new THREE.ConeGeometry(A.size, A.size * 1.6, 4), mat);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(A.size * 0.35, A.size * 0.35, A.size * 1.4, 6), mat);
    head.rotation.x = Math.PI; shaft.position.y = A.size * 1.5;
    grp.add(head, shaft); grp.renderOrder = head.renderOrder = shaft.renderOrder = 10; grp.userData.shared = true; grp.userData.warmUp = true;
    arrow = grp;
  }

  events.onAny(onEvent);
  Game.renderHooks.push(draw);
  return {
    reset, update, owns, load, caps,   // caps: an action's keycaps from the live bindings (the sparring card's too)
    // The card's drawing, for level 0's course (js/course.js): fill it from { title, keys, text }, ring touch buttons.
    fill, teach, onTouch, restartAnim, touchIds: keys => keys.map(k => TOUCH_OF[typeof k === 'object' ? k.action : k]).filter(Boolean),
    // Options: forget every learned lesson, so they all show again.
    forget() { learned.clear(); keep(); for (const e of plan) e.fired = false; queue = []; card = null; seen = new Set(); waited = {}; fought = new Set(); tries = {}; },
    learned: id => learned.has(id),
    show(id) { if (LESSONS[id]) { show(id); gap = 0; } },   // developer tools and tests: this card, now
    get card() { return card ? { id: card.id, done: card.done > 0, hint: card.hintTimer > 0 ? card.hint : '' } : null; },
    get queue() { return [...queue]; },
  };
})();

late.register({ get lessons() { return lessons; } });
export { lessons };
