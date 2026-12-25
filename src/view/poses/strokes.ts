import type { Attack, Blow, FoeKind } from '../../sim/types.ts'
import { Track, still, type Key, type Pose, type PoseData } from '../pose.ts'
import type { FoePoses } from './foes.ts'
import type { Feet } from './kit.ts'

/** How one body fights, for the kinds whose moves are drawn from their numbers. */
export interface Body {
  stance: PoseData
  /** How far it bends into a blow, how far out its hands go and at what height: degrees and hip heights. */
  lean: number
  reach: number
  high: number
  set: Feet
  step: Feet
  /** Where its other hand is while it strikes, if not on the weapon. */
  off?: Pose['off']
}

const apart: Feet = { L: [0.18, 0.34, 12, 0], R: [-0.2, -0.34, -38, 0] }
const forward: Feet = { L: [0.2, 0.52, 8, 0], R: [-0.2, -0.42, -42, 0] }

export const body = (stance: Pose, more: Partial<Omit<Body, 'stance'>> = {}): Body => ({ stance: still(stance), lean: 20, reach: 0.62, high: 1.04, set: apart, step: forward, ...more })

/** The keys of one blow: from `from`, when the one before it is over, to where its weight comes to rest. */
function stroke(b: Body, blow: Blow, from: number): Key[] {
  const { t: hit, by = 'over' } = blow, { set, step, off = 'grip', lean, reach, high } = b
  // The longer the wait, the slower the drawing back; it is held only for its last moment.
  const back = Math.max(from + (hit - from) * 0.45, hit - 0.55), held = Math.max(back + 0.02, hit - 0.11)
  switch (by) {
    case 'right': case 'left': case 'low': {
      const s = by === 'left' ? -1 : 1, h = by === 'low' ? high - 0.42 : high
      return [
        { t: back, ease: 'out', pose: { hips: [-0.04 * s, -0.1, -0.06], turn: -30 * s, lean: [lean * 0.6, -70 * s, 0], head: [0, 14 * s], hand: [-104 * s, reach * 0.78, h + 0.26], blade: [-152 * s, 16], off, feet: set } },
        { t: held, pose: { lean: [lean * 0.6, -78 * s, 0], hand: [-112 * s, reach * 0.78, h + 0.3], blade: [-164 * s, 20] } },
        { t: hit, ease: 'in', pose: { hips: [0, -0.16, 0.12], turn: 4 * s, lean: [lean + 6, 6 * s, 0], head: [-8, 0], hand: [-6 * s, reach, h], blade: [2 * s, -6], feet: step } },
        { t: hit + 0.13, ease: 'out', pose: { turn: 26 * s, lean: [lean, 60 * s, 0], hand: [68 * s, reach * 0.86, h - 0.04], blade: [112 * s, -6] } },
      ]
    }
    case 'over': return [
      { t: back, ease: 'out', pose: { hips: [0, 0.03, -0.12], turn: -8, lean: [-18, -20, 0], head: [12, 6], hand: [-24, reach * 0.6, 2.0], blade: [-174, 46], off, feet: set } },
      { t: held, pose: { hips: [0, 0.05, -0.16], lean: [-25, -24, 0], hand: [-24, reach * 0.62, 2.08], blade: [-177, 30] } },
      { t: hit, ease: 'in', pose: { hips: [0, -0.24, 0.2], turn: 0, lean: [50, 0, 0], head: [-18, 0], hand: [-6, reach * 1.02, 0.76], blade: [0, -24], feet: step } },
      { t: hit + 0.3, pose: { hips: [0, -0.26, 0.2], lean: [54, 0, 0], hand: [-6, reach, 0.72] } },
    ]
    case 'thrust': return [
      { t: back, ease: 'out', pose: { hips: [0, -0.24, -0.16], turn: -40, lean: [lean, -62, 0], head: [-10, 40], hand: [-120, reach * 0.85, 1.12], blade: [2, 2], off, feet: set } },
      { t: held, pose: { hips: [0, -0.27, -0.2], hand: [-126, reach * 0.9, 1.1] } },
      { t: hit, ease: 'in', pose: { hips: [0, -0.24, 0.3], turn: 8, lean: [lean + 14, 26, 0], head: [-14, 0], hand: [-6, reach * 1.2, 1.14], blade: [0, -2], feet: step } },
      { t: hit + 0.24, pose: { hand: [-6, reach * 1.12, 1.1] } },
    ]
    case 'throw': return [
      { t: back, ease: 'out', pose: { hips: [0, -0.06, -0.14], turn: -36, lean: [-10, -58, 0], head: [0, 40], hand: [-128, reach * 0.8, 1.66], blade: [-160, 40], off: [6, 0.6, 1.3], feet: set } },
      { t: held, pose: { hips: [0, -0.08, -0.18], lean: [-14, -66, 0], hand: [-136, reach * 0.8, 1.72] } },
      { t: hit, ease: 'in', pose: { hips: [0, -0.12, 0.2], turn: 14, lean: [lean + 8, 24, 0], head: [-6, 0], hand: [-4, reach * 1.15, 1.4], blade: [0, 6], off: [80, 0.4, 0.9], feet: step } },
      { t: hit + 0.16, ease: 'out', pose: { lean: [lean + 14, 40, 0], hand: [24, reach, 0.9], blade: [20, -40] } },
    ]
    case 'stamp': return [
      { t: back, ease: 'out', pose: { hips: [0, 0.06, -0.04], turn: 0, lean: [-22, 0, 0], head: [-14, 0], hand: [-16, 0.36, 1.86], blade: [0, 84], off, feet: { L: [0.2, 0.24, 14, 0.2], R: [-0.2, -0.24, -34, 0] } } },
      { t: held, pose: { hips: [0, 0.08, -0.06], lean: [-28, 0, 0], hand: [-16, 0.36, 1.98] } },
      { t: hit, ease: 'in', pose: { hips: [0, -0.3, 0.06], lean: [36, 0, 0], head: [-6, 0], hand: [-8, 0.5, 1.0], blade: [0, 70], feet: { L: [0.24, 0.34, 16, 0], R: [-0.22, -0.28, -36, 0] } } },
      { t: hit + 0.2, pose: { hips: [0, -0.32, 0.06], lean: [40, 0, 0] } },
    ]
    case 'ram': {
      const over = hit + blow.for
      return [
        { t: back, ease: 'out', pose: { hips: [0, -0.18, -0.14], turn: 20, lean: [34, 46, 0], head: [20, -10], hand: [-34, reach * 0.7, 0.94], blade: [70, 24], off, feet: set } },
        { t: held, pose: { hips: [0, -0.24, -0.18], lean: [44, 54, 0] } },
        { t: hit, ease: 'in', pose: { hips: [0, -0.1, 0.2], lean: [48, 38, 0], head: [30, 0], feet: 'walk' } },
        { t: over, pose: { lean: [44, 34, 0] } },
        { t: over + 0.18, ease: 'out', pose: { hips: [0, -0.1, 0], turn: 0, lean: [-8, 10, 0], head: [0, 0], feet: set } },
      ]
    }
  }
}

