// Moved from js/data/boss-fx.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// Boss effects (the Ultra preset, js/ultra-boss.js): what each boss's power looks like, attack by attack
// ============================================================================
// Drawing only. An ELEMENT is a look: colours, the sparks it throws, what its blows do to the ground (`impact`, one of
// BOSS_FX_IMPACTS), whether its blade smokes or burns. Each boss has an element, optionally one per phase, and any
// attack may name its own element and impact; `windup: 'gather'` draws power into the weapon through a heavy wind-up
// (every heavy, held, leaping or ringing hit gathers anyway), `aura` overrides the colour of the motes round the body.
// `trail: { edge, life }` (a boss's or an attack's): its swing ribbon runs only along the outer `edge` share of the blade
// (1: hilt to tip) and fades in `life` s, a thin quick arc instead of a band hiding the swing (pass 116); `smear` (pass 121):
// that share of the blade from its tip is also smeared in flat steel over its last few frames (CONFIG ultra.trails.smear).
// Checked at load (js/validate.js): every boss, phase and attack named here must exist.
// `rope: { color, time }` (an attack's, pass 231): a hit that hauls its victim in (`pull`) draws a taut rope from the blade to
// them for `time` s once it lands. `burst: <size>` (an attack's, pass 231): each of its blows throws the element's impact
// where it lands, as it strikes (drawing only; a blow round the body rolls a wave out from it). `light` (an attack's, pass 356):
// the share (0 to 1) of the effect light its wind-ups and blows cast round the boss (js/effect-lighting.js).
const BOSS_FX_IMPACTS = ['quake', 'pillar', 'blaze', 'geyser', 'bloom', 'void', 'gale', 'roar', 'toll', 'shatter', 'prism', 'splash', 'spores', 'lime', 'rime'];
const FX_ELEMENTS = {
  // core: the hot centre of its light; glow: its colour; mote: the dust it sheds; trail: its swing ribbon; sparks: a spark
  // palette (VISUALS.ultra.sparks.colors); impact: default ground effect; smoke: a dark colour its blade trails, if any.
  steel: { core: 0xfff2dc, glow: 0xffb070, mote: 0xffd8a8, trail: 0xffc89a, sparks: 'clash', impact: 'quake' },
  holy:  { core: 0xfffbe8, glow: 0xffc860, mote: 0xffe4a0, trail: 0xffe2a0, sparks: 'holy', impact: 'pillar' },
  fire:  { core: 0xfff0b0, glow: 0xff6a18, mote: 0xff8a30, trail: 0xff9038, sparks: 'ember', impact: 'blaze' },
  blood: { core: 0xff9070, glow: 0xd01408, mote: 0xff3418, trail: 0xff3a22, sparks: 'blood', impact: 'geyser' },
  rot:   { core: 0xffc0a0, glow: 0xff3a2a, mote: 0xff6048, trail: 0xff5a44, sparks: 'rot', impact: 'bloom' },
  black: { core: 0xff5a40, glow: 0x9a0606, mote: 0xff2414, trail: 0xff3428, sparks: 'blood', impact: 'void', smoke: 0x120606 },
  storm: { core: 0xf0f6ff, glow: 0x9ec0ff, mote: 0xd2e0ff, trail: 0xd8e6ff, sparks: 'storm', impact: 'gale' },
  earth: { core: 0xffe2b0, glow: 0xd09048, mote: 0xe0c090, trail: 0xffc880, sparks: 'clash', impact: 'quake' },
  bone:  { core: 0xf0ead8, glow: 0xb8b0a0, mote: 0xd8d0c0, trail: 0xe8e0cc, sparks: 'clash', impact: 'quake', smoke: 0x3a3630 },
  toll:  { core: 0xe8f4ff, glow: 0x7aa8d8, mote: 0xb8d4f0, trail: 0xc8dcf0, sparks: 'storm', impact: 'toll' },
  lunar:   { core: 0xf4fbff, glow: 0x78c8ff, mote: 0xc0e6ff, trail: 0xa4daff, sparks: 'lunar', impact: 'prism' },
  eclipse: { core: 0xfff0ff, glow: 0x9c54ff, mote: 0xd4a4ff, trail: 0xb874ff, sparks: 'eclipse', impact: 'prism', smoke: 0x120820 },
  // (pass 231) the sea in the noon sun (Bright and Bold's sea, tools/style-boards/directions.cjs `boardc`): white foam, the
  // shallows' teal, its spray thrown up as water out of the stones (`splash`)
  harbour: { core: 0xffffff, glow: 0x52c8dc, mote: 0xd8f2ff, trail: 0x9ae4f2, sparks: 'storm', impact: 'splash' },
  // (pass 257) Mosshorn's jungle in Bright and Bold: moss green, pale spores, torn sods and roots out of the floor (`spores`)
  moss: { core: 0xf4ffd8, glow: 0x6cd43a, mote: 0xe0f48a, trail: 0xc8f080, sparks: 'moss', impact: 'spores' },
  // (pass 261) Hook Rock's whitewashed prison yard in Bright and Bold: lime-white, the navy's sky blue, iron sparks off the
  // flagstones, which break into white chips under a cloud of lime dust (`lime`); lit, the lighthouse lamp's yellow
  gaol: { core: 0xffffff, glow: 0x8ab8ff, mote: 0xf6f4ec, trail: 0xe4eeff, sparks: 'clash', impact: 'lime' },
  lamp: { core: 0xfffbe0, glow: 0xffd040, mote: 0xfff0b0, trail: 0xffe8a0, sparks: 'gold', impact: 'lime' },
  // (pass 269) Frostgate's parade ground in Bright and Bold: cold steel and snow, the ice of the square breaking into white
  // chips and a puff of snow under a ring of rime (`rime`); past half, the frost: ice blue, glittering
  // (the judges of pass 269: 'clash' threw orange sparks that read as embers, and a near-white trail as a glassy wing)
  parade: { core: 0xffffff, glow: 0x9cc8ff, mote: 0xf4f8ff, trail: 0x9cc8ff, sparks: 'storm', impact: 'rime' },
  frost: { core: 0xffffff, glow: 0x6cd0ff, mote: 0xd8f4ff, trail: 0x7cc4f4, sparks: 'lunar', impact: 'rime' },
};
const BOSS_FX = {
  // Big Bertil (pass 261, Hook Rock): the yard's whitewashed flagstones break into lime dust and chips under his key and
  // boots, and his key swings and cage swipes knock lime off where they land; lit, the lighthouse lamp's yellow.
  giant: { element: 'gaol', aura: 0xdce8ff, trail: { edge: 0.3, life: 0.18, smear: 0.35 }, phases: { gathered: 'lamp' }, attacks: {
    sweep: { burst: 0.9 }, giantClaw: { burst: 0.8 }, giantWheel: { burst: 0.9 }, giantKeyhole: { burst: 1.0 }, stomp: { impact: 'lime', windup: 'gather' },
    giantSlam: { impact: 'lime', windup: 'gather' }, giantClubClaw: { impact: 'lime' }, giantGathering: { impact: 'lime', windup: 'gather' },
    giantPitStomps: { impact: 'lime' }, giantReach: { impact: 'lime', windup: 'gather' } } },
  // Captain Brann (pass 231, PLAN S4b): Corvel's harbour while his bill is cold (the anchor and the keel throw the sea up
  // out of the stones, the hook reels you in on a rope), its fire once he torches the town.
  pillagerCaptain: { element: 'harbour', aura: 0xbfeaf4, trail: { edge: 0.35, life: 0.16, smear: 0.45 }, phases: { lit: 'fire' }, attacks: {
    captainOverhead: { impact: 'splash', windup: 'gather', trail: { edge: 0.12, life: 0.36, smear: 0.45 } }, captainBoard: { impact: 'splash' },
    captainHook: { rope: { color: 0xc8a870, time: 0.75 } }, captainThrust: { burst: 1.2 }, captainThrustPunish: { burst: 1.2 }, captainCombo: { burst: 0.9 },
    captainWheel: { burst: 1.5 }, captainHaftBack: { burst: 1.0 },
    captainKindling: { element: 'fire', impact: 'blaze', windup: 'gather' }, captainOverheadLit: { impact: 'blaze', windup: 'gather', trail: { edge: 0.12, life: 0.36, smear: 0.45 } },
    captainBoardLit: { impact: 'blaze' }, captainFirebrand: { element: 'fire' } } },
  bellWarden: { element: 'toll', aura: 0xb8d4f0, trail: { edge: 0.2, life: 0.18, smear: 0.3 }, attacks: { wardenBow: { impact: 'toll', windup: 'gather' }, wardenEcho: { impact: 'toll', windup: 'gather' },
    wardenAnswer: { impact: 'toll', windup: 'gather' }, wardenAnswerTwice: { impact: 'toll', windup: 'gather' }, wardenWaking: { impact: 'toll', windup: 'gather' },
    wardenFall: { impact: 'toll' }, wardenStrokes: { impact: 'toll' } } },
  varn: { element: 'steel', aura: 0xff8040, trail: { edge: 1, life: 0.16, smear: 0.45 }, phases: { throne: 'fire', knell: 'fire' }, attacks: {
    varnLeap: { impact: 'shatter' }, knellSweep: { element: 'fire' }, knellKey: { element: 'fire' }, knellLeap: { impact: 'blaze' },
    tollingChain: { element: 'toll' }, lastToll: { element: 'toll', impact: 'toll', windup: 'gather' },
    ashWave: { element: 'fire' }, burningAscent: { element: 'fire', impact: 'blaze', windup: 'gather' } } },
  // The Antlered Hunger (pass 257, Mosshorn): its claw-hooves tear up the moss where they rake, its antlers where they hook
  // and charge; its stamps and drops burst the floor into roots and spores. Its claws have no blade, so the swing's ribbon is
  // the thin edge alone (pass 135: the default band from the elbow drew a pale disc over its body).
  antlered: { element: 'moss', aura: 0xc8ff4a, trail: { edge: 0.22, life: 0.14 }, attacks: {
    rake: { burst: 0.9 }, rakeLearned: { burst: 0.9 }, hook: { burst: 1.1 }, hookLearned: { burst: 1.1 }, charge: { burst: 1.2 }, chargeLearned: { burst: 1.2 },
    slam: { impact: 'spores', windup: 'gather' }, slamLearned: { impact: 'spores' }, leap: { impact: 'spores' }, leapLearned: { impact: 'spores' },
    roar: { impact: 'roar' }, frenzy: { impact: 'spores' } } },
  // Old Ostrey (Level 7): iron on iron, and coals from his lantern; once he opens it (the second phase), fire. (pass 136) The
  // ribbon is a thin arc at the bar's far end: the default band washed his whole body orange through the Lantern Swing.
  ostrey: { element: 'steel', aura: 0xffb050, trail: { edge: 0.25, life: 0.16, smear: 0.35 }, phases: { kindled: 'fire' }, attacks: {
    gateDrop: { impact: 'shatter', windup: 'gather' }, slamRake: { impact: 'shatter' }, shoulderGate: { impact: 'shatter' },
    lanternCoals: { element: 'fire' }, lanternFlail: { element: 'fire' },
    lanternBursts: { element: 'fire', impact: 'blaze', windup: 'gather' }, lanternBreath: { element: 'fire', windup: 'gather' },
    burningDrop: { element: 'fire', impact: 'blaze' } } },
  // Hale and Harrow (Level 8): the sea wind round Hale's axe, iron and stone under Harrow's greaves; taking up her sister's
  // half is a grief, not a fire: storm for both once alone, and gold round the suit made whole.
  hale: { element: 'storm', aura: 0xc8d4dc, phases: { whole: 'storm' }, attacks: {
    crownCleave: { impact: 'shatter', windup: 'gather' }, beardsHook: { element: 'steel' }, helmsSalute: { element: 'steel' }, haftsHeel: { element: 'steel' },
    wallTurns: { impact: 'gale' }, offTheRampart: { impact: 'gale' },
    stampStones: { element: 'earth', impact: 'quake' }, fallingWeight: { element: 'earth', impact: 'quake' }, greaveSlide: { element: 'earth' }, backHeel: { element: 'earth' },
    sistersHalf: { impact: 'shatter', windup: 'gather' }, bothHalves: { impact: 'shatter', windup: 'gather' },
    hewing: { element: 'steel' }, elbowKnee: { element: 'earth' }, heavenHeel: { element: 'earth', impact: 'quake' }, vaultHaft: { impact: 'gale' }, gauntletHold: { element: 'steel' },
    stampStonesAlone: { element: 'earth', impact: 'quake' }, wallTurnsAlone: { impact: 'gale' } } },
  harrow: { element: 'earth', aura: 0xc8d4dc, phases: { whole: 'storm' }, attacks: {
    stampStones: { impact: 'quake' }, hammerOfHands: { impact: 'quake', windup: 'gather' }, fallingWeight: { impact: 'quake' }, knuckleHeel: { element: 'steel' },
    crownCleave: { element: 'storm', impact: 'shatter', windup: 'gather' }, wallTurns: { element: 'storm', impact: 'gale' }, offTheRampart: { element: 'storm', impact: 'gale' },
    saltWind: { element: 'storm' }, sistersHalf: { impact: 'shatter', windup: 'gather' }, bothHalves: { impact: 'shatter', windup: 'gather' },
    hewing: { element: 'storm' }, elbowKnee: { element: 'steel' }, heavenHeel: { impact: 'quake' }, vaultHaft: { element: 'storm', impact: 'gale' }, gauntletHold: { element: 'steel' },
    stampStonesAlone: { impact: 'quake' }, wallTurnsAlone: { element: 'storm', impact: 'gale' } } },
  // The Ringer of Thrale (Level 9): old iron while she is chained, her knells the pale toll of a bell; over the line,
  // all of it rings. (pass 142) The ribbon is a thin arc at the ball, and the ball's head smears on its last frames: the
  // default band from her wrists washed her body through Change Ringing.
  ringer: { element: 'steel', aura: 0xb8c8ff, trail: { edge: 0.25, life: 0.16, smear: 0.3 }, phases: { tolling: 'toll' }, attacks: {
    strikeHour: { impact: 'shatter', windup: 'gather' }, strikeHour2: { impact: 'toll', windup: 'gather' }, risingToll: { windup: 'gather' },
    fetterStamp: { element: 'earth', impact: 'quake' }, fetterStamp2: { element: 'earth', impact: 'quake' },
    callAcross: { element: 'toll', impact: 'toll', windup: 'gather' }, callPunish: { element: 'toll', impact: 'toll' },
    overTheLine: { element: 'toll', impact: 'toll', windup: 'gather' }, nineTailors: { element: 'toll', impact: 'toll' },
    peal: { impact: 'toll' }, outOfTheRing: { impact: 'shatter' } } },
  // The Regent Hollis (Level 10): gold leaf and the light off it; past the worst of his hurt the gilt cracks and the
  // hunger burns through it (his hanging cuts themselves are drawn by js/gilt-echo.js, on every preset).
  // (pass 143) the ribbon is a thin arc at the blade's edge, its head smeared on the last frames, not a band over his gilt.
  hollis: { element: 'holy', aura: 0xffc860, trail: { edge: 0.25, life: 0.16, smear: 0.3 }, phases: { hungry: 'fire' }, attacks: {
    salute: { element: 'steel' }, pavane: { element: 'steel' }, measure: { element: 'steel' }, turnCloak: { element: 'steel' }, judgement: { impact: 'pillar', windup: 'gather' },
    giltCracks: { element: 'fire', impact: 'blaze', aura: 0xff6a20, windup: 'gather' }, ravenous: { element: 'fire' },
    callHome: { element: 'fire' }, feast: { element: 'fire', impact: 'blaze', windup: 'gather' } } },
  // Oswin, the First Crown (Level 11): the ash king's stomps and axe crack the floor, and the cracks stay open (drawn by
  // js/ember-seams.js on every preset); from 40 % the axe is cast down and the Ember takes his hands.
  // (pass 145) the axe's ribbon a thin arc at its bit, its head smeared on the last frames; his new moves' fire. Bare-handed,
  // no gathering glow (it swells where the cast-off axe's bit would be, over his body): the halo grows on the fist instead.
  oswin: { element: 'earth', aura: 0xff4ab0, trail: { edge: 0.3, life: 0.16, smear: 0.3 }, phases: { uncrowned: 'fire' }, attacks: {
    tread: { impact: 'quake' }, royalProgress: { impact: 'quake' }, headsman: { impact: 'shatter', windup: 'gather' },
    emptyReign: { element: 'fire', windup: 'none' }, swornFist: { element: 'fire', impact: 'shatter', windup: 'none' }, encore: { element: 'fire', impact: 'blaze', windup: 'none' },
    openHand: { element: 'fire', impact: 'blaze', windup: 'none' }, kingsHold: { element: 'fire', windup: 'none' }, backhand: { element: 'fire', windup: 'none' },
    threefold: { impact: 'quake' }, kingsLeap: { impact: 'shatter' }, grandMarch: { impact: 'quake' }, sceptre: { element: 'steel' }, turn: { element: 'steel' },
    longLive: { element: 'fire', impact: 'blaze', windup: 'gather' }, crownCastDown: { element: 'fire', impact: 'roar', windup: 'gather' },
    emberFists: { element: 'fire', impact: 'quake', windup: 'none' }, groundBreaker: { element: 'fire', impact: 'quake', windup: 'none' },
    firstHunger: { element: 'fire', impact: 'blaze', windup: 'none' } } },
  // Mother Agathe, the Rending Hand (Level 12): the hook's steel, and the torn earth and stones, in the first half; then
  // the storm comes at her back: the hook seamed with lightning, and the storm falls where you stand
  // (js/data/bosses/agathe.js, loaded after this file; checked at validation).
  // (pass 148) the ribbon is a thin arc at the crescent, its head smeared on the last frames, not a band from her wrists.
  agathe: { element: 'steel', aura: 0xc8d4e8, trail: { edge: 0.25, life: 0.16, smear: 0.3 }, phases: { storm: 'storm' }, attacks: {
    hookHaul: { impact: 'shatter' }, rendEarth: { element: 'earth', impact: 'quake', windup: 'gather' }, tornStones: { element: 'earth' },
    cornerstone: { element: 'earth', impact: 'quake', windup: 'gather' },
    stormComes: { element: 'storm', impact: 'gale', windup: 'gather' }, stormKnows: { element: 'storm', impact: 'gale', windup: 'gather' },
    stormFurrow: { element: 'storm', impact: 'gale', windup: 'gather' }, stormLeap: { element: 'storm', impact: 'gale' } } },
  // The Rending Brothers (Level 12): the hooked knife, and the floor rent open.
  rendingBrother: { element: 'steel', aura: 0xb8c4d8, attacks: { brotherRend: { element: 'earth', impact: 'gale' } } },
  // The Kindling Tree (Level 13): its wood and its earth; its mark and its rising burst in the Ember's fire, and once it
  // catches (the second phase) everything burns (js/data/bosses/kindling-tree.js, loaded after this file).
  kindlingTree: { element: 'earth', aura: 0xff9a50, phases: { kindled: 'fire' }, attacks: {
    fallingBough: { impact: 'shatter' }, kindlingMark: { element: 'fire', impact: 'blaze' }, thornVolley: { element: 'fire' },
    rootsRise: { impact: 'quake', windup: 'gather' }, intoTheRoots: { impact: 'quake' }, risingPunish: { impact: 'quake' }, deepRoots: { impact: 'quake' },
    uprooted: { element: 'fire', impact: 'blaze', windup: 'gather' }, greatKindling: { element: 'fire', impact: 'blaze', windup: 'gather' },
    rootCharge: { impact: 'quake' }, wrack: { impact: 'shatter' }, brambleSweep: { impact: 'quake' }, reachingBough: { impact: 'shatter' },
    fallingTree: { element: 'fire', impact: 'blaze' } } },
  // The Rootbound (Level 13): wood, and the mark that burns.
  rootbound: { element: 'earth', aura: 0xff9a50, attacks: { rootMark: { element: 'fire', impact: 'blaze', windup: 'gather' }, rootThorn: { element: 'fire' } } },
  // The King's Blade (pass 269, Frostgate): the parade ground's ice breaks into rime under his heavy blows and his drill
  // cuts kick snow off it; past half, the frost that grows over his shield.
  kingsBlade: { element: 'parade', aura: 0xd8ecff, trail: { edge: 0.25, life: 0.16, smear: 0.2 }, phases: { emberWorn: 'frost' }, attacks: {
    keepingRiver: { burst: 0.6 }, shieldWall: { burst: 0.8 }, hungerCuts: { burst: 0.7 },
    // (pass 434) a third of the gather's light: the full light washed him white on the pale ice (the rime backlog)
    crownsWeight: { impact: 'rime', windup: 'gather', light: 0.35 }, torchTaken: { impact: 'rime', windup: 'gather', light: 0.35 },
    corvel: { impact: 'rime', windup: 'gather', light: 0.35 }, emberLeap: { impact: 'rime', windup: 'gather', light: 0.35 }, shieldBurns: { impact: 'rime' },
    skateCut: { burst: 0.5 },
    // (pass 442) the Long Lunge is no heavy (no gather, no crack at the blade): its held wind-up drew a white ball of the
    // parade's light over the blade drawn back across his chest and hid him whole at its parry moment; the blade's blue
    // edge is its tell
    kingsReach: { windup: 'none' } } },
  // Vesper, the Pale Meridian (Boss Rush / Practice): cold moonlight silver & ice-cyan glass prisms; past half her
  // strength the eclipse opens, her rings flare violet-silver and her blade trails dark astral mist. (pass 153) Her parried
  // heavies gather nothing: a cyan or violet glow over the crescent read as a roll against its red edge tell (bars-1).
  vesper: { element: 'lunar', aura: 0x98dcff, trail: { edge: 0.3, life: 0.16, smear: 0.35 }, phases: { eclipse: 'eclipse' }, attacks: {
    zenithFall: { impact: 'prism' }, prismSeed: { impact: 'prism' },
    starAlignment: { impact: 'prism', windup: 'gather' },
    eclipseOpen: { element: 'eclipse', impact: 'prism', aura: 0xb874ff, windup: 'gather' },
    mirrorStep: { element: 'eclipse', impact: 'gale' },
    eclipseCross: { element: 'eclipse', impact: 'prism', windup: 'gather' },
    // (pass 356) the string held its violet light on her through four blows and washed her out: a third of it
    lunarTempest: { element: 'eclipse', impact: 'prism', light: 0.3 } } },
};

late.register({ get BOSS_FX_IMPACTS() { return BOSS_FX_IMPACTS; }, get FX_ELEMENTS() { return FX_ELEMENTS; }, get BOSS_FX() { return BOSS_FX; } });
export { BOSS_FX_IMPACTS, FX_ELEMENTS, BOSS_FX };
