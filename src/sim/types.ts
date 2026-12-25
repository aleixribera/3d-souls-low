/** The shapes shared by the rules. Everything here is plain data, so a world can be saved, compared or sent. */

export const DT = 1 / 60

/** What a player asks for this step. Buttons are "held"; the rules find the presses. */
export interface Input {
  /** Wanted direction on the ground, in world space, length 0 to 1. */
  mx: number
  mz: number
  light: boolean
  heavy: boolean
  guard: boolean
  dash: boolean
  art: boolean
}

export type Action = 'light' | 'heavy' | 'guard' | 'dash' | 'art'

export type PlayerState = 'free' | 'guard' | 'strike' | 'dash' | 'hurt' | 'guardbroken' | 'finish' | 'art' | 'down'

export interface Player {
  id: number
  x: number
  y: number
  z: number
  yaw: number
  vx: number
  vz: number
  hp: number
  /** Breath: swings, dashes and blocked blows spend it. A clean deflect gives some back. */
  stamina: number
  sinceSpent: number
  state: PlayerState
  /** Seconds in the current state. */
  t: number
  /** The running strike (a key of STRIKES) or art (a key of ARTS), or ''. */
  strike: string
  /** Which blow of the light string comes next. */
  combo: number
  /** The foe being fought: kept in view, faced and lunged at. -1 for none. */
  target: number
  /** One queued action and how long it has waited. */
  queued: Action | ''
  queuedFor: number
  /** Seconds since guard was pressed, and how many presses missed lately (they shrink the window). */
  guardFor: number
  misses: number
  sinceGuard: number
  /** Seconds left in which a light attack is a riposte. */
  edge: number
  /** Health that landing blows can still win back, and how long it lasts. */
  rally: number
  rallyFor: number
  /** Seconds until a riposte strikes its second time, or 0. */
  again: number
  /** How much of its art is ready, 0 to 1. */
  art: number
  /** Deflects in a row since the last blow that landed. */
  streak: number
  /** Whether this fight's killing blow was already survived. */
  spared: boolean
  held: Record<Action, boolean>
  powers: string[]
  /** Counts how often the run has put this player somewhere: what their machine says of an earlier life is not believed. */
  life: number
  /** Their machine is not answering: nothing sees them, hits them or waits for them. */
  away: boolean
}

/** `buried` is not there yet (a later wave), `rise` is on its way up: nothing touches either. */
type FoeState = 'wait' | 'buried' | 'rise' | 'stalk' | 'attack' | 'recoil' | 'broken' | 'dead'

export interface Foe {
  id: number
  kind: string
  /** The encounter it belongs to. */
  of: number
  x: number
  y: number
  z: number
  yaw: number
  /** Ground speed this step, for the animation. */
  vx: number
  vz: number
  hp: number
  /** Its full health and posture: more for a bigger team. */
  hpMax: number
  postureMax: number
  posture: number
  state: FoeState
  t: number
  /** The running attack (an id in the foe's list), or ''. */
  attack: string
  /** How often it was rung since it was last open. */
  rings: number
  /** How long its present recoil lasts. */
  openFor: number
  /** How many attacks it has started, how often its posture broke, and the last break that was finished. */
  attacks: number
  breaks: number
  finished: number
  /** Per blow of the running attack, a bit for each player it already met. */
  met: number[]
  /** Where it struck each of its own blows of the running attack (x, z, yaw, one after the other): its echo strikes from there. */
  struck: number[]
  target: number
  /** Seconds until the next attack. */
  rest: number
  last: string
  side: number
  phase: number
  sinceHit: number
}

export type Shape =
  /** Everything within `r` and `half` radians either side of `at` (0 is straight ahead). */
  | { type: 'arc'; r: number; half: number; at?: number }
  /** A disc `z` metres ahead. */
  | { type: 'disc'; z: number; r: number }
  /** A lane straight ahead. */
  | { type: 'lane'; length: number; half: number }
  /** A wave that spreads over the ground from `z` metres ahead. */
  | { type: 'wave'; z: number; speed: number; max: number; width: number }
  /** Something thrown: it flies straight ahead, up to `length`, and stops for nothing but the ground's end. */
  | { type: 'bolt'; speed: number; length: number; half: number }

