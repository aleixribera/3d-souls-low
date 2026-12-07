// The music director: what should play, decided from what the game shows. Pure logic, no audio and no game objects:
// the caller describes the moment as a MusicView each frame and gets a MusicCue back.
//
// The rules (Aleix, 2026-12-07):
//   - menus and the title: the title track;
//   - inside a level: exactly one song, the level's own, from the first step to the last;
//   - a miniboss fighting you lifts that same song (louder, a little faster, a rhythm layer): never another track;
//   - the boss's song plays only during the active boss fight: from the moment the boss engages you until it dies or
//     stops fighting you (a short grace covers a boss that turns away for a moment);
//   - lamps, lanterns, cutscenes, pause and loading never change the song (they are sound effects or moods).

export interface MusicTrack { file: string; gain: number; bpm?: number; title?: string }
export interface MusicData {
  volume: number; fade: number; bossFadeIn: number; bossRange: number; bossHold: number;
  moods: { pause: number; death: number };
  tracks: Record<string, MusicTrack>;
  cues: { title: string; level: string; boss: string; arena: string };
  levels: Record<string, string>;
  bossLevels: Record<string, string>;
  minibosses: string[];
  minibossLift: number; minibossTempo: number; minibossDrums: number;
}

/** One foe as the director needs it. `boss`: the level's real boss (not a miniboss). `miniboss`: a named miniboss. */
export interface MusicFoe { x: number; z: number; alive: boolean; awake: boolean; fighting: boolean; boss: boolean; miniboss: boolean }
export type MusicMode = 'menu' | 'loading' | 'play' | 'pause' | 'other';
export interface MusicView {
  mode: MusicMode;
  /** 'level' (Story, practice levels) or 'arena' (Boss Rush, duels). */
  kind: 'level' | 'arena';
  level?: { id: string; music?: string; bossMusic?: string };
  player?: { x: number; z: number };
  foes: readonly MusicFoe[];
}
export type MusicState = 'title' | 'level' | 'boss' | 'arena' | 'hold';
export interface MusicCue {
  /** The track to play, or null to keep whatever plays (loading). */
  track: string | null;
  state: MusicState;
  /** A miniboss is fighting you: the level song's lift should ease to 1 (else to 0). */
  minibossNear: boolean;
}

export class MusicDirector {
  private levelId: string | null = null;
  private bossUntil = -Infinity;   // the grace after the boss stops fighting you (not after it dies)
  private bossEngaged = false;
  private readonly data: MusicData;

  constructor(data: MusicData) { this.data = data; }

  reset(): void { this.levelId = null; this.bossUntil = -Infinity; this.bossEngaged = false; }

  /** What should play at `now` (seconds, any monotonic clock). */
  update(view: MusicView, now: number): MusicCue {
    const M = this.data;
    if (view.mode === 'loading') return { track: null, state: 'hold', minibossNear: false };   // keep whatever plays
    if (view.mode !== 'play' && view.mode !== 'pause') return { track: M.cues.title, state: 'title', minibossNear: false };
    const L = view.level;
    if ((L?.id ?? null) !== this.levelId) { this.levelId = L?.id ?? null; this.bossUntil = -Infinity; this.bossEngaged = false; }

    const p = view.player, r2 = M.bossRange * M.bossRange;
    const near = (f: MusicFoe) => !!p && (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < r2;
    let bossFighting = false, bossAlive = false, minibossNear = false;
    for (const f of view.foes) {
      if (!f.alive) continue;
      if (f.boss) {
        bossAlive = true;
        // A fight begins when the boss engages you close by; once begun it lasts while the boss fights you, anywhere.
        if (f.awake && f.fighting && (this.bossEngaged || near(f))) bossFighting = true;
      } else if (f.miniboss && f.awake && f.fighting && near(f)) minibossNear = true;
    }
    if (bossFighting) { this.bossEngaged = true; this.bossUntil = now + M.bossHold; }
    else if (!bossAlive) { this.bossEngaged = false; this.bossUntil = -Infinity; }   // the boss died: its song ends now
    else if (now >= this.bossUntil) this.bossEngaged = false;

    if (now < this.bossUntil) {
      const track = (L && (L.bossMusic || M.bossLevels[L.id])) || M.cues.boss;
      return { track, state: 'boss', minibossNear: false };
    }
    if (view.kind === 'level') {
      const track = (L && (L.music || M.levels[L.id])) || M.cues.level;
      return { track, state: 'level', minibossNear };
    }
    return { track: M.cues.arena, state: 'arena', minibossNear: false };
  }
}

/** Every rule the data must keep; returned as readable lines (empty: fine). */
export function validateMusicData(M: MusicData, levels: readonly { id: string; music?: string; bossMusic?: string }[] = [], foeIds: ReadonlySet<string> | null = null): string[] {
  const errors: string[] = [], ids = new Set(Object.keys(M.tracks)), levelIds = new Set(levels.map(l => l.id));
  const pos = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;
  for (const k of ['volume', 'fade', 'bossFadeIn', 'bossRange', 'bossHold', 'minibossLift', 'minibossTempo'] as const) if (!pos(M[k])) errors.push(`Music: ${k} must be a positive number.`);
  if (!(M.minibossDrums >= 0 && M.minibossDrums <= 1)) errors.push('Music: minibossDrums must be 0..1.');
  if (!Array.isArray(M.minibosses)) errors.push('Music: minibosses must be a list of foe ids.');
  for (const k of ['pause', 'death'] as const) if (!(M.moods[k] >= 0 && M.moods[k] <= 1)) errors.push(`Music: moods.${k} must be 0..1.`);
  for (const [id, t] of Object.entries(M.tracks)) {
    if (typeof t.file !== 'string' || !/^[a-z0-9-]+\.mp3$/.test(t.file)) errors.push(`Music track ${id}: file must be a plain .mp3 name in assets/music/.`);
    if (!(t.gain > 0 && t.gain <= 1)) errors.push(`Music track ${id}: gain must be 0..1.`);
  }
  for (const k of ['title', 'level', 'boss', 'arena'] as const) if (!ids.has(M.cues[k])) errors.push(`Music: cues.${k} names no track ("${M.cues[k]}").`);
  for (const [map, name] of [[M.levels, 'levels'], [M.bossLevels, 'bossLevels']] as const)
    for (const [lv, id] of Object.entries(map)) {
      if (!ids.has(id)) errors.push(`Music: ${name}.${lv} names no track ("${id}").`);
      if (levelIds.size && !levelIds.has(lv)) errors.push(`Music: ${name} names no level "${lv}".`);
    }
  if (foeIds) for (const foe of M.minibosses) if (!foeIds.has(foe)) errors.push(`Music: minibosses names no foe "${foe}".`);
  for (const L of levels) for (const k of ['music', 'bossMusic'] as const) if (L[k] !== undefined && !ids.has(L[k]!)) errors.push(`Level ${L.id}: ${k} names no track ("${L[k]}").`);
  return errors;
}
