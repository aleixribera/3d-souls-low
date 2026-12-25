import { Color, Vector3 } from 'three'
import { attackOf, isAbsent } from '../sim/blows.ts'
import { ARTS } from '../sim/content/arts.ts'
import { FOES } from '../sim/content/foes.ts'
import type { Event, Foe, World } from '../sim/types.ts'
import type { Hud } from '../ui/hud.ts'
import type { FoeActor, PlayerActor } from '../view/actors.ts'
import { KIND, type Effects } from '../view/effects.ts'
import type { Theme } from '../view/themes.ts'
import type { Runner } from './session.ts'
import type { Sound } from './sound.ts'

const PALE = new Color(1.0, 0.93, 0.78), RED = new Color(1.0, 0.07, 0.03), BLOOD = new Color(0.55, 0.04, 0.02), HYMN = new Color(0.45, 1, 0.66), INK = new Color(0.012, 0.016, 0.026)

export interface Cast {
  session: Runner
  theme: Theme
  effects: Effects
  sound: Sound
  hud: Hud
  players: Map<number, PlayerActor>
  foes: Map<number, FoeActor>
}

const away = new Vector3()

/** Turns what happened in the rules into light, dust, sound and weight. It only reads the world. */
export function react(cast: Cast, world: World, events: readonly Event[]): void {
  for (const e of events) one(cast, world, e)
  cast.sound.near = 1
}

