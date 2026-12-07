'use strict';
// ============================================================================
// 9e. Music
// ============================================================================
// Looping tracks (js/data/music.js) on two players that crossfade: one cue at a time, picked each frame from what the
// game shows (menus, a level, a boss close by). A track loops by crossfading its own end into its start, so no codec's
// padding leaves a gap. It reads the game and never changes it.
//
// Signal path: <audio> -> MediaElementSource -> slot gain -> the sound engine's mix (so pause and death muffle it, and
// the Volume setting covers it). Pages opened from file:// can't route an <audio> through Web Audio (the browser hands
// it over silent), so there the level goes on the element's own volume instead.

const music = (() => {
  const M = MUSIC;
  const slots = [], pos = {};            // pos: where each track was left, so a level's track picks up where it stopped
  let cur = 0, setting = 0.6, bossUntil = -1, bossFoe = null, seenLevel = null, lift = 0, mood = 1, clock = 0, last = 0, wanted = null;   // lift: 0..1, a miniboss fighting you; mood: pause/death level; bossFoe: the boss the hold is for
  // The tracks' cache key: this script's own (the server adds its build to it, and serves files with it as immutable).
  const KEY = (() => { try { return new URL(document.currentScript.src).search; } catch (e) { return ''; } })();

  const viaGraph = () => location.protocol !== 'file:';
  // A slot's element is made at once; its way into the sound engine's graph once the engine has a context (wire), so the
  // title's track can load before the first key (prepare).
  function slot(i) {
    let s = slots[i];
    if (!s) {
      const el = new Audio();
      el.preload = 'auto';
      if (viaGraph()) el.crossOrigin = 'anonymous';   // file:// refuses a CORS request for a file
      // gen: which start() this slot is on, so a late failure of an older play() changes nothing;
      // blocked: the browser wants a gesture first (iOS): tried again on the next tap or key (below).
      s = slots[i] = { el, gain: null, wired: false, track: null, level: 0, target: 0, rate: 1, playing: false, out: -1, gen: 0, blocked: false };
    }
    if (!s.wired && viaGraph() && audio.ctx && !audio.offline) {
      s.wired = true;
      try {
        const src = audio.ctx.createMediaElementSource(s.el);
        s.gain = audio.ctx.createGain(); s.gain.gain.value = 0;
        src.connect(s.gain); s.gain.connect(audio.mix);
        s.el.volume = 1; s.out = -1;   // the level goes on the graph's gain from here
      } catch (e) { s.gain = null; }
    }
    return s;
  }

  // One song per level (pass 483): a level's own track from the first step in it to the last, with the one exception of
  // its boss's track while that boss fights you (a boss awake within bossRange, held bossHold s after). A miniboss never
  // changes it (see miniNear). What should play now: a track id, or null to keep whatever plays (loading).
  // `now`: the player's clock (s).
  const miniboss = e => !!e.baseDef && M.minibosses.includes(e.baseDef.id);
  function pick(g, now = clock) {
    if (g.mode === 'loading') return wanted;
    if (g.mode !== 'play' && g.mode !== 'pause') return M.cues.title;
    const p = g.player, L = g.level || {};
    if (L.id !== seenLevel) { seenLevel = L.id; bossUntil = -1; bossFoe = null; lift = 0; }   // a new level starts with no boss engaged
    if (p) {
      const named = L.story && L.story.boss;   // a level's boss by its story (Gull Rock's Hob is a foe's def, placed as one)
      let engaged = null;
      // The real boss engaged: awake, fighting you (not dormant, unaware or training), inside bossRange. Nothing else counts.
      for (const e of g.enemies || []) {
        if (miniboss(e) || !e.alive() || !e.awake() || !e.fightingPlayer() || !(e.isBoss() || (named && e.baseDef && e.baseDef.id === named))) continue;
        const dx = e.x - p.x, dz = e.z - p.z;
        if (dx * dx + dz * dz < M.bossRange * M.bossRange) { engaged = e; break; }
      }
      if (engaged) { bossUntil = now + M.bossHold; bossFoe = engaged; }
      else if (bossFoe && !bossFoe.alive()) { bossUntil = -1; bossFoe = null; }   // the boss is dead: its track ends now, not after the hold
    }
    if (now < bossUntil) return L.bossMusic || M.bossLevels[L.id] || M.cues.boss;
    if (g.kind === 'level') return L.music || M.levels[L.id] || M.cues.level;
    return M.cues.arena;
  }

  // A miniboss fighting you within bossRange: the level's song is lifted (tick), and nothing else changes.
  function miniNear(g) {
    const p = g.player;
    if (!p) return false;
    for (const e of g.enemies || []) {
      if (!miniboss(e) || !e.alive() || !e.awake() || !e.fightingPlayer()) continue;
      const dx = e.x - p.x, dz = e.z - p.z;
      if (dx * dx + dz * dz < M.bossRange * M.bossRange) return true;
    }
    return false;
  }

  // The rhythm layer (pass 532): a kick on each beat and a hat on each off-beat, on the music bus, scheduled a little
  // ahead on the audio clock so it holds time. Its level is the miniboss lift, so it fades in and out with the song's
  // speed-up. Each hit is a pair of short nodes that stop themselves; the noise buffer is made once.
  let drumGain = null, drumNoise = null, drumNext = 0, drumHalf = 0, drumHits = 0;
  function kick(c, t) {
    const o = c.createOscillator(), g = c.createGain(); drumHits++;
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(drumGain); o.start(t); o.stop(t + 0.2);
  }
  function hat(c, t) {
    if (!drumNoise) {
      drumNoise = c.createBuffer(1, Math.ceil(c.sampleRate * 0.05), c.sampleRate);
      const d = drumNoise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = drumNoise; f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    src.connect(f); f.connect(g); g.connect(drumGain); src.start(t); src.stop(t + 0.05);
  }
  function drums(level, tempo) {
    const c = audio.ctx;
    if (!c || !audio.mix || audio.offline || c.state !== 'running') return;
    if (!drumGain) { drumGain = c.createGain(); drumGain.gain.value = 0; drumGain.connect(audio.mix); }
    drumGain.gain.setTargetAtTime(level, c.currentTime, 0.05);
    const bpm = wanted && M.tracks[wanted] && M.tracks[wanted].bpm;
    if (!(level > 0.001) || !bpm) { drumNext = 0; return; }
    const half = 30 / (bpm * tempo);   // half a beat: the song's sped-up pulse, in seconds
    if (!drumNext || drumNext < c.currentTime) drumNext = c.currentTime + 0.05;
    while (drumNext < c.currentTime + 0.15) {
      if (drumHalf % 2 === 0) kick(c, drumNext); else hat(c, drumNext);
      drumHalf++; drumNext += half;
    }
  }

  function play(s) {
    const gen = s.gen;
    s.el.play().then(() => { if (s.gen === gen) s.blocked = false; }, e => {
      if (s.gen !== gen || (e && e.name === 'AbortError')) return;   // superseded, or paused before it began: nothing to undo
      if (e && e.name === 'NotAllowedError') s.blocked = true; else s.playing = false;
    });
  }
  // Bring `id` in on the other slot over `fade` s, from `at` s into the track; the current one fades out.
  // `fresh`: from `at` even if that slot is still fading the same track out (the loop's restart).
  function start(id, fade, at, fresh) {
    const next = slot(1 - cur), old = slots[cur];
    if (old && old.track && old.track !== id) pos[old.track] = old.el.currentTime || 0;
    const back = !fresh && next.playing && next.track === id;   // a track still fading out comes back from where it is, with no dip
    if (next.track !== id) { next.el.src = `assets/music/${M.tracks[id].file}${KEY}`; next.track = id; }
    if (!back) { next.level = 0; try { next.el.currentTime = at; } catch (e) { /* not loaded yet: it starts from 0 */ } }
    next.target = 1; next.rate = 1 / Math.max(0.05, fade); next.playing = true; next.gen++;
    play(next);
    if (old) { old.target = 0; old.rate = 1 / Math.max(0.05, fade); }
    cur = 1 - cur;
  }

  // Equal-power crossfade curve (pass 484): a slot's level 0..1 becomes its gain on a sine quarter-wave, so two tracks
  // fading against each other keep the same loudness through the middle (sin² + cos² = 1), with no dip or bump.
  const curve = l => Math.sin(clamp(l, 0, 1) * Math.PI / 2);

  function apply(s, gain) {
    const v = s.gain ? clamp(curve(s.level) * gain, 0, 1) : clamp(curve(s.level) * gain * audio.masterLevel(), 0, 1);
    if (Math.abs(v - s.out) < 0.0005) return;   // unchanged: nothing new on the audio clock
    s.out = v;
    if (s.gain) s.gain.gain.setTargetAtTime(v, audio.ctx.currentTime, 0.03);
    else s.el.volume = v;
  }

  function tick(ms) {
    const dt = last ? clamp((ms - last) / 1000, 0, 0.1) : 0; last = ms; clock += dt;   // a clock that steps back (a test's own) counts as no time
    const c = audio.ctx;
    if (!c || c.state !== 'running' || audio.offline || typeof Game === 'undefined') { for (const s of slots) if (s && s.playing) s.el.pause(); return; }
    const want = pick(Game);
    if (want && M.tracks[want] && want !== wanted) {
      const boss = want === (Game.level && (Game.level.bossMusic || M.bossLevels[Game.level.id])) || want === M.cues.boss;
      start(want, boss ? M.bossFadeIn : M.fade, boss ? 0 : pos[want] || 0);
      wanted = want;
    }
    const s = slots[cur];
    if (s && s.playing && s.el.duration > M.fade * 2 && s.el.duration - s.el.currentTime < M.fade) start(s.track, M.fade, 0, true);   // the loop
    lift += clamp((miniNear(Game) ? 1 : 0) - lift, -dt / M.bossFadeIn, dt / M.bossFadeIn);
    const boost = 1 + (M.minibossLift - 1) * lift, tempo = 1 + (M.minibossTempo - 1) * lift;
    drums(lift * M.minibossDrums * M.volume * setting, tempo);
    // The pause and death level glides over the crossfade time too (pass 484): no step when the menu opens or closes.
    const moodTo = audio.mood === 'pause' ? M.moods.pause : audio.mood === 'death' ? M.moods.death : 1;
    mood += clamp(moodTo - mood, -dt / M.fade, dt / M.fade);

    for (const t of slots) {
      if (!t || !t.track) continue;
      t.level += clamp(t.target - t.level, -t.rate * dt, t.rate * dt);
      if (t.playing && !t.blocked && t.el.paused && t.target > 0) play(t);
      if (t.target === 0 && t.level <= 0.001 && t.playing) { t.playing = false; t.el.pause(); }
      if (Math.abs(t.el.playbackRate - tempo) > 0.0005) t.el.playbackRate = tempo;   // the speed-up (pitch kept)
      apply(t, M.volume * setting * mood * M.tracks[t.track].gain * boost);
    }
  }

  return {
    tick,
    setVolume(v) { setting = clamp(v, 0, 1); },
    // For the tests and tools: what plays now and how loud each slot is.
    state() { return { cue: wanted, slots: slots.filter(Boolean).map(s => ({ track: s.track, level: +s.level.toFixed(3), playing: s.playing, time: s.el.currentTime })) }; },
    pick,
    miniNear,
    // (pass 451) The title's track loading before the first key, on the slot its start() takes: with the page's first
    // media element the browser also opens its audio output, which made the sound engine's first context 50 ms on the
    // first key (tools/bench/first-key.cjs on the laptop).
    prepare() {
      if (slots[1] || !M.tracks[M.cues.title]) return;
      const s = slot(1);
      s.el.src = `assets/music/${M.tracks[M.cues.title].file}${KEY}`; s.track = M.cues.title;
    },
    reset() { bossUntil = -1; bossFoe = null; lift = 0; mood = 1; },
    // For the tests: the miniboss lift (0..1), and the drum hits scheduled so far.
    now: () => clock,
    lift: () => lift,
    drumHits: () => drumHits,
    // For the tests: the equal-power curve, and the times every transition takes (seconds).
    curve,
    times: () => ({ fade: M.fade, bossFadeIn: M.bossFadeIn, mood: M.fade }),
    slots: () => slots.filter(Boolean),
  };
})();

(() => {
  if (typeof window === 'undefined') return;
  // A tap or key lets a play() the browser refused (no gesture yet, iOS) try again.
  const unblock = () => { for (const s of music.slots()) if (s.blocked) { s.blocked = false; s.el.play().catch(() => {}); } };
  for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, unblock, true);
  const loop = ms => { requestAnimationFrame(loop); try { music.tick(ms); } catch (e) { if (!audio.warned.has('music')) { audio.warned.add('music'); console.warn('music: the player failed:', e); } } };
  requestAnimationFrame(loop);
  addEventListener('load', () => setTimeout(() => { try { music.prepare(); } catch (e) { /* the first key starts it as before */ } }, 0), { once: true });
})();

