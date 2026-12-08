// The open world's sounds, made in Web Audio at run time (no sound files): blows that thud, counters that ring, a
// whoosh for dodges and vaults, a deep hit for Executions, and the sea and wind under it all. Starts on the first key or
// click (browsers allow audio only after one). The volume comes from the game's settings (0..1).
//
// View code.

export type Sound = 'swing' | 'hit' | 'heavy' | 'counter' | 'glance' | 'whoosh' | 'execute' | 'blast' | 'hurt' | 'kill' | 'stun' | 'roar' | 'tell' | 'tellRed' | 'finisher' | 'sting' | 'stingBoss';

export class Sfx {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private sea: GainNode | null = null;
  private readonly volume: number;
  /** the music's own input to the mix (the song player plays into it: view/music.ts) */
  private musicIn: GainNode | null = null;
  /** the song's mood: 'pause' and 'death' duck it */
  mood: 'open' | 'pause' | 'death' = 'open';

  constructor() {
    let v = 0.8;
    try { const s = JSON.parse(localStorage.getItem('combat-arena-3d.settings') || 'null'); if (s && typeof s.volume === 'number') v = s.volume; } catch { /* default */ }
    this.volume = Math.max(0, Math.min(1, v));
    const start = () => { this.start(); removeEventListener('keydown', start); removeEventListener('pointerdown', start); };
    addEventListener('keydown', start); addEventListener('pointerdown', start);
  }