export interface Blow {
  /** When it lands, in seconds from the attack's start. The rules, the pose and the sound all read this number. */
  t: number
  /** How long it stays dangerous. */
  for: number
  shape: Shape
  damage: number
  /** The stamina it costs a guarding player; deflecting it adds the same to the foe's posture. */
  posture: number
  /** A red blow cannot be guarded or deflected, only dashed. */
  red?: boolean
  /** It is not the foe that strikes it but the echo of it. */
  echo?: boolean
  push?: number
  /** How it is struck, for the animation, where a kind's moves are drawn from its numbers. */
  by?: Stroke
}

export type Stroke = 'right' | 'left' | 'over' | 'thrust' | 'low' | 'throw' | 'stamp' | 'ram'

export interface Attack {
  id: string
  blows: Blow[]
  /** When the foe is free again. */
  end: number
  /** Distance to the target at which it may start. */
  from: number
  to: number
  weight: number
  /** Only from this phase on (0 is the first). */
  phase?: number
  /** Only up to this phase. */
  upTo?: number
  /** It is rung first: a bell sounds at each of these times, and the foe's own blows follow in the same time. */
  call?: number[]
  /** Turning speed up to time t; after the last entry it holds its line. */
  aim: { until: number; rate: number }[]
  /** It is under the water between these times, where nothing touches it, and goes after its target at `speed`. */
  under?: { from: number; to: number; speed: number }[]
  /** Its echoes, by how many seconds each comes after the foe itself (before it, if negative). */
  echo?: number[]
  /** Seconds open after its last blow is deflected, when that is not the kind's usual. */
  recoil?: number
  /** It does not outlive this attack. */
  dies?: true
  /** At `t` it gives every other foe of its fight this share of their health back. */
  mend?: { t: number; share: number }
  /** Forward speed between two times. */
  drive?: { from: number; to: number; speed: number }[]
}

export interface FoeKind {
  id: string
  name: string
  boss: boolean
  /** It holds the middle of a way: a boss with bars and a name, but only a step on the way to the real one. */
  captain?: true
  /** The model it wears if not its own, how much bigger that is than it was made, and the dye of its cloth. */
  model?: string
  size?: number
  tint?: [number, number, number]
  /** Its shield turns every light blow from the front until it is open. */
  shield?: true
  hp: number
  posture: number
  radius: number
  height: number
  speed: number
  /** Where it likes to stand between attacks. */
  keep: number
  /** Seconds between attacks, per phase: [least, most]. */
  rest: [number, number][]
  /** Health shares at which the next phase starts. */
  phases: number[]
  /** Seconds open after its last blow is deflected, and after its posture breaks. */
  recoil: number
  broken: number
  /** It is under the water whenever it is not attacking or open. */
  hides?: boolean
  /** Its skin turns every blow until a deflect opens it. Each one rings it, and after so many it gives this answer. */
  bronze?: { rings: number; answer: string }
  /** After so many blows in a row it turns the next one aside and gives this answer. */
  parry?: { after: number; answer: string }
  attacks: Attack[]
  /** What it says when it wakes, when it changes and when it dies. */
  lines?: { wake: string; phase: string; end: string }
}

/** A flat or sloping piece of ground. y = y0 + sx * x + sz * z. */
export interface Floor {
  points: [number, number][]
  y0: number
  sx?: number
  sz?: number
  /** It is only there once this encounter is cleared. */
  after?: number
}

export interface Encounter {
  /** It wakes when a player comes this close to `x, z`. */
  x: number
  z: number
  wake: number
  /** Where the team stands up after a toll. */
  back: { x: number; z: number; yaw: number }
  /** Those of a later `wave` come up when the one before it is dead. */
  foes: { kind: string; x: number; z: number; yaw: number; wave?: number }[]
  /** How many of them may strike at once, for each two players: 1 unless told otherwise. */
  press?: number
  /** A bell to rest at on the way here. Reaching it clears the tolls, gives a choice, and a lost run goes on from it. */
  rest?: { x: number; z: number }
  /** What is said as it wakes. */
  say?: string
}

/** Something in a room that strikes whoever is in its place at the wrong moment, players and foes alike. It cannot be guarded. */
export interface Trap {
  /** A bell that swings along `yaw`, `reach` metres to each side; or a spot where something comes up through the floor. */
  kind: 'swing' | 'burst'
  encounter: number
  x: number
  y: number
  z: number
  yaw: number
  r: number
  reach: number
  /** Seconds for one round, and how far into it this one is at the start. */
  period: number
  at: number
}

