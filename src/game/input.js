// Moved from js/input.js by tools/migrate/to-modules.mjs.
import { clamp } from './helpers.js';
import { CONFIG } from './config.js';
import { ACTION_ALIASES, actionName } from './data/actions.js';
import { PS } from './states.js';
import { late } from './late.js';
// ============================================================================
// 3. input
// ============================================================================
// Keyboard codes, mouse buttons ('Mouse0'; 'Mouse3' and 'Mouse4' are the side buttons), gamepad buttons ('PadRB',
// see js/gamepad.js) and the touch controls' buttons ('TouchLight', js/touch.js).
// Movement and the camera on a gamepad come from the sticks (Game.moveInput, gamepad.js); a right-stick
// flick presses 'PadFlickL' or 'PadFlickR'.
// Three ways to play, all always on, no setting to switch (pass 410; docs/combat-freeflow.md "Inputs", Aleix's table):
// each maps onto the named actions of js/data/actions.js, which is all the combat code reads.
// Shadow of War's layout (pass 531, Aleix: "exactly like Middle-earth: Shadow of War"; docs/combat-freeflow.md "Inputs"):
// - Keyboard alone: WASD move, J attack, L counter (both also on the mouse's buttons), Space dodge / vault over a foe,
//   E stun, F execution (a full Might), G Might Blast (a full Might), Shift + J ground execution, 1-4 the abilities;
//   the camera turns itself, I brings it behind. Q jumps (Shadow of War has no jump key of its own).
// - Keyboard and mouse: the same keys, with LMB attacking, RMB countering and Shift + LMB the ground execution.
//   The mouse turns the camera (js/game-view.js mouseLook; the automatic camera eases back once it rests).
// - Controller: X attack, Y counter, A dodge, B stun, Y+B execution, X+A Might Blast, RT+X ground execution, RB interact,
//   the D-pad the abilities, the left stick moves, the right one turns the camera and R3 brings it behind. A chord is
//   two buttons held together (js/gamepad.js chords): its code is 'PadY+PadB', and each single button waits
//   CONFIG.gamepad.chordWindow for its partner before it acts.
// No block, no heavy, no lock-on keys (Aleix; the flasks went in pass 409): those actions keep only their touch buttons until the freeflow
// rework retires them, so nothing on a keyboard, mouse or pad presses them (`bound`).
// The player changes any key on the Controls screen (BIND_SLOTS, settings.keys). ACTIONS always holds the live bindings,
// rebuilt from DEFAULT_ACTIONS by applyBindings(), with each older name (ACTION_ALIASES) sharing its action's list.
const DEFAULT_ACTIONS = Object.freeze({
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  attack: ['KeyJ', 'Mouse0', 'PadX', 'TouchLight'],   // no Ctrl anywhere: the browser keeps Ctrl+W
  // A press arms the counter (on a boss, the parry: Player.pressDeflect); it counters a blow that lands within it.
  counter: ['KeyL', 'Mouse2', 'PadY', 'TouchBlock'],
  dodge: ['Space', 'PadA', 'TouchDodge'],   // roll away, or vault over a foe's back
  jump: ['KeyQ', 'TouchJump'],
  stun: ['KeyE', 'PadB'],
  // Shadow of War's specials (pass 531): the Execution and the Might Blast spend a full Might; the ground execution
  // (Shift + LMB, RT + X) is for a knocked-down foe (Pass B). Until then it strikes like the attack.
  execute: ['KeyF', 'PadY+PadB'], blast: ['KeyG', 'PadX+PadA'],
  groundExec: ['Shift+KeyJ', 'Shift+Mouse0', 'PadRT+PadX'],
  interact: ['KeyT', 'PadRB', 'TouchInteract'],   // one interact key: light a lantern, talk, read
  // The four ability keys (Strike, Guard, Summon, Ultimate), bound here so they can be changed and shown; what each
  // fires is the moveset's (a press of `ability1`..`ability4`).
  ability1: ['Digit1', 'PadUp', 'TouchAbility1'], ability2: ['Digit2', 'PadRight', 'TouchAbility2'], ability3: ['Digit3', 'PadDown', 'TouchAbility3'], ability4: ['Digit4', 'PadLeft', 'TouchAbility4'],
  recenter: ['KeyI', 'PadR3'],   // the camera round behind the player (js/game-view.js keyLook)
  // Retired from every device (pass 408: no lock-on, no held block, no heavy key): `heavy` and `block` stay as names a
  // bot's hands and the tests press, on codes no device sends; the touch deflect button is the counter's alone, so a
  // tap there always counters.
  heavy: ['TouchHeavy'], block: ['TouchGuard'], camLeft: [], camRight: [],
});
const ACTIONS = {};
function aliasActions() { for (const [old, a] of Object.entries(ACTION_ALIASES)) ACTIONS[old] = ACTIONS[a]; }
for (const [a, codes] of Object.entries(DEFAULT_ACTIONS)) ACTIONS[a] = [...codes];
aliasActions();
// Keys handled directly by the key handler rather than through ACTIONS. No action can take them.
const SYSTEM_KEYS = { pause: 'Escape', restart: 'KeyR', help: 'F1' };
const SYSTEM_PAD = { pause: 'PadStart', restart: 'PadBack' };   // gamepad equivalents (handled in gamepad.js)
// Menu navigation. The gamepad's left stick also moves the selection.
const MENU_KEYS = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'],
                    right: ['KeyD', 'ArrowRight'], confirm: ['Enter', 'KeyJ'], back: ['Escape'] };
