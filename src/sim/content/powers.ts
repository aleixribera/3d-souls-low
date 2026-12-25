/** What the bells and the falls offer. A power is a few numbers the rules read; one with `boss` is taken from that boss. */
export interface Power {
  id: string
  name: string
  text: string
  boss?: string
  /** What a bell to rest at gives: small, and it can be taken this often. */
  stack?: number
  /** An art (a key of ARTS) for the button of its own. */
  art?: string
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
  /** The fourth cut of a string is this much deeper. */
  fourth?: number
  /** Stamina comes back this much faster. */
  breathe?: number
  /** Deflecting the last blow of a string burns the foe for this much. */
  burn?: number
  /** Heavy attacks are this much heavier, on health and posture. */
  heavy?: number
  /** Added to the share of a blow that a foe on its guard takes. */
  pierce?: number
  /** Seconds added to the time in which a guard deflects. */
  window?: number
  /** Below two fifths of their health a player cuts this much deeper. */
  desperate?: number
  /** Finishers cut this much deeper. */
  last?: number
  /** Every strike strains a foe this much more. */
  strain?: number
  /** The fourth cut of a string sends out this much damage round the player. */
  round?: number
  /** Dashing through a blow burns everything round the player for this much. */
  fuse?: number
  /** A riposte that lands gives this much health back, and as much stamina. */
  learn?: number
  /** Arts fill this much faster. */
  fill?: number
}

