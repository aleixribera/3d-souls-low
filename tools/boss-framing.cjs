#!/usr/bin/env node
// The lock-on camera keeps a boss whole (pass 381, BACKLOG: at fight range Boss Rush's camera cropped the Bell Warden's
// head and bell behind the boss bar). Measures, at desktop (1280x720) and phone (844x390), where the locked boss's drawn
// body (weapon, glows and marks left out) reaches on screen against the bottom of the boss bar (`#eBars`), and that the
// player stays in the frame:
//   practice  every boss (ENEMY_DEFS that are bosses) in a Practice duel, the player locked on at three ranges (close:
//             his radius + 1.2 m; fight: 2.5 m x max(1, scale/2), tools/bossbar-frame.cjs's; far: 8 m), bodies frozen
//   level     Corvel's boss in its own level (its walls and zone view), at the same three ranges
//   alone     Boss Rush alone (js/alone.js, the page's own lobby) opened on OPENING (default bellWarden): 6 s of the real
//             fight, the player held at fight range and locked on, sampled every 100 ms (medians; fails past 1 in 10 hidden)
//   online    the same through the page's server, as the online lobby runs it
// A row: boss, range, `top` (px the body's top sits under the bar's bottom; negative: hidden behind the bar), `pTop`/`pBot`
// (the player's figure, px from the frame's top and bottom: negative is cut off). Exit 1 when a boss's top or its weapon (pass 450) is under
// the bar by less than 0 px at any range, or the player's figure leaves the frame. JSON to OUT (default
// .scratch/boss-framing.json), frames of FRAMES (comma list of boss ids, default bellWarden) to SHOTS (default
// docs/scorecard/now).
// BASE=1: without CONFIG.lock.top (pass 381's framing), the before of the same build.
//   node tools/browser-lock.cjs run <pass> -- node tools/boss-framing.cjs practice [alone] [online] [level]
'use strict';
require('../tests/low-priority.cjs');
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

for (const a of process.argv.slice(2)) { const m = a.match(/^([A-Z]+)=(.*)$/); if (m) process.env[m[1]] = m[2]; }   // KEY=value args (remote-test passes no env)
const args = process.argv.slice(2).filter(a => !/^[A-Z]+=/.test(a)), modes = args.length ? args : ['practice'];
const OUT = process.env.OUT || '.scratch/boss-framing.json', SHOTS = process.env.SHOTS || 'docs/scorecard/now';
const FRAMES = (process.env.FRAMES || 'bellWarden').split(','), OPENING = process.env.OPENING || 'bellWarden';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
// SIZES=1280x720:desktop,660x950:tall (pass 450: Aleix played in a tall window, 661x951, and Brann's head stood behind the bar)
const SIZES = process.env.SIZES ? process.env.SIZES.split(',').map(s => { const [wh, tag] = s.split(':'), [w, h] = wh.split('x').map(Number); return [w, h, tag || wh]; })
  : [[1280, 720, 'desktop'], [844, 390, 'phone'], [660, 950, 'tall']];
// HAND=1 (pass 450): framed, then let go as a hand's look lets it go (Game.handLook: the mouse or the stick), the boss still
// fighting him: the camera he plays with after his first turn of the mouse

