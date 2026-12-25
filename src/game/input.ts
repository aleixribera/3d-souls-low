import type { Action, Input } from '../sim/types.ts'

type Device = 'keys' | 'pad'

const KEYS: Record<string, Action> = { KeyJ: 'light', KeyK: 'heavy', KeyL: 'guard', Space: 'dash', KeyE: 'heavy', KeyQ: 'guard', KeyI: 'art', KeyF: 'art' }
const MOVE: Record<string, [number, number]> = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [1, 0], KeyD: [-1, 0] }
const LOOK: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
const DEAD = 0.18

export interface MenuInput { up: boolean; down: boolean; left: boolean; right: boolean; ok: boolean; back: boolean; pause: boolean }

/** Keyboard, mouse and controller, all on at once. The last one used decides which names the screen shows. */
export class Controls {
  device: Device = 'keys'
  /** Camera turning asked for since the last read, in radians. */
  lookX = 0
  lookY = 0
  /** How fast the camera turns by hand, against the game's own speed, and 1 or -1 for which way up is. */
  turning = 1
  upright: 1 | -1 = 1
  onDevice: (device: Device) => void = () => {}
  private readonly down = new Set<string>()
  private readonly taps = new Set<string>()
  /** Pressed since the rules last took a step: a tap shorter than a frame still counts. */
  private readonly struck = new Set<string>()
  /** Held since a menu was open: the press that chose there must not also swing. */
  private readonly muted = new Set<string>()
  private readonly menuHeld = new Set<string>()
  private readonly out: Input = { mx: 0, mz: 0, light: false, heavy: false, guard: false, dash: false, art: false }

  constructor(surface: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.repeat) return
      this.use('keys')
      this.press(e.code)
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    })
    addEventListener('keyup', (e) => this.down.delete(e.code))
    addEventListener('blur', () => { this.down.clear(); this.struck.clear() })
    surface.addEventListener('mousedown', (e) => {
      this.use('keys')
      this.press(`Mouse${e.button}`)
    })
    addEventListener('mouseup', (e) => this.down.delete(`Mouse${e.button}`))
    addEventListener('contextmenu', (e) => e.preventDefault())
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== surface) return
      this.look(-e.movementX * 0.0026, e.movementY * 0.002)
    })
  }

  private look(x: number, y: number): void {
    this.lookX += x * this.turning
    this.lookY += y * this.turning * this.upright
  }

  private press(code: string): void {
    this.muted.delete(code)
    for (const set of [this.down, this.taps, this.struck]) set.add(code)
  }

  /** The rules have seen the presses. */
  spend(): void { this.struck.clear() }

  private acts(code: string): boolean { return (this.down.has(code) || this.struck.has(code)) && !this.muted.has(code) }

  private use(device: Device): void {
    if (device === this.device) return
    this.device = device
    this.onDevice(device)
  }

  private pad(): Gamepad | undefined {
    for (const p of navigator.getGamepads?.() ?? []) if (p?.connected && p.mapping === 'standard') return p
    return undefined
  }

  /** What the player asks for, with "ahead" meaning away from the camera. */
  read(dt: number, cameraYaw: number): Input {
    let x = 0, z = 0
    for (const code in MOVE) if (this.down.has(code)) { x += MOVE[code]![0]; z += MOVE[code]![1] }
    for (const code in LOOK) if (this.down.has(code)) this.look(LOOK[code]![0] * dt * 2.6, LOOK[code]![1] * dt * 1.6)
    const out = this.out
    out.light = this.acts('Mouse0') && !this.down.has('ShiftLeft')
    out.heavy = this.acts('Mouse0') && this.down.has('ShiftLeft')
    out.guard = this.acts('Mouse2')
    out.dash = false
    out.art = this.acts('Mouse1')
    for (const code in KEYS) if (this.acts(code)) out[KEYS[code]!] = true
    const pad = this.pad()
    if (pad) {
      const b = (i: number): boolean => {
        const held = (pad.buttons[i]?.value ?? 0) > 0.4
        if (!held) this.muted.delete(`Pad${i}`)
        return held && !this.muted.has(`Pad${i}`)
      }
      const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes
      if (Math.hypot(lx, ly) > DEAD) { x -= lx; z -= ly; this.use('pad') }
      if (Math.hypot(rx, ry) > DEAD) { this.look(-rx * dt * 3.2, ry * dt * 2); this.use('pad') }
      // Both shoulders at once, or a stick pressed in.
      if ((b(4) && b(5)) || b(10) || b(11)) { out.art = true; this.use('pad') }
      if (b(5) || b(2)) { out.light = true; this.use('pad') }
      if (b(7) || b(3)) { out.heavy = true; this.use('pad') }
      if (b(4) || b(6)) { out.guard = true; this.use('pad') }
      if (b(1) || b(0)) { out.dash = true; this.use('pad') }
    }
    const d = Math.hypot(x, z), k = d > 1 ? 1 / d : 1, sin = Math.sin(cameraYaw), cos = Math.cos(cameraYaw)
    out.mx = (z * sin + x * cos) * k
    out.mz = (z * cos - x * sin) * k
    return out
  }

  /** Fresh presses for the menus, read once a frame. `open` is whether a menu has them. */
  menu(open: boolean): MenuInput {
    const pad = this.pad(), now = new Set<string>()
    const b = (i: number): boolean => pad?.buttons[i]?.pressed ?? false
    const y = pad?.axes[1] ?? 0, x = pad?.axes[0] ?? 0
    if (b(12) || y < -0.5) now.add('up')
    if (b(13) || y > 0.5) now.add('down')
    if (b(14) || x < -0.5) now.add('left')
    if (b(15) || x > 0.5) now.add('right')
    if (b(0)) now.add('ok')
    if (b(1)) now.add('back')
    if (b(9)) now.add('pause')
    const fresh = (n: string): boolean => now.has(n) && !this.menuHeld.has(n)
    const key = (...codes: string[]): boolean => codes.some((c) => this.taps.has(c))
    const out = {
      up: fresh('up') || key('KeyW', 'ArrowUp'), down: fresh('down') || key('KeyS', 'ArrowDown'), left: fresh('left') || key('KeyA', 'ArrowLeft'), right: fresh('right') || key('KeyD', 'ArrowRight'),
      ok: fresh('ok') || key('Enter', 'KeyJ', 'Space'), back: fresh('back') || key('Backspace'), pause: fresh('pause') || key('Escape', 'KeyP'),
    }
    if (now.size) this.use('pad')
    if (open) {
      this.struck.clear()
      for (const code of this.down) this.muted.add(code)
      pad?.buttons.forEach((x, i) => { if (x.value > 0.4) this.muted.add(`Pad${i}`) })
    }
    this.taps.clear()
    this.menuHeld.clear()
    for (const n of now) this.menuHeld.add(n)
    return out
  }
}
