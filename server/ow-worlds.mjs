// Open World co-op (docs/open-world/PLAN.md goal 5): friends join a world. The server runs each shared world's
// simulation (src/ow/sim/world.ts, the same code the page's Worker runs alone) at a fixed 1/60 s step. The host's save
// is the world's (islands found, captains, chests, the ship); each friend brings their own progression (level, skills,
// gear). Each client sends its input; every second step the server sends it the events about it and a packed
// snapshot from its own hero's view. The page smooths between snapshots (src/ow/net.ts).
//
// Messages, JSON text from the page: {t:'host', seed, save} | {t:'join', code, save} | {t:'in', mx, mz, hold, press}
// | {t:'learn', id} | {t:'wear', id, slot} | {t:'upgrade', part}. To the page: {t:'hosted'|'joined', code, hero}
// | {t:'hero', i} | {t:'closed'} | {t:'error', message} | {t:'snap', events, steps, save} followed by the binary
// snapshot (packed: the header, the live foes, the projectiles, the other heroes).
import fs from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const OW_PATH = '/ow';
const SEND_EVERY = 2, MAX_WORLDS = 32, MESSAGES_PER_SECOND = 150, CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

/** The data files as the sim wants them (path -> parsed JSON), read from src/ow/data (as tools/bench/ow-data.cjs). */
function readData(dir) {
  const out = {};
  const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p); else if (f.name.endsWith('.json')) out['/data/' + path.relative(dir, p).replace(/\\/g, '/')] = JSON.parse(fs.readFileSync(p, 'utf8'));
  } };
  walk(dir);
  return out;
}

