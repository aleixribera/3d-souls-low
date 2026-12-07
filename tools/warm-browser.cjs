'use strict';
// One warm browser per pass (pass 377, PLAN "Tests stay short": "one warm browser per pass"). A pass starts it once; it
// keeps Edge up with the game loaded, and every browser check of that checkout uses it instead of starting its own:
//   - any tool on tests/browser.cjs connects to it instead of launching (its pages load with the caches warm);
//   - tests/solo-browser.cjs runs its filter in the warm test page (640x360 at half resolution, as CI), reloaded only
//     when a game or test file changed since it loaded;
//   - tools/frames.cjs takes its list of shots in the warm frames page (1280x720, or small).
// It holds one browser-lock slot in the pass's name the whole time it is up (so `browser-lock run <pass>` runs inside
// it, one browser in all) and lets it go when it stops: on `stop`, on idle (no command and no tool connected for
// --idle minutes, default 5), or when it dies (its heartbeat stops, and the slot is free a minute later). Its pages are
// frozen between commands, so an idle warm browser draws nothing.
//
//   node tools/warm-browser.cjs start <pass> [--idle <min>]   start it (waits for a slot and the loaded page); once is enough
//   node tools/warm-browser.cjs status                         up or not, its pass, idle clock, the page loads it saved
//   node tools/warm-browser.cjs stop                           stop it and free the slot
//   node tools/warm-browser.cjs tests "<filter>"               run in-page tests (tests/solo-browser.cjs does this itself)
//
// Not under `browser-lock run` (it takes the pass's slot itself). One per checkout: its state is .scratch/warm-browser.json,
// its log .scratch/warm-browser.log.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn, execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const STATE = path.join(root, '.scratch', 'warm-browser.json'), USED = path.join(root, '.scratch', 'warm-browser.used');
const LOG = path.join(root, '.scratch', 'warm-browser.log');
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const readState = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch (e) { return null; } };
const up = () => { const s = readState(); return s && s.ready && alive(s.pid) ? s : null; };

// A command to the warm browser of this checkout; rejects with code NOWARM when none is up. `onLine` gets progress lines.
function request(cmd, body = {}, onLine = null) {
  const s = up();
  if (!s) { const e = new Error('no warm browser up'); e.code = 'NOWARM'; return Promise.reject(e); }
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: s.port, path: `/${cmd}`, method: 'POST', headers: { 'content-type': 'application/json' } }, res => {
      let buf = '', result = null;
      res.setEncoding('utf8');
      res.on('data', d => {
        buf += d; let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 1);
          if (!line) continue;
          const m = JSON.parse(line);
          if (m.line != null) { if (onLine) onLine(m.line); } else result = m;
        }
      });
      res.on('end', () => result && !result.error ? resolve(result) : reject(new Error(result ? result.error : 'the warm browser closed the request')));
    });
    req.on('error', e => { e.code = e.code === 'ECONNREFUSED' ? 'NOWARM' : e.code; reject(e); });
    req.end(JSON.stringify(body));
  });
}
module.exports = { request, up };
if (require.main !== module) return;

const args = process.argv.slice(2), [cmd] = args;
const opt = (n, d) => { const i = args.indexOf(n); return i > 0 && args[i + 1] ? Number(args[i + 1]) : d; };

// The newest change to anything the page loads: the page, the game's scripts and data, the in-page suites.
function stamp() {
  let newest = 0;
  const walk = dir => {
    let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    for (const e of list) {
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else if (/\.(js|html|css|json)$/.test(e.name)) { try { newest = Math.max(newest, fs.statSync(f).mtimeMs); } catch (e2) { /* gone */ } }
    }
  };
  for (const f of ['combat-arena-3d.html']) { try { newest = Math.max(newest, fs.statSync(path.join(root, f)).mtimeMs); } catch (e) { /* none */ } }
  walk(path.join(root, 'src'));
  for (const f of fs.readdirSync(path.join(root, 'tests'))) if (/\.js$/.test(f)) newest = Math.max(newest, fs.statSync(path.join(root, 'tests', f)).mtimeMs);
  return newest;
}