function one(cast: Cast, world: World, e: Event): void {
  const { session, effects, sound, hud, foes } = cast
  // What a teammate does is heard from further off, and stops nobody's time but theirs.
  const mine = !('player' in e) || e.player === session.me, freeze = (seconds: number): void => { if (mine) session.freeze(seconds) }
  sound.near = mine ? 1 : 0.4
  const foe = 'foe' in e ? world.foes.find((f) => f.id === e.foe) : undefined, actor = foe && foes.get(foe.id)
  switch (e.type) {
    case 'swing': sound.swing(e.strike === 'heavy' || e.strike === 'light4'); break
    case 'dash': {
      sound.dash()
      const p = world.players[e.player]!
      effects.burst(KIND.puff, { x: p.x, y: p.y + 0.15, z: p.z }, 4, 1.4, 0.45, 0.3, cast.theme.dust, { flat: 0.2 })
      break
    }
    case 'hit': {
      const weight = e.damage > 60 ? 0.16 : e.damage > 18 ? 0.075 : e.open ? 0.05 : 0.028
      freeze(weight)
      if (e.strike === 'finish') sound.finish()
      else sound.hit(e.open)
      const p = world.players[e.player]!
      away.set(e.x - p.x, 0.25, e.z - p.z).normalize()
      effects.burst(KIND.star, e, 1, 0, 0.12, e.open ? 0.75 : 0.45, PALE)
      effects.burst(KIND.spark, e, e.open ? 9 : 5, e.open ? 7 : 5, 0.35, 0.035, e.open ? cast.theme.fire : PALE, { along: away, fall: 12 })
      if (e.open) effects.burst(KIND.puff, e, 5, 3, 0.4, 0.22, BLOOD, { along: away, fall: 5 })
      actor?.strike(1, 0.9, 0.75, e.open ? 0.75 : 0.4)
      break
    }
    case 'ring': {
      // The harder it has been rung, the lower and longer it answers: the third is the warning.
      freeze(0.05)
      sound.rung(e.count, foe !== undefined && FOES[foe.kind]!.boss)
      const p = world.players[e.player]!
      away.set(p.x - e.x, 0.3, p.z - e.z).normalize()
      effects.burst(KIND.star, e, 1, 0, 0.14, 0.5 + 0.3 * e.count, e.count > 2 ? RED : PALE)
      effects.burst(KIND.spark, e, 6 + 4 * e.count, 8, 0.4, 0.04, PALE, { along: away, fall: 14 })
      actor?.rung()
      actor?.strike(1, e.count > 2 ? 0.1 : 0.85, e.count > 2 ? 0.05 : 0.5, 0.18 * e.count)
      break
    }
    case 'deflect': {
      freeze(e.last ? 0.13 : 0.07)
      sound.deflect(e.last)
      cast.players.get(e.player)?.deflected()
      effects.burst(KIND.star, e, 1, 0, e.last ? 0.24 : 0.15, e.last ? 1.9 : 1.15, PALE)
      effects.burst(KIND.spark, e, e.last ? 34 : 18, e.last ? 13 : 10, 0.55, 0.045, cast.theme.fire, { fall: 16, up: 1.5 })
      effects.burst(KIND.spark, e, 8, 7, 0.4, 0.04, PALE, { fall: 14, up: 1 })
      // Something thrown goes back the way it came.
      const flew = foe && attackOf(foe)?.blows.some((b) => b.shape.type === 'bolt')
      if (actor && flew) {
        const to = actor.figure.at.chest
        for (let i = 1; i < 9; i++) effects.burst(KIND.spark, { x: e.x + (to.x - e.x) * i / 8, y: e.y + (to.y - e.y) * i / 8, z: e.z + (to.z - e.z) * i / 8 }, 2, 0.8, 0.12 + i * 0.03, 0.06, PALE)
      }
      break
    }
    case 'block': {
      freeze(0.05)
      sound.block()
      const p = world.players[e.player]!
      effects.burst(KIND.spark, { x: p.x + Math.sin(p.yaw) * 0.7, y: p.y + 1.2, z: p.z + Math.cos(p.yaw) * 0.7 }, 6, 5, 0.3, 0.035, PALE, { fall: 14 })
      break
    }
    case 'guardbreak': sound.broken(); cast.players.get(e.player)?.strike(1, 0.9, 0.7, 0.7); break
    case 'hurt': {
      freeze(0.08)
      sound.hurt()
      const p = world.players[e.player]!
      cast.players.get(e.player)?.strike(0.9, 0.05, 0.02, 0.85)
      effects.burst(KIND.puff, { x: p.x, y: p.y + 1.1, z: p.z }, 7, 4, 0.45, 0.22, BLOOD, { fall: 5 })
      break
    }
    case 'caught':
      sound.block()
      actor?.strike(1, 0.5, 0.2, 0.9)
      if (actor) effects.burst(KIND.spark, actor.figure.at.chest, 14, 8, 0.5, 0.05, cast.theme.fire, { fall: 14 })
      break
    case 'attack': if (foe) omen(cast, foe, actor); break
    case 'call': {
      if (!foe || !actor) break
      const kind = FOES[foe.kind]!, last = e.index === attackOf(foe)!.call!.length - 1, h = actor.figure.at.head
      sound.call(kind.boss, last)
      actor.strike(0.4, 0.8, 1, last ? 0.4 : 0.25)
      effects.burst(KIND.star, { x: h.x, y: h.y + (kind.boss ? 0.5 : 0.2), z: h.z }, 1, 0, last ? 0.42 : 0.26, (kind.boss ? 2 : 1.1) * (last ? 1.4 : 1), PALE)
      break
    }
    case 'spared':
      freeze(0.25)
      sound.spared()
      cast.players.get(e.player)?.strike(1, 0.95, 0.6, 1)
      break
    case 'blow': if (foe) blow(cast, foe, e.attack, e.index); break
    case 'broken':
      freeze(0.12)
      sound.broken()
      if (actor) {
        effects.burst(KIND.star, actor.figure.at.chest, 1, 0, 0.35, 2.6, PALE)
        effects.burst(KIND.spark, actor.figure.at.chest, 26, 9, 0.7, 0.05, PALE, { fall: 12 })
      }
      break
    case 'phase':
      sound.broken()
      sound.crumble()
      actor?.rouse()
      if (foe) {
        const { lines, phases, boss } = FOES[foe.kind]!
        if (lines) hud.say(lines.phase)
        // One with a life for each toll: they are counted like the team's.
        if (boss && phases.length > 1) sound.toll(e.phase)
      }
      break
    case 'dead':
      if (actor) {
        effects.burst(KIND.puff, actor.figure.at.chest, 16, 3.5, 0.9, 0.5, INK, { up: 0.8 })
        effects.burst(KIND.ember, actor.figure.at.chest, 26, 2.5, 2.2, 0.05, cast.theme.fire, { up: 1.4, fall: -0.6 })
      }
      if (foe && FOES[foe.kind]!.boss) { freeze(0.35); sound.crumble() }
      break
    case 'down': sound.hurt(); break
    case 'art': {
      const p = world.players[e.player]!, at = { x: p.x, y: p.y + 1.2, z: p.z }
      sound.art(e.art)
      cast.players.get(e.player)?.strike(1, 0.95, 0.75, 0.6)
      effects.burst(KIND.star, at, 1, 0, 0.22, 1.7, PALE)
      if (ARTS[e.art]!.heal) effects.burst(KIND.ember, at, 30, 1.6, 1.6, 0.05, PALE, { up: 1.8, fall: -0.5 })
      break
    }
    case 'mend':
      sound.hymn()
      for (const f of world.foes) {
        const other = foes.get(f.id)
        if (f.id === e.foe || !other || f.of !== foe?.of || isAbsent(f)) continue
        effects.burst(KIND.ember, other.figure.at.chest, 14, 1.2, 1.1, 0.05, HYMN, { up: 1.6, fall: -0.4 })
        other.strike(0.5, 1, 0.7, 0.5)
      }
      break
    case 'wave':
      sound.rise()
      for (const f of world.foes) if (f.state === 'rise') effects.burst(KIND.puff, { x: f.x, y: f.y + 0.15, z: f.z }, 12, 3.4, 0.8, 0.45, cast.theme.dust, { flat: 0.3, up: 1.4, fall: 5 })
      break
    default: break
  }
}

