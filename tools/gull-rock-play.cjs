'use strict';
// Gull Rock, level 0 (PLAN S4c, js/levels/gull-rock.js), in the real page, headless Edge on Normal:
//   map      the island sketched whole: a top-down frame with the way across, each fight numbered, every foe where it
//            stands. docs/scorecard/now/gull-rock-map.jpg
//   desktop  (1280x720, keyboard, lessons on and none learned): Begin by Enter on a new Story, the opening, then each fight
//            fought by the test bot driving the player's hands (a fight not won in its time is settled by script and said
//            so), Hob, walking (W) along the jetty onto the boat's helm, the chart (Enter), the sail out, Corvel. Recorded:
//            gull-rock-run.mp4 (4x) and gull-rock-clip.mp4 (15 s of the village fight); a frame per fight; fps per fight.
//   phone    (844x390, touch): Begin tapped, the opening watched, the skip on screen tapped: Corvel loads.
//   deck     (1280x720) the walk up the gangway and along the deck to the helm, a frame each half second: the camera
//            never inside the mast (pass 238). gull-rock-deck-<n>.jpg
//   places   each place as a player first sees it, from where the way comes in (desktop and phone): gull-rock-place-*.jpg
//   rush     a brand-new player (nothing stored) presses Enter on Boss Rush: the lobby, never a tutorial.
// Exit 1 on a failed step or a page error.
// The desktop bot answers the card on screen as a player who reads it would (Tab for SWITCH TARGET; the rest it does in
// its fighting), and every card that shows is listed (pass 238).
// Usage: node tools/browser-lock.cjs run <pass> -- node tools/gull-rock-play.cjs [map] [desktop] [deck] [phone] [rush]
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const parts = process.argv.slice(2), want = p => !parts.length || parts.some(q => q === p || q.startsWith(p + ':'));
// `places:climb,steps` takes only those places' frames (desktop and phone), for a quick look while working.
const onlyPlaces = (parts.find(q => q.startsWith('places:')) || '').slice(7).split(',').filter(Boolean);
const E = Math.PI / 2;
// Each fight: its zone, where the player walks in (x, z, floor y, facing), the most seconds the bot gets.
// Each fight: its zone, where the player walks in (x, z, floor y, facing), the most seconds the bot gets. Since pass 247
// the island winds (js/levels/gull-rock.js): each is where the way comes into that fight's ground.
const FIGHTS = [['gr-beach', 26, -11.5, 0, 2.32, 60], ['gr-village', 46, 7, 0, 0.5, 75], ['gr-headland', 78.4, 35.6, 4, 1.8, 75], ['gr-spar', 100.8, 15.1, 0, 2.52, 120]];
// The way across, in the order a player walks it: [name, x, z, y] (the boat is added from the level: her helm).
const WAY = [['Your hut', 4, 1, 0], ['Shore path', 19.8, -4.7, 0], ['The beach', 31, -14, 0], ['Dune track', 42, -3.2, 0], ['The village green', 50, 16, 0],
  ['', 63.5, 21.4, 0], ['Cliff path', 73.5, 23.4, 1], ['', 78, 25.8, 2], ['', 78.1, 30.6, 3], ['The lookout', 89, 33, 4], ['Steps', 97.3, 19.4, 2], ['The slip', 106, 8, 0], ['', 118.2, 6.5, 0]];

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
      localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));   // no sparring offer over the island (pass 254)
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
  // A point of the jetty's own square layout (js/levels/gull-rock.js JF: the jetty along +x from x 148, your boat on
  // its north side), on the island: the jetty room's centre is that layout's (156, 0), turned by the room's turn.
  const putJ = async (page, x, z, yaw) => {
    const [jx, jz, a] = await page.evaluate(([x, z]) => { const J = Game.level.rooms.find(r => r.id === 'jetty'), a = J.turn || 0;
      const cx = (J.rect[0] + J.rect[1]) / 2, cz = (J.rect[2] + J.rect[3]) / 2, dx = x - 156;
      return [cx + dx * Math.cos(a) - z * Math.sin(a), cz + dx * Math.sin(a) + z * Math.cos(a), a]; }, [x, z]);
    return put(page, jx, jz, 0, yaw - a);
  };
  // A fight settled by script: its foes down, and the zone won (a foe far from the player sleeps, js/game.js `cull`, so its
  // fall would never finish and the gate stayed shut: pass 247's place frames showed it standing, its notice frozen).
  const settle = (page, id) => page.evaluate(id => { const z = Game.zones.find(q => q.id === id); for (const a of z.actors) if (a.alive()) { a.hp = 0; a.die(); } z.beaten = true; }, id);
  const begin = async (page, tap) => {
    // From the title, as a player (pass 262: the title's Story is the pirate story): Story, then Begin.
    await page.evaluate(() => Game.showMenu('main'));
    if (tap) await tap('#menu button:has-text("Story")');
    else { for (let i = 0; i < 6 && await page.evaluate(() => Game.menuItems[Game.selected].name) !== 'Story'; i++) await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); }
    await page.waitForFunction(() => Game.screen === 'storyRun', null, { timeout: 15000 });
    if (tap) await tap('#menu button:has-text("Begin")'); else await page.keyboard.press('Enter');
    await page.waitForFunction(() => storyRun.active() && Game.level.id === 'gull-rock' && Game.loading <= 0 && storyCutscene.active, null, { timeout: 90000 });
  };

  async function map() {
    console.log('Gull Rock, the map');
    const { page, ctx, errors } = await open({ width: 1600, height: 1000 }, false);
    await page.evaluate(() => { storyRun.draft('gull-rock'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'gull-rock' && Game.loading <= 0, null, { timeout: 90000 });
    await page.addStyleTag({ content: '#storyCut{display:none!important}' });
    // Straight down, looking a hair south: east to the right (as Corvel's sketch), south at the top.
    await page.evaluate(() => { storyCutscene.stop(); scene.fog.density = 0; storyCutscene.play({ id: 'sketch', shots: [{ time: 999, from: [57, 122, 7.6], to: [57, 122, 7.6], look: [57, 0, 7] }] }); });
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
      // Each fight's ground (a rect or, since pass 247, an uneven outline), numbered in the order you meet them.
      const zones = Game.level.gated;
      zones.forEach((z, i) => {
        const shape = isPoly(z.trigger) ? z.trigger : (([x0, x1, z0, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]])(z.trigger);
        const y = z.enemies[0].spawn.y || 0;
        el('polygon', { points: shape.map(([x, zz]) => P(x, y, zz).join(',')).join(' '), fill: 'rgba(214,62,40,0.2)', stroke: '#d63e28', 'stroke-width': 3, 'stroke-dasharray': '10 6' });
        const far = shape.reduce((b, p) => p[1] > b[1] ? p : b), [cx, cy] = P(far[0], y, far[1] - 2.5);
        el('circle', { cx, cy, r: 17, fill: '#d63e28', stroke: '#14110d', 'stroke-width': 3 });
        el('text', { x: cx, y: cy + 6, 'font-size': 18, fill: '#fff7e6', 'text-anchor': 'middle' }, String(i + 1));
      });
      const helm = Game.level.story.helm.at, way = [...WAY, ['Your boat', helm[0], helm[1], 0]].map(([n, x, z, y]) => [n, ...P(x, y, z)]);
      const pts = way.map(([, x, y]) => x + ',' + y).join(' ');
      el('polyline', { points: pts, fill: 'none', stroke: '#14110d', 'stroke-width': 9, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
      el('polyline', { points: pts, fill: 'none', stroke: '#ffd45a', 'stroke-width': 4, 'stroke-dasharray': '2 9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      way.forEach(([name, x, y]) => { if (name) label(x, y - 16, name, 16, '#ffe9b8'); });
      zones.filter(z => z.checkpoint).forEach(z => { const [x, y] = P(z.checkpoint.x, world.floorY(z.checkpoint.x, z.checkpoint.z, 6) || 0, z.checkpoint.z);
        el('rect', { x: x - 6, y: y - 6, width: 12, height: 12, fill: '#5ad1ff', stroke: '#14110d', 'stroke-width': 2.5, transform: `rotate(45 ${x} ${y})` }); });
      // Every foe where it stands, a tick toward what it is at.
      const KIND = { torchboy: ['T', '#ff9a3c'], roofRat: ['R', '#b8f070'], hob: ['H', '#ff5a8a'] };
      for (const e of Game.enemies) {
        const [ch, col] = KIND[e.def.id] || ['?', '#fff'], [x, y] = P(e.x, e.y, e.z), r = ch === 'H' ? 12 : 8;
        const [fx, fy] = P(e.x + Math.sin(e.yaw) * 3, e.y, e.z + Math.cos(e.yaw) * 3);
        el('line', { x1: x, y1: y, x2: fx, y2: fy, stroke: '#14110d', 'stroke-width': 3.5, 'stroke-linecap': 'round' });
        el('circle', { cx: x, cy: y, r, fill: col, stroke: '#14110d', 'stroke-width': 2.5 });
        el('text', { x, y: y + 4, 'font-size': 11, fill: '#14110d', 'text-anchor': 'middle' }, ch);
      }
      const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      const why = el('g', {}), rows = zones.map((z, i) => `${i + 1}  ${z.why || ''}`);
      why.innerHTML = `<rect x="${W - 680}" y="${H - 66 - rows.length * 22}" width="662" height="${48 + rows.length * 22}" fill="rgba(20,17,13,0.84)"/>
        <text x="${W - 664}" y="${H - 38 - rows.length * 22}" font-size="18" fill="#ffe9b8">Why they stand there</text>` +
        rows.map((t, i) => `<text x="${W - 664}" y="${H - 34 - rows.length * 22 + 26 + i * 22}" font-size="14" fill="#fff7e6">${esc(t)}</text>`).join('');
      const lg = el('g', {});
      lg.innerHTML = `<rect x="24" y="${H - 160}" width="560" height="136" fill="rgba(20,17,13,0.84)"/>
        <text x="40" y="${H - 132}" font-size="20" fill="#ffe9b8">Gull Rock, level 0, sketched whole (south at the top; Corvel burns off to the east)</text>
        <text x="40" y="${H - 106}" font-size="14" fill="#fff7e6">T Torchboy, R Roof Rat (optional), H old Hob; a tick: what each is at</text>
        <text x="40" y="${H - 80}" font-size="14" fill="#fff7e6">1 beach: lock on, block, heal. 2 green: deflect, counter, dash into it, switch.</text>
        <text x="40" y="${H - 58}" font-size="14" fill="#fff7e6">3 lookout: heavy, jump attack. 4 slip: counter, blue blows, the Finishing Blow.</text>
        <text x="40" y="${H - 36}" font-size="14" fill="#fff7e6">Blue diamond: checkpoint once won. The boat: the helm, the chart, sail to Corvel.</text>`;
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
    const t0 = Date.now(), marks = {}, cardShots = new Set();
    // A frame of each card the first time it is on screen (gull-rock-card-<n>-<id>.jpg): the cards a player reads, in order.
    for (const f of fs.readdirSync(out)) if (/^gull-rock-card-/.test(f)) fs.rmSync(path.join(out, f));
    const cardShot = async () => {
      const id = await page.evaluate(() => { const k = lessons.card; return k && !k.done && document.getElementById('lesson').classList.contains('show') ? k.id : null; });
      if (!id || cardShots.has(id)) return;
      cardShots.add(id); await page.waitForTimeout(400);   // the card's entrance played
      await page.screenshot({ path: path.join(out, `gull-rock-card-${String(cardShots.size).padStart(2, '0')}-${id}.jpg`), type: 'jpeg', quality: 80 });
    };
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
    await cardShot();
    const card1 = await page.evaluate(() => document.getElementById('lessonTitle').textContent);
    await page.waitForFunction(() => (lessons.card || {}).id === 'light', null, { timeout: 6000 }).catch(() => {});   // ATTACK, as its card asks
    await page.mouse.click(640, 360); await page.waitForTimeout(400); await page.mouse.click(640, 360); await page.waitForTimeout(800);
    await cardShot();
    await page.waitForFunction(() => (lessons.card || {}).id === 'roll', null, { timeout: 4000 }).catch(() => {});
    await cardShot();
    await page.keyboard.press('ShiftLeft'); await page.waitForTimeout(1500);   // DASH, as its card asks
    const card2 = await page.evaluate(() => document.getElementById('lessonTitle').textContent);
    step(/ATTACK|DASH|MOVE/.test(card1 + card2), `the cove's cards: ${card1} then ${card2}`);
    await page.evaluate(() => {
      const prof = { ...BOT_PROFILES[0] }, brain = bot.create(prof);
      window.__gr = { deaths: 0, frames: [], brain, prof, move: Game.moveInput, cards: [] };
      events.on('playerDeath', () => window.__gr.deaths++);
      events.on('lessonLearned', d => window.__gr.cards.push(d.lesson));
      const hook = () => { Game.player.ctl = brain.hands; };
      events.on('respawn', () => { if (window.__grZone) hook(); window.__gr.respawned = true; }); hook();
      // The bot fights; over it, a player who reads the card on screen does what it asks (pass 238): a full heavy for
      // HEAVY ATTACK, a jump then a heavy for JUMP ATTACK, a drink for HEAL, the blow turned aside or dashed through as its card
      // says, then a strike in the opening for COUNTER and FINISHING BLOW. (Tab for SWITCH TARGET
      // is pressed from outside: it is read from the keys, not the hands.)
      let charge = 0, answered = null;
      const answer = (p, foes) => {
        const k = lessons.card, H = brain.hands, foe = foes.reduce((b, e) => !b || Math.hypot(e.x - p.x, e.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? e : b, null);
        const near = foe ? Math.hypot(foe.x - p.x, foe.z - p.z) : 99;
        if (charge > 0) { charge += CONFIG.step; H.hold('heavy', charge < 1.6); if (charge >= 1.6) charge = 0; return; }   // the wind-up to the hold, then the full hold
        if (!foe || foe.state !== ES.WINDUP) answered = null;   // the next blow is a new one
        if (!k || k.done) return;
        // A newcomer reading a fight's card is not swinging meanwhile: the bot's own blows wait (the answer's go through).
        if (LESSONS[k.id].fight && k.id !== 'counter' && k.id !== 'finisher') for (const a of ['light', 'heavy']) H.pressed.delete(a);
        if (k.id === 'heavy' && near < 3 && p.isFree()) { H.press('heavy'); H.hold('heavy', true); charge = CONFIG.step; }
        else if (k.id === 'jumpAttack') { if (near < 4 && p.isFree()) H.press('jump'); else if ((p.state === PS.JUMP || p.state === PS.FALL) && p.vy < 2) H.press('heavy'); }
        else if (k.id === 'flask' && p.isFree()) H.press('flask');
        else if ((k.id === 'counter' || k.id === 'finisher') && p.riposte > 0 && near < 3 && (p.isFree() || p.cancellable())) H.press('light');   // the opening: strike
        else if (foe && near < 4 && (foe.state === ES.WINDUP || foe.state === ES.ACTIVE) && foe.attack) {   // a blow coming
          const hit = foe.attack.hits && foe.attack.hits[foe.hitIndex], red = canParryHit(foe.attack, foe.hitIndex);
          const left = hit && foe.state === ES.WINDUP ? (hit.startup - foe.stateTime) / (foe.tellRate ? foe.tellRate() : 1) + (foe.holdLeft > 0 ? foe.holdLeft : 0) : 0;
          if (k.id === 'block' && red) H.hold('block', true);
          const blow = foe.attack.id + ':' + foe.hitIndex, ready = p.isFree() || p.state === PS.BLOCK || p.cancellable();
          if (blow !== answered && ready && foe.state === ES.WINDUP) {   // once a blow, as it lands
            const turn = k.id === 'counter' || k.id === 'finisher';   // a counter needs its opening first: deflect red, dash blue
            if ((k.id === 'parry' || turn) && red && left <= 0.06) { H.press('parry'); answered = blow; }
            else if ((k.id === 'dodge' || k.id === 'blue' || turn && !red) && left <= 0.1 && p.canRoll()) { H.press('roll'); answered = blow; }
          }
        }
      };
      Game.moveInput = () => { const p = Game.player; if (p.ctl !== brain.hands) p.ctl = brain.hands;
        const foes = Game.enemies.filter(e => e.alive() && !e.figure && e.zone === window.__grZone);
        const mv = brain.think(CONFIG.step, p, foes, [], projectiles.live(), null).mv; answer(p, foes); return mv; };
      let last = performance.now();
      window.__gr.shown = [];
      (function tick(now) { const c = window.__gr; if (c.measure) c.frames.push(now - last); last = now;
        const k = lessons.card; if (k && c.shown[c.shown.length - 1] !== k.id) c.shown.push(k.id); requestAnimationFrame(tick); })(last);
    });
    const report = [];
    for (const [id, x, z, y, yaw, limit] of FIGHTS) {
      await page.evaluate(id => { window.__grZone = id; window.__gr.frames = []; window.__gr.measure = true; }, id);
      if (id === 'gr-village') marks.village = (Date.now() - t0) / 1000;
      await put(page, x, z, y, yaw);
      const t = Date.now(); let won = false, shotTaken = false;
      while ((Date.now() - t) / 1000 < limit) {
        await page.waitForTimeout(500); await cardShot();
        const s = await page.evaluate(id => { const zn = Game.zones.find(q => q.id === id); return { open: zn.gate.open, fighting: zn.actors.some(a => a.alive() && !a.in('unaware')), cut: storyCutscene.active }; }, id);
        if (s.open) { won = true; break; }
        if (await page.evaluate(() => (lessons.card || {}).id === 'switch' && !lessons.card.done && !!Game.lock)) await page.keyboard.press('Tab');   // as the card says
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
    await putJ(page, 150, 0, E); await page.waitForTimeout(400); await shot('jetty');
    // Along the jetty and up the gangway onto the boat, by keys: to the gangway, turn north, onto the deck, west to the helm.
    await putJ(page, 156.5, 0, 0);
    await page.keyboard.down('KeyW'); await page.waitForTimeout(1400); await page.keyboard.up('KeyW');
    await putJ(page, 154, 4.8, -E);
    await page.keyboard.down('KeyW'); await page.waitForTimeout(1200); await page.keyboard.up('KeyW');
    await page.waitForFunction(() => storyChart.open, null, { timeout: 5000 }).catch(() => {});
    step(await page.evaluate(() => storyChart.open && storyChart.text.includes('Corvel')), 'walking (W) onto the helm opens the chart: Corvel');
    await page.waitForTimeout(300); await shot('chart');
    await page.keyboard.press('Enter');
    step(await page.evaluate(() => storyCutscene.id === 'gr-sail'), 'Enter sets sail');
    await page.waitForTimeout(2400); await shot('sail');
    await page.waitForFunction(() => Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 40000 }).catch(() => {});
    step(await page.evaluate(() => Game.level.id === 'corvel' && storyRun.active()), 'she sails out, and Corvel loads');
    const g = await page.evaluate(() => ({ deaths: window.__gr.deaths, cards: window.__gr.cards, shown: window.__gr.shown }));
    console.log(`  cards shown: ${g.shown.join(', ')}`);
    console.log(`  deaths: ${g.deaths}; cards learned: ${g.cards.join(', ')}; ${((Date.now() - t0) / 1000).toFixed(0)} s in all`);
    step(!errors.length, `console clean${errors.length ? ': ' + errors.join(' | ') : ''}`);
    const video = page.video(); await ctx.close();
    const raw = await video.path(), run = path.join(out, 'gull-rock-run.mp4'), clip = path.join(out, 'gull-rock-clip.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-vf', 'setpts=PTS/4,scale=960:-2', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '30', '-preset', 'slow', '-movflags', '+faststart', run]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String((marks.village + 2).toFixed(1)), '-i', raw, '-t', '15', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', '-movflags', '+faststart', clip]);
    fs.rmSync(vdir, { recursive: true, force: true });
    fs.writeFileSync(path.join(out, 'gull-rock-play.txt'), report.join('\n') + `\ndeaths ${g.deaths}\ncards shown ${g.shown.join(' ')}\ncards learned ${g.cards.join(' ')}\n`);
  }

  // Each place as a player first sees it, from where the way comes in, at the play camera (pass 247): the frames the
  // layout's judges decide on. gull-rock-place-<n>-<name>.jpg (desktop) and -phone.jpg. Foes are at what they are doing.
  // [name, x, z, floor y (the highest floor at or below it), facing, the fight already won behind it (its gate open, as a
  // player walking on finds it)]
  const PLACES = [['cove', 1, -0.5, 0, 1.75], ['shore', 15.5, -2.2, 0, 2.05], ['beach', 24.5, -10.2, 0, 2.2], ['dunes', 42.9, -6.5, 0, -0.1, 'gr-beach'],
    ['village', 45.6, 6.2, 0, 0.55], ['climb', 72, 23, 1.5, 1.12, 'gr-village'], ['landing', 79.6, 24.6, 2.2, -0.1], ['lookout', 78, 35.6, 4, 1.75], ['steps', 94, 23.6, 4, 2.5, 'gr-headland'], ['slip', 104.2, 11.8, 0, 2.4]];
  let CONFIG_TOAST = 3.2;
  async function places() {
    for (const [view, phone, tag] of [[{ width: 1280, height: 720 }, false, ''], [{ width: 844, height: 390 }, true, '-phone']]) {
      console.log(`Gull Rock, each place${tag}`);
      const { page, ctx, errors, shot } = await open(view, phone);
      await page.evaluate(() => { storyRun.draft('gull-rock'); });
      await page.waitForFunction(() => Game.level && Game.level.id === 'gull-rock' && Game.loading <= 0, null, { timeout: 90000 });
      await page.evaluate(() => { storyCutscene.stop(); Game.worldWaiting = false; });   // the world runs (it waits for a first key)
      CONFIG_TOAST = await page.evaluate(() => CONFIG.hud.toastTime);
      await page.addStyleTag({ content: '#lesson{display:none!important}' });   // the place, not the course's cards
      let i = 0;
      for (const [name, x, z, y, yaw, won] of PLACES) {
        // the fight behind it won, as a player walking on finds it: its gate down and gone, its notice gone (pass 254: the
        // frames caught the barricade mid-fall round the camera and its caption on screen)
        if (won) {
          const t0 = await page.evaluate(() => hud.clock);
          await settle(page, won); await page.waitForFunction(id => { const g = Game.zones.find(q => q.id === id).gate; return g.open && g.lift >= 1 && !hud.toastList.length; }, won, { timeout: 15000 });
          const t = await page.evaluate(() => hud.clock) - t0;
          step(t <= CONFIG_TOAST + 0.6, `${won}: the barricade down and its notice gone ${t.toFixed(1)} s after the fight (the notice lasts ${CONFIG_TOAST} s)`);
        }
        if (onlyPlaces.length && !onlyPlaces.includes(name)) { ++i; continue; }
        await page.evaluate(() => storyCutscene.stop());
        await put(page, x, z, y, yaw); await page.waitForTimeout(700);
        await page.evaluate(() => storyCutscene.stop());
        await shot(`place-${++i}-${name}${tag}`);
      }
      if (onlyPlaces.length && !onlyPlaces.includes('jetty')) { await ctx.close(); continue; }
      await settle(page, 'gr-spar'); await page.waitForFunction(() => { const g = Game.zones.find(q => q.id === 'gr-spar').gate; return g.open && g.lift >= 1 && !hud.toastList.length; }, null, { timeout: 15000 });
      await putJ(page, 149, 0, Math.PI / 2 - 0.5); await page.waitForTimeout(700); await shot(`place-${++i}-jetty${tag}`);
      step(!errors.length, `places${tag}: console clean${errors.length ? ': ' + errors.join(' | ') : ''}`);
      await ctx.close();
    }
  }

  async function phone() {
    console.log('Gull Rock, phone (touch)');
    const { page, ctx, errors, tap, shot } = await open({ width: 844, height: 390 }, true);
    await begin(page, tap);
    step(true, 'Begin tapped: Gull Rock, the opening playing');
    await page.waitForFunction(() => !storyCutscene.active, null, { timeout: 20000 });
    await page.waitForTimeout(800); await shot('phone-cove');
    // The cards on a phone (pass 262): no keyboard keys, the thumb's way and the button's own icon, the button ringed.
    await page.waitForFunction(() => document.getElementById('lesson').classList.contains('show'), null, { timeout: 15000 }).catch(() => {});
    const move = await page.evaluate(() => ({ title: $('lessonTitle').textContent, caps: [...document.querySelectorAll('#lessonKeys .lesson-cap')].map(c => c.textContent), shown: !!$('lessonKeys').offsetParent }));
    step(move.title === 'MOVE' && move.shown && move.caps.join() === 'Left thumb,Drag right', `the MOVE card names the thumbs, no keys (${JSON.stringify(move)})`);
    await page.evaluate(() => lessons.show('light')); await page.waitForTimeout(500); await shot('phone-card');
    const light = await page.evaluate(() => ({ title: $('lessonTitle').textContent, icons: document.querySelectorAll('#lessonKeys .lesson-cap.touch svg').length,
      ringed: [...document.querySelectorAll('#touchPad .touch-btn.teach')].map(b => b.dataset.touch) }));
    step(light.title === 'ATTACK' && light.icons === 1 && light.ringed.join() === 'light', `the ATTACK card shows the attack button's icon and rings that button (${JSON.stringify(light)})`);
    const box = await page.evaluate(() => { const r = $('storySkip').getBoundingClientRect(); return [r.width, r.height]; });
    step(box[1] >= 44, `the skip is a thumb's target (${box.map(Math.round).join('x')})`);
    step(await page.evaluate(() => !document.getElementById('storySkip').hidden), 'the skip shows on screen');
    await tap('#storySkip');
    step(await page.evaluate(() => document.getElementById('storySkipText').textContent === 'Tap again to skip' && Game.level.id === 'gull-rock'), 'one tap asks again (a stray thumb skips nothing)');
    await tap('#storySkip');
    await page.waitForFunction(() => Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 40000 }).catch(() => {});
    step(await page.evaluate(() => Game.level.id === 'corvel' && storyRun.active()), 'a second tap: Corvel loads');
    step(!errors.length, `console clean${errors.length ? ': ' + errors.join(' | ') : ''}`);
    await ctx.close();
  }

  async function deck() {
    console.log('Gull Rock, the walk onto the boat');
    const { page, ctx, errors, shot } = await open({ width: 1280, height: 720 }, false);
    await page.evaluate(() => { storyRun.draft('gull-rock'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'gull-rock' && Game.loading <= 0, null, { timeout: 90000 });
    await page.evaluate(() => { storyCutscene.stop(); for (const e of Game.enemies) if (e.alive()) { e.hp = 0; e.die(); } });
    await putJ(page, 156.5, 0, 0);
    let n = 0, worst = 1;
    const look = async () => { const f = await page.evaluate(() => { const c = Game.cam, p = Game.player; return { cam: [c.pos.x, c.pos.z], p: [p.x, p.z] }; });
      const m = await page.evaluate(() => { const S = Game.level.harbour.ships.find(s => s.id === 'sloop'); const len = S.len; const mx = S.at[0] + Math.sin(S.yaw + Math.PI) * -len * 0.06, mz = S.at[1] + Math.cos(S.yaw + Math.PI) * -len * 0.06; return [mx, mz]; });
      worst = Math.min(worst, Math.hypot(f.cam[0] - m[0], f.cam[1] - m[1])); await shot(`deck-${++n}`); };
    await page.keyboard.down('KeyW'); for (let i = 0; i < 3; i++) { await page.waitForTimeout(450); await look(); } await page.keyboard.up('KeyW');
    await putJ(page, 154, 4.8, -E); await look();
    await page.keyboard.down('KeyW'); for (let i = 0; i < 2; i++) { await page.waitForTimeout(500); await look(); } await page.keyboard.up('KeyW');
    step(worst > 0.6, `the camera keeps clear of the mast (0.3 m) (nearest ${worst.toFixed(2)} m from its axis)`);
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
    if (want('places')) await places();
    if (want('desktop')) await desktop();
    if (want('deck')) await deck();
    if (want('phone')) await phone();
    if (want('rush')) await rush();
  } catch (e) { failed.push(e.message.split('\n')[0]); console.log('  FAIL: ' + e.message.split('\n')[0]); }
  finally { await browser.close(); app.server.close(); app.close?.(); }
  console.log(failed.length ? `${failed.length} failed` : 'all ok');
  process.exit(failed.length ? 1 : 0);
})();
