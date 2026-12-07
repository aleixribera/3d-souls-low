// A blow's reach in the world: an oriented box in its owner's frame, tested against a target's upright body cylinder.
// Rebuilt from the old game's Hitbox (src/game/combat.js), the same rules, typed.
//
// `anchor` (a hit's `echo` or a storm's bolt): the box stands where the owner stood and faced at `cut` instead of where
// it is now; with `home` it slides from there back to the owner over `time` s of the strike.
// `lines` (a hit's `erupt`, a prism's beams): open seams on the floor, each a wall `spec.width` wide and `spec.height`
// tall along its line, instead of the box.
//
// Simulation code: no DOM, no Three. `place`, `overlaps` and `overlapsSeams` allocate nothing (they run every step).

export interface Frame { x: number; y: number; z: number; yaw: number }

/** Whoever throws the blow: its frame, its clock in the current state, and which blow this is. */
export interface HitOwner extends Frame {
  stateTime: number;
  /** The attack's serial (online, the server's). */
  attackNo?: number;
  /** The hit within the attack. */
  hitIndex?: number;
}

/** A body a blow can meet: an upright cylinder from `y` to `y + height`. */
export interface HitBody {
  x: number; y: number; z: number;
  radius: number; height: number;
  grounded?: boolean;
  /** How much further off a reeling body's figure reaches (a parried foe thrown back, Enemy.reelOut). */
  reelOut?(): number;
}

export interface Ring { from: number; to: number; time: number; width: number }

/** The box in the owner's frame: `fwd` m ahead, `y` m up its centre, `w` wide, `d` deep, `h` tall. */
export interface BlowBox {
  fwd: number; y: number; w: number; d: number; h: number;
  /** A shockwave along the floor: anyone in the air is clear of it. */
  ground?: boolean;
  /** An expanding ring round the box's centre. */
  ring?: Ring;
  /** A round burst, `w` m across. */
  round?: boolean;
}

export interface Anchor { cut: Frame; home?: boolean; time: number; bolt?: boolean }
export interface Seam { x0: number; z0: number; x1: number; z1: number; y: number }
export interface SeamSpec { width: number; height: number }

const clamp = (v: number, lo: number, hi: number) => v < lo ? lo : v > hi ? hi : v;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export class Hitbox<O extends HitOwner = HitOwner, P = unknown, T extends HitBody = HitBody> {
  readonly owner: O;
  readonly box: BlowBox;
  readonly payload: P;
  readonly anchor: Anchor | null;
  readonly lines: Seam[] | null;
  readonly lineSpec: SeamSpec | null;
  /** The bodies it has already struck: a blow lands once on each. */
  readonly hit = new Set<T>();
  /** The dash it was last weighed against (Player.dashNo), and whether it was dodged. */
  weighed: number | null = null;
  dodged = false;
  /** The blow it was made for. */
  readonly no: number | undefined;
  readonly hitNo: number | undefined;
  /** The frame it sits in this step (`place`). */
  x = 0; y = 0; z = 0; yaw = 0;
  /** Where the last seam it was tested against came nearest. */
  readonly near = { x: 0, y: 0, z: 0 };

  constructor(owner: O, box: BlowBox, payload: P, anchor: Anchor | null = null, lines: Seam[] | null = null, lineSpec: SeamSpec | null = null) {
    if (lines && !lineSpec) throw new Error('Hitbox: seams need their width and height');
    this.owner = owner; this.box = box; this.payload = payload; this.anchor = anchor; this.lines = lines; this.lineSpec = lineSpec;
    this.no = owner.attackNo; this.hitNo = owner.hitIndex;
  }

  /** Sets the frame the box sits in this step. */
  place(): this {
    const o = this.owner, A = this.anchor;
    if (!A) { this.x = o.x; this.y = o.y; this.z = o.z; this.yaw = o.yaw; return this; }
    const k = A.home ? clamp(o.stateTime / Math.max(0.01, A.time), 0, 1) : 0;
    this.x = lerp(A.cut.x, o.x, k); this.y = lerp(A.cut.y, o.y, k); this.z = lerp(A.cut.z, o.z, k); this.yaw = A.cut.yaw;
    return this;
  }

  /** Where it is (a new point: read when a blow lands, not every step). */
  center(): { x: number; y: number; z: number } {
    if (this.lines) return this.near;
    const f = this.place(), b = this.box;
    return { x: f.x + Math.sin(f.yaw) * b.fwd, y: f.y + b.y, z: f.z + Math.cos(f.yaw) * b.fwd };
  }

  /** Whether it reaches `target`'s body now. `extra`: how much further off the body is kept than its radius says. */
  overlaps(target: T, extra = 0): boolean {
    if (this.hit.has(target)) return false;
    if (this.box.ground && !target.grounded) return false;
    if (this.lines) return this.overlapsSeams(target, extra);
    const o = this.place(), b = this.box, s = Math.sin(o.yaw), c = Math.cos(o.yaw);
    const dx = target.x - o.x, dz = target.z - o.z;
    const lz = dx * s + dz * c - b.fwd, lx = dz * s - dx * c;
    if (b.ring) {
      const R = b.ring, r = lerp(R.from, R.to, clamp(this.owner.stateTime / R.time, 0, 1));
      if (Math.abs(Math.hypot(lx, lz) - r) > R.width / 2 + target.radius + extra) return false;
    } else if (b.round) {
      if (Math.hypot(lx, lz) > b.w / 2 + target.radius + extra) return false;
    } else {
      const ex = lx - clamp(lx, -b.w / 2, b.w / 2), ez = lz - clamp(lz, -b.d / 2, b.d / 2);
      const tr = target.radius + (target.reelOut ? target.reelOut() : 0) + extra;
      if (ex * ex + ez * ez > tr * tr) return false;
    }
    const y0 = o.y + b.y - b.h / 2, y1 = o.y + b.y + b.h / 2;
    return y1 > target.y && y0 < target.y + target.height;
  }

  /** Any open seam whose wall holds the target's body: within half its width of the line, above its floor. */
  overlapsSeams(target: T, extra = 0): boolean {
    const S = this.lineSpec, lines = this.lines;
    if (!S || !lines) return false;
    const reach = S.width / 2 + target.radius + extra;
    for (const L of lines) {
      const ax = L.x1 - L.x0, az = L.z1 - L.z0, len2 = ax * ax + az * az || 1;
      const t = clamp(((target.x - L.x0) * ax + (target.z - L.z0) * az) / len2, 0, 1), px = L.x0 + ax * t, pz = L.z0 + az * t;
      if (Math.hypot(target.x - px, target.z - pz) > reach || target.y > L.y + S.height || target.y + target.height < L.y - 0.3) continue;
      this.near.x = px; this.near.y = L.y + 1; this.near.z = pz;
      return true;
    }
    return false;
  }

  markHit(target: T): void { this.hit.add(target); }
}
