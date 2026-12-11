// The animation core under every figure: clips of many key poses on their own times, sampled along a Catmull-Rom curve
// (so a move flows through its keys instead of easing to a stop at each), with overlapping action (the limbs trail the
// body by a few hundredths of a second, a whip from the hips out to the hand), and the locomotion cycles built from a
// contact and a passing key mirrored for the other foot.
//
// How the big action games build their motion, scaled to a rig of rigid pieces with no mocap: a layered pose (a
// locomotion base, the act on top, additive reactions and leans), keys timed per move, stride matched to speed so the
// feet do not skate, and the body leading the limbs.
//
// View code: geometry of poses only. Allocates nothing per frame.

/** A clip: key poses at times (any unit: seconds, or a move's phase), sampled smoothly between. */
export class Clip {
  readonly times: Float32Array;
  readonly keys: Float32Array[];
  readonly loop: boolean;
  constructor(times: number[], keys: Float32Array[], loop = false) {
    this.loop = loop;
    if (times.length !== keys.length || times.length < 2) throw new Error('clip: a time for each key, two keys at least');
    this.times = Float32Array.from(times); this.keys = keys;
  }
  get end(): number { return this.times[this.times.length - 1]; }

  /**
   * The pose at time `t` into `out`. `lag` (per channel, the same units as the times) holds a channel back: a limb
   * sampled a little earlier than the body arrives a little later, which is the overlap that makes a swing a whip.
   */
  sample(out: Float32Array, t: number, lag?: Float32Array): void {
    const T = this.times, K = this.keys, n = T.length, end = T[n - 1], start = T[0];
    for (let c = 0; c < out.length; c++) {
      let tc = t - (lag ? lag[c] : 0);
      if (this.loop) { const span = end - start; tc = start + ((((tc - start) % span) + span) % span); }
      else tc = tc < start ? start : tc > end ? end : tc;
      let i = 0;
      while (i < n - 2 && tc >= T[i + 1]) i++;
      const t1 = T[i], t2 = T[i + 1], u = t2 > t1 ? (tc - t1) / (t2 - t1) : 0;
      const i0 = i > 0 ? i - 1 : this.loop ? n - 2 : 0, i3 = i + 2 < n ? i + 2 : this.loop ? 1 : n - 1;
      const p0 = K[i0][c], p1 = K[i][c], p2 = K[i + 1][c], p3 = K[i3][c];
      // centripetal-free uniform Catmull-Rom, its tangents damped a little so a fast key does not overshoot wildly
      const m1 = (p2 - p0) * 0.42, m2 = (p3 - p1) * 0.42, u2 = u * u, u3 = u2 * u;
      out[c] = (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2;
    }
  }
}

/** Mirrors a pose left for right: the paired bones swap, and every turn and roll changes sign. */
export function mirror(out: Float32Array, a: Float32Array, pairs: Int32Array, nb: number): Float32Array {
  for (let i = 0; i < nb; i++) {
    const j = pairs[i];
    out[i * 3] = a[j * 3]; out[i * 3 + 1] = -a[j * 3 + 1]; out[i * 3 + 2] = -a[j * 3 + 2];
  }
  const r = nb * 3;
  out[r] = a[r]; out[r + 1] = a[r + 1]; out[r + 2] = -a[r + 2]; out[r + 3] = -a[r + 3]; out[r + 4] = a[r + 4];
  return out;
}

/** The per-channel lag of the overlap: hips and spine lead, the chest a touch behind, the arms more, the hand most. */
export function overlapLag(boneIndex: Map<string, number>, ch: number, scale: number): Float32Array {
  const lag = new Float32Array(ch);
  const by: Record<string, number> = { chest: 0.25, head: 0.55, armL: 0.45, armR: 0.45, foreL: 0.75, foreR: 0.75, handL: 1, handR: 1, shinL: 0.3, shinR: 0.3 };
  for (const [b, k] of Object.entries(by)) { const i = boneIndex.get(b); if (i !== undefined) lag[i * 3] = lag[i * 3 + 1] = lag[i * 3 + 2] = k * scale; }
  return lag;
}
