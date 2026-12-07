// Moved from js/boot.js by tools/migrate/to-modules.mjs.
import { rand } from './helpers.js';
import { CONFIG, VERSION } from './config.js';
import { terrainFor } from './terrain.js';
import { ITEMS, PLAYER_DEF } from './data/player.js';
import { LESSONS } from './data/lessons.js';
import { TEST_DEFS } from './data/test-enemies.js';
import { SPARRING_DRILLS } from './data/sparring.js';
import { ENEMY_BY_ID, ENEMY_DEFS } from './data/enemies.js';
import { ARENA } from './levels/arena.js';
import { TEST_HEIGHTS } from './levels/test-heights.js';
import { TEST_COURTYARD } from './levels/test-courtyard.js';
import { TEST_MIXED } from './levels/test-mixed.js';
import { TEST_TOWN } from './levels/test-town.js';
import { ALL_LEVELS, TEST_LEVELS } from './data/levels.js';
import { ES, PS } from './states.js';
import { validateData } from './validate.js';
import { GAME_CODES, MENU_KEYS, SYSTEM_KEYS, input, settings, usingPad } from './input.js';
import { gamepad } from './gamepad.js';
import { events } from './events.js';
import { world } from './world.js';
import { camera, canvas, renderer } from './scene.js';
import { KIT } from './bodykit.js';
import { Player } from './player.ts';
import { Enemy } from './enemy.ts';
import { crowd } from './crowd.js';
import { makeStrike } from './combat.js';
import { projectiles } from './projectiles.js';
import { groundFx, spawnBurst } from './fx.js';
import { registerVisualListeners, visuals } from './visuals.js';
import { TEXLIB } from './textures.js';
import { $, applySettings, hud, registerHudListeners } from './hud.js';
import { abilityLab } from './ability-lab.js';
import { registerAudioListeners, validateAudio } from './audio.js';
import { Game } from './game.js';
import { finale } from './finale.js';
import { storyChart } from './story-chart.js';
import { lessons } from './lessons.js';
import { sparring } from './sparring.js';
import { worldHints } from './world-hints.js';
import { spectral } from './spectral.js';
import { flame } from './flame.js';
import { blackBlade } from './blackblade.js';
import { holy } from './holy.js';
import { realms } from './realms.js';
import { abilityFx } from './ability-fx.js';
import { summonBeasts } from './summon-beasts.js';
import { summonLantern } from './summon-lantern.js';
import { summonBirds } from './summon-birds.js';
import { summonCrows } from './summon-crows.js';
import { summonFigures } from './summon-figures.js';
import { summonBrutes } from './summon-brutes.js';
import { summonCoil } from './summon-coil.js';
import { multiplayer } from './multiplayer.js';
import { lobbyScene } from './lobby-scene.js';
import { dodgeMoment } from './dodge-moment.js';
import { afterimage } from './afterimage.js';
import { playerXray } from './player-xray.js';
import { foeFade } from './foe-fade.js';
import { counterFx } from './counter-fx.js';
import { hitMarks } from './hit-marks.js';
import { finisherFx } from './finisher-fx.js';
import { abilityTouch } from './ability-touch.js';
import { commonFx } from './common-fx.js';
import { rareFx } from './rare-fx.js';
import { rareStrikeFx } from './rare-strike-fx.js';
import { strikeFx } from './strike-fx.js';
import { strikeFx2 } from './strike-fx-2.js';
import { guardFx } from './guard-fx.js';
import { guardFx2 } from './guard-fx-2.js';
import { legendFx2 } from './legend-fx-2.js';
import { legendFx3 } from './legend-fx-3.js';
import { legendFx4 } from './legend-fx-4.js';
import { legendFx5 } from './legend-fx-5.js';
import { storyFx } from './story-fx.js';
import { replayView } from './replay.js';
import { touch } from './touch.js';
import { late } from './late.js';
const bootReplay = typeof replayView === 'undefined' ? null : replayView;
// ============================================================================
// 12. Bootstrap
// ============================================================================
// Event listeners: visual effects, each in one place (the lesson cards listen in js/lessons.js).
function registerListeners() {
  const F = CONFIG.fx.bursts, chest = b => ({ x: b.x, y: b.y + b.height * 0.6, z: b.z });
  events.on('strike', d => {
    const kind = d.blocked || d.plated ? 'block' : d.attacker instanceof Player ? (d.strike.riposte ? 'riposte' : 'hit') : 'hurt';
    spawnBurst(d.at, F[kind]);
  });
  events.on('chargeFull', d => { if (!d.player || d.player === Game.player) Game.addShake(CONFIG.player.chargeShake.time, CONFIG.player.chargeShake.amp); });
  events.on('parry', d => { spawnBurst(chest(d.target), F.parry); if (!d.player || d.player === Game.player) Game.addShake(CONFIG.parry.shakeTime, CONFIG.parry.shakeAmp); });
  // The Finishing Blow's cracks, steps and cuts: js/finisher-fx.js (pass 103).
  events.on('land', d => { groundFx.spawn(d.x, d.z, d.fx, d.y); if (!d.player || d.player === Game.player) Game.addShake(CONFIG.groundPound.shakeTime, d.fx.shake); });
  events.on('fallDamage', d => {   // a hard landing: dust, and a jolt if it was the player
    groundFx.spawn(d.body.x, d.body.z, CONFIG.fx.hardLanding, d.body.y);
    if (d.body === Game.player) Game.addShake(CONFIG.groundPound.shakeTime * 1.5, CONFIG.fx.hardLanding.shake);
  });
  // (pass 374, js/foe-moves.js) a buried foe bursting out of the floor throws up its dirt; a pounce kicks off in dust
  events.on('foeReveal', d => { if (d.as === 'buried') groundFx.spawn(d.enemy.x, d.enemy.z, CONFIG.fx.hardLanding, d.enemy.y); });
  events.on('foePounce', d => groundFx.puff(d.enemy.x, d.enemy.z, 10, d.enemy.y, 1));
  events.on('alert', d => spawnBurst({ x: d.enemy.x, y: d.enemy.y + d.enemy.height + 0.3, z: d.enemy.z }, F.alert));
  // (pass 388) a level's noise (js/game-level.js): a faint ring on the ground as wide as it carries
  events.on('noise', d => d.shown !== false && groundFx.ring(d.x, d.z, d.r, CONFIG.noise.ring.color, CONFIG.noise.ring.peak, d.y));
  // (pass 431) a rank's count (js/drill.js): a ring at its drummer's feet each beat, the call's beat wider and gold
  events.on('drillBeat', d => { const R = CONFIG.drill.ring, call = d.count === d.of; groundFx.ring(d.x, d.z, call ? R.call : R.r, call ? R.callColor : R.color, R.peak, d.caller.y); });
  events.on('boltStopped', d => spawnBurst({ x: d.bolt.x, y: d.bolt.y, z: d.bolt.z }, F.bolt));
  events.on('impact', d => { groundFx.spawn(d.x, d.z, d.fx, d.y); Game.addShake(CONFIG.groundPound.shakeTime, d.fx.shake); });
  // A trap: a jolt that rumbles on and dust rising from its floor as the warning starts (its cracks spread in
  // placeTrap); dust from the edges as the floor drops away.
  const trapDust = (t, edges) => {
    const T = CONFIG.fx.trap, c = t.collapse;
    for (let i = 0; i < T.puffs; i++) {
      const x = rand(c[0], c[1]), z = edges ? c[2 + (i % 2)] : rand(c[2], c[3]);
      groundFx.puff(x, z, T.dust, t.y);
    }
  };
  events.on('trapWarning', d => { Game.addShake(d.trap.warning + CONFIG.fx.trap.rumble, CONFIG.fx.trap.jolt); trapDust(d.trap, false); });
  events.on('trapSprung', d => trapDust(d.trap, true));
  events.on('device', () => { hud.buildTexts(Game); Game.showMenuHint(); couchScale(); });   // labels follow keyboard, mouse or gamepad
  gamepad.listen();   // the pad's rumble on landed blows, counters and takedowns
  registerVisualListeners();
  registerHudListeners();
  spectral.attach();   // spectral weapons drawn for `spectral` attacks
  blackBlade.attach(); // the cursed sphere and line blasts drawn (`destined`, `sphere` attacks; js/blackblade.js)
  flame.attach();      // flame breath and revealed parts drawn (`breath` attacks, phase `reveal`; js/flame.js)
  holy.attach();       // teleport flashes, floor runes and light pillars drawn (`blink`, `sigil` hits; js/holy.js)
  abilityFx.attach(); // Boss Rush's legendaries drawn (`abilityPower`, `abilityPerk`; js/ability-fx.js)
  summonBeasts.attach(); // the Grave Hound and the Cinder Fox drawn (js/summon-beasts.js)
  summonLantern.attach(); // the Lantern Spirit drawn (js/summon-lantern.js)
  summonBirds.attach(); // the Thunder Hawk and the Night Owl drawn (js/summon-birds.js)
  summonCrows.attach(); // the Ink Crows drawn (js/summon-crows.js)
  afterimage.attach();  // the dash's afterimages (js/afterimage.js)
  playerXray.attach();  // the player's silhouette through what covers them (js/player-xray.js)
  foeFade.attach();     // a foe thinned while it hides the player or his target (js/foe-fade.js)
  counterFx.attach();   // the counter window's dim and mark, the counter's cut (js/counter-fx.js)
  hitMarks.attach();    // each blow's own mark across the foe (js/hit-marks.js)
  finisherFx.attach();  // the Finishing Blow's cracks, stopped time, steps and cuts (js/finisher-fx.js)
  abilityTouch.attach(); // the plain commons' small touches (js/ability-touch.js)
  commonFx.attach();     // the blade's commons drawn (js/common-fx.js)
  rareFx.attach();       // the rares' perks drawn (js/rare-fx.js)
  rareStrikeFx.attach(); // the rares' new triggers drawn (js/rare-strike-fx.js)
  strikeFx.attach();     // Strike I, the key-1 shapes on the ground drawn (js/strike-fx.js)
  strikeFx2.attach();    // Strike II, the flashy key-1 strikes drawn (js/strike-fx-2.js)
  guardFx.attach();      // Guard I, the key-2 guards on yourself drawn (js/guard-fx.js)
  guardFx2.attach();     // Guard II, the key-2 guards that answer the boss drawn (js/guard-fx-2.js)
  legendFx3.attach();    // Ultimates I drawn: the dragon, the cataclysm, the lance, the lotus, the tempest, the world dim (js/legend-fx-3.js)
  legendFx4.attach();    // Ultimates II drawn: the wave, the sky blade, the firebird, the black star (js/legend-fx-4.js; after legendFx3, whose dim it adds to)
  legendFx5.attach();    // Ultimates III drawn: the ink world, the cut, the giant, the legion (js/legend-fx-5.js)
  storyFx.attach();      // Story's four drawn: the scarf, the shield, the Seven, the bell (js/story-fx.js); after legendFx5, its ink the stronger
  legendFx2.attach();    // Legendaries II drawn: the suns, the lightning dash, Fourfold's threads, the shade clones (js/legend-fx-2.js)
  summonFigures.attach(); // the Stone Guardian, the Lancer of Ash, the Bone Archer, the Ronin Shade and the Puppet Knight drawn (js/summon-figures.js)
  summonBrutes.attach(); // the Ash Bear and the Glass Mantis drawn (js/summon-brutes.js)
  summonCoil.attach();   // the Mire Serpent drawn (js/summon-coil.js)
  registerAudioListeners();
}

