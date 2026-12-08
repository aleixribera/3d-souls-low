// The open world's touch controls (finish-line row 16, the phone): the mobile action-game layout over the canvas.
// - The left half: a floating stick wherever the left thumb lands. Past a short throw it runs at full speed, as a key
//   does, so a fight feels the same on the phone as on the keyboard.
// - The right half: a drag turns the camera.
// - The right thumb's buttons round the attack: counter (blue), dodge, stun and jump; the Execution and the Might Blast
//   light up over them when Might is full; the hand (interact) shows only when there is something to do, with its word.
// - The menu button sits at the top right.
// Each button presses the sim's own bits (BTN), the same ones the keys and the pad press: one rule set for every device.
// It shows on a touch screen (a coarse pointer, or the first touch) and hides at a key press or a pad button.
import { BTN } from '../sim/world.ts';

interface Def { id: string; bit: number; size: number; r: number; a: number; label: string; icon: string }
const ICON: Record<string, string> = {
  attack: '<path d="M5 19 19 5"/><path d="M15 5h4v4"/><path d="M7 14l3 3"/>',
  counter: '<path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6z"/>',
  dodge: '<path d="M5 6l6 6-6 6"/><path d="M13 6l6 6-6 6"/>',
  stun: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  jump: '<path d="M12 20V5"/><path d="M6 11l6-6 6 6"/>',
  execute: '<path d="M4 20 20 4"/><path d="M4 4l16 16"/>',
  blast: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>',
  interact: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12"/><path d="M11 11.5v-2a1.5 1.5 0 0 1 3 0V12"/><path d="M14 10.5a1.5 1.5 0 0 1 3 0v4.5a6 6 0 0 1-6 6h-.5a6 6 0 0 1-5-2.7L4 15.5a1.5 1.5 0 0 1 2.5-1.6L8 15.5"/>',
  pause: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
// right/bottom of each centre from the attack's centre, in px at the reference height; a the angle (0 = left, 90 = up)
const DEFS: Def[] = [
  { id: 'attack', bit: BTN.attack, size: 84, r: 0, a: 0, label: 'Attack', icon: ICON.attack },
  { id: 'counter', bit: BTN.counter, size: 62, r: 100, a: 88, label: 'Counter', icon: ICON.counter },
  { id: 'dodge', bit: BTN.dodge, size: 62, r: 100, a: 10, label: 'Dodge', icon: ICON.dodge },
  { id: 'stun', bit: BTN.stun, size: 52, r: 104, a: 49, label: 'Stun', icon: ICON.stun },
  { id: 'jump', bit: BTN.jump, size: 50, r: 172, a: -2, label: 'Jump', icon: ICON.jump },
  { id: 'execute', bit: BTN.execute, size: 52, r: 178, a: 62, label: 'Execution', icon: ICON.execute },
  { id: 'blast', bit: BTN.blast, size: 52, r: 176, a: 30, label: 'Might Blast', icon: ICON.blast },
  { id: 'interact', bit: BTN.interact, size: 60, r: 186, a: 98, label: '', icon: ICON.interact },
];
const REF_H = 412, ANCHOR = [96, 84], STICK_R = 58, FULL_AT = 0.55, DEAD = 0.12;
const LOOK_X = 0.0068, LOOK_Y = 0.0045;

type Ptr = { kind: 'stick'; x0: number; y0: number } | { kind: 'look'; x: number; y: number } | { kind: 'button'; el: HTMLElement };

export class TouchPad {
  /** the game is not for phones (Aleix, 2026-12-08): set, the pad never shows */
  static disabled = false;
  enabled = false;
  /** the stick: x right, y forward, length 0..1 */
  readonly move = { x: 0, y: 0 };
  /** camera turn since the last read, in radians */
  look = { yaw: 0, pitch: 0 };
  /** bits pressed since the last read */
  pressed = 0;
  /** what the bench reads: presses delivered, stick and camera use */
  readonly stats = { presses: 0, stickMs: 0, lookPx: 0 };
  onPause: (() => void) | null = null;
  private readonly root: HTMLDivElement;
  private readonly base: HTMLDivElement;
  private readonly knob: HTMLDivElement;
  private readonly buttons = new Map<string, HTMLElement>();
  private readonly ptrs = new Map<number, Ptr>();
  private scale = 1;
  private state = { might: -1, prompt: '' };
  private stickAt = 0;
  private sign = 0;

  constructor() {
    const root = this.root = document.createElement('div');
    root.id = 'ow-touch'; root.hidden = true; root.setAttribute('aria-hidden', 'true');
    this.base = document.createElement('div'); this.base.className = 'tp-stick';
    this.knob = document.createElement('div'); this.knob.className = 'tp-knob';
    this.base.appendChild(this.knob); root.appendChild(this.base);
    for (const d of DEFS) {
      const b = document.createElement('div');
      b.className = 'tp-btn tp-' + d.id; b.dataset.id = d.id;
      b.innerHTML = `<svg viewBox="0 0 24 24" focusable="false">${d.icon}</svg><span>${d.label}</span>`;
      root.appendChild(b); this.buttons.set(d.id, b);
    }
    const menu = document.createElement('div');
    menu.className = 'tp-btn tp-pause'; menu.dataset.id = 'pause';
    menu.innerHTML = `<svg viewBox="0 0 24 24" focusable="false">${ICON.pause}</svg>`;
    root.appendChild(menu); this.buttons.set('pause', menu);
    document.body.appendChild(root);
    root.addEventListener('pointerdown', e => this.down(e));
    for (const t of ['pointermove', 'pointerup', 'pointercancel'] as const) root.addEventListener(t, e => this.track(e));
    root.addEventListener('contextmenu', e => e.preventDefault());

    let coarse = false;
    try { coarse = matchMedia('(pointer: coarse)').matches; } catch { coarse = false; }
    if (coarse) this.enable(true);
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') this.enable(true); }, { capture: true, passive: true });
    addEventListener('touchstart', () => this.enable(true), { capture: true, passive: true });
    addEventListener('keydown', e => { if (!coarse && !e.repeat && e.code !== 'Escape') this.enable(false); }, { capture: true, passive: true });
    addEventListener('resize', () => this.layout());
    this.layout();
  }

  enable(on: boolean): void {
    if (on && TouchPad.disabled) return;
    if (on === this.enabled) return;
    this.enabled = on;
    document.documentElement.classList.toggle('touch', on);
    this.root.hidden = !on;
    if (!on) this.release();
  }

  /** Let go of everything held (the menu opened, the page hidden). */
  release(): void {
    for (const p of this.ptrs.values()) if (p.kind === 'button') p.el.classList.remove('down');
    this.ptrs.clear(); this.move.x = this.move.y = 0; this.base.classList.remove('on');
  }

  /** What the HUD knows each frame: Might (0..1) lights the Execution and the Blast; the hand shows with its word; a
   *  blow's sign (1 blue, 2 red) lights the button that answers it. */
  update(might: number, prompt: string, sign = 0): void {
    if (sign !== this.sign) {   // the blow coming now: the counter glows blue on a blue sign, the dodge red on a red one
      this.sign = sign;
      this.buttons.get('counter')!.classList.toggle('cue', sign === 1);
      this.buttons.get('dodge')!.classList.toggle('cue', sign === 2);
    }
    const full = might >= 0.999;
    if (full !== this.state.might >= 0.999 || this.state.might < 0) {
      this.buttons.get('execute')!.classList.toggle('ready', full);
      this.buttons.get('blast')!.classList.toggle('ready', full);
    }
    this.state.might = might;
    if (prompt !== this.state.prompt) {
      this.state.prompt = prompt;
      const b = this.buttons.get('interact')!;
      b.classList.toggle('on', !!prompt);
      b.querySelector('span')!.textContent = prompt;
    }
  }

  private layout(): void {
    const k = this.scale = Math.max(0.9, Math.min(1.25, innerHeight / REF_H));
    for (const d of DEFS) {
      const b = this.buttons.get(d.id)!, s = d.size * k, a = d.a * Math.PI / 180, st = b.style;
      st.width = st.height = s.toFixed(1) + 'px';
      st.right = `calc(var(--safe-r) + ${((ANCHOR[0] + Math.cos(a) * d.r) * k - s / 2).toFixed(1)}px)`;
      st.bottom = `calc(var(--safe-b) + ${((ANCHOR[1] + Math.sin(a) * d.r) * k - s / 2).toFixed(1)}px)`;
    }
    const p = this.buttons.get('pause')!.style, ps = 50 * k;
    p.width = p.height = ps.toFixed(1) + 'px';
    this.base.style.width = this.base.style.height = (STICK_R * 2 * k).toFixed(1) + 'px';
  }

  private down(e: PointerEvent): void {
    e.preventDefault();
    try { this.root.setPointerCapture(e.pointerId); } catch { /* gone already */ }
    this.goFullscreen();
    const el = (e.target as HTMLElement).closest?.('.tp-btn') as HTMLElement | null;
    if (el && (el.dataset.id !== 'interact' || el.classList.contains('on'))) {
      this.ptrs.set(e.pointerId, { kind: 'button', el });
      el.classList.add('down');
      const id = el.dataset.id!;
      if (id === 'pause') { this.release(); this.onPause?.(); return; }
      const d = DEFS.find(x => x.id === id)!;
      this.pressed |= d.bit; this.stats.presses++;
      if (navigator.vibrate) try { navigator.vibrate(6); } catch { /* not allowed yet */ }
      return;
    }
    if (e.clientX < innerWidth * 0.45 && ![...this.ptrs.values()].some(p => p.kind === 'stick')) {
      this.ptrs.set(e.pointerId, { kind: 'stick', x0: e.clientX, y0: e.clientY });
      this.base.style.left = e.clientX + 'px'; this.base.style.top = e.clientY + 'px';
      this.base.classList.add('on'); this.knob.style.transform = 'translate(-50%,-50%)';
      this.stickAt = performance.now();
      return;
    }
    this.ptrs.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY });
  }

  private track(e: PointerEvent): void {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const end = e.type !== 'pointermove';
    if (p.kind === 'button') { if (end) p.el.classList.remove('down'); }
    else if (p.kind === 'stick') {
      const R = STICK_R * this.scale, dx = e.clientX - p.x0, dy = e.clientY - p.y0, l = Math.hypot(dx, dy);
      // past a short throw the stick is a key held down: full speed, as on the keyboard
      const m = end ? 0 : Math.min(1, l / R), tilt = m < DEAD ? 0 : Math.min(1, (m - DEAD) / (FULL_AT - DEAD));
      this.move.x = l ? dx / l * tilt : 0; this.move.y = l ? -dy / l * tilt : 0;
      const c = Math.min(l, R), kx = l ? dx / l * c : 0, ky = l ? dy / l * c : 0;
      this.knob.style.transform = `translate(calc(-50% + ${kx.toFixed(1)}px), calc(-50% + ${ky.toFixed(1)}px))`;
      if (end) { this.base.classList.remove('on'); this.stats.stickMs += performance.now() - this.stickAt; }
    } else {
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (!end) { this.look.yaw -= dx * LOOK_X; this.look.pitch += dy * LOOK_Y; this.stats.lookPx += Math.abs(dx) + Math.abs(dy); }
    }
    if (end) this.ptrs.delete(e.pointerId);
  }

  /** Read and clear what was pressed and turned since the last frame. */
  take(): { press: number; yaw: number; pitch: number } {
    const r = { press: this.pressed, yaw: this.look.yaw, pitch: this.look.pitch };
    this.pressed = 0; this.look.yaw = 0; this.look.pitch = 0;
    return r;
  }

  // a phone browser (not the installed app) goes full screen and turns sideways at the first touch, where it may
  private triedFull = false;
  private goFullscreen(): void {
    if (this.triedFull) return;
    this.triedFull = true;
    let standalone = false;
    try { standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches; } catch { standalone = false; }
    const el = document.documentElement;
    if (standalone || document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      return o.lock?.('landscape');
    }).catch(() => { /* not allowed here (iOS, a desktop): the page plays as it is */ });
  }
}
