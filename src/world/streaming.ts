// Islands streamed in and out as the ship sails, with no loading screen: an island starts loading while it is still
// far off (sooner the faster the ship closes on it), is kept while near, and is let go only well past where it was
// loaded (hysteresis), so sailing along an edge never loads and drops the same island over and over.
//
// Pure scheduling: the loading itself is the caller's (`load` returns a promise of whatever the island's scene is;
// `unload` disposes it). A few loads at a time at most, nearest arrival first.

export interface IslandEntry { id: string; x: number; z: number; /** m, the island's own size */ radius: number }
export type IslandState = 'far' | 'loading' | 'ready' | 'failed';

export interface StreamTuning {
  /** m past an island's edge where it starts loading, sailing slowly. */
  loadAt: number;
  /** s of sailing ahead an island is wanted: at speed, islands on the course load that much earlier. */
  lookAhead: number;
  /** m past an island's edge beyond which it is unloaded; larger than loadAt. */
  dropAt: number;
  /** loads under way at once. */
  parallel: number;
}

export const STREAM_TUNING: StreamTuning = { loadAt: 600, lookAhead: 30, dropAt: 1100, parallel: 2 };

export interface StreamHost<T> {
  load(island: IslandEntry): Promise<T>;
  unload(island: IslandEntry, scene: T): void;
}

interface Slot<T> { island: IslandEntry; state: IslandState; scene: T | null; gen: number }

export class IslandStreamer<T> {
  private readonly slots = new Map<string, Slot<T>>();
  private active = 0;

  private readonly host: StreamHost<T>;
  private readonly tune: StreamTuning;

  constructor(islands: readonly IslandEntry[], host: StreamHost<T>, tune: StreamTuning = STREAM_TUNING) {
    this.host = host; this.tune = tune;
    if (tune.dropAt <= tune.loadAt) throw new Error('IslandStreamer: dropAt must be larger than loadAt (hysteresis)');
    for (const island of islands) {
      if (this.slots.has(island.id)) throw new Error(`IslandStreamer: island ${island.id} listed twice`);
      this.slots.set(island.id, { island, state: 'far', scene: null, gen: 0 });
    }
  }

  /** An island the sea grew after the start (the long tail). */
  add(island: IslandEntry): void { if (!this.slots.has(island.id)) this.slots.set(island.id, { island, state: 'far', scene: null, gen: 0 }); }

  state(id: string): IslandState | undefined { return this.slots.get(id)?.state; }
  scene(id: string): T | null { return this.slots.get(id)?.scene ?? null; }

  /** Once a frame (or less often) with the ship's world position and velocity (m/s). */
  update(x: number, z: number, vx = 0, vz = 0): void {
    const T = this.tune, want: Array<{ slot: Slot<T>; eta: number }> = [];
    for (const slot of this.slots.values()) {
      const I = slot.island, dx = I.x - x, dz = I.z - z, gap = Math.max(0, Math.hypot(dx, dz) - I.radius);
      // closing speed: how fast the gap shrinks; the reach grows with it
      const closing = Math.max(0, (dx * vx + dz * vz) / Math.max(1e-6, Math.hypot(dx, dz)));
      const reach = T.loadAt + closing * T.lookAhead;
      if (slot.state === 'far' && gap <= reach) want.push({ slot, eta: closing > 0.1 ? gap / closing : gap / 0.1 });
      else if ((slot.state === 'ready' || slot.state === 'loading' || slot.state === 'failed') && gap > Math.max(T.dropAt, reach)) this.drop(slot);
    }
    want.sort((a, b) => a.eta - b.eta);
    for (const { slot } of want) {
      if (this.active >= T.parallel) break;
      this.start(slot);
    }
  }

  private start(slot: Slot<T>): void {
    slot.state = 'loading'; this.active++;
    const gen = ++slot.gen;
    this.host.load(slot.island).then(scene => {
      this.active--;
      if (slot.gen !== gen) { this.host.unload(slot.island, scene); return; }   // dropped while it loaded
      slot.scene = scene; slot.state = 'ready';
    }, () => {
      this.active--;
      if (slot.gen === gen) slot.state = 'failed';
    });
  }

  private drop(slot: Slot<T>): void {
    slot.gen++;
    if (slot.scene !== null) this.host.unload(slot.island, slot.scene);
    slot.scene = null; slot.state = 'far';
  }

  /** Every island loaded or loading, for a save or a debug view. */
  loaded(): string[] { return [...this.slots.values()].filter(s => s.state === 'ready').map(s => s.island.id); }
}
