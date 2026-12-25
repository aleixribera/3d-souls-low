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
}

export const POWERS: Record<string, Power> = {
  clapper: { id: 'clapper', name: "The Sexton's Clapper", text: 'Heavy attacks strike everything around you.', boss: 'sexton', wave: 22 },
  undertow: { id: 'undertow', name: 'Undertow', text: 'Nothing touches you while you dash.', boss: 'canon', dash: 0.05 },
  bronze: { id: 'bronze', name: 'Skin of the Bell', text: 'Blows you block cost no health.', boss: 'maudlin', chip: 1 },
  whetstone: { id: 'whetstone', name: 'Whetstone', text: 'Your blade cuts a fifth deeper.', damage: 0.2 },
  marrow: { id: 'marrow', name: 'Marrow', text: 'More health.', hp: 30 },
  counterweight: { id: 'counterweight', name: 'Counterweight', text: 'Deflects strain foes a third more.', deflectPosture: 0.34 },
  longbreath: { id: 'longbreath', name: 'Long Breath', text: 'A third more stamina.', stamina: 34 },
  lastrites: { id: 'lastrites', name: 'Last Rites', text: 'Finishers heal you far more.', finishHeal: 30 },
  coldiron: { id: 'coldiron', name: 'Cold Iron', text: 'Ripostes cut half again as deep.', edge: 0.5 },
}

type Bonus = 'damage' | 'hp' | 'deflectPosture' | 'stamina' | 'finishHeal' | 'edge' | 'wave' | 'dash' | 'chip'

/** The sum of one bonus over the powers a player holds. */
export function bonus(powers: string[], key: Bonus): number {
  let sum = 0
  for (const id of powers) sum += POWERS[id]?.[key] ?? 0
  return sum
}
