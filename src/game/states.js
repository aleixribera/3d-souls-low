// Moved from js/states.js by tools/migrate/to-modules.mjs.
import { late } from './late.js';
// ============================================================================
// 2b. State names
// ============================================================================
// Every state name is defined once here, with the groups the game asks about ("which states allow X").
const PS = Object.freeze({   // player
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', FALL: 'fall', ROLL: 'roll', ATTACK: 'attack',
  JUMP_ATTACK: 'jumpAttack', LAND: 'land', BLOCK: 'block', PARRY: 'parry', USE_ITEM: 'useItem',
  REST: 'rest', HURT: 'hurt', STAGGER: 'stagger', DEAD: 'dead',
  EXECUTE: 'execute',   // pass 100: running the Finishing Blow (js/finisher.js; the old executions' name); untouchable throughout
  HELD: 'held',         // pass 72: in a boss's grip (a hit's `seize`, Player.seize): carried, burned, struggling to break free
  CLIMB: 'climb',       // pass 454: a context move run into (Player.climbStart): a vault over low cover, a climb up a ledge
});
const ES = Object.freeze({   // enemy
  IDLE: 'idle', PATROL: 'patrol', LURK: 'lurk', DORMANT: 'dormant', RISE: 'rise', LEAP: 'leap',
  RETURN: 'return', SEARCH: 'search', CHASE: 'chase', WINDUP: 'windup', ACTIVE: 'active', RECOVER: 'recover',
  HURT: 'hurt', STAGGER: 'stagger', PARRIED: 'parried', DEAD: 'dead',
  // Bosses with phases (v4.3): PHASE between two health bars (invulnerable), RETREAT leaping away when a fight ends
  // in a retreat (invulnerable, scripted), GONE once it has left (not alive, never drawn).
  PHASE: 'phase', RETREAT: 'retreat', GONE: 'gone',
  EXECUTED: 'executed',   // pass 100: held in stopped time through a Finishing Blow (js/finisher.js): harmless and untouchable until it ends
});
// The four phases of every attack: wind-up (STARTUP), strike (ACTIVE, the only phase with a hitbox), follow-through
// (FOLLOW, the blade carries on past the target) and recovery (back to guard; the only one a roll can cancel).
const PHASE = Object.freeze({ STARTUP: 'startup', ACTIVE: 'active', FOLLOW: 'follow', RECOVERY: 'recovery' });
const POISE = Object.freeze({ STAGGER: 'poiseStagger', FLINCH: 'poiseFlinch', NONE: 'poiseNone' });   // results of applyPoise
const PLAYER_GROUPS = {
  free: new Set([PS.IDLE, PS.WALK]),                                     // may start any action
  airborne: new Set([PS.JUMP, PS.FALL]),
  falls: new Set([PS.IDLE, PS.WALK, PS.BLOCK, PS.USE_ITEM, PS.REST, PS.HURT, PS.STAGGER]),   // no floor below: start falling
  attacking: new Set([PS.ATTACK, PS.JUMP_ATTACK]),
  noLockFacing: new Set([PS.EXECUTE, PS.ROLL, PS.DEAD, PS.STAGGER, PS.REST, PS.LAND, PS.HELD, PS.CLIMB]),
  stunned: new Set([PS.HURT, PS.STAGGER]),
  // Busy states whose roll and attack presses go through the Souls-style input buffer (Player.bufferInputs).
  buffers: new Set([PS.ATTACK, PS.ROLL, PS.LAND, PS.HURT, PS.STAGGER, PS.USE_ITEM]),
};
const ENEMY_GROUPS = {
  unaware: new Set([ES.IDLE, ES.PATROL, ES.LURK, ES.RETURN]),           // has not noticed the player
  hidden: new Set([ES.LURK, ES.DORMANT, ES.RETREAT, ES.GONE]),          // not a target (yet, or any more)
  invulnerable: new Set([ES.PHASE, ES.RETREAT, ES.GONE, ES.EXECUTED]),               // hits pass through (a boss between phases)
  canFlinch: new Set([ES.IDLE, ES.PATROL, ES.LURK, ES.RETURN, ES.SEARCH, ES.CHASE, ES.RECOVER, ES.RISE]),
  narrowSight: new Set([ES.IDLE, ES.PATROL, ES.RETURN]),               // unaware and looking about: sees only in its cone
  shrugsHits: new Set([ES.PARRIED, ES.LEAP]),                  // take damage, no state change
  guarding: new Set([ES.IDLE, ES.PATROL, ES.RETURN, ES.SEARCH, ES.CHASE, ES.HURT]), // a shield enemy blocks from the front
  fighting: new Set([ES.CHASE, ES.WINDUP, ES.ACTIVE, ES.RECOVER]),       // has a place around the player (js/crowd.js)
  attacking: new Set([ES.WINDUP, ES.ACTIVE, ES.RECOVER]),                // mid-attack: damps the others' attack chances
};
// States in which a two-handed haft is held as its key poses say (Rig.holdHaft); in the rest it follows the arm.
const HAFT_HELD = { [ES.IDLE]: 1, [ES.CHASE]: 1, [ES.PATROL]: 1, [ES.LURK]: 1, [ES.RETURN]: 1, [ES.SEARCH]: 1, [ES.WINDUP]: 1, [ES.ACTIVE]: 1, [ES.RECOVER]: 1 };
const IDLE_BLEND ={ [ES.IDLE]: 1, [ES.CHASE]: 0.25, [ES.PATROL]: 0.25, [ES.LURK]: 0.25, [ES.RETURN]: 0.25, [ES.SEARCH]: 0.25 };
// Placement behaviours: the state an enemy starts in, and the state it returns to once back home.
const BEHAVIORS = {
  arena: { start: ES.IDLE, home: ES.IDLE },
  gated: { start: ES.IDLE, home: ES.IDLE },
  ambush: { start: ES.LURK, home: ES.LURK },       // hidden in an alcove, leaps out
  patrol: { start: ES.PATROL, home: ES.PATROL },   // walks a short path
  slumber: { start: ES.DORMANT, home: ES.IDLE },   // lying on the floor until the player is close
  sentry: { start: ES.IDLE, home: ES.IDLE },       // a lookout at its post (a rampart archer): sees far, belongs to no zone
  perch: { start: ES.LURK, home: ES.IDLE },        // crouched still on a ledge (a gargoyle) until the player comes close, then leaps
  dummy: { start: ES.IDLE, home: ES.IDLE, training: true },
  sparring: { start: ES.IDLE, home: ES.IDLE, training: true },
};

late.register({ get PS() { return PS; }, get ES() { return ES; }, get PHASE() { return PHASE; }, get POISE() { return POISE; }, get PLAYER_GROUPS() { return PLAYER_GROUPS; }, get ENEMY_GROUPS() { return ENEMY_GROUPS; }, get HAFT_HELD() { return HAFT_HELD; }, get IDLE_BLEND() { return IDLE_BLEND; }, get BEHAVIORS() { return BEHAVIORS; } });
export { PS, ES, PHASE, POISE, PLAYER_GROUPS, ENEMY_GROUPS, HAFT_HELD, IDLE_BLEND, BEHAVIORS };
