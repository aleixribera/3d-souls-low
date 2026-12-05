'use strict';
// ============================================================================
// 11c. Game: level rules
// ============================================================================
// A level's rules each step: zones and gates, shortcuts, traps, hazards, the next level,
// and alerts. Methods of `Game` (js/game.js).

// The Story frame's foe might (CONFIG.storyRun.foes, pass 266) for enemy `e` in level `L`: every foe of a level with a
// `story` block but its boss (a boss, or the level's `story.boss`, e.g. Gull Rock's Hob); null otherwise.
function storyFoeMight(L, e) {
  return L && L.story && !e.isBoss() && !e.training && e.baseDef.id !== L.story.boss ? CONFIG.storyRun.foes : null;   // (pass 313) level 0's dummies as written
}
// An enemy's whole might in level `L` (Enemy.setMight), with `own` its zone's `might`: the zone's, times the Story frame's foe share. In a Story level (pass 272, Aleix's notes 3-6) a foe's bar is at least
// CONFIG.storyRun.foes.minHp and its poise at least `minPoise`, and every blow there is capped at CONFIG.storyRun.blowCap of a full player bar (`cap`, in
// damage). The zone's `rest` (its idle gaps' speed), `chain` (how readily it strings attacks on) and `fires: false` (no
// fire left on the floor) are Story's alone.
// Game.onRoad and tools/story-curve.cjs both use it, so the tool measures what the game spawns.
function levelMight(L, e, own) {
  const m = { pace: 1, health: 1, damage: 1 }, o = own || {}, s = storyFoeMight(L, e) || {};
  let health = m.health * (o.health ?? 1) * (s.health ?? 1);
  if (s.minHp) health = Math.max(health, s.minHp / e.baseDef.hp);
  const poise = s.minPoise ? Math.max(e.baseDef.poise || 0, s.minPoise) : undefined;
  return { pace: m.pace * (o.pace ?? 1) * (s.pace ?? 1), health, damage: m.damage * (o.damage ?? 1) * (s.damage ?? 1),
    rest: (o.rest ?? 1) * (s.rest ?? 1), chain: o.chain ?? 1, fires: o.fires !== false, poise, cap: L && L.story ? CONFIG.storyRun.blowCap * PLAYER_DEF.stats.maxHp : Infinity };
}

