import { Color, Vector3, Vector4 } from 'three'
import { modelOf } from '../sim/content/foes.ts'
import type { Level } from '../sim/types.ts'
import { inkUniforms } from './ink.ts'

/** The colour, light and sound of one floor. */
export interface Theme {
  /** The song of the way down, and of the boss. */
  music: string
  bossMusic: string
  /** Of the one who holds the middle of the way. */
  captainMusic?: string
  moonDir: Vector3
  moon: Color
  shade: Color
  fog: Color
  pit: Color
  /** See `uFogRange` in ink.ts. */
  fogRange: Vector4
  /** 1 under the open night, 0 under a roof. */
  sky: number
  /** How strongly water throws light on the walls: 0 where there is none. */
  wet?: number
  /** The glowing part of what drifts in the air. */
  motes: Color
  lamp: Color
  /** The fire foes and bosses carry: trails, sparks, embers, streaks. */
  fire: Color
  /** The dust their blows raise. */
  dust: Color
  /** The lamps go out in the boss's second phase. */
  drowns?: boolean
  /** The light of the later phases, one after the other. */
  dusk?: { moon: Color; shade: Color; fog: Color }[]
}

const ACTS: Record<'belfry' | 'cistern' | 'foundry' | 'lode' | 'quiet', Theme> = {
  belfry: {
    music: 'belfry', bossMusic: 'sexton', captainMusic: 'captain',
    moonDir: new Vector3(0.4, 0.8, -0.3).normalize(), moon: new Color(0.62, 0.78, 1.0), shade: new Color(0.05, 0.065, 0.11), fog: new Color(0.02, 0.03, 0.055),
    pit: new Color(0.5, 0.09, 0.02), fogRange: new Vector4(22, 85, -2, 26), sky: 1, motes: new Color(1.0, 0.3, 0.06),
    lamp: new Color(1.0, 0.42, 0.12), fire: new Color(1.0, 0.36, 0.08), dust: new Color(0.16, 0.18, 0.23),
  },
  cistern: {
    music: 'cistern', bossMusic: 'canon', captainMusic: 'captainlow',
    moonDir: new Vector3(-0.35, 0.85, -0.25).normalize(), moon: new Color(0.5, 0.86, 0.68), shade: new Color(0.03, 0.06, 0.058), fog: new Color(0.008, 0.024, 0.022),
    pit: new Color(0.02, 0.2, 0.12), fogRange: new Vector4(18, 66, -2, 26), sky: 0, motes: new Color(0.3, 1.0, 0.6),
    lamp: new Color(0.3, 1.0, 0.55), fire: new Color(0.24, 1.0, 0.5), dust: new Color(0.07, 0.19, 0.15), drowns: true, wet: 0.7,
  },
  foundry: {
    music: 'foundry', bossMusic: 'maudlin', captainMusic: 'captain',
    moonDir: new Vector3(0.3, 0.84, -0.42).normalize(), moon: new Color(0.6, 0.55, 0.62), shade: new Color(0.034, 0.026, 0.04), fog: new Color(0.009, 0.006, 0.011),
    pit: new Color(0.95, 0.36, 0.05), fogRange: new Vector4(26, 92, -3, 30), sky: 0, motes: new Color(1.0, 0.62, 0.2),
    lamp: new Color(1.5, 0.92, 0.34), fire: new Color(1.0, 0.72, 0.3), dust: new Color(0.2, 0.16, 0.15),
  },
  lode: {
    music: 'lode', bossMusic: 'hush', captainMusic: 'captainlow',
    moonDir: new Vector3(-0.4, 0.82, -0.34).normalize(), moon: new Color(0.66, 0.6, 0.86), shade: new Color(0.034, 0.028, 0.062), fog: new Color(0.009, 0.006, 0.022),
    pit: new Color(0.15, 0.045, 0.48), fogRange: new Vector4(24, 88, -3, 30), sky: 0, motes: new Color(0.55, 0.3, 1.0),
    lamp: new Color(0.62, 0.36, 1.3), fire: new Color(0.56, 0.32, 1.0), dust: new Color(0.17, 0.15, 0.24),
  },
  quiet: {
    music: 'quiet', bossMusic: 'knell', captainMusic: 'captain',
    moonDir: new Vector3(0.46, 0.72, -0.4).normalize(), moon: new Color(0.8, 0.82, 0.86), shade: new Color(0.13, 0.15, 0.21), fog: new Color(0.27, 0.3, 0.36),
    pit: new Color(0.2, 0.24, 0.31), fogRange: new Vector4(20, 96, -3, 26), sky: 0, motes: new Color(0.35, 0.75, 1.0),
    lamp: new Color(0.1, 0.5, 1.0), fire: new Color(0.1, 0.62, 1.0), dust: new Color(0.62, 0.61, 0.6),
    dusk: [
      { moon: new Color(0.5, 0.56, 0.68), shade: new Color(0.06, 0.075, 0.12), fog: new Color(0.075, 0.095, 0.14) },
      { moon: new Color(0.3, 0.4, 0.62), shade: new Color(0.025, 0.035, 0.07), fog: new Color(0.008, 0.013, 0.03) },
    ],
  },
}

