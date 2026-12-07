// The simulation's TypeScript half: game rules shared by the page, the Boss Rush-alone frame and the server's shared
// simulation (and, later, a Worker). Pure: no DOM, no Three, no module-level state (every simulation builds its own
// objects from these), so one copy of this module can serve any number of simulations.
//
// Reaching the legacy simulation (js/, quarantined): it reads `ArenaSim` as a global. The page sets it in src/main.ts,
// the Boss Rush frame gets the page's (js/alone.js), the server passes it into each engine copy (server/engine.mjs),
// and the old VM tests put it in their context (server/headless.cjs).
export { MightMeter, type MightTuning, type MightGain } from './combat/might.ts';