async function serve(pass, idleMin) {
  delete process.env.BROWSER_LOCK_HELD;
  const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
  
// One serve per checkout: an exclusive pid file, taken over only from a dead holder.
  const OWN = STATE + '.pid';
  for (let tries = 0; ; tries++) {
    try { fs.writeFileSync(OWN, String(process.pid), { flag: 'wx' }); break; }
    catch (e) {
      const other = Number(fs.readFileSync(OWN, 'utf8')) || 0;
      if (other && alive(other) || tries > 2) { log(`another warm browser (pid ${other}) serves this checkout`); process.exit(1); }
      fs.rmSync(OWN, { force: true });
    }
  }
  process.on('exit', () => { try { if (Number(fs.readFileSync(OWN, 'utf8')) === process.pid) fs.rmSync(OWN); } catch (e) { /* gone */ } });
  // A warm browser of this checkout killed outright leaves its Edge behind: end it first, if that pid is still a browser
  // (Windows reuses pids).
  let old = readState(); if (!old || old.pid === process.pid) { try { old = JSON.parse(fs.readFileSync(STATE + '.old', 'utf8')); } catch (e) { old = null; } }
  try { fs.rmSync(STATE + '.old', { force: true }); } catch (e) { /* none */ }
  if (old && old.browserPid && !alive(old.pid) && alive(old.browserPid)) {
    try {
      if (process.platform === 'win32') {
        const name = execFileSync('tasklist', ['/FI', `PID eq ${old.browserPid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8' });
        if (/^"(msedge|chrome).exe"/i.test(name.trim())) execFileSync('taskkill', ['/PID', String(old.browserPid), '/T', '/F'], { stdio: 'ignore' });
      } else if (/chrom|edge/i.test(fs.readFileSync(`/proc/${old.browserPid}/comm`, 'utf8'))) process.kill(old.browserPid);
    } catch (e) { /* gone */ }
  }
  fs.writeFileSync(STATE, JSON.stringify({ pid: process.pid, pass, ready: false, phase: 'waiting for a browser slot', started: Date.now() }));
  const free = await require('./browser-lock.cjs').hold(pass, 'warm browser (tools/warm-browser.cjs)');
  log(`slot taken for pass ${pass}`);
  fs.writeFileSync(STATE, JSON.stringify({ pid: process.pid, pass, ready: false, phase: 'loading the game', started: Date.now() }));
  const playwright = require('../tests/browser.cjs');
  const { createServer } = require('../server/index.cjs');
  const { shoot, prepare, SIZES } = require('./frames.cjs');
  const server = await playwright.launchWarmServer();
  const browser = await playwright.chromium.connect(server.wsEndpoint());
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  let lastUse = Date.now(), busy = 0, stopping = false;
  const saved = { loads: 0, reloads: 0, commands: 0 };
  // One thing at a time in the warm browser: commands and the reloads between them run in order, never side by side.
  let chain = Promise.resolve();
  const serial = fn => { const r = chain.then(fn); chain = r.catch(() => {}); return r; };

  // A warm page: one per kind (and per frames size and settings), loaded once and again when the code changed or the
  // last command left it played. Each load is a fresh context: the game's scripts are cached as immutable under a
  // version fixed when this process started, so a reload in the same context would run the old code.
  const pages = {};
  async function warmPage(kind, size = 'full', settings = {}) {
    const key = kind === 'tests' ? 'tests' : `frames-${size}-${JSON.stringify(settings)}`;
    const old = pages[key], now = stamp();
    if (old && old.stamp >= now && !old.dirty) { await freeze(old, false); saved.commands++; return old; }
    const t0 = Date.now();
    if (old) { saved.reloads++; delete pages[key]; await old.ctx.close().catch(() => {}); }
    const ctx = await browser.newContext(kind === 'tests' ? { viewport: { width: 640, height: 360 }, deviceScaleFactor: 0.5 } : SIZES[size] || SIZES.full);
    ctx.setDefaultNavigationTimeout(120000);
    if (kind === 'tests') await ctx.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'bare', volume: 0 })));
    else await prepare(ctx, settings);
    const page = await ctx.newPage();
    const w = { page, ctx, key, messages: [], pageErrors: [], loadErrors: [], onProgress: null, loading: true, dirty: false, stamp: now };
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) w.messages.push(m.text()); });
    page.on('pageerror', e => { w.messages.push(e.stack); w.pageErrors.push(e.message); if (w.loading) w.loadErrors.push(e.message); });
    if (kind === 'tests') await page.exposeFunction('__testProgress', p => w.onProgress && w.onProgress(p));
    try { w.cdp = await ctx.newCDPSession(page); } catch (e) { w.cdp = null; }
    try {
      await page.goto(url);
      await page.waitForFunction(k => window.__arenaReady && (k !== 'tests' || (window.__arena.tests && typeof MODELLAB !== 'undefined')), kind, { timeout: 120000 });
    } catch (e) { await ctx.close().catch(() => {}); throw w.loadErrors.length ? new Error(`the page threw while loading:\n  ${w.loadErrors.join('\n  ')}`) : e; }
    w.loading = false; saved.loads++;
    log(`${key} page loaded in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    if (w.loadErrors.length) { await ctx.close().catch(() => {}); throw new Error(`the page threw while loading:\n  ${w.loadErrors.join('\n  ')}`); }
    pages[key] = w;
    return w;
  }
  // Frozen pages run no script and draw nothing (Page lifecycle), so an idle warm browser costs no CPU.
  async function freeze(w, on) { if (w && w.cdp) { try { await w.cdp.send('Page.setWebLifecycleState', { state: on ? 'frozen' : 'active' }); } catch (e) { /* not supported */ } } }
  // After a command the page is played: load it again now, in the queue, while the pass reads the result, so the next
  // command starts on a fresh page with no wait.
  const reloadSoon = (w, ...a) => { w.dirty = true; serial(() => warmPage(...a).then(n => freeze(n, true))).catch(e => log(`reload failed: ${e.message}`)); };

  const commands = {
    async tests({ filter = '' }, say) {
      const w = await warmPage('tests');
      let done = 0;
      w.onProgress = ({ name, ok, ms }) => { done++; if (!ok || ms > 5000) say(`${String(done).padStart(4)} ${ok ? 'ok  ' : 'FAIL'} ${(ms / 1000).toFixed(1).padStart(6)} s  ${name}`); };
      w.messages = [];
      try { return { results: await w.page.evaluate(async f => { Game.manualClock = true; return __arena.tests.run(f); }, filter), messages: w.messages.slice() }; }
      finally { w.onProgress = null; reloadSoon(w, 'tests'); }
    },
    async frames({ list = {}, out }) {
      const size = list.size || 'full', settings = list.settings || {};
      const w = await warmPage('frames', size, settings);
      w.pageErrors = [];
      try {
        const r = await shoot(w.page, list, path.resolve(out || path.join(root, '.scratch', 'frames')));
        return { ...r, errors: [...r.errors, ...w.pageErrors.map(m => `page: ${m.slice(0, 300)}`)] };
      } finally { reloadSoon(w, 'frames', size, settings); }
    },
    async status() { return { pass, url, idleMin, lastUse, pages: Object.keys(pages), ...saved }; },
    async stop() { setTimeout(() => shutdown('stop'), 50); return { stopping: true }; },
  };

  const control = http.createServer((req, res) => {
    let body = '';
    req.on('data', d => { body += d; });
    req.on('end', async () => {
      const name = req.url.slice(1);
      res.writeHead(200, { 'content-type': 'application/x-ndjson' });
      const say = line => res.write(JSON.stringify({ line }) + '\n');
      if (!commands[name]) { res.end(JSON.stringify({ error: `unknown command ${name}` }) + '\n'); return; }
      busy++; lastUse = Date.now();
      const run = () => commands[name](body ? JSON.parse(body) : {}, say);
      try { res.end(JSON.stringify(await (name === 'status' || name === 'stop' ? run() : serial(run))) + '\n'); }
      catch (e) { for (const w of Object.values(pages)) w.dirty = true; res.end(JSON.stringify({ error: e.stack || e.message }) + '\n'); }
      finally { busy--; lastUse = Date.now(); }
    });
  });
  await new Promise(r => control.listen(0, '127.0.0.1', r));

  async function shutdown(why) {
    if (stopping) return; stopping = true;
    log(`stopping (${why}); ${saved.commands} commands on warm pages, ${saved.loads} loads, ${saved.reloads} reloads`);
    try { fs.rmSync(STATE, { force: true }); } catch (e) { /* gone */ }
    try { await browser.close(); } catch (e) { /* gone */ }
    try { await server.close(); } catch (e) { /* gone */ }
    try { control.close(); await app.close(); } catch (e) { /* gone */ }
    free();
    process.exit(0);
  }
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => shutdown(s));
  server.process().on('exit', () => shutdown('the browser exited'));

  // Load both pages now, so the first check finds them warm, then freeze them.
  await freeze(await warmPage('tests'), true);
  await freeze(await warmPage('frames'), true);
  fs.writeFileSync(STATE, JSON.stringify({ pid: process.pid, pass, ready: true, ws: server.wsEndpoint(), port: control.address().port,
    browserPid: server.process().pid, started: Date.now(), idleMin }));
  log(`ready: pass ${pass}, idle stop after ${idleMin} min`);
  // Idle: no command, no tool connected (tests/browser.cjs touches USED) and no `browser-lock run` riding the slot (it
  // touches the slot's ride file), for idleMin.
  const mtime = f => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } };
  setInterval(() => {
    const last = Math.max(lastUse, mtime(USED), free.dir ? mtime(path.join(free.dir, 'ride')) : 0);
    if (!busy && Date.now() - last > idleMin * 60e3) shutdown(`idle ${idleMin} min`);
  }, 15e3);
}

(async () => {
  if (cmd === 'serve') { await serve(args[1], Number(args[2]) || 5); return; }
  if (cmd === 'start') {
    const pass = args[1];
    if (!pass) { console.error('usage: node tools/warm-browser.cjs start <pass> [--idle <min>]'); process.exit(2); }
    if (process.env.BROWSER_LOCK_HELD) { console.error('warm-browser: start it on its own, not under browser-lock run (it takes the pass\'s slot itself)'); process.exit(2); }
    const s = up();
    if (s) { console.log(`warm-browser: already up (pass ${s.pass}, pid ${s.pid})`); return; }
    const pre = readState();
    let pid;
    if (pre && !pre.ready && alive(pre.pid)) { pid = pre.pid; console.log(`warm-browser: one is starting (pid ${pid}); waiting for it`); }
    else {
      if (pre && !alive(pre.pid)) { try { fs.renameSync(STATE, STATE + '.old'); } catch (e) { /* raced */ } }   // serve reads it for the old Edge
      fs.mkdirSync(path.dirname(LOG), { recursive: true });
      const fd = fs.openSync(LOG, 'a');
      const child = spawn(process.execPath, [__filename, 'serve', pass, String(opt('--idle', 5))], { cwd: root, detached: true, stdio: ['ignore', fd, fd], windowsHide: true });
      child.unref(); pid = child.pid;
    }
    const t0 = Date.now(); let said = '';
    for (;;) {
      const st0 = readState(), st = st0 && st0.pid === pid ? st0 : null;
      if (st && st.ready && alive(st.pid)) { console.log(`warm-browser: up in ${((Date.now() - t0) / 1000).toFixed(1)} s (pass ${pass}, pid ${st.pid}; log ${path.relative(root, LOG)})`); return; }
      if (!alive(pid) && st0 && st0.pid !== pid && alive(st0.pid)) { pid = st0.pid; continue; }   // another start's serve won
      if (!alive(pid) || Date.now() - t0 > 95 * 60e3) { console.error(`warm-browser: did not start; see ${LOG}`); process.exit(1); }
const text = st && st.phase === 'waiting for a browser slot' ? `${st.phase} (${require('./browser-lock.cjs').describe().text})` : (st && st.phase) || 'starting';
      if (text.slice(0, 40) !== said.slice(0, 40) && Date.now() - t0 > 2000) { console.log(`warm-browser: ${text}`); said = text; }
      await new Promise(r => setTimeout(r, 500));
    }
  }
  if (cmd === 'status' || !cmd) {
    const s = up();
    if (!s) { console.log('warm-browser: not up'); return; }
    const r = await request('status');
    console.log(`warm-browser: up, pass ${r.pass}, pid ${s.pid}, idle ${((Date.now() - r.lastUse) / 60e3).toFixed(1)} of ${r.idleMin} min; ${r.commands} commands on warm pages, ${r.loads} page loads, ${r.reloads} reloads (code changed, or after a test run)`);
    return;
  }
  if (cmd === 'stop') {
    const s = readState();
    if (!s || !alive(s.pid)) { try { fs.rmSync(STATE, { force: true }); } catch (e) { /* none */ } console.log('warm-browser: not up'); return; }
    await request('stop').catch(() => { try { process.kill(s.pid); } catch (e) { /* gone */ } });
    for (let i = 0; i < 60 && alive(s.pid); i++) await new Promise(r => setTimeout(r, 250));
    console.log('warm-browser: stopped');
    return;
  }
  if (cmd === 'tests') {
    const r = await request('tests', { filter: args[1] || '' }, l => console.log(l));
    console.log(r.results.summary);
    if (r.results.failed?.length) { console.error(r.results.failed.join('\n')); process.exit(1); }
    return;
  }
  console.error(`warm-browser: unknown command ${cmd}`); process.exit(2);
})().catch(e => { console.error(e.code === 'NOWARM' ? 'warm-browser: not up (node tools/warm-browser.cjs start <pass>)' : e); process.exit(1); });
