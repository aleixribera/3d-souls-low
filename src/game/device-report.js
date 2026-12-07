// Moved from js/device-report.js by tools/migrate/to-modules.mjs.
import { VERSION } from './config.js';
import { ArenaNet } from './net-protocol.js';
import { graphicsPreset, settings } from './input.js';
import { renderer } from './scene.js';
import { Game } from './game.js';
import { storyRun } from './story-run.js';
import { multiplayer } from './multiplayer.js';
import { appShell } from './app-shell.js';
import { touch } from './touch.js';
import { late } from './late.js';
// ============================================================================
// The phone's device report (PLAN.md item 9d, "Real-device numbers")
// ============================================================================
// Live debugging an iPhone needs a Mac, so a phone playing the game tells the home server how it runs: frame rate in
// play (average, 1% low, the worst frame), the graphics preset and GPU, errors, the OS version, home screen or browser,
// screen and safe-area insets. server/devices.cjs keeps them; the loop reads them with `node tools/devices.cjs`.
// - Only a phone (js/app-shell.js `phone()`), only from a page the server served (not a file, not the replay door), and
//   nothing that names the player: `session` is a random id for this page load.
// - Sent after every ArenaNet.config.device.every s of play, and once more when the page goes if it has played
//   `minPlay` s since; frames count only while a fight is in play and the page is shown.
// - Frame times go into a fixed histogram (no allocation per frame, AGENTS.md rule 9).
const deviceReport = (() => {
  const D = ArenaNet.config.device;
  const BINS = 101;   // whole milliseconds 0..99, and 100+ ms
  const hist = new Uint32Array(BINS);
  const session = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 16);
  const errors = [];
  let gpu = null, errorCount = 0, frames = 0, playTime = 0, worst = 0, last = 0, seq = 0, mode = 'menu', on = false, busy = false;
  // The graphics chip's name, lower case ('' when the browser hides it).
  function gpuName() {
    try {
      const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
      return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
    } catch (e) { return ''; }
  }
  const served = /^https?:$/.test(location.protocol) && !document.querySelector('meta[name="arena-replay"]');

  function noteError(message, where) {
    errorCount++;
    const line = String(message || 'error').slice(0, 160) + (where ? ` (${where})` : '');
    if (errors.length < D.errors && !errors.includes(line)) errors.push(line);
  }
  const at = (file, line) => file ? `${String(file).split('/').pop().split('?')[0]}:${line || 0}` : '';
  window.addEventListener('error', ev => noteError(ev.message, at(ev.filename, ev.lineno)));
  window.addEventListener('unhandledrejection', ev => noteError('Unhandled: ' + (ev.reason?.message || ev.reason)));

  // What is being played, in the report's words.
  function currentMode() {
    if (typeof multiplayer !== 'undefined' && multiplayer.active()) return 'rush';
    if (typeof storyRun !== 'undefined' && storyRun.active()) return 'story';
    return Game.kind === 'level' ? 'level' : 'practice';
  }
  // The OS and its version from the user agent ("iOS 18.2", "Android 14"); iPadOS asks as a Mac.
  function osName() {
    const ua = navigator.userAgent;
    let m = ua.match(/(?:iPhone|CPU) OS (\d+)[_.](\d+)/);
    if (m) return `iOS ${m[1]}.${m[2]}`;
    if ((m = ua.match(/Android (\d+(?:\.\d+)?)/))) return `Android ${m[1]}`;
    if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1 && (m = ua.match(/Version\/(\d+\.\d+)/))) return `iPadOS ${m[1]}`;
    return null;
  }

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = now - last; last = now;
    const playing = on && typeof Game !== 'undefined' && Game.mode === 'play' && !document.hidden && !(Game.loading > 0) && !Game.pendingLoad;
    if (!playing || dt <= 0 || dt > 2000) return;   // a gap over 2 s is a stall or a tab come back, not a frame
    hist[Math.min(BINS - 1, Math.floor(dt))]++;
    frames++; playTime += dt / 1000; if (dt > worst) worst = dt;
    mode = currentMode();
    if (playTime >= D.every) send(false);
  }

  // The frame rate a fraction `p` of frames reach or beat: the frame time at that rank, as frames per second.
  function rate(p) {
    let need = Math.ceil(frames * p), seen = 0;
    for (let i = 0; i < BINS; i++) { seen += hist[i]; if (seen >= need) return 1000 / (i + 0.5); }
    return 0;
  }
  function report() {
    const vv = window.visualViewport, ins = appShell.inset;
    return {
      session, seq, version: VERSION, build: document.querySelector('meta[name="arena-build"]')?.content || null,
      os: osName(), ua: navigator.userAgent.slice(0, 240), standalone: appShell.standalone, touch: touch.enabled,
      preset: graphicsPreset(), graphics: settings.graphics, gpu: gpu || (gpu = gpuName() || null),
      cores: navigator.hardwareConcurrency || 0, memory: navigator.deviceMemory || 0,
      screen: { w: screen.width, h: screen.height, dpr: window.devicePixelRatio || 1 },
      viewport: { w: Math.round(vv ? vv.width : innerWidth), h: Math.round(vv ? vv.height : innerHeight) },
      insets: { t: ins.t, r: ins.r, b: ins.b, l: ins.l }, mode, play: playTime,
      fps: { avg: frames / playTime, low: rate(0.99), worst, frames }, errorCount, errors: errors.slice(),
    };
  }
  // One report of the play since the last; `leaving`: the page is going, so the request must outlive it.
  function send(leaving) {
    if (busy || seq >= D.perPage || playTime < (leaving ? D.minPlay : D.every)) return null;
    const body = report();
    seq++; hist.fill(0); frames = 0; playTime = 0; worst = 0; errors.length = 0; errorCount = 0;
    busy = !leaving;
    return fetch(D.path, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(r => r.status, () => 0).finally(() => { if (!leaving) busy = false; });
  }
  addEventListener('pagehide', () => send(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) send(true); });

  // `force`: report from this page whatever it runs on (tools/device-report-check.cjs).
  function start(force = false) {
    if (on || !served || !(force || appShell.phone())) return;
    on = true; last = performance.now(); requestAnimationFrame(tick);
  }
  start(/[?&]report\b/.test(location.search));
  return { start, send, report, get on() { return on; }, get playTime() { return playTime; }, session };
})();

late.register({ get deviceReport() { return deviceReport; } });
export { deviceReport };
