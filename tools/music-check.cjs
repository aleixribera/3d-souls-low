// The music in the running game (js/music.js), headless: the title's track in the menus, Gull Rock's, Corvel's, and
// the boss track once Corvel's boss wakes close by; every S5 island's (MUSIC.bossLevels), their bosses' and minibosses', and real sound coming out of the mix (an analyser on it, so a silent
// <audio>, a CORS-blocked one, fails). Screenshots of Options' Sound page at desktop and phone width.
//   node tools/browser-lock.cjs run music -- node tools/music-check.cjs [--out .scratch/music-check]
const path = require('path'), fs = require('fs');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const out = path.resolve(arg('--out', '.scratch/music-check')); fs.mkdirSync(out, { recursive: true });

(async () => {
  const app = createServer({ dev: true }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const errors = [], report = {};
  let failed = false;
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed = true; };
  try {
    for (const [name, viewport, touch] of [['desktop', { width: 1280, height: 720 }, false], ['phone', { width: 844, height: 390 }, true]]) {
      const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(`${name}: ${e.message.slice(0, 200)}`));
      page.on('console', m => { if (m.type() === 'warning' && /music/.test(m.text())) errors.push(`${name}: ${m.text()}`); });
      await page.addInitScript(() => {
        localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 5, music: 6, lessons: false }));
        localStorage.setItem('combatArena.onlineName', 'Wanderer');
        localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
      });
      await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
      await page.evaluate(() => Game.showMenu('main'));
      await page.mouse.click(5, 5);   // a gesture: the sound engine starts
      await page.evaluate(() => { audio.unlock(); const a = audio.ctx.createAnalyser(); a.fftSize = 2048; audio.mix.connect(a); window.__ear = a; });
      const listen = () => page.evaluate(async () => {   // RMS of the mix over half a second
        const a = window.__ear, buf = new Float32Array(a.fftSize); let sum = 0, n = 0;
        for (let i = 0; i < 10; i++) { a.getFloatTimeDomainData(buf); for (const v of buf) { sum += v * v; n++; } await new Promise(r => setTimeout(r, 50)); }
        return Math.sqrt(sum / n);
      });
      const state = () => page.evaluate(() => music.state());
      const waitCue = (cue, ms = 15000) => page.waitForFunction(c => { const s = music.state(), t = s.slots.find(x => x.track === c); return s.cue === c && t && t.playing && t.level > 0.95 && t.time > 0.5; }, cue, { timeout: ms }).then(() => true, () => false);

      if (name === 'desktop') {
        check(await waitCue(MUSIC_CUES.title), `menus: "${MUSIC_CUES.title}" plays`);
        report.title = { state: await state(), rms: await listen() };
        check(report.title.rms > 0.005, `menus: the mix carries sound (rms ${report.title.rms.toFixed(4)})`);

        await page.evaluate(() => Game.startLevel('gull-rock'));
        await page.waitForFunction(() => Game.mode === 'play', null, { timeout: 60000 });
        check(await waitCue('island'), 'Gull Rock: "island" plays');
        report.island = { state: await state(), rms: await listen() };
        check(report.island.rms > 0.005, `Gull Rock: sound (rms ${report.island.rms.toFixed(4)})`);
        await page.screenshot({ path: path.join(out, 'gull-rock-desktop.jpg'), quality: 80 });
        // The loop: near its end, the track crossfades into its own start on the other slot.
        await page.evaluate(() => { const s = music.slots().find(x => x.track === 'island' && x.target === 1); s.el.currentTime = s.el.duration - 3; });
        const looped = await page.waitForFunction(() => music.slots().filter(x => x.track === 'island' && x.playing).some(x => x.target === 1 && x.el.currentTime < 4), null, { timeout: 8000 }).then(() => true, () => false);
        check(looped, 'the island track loops: its end crossfades into its start');

        // Corvel: its own track, then its boss (the Pillager Captain) woken beside the player.
        await page.evaluate(() => Game.startLevel('corvel'));
        await page.waitForFunction(() => Game.mode === 'play' && Game.level.id === 'corvel', null, { timeout: 60000 });
        check(await waitCue('raid'), 'Corvel: "raid" plays');
        report.raid = { state: await state(), rms: await listen() };
        const boss = await page.evaluate(() => {   // put the player beside the island's boss and wake it
          const p = Game.player, named = Game.level.story && Game.level.story.boss;
          let e = Game.enemies.find(x => x.alive() && (x.isBoss() || x.baseDef.id === named));
          if (!e) return 'none of ' + Game.enemies.map(x => `${x.def.id}${x.isBoss() ? '*' : ''}`).join(',');
          p.x = e.x + 6; p.z = e.z; e.wake(p); return e.def.name || e.def.id;
        });
        check(!/^none/.test(boss), `Corvel has its boss (${boss})`);
        const brann = await page.evaluate(() => MUSIC.bossLevels.corvel);
        check(await waitCue(brann, 20000), `next to the awake boss: "${brann}" plays`);
        report.boss = { state: await state(), rms: await listen() };
        await page.screenshot({ path: path.join(out, 'corvel-boss-desktop.jpg'), quality: 80 });

        // Every level's track (MUSIC.levels) must name a real track: checked for all of them, not only the ones walked below.
        const badLevels = await page.evaluate(() => Object.entries(MUSIC.levels).filter(([, t]) => !MUSIC.tracks[t]).map(([i, t]) => `${i}=${t}`));
        check(badLevels.length === 0, `every MUSIC.levels entry is a real track${badLevels.length ? ' (missing: ' + badLevels.join(', ') + ')' : ''}`);
        // Each level that has no boss of its own in MUSIC.bossLevels: its own track is played in the game too.
        for (const id of await page.evaluate(() => Object.keys(MUSIC.levels).filter(i => !MUSIC.bossLevels[i] && i !== 'gull-rock' && i !== 'corvel'))) {
          await page.evaluate(i => Game.startLevel(i), id);
          await page.waitForFunction(i => Game.mode === 'play' && Game.level.id === i, id, { timeout: 60000 });
          const want = await page.evaluate(i => MUSIC.levels[i], id);
          check(await waitCue(want), `${id}: "${want}" plays`);
          report[`${id}-level`] = { state: await state(), rms: await listen() };
          check(report[`${id}-level`].rms > 0.002, `${id}: sound (rms ${report[`${id}-level`].rms.toFixed(4)})`);
        }
        // The S5 islands (pass 399; every island with a boss track since pass 443): each its own track, its boss's,
        // and a miniboss's where MUSIC.foes names one. Starspire's level track is played here too (its boss is boss-gemini).
        for (const id of await page.evaluate(() => Object.keys(MUSIC.bossLevels))) {
          await page.evaluate(i => Game.startLevel(i), id);
          await page.waitForFunction(i => Game.mode === 'play' && Game.level.id === i, id, { timeout: 60000 });
          const want = await page.evaluate(i => ({ level: MUSIC.levels[i], boss: MUSIC.bossLevels[i] }), id);
          check(await waitCue(want.level), `${id}: "${want.level}" plays`);
          report[id] = { state: await state(), rms: await listen() };
          check(report[id].rms > 0.002, `${id}: sound (rms ${report[id].rms.toFixed(4)})`);
          // a foe beside the player, woken: `pick` a miniboss by its id, else the level's boss
          const wake = pick => page.evaluate(pk => {
            const p = Game.player, named = Game.level.story && Game.level.story.boss;
            const e = Game.enemies.find(x => x.alive() && (pk ? x.baseDef.id === pk : (x.isBoss() || x.baseDef.id === named)));
            if (!e) return 'none of ' + Game.enemies.map(x => x.baseDef.id).join(',');
            p.x = e.x + 6; p.z = e.z; if (Game.player.y !== undefined && e.y !== undefined) p.y = e.y; e.wake(p); return e.def.name || e.def.id;
          }, pick);
          for (const [foe, cue] of Object.entries(await page.evaluate(() => MUSIC.foes))) {
            const has = await page.evaluate(f => Game.enemies.some(x => x.baseDef.id === f), foe);
            if (!has) continue;
            await page.evaluate(() => music.reset());
            const who = await wake(foe);
            check(!/^none/.test(who), `${id}: its miniboss (${who})`);
            check(await waitCue(cue, 20000), `${id}: next to the awake ${who}: "${cue}" plays`);
            report[`${id}-${cue}`] = { state: await state(), rms: await listen() };
            await page.evaluate(f => { const e = Game.enemies.find(x => x.baseDef.id === f); if (e) e.health = 0; Game.enemies = Game.enemies.filter(x => x !== e); }, foe);
          }
          await page.evaluate(() => music.reset());
          const boss = await wake(null);
          check(!/^none/.test(boss), `${id}: its boss (${boss})`);
          check(await waitCue(want.boss, 20000), `${id}: next to the awake ${boss}: "${want.boss}" plays`);
          report[`${id}-boss`] = { state: await state(), rms: await listen() };
          await page.screenshot({ path: path.join(out, `${id}-boss-desktop.jpg`), quality: 80 });
        }

        await page.evaluate(() => Game.showMenu('main'));
        check(await waitCue(MUSIC_CUES.title), 'back in the menus: the title again');
      }
      // Options, Sound: the Music slider.
      await page.evaluate(() => { Game.showMenu('main'); Game.optionsFrom = 'main'; Game.showMenu('options'); Game.menuItems.find(i => i.size === 'cat' && i.cat === 'sound').go(); Game.select(Game.menuItems.findIndex(i => i.name === 'Music')); });
      await page.waitForTimeout(600);
      const items = await page.evaluate(() => Game.menuItems.filter(i => i.cat === 'sound' && i.size === 'set').map(i => `${i.name}=${i.value}`));
      check(items.includes('Music=6'), `Options > Sound shows ${items.join(', ')}`);
      await page.screenshot({ path: path.join(out, `options-sound-${name}.jpg`), quality: 85 });
      await context.close();
    }
  } catch (e) { failed = true; console.error(e); }
  finally { await browser.close(); app.server.close(); app.close && app.close(); }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
  if (errors.length) { failed = true; console.log('page errors:\n  ' + errors.join('\n  ')); }
  console.log(failed ? 'music-check: FAILED' : `music-check: passed; shots in ${out}`);
  process.exit(failed ? 1 : 0);
})();
const MUSIC_CUES = { title: 'title' };