const MENU_PAD = { up: 'PadUp', down: 'PadDown', left: 'PadLeft', right: 'PadRight', confirm: 'PadA', back: 'PadB' };
const GAME_CODES = new Set();   // every code the game takes in play (applyBindings fills it)
const isPadCode = c => c.startsWith('Pad');
const isTouchCode = c => c.startsWith('Touch');   // a button of the touch controls (js/touch.js)
const isKeyCode = c => !c.startsWith('Mouse') && !isPadCode(c) && !isTouchCode(c);   // a keyboard key
// The keys a player can change, in the Controls screen's order. A slot is one keyboard key shared by its actions
// Slot ids are what settings.keys saves, so they keep their old names ('light', 'roll'). The mouse buttons, the spare keys (arrows, right Shift) and the pad's
// buttons stay, except that a spare a slot takes over leaves the action it was a spare for.
const BIND_SLOTS = [
  { id: 'up', name: 'Move forward', actions: ['up'] }, { id: 'down', name: 'Move back', actions: ['down'] },
  { id: 'left', name: 'Move left', actions: ['left'] }, { id: 'right', name: 'Move right', actions: ['right'] },
  { id: 'light', name: 'Attack', actions: ['attack'] },
  { id: 'block', name: 'Counter', actions: ['counter'], desc: 'Tap while a blue sign shows.' },
  { id: 'roll', name: 'Dodge', actions: ['dodge'], desc: 'Toward a foe, vault over him.' }, { id: 'jump', name: 'Jump', actions: ['jump'] },
  { id: 'stun', name: 'Stun', actions: ['stun'], desc: 'Dazes a foe.' },
  { id: 'execute', name: 'Execution', actions: ['execute'], desc: 'A full Might: takes a foe down.' },
  { id: 'blast', name: 'Might Blast', actions: ['blast'], desc: 'A full Might: a shockwave round you.' },
  { id: 'interact', name: 'Interact', actions: ['interact'], desc: 'Talk, read.' },
  { id: 'ability1', name: 'Ability 1', actions: ['ability1'] }, { id: 'ability2', name: 'Ability 2', actions: ['ability2'] },
  { id: 'ability3', name: 'Ability 3', actions: ['ability3'] }, { id: 'ability4', name: 'Ability 4', actions: ['ability4'] },
  { id: 'recenter', name: 'Camera behind', actions: ['recenter'], alt: ['KeyH', 'Digit8'] },   // (`alt`: the key it takes when a player's saved keys already hold its own)
];
// An action the keyboard can press (a key, or a mouse button beside it): the keyboard alone plays everything, so an
// action it cannot press is a retired one (the heavy, block, lock-on), whose lesson or tutorial step is
// passed over (doable) until the freeflow rework removes it.
const bound = action => (ACTIONS[action] || []).some(c => isKeyCode(c) || c.startsWith('Mouse'));
const doable = keys => (keys || []).every(k => { const a = typeof k === 'object' ? k.action : k; return a === 'move' || a === 'camera' || bound(a); });
const slotDefault = s => DEFAULT_ACTIONS[s.actions[0]].find(isKeyCode);
const slotKey = s => (settings.keys && settings.keys[s.id]) || slotDefault(s);
// A key a player may give an action: any keyboard key but the system ones and the modifiers the browser keeps.
const bindableKey = code => typeof code === 'string' && /^[A-Z][A-Za-z0-9]{1,20}$/.test(code) && isKeyCode(code)
  && !Object.values(SYSTEM_KEYS).includes(code) && !/^(Control|Alt|Meta|OS|Context)/.test(code) && !/^F\d+$/.test(code)
  && !/Enter$/.test(code);   // Enter chooses in the menus (and lets a waiting row be)
