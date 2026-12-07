// Moved from js/events.js by tools/migrate/to-modules.mjs.
import { late } from './late.js';
// ============================================================================
// 3b. Events
// ============================================================================
// "Something happened" channel. Combat, items, bonfires and menus emit; effects and the
// lesson cards listen (see registerListeners in the bootstrap). Events:
//   strike {strike, attacker, target, at, blocked}  parry {target, player}
//   guardCrack {enemy, cracks, by}  finisherStart {player, enemy}  finisherStep  finisher {player, enemy, damage}  finisherEnd (js/finisher.js)
//   enemyDeath {enemy}  playerDeath {player}  rest {bonfire}  gateOpened {gate}  levelComplete
//   impact {x, y, z, fx, enemy} (an attack with `impact` hits the ground)  shot {enemy, bolt}  boltStopped {bolt}  shotDeflected {player, enemy, x, y, z, flight} (Mirror Shard turned a bolt)  (strike carries projectile: true when a bolt hits)
//   gateOpened {gate, shortcut} (shortcut: a gate opened from its far side)
//   dodge {attacker, strike, projectile, player} (a live hitbox or a bolt met the player during the roll's invulnerability; once each)
//   trapWarning {trap} (the player set a trap off)  trapSprung {trap} (its floor gave way)
//   itemUsed {item}  land {x, y, z, fx}  fell {body} (into a pit)  fallDamage {body, height, damage}  alert {enemy, by}  attackStart {enemy, attack} (an enemy starts an attack)  attackPhase {actor, attack, phase, hitIndex} (a strike changes phase)  attackMarker {actor, attack, marker}  perilous {enemy, attack} (a roll-only wind-up starts)  enemyLearned {enemy, attack} (one of its `learns` attacks ended without landing a blow, js/enemy.js learn)  lock (a boss taken into the camera's frame)  zip {player, enemy, dist} (a ground blow carries the body to a foe, pass 408)
//   pause  resume  device {device}  lessonLearned {lesson} (a lesson card was completed, js/lessons.js)
//   menuMove  menuConfirm  menuBack  menuAdjust {dir}  (menus; the audio engine plays their sounds)
const events = {
  handlers: {}, anyHandlers: [],
  on(type, fn) { (this.handlers[type] || (this.handlers[type] = [])).push(fn); },
  onAny(fn) { this.anyHandlers.push(fn); },
  emit(type, data = {}) {
    for (const fn of this.handlers[type] || []) fn(data);
    for (const fn of this.anyHandlers) fn(type, data);
  },
};

late.register({ get events() { return events; } });
export { events };