  private start(): void {
    if (this.ctx) return;   // with the sounds muted it still starts: the songs play into it
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.out = c.createGain(); this.out.gain.value = this.volume * 0.7;
    const comp = c.createDynamicsCompressor(); this.out.connect(comp); comp.connect(c.destination);
    this.musicIn = c.createGain(); this.musicIn.connect(comp);
    // one second of white noise, reused by every sound
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0); let s = 7;
    for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
    // the sea: low noise that swells and falls
    const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    this.sea = c.createGain(); this.sea.gain.value = 0.09;
    const lfo = c.createOscillator(), lfoGain = c.createGain(); lfo.frequency.value = 0.13; lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain); lfoGain.connect(this.sea.gain); lfo.start();
    src.connect(lp); lp.connect(this.sea); this.sea.connect(this.out); src.start();
  }

  /** The sound engine as the song player wants it: null until the first key starts the audio. */
  bus(): { ctx: AudioContext | null; mix: AudioNode | null; offline: boolean; mood: string; masterLevel(): number } | null {
    return this.ctx ? { ctx: this.ctx, mix: this.musicIn, offline: false, mood: this.mood, masterLevel: () => 1 } : null;
  }

  /** How loud the sea is (0..1): full at sea and on the shore, softer inland. */
  seaLevel(v: number): void { if (this.sea && this.ctx) this.sea.gain.setTargetAtTime(0.03 + v * 0.1, this.ctx.currentTime, 0.5); }

  private burst(t: number, dur: number, f0: number, f1: number, q: number, gain: number, type: BiquadFilterType = 'bandpass'): void {
    const c = this.ctx!, src = c.createBufferSource(); src.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.out!); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  private tone(t: number, dur: number, f0: number, f1: number, gain: number, type: OscillatorType = 'sine'): void {
    const c = this.ctx!, o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.out!); o.start(t); o.stop(t + dur + 0.05);
  }

  /** Plays `s`; `level` 0..1 scales it (a far sound is softer). */
  play(s: Sound, level = 1): void {
    if (!this.ctx || !this.out || level <= 0.02) return;
    const t = this.ctx.currentTime, L = level, pitch = 0.92 + Math.random() * 0.16;
    switch (s) {
      // a blow: a body thump (low, short), the crack of contact (bright noise) and, for blades, a slice on top
      case 'swing': this.burst(t, 0.14, 700 * pitch, 3200 * pitch, 1.4, 0.2 * L); break;
      case 'whoosh': this.burst(t, 0.28, 500, 1800, 0.8, 0.22 * L); break;
      case 'hit':
        this.tone(t, 0.1, 170 * pitch, 55, 0.7 * L); this.burst(t, 0.05, 3200 * pitch, 1200, 1.2, 0.45 * L);
        this.burst(t, 0.12, 600, 200, 0.9, 0.5 * L, 'lowpass'); break;
      case 'heavy':
        this.tone(t, 0.2, 120 * pitch, 38, 0.95 * L); this.burst(t, 0.07, 2600 * pitch, 900, 1.1, 0.55 * L);
        this.burst(t, 0.18, 900, 160, 0.8, 0.7 * L, 'lowpass'); this.burst(t + 0.01, 0.09, 6000, 3500, 2, 0.15 * L); break;
      case 'finisher':
        this.tone(t, 0.3, 95 * pitch, 30, 1.0 * L); this.burst(t, 0.1, 2400, 700, 1, 0.65 * L);
        this.burst(t, 0.3, 1100, 120, 0.7, 0.8 * L, 'lowpass'); this.tone(t, 0.25, 600 * pitch, 560 * pitch, 0.06 * L, 'triangle'); break;
      // a captain shows himself: a low drum hit under a brass-like stab (a ring's boss: a bigger, darker one)
      case 'sting': case 'stingBoss': {
        const big = s === 'stingBoss', root = big ? 73.4 : 98;
        this.tone(t, big ? 1.2 : 0.7, 90, 34, 0.9 * L); this.burst(t, big ? 0.9 : 0.5, 700, 90, 0.7, 0.6 * L, 'lowpass');
        for (const r of big ? [1, 1.189, 1.414, 2] : [1, 1.189, 1.5]) this.tone(t + 0.02, big ? 1.6 : 0.9, root * r * 2, root * r * 1.96, 0.09 * L, 'sawtooth');
        break;
      }
      case 'counter':
        for (const h of [1, 2.76, 5.4]) this.tone(t, 0.55 / h + 0.12, 820 * h * pitch, 800 * h * pitch, 0.14 * L, 'triangle');
        this.burst(t, 0.06, 5000, 3000, 2, 0.35 * L); this.tone(t, 0.14, 170, 60, 0.6 * L); this.burst(t, 0.14, 800, 180, 0.8, 0.45 * L, 'lowpass'); break;
      case 'glance': for (const h of [1, 2.3, 4.1]) this.tone(t, 0.35 / h, 1200 * h * pitch, 1150 * h * pitch, 0.08 * L, 'triangle'); break;
      case 'execute':
        this.tone(t, 0.55, 85, 26, 1.1 * L); this.burst(t, 0.4, 1300, 120, 0.8, 0.8 * L, 'lowpass'); this.burst(t + 0.02, 0.12, 3500, 1400, 1.5, 0.4 * L);
        this.tone(t, 0.7, 220, 200, 0.08 * L, 'sawtooth'); break;
      case 'blast': this.tone(t, 0.7, 70, 25, 1.0 * L); this.burst(t, 0.6, 2500, 150, 0.6, 0.7 * L, 'lowpass'); break;
      case 'hurt': this.tone(t, 0.18, 200, 80, 0.6 * L, 'sawtooth'); this.burst(t, 0.12, 900, 300, 1, 0.45 * L, 'lowpass'); this.burst(t, 0.04, 2500, 1500, 1.2, 0.3 * L); break;
      case 'kill': this.tone(t, 0.3, 95, 40, 0.6 * L); this.burst(t + 0.05, 0.25, 500, 120, 0.7, 0.35 * L, 'lowpass'); break;
      case 'stun': this.tone(t, 0.25, 300, 120, 0.35 * L, 'square'); this.burst(t, 0.1, 1800, 600, 2, 0.25 * L); break;
      // a foe near you starts a blow: a bright ring (counter it), or a low rising growl (dodge it)
      case 'tell': this.tone(t, 0.16, 1900 * pitch, 2300 * pitch, 0.07 * L, 'triangle'); this.tone(t, 0.12, 3800 * pitch, 4400 * pitch, 0.03 * L, 'sine'); break;
      case 'tellRed': this.tone(t, 0.32, 110, 190, 0.3 * L, 'sawtooth'); this.burst(t, 0.3, 400, 1400, 1.5, 0.18 * L); break;
      case 'roar': this.tone(t, 0.9, 140, 70, 0.5 * L, 'sawtooth'); this.burst(t, 0.9, 700, 300, 0.7, 0.4 * L); break;
    }
  }
}
