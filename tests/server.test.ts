import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { serveFolder } from '../server/files.ts'

test('the page server gives out the folder and nothing beside it', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tolls-')), folder = join(root, 'dist')
  mkdirSync(join(folder, 'assets'), { recursive: true })
  writeFileSync(join(root, 'secret.txt'), 'no')
  writeFileSync(join(folder, 'index.html'), '<title>Three Tolls</title>')
  writeFileSync(join(folder, 'song.mp3'), '0123456789')
  writeFileSync(join(folder, 'packed.css.gz'), gzipSync('p {}'))
  const serve = serveFolder(folder), server = createServer((req, res) => serve(req, res, req.url!)).listen(0)
  await new Promise((r) => server.once('listening', r))
  const { port } = server.address() as { port: number }, get = (path: string, headers = {}): Promise<Response> => fetch(`http://127.0.0.1:${port}${path}`, { headers })
  try {
    const first = await get('/')
    assert.match(await first.text(), /Three Tolls/)
    assert.equal((await get('/', { 'if-none-match': first.headers.get('etag')! })).status, 304)
    assert.match(await (await get('/', { 'accept-encoding': 'identity' })).text(), /Three Tolls/)
    const part = await get('/song.mp3', { range: 'bytes=2-4' })
    assert.equal(part.status, 206)
    for (const how of ['gzip', 'identity']) assert.equal(await (await get('/packed.css', { 'accept-encoding': how })).text(), 'p {}', how)
    assert.equal(await part.text(), '234')
    assert.equal((await get('/song.mp3', { range: 'bytes=5-2' })).status, 200)
    for (const path of ['/..%2fsecret.txt', '/%2e%2e/secret.txt', '/nothing', '//etc/passwd']) assert.equal((await get(path)).status, 404, path)
  } finally {
    server.close()
    rmSync(root, { recursive: true })
  }
})
