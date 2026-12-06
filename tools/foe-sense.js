'use strict';
// Foe sense (pass 457, Aleix's note 5 of 2026-12-05 night, docs/story/aleix-play-2026-12-05-night.md): a page script the
// island plays (tools/fresh-play.cjs) load, counting the three things Aleix saw on every island:
//   late    a foe that noticed the player late: he stood close, on its floor, in plain view of it (no wall between) for a
//           moment and it still had not noticed; or he struck it before it had
//   idle    a foe standing idle while a friend is hit: the player (or his ally) landed a blow on a foe near it, in its
//           plain view, and it had still not noticed a moment later
//   popped  a foe appearing out of nothing (or vanishing alive) in front of the camera, near and in plain view: drawn
//           where it was not drawn a moment before, or moved too far for one moment's travel
// Each counted once per foe per spell of not noticing (late, idle) or per appearance (popped), with where and who, so
// a level's data can be fixed at the spot. Never during a scene (its cast enters by script), nor just after a respawn.
// Reads the game only (a sample every few steps, after a draw); changes nothing.
// The distances and times below are the tool's own reading of "close", "near" and "a moment".
// Call: late is within 5 m for 0.4 s; idle within 10 m for 1 s; popped within 35 m. Override: does a fresh player call a
// foe that wakes at 6 m "late", or one 12 m off "idle"?
window.__sense = (() => {
  const LATE = 5, LATE_FOR = 0.4, WITNESS = 10, IDLE_FOR = 1, POP = 35, JUMP = 3, FIGHT_JUMP = 8, AFTER_RESPAWN = 2.5, FLOOR = 2.5;
  const S = { late: [], idle: [], popped: [], t: 0, quietUntil: 0, seen: new Map(), near: new Map(), witness: new Map(), lateDone: new Set(), idleDone: new Set() };
  const name = e => `${e.baseDef ? e.baseDef.id : e.def.id}@${e.zone ? (e.zone.id || e.zone) : '-'}`;
  const at = e => [e.x, e.y, e.z].map(v => +v.toFixed(1));
  const unaware = e => e.in('unaware') || e.state === ES.DORMANT;
  // a foe that can notice at all: not a dummy, a figure, a talker, a scene's waiting cast, hidden on purpose (a statue,
  // a mushroom, under the floor), made to be crept up on, or held in an arena the player is not in
  // (`still`: a fight made to be crept up on, a level's noise rule, Hushfall's monks at prayer: late is its point)
  const counts = e => e.alive() && !e.training && !e.figure && !e.npc && !e.offstage && !e.hiding && !e.still
    && !(e.def.moves && typeof FoeMoves !== 'undefined' && FoeMoves.buried(e)) && !(e.arena && !inArea(e.arena, Game.player.x, Game.player.z));
  const quiet = () => S.t < S.quietUntil || (typeof storyCutscene !== 'undefined' && storyCutscene.active) || !Game.player.alive();
  events.on('respawn', () => { S.quietUntil = S.t + AFTER_RESPAWN; S.near.clear(); S.witness.clear(); S.lateDone.clear(); S.idleDone.clear(); });
  events.on('strike', d => {
    const p = Game.player, t = d.target;
    if (d.riot || !t || t === p || !Game.enemies.includes(t) || quiet()) return;
    if (d.attacker !== p && !(Game.allies && Game.allies().includes(d.attacker))) return;
    if (unaware(t) && counts(t) && !S.lateDone.has(t)) {   // struck before it noticed: late
      S.lateDone.add(t); S.late.push({ t: +S.t.toFixed(1), foe: name(t), at: at(t), why: 'struck unaware', dist: +Math.hypot(t.x - p.x, t.z - p.z).toFixed(1) });
    }
    for (const e of Game.enemies) {
      if (e === t || !counts(e) || !unaware(e) || S.idleDone.has(e) || S.witness.has(e)) continue;
      if (Math.hypot(e.x - t.x, e.z - t.z) > WITNESS || Math.abs(e.y - t.y) > FLOOR || sightLost(e, t)) continue;
      S.witness.set(e, { t0: S.t, friend: name(t) });
    }
  });
  // one sample: call after a step (and its draw)
  // steps run since the last sample: a gap (a scene the play skipped through unsampled, a test's own seconds) only
  // notes where everyone stands, as the first sample does, so a scene's placing is never read as a pop
  const update = Game.update; S.steps = 0;
  Game.update = function () { S.steps++; return update.apply(this, arguments); };
  function sample(dt) {
    S.t += dt;
    const gap = S.steps - (S.lastSteps ?? S.steps) > Math.round(dt / CONFIG.step) + 1; S.lastSteps = S.steps;
    S.first = S.seen.size > 0 && !gap;   // the first sample only notes what stands drawn as the level opens
    const p = Game.player, quietNow = quiet(), cam = Game.cam && Game.cam.pos, eye = cam && { x: cam.x, y: cam.y, z: cam.z, height: 0 };
    const lastP = S.lastP; S.lastP = { x: p.x, z: p.z };
    for (const e of Game.enemies) {
      // late: close, its floor, plain view, unnoticed
      if (!quietNow && counts(e) && unaware(e) && !S.lateDone.has(e)) {
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d <= LATE && Math.abs(e.y - p.y) <= FLOOR && !gateBetween(e, p)) {
          const t0 = S.near.has(e) ? S.near.get(e) : S.t; S.near.set(e, t0);
          if (S.t - t0 >= LATE_FOR) { S.lateDone.add(e); S.late.push({ t: +S.t.toFixed(1), foe: name(e), at: at(e), why: `${d.toFixed(1)} m, ${e.state}`, dist: +d.toFixed(1) }); }
        } else S.near.delete(e);
      } else S.near.delete(e);
      if (!unaware(e) || !e.alive()) { S.lateDone.delete(e); S.idleDone.delete(e); S.witness.delete(e); }
      // idle: a friend struck near it, and still unnoticed a moment later
      const w = S.witness.get(e);
      if (w && S.t - w.t0 >= IDLE_FOR) {
        S.witness.delete(e);
        if (!quietNow && counts(e) && unaware(e)) { S.idleDone.add(e); S.idle.push({ t: +S.t.toFixed(1), foe: name(e), at: at(e), friend: w.friend, state: e.state }); }
      }
      // popped: drawn now and not before (or the reverse, alive), or a jump, in front of the camera, near, in plain view
      // a foe under the floor by its own move (a burrow, js/foe-moves.js) shows its dig: not a pop
      const buried = !!(e.def.moves && typeof FoeMoves !== 'undefined' && FoeMoves.buried(e));
      const vis = !!(e.alive() && e.rig && e.rig.root && e.rig.root.visible && !e.offstage), was = S.seen.get(e);
      S.seen.set(e, { vis, x: e.x, z: e.z, buried, asleep: !!e.asleep, offstage: !!e.offstage });
      if (quietNow || !eye || e.npc || e.figure || !S.first || buried || (was && was.buried)) continue;
      const appear = vis && (!was || !was.vis), vanish = !vis && was && was.vis && e.alive() && !e.offstage;
      // a jump: further than a moment's walk; in a fight, further than a blow throws it (a barge, a heavy)
      const jump = vis && was && was.vis && Math.hypot(e.x - was.x, e.z - was.z) > (unaware(e) ? JUMP : FIGHT_JUMP);
      if (!appear && !vanish && !jump) continue;
      if (Math.hypot(e.x - p.x, e.z - p.z) > POP || !Game.inView(e) || gateBetween(eye, e)) continue;
      S.popped.push({ t: +S.t.toFixed(1), foe: name(e), at: at(e), how: appear ? 'appeared' : vanish ? 'vanished' : 'jumped', state: e.state, moved: was ? +Math.hypot(e.x - was.x, e.z - was.z).toFixed(1) : null, dist: +Math.hypot(e.x - p.x, e.z - p.z).toFixed(1),
        // why it was hidden: culled asleep, a scene's cast offstage; and how far the player came since the last sample (a zip, a dash)
        wasAsleep: !!(was && was.asleep), wasOffstage: !!(was && was.offstage), playerMoved: lastP ? +Math.hypot(p.x - lastP.x, p.z - lastP.z).toFixed(1) : null });
    }
  }
  // FOE_SENSE_DEAF (tools/foe-sense.cjs): the game as before pass 457's hearing, for a before-and-after reading
  if (window.__senseDeaf) CONFIG.noise.story.hear = 1e-9;
  const report = () => ({ late: S.late.length, idle: S.idle.length, popped: S.popped.length, events: { late: S.late, idle: S.idle, popped: S.popped } });
  return { sample, report, S };
})();
