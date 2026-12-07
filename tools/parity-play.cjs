'use strict';
// Batman parity's recorded crowd fight (pass 453, docs/combat-freeflow.md "Batman parity", its check): one headless
// browser at 1280x720, Practice's arena with a crowd of six foes fighting for real, the game stepped by hand
// (CONFIG.step). A scripted player plays it the Arkham way: attack toward the foe it picks (the zip), the counter key
// the moment a blue sign shows (mid-combo too), a dodge on a red one in reach, the stun's takedown once the combo is
// ready. It writes what a reader needs to compare the core loop with Arkham's, with no game footage:
//   <dir>/parity-log.txt   every press and what it did, with the game time: the state it cut short, the counter's
//                          delay from the press (steps), how long each sign showed and whether a press inside it
//                          countered, the zip's distance, hits taken, the combo count
//   <dir>/parity-*.jpg     frames: a counter cutting a combo strike short (the press step and a few after), a zip,
//                          a dodge on red, the takedown
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/parity-play.cjs [dir=docs/scorecard/now] [seconds=40]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const dir = path.resolve(process.argv[2] || 'docs/scorecard/now'), secs = +(process.argv[3] || 40);
(async () => {
  fs.mkdirSync(dir, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : undefined, headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    });
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.addStyleTag({ content: '#fpsCounter,#controlsTips,#lesson,#help{display:none!important}' });
    await page.evaluate(async () => {
      Game.startFight('hollow', ['hollow', 'hollow', 'hollow', 'rogue', 'rogue']);
      for (let i = 0; i < 600 && (Game.loading || Game.enemies.length < 6); i++) await new Promise(r => setTimeout(r, 100));
      const STEP = CONFIG.step, p = Game.player, R = window.__pp = { clock: 0, mv: null, log: [], shots: [], signs: new Map(), stats: { counters: 0, countersMid: 0, delays: [], signs: 0, signsCountered: 0, hitsTaken: 0, zips: [], dodges: 0, takedowns: 0, maxCombo: 0 } };
      Game.manualClock = true; Game.loading = 0; Game.worldWaiting = false; input.now = () => R.clock; gamepad.poll = () => {}; gamepad.move = { x: 0, y: 0 };
      Game.moveInput = () => R.mv || { x: 0, z: 0, has: false };
      input.clear();
      p.maxHp = p.hp = 1e6;
      for (const e of Game.enemies) { e.hp = e.def.hp * 3; }   // the crowd lasts the whole recording
      const t = () => R.clock.toFixed(2);
      const log = s => R.log.push(`${t()}  ${s}`);
      events.on('zip', d => { if (d.player === p) { R.stats.zips.push(d.dist); log(`zip ${d.dist.toFixed(1)} m to ${d.enemy.def.name}`); } });
      events.on('parry', d => { if (d.player === p) log(`counter turns ${d.target.def.name}'s blow`); });
      events.on('combo', d => { if (d.player === p) R.stats.maxCombo = Math.max(R.stats.maxCombo, d.n); });
      events.on('comboBreak', d => { if (d.player === p) log(`combo broken at ${d.n} (${d.why})`); });
      events.on('takedown', d => { R.stats.takedowns++; log(`takedown on ${d.enemy.def.name}`); R.shoot = 'takedown'; });
      events.on('strike', d => { if (d.target === p && !d.blocked) { R.stats.hitsTaken++; log(`hit taken from ${d.attacker && d.attacker.def ? d.attacker.def.name : '?'}`); } });
      events.on('dash', d => { if (d.player === p) R.stats.dodges++; });
      R.press = a => { const code = ACTIONS[a].find(c => c.startsWith('Key')) || ACTIONS[a][0]; input.down(code); input.up(code); };
      R.cool = 0;
      R.brain = () => {
        const live = Game.enemies.filter(e => e.alive());
        // signs: how long each showed, and whether a press inside it countered
        for (const e of live) {
          const s = signalSigns.signOf(e), k = R.signs.get(e);
          if (s && !k) R.signs.set(e, { sign: s, from: R.clock, countered: false });
          if (!s && k) { R.signs.delete(e); if (k.sign === 'blue') { R.stats.signs++; if (k.countered) R.stats.signsCountered++; log(`${e.def.name}'s blue sign showed ${(R.clock - k.from).toFixed(2)} s${k.countered ? ', countered' : ', not countered'}`); } }
        }
        const blue = live.find(e => signalSigns.signOf(e) === 'blue' && Math.hypot(e.x - p.x, e.z - p.z) - e.radius <= CONFIG.parry.counterRange);
        const k = blue && R.signs.get(blue);
        // react a human beat after the sign shows (not on its first frame)
        if (blue && k && !k.countered && R.clock - k.from > 0.18) {
          const was = p.state === PS.ATTACK ? `${p.attack.id} (${['wind-up', 'strike', 'follow-through', 'recovery'][p.attackPhase()] || p.attackPhase()})` : p.state;
          R.press('counter'); k.countered = true; R.pending = { at: R.clock, was, steps: 0, foe: blue };
          if (p.state === PS.ATTACK) R.shoot = 'counter-mid';
          return;
        }
        const red = live.find(e => signalSigns.signOf(e) === 'red' && e.state === ES.WINDUP && Math.hypot(e.x - p.x, e.z - p.z) < 3.2 && (e.attack.hits[e.hitIndex].startup - e.stateTime) < 0.25);
        if (red && p.isFree() && R.cool <= 0) { const a = Math.atan2(p.x - red.x, p.z - red.z) + 1.2; R.mv = { x: Math.sin(a), z: Math.cos(a), has: true }; R.press('dodge'); log(`dodge on ${red.def.name}'s red`); R.cool = 0.5; if (!R.shotDodge) { R.shotDodge = 1; R.shoot = 'dodge'; } return; }
        if ((R.cool -= STEP) > 0) return;
        const near = live.slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
        if (!near.length) return;
        const pick = near[Math.floor(R.clock * 1.7) % Math.min(3, near.length)], a = Math.atan2(pick.x - p.x, pick.z - p.z);
        R.mv = { x: Math.sin(a), z: Math.cos(a), has: true };
        // the stun key is the takedown only with the combo ready AND a foe in the zip's reach; otherwise keep striking
        // (a stun with no foe in reach is the plain stun, and waiting on it lets the combo idle out)
        if (p.takedownInReach && p.takedownInReach(Game.enemies)) { R.press('stun'); R.cool = 0.6; return; }
        R.press('attack'); R.cool = 0.32;
      };
      // body overlap: a pair of figures whose bodies sit more than 0.1 m inside each other (player and foes, foe and foe),
      // one line per episode with the states of both; the summary counts the frames by the states involved
      R.overlap = { frames: 0, episodes: 0, by: {}, depth: 0 }; R.inside = new Map();
      const bodyR = b => b.bodyRadius ?? b.radius;
      R.watchOverlap = () => {
        const all = [p, ...Game.enemies];
        for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
          const a = all[i], b = all[j], key = `${i}-${j}`;
          if (a.y !== undefined && b.y !== undefined && Math.abs(a.y - b.y) >= Math.min(a.height || 1, b.height || 1)) { R.inside.delete(key); continue; }
          const dd = Math.hypot(a.x - b.x, a.z - b.z), min = bodyR(a) + bodyR(b), depth = min - dd;
          if (depth <= 0.1) { R.inside.delete(key); continue; }
          const sa = a === p ? `player:${p.state}` : `${a.def.name}:${a.state}${a.alive() ? '' : '(dead)'}`;
          const sb = b === p ? `player:${p.state}` : `${b.def.name}:${b.state}${b.alive() ? '' : '(dead)'}`;
          const kind = [a === p ? 'player' : (a.alive() ? 'foe' : 'corpse'), b === p ? 'player' : (b.alive() ? 'foe' : 'corpse')].sort().join('+');
          R.overlap.frames++; R.overlap.by[kind] = (R.overlap.by[kind] || 0) + 1; R.overlap.depth = Math.max(R.overlap.depth, depth);
          if (!R.inside.has(key)) { R.overlap.episodes++; if (R.overlap.episodes <= 40) log(`overlap ${depth.toFixed(2)} m: ${sa} / ${sb}`); }
          R.inside.set(key, true);
        }
      };
      R.step = () => {
        R.clock += STEP; R.brain(); Game.update(STEP); Game.render(1, STEP); R.watchOverlap();
        if (R.pending) {
          const P = R.pending; P.steps++;
          if (p.state === PS.ATTACK && p.attack.id === PLAYER_DEF.moveset.counter.light && p.attackT <= STEP * 1.5) {
            R.stats.counters++; if (/strike|wind|follow|recovery/.test(P.was)) R.stats.countersMid++; R.stats.delays.push(P.steps);
            log(`counter press during ${P.was}: counter strike out ${P.steps} step(s) after the press, on ${P.foe.def.name}`); R.pending = null;
          } else if (P.steps > 30) { log(`counter press during ${P.was}: no counter strike`); R.pending = null; }
        }
      };
    });
    let n = 0;
    for (let s = 0; s < secs * 60; s++) {
      const shoot = await page.evaluate(() => { const R = window.__pp; R.step(); const s = R.shoot; R.shoot = null; return s; });
      if (shoot && n < 14) {
        const tag = `${String(++n).padStart(2, '0')}-${shoot}`;
        await page.screenshot({ path: path.join(dir, `parity-${tag}-a.jpg`), type: 'jpeg', quality: 80 });
        await page.evaluate(() => { for (let i = 0; i < 6; i++) window.__pp.step(); }); s += 6;
        await page.screenshot({ path: path.join(dir, `parity-${tag}-b.jpg`), type: 'jpeg', quality: 80 });
      }
    }
    const out = await page.evaluate(() => { const R = window.__pp, S = R.stats;
      const zs = S.zips.slice().sort((a, b) => b - a);
      return [`Batman parity crowd fight (tools/parity-play.cjs), ${R.clock.toFixed(1)} s of game time, a crowd of six`,
        `counters: ${S.counters} (${S.countersMid} cut a strike, combo move or recovery short); press to counter strike: ${S.delays.join(', ')} step(s) of 1/60 s`,
        `blue signs: ${S.signs}, countered ${S.signsCountered}; dodges ${S.dodges}; takedowns ${S.takedowns}; hits taken ${S.hitsTaken}; best combo ${S.maxCombo}`,
        `overlaps: ${R.overlap.episodes} episode(s), ${R.overlap.frames} frame(s), deepest ${R.overlap.depth.toFixed(2)} m; by pair: ${Object.entries(R.overlap.by).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`,
        `zips: ${S.zips.length}, longest ${zs.slice(0, 3).map(d => d.toFixed(1)).join(', ')} m (zip reach ${CONFIG.player.zip.range} m)`, '', ...R.log].join('\n'); });
    fs.writeFileSync(path.join(dir, 'parity-log.txt'), out + '\n');
    console.log(out.split('\n').slice(0, 5).join('\n'));
    if (errors.length) console.log('page errors:', errors.slice(0, 5));
  } finally { await browser.close(); app.server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
