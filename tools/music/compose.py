"""Write the Open World's songs as code: a small synthesizer and a composer, no music model and no GPU.

    python tools/music/compose.py [track ...]      (ids from compose.json; default: all of them)

Each song's key, tempo, chords, instruments and sections live in tools/music/compose.json; its seed draws the
melodies, so a song comes out the same every run. The take is written to .scratch/music/<id>-compose.wav, then cut
exactly as make-music.py cuts an ACE-Step take (a 50 ms head fade, the tail faded over the player's crossfade,
-16 LUFS, 128 kb/s MP3) into assets/music/<file>. Runs on a laptop CPU in seconds a song. Needs numpy, scipy, ffmpeg.

Why code and not the model: ACE-Step stalled on an 8 GB card next to open apps and loaded the PC for an hour
(2026-12-08); Aleix asked for work that does not weigh on his machine.
"""
import json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, lfilter, sosfilt, fftconvolve

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
SCRATCH = os.path.join(REPO, '.scratch', 'music')
OUT = os.path.join(REPO, 'assets', 'music')
SR = 44100

SCALES = {'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10], 'dorian': [0, 2, 3, 5, 7, 9, 10],
          'harmonic': [0, 2, 3, 5, 7, 8, 11], 'phrygian': [0, 1, 3, 5, 7, 8, 10]}
NOTE = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def lp(x, f, order=2):
    return sosfilt(butter(order, min(f, SR * 0.45), 'low', fs=SR, output='sos'), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)


def bp(x, f, q=4.0):
    lo, hi = f / (1 + 0.5 / q), f * (1 + 0.5 / q)
    return sosfilt(butter(2, [lo, min(hi, SR * 0.45)], 'band', fs=SR, output='sos'), x)


def env(n, a=0.01, d=0.1, s=0.7, r=0.1):
    """ADSR over n samples (the release inside n)."""
    a, d, r = int(a * SR), int(d * SR), int(r * SR)
    e = np.full(n, s, dtype=np.float64)
    a = min(a, n); e[:a] = np.linspace(0, 1, a, endpoint=False) if a else e[:a]
    dd = min(d, n - a)
    if dd > 0: e[a:a + dd] = np.linspace(1, s, dd)
    r = min(r, n)
    if r: e[n - r:] *= np.linspace(1, 0, r)
    return e


def additive(f, n, amps, vib=0.0, vibf=5.5, detune=0.0, phase=0.0):
    t = np.arange(n) / SR
    fm = f * (1 + detune) * (1 + vib * np.sin(2 * np.pi * vibf * t) * np.clip(t / 0.25, 0, 1))
    ph = 2 * np.pi * np.cumsum(fm) / SR + phase
    out = np.zeros(n)
    for k, a in enumerate(amps, 1):
        if a == 0 or f * k > SR * 0.42: continue
        out += a * np.sin(k * ph)
    return out


SAW = [1 / k for k in range(1, 33)]
SQR = [(1 / k if k % 2 else 0) for k in range(1, 33)]


# ---- instruments: (freq, samples, velocity, rng) -> mono -------------------------------------------------------------
def i_accordion(f, n, v, R):
    x = additive(f, n, SQR[:14], vib=0.0, detune=0.0) + 0.7 * additive(f, n, SQR[:14], detune=0.004)
    t = np.arange(n) / SR
    return lp(x * (1 + 0.12 * np.sin(2 * np.pi * 6 * t)), 3200) * env(n, 0.03, 0.1, 0.8, 0.06) * v * 0.18


def i_fiddle(f, n, v, R):
    x = additive(f, n, SAW[:24], vib=0.006, vibf=5.8)
    return bp(lp(x, 4200), 1800, 0.7) * env(n, 0.06, 0.1, 0.85, 0.08) * v * 0.32


def i_whistle(f, n, v, R):
    x = additive(f, n, [1, 0.12, 0.05], vib=0.005, vibf=6)
    x += 0.04 * bp(R.standard_normal(n), f * 2, 3)
    return x * env(n, 0.04, 0.05, 0.8, 0.06) * v * 0.22


def i_brass(f, n, v, R):
    x = additive(f, n, SAW[:20], vib=0.002)
    e = env(n, 0.06, 0.25, 0.75, 0.12)
    bright, dull = lp(x, 2600), lp(x, 700)
    return (dull * (1 - e) + bright * e) * e * v * 0.26


