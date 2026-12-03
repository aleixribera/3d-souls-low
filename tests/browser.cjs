'use strict';
// Every browser test gets Playwright from here, so its browser runs at the lowest priority (tests/low-priority.cjs).
// Edge's processes inherit the idle class from this one, but on Windows Chromium raises its GPU process (above normal)
// and its renderers (normal) as it starts them. So from the first launch, one watcher (itself at idle priority) puts
// every Edge process this test started back to Idle every three seconds, and stops with this process. Chromium sets a
// priority only when it starts a process, so a lowered one stays lowered. Local Windows runs only; CI is unchanged.
require('./low-priority.cjs');
const { spawn } = require('node:child_process');
const playwright = require('playwright');

const lowered = process.platform === 'win32' && !process.env.CI && process.env.ARENA_TEST_PRIORITY !== 'normal';
const WATCH = owner => `
while (Get-Process -Id ${owner} -ErrorAction SilentlyContinue) {
  $all = @(Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" -Property ProcessId, ParentProcessId)
  $tree = @($all | Where-Object { $_.ParentProcessId -eq ${owner} } | ForEach-Object { $_.ProcessId }); $grew = $tree.Count -gt 0
  while ($grew) { $grew = $false; foreach ($p in $all) { if ($tree -contains $p.ParentProcessId -and $tree -notcontains $p.ProcessId) { $tree += $p.ProcessId; $grew = $true } } }
  foreach ($id in $tree) { try { $q = Get-Process -Id $id -ErrorAction Stop; if ($q.PriorityClass -ne 'Idle') { $q.PriorityClass = 'Idle' } } catch {} }
  Start-Sleep -Seconds 3
}`;
let watcher = null;
function watch() {
  if (watcher) return;
  watcher = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', WATCH(process.pid)], { stdio: 'ignore', windowsHide: true });
  watcher.unref();
  process.once('exit', () => { try { watcher.kill(); } catch (e) { /* gone */ } });
}
const softwareGL = process.env.ARENA_SOFTWARE_GL === '1';
// A Linux test machine without Edge (the Fedora laptop that runs remote-test) uses Playwright's own Chromium instead.
const noEdge = process.platform === 'linux' && !require('node:fs').existsSync('/opt/microsoft/msedge/msedge');
// Headless Chromium on Linux draws with SwiftShader unless told to use the GPU. Off CI, a machine with a render node
// (the Fedora laptop's Intel GPU) draws on it instead: Garden Defense's boot went from 54-80 s to 14 s. CI and
// ARENA_SOFTWARE_GL=1 stay on SwiftShader; ARENA_GL=software|gpu forces either.
const gpuGL = !softwareGL && (process.env.ARENA_GL ? process.env.ARENA_GL === 'gpu'
  : process.platform === 'linux' && !process.env.CI && require('node:fs').existsSync('/dev/dri/renderD128'));
const GPU_ARGS = ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
// A page's load (every game script run) on CI's software GL, beside another page drawing a fight, passed Playwright's
// default 30 s: reconnect-browser's reload and calling-browser's second player failed on it while every check they
// make held (main, 2026-12-03, runs 47118448904, 47118727585, 47122444780). Each test's own ready wait (120 s and
// more) is the real gate, so navigation gets as long here, for every browser test at once.
const NAV_TIMEOUT = 120000;
// ARENA_FAST=<n> (2-16): the game's clock runs n times as fast once the page is ready (Game.timeScale, more fixed
// steps a frame), and so does this script's: Date.now and page.waitForTimeout count game time, so a tool's walks,
// fight limits and pauses keep their meaning with no change to the tool. A scripted whole-level play goes 8x without
// a dropped step (headless Edge drew Corvel at 46-53 fps at 1x, 4x and 8x, the simulation 0.97x, 3.97x and 7.99x of
// real time, coach 249). Videos, clip timings, frame rates and anything a judge watches are off: those runs
// stay at 1x, once per item. Story and solo plays only: Boss Rush alone ticks its host at real time (js/alone.js).
const FAST = Math.min(16, Math.max(1, Math.floor(Number(process.env.ARENA_FAST)) || 1));
if (FAST > 1) {
  const realNow = Date.now, start = realNow();
  Date.now = () => Math.round(start + (realNow() - start) * FAST);
  console.log(`ARENA_FAST=${FAST}: the game and this script's clock run ${FAST}x; no video, clip or frame rate from this run is for judging`);
}
const fastPage = page => {
  if (FAST <= 1 || page.__fast) return page;
  const wait = page.waitForTimeout.bind(page);
  page.waitForTimeout = ms => wait(ms / FAST);
  page.__fast = true;
  return page;
};
const fastContext = context => {
  if (FAST <= 1 || context.__fast) return context;
  context.__fast = true;
  context.addInitScript(n => {   // Game and CONFIG are lexical globals, not on window
    const set = () => {
      if (window.__arenaReady && typeof Game !== 'undefined' && typeof CONFIG !== 'undefined') { Game.timeScale = n; CONFIG.maxSteps = Math.max(CONFIG.maxSteps, 5 * n); }
      else setTimeout(set, 50);
    };
    set();
  }, FAST);
  context.on('page', fastPage);
  const newPage = context.newPage.bind(context);
  context.newPage = async (...a) => fastPage(await newPage(...a));
  return context;
};
const navTimeout = context => { context.setDefaultNavigationTimeout(NAV_TIMEOUT); return fastContext(context); };
const launch = playwright.chromium.launch.bind(playwright.chromium);
playwright.chromium.launch = async (options = {}) => {
  const args = softwareGL ? [...new Set([...(options.args || []), '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])]
    : gpuGL ? [...new Set([...(options.args || []).filter(a => !/^--use-angle=/.test(a)), ...GPU_ARGS])] : options.args;
  const { channel, ...rest } = options;
  const browser = await launch({ ...rest, ...(noEdge && channel === 'msedge' ? {} : { channel }), args });
  if (lowered) watch();
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (...a) => navTimeout(await newContext(...a));
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (...a) => { const page = await newPage(...a); navTimeout(page.context()); return fastPage(page); };
  return browser;
};
module.exports = playwright;
