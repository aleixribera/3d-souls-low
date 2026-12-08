// The open world's controls, controller first and built for a PC (Aleix, 2026-12-08: "Make the game controller first,
// PS4 or XBOX, and built for a PC, with keyboard and mouse also working like in Shadow of War, drop every other thing").
// Shadow of War's layout: on a pad X/□ strike, Y/△ counter, A/✕ evade and vault, B/○ stun, Y+B the Execution, X+A the
// Might Blast, RB/R1 interact, R3 the camera behind, Start/Options the menu; on keyboard and mouse the left button
// strikes, the right counters, Space evades, E stuns, F executes, R the Might Blast (G too), T interacts (the
// game's bind table, src/systems/input/binds.ts, with the player's saved keys). The move is turned by the camera's yaw.
// `device` and `pad` say which hands play now, so every word on screen names the right button for them. A pad drives
// the menu too (D-pad or stick to move, A/✕ to choose, B/○ or Start to go back) and rumbles on the blows that matter.
// The touch pad (view/touch.ts) is off: the game is not for phones.
import { resolveBindings, SYSTEM_KEYS, type SavedKeys } from '../../systems/input/binds.ts';
import { BTN, type Input } from '../sim/world.ts';
import { TouchPad } from './touch.ts';

TouchPad.disabled = true;   // not for phones

const ACTION_BTN: Record<string, number> = { attack: BTN.attack, counter: BTN.counter, dodge: BTN.dodge, stun: BTN.stun, execute: BTN.execute, blast: BTN.blast, interact: BTN.interact, jump: BTN.jump };
// a controller's buttons (standard mapping) by the bind table's codes
const PAD: Record<number, string> = { 0: 'PadA', 1: 'PadB', 2: 'PadX', 3: 'PadY', 4: 'PadLB', 5: 'PadRB', 6: 'PadLT', 7: 'PadRT', 11: 'PadR3', 12: 'PadUp', 13: 'PadDown', 14: 'PadLeft', 15: 'PadRight' };

