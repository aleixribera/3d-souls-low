'use strict';
// The skilled player the balance tools stand in (SKILLED=1 in tools/rush-curve.cjs and tools/story-curve.cjs).
//
// Pass 189 fitted this to Aleix's recorded solo run on v7.225.0 (`node tools/rush-curve.cjs replay <run.ndjson> 2`): the
// fitted bot deflected, countered and Finishing-Blowed at his rates, and its win times ran 1.05x his. That fit made it
// close to infallible: it deflected every blow it could (parry 1), read every wind-up at the bot's quickest notice, never
// mistimed a roll, and cut its own recovery short on every deflect. Pass 518 (docs/balance/r6-playtest.md) measured the
// result: 20 of 20 skilled runs hit the 41-fight cap, and no skilled boss fight fell in 400+ fights.
//
// Pass 525 recalibrates it toward a strong human player, with each constant a human-scale quantity rather than a
// per-boss hack. Every value below is applied to the simulation's own knobs (CONFIG.bot, BOT_MOODS, BOT_PROFILES):
//   reaction    CONFIG.bot.notice: seconds a person takes to see a new wind-up. The bot's default is 0.10-0.26 s; a
//               practised human sees a wind-up in about 0.2-0.35 s, and is never exact to the frame.
//   parry       BOT_PROFILES[].parry: the chance a parry is tried when one is open. A strong player still misses about a
//               third of the parry windows it sees (the default bot takes them at 0.3-0.55 depending on the profile).
//   parryLead   CONFIG.bot.parryLead: spread of the parry press before the strike opens. Human timing spreads more
//               than the bot's.
//   rollLead    CONFIG.bot.rollLead: same for dodge rolls.
//   slip        BOT_MOODS[].slip, scaled: how often a roll is mistimed (too early or too late) on purpose or by error.
//               The 0.25 scale of pass 189 made the bot almost never slip; a person slips a meaningful share of the time.
//   cancelDeflect  kept on: a practised player does cut a swing's recovery short to deflect. Left as the fit had it.
//   aggression / greed  BOT_PROFILES: a human does not press every opening it could take. Eased from 1.
// `global(name)` returns one of the simulation's globals.
const FIT = {
  reaction: [0.2, 0.34],        // CONFIG.bot.notice: s to see a new wind-up (default 0.10-0.26)
  parryLead: [0.03, 0.1],       // CONFIG.bot.parryLead: s before the strike opens that a parry is pressed (default 0.02-0.07)
  rollLead: [0.07, 0.16],       // CONFIG.bot.rollLead: s before the strike opens that a roll starts (default 0.05-0.12)
  slip: 0.6,                    // BOT_MOODS[].slip is scaled by this (pass 189: 0.25)
  profile: { parry: 0.5, aggression: 0.85, greed: 0.85, patience: 0.3 },   // every BOT_PROFILES entry (pass 189: parry 1, aggression 1, greed 1)
  mood: { gap: 0.5, spacing: [0.2, 0.4], goIn: [0.03, 0.08], reset: 0.5 },   // every BOT_MOODS entry
  bot: { parryChanceScale: 1, cancelDeflect: true, spacing: 1.0 },   // CONFIG.bot
  tempo: { comboBase: 0.6, comboAggression: 0.6 },   // CONFIG.bot.tempo
};
function skilled(global) {
  for (const m of Object.values(global('BOT_MOODS'))) { Object.assign(m, FIT.mood); m.slip *= FIT.slip; }
  for (const p of global('BOT_PROFILES')) Object.assign(p, FIT.profile);
  const B = global('CONFIG').bot;
  Object.assign(B, FIT.bot, { notice: [...FIT.reaction], parryLead: [...FIT.parryLead], rollLead: [...FIT.rollLead] });
  B.tempo = { ...B.tempo, ...FIT.tempo };
}
module.exports = { skilled, FIT };
