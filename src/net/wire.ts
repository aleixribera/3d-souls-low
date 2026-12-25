import { ARTS } from '../sim/content/arts.ts'
import { STRIKES } from '../sim/content/strikes.ts'
import { createPlayer, maxHp, maxStamina } from '../sim/player.ts'
import { levelAt } from '../sim/world.ts'
import type { Deed, Event, Foe, Player, PlayerState, Stage, World } from '../sim/types.ts'

/** What goes over the network, and nothing else: how a world is packed for it, and how little of a client is believed. */

/** One of a client's steps: its number, the run it belongs to, its player, what they did to foes, and what others should see. */
export interface Step { n: number; r: number; p: PackedPlayer; d: Deed[]; e: Event[] }
export type FromClient = { join: string; token?: string } | { step: Step } | { choose: string } | { again: true }
export type FromServer = { hello: { tower: string; seat: number; token: string } } | { no: 'full' | 'gone' } | { state: State; ack: number }

type PackedPlayer = [x: number, y: number, z: number, yaw: number, vx: number, vz: number, hp: number, stamina: number, state: PlayerState, t: number, strike: string, target: number, life: number]
type PackedFoe = [id: number, kind: string, x: number, y: number, z: number, yaw: number, vx: number, vz: number, hp: number, hpMax: number, posture: number, postureMax: number, state: Foe['state'], t: number, attack: string, attacks: number, breaks: number, finished: number, met: number[], target: number, rest: number, phase: number, openFor: number, rings: number, struck: number[], of: number]

export interface State {
  /** Which run this is; it changes when the team starts over. */
  r: number
  tick: number
  depth: number
  stage: Stage
  t: number
  tolls: number
  rung: number
  encounter: number
  head: number
  rested: boolean
  awake: boolean
  phase: number
  fell: number
  falls: number
  wiped: number
  offers: string[][]
  players: { p: PackedPlayer; powers: string[]; away: boolean }[]
  /** A foe that has not changed since the last state is only its id. */
  foes: (PackedFoe | number)[]
  events: Event[]
}

const mm = (v: number): number => Math.round(v * 1000) / 1000
/** Times keep more: whether a blow has landed is read off them. */
const fine = (v: number): number => Math.round(v * 1e6) / 1e6

export function packPlayer(p: Player): PackedPlayer {
  return [mm(p.x), mm(p.y), mm(p.z), mm(p.yaw), mm(p.vx), mm(p.vz), mm(p.hp), mm(p.stamina), p.state, fine(p.t), p.strike, p.target, p.life]
}

function packFoe(f: Foe): PackedFoe {
  return [f.id, f.kind, mm(f.x), mm(f.y), mm(f.z), mm(f.yaw), mm(f.vx), mm(f.vz), mm(f.hp), mm(f.hpMax), mm(f.posture), mm(f.postureMax), f.state, fine(f.t), f.attack, f.attacks, f.breaks, f.finished, f.met, f.target, mm(f.rest), f.phase, f.openFor, f.rings, f.struck.map(mm), f.of]
}

/** Nothing about it moves any more, or yet. */
export const isStill = (f: Foe): boolean => f.state === 'wait' || f.state === 'buried' || (f.state === 'dead' && f.t > 8)

/** `known` are the foes that whoever this is for has already been told of as they are. */
export function packWorld(world: World, run: number, events: Event[], known?: ReadonlySet<number>): State {
  const { tick, depth, stage, tolls, rung, encounter, head, rested, awake, phase, fell, falls, wiped, offers } = world
  return {
    r: run, tick, depth, stage, t: fine(world.t), tolls, rung, encounter, head, rested, awake, phase, fell, falls, wiped: fine(wiped), offers, events,
    players: world.players.map((p) => ({ p: packPlayer(p), powers: p.powers, away: p.away })),
    foes: world.foes.map((f) => (known?.has(f.id) && isStill(f) ? f.id : packFoe(f))),
  }
}

function put(p: Player, packed: PackedPlayer): void {
  [p.x, p.y, p.z, p.yaw, p.vx, p.vz, p.hp, p.stamina, p.state, p.t, p.strike, p.target, p.life] = packed
}

