// Moved from js/data/course.js by tools/migrate/to-modules.mjs.
import { canParryHit } from '../helpers.js';
import { late } from '../late.js';
// The course (pass 313; Aleix, 2026-12-04: "Rebuild the tutorial, make it one static small arena, and teach everything
// with dummies, make sure the player performs the key action for each step"): level 0's steps, in order. js/course.js
// runs them on a level with `course: true` (js/levels/gull-rock.js): one card at a time, and a step goes only when the
// player has done its move. Redone for freeflow (pass 422, docs/combat-freeflow.md "The tutorial, redone on the built
// island"): moving and the sidestep, the attack's leap from dummy to dummy, the blue counter, the red dash and jump, both
// colours mixed as a crowd throws them, rally healing, the stun (pass 453), then the combo's takedown. Each step:
//   lesson       a card of js/data/lessons.js whose title, keys, text and completion it takes, unless it gives its own
//   title, keys, text()   its own card (keys as a lesson's: action ids, 'move', 'camera')
//   on(type, d, t, g) / check(g, t)   done on an event, or polled each step (`t`: the step's scratch, as a lesson's,
//                plus `n`, a count of its own); either may set `t.hint`, one short line under the card a while, or
//                `t.count`, the progress line kept under it while the step is open (pass 430)
//   swings       'blue', 'red' or 'mixed': the straw dummy within its blow's reach of the player swings that colour at
//                them, again and again, while it shows (its sign over its head as a crowd foe's)
//   hurt         the player's health is set to this share of the bar as it begins (a wound to heal)
//   grey         the wound shows as grey, health a blow took that landing blows win back (rally); else plainly lost
//   stub         passed over, unseen: its move is still another pass's to land
//   foe          the level's `courseFoe`, a real foe, comes into the yard for it and fights (kept on his feet until the
//                step's move downs him)
// Each card one short sentence (the design rule book's TYP-04). Nothing here names a time: every timing is the dummies' and
// the player's own data.
const courseBy = (d, g) => d.attacker === g.player || d.player === g.player;
const onDummy = d => !!d.target && !!d.target.training;
// How many of a step's blows its player answers (Call, pass 422: picked by a fresh reader's play; the mixed drill's a few,
// so a run of both colours comes before the crowd, not one lucky press).
const COURSE_DRILL = 4;
// The rally step's wound, a share of the bar: enough grey to see at a glance.
const COURSE_WOUND = 0.55;
// A dummy's blow at the player, watched from its wind-up to its end (`t.flags.blow`): whether the player dashed, jumped,
// countered or was hit in it. Returns the blow once it is over, else null.
function courseBlow(g, t) {
  const p = g.player, b = t.flags.blow;
  if (!b) {
    const e = g.enemies.find(e => e.training && e.alive() && e.state === late.ES.WINDUP && e.attack);
    if (e) t.flags.blow = { e, red: !canParryHit(e.attack, e.hitIndex), rolled: false, jumped: false, hit: false, countered: false, pressed: false };
    return null;
  }
  if (b.e.state === late.ES.WINDUP || b.e.state === late.ES.ACTIVE) {
    if (p.state === late.PS.ROLL) b.rolled = true;
    if (p.state === late.PS.JUMP || !p.grounded) b.jumped = true;
    return null;
  }
  t.flags.blow = null;
  return b;
}
// The events a watched blow notes: a hit on the player, a counter, a counter pressed at a red blow.
function courseBlowOn(type, d, t, g) {
  const b = t.flags.blow;
  if (!b) return;
  if (type === 'strike' && d.target === g.player && d.attacker === b.e) b.hit = true;
  if (type === 'parry' && courseBy(d, g) && d.target === b.e) b.countered = true;
  if (type === 'deflectPress' && courseBy(d, g) && b.red) { b.pressed = true; t.hint = 'Red can\'t be countered'; }
}
const COURSE_STEPS = [
  // Walking, and a tap to the side that steps aside facing on while the view holds (pass 412's sidestep).
  { id: 'move', title: 'MOVE', keys: ['move', 'camera'],
    text: () => late.usingPad() ? 'Walk with the left stick, and tap it sideways to sidestep.'
      : typeof late.touch !== 'undefined' && late.touch.enabled ? 'Walk with your left thumb. Drag on the right to turn the view.'
      : 'Walk, and tap left or right to sidestep.',
    check: (g, t) => {
      if (g.sidestep) t.flags.side = true;
      const phone = typeof late.touch !== 'undefined' && late.touch.enabled && !late.usingPad();
      if (t.dist >= 5 && !t.flags.side && !phone && !t.flags.told) { t.flags.told = true; t.hint = 'Now tap left or right'; }
      return t.dist >= 5 && (t.flags.side || phone);
    } },
  // The zip (pass 408): pushed toward a dummy, the attack carries you to it; every dummy struck, so the leap between them
  // is made at least twice.
  { id: 'attack', title: 'ATTACK', keys: ['attack'], text: () => 'Push toward a dummy and attack to leap to it. Strike all three.',
    on: (type, d, t, g) => {
      if (type !== 'strike' || !courseBy(d, g) || !onDummy(d) || d.strike.riposte) return false;
      (t.flags.hit = t.flags.hit || new Set()).add(d.target);
      const n = t.flags.hit.size; t.count = n < 3 ? `${n} of 3` : '';
      return n >= 3;
    } },
  // The blue sign: a tapped counter turns the blow and strikes back at once (pass 408).
  { id: 'counter', title: 'COUNTER', keys: ['counter'], swings: 'blue', text: () => 'When the blue sign shows, tap to counter, even mid-attack.',
    on: (type, d, t, g) => {
      if (type === 'strike' && d.target === g.player && d.attacker && d.attacker.training) t.hint = 'Tap while the blue sign shows';
      return type === 'parry' && courseBy(d, g);
    } },
  // The red sign: nothing counters it; a dodge (the dash) through it, or out of its reach, clears it.
  { id: 'dodge', title: 'DODGE', keys: ['dodge'], swings: 'red', text: () => 'Red can\'t be countered. Dodge through it.',
    on: (type, d, t, g) => { courseBlowOn(type, d, t, g); return type === 'dodge' && courseBy(d, g) && !!d.attacker && !!d.attacker.training; },
    check: (g, t) => {
      const b = courseBlow(g, t);
      if (!b || !b.red) return false;
      if (b.hit) { t.hint = b.rolled ? 'Too early: dodge as it swings' : 'Dodge as it swings'; return false; }
      return b.rolled;
    } },
  // A jump over its low sweep (`ground`: anyone in the air is clear). The card names the sweep: a red blow from above
  // (a drop) is no jump's to clear, so the card never says red alone (the blind reader read "Or jump" as Dodge's leftover).
  { id: 'jump', title: 'JUMP', keys: ['jump'], swings: 'red', text: () => 'A red sweep along the ground: jump over it.',
    on: (type, d, t, g) => { courseBlowOn(type, d, t, g); return false; },
    check: (g, t) => {
      const b = courseBlow(g, t);
      if (!b || !b.red) return false;
      if (b.hit) { t.hint = b.jumped ? 'Too early: jump as it swings' : 'Jump as it swings'; return false; }
      if (!b.jumped && b.rolled) t.hint = 'Now jump it';
      return b.jumped;
    } },
  // Both colours as a crowd throws them: a few answered, each the right way.
  { id: 'mixed', title: 'BLUE OR RED', keys: ['counter', 'dodge', 'jump'], swings: 'mixed', text: () => 'Counter blue. Dodge or jump red.',
    on: (type, d, t, g) => { courseBlowOn(type, d, t, g); return false; },
    check: (g, t) => {
      const b = courseBlow(g, t);
      if (!b) return false;
      const ok = !b.hit && (b.red ? b.rolled || b.jumped : b.countered);
      if (ok) t.n++;
      else if (b.hit) t.hint = b.red ? 'Red: dodge or jump' : 'Blue: counter';
      if (ok) t.count = t.n < COURSE_DRILL ? `${t.n} of ${COURSE_DRILL}` : '';
      return t.n >= COURSE_DRILL;
    } },
  // Rally (pass 409): health lost shows grey on the bar a while; blows landed win it back. The step opens on a wound, and
  // one left to drain away comes back so the grey is always there to win.
  { id: 'rally', title: 'RALLY', keys: ['attack'], hurt: COURSE_WOUND, grey: true, text: () => 'Hits leave grey on your bar. Strike fast to win it back.',
    on: (type, d, t, g) => type === 'rallied' && courseBy(d, g),
    check: (g, t) => {
      const p = g.player;
      if (p.rally > 0) t.flags.grey = true;
      else if (t.flags.grey) { t.flags.grey = false; p.refill(); p.hp = Math.round(p.maxHp * COURSE_WOUND); t.hint = 'Strike before the grey drains'; }
      return false;
    } },
  // The stun on its own (pass 453: a post-tutorial reader knew E only as the takedown, so the stun that dazes a foe at any
  // combo, sets off the Powder Monkey's horn and cuts Odo's swing was a guess): the course's thug, dazed once.
  { id: 'stun', title: 'STUN', keys: ['stun'], foe: true, text: () => 'Stun the thug to daze him, then strike.',
    on: (type, d) => type === 'foeStunned' && !!d.enemy && !d.enemy.training },
  // The combo's takedown (pass 420: blows landed fill the combo; with it full the stun key takes a foe down, healing a
  // chunk) on the first real foe, a dock thug ashore: he fights back blue and red, so the combo is built as in a crowd.
  // Opens on a wound, so the takedown's heal shows on the bar. Done as his takedown's cuts land (`finisher`).
  { id: 'takedown', title: 'TAKEDOWN', keys: ['attack', 'execute'], foe: true, hurt: COURSE_WOUND, text: () => 'Land blows on the thug to fill Might, then Execution (F) to take him down and heal.',
    on: (type, d, t, g) => type === 'finisher' && courseBy(d, g) && !!d.takedown,
    check: (g, t) => {
      const ready = g.player.takedownReady();
      if (ready && !t.flags.ready) t.hint = 'Might full: Execution now';
      t.flags.ready = ready;
      return false;
    } },
];
// (pass 362, Aleix: "the ship is not intuitive ... we have to add something that makes the player know it must go there and
// interact") The course done (pass 455: no boat scene), one last card stays until her helm's chart opens: where to go.
const COURSE_SAIL = { id: 'sail', title: 'SET SAIL', keys: ['move'], text: () => 'Board your boat and walk onto her glowing wheel.' };

late.register({ get courseBy() { return courseBy; }, get onDummy() { return onDummy; }, get COURSE_DRILL() { return COURSE_DRILL; }, get COURSE_WOUND() { return COURSE_WOUND; }, get courseBlow() { return courseBlow; }, set courseBlow(v) { courseBlow = v; }, get courseBlowOn() { return courseBlowOn; }, set courseBlowOn(v) { courseBlowOn = v; }, get COURSE_STEPS() { return COURSE_STEPS; }, get COURSE_SAIL() { return COURSE_SAIL; } });
export { courseBy, onDummy, COURSE_DRILL, COURSE_WOUND, courseBlow, courseBlowOn, COURSE_STEPS, COURSE_SAIL };
