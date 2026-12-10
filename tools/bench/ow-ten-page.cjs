'use strict';
// The first ten minutes on the real page: the built game in a browser, the new-player bot playing from a fresh save,
// the sim at its own speed (sped up, the camera's springs fall behind and the frames lie: the first review judged a hero drawn far off and half hidden). Needs `npm run build` first.
//   node tools/bench/ow-ten-page.cjs [--minutes 3] [--speed 1] [--every 30] [--out .scratch/ow-ten-page] [--gpu]
//                                    [--phone]
// Writes <out>/report.json (load time, console errors, the camera's numbers, frame times, what happened when) and
// <out>/sheet.jpg (a contact sheet: a frame every `--every` game seconds, plus a burst in the first fight), and the
// frames themselves. The reviewer (docs/open-world/reviewer.md) judges from these.
// A browser at full CPU for the whole run: at most once per release, in the cloud container (AGENTS.md, Bench budget).
// Frame times are meaningful only with a GPU (--gpu on the laptop); headless here runs SwiftShader.
const fs = require('node:fs'), path = require('node:path');
const { chromium, devices } = require('playwright');
const { createServer } = require('../../server/index.cjs');
const root = path.resolve(__dirname, '../..');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const MINUTES = Number(opt('minutes', 3)), SPEED = Number(opt('speed', 1)), EVERY = Number(opt('every', 30));
const PHONE = args.includes('--phone');
const out = path.resolve(root, opt('out', PHONE ? '.scratch/ow-ten-phone' : '.scratch/ow-ten-page'));
const GL = args.includes('--gpu') ? ['--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

// Thumbs on the glass: the left stick held forward, a drag on the right half, taps on attack and dodge. What moved, turned
// and was pressed, read back from the page (window.__ow).
async function touchDrive(ctx, page) {
  const cdp = await ctx.newCDPSession(page);
  const vp = page.viewportSize(), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  const at = () => page.evaluate(() => ({ x: window.__ow.x, z: window.__ow.z, yaw: window.__ow.yaw, ...window.__ow.touch, shown: !document.getElementById('ow-touch').hidden }));
  const before = await at();
  const sx = Math.round(vp.width * 0.18), sy = Math.round(vp.height * 0.7);
  await touch('touchStart', [{ x: sx, y: sy, id: 1 }]);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', [{ x: sx, y: sy - i * 10, id: 1 }]); await page.waitForTimeout(16); }
  await page.waitForTimeout(1800);
  await touch('touchEnd', []);
  const walked = await at();
  const lx = Math.round(vp.width * 0.6), ly = Math.round(vp.height * 0.4);
  await touch('touchStart', [{ x: lx, y: ly, id: 2 }]);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', [{ x: lx - i * 15, y: ly, id: 2 }]); await page.waitForTimeout(16); }
  await touch('touchEnd', []);
  await page.waitForTimeout(200);
  const turned = await at();
  const centre = sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width) }; }, sel);
  const btns = {};
  for (const id of ['attack', 'counter', 'dodge', 'stun', 'jump', 'execute', 'blast', 'pause']) btns[id] = await centre('.tp-' + id);
  for (const id of ['attack', 'attack', 'dodge', 'attack']) {
    await touch('touchStart', [{ x: btns[id].x, y: btns[id].y, id: 3 }]); await page.waitForTimeout(60); await touch('touchEnd', []); await page.waitForTimeout(350);
  }
  // the menu opens from its button and closes from Resume, by touch
  await touch('touchStart', [{ x: btns.pause.x, y: btns.pause.y, id: 4 }]); await touch('touchEnd', []); await page.waitForTimeout(200);
  const menu = await page.evaluate(() => document.getElementById('ow-pause').classList.contains('on'));
  await page.tap('#ow-resume'); await page.waitForTimeout(200);
  const closed = await page.evaluate(() => !document.getElementById('ow-pause').classList.contains('on'));
  const after = await at();
  await cdp.detach();
  // every button inside the screen and big enough for a thumb (44 px, the platforms' minimum)
  const fit = Object.values(btns).every(b => b.x > 0 && b.y > 0 && b.x < vp.width && b.y < vp.height && b.w >= 44);
  const t = {
    shown: before.shown, walkedM: +Math.hypot(walked.x - before.x, walked.z - before.z).toFixed(2), turnedRad: +Math.abs(turned.yaw - walked.yaw).toFixed(3),
    presses: after.presses - before.presses, menu: menu && closed, buttonsFit: fit,
  };
  t.ok = t.shown && t.walkedM > 2 && t.turnedRad > 0.3 && t.presses >= 4 && t.menu && t.buttonsFit;
  return t;
}

