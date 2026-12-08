'use strict';
// The Open World's songs and entrances (finish-line row 13; docs/open-world/PLAN.md "Story and music"): every ring has
// its own song and every ring's boss his own, each a real file; the director plays the ring's song anywhere in the
// ring, the boss's only while he fights you, a named captain's fight lifts the ring's song; songs cross on an
// equal-power fade with no step bigger than a frame of the fade (no abrupt cut); a captain's entrance is short and a
// deliberate press skips it. node tests/ow-music.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { readData } = require('../tools/bench/ow-data.cjs');

(async () => {
  const { loadData } = await import('../src/ow/sim/data.ts');
  const { World } = await import('../src/ow/sim/world.ts');
  const { ringMusicView } = await import('../src/ow/view/music.ts');
  const { Entrance, ENTRANCE } = await import('../src/ow/view/entrance.ts');
  const { MusicDirector, validateMusicData } = await import('../src/systems/music/director.ts');
  const { MusicPlayer, curve } = await import('../src/systems/music/player.ts');
  const d = loadData(readData()), M = d.music;

  // ---- the data: a song for every ring and ring boss, each its own, each a file ------------------------------------
  assert.deepEqual(validateMusicData(M), [], 'music.json keeps the director\'s rules');
  const songs = [];
  for (const g of d.rings) {
    assert.ok(g.song && M.tracks[g.song], `ring ${g.id} has a song of its own (${g.song})`);
    songs.push(g.song);
    assert.ok(g.bossSong && M.tracks[g.bossSong], `ring ${g.id}'s boss has a song (${g.bossSong})`); songs.push(g.bossSong);
  }
  assert.equal(new Set(songs).size, songs.length, `no two rings or bosses share a song (${songs.join(' ')})`);
  const missing = Object.values(M.tracks).map(t => t.file).filter(f => !fs.existsSync(path.join(__dirname, '../assets/music', f)));
  assert.deepEqual(missing, [], 'every song is a file in assets/music');
  for (const id of songs) assert.ok(M.tracks[id].bpm > 0, `${id}: its tempo (the lift's beat layer keeps time with it)`);
  for (const g of d.rings) assert.ok(M.tracks[g.bossSong].bpm > M.tracks[g.song].bpm, `${g.id}'s boss song is faster than its own`);
  assert.ok(M.fade >= 2 && M.bossFadeIn >= 1, `songs cross over seconds, not a cut (fade ${M.fade} s, boss ${M.bossFadeIn} s)`);

  // ---- the director: what plays where ---------------------------------------------------------------------------
  const boss0 = { ...d.captains.get(d.rings[0].boss), song: d.rings[0].bossSong }, gen = { id: 'not-a-boss' };
  const at = { x: 0, z: 0 }, cap = (id, fighting = true, alive = true, x = 5) => ({ id, x, z: 0, alive, fighting });
  {
    const D = new MusicDirector(M);
    d.rings.forEach((g, k) => assert.equal(D.update(ringMusicView(d, k, at, [], false), k).track, g.song, `in ${g.name}: its song`));
    const D2 = new MusicDirector(M);
    assert.equal(D2.update(ringMusicView(d, 0, at, [cap(boss0.id, false)], false), 0).track, d.rings[0].song, 'the boss not yet fighting: the ring\'s song');
    const c = D2.update(ringMusicView(d, 0, at, [cap(boss0.id)], false), 1);
    assert.equal(c.track, boss0.song, 'the ring\'s boss fighting you: his song'); assert.equal(c.state, 'boss');
    // a risen grunt captain fighting beside him does not take the song
    assert.equal(D2.update(ringMusicView(d, 0, at, [cap(gen.id), cap(boss0.id)], false), 1.5).track, boss0.song, 'a second captain beside the boss: still the boss\'s song');
    assert.equal(D2.update(ringMusicView(d, 0, at, [cap(boss0.id, true, false)], false), 2).track, d.rings[0].song, 'the boss falls: back to the ring\'s song');
    const D3 = new MusicDirector(M), l = D3.update(ringMusicView(d, 0, at, [cap(gen.id)], false), 0);
    assert.equal(l.track, d.rings[0].song, 'any other captain: the ring\'s song...'); assert.ok(l.minibossNear, '...lifted');
    assert.equal(new MusicDirector(M).update(ringMusicView(d, 1, at, [], true), 0).track, d.rings[1].song, 'pause keeps the song (it only ducks)');
  }

  // ---- the player: crossfades with no cut ---------------------------------------------------------------------------
  {
    const els = [];
    global.Audio = class { constructor() { this.paused = true; this.currentTime = 0; this.duration = 120; this.volume = 1; this.playbackRate = 1; this.src = ''; els.push(this); }
      play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } };
    const node = () => ({ connect() {}, gain: { value: 0, setTargetAtTime() {} } });
    const bus = { ctx: { state: 'running', currentTime: 0, createMediaElementSource: node, createGain: node }, mix: node(), offline: false, mood: 'open', masterLevel: () => 1 };
    const P = new MusicPlayer(M, () => bus, f => f), D = new MusicDirector(M), dt = 1 / 60;
    let now = 0, worst = 0, dip = 1;
    const run = (secs, view) => {
      for (let i = 0; i < secs * 60; i++) {
        now += dt; for (const e of els) if (!e.paused) e.currentTime += dt;
        const before = P.decks.map(x => x?.level ?? 0), cue = D.update(view, now);
        P.tick(dt, cue.track, cue.state === 'boss', cue.minibossNear);
        P.decks.forEach((x, j) => { if (x) worst = Math.max(worst, Math.abs(x.level - (before[j] ?? 0))); });
        const on = P.decks.filter(x => x && x.playing);
        if (on.length === 2) dip = Math.min(dip, Math.hypot(...on.map(x => curve(x.level))));
      }
      return P.cue;
    };
    assert.equal(run(6, ringMusicView(d, 0, at, [], false)), d.rings[0].song);
    const t0 = P.decks.find(x => x && x.track === d.rings[0].song).el.currentTime;
    assert.equal(run(6, ringMusicView(d, 1, at, [], false)), d.rings[1].song, 'sailing out: the next ring\'s song');
    assert.equal(run(6, ringMusicView(d, 0, at, [cap(boss0.id)], false)), boss0.song, 'his fight: his song');
    assert.ok(P.decks.find(x => x && x.track === boss0.song).el.currentTime < 7, 'a boss\'s song starts from its top');
    assert.equal(run(1, ringMusicView(d, 0, at, [cap(boss0.id, true, false)], false)), d.rings[0].song, 'he falls: the ring\'s song comes back');
    const back = P.decks.find(x => x && x.track === d.rings[0].song);
    assert.ok(back.el.currentTime >= t0 - 0.1, `the ring's song picks up where it stopped (${back.el.currentTime.toFixed(1)} s, left at ${t0.toFixed(1)} s)`);
    assert.ok(worst <= dt / Math.min(M.fade, M.bossFadeIn) + 1e-6, `no deck jumps: the biggest step a frame is ${worst.toFixed(4)}`);
    assert.ok(dip > 0.7, `through a cross the two songs together stay near full (equal power, lowest ${dip.toFixed(2)})`);
    delete global.Audio;
  }

  // ---- the entrance: short, skippable, never eaten by a strike as it starts -----------------------------------------
  {
    const E = new Entrance(), frames = (n, press = () => false) => { let k = 0; while (E.update(1 / 60, press(k)) && k < 9999) k++; return k; };
    for (const [boss, first] of [[true, true], [true, false], [false, true], [false, false]]) {
      E.start(3, boss, first); const n = frames(0);
      assert.ok(n / 60 <= 4 && n / 60 >= 0.9, `${boss ? 'a ring boss' : 'a captain'}${first ? '' : ' again'}: ${(n / 60).toFixed(1)} s (1 to 4 s)`);
    }
    assert.ok(ENTRANCE.bossFirst > ENTRANCE.captainFirst && ENTRANCE.bossFirst > ENTRANCE.bossAgain, 'a ring boss\'s first entrance is the longest; again, shorter');
    E.start(3, true, true); assert.ok(frames(0, k => k === 2) > 10, 'a press in its first moment does not skip it');
    E.start(3, true, true); const k = frames(0, k => k === 40); assert.equal(k, 40, 'a press after that ends it that frame'); assert.equal(E.skipped, 1);
    assert.ok(E.blend() > 0 && E.blend() <= 1, 'the camera swings back from where it was, no cut');
  }

  // ---- in the world: the ring's boss shows himself and his card says who he is ------------------------------------------
  {
    const w = new World(d, { seed: 3 }), idle = { mx: 0, mz: 0, press: 0, hold: 0 };
    const isle = d.islands.find(i => i.captain === boss0.id);
    const I = w.island(isle.id), fort = I.pois.find(p => p.kind === 'fort') || I.pois[0];
    w.teleport(isle.id, fort.x + 6, fort.z);
    let shown = null;
    for (let i = 0; i < 60 * 20 && !shown; i++) { w.tick(idle); shown = w.events.find(e => e.type === 'captain' && e.id === boss0.id); w.events.length = 0; }
    assert.ok(shown, `walking into ${isle.id}'s fort, ${boss0.name} shows himself`);
    assert.equal(shown.mood, 'first', 'the first meeting (the long entrance)');
  }
  console.log('ok ow-music');
})().catch(e => { console.error(e); process.exit(1); });
