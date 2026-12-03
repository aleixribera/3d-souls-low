'use strict';
// Rush's screens against Aleix's rules (PLAN R4), in one headless Edge, frames into docs/scorecard/now/:
//   rush-intro-desktop / -phone   the run's first card (the loading card in the one type system)
//   weekly-held-desktop / -phone  a Weekly Run fight holding four abilities without a key (one at level 3, one at 2) and
//                                 a summon on its key; the phone held sideways with its touch controls on
//   rush-party-desktop            a two-player Boss Rush fight: the party's rows, no title over them
//   area-mark-desktop / -phone    a boss winding up a ground area attack: the mark's own colour beside the blade's red
// It also fails (exit 1) on what the rule book checks in code: any fight or card text drawn under 12 px on the screen
// (TYP-01), a title over a HUD panel (TYP-05), the party list shown to a player alone.
// Usage: node tools/rush-hud-check.cjs [intro|held|party|mark ...]   (no part = all). Run it through tools/browser-lock.cjs.
require('../tests/low-priority.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('../tests/browser.cjs');
const { createServer } = require('../server/index.cjs');

const out = path.join(__dirname, '..', 'docs', 'scorecard', 'now');
const parts = process.argv.slice(2), want = p => !parts.length || parts.includes(p);
const shot = (page, name) => page.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 70 });
const SIZES = [[1280, 720, 'desktop'], [844, 390, 'phone']];
const failures = [];
const fail = msg => { failures.push(msg); console.log('FAIL', msg); };