// ACTIONS from the defaults and the player's keys, and GAME_CODES from ACTIONS. Called at load and on every change.
function applyBindings() {
  const taken = new Map(BIND_SLOTS.map(s => [slotKey(s), s]));
  for (const [a, codes] of Object.entries(DEFAULT_ACTIONS)) {
    const own = BIND_SLOTS.find(s => s.actions.includes(a));
    ACTIONS[a] = codes.map(c => own && c === slotDefault(own) ? slotKey(own) : c)
      .filter(c => !taken.has(c) || taken.get(c).actions.includes(a));
  }
  aliasActions();
  GAME_CODES.clear();
  for (const c of [].concat(...Object.values(ACTIONS), Object.values(SYSTEM_KEYS), ['ShiftLeft', 'ShiftRight'])) GAME_CODES.add(c);   // (Shift: the modifier of groundExec)
  input.bindings++;
}
// Give a slot a key (the Controls screen). A key another slot holds swaps over: that slot takes this one's old key.
// False for a key no action may take.
function bindKey(slotId, code) {
  const s = BIND_SLOTS.find(x => x.id === slotId);
  if (!s || !bindableKey(code)) return false;
  const old = slotKey(s), other = BIND_SLOTS.find(x => x !== s && slotKey(x) === code);
  const keep = (slot, key) => { if (key === slotDefault(slot)) delete settings.keys[slot.id]; else settings.keys[slot.id] = key; };
  keep(s, code);
  if (other) keep(other, old);
  saveSettings(); applyBindings();
  return true;
}
function resetBindings() { settings.keys = {}; saveSettings(); applyBindings(); }

