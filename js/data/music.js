'use strict';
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
//   Boss Rush's arena, between fights        -> cues.arena
const MUSIC = {
  volume: 0.55,          // the music bus against the sound effects, before the Music setting
  fade: 2.4,             // seconds a crossfade takes
  bossFadeIn: 0.9,       // a boss's track comes in faster: the fight starts now
  bossRange: 34,         // m: a boss awake this close starts its track
  bossHold: 6,           // s the boss track stays after the boss is out of range (no flapping at the edge)
  moods: { pause: 0.45, death: 0.3 },   // the music's level while paused or dead (the mix is muffled too)
  tracks: {
    title:   { file: 'title-shanty.mp3', gain: 0.9, title: 'Title: a sea shanty adventure theme' },
    island:  { file: 'island-gull-rock.mp3', gain: 0.8, title: 'A quiet island: Gull Rock' },
    raid:    { file: 'raid-corvel.mp3', gain: 0.85, title: 'A town under raid: Corvel burning' },
    boss:    { file: 'boss-pirate-battle.mp3', gain: 1, title: 'A boss fight: brass, drums and strings' },
  },
  cues: { title: 'title', level: 'island', boss: 'boss', arena: 'boss' },
  levels: { 'gull-rock': 'island', corvel: 'raid', 'corvel-isle': 'raid' },
  bossLevels: {},
};
