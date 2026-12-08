// The open world's simulation in a Worker (PLAN decision 2): the page posts the player's input and the time passed;
// the Worker steps the world at a fixed 1/60 s and posts back a snapshot (one Float32Array, handed over, not copied)
// and the events since the last one. The page only draws what it reads.
import { loadData } from './data.ts';
import { World, DT, type Input, type Save } from './world.ts';
import { FILES } from '../data/files.ts';
import { Bot, NewPlayer } from './bot.ts';

type In = { type: 'init'; seed: number; save: Save | null; start?: string }
  | { type: 'frame'; dt: number; input: Input; buf: ArrayBuffer | null }
  | { type: 'teleport'; island: string; poi?: string }
  | { type: 'bot'; on: boolean; kind?: 'test' | 'new'; skill?: number } | { type: 'speed'; x: number } | { type: 'crowd'; n: number } | { type: 'learn'; id: string } | { type: 'wear'; id: string; slot?: 'outfit' | 'armour' | 'weapon' } | { type: 'upgrade'; part: 'hull' | 'sails' | 'crew' } | { type: 'sailAt'; x: number; z: number; yaw: number };

let world: World | null = null, acc = 0, bot: Bot | NewPlayer | null = null, speed = 1;
const spare: ArrayBuffer[] = [];
const input: Input = { mx: 0, mz: 0, press: 0, hold: 0 };

self.onmessage = (ev: MessageEvent<In>) => {
  const m = ev.data;
  if (m.type === 'init') {
    try {
      world = new World(loadData(FILES), { seed: m.seed, save: m.save, start: m.start });
      post(0);
    } catch (e) { (self as unknown as Worker).postMessage({ type: 'error', message: String((e as Error).message || e) }); }
    return;
  }
  if (!world) return;
  if (m.type === 'teleport') {
    // the dev and test hook: onto an island's dock, or beside the first place of a kind (a camp, the fort)
    const I = world.island(m.island), q = I.pois.find(p => p.kind === (m.poi || 'dock')) || I.pois[0];
    world.teleport(m.island, q.x + (m.poi ? 12 : 0), q.z);
    return;
  }
  // the bench's hooks: the test bot plays instead of the keys; a crowd woken round the player
  if (m.type === 'sailAt') { world.sailAt(m.x, m.z, m.yaw); return; }
  if (m.type === 'learn') { world.learn(m.id); return; }
  if (m.type === 'wear') { world.wear(m.id, m.slot); return; }
  if (m.type === 'upgrade') { world.upgrade(m.part); return; }
  // the new-player bot follows the objective line as a first-time player would (tools/bench/ow-ten.cjs --page)
  if (m.type === 'bot') { bot = !m.on ? null : m.kind === 'new' ? new NewPlayer(11, m.skill ?? 0.6) : new Bot(7); return; }
  if (m.type === 'speed') { speed = Math.max(0.25, Math.min(8, m.x)); return; }
  if (m.type === 'crowd') { const I = world.p.island!; world.spawnCrowd(m.n, I.placeholder ? world.islands.find(i => !i.placeholder)!.id : I.id, 21); return; }
  if (m.buf) spare.push(m.buf);
  input.mx = m.input.mx; input.mz = m.input.mz; input.hold = m.input.hold;
  let press = m.input.press | carry; carry = 0;
  acc = Math.min(acc + m.dt * speed, DT * 6 * speed);   // a long stall (a hidden tab) is not caught up
  let steps = 0;
  while (acc >= DT - 1e-6) {
    acc -= DT; input.press = press; press = 0;   // a press counts once, on the first step
    world.tick(bot ? bot.think(world) : input); steps++;
  }
  carry = press;   // no step this frame: the press waits for the next
  post(steps);
};
let carry = 0;

function post(steps: number): void {
  const w = world!;
  const size = w.bufferSize();
  let buf = spare.pop();
  if (!buf || buf.byteLength !== size * 4) buf = new ArrayBuffer(size * 4);
  w.snapshot(new Float32Array(buf));
  const events = w.events; w.events = [];
  (self as unknown as Worker).postMessage({ type: 'snap', buf, events, steps, save: events.some(e => e.type === 'save') ? w.save : null }, [buf]);
}
