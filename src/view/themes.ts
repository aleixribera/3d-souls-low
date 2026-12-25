import { Color, Vector3, Vector4 } from 'three'
import { inkUniforms } from './ink.ts'

/** The colour, light, sound and models of one floor. */
export interface Theme {
  models: string[]
  /** The song of the way down, and of the boss. */
  music: string
  bossMusic: string
  moonDir: Vector3
  moon: Color
  shade: Color
  fog: Color
  pit: Color
  /** See `uFogRange` in ink.ts. */
  fogRange: Vector4
  /** 1 under the open night, 0 under a roof. */
  sky: number
  /** The glowing part of what drifts in the air. */
  motes: Color
  lamp: Color
  /** The fire foes and bosses carry: trails, sparks, embers, streaks. */
  fire: Color
  /** The dust their blows raise. */
  dust: Color
  /** The lamps go out in the boss's second phase. */
  drowns?: boolean
}

export const THEMES: Record<string, Theme> = {
  belfry: {
    models: ['ropehand', 'verger', 'sexton', 'belfry'], music: 'belfry', bossMusic: 'sexton',
    moonDir: new Vector3(0.4, 0.8, -0.3).normalize(), moon: new Color(0.62, 0.78, 1.0), shade: new Color(0.05, 0.065, 0.11), fog: new Color(0.02, 0.03, 0.055),
    pit: new Color(0.5, 0.09, 0.02), fogRange: new Vector4(22, 85, -2, 26), sky: 1, motes: new Color(1.0, 0.3, 0.06),
    lamp: new Color(1.0, 0.42, 0.12), fire: new Color(1.0, 0.36, 0.08), dust: new Color(0.16, 0.18, 0.23),
  },
  cistern: {
    models: ['eeler', 'fontbearer', 'canon', 'cistern'], music: 'cistern', bossMusic: 'canon',
    moonDir: new Vector3(-0.35, 0.85, -0.25).normalize(), moon: new Color(0.5, 0.86, 0.68), shade: new Color(0.03, 0.06, 0.058), fog: new Color(0.008, 0.024, 0.022),
    pit: new Color(0.02, 0.2, 0.12), fogRange: new Vector4(18, 66, -2, 26), sky: 0, motes: new Color(0.3, 1.0, 0.6),
    lamp: new Color(0.3, 1.0, 0.55), fire: new Color(0.24, 1.0, 0.5), dust: new Color(0.07, 0.19, 0.15), drowns: true,
  },
}

/** Gives the whole picture a floor's light. */
export function light(theme: Theme): void {
  const u = inkUniforms
  u.uMoonDir.value.copy(theme.moonDir)
  u.uMoon.value.copy(theme.moon)
  u.uShade.value.copy(theme.shade)
  u.uFog.value.copy(theme.fog)
  u.uPit.value.copy(theme.pit)
  u.uFogRange.value.copy(theme.fogRange)
  u.uSky.value = theme.sky
  u.uMotes.value.copy(theme.motes)
}
