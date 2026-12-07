// Moved from js/gamepad.js by tools/migrate/to-modules.mjs.
import { CONFIG } from './config.js';
import { MENU_PAD, SYSTEM_PAD, input, padFamily } from './input.js';
import { late } from './late.js';
// ============================================================================
// 3a. Gamepad
// ============================================================================
// Polled once per rendered frame (see frame() in boot.js). Buttons become codes ('PadRB') fed into the
// same `input` as keys, so buffering and consuming work unchanged; ACTIONS says what each code does.
// The left stick gives analog movement (Game.moveInput), the right stick turns the camera (the automatic camera eases
// back once it rests: CONFIG.mouse.holdTime), or flicks between targets while a boss fight is locked on. In play the
// buttons are the Batman / Shadow of War layout (js/input.js DEFAULT_ACTIONS); in menus the D-pad or left stick moves,
// A confirms, B goes back.
// Button indices of the standard mapping.
// The chords (pass 531): the code each pair of buttons makes, and the buttons that can start one.
const PAD_CHORDS = { 'PadY+PadB': ['PadY', 'PadB'], 'PadX+PadA': ['PadX', 'PadA'], 'PadRT+PadX': ['PadRT', 'PadX'] };
const PAD_CHORDS_BUTTONS = new Set(Object.values(PAD_CHORDS).flat());
const PAD_BUTTONS = ['PadA', 'PadB', 'PadX', 'PadY', 'PadLB', 'PadRB', 'PadLT', 'PadRT', 'PadBack', 'PadStart',
                     'PadL3', 'PadR3', 'PadUp', 'PadDown', 'PadLeft', 'PadRight'];
