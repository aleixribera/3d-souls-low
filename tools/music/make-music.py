"""Make the game's music with ACE-Step 1.5 (a local music model), then cut each track into a loop for assets/music/.

Setup, once (about 10 GB with the models, which it downloads on the first run):
    git clone https://github.com/ACE-Music/ACE-Step-1.5 <ace>   &&   cd <ace>   &&   uv sync
Run (from this repo; an RTX card with 8 GB is enough: the 2B turbo model and the 0.6B planner):
    uv run --project <ace> python tools/music/make-music.py [track ...] [--takes N] [--ace <ace>]
      track      ids from tracks.json (default: all of them)
      --takes N  candidates per track (seeds seed, seed+1, ...); each lands in .scratch/music/<id>-<seed>.wav
      --offload  keep the models in system memory between uses (slower; fits an 8 GB card next to open apps)
      --no-plan  skip the 0.6B planner (no audio-code planning): much lighter, for a card that stalls on it
      --pick ID=SEED   cut that take into assets/music/<file> (ffmpeg on PATH) without generating anything
Every track's prompt, tempo, key, length and chosen seed live in tools/music/tracks.json, so any track can be made again.
"""
import argparse, json, os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
SCRATCH = os.path.join(REPO, '.scratch', 'music')
OUT = os.path.join(REPO, 'assets', 'music')


def load():
    with open(os.path.join(HERE, 'tracks.json'), encoding='utf-8') as f:
        return json.load(f)


def generate(tracks, ids, takes, ace, offload=False, plan=True):
    sys.path.insert(0, ace)
    os.chdir(ace)
    from acestep.handler import AceStepHandler
    from acestep.llm_inference import LLMHandler
    from acestep.inference import GenerationParams, GenerationConfig, generate_music
    dit = AceStepHandler()
    msg, ok = dit.initialize_service(project_root=ace, config_path='acestep-v15-turbo', device='auto', offload_to_cpu=offload, offload_dit_to_cpu=offload)
    if not ok:
        sys.exit(f'DiT failed: {msg}')
    lm = None
    if plan:
        from acestep.model_downloader import ensure_lm_model
        ok, msg = ensure_lm_model('acestep-5Hz-lm-0.6B', os.path.join(ace, 'checkpoints'))   # not in the main bundle
        if not ok:
            sys.exit(f'LM download failed: {msg}')
        lm = LLMHandler()
        msg, ok = lm.initialize(checkpoint_dir=os.path.join(ace, 'checkpoints'), lm_model_path='acestep-5Hz-lm-0.6B',
                                backend='pt', device='auto', offload_to_cpu=offload, dtype=None)
        if not ok:
            sys.exit(f'LM failed: {msg}')
    os.makedirs(SCRATCH, exist_ok=True)
    for tid in ids:
        t = tracks[tid]
        for k in range(takes):
            seed = t['seed'] + k
            params = GenerationParams(task_type='text2music', thinking=plan, caption=t['caption'], lyrics='[Instrumental]',
                                      instrumental=True, bpm=t['bpm'], keyscale=t['key'], timesignature='4',
                                      duration=t['seconds'], inference_steps=8, guidance_scale=1.0, seed=seed)
            t0 = time.time()
            res = generate_music(dit, lm, params=params, config=GenerationConfig(batch_size=1, audio_format='wav',
                                 use_random_seed=False, seeds=[seed]), save_dir=SCRATCH)
            if not res.success:
                print(f'{tid} seed {seed}: FAILED {res.status_message}')
                continue
            src = res.audios[0]['path']
            dst = os.path.join(SCRATCH, f'{tid}-{seed}.wav')
            os.replace(src, dst)
            print(f'{tid} seed {seed}: {dst} ({time.time() - t0:.1f}s)')


def sound_end(src):
    """Where the take's sound ends: the start of the run of silences (under -45 dB) that reaches the file's end, else None."""
    r = subprocess.run(['ffmpeg', '-i', src, '-af', 'silencedetect=n=-45dB:d=0.3', '-f', 'null', '-'], capture_output=True, text=True)
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout)
    spans = []
    for line in r.stderr.splitlines():
        if 'silence_start:' in line:
            spans.append([float(line.split('silence_start:')[1]), dur])
        elif 'silence_end:' in line and spans:
            spans[-1][1] = float(line.split('silence_end:')[1].split('|')[0])
    if not spans or spans[-1][1] < dur - 0.05:
        return None
    start = spans[-1][0]
    for st, en in reversed(spans[:-1]):   # silences that touch it are the same tail
        if en >= start - 0.05:
            start = st
        else:
            break
    return round(start, 2)


def cut(tracks, tid, seed):
    """The take as a loop: its head faded in over 50 ms, its tail out over the player's crossfade, mono-safe stereo,
    loudness-matched (EBU R128, -16 LUFS), 128 kb/s MP3 (every browser plays it)."""
    t = tracks[tid]
    src = os.path.join(SCRATCH, f'{tid}-{seed}.wav')
    os.makedirs(OUT, exist_ok=True)
    dst = os.path.join(OUT, t['file'])
    end = sound_end(src) or t['seconds']   # recorded in tracks.json, found again from the take each time
    fade = 2.4
    af = f"atrim=0:{end},afade=t=in:d=0.05,afade=t=out:st={end - fade}:d={fade},loudnorm=I=-16:TP=-1.5:LRA=11"
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-af', af, '-ar', '44100', '-ac', '2', '-b:a', '128k', dst], check=True)
    t['seed'] = seed
    t['end'] = end
    print(f'{tid}: {dst} (0-{end} s)')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('ids', nargs='*')
    ap.add_argument('--takes', type=int, default=1)
    ap.add_argument('--ace', default=os.environ.get('ACE_STEP'), help='the ACE-Step checkout (or set ACE_STEP)')
    ap.add_argument('--pick', action='append', default=[])
    ap.add_argument('--offload', action='store_true')
    ap.add_argument('--no-plan', dest='plan', action='store_false')
    a = ap.parse_args()
    data = load()
    tracks = data['tracks']
    if a.pick:
        for p in a.pick:
            tid, seed = p.split('=')
            cut(tracks, tid, int(seed))
        with open(os.path.join(HERE, 'tracks.json'), 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2)
            f.write('\n')
        return
    generate(tracks, a.ids or list(tracks), a.takes, os.path.abspath(a.ace), a.offload, a.plan)


if __name__ == '__main__':
    main()
