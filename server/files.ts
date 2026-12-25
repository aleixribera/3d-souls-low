import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, relative, sep } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp3': 'audio/mpeg',
}
const SMALLER = new Set(['.html', '.js', '.css', '.glb'])
export const isSmaller = (path: string): boolean => SMALLER.has(extname(path))

/** What is smaller compressed is only kept so: hardly anyone asks for it plain. */
interface File { body: Buffer; packed: boolean; type: string; tag: string; lasting: boolean }

export function walk(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

/** The built page, read once at the start: what is not in the folder then can never be asked for. */
export function serveFolder(folder: string): (req: IncomingMessage, res: ServerResponse, path: string) => void {
  const files = new Map<string, File>()
  for (const path of walk(folder)) {
    // Compressed already, by pack.ts, or now.
    const done = path.endsWith('.gz'), name = done ? path.slice(0, -3) : path, packed = isSmaller(name), raw = readFileSync(path)
    const body = packed && !done ? gzipSync(raw) : raw, ext = extname(name), url = `/${relative(folder, name).split(sep).join('/')}`
    files.set(url, {
      body, packed, type: TYPES[ext] ?? 'application/octet-stream',
      tag: `"${createHash('sha256').update(body).digest('base64url').slice(0, 20)}"`, lasting: url.startsWith('/assets/'),
    })
  }
  return (req, res, path) => {
    const file = files.get(path === '/' ? '/index.html' : path)
    if (!file || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(file ? 405 : 404).end(); return }
    // Names under assets/ change with their contents; everything else is asked about each time.
    const headers: Record<string, string | number> = { etag: file.tag, 'cache-control': file.lasting ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff', vary: 'accept-encoding' }
    if (req.headers['if-none-match'] === file.tag) { res.writeHead(304, headers).end(); return }
    headers['content-type'] = file.type
    const packed = file.packed && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))
    if (packed) headers['content-encoding'] = 'gzip'
    const body = file.packed && !packed ? gunzipSync(file.body) : file.body, range = !packed && /^bytes=(\d+)-(\d*)$/.exec(String(req.headers.range ?? ''))
    headers['accept-ranges'] = 'bytes'
    if (range && Number(range[1]) < body.length && (!range[2] || Number(range[2]) >= Number(range[1]))) {
      // Browsers fetch music in pieces.
      const from = Number(range[1]), to = Math.min(range[2] ? Number(range[2]) : Infinity, body.length - 1), part = body.subarray(from, to + 1)
      res.writeHead(206, { ...headers, 'content-range': `bytes ${from}-${to}/${body.length}`, 'content-length': part.length }).end(req.method === 'HEAD' ? undefined : part)
      return
    }
    res.writeHead(200, { ...headers, 'content-length': body.length }).end(req.method === 'HEAD' ? undefined : body)
  }
}
