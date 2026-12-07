// assets/ (music, app icons) ships as-is under dist/assets: the legacy game builds those URLs at run time.
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { ROOT } from './legacy.mts';

export default function assets(): Plugin {
  let outDir = 'dist';
  return {
    name: 'arena-assets',
    apply: 'build',
    configResolved(c) { outDir = path.resolve(c.root, c.build.outDir); },
    closeBundle() {
      fs.cpSync(path.join(ROOT, 'assets'), path.join(outDir, 'assets'), { recursive: true, filter: src => !src.endsWith('README.md') });
      fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(outDir, 'index.html'));
    },
  };
}
