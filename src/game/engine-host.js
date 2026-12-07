// What the engine alone (no page around it: a server lobby, Boss Rush alone's hidden frame, a test) gets in place of
// the view-only names it reaches: no projectiles drawn, no key labels, no rigs.
import { late } from './late.js';
late.register({ projectiles: { fire() {} }, bindLabel: () => '', Rig: class Rig { dispose() {} } });
