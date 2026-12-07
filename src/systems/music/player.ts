// The music player: two decks that crossfade on an equal-power curve, a loop made by crossfading a track's end into
// its own start (no codec padding gap), the miniboss lift (louder, faster with pitch kept, a kick-and-hat layer on the
// song's own beat), and the pause/death mood. It only plays what the director asks for.
//
// Signal path: <audio> -> MediaElementSource -> deck gain -> the sound engine's mix bus. Streaming <audio> rather than
// decoded buffers: a decoded three-minute track is ~60 MB of PCM, a streamed one a few hundred kB.
import type { MusicData } from './director.ts';

/** The sound engine the music plays into (the game's mix bus, its context, and the pause/death mood). */
export interface MusicBus {
  readonly ctx: AudioContext | null;
  readonly mix: AudioNode | null;
  readonly offline: boolean;
  readonly mood: 'open' | 'pause' | 'death' | string;
  /** The master level (0..1), for pages that cannot route <audio> through Web Audio (file://). */
  masterLevel(): number;
}

interface Deck {
  el: HTMLAudioElement; gain: GainNode | null; wired: boolean;
  track: string | null; level: number; target: number; rate: number;
  playing: boolean; out: number; gen: number; blocked: boolean;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Equal-power curve: two decks fading against each other keep the same loudness through the middle (sin² + cos² = 1). */
export const curve = (l: number) => Math.sin(clamp(l, 0, 1) * Math.PI / 2);

export class MusicPlayer {
  readonly decks: Deck[] = [];
  private cur = 0;
  private resume: Record<string, number> = {};   // where each track was left, so a level's song picks up where it stopped
  private playingCue: string | null = null;
  private setting = 0.6;
  private liftLevel = 0;
  private moodLevel = 1;
  private drumGain: GainNode | null = null;
  private drumNoise: AudioBuffer | null = null;
  private drumNext = 0;
  private drumHalf = 0;
  drumHits = 0;

  private readonly data: MusicData;
  private readonly bus: () => MusicBus | null;
  private readonly url: (file: string) => string;

  constructor(data: MusicData, bus: () => MusicBus | null, url: (file: string) => string) { this.data = data; this.bus = bus; this.url = url; }

  get cue(): string | null { return this.playingCue; }
  get lift(): number { return this.liftLevel; }
  setVolume(v: number): void { this.setting = clamp(v, 0, 1); }
  reset(): void { this.liftLevel = 0; this.moodLevel = 1; }

  private viaGraph(): boolean { return typeof location === 'undefined' || location.protocol !== 'file:'; }

  private deck(i: number): Deck {
    let d = this.decks[i];
    if (!d) {
      const el = new Audio();
      el.preload = 'auto';
      if (this.viaGraph()) el.crossOrigin = 'anonymous';
      (el as HTMLAudioElement & { preservesPitch: boolean }).preservesPitch = true;
      d = this.decks[i] = { el, gain: null, wired: false, track: null, level: 0, target: 0, rate: 1, playing: false, out: -1, gen: 0, blocked: false };
    }
    const bus = this.bus();
    if (!d.wired && this.viaGraph() && bus?.ctx && bus.mix && !bus.offline) {
      d.wired = true;
      try {
        const src = bus.ctx.createMediaElementSource(d.el);
        d.gain = bus.ctx.createGain(); d.gain.gain.value = 0;
        src.connect(d.gain); d.gain.connect(bus.mix);
        d.el.volume = 1; d.out = -1;
      } catch { d.gain = null; }
    }
    return d;
  }

  /** Load the title track before the first key (opening the audio output early keeps the first key's sound quick). */
  prepare(): void {
    if (this.decks[1] || !this.data.tracks[this.data.cues.title]) return;
    const d = this.deck(1);
    d.el.src = this.url(this.data.tracks[this.data.cues.title].file); d.track = this.data.cues.title;
  }

  /** After a key or tap: try again any play() the browser refused for want of a gesture. */
  unblock(): void { for (const d of this.decks) if (d?.blocked) { d.blocked = false; d.el.play().catch(() => {}); } }

  private play(d: Deck): void {
    const gen = d.gen;
    d.el.play().then(() => { if (d.gen === gen) d.blocked = false; }, (e: DOMException) => {
      if (d.gen !== gen || e?.name === 'AbortError') return;
      if (e?.name === 'NotAllowedError') d.blocked = true; else d.playing = false;
    });
  }

