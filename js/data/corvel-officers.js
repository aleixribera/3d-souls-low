'use strict';
// ============================================================================
// Corvel's special foes (pass 311; docs/level1-rebuild.md, Aleix 2026-12-04: "2 special enemy types (across some
// battles), then 1 more special elite enemy, then repeat the 2 special enemy types ..., then the boss"; "few special
// enemy types, and repeat them ... they take from the boss"; "spamming special enemies that just have the same attacks
// over and over again can feel boring"). Two types fought all over the island and one elite, each with a kit of
// smaller versions of Captain Brann's moves (js/data/bosses/pillager-captain.js), different between them:
//   Harpooner        lanky, reach. Jab (quick), Harpoon Charge (from afar; parry), Reel In (roll the low hook, parry
//                    the chop), Off My Deck! (at his back), No Drinking on Deck! (heal in his sight). A jab branches:
//                    a late second jab, the charge if you backed off, the butt if you went round him.
//   Pillager Brute   a wall behind a house door (corvel-crew.js's figure). Door Bash (quick; parry), a second bash
//                    late, Door Charge (Brann's charge; parry), Door Slam (Drop Anchor!, held at random; roll), Swing
//                    the Door (Hard to Port!: one full turn; roll or jump), and the door swung round at his back.
//   First Mate Odo   the elite: a broad bosun of a man with a boarding axe, Brann's own first mate but not his double.
//                    Chop (quick), its late second, Cut the Rigging (three, the third held), Hard to Port! (both ways),
//                    Boarding Leap (roll it late), String Him Up! (the free hand: roll it), Off My Deck!.
// Pace by pass 308's numbers (2026-12-04): a quick attack's wind-up 0.45-0.6 s, recovery 0.6-0.8; a heavy's 0.9-1.3,
// recovery 1.0-1.4; 1.2-2 s between attacks; each follow-up's wind-up 0.35 s or more. `noRepeat: 1`: never the same
// move twice in a row. Placed by js/levels/corvel-foes.js. Loaded after the Captain's file (his poses) and the crew's.
{
  const flat = (tex, tint) => ({ tex, tint, decay: 0 });
  const RED = 0xd8402a, GOLD = 0xf2c45a, BLACK = 0x1c2029, WHITE = 0xf4ecd8, NAVY = 0x23407a;

  // The Harpooner: the gaunt duelist's frame, a black plumed hat, Brann's red coat, a sea-green sash; a harpoon in both hands.
  MODEL_DEFS.crewHarpooner = {
    extends: 'paleDuelist',
    materials: { ...MODEL_DEFS.paleDuelist.materials,
      skin: { tex: 'paleSkin', tint: 0xe09a70, decay: 0.15 }, cloth: flat('abbeyLinen', RED), plume: flat('ashSoot', BLACK),
      trim: flat('wornGilt', GOLD), leather: flat('crackedLeather', 0x1f8a6e), iron: { tex: 'dentedSteel', tint: 0xc8ccd4, decay: 0.2 } },
    parts: MODEL_DEFS.paleDuelist.parts.filter(p => p.use !== 'dagger'),
    weapon: { use: 'spear', slots: { blade: 'blade', grip: 'leather', guard: 'iron' } },
  };
  // First Mate Odo: the executioner's broad bare-armed frame as a bosun: navy breeches and sleeves, a white shirt, Brann's
  // red sash and gold trim, a black beard and hair; a boarding axe. Bigger than the two types, smaller than his Captain,
  // and nothing of the Captain's coat, hat or bill, so he reads as his own man.
  MODEL_DEFS.crewMate = {
    extends: 'ashExecutioner',
    materials: { ...MODEL_DEFS.ashExecutioner.materials,
      skin: { tex: 'execSkin', tint: 0xc88660, decay: 0.15 }, hair: flat('ashSoot', BLACK), plumage: flat('ashSoot', BLACK),
      sleeve: flat('abbeyLinen', NAVY), sash: flat('abbeyLinen', RED), cord: flat('wornGilt', GOLD), skirt: flat('abbeyLinen', NAVY),
      trim: flat('wornGilt', GOLD), leather: flat('crackedLeather', 0x3a2214), darkLeather: flat('ashSoot', 0x1a120e) },
  };

  // The Brute's door swung right round: the door arm out flat at his side, wound back, then one whole turn of him.
  const doorOut = { crouch: 0.2, lean: 0.1, legL: [-0.3, 0, 0], legR: [0.35, 0, 0], spin: [0, -1.1, 0], chest: [0.1, -0.3, 0], neck: [0, 0.6, 0], head: [0, 0.5, 0],
    armL: [-0.4, 0, -1.25], elbowL: [-0.1, 0, 0], armR: [-0.5, 0, 0.3], elbowR: [-1.0, 0, 0] };
  const doorRound = { ...doorOut, crouch: 0.24, lean: 0.15, spin: [0, 2.4, 0], chest: [0.12, 0.3, 0], neck: [0, 0, 0], head: [0, 0, 0], legL: [0.3, 0, 0], legR: [-0.3, 0, 0] };
  ATTACK_POSES.doorWheel = { ease: { windup: 'inOutCubic', active: 'linear', follow: 'outCubic', recovery: 'inOutSine' },
    hits: [{ windup: doorOut, strike: doorRound, follow: { ...doorRound, spin: [0, 5.2, 0] } }] };
}
{
  const glint = (...hits) => hits.map(i => ({ event: 'glint', parry: true, ...(i ? { hit: i } : {}) }));
  const officer = { flinchTime: 0, staggerTime: 1.2, parriedTime: 1.8, noRepeat: 1 };

  const HARPOONER = { ...officer,
    id: 'harpooner', model: 'crewHarpooner', name: 'Harpooner',
    description: 'Brann\'s harpooner. Parry his charge from afar; roll his low hook, then parry the chop. Not at his back.',
    scale: 1.32, bulk: 1.15, radius: 0.48, bodyRadius: 0.62, color: 0xd8402a, weapon: 'spear', idle: 'guard',
    hp: 260, poise: 100, speed: 3.0, turnRate: 4.5, trackRate: 2.0, approach: 0.3, kite: 0.35,
    cooldown: [1.2, 2.0],
    attacks: [
      // Jab: quick, at reach. It branches: a late second jab, the charge if you backed off, the butt if you went round.
      { id: 'harpJab', name: 'Jab', anim: 'stab', pose: 'enemyStab', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.12, follow: 0.14 }], recovery: 0.7, damage: 15, poise: 18, knock: 3, lunge: 2.0, range: 2.9, box: { w: 0.8, h: 1.1, d: 2.6, fwd: 1.5, y: 1.1 },
        followUps: [{ attack: 'harpHaftBack', if: 'behind', chance: 0.7 }, { attack: 'harpCharge', if: 'far', chance: 0.45 }, { attack: 'harpJab2', if: 'near', chance: 0.4 }] },
      // The second jab, held a beat longer: it comes only after a jab.
      { id: 'harpJab2', name: 'Jab, Again', anim: 'stab', pose: 'enemyStab', tracking: { rate: 3, commit: 0.75 }, markers: glint(0), chance: 0,
        hits: [{ startup: 0.62, active: 0.12, follow: 0.16 }], recovery: 0.8, damage: 17, poise: 20, knock: 4, lunge: 2.2, range: 3.0, box: { w: 0.8, h: 1.1, d: 2.6, fwd: 1.5, y: 1.1 } },
      // Harpoon Charge, smaller: the dash and the spike at full reach. Parry it.
      { id: 'harpCharge', name: 'Harpoon Charge', anim: 'thrust', pose: 'pillagerThrust', tracking: { rate: 2.6, commit: 0.4 }, markers: glint(0), minRange: 4, dash: { speed: 10, from: 0.45 }, chance: 1.4,
        hits: [{ startup: 1.0, active: 0.16, follow: 0.2 }], recovery: 1.1, damage: 26, poise: 40, knock: 6, lunge: 2.5, range: 9, box: { w: 1.0, h: 1.4, d: 2.8, fwd: 1.7, y: 1.1 } },
      // Reel In, smaller: laid out low, the hook swept at your shins and hauled in (roll it), then a chop where it lands you (parry it).
      { id: 'harpReel', name: 'Reel In', anim: 'sweep', pose: 'pillagerHook', tracking: { rate: 2.6, commit: 0.65 }, markers: glint(1), chance: 0.8,
        hits: [{ startup: 1.05, active: 0.16, follow: 0.3, pull: 1.2, damage: 9, box: { w: 4.2, h: 1.0, d: 3.0, fwd: 1.8, y: 0.55 } },
               { startup: 0.45, active: 0.14, follow: 0.3, still: true }], recovery: 1.2,
        damage: 24, poise: 36, knock: 5, lunge: 0.8, range: 3.6, box: { w: 1.4, h: 2.6, d: 3.0, fwd: 1.7, y: 1.1 } },
      // Off My Deck!, smaller: behind him, the butt driven back into you.
      { id: 'harpHaftBack', name: 'Off My Deck!', anim: 'thrust', pose: 'pillagerHaftBack', when: 'behind', tracking: { rate: 1, commit: 0.3 }, chance: 4,
        hits: [{ startup: 0.55, active: 0.14, follow: 0.25 }], recovery: 1.0, damage: 14, poise: 34, knock: 8, lunge: 0, range: 2.4, box: { w: 1.4, h: 1.6, d: 2.0, fwd: -1.2, y: 1.1 } },
      // No Drinking on Deck!, smaller: drinking where he can see it, the charge, sooner.
      { id: 'harpPunish', name: 'No Drinking on Deck!', anim: 'thrust', pose: 'pillagerThrust', when: 'healing', chance: 3, tracking: { rate: 3, commit: 0.6 }, markers: glint(0), dash: { speed: 10, from: 0.45 },
        hits: [{ startup: 0.8, active: 0.16, follow: 0.2 }], recovery: 1.1, damage: 20, poise: 40, knock: 6, lunge: 2.5, range: 9, box: { w: 1.0, h: 1.4, d: 2.8, fwd: 1.7, y: 1.1 } },
    ],
  };

  // The Pillager Brute as Corvel's second type: his figure and his door, his old bash, charge and slam, and two more of
  // the Captain's moves done with a door. Old Hob (Gull Rock) and the crew yard keep the plain Brute.
  const BRUTE = ENEMY_BY_ID.pillagerBrute;
  const DOOR_BRUTE = { ...BRUTE, ...officer, guard: { ...BRUTE.guard },
    id: 'doorBrute', name: 'Pillager Brute',
    description: 'A wall behind a house door. Parry the bash and the charge, roll the slam, roll or jump the door swung round.',
    hp: 250, poise: 140, speed: 2.2, cooldown: [1.3, 2.0], flinchTime: 0.2, staggerTime: 1.3,
    attacks: [
      // Door Bash: quick, square into you. A late second if you stayed, the charge if you backed off, the door round at his back.
      { id: 'bruteBash', name: 'Door Bash', anim: 'bash', pose: 'doorShove', tracking: { rate: 2.2, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.55, active: 0.14, follow: 0.18 }], recovery: 0.75, damage: 16, poise: 30, knock: 8, lunge: 2.6, range: 2.3, box: { w: 1.8, h: 2.0, d: 1.6, fwd: 1.3, y: 1.2 },
        followUps: [{ attack: 'bruteTurn', if: 'behind', chance: 0.7 }, { attack: 'bruteCharge', if: 'far', chance: 0.4 }, { attack: 'bruteBash2', if: 'near', chance: 0.4 }] },
      { id: 'bruteBash2', name: 'Door Bash, Again', anim: 'bash', pose: 'doorShove', tracking: { rate: 2.2, commit: 0.75 }, markers: glint(0), chance: 0,
        hits: [{ startup: 0.7, active: 0.14, follow: 0.2 }], recovery: 0.85, damage: 18, poise: 34, knock: 9, lunge: 2.6, range: 2.3, box: { w: 1.8, h: 2.0, d: 1.6, fwd: 1.3, y: 1.2 } },
      // Door Charge (Brann's Harpoon Charge, behind a door): from afar he runs at you, bowling over his own crew. Parry it.
      { id: 'bruteCharge', name: 'Door Charge', anim: 'bash', pose: 'doorCharge', tracking: { rate: 2.0, commit: 0.5 }, markers: glint(0), minRange: 4, chance: 1.0,
        dash: { speed: 8.5, from: 0.45 }, trample: { damage: 30, knock: 14, poise: 200, reach: 0.8 },
        hits: [{ startup: 1.05, active: 0.16, follow: 0.25 }], recovery: 1.1, damage: 24, poise: 50, knock: 12, lunge: 3, range: 9, box: { w: 1.7, h: 2.0, d: 1.6, fwd: 1.2, y: 1.1 } },
      // Door Slam (Brann's Drop Anchor!): hoisted overhead, held a moment or not, and down flat. Roll it.
      { id: 'bruteSlam', name: 'Door Slam', anim: 'overhead', pose: 'doorDrop', tracking: { rate: 1.8, commit: 0.55 }, rollOnly: true, chance: 0.7,
        hits: [{ startup: 1.2, active: 0.14, follow: 0.35, hold: { at: 0.55, time: [0.25, 0.7], chance: 0.5, creep: 0.2 }, impact: { ring: 2.0, crack: 1.0, dust: 12, shake: 0.08, at: 0.85 } }],
        recovery: 1.2, damage: 34, heavy: true, poise: 60, knock: 7, lunge: 1.0, range: 2.6, box: { w: 1.6, h: 2.2, d: 2.6, fwd: 1.6, y: 0.9 } },
      // Swing the Door (Brann's Hard to Port!, one turn): the door out at his side, wound back, and one whole turn of him. Roll or jump it.
      { id: 'bruteWheel', name: 'Swing the Door', anim: 'sweep', pose: 'doorWheel', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.6,
        hits: [{ startup: 1.1, active: 0.22, follow: 0.2, box: { w: 4.6, h: 1.8, d: 4.6, fwd: 0, y: 1.0 } }], recovery: 1.3,
        damage: 24, poise: 45, knock: 8, lunge: 0.4, range: 2.6, box: { w: 4.6, h: 1.8, d: 4.6, fwd: 0, y: 1.0 } },
      // Off My Deck!, his way: at his back, the door swung round into you, sooner.
      { id: 'bruteTurn', name: 'Off My Deck!', anim: 'sweep', pose: 'doorWheel', when: 'behind', noParry: true, tracking: { rate: 1.6, commit: 0.4 }, chance: 3,
        hits: [{ startup: 0.75, active: 0.2, follow: 0.2, box: { w: 4.6, h: 1.8, d: 4.6, fwd: 0, y: 1.0 } }], recovery: 1.2,
        damage: 18, poise: 40, knock: 9, lunge: 0, range: 2.4, box: { w: 4.6, h: 1.8, d: 4.6, fwd: 0, y: 1.0 } },
    ],
  };

  const AXE_CUT = { w: 3.0, h: 1.6, d: 2.6, fwd: 1.5, y: 1.1 }, AXE_CHOP = { w: 1.5, h: 2.6, d: 3.0, fwd: 1.7, y: 1.1 };
  const MATE = { ...officer, duel: true,
    id: 'firstMate', model: 'crewMate', name: 'First Mate Odo',
    description: 'Brann\'s first mate and his boarding axe. Parry his cuts, roll his wheel and his leap, roll the grab.',
    scale: 1.6, bulk: 1.4, radius: 0.72, bodyRadius: 0.92, color: 0x23407a, weapon: 'greataxe', idle: 'still',
    hp: 820, poise: 170, speed: 2.6, turnRate: 3.6, trackRate: 1.8, approach: 0.6, kite: 0.1,
    cooldown: [1.2, 1.8], staggerTime: 1.3,
    attacks: [
      // Chop: quick, the axe short in one hand. A late second, the wheel if you went round him, the leap if you ran.
      { id: 'mateChop', name: 'Chop', anim: 'chop', pose: 'hollowSwing', tracking: { rate: 3, commit: 0.7 }, markers: glint(0),
        hits: [{ startup: 0.5, active: 0.12, follow: 0.16 }], recovery: 0.7, damage: 16, poise: 24, knock: 4, lunge: 1.8, range: 2.5, box: { w: 1.8, h: 1.6, d: 2.2, fwd: 1.3, y: 1.0 },
        followUps: [{ attack: 'mateHaftBack', if: 'behind', chance: 0.7 }, { attack: 'mateWheel', if: 'flank', chance: 0.5 }, { attack: 'mateChop2', if: 'near', chance: 0.45 }] },
      { id: 'mateChop2', name: 'Chop, Again', anim: 'chop', pose: 'hollowOverhead', tracking: { rate: 3, commit: 0.75 }, markers: glint(0), chance: 0,
        hits: [{ startup: 0.65, active: 0.12, follow: 0.2 }], recovery: 0.85, damage: 20, poise: 30, knock: 5, lunge: 1.8, range: 2.6, box: AXE_CHOP },
      // Cut the Rigging: down across, back up across, then a held beat and straight down. Parry all three.
      { id: 'mateCuts', name: 'Cut the Rigging', anim: 'sweep', pose: 'pillagerThreeCuts', tracking: { rate: 3.2, commit: 0.75 }, markers: glint(0, 1, 2),
        hits: [{ startup: 0.75, active: 0.14, follow: 0.18 }, { startup: 0.45, active: 0.14, follow: 0.18 },
               { startup: 0.85, active: 0.16, follow: 0.3, box: AXE_CHOP, damage: 24, hold: { at: 0.6, time: [0.2, 0.55], chance: 0.5, creep: 0.25 } }],
        recovery: 1.0, damage: 18, poise: 28, knock: 5, lunge: 1.6, range: 2.8, box: AXE_CUT },
      // Hard to Port!: wound round, a full turn at reach, then back the other way, low. Roll the first; jump or roll the second.
      { id: 'mateWheel', name: 'Hard to Port!', anim: 'sweep', pose: 'pillagerWheel', noParry: true, tracking: { rate: 2.0, commit: 0.55 }, chance: 0.5,
        hits: [{ startup: 1.1, active: 0.2, follow: 0.1, box: { w: 5.0, h: 1.6, d: 5.0, fwd: 0, y: 1.1 } }, { startup: 0.5, active: 0.2, follow: 0.35, damage: 18, box: { w: 5.0, h: 0.9, d: 5.0, fwd: 0, y: 0.45 } }], recovery: 1.4,
        damage: 22, poise: 45, knock: 6, lunge: 0.5, range: 3.0, box: { w: 5.0, h: 1.6, d: 5.0, fwd: 0, y: 1.1 } },
      // Boarding Leap: from afar a crouch, a high leap and the axe driven down where you stood. Roll it late.
      { id: 'mateBoard', name: 'Boarding Leap', anim: 'chop', pose: 'pillagerCleave', rollOnly: true, tracking: { rate: 2.2, commit: 0.45 }, minRange: 4.5, chance: 0.8,
        hits: [{ startup: 1.25, active: 0.14, follow: 0.4, leap: { from: 0.45, max: 11, short: 1.4 }, impact: { ring: 2.4, crack: 1.4, dust: 14, shake: 0.1 } }],
        recovery: 1.4, damage: 34, heavy: true, poise: 70, knock: 8, lunge: 0, range: 11, box: { w: 2.2, h: 2.4, d: 2.6, fwd: 1.2, y: 1.0 } },
      // String Him Up!: the free hand driven at your collar; caught, hoisted and flung. Roll it; caught, struggle.
      { id: 'mateGrab', name: 'String Him Up!', anim: 'thrust', pose: 'pillagerGaff', noParry: true, rollOnly: true, tracking: { rate: 2.4, commit: 0.6 }, chance: 0.45,
        hits: [{ startup: 1.15, active: 0.16, follow: 1.9, seize: { at: [0.5, 2.2, 1.4], lift: 0.4, time: 1.6, dps: 7, escape: 0.22, throw: 10 } }], recovery: 0.9,
        damage: 6, poise: 40, knock: 0, lunge: 2.0, range: 2.8, box: { w: 1.4, h: 1.8, d: 2.4, fwd: 1.5, y: 1.2 } },
      // Off My Deck!: at his back, the haft rammed back into you.
      { id: 'mateHaftBack', name: 'Off My Deck!', anim: 'thrust', pose: 'pillagerHaftBack', when: 'behind', tracking: { rate: 1, commit: 0.3 }, chance: 4,
        hits: [{ startup: 0.55, active: 0.14, follow: 0.25 }], recovery: 1.0, damage: 16, poise: 36, knock: 8, lunge: 0, range: 2.4, box: { w: 1.4, h: 1.6, d: 2.0, fwd: -1.2, y: 1.1 } },
    ],
  };
  for (const d of [HARPOONER, DOOR_BRUTE, MATE]) { ENEMY_DEFS.push(d); ENEMY_BY_ID[d.id] = d; }
}