// Labels built from the live bindings: "[ j / LMB ]" (keyboard first, then mouse), or "[ Space ]".
const KEY_LABELS = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift',
  Tab: 'Tab', Escape: 'Esc', Enter: 'Enter', Equal: '=', Minus: '-', NumpadAdd: 'Num +', NumpadSubtract: 'Num -',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Mouse0: 'LMB', Mouse1: 'Middle mouse', Mouse2: 'RMB', Mouse3: 'Side mouse', Mouse4: 'Side mouse',
};
// A pad button's name on the pad in hand (gamepad.family): PlayStation's shapes, or Xbox's letters.
const PAD_NAMES = {
  ps: { PadA: '✕', PadB: '◯', PadX: '☐', PadY: '△', PadLB: 'L1', PadRB: 'R1', PadLT: 'L2', PadRT: 'R2', PadL3: 'L3', PadR3: 'R3',
        PadStart: 'Options', PadBack: 'Share' },
  xbox: { PadA: 'A', PadB: 'B', PadX: 'X', PadY: 'Y', PadLB: 'LB', PadRB: 'RB', PadLT: 'LT', PadRT: 'RT', PadL3: 'LS', PadR3: 'RS',
          PadStart: 'Menu', PadBack: 'View' },
  any: { PadUp: 'D-pad ↑', PadDown: 'D-pad ↓', PadLeft: 'D-pad ←', PadRight: 'D-pad →', PadFlickL: 'Right stick ←', PadFlickR: '→' },   // flicks read together: "Right stick ← / →"
};
// Whose names to show for the connected pads' ids: Xbox only for a pad that is Microsoft's own (vendor 045e) with no
// PlayStation pad beside it. Steam's virtual pad (vendor 28de, or plain XInput on Windows) copies a DualShock here.
function padFamily(ids) {
  if (ids.some(id => /054c|sony|playstation|dualshock|dualsense/i.test(id))) return 'ps';
  return ids.some(id => /045e/i.test(id)) ? 'xbox' : 'ps';
}
const padName = code => PAD_NAMES.any[code] || (PAD_NAMES[typeof late.gamepad !== 'undefined' && late.gamepad.family] || PAD_NAMES.ps)[code];
function keyLabel(code) {
  if (!code) return '';   // an action with nothing on this device (a retired one): no label
  if (code.includes('+')) return code.split('+').map(keyLabel).join(' + ');   // a chord: "Y + B", "Shift + j"
  if (isPadCode(code)) return padName(code) || code;
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3).toLowerCase();
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}
// Labels follow the device used last (input.device): gamepad buttons after a gamepad press, the mouse's buttons after a
// click in play (keys where the mouse has none), keys otherwise.
const usingPad = () => input.device === 'pad';
const usingMouse = () => input.device === 'mouse';
// (pass 453, Batman parity; Aleix: "Don't teach middle mouse, teach E") The middle button works, untaught: a prompt or the
// help panel shows the left and right buttons only, and the key where an action has neither.
const TAUGHT_MOUSE = new Set(['Mouse0', 'Mouse2']);
const mouseCode = action => ACTIONS[action].find(c => TAUGHT_MOUSE.has(c));
// extraMouse: a mouse input bound outside ACTIONS (the wheel), shown after the key.
function bindLabel(action, extraMouse) {
  const codes = ACTIONS[action];
  const pad = codes.filter(isPadCode);
  if (usingPad() && pad.length) return `[ ${pad.map(keyLabel).join(' / ')} ]`;
  const key = codes.find(isKeyCode), mouse = codes.find(c => TAUGHT_MOUSE.has(c));
  const parts = key ? [keyLabel(key)] : [];
  if (mouse) parts.push(keyLabel(mouse)); else if (extraMouse) parts.push(extraMouse);
  return `[ ${parts.join(' / ')} ]`;
}
// (pass 274, Aleix: "2 hands on the keyboard") What the game teaches: the keyboard's key alone ("[ J ]"), the pad's on a pad.
// (pass 410) A player who plays with the mouse (input.device 'mouse') is taught its buttons: "[ LMB ]", keys for the rest.
const keyBind = action => usingPad() ? bindLabel(action)
  : `[ ${keyLabel(usingMouse() && mouseCode(action) || ACTIONS[action].find(isKeyCode) || '')} ]`;
