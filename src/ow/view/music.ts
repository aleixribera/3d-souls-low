// The Open World's songs (finish-line row 13): each ring has its own, each ring boss his own, and they cross on an
// equal-power fade, never a cut. The shared music director (src/systems/music/director.ts) decides what plays; this
// file only tells it what the page shows: the ring the player is in, and the captains fighting him.
//
//   - anywhere in a ring, ashore or at sea: the ring's song (rings.json `song`); sailing into the next ring crosses
//     into its song over `fade` s, and a song left picks up where it stopped when you come back;
//   - a ring's boss fighting you (whoever is drawn as the boss: the song is the ring's, `bossSong`): his song, from its
//     top, over `bossFadeIn` s; it holds `bossHold` s if he turns away and ends, crossing back, when he falls;
//   - any other captain: the shared encounter layer, as Shadow of War scores a captain: a sting as he shows himself
//     (view/sfx.ts 'sting') and the ring's song lifted while he fights you (louder, a touch faster, a beat under it);
//   - pause and death duck the song (the mood); nothing else changes it.
//
// View code: pure but for the player, which plays into the page's sound engine (view/sfx.ts).
import type { OwData } from '../sim/data.ts';
import { MusicDirector, type MusicCue, type MusicFoe, type MusicView } from '../../systems/music/director.ts';
import { MusicPlayer, type MusicBus } from '../../systems/music/player.ts';

/** A captain in sight as the music needs him: his id, where he is, and whether he is alive and fighting. */
export interface CaptainNear { id: string; x: number; z: number; alive: boolean; fighting: boolean }

/** The song of the ring whose boss `id` is, or undefined for any other captain. */
export const bossSongOf = (d: OwData, id: string): string | undefined => d.rings.find(g => g.boss === id)?.bossSong;

/** The moment as the director sees it. `ring`: the ring index the player is in. Several captains can fight at once
 *  (a risen grunt beside his captain): the song keys off a ring's boss among them; the rest are the encounter layer. */
export function ringMusicView(d: OwData, ring: number, player: { x: number; z: number }, captains: readonly CaptainNear[], paused: boolean): MusicView {
  const g = d.rings[Math.max(0, Math.min(d.rings.length - 1, ring))];
  let bossMusic: string | undefined;
  for (const c of captains) if (c.alive && c.fighting) { bossMusic = bossSongOf(d, c.id); if (bossMusic) break; }
  bossMusic ??= captains.map(c => bossSongOf(d, c.id)).find(Boolean);
  const foes: MusicFoe[] = captains.map(c => {
    const boss = !!bossMusic && bossSongOf(d, c.id) === bossMusic;
    return { x: c.x, z: c.z, alive: c.alive, awake: c.alive, fighting: c.fighting, boss, miniboss: !boss };
  });
  return { mode: paused ? 'pause' : 'play', kind: 'level', level: { id: g.id, music: g.song, bossMusic }, player, foes };
}

/** The page's songs: the director and the two-deck player, ticked each frame. */
export class RingMusic {
  readonly director: MusicDirector;
  readonly player: MusicPlayer;
  private clock = 0;
  last: MusicCue | null = null;

  constructor(d: OwData, bus: () => MusicBus | null) {
    this.director = new MusicDirector(d.music);
    this.player = new MusicPlayer(d.music, bus, file => `assets/music/${file}`);
    let v = 0.6;
    try { const s = JSON.parse(localStorage.getItem('combat-arena-3d.settings') || 'null'); if (s && typeof s.music === 'number') v = s.music / 10; } catch { /* default */ }
    this.player.setVolume(v);
    for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, () => this.player.unblock(), true);
  }

  tick(dt: number, view: MusicView): MusicCue {
    this.clock += dt;
    const cue = this.director.update(view, this.clock);
    this.player.tick(dt, cue.track, cue.state === 'boss', cue.minibossNear);
    this.last = cue;
    return cue;
  }

  /** For tests and the bench: what plays and how the decks stand. */
  state(): { cue: string | null; state: string | null; decks: { track: string | null; level: number; playing: boolean; time: number }[] } {
    return { cue: this.player.cue, state: this.last?.state ?? null,
      decks: this.player.decks.filter(Boolean).map(s => ({ track: s.track, level: +s.level.toFixed(3), playing: s.playing, time: +s.el.currentTime.toFixed(2) })) };
  }
}