// Every visible text under `roots` drawn under `min` px on the screen (its font size times the scale it is drawn at).
function smallText([roots, min]) {
  const found = [];
  for (const root of roots.map(s => document.querySelector(s)).filter(Boolean)) {
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !el.offsetWidth) continue;
      const px = parseFloat(getComputedStyle(el).fontSize) * (el.closest('#stage') ? hud.scale : 1);   // the stage draws at --u
      if (px < min - 0.05) found.push(`${el.id ? '#' + el.id : el.className || el.tagName} "${el.textContent.trim().slice(0, 24)}" ${px.toFixed(1)}px`);
    }
  }
  return found;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'rush-hud-')), boardFile = path.join(dir, 'board.json');
  const app = createServer({ dev: true, boardFile }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const errors = [];
  const open = async (w, h, tag, name = 'Wanderer', hash = '') => {
    const page = await browser.newPage({ viewport: { width: w, height: h }, ...(tag === 'phone' ? { isMobile: true, hasTouch: true } : {}) });
    page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
    await page.addInitScript(name => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'normal', volume: 0, lessons: false }));
      localStorage.setItem('combatArena.onlineName', name);
    }, name);
    await page.goto(url + hash); await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    if (tag === 'phone') await page.evaluate(() => touch.enable(true));   // a phone's own controls, as a first touch turns them on
    return page;
  };
  const joinLobby = async page => {
    await page.evaluate(() => multiplayer.join());
    await page.waitForFunction(() => !document.getElementById('lobbyLeader').hidden || multiplayer.info.connected, null, { timeout: 30000 });
    await page.waitForTimeout(800);
  };
  const choose = (page, id) => page.evaluate(id => { const s = document.getElementById('lobbyAdventure'); s.value = id; s.dispatchEvent(new Event('change', { bubbles: true })); }, id);
  const pickFirst = async page => {
    if (await page.locator('#abilityConfirm').waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false)) {
      await page.evaluate(() => document.querySelector('button.bcard').click());
      await page.evaluate(() => document.getElementById('abilityConfirm').click());
      await page.locator('#abilityConfirm').waitFor({ state: 'hidden', timeout: 15000 });
    }
  };
  const check = async (page, label, roots, min = 12) => {
    const small = await page.evaluate(smallText, [roots, min]);
    if (small.length) fail(`${label}: text under ${min}px: ${small.join('; ')}`); else console.log('ok', label, `no text under ${min}px`);
  };
  try {
    for (const [w, h, tag] of SIZES) {
      if (!want('intro') && !want('held')) break;
      const page = await open(w, h, tag);
      await joinLobby(page); await choose(page, 'calling/weekly');
      await page.evaluate(() => document.getElementById('lobbyStart').click());
      // The run's first card, held still for its frame.
      await page.waitForFunction(() => document.getElementById('loading').classList.contains('show') && document.getElementById('loadName').textContent, null, { timeout: 60000 });
      if (want('intro')) {
        await shot(page, `rush-intro-${tag}`);
        await check(page, `intro ${tag}`, ['#loading']);
        const name = await page.evaluate(() => document.getElementById('loadName').textContent);
        if (/^Duel:/.test(name)) fail(`intro ${tag}: Practice's "Duel:" on the run's card (${name})`);
        if (tag === 'phone' && await page.evaluate(() => document.getElementById('loadPad').checkVisibility())) fail('intro phone: the controller note on a phone');
        console.log('intro', tag, JSON.stringify(name));
      }
      await page.waitForFunction(() => multiplayer.info.ready && multiplayer.info.receivedFrames > 2, null, { timeout: 90000 });
      await page.waitForTimeout(1500); await pickFirst(page);
      if (want('held')) {
        await page.evaluate(() => Game.player.grantAbilities(['keen-edge', 'keen-edge', 'keen-edge', 'iron-blood', 'light-step', 'light-step', 'spark-step', 'grave-hound']));
        await page.evaluate(() => { hud.controlsTipsTimer = CONFIG.hud.controlsTipsTime; });   // the controls panel, as a first fight shows it
        await page.keyboard.down('w'); await page.waitForTimeout(600); await page.keyboard.up('w');
        if (tag === 'phone') await page.evaluate(() => touch.enable(true));   // the key press above turned the touch controls off
        await page.waitForTimeout(2500);
        await shot(page, `weekly-held-${tag}`);
        await check(page, `fight ${tag}`, ['#hud', '#onlineParty', '#touchPad']);
        const titles = await page.evaluate(() => document.querySelectorAll('.hud-tip .title, #onlineAlive .alive-title, #onlineCurrentLevel').length);
        if (titles) fail(`fight ${tag}: ${titles} title(s) over a HUD panel`);
        if (await page.evaluate(() => !document.getElementById('onlineParty').hidden)) fail(`fight ${tag}: the party list shown to a player alone`);
        const held = await page.evaluate(() => [...document.querySelectorAll('#pHeld .pheld')].map(t => {
          const r = t.getBoundingClientRect(), b = t.querySelector('b');
          return `${t.dataset.id}${b ? b.textContent : ''}@${Math.round(r.width)}px` + (b ? `/${(parseFloat(getComputedStyle(b).fontSize) * hud.scale).toFixed(1)}px` : '');
        }).join(' '));
        console.log('held', tag, held);
      }
      await page.close();
    }
    if (want('party')) {
      const a = await open(1280, 720, 'desktop'), b = await open(960, 540, 'desktop', 'Tarnished');
      await joinLobby(a); await joinLobby(b);   // Boss Rush, the lobby's first mode
      await a.evaluate(() => document.getElementById('lobbyStart').click());
      for (const p of [a, b]) await p.waitForFunction(() => multiplayer.info.ready && multiplayer.info.receivedFrames > 2, null, { timeout: 90000 });
      await Promise.all([pickFirst(a), pickFirst(b)]);
      await a.waitForTimeout(2500);
      await shot(a, 'rush-party-desktop');
      if (await a.evaluate(() => document.getElementById('onlineParty').hidden)) fail('party: the list hidden with two players');
      await check(a, 'party desktop', ['#onlineParty']);
      console.log('party', await a.evaluate(() => document.getElementById('onlineParty').innerText.replace(/\s+/g, ' ')));
      await a.close(); await b.close();
    }
    if (want('mark')) for (const [w, h, tag] of SIZES) {
      const page = await open(w, h, tag, 'Wanderer', '#dev');
      // A boss with a ground area attack, caught late in its wind-up from the side, the player out of its reach.
      const got = await page.evaluate(async () => {
        const pick = ENEMY_DEFS.filter(isBossDef).map(d => [d, (d.attacks || []).find(a => a.hits && a.hits.some((h, i) => !h.burrow && areaHit(a, i)) && !a.hits[0].leap)])
          .find(([d, a]) => a && d.id === 'pillagerCaptain') || ENEMY_DEFS.filter(isBossDef).map(d => [d, (d.attacks || []).find(a => a.hits && a.hits.some((h, i) => !h.burrow && areaHit(a, i)))]).find(([, a]) => a);
        Game.startFight(pick[0].id);
        while (!(Game.player && Game.loading <= 0)) await new Promise(r => setTimeout(r, 100));
        return [pick[0].id, pick[1].id];
      });
      await page.waitForTimeout(600);
      const caught = await page.evaluate(async ([id, attackId]) => {
        const e = Game.enemies[0], p = Game.player, a = e.def.attacks.find(x => x.id === attackId);
        Game.worldWaiting = false; p.maxHp = p.hp = 1e7; hud.healingTipState = 'done';
        const d = 6 + (e.def.scale || 1) * 2, yaw = (e.yaw ?? 0) + 0.7;
        p.x = e.x + Math.sin(yaw) * d; p.z = e.z + Math.cos(yaw) * d; p.yaw = Math.atan2(e.x - p.x, e.z - p.z); if (Game.cam) Game.cam.yaw = p.yaw;
        Game.setLock?.(e); e.yaw = Math.atan2(p.x - e.x, p.z - e.z) + 0.4; e.beginAttack(a);
        const i = a.hits.findIndex((h, k) => !h.burrow && areaHit(a, k));
        for (let t = 0; t < 400; t++) {
          await new Promise(r => requestAnimationFrame(r));
          if (e.hitIndex === i && e.state === ES.WINDUP && e.stateTime > a.hits[i].startup * 0.75) { for (const o of Game.enemies) o.step = function () {}; return true; }
          if (e.hitIndex > i || !e.attack) return false;
        }
        return false;
      }, got);
      await page.waitForTimeout(300);
      await shot(page, `area-mark-${tag}`);
      console.log('mark', tag, got.join(' '), caught ? 'caught in its wind-up' : '(not caught)');
      if (!caught) fail(`mark ${tag}: no wind-up caught`);
      await page.close();
    }
  } finally {
    await browser.close(); app.server.close(); app.lobby?.close?.(); fs.rmSync(dir, { recursive: true, force: true });
  }
  if (errors.length) fail('page errors: ' + errors.join(' | '));
  console.log(failures.length ? `${failures.length} FAILED` : 'ALL OK');
  process.exit(failures.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
