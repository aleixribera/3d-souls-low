'use strict';
// Gull Rock, level 0 (PLAN S4c, js/levels/gull-rock.js), in the real page, headless Edge on Normal:
//   map      the island sketched whole: a top-down frame with the way across, each fight numbered, every foe where it
//            stands. docs/scorecard/now/gull-rock-map.jpg
//   desktop  (1280x720, keyboard, lessons on and none learned): Begin by Enter on a new Story, the opening, then each fight
//            fought by the test bot driving the player's hands (a fight not won in its time is settled by script and said
//            so), Hob, walking (W) along the jetty onto the boat's helm, the chart (Enter), the sail out, Corvel. Recorded:
//            gull-rock-run.mp4 (4x) and gull-rock-clip.mp4 (15 s of the village fight); a frame per fight; fps per fight.
//   phone    (844x390, touch): Begin tapped, the opening watched, the skip on screen tapped: Corvel loads.
//   rush     a brand-new player (nothing stored) presses Enter on Boss Rush: the lobby, never a tutorial.
// Exit 1 on a failed step or a page error.
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/gull-rock-play.cjs [map] [desktop] [phone] [rush]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const parts = process.argv.slice(2), want = p => !parts.length || parts.includes(p);
const E = Math.PI / 2;
// Each fight: its zone, where the player walks in (x, z, floor y, facing), the most seconds the bot gets.
const FIGHTS = [['gr-beach', 27, 0, 0, E, 60], ['gr-village', 59, 0, 0, E, 75], ['gr-headland', 99, 0, 4, E, 75], ['gr-spar', 132, 0, 0, E, 120]];
const WAY = [['Your hut', 6, 4, 0], ['The beach', 36, 0, 0], ['The village green', 70, 0, 0], ['Cliff path', 90, 0, 2], ['The lookout', 108, 0, 4],
  ['The slip', 138, 0, 0], ['Your boat', 157, 4.8, 0]];

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const failed = [];
  const step = (cond, what) => { if (!cond) failed.push(what); console.log(`  ${cond ? 'ok' : 'FAIL'}: ${what}`); };
  async function open(view, phone, video, fresh = false) {
    const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone,
      ...(video ? { recordVideo: { dir: video, size: view } } : {}) });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|favicon|WebSocket/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
    await page.addInitScript(fresh => {
      if (sessionStorage.getItem('gr-init')) return;   // once per context: a reload keeps what the page stored
      sessionStorage.setItem('gr-init', '1');
      localStorage.clear();
      if (fresh) return;
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
    }, fresh);
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
    const cdp = phone ? await ctx.newCDPSession(page) : null;
    const tap = async sel => {
      const loc = page.locator(sel).first(); await loc.waitFor({ state: 'visible', timeout: 30000 });
      const r = await loc.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 9 }] }); await page.waitForTimeout(60);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(150);
    };
    const shot = async name => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(out, `gull-rock-${name}.jpg`), type: 'jpeg', quality: 80 }); };
    return { page, ctx, errors, tap, shot };
  }
  const put = (page, x, z, y, yaw) => page.evaluate(([x, z, y, yaw]) => {
    const p = Game.player; p.x = p.px = x; p.z = p.pz = z; p.y = p.py = world.floorY(x, z, y); p.yaw = p.pyaw = yaw;
    p.vx = p.vz = p.vy = 0; p.grounded = true; p.peak = p.y; Game.cam.yaw = yaw; Game.updateCamera(0, true);
  }, [x, z, y, yaw]);
  const settle = (page, id) => page.evaluate(id => { const z = Game.zones.find(q => q.id === id); for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } }, id);
  const begin = async (page, tap) => {
    await page.evaluate(() => storyRun.open(Game, 'tests'));
    if (tap) await tap('#menu button:has-text("Begin")'); else await page.keyboard.press('Enter');
    await page.waitForFunction(() => storyRun.active() && Game.level.id === 'gull-rock' && Game.loading <= 0 && storyCutscene.active, null, { timeout: 90000 });
  };

  async function map() {
    console.log('Gull Rock, the map');
    const { page, ctx, errors } = await open({ width: 1600, height: 1000 }, false);
    await page.evaluate(() => { storyRun.draft('gull-rock'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'gull-rock' && Game.loading <= 0, null, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut{display:none!important}' });
    await page.evaluate(() => { storyCutscene.stop(); scene.fog.density = 0; storyCutscene.play({ id: 'sketch', shots: [{ time: 999, from: [80, 150, 0.6], to: [80, 150, 0.6], look: [80, 0, 0] }] }); });
    await page.waitForTimeout(1200);
    await page.evaluate(([WAY]) => {
      const v = new THREE.Vector3(), W = innerWidth, H = innerHeight;
      const P = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('style', 'position:fixed;inset:0;width:100%;height:100%;z-index:50;pointer-events:none;font:600 15px Georgia,serif');
      const el = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text) e.textContent = text; svg.appendChild(e); return e; };
      const label = (x, y, text, size, fill) => {
        el('text', { x, y, 'font-size': size, fill: '#14110d', stroke: '#14110d', 'stroke-width': 5, 'stroke-linejoin': 'round', 'text-anchor': 'middle' }, text);
        el('text', { x, y, 'font-size': size, fill, 'text-anchor': 'middle' }, text);
      };
      Game.level.gated.forEach((z, i) => {
        const [x0, x1, z0, z1] = z.trigger, y = world.floorY(z.checkpoint.x, z.checkpoint.z) || 0;
        el('polygon', { points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, zz]) => P(x, y, zz).join(',')).join(' '), fill: 'rgba(214,62,40,0.2)', stroke: '#d63e28', 'stroke-width': 3, 'stroke-dasharray': '10 6' });
        const [cx, cy] = P(x0 + 2.5, y, z1 - 2.5);
        el('circle', { cx, cy, r: 17, fill: '#d63e28', stroke: '#14110d', 'stroke-width': 3 });
        el('text', { x: cx, y: cy + 6, 'font-size': 18, fill: '#fff7e6', 'text-anchor': 'middle' }, String(i + 1));
      });
      const way = WAY.map(([, x, z, y]) => P(x, y, z));
      el('polyline', { points: way.map(p => p.join(',')).join(' '), fill: 'none', stroke: '#14110d', 'stroke-width': 9, 'stroke-linejoin': 'round' });
      el('polyline', { points: way.map(p => p.join(',')).join(' '), fill: 'none', stroke: '#ffd45a', 'stroke-width': 4, 'stroke-dasharray': '2 9', 'stroke-linecap': 'round' });
      WAY.forEach(([name], i) => { const [x, y] = way[i]; label(x, y + (i % 2 ? 34 : -22), name, 17, '#ffe9b8'); });
      const KIND = { torchboy: ['T', '#ff9a3c'], roofRat: ['R', '#b8f070'], hob: ['H', '#ff5a8a'] };
      for (const e of Game.enemies) {
        const [ch, col] = KIND[e.def.id] || ['?', '#fff'], [x, y] = P(e.x, e.y, e.z), r = ch === 'H' ? 12 : 8;
        el('circle', { cx: x, cy: y, r, fill: col, stroke: '#14110d', 'stroke-width': 2.5 });
        el('text', { x, y: y + 4, 'font-size': 11, fill: '#14110d', 'text-anchor': 'middle' }, ch);
      }
      const lg = el('g', {});
      lg.innerHTML = `<rect x="24" y="${H - 160}" width="560" height="136" fill="rgba(20,17,13,0.84)"/>
        <text x="40" y="${H - 132}" font-size="20" fill="#ffe9b8">Gull Rock, level 0, sketched whole (Corvel burns off to the east)</text>
        <text x="40" y="${H - 106}" font-size="14" fill="#fff7e6">T Torchboy, R Roof Rat (optional, on the lookout rock), H old Hob</text>
        <text x="40" y="${H - 80}" font-size="14" fill="#fff7e6">1 beach: lock on, block, heal. 2 green: deflect, counter, dash into it, switch.</text>
        <text x="40" y="${H - 58}" font-size="14" fill="#fff7e6">3 lookout: heavy, jump attack. 4 slip: break a guard, blue blows, execute.</text>
        <text x="40" y="${H - 36}" font-size="14" fill="#fff7e6">The hut: walk, attack, dash. The boat: the helm, the chart, sail to Corvel.</text>`;
      document.body.appendChild(svg);
    }, [WAY]);
    await page.screenshot({ path: path.join(out, 'gull-rock-map.jpg'), type: 'jpeg', quality: 86 });
    step(!errors.length, `map drawn, console clean${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }

  async function desktop() {
    console.log('Gull Rock, desktop (keyboard, the bot, lessons on)');
    const vdir = path.join(out, '.video-gull-rock');
    const { page, ctx, errors, shot } = await open({ width: 1280, height: 720 }, false, vdir);
    const t0 = Date.now(), marks = {};
    await begin(page, false);
    step(true, 'Enter on Begin of a new Story starts Gull Rock, the opening playing');
    await page.waitForTimeout(1600); await shot('opening');
    await page.waitForFunction(() => storyCutscene.active && storyCutscene.index === 1 || !storyCutscene.active, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1500); await shot('opening-2');
    await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 20000 });
    step(true, 'the opening plays to its end, control back at the hut');
    // The cove by keys: walk, swing, dash; the lesson cards in turn.
    await page.keyboard.down('KeyW'); await page.waitForTimeout(1600); await page.keyboard.up('KeyW');
    await page.waitForTimeout(600); await shot('cove');
    const card1 = await page.evaluate(() => document.getElementById('lessonTitle').textContent);
    await page.mouse.click(640, 360); await page.waitForTimeout(400); await page.mouse.click(640, 360); await page.waitForTimeout(800);
    const card2 = await page.evaluate(() => document.getElementById('lessonTitle').textContent);
    step(/ATTACK|DASH|MOVE/.test(card1 + card2), `the cove's cards: ${card1} then ${card2}`);
    await page.evaluate(() => {
      const brain = bot.create(BOT_PROFILES[0]);
      window.__gr = { deaths: 0, frames: [], brain, move: Game.moveInput, cards: [] };
      events.on('playerDeath', () => window.__gr.deaths++);
      events.on('lessonLearned', d => window.__gr.cards.push(d.lesson));
      const hook = () => { Game.player.ctl = brain.hands; };
      events.on('respawn', () => { if (window.__grZone) hook(); window.__gr.respawned = true; }); hook();
      Game.moveInput = () => { const p = Game.player; if (p.ctl !== brain.hands) p.ctl = brain.hands; return brain.think(CONFIG.step, p, Game.enemies.filter(e => e.alive() && !e.figure && e.zone === window.__grZone), [], projectiles.live(), null).mv; };
      let last = performance.now();
      (function tick(now) { const c = window.__gr; if (c.measure) c.frames.push(now - last); last = now; requestAnimationFrame(tick); })(last);
    });
    const report = [];
    for (const [id, x, z, y, yaw, limit] of FIGHTS) {
      await page.evaluate(id => { window.__grZone = id; window.__gr.frames = []; window.__gr.measure = true; }, id);
      if (id === 'gr-village') marks.village = (Date.now() - t0) / 1000;
      await put(page, x, z, y, yaw);
      const t = Date.now(); let won = false, shotTaken = false;
      while ((Date.now() - t) / 1000 < limit) {
        await page.waitForTimeout(500);
        const s = await page.evaluate(id => { const zn = Game.zones.find(q => q.id === id); return { open: zn.gate.open, fighting: zn.actors.some(a => a.alive() && !a.in('unaware')), cut: storyCutscene.active }; }, id);
        if (s.open) { won = true; break; }
        if (!shotTaken && s.fighting && !s.cut && (Date.now() - t) > 3500) { await shot(id.slice(3)); shotTaken = true; }
        const back = await page.evaluate(() => Game.player.alive() && !storyCutscene.active && window.__gr.respawned);
        if (back) { await page.evaluate(() => { window.__gr.respawned = false; }); await put(page, x, z, y, yaw); }
      }
      if (!won) { await settle(page, id); await page.waitForFunction(id => Game.zones.find(q => q.id === id).gate.open, id, { timeout: 10000 }); }
      const ft = await page.evaluate(() => { const f = window.__gr.frames.slice(5).sort((a, b) => a - b); window.__gr.measure = false; return f.length ? { fps: 1000 / f[Math.floor(f.length / 2)], low: 1000 / f[Math.floor(f.length * 0.95)] } : null; });
      const line = `${id}: ${won ? 'won by the bot' : 'SETTLED by script'} in ${((Date.now() - t) / 1000).toFixed(0)} s` + (ft ? `, ${ft.fps.toFixed(0)} fps median, ${ft.low.toFixed(0)} at the 95th percentile` : '');
      report.push(line); console.log('  ' + line);
    }
    await page.evaluate(() => { window.__grZone = null; Game.moveInput = window.__gr.move; Game.player.ctl = input; });   // the keys again
    await page.waitForTimeout(2500);
    step(await page.evaluate(() => !storyResult.open && storyRun.run.resultSeen), 'Hob down: no result screen, the way to the boat is open');
    await put(page, 150, 0, 0, E); await page.waitForTimeout(400); await shot('jetty');
    // Along the jetty and up the gangway onto the boat, by keys: to the gangway, turn north, onto the deck, west to the helm.
    await put(page, 156.5, 0, 0, 0);
    await page.keyboard.down('KeyW'); await page.waitForTimeout(1400); await page.keyboard.up('KeyW');
    await put(page, 154, 4.8, 0, -E);
    await page.keyboard.down('KeyW'); await page.waitForTimeout(1200); await page.keyboard.up('KeyW');
    await page.waitForFunction(() => storyChart.open, null, { timeout: 5000 }).catch(() => {});
    step(await page.evaluate(() => storyChart.open && storyChart.text.includes('Corvel')), 'walking (W) onto the helm opens the chart: Corvel');
    await page.waitForTimeout(300); await shot('chart');
    await page.keyboard.press('Enter');
    step(await page.evaluate(() => storyCutscene.id === 'gr-sail'), 'Enter sets sail');
    await page.waitForTimeout(2400); await shot('sail');
    await page.waitForFunction(() => Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 40000 }).catch(() => {});
    step(await page.evaluate(() => Game.level.id === 'corvel' && storyRun.active()), 'she sails out, and Corvel loads');
    const g = await page.evaluate(() => ({ deaths: window.__gr.deaths, cards: window.__gr.cards }));
    console.log(`  deaths: ${g.deaths}; cards learned: ${g.cards.join(', ')}; ${((Date.now() - t0) / 1000).toFixed(0)} s in all`);
    step(!errors.length, `console clean${errors.length ? ': ' + errors.join(' | ') : ''}`);
    const video = page.video(); await ctx.close();
    const raw = await video.path(), run = path.join(out, 'gull-rock-run.mp4'), clip = path.join(out, 'gull-rock-clip.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-vf', 'setpts=PTS/4,scale=960:-2', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'slow', '-movflags', '+faststart', run]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String((marks.village + 2).toFixed(1)), '-i', raw, '-t', '15', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', clip]);
    fs.rmSync(vdir, { recursive: true, force: true });
    fs.writeFileSync(path.join(out, 'gull-rock-play.txt'), report.join('\n') + `\ndeaths ${g.deaths}\ncards ${g.cards.join(' ')}\n`);
  }

  async function phone() {
    console.log('Gull Rock, phone (touch)');
    const { page, ctx, errors, tap, shot } = await open({ width: 844, height: 390 }, true);
    await begin(page, tap);
    step(true, 'Begin tapped: Gull Rock, the opening playing');
    await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 20000 });
    await page.waitForTimeout(800); await shot('phone-cove');
    step(await page.evaluate(() => !document.getElementById('storySkip').hidden), 'the skip shows on screen');
    await tap('#storySkip');
    step(await page.evaluate(() => document.getElementById('storySkipText').textContent === 'Tap again to skip' && Game.level.id === 'gull-rock'), 'one tap asks again (a stray thumb skips nothing)');
    await tap('#storySkip');
    await page.waitForFunction(() => Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 40000 }).catch(() => {});
    step(await page.evaluate(() => Game.level.id === 'corvel' && storyRun.active()), 'a second tap: Corvel loads');
    step(!errors.length, `console clean${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }

  async function rush() {
    console.log('Boss Rush, a brand-new player');
    const { page, ctx, errors, shot } = await open({ width: 1280, height: 720 }, false, null, true);
    await page.evaluate(() => Game.showMenu('main'));
    await page.waitForTimeout(500);
    const on = await page.evaluate(() => (Game.menuItems[Game.selected] || {}).name);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(5000);
    const s = await page.evaluate(() => ({ spar: sparring.active(), level: Game.level && Game.level.id, screen: Game.screen, lobby: !document.getElementById('publicLobby')?.hidden }));
    step(on === 'Boss Rush' && !s.spar && s.level !== 'sparring', `Enter on ${on}: no tutorial (sparring ${s.spar}, level ${s.level}, screen ${s.screen})`);
    await shot('rush-fresh');
    step(!errors.length, `console clean${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }

  try {
    if (want('map')) await map();
    if (want('desktop')) await desktop();
    if (want('phone')) await phone();
    if (want('rush')) await rush();
  } catch (e) { failed.push(e.message.split('\n')[0]); console.log('  FAIL: ' + e.message.split('\n')[0]); }
  finally { await browser.close(); app.server.close(); app.close?.(); }
  console.log(failed.length ? `${failed.length} failed` : 'all ok');
  process.exit(failed.length ? 1 : 0);
})();