// The keyboard's camera: it swings round behind you as you walk and frames a fight (js/game-view.js).
const KEYBOARD_CAMERA = 'turns behind you as you walk and frames the fight';
const cameraLabel = () => usingPad() ? 'Right stick' : usingMouse() ? '[ Mouse ]' : '';
const moveLabel = () => usingPad() ? '[ Left stick ]' : `[ ${['up', 'left', 'down', 'right'].map(a => keyLabel(ACTIONS[a][0])).join(' ')} ]`;
const systemLabel = name => `[ ${keyLabel(usingPad() && SYSTEM_PAD[name] || SYSTEM_KEYS[name])} ]`;
const menuLabel = name => usingPad() ? keyLabel(MENU_PAD[name]) : MENU_KEYS[name].map(keyLabel).join('/');
// A changeable key's label on the Controls screen: "J / LMB", "Shift"; on a controller its button ("Left stick" to move).
function slotLabel(s) {
  const a = s.actions[0];
  if (usingPad()) return ['up', 'down', 'left', 'right'].includes(a) ? 'Left stick'
    : [...new Set(s.actions.map(x => bindLabel(x).replace(/^\[\s*|\s*\]$/g, '')))].join(', ');
  const key = keyLabel(slotKey(s)), mouse = ACTIONS[a].find(c => c.startsWith('Mouse'));
  return (key.length === 1 ? key.toUpperCase() : key) + (mouse ? ` / ${keyLabel(mouse)}` : '');
}
// The four ability keys together: "[ 1 2 3 4 ]", or the d-pad.
const abilityLabel = () => usingPad() ? '[ D-pad ]' : `[ ${[1, 2, 3, 4].map(n => keyLabel(ACTIONS[`ability${n}`].find(isKeyCode) || '')).join(' ')} ]`;
// Every control, from the live bindings and the device used last: [what it does, its binding ("[ j / LMB ]", or ''),
// a note after it ('' if none)]. The help panel (F1, js/hud.js) and the Controls screen (js/game-menus.js) read it.
// The keyboard's keys alone (keyBind, pass 274): the Controls screen's own slots still list the mouse buttons.
// online: the restart key opens the lobby instead.
function controlRows(online) {
  const pad = usingPad();
  return [
    ['Move', moveLabel(), ''], ['Camera', cameraLabel(), pad || usingMouse() ? 'rest it and the camera turns itself' : KEYBOARD_CAMERA],
    ['Camera behind', keyBind('recenter'), ''],
    ['Attack', keyBind('attack'), 'zips into the foe you push toward'], ['Counter', keyBind('counter'), 'tap while a blue sign shows'],
    ['Dodge', keyBind('dodge'), 'red blows; toward a foe, vault over him'], ['Jump', keyBind('jump'), ''],
    ['Stun', keyBind('stun'), 'dazes a foe'],
    ['Execution', keyBind('execute'), 'a full Might: takes a foe down'], ['Might Blast', keyBind('blast'), 'a full Might: a shockwave round you'],
    ['Abilities', abilityLabel(), ''], ['Interact', keyBind('interact'), 'talk, read'],
    online ? ['Lobby', systemLabel('restart'), ''] : ['Restart', systemLabel('restart'), 'twice'],
    [online ? 'Game menu' : 'Pause', systemLabel('pause'), ''],
    ...(pad ? [] : [['Help', `[ ${keyLabel(SYSTEM_KEYS.help)} ]`, '']]),   // F1 has no pad button
  ];
}

