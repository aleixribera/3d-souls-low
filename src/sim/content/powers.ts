/** What the fall offers. A power is a few numbers the rules read; one with `boss` is a move taken from that boss. */
interface Power {
  id: string
  name: string
  text: string
  boss?: string
  damage?: number
  hp?: number
  deflectPosture?: number
  stamina?: number
  finishHeal?: number
  edge?: number
  /** Untouchable for this much longer in a dash. */
  dash?: number
  /** The share of a blocked blow that no longer hurts. */
  chip?: number
  /** A heavy attack sends out this much damage as a wave round the player. */
  wave?: number
  /** A riposte strikes a second time, for this share of the first. */
  again?: number
  /** Dashing through a blow makes the next light attack a riposte. */
  slip?: number
  /** Once in every fight, the blow that would have killed leaves this much health. */
  spare?: number
  /** The share of the damage done to an open foe that comes back as health. */
  drink?: number
  /** How much deeper the blade cuts for each deflect in a row, until a blow lands. */
  tempo?: number
}

export const POWERS: Record<string, Power> = {
  clapper: { id: 'clapper', name: "The Sexton's Clapper", text: 'Heavy attacks strike everything around you.', boss: 'sexton', wave: 22 },
  undertow: { id: 'undertow', name: 'Undertow', text: 'Nothing touches you while you dash.', boss: 'canon', dash: 0.05 },
  bronze: { id: 'bronze', name: 'Skin of the Bell', text: 'Blows you block cost no health.', boss: 'maudlin', chip: 1 },
  echo: { id: 'echo', name: 'Her Echo', text: 'Your ripostes strike twice.', boss: 'hush', again: 0.8 },
  whetstone: { id: 'whetstone', name: 'Whetstone', text: 'Your blade cuts a fifth deeper.', damage: 0.2 },
  marrow: { id: 'marrow', name: 'Marrow', text: 'More health.', hp: 30 },
  counterweight: { id: 'counterweight', name: 'Counterweight', text: 'Deflects strain foes a third more.', deflectPosture: 0.34 },
  longbreath: { id: 'longbreath', name: 'Long Breath', text: 'A third more stamina.', stamina: 34 },
  lastrites: { id: 'lastrites', name: 'Last Rites', text: 'Finishers heal you far more.', finishHeal: 30 },
  coldiron: { id: 'coldiron', name: 'Cold Iron', text: 'Ripostes cut half again as deep.', edge: 0.5 },
  slipknot: { id: 'slipknot', name: 'Slipknot', text: 'Dash through a blow, and your next light attack is a riposte.', slip: 1 },
  obol: { id: 'obol', name: "The Ferryman's Coin", text: 'Once in every fight, a blow that would kill you does not.', spare: 30 },
  communion: { id: 'communion', name: 'Black Communion', text: 'Cutting an open foe gives you health.', drink: 0.12 },
  changes: { id: 'changes', name: 'Ringing the Changes', text: 'Every deflect in a row makes you cut deeper, until you are hit.', tempo: 0.07 },
}

type Bonus = 'damage' | 'hp' | 'deflectPosture' | 'stamina' | 'finishHeal' | 'edge' | 'wave' | 'dash' | 'chip' | 'again' | 'slip' | 'spare' | 'drink' | 'tempo'

/** The sum of one bonus over the powers a player holds. */
export function bonus(powers: string[], key: Bonus): number {
  let sum = 0
  for (const id of powers) sum += POWERS[id]?.[key] ?? 0
  return sum
}
