// The baked meshes' arrays (assets/baked/<file>.bin, written by tools/pack-baked.cjs; format: tools/baked-format.cjs).
// The page fetches the packs the boot builds from first (BAKED_BOOT, src/game/baked/boot.js), starts the game, and
// streams the rest behind the title (src/main.ts); a level or fight waits for them before it builds (Game.loadingFirst).
// Node tests hand them over from disk (bakedPack).
import { BAKED } from './store.js';

const packs = new Map();     // file -> ArrayBuffer
const fetching = new Map();  // file -> Promise, while it comes
const used = new Set();      // files a model was built from
let base = typeof document !== 'undefined' ? document.baseURI : '';

/** Every file the index names. */
export const bakedFiles = () => [...new Set(Object.values(BAKED).map(B => B.f))];

/** Hands a file's arrays over (Node tests read the .bin themselves). */
export function bakedPack(file, buffer) { packs.set(file, buffer); }

/** Fetches the packs not yet here (default: every one; assets/baked/<file>.bin, next to the page); resolves when all
 *  of them are in. A file already on its way is not asked for twice. */
export function bakedLoad(files = bakedFiles(), from = base) {
  base = from;
  return Promise.all(files.filter(f => !packs.has(f)).map(f => {
    if (!fetching.has(f)) fetching.set(f, (async () => {
      const r = await fetch(new URL(`assets/baked/${f}.bin`, from));
      if (!r.ok) throw new Error(`assets/baked/${f}.bin: ${r.status}`);
      packs.set(f, await r.arrayBuffer());
    })().finally(() => fetching.delete(f)));
    return fetching.get(f);
  }));
}

/** True once every pack is in: a level or fight can build without waiting. */
export const bakedReady = () => packs.size >= bakedFiles().length;

/** One array of a mesh (`key`: p positions, q normals, i indices, t uvs) as `Type`, a view into its file's pack. */
export function bakedArray(B, key, Type) {
  const buf = packs.get(B.f);
  if (!buf) throw new Error(`Baked pack "${B.f}" is not loaded (bakedLoad before building its models; a model built at boot needs its pack in src/game/baked/boot.js: node tools/baked-moments.cjs --write).`);
  used.add(B.f);
  return new Type(buf, B[key][0], B[key][1] / Type.BYTES_PER_ELEMENT);
}

/** The files models were built from so far (tools and tests: which packs a moment needs). */
export const bakedUsed = () => [...used].sort();