const input = {
  device: 'keyboard',   // 'keyboard', 'mouse' (keys with the mouse) or 'pad': the last one used, for button labels
  suspended: false,     // a blurred/hidden page must not poll held controller inputs back into play
  // Set the device used last; announces a change so labels can follow.
  use(device) { if (device !== this.device) { this.device = device; late.events.emit('device', { device }); } },
  // A key pressed: the keyboard, unless the mouse is in use and the key is one both share (moving, dodging, jumping, stun,
  // interact): a mouse player walks with WASD, so only a key the mouse does itself (J, L, the camera keys)
  // brings the keyboard's prompts back.
  useKey(code) {
    if (this.device === 'mouse' && !['attack', 'counter', 'recenter'].some(a => ACTIONS[a].includes(code))) return;
    this.use('keyboard');
  },
  held: new Set(),
  pressed: new Map(),   // code -> time of press (s); each press is consumed at most once
  // The buffer ages on simulation time (advanced once per fixed step by the loop in js/boot.js), not the wall clock:
  // slow motion, catch-up frames and stalls leave its window the same length of play.
  clock: 0,
  tick(dt) { this.clock += dt; },
  now() { return this.clock; },
  // A press with Shift held is its Shift code ('Shift+KeyJ', groundExec) when the action takes one; up() releases that code.
  shifted: new Map(),
  down(code) {
    if (this.held.has(code)) return;
    if (this.held.has('ShiftLeft') || this.held.has('ShiftRight')) {
      const s = 'Shift+' + code;
      if (ACTIONS.groundExec.includes(s)) { this.shifted.set(code, s); code = s; }
    }
    if (!this.held.has(code)) { this.held.add(code); this.pressed.set(code, this.now()); }
  },
  up(code) { const m = this.shifted.get(code) || code; this.shifted.delete(code); this.held.delete(m); },
  bindings: 0,          // bumped on every change of the key bindings (applyBindings), so drawn key caps can follow
  isHeld(action) { return ACTIONS[action].some(c => this.held.has(c)); },
  // The local player is guarding (a counter code shared with block counts only from the guard: touch's, since pass 410).
  guarding() { return typeof late.Game !== 'undefined' && !!late.Game.player && late.Game.player.ctl === this && late.Game.player.state === PS.BLOCK; },
  // The codes that press `action` now: a parry key shared with block only while guarding.
  live(action) {
    const codes = ACTIONS[action];
    return actionName(action) === 'counter' && !this.guarding() ? codes.filter(c => !ACTIONS.block.includes(c)) : codes;
  },
  // The code of the action's most recent buffered press (e.g. which flick switched target), or null.
  pressedCode(action) {
    let best = null;
    for (const c of ACTIONS[action]) if (this.pressed.has(c) && (!best || this.pressed.get(c) > this.pressed.get(best))) best = c;
    return best;
  },
  // True if the action was pressed within the buffer window. Does not consume.
  peek(action) {
    const t = this.now();
    return this.live(action).some(c => this.pressed.has(c) && t - this.pressed.get(c) <= CONFIG.input.buffer);
  },
  consume(action) {
    if (!this.peek(action)) return false;
    for (const c of this.live(action)) this.pressed.delete(c);
    return true;
  },
  // During a hit-pause the buffer clock stops: pending presses age by the frozen time, so none expire.
  hold(dt) { for (const [c, t] of this.pressed) this.pressed.set(c, t + dt); },
  // Drops every press waiting in the buffer, so nothing made before a scene, a menu or a pause acts after it. A key still
  // held stays held (Aleix, 2026-12-05: "Maintaining a movement key, showing the cutscene, then resuming, the key should
  // still move the character"): its keyup arrives whatever is on screen. `all` lets go of the held keys too, for when
  // their keyups can be lost (the page lost focus).
  clear(all = false) { if (all) this.held.clear(); this.pressed.clear(); },
};

// Persistent options (pause menu). Stored per browser; failures fall back to defaults.
const SETTINGS_KEY = 'combat-arena-3d.settings';
// `v`: the settings format (2 since v7.18: the one-time volume migration below has run; 3 since pass 414: the FPS
// counter's one-time switch-on below has run). `keys`: the player's own keys,
// { slot id: code } for each BIND_SLOTS slot moved off its default (bindKey).
const DEFAULT_SETTINGS = Object.freeze({ v: 3, sensitivity: 5, invert: false, hudScale: 1,
  graphics: CONFIG.VISUALS.defaultQuality, volume: 5, music: 6, cameraMotion: 100, lessons: true, fpsCounter: true, practiceFight: 1, keys: Object.freeze({}) });
