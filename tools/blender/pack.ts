// Makes a floor's model lighter: positions to the millimetre, normals in bytes. node tools/blender/pack.ts <names…>
import { readFileSync, writeFileSync } from 'node:fs'

interface View { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number; target?: number }
interface Accessor { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean }
interface Gltf {
  accessors: Accessor[]; bufferViews: View[]; buffers: { byteLength: number }[]; skins?: unknown[]
  meshes: { primitives: { attributes: Record<string, number> }[] }[]; extensionsUsed?: string[]; extensionsRequired?: string[]
}

const FLOAT = 5126, BYTE = 5120, QUANTIZED = 'KHR_mesh_quantization'

for (const name of process.argv.slice(2)) {
  const path = `public/models/${name}.glb`, file = readFileSync(path), long = file.readUInt32LE(12)
  const gltf = JSON.parse(file.subarray(20, 20 + long).toString()) as Gltf, bin = file.subarray(28 + long)
  if (gltf.skins || gltf.extensionsUsed?.includes(QUANTIZED)) continue
  const use = (what: string): Set<number> => new Set(gltf.meshes.flatMap((m) => m.primitives.map((p) => p.attributes[what]!)))
  const positions = use('POSITION'), normals = use('NORMAL'), parts: Buffer[] = []
  let at = 0
  gltf.bufferViews.forEach((view, v) => {
    let data = Buffer.from(bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength))
    const i = gltf.accessors.findIndex((a) => a.bufferView === v), a = gltf.accessors[i]
    if (a?.componentType === FLOAT && positions.has(i)) {
      for (let o = 0; o < data.length; o += 4) data.writeFloatLE(Math.round(data.readFloatLE(o) * 1024) / 1024, o)
    } else if (a?.componentType === FLOAT && normals.has(i)) {
      const small = Buffer.alloc(a.count * 4)
      for (let n = 0; n < a.count; n++) for (let k = 0; k < 3; k++) small.writeInt8(Math.round(data.readFloatLE(n * 12 + k * 4) * 127), n * 4 + k)
      data = small
      Object.assign(a, { componentType: BYTE, normalized: true })
      view.byteStride = 4
    }
    view.byteOffset = at
    view.byteLength = data.length
    const pad = -data.length & 3
    parts.push(data, Buffer.alloc(pad))
    at += data.length + pad
  })
  gltf.buffers[0]!.byteLength = at
  gltf.extensionsUsed = [...gltf.extensionsUsed ?? [], QUANTIZED]
  gltf.extensionsRequired = [...gltf.extensionsRequired ?? [], QUANTIZED]
  let json = JSON.stringify(gltf)
  json += ' '.repeat(-Buffer.byteLength(json) & 3)
  const words = (...n: number[]): Buffer => { const b = Buffer.alloc(n.length * 4); n.forEach((x, i) => b.writeUInt32LE(x, i * 4)); return b }
  const text = Buffer.from(json)
  writeFileSync(path, Buffer.concat([words(0x46546c67, 2, 28 + text.length + at, text.length, 0x4e4f534a), text, words(at, 0x004e4942), ...parts]))
}