// Checked at load (js/boot.js): every cue, level and boss track names a track, and the numbers are numbers.
function validateMusic() {
  const errors = [], M = MUSIC, ids = new Set(Object.keys(M.tracks)), levels = new Set((typeof ALL_LEVELS !== 'undefined' ? ALL_LEVELS : []).map(l => l.id));
  const pos = v => Number.isFinite(v) && v > 0;
  for (const k of ['volume', 'fade', 'bossFadeIn', 'bossRange', 'bossHold', 'minibossLift', 'minibossTempo']) if (!pos(M[k])) errors.push(`Music: ${k} must be a positive number.`);
  if (!(M.minibossDrums >= 0 && M.minibossDrums <= 1)) errors.push('Music: minibossDrums must be 0..1.');
  if (!Array.isArray(M.minibosses)) errors.push('Music: minibosses must be a list of foe ids.');
  for (const k of ['pause', 'death']) if (!(M.moods[k] >= 0 && M.moods[k] <= 1)) errors.push(`Music: moods.${k} must be 0..1.`);
  for (const [id, t] of Object.entries(M.tracks)) {
    if (typeof t.file !== 'string' || !/^[a-z0-9-]+\.mp3$/.test(t.file)) errors.push(`Music track ${id}: file must be a plain .mp3 name in assets/music/.`);
    if (!(t.gain > 0 && t.gain <= 1)) errors.push(`Music track ${id}: gain must be 0..1.`);
  }
  for (const k of ['title', 'level', 'boss', 'arena']) if (!ids.has(M.cues[k])) errors.push(`Music: cues.${k} names no track ("${M.cues[k]}").`);
  for (const [map, name] of [[M.levels, 'levels'], [M.bossLevels, 'bossLevels']])
    for (const [lv, id] of Object.entries(map)) {
      if (!ids.has(id)) errors.push(`Music: ${name}.${lv} names no track ("${id}").`);
      if (levels.size && !levels.has(lv)) errors.push(`Music: ${name} names no level "${lv}".`);
    }
  const foes = typeof ENEMY_BY_ID !== 'undefined' ? ENEMY_BY_ID : null;
  for (const foe of M.minibosses || []) if (foes && !foes[foe]) errors.push(`Music: minibosses names no foe "${foe}".`);
  for (const L of typeof ALL_LEVELS !== 'undefined' ? ALL_LEVELS : [])
    for (const k of ['music', 'bossMusic']) if (L[k] !== undefined && !ids.has(L[k])) errors.push(`Level ${L.id}: ${k} names no track ("${L[k]}").`);
  return errors;
}