const rgb = (r: number, g: number, b: number): Color => new Color(r, g, b)
/** The long ways down are lit like the end of their act, each at another hour or another depth of it. */
export const THEMES: Record<string, Theme> = {
  ...ACTS,
  // The last of the evening, and room to see where it all goes.
  spire: {
    ...ACTS.belfry, music: 'spire', bossMusic: 'doorward', moonDir: new Vector3(-0.5, 0.72, -0.42).normalize(), moon: rgb(1.12, 0.82, 0.62), shade: rgb(0.075, 0.07, 0.135), fog: rgb(0.105, 0.06, 0.085),
    pit: rgb(0.42, 0.1, 0.05), fogRange: new Vector4(34, 118, -6, 34), motes: rgb(1, 0.55, 0.2), dust: rgb(0.24, 0.2, 0.2),
  },
  loft: { ...ACTS.belfry, music: 'loft', bossMusic: 'matins', moonDir: new Vector3(0.52, 0.7, 0.34).normalize(), moon: rgb(0.72, 0.8, 0.98), shade: rgb(0.06, 0.06, 0.12), fog: rgb(0.03, 0.032, 0.07), fogRange: new Vector4(26, 100, -6, 32) },
  carillon: { ...ACTS.belfry, music: 'carillon', bossMusic: 'carillonneur', moonDir: new Vector3(-0.3, 0.78, 0.46).normalize(), moon: rgb(0.86, 0.84, 0.74), shade: rgb(0.07, 0.062, 0.1), fog: rgb(0.05, 0.044, 0.062), fogRange: new Vector4(28, 104, -6, 34), lamp: rgb(1.2, 0.7, 0.2), motes: rgb(1, 0.7, 0.3) },
  sluices: { ...ACTS.cistern, music: 'sluices', bossMusic: 'lockkeeper', moonDir: new Vector3(0.44, 0.8, 0.3).normalize(), moon: rgb(0.5, 0.82, 0.88), shade: rgb(0.03, 0.055, 0.075), fog: rgb(0.012, 0.032, 0.042), pit: rgb(0.02, 0.17, 0.2), fogRange: new Vector4(24, 90, -6, 30), lamp: rgb(0.32, 0.95, 0.85), fire: rgb(0.26, 0.92, 0.86), motes: rgb(0.3, 0.9, 1), drowns: false },
  crypts: { ...ACTS.cistern, music: 'crypts', bossMusic: 'abbess', moon: rgb(0.52, 0.76, 0.5), shade: rgb(0.03, 0.05, 0.045), fog: rgb(0.012, 0.022, 0.014), pit: rgb(0.06, 0.2, 0.06), fogRange: new Vector4(20, 78, -6, 28), lamp: rgb(0.6, 1.0, 0.36), fire: rgb(0.5, 1.0, 0.34), motes: rgb(0.5, 1, 0.4), drowns: false },
  landing: { ...ACTS.cistern, music: 'landing', bossMusic: 'ferryman', moonDir: new Vector3(0.2, 0.82, -0.42).normalize(), moon: rgb(0.52, 0.66, 0.82), shade: rgb(0.028, 0.04, 0.065), fog: rgb(0.02, 0.034, 0.05), pit: rgb(0.02, 0.09, 0.16), fogRange: new Vector4(18, 82, -6, 26), lamp: rgb(1.0, 0.8, 0.4), fire: rgb(0.9, 0.86, 0.5), motes: rgb(0.7, 0.85, 1), drowns: false },
  yards: { ...ACTS.foundry, music: 'yards', bossMusic: 'clinker', moonDir: new Vector3(-0.42, 0.76, 0.36).normalize(), moon: rgb(0.86, 0.52, 0.42), shade: rgb(0.05, 0.03, 0.045), fog: rgb(0.05, 0.016, 0.012), pit: rgb(1.0, 0.24, 0.03), fogRange: new Vector4(28, 100, -6, 32), sky: 1 },
  moulds: { ...ACTS.foundry, music: 'moulds', bossMusic: 'firstpour', moon: rgb(0.66, 0.6, 0.52), shade: rgb(0.04, 0.03, 0.035), fog: rgb(0.02, 0.012, 0.008), fogRange: new Vector4(24, 92, -6, 30), lamp: rgb(1.5, 1.05, 0.5) },
  hammers: { ...ACTS.foundry, music: 'hammers', bossMusic: 'smiths', moonDir: new Vector3(0.5, 0.78, 0.2).normalize(), moon: rgb(0.8, 0.44, 0.36), shade: rgb(0.045, 0.026, 0.036), fog: rgb(0.03, 0.009, 0.008), pit: rgb(1.0, 0.3, 0.04), fogRange: new Vector4(24, 94, -6, 30), lamp: rgb(1.5, 0.62, 0.2), fire: rgb(1.0, 0.5, 0.16) },
  seam: { ...ACTS.lode, music: 'seam', bossMusic: 'foreman', moonDir: new Vector3(0.5, 0.74, -0.3).normalize(), moon: rgb(0.78, 0.62, 0.74), shade: rgb(0.045, 0.03, 0.055), fog: rgb(0.02, 0.01, 0.022), pit: rgb(0.3, 0.06, 0.34), fogRange: new Vector4(24, 92, -6, 30), lamp: rgb(1.1, 0.42, 0.9), fire: rgb(0.95, 0.36, 0.86), motes: rgb(1, 0.4, 0.9) },
  galleries: { ...ACTS.lode, music: 'galleries', bossMusic: 'nightjar', moonDir: new Vector3(0.3, 0.84, 0.4).normalize(), moon: rgb(0.5, 0.56, 0.9), shade: rgb(0.022, 0.026, 0.06), fog: rgb(0.013, 0.02, 0.06), pit: rgb(0.06, 0.1, 0.62), fogRange: new Vector4(20, 96, -6, 32), lamp: rgb(0.4, 0.5, 1.4), fire: rgb(0.36, 0.48, 1.0) },
  shotworks: { ...ACTS.lode, music: 'shotworks', bossMusic: 'shotfirer', moonDir: new Vector3(-0.46, 0.76, 0.3).normalize(), moon: rgb(0.68, 0.76, 0.72), shade: rgb(0.03, 0.036, 0.046), fog: rgb(0.022, 0.03, 0.03), pit: rgb(0.34, 0.26, 0.05), fogRange: new Vector4(22, 92, -6, 30), lamp: rgb(1.25, 0.95, 0.3), fire: rgb(1.0, 0.8, 0.26), motes: rgb(1, 0.85, 0.4), dust: rgb(0.22, 0.21, 0.18) },
  ashes: { ...ACTS.quiet, music: 'ashes', bossMusic: 'pyre', moonDir: new Vector3(-0.5, 0.66, 0.4).normalize(), moon: rgb(0.86, 0.74, 0.64), shade: rgb(0.14, 0.13, 0.17), fog: rgb(0.33, 0.26, 0.24), pit: rgb(0.3, 0.17, 0.12), fogRange: new Vector4(24, 90, -6, 30), lamp: rgb(1.2, 0.55, 0.2), fire: rgb(1.0, 0.5, 0.16), motes: rgb(1, 0.6, 0.3), dusk: undefined },
  procession: { ...ACTS.quiet, music: 'procession', bossMusic: 'marshal', moonDir: new Vector3(0.3, 0.8, 0.42).normalize(), moon: rgb(0.6, 0.68, 0.84), shade: rgb(0.075, 0.095, 0.15), fog: rgb(0.1, 0.125, 0.18), pit: rgb(0.08, 0.12, 0.22), fogRange: new Vector4(22, 88, -6, 30), dusk: undefined },
  camp: { ...ACTS.quiet, music: 'camp', bossMusic: 'forerunner', moonDir: new Vector3(-0.4, 0.74, -0.42).normalize(), moon: rgb(0.7, 0.62, 0.72), shade: rgb(0.07, 0.066, 0.115), fog: rgb(0.075, 0.066, 0.105), pit: rgb(0.1, 0.08, 0.2), fogRange: new Vector4(24, 92, -6, 30), lamp: rgb(1.3, 0.6, 0.24), fire: rgb(0.85, 0.75, 1.0), motes: rgb(0.8, 0.8, 1), dusk: undefined },
}

/** Every model a floor needs. */
export const modelsOf = (level: Level): string[] => [...new Set([level.id, ...level.encounters.flatMap((e) => e.foes.map((f) => modelOf(f.kind)))])]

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
  u.uWet.value = theme.wet ?? 0
  u.uMotes.value.copy(theme.motes)
}