// In the page: where the locked boss's body and the player's figure sit on screen, against the bar.
function probe() {
  const e = Game.lock || window.__boss, p = Game.player, v = new THREE.Vector3();
  if (!e || !p) return null;
  camera.updateMatrixWorld();
  const span = (rig, skipWeapon) => {
    let top = Infinity, bot = -Infinity, wy = -Infinity;
    const weapon = new Set(skipWeapon ? rig.weaponMeshes || [] : []);
    const root = rig.root || rig.group; root.updateMatrixWorld(true);
    root.traverse(o => {
      if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position || o.userData.xray || weapon.has(o) || o.material?.isMeshBasicMaterial) return;
      for (let q = o; q; q = q.parent) if (!q.visible) return;
      const P = o.geometry.attributes.position, step = Math.max(1, Math.floor(P.count / 400));
      for (let i = 0; i < P.count; i += step) {
        v.fromBufferAttribute(P, i);
        if (o.isSkinnedMesh) o.applyBoneTransform(i, v);
        v.applyMatrix4(o.matrixWorld); wy = Math.max(wy, v.y); v.project(camera);
        if (v.z > 1 || v.z < -1) continue;
        const y = (1 - v.y) / 2 * innerHeight;
        top = Math.min(top, y); bot = Math.max(bot, y);
      }
    });
    return [top, bot, wy];
  };
  const [bTop, , bW] = span(e.rig, true), [wT] = span(e.rig, false), [pT, pB] = span(p.rig, true);
  const bar = document.getElementById('eBars'), r = bar.getBoundingClientRect(), shown = !bar.classList.contains('hidden') && r.height > 0;
  return { boss: e.def.id, sep: +Math.hypot(e.x - p.x, e.z - p.z).toFixed(2), barBottom: Math.round(r.bottom), shown,
    top: Math.round(bTop - r.bottom), wTop: Math.round(wT - r.bottom), locked: !!Game.lock, tall: +((bW - e.y) / e.height).toFixed(2), pTop: Math.round(pT), pBot: Math.round(innerHeight - pB), h: innerHeight };
}

async function newPage(browser, w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', e => console.log('page error', e.message.slice(0, 200)));
  await page.addInitScript(() => {
    localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
    localStorage.setItem('combat-arena-3d.controlsTips', '9'); localStorage.setItem('combatArena.onlineName', 'Wanderer');
    localStorage.setItem('combatArena.sparring', JSON.stringify({ seen: true, done: true }));
    localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
  });
  return page;
}

async function ready(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
  await page.evaluate(() => { document.getElementById('publicLobby')?.classList.add('hidden'); if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); });
  await page.addStyleTag({ content: '#fpsCounter{display:none!important}' });
  await page.evaluate(`window.__probe = ${probe.toString()}`);
  if (process.env.BASE) await page.evaluate(() => { CONFIG.lock.top = null; });   // the framing before pass 381's (the old build's camera)
}

// Frozen bodies, the player `d` m before the boss on its facing, locked on; the camera stepped 3 s of game time.
const place = (page, d) => page.evaluate(([d, hand]) => {
  const e = Game.lock && Game.lock.alive() ? Game.lock : Game.enemies.filter(o => o.alive() && o.isBoss()).sort((a, b) => b.height - a.height)[0], p = Game.player;
  const dist = d === 'close' ? e.radius + 1.2 : d === 'fight' ? 2.5 * Math.max(1, (e.def.scale || 1) / 2) : 8;
  const yaw = e.yaw ?? 0;
  p.x = p.px = e.x + Math.sin(yaw) * dist; p.z = p.pz = e.z + Math.cos(yaw) * dist; p.vx = p.vz = 0;
  if (typeof world.floorY === 'function') p.y = p.py = world.floorY(p.x, p.z, e.y + 2) ?? p.y;
  p.yaw = p.pyaw = Math.atan2(e.x - p.x, e.z - p.z); Game.cam.yaw = p.yaw; Game.setLock(e); hud.healingTipState = 'done';
  Game.updateCamera(0, true); window.__boss = e;
  if (hand) { e.bossLocked = true; Game.setLock(null); e.fightingPlayer = () => true; }   // let go by hand, never taken again this fight
  for (let i = 0; i < 180; i++) { Game.updateCamera(CONFIG.step, false); }
  Game.render(1, CONFIG.step);
  return null;
}, [d, !!process.env.HAND]);

