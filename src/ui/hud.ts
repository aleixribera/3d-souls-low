import { FOES } from '../sim/content/foes.ts'
import { artOf } from '../sim/content/powers.ts'
import { maxHp, maxStamina } from '../sim/player.ts'
import type { Foe, Player } from '../sim/types.ts'
import { TOLLS } from '../sim/world.ts'

const BELL = '<path d="M13 1.500c1.200 0 2 .8 2 1.900 3.700 1 5 4.200 5.300 8.300.4 5 1.500 7.300 3.700 10.300H2c2.200-3 3.300-5.300 3.700-10.300.3-4.100 1.600-7.300 5.300-8.300 0-1.100.8-1.900 2-1.900zM10 23.500h6a3 3 0 0 1-6 0z"/>'
const $ = (id: string): HTMLElement => document.getElementById(id)!

/** A bar that only touches the page when its value moves. */
class Bar {
  private shown = -1
  private readonly fills: HTMLElement[]
  readonly el: HTMLElement
  constructor(el: HTMLElement) {
    this.el = el
    this.fills = [...el.children] as HTMLElement[]
  }
  set(share: number): void {
    const v = Math.round(Math.max(0, Math.min(1, share)) * 500) / 500
    if (v === this.shown) return
    this.shown = v
    for (const f of this.fills) f.style.transform = `scaleX(${v})`
  }
}

/** Health, breath, the three bells, the foe's bars, and the few words the game says. */
export class Hud {
  private readonly root = $('hud')
  private readonly health = new Bar($('health'))
  private readonly stamina = new Bar($('stamina'))
  private readonly art = new Bar($('art'))
  private readonly foeHealth = new Bar($('foe-health'))
  private readonly foePosture = new Bar($('foe-posture'))
  private readonly foe = $('foe')
  private readonly tolls = $('tolls')
  private readonly line = $('line')
  private readonly warning = $('warning')
  private readonly hint = $('hint')
  private readonly place = $('place')
  private readonly team = $('team')
  private readonly roll = $('credits')
  private matesNow = ''
  private rung = -1
  private lineTimer: ReturnType<typeof setTimeout> | undefined
  private placeTimer: ReturnType<typeof setTimeout> | undefined
  private hintText = ''
  private foeName = ''

  show(on: boolean): void { this.root.hidden = !on }

  /** A scene is on: only what is said is shown. */
  tale(on: boolean): void {
    this.root.classList.toggle('tale', on)
    if (!on) return
    this.show(true)
    this.teach('')
    this.place.classList.remove('on')
  }

  /** What a new player has no use for yet is not shown: their breath until it matters, the bells until one rings. */
  spare(stamina: boolean, tolls: boolean, posture: boolean): void {
    this.stamina.el.classList.toggle('not-yet', stamina)
    this.tolls.classList.toggle('not-yet', tolls)
    this.foePosture.el.classList.toggle('not-yet', posture)
  }

  credits(on: boolean): void { this.roll.classList.toggle('on', on) }

  update(p: Player, foe: Foe | undefined, tolls: number): void {
    this.health.set(p.hp / maxHp(p))
    this.stamina.set(p.stamina / maxStamina(p))
    this.stamina.el.classList.toggle('empty', p.stamina <= 0)
    this.art.el.hidden = !artOf(p.powers)
    this.art.set(p.art)
    this.art.el.classList.toggle('full', p.art >= 1)
    if (tolls !== this.rung) {
      this.rung = tolls
      this.tolls.innerHTML = Array.from({ length: TOLLS }, (_, i) => `<svg viewBox="0 0 26 30" class="${i < tolls ? 'rung' : ''}" aria-hidden="true">${BELL}</svg>`).join('')
      this.tolls.setAttribute('aria-label', `${TOLLS - tolls} of ${TOLLS} lives left`)
    }
    this.foe.hidden = !foe
    if (!foe) return
    const kind = FOES[foe.kind]!, posture = foe.state === 'broken' ? 1 - foe.t / kind.broken : foe.posture / foe.postureMax
    if (kind.name !== this.foeName) $('foe-name').textContent = this.foeName = kind.name
    this.foeHealth.set(foe.hp / foe.hpMax)
    this.foePosture.set(posture)
    this.foePosture.el.classList.toggle('near', posture > 0.75 || foe.state === 'broken')
  }

  /** The others of the team: how each is, in their own colour. */
  mates(team: { color: string; health: number; away: boolean }[]): void {
    const now = team.map((m) => `${m.color}${Math.round(m.health * 60)}${m.away}`).join()
    if (now === this.matesNow) return
    this.matesNow = now
    this.team.innerHTML = team.map((m) => `<div class="bar${m.away ? ' away' : ''}"><b style="background:${m.color};transform:scaleX(${m.health})"></b></div>`).join('')
  }

  /** Something said aloud; '' ends it at once. */
  say(text: string, seconds = 3.4): void {
    clearTimeout(this.lineTimer)
    this.line.classList.toggle('on', text !== '')
    if (!text) return
    this.line.textContent = text
    this.lineTimer = setTimeout(() => this.line.classList.remove('on'), seconds * 1000)
  }

  /** Something wrong with the game itself, for as long as it is. */
  warn(text: string): void {
    if (this.warning.textContent !== text) this.warning.textContent = text
  }

  /** A control the player needs now; '' takes it away. `html` is the game's own text only. */
  teach(html: string): void {
    if (html === this.hintText) return
    this.hintText = html
    if (html) this.hint.innerHTML = html
    this.hint.classList.toggle('on', html !== '')
  }

  /** One or two words across the screen. */
  herald(text: string, seconds = 2.6, kind = ''): void {
    this.place.textContent = text
    this.place.className = `on ${kind}`
    clearTimeout(this.placeTimer)
    this.placeTimer = setTimeout(() => this.place.classList.remove('on'), seconds * 1000)
  }
}
