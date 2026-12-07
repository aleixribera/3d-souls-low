// Moved from js/data/actions.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// The named actions (pass 410, docs/combat-freeflow.md "Inputs"): every device maps onto these and the combat code
// reads only them, never a key, button or stick. js/input.js binds the keyboard, the mouse, the controller and the
// touch buttons to them (DEFAULT_ACTIONS): attack, counter, dodge, jump, stun, interact, the four abilities, the four
// moves (up, down, left, right) and the camera (recenter, plus the mouse and the right stick, which turn it directly).
// The older names the moveset, the bots and the lessons still use, each the same action under its old name: a press
// of one is a press of the other, on the player's input (js/input.js) and on a bot's hands (BotHands, js/bot.js) alike.
const ACTION_ALIASES = Object.freeze({ light: 'attack', parry: 'counter', roll: 'dodge', rest: 'interact', talk: 'interact', special: 'stun' });
const actionName = a => ACTION_ALIASES[a] || a;

late.register({ get ACTION_ALIASES() { return ACTION_ALIASES; }, get actionName() { return actionName; } });
export { ACTION_ALIASES, actionName };
