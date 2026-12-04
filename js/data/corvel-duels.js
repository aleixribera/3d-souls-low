'use strict';
// ============================================================================
// Corvel's four duels (pass 306, Aleix 2026-12-04: "fewer more powerful and unique enemies that have some smaller
// versions of the boss attacks"): the road to Captain Brann is four of his officers, one at a time, each a mini-boss
// with a share of his moveset (js/data/bosses/pillager-captain.js), so each fight teaches what his fight needs.
//   Gill the Harpooner   the quay.     Harpoon Charge (parry), Off My Deck (step off his back), No Drinking (heal away).
//   Barrow the Cooper    the market.   Cut the Rigging (parry three, the third late), Drop Anchor (roll).
//   Hookhand Sal         the church.   Reel In (roll the hook, parry the chop), String Him Up (roll the grab).
//   First Mate Odo       the loot yard, the hardest: Hard to Port (roll or jump), Boarding Leap (roll late), the cuts.
// Each wears a model already built, recoloured in the crew's own flat fills (js/data/corvel-crew.js: Brann's red, his
// gold, his black), with a weapon and a colour of his own. `duel: true` gives each the top bar a boss has.
// Loaded after the Captain's file: the First Mate wears his rig, and the four take his key poses.
{
  const flat = (tex, tint) => ({ tex, tint, decay: 0 });
  const RED = 0xd8402a, GOLD = 0xf2c45a, BLACK = 0x1c2029, WHITE = 0xf4ecd8;

  // Gill the Harpooner: the gaunt duelist's frame, a black plumed hat, Brann's red coat, a sea-green sash; a harpoon.
  MODEL_DEFS.crewHarpooner = {
    extends: 'paleDuelist',
    materials: { ...MODEL_DEFS.paleDuelist.materials,
      skin: { tex: 'paleSkin', tint: 0xe09a70, decay: 0.15 }, cloth: flat('abbeyLinen', RED), plume: flat('ashSoot', BLACK),
      trim: flat('wornGilt', GOLD), leather: flat('crackedLeather', 0x1f8a6e), iron: { tex: 'dentedSteel', tint: 0xc8ccd4, decay: 0.2 } },
    parts: MODEL_DEFS.paleDuelist.parts.filter(p => p.use !== 'dagger'),   // both hands on the harpoon
    weapon: { use: 'spear', slots: { blade: 'blade', grip: 'leather', guard: 'iron' } },
  };
  // Barrow the Cooper: the big executioner's frame in barrel-hoop gold and red, a white shirt, a teal apron; his cleaver.
  MODEL_DEFS.crewCooper = {
    extends: 'ashExecutioner',
    materials: { ...MODEL_DEFS.ashExecutioner.materials,
      skin: { tex: 'execSkin', tint: 0xe09a70, decay: 0.15 }, hair: flat('ashSoot', BLACK), plumage: flat('wornGilt', 0xc8862a),
      sleeve: flat('abbeyLinen', WHITE), sash: flat('abbeyLinen', RED), cord: flat('abbeyLinen', RED), skirt: flat('abbeyLinen', 0x20a8b4),
      trim: flat('wornGilt', GOLD), leather: flat('crackedLeather', 0x5a321c), darkLeather: flat('ashSoot', 0x1a120e) },
  };
  // Hookhand Sal: the hooded rogue's frame, a royal-blue hood over a black mask, red leathers, gold straps; a hooked blade.
  MODEL_DEFS.crewHookman = {
    extends: 'rogue',
    materials: { ...MODEL_DEFS.rogue.materials,
      hood: { ...flat('rogueHood', 0x2a5ad8), double: true }, mask: { ...flat('rogueHood', BLACK), double: true },
      scales: flat('rogueScales', 0x2a2a34), leather: flat('rogueLeather', RED), strap: flat('rogueLeather', GOLD),
      blade: { tex: 'dentedSteel', tint: 0xdce0e8, decay: 0.15, rim: 0.5, steel: true } },
    parts: MODEL_DEFS.rogue.parts.filter(p => p.use !== 'dagger'),
  };
  // First Mate Odo: the Captain's own cut, smaller, in a navy coat and white breeches, a red sash; no fuses in his beard.
  MODEL_DEFS.crewMate = {
    extends: 'pillagerCaptain',
    materials: { ...MODEL_DEFS.pillagerCaptain.materials,
      coat: flat('abbeyLinen', 0x23407a), trousers: flat('abbeyLinen', WHITE), sash: flat('abbeyLinen', RED), hat: flat('ashSoot', 0x6a3a20) },
    hidden: [...(MODEL_DEFS.pillagerCaptain.hidden || []), 'fuse', 'flame'],
  };
}
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const duelist = { duel: true, flinchTime: 0, staggerTime: 1.2, parriedTime: 1.8 };

  const HARPOONER = { ...duelist,
    id: 'harpooner', model: 'crewHarpooner', name: 'Gill the Harpooner',
    description: 'Brann\'s harpooner. His charge comes from afar: parry it. Don\'t linger at his back or drink in his sight.',
    scale: 1.12, bulk: 1.0, radius: 0.42, bodyRadius: 0.55, color: 0xd8402a, weapon: 'spear', idle: 'guard',
    hp: 420, poise: 110, speed: 3.0, turnRate: 4.5, trackRate: 2.0, approach: 0.25, kite: 0.35,
    cooldown: [0.9, 1.8],
    attacks: [
      // Harpoon Charge, smaller: the dash and the spike at full reach. Parry it.
      { id: 'gillCharge', name: 'Harpoon Charge', anim: 'thrust', pose: 'enemyThrust', tracking: { rate: 2.6, commit: 0.4 }, markers: glint(0), minRange: 4, dash: { speed: 10, from: 0.45 }, chance: 1.6,
        hits: [{ startup: 1.0, active: 0.16, follow: 0.2 }], recovery: 1.0, damage: 24, poise: 40, knock: 6, lunge: 2.5, range: 9, box: { w: 1.0, h: 1.4, d: 2.8, fwd: 1.7, y: 1.1 } },
      { id: 'gillJab', name: 'Jab', anim: 'stab', pose: 'enemyStab', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.55, active: 0.1, follow: 0.12 }], recovery: 0.75, damage: 14, poise: 18, knock: 3, lunge: 2.2, range: 2.8, box: { w: 0.8, h: 1.1, d: 2.6, fwd: 1.5, y: 1.1 } },
      // Off My Deck!, smaller: behind him, the butt driven back into you.
      { id: 'gillHaftBack', name: 'Off My Deck!', anim: 'thrust', pose: 'pillagerHaftBack', when: 'behind', tracking: { rate: 1, commit: 0.3 }, chance: 4,
        hits: [{ startup: 0.65, active: 0.14, follow: 0.25 }], recovery: 1.0, damage: 16, poise: 34, knock: 8, lunge: 0, range: 2.4, box: { w: 1.4, h: 1.6, d: 2.0, fwd: -1.2, y: 1.1 } },
      // No Drinking on Deck!, smaller: drinking where he can see it, the charge, sooner.
      { id: 'gillPunish', name: 'No Drinking on Deck!', anim: 'thrust', pose: 'enemyThrust', when: 'healing', chance: 3, tracking: { rate: 3, commit: 0.6 }, markers: glint(0), dash: { speed: 10, from: 0.45 },
        hits: [{ startup: 0.8, active: 0.16, follow: 0.2 }], recovery: 1.0, damage: 22, poise: 40, knock: 6, lunge: 2.5, range: 9, box: { w: 1.0, h: 1.4, d: 2.8, fwd: 1.7, y: 1.1 } },
    ],
  };
  const COOPER = { ...duelist,
    id: 'cooper', model: 'crewCooper', name: 'Barrow the Cooper',
    description: 'The ship\'s cooper and his cleaver. Parry his three cuts, the last one late; roll the cleaver dropped like an anchor.',
    scale: 1.32, bulk: 1.3, radius: 0.62, bodyRadius: 0.8, color: 0xc8862a, weapon: 'greataxe', idle: 'still',
    hp: 560, poise: 150, speed: 2.5, turnRate: 3.2, trackRate: 1.6, approach: 0.75,
    cooldown: [0.8, 1.6],
    attacks: [
      // Cut the Rigging, smaller: down across, back up across, then a held beat and straight down. Parry all three.
      { id: 'cooperCuts', name: 'Cut the Rigging', anim: 'sweep', pose: 'pillagerThreeCuts', tracking: { rate: 3, commit: 0.75 }, markers: glint(0, 1, 2),
        hits: [{ startup: 0.8, active: 0.14, follow: 0.18 }, { startup: 0.5, active: 0.14, follow: 0.18 }, { startup: 1.0, active: 0.16, follow: 0.3, box: { w: 1.5, h: 2.6, d: 3.0, fwd: 1.7, y: 1.1 }, damage: 24 }],
        recovery: 1.0, damage: 18, poise: 28, knock: 5, lunge: 1.6, range: 2.6, box: { w: 3.0, h: 1.6, d: 2.6, fwd: 1.5, y: 1.1 } },
      // Drop Anchor!, smaller: heaved overhead, held, and down into the stones. Roll it.
      { id: 'cooperAnchor', name: 'Drop Anchor!', anim: 'chop', pose: 'hollowOverhead', poseScale: 1.15, tracking: { rate: 2.2, commit: 0.5 }, rollOnly: true, chance: 0.9,
        hits: [{ startup: 1.4, active: 0.14, follow: 0.4, hold: { at: 0.55, time: [0.3, 0.9], chance: 0.6, creep: 0.2 }, impact: { ring: 2.2, crack: 1.2, dust: 12, shake: 0.08, at: 0.85 } }],
        recovery: 1.3, damage: 44, heavy: true, poise: 70, knock: 8, lunge: 1.3, range: 3.0, box: { w: 1.6, h: 3.0, d: 3.4, fwd: 1.9, y: 1.2 } },
    ],
  };
  const HOOKMAN = { ...duelist,
    id: 'hookman', model: 'crewHookman', name: 'Hookhand Sal',
    description: 'Brann\'s boarder with a hooked blade. Roll the low hook or be reeled in, then parry the chop; roll the grab.',
    scale: 1.12, bulk: 1.0, radius: 0.42, bodyRadius: 0.55, color: 0x2a5ad8, weapon: 'sword', idle: 'twitch',
    hp: 520, poise: 120, speed: 3.3, turnRate: 5, trackRate: 2.4, approach: 0.7, kite: 0.2,
    cooldown: [0.55, 1.2],
    attacks: [
      // Reel In, smaller: laid out low, swept at your shins and hauled in (roll it), then a short chop where it lands you (parry it).
      { id: 'salReel', name: 'Reel In', anim: 'sweep', pose: 'pillagerHook', tracking: { rate: 2.6, commit: 0.65 }, markers: glint(1), chance: 0.8,
        hits: [{ startup: 1.1, active: 0.16, follow: 0.3, pull: 1.3, damage: 10, box: { w: 4.6, h: 1.0, d: 3.0, fwd: 1.8, y: 0.55 } },
               { startup: 0.5, active: 0.14, follow: 0.3, still: true }], recovery: 1.4,
        damage: 24, poise: 40, knock: 5, lunge: 0.8, range: 3.6, box: { w: 1.4, h: 2.6, d: 3.0, fwd: 1.7, y: 1.1 } },
      // String Him Up!, smaller: the hook driven in at your collar; caught, he hoists you and flings you. Roll it; caught, struggle.
      { id: 'salGaff', name: 'String Him Up!', anim: 'thrust', pose: 'pillagerThrust', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.6 }, chance: 0.4,
        hits: [{ startup: 1.2, active: 0.16, follow: 1.9, seize: { at: [0.5, 2.2, 1.4], lift: 0.4, time: 1.6, dps: 7, escape: 0.22, throw: 10 } }], recovery: 0.9,
        damage: 6, poise: 40, knock: 0, lunge: 2.0, range: 3.0, box: { w: 1.4, h: 1.8, d: 2.4, fwd: 1.5, y: 1.2 } },
      { id: 'salSlash', name: 'Slash', anim: 'sweep', pose: 'hollowSwing', tracking: { rate: 3.2, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.55, active: 0.12, follow: 0.16 }], recovery: 0.7, damage: 15, poise: 20, knock: 4, lunge: 1.8, range: 2.2, box: { w: 2.0, h: 1.4, d: 2.0, fwd: 1.2, y: 1.0 } },
    ],
  };
  const MATE = { ...duelist,
    id: 'firstMate', model: 'crewMate', name: 'First Mate Odo',
    description: 'Brann\'s first mate, with a bill like his. Roll or jump his wheel, roll his boarding leap late, parry his cuts.',
    scale: 1.15, bulk: 1.0, radius: 0.55, bodyRadius: 0.72, color: 0x23407a, weapon: 'spear', idle: 'guard',
    hp: 760, poise: 170, speed: 2.6, turnRate: 3.6, trackRate: 1.7, approach: 0.55, kite: 0.1,
    cooldown: [0.9, 1.8], staggerTime: 1.3,
    attacks: [
      // Hard to Port!, smaller: wound round, full round at full reach, then back the other way, low. Roll the first; jump or roll the second.
      { id: 'mateWheel', name: 'Hard to Port!', anim: 'sweep', pose: 'pillagerWheel', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.5,
        hits: [{ startup: 1.15, active: 0.2, follow: 0.1, box: { w: 5.4, h: 1.6, d: 5.4, fwd: 0, y: 1.1 } }, { startup: 0.55, active: 0.2, follow: 0.35, damage: 18, box: { w: 5.4, h: 0.9, d: 5.4, fwd: 0, y: 0.45 } }], recovery: 1.8,
        damage: 22, poise: 45, knock: 6, lunge: 0.5, range: 3.2, box: { w: 5.4, h: 1.6, d: 5.4, fwd: 0, y: 1.1 } },
      // Boarding Leap, smaller: from afar a crouch, a high leap and the blade driven down where you stood. Roll it late.
      { id: 'mateBoard', name: 'Boarding Leap', anim: 'overhead', pose: 'pillagerCleave', rollOnly: true, tracking: { rate: 2.6, commit: 0.45 }, minRange: 4.5, chance: 0.7,
        hits: [{ startup: 1.3, active: 0.14, follow: 0.4, leap: { from: 0.45, max: 11, short: 1.4 }, impact: { ring: 2.4, crack: 1.4, dust: 14, shake: 0.1 } }],
        recovery: 1.4, damage: 38, heavy: true, poise: 70, knock: 8, lunge: 0, range: 11, box: { w: 2.2, h: 2.4, d: 2.6, fwd: 1.2, y: 1.0 } },
      // Cut the Rigging, as the Cooper taught it: parry three.
      { id: 'mateCuts', name: 'Cut the Rigging', anim: 'sweep', pose: 'pillagerThreeCuts', tracking: { rate: 3.2, commit: 0.75 }, markers: glint(0, 1, 2),
        hits: [{ startup: 0.75, active: 0.14, follow: 0.18 }, { startup: 0.45, active: 0.14, follow: 0.18 }, { startup: 0.9, active: 0.16, follow: 0.3, box: { w: 1.5, h: 2.6, d: 3.0, fwd: 1.7, y: 1.1 }, damage: 24 }],
        recovery: 0.95, damage: 18, poise: 28, knock: 5, lunge: 1.6, range: 2.8, box: { w: 3.0, h: 1.6, d: 2.6, fwd: 1.5, y: 1.1 } },
    ],
  };
  for (const d of [HARPOONER, COOPER, HOOKMAN, MATE]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}