function track(b: Body, attack: Attack): Track {
  const keys: Key[] = [{ t: 0, from: b.stance, pose: { feet: b.set } }]
  // Its weapon goes up with every stroke of the bell that says how the string goes.
  for (const t of attack.call ?? []) keys.push({ t, ease: 'in', pose: { lean: [-10, 8, 0], hand: [-20, 0.4, 1.7], blade: [-6, 84] } }, { t: t + 0.16, pose: { lean: [4, 0, 0], hand: [-24, 0.4, 1.3], blade: [0, 70] } })
  for (const blow of attack.blows) {
    if (blow.echo) continue
    const drawn = stroke(b, blow, keys[keys.length - 1]!.t)
    // What is still ringing out of the last blow gives way to the next.
    while (keys.length > 1 && keys[keys.length - 1]!.t >= drawn[0]!.t) keys.pop()
    keys.push(...drawn)
  }
  const rest = keys[keys.length - 1]!.t
  // It is off its balance for most of the time it is open, and pulls itself together at the end of it.
  if (attack.end > rest + 0.5) keys.push({ t: attack.end - 0.35, pose: {} })
  keys.push({ t: Math.max(rest + 0.1, attack.end), from: b.stance, pose: { feet: b.set } })
  return new Track(keys)
}

/** Every move of a kind whose blows say how they are struck. */
export function drawn(kind: FoeKind, b: Body): FoePoses {
  const start = { t: 0, from: b.stance, pose: { feet: b.set } }, home = (t: number): Key => ({ t, from: b.stance, pose: { feet: b.set } })
  const loose: Pose['off'] = b.off && b.off !== 'grip' ? b.off : [80, 0.6, 1.3]
  return {
    stance: b.stance,
    attacks: Object.fromEntries(kind.attacks.map((a) => [a.id, track(b, a)])),
    recoil: new Track([
      start,
      { t: 0.13, ease: 'out', pose: { hips: [0, -0.06, -0.2], turn: -20, lean: [-30, -40, 8], head: [-24, 0], hand: [-104, 0.62, 1.66], blade: [-60, 66], off: loose } },
      { t: 0.6, pose: { hips: [0, -0.2, -0.1], lean: [24, -20, 0], head: [24, 0], hand: [-66, 0.46, 0.86], blade: [-30, -20] } },
      { t: Math.max(0.9, kind.recoil - 0.3), pose: { hips: [0, -0.22, -0.1], lean: [28, -20, 0] } },
      home(Math.max(1.1, kind.recoil)),
    ]),
    broken: new Track([
      start,
      { t: 0.15, ease: 'out', pose: { hips: [0, -0.05, -0.18], lean: [-34, 14, 0], head: [-30, 0], hand: [-96, 0.6, 1.44], blade: [-80, 44], off: loose } },
      { t: 0.6, ease: 'in', pose: { hips: [0, -0.5, 0], lean: [42, 0, 0], head: [32, 0], hand: [-48, 0.44, 0.5], blade: [-26, -8], off: [44, 0.44, 0.42], feet: { L: [0.16, 0.24, 10, 0], R: [-0.16, -0.5, -10, 0.02] } } },
      { t: kind.broken - 0.4, pose: { hips: [0, -0.52, 0], lean: [47, 0, 0] } },
      home(kind.broken),
    ]),
  }
}