const isKey = (group, code) => MENU_KEYS[group].includes(code);
window.addEventListener('keydown', ev => {
  if (bootReplay?.enabled) return;   // the replay viewer has its own keys (js/replay.js)
  const code = ev.code;
  if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing) return;
  // The Controls screen waits for a new key: this one is it (Escape keeps the old one).
  if (Game.rebinding && Game.mode !== 'play' && Game.screen === 'controls' && !$('menu').classList.contains('hidden')) { ev.preventDefault(); input.use('keyboard'); if (!ev.repeat) Game.finishRebind(code); return; }
  if (multiplayer.panelOpen) {
    if (code === 'Escape') { ev.preventDefault(); if (!ev.repeat) multiplayer.lobbyBack(); }
    return;
  }
  input.useKey(code);   // the keyboard's prompts, unless a mouse player only walked or dodged
  if (multiplayer.spectatorKey(ev)) return;
  if (abilityLab.key(ev)) return;   // B: the ability grounds' list
  if (code === SYSTEM_KEYS.help) {
    ev.preventDefault();
    if (!ev.repeat && Game.mode === 'play') hud.help.classList.toggle('hidden');
    return;
  }
  if (Game.mode === 'menu' || Game.mode === 'pause') {
    if (code === 'Tab') { ev.preventDefault(); if (!ev.repeat) Game.menuStep(ev.shiftKey ? 'prev' : 'next'); return; }
    if (code === 'Home' || code === 'End') { ev.preventDefault(); Game.menuTouched = true; Game.select(code === 'Home' ? 0 : Game.menuItems.length - 1, true); return; }
    if (ev.repeat) return;
    const dir = ['up', 'down', 'left', 'right'].find(d => isKey(d, code));
    const handled = dir ? Game.menuStep(dir) || true
      : isKey('confirm', code) ? Game.confirm() || true
      : isKey('back', code) ? Game.menuBack() || true : false;
    if (handled) ev.preventDefault();
    return;
  }
  if (!GAME_CODES.has(code)) return;
  ev.preventDefault();
  if (ev.repeat) return;
  if (code === SYSTEM_KEYS.pause) Game.pause(false);
  else if (code === SYSTEM_KEYS.restart) Game.requestRestart();
  else input.down(code);
});
window.addEventListener('keyup', ev => input.up(ev.code));
function suspendInput() {
  input.suspended = true;
  Game.clearControls(true); gamepad.release(); gamepad.neutralRequired = true;   // keyups are lost while away: let go of all
  // Online combat keeps running; returning always requires a deliberate Resume in solo play (Boss Rush alone too).
  // A replay just goes on.
  if ((!multiplayer.active() || multiplayer.alone) && !bootReplay?.enabled) Game.pause(true, true);
}
window.addEventListener('blur', suspendInput);
window.addEventListener('focus', () => { input.suspended = document.hidden; });
document.addEventListener('visibilitychange', () => { if (document.hidden) suspendInput(); else input.suspended = !document.hasFocus(); });
canvas.addEventListener('contextmenu', ev => ev.preventDefault());
// A lost WebGL context (a GPU driver reset, a crashed GPU process): three.js stops drawing and asks for it back; the
// world must not go on unseen. Solo play holds behind "Graphics stopped" (online, the run goes on, as in Pause). When
// the browser restores it, three.js rebuilds its GPU state on the next draw and the game returns to Pause (or the title).
canvas.addEventListener('webglcontextlost', () => {
  if (Game.graphicsLost || bootReplay?.enabled) return;   // a replay just goes on, and draws again once restored
  Game.graphicsLost = true; Game.graphicsInGame = ['play', 'pause', 'loading', 'lab'].includes(Game.mode);
  Game.clearControls(true); gamepad.release(); gamepad.holdSteps();
  if (abilityLab.isOpen()) abilityLab.close();   // its Game.resume() holds behind the screen below
  Game.showMenu('graphicsLost');
  events.emit('graphicsLost');
});
canvas.addEventListener('webglcontextrestored', () => {
  if (!Game.graphicsLost) return;
  Game.graphicsLost = false;
  if (Game.screen === 'graphicsLost') Game.showMenu(Game.graphicsInGame ? 'pause' : 'main');
  events.emit('graphicsRestored');
});
// A scripted browser (navigator.webdriver) gets a pointer lock that stays inside the page. A real one in a headless Edge
// or Chrome on Windows confines the PC's own mouse to an invisible box the size of the page until that browser closes.
// This one answers as headless Edge's does (the promise, then a pointerlockchange per request) and moves nothing.
// A script that already replaced pointerLockElement or requestPointerLock (its own fake, a counter) keeps its own.
if (navigator.webdriver) {
  const native = f => typeof f === 'function' && /\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(f));
  if (native(Object.getOwnPropertyDescriptor(Document.prototype, 'pointerLockElement')?.get) && native(Element.prototype.requestPointerLock)) {
    let held = null;
    const changed = () => document.dispatchEvent(new Event('pointerlockchange'));
    Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get() { return held; } });
    Element.prototype.requestPointerLock = function () { held = this; setTimeout(changed); return Promise.resolve(); };
    Document.prototype.exitPointerLock = function () { if (held) { held = null; setTimeout(changed); } };
  }
}
let pointerCaptureFailed = false;
document.addEventListener('pointerlockerror', () => { pointerCaptureFailed = true; });
canvas.addEventListener('mousedown', ev => {
  if (bootReplay?.enabled) return;   // a replay's camera is dragged, never captured
  input.use('mouse');   // (pass 410) the mouse's prompts: LMB attack, RMB counter, the mouse's camera
  if (multiplayer.spectatorMode) return;
  if (Game.mode !== 'play') return;
  ev.preventDefault();
  // The click that captures the mouse only captures it; it does not also swing the sword.
  if (!document.pointerLockElement && canvas.requestPointerLock && !pointerCaptureFailed) {
    try {
      const capture = canvas.requestPointerLock();
      if (capture && capture.catch) capture.catch(() => { pointerCaptureFailed = true; });
      return;
    } catch (e) { pointerCaptureFailed = true; }   // unsupported: fall through and attack
  }
  if (GAME_CODES.has('Mouse' + ev.button)) input.down('Mouse' + ev.button);
});
window.addEventListener('mouseup', ev => input.up('Mouse' + ev.button));
// The side buttons (3 back, 4 forward) are not bound (v7.19.1), but they never send the browser back or forward out of
// the game. Browsers navigate on different ones of these events, so all three are stopped.
for (const type of ['mousedown', 'mouseup', 'auxclick'])
  window.addEventListener(type, ev => { if (ev.button === 3 || ev.button === 4) ev.preventDefault(); });
