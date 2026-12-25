import { STANCE, Track, still, type Pose } from '../pose.ts'

/** Ready, sword low to the right, both hands on it. */
const ready: Pose = { lean: [8, -14, 0], head: [2, 0], hand: [-48, 0.36, 0.98], blade: [8, 24], off: 'grip', feet: 'walk' }
const wide = { L: [0.17, 0.34, 10, 0], R: [-0.2, -0.36, -40, 0] } as typeof STANCE
const wideR = { L: [0.2, -0.34, 40, 0], R: [-0.16, 0.34, -10, 0] } as typeof STANCE

export const PLAYER_POSES = {
  walk: still({ lean: [3, 0, 0], hand: [-62, 0.36, 0.8], blade: [-28, -38], off: 'loose', feet: 'walk' }),
  run: still({ lean: [15, 6, 0], head: [-8, 0], hand: [-118, 0.44, 0.86], blade: [-158, -14], off: 'loose', feet: 'walk' }),
  ready: still(ready),
  guard: still({ lean: [6, -16, 0], head: [3, 0], hand: [-16, 0.46, 1.22], blade: [62, 46], off: 'grip', feet: 'walk' }),
  /** Two answers, used in turn, so a string of deflects reads as a rhythm. */
  deflect: [
    new Track([
      { t: 0, pose: { lean: [6, -16, 0], hand: [-16, 0.46, 1.22], blade: [62, 46], off: 'grip', feet: STANCE } },
      { t: 0.05, ease: 'out', pose: { lean: [2, 22, -4], hand: [14, 0.62, 1.42], blade: [96, 30], hips: [0, -0.06, -0.07] } },
      { t: 0.3, pose: { lean: [6, -10, 0], hand: [-16, 0.46, 1.22], blade: [62, 46], hips: [0, 0, 0] } },
    ]),
    new Track([
      { t: 0, pose: { lean: [6, -16, 0], hand: [-16, 0.46, 1.22], blade: [62, 46], off: 'grip', feet: STANCE } },
      { t: 0.05, ease: 'out', pose: { lean: [0, -34, 5], hand: [-44, 0.6, 1.5], blade: [36, 74], hips: [0, -0.07, -0.08] } },
      { t: 0.3, pose: { lean: [6, -16, 0], hand: [-16, 0.46, 1.22], blade: [62, 46], hips: [0, 0, 0] } },
    ]),
  ],
  dash: still({ hips: [0, -0.16, 0], lean: [34, 0, 0], head: [-22, 0], hand: [-128, 0.46, 0.72], blade: [-172, 6], off: 'loose', feet: 'walk' }),
  hurt: new Track([
    { t: 0, pose: { ...ready, feet: STANCE } },
    { t: 0.08, ease: 'out', pose: { hips: [0, -0.08, -0.12], lean: [-20, 26, 8], head: [-16, -20], hand: [-74, 0.5, 1.02], blade: [-40, -20], off: [60, 0.5, 1.1] } },
    { t: 0.42, pose: { ...ready, hips: [0, 0, 0] } },
  ]),
  guardbroken: new Track([
    { t: 0, pose: { ...ready, feet: STANCE } },
    { t: 0.12, ease: 'out', pose: { hips: [0, -0.1, -0.16], lean: [-26, -30, 0], head: [-14, 10], hand: [-98, 0.62, 1.5], blade: [-120, 40], off: [70, 0.6, 1.2] } },
    { t: 0.55, pose: { hips: [0, -0.34, 0], lean: [38, -10, 0], head: [16, 0], hand: [-34, 0.42, 0.62], blade: [-8, -52], off: [40, 0.36, 0.7], feet: wide } },
    { t: 1.1, pose: { ...ready, hips: [0, 0, 0] } },
  ]),
  strikes: {
    // Right to left, flat.
    light1: new Track([
      { t: 0, pose: { ...ready, feet: STANCE } },
      { t: 0.09, ease: 'out', pose: { hips: [-0.03, -0.05, -0.02], turn: -26, lean: [8, -52, 0], head: [0, 8], hand: [-98, 0.46, 1.32], blade: [-162, 26], off: 'grip', feet: STANCE } },
      { t: 0.17, ease: 'line', pose: { hips: [0, -0.09, 0.08], turn: 6, lean: [14, 8, 0], head: [2, 0], hand: [-4, 0.62, 1.26], blade: [6, 2], feet: wide } },
      { t: 0.25, ease: 'out', pose: { hips: [0.02, -0.1, 0.1], turn: 20, lean: [14, 46, 0], hand: [66, 0.5, 1.1], blade: [128, -12] } },
      { t: 0.5, pose: { hips: [0, -0.04, 0.03], turn: 8, lean: [8, 22, 0], hand: [44, 0.44, 0.98], blade: [92, 8] } },
    ]),
    // Back again, rising a little.
    light2: new Track([
      { t: 0, pose: { ...ready, lean: [8, 34, 0], hand: [58, 0.46, 1.06], blade: [118, -6], feet: wide } },
      { t: 0.07, ease: 'out', pose: { hips: [0.03, -0.09, 0.02], turn: 28, lean: [12, 56, 0], hand: [84, 0.46, 1.02], blade: [164, -4], feet: wide } },
      { t: 0.15, ease: 'line', pose: { hips: [0, -0.08, 0.08], turn: -4, lean: [10, 0, 0], hand: [8, 0.6, 1.24], blade: [4, 8], feet: wideR } },
      { t: 0.24, ease: 'out', pose: { hips: [-0.02, -0.06, 0.08], turn: -24, lean: [6, -46, 0], hand: [-72, 0.52, 1.44], blade: [-124, 24] } },
      { t: 0.5, pose: { hips: [0, -0.03, 0.03], turn: -10, lean: [6, -26, 0], hand: [-60, 0.44, 1.3], blade: [-92, 34] } },
    ]),
    // A rising diagonal from the right hip.
    light3: new Track([
      { t: 0, pose: { ...ready, lean: [8, -26, 0], hand: [-60, 0.44, 1.3], blade: [-92, 34], feet: wideR } },
      { t: 0.1, ease: 'out', pose: { hips: [0, -0.18, 0], turn: -34, lean: [28, -56, 0], hand: [-94, 0.46, 0.76], blade: [-150, -28], feet: wideR } },
      { t: 0.19, ease: 'line', pose: { hips: [0, -0.06, 0.12], turn: 4, lean: [4, 6, 0], hand: [-2, 0.62, 1.3], blade: [10, 14], feet: wide } },
      { t: 0.28, ease: 'out', pose: { hips: [0, 0.02, 0.12], turn: 20, lean: [-10, 36, 0], hand: [42, 0.5, 1.72], blade: [92, 62] } },
      { t: 0.55, pose: { hips: [0, -0.02, 0.05], turn: 8, lean: [2, 18, 0], hand: [24, 0.4, 1.6], blade: [60, 70] } },
    ]),
    // The closer: both hands, straight down.
    light4: new Track([
      { t: 0, pose: { ...ready, hand: [24, 0.4, 1.6], blade: [60, 70], feet: STANCE } },
      { t: 0.2, ease: 'out', pose: { hips: [0, 0.05, -0.05], turn: -14, lean: [-16, -18, 0], head: [6, 4], hand: [-24, 0.3, 1.98], blade: [-176, 28], feet: { L: [0.14, 0.3, 8, 0.12], R: [-0.17, -0.3, -34, 0] } } },
      { t: 0.32, ease: 'in', pose: { hips: [0, -0.2, 0.16], turn: 0, lean: [36, 0, 0], head: [-14, 0], hand: [-4, 0.66, 0.98], blade: [-2, -14], feet: { L: [0.17, 0.48, 6, 0], R: [-0.2, -0.36, -40, 0] } } },
      { t: 0.4, ease: 'out', pose: { hips: [0, -0.26, 0.18], lean: [46, 2, 0], hand: [0, 0.58, 0.68], blade: [2, -34] } },
      { t: 0.8, pose: { hips: [0, -0.05, 0.05], lean: [12, -8, 0], head: [0, 0], hand: [-34, 0.4, 0.94], blade: [4, 12] } },
    ]),
    // Held low behind, then a full turn of the hips.
    heavy: new Track([
      { t: 0, pose: { ...ready, feet: STANCE } },
      { t: 0.3, ease: 'out', pose: { hips: [-0.04, -0.2, -0.08], turn: -44, lean: [22, -78, 0], head: [-4, 30], hand: [-122, 0.5, 0.98], blade: [-196, 4], feet: wide } },
      { t: 0.44, pose: { hips: [-0.04, -0.23, -0.1], lean: [24, -84, 0], hand: [-128, 0.5, 0.96], blade: [-204, 2] } },
      { t: 0.55, ease: 'in', pose: { hips: [0, -0.16, 0.16], turn: 10, lean: [16, 10, 0], head: [0, 0], hand: [-2, 0.68, 1.16], blade: [4, 4], feet: { L: [0.18, 0.5, 8, 0], R: [-0.2, -0.4, -44, 0] } } },
      { t: 0.66, ease: 'out', pose: { hips: [0.03, -0.14, 0.16], turn: 34, lean: [10, 66, 0], hand: [84, 0.54, 1.32], blade: [156, 18] } },
      { t: 1.0, pose: { hips: [0, -0.03, 0.03], turn: 4, lean: [8, 14, 0], hand: [30, 0.4, 1.1], blade: [70, 20] } },
    ]),
    // Out of the guard, one straight thrust.
    riposte: new Track([
      { t: 0, pose: { ...ready, hand: [-16, 0.46, 1.22], blade: [40, 40], feet: STANCE } },
      { t: 0.05, ease: 'out', pose: { turn: -28, lean: [6, -44, 0], hand: [-58, 0.36, 1.32], blade: [4, 2], feet: STANCE } },
      { t: 0.13, ease: 'line', pose: { hips: [0, -0.16, 0.24], turn: 22, lean: [20, 34, 0], head: [-6, 0], hand: [-2, 0.8, 1.26], blade: [0, 2], off: [120, 0.5, 1.1], feet: { L: [0.16, -0.42, 40, 0], R: [-0.12, 0.62, -4, 0] } } },
      { t: 0.3, pose: { hand: [-4, 0.76, 1.24], blade: [2, 4] } },
      { t: 0.55, pose: { ...ready, hips: [0, 0, 0], turn: 0, feet: STANCE } },
    ]),
  } as Record<string, Track>,
  arts: {
    // The blade goes up, and into the ground.
    toll: new Track([
      { t: 0, pose: { ...ready, feet: STANCE } },
      { t: 0.24, ease: 'out', pose: { hips: [0, 0.1, -0.04], turn: -6, lean: [-20, -6, 0], head: [-10, 0], hand: [-10, 0.3, 2.06], blade: [0, -86], off: 'grip', feet: { L: [0.16, 0.24, 8, 0.05], R: [-0.17, -0.26, -34, 0] } } },
      { t: 0.42, ease: 'in', pose: { hips: [0, -0.44, 0.06], turn: 0, lean: [44, 0, 0], head: [6, 0], hand: [-4, 0.52, 0.92], blade: [0, -84], feet: { L: [0.18, 0.4, 8, 0], R: [-0.18, -0.42, -40, 0] } } },
      { t: 0.6, pose: { hips: [0, -0.46, 0.06], lean: [47, 0, 0], hand: [-4, 0.52, 0.88] } },
      { t: 0.85, pose: { ...ready, hips: [0, 0, 0], turn: 0, feet: STANCE } },
    ]),
    // Low, and then past everything.
    fall: new Track([
      { t: 0, pose: { ...ready, feet: STANCE } },
      { t: 0.07, ease: 'out', pose: { hips: [0, -0.26, 0], turn: -34, lean: [36, -62, 0], head: [-20, 40], hand: [-112, 0.5, 0.86], blade: [-176, 2], off: 'grip', feet: 'walk' } },
      { t: 0.26, ease: 'line', pose: { hips: [0, -0.24, 0.12], turn: 26, lean: [30, 58, 0], head: [-14, -30], hand: [86, 0.6, 1.0], blade: [150, 0], off: [-60, 0.5, 0.8], feet: { L: [0.2, 0.55, 8, 0], R: [-0.2, -0.45, -40, 0] } } },
      { t: 0.5, pose: { hips: [0, -0.1, 0.05], turn: 10, lean: [12, 22, 0], hand: [60, 0.46, 0.96], blade: [120, -16] } },
    ]),
    // The blade upright before the face, and nothing moves.
    still: new Track([
      { t: 0, pose: { ...ready, feet: STANCE } },
      { t: 0.12, ease: 'out', pose: { hips: [0, 0, 0], turn: 0, lean: [-3, 0, 0], head: [6, 0], hand: [-4, 0.4, 1.2], blade: [0, 88], off: 'grip', feet: STANCE } },
      { t: 1.4, pose: { hips: [0, 0.02, 0], hand: [-4, 0.4, 1.26] } },
      { t: 1.6, pose: { ...ready, feet: STANCE } },
    ]),
    // On one knee behind the blade.
    mend: new Track([
      { t: 0, pose: { ...ready, feet: STANCE } },
      { t: 0.3, ease: 'out', pose: { hips: [0, -0.46, 0], turn: 0, lean: [24, 0, 0], head: [30, 0], hand: [0, 0.4, 0.98], blade: [0, -88], off: 'grip', feet: { L: [0.16, 0.3, 6, 0], R: [-0.16, -0.36, -10, 0.02] } } },
      { t: 0.6, ease: 'in', pose: { hips: [0, -0.5, 0], lean: [30, 0, 0], head: [38, 0] } },
      { t: 0.9, pose: { ...ready, hips: [0, 0, 0], head: [2, 0], feet: STANCE } },
    ]),
  } as Record<string, Track>,
  // Up the broken foe, the blade in to the guard, and off again.
  finish: new Track([
    { t: 0, pose: { ...ready, feet: STANCE } },
    { t: 0.28, pose: { hips: [0, -0.22, 0], lean: [28, -40, 0], hand: [-110, 0.46, 0.84], blade: [-168, -10], feet: STANCE } },
    { t: 0.62, ease: 'out', pose: { hips: [0, 1.0, 0.1], turn: -10, lean: [-22, -14, 0], hand: [-12, 0.36, 3.05], blade: [0, -62], off: 'grip', feet: { L: [0.12, 0.16, 6, 1.05], R: [-0.12, -0.34, -10, 0.75] } } },
    { t: 0.86, pose: { hips: [0, 1.06, 0.12], hand: [-8, 0.34, 3.2] } },
    { t: 0.95, ease: 'in', pose: { hips: [0, 0.62, 0.3], lean: [44, 0, 0], head: [10, 0], hand: [-2, 0.66, 1.75], blade: [0, -56], feet: { L: [0.14, 0.34, 6, 0.62], R: [-0.14, -0.1, -10, 0.42] } } },
    { t: 1.15, pose: { hips: [0, 0.56, 0.3], hand: [-2, 0.64, 1.66] } },
    { t: 1.5, ease: 'out', pose: { ...ready, hips: [0, -0.14, -0.1], head: [0, 0], feet: STANCE } },
  ]),
}