(async () => {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  if (!fs.existsSync(path.join(root, 'dist/open-world.html'))) throw new Error('npm run build first');
  const app = createServer({ replayDir: null });
  await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const browser = await chromium.launch({ args: GL, executablePath: process.env.ARENA_CHROMIUM || undefined });
  const report = { at: new Date().toISOString(), minutes: MINUTES, speed: SPEED, phone: PHONE, errors: [], warnings: [], loadMs: null, navMs: null, frames: [], cam: null, fps: null, events: {} };
  try {
    const ctx = await browser.newContext(PHONE ? { ...devices['Pixel 7 landscape'] } : { viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => report.errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); else if (m.type() === 'warning') report.warnings.push(m.text()); });
    const t0 = Date.now();
    await page.goto(`${base}/open-world.html?fresh`);
    await page.waitForFunction(() => window.__ow && window.__ow.ready, null, { timeout: 120000 });
    report.navMs = Date.now() - t0;
    report.loadMs = await page.evaluate(() => window.__ow.loadMs);
    // the phone: a person's thumbs first, through real touch events (the stick, the camera drag, the buttons), then the bot
    if (PHONE) report.touch = await touchDrive(ctx, page);
    await page.evaluate(([s]) => { window.__ow.log = []; window.__ow.bot(true, 'new', 0.6); window.__ow.speed(s); window.__ow.resetFrames(); }, [SPEED]);
    const shots = [];
    const gameT = () => page.evaluate(() => (window.__ow.simSteps || 0) / 60);
    const start = await gameT();
    let next = 0, burst = false;
    const shot = async (label) => {
      const t = (await gameT()) - start, file = `f${String(shots.length).padStart(3, '0')}.jpg`;
      const goal = await page.evaluate(() => document.getElementById('ow-goal')?.textContent || '');
      await page.screenshot({ path: path.join(out, file), type: 'jpeg', quality: 70 });
      shots.push({ file, t: Math.round(t), label, goal });
    };
    for (;;) {
      const t = (await gameT()) - start;
      if (t >= MINUTES * 60) break;
      if (t >= next) { await shot(''); next += EVERY; }
      if (!burst) {
        const fighting = await page.evaluate(() => (window.__ow.log || []).some(e => e[1] === 'hit'));
        if (fighting) { burst = true; for (let i = 0; i < 4; i++) { await shot('first fight'); await page.waitForTimeout(250 / SPEED * 4); } }
      }
      await page.waitForTimeout(400);
    }
    await shot('end');
    const st = await page.evaluate(() => ({ cam: window.__ow.cam, frames: window.__ow.frames.slice(), log: window.__ow.log, level: window.__ow.level, island: window.__ow.island }));
    const ms = st.frames.filter(x => x > 0).sort((a, b) => a - b);
    report.fps = ms.length ? { frames: ms.length, mean: +(1000 / (ms.reduce((s, x) => s + x, 0) / ms.length)).toFixed(1), low1: +(1000 / ms[Math.floor(ms.length * 0.99)]).toFixed(1), worstMs: Math.round(ms[ms.length - 1]) } : null;
    const c = st.cam;
    report.cam = { frames: c.frames, blockedShare: +(c.blocked / Math.max(1, c.frames)).toFixed(4), blockedMostS: +c.blockedMost.toFixed(2), maxJumpM: +c.maxJump.toFixed(2), closeShare: +(c.close / Math.max(1, c.frames)).toFixed(4), frontShare: +((c.front || 0) / Math.max(1, c.running || 0)).toFixed(4), frontMostS: +(c.frontMost || 0).toFixed(2), maxJumpAt: +(c.maxJumpAt || 0).toFixed(1), maxJumpSail: !!c.maxJumpSail, maxJumpWhy: c.maxJumpWhy || '' };
    for (const [, type] of st.log) report.events[type] = (report.events[type] || 0) + 1;
    report.end = { level: st.level, island: st.island };
    report.frames = shots;
    // the contact sheet, laid out by the browser itself
    const cols = PHONE ? 4 : 5, w = 320, h = PHONE ? 148 : 180;
    const html = `<html><body style="margin:0;background:#111;font:12px sans-serif;color:#ddd;width:${cols * w}px">` +
      `<div style="padding:6px">ow-ten ${PHONE ? 'phone' : 'page'} · ${report.at.slice(0, 16)} · load ${report.loadMs} ms · errors ${report.errors.length} · camera hidden ${(report.cam.blockedShare * 100).toFixed(1)}% (longest ${report.cam.blockedMostS} s), biggest jump ${report.cam.maxJumpM} m</div>` +
      `<div style="display:flex;flex-wrap:wrap">` + shots.map(s => `<div style="width:${w}px;position:relative"><img src="file://${path.join(out, s.file)}" style="width:${w}px;height:${h}px;object-fit:cover;display:block">` +
      `<div style="position:absolute;left:0;top:0;background:#000a;padding:2px 4px">${s.t}s ${s.label}</div><div style="position:absolute;left:0;bottom:0;right:0;background:#000a;padding:2px 4px;white-space:nowrap;overflow:hidden">${s.goal.replace(/</g, '')}</div></div>`).join('') + '</div></body></html>';
    fs.writeFileSync(path.join(out, 'sheet.html'), html);
    const sp = await browser.newPage({ viewport: { width: cols * w, height: 400 } });
    await sp.goto('file://' + path.join(out, 'sheet.html'));
    await sp.screenshot({ path: path.join(out, 'sheet.jpg'), type: 'jpeg', quality: 80, fullPage: true });
  } finally { await browser.close(); app.server.close(); }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`ow-ten-page${PHONE ? ' (phone)' : ''}: load ${report.loadMs} ms (page ${report.navMs} ms), console errors ${report.errors.length}, frames ${report.frames.length}`);
  console.log(`  camera: player hidden ${(report.cam.blockedShare * 100).toFixed(2)}% of frames (longest ${report.cam.blockedMostS} s), biggest jump ${report.cam.maxJumpM} m, too close ${(report.cam.closeShare * 100).toFixed(2)}%, facing the lens ${(report.cam.frontShare * 100).toFixed(1)}% of running (longest ${report.cam.frontMostS} s); biggest jump at ${report.cam.maxJumpAt} s: ${report.cam.maxJumpWhy}`);
  console.log(`  fps ${report.fps && report.fps.mean} (1% low ${report.fps && report.fps.low1}); ended level ${report.end.level} on ${report.end.island}; events ${JSON.stringify(report.events)}`);
  if (report.touch) console.log(`  touch: ${report.touch.ok ? 'ok' : 'FAILED'} ${JSON.stringify(report.touch)}`);
  for (const e of report.errors.slice(0, 5)) console.log('  error: ' + e.slice(0, 200));
  console.log(`  ${path.relative(root, path.join(out, 'sheet.jpg'))}`);
})().catch(e => { console.error(e); process.exit(2); });
