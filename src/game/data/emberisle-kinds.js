// Moved from js/data/emberisle-kinds.js by tools/migrate/to-modules.mjs.
import { ENEMY_BY_ID, ENEMY_DEFS } from './enemies.js';
// ============================================================================
// Ember Isle's own foes (pass 437; docs/story/emberisle-progress.md "Foes"): the island's idea is the mountain
// breathing, lava flooding a channel through each fight on its beat (js/ground-heat.js), and each foe fights through it in a way of its own. Placed by js/levels/emberisle-foes.js.
//   Fire-walker   the crowd: a villager who walks on coals, ash-white paint on dark skin, bare feet, a long coal rake.
//                 Quick to beat, met in crowds, `fireproof`: crosses the burning ground you go round. Rake Swing and Rake
//                 Jab (blue: counter), Coal Kick (red, low: jump or dodge; it kicks burning coals across the floor).
//   Ember Sprite  the mover: a burning leaf off the tree, small and very fast, darting side to side (`dart`) and round your
//                 flank. Little health. Spark Dart (blue), and its Dive (red): it plants itself where you stand and that
//                 ground is lit at once (a hit's `vent`), so a sprite you don't shake off burns your footing.
//   Coal Bearer   the special: a big fire-walker with two coal pans on a yoke. Slow to turn (a vault to his back pays),
//                 crowd blows don't stagger him, the stun does. Yoke Swing (blue, wide), Shoulder (blue), Spill the Pans
//                 (red: a carpet of burning coals in front of him, a hit's `patch`; he stands there emptying them, an opening).
//   Firekeeper    the miniboss: the village's elder, a towering woman with a burning censer on a chain. Fed by fire
//                 (`fireFed`): on burning ground her guard holds and her wounds close; the spring puts her out (down,
//                 guard off). Censer Swing and Cinder Palm (blue), Censer Round (red: a ring round her that leaves her
//                 standing in fire), Censer Slam (red: lights the ground ahead, a vent).
// Pace as Corvel's freeflow foes: a crowd blow's wind-up about half a second, a heavy clearly longer; nothing hurts unseen.
// None backs off (VISION note 12).
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const WALKER = { id: 'eiWalker', model: 'eiWalker', name: 'Fire-walker', noRepeat: 1, crowdFoe: true, fireproof: true,
    description: 'A villager who walks on coals. Counter the rake; jump or dodge the kick, it leaves the floor burning.',
    scale: 1.35, bulk: 1, radius: 0.5, bodyRadius: 0.72, front: 0.3, lean: 0.35, reel: 1, color: 0xe8e0d0, weapon: 'club', idle: 'sway',
    hp: 110, poise: 16, speed: 3.8, turnRate: 5, trackRate: 3, approach: 0.4, kite: 0, cooldown: [1.4, 2.6],
    flinchTime: 0.3, staggerTime: 1.2, parriedTime: 1.5,
    moves: { approach: { style: 'walk' }, pack: { weight: 0.5 } },
    attacks: [
      { id: 'eiRakeSwing', signal: 'blue', name: 'Rake Swing', anim: 'sweep', pose: 'eiRakeSwing', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.6, active: 0.12, follow: 0.16 }], recovery: 0.7, damage: 6, poise: 15, knock: 3, lunge: 1.4, range: 2.2, box: { w: 1.8, h: 1.0, d: 1.8, fwd: 1.2, y: 1.0 } },
      { id: 'eiRakeJab', signal: 'blue', name: 'Rake Jab', anim: 'stab', pose: 'eiRakeJab', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0), chance: 0.8,
        hits: [{ startup: 0.5, active: 0.1, follow: 0.12 }], recovery: 0.6, damage: 5, poise: 12, knock: 2, lunge: 1.6, range: 2.4, box: { w: 0.9, h: 1.0, d: 2.0, fwd: 1.3, y: 1.0 } },
      // red, low: a kick through the coals at your shins; a jump clears it; the coals it kicks up keep burning there
      { id: 'eiCoalKick', signal: 'red', name: 'Coal Kick', anim: 'sweep', pose: 'eiCoalKick', noParry: true, tracking: { rate: 2.4, commit: 0.55 }, chance: 0.45,
        hits: [{ startup: 0.8, active: 0.16, follow: 0.2, patch: 1.3 }], recovery: 0.9, damage: 7, poise: 25, knock: 4, lunge: 1.2, range: 2.4,
        box: { w: 2.2, h: 0.5, d: 2.0, fwd: 1.3, y: 0.25 } },
    ] };
  const SPRITE = { id: 'eiSprite', model: 'eiSprite', name: 'Ember Sprite', noRepeat: 1, crowdFoe: true, fireproof: true,
    description: 'A burning leaf off the tree, fast and darting. Counter its dart; when it dives at your feet, get off that ground.',
    scale: 1.0, bulk: 0.6, radius: 0.4, bodyRadius: 0.55, front: 0.3, lean: 0.4, color: 0xff8a30, weapon: 'none', idle: 'twitch',
    hp: 70, poise: 10, speed: 6.5, turnRate: 8, trackRate: 4, approach: 0.2, kite: 0, cooldown: [1.0, 1.8],
    flinchTime: 0.25, staggerTime: 1.0, parriedTime: 1.3,
    moves: { approach: { style: 'dart', speed: 9, time: 0.25, rest: [0.35, 0.8], side: 0.85 }, flank: { at: Math.PI / 2, weight: 0.6 } },
    attacks: [
      { id: 'eiSpark', signal: 'blue', name: 'Spark Dart', anim: 'thrust', pose: 'eiSpark', tracking: { rate: 3.4, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.12, follow: 0.14 }], recovery: 0.7, damage: 5, poise: 10, knock: 2, lunge: 3.0, range: 3.6, box: { w: 0.9, h: 1.0, d: 1.6, fwd: 1.0, y: 1.0 } },
      // red: it springs up and dives into the ground at your feet; that ground is lit at once (a vent), so move off it
      { id: 'eiDive', signal: 'red', name: 'Dive', anim: 'thrust', pose: 'eiDive', noParry: true, rollOnly: true, tracking: { rate: 2.6, commit: 0.5 }, minRange: 1.5, chance: 0.5,
        hits: [{ startup: 0.7, active: 0.14, follow: 0.3, vent: 2.2, leap: { from: 0.4, max: 7, short: 1.0 } }], recovery: 1.0, damage: 4, poise: 10, knock: 2, lunge: 0, range: 7,
        box: { w: 1.2, h: 1.2, d: 1.4, fwd: 0.8, y: 0.6 } },
    ] };
  const BEARER = { id: 'eiBearer', model: 'eiBearer', name: 'Coal Bearer', noRepeat: 1, fireproof: true,
    description: 'A fire-walker with two pans of coals on a yoke. Counter the yoke; dodge the spill and strike while he empties the pans.',
    scale: 1.55, bulk: 1.5, radius: 1, bodyRadius: 1.6, front: 0.35, lean: 0.4, reel: 0.8, color: 0x3a2a24, weapon: 'club', idle: 'still',
    hp: 170, poise: 200, speed: 2.3, turnRate: 1.8, trackRate: 1.2, approach: 0.4, kite: 0, cooldown: [1.3, 2.0],
    flinchTime: 0, staggerTime: 1.6, parriedTime: 2.6, stun: { time: 1.6 },
    moves: { approach: { style: 'stalk', speed: 0.8, burst: 1.4 } },
    attacks: [
      { id: 'eiYokeSwing', signal: 'blue', name: 'Yoke Swing', anim: 'sweep', pose: 'eiYokeSwing', tracking: { rate: 2.2, commit: 0.65 }, markers: glint(0),
        hits: [{ startup: 0.75, active: 0.16, follow: 0.2 }], recovery: 0.9, damage: 15, poise: 40, knock: 6, lunge: 1.0, range: 3.0, box: { w: 3.6, h: 1.4, d: 2.6, fwd: 1.3, y: 1.2 } },
      { id: 'eiShoulder', signal: 'blue', name: 'Shoulder', anim: 'bash', pose: 'eiShoulder', tracking: { rate: 2.0, commit: 0.5 }, markers: glint(0), minRange: 3.5, chance: 0.7,
        dash: { speed: 7, from: 0.45 }, hits: [{ startup: 0.85, active: 0.16, follow: 0.25 }], recovery: 1.0, damage: 16, poise: 50, knock: 9, lunge: 2.5, range: 8,
        box: { w: 1.7, h: 2.0, d: 1.6, fwd: 1.2, y: 1.1 } },
      // red: both pans tipped forward, a carpet of burning coals in front of him; he stands there emptying them (the opening)
      { id: 'eiSpill', signal: 'red', name: 'Spill the Pans', anim: 'overhead', pose: 'eiSpill', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 0.8,
        hits: [{ startup: 1.1, active: 0.16, follow: 0.4, patch: 3.0 }], recovery: 2.0, damage: 18, heavy: true, poise: 60, knock: 6, lunge: 0.6, range: 3.6,
        box: { w: 3.0, h: 1.6, d: 3.2, fwd: 2.2, y: 0.8 }, impact: { ring: 2.4, crack: 0, dust: 12, shake: 0.06 } },
    ] };
  const KEEPER = { id: 'eiKeeper', model: 'eiKeeper', name: 'the Firekeeper', duel: true, noRepeat: 1, fireproof: true,
    description: 'The village elder, fed by fire: on burning ground her guard holds and her wounds close. Lead her into the spring and she goes out.',
    scale: 1.6, bulk: 1.3, radius: 0.8, bodyRadius: 1.1, front: 0.5, lean: 0.45, color: 0xc8401c, weapon: 'club', idle: 'still', flinchTime: 0, staggerTime: 1.3,
    hp: 520, poise: 170, speed: 2.6, turnRate: 3.0, trackRate: 1.8, approach: 0.6, kite: 0, cooldown: [1.2, 1.9], parriedTime: 1.8,
    fireFed: { heal: 0.03, douse: 2.6 },
    guard: { arc: 1.4, damageMul: 0.15, knockMul: 0.2, lowerReach: 0.6, breakers: ['heavy', 'jumpHeavy'] },
    attacks: [
      { id: 'eiCenserSwing', signal: 'blue', name: 'Censer Swing', anim: 'sweep', pose: 'eiCenserSwing', tracking: { rate: 2.4, commit: 0.7 }, markers: glint(1),
        hits: [{ startup: 0.6, active: 0.14, follow: 0.1 }, { startup: 0.45, active: 0.14, follow: 0.2 }], recovery: 1.0, damage: 14, poise: 30, knock: 5, lunge: 1.2, range: 3.4,
        box: { w: 3.0, h: 1.8, d: 2.8, fwd: 1.6, y: 1.2 } },
      { id: 'eiCinderPalm', signal: 'blue', name: 'Cinder Palm', anim: 'shove', pose: 'eiCinderPalm', tracking: { rate: 2.6, commit: 0.7 }, markers: glint(0), chance: 0.8,
        hits: [{ startup: 0.6, active: 0.14, follow: 0.2 }], recovery: 0.9, damage: 14, poise: 40, knock: 11, lunge: 1.4, range: 2.6, box: { w: 1.8, h: 2.0, d: 1.8, fwd: 1.3, y: 1.2 } },
      // red: the censer swung round her on its chain, low; it leaves her standing in fire (a patch under her feet)
      { id: 'eiCenserRound', signal: 'red', name: 'Censer Round', anim: 'sweep', pose: 'eiCenserRound', noParry: true, tracking: { rate: 1.6, commit: 0.4 }, chance: 0.8,
        hits: [{ startup: 1.0, active: 0.22, follow: 0.2, patch: 2.6, box: { w: 6.0, h: 0.9, d: 6.0, fwd: 0, y: 0.45 } }], recovery: 1.3,
        damage: 18, poise: 45, knock: 7, lunge: 0, range: 3.0, box: { w: 6.0, h: 0.9, d: 6.0, fwd: 0, y: 0.45 } },
      // red: the censer over her head and down ahead of her; the ground where it lands is lit (a vent): get off it
      { id: 'eiCenserSlam', signal: 'red', name: 'Censer Slam', anim: 'overhead', pose: 'eiCenserSlam', noParry: true, rollOnly: true, tracking: { rate: 1.8, commit: 0.5 }, chance: 0.8,
        hits: [{ startup: 1.1, active: 0.14, follow: 0.35, vent: 2.2, impact: { ring: 2.2, crack: 1.2, dust: 14, shake: 0.08 } }],
        recovery: 1.4, damage: 24, heavy: true, poise: 60, knock: 7, lunge: 0.8, range: 3.6, box: { w: 1.8, h: 2.0, d: 3.0, fwd: 2.2, y: 0.9 } },
    ] };
  for (const d of [WALKER, SPRITE, BEARER, KEEPER]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}

