/** An art: one strong move on a button of its own. Deflects and landed blows fill it. A player has the last one they took. */
interface Art {
  /** When it does what it does, and when the player is free again. */
  hit: number
  end: number
  /** Nothing touches the player up to here. */
  safe: number
  damage?: number
  posture?: number
  reach?: number
  /** How far it carries the player. */
  distance?: number
  heal?: number
  /** Every blow that lands meanwhile is deflected, whatever its colour and wherever it comes from. */
  still?: true
}

export const ARTS: Record<string, Art> = {
  toll: { hit: 0.42, end: 0.85, safe: 0.5, damage: 46, posture: 38, reach: 6 },
  fall: { hit: 0.26, end: 0.5, safe: 0.36, damage: 62, posture: 22, reach: 1.7, distance: 8.5 },
  still: { hit: 0, end: 1.6, safe: 0, still: true },
  mend: { hit: 0.6, end: 0.9, safe: 0.7, heal: 55 },
}

/** What fills it: a deflect, a finisher, and each point of damage done. */
export const FILL = { deflect: 0.075, finish: 0.15, damage: 1 / 1000 }
