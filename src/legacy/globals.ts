// The legacy game's names (src/game, moved from js/ and not typed yet), typed only as far as the new core reads them,
// read through the game's registry of live top-level names (src/game/late.js) at call time. Only src/legacy/ may touch
// them; the systems in src/systems/ never do.
import type { MusicData } from '../systems/music/director.ts';
import { late } from '../game/late.js';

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

const L = late as unknown as {
  MUSIC?: MusicData; Game?: LegacyGame; audio?: LegacyAudio; ALL_LEVELS?: LegacyLevel[]; ENEMY_BY_ID?: Record<string, unknown>;
};

export const legacy = {
  ready: () => L.MUSIC !== undefined && L.Game !== undefined,
  music: (): MusicData => L.MUSIC as MusicData,
  game: (): LegacyGame => L.Game as LegacyGame,
  audio: (): LegacyAudio | null => L.audio ?? null,
  levels: (): LegacyLevel[] => L.ALL_LEVELS ?? [],
  foeIds: (): Set<string> | null => L.ENEMY_BY_ID ? new Set(Object.keys(L.ENEMY_BY_ID)) : null,
};
