import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { serveFolder } from './files.ts'
import { Towers } from './towers.ts'

const root = join(import.meta.dirname, '..')
const version = `v${(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string }).version}`
const page = serveFolder(join(root, 'dist'))

const server = createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0]!
  const json = (body: unknown): void => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(body)) }
  if (path === '/healthz') return json({ ok: true, version })
  // The home server asks this before it restarts the game, and shows it on its pages.
  if (path === '/api/lobby') return json({ players: towers.players, capacity: towers.capacity, version })
  if (path === '/api/towers') return json(towers.list)
  page(req, res, path)
})
const towers = new Towers(server)
server.listen(Number(process.env.PORT ?? 3000), process.env.HOST ?? '127.0.0.1')
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => server.close(() => process.exit(0)))