Object.assign(Game, {
  // A level's enemy, made as strong as its chapter of the road and its zone (levelMight); unchanged off a level. `own`:
  // its zone's own `might` ({ pace, health, damage, rest, chain, fires }, each a share), e.g. a gentler first fight.
  onRoad(e, own) {
    if (this.kind !== 'level') return e;
    e.setMight(levelMight(this.level, e, own));
    return e;
  },
  // ---- level -------------------------------------------------------------------------------------
  // Gated zones: spawn on entry, lift the gate when all the zone's enemies fall. Complete when all gates are open.
  // Shortcut gates (`opensFrom`) open for good once the player reaches their far side, on the gate's floor; sealed
  // gates never open. Traps: standing on the trap's floor in its trigger starts the warning; when the warning runs
  // out, its collapse area becomes a hole for good (through resting and dying, like an opened shortcut).
  updateLevel(dt) {
    const p = this.player, V = CONFIG.level, party = this.allies().filter(a => a.alive());
    for (const z of this.zones) {
      // a zone may name its floor (pass 252: its fighters start above it)
      const floor = z.floor ?? (z.actors.length ? z.actors[0].home.y : p.y), onFloor = a => Math.abs(a.y - floor) <= CONFIG.height.reach + V.zoneFloorSlack;
      const actor = party.find(a => (typeof z.trigger === 'number' ? a.x > z.trigger : inArea(z.trigger, a.x, a.z)) && onFloor(a));
      const entered = !!actor;
      if (!z.spawned && entered) this.spawnZone(z);   // normally already standing there since the start
      // `wakeZones` levels (v4.3.1): while the player is in a zone (on its floor), every member and every dispersed enemy
      // tied to it (`zone`: its archers, its gargoyles) is awake and on them, so none sleeps in a corner holding the gate shut.
      // v7.0: one that lost sight of the player (round a house, a pillar) keeps hunting toward where they are now, instead of
      // being flipped back to the chase every step (that froze it in place: the chase loses sight and searches again).
      // (pass 341) held, once started, while the player stays within CONFIG.level.fightHold m of its place (zoneFighter)
      const holder = this.level.wakeZones && !z.gate.open ? zoneFighter(z, party) : null;
      if (holder)
        for (const e of this.enemies) {
          if (e.zone !== z.id || !e.alive()) continue;
          e.huntTime = CONFIG.ai.huntTime;   // its own fight: no leash pulls it home while the player stays in it
          if (e.state === ES.SEARCH) { e.lastSeen = { x: holder.x, z: holder.z }; e.searchLook = 0; e.stateTime = 0; }
          else if (e.hiding) { if (z.actors.every(a => a === e || !a.alive() || a.hiding)) FoeMoves.reveal(e); }   // (pass 374) a hider holds out till it is the last
          else if (e.in('unaware') || e.state === ES.DORMANT) e.wake(holder);
        }
      if (((z.actors.length && z.actors.every(a => !a.alive())) || z.beaten) && !z.gate.open) {
        z.gate.open = true; if (z.gate.none) z.gate.lift = 1;   // nothing to lift (pass 283)
        events.emit('gateOpened', { gate: z.gate });
        if (z.way) this.faceWay(z.way);   // (pass 361) the camera turns to the way on (once a lock lets go)
      }
    }
    for (const g of world.gates) {
      if (g.opensFrom && !g.open && party.some(a => inRect(g.opensFrom, a.x, a.z) && Math.abs(a.y - g.y) <= CONFIG.height.reach)) {
        g.open = true;
        events.emit('gateOpened', { gate: g, shortcut: true });
      }
      if (g.open) g.lift = Math.min(1, g.lift + dt / V.gateLiftTime);
    }
    // Hazard floors (a level's `hazards`, Player.standInHazards). Enemies are of the rot and wade through it unharmed.
    p.standInHazards(dt, this.hazardTimers);
    companions.hazards(this, dt);
    for (const t of world.traps) {
      if (t.state === 'set' && party.some(a => a.alive() && a.grounded && a.state !== PS.EXECUTE && inRect(t.trigger, a.x, a.z) && Math.abs(a.y - t.y) < CONFIG.height.stepUp)) {
        t.state = 'warning'; t.timer = 0;
        events.emit('trapWarning', { trap: t });
      } else if (t.state === 'warning') t.timer += dt;
      else if (t.state === 'sprung') t.dropTime += dt;
      if (t.state === 'warning' && t.timer >= t.warning - 1e-9) {
        t.state = 'sprung'; world.openHole(t.region, t.collapse);
        events.emit('trapSprung', { trap: t });
      }
    }
    if (!this.complete && levelWon(this.level, this.zones)) {
      this.complete = true;
      events.emit('levelComplete');
    }
    // Carry straight on into the next level: wait, fade to black, then load it. A level with an `ending` hands that to
    // its ending (js/finale.js), which loads the next level after its cards.
    const next = this.complete && !this.level.ending && this.nextLevelId();
    if (next && p.alive()) {
      const N = CONFIG.nextLevel;
      this.nextTimer += dt;
      if (this.nextTimer >= N.delay) $('fade').classList.add('show');
      if (this.nextTimer >= N.delay + N.fadeTime) {
        this.loadingFirst(...this.levelCard(next), () => this.startLevel(next));
      }
    }
  },

  // Alert (levels with `alert`): each enemy that just noticed the player wakes unaware enemies near it with a clear
  // line between them (props aside), and every enemy of its zone; the woken pass it on. `was`: enemies unaware before this step.
  spreadAlert(was) {
    const R = CONFIG.alert.radius, p = this.player;
    const queue = this.enemies.filter(e => was.has(e) && e.alive() && !e.in('unaware') && e.state !== ES.DORMANT);
    for (const e of queue) events.emit('alert', { enemy: e });
    while (queue.length) {
      const a = queue.shift(), target = this.companion && this.companion.targets.get(a) || p;
      for (const e of this.enemies) {
        const mate = !!a.zone && e.zone === a.zone;
        if (e === a || (!mate && (Math.hypot(e.x - a.x, e.z - a.z) > R || sightLost(a, e)))) continue;
        if (e.wake(target)) { events.emit('alert', { enemy: e, by: a }); queue.push(e); }
      }
    }
  },
});
