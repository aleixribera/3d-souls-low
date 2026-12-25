// Compresses the built page once, when the container is made, so that the server starts at once: node server/pack.ts dist
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { isSmaller, walk } from './files.ts'

for (const path of walk(process.argv[2]!)) {
  if (!isSmaller(path)) continue
  writeFileSync(`${path}.gz`, gzipSync(readFileSync(path), { level: 9 }))
  unlinkSync(path)
}
