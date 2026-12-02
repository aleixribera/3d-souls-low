# Predictions

Open predictions, one line each: `date | pass | the call | what it should move, and by how much | how to check it`.
The director grades and deletes them at each review.

- 2026-11-21 | 149 | Kindling Tree reworked: parries on its boughs, roll-only cut from 5/8 and 8/11 to 2/11 and 3/12 | weekly replays: its roll-only moves' share of player downs at the tree falls below half | `node tools/replays.cjs` attack tally for kindlingTree
- 2026-11-21 | 152 | King's Blade restyled: Ember-Worn's unparried attacks from 4/10 to 2/10, parries on the Leap, Shield Burns and Wall | weekly replays: its Ember-Worn roll-only moves' share of player downs falls below a third | `node tools/replays.cjs` attack tally for kingsBlade
- 2026-12-02 | review | Phone first (Now 4), one slice a pass | slices a-d done in 8 passes or fewer, the touch HUD passing the design-audit rule book at phone landscape | `STATE.md`; pass numbers in the log
- 2026-12-02 | review | Anime stance and strike poses for the player (Now 5) | the 2026-12-02 panel lineup's Feel median from 2 to 3+, Boss stays 2+ | `.scratch/panel-2026-12-02` lineup, next review
- 2026-12-02 | review | Fit the skilled bot to Aleix's replays before tuning (Now 6) | fitted bot within 20% of his per-boss fight times, and his next Rush run's median fight 45 s+ | `tools/rush-curve.cjs`; `node tools/replays.cjs`
