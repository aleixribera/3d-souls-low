'use strict';
// Captain Brann's most dangerous attacks, tell then hit, where the player meets him (pass 346): Corvel's story level, his
// own deck at sunset, the game camera behind the player locked on him, headless Edge on Normal at 1280x720. For each
// attack the clock stops at five moments: early in the wind-up, mid wind-up, the wind-up's last instant (the held
// peak), the blow landing on the player (left standing in reach, unkillable) and its follow-through. A frame is the
// drawn game, nothing staged but where the two stand.
//   node tools/browser-lock.cjs run <pass> -- node tools/brann-tells.cjs <out dir> [sheet.jpg] [attackId,...]
// DEBUG=1 (pass 353): his attack, hit, state and time at each take.
// ONLY=2 (pass 349): only those moments (indices, comma-separated), to try a pose in a few seconds.
// The sheet (ffmpeg on PATH): one row per attack, five frames across, 448 px each.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.resolve(process.argv[2] || '.scratch/brann-tells'), sheet = process.argv[3];
const IDS = (process.argv[4] || 'captainOverhead,captainCombo,captainBoard').split(',');
// how far the player stands from him for each (the leap only comes from 4.5 m)
const NEAR = { captainBoard: 7, captainBoardLit: 7, captainThrust: 6 };
// the moments, all of the first hit (a string's opening tell is the one a player reads first): [hit, state, share]
const ALL_MOMENTS = [[0, 'windup', 0.3], [0, 'windup', 0.65], [0, 'windup', 0.97], [0, 'active', 0.6], [0, 'follow', 0.9]];
// ONLY=2[,3]: only those moments (by index), to try a pose quickly
const MOMENTS = process.env.ONLY ? process.env.ONLY.split(',').map(Number).map(i => ALL_MOMENTS[i]) : ALL_MOMENTS;
fs.mkdirSync(out, { recursive: true });
(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [], rows = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message.slice(0, 300)));
    await page.addInitScript(() => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ v: 3, graphics: 'normal', volume: 0, lessons: false, fpsCounter: false }));
      localStorage.setItem('combat-arena-3d.controlsTips', '9');
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      localStorage.setItem('combatArena.showcase', JSON.stringify({ seen: '9.9.9', at: Date.now() }));
      localStorage.removeItem('combatArena.storyRun');
      localStorage.setItem('combatArena.storyRun.seen', JSON.stringify(['cv-opening', 'cv-sail', 'cv-gemini', 'cv-captain', 'cv-ambush', 'cv-cutting', 'cv-brann']));
    });
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { if (typeof showcase !== 'undefined' && showcase.running) showcase.stop(); storyRun.begin('corvel'); });
    await page.waitForFunction(() => Game.level && Game.level.id === 'corvel' && Game.player && Game.loading <= 0 && !Game.pendingLoad, null, { timeout: 90000 });
    await page.addStyleTag({ content: '#lesson,#fpsCounter,#controlsTips{display:none!important}' });
    if (process.env.PATCH) await page.evaluate(fs.readFileSync(process.env.PATCH, 'utf8'));   // PATCH=<file.js>: run in the page first, to try a pose before writing it
    await page.evaluate(() => { storyCutscene.stop(); Game.worldWaiting = false; const p = Game.player; p.maxHp = p.hp = 1e7; Game.timeScale = 1; });
    // onto the gangway: his zone wakes (his scene seen already), then the player is set `d` m in front of him, locked on
    await page.evaluate(() => { const p = Game.player; p.x = p.px = 97; p.z = p.pz = -44; p.y = p.py = world.floorY(97, -44, 6); });
    await page.waitForFunction(() => Game.enemies.some(o => o.def.id === 'pillagerCaptain'), null, { timeout: 20000 });
    // his fight under way (his scene's hold over, his first swing thrown) before the first take
    await page.waitForFunction(() => { const e = Game.enemies.find(o => o.def.id === 'pillagerCaptain'); return e && e.attackNo > 0; }, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(3000);
    const place = d => page.evaluate(d => {
      const e = Game.enemies.find(o => o.def.id === 'pillagerCaptain'), p = Game.player;
      e.cooldown = 99; e.attack = null; e.state = ES.CHASE; e.stateTime = 0;
      e.x = e.px = 87; e.z = e.pz = -55; e.y = e.py = world.floorY(87, -55, 6); e.yaw = e.pyaw = Math.atan2(97 - 87, -44 + 55);   // his post, facing the gangway
      const yaw = e.yaw + 0.3; p.x = p.px = e.x + Math.sin(yaw) * d; p.z = p.pz = e.z + Math.cos(yaw) * d; p.y = p.py = e.y; p.vx = p.vz = 0;
      p.setState(PS.IDLE); p.hp = p.maxHp;
      p.yaw = p.pyaw = Math.atan2(e.x - p.x, e.z - p.z); Game.cam.yaw = p.yaw; Game.setLock?.(e); Game.updateCamera(0, true);
    }, d);
    for (const id of IDS) {
      const frames = [];
      await place(NEAR[id] || 3.4); await page.waitForTimeout(1500); await place(NEAR[id] || 3.4);   // the camera settles behind the player
      await page.evaluate(id => {
        const e = Game.enemies.find(o => o.def.id === 'pillagerCaptain'), a = e.attackById(id);
        if (!a) throw new Error('no attack ' + id);
        for (const h of a.hits) if (h.hold) h.hold = { ...h.hold, chance: 1, time: [0.5, 0.5] };   // a held wind-up holds the same each take
        e.yaw = Math.atan2(Game.player.x - e.x, Game.player.z - e.z); e.beginAttack(a);
      }, id);
      for (let k = 0; k < MOMENTS.length; k++) {
        const [hit, state, share] = MOMENTS[k];
        // (pass 353) the peak and the blow are a few hundredths of a second: at a quarter speed a slow frame stepped past
        // them (the Cleave's peak, landing and follow-through were all taken in his recovery), so those go at a twentieth (the follow-through stays at a quarter)
        await page.evaluate(slow => { Game.timeScale = slow ? 0.05 : 0.25; }, state === 'active' || (state === 'windup' && share > 0.9));
        const ok = await page.waitForFunction(([hit, state, share]) => {
          const e = Game.enemies.find(o => o.def.id === 'pillagerCaptain'), a = e.attack;
          if (!a) return true;
          const i = hit < 0 ? a.hits.length - 1 : hit, h = a.hits[i];
          if (state === 'follow') return e.hitIndex > i || e.state === ES.RECOVER || (e.state === ES.ACTIVE && e.stateTime >= (h.active + h.follow) * share);   // the follow-through runs in the active state
          if (e.hitIndex > i || (e.hitIndex === i && e.state === ES.RECOVER)) return true;   // past it
          if (e.hitIndex !== i || e.state !== state) return false;
          return e.stateTime >= (state === 'windup' ? h.startup : h.active) * share;
        }, [hit, state, share], { timeout: 15000, polling: 'raf' }).then(() => true, () => false);
        const at = await page.evaluate(() => { Game.timeScale = 0; const e = Game.enemies.find(o => o.def.id === 'pillagerCaptain'); return e.attack ? `${e.attack.id} hit ${e.hitIndex} ${e.state} ${e.stateTime.toFixed(2)}` : 'no attack'; });
        await page.waitForTimeout(250);
        if (process.env.DEBUG) console.log(`${id} moment ${k}: ${at}`);
        const f = path.join(out, `${id}-${k}.jpg`);
        await page.screenshot({ path: f, type: 'jpeg', quality: 88 }); frames.push(f);
        if (!ok) console.log(`${id}: moment ${k} not reached (frame taken where he stood)`);
      }
      rows.push(frames);
      await page.evaluate(() => { Game.timeScale = 1; }); await page.waitForTimeout(2500);
    }
    await ctx.close();
  } finally { await browser.close(); app.server.close(); }
  if (errors.length) console.log('page errors:\n  ' + errors.join('\n  '));
  console.log(`${rows.length} attacks in ${out}`);
  if (sheet) {
    const shots = rows.flat(), n = shots.length, cols = MOMENTS.length, W = 448, H = 252;
    const scale = shots.map((_, i) => `[${i}:v]scale=${W}:${H}[s${i}]`).join(';');
    const layout = shots.map((_, i) => `${(i % cols) * W}_${Math.floor(i / cols) * H}`).join('|');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...shots.flatMap(f => ['-i', f]), '-filter_complex', `${scale};${shots.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${n}:layout=${layout}:fill=black[o]`, '-map', '[o]', '-q:v', '3', path.resolve(sheet)]);
    console.log('sheet', sheet);
  }
  if (errors.length) process.exit(1);
})().catch(e => { console.error(e); process.exit(1); });
