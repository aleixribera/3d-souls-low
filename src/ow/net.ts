// Co-op on the page (docs/open-world/PLAN.md goal 5): a stand-in for the sim's Worker that talks to a world the server
// runs (server/ow-worlds.mjs). It takes the same messages the Worker does (init, frame, learn, wear, upgrade) and
// answers with the same 'snap' messages, so the page draws a shared world exactly as it draws its own. Snapshots come
// at 30 a second; each frame gets one smoothed between the last two, drawn a snapshot behind.
import { HEAD, FOE_STRIDE, PROJ_STRIDE, MAX_PROJ, MAX_HEROES, HERO_STRIDE, type Save, type WorldEvent } from './sim/world.ts';

export type CoopStatus = { state: 'connecting' | 'open' | 'closed' | 'error'; code: string; hero: number; message: string };

type Listener = ((ev: MessageEvent) => void) | null;

export class RemoteSim {
  onmessage: Listener = null;
  onerror: ((e: ErrorEvent) => void) | null = null;
  onstatus: ((s: CoopStatus) => void) | null = null;
  readonly status: CoopStatus = { state: 'connecting', code: '', hero: 0, message: '' };
  private readonly ws: WebSocket;
  private readonly size: number;
  private prev: Float32Array | null = null; private cur: Float32Array | null = null;
  private prevAt = 0; private curAt = 0;
  private events: WorldEvent[] = []; private save: Save | null = null; private pending: { events: WorldEvent[]; save: Save | null } | null = null;
  private readonly queue: string[] = [];
  private readonly prevSlot = new Int32Array(512);

