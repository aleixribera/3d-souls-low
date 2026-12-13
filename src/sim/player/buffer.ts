// The Souls-style input buffer and the counter's reach, rebuilt from the old game's Player (src/game/player.ts) —
// bufferInputs, COUNTER_FROM — the same rules, typed. The one remembered press: while busy, a roll or attack press is
// remembered only if it comes within bufferWindow s of the moment that action becomes possible (earlier presses,
// mashing, are dropped). One slot: the latest press replaces the one before, and it is kept for wait + bufferGrace s
// (a step decays it) until it comes out at the first frame the action is allowed. A body mid-blow that cannot be
// cancelled also keeps a deflect press, to come out at the cancel point.
//
// Simulation code: no DOM, no Three, nothing allocated per frame.

import { PS } from './states.ts';

/** The tuning the buffer reads (CONFIG.player's buffer fields). */
export interface BufferTuning {
  /** s of the moment the action is allowed the press may come, to be remembered. */
  bufferWindow: number;
  /** s the remembered press is then kept for, past that moment. */
  bufferGrace: number;
}

/** What one step of the buffer is called with (the old game's Player reads CONFIG through it). */
export interface BufferContext {
  /** The whole config: the sim step (CONFIG.step) and the player's buffer tuning are read from it. */
  player: { step: number } & { player: BufferTuning };
  /** The moveset whose ground attacks' keys go through the buffer. */
  moveset: { ground: Record<string, string> };
}

/** The one remembered press: its action and the s left of it (the body holds it; `buffer`). */
export interface BufferedPress { action: string; time: number }

/** A body the buffer steps: the old game's Player (src/game/player.ts) already is one. */
export interface BufferOwner {
  /** The one remembered press, or null. */
  buffer: BufferedPress | null;
  /** The body's state (a PS name). */
  state: string;
  /** Whether the state is in `group` (the body's PLAYER_GROUPS). */
  in(group: string): boolean;
  /** Where the presses come from (the body's Controls). */
  ctl: { consume(action: string): boolean };
  /** s until `action` could come out of the current state; Infinity if it cannot. */
  untilAllowed(action: string): number;
  /** A mid-blow body that a dash or a deflect can cut short (the body's cancellable). */
  cancellable(): boolean;
}

/** The states the counter key cuts short at once (the old game's COUNTER_FROM): free, mid-blow, mid-dash, landing, a
 *  bot's guard. The owner reads it through Array.includes (src/game/player.ts counterPress). */
export const COUNTER_FROM_STATES = [PS.IDLE, PS.WALK, PS.ATTACK, PS.ROLL, PS.LAND, PS.BLOCK] as const;

// The tuning, taken from CONFIG once (it never changes): bufferStep allocates nothing per step.
let tuning: { T: BufferTuning, groundActions: readonly string[], deflectActions: readonly string[] } | null = null;

/** One step of the buffer on `owner` (its moveset's ground attacks and the two keys that arm a deflect are the old
 *  game's Player's own): ages the remembered press and takes the presses of a busy body's busy states. Returns the
 *  press kept, or null: a roll or a ground attack pressed within bufferWindow s of the moment it is allowed, or a
 *  deflect pressed in a blow that cannot be cancelled (kept for the cancel point, as a dash is). */
export function bufferStep(owner: BufferOwner, C: BufferContext): BufferedPress | null {
  const t = (tuning ??= { T: { bufferWindow: C.player.player.bufferWindow, bufferGrace: C.player.player.bufferGrace }, groundActions: Object.keys(C.moveset.ground), deflectActions: ['block', 'parry'] });
  if (owner.buffer && (owner.buffer.time -= C.player.step) <= 0) owner.buffer = null;
  if (!owner.in('buffers')) return owner.buffer;
  for (const action of ['roll', ...t.groundActions]) {
    if (!owner.ctl.consume(action)) continue;
    const wait = owner.untilAllowed(action);
    if (wait <= t.T.bufferWindow) owner.buffer = { action, time: wait + t.T.bufferGrace };
  }
  // A deflect pressed in a blow too (pass 308): kept for the cancel point, as a dash is.
  if (owner.state === PS.ATTACK && !owner.cancellable() && (owner.ctl.consume(t.deflectActions[0]) as unknown as number) | (owner.ctl.consume(t.deflectActions[1]) as unknown as number)) {
    const wait = owner.untilAllowed('roll');
    if (wait <= t.T.bufferWindow) owner.buffer = { action: 'block', time: wait + t.T.bufferGrace };
  }
  return owner.buffer;
}
