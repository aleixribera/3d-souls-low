// The baked meshes' arrays (assets/baked/<file>.bin, written by tools/pack-baked.cjs; format: tools/baked-format.cjs).
// The page fetches them first thing (src/main.ts), in parallel with the game's own scripts, and starts the game once
// they are in: modules build baked models as they load (pools of ghost swords, summoned beasts). Node tests hand them
// over from disk (bakedPack).
import { BAKED } from './store.js';

const packs = new Map();   // file -> ArrayBuffer
let loading = null;

/** Every file the index names. */
export const bakedFiles = () => [...new Set(Object.values(BAKED).map(B => B.f))];

/** Hands a file's arrays over (Node tests read the .bin themselves). */
export function bakedPack(file, buffer) { packs.set(file, buffer); }

/** Fetches every pack not yet here (assets/baked/<file>.bin, next to the page), all at once; resolves when all are in. */
export function bakedLoad(base = document.baseURI) {
  loading ??= Promise.all(bakedFiles().filter(f => !packs.has(f)).map(async f => {
    const r = await fetch(new URL(`assets/baked/${f}.bin`, base));
    if (!r.ok) throw new Error(`assets/baked/${f}.bin: ${r.status}`);
    packs.set(f, await r.arrayBuffer());
  }));
  return loading;
}

/** One array of a mesh (`key`: p positions, q normals, i indices, t uvs) as `Type`, a view into its file's pack. */
export function bakedArray(B, key, Type) {
  const buf = packs.get(B.f);
  if (!buf) throw new Error(`Baked pack "${B.f}" is not loaded (bakedLoad before building its models).`);
  return new Type(buf, B[key][0], B[key][1] / Type.BYTES_PER_ELEMENT);
}