const gamepad = {
  down: new Set(),              // pad codes held last poll
  move: { x: 0, y: 0 },         // left stick after the dead zone (y up), length 0..1
  look: { x: 0, y: 0 },         // right stick after the dead zone (y down)
  flickArmed: true,
  neutralRequired: false,
  menuDir: null, menuTimer: 0, stepHeld: false,

  activeIndex: -1, activeId: '',   // the pad used last (Gamepad.index and id); several may be connected (Steam adds a virtual one)
  family: 'ps',                 // whose button names to show: 'ps' or 'xbox' (padFamily)

  // The pad used last: the one held now, or a pad that has just been touched while it is idle. Any connected pad
  // until one is used; null when none is connected.
  read() {
    let pads = [];
    try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { /* not allowed here */ }
    let current = null, first = null, touched = null;
    for (const p of pads) {
      if (!p || p.connected === false) continue;
      if (!first) first = p;
      if (p.index === this.activeIndex) current = p;
      else if (!touched && this.busy(p)) touched = p;
    }
    // Stay on the current pad while it is held; a mirror (Steam's virtual copy of the same pad) never steals it.
    const pick = current && (this.busy(current) || !touched) ? current : touched || current || first;
    if (!pick) this.activeIndex = -1;   // all unplugged: the next pad, whatever its index, names its own buttons
    else if (pick.index !== this.activeIndex || pick.id !== this.activeId) { this.activeIndex = pick.index; this.activeId = pick.id; this.setFamily(pads); }
    return pick;
  },
  // A button down or a stick off centre.
  busy(p) {
    const C = CONFIG.gamepad;
    for (const b of p.buttons || []) if (typeof b === 'object' ? b.pressed || b.value > C.trigger : b > C.trigger) return true;
    for (const a of p.axes || []) if (Math.abs(a) > C.deadzone) return true;
    return false;
  },
  // PlayStation names unless the only pads are Microsoft's (a Steam virtual pad copying a DualShock names itself Xbox).
  setFamily(pads) {
    const ids = [...pads].filter(p => p && p.connected !== false).map(p => String(p.id || ''));
    const family = padFamily(ids);
    if (family !== this.family) { this.family = family; if (input.device === 'pad') late.events.emit('device', { device: 'pad' }); }
  },
  // Radial dead zone, rescaled so the stick's usable range still reaches 0..1.
  stick(x, y) {
    const D = CONFIG.gamepad.deadzone, l = Math.hypot(x, y);
    if (l <= D) return { x: 0, y: 0 };
    const k = Math.min(1, (l - D) / (1 - D)) / l;
    return { x: x * k, y: y * k };
  },
  poll(dt) {
    if (input.suspended) { this.release(); return; }
    const p = this.read();
    if (!p) { this.release(); return; }
    const C = CONFIG.gamepad, now = new Set();
    p.buttons.forEach((b, i) => {
      const on = typeof b === 'object' ? b.pressed || b.value > C.trigger : b > C.trigger;
      if (on && PAD_BUTTONS[i]) now.add(PAD_BUTTONS[i]);
    });
    const ax = p.axes || [];
    const ls = this.stick(ax[0] || 0, -(ax[1] || 0)), rs = this.stick(ax[2] || 0, ax[3] || 0);
    // A button held in another window must be released before it can resume or act here.
    if (this.neutralRequired) {
      this.down = now;
      this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 };
      if (!now.size && !ls.x && !ls.y && !rs.x && !rs.y) this.neutralRequired = false;
      return;
    }
    this.move = ls; this.look = rs;
    const pressed = [...now].filter(c => !this.down.has(c)), released = [...this.down].filter(c => !now.has(c));
    this.down = now;
    if ((now.size || ls.x || ls.y || rs.x || rs.y) && typeof late.multiplayer !== 'undefined') late.multiplayer.activity();
    if (pressed.length || ls.x || ls.y || rs.x || rs.y) input.use('pad');
    for (const c of released) input.up(c);
    if (typeof late.showcase !== 'undefined' && late.showcase.pad(pressed)) { input.clear(); return; }   // the showcase and its gate, over everything
    if (typeof late.nameAsk !== 'undefined' && late.nameAsk.pad(pressed, dt)) return;   // the name ask, over everything
    if (typeof late.crateScreen !== 'undefined' && late.crateScreen.pad(pressed, dt)) return;   // the Abilities page and the crate roll, over anything
    if (typeof late.multiplayer !== 'undefined' && late.multiplayer.summaryPad(pressed, dt)) return;   // a run's end screen, over the lobby
    if (typeof late.multiplayer !== 'undefined' && late.multiplayer.runIntroActive) { input.clear(); return; }
    if (typeof late.multiplayer !== 'undefined' && late.multiplayer.panelOpen) { late.multiplayer.pad(pressed, dt); return; }
    if (typeof late.multiplayer !== 'undefined' && late.multiplayer.abilityPad(pressed)) return;
    if (typeof late.multiplayer !== 'undefined' && late.multiplayer.spectatorPad(pressed)) return;
    if (typeof late.abilityLab !== 'undefined' && late.abilityLab.pad(pressed, dt)) return;   // the ability grounds' list
    if (late.Game.mode === 'play') this.playInput(pressed, dt, released);
    else this.menuInput(pressed, dt);
  },
  // Nothing connected (or unplugged): let go of everything the pad was holding.
  release() {
    for (const c of this.down) input.up(c);
    for (const ch of new Set((this.chorded || new Map()).values())) input.up(ch);
    if (this.pending) this.pending.clear();
    if (this.chorded) this.chorded.clear();
    this.down.clear(); this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 };
    this.menuDir = null; this.menuTimer = 0; this.flickArmed = true;
  },
  // Chords (pass 531, Shadow of War's Y+B execution, X+A Might Blast, RT+X ground execution): two buttons held together
  // are one action, the code 'PadY+PadB'. A chord button pressed alone waits CONFIG.gamepad.chordWindow s for its partner
  // (`pending`), then acts alone; a chord ends when either button comes up (`chorded`: each button -> the chord's code).
  // Returns the pressed buttons that act alone this poll.
  chords(pressed, released, dt) {
    const P = this.pending || (this.pending = new Map()), C = this.chorded || (this.chorded = new Map()), out = [];
    for (const c of released) {
      if (C.has(c)) { const ch = C.get(c); input.up(ch); for (const b of PAD_CHORDS[ch]) C.delete(b); }
      else if (P.has(c)) { P.delete(c); out.push(c); }   // a quick tap: pressed and let go inside the window
    }
    for (const [c, t] of P) { if (t + dt >= CONFIG.gamepad.chordWindow) { P.delete(c); out.push(c); } else P.set(c, t + dt); }
    for (const c of pressed) {
      const hit = Object.keys(PAD_CHORDS).find(ch => PAD_CHORDS[ch].includes(c) && P.has(PAD_CHORDS[ch].find(b => b !== c)));
      if (hit) { const other = PAD_CHORDS[hit].find(b => b !== c); P.delete(other); C.set(c, hit); C.set(other, hit); input.down(hit); }
      else if (PAD_CHORDS_BUTTONS.has(c)) P.set(c, 0);
      else out.push(c);
    }
    return out;
  },
  playInput(pressed, dt, released) {
    pressed = this.chords(pressed, released, dt);
    for (const c of pressed) {
      if (c === SYSTEM_PAD.pause) late.Game.pause(false);
      else if (c === SYSTEM_PAD.restart) late.Game.requestRestart();
      else input.down(c);
    }
    const C = CONFIG.gamepad, rx = this.look.x, ry = this.look.y;
    // (pass 408) no lock-on and so no flick to switch target. While a boss's fight frames him (Game.lock), the stick held
    // past `unlock` for `unlockHold` s takes the camera (pass 410, Game.stickLook lets the frame go).
    this.pushT = late.Game.lock && Math.hypot(rx, ry) >= C.unlock ? (this.pushT || 0) + dt : 0;
    if (!(late.Game.lock && this.pushT < C.unlockHold) && (rx || ry)) late.Game.stickLook(rx, ry, dt);
  },
  // The menu direction to take this poll from the D-pad or left stick: once per press, repeating while held. One
  // state for every screen, since only one screen reads the pad each poll.
  step(dt) {
    const C = CONFIG.gamepad, mx = this.move.x, my = this.move.y, S = C.menuStick;
    const dir = this.down.has(MENU_PAD.up) || my > S ? 'up' : this.down.has(MENU_PAD.down) || my < -S ? 'down'
      : this.down.has(MENU_PAD.left) || mx < -S ? 'left' : this.down.has(MENU_PAD.right) || mx > S ? 'right' : null;
    if (this.stepHeld) { if (dir) return null; this.stepHeld = false; }   // holdSteps: nothing until let go
    if (dir !== this.menuDir) { this.menuDir = dir; this.menuTimer = C.menuDelay; return dir; }
    if (!dir || (this.menuTimer -= dt) > 0) return null;
    this.menuTimer = C.menuRepeat;
    return dir;
  },
  // (pass 410, docs/combat-freeflow.md "Inputs") A light rumble on the pad in hand for a blow the player lands, a counter
  // and a takedown (CONFIG.gamepad.rumble: seconds and strengths), only while it is the device in use and never with
  // reduced motion. listen() is called once events exist (js/boot.js).
  rumble(kind) {
    const R = CONFIG.gamepad.rumble[kind];
    if (!R || input.device !== 'pad' || (typeof late.reducedMotion === 'function' && late.reducedMotion())) return;
    let p = null;
    try { p = navigator.getGamepads ? navigator.getGamepads()[this.activeIndex] : null; } catch (e) { return; }
    const v = p && p.vibrationActuator;
    if (v && typeof v.playEffect === 'function') {
      try { const done = v.playEffect('dual-rumble', { duration: R[0] * 1000, strongMagnitude: R[1], weakMagnitude: R[2] }); if (done && done.catch) done.catch(() => {}); }
      catch (e) { /* a pad without rumble */ }
    }
  },
  listen() {
    const mine = b => typeof late.Game !== 'undefined' && b === late.Game.player;
    late.events.on('strike', d => { if (mine(d.attacker) && !d.blocked) this.rumble('hit'); });
    late.events.on('parry', d => { if (mine(d.player)) this.rumble('counter'); });
    late.events.on('finisher', d => { if (mine(d.player)) this.rumble('takedown'); });
  },
  // A screen that opens under a held stick or D-pad (a run's end while running) takes no step from it until it is let go.
  holdSteps() { this.stepHeld = true; this.menuDir = null; },
  menuInput(pressed, dt) {
    const dir = this.step(dt);
    for (const c of pressed) {
      if (c === MENU_PAD.confirm) late.Game.confirm();
      else if (c === MENU_PAD.back) late.Game.menuBack();
      else if (c === SYSTEM_PAD.pause) { if (late.Game.mode === 'pause') late.Game.resume(); else late.Game.confirm(); }
    }
    if (dir) late.Game.menuStep(dir);
  },
};

late.register({ get PAD_CHORDS() { return PAD_CHORDS; }, get PAD_CHORDS_BUTTONS() { return PAD_CHORDS_BUTTONS; }, get PAD_BUTTONS() { return PAD_BUTTONS; }, get gamepad() { return gamepad; } });
export { PAD_CHORDS, PAD_CHORDS_BUTTONS, PAD_BUTTONS, gamepad };
