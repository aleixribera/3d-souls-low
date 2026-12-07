// The baked meshes (tools/pack-baked.cjs): their index, known at once (names, bounds, where each array sits), and the
// placements packed with them. Their arrays come from assets/baked/<file>.bin when the game needs them (../baked.js).
import { BAKED_INDEX } from './index.js';
export const BAKED = BAKED_INDEX.meshes;
export const BAKED_PLACES = BAKED_INDEX.places['snow-church'];
