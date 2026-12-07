// The open world's baked pack (assets/ow/parts.bin and its index parts.json, written by tools/ow-pack.cjs from
// tools/blender/ow_parts.py): every part and prop as a BufferGeometry with vertex colours.
import * as THREE from 'three';

interface Entry { n: number; min: number[]; span: number[]; wide?: number; p: [number, number]; q: [number, number]; c: [number, number]; i: [number, number] }

export async function loadPack(base: URL): Promise<Map<string, THREE.BufferGeometry>> {
  const [index, bin] = await Promise.all([
    fetch(new URL('assets/ow/parts.json', base)).then(r => { if (!r.ok) throw new Error('assets/ow/parts.json: ' + r.status); return r.json(); }),
    fetch(new URL('assets/ow/parts.bin', base)).then(r => { if (!r.ok) throw new Error('assets/ow/parts.bin: ' + r.status); return r.arrayBuffer(); }),
  ]);
  const out = new Map<string, THREE.BufferGeometry>();
  for (const [name, e] of Object.entries(index.meshes as Record<string, Entry>)) {
    const q = new Int16Array(bin, e.p[0], e.p[1] / 2), nq = new Int8Array(bin, e.q[0], e.q[1]), cq = new Uint8Array(bin, e.c[0], e.c[1]);
    const pos = new Float32Array(e.n * 3), nor = new Float32Array(e.n * 3), col = new Float32Array(e.n * 3);
    for (let k = 0; k < e.n; k++) for (let c = 0; c < 3; c++) {
      pos[k * 3 + c] = e.min[c] + (q[k * 3 + c] + 32768) / 65535 * e.span[c];
      nor[k * 3 + c] = nq[k * 4 + c] / 127;
      col[k * 3 + c] = cq[k * 4 + c] / 255;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(e.wide ? new Uint32Array(bin.slice(e.i[0], e.i[0] + e.i[1])) : new Uint16Array(bin.slice(e.i[0], e.i[0] + e.i[1])), 1));
    g.computeBoundingSphere();
    out.set(name, g);
  }
  return out;
}