export class Controls {
  readonly input: Input = { mx: 0, mz: 0, press: 0, hold: 0 };
  yaw = Math.PI; pitch = 0.05;
  sinceHand = 99;
  paused = false;
  private readonly codes = new Map<string, number>();   // code -> buttons
  private readonly moves: Record<string, string[]> = {};
  private readonly down = new Set<string>();
  private pressed = 0;
  private padWas: boolean[] = [];
  private shift = false;
  onPause: (() => void) | null = null;
  readonly touch = new TouchPad();
  /** the hands in use: the HUD's key names follow it */
  device: 'keys' | 'pad' | 'touch' = 'keys';
  /** the pad's family, from its id: its buttons' names and glyphs */
  pad: 'xbox' | 'ps' = 'xbox';
  /** called when the hands in use change, so the words on screen can follow */
  onDevice: (() => void) | null = null;
  private padIndex = -1;
  private navWas = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.touch.enable(false);   // not for phones (Aleix, 2026-12-08)
    let keys: SavedKeys | null = null;
    try { keys = (JSON.parse(localStorage.getItem('combat-arena-3d.settings') || 'null') || {}).keys || null; } catch { keys = null; }
    const b = resolveBindings(keys, {});
    for (const [action, bit] of Object.entries(ACTION_BTN)) for (const c of b[action] || []) this.codes.set(c, (this.codes.get(c) || 0) | bit);
    for (const m of ['up', 'down', 'left', 'right']) this.moves[m] = b[m] || [];
    // Shadow of War's PC key for the Might Blast's place (Wraith Flash) beside our own G
    if (!this.codes.has('KeyR')) this.codes.set('KeyR', BTN.blast);
    addEventListener('gamepadconnected', e => { this.padIndex = e.gamepad.index; this.pad = padKind(e.gamepad.id); this.use('pad'); });
    addEventListener('gamepaddisconnected', e => { if (e.gamepad.index === this.padIndex) { this.padIndex = -1; this.use('keys'); } });
    addEventListener('keydown', e => {
      if (e.code === SYSTEM_KEYS.pause) { this.onPause?.(); return; }
      if (this.device !== 'keys') this.use('keys');
      this.shift = e.shiftKey;
      if (e.repeat) return;
      this.down.add(e.code);
      const bit = this.codes.get((e.shiftKey ? 'Shift+' : '') + e.code) ?? this.codes.get(e.code);
      if (bit) { this.pressed |= bit; e.preventDefault(); }
      if (e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', e => { this.down.delete(e.code); this.shift = e.shiftKey; });
    addEventListener('blur', () => this.down.clear());
    canvas.addEventListener('mousedown', e => {
      if (this.device !== 'keys') this.use('keys');
      if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.()?.catch?.(() => {}); return; }
      const bit = this.codes.get('Mouse' + e.button);
      if (bit) this.pressed |= bit;
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => {
      if (document.pointerLockElement !== canvas) return;
      this.yaw -= e.movementX * 0.0025; this.pitch = Math.max(-0.5, Math.min(0.9, this.pitch + e.movementY * 0.002));
      this.sinceHand = 0;
    });
    void this.shift;
  }

  /** The input for this frame (presses since the last frame, the move turned by the camera's yaw). */
  read(dt: number): Input {
    const I = this.input, held = (m: string) => this.moves[m].some(c => this.down.has(c)) ? 1 : 0;
    let fx = held('up') - held('down'), sx = held('right') - held('left');
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const ax = pad.axes, now = pad.buttons.map(b => b.pressed);
      if (Math.hypot(ax[0], ax[1]) > 0.5 || now.some(Boolean)) { this.padIndex = pad.index; this.pad = padKind(pad.id); if (this.device !== 'pad') this.use('pad'); }
      if (pad.index !== this.padIndex) continue;
      const fresh = (i: number) => now[i] && !this.padWas[i];
      if (fresh(9)) this.onPause?.();
      if (this.paused) { this.menuNav(pad, now); this.padWas = now; continue; }
      // the left stick: a radial dead zone, then the rest of the throw scaled to full (no creep, no dead band at the edge)
      const lm = Math.hypot(ax[0], ax[1]);
      if (lm > 0.18) { const k = Math.min(1, (lm - 0.18) / 0.72) / lm; sx = ax[0] * k; fx = -ax[1] * k; }
      // the right stick turns the camera: a curve, so small moves aim finely and a full throw turns fast
      const rm = Math.hypot(ax[2], ax[3]);
      if (rm > 0.15) {
        const c = Math.pow(Math.min(1, (rm - 0.15) / 0.8), 1.6) / rm;
        this.yaw -= ax[2] * c * 3.4 * dt; this.pitch = Math.max(-0.5, Math.min(0.9, this.pitch + ax[3] * c * 2.0 * dt)); this.sinceHand = 0;
      }
      // chords first: Y+B the Execution, X+A the Might Blast (binds.ts)
      if ((fresh(3) || fresh(1)) && now[3] && now[1]) this.pressed |= BTN.execute;
      else if ((fresh(2) || fresh(0)) && now[2] && now[0]) this.pressed |= BTN.blast;
      else for (const [i, code] of Object.entries(PAD)) if (fresh(+i)) this.pressed |= this.codes.get(code) || 0;
      if (fresh(8)) this.onPause?.();   // Back / Share: the menu too
      this.padWas = now;
    }
    // the touch pad: its stick when it is held, its camera drag and its buttons
    const T = this.touch;
    if (T.enabled) {
      if (T.move.x || T.move.y) { sx = T.move.x; fx = T.move.y; }
      const t = T.take();
      if (t.yaw || t.pitch) { this.yaw += t.yaw; this.pitch = Math.max(-0.5, Math.min(0.9, this.pitch + t.pitch)); this.sinceHand = 0; }
      this.pressed |= t.press;
    }
    const len = Math.hypot(fx, sx), k = len > 1 ? 1 / len : 1;
    fx *= k; sx *= k;
    // camera forward is (sin yaw, cos yaw); its right is (-cos yaw, sin yaw) for a camera looking along +z at yaw 0
    const fwx = Math.sin(this.yaw), fwz = Math.cos(this.yaw);
    I.mx = fwx * fx - fwz * sx; I.mz = fwz * fx + fwx * sx;
    I.press = this.paused ? 0 : this.pressed; this.pressed = 0;
    this.sinceHand += dt;
    return I;
  }

  /** Switches the hands in use and lets the screen's words follow. */
  private use(d: 'keys' | 'pad'): void { if (this.device !== d) { this.device = d; this.onDevice?.(); } }

  /** The menu on a pad: up and down (D-pad or stick) move between its buttons, A/✕ chooses, B/○ goes back. */
  private menuNav(pad: Gamepad, now: boolean[]): void {
    const fresh = (i: number) => now[i] && !this.padWas[i];
    const y = (now[13] ? 1 : 0) - (now[12] ? 1 : 0) || (Math.abs(pad.axes[1]) > 0.6 ? Math.sign(pad.axes[1]) : 0);
    const x = (now[15] ? 1 : 0) - (now[14] ? 1 : 0) || (Math.abs(pad.axes[0]) > 0.6 ? Math.sign(pad.axes[0]) : 0);
    const dir = y || x, t = performance.now();
    const list = [...document.querySelectorAll<HTMLElement>('#ow-pause button, #ow-pause a')].filter(b => b.offsetParent && !(b as HTMLButtonElement).disabled);
    if (!list.length) return;
    let i = list.indexOf(document.activeElement as HTMLElement);
    if (dir && (dir !== this.navWas || t - this.navAt > 220)) {
      i = i < 0 ? 0 : Math.max(0, Math.min(list.length - 1, i + dir));
      list[i].focus(); list[i].scrollIntoView({ block: 'nearest' }); this.navAt = t;
    }
    this.navWas = dir;
    if (fresh(0) && i >= 0) list[i].click();
    if (fresh(1)) this.onPause?.();
  }
  private navAt = 0;

  /** A short rumble on the pad in use, if it has one: a blow that lands on the player, an Execution, a captain's fall. */
  rumble(strong: number, weak: number, ms: number): void {
    if (this.device !== 'pad' || this.padIndex < 0) return;
    const pad = navigator.getGamepads?.()[this.padIndex] as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, p: object) => Promise<unknown> } }) | null;
    pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
  }

  /** The button that does an action on the hands in use, for the words on screen. */
  key(action: Action): string {
    if (this.device === 'pad') return (this.pad === 'ps' ? PS_NAMES : XBOX_NAMES)[action];
    return KEY_NAMES[action];
  }

  /** The whole control list for the menu, for the hands in use. */
  help(): string {
    const k = (a: Action) => this.key(a);
    const move = this.device === 'pad' ? 'Move: left stick · Camera: right stick' : 'Move: WASD · Camera: the mouse (click to capture it)';
    return `${move} · Strike: ${k('attack')} · Counter: ${k('counter')} on a blue sign · Evade: ${k('dodge')} (toward a foe: vault; dodge a red sign) · Stun: ${k('stun')} · Execution: ${k('execute')} and Might Blast: ${k('blast')} at full Might · Interact: ${k('interact')} (land, board, chests, recruit) · Menu: ${k('pause')}`;
  }
}

export type Action = 'attack' | 'counter' | 'dodge' | 'stun' | 'execute' | 'blast' | 'interact' | 'pause' | 'recenter';
const XBOX_NAMES: Record<Action, string> = { attack: 'X', counter: 'Y', dodge: 'A', stun: 'B', execute: 'Y+B', blast: 'X+A', interact: 'RB', pause: 'Menu', recenter: 'R3' };
const PS_NAMES: Record<Action, string> = { attack: '□', counter: '△', dodge: '✕', stun: '○', execute: '△+○', blast: '□+✕', interact: 'R1', pause: 'Options', recenter: 'R3' };
const KEY_NAMES: Record<Action, string> = { attack: 'Left click', counter: 'Right click', dodge: 'Space', stun: 'E', execute: 'F', blast: 'R', interact: 'T', pause: 'Esc', recenter: 'I' };

/** A pad's family from its id (Sony's vendor id 054c, or its names). */
function padKind(id: string): 'xbox' | 'ps' {
  return /054c|sony|dualshock|dualsense|playstation|^wireless controller/i.test(id) ? 'ps' : 'xbox';
}
