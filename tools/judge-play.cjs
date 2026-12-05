'use strict';
// A fresh judge plays the game (pass 430; docs/combat-freeflow.md "The tutorial, redone": "a fresh reader who never played
// plays it on the keyboard alone, finishes every task with no help, and then uses the zip, a counter, a dodge on red and
// a takedown unprompted in Corvel's first crowd fight"). The judge, a subagent that never saw the game, gets only what a
// player sees: one frame after each of its moves, and picks the keys. The game waits while it thinks: it runs on the test
// clock (tests/suite.js `sim`), stepped only while the judge's keys are held, each step drawn as a player's frame is.
//   node tools/judge-play.cjs serve [--port=8430] [--out=<dir>] [--level=<id>]
//       The real page, headless, a new save on Normal (as tools/fresh-play.cjs), keyboard only. Starts in Gull Rock's yard
//       after its opening (or at --level's start as a draft). Logs every move and what it did in the game (the course's
//       steps, zips, counters, dodges on red, stuns, takedowns, hits taken, deaths) to <out>/log.txt: the evidence the
//       judge never sees. Frames: <out>/NNN.jpg, each move's last.
//   node tools/judge-play.cjs act "<moves>" [--port=8430] [--to=<dir>]
//       The judge's hands. Moves run in order, separated by spaces:
//         j            tap a key (w a s d j l e f i shift space enter)
//         w:1.2        hold it 1.2 s of game time
//         w+d:0.5      hold several together (w+j:0.3 pushes up and taps attack as the push starts)
//         wait:0.4     nothing held
//       Prints the frame's path (copied to --to, default .scratch/judge-play) and the game time; nothing else.
//   node tools/judge-play.cjs stop [--port=8430]
// On the laptop: `remote-test node tools/judge-play.cjs serve` in the background, then `ssh -N -L 8430:127.0.0.1:8430
// uni-laptop` so `act` reaches it from this PC.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const argv = process.argv.slice(2), cmd = argv[0];
const flag = (n, d) => { const f = argv.find(a => a.startsWith(`--${n}=`)); return f ? f.slice(n.length + 3) : d; };
const PORT = +flag('port', 8430);
const KEYS = { w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD', j: 'KeyJ', l: 'KeyL', e: 'KeyE', f: 'KeyF', i: 'KeyI', shift: 'ShiftLeft', space: 'Space', enter: 'Enter' };
const MAX_ACT = 6;   // game seconds one call may run: the judge looks often

function parse(moves) {
  const out = [];
  for (const tok of String(moves).trim().toLowerCase().split(/\s+/).filter(Boolean)) {
    const [k, s] = tok.split(':'), secs = s === undefined ? 0 : +s;
    if (!(secs >= 0) || secs > MAX_ACT) throw new Error(`bad time in "${tok}" (0 to ${MAX_ACT} s)`);
    if (k === 'wait') { out.push({ keys: [], secs }); continue; }
    const keys = k.split('+');
    for (const x of keys) if (!KEYS[x]) throw new Error(`unknown key "${x}" in "${tok}" (keys: ${Object.keys(KEYS).join(' ')})`);
    out.push({ keys, secs });
  }
  if (out.reduce((a, m) => a + m.secs, 0) > MAX_ACT) throw new Error(`more than ${MAX_ACT} s in one call: look sooner`);
  return out;
}

// ---- in the page ---------------------------------------------------------------------------------------------------
function install() {
  const J = window.__judge = { log: [], t: 0 };
  const P = () => Game.player, at = () => (typeof course !== 'undefined' && course.state ? course.state.step || (course.state.over ? 'over' : '') : '');
  const note = s => J.log.push(`t ${J.t.toFixed(1)} [${Game.level ? Game.level.id : '?'}${at() ? ' ' + at() : ''}] ${s}`);
  const colour = e => e && e.attack ? (canParryHit(e.attack, e.hitIndex) ? 'blue' : 'red') : '?';
  const who = e => e ? (e.training ? 'dummy' : e.def.id) : '?';
  events.on('courseStep', d => note(`COURSE step done: ${d.step}`));
  events.on('courseDone', () => note('COURSE over'));
  events.on('zip', d => { if (d.player === P()) note(`ZIP to ${who(d.enemy)} (${(d.dist || 0).toFixed(1)} m)`); });
  events.on('parry', d => { if (d.player === P()) note(`COUNTER on ${who(d.target)}`); });
  events.on('deflectPress', d => { if (d.player === P()) note('counter key pressed'); });
  events.on('dodge', d => { if (d.player === P()) note(`DODGE through ${who(d.attacker)}'s ${colour(d.attacker)} blow`); });
  events.on('takedown', d => { if (d.player === P()) note(`TAKEDOWN on ${who(d.enemy)}`); });
  events.on('combo', d => { if (d.player === P() && (d.ready || d.n % 5 === 0)) note(`combo ${d.n}${d.ready ? ' READY' : ''}`); });
  events.on('comboBreak', d => { if (d.player === P()) note('combo broken'); });
  events.on('strike', d => {
    if (d.target === P() && d.attacker) note(`HIT TAKEN from ${who(d.attacker)} (${colour(d.attacker)})`);
    else if (d.attacker === P() && d.strike && d.strike.stun) note(`STUN lands on ${who(d.target)}`);
  });
  events.on('rallied', d => { if (d.player === P() || d.attacker === P()) note('rallied health back'); });
  events.on('playerDeath', () => note('DEATH'));
  events.on('enemyDeath', d => { const e = d.enemy || d.target || d; if (e && e.def) note(`foe down: ${who(e)}`); });
  events.on('storyCheckpoint', d => note(`checkpoint ${d.zone}`));
  // red blows the player saw coming and what came of them (dodged, jumped, hit): watched per foe from its wind-up
  const watched = new Map();
  J.watch = () => {
    const p = P(); if (!p) return;
    for (const e of Game.enemies) {
      const w = watched.get(e);
      if (!w && e.alive() && e.state === ES.WINDUP && e.attack && Math.hypot(e.x - p.x, e.z - p.z) < 8) watched.set(e, { red: colour(e) === 'red', rolled: false, jumped: false, hit: false });
      else if (w && (e.state === ES.WINDUP || e.state === ES.ACTIVE)) { if (p.state === PS.ROLL) w.rolled = true; if (!p.grounded) w.jumped = true; }
      else if (w) { watched.delete(e); if (w.red && (w.rolled || w.jumped)) note(`red blow from ${who(e)} cleared by ${w.rolled ? 'a dodge' : 'a jump'}`); }
    }
  };
  events.on('strike', d => { if (d.target === P() && d.attacker && watched.get(d.attacker)) watched.get(d.attacker).hit = true; });
  J.step = keysHeld => {   // one fixed step, drawn as a player's frame
    __arena.tests.sim.step(1); J.watch(); Game.render(1, CONFIG.step); J.t += CONFIG.step;
  };
  J.text = () => [...document.querySelectorAll('#lesson.show #lessonTitle, #lesson.show #lessonHint')].map(n => n.textContent).filter(Boolean).join(' / ');
}

async function serve() {
  const { chromium } = require('../tests/browser.cjs');
  const { createServer } = require('../server/index.cjs');
  const out = path.resolve(flag('out', path.join(__dirname, '..', '.scratch', 'judge-play')));
  const level = flag('level', null);
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(out)) if (/^\d+\.jpg$|^log\.txt$/.test(f)) fs.rmSync(path.join(out, f));
  const logFile = path.join(out, 'log.txt');
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  // 1280x720 laid out, drawn at 0.75 so each frame costs the judge less to look at (text stays readable)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 0.75 });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('fresh')) return; sessionStorage.setItem('fresh', '1');
    localStorage.clear();
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: true }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
  });
  await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
  await page.waitForFunction(() => window.__arenaReady && window.__arena.tests && window.__arena.tests.course, null, { timeout: 120000 });
  await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
  if (level) await page.evaluate(id => storyRun.draft(id), level);
  else await page.evaluate(() => storyRun.newGame());
  await page.waitForFunction(() => Game.level && Game.loading <= 0, null, { timeout: 90000 });
  await page.evaluate(`(${install})()`);
  // the test clock, with the player's own keys moving him (sim.begin scripts the stick; the real one comes back)
  await page.evaluate(() => { const keys = Game.moveInput; __arena.tests.sim.begin(); Game.moveInput = keys; Game.loading = 0; $('loading').classList.remove('show'); $('fade').classList.remove('show'); });
  const opening = await page.evaluate(() => { const { sim } = __arena.tests; sim.until(() => !storyCutscene.active, 30); sim.step(20); Game.render(1, CONFIG.step); return Game.level.id; });
  let n = 0, levelId = opening;
  const log = s => fs.appendFileSync(logFile, s + '\n');
  log(`judge-play: ${opening}, ${new Date().toISOString()}`);
  const flush = async () => { const L = await page.evaluate(() => { const l = __judge.log; __judge.log = []; return l; }); for (const s of L) log('  ' + s); };
  async function settle() {   // a scene plays itself out, a new island loads (on the real clock), then the judge looks again
    for (let k = 0; k < 3; k++) {
      const id = await page.evaluate(() => Game.level && Game.level.id);
      if (id !== levelId || await page.evaluate(() => Game.loading > 0 || Game.worldWaiting)) {
        for (let i = 0; i < 600 && await page.evaluate(() => Game.loading > 0 || Game.worldWaiting); i++) await page.waitForTimeout(100);
        await page.evaluate(() => { Game.worldWaiting = false; Game.loading = 0; $('loading').classList.remove('show'); $('fade').classList.remove('show'); });
        levelId = await page.evaluate(() => Game.level.id); log(`  -- now on ${levelId}`);
      }
      const scene = await page.evaluate(() => { if (!storyCutscene.active) return null; const id = storyCutscene.id; for (let i = 0; i < 60 * 40 && storyCutscene.active; i++) __judge.step(); return id; });
      if (scene) log(`  -- scene ${scene} played`);
      else break;
    }
  }
  async function act(moves) {
    const M = parse(moves), before = await page.evaluate(() => $('lesson').dataset.lesson || '');
    log(`act ${++n}: ${moves}`);
    for (const m of M) {
      const codes = m.keys.map(k => KEYS[k]);
      try {
        for (const c of codes) await page.keyboard.down(c);
        await page.evaluate(() => __judge.step());   // a tap is down for one step: the game sees it
        if (m.secs > 0) await page.evaluate(s => { for (let i = 1, k = Math.round(s / CONFIG.step); i < k; i++) __judge.step(); }, m.secs);
      } finally { for (const c of codes) await page.keyboard.up(c); }   // never a key left down by a failed step
    }
    await page.evaluate(() => __judge.step());
    await settle();
    await flush();
    const after = await page.evaluate(() => ({ card: $('lesson').dataset.lesson || '', text: __judge.text(), t: __judge.t, hp: Game.player ? Math.round(100 * Game.player.hp / Game.player.maxHp) : 0 }));
    await page.waitForTimeout(after.card !== before ? 750 : 150);   // a new card's entrance runs on the real clock
    const file = path.join(out, `${String(n).padStart(3, '0')}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 78 });
    log(`  -> ${path.basename(file)} t ${after.t.toFixed(1)} s, hp ${after.hp}%, card ${after.card || '-'} "${after.text}"`);
    if (errors.length) { log('  page errors: ' + errors.join(' | ')); errors.length = 0; }
    return { file, t: after.t };
  }
  const first = await act('wait:0.2');
  let queue = Promise.resolve();   // one request at a time: two at once would mix their keys and frames
  const srv = http.createServer((req, res) => {
    let body = ''; req.on('data', c => body += c);
    req.on('end', () => queue = queue.then(async () => {
      try {
        if (req.url === '/stop') { res.end('stopped'); log('stop'); await browser.close(); app.server.close(); srv.close(); setTimeout(() => process.exit(0), 200); return; }
        const r = req.url === '/look' ? { file: path.join(out, `${String(n).padStart(3, '0')}.jpg`), t: 0 } : await act(body);
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ name: path.basename(r.file), t: r.t, jpg: fs.readFileSync(r.file).toString('base64') }));
      } catch (e) { res.statusCode = 400; res.end(String(e.message || e)); }
    }));
  });
  srv.listen(PORT, '127.0.0.1', () => console.log(`judge-play: ready on ${PORT}, ${opening}, first frame ${first.file}; log ${logFile}`));
}

function client(route, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: PORT, path: route, method: 'POST' }, res => {
      let d = ''; res.on('data', c => d += c); res.on('end', () => res.statusCode === 200 ? resolve(d) : reject(new Error(d)));
    });
    req.on('error', reject); req.end(body || '');
  });
}

(async () => {
  if (cmd === 'serve') return serve();
  if (cmd === 'stop') { console.log(await client('/stop')); return; }
  if (cmd === 'act' || cmd === 'look') {
    if (cmd === 'act') parse(argv[1] || '');   // a bad move is told here, before the game moves
    const r = JSON.parse(await client(cmd === 'look' ? '/look' : '/act', argv[1]));
    const to = path.resolve(flag('to', path.join(__dirname, '..', '.scratch', 'judge-play')));
    fs.mkdirSync(to, { recursive: true });
    const file = path.join(to, r.name); fs.writeFileSync(file, Buffer.from(r.jpg, 'base64'));
    console.log(`${file}${r.t ? `  (game time ${r.t.toFixed(1)} s)` : ''}`);
    return;
  }
  console.log('usage: node tools/judge-play.cjs serve|act "<moves>"|look|stop');
  process.exit(2);
})().catch(e => { console.error(String(e.message || e)); process.exit(1); });