document.addEventListener('mousemove', ev => {
  // Moving the mouse in a menu brings the pointer back (after a gamepad hid it).
  // (a click, not a move, makes the mouse the device in play: a player looking with it and striking with J keeps J's prompts)
  if (!document.pointerLockElement && Game.mode !== 'play' && input.device === 'pad' && Math.abs(ev.movementX) + Math.abs(ev.movementY) > 3) input.use('mouse');
  if (document.pointerLockElement === canvas) Game.mouseLook(ev.movementX, ev.movementY);
});
// Leaving pointer capture (the browser uses Escape for this) opens the pause menu.
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && Game.mode === 'play' && !bootReplay?.enabled && !(typeof storyChart !== 'undefined' && storyChart.open)) Game.pause(true);   // the chart frees the mouse itself
});

// On a controller the player is likely on a couch before a television: the menus (laid out for a 1280x720 window) grow
// with the window like the HUD, to at most CONFIG.hud.couchMax (1.5 at 1080p, so a 1080p screen lays them out as 720p).
// Keyboard and mouse keep them at their own size. js/ui-theme.js zooms the screens by --couch under html.couch.
function couchScale() {
  const H = CONFIG.hud, k = Math.min(H.couchMax, window.innerWidth / H.refWidth, window.innerHeight / H.refHeight);
  const on = usingPad() && k > 1.05, root = document.documentElement;
  root.classList.toggle('couch', on);
  if (on) root.style.setProperty('--couch', k.toFixed(3)); else root.style.removeProperty('--couch');
}
// The drawing follows the canvas as it is laid out (its CSS box), not innerWidth/innerHeight: on an iPhone those can
// disagree with the box (Safari's resize event at a rotation still reads the old shape, and innerHeight counts the
// strip under a collapsed toolbar), and every gap between the two is a stretched picture (Aleix, 2026-12-02).
function resize() {
  const w = Math.max(1, canvas.clientWidth || window.innerWidth), h = Math.max(1, canvas.clientHeight || window.innerHeight);
  lastView.w = w; lastView.h = h;
  visuals.resize(w, h);   // renderer, post-processing and particle sizes
  hud.layout();           // the HUD stage scale and compact mode
  couchScale();           // the menus' size on a television
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

// Data check first: a broken reference stops here with a readable message.
const dataErrors = validateData().concat(validateAudio(), validateMusic());
if (dataErrors.length) {
  window.__bootError('The game data has problems:\n\n• ' + dataErrors.join('\n• '));
  throw new Error('Game data check failed: ' + dataErrors.join(' | '));
}
// Death overlay timings follow CONFIG.death.
const rootStyle = document.documentElement.style;
rootStyle.setProperty('--died-delay', CONFIG.death.textDelay + 's');
rootStyle.setProperty('--died-fade', CONFIG.death.textFade + 's');
rootStyle.setProperty('--died-hint-delay', CONFIG.death.hintDelay + 's');
rootStyle.setProperty('--dying-fade', CONFIG.death.slowTime + 's');
rootStyle.setProperty('--fade-time', CONFIG.nextLevel.fadeTime + 's');
const lastView = { w: 0, h: 0 };
// The effect pools' figures are built now; their textures bake in the background while the title is up (js/textures.js).
TEXLIB.deferred(registerListeners);
window.addEventListener('resize', resize);
// The canvas's box itself: whatever changed it (a rotation whose sizes came after its event, Safari's toolbars, the
// visual viewport), the drawing follows once the box has its new size.
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (canvas.clientWidth !== lastView.w || canvas.clientHeight !== lastView.h) resize(); }).observe(canvas);
window.visualViewport?.addEventListener('resize', () => { if (canvas.clientWidth !== lastView.w || canvas.clientHeight !== lastView.h) resize(); });
// Moving to a screen of another scale (or zooming) changes the pixel ratio without always resizing the window. The
// scene follows the screen's own resolution (qualityDraw, js/visuals.js), so redraw at the new ratio.
(function watchPixelRatio() {
  try { matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`).addEventListener('change', () => { resize(); watchPixelRatio(); }, { once: true }); }
  catch (e) { /* no matchMedia: window resizes still apply */ }
})();
resize();
applySettings();
$('version').textContent = VERSION;
// The replay door's page (/watch) opens the viewer, never the title, the showcase or the sparring scene.
if (bootReplay?.enabled) bootReplay.boot();
else {
Game.showMenu('main');
// Straight to the title, no showcase at launch (Aleix, 2026-12-04: "straight menu, super fast load"; the title's Tutorial
// still plays it). No one is sent into a tutorial (pass 233: the lessons live on Story's level 0, js/levels/gull-rock.js);
// a player from before the sparring scene is still offered it at launch (js/sparring.js).
sparring.offerAtLaunch();
}

// Fixed-step simulation, rendering at the display's native rate with interpolation.
let lastTime = performance.now(), accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const frameDt = Math.min((now - lastTime) / 1000, 0.25);
  lastTime = now;
  gamepad.poll(frameDt);   // in menus too: the pad navigates them
  touch.frame();           // the touch controls show while the game is played on a touch screen
  multiplayer.heartbeat(now);
  if (Game.mode === 'pause') Game.tickPause();   // online, pause's run clock goes on (redrawn once a second)
  document.body.classList.toggle('no-cursor', !bootReplay?.enabled && !multiplayer.panelOpen && !multiplayer.spectatorMode && !multiplayer.abilityOpen && (Game.mode === 'play' || input.device === 'pad'));   // spectator controls also accept clicks
  if ((Game.mode !== 'play' && !(multiplayer.active() && (Game.mode === 'ending' || Game.mode === 'pause' && !multiplayer.alone))) || Game.manualClock) { accumulator = 0; lobbyScene.frame(frameDt); return; }   // online menus/credits keep the shared stream running; alone, pause holds. The lobby's scene draws itself (js/lobby-scene.js)
  if (Game.loading > 0) { Game.tickLoading(frameDt); accumulator = 0; Game.render(0, frameDt); return; }   // the loading screen holds the world
  accumulator += frameDt * Game.timeScale * dodgeMoment.scale(frameDt);   // timeScale < 1: the F6 slow motion of developer builds; a perfect dodge's beat (js/dodge-moment.js)
  let steps = 0;
  while (accumulator >= CONFIG.step && steps < CONFIG.maxSteps) { input.tick(CONFIG.step); Game.update(CONFIG.step); accumulator -= CONFIG.step; steps++; }
  if (accumulator >= CONFIG.step) accumulator = 0;   // stalled tab: drop the backlog instead of catching up
  if (Game.mode !== 'ending') Game.render(accumulator / CONFIG.step, frameDt);
}
requestAnimationFrame(frame);

// Console handle for tuning and testing.
window.__arena = { Game, spectral, CONFIG, VERSION, PLAYER_DEF, ITEMS, ENEMY_DEFS, ENEMY_BY_ID, TEST_LEVELS, ALL_LEVELS, TEST_DEFS, crowd, ARENA, LESSONS, lessons, worldHints, sparring, SPARRING_DRILLS, TEST_HEIGHTS, TEST_COURTYARD, TEST_MIXED, TEST_TOWN, makeStrike,
                   PS, ES, input, gamepad, hud, settings, camera, renderer, events, validateData, visuals, terrainFor, Enemy, projectiles, finale, realms,
                   get world() { return world; } };
window.__arena.multiplayer = multiplayer;
window.__arena.replay = bootReplay;
window.__arenaReady = true;
window.__bootComplete();
KIT.prewarm();   // bake model textures and geometry in the background while the menus are up

late.register({ get bootReplay() { return bootReplay; }, get registerListeners() { return registerListeners; }, set registerListeners(v) { registerListeners = v; }, get isKey() { return isKey; }, get suspendInput() { return suspendInput; }, set suspendInput(v) { suspendInput = v; }, get pointerCaptureFailed() { return pointerCaptureFailed; }, set pointerCaptureFailed(v) { pointerCaptureFailed = v; }, get couchScale() { return couchScale; }, set couchScale(v) { couchScale = v; }, get resize() { return resize; }, set resize(v) { resize = v; }, get dataErrors() { return dataErrors; }, get rootStyle() { return rootStyle; }, get lastView() { return lastView; }, get lastTime() { return lastTime; }, set lastTime(v) { lastTime = v; }, get accumulator() { return accumulator; }, set accumulator(v) { accumulator = v; }, get frame() { return frame; }, set frame(v) { frame = v; } });
export { bootReplay, registerListeners, isKey, suspendInput, pointerCaptureFailed, couchScale, resize, dataErrors, rootStyle, lastView, lastTime, accumulator, frame };
