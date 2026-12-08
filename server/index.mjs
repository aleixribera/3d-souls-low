// The lobby server: the game's static files and one public Boss Rush lobby over WebSockets. Native ES module; the
// simulation is server/engine.mjs (the legacy engine as a factory module). `dev: true` serves the page through Vite
// (TS and the legacy bundles built on request); otherwise the built page in dist/ (`npm run build`).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { randomUUID, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createSimulation, build, root } from './engine.mjs';
import { createOwWorlds, OW_PATH } from './ow-worlds.mjs';

const require = createRequire(import.meta.url);
const { ArenaNet: net } = require('../src/game/net-protocol.js');
const { createBoard } = require('./board.cjs');
const { ArenaLobby: { createLobby, runTitles } } = require('../src/game/lobby-host.js');
const { createReplays, replayDoor } = require('./replays.cjs');
const { createDevices, deviceDoor } = require('./devices.cjs');
const dist = path.join(root, 'dist');
const UI_THEME = '/src/game/ui-theme.js';   // the game's UI tokens, which the replay door's own page uses too
const C = net.config;

// The client's address: the socket's own, or the last X-Forwarded-For entry added by a loopback/private proxy
// (Tailscale Funnel, Docker's port proxy). A local/private peer without that header has no per-address budget.
// Only trust the header when private peers are proxies (compose.yaml publishes the port on 127.0.0.1 only): a server
// reachable directly on a LAN sets TRUST_PROXY=0, or a LAN client could pick its own address with the header.
const PRIVATE = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1$|f[cde][0-9a-f]{2}:)/i;
function clientAddress(req, trustProxy) {
  const remote = String(req.socket.remoteAddress || '').replace(/^::ffff:/i, '');
  if (!PRIVATE.test(remote)) return remote || null;
  if (!trustProxy) return remote;
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean).pop();
  return forwarded ? forwarded.replace(/^::ffff:/i, '').slice(0, 64) : null;
}

