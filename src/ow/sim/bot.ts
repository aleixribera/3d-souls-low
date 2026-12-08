// The test bot: plays the open world's player for the bench and the tests, reading the world as a player reads the
// screen (the signs over heads, who is near, the Might bar) and answering with the same buttons. Seeded: it misses a
// share of counters (`skill`), so its wins and fight times move when the fight's feel moves.
//
// Simulation code: no DOM, no Three.
import { Rng } from './rng.ts';
import { World, Foe, BTN, FS, PS, SIGN, OBJ, type Input } from './world.ts';
import { route } from './island.ts';

export class Bot {
  private readonly rng: Rng;
  private readonly skill: number;
  private wait = 0;
  private handled = new Set<object>();
  readonly input: Input = { mx: 0, mz: 0, press: 0, hold: 0 };
  private readonly way = { x: 0, z: 0 };
  /** `skill`: 0..1, the share of counters and dodges it gets right. */
  constructor(seed: number, skill = 0.85) { this.rng = new Rng(seed); this.skill = skill; }

  /** The input for the next step. `goal`: where to walk when nothing is fighting. */
  think(w: World, goal?: { x: number; z: number } | null): Input {
    const p = w.p, T = w.d.tuning, I = this.input;
    I.press = 0; I.mx = 0; I.mz = 0;
    if (p.st === PS.DEAD || p.st === PS.SAIL) return I;
    if (this.wait > 0) { this.wait--; return I; }
    let near: Foe | null = null, nd = Infinity, close = 0, threat: Foe | null = null, tLeft = Infinity;
    for (const e of w.active) {
      if (!e.alive() || !e.alert) continue;
      const d = Math.hypot(e.x - p.x, e.z - p.z);
      if (d < 5) close++;
      if (d < nd && e.st !== FS.FLEE) { nd = d; near = e; }
      const s = e.sign(T.counter.hold);
      if (s !== SIGN.NONE && e.atk && !e.atk.projectile && d < e.atk.hits[e.hit].reach + 1.5) {
        const left = e.st === FS.WINDUP ? e.atk.hits[e.hit].startup / e.b.attackRate - e.t : -e.t;
        if (left < tLeft) { tLeft = left; threat = e; }
      }
    }
    // a spear in the air: knock it away
    const q = w.incoming(0.25);
    if (q && !this.handled.has(q)) { this.handled.add(q); if (this.rng.next() < this.skill) { I.press = BTN.counter; return I; } }
    // the signs first, as a player watches them
    if (threat && tLeft < 0.2) {
      if (!this.handled.has(threat)) {
        this.handled.add(threat);
        if (this.rng.next() < this.skill) {
          if (threat.sign(T.counter.hold) === SIGN.BLUE) { I.press = BTN.counter; return I; }
          const dx = p.x - threat.x, dz = p.z - threat.z, d = Math.hypot(dx, dz) || 1;
          I.mx = dx / d; I.mz = dz / d; I.press = BTN.dodge; return I;
        }
      }
    }
    for (const e of this.handled) if (e instanceof Foe ? e.st !== FS.WINDUP && e.st !== FS.ACTIVE : !(e as { live: boolean }).live) this.handled.delete(e);
    if (p.st !== PS.FREE && p.st !== PS.STRIKE) return I;
    // a combo long enough for an Execution: spend it on the toughest foe in reach
    if (!w.might.full && w.executeReady()) {
      let big: Foe | null = null;
      for (const e of w.active) if (e.alive() && e.alert && e.st !== FS.FLEE && Math.hypot(e.x - p.x, e.z - p.z) < T.execute.range && (!big || e.hp > big.hp)) big = e;
      if (big) { this.aim(I, p, big); I.press = BTN.execute; return I; }
    }
    if (w.might.full) {
      const cap = w.active.find(e => e.captain && e.alive() && e.alert && Math.hypot(e.x - p.x, e.z - p.z) < T.execute.range);
      if (cap) { this.aim(I, p, cap); I.press = BTN.execute; return I; }
      if (close >= 4) { I.press = BTN.blast; return I; }
      if (near && nd < T.execute.range && near.maxHp >= 80) { this.aim(I, p, near); I.press = BTN.execute; return I; }
    }
    if (near) {
      this.aim(I, p, near);
      // a wall between: round by the gate first
      route(p.island!, p.x, p.z, near.x, near.z, this.way);
      if (this.way.x !== near.x || this.way.z !== near.z) { const dx = this.way.x - p.x, dz = this.way.z - p.z, d = Math.hypot(dx, dz) || 1; I.mx = dx / d; I.mz = dz / d; return I; }
      // a guard that turns blows: stun it open, or vault it
      const facing = Math.abs(Math.atan2(Math.sin(Math.atan2(p.x - near.x, p.z - near.z) - near.yaw), Math.cos(Math.atan2(p.x - near.x, p.z - near.z) - near.yaw))) < 1.1;
      if (near.b.guardFront && facing && near.st !== FS.STUN && near.st !== FS.DOWN && nd < T.stun.range) {
        // half the time over him (his back is open after), else a stun and a flurry
        I.press = p.stunCd <= 0 && near.stunBrace <= 0 && this.rng.next() < 0.5 ? BTN.stun : BTN.dodge; return I;
      }
      // now and then a stun on a lone foe in front, for a flurry
      if (p.stunCd <= 0 && near.stunBrace <= 0 && nd < T.stun.range && near.st === FS.CIRCLE && !near.captain && this.rng.next() < 0.1) { I.press = BTN.stun; return I; }
      if (near.rules?.stunKnocksDown && p.stunCd <= 0 && near.stunBrace <= 0 && nd < T.stun.range && near.st !== FS.DOWN) { I.press = BTN.stun; return I; }
      // a captain about to turn the next plain strike: a player who reads it stuns or vaults instead
      if (near.captain && near.runHits >= T.captain.blockAfter && w.step - near.runAt <= T.captain.blockWindow * 60 && nd < T.stun.range && this.rng.next() < this.skill) {
        I.press = p.stunCd <= 0 && !near.rules?.stunImmune ? BTN.stun : BTN.dodge; return I;
      }
      if (nd < T.strike.range) { I.press = BTN.attack; this.wait = this.rng.int(1, 4); }
      return I;
    }
    if (goal) { const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz); if (d > 2) { I.mx = dx / d; I.mz = dz / d; } }
    return I;
  }

  private aim(I: Input, p: { x: number; z: number }, e: Foe): void {
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1;
    I.mx = dx / d; I.mz = dz / d;
  }
}

