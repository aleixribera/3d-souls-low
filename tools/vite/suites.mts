// The in-page test suites (tests/suite*.js, classic scripts that read the game's names on window, see
// src/core/expose-globals.ts) as one script for #dev pages, with a line-for-line source map back to each file. Dev
// server only: a build ships no tests (`virtual:suites` is null there).
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin, ViteDevServer } from 'vite';

export const ROOT = path.resolve(import.meta.dirname, '../..');
/** In load order: suite.js defines the runner the others add to. */
export const SUITES = ['suite.js', 'suite-lighting.js', 'suite-render.js', 'suite-audit.js', 'suite-vesper.js', 'suite-arena-kit.js',
  'suite-showcase.js', 'suite-story-run.js', 'suite-corvel.js', 'suite-gull-rock.js', 'suite-mark-lines.js', 'suite-menus.js']
  .map(f => 'tests/' + f);

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const vlq = (n: number) => {
  let v = n < 0 ? (-n << 1) | 1 : n << 1, out = '';
  do { let d = v & 31; v >>>= 5; if (v) d |= 32; out += B64[d]; } while (v);
  return out;
};

/** Concatenate files (paths from the repo root) into one classic script with a line-for-line source map. */
export function concat(files: string[], name: string): { code: string; map: string } {
  const parts: string[] = [], sources: string[] = [], lines: string[] = [];
  let prevSrc = 0, prevLine = 0;
  files.forEach((file, s) => {
    let text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    if (!text.endsWith('\n')) text += '\n';
    sources.push('/' + file);
    const n = text.split('\n').length - 1;
    for (let i = 0; i < n; i++) { lines.push(vlq(0) + vlq(s - prevSrc) + vlq(i - prevLine) + vlq(0)); prevSrc = s; prevLine = i; }
    parts.push(text);
    lines.push(''); parts.push(';\n');   // a file ending mid-expression can't run into the next one
  });
  return { code: parts.join(''), map: JSON.stringify({ version: 3, file: name, sources, names: [], mappings: lines.join(';') }) };
}

export default function suites(): Plugin {
  let server: ViteDevServer | undefined;
  let cache: { code: string; map: string } | null = null;
  let command: 'build' | 'serve' = 'serve';
  return {
    name: 'arena-suites',
    configResolved(c) { command = c.command; },
    configureServer(s) {
      server = s;
      s.watcher.add(SUITES.map(f => path.join(ROOT, f)));
      s.watcher.on('change', file => { if (/[\\/]tests[\\/]suite.*\.js$/.test(file)) { cache = null; server?.ws.send({ type: 'full-reload' }); } });
      s.middlewares.use((req, res, next) => {
        const m = /^\/legacy\/suites\.js(\.map)?(?:\?.*)?$/.exec(req.url || '');
        if (!m) return next();
        cache ??= concat(SUITES, 'suites.js');
        res.setHeader('Content-Type', m[1] ? 'application/json' : 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(m[1] ? cache.map : cache.code + '//# sourceMappingURL=/legacy/suites.js.map\n');
      });
    },
    resolveId(id) { return id === 'virtual:suites' ? '\0virtual:suites' : null; },
    load(id) {
      if (id !== '\0virtual:suites') return null;
      return command === 'serve' ? `export default '/legacy/suites.js';` : 'export default null;';
    },
  };
}
