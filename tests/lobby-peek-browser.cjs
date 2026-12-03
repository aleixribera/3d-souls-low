'use strict';
// The title screen's online card (v7.19.0): it reads /api/lobby while the title shows, so a friend who opens the link
// sees that others are playing right now, and what. Polls only on the title. Boss Rush tries the lobby; Play in private
// is the lobby screen's big button only once a join fails, and a quiet footer entry while the lobby answers (VISION,
// 2026-11-21), gone while a run is on.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('./browser.cjs');
const { createServer } = require('../server/index.cjs');
(async () => {
  const app = createServer({ dev: true }), errors = [];
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const url = `http://127.0.0.1:${app.server.address().port}/combat-arena-3d.html`;
  fs.mkdirSync('.scratch/lobby-peek', { recursive: true });
  async function open(name, viewport = { width: 1280, height: 720 }) {
    const page = await browser.newPage({ viewport });
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(name => {
      localStorage.setItem('combat-arena-3d.settings', JSON.stringify({ graphics: 'bare', volume: 0 }));
      localStorage.setItem('combatArena.onlineName', name); localStorage.setItem('combatArena.sparring', JSON.stringify({ done: true }));
    }, name);
    await page.goto(url);
    await page.waitForFunction(() => window.__arenaReady, null, { timeout: 120000 });
    await page.evaluate(() => { CONFIG.titleLobby.interval = 0.3; multiplayer.peek(); });
    return page;
  }
  const badge = page => page.locator('#menuDesc');   // the chosen mode's line: Boss Rush's says who is in the lobby
  const card = page => page.locator('#menuList .title-lead');
  try {
    const a = await open('Ash');
    await a.waitForFunction(() => multiplayer.lobby.state === 'online');
    assert.equal(await badge(a).first().textContent(), '', 'nobody inside: no line (Aleix: no unnecessary subtext)');
    assert.equal(await a.evaluate(() => [Game.menuItems[0].name, Game.menuItems[1].name, Game.selected].join()), 'Boss Rush,Story,0', 'Boss Rush leads the title');
    // A friend joins and starts a run: the line says so, without the title being touched.
    const b = await open('Birch');
    await card(b).click();
    await b.waitForFunction(() => multiplayer.connected);
    await a.waitForFunction(() => /1 playing online now/.test(document.querySelector('#menuDesc').textContent));
    assert.equal(await a.evaluate(() => Game.menuItems[0].lobbyState), 'live');
    // The lobby answers: no big private button, only the footer's quiet entry, at desktop and phone width; it plays alone.
    const quiet = async page => assert.deepEqual(await page.evaluate(() => ['lobbyPrivate', 'lobbyAlone'].map(id => !document.getElementById(id).hidden)), [false, true], 'reachable: Play in private only under More');
    await quiet(b);
    await b.screenshot({ path: '.scratch/lobby-peek/lobby-reachable-desktop.png' });
    const d = await open('Dune', { width: 390, height: 844 });
    await card(d).click();
    await d.waitForFunction(() => multiplayer.connected && !multiplayer.alone);
    await quiet(d);
    assert.ok(await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the lobby fits a phone');
    await d.screenshot({ path: '.scratch/lobby-peek/lobby-reachable-phone.png' });
    await d.locator('#lobbyMore').click(); await d.locator('#lobbyAlone').click();
    await d.waitForFunction(() => multiplayer.alone && multiplayer.connected && document.getElementById('publicLobby').classList.contains('hidden'), null, { timeout: 20000 });
    await d.close();
    await b.locator('#lobbyAdventure').selectOption('calling/weekly');
    await b.locator('#lobbyStart').click();
    await b.waitForFunction(() => !!multiplayer.info.session, null, { timeout: 15000 });
    await b.evaluate(() => multiplayer.show());
    assert.equal(await b.evaluate(() => document.getElementById('lobbyAlone').hidden), true, 'a run on: no way out to play alone but Leave');
    await b.evaluate(() => multiplayer.hide());
    await a.waitForFunction(() => /playing online now · Weekly/.test(document.querySelector('#menuDesc').textContent), null, { timeout: 15000 });
    await a.screenshot({ path: '.scratch/lobby-peek/title-live.png' });
    // Off the title it stops asking.
    let asked = 0;
    a.on('request', r => { if (r.url().endsWith('/api/lobby')) asked++; });
    await a.getByRole('button', { name: 'More', exact: true }).click();
    await a.waitForTimeout(1200);
    const offTitle = asked;
    assert.ok(offTitle <= 1, `no polling off the title (${offTitle})`);
    await a.evaluate(() => Game.showMenu('main'));
    await a.waitForTimeout(1200);
    assert.ok(asked > offTitle, 'polling resumes on the title');
    // The lobby stops answering: Boss Rush still tries it, and the failed join offers Play in private.
    await a.route('**/api/lobby', route => route.abort());
    await a.waitForFunction(() => multiplayer.lobby.state === 'offline');
    assert.equal(await badge(a).first().textContent(), '', 'the lobby unreachable: no line');
    await card(a).click();
    await a.locator('#lobbyPrivate').waitFor({ state: 'visible' });
    assert.equal(await a.evaluate(() => document.getElementById('lobbyAlone').hidden), true, 'unreachable: the big button, not the entry under More');
    await a.screenshot({ path: '.scratch/lobby-peek/lobby-failed.png' });
    await a.locator('#lobbyPrivate').click();
    await a.waitForFunction(() => multiplayer.connected && document.getElementById('publicLobby').classList.contains('hidden'), null, { timeout: 20000 });
    await a.unroute('**/api/lobby');
    // Phone width: both cards and the row fit without sideways scrolling.
    const phone = await open('Cedar', { width: 375, height: 667 });
    await phone.waitForFunction(() => multiplayer.lobby.state === 'online');
    const fit = await phone.evaluate(() => ({ scroll: document.documentElement.scrollWidth, boxes: [...document.querySelectorAll('#menuBox button')].map(b => b.getBoundingClientRect()).map(r => [r.left, r.right]) }));
    assert.ok(fit.scroll <= 375 && fit.boxes.every(([l, r]) => l >= 0 && r <= 375), `phone layout fits: ${JSON.stringify(fit)}`);
    await phone.screenshot({ path: '.scratch/lobby-peek/title-phone.png' });
    assert.deepEqual(errors, []);
    console.log('Lobby peek: title card count and run name, online-first focus, polling only on the title, Boss Rush joins in one click, private as the big button only when joining fails, else in the footer, and phone layout passed.');
  } finally { await browser.close(); await app.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
