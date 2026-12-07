// Moved from js/data/lessons.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// Lessons (v7.19.0): the controls, taught where a level first needs them. They replaced the Training Hall.
// js/lessons.js shows them, one card at a time, and never stops the game; a level opts in with
// `lessons: [{ lesson, when }]` (see LESSON_TRIGGERS below). Each lesson:
//   title          the card's heading
//   keys           what to press, drawn as keycaps: action ids of ACTIONS ('light'), or 'move' / 'camera'; or
//                  { action, key }: on a keyboard only that key is drawn (when it is still bound), no mouse button
//   text()         one short line (the bindings show on the keycaps, so it never names a key)
//   on(type, d, t, g)  an event that completes it (return true); check(g, t) is polled each step instead or as well.
//                  `t` is the card's own scratch: { flags, dist } (dist: metres walked since it showed).
//   urgent         shown at once over a calmer card (that one waits its turn again)
//   fight          a move for a fight: shown only with a foe awake near; once the fight round you is over it goes,
//                  on screen or waiting its turn
//                  (CONFIG.lessons.fightRange, `calm`; pass 238: cards a player never did sat over the next fight)
//   ready(g)       optional: the card shows only while its move can be made (two foes to switch between); one on screen
//                  that can no longer be done steps aside
// A card is done by doing its move while it shows. Learned lessons are kept per player (CONFIG.lessons.storageKey).
const lessonBy = (d, g) => d.attacker === g.player || d.player === g.player;
const LESSONS = {
  move: { title: 'MOVE', keys: ['move', 'camera'],
    text: () => late.usingPad() ? 'Walk with the left stick. Turn the view with the right.'
      : typeof late.touch !== 'undefined' && late.touch.enabled ? 'Walk with your left thumb. Drag on the right to turn the view.'   // a phone (pass 233)
      : late.usingMouse() ? 'Walk. Move the mouse to turn the view.'   // (pass 410) the mouse's camera
      : 'Walk. The view swings round behind you as you go.',   // (pass 274, Aleix) both hands on the keyboard: no mouse
    check: (g, t) => t.dist >= 5 },
  roll: { title: 'DASH', keys: ['roll'], text: () => 'Dash out of harm.',   // (pass 279) one idea a card: the bars under your health count the dashes
    check: g => g.player.state === late.PS.ROLL },
  jump: { title: 'JUMP', keys: ['jump'], text: () => 'Jump over low rubble, or onto a foe.',
    check: g => g.player.state === late.PS.JUMP },
  // Done on a swing, hit or miss: the first thing to know is how to strike at all (pass 422: freeflow's leap to the foe).
  light: { title: 'ATTACK', keys: ['attack'], text: () => 'Push toward a foe and attack to leap to it.',
    check: g => g.player.state === late.PS.ATTACK && !!g.player.attack && /^light/.test(g.player.attack.id) },
  jumpAttack: { fight: true, title: 'JUMP ATTACK', keys: ['jump', 'light'], text: () => 'Jump at a foe, then strike in the air to come down on it.',
    on: (type, d, t, g) => type === 'strike' && lessonBy(d, g) && !!d.strike.air },
  stance: { fight: true, title: 'BREAK ITS STANCE', keys: ['stun'], text: () => 'Armoured foes shrug off blows. Stun them to open them up.',
    on: type => type === 'postureBreak' || type === 'executionEnd' },
  execute: { fight: true, title: 'EXECUTE', keys: ['light'], urgent: true, text: () => 'It kneels. Step close to its front and strike to finish it.',
    on: (type, d, t, g) => type === 'executionEnd' && d.player === g.player },
  // (pass 422, freeflow) the counter key tapped while a foe's blue sign shows: it turns the blow and strikes back.
  parry: { fight: true, title: 'COUNTER', keys: ['counter'], text: () => 'When the blue sign shows, tap to counter.',
    on: (type, d, t, g) => type === 'parry' && lessonBy(d, g) },
  rest: { title: 'BONFIRE', keys: ['rest'], arrow: true,
    text: () => 'Rest to heal. You return here if you fall, and foes you beat stay down.',
    on: type => type === 'rest' },
  // (pass 409) Corvel's first lantern (docs/combat-freeflow.md: the lesson lives on Corvel, at the first one): no arrow, its
  // own light shows it. (pass 458) no key: a lantern lights by itself once its foes are beaten, F does nothing there.
  lantern: { title: 'LANTERN', keys: [], noKeys: true, text: () => 'It lights as you reach it once its foes are beaten. Full health, and you wake here if you fall.',
    on: (type, d) => type === 'rest' && !!d.lantern },
  // Done on one dash through a blow (a perfect dodge: the counter's slow beat follows). A swing that ends without one
  // says why: dashed too early (its invulnerability over before the blow), too late (hit without having dashed), or not
  // into it at all. Polled, so it works online too.
  dodge: { fight: true, title: 'DODGE', keys: ['dodge'], urgent: true, text: () => 'Dodge through a red blow as it lands.',
    on: (type, d, t, g) => {
      if (type === 'strike' && d.target === g.player && !d.blocked && t.flags.swing) t.flags.swing.hit = t.flags.swing.rolled ? 'Too early: dash as it lands' : 'Too late: dash sooner';
      return type === 'dodge' && d.player === g.player && !d.projectile;
    },
    check: (g, t) => {
      const e = g.enemies.find(e => e.alive() && Math.hypot(e.x - g.player.x, e.z - g.player.z) < 8), s = t.flags.swing;
      if (!e) return false;
      if (!s && e.state === late.ES.WINDUP) t.flags.swing = { enemy: e, rolled: false, hit: null };
      else if (s && g.player.state === late.PS.ROLL && (e.state === late.ES.WINDUP || e.state === late.ES.ACTIVE)) s.rolled = true;
      else if (s && s.enemy === e && e.state !== late.ES.WINDUP && e.state !== late.ES.ACTIVE) {
        if (s.hit || s.rolled) t.hint = s.hit || 'Dash into the blow';
        t.flags.swing = null;
      }
      return false;
    } },
  // The Finishing Blow (pass 100, js/finisher.js), taught on Gull Rock (pass 238; the stance and execution cards it had
  // taught were of the posture bar it replaced, never done). A counter is the blow struck in the opening a deflect or a
  // dash into a blow leaves; each that lands cracks the guard; the counter on a guard cracked through is the Finishing Blow.
  counter: { fight: true, title: 'CRACK ITS GUARD', keys: ['counter'], text: () => 'Each counter cracks its guard.',
    on: (type, d, t, g) => type === 'guardCrack' && d.by === g.player && d.cracks > 0 },
  finisher: { fight: true, title: 'FINISHING BLOW', keys: ['counter'], urgent: true, text: () => 'Its guard is cracked through. Counter once more to finish it.',
    on: (type, d, t, g) => type === 'finisherStart' && d.player === g.player },
  // Level 1's giant: its hand closes on you (a hit's `seize`). Done on getting out of the grip, however it ends.
  grip: { title: 'BREAK FREE', keys: ['light', 'roll'], urgent: true, text: () => 'Strike or dash, again and again, to tear loose sooner.',
    on: (type, d, t, g) => type === 'seizeEnd' && d.body === g.player },
  // Level 2: the first raised shield.
  shield: { fight: true, title: 'SHIELDS', keys: ['stun'], text: () => 'A raised shield turns blows. Stun it, or dash round to its back.',
    on: type => type === 'postureBreak' },
  // The first red glint (pass 408, freeflow's colours: red is what no counter turns; it was blue).
  red: { fight: true, title: 'RED SIGN', keys: ['dodge', 'jump'], urgent: true, text: () => 'Red can\'t be countered. Dodge through it, or jump a sweep.',
    on: (type, d, t, g) => type === 'dodge' && d.player === g.player },
};
// When a level's lesson shows (`when`, exactly one of these):
//   { x }                      the player has walked past x (hall levels run along +x)
//   { zone: id }               the player is in that gated zone's fight (its foes are out)
//   { near: bonfire id }       within CONFIG.lessons.nearRange of that bonfire
//   { enemy: def id }          a living foe of that kind within CONFIG.lessons.seeRange
//   { glint: 'blue' | 'red' }  a foe within CONFIG.lessons.seeRange winds up an attack of that colour (blue: a counter turns it)
//   { kneel: true }            a foe within reach kneels, open to an execution
//   { hurt: fraction }         health below that fraction of the bar
//   { after: lesson id }       right after that lesson of the same level is done (or learned)
//   { held: true }             in a foe's grip (Player.seize)
//   { cracked: n }             a foe within CONFIG.lessons.seeRange with its guard cracked n or more times (js/finisher.js)
// A level with `practise: true` (level 0, pass 279: Aleix's note 17, "the player probably never figures it out on its
// own") keeps every card until its move is done once: one that steps aside undone comes back (a fight's at the next
// fight), after the cards not yet tried; none is dropped for waiting.
const LESSON_TRIGGERS = ['x', 'zone', 'near', 'enemy', 'glint', 'kneel', 'hurt', 'after', 'held', 'cracked'];
// (pass 362, Aleix's note 6: "What is the door's enemy 3 icons above his head? I got confused playing it.") What each mark
// over a foe means: one short plain line beside the mark the first time it shows, then never again (js/mark-lines.js).
// A new mark over a foe gets its line here, its key the kind foeKitFx notes as it draws it.
const MARK_LINES = {
  door: 'Your blows on his door. At three he bashes back.',
  shout: 'A rallying shout. Strike him to break it.',
  rallied: 'Rallied: it attacks sooner and shrugs off light blows.',
  hunt: 'After you now. The unmarked still fight each other.',
};

late.register({ get lessonBy() { return lessonBy; }, get LESSONS() { return LESSONS; }, get LESSON_TRIGGERS() { return LESSON_TRIGGERS; }, get MARK_LINES() { return MARK_LINES; } });
export { lessonBy, LESSONS, LESSON_TRIGGERS, MARK_LINES };
