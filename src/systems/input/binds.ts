// The bind table, as in Shadow of War: every device maps onto named actions and the combat code reads only those,
// never a key, button or stick. Keyboard alone, keyboard and mouse, and a controller all play the whole game.
// Rebuilt from the old game's DEFAULT_ACTIONS / BIND_SLOTS / applyBindings / bindKey (src/game/input.js) and
// ACTION_ALIASES (src/game/data/actions.js), the same table, typed and pure: the live bindings are computed from the
// defaults and the player's saved keys; storage and the key handler stay with the caller.
//
// - Keyboard: J attack, L counter, Space dodge, Q jump, E stun, F execution, G Might Blast, T interact, 1-4 abilities.
// - Keyboard and mouse: the same keys, with LMB attacking, RMB countering and Shift + LMB the ground execution.
// - Controller: X attack, Y counter, A dodge, B stun, Y+B execution, X+A Might Blast, RT+X ground execution, RB interact,
//   the D-pad the abilities, the left stick moves, the right one turns the camera and R3 brings it behind. A chord is
//   two buttons held together: its code is 'PadY+PadB', and each single button waits a moment for its partner.
// No block, no heavy, no lock-on keys: those names stay for a bot's hands and the touch buttons only.

/** The older names the moveset, the bots and the lessons still use, each the same action under its old name. */
export const ACTION_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  light: 'attack', parry: 'counter', roll: 'dodge', rest: 'interact', talk: 'interact', special: 'stun',
});
export const actionName = (a: string): string => ACTION_ALIASES[a] || a;

export const DEFAULT_ACTIONS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  attack: ['KeyJ', 'Mouse0', 'PadX', 'TouchLight'],   // no Ctrl anywhere: the browser keeps Ctrl+W
  // A press arms the counter (on a boss, the parry); it counters a blow that lands within it.
  counter: ['KeyL', 'Mouse2', 'PadY', 'TouchBlock'],
  dodge: ['Space', 'PadA', 'TouchDodge'],   // roll away, or vault over a foe's back
  jump: ['KeyQ', 'TouchJump'],
  stun: ['KeyE', 'PadB'],
  // The Execution and the Might Blast spend a full Might; the ground execution is for a knocked-down foe.
  execute: ['KeyF', 'PadY+PadB'], blast: ['KeyG', 'PadX+PadA'],
  groundExec: ['Shift+KeyJ', 'Shift+Mouse0', 'PadRT+PadX'],
  interact: ['KeyT', 'PadRB', 'TouchInteract'],   // one interact key: light a lantern, talk, read
  // The four ability keys (Strike, Guard, Summon, Ultimate); what each fires is the moveset's.
  ability1: ['Digit1', 'PadUp', 'TouchAbility1'], ability2: ['Digit2', 'PadRight', 'TouchAbility2'],
  ability3: ['Digit3', 'PadDown', 'TouchAbility3'], ability4: ['Digit4', 'PadLeft', 'TouchAbility4'],
  recenter: ['KeyI', 'PadR3'],   // the camera round behind the player
  // Retired from every device: names a bot's hands and the tests press, on codes no device sends.
  heavy: ['TouchHeavy'], block: ['TouchGuard'], camLeft: [], camRight: [],
});

/** Keys the key handler takes itself; no action can have them. */
export const SYSTEM_KEYS = Object.freeze({ pause: 'Escape', restart: 'KeyR', help: 'F1' });

export const isPadCode = (c: string) => c.startsWith('Pad');
/** A button of the touch controls. */
export const isTouchCode = (c: string) => c.startsWith('Touch');
/** A keyboard key. */
export const isKeyCode = (c: string) => !c.startsWith('Mouse') && !isPadCode(c) && !isTouchCode(c);

/** A key a player can change, in the Controls screen's order: one keyboard key shared by its actions. Slot ids are
 *  what the save holds, so they keep their old names ('light', 'roll'). `alt`: the key it takes when a player's saved
 *  keys already hold its own. */
export interface BindSlot { id: string; name: string; actions: readonly string[]; desc?: string; alt?: readonly string[] }