async function practice(browser, url, rows) {
  for (const [w, h, tag] of SIZES) {
    const page = await newPage(browser, w, h);
    await ready(page, url);
    const ids = await page.evaluate(() => ENEMY_DEFS.filter(isBossDef).map(d => d.id));
    for (const id of ids.filter(i => !ONLY || ONLY.includes(i))) {
      await page.evaluate(id => Game.startFight(id), id);
      const up = await page.waitForFunction(() => Game.player && Game.loading <= 0, null, { timeout: 60000 }).then(() => true, () => false);
      await page.waitForTimeout(500);
      const has = await page.evaluate(() => Game.enemies.some(o => o.alive() && o.isBoss()));
      if (!up || !has) { console.log(`practice ${id}: did not start (${JSON.stringify(await page.evaluate(() => ({ mode: Game.mode, loading: Game.loading, kind: Game.kind, n: Game.enemies.length })))})`); continue; }
      await page.evaluate(() => { for (const o of Game.enemies) o.step = function (dt) { this.stateTime += dt; }; });
      for (const d of ['close', 'fight', 'far']) {
        await place(page, d);
        const m = await page.evaluate(() => window.__probe());
        if (m) rows.push({ mode: 'practice', size: tag, range: d, ...m });
        if (d === 'fight' && FRAMES.includes(id)) await page.screenshot({ path: path.join(SHOTS, `framing-${id}-${tag}.jpg`), type: 'jpeg', quality: 75 });
      }
    }
    await page.close();
  }
}

async function level(browser, url, rows) {
  for (const [w, h, tag] of SIZES) {
    const page = await newPage(browser, w, h);
    await ready(page, url);
    await page.evaluate(() => storyRun.draft('corvel'));
    await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.loading <= 0, null, { timeout: 90000 });
    const ok = await page.evaluate(() => {
      if (storyCutscene.active) storyCutscene.stop(); Game.manualClock = true;
      const boss = Game.enemies.filter(e => e.alive() && e.isBoss()).sort((a, b) => b.height - a.height)[0];
      if (!boss) return false;
      for (const e of Game.enemies) { e.discovered = true; e.asleep = false; e.step = function (dt) { this.stateTime += dt; }; }
      for (const g of world.gates) g.open = true;
      Game.setLock(boss); return true;
    });
    if (!ok) { console.log('level: no boss in corvel'); await page.close(); continue; }
    for (const d of ['close', 'fight', 'far']) {
      await place(page, d);
      const m = await page.evaluate(() => window.__probe());
      if (m) rows.push({ mode: 'level', size: tag, range: d, ...m });
      if (d === 'fight') await page.screenshot({ path: path.join(SHOTS, `framing-corvel-${tag}.jpg`), type: 'jpeg', quality: 75 });
    }
    await page.close();
  }
}