/** Makes `world` what the server says it is, all but player `me`, who is the client's own. */
export function install(world: World, state: State, me: number): void {
  const { tick, depth, stage, t, tolls, rung, encounter, head, rested, awake, phase, fell, falls, wiped, offers } = state
  Object.assign(world, { tick, depth, stage, t, tolls, rung, encounter, head, rested, awake, phase, fell, falls, wiped, offers, level: levelAt(depth) })
  state.players.forEach((s, i) => {
    let p = world.players[i]
    if (i !== me || !p || p.life !== s.p[12]) {
      const art = p?.art ?? 0
      p = i === me || !p ? createPlayer(i, 0, 0, 0, 0) : p
      p.art = art
      put(p, s.p)
      // A new life in the middle of a fight is someone who left it and came back: no second mercy for that.
      p.spared = awake
      world.players[i] = p
    }
    p.powers = s.powers
    p.away = s.away
  })
  world.players.length = state.players.length
  const before = new Map(world.foes.map((f) => [f.id, f]))
  world.foes = state.foes.flatMap((s) => {
    if (typeof s === 'number') return before.get(s) ?? []
    const [id, kind, x, y, z, yaw, vx, vz, hp, hpMax, posture, postureMax, now, time, attack, attacks, breaks, finished, met, target, rest, own, openFor, rings, struck, of] = s
    return { id, kind, of, x, y, z, yaw, vx, vz, hp, hpMax, posture, postureMax, state: now, t: time, attack, attacks, breaks, finished, met: [...met], target, rest, phase: own, openFor, rings, struck: [...struck], last: attack, side: 1, sinceHit: 9 }
  })
}

const STATES: readonly PlayerState[] = ['free', 'guard', 'strike', 'dash', 'hurt', 'guardbroken', 'finish', 'art', 'down']
/** What a client may tell of its own player. Everything else is the server's to say. */
const OWN = new Set(['swing', 'hit', 'ring', 'deflect', 'block', 'guardbreak', 'hurt', 'evade', 'dash', 'finish', 'art', 'down', 'spared'])
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Reads a client's message, or gives nothing if it is not one. */
export function read(text: string): FromClient | undefined {
  let m: unknown
  try { m = JSON.parse(text) } catch { return undefined }
  if (typeof m !== 'object' || m === null) return undefined
  if ('join' in m) return typeof m.join === 'string' && (!('token' in m) || typeof m.token === 'string') ? (m as FromClient) : undefined
  if ('choose' in m) return typeof m.choose === 'string' ? { choose: m.choose } : undefined
  if ('again' in m) return { again: true }
  if (!('step' in m) || typeof m.step !== 'object' || m.step === null) return undefined
  const { n, r, p, d, e } = m.step as Partial<Step>
  if (!isNumber(n) || !isNumber(r) || !Array.isArray(p) || p.length !== 13 || !Array.isArray(d) || !Array.isArray(e) || d.length > 32 || e.length > 64) return undefined
  if (!p.every((v, i) => (i === 8 ? STATES.includes(v as PlayerState) : i === 10 ? v === '' || Object.hasOwn(STRIKES, v as string) || Object.hasOwn(ARTS, v as string) : isNumber(v)))) return undefined
  return { step: { n, r, p: p as PackedPlayer, d: d.filter(isDeed), e: e.filter((x) => typeof x === 'object' && x !== null && OWN.has(x.type)) } }
}

function isDeed(d: unknown): d is Deed {
  if (typeof d !== 'object' || d === null || !('type' in d)) return false
  const v = d as Record<string, unknown>
  if (!isNumber(v.foe) || !isNumber(v.posture) || v.posture < 0 || v.posture > 200) return false
  if (v.type === 'met') return isNumber(v.attack) && Number.isInteger(v.index) && (v.index as number) >= 0 && (v.index as number) < 16 && typeof v.last === 'boolean'
  return v.type === 'strike' && isNumber(v.damage) && v.damage >= 0 && v.damage < 1000 && typeof v.open === 'boolean' && isNumber(v.finish)
}

/** Takes a client's word for its own player, within what a player can be. */
export function believe(p: Player, packed: PackedPlayer): void {
  put(p, packed)
  p.hp = Math.max(0, Math.min(p.hp, maxHp(p)))
  p.stamina = Math.max(0, Math.min(p.stamina, maxStamina(p)))
}
