// Moved from js/data/bots.js by tools/migrate/to-modules.mjs.
import { late } from '../late.js';
// Persistent movement patterns, mixed differently by each companion.
// gap is the wanted body-edge distance; circle is the share of CONFIG.bot.strafe.
// commitAt is the fraction of this plan spent positioning before closing to attack (1 waits for the next plan).
const BOT_TACTICS = {
  pressure: { gap: 0.7, circle: 0.2, commitAt: 0 },
  flank: { gap: 1.9, circle: 1, commitAt: 0.45 },
  bait: { gap: 3.4, circle: 0.55, commitAt: 0.6 },
  reset: { gap: 3.8, circle: 0.35, commitAt: 1 },
};
// Dodge directions are relative to the foe and mirrored by the bot's current preferred side.
// The geometric escape is always available when a shaped attack needs it.
const BOT_DODGES = {
  escape: { basis: 'escape', angle: 0 },
  forward: { basis: 'target', angle: 0 },
  inward: { basis: 'target', angle: Math.PI / 4 },
  outward: { basis: 'target', angle: Math.PI * 3 / 4 },
  across: { basis: 'target', angle: Math.PI / 2 },
  reverse: { basis: 'target', angle: -Math.PI / 2 },
  retreat: { basis: 'target', angle: Math.PI },
};
// Temperaments (v7.52.0): each fight (each new opponent) a companion draws one from its profile's `moods` weights,
// and jitters its pattern weights by CONFIG.bot.moodJitter, so neither two bots nor two fights play the same way.
// gap: the shortest pause inside an enemy's string it swings into (s; null waits out every string);
// spacing: m it keeps beyond the reach of a string still coming (rolled once a fight); goIn: s it takes to go in once
// the string is over; patience, greed and reset scale the profile's; heal adds to CONFIG.bot.healBelow;
// slip is the chance a roll is mistimed (CONFIG.bot.slip): bots are human, not perfect (doubled in v7.65.0: a decent
// friend, not a machine).
const BOT_MOODS = {
  patient: { gap: null, spacing: [0.8, 1.3], goIn: [0.15, 0.32], patience: 1.3, greed: 0.4, reset: 1.2, heal: 0.05, slip: 0.3 },
  measured: { gap: 1.1, spacing: [0.5, 0.9], goIn: [0.09, 0.22], patience: 1, greed: 0.65, reset: 1, heal: 0, slip: 0.4 },
  bold: { gap: 0.8, spacing: [0.25, 0.6], goIn: [0.05, 0.15], patience: 0.7, greed: 0.95, reset: 0.8, heal: -0.05, slip: 0.5 },
  wary: { gap: null, spacing: [1.1, 1.7], goIn: [0.17, 0.36], patience: 1.15, greed: 0.5, reset: 1.6, heal: 0.1, slip: 0.34 },
};
// Traits are 0..1 leanings. Patience is seconds without an exchange before taking the initiative.
// Pattern weights choose a plan every CONFIG.bot.tacticTime seconds, rather than reconsidering each frame.
// burst counts ordinary swings before a short reset; think paces decisions, evade favours walking clear,
// and jumpDodge is the chance of a defensive jump after geometry, timing and other threats allow one.
// greed starts brief, punishable attack commitments; forward favours an inward roll without a guaranteed escape.
// moods weigh the BOT_MOODS it draws from, once a fight.
const BOT_PROFILES = [
  { id: 'quill', name: 'Ser Quill', aggression: 0.7, parry: 0.55, heavy: 0.4, jump: 0.3, side: 1,
    patience: 3, burst: [1, 3], reset: [0.7, 1.2], think: [0.18, 0.34], evade: 0.5, jumpDodge: 0.22, greed: 0.5, forward: 0.4, patterns: { pressure: 0.35, flank: 0.45, bait: 0.2 },
    moods: { measured: 0.45, patient: 0.3, bold: 0.25 },
    dodges: { escape: 0.4, across: 0.2, reverse: 0.1, forward: 0.08, inward: 0.15, outward: 0.1, retreat: 0.05 } },
  { id: 'maren', name: 'Maren the Bold', aggression: 0.9, parry: 0.3, heavy: 0.6, jump: 0.5, side: -1,
    patience: 2, burst: [2, 4], reset: [0.5, 0.95], think: [0.12, 0.27], evade: 0.35, jumpDodge: 0.32, greed: 0.7, forward: 0.6, patterns: { pressure: 0.7, flank: 0.2, bait: 0.1 },
    moods: { bold: 0.55, measured: 0.35, wary: 0.1 },
    dodges: { escape: 0.25, across: 0.15, reverse: 0.1, forward: 0.15, inward: 0.35, outward: 0.1, retreat: 0.05 } },
  { id: 'tobin', name: 'Old Tobin', aggression: 0.55, parry: 0.8, heavy: 0.3, jump: 0.15, side: 1,
    patience: 4, burst: [1, 2], reset: [0.8, 1.4], think: [0.23, 0.42], evade: 0.65, jumpDodge: 0.18, greed: 0.35, forward: 0.3, patterns: { pressure: 0.15, flank: 0.25, bait: 0.6 },
    moods: { patient: 0.45, wary: 0.35, measured: 0.2 },
    dodges: { escape: 0.35, across: 0.15, reverse: 0.1, forward: 0.05, inward: 0.1, outward: 0.15, retreat: 0.15 } },
];
{
  for (const [id, t] of Object.entries(BOT_TACTICS)) {
    if (!Number.isFinite(t.gap) || t.gap < 0 || !Number.isFinite(t.circle) || t.circle < 0 || t.circle > 1 || !Number.isFinite(t.commitAt) || t.commitAt < 0 || t.commitAt > 1)
      throw new Error(`Bot tactic "${id}": needs a non-negative gap, circle 0..1 and commitAt 0..1.`);
  }
  for (const [id, d] of Object.entries(BOT_DODGES)) {
    if (!['escape', 'target'].includes(d.basis) || !Number.isFinite(d.angle))
      throw new Error(`Bot dodge "${id}": needs an escape/target basis and a finite angle.`);
  }
  const pair = r => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite) && r[0] >= 0 && r[1] >= r[0];
  for (const [id, m] of Object.entries(BOT_MOODS)) {
    if (!(m.gap === null || Number.isFinite(m.gap) && m.gap > 0) || !pair(m.spacing) || !pair(m.goIn) ||
        !['patience', 'greed', 'reset'].every(k => Number.isFinite(m[k]) && m[k] > 0) || !Number.isFinite(m.heal) || Math.abs(m.heal) > 0.3 || !(m.slip >= 0 && m.slip <= 0.5))
      throw new Error(`Bot mood "${id}": needs gap (null or s > 0), spacing and goIn ranges, positive patience/greed/reset, a small heal and slip 0..0.5.`);
  }
  const ids = new Set();
  for (const b of BOT_PROFILES) {
    if (!b.id || ids.has(b.id) || !b.name) throw new Error(`Bot profile "${b.id}": needs a unique id and a name.`);
    ids.add(b.id);
    for (const k of ['aggression', 'parry', 'heavy', 'jump', 'evade', 'jumpDodge', 'greed', 'forward']) if (!Number.isFinite(b[k]) || b[k] < 0 || b[k] > 1) throw new Error(`Bot profile "${b.id}": ${k} must be 0..1.`);
    if (b.side !== 1 && b.side !== -1) throw new Error(`Bot profile "${b.id}": side must be 1 or -1.`);
    if (!Number.isFinite(b.patience) || b.patience <= 0) throw new Error(`Bot profile "${b.id}": patience must be positive.`);
    for (const k of ['burst', 'reset', 'think']) {
      const range = b[k];
      if (!Array.isArray(range) || range.length !== 2 || !range.every(Number.isFinite) || range[0] <= 0 || range[1] < range[0] || k === 'burst' && !range.every(Number.isInteger))
        throw new Error(`Bot profile "${b.id}": ${k} needs an ordered positive range (whole attacks for burst).`);
    }
    const dodges = Object.entries(b.dodges || {});
    if (!dodges.length || dodges.some(([id, weight]) => !Object.hasOwn(BOT_DODGES, id) || !Number.isFinite(weight) || weight < 0) || !dodges.some(([, weight]) => weight > 0))
      throw new Error(`Bot profile "${b.id}": dodges need known direction ids and non-negative weights with a positive total.`);
    const moods = Object.entries(b.moods || {});
    if (!moods.length || moods.some(([id, weight]) => !Object.hasOwn(BOT_MOODS, id) || !Number.isFinite(weight) || weight < 0) || !moods.some(([, weight]) => weight > 0))
      throw new Error(`Bot profile "${b.id}": moods need known mood ids and non-negative weights with a positive total.`);
    const patterns = Object.entries(b.patterns || {});
    if (!patterns.length || patterns.some(([id, weight]) => !Object.hasOwn(BOT_TACTICS, id) || !Number.isFinite(weight) || weight < 0) || !patterns.some(([, weight]) => weight > 0))
      throw new Error(`Bot profile "${b.id}": patterns need known tactic ids and non-negative weights with a positive total.`);
  }
}

late.register({ get BOT_TACTICS() { return BOT_TACTICS; }, get BOT_DODGES() { return BOT_DODGES; }, get BOT_MOODS() { return BOT_MOODS; }, get BOT_PROFILES() { return BOT_PROFILES; } });
export { BOT_TACTICS, BOT_DODGES, BOT_MOODS, BOT_PROFILES };
