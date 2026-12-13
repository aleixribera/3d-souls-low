// Every state a player can be in, and the groups the game asks about ("which states allow X"). The transition-safe
// data of the state machine: which states exist, and which group each belongs to. No behaviour — the transitions and
// the clocks stay with the old game's Player (src/game/player.ts), which reads these through src/game/states.js.
//
// Simulation code: no DOM, no Three, no module state.

export const PS = Object.freeze({   // player
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', FALL: 'fall', ROLL: 'roll', ATTACK: 'attack',
  JUMP_ATTACK: 'jumpAttack', LAND: 'land', BLOCK: 'block', PARRY: 'parry', USE_ITEM: 'useItem',
  REST: 'rest', HURT: 'hurt', STAGGER: 'stagger', DEAD: 'dead',
  EXECUTE: 'execute',   // pass 100: running the Finishing Blow (js/finisher.js; the old executions' name); untouchable throughout
  HELD: 'held',         // pass 72: in a boss's grip (a hit's `seize`, Player.seize): carried, burned, struggling to break free
  CLIMB: 'climb',       // pass 454: a context move run into (Player.climbStart): a vault over low cover, a climb up a ledge
} as const);

/** A player state's name (PS). */
export type PlayerState = (typeof PS)[keyof typeof PS];

/** A state group's name (PLAYER_GROUP_MEMBERS): the question the group answers. */
export type PlayerGroup = 'free' | 'airborne' | 'falls' | 'attacking' | 'noLockFacing' | 'stunned' | 'buffers';

/** Which states belong to each group, as plain lists (the old game wraps them in Sets). */
export const PLAYER_GROUP_MEMBERS = {
  free: [PS.IDLE, PS.WALK],                                     // may start any action
  airborne: [PS.JUMP, PS.FALL],
  falls: [PS.IDLE, PS.WALK, PS.BLOCK, PS.USE_ITEM, PS.REST, PS.HURT, PS.STAGGER],   // no floor below: start falling
  attacking: [PS.ATTACK, PS.JUMP_ATTACK],
  noLockFacing: [PS.EXECUTE, PS.ROLL, PS.DEAD, PS.STAGGER, PS.REST, PS.LAND, PS.HELD, PS.CLIMB],
  stunned: [PS.HURT, PS.STAGGER],
  // Busy states whose roll and attack presses go through the Souls-style input buffer (Player.bufferInputs).
  buffers: [PS.ATTACK, PS.ROLL, PS.LAND, PS.HURT, PS.STAGGER, PS.USE_ITEM],
} as const satisfies { readonly [G in PlayerGroup]: readonly PlayerState[] };