export function createOwWorlds({ root, now = () => performance.now() }) {
  let mods = null;
  const load = () => mods ||= (async () => {
    const at = f => pathToFileURL(path.join(root, 'src/ow/sim', f)).href;
    const [W, D] = await Promise.all([import(at('world.ts')), import(at('data.ts'))]);
    return { ...W, d: D.loadData(readData(path.join(root, 'src/ow/data'))) };
  })();
  /** code -> { code, world, clients (host first), acc, events, steps } */
  const rooms = new Map();
  let last = now();

  const send = (c, m) => { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(m)); };
  const save = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  const newCode = () => { for (;;) { let s = ''; for (let i = 0; i < 4; i++) s += CODE[randomInt(CODE.length)]; if (!rooms.has(s)) return s; } };

  async function receive(c, m) {
    const M = await load();
    if (m.t === 'host' && !c.room) {
      if (rooms.size >= MAX_WORLDS) { send(c, { t: 'error', message: 'The server is full of worlds. Try again later.' }); return; }
      let world;
      try { world = new M.World(M.d, { seed: Number.isInteger(m.seed) ? m.seed : 1, save: save(m.save) }); }
      catch (e) { send(c, { t: 'error', message: 'That save could not be loaded: ' + e.message }); return; }
      const room = { code: newCode(), world, clients: [c], acc: 0, events: [], steps: 0, buf: new Float32Array(world.bufferSize()) };
      rooms.set(room.code, room); c.room = room; c.hero = 0;
      send(c, { t: 'hosted', code: room.code, hero: 0 });
      return;
    }
    if (m.t === 'join' && !c.room) {
      const room = rooms.get(String(m.code || '').toUpperCase());
      if (!room) { send(c, { t: 'error', message: 'No world with that code.' }); return; }
      if (room.world.heroes.length >= M.MAX_HEROES) { send(c, { t: 'error', message: 'That world is full.' }); return; }
      try { room.world.join(save(m.save)); } catch (e) { send(c, { t: 'error', message: e.message }); return; }
      room.clients.push(c); c.room = room; c.hero = room.clients.length - 1;
      send(c, { t: 'joined', code: room.code, hero: c.hero });
      return;
    }
    const room = c.room;
    if (!room) return;
    const w = room.world;
    if (m.t === 'in') {
      c.input.mx = clamp(m.mx); c.input.mz = clamp(m.mz); c.input.hold = m.hold | 0;
      c.press |= m.press | 0;
      return;
    }
    // the pause screen's choices, made as this client's hero
    w.h = w.heroes[c.hero];
    try {
      if (m.t === 'learn') w.learn(String(m.id));
      else if (m.t === 'wear') w.wear(String(m.id || ''), m.slot);
      else if (m.t === 'upgrade' && c.hero === 0) w.upgrade(m.part);
    } finally { w.h = w.heroes[0]; }
  }

  function leave(c) {
    const room = c.room;
    if (!room) return;
    c.room = null;
    if (c.hero === 0) {
      // the host's save is the world: it goes with them
      for (const o of room.clients) if (o !== c) { send(o, { t: 'closed' }); o.room = null; }
      rooms.delete(room.code);
      return;
    }
    room.world.leave(c.hero);
    room.clients.splice(room.clients.indexOf(c), 1);
    room.clients.forEach((o, i) => { if (o.hero !== i) { o.hero = i; send(o, { t: 'hero', i }); } });
  }

  function connect(ws) {
    const c = { ws, room: null, hero: -1, input: { mx: 0, mz: 0, press: 0, hold: 0 }, press: 0, count: 0, windowAt: now() };
    ws.on('error', () => {});
    ws.on('message', (data, binary) => {
      if (binary) { ws.close(1003, 'JSON text required.'); return; }
      const t = now();
      if (t - c.windowAt >= 1000) { c.windowAt = t; c.count = 0; }
      if (++c.count > MESSAGES_PER_SECOND) { ws.close(1008, 'Too many messages.'); return; }
      let m; try { m = JSON.parse(data); } catch { ws.close(1007, 'Invalid JSON.'); return; }
      if (!m || typeof m !== 'object') return;
      receive(c, m).catch(e => { console.error('open world co-op:', e); send(c, { t: 'error', message: 'The world failed: ' + e.message }); });
    });
    ws.on('close', () => leave(c));
    return c;
  }

  /** Steps every world to now, and sends each client its view every SEND_EVERY steps. */
  function tick() {
    const t = now(), dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    if (!mods || !rooms.size) return;
    mods.then(M => {
      for (const room of rooms.values()) {
        room.acc += dt;
        const w = room.world;
        while (room.acc >= M.DT - 1e-6) {
          room.acc -= M.DT;
          const ins = room.clients.map(c => { const i = { ...c.input, press: c.press }; c.press = 0; return i; });
          w.tick(ins[0], ins.slice(1));
          room.events.push(...w.events); w.events.length = 0;
          if (++room.steps % SEND_EVERY === 0) flush(M, room);
        }
      }
    });
  }

  function flush(M, room) {
    const w = room.world, events = room.events, anySave = events.some(e => e.type === 'save');
    room.events = [];
    for (const c of room.clients) {
      if (c.ws.readyState !== 1) continue;
      const mine = events.filter(e => e.h === undefined || e.h === c.hero);
      const saved = c.hero === 0 ? anySave : mine.some(e => e.type === 'save');
      c.ws.send(JSON.stringify({ t: 'snap', events: mine, steps: SEND_EVERY, save: saved ? w.heroes[c.hero].save : null }));
      c.ws.send(pack(M, w, c.hero, room.buf));
    }
  }

  return { connect, tick, rooms, load, close() { for (const r of rooms.values()) for (const c of r.clients) c.ws.terminate(); rooms.clear(); } };
}

const clamp = v => Math.max(-1, Math.min(1, Number(v) || 0));

/** The snapshot from hero `view`'s side, packed: the header, the live foes, the live projectiles, the other heroes. */
export function pack(M, w, view, buf) {
  w.snapshot(buf, view);
  const n = buf[26], m = buf[27], pk = M.HEAD + w.T.world.maxActive * M.FOE_STRIDE, hk = pk + M.MAX_PROJ * M.PROJ_STRIDE, o = buf[hk];
  const out = new Float32Array(M.HEAD + n * M.FOE_STRIDE + m * M.PROJ_STRIDE + 1 + o * M.HERO_STRIDE);
  out.set(buf.subarray(0, M.HEAD + n * M.FOE_STRIDE));
  let k = M.HEAD + n * M.FOE_STRIDE;
  out.set(buf.subarray(pk, pk + m * M.PROJ_STRIDE), k); k += m * M.PROJ_STRIDE;
  out.set(buf.subarray(hk, hk + 1 + o * M.HERO_STRIDE), k);
  return Buffer.from(out.buffer);
}
