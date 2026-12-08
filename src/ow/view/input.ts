// The open world's controls: the game's bind table (src/systems/input/binds.ts), the same keys as every other mode,
// with the player's own saved keys. Keyboard, mouse and a controller map onto the sim's buttons; the move is turned
// by the camera's yaw so "forward" is into the screen. On a touch screen the touch pad (view/touch.ts) presses the same
// buttons, and `device` says which hands play now, so the HUD names the right key (or none, on touch).
import { resolveBindings, SYSTEM_KEYS, type SavedKeys } from '../../systems/input/binds.ts';
import { BTN, type Input } from '../sim/world.ts';
import { TouchPad } from './touch.ts';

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

  constructor(canvas: HTMLCanvasElement) {
    this.touch.onPause = () => this.onPause?.();
    if (this.touch.enabled) this.device = 'touch';
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.device = 'touch'; }, { capture: true, passive: true });
    let keys: SavedKeys | null = null;
    try { keys = (JSON.parse(localStorage.getItem('combat-arena-3d.settings') || 'null') || {}).keys || null; } catch { keys = null; }
    const b = resolveBindings(keys, {});
    for (const [action, bit] of Object.entries(ACTION_BTN)) for (const c of b[action] || []) this.codes.set(c, (this.codes.get(c) || 0) | bit);
    for (const m of ['up', 'down', 'left', 'right']) this.moves[m] = b[m] || [];
    addEventListener('keydown', e => {
      if (e.code === SYSTEM_KEYS.pause) { this.onPause?.(); return; }
      if (this.device === 'touch' && !this.touch.enabled) this.device = 'keys';
      else if (this.device === 'pad') this.device = 'keys';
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
      if (!pad) continue;
      const ax = pad.axes;
      if (Math.hypot(ax[0], ax[1]) > 0.2) { sx = ax[0]; fx = -ax[1]; }
      if (Math.hypot(ax[0], ax[1]) > 0.6 || pad.buttons.some(b => b.pressed)) { if (this.device !== 'pad') { this.device = 'pad'; this.touch.enable(false); } }
      if (Math.hypot(ax[2], ax[3]) > 0.15) { this.yaw -= ax[2] * 2.6 * dt; this.pitch = Math.max(-0.5, Math.min(0.9, this.pitch + ax[3] * 1.6 * dt)); this.sinceHand = 0; }
      const now = pad.buttons.map(b => b.pressed);
      const fresh = (i: number) => now[i] && !this.padWas[i];
      // chords first: Y+B the Execution, X+A the Might Blast (binds.ts)
      if ((fresh(3) || fresh(1)) && now[3] && now[1]) this.pressed |= BTN.execute;
      else if ((fresh(2) || fresh(0)) && now[2] && now[0]) this.pressed |= BTN.blast;
      else for (const [i, code] of Object.entries(PAD)) if (fresh(+i)) this.pressed |= this.codes.get(code) || 0;
      if (fresh(9)) this.onPause?.();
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

  /** The key that does an action on the hands in use, for the HUD's words: '' on touch (its buttons say it). */
  key(action: 'interact' | 'execute' | 'pause'): string {
    if (this.device === 'touch') return '';
    if (this.device === 'pad') return action === 'interact' ? 'RB' : action === 'execute' ? 'Y+B' : 'Start';
    return action === 'interact' ? 'T' : action === 'execute' ? 'F' : 'Esc';
  }
}
