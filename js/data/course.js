'use strict';
// The course (pass 313; Aleix, 2026-12-04: "Rebuild the tutorial, make it one static small arena, and teach everything
// with dummies, make sure the player performs the key action for each step"): level 0's steps, in order. js/course.js
// runs them on a level with `course: true` (js/levels/gull-rock.js): one card at a time, and a step goes only when the
// player has done its move. Each step:
//   lesson       a card of js/data/lessons.js whose title, keys, text and completion it takes, unless it gives its own
//   title, keys, text()   its own card (keys as a lesson's: action ids, 'move', 'camera')
//   on(type, d, t, g) / check(g, t)   done on an event, or polled each step (`t`: the step's scratch, as a lesson's,
//                plus `n`, a count of its own); either may set `t.hint`, one short line under the card
//   swings       a straw dummy within its blow's reach of the player swings at them, again and again, while it shows
//   hurt         the player's health is set to this share of the bar as it begins (a flask to drink, a wound to heal)
//   dummies      the least number of dummies it needs in lock range (switching target)
// Each card one short sentence (the design rule book's TYP-04). Nothing here names a time: every timing is the dummies' and the player's own data (pass 312 still tunes them).
const courseBy = (d, g) => d.attacker === g.player || d.player === g.player;
const onDummy = d => !!d.target && !!d.target.training;
const COURSE_STEPS = [
  { id: 'move', lesson: 'move' },
  { id: 'lock', lesson: 'lock', text: () => 'Lock on: a white mark shows over the dummy.' },   // (pass 362) the mark explained here
  { id: 'light', title: 'ATTACK', keys: ['light'], text: () => 'Strike a dummy three times.',
    on: (type, d, t, g) => {
      if (type !== 'strike' || !courseBy(d, g) || !onDummy(d) || !/^light/.test(d.strike.attackId)) return false;
      t.n = (t.n || 0) + 1; t.hint = t.n < 3 ? `${t.n} of 3` : '';
      return t.n >= 3;
    } },
  { id: 'heavy', lesson: 'heavy', text: () => 'Hold until the blade glows, then let go on a dummy.',
    on: (type, d, t, g) => {   // pressed straight after a light it ends the string instead: said so
      if (type === 'strike' && courseBy(d, g) && /^finisher/.test(d.strike.attackId)) t.hint = 'That ended the string: wait a beat after a light';
      return LESSONS.heavy.on(type, d, t, g);
    } },
  { id: 'roll', lesson: 'roll', text: () => 'Dash out of harm.' },
  // (pass 362, Aleix: "Teach the dash-attack, it is key for this game") three that land, each out of a dash
  { id: 'dashAttack', title: 'DASH ATTACK', keys: ['roll', 'light'], text: () => 'Dash at a dummy and strike mid-dash, three times.',
    on: (type, d, t, g) => {
      if (type !== 'strike' || !courseBy(d, g) || !onDummy(d)) return false;
      if (!/^dash/.test(d.strike.attackId)) { t.hint = 'Strike mid-dash, not after it'; return false; }
      t.n = (t.n || 0) + 1; t.hint = t.n < 3 ? `${t.n} of 3` : '';
      return t.n >= 3;
    } },
  { id: 'jump', lesson: 'jump', text: () => 'Jump.' },
  { id: 'block', lesson: 'block', swings: true, text: () => 'Hold to catch the dummy\'s blow on your blade.' },
  { id: 'parry', lesson: 'parry', swings: true, text: () => 'Tap, don\'t hold, just as the blow lands.',
    on: (type, d, t, g) => {
      if (type === 'strike' && d.target === g.player && d.blocked) t.hint = 'That was a block: tap it as the blow lands';
      return type === 'parry' && courseBy(d, g);
    } },
  { id: 'counter', title: 'COUNTER', keys: ['parry', 'light'], swings: true, text: () => 'Deflect, then strike at once.',
    on: (type, d, t, g) => type === 'strike' && courseBy(d, g) && onDummy(d) && !!d.strike.riposte && !d.blocked },
  { id: 'dodge', lesson: 'dodge', swings: true, text: () => 'Dash into the blow just as it lands.' },
  { id: 'finisher', title: 'FINISHING BLOW', keys: ['parry', 'light'], swings: true,
    text: () => { const n = CONFIG.finisher.cracks; return `Counter ${n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`} to crack its guard, then once more.`; },
    on: (type, d, t, g) => {
      if (type === 'guardCrack' && d.by === g.player && d.cracks > 0) t.hint = `Cracked ${d.cracks} of ${CONFIG.finisher.cracks}`;
      return type === 'finisherStart' && d.player === g.player;
    } },
  { id: 'switch', lesson: 'switch', dummies: 2, text: () => 'Lock on, then move your lock to the next dummy.',
    on: type => type === 'switchTarget' },
  { id: 'flask', lesson: 'flask', hurt: 0.5, text: () => 'Drink from your flask, even on the move.' },
];
// (pass 362, Aleix: "the ship is not intuitive ... we have to add something that makes the player know it must go there and
// interact") The course done and its boat's scene over, one last card stays until her helm's chart opens: where to go.
const COURSE_SAIL = { id: 'sail', title: 'SET SAIL', keys: ['move'], text: () => 'Board your boat and walk onto her glowing wheel.' };
