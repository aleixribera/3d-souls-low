// Moved from js/data/music.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// ============================================================================
// 2i. Music data
// ============================================================================
// The game's music: looping tracks in assets/music/, made with ACE-Step 1.5 (a local music model) by
// tools/music/make-music.py, which keeps every track's prompt, seed and loop cut, so any track can be made again or
// redone. The player (js/music.js) picks one cue at a time and crossfades between them; nothing here is game state.
//
// A track: { file (under assets/music/), gain (0..1, its level against the others), title (what it is, for the tools) }.
// Which track plays:
//   menus, title, lobby                      -> cues.title
//   a level                                  -> level.music, else levels[level.id], else cues.level
//   a boss (or the level's story.boss) awake within bossRange -> level.bossMusic, else bossLevels[level.id], else cues.boss
// One song per level (pass 483): a miniboss never changes the track. While one fights you within bossRange, the level's
// song is lifted a little (minibossLift, eased in and out); nothing else changes mid-level.
//   Boss Rush's arena, between fights        -> cues.arena
const MUSIC = {
  volume: 0.55,          // the music bus against the sound effects, before the Music setting
  fade: 2.4,             // seconds a crossfade takes
  bossFadeIn: 2.0,       // a boss's track and a miniboss's lift ease in over this long (pass 484: smooth, not a cut)
  bossRange: 34,         // m: a boss awake this close starts its track
  bossHold: 6,           // s the boss track stays after the boss is out of range (no flapping at the edge)
  moods: { pause: 0.45, death: 0.3 },   // the music's level while paused or dead (the mix is muffled too)
  tracks: {
    title:   { file: 'title-shanty.mp3', gain: 0.9, title: 'Title: a sea shanty adventure theme' },
    island:  { file: 'island-gull-rock.mp3', gain: 0.8, bpm: 96, title: 'A quiet island: Gull Rock' },
    raid:    { file: 'raid-corvel.mp3', gain: 0.85, bpm: 128, title: 'A town under raid: Corvel burning' },
    boss:    { file: 'boss-pirate-battle.mp3', gain: 1, title: 'A boss fight: brass, drums and strings' },
    // the S5 islands (pass 399; captions from docs/islands/<island>/sheet.md "Look and music")
    mosshorn: { file: 'island-mosshorn.mp3', gain: 0.85, bpm: 76, title: 'Mosshorn: hand drums, wooden knocks, a breathing drone, kalimba' },
    'boss-hunger': { file: 'boss-antlered-hunger.mp3', gain: 1, title: 'The Antlered Hunger: drums twice as fast, groaning bowed bass' },
    hookrock: { file: 'island-hook-rock.mp3', gain: 0.85, bpm: 70, title: 'Hook Rock: a hummed work song in the rain, chains and tin cups' },
    'boss-bertil': { file: 'boss-big-bertil.mp3', gain: 1, title: 'Big Bertil: a wrong lullaby under low brass and war drums' },
    hushfall: { file: 'island-hushfall.mp3', gain: 0.7, bpm: 60, title: 'Hushfall: near silence, a singing bowl, wooden fish, flute, a bell' },
    'boss-warden': { file: 'boss-bell-warden.mp3', gain: 1, title: 'The Bell Warden: a great bell every bar, war drums, chanting' },
    // pass 443: the Wreck Throne; captions from docs/story/<island>-progress.md, STORY.md and the sheets
    wreckthrone: { file: 'island-wreck-throne.mp3', gain: 0.85, bpm: 84, title: "The Wreck Throne: a ghostly ship band's slow waltz, concertina, a ticking clock" },
    stormhold: { file: 'island-stormhold.mp3', gain: 0.85, bpm: 92, title: 'Stormhold: brooding nordic folk in a storm, hardanger fiddle, bodhran, thunder' },
    'boss-agathe': { file: 'boss-mother-agathe.mp3', gain: 1, title: 'Mother Agathe: a storm fight, driving drums, furious fiddle, lightning' },
    emberisle: { file: 'island-ember-isle.mp3', gain: 0.85, bpm: 108, title: 'Ember Isle: log drums, didgeridoo, marimba, a volcano breathing' },
    'boss-aldric': { file: 'boss-aldric.mp3', gain: 1, title: "Aldric: a dying king's anthem, pipe organ, timpani, a racing clock" },
    'boss-kindling': { file: 'boss-kindling-tree.mp3', gain: 1, title: 'The Kindling Tree: a colossal burning-tree fight, log drums, timpani, roaring brass' },
    frostgate: { file: 'island-frostgate.mp3', gain: 0.85, bpm: 116, title: 'Frostgate: a crisp frozen military march, snare, fife, sleigh bells' },
    'boss-kingsblade': { file: 'boss-kingsblade.mp3', gain: 1, title: "The King's Blade: a tense baroque sword duel, staccato strings, harpsichord, snare rolls, a trumpet challenge" },
    // pass 443 batch 2: Confetti Key's parade; caption from tools/music/tracks.json
    confettikey: { file: 'island-confetti-key.mp3', gain: 0.85, bpm: 124, title: 'Confetti Key: a festive carnival street parade, brass band, samba drums, calliope, whistles' },
    // pass 443 batch 3: Oswin's boss fight and Aurel's golden port; captions from tools/music/tracks.json
    'boss-oswin': { file: 'boss-oswin.mp3', gain: 1, title: 'Oswin, the self-crowned carnival king: a pompous coronation march turned frantic, trumpet fanfare, calliope, fireworks' },
    aurel: { file: 'island-aurel.mp3', gain: 0.85, bpm: 104, title: 'Aurel: a shimmering golden desert port at noon, oud melody, santur, darbuka, chimes, fountains' },
    // pass 443 batch 4: Hollis's gilded boss fight and Gust Strait's windmill town; captions from tools/music/tracks.json
    'boss-hollis': { file: 'boss-hollis.mp3', gain: 1, title: 'Hollis, the vain gilded pirate lord: fast oud and qanun runs, pounding darbuka and davul, shimmering chimes' },
    guststrait: { file: 'island-gust-strait.mp3', gain: 0.85, bpm: 112, title: 'Gust Strait: a breezy windmill town, playful clarinet and bassoon, barrel organ, pizzicato, whistling gusts' },
    // pass 443 batch 5: Ostrey's lock-gate boss fight and Bellbrawl's fight night; captions from tools/music/tracks.json
    'boss-ostrey': { file: 'boss-ostrey.mp3', gain: 1, title: 'Ostrey, the stubborn toll keeper: stomping tuba and bassoon, low brass, lock gate clanks, a lantern flaring into fire' },
    bellbrawl: { file: 'island-bellbrawl.mp3', gain: 0.85, bpm: 126, title: 'Bellbrawl: a rowdy tournament fight night, punchy erhu, lion dance drums, ring bell dings, a crowd clapping in time' },
    // pass 443 batch 6: Bellbrawl's champion fight and Brassdeep's drowned salvage town; captions from tools/music/tracks.json
    'boss-ringer': { file: 'boss-ringer.mp3', gain: 1, title: 'Ringer, the chained ring champion: a boxing bell struck again and again, lion dance drums, crashing cymbals, screaming suona, fast erhu' },
    brassdeep: { file: 'island-brassdeep.mp3', gain: 0.85, bpm: 88, title: 'Brassdeep: a murky salvage town on rafts over a drowned city, a hand-cranked air pump wheezing, tuba and bass clarinet, a muffled bell from below' },
    // pass 443 batch 7: Hale & Harrow's diving-bell fight and Starspire's lamp-lit climb; captions from tools/music/tracks.json
    'boss-hale': { file: 'boss-hale-harrow.mp3', gain: 1, title: 'Hale and Harrow, the twin diving-bell sisters: growling trombones and a frantic fiddle bicker in call and response, anvil and kettle drums, a great bell tolling' },
    starspire: { file: 'island-starspire.mp3', gain: 0.85, bpm: 84, title: 'Starspire: a night climb above the clouds toward a lighthouse, glass harmonica and celesta, a pulsing lamp-sweep rhythm, a distant choir hum' },
    // pass 443 batch 8 (final): Gemini's lamp-room fight and Corvel's Captain Brann; captions from tools/music/tracks.json
    'boss-gemini': { file: 'boss-gemini.mp3', gain: 1, title: 'Gemini, the Lightkeeper: an epic lighthouse-lamp boss fight, rapid taiko and tubular bells, glass harmonica runs, lens-beam brass hits, an eclipse hush and a wild crescendo' },
    'boss-brann': { file: 'boss-brann.mp3', gain: 1, title: 'Captain Brann, the Pillager: a loud burning-harbour boss fight, snare rolls, stomping taiko, a hook clanking on stone, mocking brass, a swinging bell' },
  },
  cues: { title: 'title', level: 'island', boss: 'boss', arena: 'boss' },
  levels: { 'gull-rock': 'island', corvel: 'raid', mosshorn: 'mosshorn', hookrock: 'hookrock', hushfall: 'hushfall',
    wreckthrone: 'wreckthrone', stormhold: 'stormhold', emberisle: 'emberisle', frostgate: 'frostgate', confettikey: 'confettikey', aurel: 'aurel', guststrait: 'guststrait', bellbrawl: 'bellbrawl', brassdeep: 'brassdeep', starspire: 'starspire' },
  bossLevels: { mosshorn: 'boss-hunger', hookrock: 'boss-bertil', hushfall: 'boss-warden',
    wreckthrone: 'boss-aldric', stormhold: 'boss-agathe', emberisle: 'boss-kindling', frostgate: 'boss-kingsblade', confettikey: 'boss-oswin',
    aurel: 'boss-hollis', guststrait: 'boss-ostrey', bellbrawl: 'boss-ringer', brassdeep: 'boss-hale',
    starspire: 'boss-gemini', corvel: 'boss-brann' },
  // Minibosses, by their foe's id: they keep the level's song (pass 483), lifted by minibossLift while they fight you.
  minibosses: ['hrChainGang', 'hrTrusty', 'ckGiant', 'ssLamplighter', 'fgDrumMajor', 'bdIronlung', 'bbCannonball',
    'shBrother', 'hfCarillon', 'mhYearling', 'wtSurgeon', 'eiKeeper', 'gsVane', 'auMintMaster'],
  minibossLift: 1.25,    // the level song's level while a miniboss fights you (1 = no lift)
  minibossTempo: 1.1,    // the level song's speed while a miniboss fights you (pitch kept; eased like the lift)
  minibossDrums: 0.5,    // the rhythm layer's level (Web Audio, on the music bus) while a miniboss fights you
};

late.register({ get MUSIC() { return MUSIC; } });
export { MUSIC };
