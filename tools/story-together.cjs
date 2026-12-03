'use strict';
// PLAN S7's check, in two real browsers: a friend joins Story as your crew and you clear a level together on the lobby's
// simulation. Browser A opens the Story menu (the frame's, js/story-run.js) and takes With friends; browser B, on a phone
// on its side, does the same and lands in A's level. Each room falls to blows both browsers claim beside the foes (the
// server range- and rate-checks them; their bars are cut low server-side so the walk takes seconds); B falls once and
// rises at the checkpoint while A stands; both see the result; B walks into a door and both go on to the next level.
//   node tools/browser-lock.cjs run <pass> -- node tools/story-together.cjs
// Out: docs/scorecard/now/story-together-*.jpg (menu, the start, the boss, the result on both, the next level).
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const LEVEL = 'story-greybox';
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const app = createServer({ dev: true, firstPick: false }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html#dev`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  const shot = async (page, name) => { await page.waitForTimeout(700); await page.screenshot({ path: path.join(out, `story-together-${name}.jpg`), type: 'jpeg', quality: 72 }); };
  async function open(name, width, height) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', e => errors.push(`${name}: ${e.message.slice(0, 200)}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${name}: ${m.text().slice(0, 200)}`); });
    await page.addInitScript(name => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.onlineName', name);
      localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    }, name);
    await page.goto(url); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    // The fixture: the frame's first level is the greybox (Corvel's is CONFIG's until S4 turns Story on).
    await page.evaluate(level => { CONFIG.storyRun.first = level; storyRun.erase(); storyRun.open(Game, 'tests'); }, LEVEL);
    return page;
  }
  const inLevel = (page, id) => page.waitForFunction(id => multiplayer.info.ready && multiplayer.info.remotes === 1 && Game.level && Game.level.id === id
    && storyRun.online && Game.loading <= 0, id, { timeout: 90000 });
  const sim = () => app.sim.inspect();
  const ids = new Map();   // page name -> its player id
  const serverPose = (name, x, z) => sim().players.some(q => q.id === ids.get(name) && Math.hypot(q.x - x, q.z - z) < 0.3);
  const until = async (test, ms, what) => { for (let t = 0; t < ms; t += 50) { if (test()) return; await new Promise(r => setTimeout(r, 50)); } throw new Error('Timed out: ' + what); };
  // Stand beside a foe, untouchable (this check is about the claims, not the dodging), and claim a light blow on it.
  async function strike(page, name, e) {
    const at = await page.evaluate(id => {
      const e = Game.enemies.find(q => q.netId === id), p = Game.player;
      p.invulnerable = () => true; p.x = e.x - (e.radius + 0.9); p.z = e.z; p.y = e.y; p.yaw = Math.PI / 2; p.vx = p.vz = 0;
      return { x: p.x, z: p.z };
    }, e.netId);
    await until(() => serverPose(name, at.x, at.z), 5000, `${name}'s pose beside ${e.netId}`);
    await page.evaluate(id => {
      const e = Game.enemies.find(q => q.netId === id), p = Game.player, a = PLAYER_DEF.moveset.attacks.light;
      p.hitbox = new Hitbox(p, a.box, makeStrike(a)); multiplayer.hit(e, makeStrike(a)); p.hitbox = null;
    }, e.netId);
  }
  async function clear(zone, pages) {
    for (let round = 0; ; round++) {
      const live = sim().Game.zones.find(z => z.id === zone).actors.filter(e => e.alive());
      if (!live.length) break;
      if (round > 30) throw new Error(`${zone} never fell`);
      for (const [i, e] of live.entries()) {
        e.hp = Math.min(e.hp, 1);
        const [page, name] = pages[i % 2];
        await strike(page, name, e);
        await until(() => !e.alive() || e.hp < 1, 3000, `the blow on ${e.netId}`);
      }
    }
    for (const [page] of pages) await page.waitForFunction(z => world.gates.find(g => g.id === z).open && storyRun.run.checkpoint === z, zone, { timeout: 10000 });
  }
  try {
    const a = await open('Aleix', 1280, 720);
    await shot(a, 'menu-desktop');
    await a.getByRole('button', { name: /With friends/ }).click();
    await a.waitForFunction(() => multiplayer.story && multiplayer.info.self === multiplayer.info.leader, null, { timeout: 30000 });
    const b = await open('Friend', 844, 390);
    await shot(b, 'menu-phone');
    await b.getByRole('button', { name: /With friends/ }).click();
    await inLevel(a, LEVEL); await inLevel(b, LEVEL);
    const pages = [[a, 'Aleix'], [b, 'Friend']];
    for (const [page, name] of pages) ids.set(name, await page.evaluate(() => multiplayer.info.self));
    await shot(a, 'start-desktop');
    console.log('B joined A\'s Story level from the Story menu; both are in it, each drawing the other.');

    await clear('gb-pair', pages);
    // B falls while A stands: B rises at the checkpoint on its own, flasks full; the level goes on for A.
    const epoch = await a.evaluate(() => multiplayer.info.session.epoch);
    await b.evaluate(() => { delete Game.player.invulnerable; Game.player.hp = 0; Game.player.die(); });
    await b.waitForFunction(() => Game.player.alive() && Math.hypot(Game.player.x - Game.spawn.x, Game.player.z - Game.spawn.z) < 0.5, null, { timeout: 15000 });
    assert.equal(await a.evaluate(() => multiplayer.info.session.epoch), epoch, 'one fall restarts nothing');
    console.log('The first room fell to both; B fell and rose at its checkpoint while A played on.');

    await clear('gb-group', pages);
    // Both beside the Captain for a look at the fight, then he falls too.
    const captain = sim().Game.zones.find(z => z.id === 'gb-boss').actors[0];
    for (const [page, name] of pages) await strike(page, name, captain);
    await a.waitForTimeout(1200); await shot(a, 'boss-desktop');
    await clear('gb-boss', pages);
    for (const [page] of pages) await page.waitForFunction(() => storyResult.open, null, { timeout: 20000 });
    for (const [page, name] of pages) assert.ok(await page.evaluate(() => storyResult.open && storyRun.run.result.time > 5), `${name}'s result keeps the visit's time`);
    await shot(a, 'result-desktop'); await shot(b, 'result-phone');
    console.log('The party cleared the greybox together; both see the result.');

    for (const [page] of pages) await page.evaluate(() => storyResult.close());
    await b.evaluate(() => { const d = Game.level.story.doors.find(d => d.id === 'gb-door-b'), [x0, x1, z0, z1] = d.trigger, p = Game.player; p.x = (x0 + x1) / 2; p.z = (z0 + z1) / 2; });
    await inLevel(a, 'story-greybox-b'); await inLevel(b, 'story-greybox-b');
    await shot(b, 'next-phone');
    console.log('B took a door; both went on to the second level.');
    if (errors.length) throw new Error(errors.join('\n'));
  } finally { await browser.close(); app.server.close(); }
  console.log('Story together: docs/scorecard/now/story-together-*.jpg');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
