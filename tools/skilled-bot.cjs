'use strict';
// The skilled player the balance tools stand in (SKILLED=1 in tools/rush-curve.cjs and tools/story-curve.cjs), fitted to
// Aleix's recorded solo Boss Rush run on v7.225.0 (pass 189, PLAN Now 6): replayed fight by fight as he fought it
// (`node tools/rush-curve.cjs replay <run.ndjson> 2`), the fitted bot deflects 6.6 a minute (him 6.9), lands 8.6 counters
// (8.3) and 2.4 Finishing Blows (2.1), and its win times run 1.05x his (median over 22 fights; 12 of 16 bosses within 20%).
// Before the fit (pass 174's skilled bot): 2.0 deflects, 4.8 counters, 1.2 Finishing Blows a minute, 1.62x his times.
// What made the difference: deflecting every blow it can (parry 1), staying in close between strings, chaining its
// lights, and cutting its own swing's recovery short to deflect (CONFIG.bot.cancelDeflect).
// `global(name)` returns one of the simulation's globals.
const FIT = {
  slip: 0.25,   // a quarter of the slips its moods say
  profile: { parry: 1, aggression: 1, greed: 1, patience: 0.3 },   // every BOT_PROFILES entry
  mood: { gap: 0.5, spacing: [0.2, 0.4], goIn: [0.03, 0.08], reset: 0.5 },   // every BOT_MOODS entry
  bot: { parryChanceScale: 1, cancelDeflect: true, spacing: 1.0 },   // CONFIG.bot
  tempo: { comboBase: 0.6, comboAggression: 0.6 },   // CONFIG.bot.tempo
};
function skilled(global) {
  for (const m of Object.values(global('BOT_MOODS'))) { Object.assign(m, FIT.mood); m.slip *= FIT.slip; }
  for (const p of global('BOT_PROFILES')) Object.assign(p, FIT.profile);
  const B = global('CONFIG').bot;
  Object.assign(B, FIT.bot); B.tempo = { ...B.tempo, ...FIT.tempo };
}
module.exports = { skilled, FIT };