/** A red blow is told at once, over the foe's head: nothing but a dash answers it. */
function omen(cast: Cast, foe: Foe, actor: FoeActor | undefined): void {
  const attack = FOES[foe.kind]!.attacks.find((a) => a.id === foe.attack)
  if (!attack?.blows.some((b) => b.red) || !actor) return
  cast.sound.omen()
  const h = actor.figure.at.head
  cast.effects.burst(KIND.star, { x: h.x, y: h.y + 0.5, z: h.z }, 1, 0, 0.75, FOES[foe.kind]!.boss ? 2.4 : 1.5, RED)
  actor.strike(1, 0.05, 0.02, 0.8)
}

function blow(cast: Cast, foe: Foe, id: string, index: number): void {
  const kind = FOES[foe.kind]!, shape = kind.attacks.find((a) => a.id === id)!.blows[index]!.shape
  if (shape.type === 'arc') { if (kind.boss) cast.sound.bigSwing(); else cast.sound.swing(true); return }
  if (shape.type === 'lane') { cast.sound.bigSwing(); return }
  if (shape.type === 'bolt') { cast.sound.swing(false); return }
  // What bursts, bursts all round; a charge has no one place.
  if (shape.type === 'disc' && shape.z < 1.5) {
    if (shape.z || shape.r < 2) return
    cast.sound.slam()
    cast.effects.burst(KIND.spark, { x: foe.x, y: foe.y + 0.8, z: foe.z }, 46, shape.r * 4, 0.45, 0.07, RED, { fall: 6, up: 1.5 })
    cast.effects.burst(KIND.puff, { x: foe.x, y: foe.y + 0.4, z: foe.z }, 18, shape.r * 2.2, 0.6, 0.6, cast.theme.dust, { flat: 0.5, up: 1 })
    return
  }
  if (kind.boss) cast.sound.slam()
  else cast.sound.step(true)
  const reach = shape.z
  const at = { x: foe.x + Math.sin(foe.yaw) * reach, y: foe.y + 0.15, z: foe.z + Math.cos(foe.yaw) * reach }
  cast.effects.burst(KIND.puff, at, kind.boss ? 16 : 8, kind.boss ? 6 : 3.5, 0.75, kind.boss ? 0.75 : 0.4, cast.theme.dust, { flat: 0.25, up: 0.6 })
  cast.effects.burst(KIND.spark, at, kind.boss ? 26 : 8, 9, 0.7, 0.05, cast.theme.fire, { up: 4, fall: 18 })
}
