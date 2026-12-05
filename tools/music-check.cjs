// The music in the running game (js/music.js), headless: the title's track in the menus, Gull Rock's, Corvel's, and
// the boss track once Corvel's boss wakes close by, and real sound coming out of the mix (an analyser on it, so a silent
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
        await page.evaluate(() => Game.startLevel('corvel-isle'));
        await page.waitForFunction(() => Game.mode === 'play' && Game.level.id === 'corvel-isle', null, { timeout: 60000 });
        check(await waitCue('raid'), 'Corvel: "raid" plays');
        report.raid = { state: await state(), rms: await listen() };
        const boss = await page.evaluate(() => {   // put the player beside the island's boss and wake it
          const p = Game.player, named = Game.level.story && Game.level.story.boss;
          let e = Game.enemies.find(x => x.alive() && (x.isBoss() || x.baseDef.id === named));
          if (!e) return 'none of ' + Game.enemies.map(x => `${x.def.id}${x.isBoss() ? '*' : ''}`).join(',');
          p.x = e.x + 6; p.z = e.z; e.wake(p); return e.def.name || e.def.id;
        });
        check(!/^none/.test(boss), `Corvel has its boss (${boss})`);
        check(await waitCue('boss', 20000), 'next to the awake boss: "boss" plays');
        report.boss = { state: await state(), rms: await listen() };
        await page.screenshot({ path: path.join(out, 'corvel-boss-desktop.jpg'), quality: 80 });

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
