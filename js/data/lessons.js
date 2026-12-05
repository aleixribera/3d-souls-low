'use strict';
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
//   ready(g)       optional: the card shows only while its move can be made (two foes to switch between, a flask and a
//                  wound to drink for); one on screen that can no longer be done steps aside
// A card is done by doing its move while it shows. Learned lessons are kept per player (CONFIG.lessons.storageKey).
const lessonBy = (d, g) => d.attacker === g.player || d.player === g.player;
const LESSONS = {
  move: { title: 'MOVE', keys: ['move', 'camera'],
    text: () => usingPad() ? 'Walk with the left stick. Turn the view with the right.'
      : typeof touch !== 'undefined' && touch.enabled ? 'Walk with your left thumb. Drag on the right to turn the view.'   // a phone (pass 233)
      : 'Walk. The view swings round behind you as you go.',   // (pass 274, Aleix) both hands on the keyboard: no mouse
    check: (g, t) => t.dist >= 5 },
  roll: { title: 'DASH', keys: ['roll'], text: () => 'Dash out of harm.',   // (pass 279) one idea a card: the bars under your health count the dashes
    check: g => g.player.state === PS.ROLL },
  jump: { title: 'JUMP', keys: ['jump'], text: () => 'Jump over low rubble, or onto a foe.',
    check: g => g.player.state === PS.JUMP },
  lock: { fight: true, title: 'LOCK ON', keys: ['lock'], text: () => 'Fix your eyes on the foe ahead. Lock on again to let go.',
    on: type => type === 'lock', check: g => !!g.lock },   // already locked on (while another card showed): done
  // Done on a swing, hit or miss: the first thing to know is how to strike at all.
  light: { title: 'ATTACK', keys: ['light'], text: () => 'Swing your sword. Keep striking for a string of four.',
    check: g => g.player.state === PS.ATTACK && !!g.player.attack && /^light/.test(g.player.attack.id) },
  // The shield, shown as the first red-glinting blow winds up (urgent: the blow is coming). Done on a blow taken on it,
  // or deflected.
  block: { fight: true, title: 'BLOCK', keys: ['block'], urgent: true,
    text: () => 'Hold to catch a blow on your blade. It hurts far less.',   // (pass 279) the hold alone: DEFLECT teaches the tap
    on: (type, d, t, g) => type === 'strike' && d.target === g.player && d.blocked || type === 'parry' && lessonBy(d, g) },
  // Done on a fully charged heavy that lands; a lighter one says how.
  heavy: { fight: true, title: 'HEAVY ATTACK', keys: ['heavy'], text: () => 'Hold until the blade glows, then let go. Slow, but it breaks guards.',
    on: (type, d, t, g) => {
      if (type !== 'strike' || !lessonBy(d, g) || d.strike.attackId !== 'heavy') return false;
      if (d.strike.charge >= 1 - 1e-6) return true;
      t.hint = 'Hold it longer: let go once the blade glows';
      return false;
    } },
  jumpAttack: { fight: true, title: 'JUMP ATTACK', keys: ['jump', 'heavy'], text: () => 'Jump at a foe, then strike in the air to come down on it.',
    on: (type, d, t, g) => type === 'strike' && lessonBy(d, g) && !!d.strike.air },
  flask: { title: 'HEAL', keys: ['flask'], urgent: true, text: () => 'Drink from your flask. You can walk as you drink; a hit cuts it short.',
    ready: g => { const f = g.player.item('flask'); return !!f && f.count > 0 && g.player.hp < g.player.maxHp; },
    on: (type, d, t, g) => type === 'itemUsed' && d.item === 'flask' && d.player === g.player },
  stance: { fight: true, title: 'BREAK ITS STANCE', keys: ['heavy'], text: () => 'Armoured foes shrug off light blows. Heavies and finishers bring them to their knees.',
    on: type => type === 'postureBreak' || type === 'executionEnd' },
  execute: { fight: true, title: 'EXECUTE', keys: ['light'], urgent: true, text: () => 'It kneels. Step close to its front and strike to finish it.',
    on: (type, d, t, g) => type === 'executionEnd' && d.player === g.player },
  // The block key tapped as a red-glinting blow lands (one key: held it blocks, tapped it deflects).
  parry: { fight: true, title: 'DEFLECT', keys: ['block'], text: () => 'Tap, don\'t hold, just as a blow lands to turn it aside.',
    on: (type, d, t, g) => type === 'parry' && lessonBy(d, g) },
  rest: { title: 'BONFIRE', keys: ['rest'], arrow: true,
    text: () => 'Rest to heal and refill your flasks. You return here if you fall, and foes you beat stay down.',
    on: type => type === 'rest' },
  // (pass 279) words that stay true however the next foe is picked: the key moves the lock on to the next one.
  switch: { fight: true, title: 'SWITCH TARGET', keys: ['switchTarget'], urgent: true, text: () => 'More than one foe. Move your lock to the next.',
    ready: g => !!g.lock && g.lockCandidates().length >= 2,
    on: type => type === 'switchTarget' },
  // Done on one dash through a blow (a perfect dodge: the counter's slow beat follows). A swing that ends without one
  // says why: dashed too early (its invulnerability over before the blow), too late (hit without having dashed), or not
  // into it at all. Polled, so it works online too.
  dodge: { fight: true, title: 'DASH INTO IT', keys: ['roll'], urgent: true, text: () => 'Dash into a blow just as it lands to pass through it.',
    on: (type, d, t, g) => {
      if (type === 'strike' && d.target === g.player && !d.blocked && t.flags.swing) t.flags.swing.hit = t.flags.swing.rolled ? 'Too early: dash as it lands' : 'Too late: dash sooner';
      return type === 'dodge' && d.player === g.player && !d.projectile;
    },
    check: (g, t) => {
      const e = g.lock || g.enemies.find(e => e.alive() && Math.hypot(e.x - g.player.x, e.z - g.player.z) < 8), s = t.flags.swing;
      if (!e) return false;
      if (!s && e.state === ES.WINDUP) t.flags.swing = { enemy: e, rolled: false, hit: null };
      else if (s && g.player.state === PS.ROLL && (e.state === ES.WINDUP || e.state === ES.ACTIVE)) s.rolled = true;
      else if (s && s.enemy === e && e.state !== ES.WINDUP && e.state !== ES.ACTIVE) {
        if (s.hit || s.rolled) t.hint = s.hit || 'Dash into the blow';
        t.flags.swing = null;
      }
      return false;
    } },
  // The Finishing Blow (pass 100, js/finisher.js), taught on Gull Rock (pass 238; the stance and execution cards it had
  // taught were of the posture bar it replaced, never done). A counter is the blow struck in the opening a deflect or a
  // dash into a blow leaves; each that lands cracks the guard; the counter on a guard cracked through is the Finishing Blow.
  counter: { fight: true, title: 'COUNTER', keys: ['light'], text: () => 'Strike straight after a deflect or a dash into a blow. Counters crack the guard.',
    on: (type, d, t, g) => type === 'guardCrack' && d.by === g.player && d.cracks > 0 },
  finisher: { fight: true, title: 'FINISHING BLOW', keys: ['light'], urgent: true, text: () => 'Its guard is cracked through. Counter once more to finish it.',
    on: (type, d, t, g) => type === 'finisherStart' && d.player === g.player },
  // Level 1's giant: its hand closes on you (a hit's `seize`). Done on getting out of the grip, however it ends.
  grip: { title: 'BREAK FREE', keys: ['light', 'roll'], urgent: true, text: () => 'Strike or dash, again and again, to tear loose sooner.',
    on: (type, d, t, g) => type === 'seizeEnd' && d.body === g.player },
  // Level 2: the first raised shield.
  shield: { fight: true, title: 'SHIELDS', keys: ['heavy'], text: () => 'A raised shield turns light blows. Heavy attacks batter its guard down, or go round it.',
    on: type => type === 'postureBreak' },
  // Level 3: the first blue glint.
  blue: { fight: true, title: 'BLUE GLINT', keys: ['roll'], urgent: true, text: () => 'Blue cannot be deflected or blocked. Dash through it.',
    on: (type, d, t, g) => type === 'dodge' && d.player === g.player },
};
// When a level's lesson shows (`when`, exactly one of these):
//   { x }                      the player has walked past x (hall levels run along +x)
//   { zone: id }               the player is in that gated zone's fight (its foes are out)
//   { near: bonfire id }       within CONFIG.lessons.nearRange of that bonfire
//   { enemy: def id }          a living foe of that kind within CONFIG.lessons.seeRange
//   { glint: 'red' | 'blue' }  a foe within CONFIG.lessons.seeRange winds up an attack of that colour
//   { kneel: true }            a foe within reach kneels, open to an execution
//   { group: n }               locked on, with n or more foes in sight
//   { hurt: fraction }         health below that fraction of the bar, with a flask left
//   { after: lesson id }       right after that lesson of the same level is done (or learned)
//   { held: true }             in a foe's grip (Player.seize)
//   { cracked: n }             a foe within CONFIG.lessons.seeRange with its guard cracked n or more times (js/finisher.js)
// A level with `practise: true` (level 0, pass 279: Aleix's note 17, "the player probably never figures it out on its
// own") keeps every card until its move is done once: one that steps aside undone comes back (a fight's at the next
// fight), after the cards not yet tried; none is dropped for waiting.
const LESSON_TRIGGERS = ['x', 'zone', 'near', 'enemy', 'glint', 'kneel', 'group', 'hurt', 'after', 'held', 'cracked'];
// (pass 362, Aleix's note 6: "What is the door's enemy 3 icons above his head? I got confused playing it.") What each mark
// over a foe means: one short plain line beside the mark the first time it shows, then never again (js/mark-lines.js).
// A new mark over a foe gets its line here, its key the kind foeKitFx notes as it draws it.
const MARK_LINES = {
  lock: 'Locked on: your blows go to it.',
  door: 'Your blows on his door. At three he bashes back.',
  shout: 'A rallying shout. Strike him to break it.',
  rallied: 'Rallied: it attacks sooner and shrugs off light blows.',
  hunt: 'After you now. The unmarked still fight each other.',
};
