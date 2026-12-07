// What a landed blow carries, built the same way for both sides. Rebuilt from the old game's makeStrike
// (src/game/combat.js), the same rules, typed.
//
// `charge`: 0..1 of a held heavy's hold, scaling damage, poise and hitstop up to the attack's `charge` multipliers.
// A riposte (a counter: after a deflect that opened the foe, or a perfect dodge) multiplies by the attack's `riposte`
// shares and holds the world longer. An ability's bonus is added later, by whoever owns the target.

export interface StrikeAttack {
  id: string;
  damage: number;
  poise: number;
  knock?: number;
  /** Seconds the world holds when it lands; else from its damage (StrikeTuning). */
  hitstop?: number;
  air?: boolean; rollOnly?: boolean; shove?: boolean; destined?: boolean; heavy?: boolean; stun?: boolean;
  feel?: string;
  combo?: { finisher?: boolean };
  charge?: { mul: number; hitstopMul: number };
  riposte?: { damage?: number; poise?: number };
}

export interface StrikeTuning {
  /** Hitstop from damage: base + damage * scale, capped at max. */
  hitstopBase: number; hitstopScale: number; hitstopMax: number;
}

export interface Strike {
  attackId: string;
  air: boolean; riposte: boolean; rollOnly: boolean; shove: boolean; charge: number;
  damage: number; poise: number; knock: number | undefined;
  destined: boolean; heavy: boolean; stun: boolean;
  hitstop: number;
  /** A light blow: its landing pauses only its pair (hitPause), not the world. */
  light: boolean;
}

const clamp = (v: number, lo: number, hi: number) => v < lo ? lo : v > hi ? hi : v;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** `riposteHitstop`: how much longer a counter holds the world. */
export function makeStrike(attack: StrikeAttack, tune: StrikeTuning, riposteHitstop: number, riposte = false, charge = 0): Strike {
  const R = (riposte && attack.riposte) || {}, Ch = attack.charge;
  const hitstop = attack.hitstop ?? clamp(tune.hitstopBase + attack.damage * tune.hitstopScale, 0, tune.hitstopMax);
  const mul = Ch ? lerp(1, Ch.mul, charge) : 1, hsMul = Ch ? lerp(1, Ch.hitstopMul, charge) : 1;
  return {
    attackId: attack.id, air: !!attack.air, riposte, rollOnly: !!attack.rollOnly, shove: !!attack.shove, charge,
    damage: attack.damage * (R.damage || 1) * mul, poise: attack.poise * (R.poise || 1) * mul,
    knock: attack.knock, destined: !!attack.destined, heavy: !!attack.heavy, stun: !!attack.stun,
    hitstop: hitstop * (riposte ? riposteHitstop : 1) * hsMul,
    light: !riposte && !attack.heavy && !Ch && attack.feel !== 'heavy' && !(attack.combo && attack.combo.finisher),
  };
}