  /** `join`: a world's code to join, or '' to host one. */
  private readonly join: string;
  constructor(join: string, maxActive: number) {
    this.join = join;
    this.size = HEAD + maxActive * FOE_STRIDE + MAX_PROJ * PROJ_STRIDE + 1 + MAX_HEROES * HERO_STRIDE;
    this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ow`);
    this.ws.binaryType = 'arraybuffer';
    this.ws.onopen = () => { for (const m of this.queue.splice(0)) this.ws.send(m); };
    this.ws.onclose = () => { if (this.status.state !== 'error') this.set({ state: 'closed', message: 'The connection to the world closed.' }); };
    this.ws.onerror = () => this.set({ state: 'error', message: 'Could not reach the co-op server.' });
    this.ws.onmessage = ev => {
      if (typeof ev.data !== 'string') { this.snapshot(new Float32Array(ev.data as ArrayBuffer)); return; }
      const m = JSON.parse(ev.data);
      if (m.t === 'snap') this.pending = { events: m.events, save: m.save };
      else if (m.t === 'hosted' || m.t === 'joined') this.set({ state: 'open', code: m.code, hero: m.hero });
      else if (m.t === 'hero') this.set({ hero: m.i });
      else if (m.t === 'closed') this.set({ state: 'closed', message: 'The host left: the world closed.' });
      else if (m.t === 'error') this.set({ state: 'error', message: m.message });
    };
  }

  private set(s: Partial<CoopStatus>): void { Object.assign(this.status, s); this.onstatus?.(this.status); }
  private send(m: object): void { const s = JSON.stringify(m); if (this.ws.readyState === 1) this.ws.send(s); else if (this.ws.readyState === 0) this.queue.push(s); }

  /** A packed snapshot (header, live foes, projectiles, other heroes) unpacked into the Worker's layout. */
  private snapshot(packed: Float32Array): void {
    const S = new Float32Array(this.size), n = packed[26], m = packed[27];
    const pk = this.size - 1 - MAX_HEROES * HERO_STRIDE - MAX_PROJ * PROJ_STRIDE, hk = pk + MAX_PROJ * PROJ_STRIDE;
    S.set(packed.subarray(0, HEAD + n * FOE_STRIDE));
    let k = HEAD + n * FOE_STRIDE;
    S.set(packed.subarray(k, k + m * PROJ_STRIDE), pk); k += m * PROJ_STRIDE;
    S.set(packed.subarray(k), hk);
    this.prev = this.cur; this.prevAt = this.curAt; this.cur = S; this.curAt = performance.now();
    if (this.pending) { this.events.push(...this.pending.events); if (this.pending.save) this.save = this.pending.save; this.pending = null; }
  }

  postMessage(m: { type: string; [k: string]: unknown }, _transfer?: Transferable[]): void {
    switch (m.type) {
      case 'init': this.send(this.join ? { t: 'join', code: this.join, save: m.save } : { t: 'host', seed: m.seed, save: m.save }); return;
      case 'frame': {
        const i = m.input as { mx: number; mz: number; press: number; hold: number };
        this.send({ t: 'in', mx: +i.mx.toFixed(3), mz: +i.mz.toFixed(3), hold: i.hold, press: i.press });
        if (this.cur) queueMicrotask(() => this.deliver());
        return;
      }
      case 'learn': case 'wear': case 'upgrade': { const { type, ...rest } = m; this.send({ t: type, ...rest }); return; }
      default: return;   // the dev hooks (teleport, the bot) run only in a world of one's own
    }
  }

  terminate(): void { this.ws.close(); }

  /** This frame's snapshot: the last two smoothed, a snapshot's time behind; and the events and save since the last. */
  private deliver(): void {
    const a = this.prev, b = this.cur!;
    const S = b.slice();
    if (a) {
      const span = Math.max(1, this.curAt - this.prevAt), f = Math.min(1, Math.max(0, (performance.now() - span - this.prevAt) / span));
      const lerp = (k: number) => { S[k] = a[k] + (b[k] - a[k]) * f; };
      const lerpA = (k: number) => { let dd = b[k] - a[k]; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); S[k] = a[k] + dd * f; };
      if (Math.hypot(b[1] - a[1], b[3] - a[3]) < 8) { lerp(1); lerp(2); lerp(3); lerpA(4); }
      lerp(11); lerp(12); lerpA(13);
      this.prevSlot.fill(-1);
      for (let i = 0; i < a[26]; i++) this.prevSlot[a[HEAD + i * FOE_STRIDE]] = HEAD + i * FOE_STRIDE;
      for (let i = 0; i < b[26]; i++) {
        const k = HEAD + i * FOE_STRIDE, j = this.prevSlot[b[k]];
        if (j < 0 || Math.hypot(b[k + 1] - a[j + 1], b[k + 3] - a[j + 3]) > 6) continue;
        S[k + 1] = a[j + 1] + (b[k + 1] - a[j + 1]) * f; S[k + 2] = a[j + 2] + (b[k + 2] - a[j + 2]) * f; S[k + 3] = a[j + 3] + (b[k + 3] - a[j + 3]) * f;
        let dy = b[k + 4] - a[j + 4]; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); S[k + 4] = a[j + 4] + dy * f;
      }
      const hk = this.size - 1 - MAX_HEROES * HERO_STRIDE;
      for (let i = 0; i < b[hk]; i++) for (let j = 0; j < a[hk]; j++) {
        const kb = hk + 1 + i * HERO_STRIDE, ka = hk + 1 + j * HERO_STRIDE;
        if (a[ka] !== b[kb] || Math.hypot(b[kb + 1] - a[ka + 1], b[kb + 3] - a[ka + 3]) > 8) continue;
        for (const o of [1, 2, 3]) S[kb + o] = a[ka + o] + (b[kb + o] - a[ka + o]) * f;
        let dy = b[kb + 4] - a[ka + 4]; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); S[kb + 4] = a[ka + 4] + dy * f;
      }
    }
    const events = this.events; this.events = [];
    const save = this.save; this.save = null;
    this.onmessage?.(new MessageEvent('message', { data: { type: 'snap', buf: S.buffer, events, steps: 1, save } }));
  }
}
