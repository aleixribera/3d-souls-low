import type { FromServer } from '../net/wire.ts'
import { TeamSession } from './team.ts'

export interface Tower { tower: string; floor: number; players: number; seats: number }

const SEAT = 'three-tolls:seat'
const AGAIN = 1200
/** The server keeps a seat for two minutes. */
const GIVE_UP = 110_000

/** The seat this tab last had, so a reloaded page can go back to it. */
export function lastSeat(): { tower: string; token: string } | undefined {
  try { return JSON.parse(sessionStorage.getItem(SEAT) ?? 'null') ?? undefined } catch { return undefined }
}

function keepSeat(seat: { tower: string; token: string } | undefined): void {
  try { if (seat) sessionStorage.setItem(SEAT, JSON.stringify(seat)); else sessionStorage.removeItem(SEAT) } catch { /* Storage may be off: a reload then takes a new seat. */ }
}

export async function openTowers(): Promise<Tower[]> {
  const r = await fetch('api/towers', { cache: 'no-store', signal: AbortSignal.timeout(5000) })
  if (!r.ok) throw new Error(`the server said ${r.status}`)
  return await r.json() as Tower[]
}

/** The line to a tower on the server. When it breaks, it makes another and takes the same seat. */
export class Link {
  readonly session: TeamSession
  private socket: WebSocket | undefined
  private seat: { tower: string; token: string } | undefined
  private tower: string
  private timer: ReturnType<typeof setTimeout> | undefined
  private brokeAt = 0
  private closed = false
  private readonly onEnd: (why: string) => void

  /** `tower` is '' for a new one. `onEnd` is told why when there is no way (back) in. */
  constructor(tower: string, seat: { tower: string; token: string } | undefined, onEnd: (why: string) => void) {
    this.tower = tower
    this.seat = seat
    this.onEnd = onEnd
    this.session = new TeamSession((m) => { if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(m)) })
    this.connect()
  }

  close(): void {
    this.closed = true
    clearTimeout(this.timer)
    this.socket?.close()
    keepSeat(undefined)
  }

  private connect(): void {
    const socket = this.socket = new WebSocket(new URL('play', location.href.split(/[?#]/)[0]))
    socket.onopen = () => socket.send(JSON.stringify({ join: this.tower, ...(this.seat ? { token: this.seat.token } : {}) }))
    socket.onmessage = (e) => {
      const m = JSON.parse(e.data as string) as FromServer
      if ('no' in m) return this.end(m.no === 'full' ? 'There is no room left' : 'That team is gone')
      if ('hello' in m) {
        this.tower = m.hello.tower
        this.brokeAt = 0
        keepSeat(this.seat = { tower: m.hello.tower, token: m.hello.token })
      }
      this.session.receive(m)
    }
    socket.onclose = () => {
      if (this.closed || this.socket !== socket) return
      this.session.cut()
      this.brokeAt ||= performance.now()
      if (!this.seat || performance.now() - this.brokeAt > GIVE_UP) return this.end('The tower does not answer')
      this.timer = setTimeout(() => this.connect(), AGAIN)
    }
  }

  private end(why: string): void {
    if (this.closed) return
    this.close()
    this.onEnd(why)
  }
}
