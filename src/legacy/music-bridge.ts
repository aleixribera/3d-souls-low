// The new music (src/systems/music) driving the legacy game: its Game becomes a MusicView each frame, and the old
// global `music` API (settings, tests, tools) is kept on top of the director and the player.
import { MusicDirector, validateMusicData, type MusicView, type MusicFoe, type MusicMode } from '../systems/music/director.ts';
import { MusicPlayer, curve } from '../systems/music/player.ts';
import { legacy, type LegacyGame } from './globals.ts';

const MODES: Record<string, MusicMode> = { menu: 'menu', loading: 'loading', play: 'play', pause: 'pause', lab: 'play' };

/** The legacy Game as the director sees it. */
export function viewOf(g: LegacyGame, minibosses: readonly string[]): MusicView {
  const L = g.level || undefined, named = L?.story?.boss;
  const foes: MusicFoe[] = [];
  for (const e of g.enemies || []) {
    const id = e.baseDef?.id, mini = !!id && minibosses.includes(id);
    foes.push({ x: e.x, z: e.z, alive: e.alive(), awake: e.awake(), fighting: e.fightingPlayer(), miniboss: mini,
      boss: !mini && (e.isBoss() || (!!named && id === named)) });
  }
  return { mode: MODES[g.mode] ?? 'other', kind: g.kind === 'level' ? 'level' : 'arena',
    level: L && { id: L.id, music: L.music, bossMusic: L.bossMusic }, player: g.player ? { x: g.player.x, z: g.player.z } : undefined, foes };
}

export function installMusic(): void {
  let director: MusicDirector | null = null, player: MusicPlayer | null = null, askDirector: MusicDirector | null = null;
  let clock = 0, last = 0, volume = 0.6;
  const parts = () => {
    if (!director && legacy.ready()) {
      const M = legacy.music();
      director = new MusicDirector(M);
      player = new MusicPlayer(M, () => legacy.audio(), file => `assets/music/${file}`);
      player.setVolume(volume);
    }
    return director && player ? { director, player, M: legacy.music() } : null;
  };
  const isBossTrack = (track: string | null) => {
    const M = legacy.music(), L = legacy.game().level;
    return !!track && (track === (L && (L.bossMusic || M.bossLevels[L.id])) || track === M.cues.boss);
  };
  const api = {
    tick(ms: number) {
      const dt = last ? Math.min(Math.max((ms - last) / 1000, 0), 0.1) : 0; last = ms; clock += dt;
      const p = parts(); if (!p) return;
      const cue = p.director.update(viewOf(legacy.game(), p.M.minibosses), clock);
      p.player.tick(dt, cue.track, isBossTrack(cue.track), cue.minibossNear);
    },
    setVolume(v: number) { volume = v; player?.setVolume(v); },
    state() { return { cue: player?.cue ?? null, slots: (player?.decks ?? []).filter(Boolean).map(s => ({ track: s.track, level: +s.level.toFixed(3), playing: s.playing, time: s.el.currentTime })) }; },
    // a question (tests, tools): its own director, so it never disturbs the one the game's loop drives
    pick(g: LegacyGame, now = clock) { const p = parts(); if (!p) return null; askDirector ??= new MusicDirector(p.M); return askDirector.update(viewOf(g, p.M.minibosses), now).track ?? p.player.cue; },
    miniNear(g: LegacyGame) {
      const p = parts(); if (!p) return false;
      const v = viewOf(g, p.M.minibosses), r2 = p.M.bossRange ** 2;
      return !!v.player && v.foes.some(f => f.miniboss && f.alive && f.awake && f.fighting && (f.x - v.player!.x) ** 2 + (f.z - v.player!.z) ** 2 < r2);
    },
    prepare() { parts()?.player.prepare(); },
    reset() { director?.reset(); player?.reset(); },
    now: () => clock,
    lift: () => player?.lift ?? 0,
    drumHits: () => player?.drumHits ?? 0,
    curve,
    times: () => { const M = legacy.music(); return { fade: M.fade, bossFadeIn: M.bossFadeIn, mood: M.fade }; },
    slots: () => (player?.decks ?? []).filter(Boolean),
  };
  Object.assign(window, {
    music: api,
    validateMusic: () => validateMusicData(legacy.music(), legacy.levels(), legacy.foeIds()),
  });
  for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, () => player?.unblock(), true);
  const loop = (ms: number) => {
    requestAnimationFrame(loop);
    try { api.tick(ms); } catch (e) {
      const a = legacy.audio();
      if (a && !a.warned.has('music')) { a.warned.add('music'); console.warn('music: the player failed:', e); }
    }
  };
  requestAnimationFrame(loop);
  addEventListener('load', () => setTimeout(() => { try { api.prepare(); } catch { /* the first key starts it */ } }, 0), { once: true });
}
