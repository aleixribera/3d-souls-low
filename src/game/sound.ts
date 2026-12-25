/** Overtones of a church bell against its strike note: hum, prime, tierce, quint, nominal and up. */
const BELL = [[0.5, 1, 1], [1, 0.8, 0.7], [1.2, 0.7, 0.55], [1.5, 0.4, 0.45], [2, 0.9, 0.4], [2.6, 0.35, 0.25], [3.0, 0.3, 0.2], [4.1, 0.25, 0.12]] as const
/** A struck blade rings at no whole ratios at all. */
const BLADE = [[1, 1, 1], [2.76, 0.8, 0.7], [5.4, 0.55, 0.45], [8.93, 0.35, 0.25], [13.3, 0.2, 0.15]] as const

type Partials = readonly (readonly [ratio: number, gain: number, decay: number])[]

/** All sound but the music is made here, from ringing partials and filtered noise. */
export class Sound {
  private readonly ctx = new AudioContext()
  private readonly master: GainNode
  private readonly music: GainNode
  private readonly effects: GainNode
  private readonly hall: ConvolverNode
  private readonly noise: AudioBuffer
  private readonly songs = new Map<string, { el: HTMLAudioElement; gain: GainNode }>()
  private song = ''
  /** How loud the next sounds are, 0 to 1. */
  near = 1