const list: Power[] = [
  { id: 'arttoll', name: 'The Toll', text: 'Art: strike the ground, and everything round you is struck.', art: 'toll' },
  { id: 'artfall', name: 'The Falling Step', text: 'Art: cut through everything in a line, and stand behind it.', art: 'fall' },
  { id: 'artmend', name: 'The Quiet Hour', text: 'Art: win back half your health.', art: 'mend' },
  { id: 'artstill', name: 'Stillness', text: 'Art: for a moment, every blow is deflected. Red ones too.', art: 'still', boss: 'abbess' },

  { id: 'clapper', name: "The Sexton's Clapper", text: 'Heavy attacks strike everything around you.', boss: 'sexton', wave: 22 },
  { id: 'undertow', name: 'Undertow', text: 'Nothing touches you while you dash.', boss: 'canon', dash: 0.05 },
  { id: 'bronze', name: 'Skin of the Bell', text: 'Blows you block cost no health.', boss: 'maudlin', chip: 1 },
  { id: 'echo', name: 'Her Echo', text: 'Your ripostes strike twice.', boss: 'hush', again: 0.8 },
  { id: 'twins', name: 'Matins and Lauds', text: 'The fourth cut of a string is twice as deep.', boss: 'matins', fourth: 1 },
  { id: 'sluice', name: 'The Sluice Key', text: 'Your stamina comes back much faster.', boss: 'lockkeeper', breathe: 0.5 },
  { id: 'cinder', name: "Clinker's Heart", text: 'Deflect the last blow of a string and its owner burns.', boss: 'clinker', burn: 20 },
  { id: 'firstpour', name: 'The First Pour', text: 'Heavy attacks are half again as heavy.', boss: 'firstpour', heavy: 0.5 },
  { id: 'foreman', name: "The Foreman's Pick", text: 'Foes on their guard are cut as deep as open ones.', boss: 'foreman', pierce: 0.3 },
  { id: 'nightjar', name: 'The Last Canary', text: 'You have a little longer to deflect.', boss: 'nightjar', window: 0.05 },
  { id: 'clockwork', name: 'In Time', text: 'Every strike strains a foe half as much again.', boss: 'carillonneur', strain: 0.5 },
  { id: 'obol', name: "The Ferryman's Coin", text: 'Once in every fight, a blow that would kill you does not.', boss: 'ferryman', spare: 30 },
  { id: 'anvil', name: 'The Third Hammer', text: 'The last cut of a string strikes everything around you.', boss: 'firsthammer', round: 18 },
  { id: 'fuse', name: 'Short Fuse', text: 'Dash through a blow, and everything round you burns.', boss: 'shotfirer', fuse: 26 },
  { id: 'forerunner', name: 'What It Learned', text: 'A riposte that lands gives you back health and stamina.', boss: 'forerunner', learn: 9 },
  { id: 'pyre', name: 'Warm Ash', text: 'When you are badly hurt, you cut far deeper.', boss: 'pyre', desperate: 0.4 },
  { id: 'pall', name: 'The Pall', text: 'Finishers are half again as deadly.', boss: 'marshal', last: 0.5 },

  { id: 'whetstone', name: 'Whetstone', text: 'Your blade cuts a fifth deeper.', damage: 0.2 },
  { id: 'marrow', name: 'Marrow', text: 'Much more health.', hp: 35 },
  { id: 'counterweight', name: 'Counterweight', text: 'Deflects strain foes a third more.', deflectPosture: 0.34 },
  { id: 'longbreath', name: 'Long Breath', text: 'A third more stamina.', stamina: 34 },
  { id: 'lastrites', name: 'Last Rites', text: 'Finishers heal you far more.', finishHeal: 30 },
  { id: 'coldiron', name: 'Cold Iron', text: 'Ripostes cut half again as deep.', edge: 0.5 },
  { id: 'slipknot', name: 'Slipknot', text: 'Dash through a blow, and your next light attack is a riposte.', slip: 1 },
  { id: 'communion', name: 'Black Communion', text: 'Cutting an open foe gives you health.', drink: 0.12 },
  { id: 'changes', name: 'Ringing the Changes', text: 'Every deflect in a row makes you cut deeper, until you are hit.', tempo: 0.07 },
  { id: 'resonance', name: 'Resonance', text: 'Your art fills half again as fast.', fill: 0.5 },

  { id: 'edge', name: 'Edge', text: 'Every cut is a little deeper.', stack: 5, damage: 0.06 },
  { id: 'blood', name: 'Blood', text: 'A little more health.', stack: 5, hp: 14 },
  { id: 'breath', name: 'Breath', text: 'A little more stamina.', stack: 5, stamina: 14 },
  { id: 'wrist', name: 'Wrist', text: 'Deflects strain foes a little more.', stack: 5, deflectPosture: 0.12 },
  { id: 'point', name: 'Point', text: 'Ripostes cut a little deeper.', stack: 5, edge: 0.14 },
  { id: 'mercy', name: 'Mercy', text: 'Finishers heal you a little more.', stack: 5, finishHeal: 7 },
  { id: 'heft', name: 'Heft', text: 'Heavy attacks are a little heavier.', stack: 5, heavy: 0.12 },
  { id: 'wind', name: 'Second Wind', text: 'Your stamina comes back a little faster.', stack: 5, breathe: 0.12 },
  { id: 'measure', name: 'Measure', text: 'Your art fills a little faster.', stack: 5, fill: 0.2 },
  { id: 'callus', name: 'Callus', text: 'Blows you block hurt a little less.', stack: 5, chip: 0.15 },
  { id: 'thirst', name: 'Thirst', text: 'Cutting an open foe gives you a little health.', stack: 5, drink: 0.02 },
  { id: 'ghost', name: 'Light Feet', text: 'Your dash keeps you safe a little longer.', stack: 5, dash: 0.01 },
  { id: 'verdict', name: 'Verdict', text: 'Finishers are a little deadlier.', stack: 5, last: 0.12 },
]

export const POWERS: Record<string, Power> = Object.fromEntries(list.map((p) => [p.id, p]))

type Bonus = Exclude<keyof Power, 'id' | 'name' | 'text' | 'boss' | 'stack' | 'art'>

/** The sum of one bonus over the powers a player holds. */
export function bonus(powers: readonly string[], key: Bonus): number {
  let sum = 0
  for (const id of powers) sum += POWERS[id]?.[key] ?? 0
  return sum
}

/** The art these powers give: the last one taken, or ''. */
export function artOf(powers: readonly string[]): string {
  for (let i = powers.length - 1; i >= 0; i--) { const { art } = POWERS[powers[i]!] ?? {}; if (art) return art }
  return ''
}

/** Whether one more of this can be taken. */
export const isFree = (powers: readonly string[], id: string): boolean => powers.filter((x) => x === id).length < (POWERS[id]!.stack ?? 1)
