'use strict';
// Packs Blender exports into scripts the game can load from file:// (no fetch, no build step):
//   node tools/pack-baked.cjs [file ...]      (default: every file in FILES)
// reads tools/blender/out/*.glb and writes one js/baked/<file>.js per entry of FILES: every mesh quantised (positions
// int16 in its own bounds, normals int8, indices uint16 or uint32) as base64, one entry per glTF object name, added to
// the shared BAKED table; snow-church.js also carries the prop placements of snow_land.places.json. js/baked.js decodes
// them. The server never loads these files (they are not under data/ or levels/).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SRC = path.join(ROOT, 'tools/blender/out');
// Each output file and the Blender scripts (tools/blender/<stem>.py) whose exports it holds.
const FILES = {
  'snow-church': { sources: ['antlered_beast', 'church', 'snow_land'], places: 'snow_land.places.json' },
  'wanderer': { sources: ['wanderer'] },
  'hollow': { sources: ['hollow'] },
  'knight': { sources: ['knight'] },
  'rogue': { sources: ['rogue'] },
  'executioner': { sources: ['executioner'] },
  'corvel-crew': { sources: ['torchboy', 'pillager_brute', 'roof_rat'] },   // the Pillager Captain's crew (PLAN S4)
  'corvel-foes': { sources: ['harpooner', 'mate_axe', 'odo', 'odo_body', 'door_brute'] },   // (pass 314) Corvel's Harpooner and First Mate Odo's boarding axe; (pass 321) Odo's head and the Brute's own figure; (pass 337) Odo's coat and legs
  'captain': { sources: ['brann'] },   // Captain Brann (pass 242, PLAN S4: the world card's figure)
  'hunger': { sources: ['hunger'] },   // the Antlered Hunger of Mosshorn (pass 257, PLAN S4b: the world card's moss stag)
  'hookrock-foes': { sources: ['hr_bolter', 'hr_turnkey', 'hr_chaingang', 'hr_hound', 'hr_trusty'] },   // (pass 380) Hook Rock's own foes (tools/blender/hookrock_kit.py)
  'hushfall-places': { sources: ['hf_hut'] },   // (pass 427) Hushfall's red-roofed huts (the style board), placed by harbour.pieces
  'guststrait-places': { sources: ['gs_places'] },   // (pass 445) Gust Strait's stone places: bollards, lock gates, toll booths (harbour.pieces)
  'hushfall-foes': { sources: ['hf_echo', 'hf_timekeeper', 'hf_dog', 'hf_carillon'] },   // (pass 395) Hushfall's own foes (tools/blender/hookrock_kit.py)
  'wreckthrone-foes': { sources: ['wt_deckhand', 'wt_topman', 'wt_elder', 'wt_surgeon'] },   // (pass 436) the Wreck Throne's own foes (tools/blender/hookrock_kit.py)
  'starspire-places': { sources: ['ss_places'] },   // (pass 447) Starspire's lighthouse, observatory, arches, statues and prisms, placed by harbour.pieces
  'starspire-foes': { sources: ['ss_glassling', 'ss_flicker', 'ss_sentinel', 'ss_lamplighter'] },   // (pass 447) Starspire's reflections (tools/blender/starspire_kit.py)
  'frostgate-foes': { sources: ['fg_marine', 'fg_drummer', 'fg_skater', 'fg_drummajor'] },   // (pass 431) Frostgate's own foes (tools/blender/frostgate_kit.py)
  'confettikey-foes': { sources: ['ck_reveller', 'ck_tumbler', 'ck_stilt', 'ck_giant'] },   // (pass 440) Confetti Key's own foes (tools/blender/confettikey_kit.py)
  'emberisle-foes': { sources: ['ei_walker', 'ei_sprite', 'ei_bearer', 'ei_keeper'] },   // (pass 437) Ember Isle's own foes (tools/blender/hookrock_kit.py)
  'brassdeep-places': { sources: ['bd_places'] },   // (pass 446) Brassdeep's pumps, shacks, drowned spires, cranes and diving bells, placed by harbour.pieces
  'frostgate-places': { sources: ['fg_places'] },   // (pass 459) Frostgate's barracks, parapets, scarp, sentry turrets, gatehouse, guns, flags, pack ice and stores (harbour.pieces)
  'wreckthrone-places': { sources: ['wt_places'] },   // (pass 459) the Wreck Throne's deck furniture, stern houses and Aldric's throne (harbour.pieces)
  'brassdeep-foes': { sources: ['bd_mudlark', 'bd_bellhead', 'bd_tender', 'bd_craneman', 'bd_ironlung'] },   // (pass 446) Brassdeep's own foes (tools/blender/brassdeep_kit.py)
  'stormhold-places': { sources: ['sh_places'] },   // (pass 441) Stormhold's stilt houses, drying racks and lighthouse, placed by harbour.pieces
  'stormhold-foes': { sources: ['sh_flenser', 'sh_whaler', 'sh_gull', 'sh_stormwife', 'sh_brother'] },   // (pass 441) Stormhold's own foes (tools/blender/stormhold_kit.py)
  'bellbrawl-foes': { sources: ['bb_challenger', 'bb_kicker', 'bb_heavy', 'bb_cannonball'] },   // (pass 444) Bellbrawl's own foes (tools/blender/bellbrawl_kit.py)
  'bellbrawl-places': { sources: ['bb_places'] },   // (pass 444) Bellbrawl's lantern poles, stalls, stoves, pavilion, drum and bell gantry, placed by harbour.pieces
  'mosshorn-foes': { sources: ['mh_crew', 'mh_barrelback', 'mh_capman', 'mh_yearling'] },   // (pass 396) Mosshorn's own foes (on tools/blender/hookrock_kit.py)
  'corvel-kinds': { sources: ['cv_thug', 'cv_hauler'] },   // (pass 413) Corvel's foes for freeflow: the Dock Thug (crowd) and the Anchor Hauler (the door Brute's replacement)
  'guststrait-foes': { sources: ['gs_clerk', 'gs_stilt', 'gs_kite', 'gs_vane'] },   // (pass 432) Gust Strait's own foes (tools/blender/gs_kit.py)
  'aurel-foes': { sources: ['au_hireling', 'au_guard', 'au_merchant', 'au_dancer', 'au_mint'] },   // (pass 433) Aurel's own foes (tools/blender/hookrock_kit.py)
  'young-pirate': { sources: ['young_pirate'] },   // the player, the young pirate (pass 246, PLAN S4: the world card's figure)
  'bellwarden': { sources: ['bellwarden'] },
  'giant': { sources: ['giant'] },
  'aldric': { sources: ['aldric'] },
  'ostrey': { sources: ['ostrey'] },
  'castellans': { sources: ['castellans'] },
  'ringer': { sources: ['ringer'] },
  'hollis': { sources: ['hollis'] },
  'oswin': { sources: ['oswin'] },
  'agathe': { sources: ['agathe'] },
  'kindling-tree': { sources: ['kindling_tree'] },
  'kings-blade': { sources: ['kings_blade'] },
  'vesper': { sources: ['vesper'] },
  'hound': { sources: ['hound'] },
  'guardian': { sources: ['guardian'] },
  'lancer-of-ash': { sources: ['lancer_of_ash'] },
  'cinder-fox': { sources: ['cinder_fox'] },
  'lantern-spirit': { sources: ['lantern_spirit'] },
  'ink-crows': { sources: ['ink_crows'] },
  'bone-archer': { sources: ['bone_archer'] },
  'thunder-hawk': { sources: ['thunder_hawk'] },
  'night-owl': { sources: ['night_owl'] },
  'ronin-shade': { sources: ['ronin_shade'] },
  'mire-serpent': { sources: ['mire_serpent'] },
  'ember-twin': { sources: ['ember_twin'] },
  'shade-clone': { sources: ['shade_clone'] },
  'puppet-knight': { sources: ['puppet_knight'] },
  'ash-bear': { sources: ['ash_bear'] },
  'glass-mantis': { sources: ['glass_mantis'] },
  'ice-lotus': { sources: ['ice_lotus'] },
  'cataclysm-slabs': { sources: ['cataclysm_slabs'] },
  'great-wave': { sources: ['great_wave'] },
  'sky-blade': { sources: ['sky_blade'] },
  'phoenix': { sources: ['phoenix'] },
  'colossus': { sources: ['colossus'] },
  'ash-legion': { sources: ['ash_legion'] },
  'seven-founder': { sources: ['seven_founder'] },
  'ghost-bell': { sources: ['ghost_bell'] },
  'arena-ruins': { sources: ['arena_ruins'] },
  'fountain': { sources: ['fountain'] },
  'town-bits': { sources: ['town_bits'] },
  'castle-bits': { sources: ['castle_bits'] },
  'beach-wreck': { sources: ['beach_wreck'] },   // (pass 347) Corvel's beach: the wreck on the shore and the raiders' boats
  'straw-dummy': { sources: ['straw_dummy'] },   // the Gull Rock yard's straw dummies (pass 315, js/levels/gull-rock.js)
};