/**
 * A new player: follows the HUD's objective line (World.objective) the way a first-time player would. It walks to the
 * camp and fights with the test bot's hands, opens the chests, goes back aboard, sails for the island the line names
 * and lands at its pier, and upgrades the hull when the line asks. The first-ten-minutes bench (tools/bench/ow-ten.cjs)
 * drives it.
 */
export class NewPlayer {
  readonly hands: Bot;
  private cool = 0;
  private readonly input: Input = { mx: 0, mz: 0, press: 0, hold: 0 };
  private readonly way = { x: 0, z: 0 };
  constructor(seed: number, skill = 0.6) { this.hands = new Bot(seed, skill); }

  think(w: World): Input {
    const p = w.p, o = w.objective(), I = this.input;
    if (this.cool > 0) this.cool--;
    if (p.st === PS.SAIL) {
      I.press = 0; I.hold = 0;
      if (o.kind === OBJ.HULL) { w.upgrade('hull'); I.mx = I.mz = 0; return I; }
      const D = o.at >= 0 ? w.defs[o.at] : null;
      if (!D) { I.mx = I.mz = 0; return I; }
      // aim at the pier once the island is near enough to know where it is
      let tx = D.x, tz = D.z;
      if (Math.hypot(D.x - p.x, D.z - p.z) < 1200) { const isl = w.island(D.id); tx = isl.dock.x; tz = isl.dock.z; }
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 1;
      I.mx = dx / d; I.mz = dz / d;
      const at = w.dockNear(w.ship.x, w.ship.z);
      if (at && at.id === D.id && this.cool <= 0) { I.press = BTN.interact; this.cool = 30; }
      return I;
    }
    // ashore: a captain on his knees joins the crew
    if (w.brokenNear() && this.cool <= 0) { this.cool = 30; return { mx: 0, mz: 0, press: BTN.interact, hold: 0 }; }
    const d = Math.hypot(o.x - p.x, o.z - p.z);
    if (this.cool <= 0 && p.st === PS.FREE) {
      if (o.kind === OBJ.CHEST && d < 2.5) { this.cool = 30; return { mx: 0, mz: 0, press: BTN.interact, hold: 0 }; }
      if (o.kind === OBJ.SHIP && d < w.T.ship.boardRange - 1) { this.cool = 30; return { mx: 0, mz: 0, press: BTN.interact, hold: 0 }; }
    }
    // a foe that has not seen us, in reach: strike first, as a player would
    if (p.st === PS.FREE && !w.active.some(e => e.alert && e.alive())) {
      for (const e of w.active) if (e.alive() && e.st !== FS.FLEE && Math.hypot(e.x - p.x, e.z - p.z) < w.T.strike.range) {
        const dx = e.x - p.x, dz = e.z - p.z, dd = Math.hypot(dx, dz) || 1;
        return { mx: dx / dd, mz: dz / dd, press: BTN.attack, hold: 0 };
      }
    }
    // walk the objective's way round walls, and fight whatever comes
    let goal: { x: number; z: number } | null = null;
    if (o.kind !== OBJ.NONE && o.kind !== OBJ.HULL && p.island && !p.island.placeholder) { route(p.island, p.x, p.z, o.x, o.z, this.way); goal = this.way; }
    return this.hands.think(w, goal);
  }
}
