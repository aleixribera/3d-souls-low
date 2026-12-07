// Every open world data file, for the page and its Worker: Vite bundles them all (a new island or recipe file is picked
// up with no code change). Node reads the same folder with tools/bench/ow-data.cjs.
import type { DataFiles } from '../sim/data.ts';
export const FILES: DataFiles = import.meta.glob('./**/*.json', { eager: true, import: 'default' });
