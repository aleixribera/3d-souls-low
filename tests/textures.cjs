// Exact colour, roughness, height and alpha regression against the pre-optimization baker.
// node tests/textures.cjs (no browser or third-party packages needed)
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const visual = require('./classic.cjs').classic(path.join(root, 'src/game/visuals.js'));
const source = require('./classic.cjs').classic(process.argv[2] || path.join(root, 'src/game/textures.js'));
const context = vm.createContext({});
vm.runInContext(visual.slice(visual.indexOf('function seeded('), visual.indexOf('const between =')) +
  require('./classic.cjs').classic(path.join(root, 'src/game/data/textures.js')) +
  source.slice(source.indexOf('function TEXCORE_FACTORY('), source.indexOf('const TEXLIB =')) +
  ';this.core = TEXCORE_FACTORY(TEXTURE_SETTINGS, seeded); this.defs = TEXTURE_DEFS; this.seed = strSeed;', context);
const fixture = path.join(__dirname, 'texture-fingerprints.json');
const expected = process.argv[2] ? {} : JSON.parse(fs.readFileSync(fixture));
const BIG = ['rottenCloth', 'rustedIron', 'tatteredFabric'];   // also baked at 256 px
const bakes = def => [[64, 0xffffff, 0.5], [64, 0x6a374f, 0.5], [64, 0x142a30, 0.8], [64, 0xffffff, 0.5], ...(BIG.includes(def.id) ? [[256, 0x7a4b29, 0.6]] : [])];
// ARENA_PART=k/n (tests/run-all.cjs): the k-th of n shares of the definitions, so the node group runs the parts at once.
// Dealt by cost, dearest first to the lightest share: a 256 px bake costs about 40 of the 64 px ones (tatteredFabric's
// alone 5.2 s of the file's 25), and every n-th definition had put two of them in one part (pass 390: 11.2/9.5/5.9 s).
const part = /^(\d+)\/(\d+)$/.exec(process.env.ARENA_PART || '');
if (process.env.ARENA_PART && (!part || process.argv[2])) throw new Error(`ARENA_PART must be k/n, and not with a recording (got "${process.env.ARENA_PART}")`);
let defs = context.defs;
if (part) {
  const n = +part[2], load = new Array(n).fill(0), mine = new Set(), cost = d => bakes(d).reduce((s, b) => s + (b[0] > 64 ? 40 : 1), 0);
  [...context.defs].sort((a, b) => cost(b) - cost(a)).forEach(d => { const k = load.indexOf(Math.min(...load)); load[k] += cost(d); if (k === part[1] - 1) mine.add(d); });
  defs = context.defs.filter(d => mine.has(d));
}
const actual = {}, start = performance.now();
for (const def of defs) {
  for (const [size, tint, decay] of bakes(def)) {
    const result = context.core.pack(context.core.bake(def, size, tint, decay, context.seed(def.id)));
    const key = `${def.id}|${size}|${tint}|${decay}`;
    const hash = createHash('sha256');
    for (const name of ['map', 'rough', 'bump']) hash.update(result[name]);
    actual[key] = hash.digest('hex');
    if (!process.argv[2]) assert.equal(actual[key], expected[key], key);
  }
}
if (process.argv[2]) fs.writeFileSync(fixture, JSON.stringify(actual, null, 2) + '\n');
else assert.deepEqual(Object.keys(actual), Object.keys(expected).filter(k => defs.some(d => k.startsWith(d.id + '|'))));
console.log(`${Object.keys(actual).length} texture fingerprints ${process.argv[2] ? 'recorded' : 'match exactly'} in ${Math.round(performance.now() - start)} ms`);