// A real Boss Rush fight on OPENING: alone (the page's lobby) or online (the page's server).
async function rush(browser, _url, rows, how) {
  for (const [w, h, tag] of SIZES) {
    const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));   // a fresh lobby each size
    const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
    const page = await newPage(browser, w, h);
    await page.addInitScript(opening => {   // the leader's start carries the opening boss (tools/rush-clip.cjs)
      const patch = sock => { const send = sock.send.bind(sock); sock.send = data => {
        if (typeof data === 'string' && data.includes('"control"') && data.includes('"start"')) { const msg = JSON.parse(data); if (msg.action === 'start') data = JSON.stringify({ ...msg, opening: [opening] }); }
        return send(data); }; return sock; };
      const send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (data) { return patch({ send: send.bind(this) }).send(data); };
      window.__patchSock = patch;
    }, OPENING);
    await ready(page, url);
    if (how === 'alone') {
      await page.evaluate(() => { const open = alone.open; alone.open = (...a) => window.__patchSock(open(...a)); multiplayer.playAlone(); });
    } else {
      await page.evaluate(() => multiplayer.join());
      await page.waitForFunction(() => !document.getElementById('lobbyLeader').hidden, null, { timeout: 30000 });
      await page.evaluate(() => { const s = document.getElementById('lobbyAdventure'); s.value = 'calling/boss-rush'; s.dispatchEvent(new Event('change', { bubbles: true })); });
      await page.locator('#lobbyStart').click();
    }
    await page.waitForFunction(() => multiplayer.info.ready && multiplayer.info.receivedFrames > 2 && Game.loading <= 0, null, { timeout: 90000 });
    if (await page.locator('#abilityConfirm').waitFor({ state: 'visible', timeout: 15000 }).then(() => true, () => false)) {
      await page.locator('button.bcard').first().click(); await page.locator('#abilityConfirm').click();
      await page.locator('#abilityConfirm').waitFor({ state: 'hidden', timeout: 15000 });
    }
    await page.waitForFunction(() => !multiplayer.runIntroActive, null, { timeout: 30000 }).catch(() => {});
    await page.keyboard.down('w'); await page.waitForTimeout(400); await page.keyboard.up('w');
    const boss = await page.evaluate(() => { const e = Game.enemies.find(o => o.alive() && o.isBoss()); return e && e.def.id; });
    // the player held at fight range on the boss's line, kept alive, locked on; the boss fights as it will
    await page.evaluate(() => {
      const p = Game.player; p.hp = p.maxHp = 1e7;
      window.__hold = setInterval(() => {
        const e = Game.enemies.find(o => o.alive() && o.isBoss()); if (!e) return;
        const d = 2.5 * Math.max(1, (e.def.scale || 1) / 2), dx = p.x - e.x, dz = p.z - e.z, L = Math.hypot(dx, dz) || 1;
        if (Math.abs(L - d) > 0.6) { p.x = e.x + dx / L * d; p.z = e.z + dz / L * d; }
        p.hp = p.maxHp; if (Game.lock !== e) Game.setLock(e);
      }, 50);
    });
    await page.waitForTimeout(1500);
    const samples = [];
    for (let i = 0; i < 60; i++) {
      const m = await page.evaluate(() => window.__probe());
      if (m) samples.push(m);
      if (i === 20) await page.screenshot({ path: path.join(SHOTS, `framing-rush-${how}-${tag}.jpg`), type: 'jpeg', quality: 75 });
      await page.waitForTimeout(100);
    }
    const med = l => [...l].sort((a, b) => a - b)[l.length >> 1], tops = samples.map(s => s.top).sort((a, b) => a - b);
    rows.push({ mode: how, size: tag, range: 'fight', boss, n: samples.length, top: med(tops), topMin: tops[0], hidden: samples.filter(s => s.top < 0).length,
      pTop: med(samples.map(s => s.pTop)), pBot: med(samples.map(s => s.pBot)), pBotMin: Math.min(...samples.map(s => s.pBot)), barBottom: samples[0]?.barBottom });
    await page.close(); app.server.close();
  }
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true }); fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ ...(process.platform === 'win32' ? { channel: 'msedge' } : {}), headless: true });
  const rows = [];
  try {
    for (const m of modes) {
      try {
        if (m === 'practice') await practice(browser, url, rows);
        else if (m === 'level') await level(browser, url, rows);
        else if (m === 'alone' || m === 'online') await rush(browser, url, rows, m);
      } catch (e) { console.log(`${m}: failed: ${e.message.split(String.fromCharCode(10))[0]}`); rows.push({ mode: m, size: '-', range: 'fight', top: -999, pTop: 0, pBot: 0 }); }
    }
  } finally { await browser.close(); app.server.close(); }
  let bad = 0;
  for (const r of rows) {
    const fail = r.top < 0 || r.wTop < 0 || r.pTop < 0 || r.pBot < 0 || r.hidden > r.n * 0.1;   // a real fight: hidden at most 1 sample in 10
    if (fail) bad++;
    console.log(`${fail ? 'FAIL' : 'ok  '} ${r.mode.padEnd(8)} ${r.size.padEnd(7)} ${(r.boss || '').padEnd(16)} ${r.range.padEnd(5)} top ${String(r.top).padStart(4)}${r.wTop !== undefined ? ` weapon ${r.wTop}` : ''}${r.locked === false ? ' (by hand)' : ''}${r.topMin !== undefined ? ` (min ${r.topMin}, hidden ${r.hidden}/${r.n})` : ''} player ${r.pTop}/${r.pBot}${r.pBotMin !== undefined ? ` (feet min ${r.pBotMin})` : ''}${r.tall !== undefined ? ` tall ${r.tall}` : ''}${r.sep !== undefined ? ` sep ${r.sep}` : ''}`);
  }
  fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));
  if (bad) { console.log(`FAIL: ${bad} rows`); process.exitCode = 1; }
})().catch(e => { console.error(e); process.exit(1); });