export const BIND_SLOTS: readonly BindSlot[] = Object.freeze([
  { id: 'up', name: 'Move forward', actions: ['up'] }, { id: 'down', name: 'Move back', actions: ['down'] },
  { id: 'left', name: 'Move left', actions: ['left'] }, { id: 'right', name: 'Move right', actions: ['right'] },
  { id: 'light', name: 'Attack', actions: ['attack'] },
  { id: 'block', name: 'Counter', actions: ['counter'], desc: 'Tap while a blue sign shows.' },
  { id: 'roll', name: 'Dodge', actions: ['dodge'], desc: 'Toward a foe, vault over him.' }, { id: 'jump', name: 'Jump', actions: ['jump'] },
  { id: 'stun', name: 'Stun', actions: ['stun'], desc: 'Dazes a foe.' },
  { id: 'execute', name: 'Execution', actions: ['execute'], desc: 'A full Might: takes a foe down.' },
  { id: 'blast', name: 'Might Blast', actions: ['blast'], desc: 'A full Might: a shockwave round you.' },
  { id: 'interact', name: 'Interact', actions: ['interact'], desc: 'Talk, read.' },
  { id: 'ability1', name: 'Ability 1', actions: ['ability1'] }, { id: 'ability2', name: 'Ability 2', actions: ['ability2'] },
  { id: 'ability3', name: 'Ability 3', actions: ['ability3'] }, { id: 'ability4', name: 'Ability 4', actions: ['ability4'] },
  { id: 'recenter', name: 'Camera behind', actions: ['recenter'], alt: ['KeyH', 'Digit8'] },
]);

/** The player's saved keys: slot id -> key code (only the slots changed from their default). */
export type SavedKeys = Record<string, string>;

/** A slot's own default keyboard key. */
export const slotDefault = (s: BindSlot): string | undefined => DEFAULT_ACTIONS[s.actions[0]].find(isKeyCode);
/** A slot's key now: the player's, else its default. */
export const slotKey = (s: BindSlot, keys: SavedKeys | null | undefined): string | undefined => (keys && keys[s.id]) || slotDefault(s);

/** A key a player may give an action: any keyboard key but the system ones, the modifiers the browser keeps, the
 *  function keys and Enter (it chooses in the menus). */
export const bindableKey = (code: unknown): code is string => typeof code === 'string' && /^[A-Z][A-Za-z0-9]{1,20}$/.test(code) && isKeyCode(code)
  && !(Object.values(SYSTEM_KEYS) as string[]).includes(code) && !/^(Control|Alt|Meta|OS|Context)/.test(code) && !/^F\d+$/.test(code)
  && !/Enter$/.test(code);

/** The live bindings into `out` (action -> codes, each older name sharing its action's list): the defaults with each
 *  slot's key the player's, and a spare key (an arrow, a mouse button) a slot took over gone from the action it was a
 *  spare for. */
export function resolveBindings(keys: SavedKeys | null | undefined, out: Record<string, string[]>): Record<string, string[]> {
  const taken = new Map<string | undefined, BindSlot>(BIND_SLOTS.map(s => [slotKey(s, keys), s]));
  for (const [a, codes] of Object.entries(DEFAULT_ACTIONS)) {
    const own = BIND_SLOTS.find(s => s.actions.includes(a));
    out[a] = codes.map(c => own && c === slotDefault(own) ? slotKey(own, keys)! : c)
      .filter(c => !taken.has(c) || taken.get(c)!.actions.includes(a));
  }
  for (const [old, a] of Object.entries(ACTION_ALIASES)) out[old] = out[a];
  return out;
}

/** Gives slot `slotId` the key `code` in `keys` (changed in place). A key another slot holds swaps over: that slot
 *  takes this one's old key. A key back at its default is forgotten. False (and nothing changed) for a key no action
 *  may take. */
export function bindKey(keys: SavedKeys, slotId: string, code: string): boolean {
  const s = BIND_SLOTS.find(x => x.id === slotId);
  if (!s || !bindableKey(code)) return false;
  const old = slotKey(s, keys), other = BIND_SLOTS.find(x => x !== s && slotKey(x, keys) === code);
  const keep = (slot: BindSlot, key: string | undefined) => { if (key === slotDefault(slot)) delete keys[slot.id]; else if (key) keys[slot.id] = key; };
  keep(s, code);
  if (other) keep(other, old);
  return true;
}
