"""Listen to the game's tracks without a speaker: numbers a person would hear, for each file in assets/music/.

    python tools/music/listen.py [track ...]        (ids from tracks.json; default: all of them)

Per track: loudness (EBU R128, LUFS) and true peak, clipped samples, how much of it sits near silence, brightness
(spectral centroid), how busy it is (onsets a second), its felt tempo, and the loop seam (the level of its first
second against the level just before its tail fades, where js/music.js crossfades end into start). Then each track's
nearest other track by those numbers, so two tracks that would sound alike show up.
Exits non-zero when a track clips, its head is silent, or its seam jumps more than 9 dB. Needs ffmpeg and numpy.
"""
import json, os, re, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'assets', 'music')
SR = 22050
FADE = 2.4   # make-music.py's tail fade, js/data/music.js MUSIC.fade


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def r128(path):
    err = subprocess.run(['ffmpeg', '-v', 'info', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = err[err.rfind('Summary:'):]
    num = lambda k: float(re.search(k + r':\s*(-?[\d.]+|-inf)', tail).group(1).replace('-inf', '-200'))
    return num(r'\bI'), num(r'\bLRA'), num(r'\bPeak')


def db(x):
    return 20 * np.log10(max(float(x), 1e-9))


def features(path):
    full = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    clipped = int(np.sum(np.abs(np.frombuffer(full, dtype=np.float32)) >= 0.999))
    x = decode(path)
    lufs, lra, tp = r128(path)
    hop, win = 512, 2048
    n = 1 + (len(x) - win) // hop
    frames = np.lib.stride_tricks.sliding_window_view(x, win)[::hop][:n] * np.hanning(win)
    mag = np.abs(np.fft.rfft(frames, axis=1))
    freqs = np.fft.rfftfreq(win, 1 / SR)
    rms = np.sqrt(np.mean(frames ** 2, axis=1)) + 1e-9
    loud = np.percentile(rms, 95)
    quiet = float(np.mean(rms < loud * 10 ** (-30 / 20)))   # frames 30 dB under its loud parts
    centroid = float(np.sum(mag * freqs, axis=1).sum() / (mag.sum() + 1e-9))
    flux = np.maximum(np.diff(np.log1p(mag), axis=0), 0).sum(axis=1)
    flux = (flux - flux.mean()) / (flux.std() + 1e-9)
    peaks = (flux[1:-1] > flux[:-2]) & (flux[1:-1] >= flux[2:]) & (flux[1:-1] > 1.0)
    onsets = float(peaks.sum() / (len(x) / SR))
    fps = SR / hop   # felt tempo: the onset envelope's strongest period between 50 and 180 bpm
    env = flux - flux.mean()
    ac = np.correlate(env, env, 'full')[len(env) - 1:]
    lags = np.arange(len(ac))
    ok = (lags >= fps * 60 / 180) & (lags <= fps * 60 / 50)
    tempo = float(60 * fps / lags[ok][np.argmax(ac[ok])])
    dur = len(x) / SR
    head = db(np.sqrt(np.mean(x[:SR] ** 2)))
    pre = x[int((dur - FADE - 2) * SR):int((dur - FADE) * SR)]
    before = db(np.sqrt(np.mean(pre ** 2)))
    return dict(seconds=round(dur, 1), lufs=lufs, lra=lra, truePeak=tp, clipped=clipped, quiet=round(quiet, 3),
                centroid=round(centroid), onsets=round(onsets, 2), tempo=round(tempo), head=round(head, 1),
                seam=round(head - before, 1))


def main():
    with open(os.path.join(HERE, 'tracks.json'), encoding='utf-8') as f:
        tracks = json.load(f)['tracks']
    ids = sys.argv[1:] or list(tracks)
    rows, bad = {}, []
    for tid in tracks:   # every track, for the nearest-neighbour column; failures only for those asked about
        path = os.path.join(OUT, tracks[tid]['file'])
        if os.path.exists(path):
            rows[tid] = features(path)
    keys = ['lufs', 'lra', 'quiet', 'centroid', 'onsets', 'tempo']
    m = np.array([[rows[t][k] for k in keys] for t in rows], dtype=float)
    z = (m - m.mean(0)) / (m.std(0) + 1e-9)
    names = list(rows)
    print(f"{'track':14} {'s':>5} {'LUFS':>6} {'LRA':>5} {'TP':>5} {'clip':>4} {'quiet':>5} {'bright':>6} {'on/s':>5} {'bpm':>4} {'head':>6} {'seam':>5}  nearest (distance)")
    for i, t in enumerate(names):
        r = rows[t]
        d = np.sqrt(((z - z[i]) ** 2).sum(1)); d[i] = np.inf
        j = int(np.argmin(d))
        print(f"{t:14} {r['seconds']:5} {r['lufs']:6} {r['lra']:5} {r['truePeak']:5} {r['clipped']:4} {r['quiet']:5} {r['centroid']:6} {r['onsets']:5} {r['tempo']:4} {r['head']:6} {r['seam']:5}  {names[j]} ({d[j]:.2f})")
        if t in ids:
            if r['clipped'] or r['truePeak'] > 0: bad.append(f'{t}: clips (true peak {r["truePeak"]} dB, {r["clipped"]} samples)')
            if r['head'] < -45: bad.append(f'{t}: its first second is silent ({r["head"]} dB)')
            if abs(r['seam']) > 9: bad.append(f'{t}: the loop seam jumps {r["seam"]} dB')
    for b in bad:
        print('FAIL', b)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
