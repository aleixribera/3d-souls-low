// Seeded randomness for the open world: every island, foe and fight comes from a seed, never from Math.random, so the
// same seed gives the same world on every machine and in every Worker. A layer's seed is derived from its parent's and
// a name (`derive`), so adding a camp to an island never reshuffles the foes of the camps before it.

/** A 32-bit hash of a string (FNV-1a). */
export function hashStr(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/** A child seed: the parent's seed mixed with a name and an index. */
export function derive(seed: number, name: string, i = 0): number {
  let h = (seed ^ hashStr(name)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h = (h ^ (h >>> 16) ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0;
  return h;
}

/** A small, fast generator (mulberry32). Holds one number of state, so a copy is cheap and a save can hold it. */
export class Rng {
  s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(a: number, b: number): number { return a + Math.floor(this.next() * (b - a + 1)); }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)]; }
  /** A weighted pick from `{ id: weight }`, in key order (so it never depends on insertion order of the source). */
  weighted(w: Readonly<Record<string, number>>): string {
    const keys = Object.keys(w).filter(k => w[k] > 0).sort();
    let sum = 0; for (const k of keys) sum += w[k];
    let r = this.next() * sum;
    for (const k of keys) if ((r -= w[k]) <= 0) return k;
    return keys[keys.length - 1];
  }
}

/** Smooth 1-D value noise round a circle: `n` control values, cosine-blended. Used for coastlines. */
export function ringNoise(rng: Rng, n: number): Float32Array {
  const v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = rng.next() * 2 - 1;
  return v;
}
export function sampleRing(v: Float32Array, t: number): number {
  const n = v.length, x = ((t % 1) + 1) % 1 * n, i = Math.floor(x), f = x - i;
  const a = v[i % n], b = v[(i + 1) % n], s = (1 - Math.cos(f * Math.PI)) / 2;
  return a + (b - a) * s;
}
