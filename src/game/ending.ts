import { Color, Vector3, Vector4 } from 'three'
import { LEVELS } from '../sim/content/levels.ts'
import { createPlayer } from '../sim/player.ts'
import type { Player } from '../sim/types.ts'
import { inkUniforms } from '../view/ink.ts'
import { light, THEMES, type Theme } from '../view/themes.ts'
import { Cues, film, type Company, type Shot, type Tale } from './tale.ts'

/** How long the last fall is, when the credits come and when all has been seen. */
const FALL = 7, CREDITS = FALL + 14, OVER = CREDITS + 13

/** The Belfry again, with the sun coming in low where the run began. */
const DAWN: Theme = {
  ...THEMES.belfry!, moonDir: new Vector3(-0.56, 0.36, -0.74).normalize(), moon: new Color(1.25, 0.86, 0.52), shade: new Color(0.13, 0.12, 0.2), fog: new Color(0.52, 0.33, 0.24),
  pit: new Color(0.3, 0.2, 0.2), fogRange: new Vector4(24, 120, -2, 30), motes: new Color(1.0, 0.8, 0.5), lamp: new Color(0, 0, 0),
}
/** Where everyone stands on the ledge, and which way the sun is. */
const LEDGE = { x: -21.9, y: 11, z: -29.6, yaw: Math.atan2(-0.56, -0.74) }
const FROM = 4.6, PACE = 1.15

const SHOTS: Shot[] = [
  { until: FALL + 7.4, from: [-15.8, 12.3, -22.4], to: [-18.4, 12.6, -24.9], look: [-23.2, 12.4, -32], lookTo: [-24, 13.2, -33] },
  { until: OVER + 6, from: [-28.6, 12.6, -35.6], to: [-39, 18.5, -47], look: [-21.6, 12.2, -29], lookTo: [-20, 12.8, -26] },
]

/** Out of the bottom of the tower, and into the morning at the top of it. Nothing rings. */
export class Ending implements Tale {
  private t = 0
  private readonly company: Company
  private readonly cues: Cues
  private up = false
  private readonly stands: Player[]

  constructor(company: Company) {
    this.company = company
    const { sound, hud } = company
    this.stands = company.bodies.map((_, i) => ({ ...createPlayer(i, 0, LEDGE.y, 0, LEDGE.yaw), life: -9 }))
    this.cues = new Cues([
      [0, () => sound.play('', 2)],
      [FALL - 1, () => sound.wind(12)],
      [FALL + 3, () => hud.say('It is morning.', 3)],
      [FALL + 7.6, () => hud.say('Nothing rings.', 3.4)],
      [FALL + 9.5, () => sound.play('dawn', 4)],
      [CREDITS, () => hud.credits(true)],
      [OVER, () => hud.credits(false)],
    ])
  }

  update(dt: number): boolean {
    const { stage, eye, tower, effects, bodies } = this.company
    this.t += dt
    const t = this.t
    this.cues.until(t)
    if (t < FALL) {
      this.company.fall(dt)
      // There is light at the bottom after all.
      const k = Math.min(1, Math.max(0, (t - 1.5) / (FALL - 2.2))), u = inkUniforms
      for (const [now, to] of [[u.uPit, DAWN.moon], [u.uFog, DAWN.fog], [u.uMoon, DAWN.moon], [u.uShade, DAWN.shade]] as const) now.value.lerp(to, Math.min(1, k * dt * 1.6))
      stage.wash.color.setRGB(1.9, 1.5, 1.05)
      stage.wash.strength = Math.max(0, (t - (FALL - 1.6)) / 1.5)
      return false
    }
    if (!this.up) this.arrive()
    stage.wash.strength = Math.max(0, 1 - (t - FALL) / 2.4)
    const walked = Math.min(FROM, Math.max(0, t - FALL - 0.6) * PACE), moving = walked > 0 && walked < FROM
    this.stands.forEach((p, i) => {
      const side = [0, 1.5, -1.6, 3][i]!, back = FROM - walked + (i ? 0.5 : 0), body = bodies[i]!
      p.x = LEDGE.x - Math.sin(LEDGE.yaw) * back + Math.cos(LEDGE.yaw) * side
      p.z = LEDGE.z - Math.cos(LEDGE.yaw) * back - Math.sin(LEDGE.yaw) * side
      p.vx = moving ? Math.sin(LEDGE.yaw) * PACE : 0
      p.vz = moving ? Math.cos(LEDGE.yaw) * PACE : 0
      body.step(p)
      body.figure.root.visible = true
      body.show(p, dt, 1, undefined, 0)
    })
    tower.place.update(dt, LEDGE.x, LEDGE.z, 0, -1)
    effects.beginRings()
    effects.endRings()
    stage.aimMoon(LEDGE.x, LEDGE.y, LEDGE.z)
    film(eye, SHOTS, t, FALL)
    return t >= OVER
  }

  private arrive(): void {
    this.up = true
    this.company.tower.go(LEVELS[0]!)
    light(DAWN)
    // So low a sun runs along the stone: its shadows need more room, or they stripe it.
    this.company.stage.moon.shadow.normalBias = 0.16
  }

  skip(): void {
    this.cues.pass(OVER)
    this.t = Math.max(this.t, OVER)
    this.company.hud.credits(false)
    this.company.hud.say('')
    this.company.sound.play('dawn', 2)
  }

  leave(): void {
    this.company.hud.credits(false)
    this.company.stage.moon.shadow.normalBias = 0.05
    this.company.stage.wash.strength = 0
  }
}
