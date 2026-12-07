// A uniform spatial hash on the ground plane: what is near a point, and which cells a view can see, without walking
// every object. Used for culling the open sea's props and for AI neighbour queries (in the page, and later in a
// Worker). Items are numbers (an index into the caller's own arrays), so nothing is allocated per query.

export class SpatialGrid {
  private readonly cells = new Map<number, number[]>();
  private readonly where = new Map<number, number>();

  readonly cell: number;
  constructor(cell = 64) { this.cell = cell; }

  private key(cx: number, cz: number): number { return ((cx + 32768) & 0xffff) * 65536 + ((cz + 32768) & 0xffff); }

  set(item: number, x: number, z: number): void {
    const k = this.key(Math.floor(x / this.cell), Math.floor(z / this.cell)), was = this.where.get(item);
    if (was === k) return;
    if (was !== undefined) this.take(was, item);
    let list = this.cells.get(k);
    if (!list) this.cells.set(k, list = []);
    list.push(item); this.where.set(item, k);
  }

  remove(item: number): void {
    const k = this.where.get(item);
    if (k === undefined) return;
    this.take(k, item); this.where.delete(item);
  }

  private take(k: number, item: number): void {
    const list = this.cells.get(k)!;
    const i = list.indexOf(item);
    list[i] = list[list.length - 1]; list.pop();
    if (!list.length) this.cells.delete(k);
  }

  /** Calls `fn` for every item in the cells within `r` m of (x, z) (a superset: the caller checks the true distance). */
  near(x: number, z: number, r: number, fn: (item: number) => void): void {
    const c = this.cell, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), z0 = Math.floor((z - r) / c), z1 = Math.floor((z + r) / c);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const list = this.cells.get(this.key(cx, cz));
      if (list) for (let i = 0; i < list.length; i++) fn(list[i]);
    }
  }

  get size(): number { return this.where.size; }
}