  constructor() {
    const { ctx } = this
    this.master = ctx.createGain()
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -10
    limit.ratio.value = 8
    this.master.connect(limit).connect(ctx.destination)
    this.music = ctx.createGain()
    this.music.connect(this.master)
    this.effects = ctx.createGain()
    this.effects.connect(this.master)
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const n = this.noise.getChannelData(0)
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1
    // The shaft answers everything: a long, dark tail.
    const tail = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = tail.getChannelData(c)
      let low = 0
      for (let i = 0; i < d.length; i++) {
        low += (Math.random() * 2 - 1 - low) * (0.5 * (1 - i / d.length) + 0.04)
        d[i] = low * (1 - i / d.length) ** 2.4
      }
    }
    this.hall = ctx.createConvolver()
    this.hall.buffer = tail
    const wet = ctx.createGain()
    wet.gain.value = 0.55
    this.hall.connect(wet).connect(this.effects)
  }

  /** Browsers keep sound off until the first press. */
  wake(): void { void this.ctx.resume() }

  /** Both from 0 to 1. */
  setVolume(music: number, effects: number): void {
    this.music.gain.value = 0.55 * music * music
    this.effects.gain.value = effects * effects
  }

  private out(gain: number, wet: number, pan = 0): GainNode {
    const g = this.ctx.createGain(), p = this.ctx.createStereoPanner()
    g.gain.value = gain
    p.pan.value = pan
    const from = this.ctx.createGain()
    from.gain.value = this.near
    g.connect(p).connect(from).connect(this.effects)
    if (wet > 0) {
      const w = this.ctx.createGain()
      w.gain.value = wet
      from.connect(w).connect(this.hall)
    }
    return g
  }

  private ring(partials: Partials, freq: number, gain: number, decay: number, wet: number, pan = 0): void {
    const t = this.ctx.currentTime, out = this.out(gain, wet, pan)
    for (const [ratio, g, d] of partials) {
      if (freq * ratio > 16000) continue
      const o = this.ctx.createOscillator(), e = this.ctx.createGain()
      o.frequency.value = freq * ratio * (1 + (Math.random() - 0.5) * 0.004)
      e.gain.setValueAtTime(0, t)
      e.gain.linearRampToValueAtTime(g / partials.length, t + 0.002)
      e.gain.exponentialRampToValueAtTime(0.0001, t + decay * d + 0.02)
      o.connect(e).connect(out)
      o.start(t)
      o.stop(t + decay * d + 0.05)
    }
  }

  private hiss(type: BiquadFilterType, from: number, to: number, time: number, gain: number, q = 1, wet = 0.2, attack = 0.005, pan = 0): void {
    const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), out = this.out(0, wet, pan)
    s.buffer = this.noise
    f.type = type
    f.Q.value = q
    f.frequency.setValueAtTime(from, t)
    f.frequency.exponentialRampToValueAtTime(to, t + time)
    out.gain.setValueAtTime(0.0001, t)
    out.gain.exponentialRampToValueAtTime(gain, t + attack)
    out.gain.exponentialRampToValueAtTime(0.0001, t + time)
    s.connect(f).connect(out)
    s.start(t, Math.random())
    s.stop(t + time + 0.02)
  }

  private thud(freq: number, time: number, gain: number, wet = 0.3): void {
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), out = this.out(gain, wet)
    o.frequency.setValueAtTime(freq * 2.2, t)
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.05)
    out.gain.setValueAtTime(gain, t)
    out.gain.exponentialRampToValueAtTime(0.0001, t + time)
    o.connect(out)
    o.start(t)
    o.stop(t + time)
  }

  swing(heavy: boolean): void { this.hiss('bandpass', heavy ? 500 : 900, heavy ? 1500 : 2600, heavy ? 0.26 : 0.15, heavy ? 0.5 : 0.3, 1.6, 0.08, 0.05) }
  bigSwing(): void { this.hiss('bandpass', 180, 520, 0.5, 0.9, 1.3, 0.3, 0.22) }
  dash(): void { this.hiss('bandpass', 1400, 400, 0.2, 0.28, 0.9, 0.05, 0.02) }
  hit(open: boolean): void {
    this.hiss('lowpass', 3800, 300, 0.11, open ? 0.8 : 0.5, 0.7, 0.1)
    this.thud(open ? 86 : 120, 0.14, open ? 0.7 : 0.4, 0.1)
    if (!open) this.ring(BLADE, 900, 0.18, 0.12, 0.1)
  }
  /** The best sound in the game: a blade that sings, over a small bell. The last blow of a string sings lower and longer. */
  deflect(last: boolean): void {
    this.ring(BLADE, last ? 1180 : 1480 + Math.random() * 120, last ? 1.1 : 0.85, last ? 0.9 : 0.42, 0.5)
    this.hiss('highpass', 5200, 7800, 0.07, 0.6, 0.6, 0.2)
    this.ring(BELL, last ? 392 : 587, last ? 0.9 : 0.28, last ? 1.9 : 0.6, 0.6)
    if (last) this.thud(62, 0.34, 0.9)
  }
  block(): void { this.ring(BLADE, 520, 0.5, 0.16, 0.15); this.thud(95, 0.16, 0.6, 0.1) }
  /** A blade on closed bronze. */
  rung(count: number, big: boolean): void { this.ring(BELL, (big ? 294 : 440) / 1.19 ** count, 0.5 + 0.35 * count, 1 + 0.9 * count, 0.5 + 0.15 * count); this.ring(BLADE, 760, 0.25, 0.1, 0.1) }
  hurt(): void { this.hiss('lowpass', 1500, 160, 0.24, 1, 0.8, 0.15); this.thud(58, 0.3, 1, 0.2) }
  broken(): void { this.ring(BELL, 196, 1.2, 2.6, 0.9); this.hiss('lowpass', 5000, 200, 0.5, 0.8, 0.6, 0.5) }
  finish(): void { this.hiss('lowpass', 2600, 120, 0.5, 1.3, 0.8, 0.5); this.thud(44, 0.7, 1.5, 0.6); this.ring(BLADE, 640, 0.6, 0.9, 0.7) }
  slam(): void { this.thud(38, 0.8, 1.6, 0.7); this.hiss('lowpass', 1800, 90, 0.7, 1.2, 0.7, 0.6) }
  splash(big: boolean): void { this.hiss('lowpass', big ? 2600 : 3400, 240, big ? 0.9 : 0.45, big ? 1.3 : 0.6, 0.6, 0.5, 0.02); if (big) this.thud(46, 0.5, 0.8, 0.5) }
  /** Red: cannot be guarded. */
  omen(): void { this.ring(BLADE, 210, 0.9, 0.7, 0.7); this.hiss('bandpass', 2400, 500, 0.4, 0.35, 4, 0.5, 0.02) }
  step(heavy: boolean): void { if (heavy) this.thud(42, 0.2, 0.55, 0.25); this.hiss('lowpass', heavy ? 500 : 900, 160, heavy ? 0.16 : 0.07, heavy ? 0.4 : 0.09, 0.7, 0.08) }
  crumble(): void { this.hiss('lowpass', 900, 70, 2.4, 1.5, 0.6, 0.8, 0.1); this.thud(32, 1.8, 1.4, 0.8) }
  /** The great bell, far below. Each toll is nearer and lower. */
  toll(count: number): void { this.ring(BELL, 130 / 1.12 ** count, 1.6 + count * 0.4, 7, 1); this.thud(44, 1.2, 1 + count * 0.2, 0.8) }
  /** The ropes of something very heavy, giving way one after the other. */
  snap(): void { for (const [f, g] of [[900, 0.5], [620, 0.7], [380, 1]] as const) this.hiss('bandpass', f * 4, f, 0.16, g, 1.4, 0.5, 0.002); this.thud(70, 0.3, 0.8, 0.5) }
  /** Air over the top of the tower, for a while. */
  wind(seconds: number): void { this.hiss('bandpass', 260, 420, seconds, 0.3, 0.7, 0.3, seconds * 0.35) }
  /** One stroke of a string to come. The last is lower, so the ear knows the count is full. */
  call(big: boolean, last: boolean): void { this.ring(BELL, (big ? 330 : 660) * (last ? 0.75 : 1), last ? 1.5 : 1.15, last ? 1.3 : 0.7, 0.5); this.ring(BLADE, big ? 990 : 1980, 0.3, 0.09, 0.1) }
  art(id: string): void {
    this.ring(BELL, id === 'mend' ? 523 : id === 'still' ? 698 : 262, 1.2, 2.2, 0.8)
    if (id === 'toll' || id === 'fall') this.hiss('bandpass', 300, 2200, 0.4, 0.9, 1.2, 0.4, 0.2)
  }
  /** The song that mends them: two voices a third apart. */
  hymn(): void { for (const f of [392, 494]) this.ring([[1, 1, 1], [2, 0.4, 0.8], [3, 0.2, 0.6]], f, 0.8, 1.6, 0.9) }
  /** Something climbs out of the floor. */
  rise(): void { this.hiss('lowpass', 300, 1100, 0.8, 0.9, 0.7, 0.5, 0.3); this.thud(50, 0.5, 0.7, 0.4) }
  /** A bell small enough to be kind. */
  rest(): void { this.ring(BELL, 440, 1, 4, 1) }
  /** Death, bought off. */
  spared(): void { this.ring(BLADE, 2100, 0.9, 1.4, 0.8); this.ring(BELL, 784, 0.8, 1.6, 0.8) }
  choose(): void { this.ring(BELL, 523, 0.5, 1.2, 0.6) }
  move(): void { this.ring(BLADE, 1900, 0.09, 0.06, 0.1) }

  /** Fades to a song; '' fades to silence. */
  play(name: string, fade = 1.6): void {
    if (name === this.song) return
    const t = this.ctx.currentTime, old = this.songs.get(this.song)
    this.song = name
    if (old) {
      old.gain.gain.cancelScheduledValues(t)
      old.gain.gain.setTargetAtTime(0, t, fade / 3)
      setTimeout(() => { if (this.songs.get(this.song) !== old) old.el.pause() }, fade * 1500)
    }
    if (!name) return
    let next = this.songs.get(name)
    if (!next) {
      const el = new Audio(`music/${name}.mp3`)
      el.loop = true
      const gain = this.ctx.createGain()
      gain.gain.value = 0
      this.ctx.createMediaElementSource(el).connect(gain).connect(this.music)
      next = { el, gain }
      this.songs.set(name, next)
    }
    next.el.currentTime = 0
    void next.el.play().catch(() => {})
    next.gain.gain.cancelScheduledValues(t)
    next.gain.gain.setTargetAtTime(1, t, fade / 3)
  }
}