  /** Bring `id` in on the other deck over `fade` s from `at` s into it; the current deck fades out. */
  private start(id: string, fade: number, at: number, fresh: boolean): void {
    const next = this.deck(1 - this.cur), old = this.decks[this.cur];
    if (old?.track && old.track !== id) this.resume[old.track] = old.el.currentTime || 0;
    const back = !fresh && next.playing && next.track === id;   // still fading out: it comes back from where it is
    if (next.track !== id) { next.el.src = this.url(this.data.tracks[id].file); next.track = id; }
    if (!back) { next.level = 0; try { next.el.currentTime = at; } catch { /* not loaded yet: from 0 */ } }
    next.target = 1; next.rate = 1 / Math.max(0.05, fade); next.playing = true; next.gen++;
    this.play(next);
    if (old) { old.target = 0; old.rate = 1 / Math.max(0.05, fade); }
    this.cur = 1 - this.cur;
  }

  /** One frame: `track` from the director (null keeps the current), `boss` if it is a boss song (it starts from its top, faster). */
  tick(dt: number, track: string | null, boss: boolean, minibossNear: boolean): void {
    const M = this.data, bus = this.bus(), c = bus?.ctx;
    if (!bus || !c || c.state !== 'running' || bus.offline) { for (const d of this.decks) if (d?.playing) d.el.pause(); return; }
    if (track && M.tracks[track] && track !== this.playingCue) {
      this.start(track, boss ? M.bossFadeIn : M.fade, boss ? 0 : this.resume[track] || 0, false);
      this.playingCue = track;
    }
    const d = this.decks[this.cur];
    if (d?.playing && d.el.duration > M.fade * 2 && d.el.duration - d.el.currentTime < M.fade) this.start(d.track!, M.fade, 0, true);   // the loop

    this.liftLevel += clamp((minibossNear ? 1 : 0) - this.liftLevel, -dt / M.bossFadeIn, dt / M.bossFadeIn);
    const boost = 1 + (M.minibossLift - 1) * this.liftLevel, tempo = 1 + (M.minibossTempo - 1) * this.liftLevel;
    const moodTo = bus.mood === 'pause' ? M.moods.pause : bus.mood === 'death' ? M.moods.death : 1;
    this.moodLevel += clamp(moodTo - this.moodLevel, -dt / M.fade, dt / M.fade);
    this.drums(bus, this.liftLevel * M.minibossDrums * M.volume * this.setting * this.moodLevel, tempo);   // the drums duck with the song

    for (const t of this.decks) {
      if (!t?.track) continue;
      t.level += clamp(t.target - t.level, -t.rate * dt, t.rate * dt);
      if (t.playing && !t.blocked && t.el.paused && t.target > 0) this.play(t);
      if (t.target === 0 && t.level <= 0.001 && t.playing) { t.playing = false; t.el.pause(); }
      if (Math.abs(t.el.playbackRate - tempo) > 0.0005) t.el.playbackRate = tempo;
      this.apply(bus, t, M.volume * this.setting * this.moodLevel * M.tracks[t.track].gain * boost);
    }
  }

  private apply(bus: MusicBus, d: Deck, gain: number): void {
    const v = d.gain ? clamp(curve(d.level) * gain, 0, 1) : clamp(curve(d.level) * gain * bus.masterLevel(), 0, 1);
    if (Math.abs(v - d.out) < 0.0005) return;
    d.out = v;
    if (d.gain) d.gain.gain.setTargetAtTime(v, bus.ctx!.currentTime, 0.03);
    else d.el.volume = v;
  }

  // The miniboss rhythm layer: a kick on each beat, a hat on each off-beat, on the music bus, scheduled a little ahead
  // on the audio clock so it holds time with the sped-up song.
  private drums(bus: MusicBus, level: number, tempo: number): void {
    const c = bus.ctx!;
    if (!bus.mix) return;
    if (!this.drumGain) { this.drumGain = c.createGain(); this.drumGain.gain.value = 0; this.drumGain.connect(bus.mix); }
    this.drumGain.gain.setTargetAtTime(level, c.currentTime, 0.05);
    const bpm = this.playingCue ? this.data.tracks[this.playingCue]?.bpm : undefined;
    if (!(level > 0.001) || !bpm) { this.drumNext = 0; return; }
    const half = 30 / (bpm * tempo);
    if (!this.drumNext || this.drumNext < c.currentTime) this.drumNext = c.currentTime + 0.05;
    while (this.drumNext < c.currentTime + 0.15) {
      if (this.drumHalf % 2 === 0) this.kick(c, this.drumNext); else this.hat(c, this.drumNext);
      this.drumHalf++; this.drumNext += half;
    }
  }
  private kick(c: AudioContext, t: number): void {
    const o = c.createOscillator(), g = c.createGain(); this.drumHits++;
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(this.drumGain!); o.start(t); o.stop(t + 0.2);
  }
  private hat(c: AudioContext, t: number): void {
    if (!this.drumNoise) {
      this.drumNoise = c.createBuffer(1, Math.ceil(c.sampleRate * 0.05), c.sampleRate);
      const data = this.drumNoise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.drumNoise; f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    src.connect(f); f.connect(g); g.connect(this.drumGain!); src.start(t); src.stop(t + 0.05);
  }
}
