// The legacy game's globals (js/, quarantined), typed only as far as the new core reads them. Classic-script `const`
// and `function` declarations live in the page's global lexical scope, which ES modules see too: these resolve at
// call time, after the legacy bundle has run. Only src/legacy/ may touch them; the systems in src/systems/ never do.
import type { MusicData } from '../systems/music/director.ts';

export interface LegacyFoe {
  x: number; z: number; baseDef?: { id: string; phases?: unknown };
  alive(): boolean; awake(): boolean; fightingPlayer(): boolean; isBoss(): boolean;
}
export interface LegacyLevel { id: string; music?: string; bossMusic?: string; story?: { boss?: string } }
export interface LegacyGame {
  mode: string; kind?: string; level?: LegacyLevel | null;
  player?: { x: number; z: number } | null; enemies?: LegacyFoe[];
}
export interface LegacyAudio {
  ctx: AudioContext | null; mix: AudioNode | null; offline: boolean; mood: string;
  masterLevel(): number; warned: Set<string>;
}

declare const MUSIC: MusicData;
declare const Game: LegacyGame;
declare const audio: LegacyAudio;
declare const ALL_LEVELS: LegacyLevel[];
declare const ENEMY_BY_ID: Record<string, unknown>;

const has = (f: () => unknown) => { try { f(); return true; } catch { return false; } };
export const legacy = {
  ready: () => has(() => MUSIC) && has(() => Game),
  music: (): MusicData => MUSIC,
  game: (): LegacyGame => Game,
  audio: (): LegacyAudio | null => has(() => audio) ? audio : null,
  levels: (): LegacyLevel[] => has(() => ALL_LEVELS) ? ALL_LEVELS : [],
  foeIds: (): Set<string> | null => has(() => ENEMY_BY_ID) ? new Set(Object.keys(ENEMY_BY_ID)) : null,
};