// The operating system asks for reduced motion: camera motion starts off until the player chooses otherwise.
const prefersReducedMotion = () => { try { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
// Camera motion: a percentage from 0 (off) to 100 (full, as designed). Saved booleans from before the slider: true is full,
// false is off. The 0..1 share of it, read every frame by the camera's motions (js/camera-feel.js and the shake).
const cameraScale = () => { const v = typeof settings !== 'undefined' && settings ? settings.cameraMotion : 100; return v === false ? 0 : Number.isFinite(v) ? clamp(v, 0, 100) / 100 : 1; };
// Saved graphics choices from before the one preset: Low and High (pass 57), then Auto and Ultra (pass 411) all became Normal.
const OLD_GRAPHICS = Object.freeze({ low: 'normal', high: 'normal', auto: 'normal', ultra: 'normal' });
// The preset to draw with: the saved one (the tests' hidden `bare` included), else Normal.
const graphicsPreset = () => settings.graphics in CONFIG.VISUALS.quality ? settings.graphics : CONFIG.VISUALS.defaultQuality;
function readSettings(value) {
  const clean = { ...DEFAULT_SETTINGS, keys: {} };
  if (prefersReducedMotion()) clean.cameraMotion = 0;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return clean;
  for (const key of ['invert', 'lessons', 'fpsCounter'])
    if (typeof value[key] === 'boolean') clean[key] = value[key];
  // Camera motion: a saved boolean (before the slider) is full or off; a number is a percentage.
  if (typeof value.cameraMotion === 'boolean') clean.cameraMotion = value.cameraMotion ? 100 : 0;
  else if (Number.isFinite(value.cameraMotion)) clean.cameraMotion = Math.round(clamp(value.cameraMotion, 0, 100));
  // Preserve a steadier view when either of the former camera options was disabled.
  if (value.screenShake === false) clean.cameraMotion = 0;
  for (const [key, min, max, step] of [['sensitivity', 1, 10, 1], ['hudScale', 0.7, 1.5, 0.1], ['volume', 0, 10, 1], ['music', 0, 10, 1]])
    if (Number.isFinite(value[key])) clean[key] = Math.round(clamp(value[key], min, max) / step) / (1 / step);
  const v = Number.isFinite(value.v) ? value.v : 0;
  if (clean.volume === 8 && v < 2) clean.volume = 5;   // v7.14: the old default 8 became 5, once (not a later choice of 8)
  if (v < 3) clean.fpsCounter = true;   // pass 414 (Aleix): the counter shows by default; an Off saved before then was the old default, so it turns on once
  if (Object.hasOwn(CONFIG.VISUALS.quality, value.graphics || '')) clean.graphics = value.graphics;
  else if (typeof value.graphics === 'string' && Object.hasOwn(OLD_GRAPHICS, value.graphics)) clean.graphics = OLD_GRAPHICS[value.graphics];
  if (CONFIG.practice.fights.includes(value.practiceFight)) clean.practiceFight = value.practiceFight;   // Practice's Speed
  if (value.keys && typeof value.keys === 'object') {   // known slots, keys an action may take, no key twice
    const saved = new Set(BIND_SLOTS.map(s => value.keys[s.id]).filter(bindableKey));   // a later slot (`alt`) yields its default to a saved key
    const used = new Set(BIND_SLOTS.filter(s => !bindableKey(value.keys[s.id]) && !(s.alt && saved.has(slotDefault(s)))).map(slotDefault));
    for (const s of BIND_SLOTS) {
      const k = value.keys[s.id];
      if (bindableKey(k) && k !== slotDefault(s) && !used.has(k)) { clean.keys[s.id] = k; used.add(k); }
    }
    // (pass 325) a slot added later (the camera keys) whose default a player's saved key already holds takes its first free
    // `alt`, rather than the clash below wiping every saved key
    for (const s of BIND_SLOTS) if (s.alt && !clean.keys[s.id] && Object.values(clean.keys).includes(slotDefault(s))) {
      const held = new Set([...Object.values(clean.keys), ...BIND_SLOTS.filter(x => !clean.keys[x.id]).map(slotDefault)]);
      const k = s.alt.find(a => !held.has(a)); if (k) clean.keys[s.id] = k;
    }
    if (BIND_SLOTS.some(s => !clean.keys[s.id] && Object.values(clean.keys).includes(slotDefault(s)))) clean.keys = {};   // a clash: start over
  }
  return clean;
}
let savedSettings = null;
try { savedSettings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null'); } catch (e) { /* defaults */ }
const settings = readSettings(savedSettings);
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ } }
applyBindings();

late.register({ get DEFAULT_ACTIONS() { return DEFAULT_ACTIONS; }, get ACTIONS() { return ACTIONS; }, get aliasActions() { return aliasActions; }, set aliasActions(v) { aliasActions = v; }, get SYSTEM_KEYS() { return SYSTEM_KEYS; }, get SYSTEM_PAD() { return SYSTEM_PAD; }, get MENU_KEYS() { return MENU_KEYS; }, get MENU_PAD() { return MENU_PAD; }, get GAME_CODES() { return GAME_CODES; }, get isPadCode() { return isPadCode; }, get isTouchCode() { return isTouchCode; }, get isKeyCode() { return isKeyCode; }, get BIND_SLOTS() { return BIND_SLOTS; }, get bound() { return bound; }, get doable() { return doable; }, get slotDefault() { return slotDefault; }, get slotKey() { return slotKey; }, get bindableKey() { return bindableKey; }, get applyBindings() { return applyBindings; }, set applyBindings(v) { applyBindings = v; }, get bindKey() { return bindKey; }, set bindKey(v) { bindKey = v; }, get resetBindings() { return resetBindings; }, set resetBindings(v) { resetBindings = v; }, get KEY_LABELS() { return KEY_LABELS; }, get PAD_NAMES() { return PAD_NAMES; }, get padFamily() { return padFamily; }, set padFamily(v) { padFamily = v; }, get padName() { return padName; }, get keyLabel() { return keyLabel; }, set keyLabel(v) { keyLabel = v; }, get usingPad() { return usingPad; }, get usingMouse() { return usingMouse; }, get TAUGHT_MOUSE() { return TAUGHT_MOUSE; }, get mouseCode() { return mouseCode; }, get bindLabel() { return bindLabel; }, set bindLabel(v) { bindLabel = v; }, get keyBind() { return keyBind; }, get KEYBOARD_CAMERA() { return KEYBOARD_CAMERA; }, get cameraLabel() { return cameraLabel; }, get moveLabel() { return moveLabel; }, get systemLabel() { return systemLabel; }, get menuLabel() { return menuLabel; }, get slotLabel() { return slotLabel; }, set slotLabel(v) { slotLabel = v; }, get abilityLabel() { return abilityLabel; }, get controlRows() { return controlRows; }, set controlRows(v) { controlRows = v; }, get input() { return input; }, get SETTINGS_KEY() { return SETTINGS_KEY; }, get DEFAULT_SETTINGS() { return DEFAULT_SETTINGS; }, get prefersReducedMotion() { return prefersReducedMotion; }, get cameraScale() { return cameraScale; }, get OLD_GRAPHICS() { return OLD_GRAPHICS; }, get graphicsPreset() { return graphicsPreset; }, get readSettings() { return readSettings; }, set readSettings(v) { readSettings = v; }, get savedSettings() { return savedSettings; }, set savedSettings(v) { savedSettings = v; }, get settings() { return settings; }, get saveSettings() { return saveSettings; }, set saveSettings(v) { saveSettings = v; } });
export { DEFAULT_ACTIONS, ACTIONS, aliasActions, SYSTEM_KEYS, SYSTEM_PAD, MENU_KEYS, MENU_PAD, GAME_CODES, isPadCode, isTouchCode, isKeyCode, BIND_SLOTS, bound, doable, slotDefault, slotKey, bindableKey, applyBindings, bindKey, resetBindings, KEY_LABELS, PAD_NAMES, padFamily, padName, keyLabel, usingPad, usingMouse, TAUGHT_MOUSE, mouseCode, bindLabel, keyBind, KEYBOARD_CAMERA, cameraLabel, moveLabel, systemLabel, menuLabel, slotLabel, abilityLabel, controlRows, input, SETTINGS_KEY, DEFAULT_SETTINGS, prefersReducedMotion, cameraScale, OLD_GRAPHICS, graphicsPreset, readSettings, savedSettings, settings, saveSettings };
