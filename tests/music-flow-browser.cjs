'use strict';
// The music's flow in the real game, in headless Edge: on each of four Story levels, spawn, a normal fight, a lantern,
// a miniboss fight and its death, then the level's boss engaging and dying. Every step asks music.pick what should
// play, and checks it against what is really happening (computed here, not by js/music.js). Pass 532's rules:
//   - the boss track plays only while the level's real boss is engaged (or within bossHold s of it), never mid-level
//     because of a dormant or distant boss, and never for a miniboss;
//   - a miniboss keeps the level's song, lifted and sped up with a drum layer (music.lift, music.drumHits), and both
//     return to normal when it dies.
// Corvel has no miniboss foe in its data (its level is Captain Brann alone), so its miniboss step is reported as skipped.
const assert = require('node:assert/strict');
const { chromium } = require('./browser.cjs');
const { createServer } = require('../server/index.cjs');

const LEVELS = ['corvel', 'mosshorn', 'hookrock', 'starspire'];

// Runs in the page: one level, all of its steps in one call (the game and the music's clock are both stepped here).
async function scenario(id) {
  const M = MUSIC, out = { id, steps: 0, bossMidLevel: 0, miniBossPicks: 0, checks: [], skipped: [] };
  const L = () => Game.level || {};
  const trackLevel = () => L().music || M.levels[L().id] || M.cues.level;
  const trackBoss = () => L().bossMusic || M.bossLevels[L().id] || M.cues.boss;
  const named = () => L().story && L().story.boss;
  const isMini = e => !!e.baseDef && M.minibosses.includes(e.baseDef.id);
  const isRealBoss = e => !isMini(e) && (e.isBoss() || (named() && e.baseDef && e.baseDef.id === named()));
  const dist = (e, p) => Math.hypot(e.x - p.x, e.z - p.z);
  let lastBossEngaged = -1e9, ms = performance.now();
  const bossEngaged = () => Game.enemies.some(e => isRealBoss(e) && e.alive() && e.awake() && e.fightingPlayer() && dist(e, Game.player) < M.bossRange);
  const alive = () => { Game.player.hp = Game.player.maxHp; };   // the scenario tests the music, not the fight
  // One simulated step: the game, then the music's choice, checked against what the game shows.
  function step(n = 1) {
    for (let i = 0; i < n; i++) {
      alive();
      Game.update(CONFIG.step); out.steps++;
      ms += 1000 / 60; music.tick(ms);   // the game's loop ticks the music each frame, on the music's own clock
      if (bossEngaged()) lastBossEngaged = music.now();
      const now = music.now(), want = music.pick(Game, now);
      if (want === trackBoss() && want !== trackLevel()) {
        // A boss track is allowed only while a real boss has been engaged within the hold.
        if (now - lastBossEngaged > M.bossHold + 1e-6) out.bossMidLevel++;
        if (Game.enemies.some(e => isMini(e) && e.alive() && e.fightingPlayer() && dist(e, Game.player) < M.bossRange) && !bossEngaged()) out.miniBossPicks++;
      }
    }
  }
  // Ticks the music's player (its lift, tempo and drums) for `frames` frames of 60 Hz.
  function tickMusic(frames) { for (let i = 0; i < frames; i++) { ms += 1000 / 60; music.tick(ms); } }
  // Walks the player up to a foe, on the foe's floor (a gated zone such as Starspire's gallery counts the player in only
  // on its own floor, js/game-level.js zoneFighter, so a player left at ground height never wakes the gallery's boss).
  const near = (e, d = 6) => { Game.player.x = e.x + d; Game.player.z = e.z; if (e.y > Game.player.y + 0.5) Game.player.y = e.y; };
  const check = (name, ok, detail = '') => { out.checks.push({ name, ok: !!ok, detail }); };

  Game.player.hp = Game.player.maxHp;
  step(300);
  check('spawn plays the level track', music.pick(Game) === trackLevel());

  // A normal fight: walk up to an ordinary awake foe and step through the fight.
  const normal = Game.enemies.find(e => e.alive() && !isMini(e) && !isRealBoss(e));
  if (normal) { near(normal, 4); step(300); check('normal fight keeps the level track', music.pick(Game) === trackLevel() || !bossEngaged()); }
  else out.skipped.push('normal fight: no ordinary foe');

  // A lantern: walk to the first lantern, if the level has one, and rest a while.
  const lantern = (L().bonfires || []).find(b => b.lantern);
  if (lantern) { Game.player.x = lantern.x; Game.player.z = lantern.z; step(240); check('lantern keeps the level track', music.pick(Game) === trackLevel() || !bossEngaged()); }
  else out.skipped.push('lantern: no lantern in this level');

  // A miniboss, if the level has one.
  const mini = Game.enemies.find(e => isMini(e) && e.alive());
  if (mini) {
    near(mini, 4);
    mini.wake(Game.player);   // the game's own alert, as for the boss above
    let tries = 0;
    while (tries++ < 1500 && !music.miniNear(Game)) step(1);
    check('miniboss engages within range', music.miniNear(Game), `after ${tries} steps, state ${mini.state}, dist ${dist(mini, Game.player).toFixed(1)}`);
    const lifted = (() => { tickMusic(180); return music.lift(); })();
    check('miniboss lifts the level track', lifted > 0.9, `lift ${lifted.toFixed(2)}`);
    const hits0 = music.drumHits();
    // The audio clock only moves in real time: give the rhythm layer 0.6 s of it, ticking the music meanwhile.
    for (let i = 0; i < 30; i++) { await new Promise(r => setTimeout(r, 20)); tickMusic(1); }
    step(60);
    check('miniboss rhythm layer schedules hits', music.drumHits() > hits0, `${music.drumHits() - hits0} hits`);
    const tempo = music.slots().filter(s => s.playing).map(s => s.el.playbackRate);
    check('miniboss speeds the song up', tempo.length > 0 && tempo.every(r => r > 1.05), JSON.stringify(tempo));
    check('miniboss never switches to the boss track', out.miniBossPicks === 0 && music.pick(Game) === trackLevel(), `${out.miniBossPicks}`);
    mini.die(); step(2); tickMusic(180);
    check('miniboss death returns the song to normal', music.lift() < 0.05, `lift ${music.lift().toFixed(2)}`);
    const back = music.slots().filter(s => s.playing).map(s => s.el.playbackRate);
    check('the tempo returns to 1', back.every(r => Math.abs(r - 1) < 0.01), JSON.stringify(back));
  } else out.skipped.push('miniboss: no miniboss foe in this level');

  // The level's boss: walk up to it and let it engage.
  const boss = Game.enemies.find(e => isRealBoss(e) && e.alive());
  if (boss) {
    near(boss, 8);
    boss.wake(Game.player);   // the game's own alert: a boss lying in wait rises for the player it has found
    let tries = 0;
    while (tries++ < 2400 && !bossEngaged()) step(1);
    check('the boss engages on its own', bossEngaged(), `after ${tries} steps, state ${boss.state}, hidden ${boss.hidden}, dist ${dist(boss, Game.player).toFixed(1)}`);
    step(30); tickMusic(180);
    check('the boss track plays once it engages', music.pick(Game) === trackBoss() && music.state().cue === trackBoss(), `cue ${music.state().cue}, pick ${music.pick(Game)}, dist ${dist(boss, Game.player).toFixed(1)}, engaged ${bossEngaged()}, boss ${boss.baseDef.id}, state ${boss.state}, unaware ${boss.in('unaware')}, hiding ${boss.hiding}, training ${boss.training}, alive ${boss.alive()}`);
    boss.die(); step(2); tickMusic(180);
    check('the boss death returns the level track', music.pick(Game) === trackLevel() && music.state().cue === trackLevel(), String(music.state().cue));
  } else out.skipped.push('boss: no boss in this level');

  check('no random boss switch mid-level', out.bossMidLevel === 0, `${out.bossMidLevel}`);
  return out;
}