def i_horn(f, n, v, R):
    x = additive(f, n, SAW[:12])
    return lp(x, 1400) * env(n, 0.12, 0.3, 0.8, 0.2) * v * 0.3


def i_strings(f, n, v, R):
    x = sum(additive(f, n, SAW[:18], detune=d, vib=0.003) for d in (-0.005, 0.0, 0.006))
    return lp(x, 2400) * env(n, 0.25, 0.3, 0.85, 0.3) * v * 0.1


def i_ostinato(f, n, v, R):
    x = additive(f, n, SAW[:16])
    return lp(x, 1800) * env(n, 0.005, 0.12, 0.4, 0.05) * v * 0.22


def i_pad(f, n, v, R):
    x = sum(additive(f, n, SAW[:10], detune=d) for d in (-0.007, 0.0, 0.007))
    return lp(x, 1100) * env(n, 0.6, 0.5, 0.9, 0.6) * v * 0.08


def i_choir(f, n, v, R):
    x = sum(additive(f, n, SAW[:28], detune=d, vib=0.004, vibf=4.8) for d in (-0.006, 0.0, 0.005))
    y = bp(x, 700, 3) + 0.7 * bp(x, 1150, 4) + 0.25 * bp(x, 2600, 5)
    return y * env(n, 0.5, 0.4, 0.9, 0.5) * v * 0.22


def i_organ(f, n, v, R):
    x = additive(f, n, [1, 0.7, 0.5, 0.35, 0, 0.25, 0, 0.2]) + 0.5 * additive(f / 2, n, [1, 0.4])
    return x * env(n, 0.02, 0.1, 0.9, 0.1) * v * 0.11


def i_bass(f, n, v, R):
    x = additive(f, n, [1, 0.5, 0.33, 0.2, 0.12])
    return lp(x, 600) * env(n, 0.005, 0.15, 0.6, 0.05) * v * 0.42


def i_pluck(f, n, v, R):
    # Karplus-Strong: a burst of noise through a damped comb tuned to the note
    N = max(2, int(SR / f))
    x = np.zeros(n); x[:N] = R.uniform(-1, 1, N)
    a = np.zeros(N + 2); a[0] = 1; a[N] = -0.497; a[N + 1] = -0.497
    y = lfilter([1], a, x)
    return lp(y, 5000) * env(n, 0.001, 0.05, 1, 0.04) * v * 0.32


def i_harp(f, n, v, R):
    return i_pluck(f, n, v, R) * 0.9 + additive(f, n, [1, 0.2]) * np.exp(-np.arange(n) / SR * 3) * v * 0.08


def i_bell(f, n, v, R):
    t = np.arange(n) / SR
    mod = np.sin(2 * np.pi * f * 3.5 * t) * 2.2 * np.exp(-t * 4)
    return np.sin(2 * np.pi * f * t + mod) * np.exp(-t * 2.2) * env(n, 0.002, 0, 1, 0.05) * v * 0.16


def i_drone(f, n, v, R):
    x = additive(f, n, SAW[:20]) + 0.6 * additive(f * 1.5, n, SAW[:14])
    t = np.arange(n) / SR
    return lp(x, 1600 + 400 * np.sin(2 * np.pi * 0.3 * t).mean()) * env(n, 0.4, 0.2, 0.9, 0.4) * v * 0.06


INSTR = {k[2:]: fn for k, fn in globals().items() if k.startswith('i_')}


# ---- drums ------------------------------------------------------------------------------------------------------------
def d_kick(R, v):
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 45 + 90 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * v * 0.9


def d_taiko(R, v):
    n = int(0.9 * SR); t = np.arange(n) / SR
    f = 60 + 70 * np.exp(-t * 18)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5)
    skin = lp(R.standard_normal(n), 900) * np.exp(-t * 25) * 0.5
    return (body + skin) * v * 0.95


def d_timpani(R, v):
    n = int(1.2 * SR); t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * 73 * r * t) for a, r in ((1, 1), (0.5, 1.5), (0.3, 1.98)))
    return (x * np.exp(-t * 3) + lp(R.standard_normal(n), 500) * np.exp(-t * 30) * 0.4) * v * 0.6


