import type { MenuInput } from '../game/input.ts'
import { POWERS } from '../sim/content/powers.ts'
import { NAMES } from './names.ts'

export interface Choice {
  label: string
  run?: () => void
  className?: string
  /** For one that is a setting: what it is at now, and how to turn it up or down. `press` when it was pressed, not turned. */
  value?: () => string
  turn?: (by: 1 | -1, press: boolean) => void
}

/** One menu at a time, driven the same way by mouse, keys and controller. */
export class Menu {
  private readonly root = document.getElementById('menu')!
  private buttons: HTMLButtonElement[] = []
  private choices: Choice[] = []
  private at = 0
  private across = false
  private onBack: (() => void) | undefined
  /** Ticks when the choice moves. */
  onMove: () => void = () => {}

  get open(): boolean { return this.buttons.length > 0 }
  /** Which menu is up, to tell later whether it still is. */
  get shown(): unknown { return this.root.firstChild }

  close(): void {
    this.root.replaceChildren()
    this.buttons = []
    this.choices = []
    this.onBack = undefined
  }

  private build(holder: HTMLElement, where: HTMLElement, choices: Choice[], across = false): void {
    this.across = across
    this.at = 0
    this.choices = choices
    this.buttons = choices.map((c, i) => {
      const b = document.createElement('button')
      b.innerHTML = c.value ? `${c.label}<output></output>` : c.label
      if (c.className) b.className = c.className
      b.addEventListener('click', () => { if (c.turn) this.turn(1, true); else c.run?.() })
      b.addEventListener('pointerenter', () => this.point(i))
      b.addEventListener('focus', () => this.point(i))
      // Keys choose through `update` alone; the browser's own click on Enter or Space would choose twice.
      for (const type of ['keydown', 'keyup'] as const) b.addEventListener(type, (e) => { if (e.code === 'Enter' || e.code === 'Space') e.preventDefault() })
      where.append(b)
      return b
    })
    this.root.replaceChildren(holder)
    this.refresh()
    this.point(0, true)
  }

  /** Shows every setting as it is now. */
  refresh(): void {
    this.choices.forEach((c, i) => { if (c.value) this.buttons[i]!.querySelector('output')!.textContent = c.value() })
  }

  private turn(by: 1 | -1, press: boolean): void {
    const { turn } = this.choices[this.at]!
    if (!turn) return
    turn(by, press)
    this.refresh()
    this.onMove()
  }

  private point(i: number, quiet = false): void {
    if (!quiet && i !== this.at) this.onMove()
    this.at = i
    this.buttons.forEach((b, j) => b.classList.toggle('at', j === i))
    this.buttons[i]!.focus({ preventScroll: true })
  }

  update(input: MenuInput): void {
    if (!this.open) return
    const n = this.buttons.length
    const back = this.across ? input.left : input.up, on = this.across ? input.right : input.down
    if (back) this.point((this.at + n - 1) % n)
    if (on) this.point((this.at + 1) % n)
    if (!this.across && input.left) this.turn(-1, false)
    if (!this.across && input.right) this.turn(1, false)
    if (input.ok) this.buttons[this.at]!.click()
    else if (input.back || input.pause) this.onBack?.()
  }

  /** A heading and a column of choices. `body` is the game's own markup. */
  sheet(heading: string, body: string, choices: Choice[], options: { title?: boolean; back?: () => void; wide?: boolean; clear?: boolean } = {}): void {
    const holder = document.createElement('div')
    holder.innerHTML = `${options.title ? '' : `<div class="dark${options.clear ? ' clear' : ''}"></div>`}<section class="${options.title ? 'title' : 'sheet'}${options.wide ? ' wide' : ''}"><${options.title ? 'h1' : 'h2'}>${heading}</${options.title ? 'h1' : 'h2'}>${body}<div class="choices"></div></section>`
    this.onBack = options.back
    this.build(holder, holder.querySelector('.choices')!, choices)
  }

  controls(back: () => void): void {
    const rows = [['Move', 'move'], ['Attack', 'light'], ['Heavy attack', 'heavy'], ['Guard, or deflect at the right moment', 'guard'], ['Dash', 'dash'], ['Art, once you have one', 'art'], ['Look round', 'look'], ['Pause', 'pause']] as const
    const body = `<table>${rows.map(([what, id]) => `<tr><td>${what}</td><td>${NAMES.keys[id]}</td><td>${NAMES.pad[id]}</td></tr>`).join('')}</table>`
    this.sheet('Controls', body, [{ label: 'Back', run: back }], { back })
  }

  powers(ids: string[], choose: (id: string) => void): void {
    const holder = document.createElement('div')
    holder.className = 'powers'
    this.onBack = undefined
    this.build(holder, holder, ids.map((id) => ({ label: `<strong>${POWERS[id]!.name}</strong>${POWERS[id]!.text}`, run: () => choose(id), className: POWERS[id]!.boss ? 'boss' : '' })), innerWidth > 760)
  }
}
