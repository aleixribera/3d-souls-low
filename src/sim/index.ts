// The simulation's TypeScript half: game rules shared by the page, the Boss Rush-alone frame and the server's shared
// simulation (and, later, a Worker). Pure: no DOM, no Three, no module-level state (every simulation builds its own
// objects from these), so one copy of this module can serve any number of simulations.
//
// Reaching the legacy simulation (js/, quarantined): it reads `ArenaSim` as a global. The page sets it in src/main.ts,
// the Boss Rush frame gets the page's (js/alone.js), the server passes it into each engine copy (server/engine.mjs),
// and the old VM tests put it in their context (server/headless.cjs).
export { MightMeter, type MightTuning, type MightGain } from './combat/might.ts';
export { Hitbox, type Frame, type HitOwner, type HitBody, type BlowBox, type Anchor, type Seam, type SeamSpec } from './combat/hitbox.ts';
export { makeStrike, type Strike, type StrikeAttack, type StrikeTuning } from './combat/strike.ts';
export { counterOpen, bossCounterIn, strikeIn, counterIn, earliest, canDeflect, dashOutlasts, type Blow, type CounterTuning, type Deflecting } from './combat/counter.ts';
export { resolveCombat, hitPause, localPause, type ResolveStanding, type ResolveHitbox, type ResolvePlayer, type ResolveFoe, type ResolveStrike, type ResolveOrder } from './combat/resolve.ts';
export { flowPick, flowStarted, type ComboMove, type FlowState, type FlowTuning } from './combat/freeflow.ts';
export { findFoes, zipTarget, autoAim, angDiff, takeable, withinReach, type Takeable, type Foe, type Seeker, type Candidate, type Reach, type Push, type ZipTuning, type AimTuning } from './combat/targets.ts';
export { rallyStep, rallyLanded, regenStep, isDown, blowDown, type Healthy, type Rallying, type RallyTuning, type Landed, type Regenerating, type RegenTuning, type Downed } from './combat/health.ts';
export { aheadInto, blowLean, separatePair, separateBodies, type Body, type BodyTuning } from './combat/bodies.ts';
export { PHASE, POISE, attackTimeline, tickPoise, applyPoise, type Phase, type PoiseResult, type TimedAttack, type TimedHit, type Moment, type Poised } from './combat/timeline.ts';
export { braceStep, stunBraced, stunOnlyChecks, stunLanded, stunReel, burstCatches, type StunTuning, type StunDef, type Stunnable, type StunOutcome, type BurstFoe } from './combat/stun.ts';
export { guardCut, floorBlow, flinchSize, blowLook, knockBlow, staggerBlow, reelCut, type GuardTuning, type WornPerks, type PerkCuts, type Taken, type LastChanceTuning, type Floored, type LookTuning, type Look, type Knock, type StaggerTuning, type StaggerCut, type Reel } from './combat/defence.ts';
export { runSpeed, runStep, pivotStep, stepOffPush, type RunTuning, type PivotTuning, type Runner } from './player/move.ts';
export { approachVel, clampToWorld, edgeStop, collideSolids, pushOutOfBox, integrateBody, type PhysBody, type PhysTuning, type PhysWorld, type PhysOb, type PhysSolid, type PhysGate, type PhysAlcove, type PhysScratch } from './player/physics.ts';
export { PS, PLAYER_GROUP_MEMBERS, type PlayerState, type PlayerGroup } from './player/states.ts';
export { COUNTER_FROM_STATES, bufferStep, type BufferTuning, type BufferContext, type BufferOwner, type BufferedPress } from './player/buffer.ts';
export { dashSpeed, blowClock, whiffs, strikeOpens, blowSpeed, drinkHeal, type LungeTuning, type Draught } from './player/actions.ts';
export { crackable, counterCrack, deflectShare, finisherDamage, blowDuration, stepPoints, finisherCut, sequenceTiming, flashStepAt, flashStepEase, cutsOpen, type FinisherTuning, type FinisherTiming, type Guarded } from './combat/finisher.ts';
export { canParryAttack, canParryHit, signOf, type SignAttack, type Signer } from './combat/signs.ts';
export { Crowd, type CrowdFoe, type CrowdHost, type CrowdTuning, type TurnRules, type Facing } from './crowd.ts';