def d_snare(R, v):
    n = int(0.22 * SR); t = np.arange(n) / SR
    return (bp(R.standard_normal(n), 2500, 1) * np.exp(-t * 18) * 0.7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * 0.5) * v * 0.55


def d_hat(R, v):
    n = int(0.06 * SR); t = np.arange(n) / SR
    return hp(R.standard_normal(n), 7000) * np.exp(-t * 70) * v * 0.25


def d_tamb(R, v):
    n = int(0.12 * SR); t = np.arange(n) / SR
    return bp(R.standard_normal(n), 6500, 2) * np.exp(-t * 35) * v * 0.3


def d_anvil(R, v):
    n = int(0.6 * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, d in ((1180, 7), (2710, 9), (4390, 12), (620, 6)))
    return x * v * 0.12


def d_crash(R, v):
    n = int(1.8 * SR); t = np.arange(n) / SR
    return hp(R.standard_normal(n), 4000) * np.exp(-t * 2.2) * v * 0.22


def d_tom(R, v):
    n = int(0.4 * SR); t = np.arange(n) / SR
    f = 110 + 60 * np.exp(-t * 20)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8) * v * 0.6


DRUM = {k[2:]: fn for k, fn in globals().items() if k.startswith('d_')}


# ---- the composer -----------------------------------------------------------------------------------------------------
class Song:
    def __init__(self, spec):
        self.s = spec
        self.R = np.random.default_rng(spec['seed'])
        self.bpm = spec['bpm']; self.beat = 60 / self.bpm
        self.root = 12 * 4 + NOTE[spec['key']] + 12   # the key's note in octave 4 (MIDI)
        self.scale = SCALES[spec['scale']]
        self.bars = spec['bars']
        self.n = int((self.bars * 4 * self.beat + 3.0) * SR)
        self.L = np.zeros(self.n); self.Rch = np.zeros(self.n)
        self.wet = np.zeros((2, self.n))

    def deg(self, d, octave=0):
        """Scale degree d (0-based, may run past 7) to MIDI."""
        o, k = divmod(d, 7)
        return self.root + 12 * (o + octave) + self.scale[k]

    def chord(self, bar):
        prog = self.s['chords']
        return prog[bar % len(prog)]

    def put(self, x, at, pan=0.0, wet=0.3):
        i = int(at * SR)
        if i >= self.n: return
        x = x[:self.n - i]
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        self.L[i:i + len(x)] += x * l * (1 - wet * 0.5); self.Rch[i:i + len(x)] += x * r * (1 - wet * 0.5)
        self.wet[0, i:i + len(x)] += x * l * wet; self.wet[1, i:i + len(x)] += x * r * wet

    def note(self, inst, midi, at, beats, v=1.0, pan=0.0, wet=0.3):
        n = max(64, int(beats * self.beat * SR))
        self.put(INSTR[inst](hz(midi), n, v, self.R), at, pan, wet)

    def hit(self, drum, at, v=1.0, pan=0.0, wet=0.15):
        self.put(DRUM[drum](self.R, v), at, pan, wet)

    def t(self, bar, beat=0.0):
        return (bar * 4 + beat) * self.beat

    # a melody: a two-bar motif drawn from chord tones and steps, its answer, and variations by section
    def motif(self, rhythm, span=4):
        notes, d = [], 0
        for k, (b, l) in enumerate(rhythm):
            step = self.R.choice([-2, -1, -1, 1, 1, 2, 0, 3, -3]) if k else self.R.choice([0, 2, 4])
            d = int(np.clip(d + step, -2, span + 3))
            notes.append((b, l, d))
        return notes

    def render(self):
        S = self.s
        sections = S['sections']   # [{bars, layers:[...], v}]
        motifs = {}
        rhythms = {
            'folk': [(0, 1), (1, 0.5), (1.5, 0.5), (2, 1), (3, 1), (4, 1.5), (5.5, 0.5), (6, 2)],
            'long': [(0, 2), (2, 1), (3, 1), (4, 3), (7, 1)],
            'call': [(0, 1.5), (1.5, 0.5), (2, 2), (4, 0.5), (4.5, 0.5), (5, 1), (6, 2)],
            'drive': [(0, 0.5), (0.5, 0.5), (1, 1), (2, 0.5), (2.5, 0.5), (3, 1), (4, 0.75), (4.75, 0.25), (5, 1), (6, 0.5), (6.5, 0.5), (7, 1)],
            'riff': [(0, 0.5), (0.75, 0.25), (1, 0.5), (1.5, 0.5), (2, 0.5), (2.75, 0.75), (3.5, 0.5)],
        }
        for name, m in S['melodies'].items():
            motifs[name] = self.motif(rhythms[m['rhythm']], m.get('span', 4))
        bar0 = 0
        for sec in sections:
            for b in range(sec['bars']):
                bar = bar0 + b
                self.bar(bar, b, sec, motifs)
            bar0 += sec['bars']
        # the reverb: a stereo tail of decaying noise, darker as it fades
        tail = S.get('reverb', 2.2)
        n = int(tail * SR); t = np.arange(n) / SR
        ir = [lp(self.R.standard_normal(n), 5000) * np.exp(-t * 6.9 / tail) for _ in range(2)]
        for c in range(2): ir[c][0] = 0
        L = self.L + fftconvolve(self.wet[0], ir[0])[:self.n] * 0.12
        Rr = self.Rch + fftconvolve(self.wet[1], ir[1])[:self.n] * 0.12
        x = np.stack([L, Rr], 1)
        x = hp(x.T, 30).T
        x /= max(1e-9, np.abs(x).max()) / 0.9
        return x

    def bar(self, bar, b, sec, motifs):
        S, L = self.s, set(sec['layers'])
        c = self.chord(bar)            # a chord as a scale degree (0 = the key's root)
        V = sec.get('v', 1.0)
        triad = [c, c + 2, c + 4]
        # chords: pads, strings, choir, organ hold the bar (or two)
        for inst in ('pad', 'strings', 'choir', 'organ', 'drone'):
            if inst in L and (b % S.get('hold', 1) == 0):
                hold = 4 * S.get('hold', 1)
                notes = [self.deg(c, -2)] if inst == 'drone' else [self.deg(d, -1 if inst != 'choir' else 0) for d in triad]
                for k, m in enumerate(notes): self.note(inst, m, self.t(bar), hold, V * 0.9, pan=(k - 1) * 0.4, wet=0.5)
        if 'bass' in L:
            pat = S.get('bass', 'root')
            hits = {'root': [(0, 2), (2, 2)], 'walk': [(0, 1), (1, 1), (2, 1), (3, 1)], 'gallop': [(0, 0.5), (0.5, 0.25), (0.75, 0.25), (1, 0.5), (1.5, 0.25), (1.75, 0.25), (2, 0.5), (2.5, 0.25), (2.75, 0.25), (3, 0.5), (3.5, 0.5)],
                    'eighths': [(k * 0.5, 0.5) for k in range(8)], 'slow': [(0, 4)]}[pat]
            for k, (bt, l) in enumerate(hits):
                d = c if pat != 'walk' else [c, c + 2, c + 4, c + 2][k % 4]
                self.note('bass', self.deg(d, -2), self.t(bar, bt), l * 0.95, V * (1 if bt % 1 == 0 else 0.7), wet=0.1)
        if 'ostinato' in L:
            step = S.get('ostStep', 0.5)
            for k in range(int(4 / step)):
                d = [c, c + 4, c + 2, c + 4][k % 4] if S.get('ostShape') == 'arp' else (c if k % 2 == 0 else c + 4 if k % 4 == 1 else c + 7)
                self.note('ostinato', self.deg(d, -1), self.t(bar, k * step), step * 0.9, V * (0.9 if k % 2 == 0 else 0.65), pan=0.3 * (1 if k % 2 else -1), wet=0.2)
        for inst in ('pluck', 'harp', 'bell'):
            if inst in L:
                step = 0.5 if inst != 'bell' else 1
                order = [0, 1, 2, 1, 2, 3, 2, 1] if inst != 'harp' else [0, 1, 2, 3, 4, 3, 2, 1]
                for k in range(int(4 / step)):
                    d = (triad + [c + 7, c + 9])[order[k % len(order)]]
                    self.note(inst, self.deg(d, 0 if inst == 'bell' else -1 if inst == 'pluck' else 0), self.t(bar, k * step), step * 3, V * 0.8, pan=0.5 if inst == 'pluck' else -0.5, wet=0.45)
        # melodies: each layer names a melody from the spec and the instrument that plays it
        for key in [l for l in L if ':' in l]:
            inst, mel = key.split(':')
            m = S['melodies'][mel]
            notes = motifs[mel]
            half = b % 2          # a motif spans two bars
            phrase = (b // 2) % 4  # AABA: the third pair answers higher
            lift = 2 if phrase == 2 else 0
            last = phrase == 3
            for (bt, l, d) in notes:
                if (bt >= 4) != bool(half): continue
                at = bt - 4 * half
                dd = d + lift + (0 if not last or bt < 6 else -d)   # the last phrase comes home to the root
                # keep to the chord on strong beats
                if at % 2 == 0: dd = min(triad + [x + 7 for x in triad] + [x - 7 for x in triad], key=lambda x: abs(x - dd))
                self.note(inst, self.deg(dd, m.get('octave', 0)), self.t(bar, at), l * 0.95, V * m.get('v', 1.0), pan=m.get('pan', 0.0), wet=0.35)
        self.drums(bar, b, sec, L, V)

    def drums(self, bar, b, sec, L, V):
        S = self.s
        pat = S.get('drums', {})
        fill = (b % 8 == 7)
        for drum, beats in pat.items():
            if drum not in L and 'drums' not in L: continue
            if drum + '-' in L: continue
            for bt in beats:
                if fill and bt >= 2 and drum not in ('hat', 'tamb'): continue
                self.hit(drum, self.t(bar, bt), V * (1.0 if bt % 1 == 0 else 0.75), pan=0.2 if drum in ('hat', 'tamb') else 0)
        if fill and ('drums' in L or 'fills' in L):
            kind = S.get('fill', 'tom')
            for k in range(8):
                self.hit(kind, self.t(bar, 2 + k * 0.25), V * (0.5 + k * 0.06), pan=-0.4 + k * 0.1)
        if b == 0 and 'crash' in L: self.hit('crash', self.t(bar), V)
        if 'anvil' in L and b % 2 == 1: self.hit('anvil', self.t(bar, 3.5), V * 0.8, pan=0.4)
        if 'thunder' in L and b % 8 == 4:
            n = int(4 * SR); t = np.arange(n) / SR
            x = lp(self.R.standard_normal(n), 220) * (np.exp(-t * 1.2) * (1 + np.sin(2 * np.pi * 3.1 * t) * 0.4))
            self.put(x * 0.9 * V, self.t(bar, 1), pan=-0.3, wet=0.4)
        if 'waves' in L and b % 4 == 0:
            n = int(self.t(4) * SR); t = np.arange(n) / SR
            x = lp(self.R.standard_normal(n), 900) * (0.5 - 0.5 * np.cos(2 * np.pi * t / (n / SR))) * 0.12
            self.put(x * V, self.t(bar), pan=0.5, wet=0.3)
        if 'embers' in L:
            for _ in range(6):
                at = self.t(bar, self.R.uniform(0, 4)); n = int(0.01 * SR)
                self.put(hp(self.R.standard_normal(n), 3000) * 0.15, at, pan=self.R.uniform(-0.8, 0.8), wet=0.2)


def write_wav(path, x):
    import wave
    y = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())


def cut(src, dst, end):
    """make-music.py's cut: head faded in over 50 ms, tail out over the player's crossfade, -16 LUFS, 128 kb/s MP3."""
    fade = 2.4
    af = f"atrim=0:{end},afade=t=in:d=0.05,afade=t=out:st={end - fade}:d={fade},loudnorm=I=-16:TP=-1.5:LRA=11"
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-af', af, '-ar', '44100', '-ac', '2', '-b:a', '128k', dst], check=True)


def main():
    with open(os.path.join(HERE, 'compose.json'), encoding='utf-8') as f:
        specs = json.load(f)['songs']
    ids = sys.argv[1:] or list(specs)
    os.makedirs(SCRATCH, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    for tid in ids:
        s = specs[tid]
        song = Song(s)
        x = song.render()
        wav = os.path.join(SCRATCH, f'{tid}-compose.wav')
        write_wav(wav, x)
        end = round(s['bars'] * 4 * 60 / s['bpm'] + 2.4, 2)   # the last bar plus the crossfade's tail
        cut(wav, os.path.join(OUT, s['file']), end)
        print(f'{tid}: assets/music/{s["file"]} ({end} s)')


if __name__ == '__main__':
    main()