// The lobby on the network: static files, the WebSocket upgrade with its per-address limits, each socket's message
// rate, and the heartbeat. The session itself (players, leader, runs, claims) is js/lobby-host.js.
function createServer(options = {}) {
  const capacity = Number(options.capacity ?? process.env.MAX_PLAYERS ?? C.defaultCapacity);
  const trustProxy = options.trustProxy ?? process.env.TRUST_PROXY !== '0';
  if (!Number.isInteger(capacity) || capacity < 2 || capacity > C.maxCapacity) throw new Error(`MAX_PLAYERS must be an integer from 2 to ${C.maxCapacity}`);
  const sim = createSimulation();
  // The weekly run (C.weekly): the week comes from the wall clock (`dateNow`, ms); its board is kept in `boardFile`.
  const dateNow = options.dateNow || Date.now;
  const boardFile = options.boardFile ?? process.env.BOARD_FILE ?? null;
  const board = createBoard({ file: boardFile, size: C.weekly.board,
    bosses: sim.catalog().bosses.map(e => e.id), weekOf: () => sim.weekOf(dateNow()) });
  // Replays (PLAN.md "replays"): every Boss Rush run recorded into REPLAY_DIR (`replayDir`), watched through the
  // replay door (`replayServer`, REPLAY_PORT), never through this server's own port. Off without a folder.
  const replayDir = options.replayDir !== undefined ? options.replayDir : process.env.REPLAY_DIR || null;
  const replays = replayDir ? createReplays({ dir: replayDir, ...(options.replayOptions || {}) }) : null;
  // The phone's device reports (server/devices.cjs): in on this port, out on the replay door, so only with one. Kept in
  // DEVICE_FILE, or beside the board's file so the home server keeps them across updates; in memory without either.
  const deviceFile = options.deviceFile !== undefined ? options.deviceFile : process.env.DEVICE_FILE || (boardFile ? path.join(path.dirname(boardFile), 'devices.jsonl') : null);
  const devices = replays ? createDevices({ file: deviceFile, now: dateNow }) : null;
  const lobby = createLobby({ sim, build, board, capacity, dateNow, replays, firstPick: options.firstPick, activityNow: options.activityNow, loadNow: options.loadNow,
    token: bytes => randomBytes(bytes).toString('hex'), uuid: randomUUID, byteLength: text => Buffer.byteLength(text) });
  const { clients, pending } = lobby;
  const addresses = new Map();   // address -> open sockets


  // Everything else revalidates (ETag of size + mtime + build). Text bodies are gzipped once and kept in memory.
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg' };
  const textTypes = new Set(['.html', '.js', '.svg', '.css', '.json', '.webmanifest']);
  // Dev: Vite serves the page (TS, legacy bundles, assets, tests); started lazily, requests wait for it.
  const dev = !!options.dev;
  const vite = dev ? import('vite').then(v => v.createServer({ root, configFile: path.join(root, 'vite.config.mts'), appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: options.watch ? undefined : null }, logLevel: 'warn' })) : null;
  if (!dev && !fs.existsSync(path.join(dist, 'combat-arena-3d.html'))) throw new Error('dist/ has no built game: run `npm run build` first (or createServer({ dev: true })).');
  // Built files carry content hashes in their names (dist/assets/*-<hash>.*): cached for good.
  // Vite's own output (dist/assets/<name>-<hash>.<ext>, flat): immutable. The copied assets in subfolders (music,
  // models) keep their names across releases, so they are revalidated.
  const hashed = /^\/assets\/[^/]+-[A-Za-z0-9_-]{8}\.[a-z0-9]+$/;
  const bodies = new Map(); let bodyBytes = 0;   // path -> { mtime, raw, gzip }
  // `replay`: the page as the replay viewer (the replay door's /watch), cached apart.
  function body(file, stat, replay = false) {
    const key = replay ? file + '#replay' : file, cached = bodies.get(key);
    if (cached && cached.mtime === stat.mtimeMs && cached.size === stat.size) return cached;
    let raw = fs.readFileSync(file);
    if (file.endsWith('.html')) raw = Buffer.from(pageMeta(raw.toString('utf8'), replay));
    const entry = { mtime: stat.mtimeMs, size: stat.size, raw, gzip: raw.length >= C.compressMin ? zlib.gzipSync(raw, { level: 9 }) : null };
    if (cached) { bodies.delete(key); bodyBytes -= cached.raw.length + (cached.gzip?.length || 0); }
    bodies.set(key, entry); bodyBytes += entry.raw.length + (entry.gzip?.length || 0);
    for (const [k, old] of bodies) { if (bodyBytes <= C.compressCache || k === key) break; bodies.delete(k); bodyBytes -= old.raw.length + (old.gzip?.length || 0); }
    return entry;
  }
  const pageMeta = (html, replay) => html.replace('</head>', `<meta name="arena-build" content="${build}">${replay ? '<meta name="arena-replay" content="1">' : ''}</head>`);
  // Dev: an HTML page through Vite's transform, then the build meta; anything else through Vite's middleware.
  async function devServe(req, res, pathname, replay) {
    const v = await vite;
    if (pathname.endsWith('.html')) {
      const file = path.join(root, pathname);
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
      const html = pageMeta(await v.transformIndexHtml(pathname, fs.readFileSync(file, 'utf8')), replay);
      res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-cache');
      res.end(req.method === 'HEAD' ? undefined : html); return;
    }
    v.middlewares(req, res, () => { res.writeHead(404).end(); });
  }
  const server = http.createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    if (devices && req.method === 'POST' && req.url === '/' + C.device.path) { deviceDoor(devices, clientAddress(req, trustProxy))(req, res); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
    let pathname, query;
    try { const url = new URL(req.url, 'http://localhost'); pathname = decodeURIComponent(url.pathname); query = url.searchParams; } catch { res.writeHead(400).end(); return; }
    if (pathname === '/healthz') { res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ ok: true, players: clients.size, connections: clients.size + pending.size, version: sim.catalog().version })); return; }
    if (pathname === '/api/lobby') { res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ protocol: C.protocol, build, capacity, players: clients.size, playing: clients.size ? sim.describe(lobby.session) : null, version: sim.catalog().version, metrics: lobby.metrics })); return; }
    if (pathname === '/') pathname = '/combat-arena-3d.html';
    if (pathname === '/favicon.ico') { res.writeHead(204).end(); return; }
    if (dev) { devServe(req, res, pathname, false).catch(e => { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); }); return; }
    // Serve only the built page and its assets, never source control, server code, homelab files or the replays.
    if (!['/combat-arena-3d.html', '/alone.html', '/open-world.html', '/index.html'].includes(pathname) && !pathname.startsWith('/assets/')) { res.writeHead(404).end(); return; }
    serveFile(req, res, pathname, query);
  });
  // One static file from the game's folder (this port's allow-list above; the replay door's in server/replays.cjs).
  // The game's files come from dist/ (dev: through Vite); the replay door's own page and the few game sources it loads
  // (replays/, src/game/ui-theme.js) from the repo. The lobby's port never asks for those (its allow-list above).
  function serveFile(req, res, pathname, query, replay = false) {
    const source = pathname.startsWith('/replays/') || pathname === UI_THEME;
    if (dev && !source) { devServe(req, res, pathname, replay).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); }); return; }
    const base = source ? root : dist;
    const file = path.resolve(base, '.' + pathname);
    if (!file.startsWith(base + path.sep) || pathname.includes('\\') || pathname.split('/').some(p => p.startsWith('.'))) { res.writeHead(403).end(); return; }
    fs.stat(file, (err, stat) => {
      if (err || !stat.isFile()) { res.writeHead(404).end(); return; }
      const ext = path.extname(file);
      res.setHeader('Content-Type', mime[ext] || 'application/octet-stream');
      const immutable = hashed.test(pathname);
      res.setHeader('Cache-Control', immutable ? `public, max-age=${C.staticMaxAge}, immutable` : 'no-cache');
      const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}-${build}${replay ? '-r' : ''}"`;
      res.setHeader('ETag', etag);
      if (String(req.headers['if-none-match'] || '').split(',').some(tag => tag.trim() === etag)) { res.writeHead(304).end(); return; }
      if (!textTypes.has(ext)) {
        // Byte ranges: Safari plays an <audio> (the music, assets/music/) only from a server that answers them.
        res.setHeader('Accept-Ranges', 'bytes');
        // A range only for the file as it is now (If-Range: its ETag), and a malformed or reversed one is ignored: the whole file.
        const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
        const current = !req.headers['if-range'] || req.headers['if-range'] === etag;
        let start = 0, end = stat.size - 1;
        if (range && current && (range[1] || range[2]) && !(range[1] && range[2] && Number(range[2]) < Number(range[1]))) {
          if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); }
          else start = Math.max(0, stat.size - Number(range[2]));
          if (start >= stat.size) { res.setHeader('Content-Range', `bytes */${stat.size}`); res.writeHead(416).end(); return; }
          res.statusCode = 206; res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
        }
        res.setHeader('Content-Length', end - start + 1);
        if (req.method === 'HEAD') res.end(); else fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
        return;
      }
      let entry;
      try { entry = body(file, stat, replay); } catch { res.writeHead(500).end(); return; }
      res.setHeader('Vary', 'Accept-Encoding');
      const gzip = entry.gzip && /\bgzip\b/i.test(String(req.headers['accept-encoding'] || ''));
      const out = gzip ? entry.gzip : entry.raw;
      if (gzip) res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Length', out.length); res.end(req.method === 'HEAD' ? undefined : out);
    });
  }
  // The replay door: its own server, listened on by the caller (REPLAY_PORT below; tests pick a port).
  const replayServer = replays ? http.createServer(replayDoor(replays, serveFile, devices)) : null;
  const wss = new WebSocketServer({ noServer: true, maxPayload: C.maxMessage, perMessageDeflate: {
    threshold: C.compressionThreshold, serverNoContextTakeover: true, clientNoContextTakeover: true,
    concurrencyLimit: C.compressionConcurrency, zlibDeflateOptions: { level: C.compressionLevel },
  } });
  // Open World co-op worlds (server/ow-worlds.mjs): their own socket path, their own sessions.
  const owWorlds = createOwWorlds({ root });
  const owWss = new WebSocketServer({ noServer: true, maxPayload: 512 * 1024 });
  owWss.on('connection', ws => { ws._socket.setNoDelay(true); owWorlds.connect(ws); });
  server.on('upgrade', (req, socket, head) => {
    let origin;
    try { origin = new URL(req.headers.origin); } catch { socket.destroy(); return; }
    const address = clientAddress(req, trustProxy);
    if (req.url === OW_PATH && origin.host === req.headers.host) {
      if (address && (addresses.get(address) || 0) >= C.connectionsPerAddress) { socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n'); return; }
      owWss.handleUpgrade(req, socket, head, ws => {
        if (address) { addresses.set(address, (addresses.get(address) || 0) + 1); ws.on('close', () => { const n = (addresses.get(address) || 1) - 1; if (n > 0) addresses.set(address, n); else addresses.delete(address); }); }
        owWss.emit('connection', ws);
      });
      return;
    }
    if (req.url !== C.path || origin.host !== req.headers.host) { socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return; }
    // Joining sockets hold no player slot, but only a few may wait at once and each address has its own budget.
    if (clients.size >= capacity || pending.size >= C.pendingConnections || address && (addresses.get(address) || 0) >= C.connectionsPerAddress) {
      socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n'); return;
    }
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, address));
  });
  wss.on('connection', (ws, address = null) => {
    const p = lobby.connect(ws, address);
    p.alive = true; p.windowAt = performance.now(); p.count = 0;
    ws._socket.setNoDelay(true);
    if (address) addresses.set(address, (addresses.get(address) || 0) + 1);
    ws.on('pong', () => { p.alive = true; });
    ws.on('error', () => {});
    ws.on('message', (data, binary) => {
      if (binary) { ws.close(1003, 'JSON text required.'); return; }
      const now = performance.now();
      if (now - p.windowAt >= 1000) { p.windowAt = now; p.count = 0; }
      if (++p.count > C.messagesPerSecond) { ws.close(1008, 'Too many messages.'); return; }
      let msg; try { msg = JSON.parse(data); } catch { ws.close(1007, 'Invalid JSON.'); return; }
      lobby.receive(p, msg);
    });
    ws.on('close', () => {
      if (address) { const n = (addresses.get(address) || 1) - 1; if (n > 0) addresses.set(address, n); else addresses.delete(address); }
      lobby.disconnect(p);
    });
    const deadline = setTimeout(() => { if (!p.hello) ws.close(1008, 'Join timed out.'); }, C.connectTimeout); deadline.unref();
  });
  const heartbeat = setInterval(() => {
    for (const p of [...clients.values(), ...pending]) { if (!p.alive) { p.ws.terminate(); continue; } p.alive = false; p.ws.ping(); }
    lobby.sweep();
  }, C.heartbeat); heartbeat.unref();
  const timer = setInterval(() => lobby.tick(), 1000 / C.tickRate); timer.unref();
  const owTimer = setInterval(() => owWorlds.tick(), 1000 / 60); owTimer.unref();
  function close() {
    clearInterval(timer); clearInterval(heartbeat); clearInterval(owTimer); lobby.close(); owWorlds.close(); owWss.close();
    if (replays) { replays.close(); replays.stop(); replayServer.close(); }
    for (const ws of wss.clients) ws.terminate(); wss.close();
    return Promise.all([new Promise(resolve => server.close(resolve)), vite?.then(v => v.close())]);
  }
  return { server, replayServer, replays, devices, close, sim, lobby, owWorlds, clients, pending, get session() { return lobby.session; }, get leader() { return lobby.leader; }, get metrics() { return lobby.metrics; } };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Log everything; an uncaught exception leaves unknown state, so exit and let Docker restart the service.
  process.on('unhandledRejection', e => console.error('Unhandled rejection:', e));
  process.on('uncaughtException', e => { console.error('Uncaught exception:', e); process.exit(1); });
  const app = createServer();
  app.server.listen(Number(process.env.PORT || 3000), process.env.HOST || '0.0.0.0', () => console.log(`Combat Arena ${app.sim.catalog().version}: one public lobby on port ${app.server.address().port}`));
  // The replay door listens only when it has a port (the container's 3001, published on loopback for Tailscale serve).
  if (app.replayServer && process.env.REPLAY_PORT) app.replayServer.listen(Number(process.env.REPLAY_PORT), process.env.HOST || '0.0.0.0', () => console.log(`Replays (${app.replays.dir}) on port ${app.replayServer.address().port}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => app.close().then(() => process.exit(0)));
}
export { createServer, runTitles };
