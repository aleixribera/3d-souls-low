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

/** The one remembered press: its action and the s left of it (the owner holds it; `BufferOwner.buffer`). */
export interface BufferedPress { action: string; time: number }

export interface BufferOwner {
  /** The one remembered press, or null. */
  buffer: BufferedPress | null;
  /** The body's state (a PS name). */
  state: string;
  /** The sim step (s), which ages the remembered press. */
  step: number;
  /** Whether the state is in `group` (the owner's PLAYER_GROUPS). */
  in(group: string): boolean;
  /** Where the presses come from (the owner's Controls). */
  ctl: BufferControls;
  /** s until `action` could come out of the current state; Infinity if it cannot. */
  untilAllowed(action: string): number;
  /** A mid-blow body that a dash or a deflect can cut short (the owner's cancellable). */
  cancellable(): boolean;
}

/** Where presses come from, as the buffer reads them (the owner's Controls). */
export interface BufferControls {
  /** Takes a press if one is live (within the press buffer), else false. */
  consume(action: string): boolean;
}

/** The states the counter key cuts short at once (the old game's COUNTER_FROM): free, mid-blow, mid-dash, landing, a
 *  bot's guard. The owner reads it as a Set (src/game/states.js wraps the members). */
export const COUNTER_FROM_STATES = [PS.IDLE, PS.WALK, PS.ATTACK, PS.ROLL, PS.LAND, PS.BLOCK] as const;

/** The remembered press one step older; null once its time is spent. */
export function bufferAge(b: BufferedPress, step: number): BufferedPress | null {
  return (b.time -= step) > 0 ? b : null;
}

/** One step of the buffer: ages the remembered press and takes the presses of a busy body's busy states. `groundActions`
 *  is the moveset's ground attacks in order (its keys), `deflectActions` the two keys that arm a deflect. Returns the
 *  press kept, or null: a roll or a ground attack pressed within bufferWindow s of the moment it is allowed, or a
 *  deflect pressed in a blow that cannot be cancelled (kept for the cancel point, as a dash is). */
export function bufferStep(owner: BufferOwner, T: BufferTuning, groundActions: readonly string[], deflectActions: readonly [string, string]): BufferedPress | null {
  if (owner.buffer) owner.buffer = bufferAge(owner.buffer, owner.step);
  if (!owner.in('buffers')) return owner.buffer;
  for (const action of ['roll', ...groundActions]) {
    if (!owner.ctl.consume(action)) continue;
    const wait = owner.untilAllowed(action);
    if (wait <= T.bufferWindow) owner.buffer = { action, time: wait + T.bufferGrace };
  }
  // A deflect pressed in a blow too (pass 308): kept for the cancel point, as a dash is.
  if (owner.state === PS.ATTACK && !owner.cancellable() && (owner.ctl.consume(deflectActions[0]) as unknown as number) | (owner.ctl.consume(deflectActions[1]) as unknown as number)) {
    const wait = owner.untilAllowed('roll');
    if (wait <= T.bufferWindow) owner.buffer = { action: 'block', time: wait + T.bufferGrace };
  }
  return owner.buffer;
}