function readGlb(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a GLB`);
  const jsonLen = b.readUInt32LE(12), json = JSON.parse(b.toString('utf8', 20, 20 + jsonLen));
  return { json, bin: b.subarray(20 + jsonLen + 8) };
}
const COMPONENT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function accessor({ json, bin }, i) {
  const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = COMPONENT[a.componentType], n = a.count * SIZE[a.type];
  const at = (v.byteOffset || 0) + (a.byteOffset || 0), out = new T(n), step = T.BYTES_PER_ELEMENT;
  const view = new DataView(bin.buffer, bin.byteOffset + at, n * step);
  for (let k = 0; k < n; k++) out[k] = step === 4 ? (T === Float32Array ? view.getFloat32(k * 4, true) : view.getUint32(k * 4, true)) : step === 2 ? view.getUint16(k * 2, true) : view.getUint8(k);
  return out;
}
const b64 = typed => Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength).toString('base64');
const round = v => Math.round(v * 1e4) / 1e4;
function pack(glb, prim) {
  const pos = accessor(glb, prim.attributes.POSITION), nor = accessor(glb, prim.attributes.NORMAL), idx = accessor(glb, prim.indices);
  const n = pos.length / 3, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n * 3; i++) { const k = i % 3; min[k] = Math.min(min[k], pos[i]); max[k] = Math.max(max[k], pos[i]); }
  const span = max.map((v, k) => Math.max(v - min[k], 1e-6)), p = new Int16Array(n * 3), q = new Int8Array(n * 3);
  for (let i = 0; i < n * 3; i++) { const k = i % 3; p[i] = Math.round((pos[i] - min[k]) / span[k] * 65534 - 32767); q[i] = Math.round(nor[i] * 127); }
  const out = { min: min.map(round), span: span.map(round), n, p: b64(p), q: b64(q) };
  out.i = b64(n > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx)); out.wide = n > 65535 ? 1 : undefined;
  const uvName = prim.attributes.TEXCOORD_0;
  if (uvName !== undefined && glb.keepUv) {
    const uv = accessor(glb, uvName), t = new Uint16Array(n * 2);
    // glTF's v runs down the image; 0..65535 over the unit square
    for (let i = 0; i < n; i++) { t[i * 2] = Math.round(uv[i * 2] * 65535); t[i * 2 + 1] = Math.round((1 - uv[i * 2 + 1]) * 65535); }
    out.t = b64(t);
  }
  return out;
}
function packFile(file, { sources, places }) {
  const meshes = {};
  for (const stem of sources) {
    const glb = readGlb(path.join(SRC, `${stem}.glb`));
    for (const node of glb.json.nodes) {
      if (node.mesh === undefined) continue;
      if (node.translation || node.rotation || node.scale) throw new Error(`${stem}/${node.name}: transforms must be applied before export`);
      const prims = glb.json.meshes[node.mesh].primitives;
      if (prims.length !== 1) throw new Error(`${stem}/${node.name}: one material per object`);
      glb.keepUv = node.name === 'church__icons';
      if (node.name in meshes) throw new Error(`${stem}/${node.name}: a mesh of that name is already in ${file}`);
      meshes[node.name] = pack(glb, prims[0]);
    }
  }
  // All files fill one BAKED table, so a name another file already packed would silently replace that mesh.
  for (const other of Object.keys(FILES)) {
    const at = path.join(ROOT, 'js/baked', `${other}.js`);
    if (other === file || !fs.existsSync(at)) continue;
    for (const [, name] of fs.readFileSync(at, 'utf8').matchAll(/^ {2}"([^"]+)": \{/gm))
      if (name in meshes) throw new Error(`${file}: mesh "${name}" is already packed in js/baked/${other}.js`);
  }
  const body = Object.entries(meshes).map(([k, m]) => `  ${JSON.stringify(k)}: ${JSON.stringify(m)},`).join('\n');
  // Several files fill one table, so it is a `var` (declared again by each) and never a `const`.
  let text = `'use strict';\n// Generated by tools/pack-baked.cjs from tools/blender/out/: do not edit. Decoded by js/baked.js.\nvar BAKED = BAKED || {};\nObject.assign(BAKED, {\n${body}\n});\n`;
  if (places) text += `const BAKED_PLACES = ${JSON.stringify(JSON.parse(fs.readFileSync(path.join(SRC, places), 'utf8')))};\n`;
  const out = path.join(ROOT, 'js/baked', `${file}.js`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, text);
  console.log(`${path.relative(ROOT, out)}: ${(text.length / 1024 / 1024).toFixed(2)} MB, ${Object.keys(meshes).length} meshes`);
}
const pick = process.argv.slice(2);
for (const name of pick.length ? pick : Object.keys(FILES)) {
  if (!FILES[name]) throw new Error(`Unknown baked file "${name}". Known: ${Object.keys(FILES).join(', ')}.`);
  packFile(name, FILES[name]);
}
