// Moved from js/data/confettikey-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
// ============================================================================
// Confetti Key's own foes (pass 440; docs/story/confettikey-progress.md "Foes"): Oswin's parade. Every one marches in a
// procession to his stage (a zone's `parade`, js/parade.js) and breaks step only to fight a player who is on it. Their
// figures are js/data/confettikey-models.js. Each fights its own way:
//   Reveller      the crowd foe: a masked dancer who dances round you (`circle`): Twirl Cut (counter), the Spin Kick
//                 (dodge).
//   Tumbler       the mover: cartwheels side to side through the column (`dart`, `flank`) and springs in from afar
//                 (`pounce`): Slapstick (counter), the Handspring (dodge or jump: he lands feet first).
//   Stilt-walker  a special: slow and tall (`stalk`), the longest reach on the island: Pole Sweep (counter), the Stilt
//                 Stamp from above (dodge).
//   Paper Giant   the miniboss: carried in the biggest procession, it breaks step for nobody far off (`parade.near`):
//                 it marches, swatting whatever stands in its way. Paper Hands (counter the second), the Whirl (its
//                 arms flung round: dodge out), the Sceptre Drop (counter).
// Every attack signals blue (counter it) or red (dodge or jump it). None backs off (VISION note 12).
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const foe = { flinchTime: 0.3, staggerTime: 1.2, parriedTime: 1.5, noRepeat: 1 };

  const REVELLER = { ...foe, id: 'ckReveller', model: 'ckReveller', name: 'Reveller', crowdFoe: true,
    description: 'A masked dancer marching to the king\'s stage. Stop him before he gets there. Counter his twirl; dodge his kick.',
    scale: 1.35, bulk: 0.95, radius: 0.48, bodyRadius: 0.68, front: 0.3, lean: 0.3, reel: 1, color: 0xc8146a, weapon: 'club', idle: 'twitch',
    hp: 110, poise: 16, speed: 3.6, turnRate: 5, trackRate: 3.2, approach: 0.45, kite: 0, cooldown: [1.3, 2.3],
    // a dancer: always moving round you, turning back now and then
    moves: { approach: { style: 'circle', speed: 1.1, flip: [1.0, 2.2] }, pack: { weight: 0.5 } },
    attacks: [
      { id: 'rvTwirl', signal: 'blue', name: 'Twirl Cut', anim: 'sweep', pose: 'hollowSwing', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.55, active: 0.12, follow: 0.16 }], recovery: 0.7, damage: 6, poise: 14, knock: 3, lunge: 1.6, range: 2.2, box: { w: 1.8, h: 1.0, d: 1.6, fwd: 1.0, y: 1.0 } },
      { id: 'rvKick', signal: 'red', name: 'Spin Kick', anim: 'sweep', pose: 'doorCharge', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, chance: 0.5,
        hits: [{ startup: 0.75, active: 0.16, follow: 0.2 }], recovery: 0.9, damage: 8, poise: 26, knock: 6, lunge: 2.0, range: 3.0, box: { w: 2.4, h: 1.0, d: 1.8, fwd: 0.8, y: 0.8 } },
    ] };
  const TUMBLER = { ...foe, id: 'ckTumbler', model: 'ckTumbler', name: 'Tumbler', crowdFoe: true,
    description: 'An acrobat who cartwheels through the parade. Counter his slapstick; dodge or jump his handspring.',
    scale: 1.25, bulk: 0.9, radius: 0.45, bodyRadius: 0.64, front: 0.3, lean: 0.4, color: 0xd02020, weapon: 'club', idle: 'twitch',
    hp: 120, poise: 24, speed: 4.4, turnRate: 6, trackRate: 3.4, approach: 0.5, kite: 0, cooldown: [1.2, 2.0],
    // the mover: long cartwheels side to side, working round to your side, and a spring in from afar
    moves: { approach: { style: 'dart', speed: 9, time: 0.3, rest: [0.3, 0.75], side: 0.9 }, flank: { at: Math.PI / 2, weight: 0.6 },
      pounce: { min: 4, max: 9, chance: 0.6, rest: 2.8 } },
    attacks: [
      { id: 'tbSlap', signal: 'blue', name: 'Wooden Slap.', anim: 'stab', pose: 'enemyStab', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.1, follow: 0.14 }], recovery: 0.65, damage: 7, poise: 15, knock: 3, lunge: 1.8, range: 2.4, box: { w: 1.0, h: 1.0, d: 2.0, fwd: 1.1, y: 1.0 } },
      // a handspring from afar, landing feet first on you: dodge it, or jump the low landing
      { id: 'tbSpring', signal: 'red', name: 'Handspring', anim: 'overhead', pose: 'anchorDrop', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.5 }, minRange: 4, chance: 0.8,
        hits: [{ startup: 0.75, active: 0.14, follow: 0.3, leap: { from: 0.4, max: 9, short: 1.4 }, impact: { ring: 1.4, crack: 0.3, dust: 8, shake: 0.03 } }],
        recovery: 1.0, damage: 11, heavy: true, poise: 36, knock: 6, lunge: 0, range: 9, box: { w: 1.6, h: 1.6, d: 2.0, fwd: 1.0, y: 0.8 } },
    ] };
  const STILT = { ...foe, id: 'ckStilt', model: 'ckStilt', name: 'Stilt-walker', flinchTime: 0, staggerTime: 1.5, parriedTime: 2.0,
    description: 'A tall man on stilts with a streamer pole, slow and far-reaching. Counter the sweep; dodge the stamp.',
    scale: 1.6, bulk: 1.0, radius: 0.55, bodyRadius: 0.8, front: 0.35, lean: 0.3, color: 0x5a2a8a, weapon: 'spear', idle: 'sway',
    hp: 260, poise: 70, speed: 3.0, turnRate: 3, trackRate: 2.2, approach: 0.45, kite: 0, cooldown: [1.4, 2.4], stun: { time: 1.3 },
    moves: { approach: { style: 'stalk', speed: 0.7, burst: 1.5 } },
    attacks: [
      { id: 'stSweep', signal: 'blue', name: 'Pole Sweep', anim: 'sweep', pose: 'anchorSwing', tracking: { rate: 2.4, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.7, active: 0.16, follow: 0.2 }], recovery: 0.9, damage: 12, poise: 30, knock: 5, lunge: 0.8, range: 4.6, box: { w: 4.0, h: 1.2, d: 3.6, fwd: 1.6, y: 1.0 } },
      // a stilt raised high and stamped down where you stand
      { id: 'stStamp', signal: 'red', name: 'Stilt Stamp', anim: 'stomp', pose: 'anchorDrop', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.45 }, chance: 0.7,
        hits: [{ startup: 0.95, active: 0.16, follow: 0.3, impact: { ring: 2.0, crack: 0.4, dust: 10, shake: 0.04 } }], recovery: 1.2,
        damage: 15, heavy: true, poise: 40, knock: 6, lunge: 1.2, range: 3.2, box: { w: 2.2, h: 1.2, d: 2.4, fwd: 1.4, y: 0.5 } },
    ] };
  const GIANT = { ...foe, id: 'ckGiant', model: 'ckGiant', name: 'the Paper Giant', duel: true, flinchTime: 0, staggerTime: 1.4,
    description: 'A papier-mache king carried to the stage. It stops for nobody: bring it down before it gets there.',
    scale: 2.6, bulk: 1.6, radius: 1.2, bodyRadius: 1.5, front: 1.5, lean: 0.2, reel: 1, color: 0xc8146a, weapon: 'club', idle: 'sway',
    hp: 560, poise: 200, speed: 2.4, turnRate: 2.4, trackRate: 1.8, approach: 0.5, kite: 0, cooldown: [1.2, 2.0], stun: { time: 1.6 },
    // carried in the procession: it breaks step only for a player right at its skirt
    parade: { near: 3.5 },
    moves: { approach: { style: 'walk' } },
    attacks: [
      { id: 'pgHands', signal: 'blue', name: 'Paper Hands', anim: 'sweep', pose: 'carTwo', tracking: { rate: 2.4, commit: 0.7 }, markers: glint(1),
        hits: [{ startup: 0.65, active: 0.14, follow: 0.1 }, { startup: 0.45, active: 0.14, follow: 0.2 }], recovery: 1.0, damage: 14, poise: 30, knock: 5, lunge: 0.8, range: 3.6,
        box: { w: 3.0, h: 1.8, d: 2.8, fwd: 1.6, y: 1.2 } },
      // the giant spun on its carrier's shoulders, its long arms flung round: get out of the circle
      { id: 'pgWhirl', signal: 'red', name: 'The Whirl', anim: 'sweep', pose: 'anchorSwing', noParry: true, rollOnly: true, tracking: { rate: 1.2, commit: 0.4 }, chance: 0.8,
        hits: [{ startup: 1.0, active: 0.3, follow: 0.3, box: { w: 7.5, h: 1.6, d: 7.5, fwd: 0, y: 1.0 } }], recovery: 1.3,
        damage: 18, poise: 45, knock: 8, lunge: 0, range: 3.6, box: { w: 7.5, h: 1.6, d: 7.5, fwd: 0, y: 1.0 } },
      { id: 'pgSceptre', signal: 'blue', name: 'Sceptre Drop', anim: 'overhead', pose: 'anchorDrop', tracking: { rate: 2.0, commit: 0.6 }, markers: glint(0), chance: 0.8,
        hits: [{ startup: 0.85, active: 0.16, follow: 0.25, impact: { ring: 2.2, crack: 0.5, dust: 10, shake: 0.05 } }], recovery: 1.1,
        damage: 17, poise: 40, knock: 6, lunge: 1.0, range: 3.8, box: { w: 1.8, h: 1.6, d: 3.2, fwd: 1.6, y: 0.9 } },
    ] };
  for (const d of [REVELLER, TUMBLER, STILT, GIANT]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

