import { randomBytes, randomInt } from 'node:crypto'
import type { Server } from 'node:http'
import { WebSocketServer, type WebSocket } from 'ws'
import { read, type FromServer } from '../src/net/wire.ts'
import { SEATS } from '../src/sim/team.ts'
import { Room, type Seat } from './room.ts'

/** Every open tower: sockets and the clock on this side, `Room` on the other. */

const TOWERS = 4
const STEP = 1000 / 60
/** A line that takes in nothing for this many bytes is as good as dead. */
const STUCK = 512 * 1024

export class Towers {
  private readonly rooms = new Map<string, Room>()
  private last = 0
  private timer: ReturnType<typeof setTimeout> | undefined

  constructor(server: Server) {
    const sockets = new WebSocketServer({ server, path: '/play', maxPayload: 16 * 1024 })
    sockets.on('connection', (socket: WebSocket) => this.meet(socket))
    server.on('close', () => { clearTimeout(this.timer); for (const s of sockets.clients) s.terminate() })
  }

  get capacity(): number { return TOWERS * SEATS }
  get players(): number { return [...this.rooms.values()].reduce((n, r) => n + r.players, 0) }
  /** What the menu lists. */
  get list(): { tower: string; floor: number; players: number; seats: number }[] {
    return [...this.rooms.values()].filter((r) => r.players).map((r) => ({ tower: r.name, floor: r.world.depth + 1, players: r.players, seats: SEATS }))
  }

  /** A new line. Its first words say where it wants to go; after that they are all its room's. */
  private meet(socket: WebSocket): void {
    let room: Room | undefined, seat: Seat | undefined
    const send = (text: string): void => {
      if (socket.bufferedAmount > STUCK) socket.terminate()
      else if (socket.readyState === socket.OPEN) socket.send(text)
    }
    const no = (why: 'full' | 'gone'): void => { send(JSON.stringify({ no: why } satisfies FromServer)); socket.close() }
    socket.on('message', (data) => {
      const text = String(data)
      if (room && seat) return room.receive(seat, text)
      const m = read(text)
      if (!m || !('join' in m)) return socket.close()
      room = m.join ? this.rooms.get(m.join) : this.build()
      if (!room) return no(m.join ? 'gone' : 'full')
      seat = room.enter(send, m.token)
      if (!seat) return no('full')
      this.start()
    })
    socket.on('close', () => { if (room && seat) room.drop(seat, send) })
    socket.on('error', () => socket.terminate())
  }

  private build(): Room | undefined {
    this.sweep()
    if (this.rooms.size >= TOWERS) return undefined
    const room = new Room(randomBytes(6).toString('base64url'), () => randomInt(2 ** 31), () => randomBytes(18).toString('base64url'))
    this.rooms.set(room.name, room)
    return room
  }

  /** An empty tower stands for a while, so its team can come back; but not in the way of a new one. */
  private sweep(): void {
    for (const [name, room] of this.rooms) if (room.over) this.rooms.delete(name)
    if (this.rooms.size < TOWERS) return
    for (const [name, room] of this.rooms) if (room.seats.every((s) => !s.send)) { this.rooms.delete(name); return }
  }

  private start(): void {
    if (this.timer) return
    this.last = performance.now()
    this.timer = setTimeout(() => this.run(), STEP)
  }

  /** Sixty steps a second by the clock, whatever the timer does; the clock stops with the last tower. */
  private run(): void {
    const now = performance.now()
    if (now - this.last > 250) this.last = now - 250
    for (; now - this.last >= STEP; this.last += STEP) for (const room of this.rooms.values()) room.tick()
    this.sweep()
    this.timer = this.rooms.size ? setTimeout(() => this.run(), Math.max(1, this.last + STEP - performance.now())) : undefined
  }
}
