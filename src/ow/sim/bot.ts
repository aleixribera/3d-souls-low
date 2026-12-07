// The test bot: plays the open world's player for the bench and the tests, reading the world as a player reads the
// screen (the signs over heads, who is near, the Might bar) and answering with the same buttons. Seeded: it misses a
// share of counters (`skill`), so its wins and fight times move when the fight's feel moves.
//
// Simulation code: no DOM, no Three.
import { Rng } from './rng.ts';
import { World, Foe, BTN, FS, PS, SIGN, type Input } from './world.ts';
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
