'use strict';
// The open world's controls on every PC device (finish-line rows 2 and 16): a pad, Xbox or PlayStation, presses every
// move of Shadow of War's layout (chords too), turns the camera, opens and drives the menu, and every word on screen
// names its own buttons; keyboard and mouse press the same moves on Shadow of War's PC keys. The touch pad stays off.
// Runs src/ow/view/input.ts against a small fake DOM. node tests/ow-input.cjs
const assert = require('node:assert/strict');

// ---- a fake page: just what the controls and the touch pad touch ----
const listeners = {};
const el = () => { const e = { style: {}, className: '', children: [], classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, dataset: {},
  appendChild(c) { this.children.push(c); return c; }, append(...c) { this.children.push(...c); }, addEventListener() {}, setAttribute() {}, removeAttribute() {},
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }), querySelector: () => null, querySelectorAll: () => [], requestPointerLock() {}, set innerHTML(v) {}, get innerHTML() { return ''; } }; return e; };
let menuButtons = [];
globalThis.document = { createElement: el, body: el(), documentElement: el(), pointerLockElement: null, activeElement: null, querySelectorAll: () => menuButtons };
globalThis.addEventListener = (t, f) => { (listeners[t] = listeners[t] || []).push(f); };
globalThis.removeEventListener = () => {};
globalThis.matchMedia = () => ({ matches: true });   // a coarse pointer: the touch pad must still stay off
globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
globalThis.localStorage = { getItem: () => null, setItem() {} };
let pads = [];
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
const fire = (t, e) => { for (const f of listeners[t] || []) f(e); };
const pad = (id, pressed = [], axes = [0, 0, 0, 0]) => ({ id, index: 0, connected: true, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })) });

(async () => {
  const { Controls } = await import('../src/ow/view/input.ts');
  const { BTN } = await import('../src/ow/sim/world.ts');
  const canvas = el();
  const c = new Controls(canvas);
  assert.equal(c.touch.enabled, false, 'no touch pad, even on a coarse pointer');

  // ---- keyboard and mouse: Shadow of War's PC keys ----
  const key = (code, shift = false) => { fire('keydown', { code, shiftKey: shift, repeat: false, preventDefault() {} }); const p = c.read(1 / 60).press; fire('keyup', { code, shiftKey: shift }); return p; };
  for (const [code, bit] of [['Space', BTN.dodge], ['KeyE', BTN.stun], ['KeyF', BTN.execute], ['KeyR', BTN.blast], ['KeyG', BTN.blast], ['KeyT', BTN.interact], ['KeyJ', BTN.attack], ['KeyL', BTN.counter]])
    assert.ok(key(code) & bit, `${code} presses its move`);
  document.pointerLockElement = canvas;
  const listenersCanvas = [];
  canvas.addEventListener = (t, f) => listenersCanvas.push([t, f]);
  const c2 = new Controls(canvas);
  const mouse = b => { for (const [t, f] of listenersCanvas) if (t === 'mousedown') f({ button: b }); return c2.read(1 / 60).press; };
  assert.ok(mouse(0) & BTN.attack, 'the left button strikes');
  assert.ok(mouse(2) & BTN.counter, 'the right button counters');
  assert.equal(c.device, 'keys');
  assert.equal(c.key('attack'), 'Left click'); assert.equal(c.key('execute'), 'F');
  fire('keydown', { code: 'KeyW', shiftKey: false, repeat: false, preventDefault() {} });
  c.yaw = 0; const fw = c.read(1 / 60); fire('keyup', { code: 'KeyW' });
  assert.ok(fw.mz > 0.99 && Math.abs(fw.mx) < 1e-6, 'W walks into the screen');

  // ---- a pad: Xbox first ----
  const step = (p) => { pads = [p]; return c.read(1 / 60); };
  step(pad('Xbox 360 Controller (XInput STANDARD GAMEPAD)'));
  const tap = (id, buttons) => { step(pad(id, buttons)); const p = c.input.press; step(pad(id)); return p; };
  const X = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)';
  // standard mapping: 0 A, 1 B, 2 X, 3 Y, 5 RB, 9 Start
  assert.ok(tap(X, [2]) & BTN.attack, 'X strikes');
  assert.ok(tap(X, [3]) & BTN.counter, 'Y counters');
  assert.ok(tap(X, [0]) & BTN.dodge, 'A evades');
  assert.ok(tap(X, [1]) & BTN.stun, 'B stuns');
  assert.ok(tap(X, [5]) & BTN.interact, 'RB interacts');
  { step(pad(X, [3])); step(pad(X, [3, 1])); const p = c.input.press; step(pad(X)); assert.ok(p & BTN.execute, 'Y+B: the Execution'); }
  { step(pad(X, [2])); step(pad(X, [2, 0])); const p = c.input.press; step(pad(X)); assert.ok(p & BTN.blast, 'X+A: the Might Blast'); }
  assert.equal(c.device, 'pad'); assert.equal(c.pad, 'xbox');
  assert.equal(c.key('attack'), 'X'); assert.equal(c.key('execute'), 'Y+B'); assert.equal(c.key('interact'), 'RB');
  assert.ok(/Strike: X/.test(c.help()) && /left stick/.test(c.help()), 'the menu\'s help names the pad\'s buttons');
  // sticks: a small tilt is nothing, a full one runs; the right stick turns the camera
  c.yaw = 0;
  assert.equal(step(pad(X, [], [0.1, -0.1, 0, 0])).mz, 0, 'a resting stick does not creep');
  assert.ok(step(pad(X, [], [0, -1, 0, 0])).mz > 0.99, 'a full tilt runs');
  const y0 = c.yaw; step(pad(X, [], [0, 0, 1, 0])); assert.ok(c.yaw < y0, 'the right stick turns the camera');
  step(pad(X));

  // ---- the menu on a pad ----
  let opened = 0; c.onPause = () => { opened++; c.paused = !c.paused; };
  tap(X, [9]); assert.equal(c.paused, true, 'Start opens the menu');
  let clicked = '';
  const btn = name => ({ offsetParent: {}, disabled: false, focus() { document.activeElement = this; }, scrollIntoView() {}, click() { clicked = name; } });
  menuButtons = [btn('resume'), btn('skills'), btn('gear')];
  document.activeElement = null;
  step(pad(X, [13])); step(pad(X));   // D-pad down
  assert.equal(document.activeElement, menuButtons[0], 'the D-pad moves onto the first button');
  step(pad(X, [13])); step(pad(X));
  assert.equal(document.activeElement, menuButtons[1], 'and on down the list');
  tap(X, [0]); assert.equal(clicked, 'skills', 'A chooses');
  tap(X, [1]); assert.equal(c.paused, false, 'B goes back to the game');
  assert.equal(c.input.press, 0, 'nothing pressed in the menu reaches the game');

  // ---- a PlayStation pad: its own names ----
  const P = 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)';
  assert.ok(tap(P, [2]) & BTN.attack, '□ strikes');
  assert.equal(c.pad, 'ps');
  assert.equal(c.key('attack'), '□'); assert.equal(c.key('counter'), '△'); assert.equal(c.key('dodge'), '✕'); assert.equal(c.key('stun'), '○');
  assert.equal(c.key('interact'), 'R1'); assert.equal(c.key('pause'), 'Options');

  // a key press hands the words back to the keyboard
  key('KeyJ'); pads = [];
  assert.equal(c.device, 'keys'); assert.equal(c.key('interact'), 'T');
  console.log('ow-input: ok');
})().catch(e => { console.error(e); process.exit(1); });