export interface Level {
  id: string
  name: string
  start: { x: number; z: number; yaw: number }
  /** What its end offers, when that is not left to chance. */
  gift?: string[]
  /** How much more health its foes have than their kind, and half as much more harm in their blows: 1 unless told otherwise. */
  might?: number
  floors: Floor[]
  /** Solid round things. `phase` makes one appear when the boss reaches that phase (a hole he made). */
  posts: { x: number; z: number; r: number; phase?: number }[]
  traps?: Trap[]
  /** In order; the last one is the boss. */
  encounters: Encounter[]
  /** For a level laid out by way.ts: which floor each room and each way between two of them is, and the fight there (or that opens it), or -1. */
  rooms?: { floor: number; x: number; y: number; z: number; r: number; yaw: number; form: string; encounter: number }[]
  ways?: { floor: number; encounter: number }[]
}

/**
 * What a player did to a foe, decided by that player's own machine. It is the only way a player changes a foe, so the
 * same few lines serve one machine and four.
 */
export type Deed =
  /** Met one blow of one attack. `posture` is what the deflect strains, 0 if it was not one; `last` staggers. */
  | { type: 'met'; foe: number; by: number; attack: number; index: number; posture: number; last: boolean }
  /** Struck it. The damage is all the blow had, however little the foe had left. `finish` is the number of the break it finishes, or 0. */
  | { type: 'strike'; foe: number; by: number; damage: number; posture: number; open: boolean; finish: number }

export type Event =
  | { type: 'swing'; player: number; strike: string }
  | { type: 'hit'; foe: number; player: number; strike: string; damage: number; open: boolean; x: number; y: number; z: number }
  /** A blade on closed bronze: nothing but the note. */
  | { type: 'ring'; foe: number; player: number; count: number; x: number; y: number; z: number }
  | { type: 'deflect'; foe: number; player: number; last: boolean; x: number; y: number; z: number }
  | { type: 'block'; foe: number; player: number }
  | { type: 'guardbreak'; player: number }
  | { type: 'hurt'; foe: number; player: number; damage: number; attack: string }
  | { type: 'evade'; foe: number; player: number }
  /** A trap met a foe. */
  | { type: 'caught'; foe: number }
  | { type: 'dash'; player: number }
  | { type: 'attack'; foe: number; attack: string }
  /** One stroke of the bell that says how the coming string goes. */
  | { type: 'call'; foe: number; index: number }
  | { type: 'blow'; foe: number; attack: string; index: number }
  | { type: 'broken'; foe: number }
  | { type: 'finish'; foe: number; player: number }
  | { type: 'finished'; foe: number; player: number }
  | { type: 'phase'; foe: number; phase: number }
  | { type: 'dead'; foe: number }
  | { type: 'wake'; encounter: number }
  | { type: 'cleared'; encounter: number }
  | { type: 'down'; player: number }
  /** A killing blow that did not kill. */
  | { type: 'spared'; player: number }
  | { type: 'toll'; count: number }
  | { type: 'stand' }
  /** A later wave comes up. */
  | { type: 'wave'; encounter: number }
  | { type: 'rest'; encounter: number }
  | { type: 'art'; player: number; art: string }
  | { type: 'mend'; foe: number }
  | { type: 'offer' }
  | { type: 'land'; depth: number }

/** `rest`: the team is at a bell, and everything waits for what each of them takes from it. */
export type Stage = 'play' | 'rest' | 'fallen' | 'falling' | 'over' | 'won'

export interface World {
  tick: number
  seed: number
  /** 0 is the tower as it is first met; at 1 and 2 its foes wait less, turn sooner and hit harder. */
  peal: number
  depth: number
  level: Level
  stage: Stage
  /** Seconds in the current stage. */
  t: number
  /** Tolls since the last bell the team rested at, and in the whole run. */
  tolls: number
  rung: number
  /** The encounter the team is on, and whether it has woken. */
  encounter: number
  awake: boolean
  /** The encounter a lost run goes on from, and whether the bell before the present one has been rested at. */
  head: number
  rested: boolean
  phase: number
  /** The furthest fight of this floor the team has fallen in, or -1, and how often it has fallen since it first did. */
  fell: number
  falls: number
  /** Seconds since the whole team went down, or -1. */
  wiped: number
  players: Player[]
  foes: Foe[]
  nextId: number
  /** The powers on offer during the fall; each player takes one. */
  offers: string[][]
  /** What happened this step. The view, the sound and the network read it; the rules never do. */
  events: Event[]
  /** What the players did to foes this step, already done. A client tells the server. */
  deeds: Deed[]
}
