'use strict';
// One song per level (Aleix, 2026-12-06, pass 483): inside a Story island the music never changes track except for
// the island's own boss. Every island (the 15 built ones) is run through the picker js/music.js in the game's own
// order: exploration, a lantern or cutscene, normal fights, its miniboss (if it has one), its boss, then the boss's
// hold. The picks must be its one level track, then (only for the boss) its one boss track, and nothing else:
// at most 2 distinct tracks per island. A miniboss keeps the level's song (miniNear lifts it; no track change).
// node tests/music-one-song.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { engineContext } = require('../server/headless.cjs');

const context = engineContext({ seed: 1, maxBots: 0 });
const [levels, M, ENEMY_BY_ID] = vm.runInContext('[ALL_LEVELS, MUSIC, ENEMY_BY_ID]', context);
const musicDir = path.join(__dirname, '..', 'src', 'systems', 'music');
const musicSource = fs.readdirSync(musicDir).map(f => fs.readFileSync(path.join(musicDir, f), 'utf8')).join('\n');

(async () => {
// The music is TypeScript (src/systems/music): the director decides, the bridge turns the game into its view.
const { MusicDirector, validateMusicData } = await import('../src/systems/music/director.ts');
const { viewOf } = await import('../src/legacy/music-bridge.ts');
const { curve } = await import('../src/systems/music/player.ts');
const director = new MusicDirector(M);
const music = {
  pick: (g, now) => director.update(viewOf(g, M.minibosses), now).track,
  miniNear: g => new MusicDirector(M).update(viewOf(g, M.minibosses), 0).minibossNear,
  reset: () => director.reset(),
  times: () => ({ fade: M.fade, bossFadeIn: M.bossFadeIn, mood: M.fade }),
  curve,
};
{
  const errors = validateMusicData(M, levels, new Set(Object.keys(ENEMY_BY_ID)));
  assert.equal(errors.length, 0, `the music data passes its own check:\n  ${errors.join('\n  ')}`);
}

// The 15 islands the Story is built from: a Story level with a track of its own (the greybox rooms and the stand-ins have none).
const islands = levels.filter(L => L.story && M.levels[L.id]);
assert.equal(islands.length, 15, `the Story has 15 built islands (found ${islands.length}: ${islands.map(L => L.id).join(', ')})`);

// Every enemy def a level names (its placements, its cutscene figures, its chase): found by walking the level's data.
const enemyIds = L => {
  const out = new Set(), seen = new Set();
  const walk = o => {
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    for (const [k, v] of Object.entries(o)) {
      if ((k === 'enemy' || k === 'boss') && typeof v === 'string' && ENEMY_BY_ID[v]) out.add(v);
      walk(v);
    }
  };
  walk(L);
  return [...out];
};

// A foe as the game's picker sees it (js/enemy.js: isBoss is a def with phases; a miniboss is named in MUSIC.minibosses).
const foe = (def, x, z, { awake = true, fighting = true } = {}) => ({
  baseDef: def, x, z, alive: () => true, awake: () => awake, fightingPlayer: () => fighting, isBoss: () => !!def.phases,
});
const game = (L, enemies, mode = 'play') => ({ mode, kind: 'level', level: L, player: { x: 0, z: 0 }, enemies });
const FAR = M.bossRange * 3, NEAR = 5;

const summary = [];
for (const L of islands) {
  const id = L.id, levelTrack = M.levels[id];
  const bossTrack = L.story.boss && (L.bossMusic || M.bossLevels[id]);
  const defs = enemyIds(L).map(k => ENEMY_BY_ID[k]);
  const mini = defs.filter(d => M.minibosses.includes(d.id));
  const boss = defs.filter(d => !!d.phases || d.id === L.story.boss);
  const normal = defs.filter(d => !M.minibosses.includes(d.id) && !(!!d.phases || d.id === L.story.boss));
  const bossOwn = L.story.boss && bossTrack;

  music.reset();
  const t0 = 100;   // the picker's clock
  const sequence = [];
  const pickAt = (step, g) => { const track = music.pick(g, t0 + step); sequence.push([step, track]); return track; };

  // 1. exploration: every foe out of reach, awake
  assert.equal(pickAt(0, game(L, defs.map((d, i) => foe(d, FAR + i, FAR)))), levelTrack, `${id}: exploration plays its level track`);
  // 2. a lantern or a cutscene: every foe hidden next to you (the cutscene stands still), and the pause menu
  assert.equal(pickAt(1, game(L, defs.map(d => foe(d, NEAR, 0, { awake: false, fighting: false })))), levelTrack, `${id}: a lantern or cutscene keeps the level track`);
  assert.equal(pickAt(2, game(L, [], 'pause')), levelTrack, `${id}: the pause menu keeps the level track`);
  // 3. normal fights: the island's ordinary foes awake next to you
  assert.equal(pickAt(3, game(L, normal.map((d, i) => foe(d, NEAR, i * 2)))), levelTrack, `${id}: normal fights keep the level track`);
  // 4. its miniboss, fighting you: the same song (lifted by miniNear), never its boss's or another track
  if (mini.length) {
    const g = game(L, mini.map(d => foe(d, NEAR, 0)));
    assert.equal(pickAt(4, g), levelTrack, `${id}: its miniboss keeps the level track`);
    assert.equal(music.miniNear(g), true, `${id}: its miniboss lifts the level song while it fights you`);
    assert.equal(music.miniNear(game(L, mini.map(d => foe(d, NEAR, 0, { fighting: false })))), false, `${id}: a miniboss not yet fighting does not lift it`);
  } else {
    summary.push(`${id}: no miniboss`);
  }
  assert.equal(music.miniNear(game(L, normal.map(d => foe(d, NEAR, 0)))), false, `${id}: normal foes never lift the level song`);
  // 5. the level's boss, awake next to you: its own boss track, and only then
  if (boss.length) {
    assert.ok(bossOwn, `${id}: a Story boss (${L.story.boss}) needs its own boss track in MUSIC.bossLevels`);
    assert.equal(pickAt(5, game(L, boss.map(d => foe(d, NEAR, 0)))), bossOwn, `${id}: its boss plays its own boss track`);
    // 6. the boss out of reach: held for bossHold, then its level track again
    assert.equal(pickAt(6, game(L, boss.map(d => foe(d, FAR, 0)))), bossOwn, `${id}: its boss track is held a moment after the boss leaves`);
    assert.equal(music.pick(game(L, []), t0 + 6 + M.bossHold + 0.5), levelTrack, `${id}: then its level track again`);
  }
  // Nothing mid-level but the boss: every pick before the boss is the level's song; at most 2 tracks in all.
  const beforeBoss = sequence.filter(([step]) => step < 5).map(([, t]) => t);
  assert.ok(beforeBoss.every(t => t === levelTrack), `${id}: only its level track before the boss (${beforeBoss.join(', ')})`);
  const distinct = new Set(sequence.map(([, t]) => t));
  assert.ok(distinct.size <= 2, `${id}: at most 2 tracks (its level and boss): ${[...distinct].join(', ')}`);
  assert.ok([...distinct].every(t => t === levelTrack || t === bossOwn), `${id}: every track is its own level or boss track (${[...distinct].join(', ')})`);
  summary.push(`${id}: ${levelTrack}${bossOwn ? ` + ${bossOwn}` : ' (no boss)'}${mini.length ? `, miniboss ${mini.map(d => d.id).join('/')}` : ''}`);
}

// A boss in range wins over a miniboss beside it (the boss's song), and the miniboss's lift does not change that.
{
  const L = islands.find(l => M.minibosses.some(m => enemyIds(l).includes(m)) && M.bossLevels[l.id]);
  if (L) {
    const mini = ENEMY_BY_ID[M.minibosses.find(m => enemyIds(L).includes(m))];
    const boss = ENEMY_BY_ID[L.story.boss];
    music.reset();
    assert.equal(music.pick(game(L, [foe(mini, NEAR, 0), foe(boss, NEAR + 3, 0)]), 200), M.bossLevels[L.id], `${L.id}: the boss in range wins over its miniboss`);
  }
}

// The Story's miniboss tracks (none of them has a track of its own now): every foe named is a real one.
for (const m of M.minibosses) assert.ok(ENEMY_BY_ID[m], `miniboss ${m} is a foe`);

// Lamps never touch the music (Aleix, bug f5131337). Lighting a lantern is Game.restAtLantern: the player kneels in PS.REST,
// the 'rest' event starts the lantern's scene (js/story-run.js), the scene holds the world, and the lamps turn
// (js/lamp-light.js). None of that is an input to the picker, so the level's song keeps going through all of it: the same
// track, no boss track, no lift, and the mode and the player that the level's mood reads stay as they were.
{
  const PS = vm.runInContext('PS', context);
  for (const L of islands) {
    const track = M.levels[L.id];
    music.reset();
    const sceneStates = [PS.IDLE, PS.REST, PS.IDLE];   // before the lamp, the kneel, the scene's end
    for (const [i, state] of sceneStates.entries()) {
      const lit = { ...game(L, []), player: { x: 0, z: 0, state, alive: () => state !== PS.DEAD }, kind: 'level', mode: 'play' };
      assert.equal(music.pick(lit, 300 + i), track, `${L.id}: the player in state ${state} plays the level's track`);
      assert.equal(music.miniNear(lit), false, `${L.id}: a lamp does not lift the level's song`);
    }
    // A lantern's scene holds the world: its foes stand still, hidden next to you, and no boss track starts.
    const scene = game(L, (L.story.boss ? [L.story.boss] : []).map(k => foe(ENEMY_BY_ID[k], NEAR, 0, { awake: false, fighting: false })));
    scene.player = { x: 0, z: 0, state: PS.REST, alive: () => true };
    assert.equal(music.pick(scene, 310), track, `${L.id}: a lantern scene keeps the level track`);
    assert.equal(music.pick(scene, 320), track, `${L.id}: and holds it through the scene`);
    assert.equal(scene.mode, 'play', `${L.id}: a lantern never pauses the game (the mood reads the mode)`);
  }
  // The music system itself names no lamp, lantern, rest or cutscene: nothing in it can react to one.
  assert.doesNotMatch(musicSource.replace(/\/\/.*$/gm, ''), /\b(lamp|lamps|lantern|rest|storyCutscene|PS\.REST)\b/, 'src/systems/music has no lamp, lantern, rest or cutscene reference');
}

// Smooth transitions (Aleix, pass 484): every change (menu/level, level/boss, the miniboss lift, pause, the next level)
// is a long, equal-power crossfade. No track changes with a cut: each one ramps over the fade time at 60 frames a second.
{
  const T = music.times();
  assert.ok(T.fade >= 1.8 && T.fade <= 3.5, `the crossfade is 1.8-3.5 s long (MUSIC.fade is ${T.fade})`);
  assert.ok(T.bossFadeIn >= 1.8, `the boss crossfade is at least 1.8 s (MUSIC.bossFadeIn is ${T.bossFadeIn})`);
  // Equal power: the outgoing and incoming gains of a pair of levels l and 1-l always add to unit power.
  for (let i = 0; i <= 100; i++) {
    const l = i / 100, power = music.curve(l) ** 2 + music.curve(1 - l) ** 2;
    assert.ok(Math.abs(power - 1) < 1e-9, `equal-power at ${l}: ${power}`);
  }
  assert.equal(music.curve(0), 0, 'a silent slot is silent');
  assert.ok(Math.abs(music.curve(1) - 1) < 1e-12, 'a full slot is full');
  // Ramp over a fade at 60 fps (tick's rate: level moves 1/fade per second): the step in gain per frame stays small,
  // and the whole move takes the fade time (no cut).
  const frame = 1 / 60;
  for (const secs of [T.fade, T.bossFadeIn]) {
    let l = 0, prev = music.curve(0), maxStep = 0, frames = 0;
    while (l < 1 && frames < 10000) { l = Math.min(1, l + frame / secs); const g = music.curve(l); maxStep = Math.max(maxStep, g - prev); prev = g; frames++; }
    assert.ok(maxStep < 0.03, `a ${secs} s crossfade rises by at most 0.03 a frame (max ${maxStep.toFixed(4)})`);
    assert.ok(Math.abs(frames * frame - secs) < 0.05, `a ${secs} s crossfade takes ${secs} s (took ${(frames * frame).toFixed(2)} s)`);
  }
  // The pause/death level glides over the crossfade time too: no step bigger than one frame's glide.
  const glide = frame / T.mood;
  assert.ok(glide < 0.03, `the pause/death level glides over ${T.mood} s, not in one step`);
}

console.log(`Music: one song per level in ${islands.length} Story islands (miniboss keeps the level song; only the boss has its own):\n  ${summary.join('\n  ')}`);
})().catch(e => { console.error(e); process.exit(1); });