(async () => {
  const app = createServer({ dev: true }), errors = [];
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  let browser, failed = 0;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'bare', volume: 0, music: 3 })));
    await page.goto(`http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`);
    await page.waitForFunction(() => window.__arenaReady && window.__arena.tests, null, { timeout: 120000 });
    await page.evaluate(() => { Game.manualClock = true; });
    // The music's player needs the sound engine's context running: a browser starts audio only after a key or a click.
    await page.keyboard.press('Shift');
    await page.waitForFunction(() => typeof audio !== 'undefined' && audio.ctx && audio.ctx.state === 'running', null, { timeout: 30000 });
    for (const id of LEVELS) {
      await page.evaluate(lv => { Game.startLevel(lv); Game.loading = 0; $('loading').classList.remove('show'); }, id);
      await page.waitForFunction(lv => Game.level && Game.level.id === lv && Game.mode === 'play' && Game.player, id);
      const result = await page.evaluate(scenario, id);
      for (const c of result.checks) {
        console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${id}: ${c.name}${c.detail ? ` (${c.detail})` : ''}`);
        if (!c.ok) failed++;
      }
      for (const s of result.skipped) console.log(`skip ${id}: ${s}`);
      console.log(`     ${id}: ${result.steps} steps, ${result.bossMidLevel} mid-level boss switches, ${result.miniBossPicks} miniboss boss-track picks`);
    }
    assert.deepEqual(errors, [], 'no page errors');
  } finally {
    if (browser) await browser.close();
    app.server.close();
  }
  if (failed) { console.error(`music-flow-browser: ${failed} check(s) failed`); process.exit(1); }
  console.log('music-flow-browser: all checks passed');
})().catch(e => { console.error(e); process.exit(1); });
