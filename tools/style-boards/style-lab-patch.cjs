'use strict';
// The page's copy of js/style-lab.js, extended for the style boards (tools/style-boards.cjs) and nothing else: the game's
// file is untouched. Each addition is a field a style opts into, so a style without them draws exactly as before:
//   rimBody: { from, soft, mix, white, lift }   a hard rim light on modelled bodies (ART_BODY), on the sun's side only:
//            where the surface turns from the eye past `from` (1 - n.v), the body's own colour lifted by `lift` plus
//            `white`, blended in by `mix`. In the bodies' material, so it costs a few instructions and no pass.
//   post.inkRgb: [r, g, b]  the ink multiplies what it crosses by this colour (coloured line art) instead of `ink.color`;
//   post.inkSat: n          and its saturation is pushed by n.
//   post.manga: { cell, paperAt, inkAt, paper, ink, spots: [[hue, [r, g, b]]], spotWidth, spotSat, spotShade, spotShadeAt }
//            the picture as a printed manga page: by its light, paper above `paperAt`, solid ink below `inkAt`, and dot
//            screentone between (dots `cell` px apart, 45 degrees); colours within `spotWidth` of a spot's hue and above
//            `spotSat` saturation keep that spot colour (its shadow `spotShade` darker under the dots).
//   post.hitFx: { lines, width, inner, color, cut, ink, paper }   a hit's marks, off until a hit sets its uniforms:
//            radial speed lines toward a focus (uSpeed), the impact frame in two tones split at `cut` of the light
//            before any manga page (uImpact; `ink` below the cut, `paper` above), and a
//            print shift of the red and blue (uShift px).
// The anchors below are js/style-lab.js's own lines; when one is missing the tool stops with the name of the anchor.
const body = fn => { const s = fn.toString(); return s.slice(s.indexOf('{') + 1, s.lastIndexOf('}')); };

// Pasted into style-lab's IIFE after `const v3 = ...`: never run in Node, only stringified.
function helpers() {
  // ---- style boards (tools/style-boards/style-lab-patch.cjs) ----
  const artRim = S => { const R = S.rimBody; if (!R) return ''; return `
#if defined( ART_BODY ) && ( defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG ) ) && NUM_DIR_LIGHTS > 0
{
  vec3 artN = normalize(geometryNormal);
  float artNv = 1.0 - clamp(dot(artN, normalize(geometryViewDir)), 0.0, 1.0);
  float artSide = dot(artN, directionalLights[0].direction);
  float artRim = smoothstep(${f(R.from)}, ${f(R.from + R.soft)}, artNv) * smoothstep(-0.05, 0.25, artSide);
  outgoingLight = mix(outgoingLight, diffuseColor.rgb * ${f(R.lift)} + vec3(${f(R.white)}), artRim * ${f(R.mix)});
}
#endif
`; };
  const extDefines = (P, d) => {
    if (P.inkRgb) d.INK_RGB = v3(P.inkRgb);
    if (P.inkSat) d.INK_SAT = f(P.inkSat);
    if (P.manga) { const M = P.manga; Object.assign(d, { MANGA: '', TONE_CELL: f(M.cell), PAPER_AT: f(M.paperAt), INKY_AT: f(M.inkAt), PAPER: v3(M.paper), INKC: v3(M.ink),
      SPOT_W: f(M.spotWidth), SPOT_SAT: f(M.spotSat) }); }
    if (P.hitFx) { const X = P.hitFx; Object.assign(d, { HITFX: '', SPEED_N: f(X.lines), SPEED_W: f(X.width), SPEED_IN: f(X.inner), SPEED_COL: v3(X.color),
      IMPACT_CUT: f(X.cut), IMPACT_INK: v3(X.ink), IMPACT_PAPER: v3(X.paper) }); }
  };
  const extUniforms = () => ({ uFocus: { value: new THREE.Vector2(0.5, 0.5) }, uSpeed: { value: 0 }, uImpact: { value: 0 }, uShift: { value: 0 } });
  const EXT_DECL = 'uniform vec2 uFocus; uniform float uSpeed, uImpact, uShift;';
  const EXT_SHIFT = `
#ifdef HITFX
  if (uShift > 0.0) { c.r = texture2D(tColor, uv + vec2(uShift, 0.0) * uPx).r; c.b = texture2D(tColor, uv - vec2(uShift, uShift * 0.6) * uPx).b; }
#endif`;
  const EXT_INK = `
#ifdef INK_RGB
  vec3 inkC = c * INK_RGB;
#else
  vec3 inkC = c * INK_COLOR;
#endif
#ifdef INK_SAT
  { float il = dot(inkC, vec3(0.2126, 0.7152, 0.0722)); inkC = max(mix(vec3(il), inkC, INK_SAT), 0.0); }
#endif
  c = mix(c, inkC, ink * (1.0 - smoothstep(INK_FADE * 0.6, INK_FADE, z)));`;
  const extAfter = P => {
    // the impact frame splits by the light before the manga page's dots (they would split pixel by pixel)
    let s = P.hitFx ? `
  float impactL = dot(c, vec3(0.2126, 0.7152, 0.0722)); impactL = impactL / (1.0 + impactL);` : '';
    if (P.manga) { const M = P.manga; s += `
  {
    float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), chroma = mx - mn, hue = 0.0;
    if (chroma > 1e-4) {
      if (mx == c.r) hue = mod((c.g - c.b) / chroma, 6.0); else if (mx == c.g) hue = (c.b - c.r) / chroma + 2.0; else hue = (c.r - c.g) / chroma + 4.0;
      hue /= 6.0;
    }
    float sat = chroma / max(mx, 1e-4), t = dot(c, vec3(0.2126, 0.7152, 0.0722)); t = t / (1.0 + t);
    vec2 tp = mat2(0.7071, 0.7071, -0.7071, 0.7071) * (vUv / uPx) / TONE_CELL;
    float cover = clamp((PAPER_AT - t) / (PAPER_AT - INKY_AT), 0.0, 1.0);
    float dr = sqrt(cover) * 0.62, dd = length(fract(tp) - 0.5);
    float dots = 1.0 - smoothstep(dr - 0.07, dr + 0.07, dd);
    float inkAmt = t <= INKY_AT ? 1.0 : (t >= PAPER_AT ? 0.0 : dots);
    vec3 tone = mix(PAPER, INKC, inkAmt);
    float best = 0.0; vec3 spot = vec3(0.0);
    ${M.spots.map(([h, color]) => `{ float hd = abs(fract(hue - ${f(h)} + 0.5) - 0.5);
      float w = (1.0 - smoothstep(SPOT_W, SPOT_W + 0.03, hd)) * smoothstep(SPOT_SAT, SPOT_SAT + 0.12, sat) * step(INKY_AT, t);
      if (w > best) { best = w; spot = ${v3(color)}; } }`).join('\n    ')}
    vec3 spotC = mix(spot, spot * ${f(M.spotShade)}, clamp(step(t, ${f(M.spotShadeAt)}) * dots, 0.0, 1.0));
    c = mix(tone, spotC, best);
  }`; }
    if (P.hitFx) s += `
  if (uSpeed > 0.0 || uImpact > 0.0) {
    vec2 hd = (vUv - uFocus) * vec2(uPx.y / uPx.x, 1.0);
    float ang = atan(hd.y, hd.x) / 6.2831853 + 0.5, rad = length(hd);
    float k = floor(ang * SPEED_N), hh = fract(sin(k * 91.7 + 3.1) * 43758.5453), a = fract(ang * SPEED_N);
    float wid = SPEED_W * (0.35 + 0.65 * hh);
    float line = (1.0 - smoothstep(wid, wid + 0.1, abs(a - 0.5) * 2.0)) * smoothstep(SPEED_IN + hh * 0.22, SPEED_IN + hh * 0.22 + 0.1, rad) * step(0.22, hh);
    c = mix(c, mix(IMPACT_INK, IMPACT_PAPER, step(IMPACT_CUT, impactL)), uImpact);
    c = mix(c, mix(SPEED_COL, IMPACT_INK, uImpact * step(IMPACT_CUT, impactL)), line * uSpeed);
  }`;
    return s;
  };
}

const EDITS = [
  ['helpers', 'const v3 = a => `vec3(${a.map(f).join(\', \')})`;', s => s + '\n' + body(helpers)],
  ['rim', '#endif\n` + THREE.ShaderChunk.opaque_fragment;', () => '#endif\n${artRim(S)}` + THREE.ShaderChunk.opaque_fragment;'],
  ['defines', 'if (P.tint) defines.TINT = v3(P.tint);', s => s + ' extDefines(P, defines);'],
  ['uniforms', 'uNear: { value: 0.1 }, uFar: { value: 200 } },', () => 'uNear: { value: 0.1 }, uFar: { value: 200 }, ...extUniforms() },'],
  ['declarations', 'uniform float uNear, uFar; varying vec2 vUv;', s => s + '\n${EXT_DECL}'],
  ['shift', '  vec3 c = texture2D(tColor, uv).rgb;\n#endif', () => '  vec3 c = texture2D(tColor, uv).rgb;\n${EXT_SHIFT}\n#endif'],
  ['ink', '  c = mix(c, c * INK_COLOR, ink * (1.0 - smoothstep(INK_FADE * 0.6, INK_FADE, z)));', () => '${EXT_INK}'],
  ['after', '  c = max(mix(vec3(l), c, SAT), 0.0);', s => s + '\n${extAfter(P)}'],
];

function patchStyleLab(src) {
  src = src.replace(/\r\n/g, '\n');
  for (const [name, anchor, make] of EDITS) {
    const at = src.indexOf(anchor);
    if (at < 0 || src.indexOf(anchor, at + 1) >= 0) throw new Error(`style-lab-patch: anchor "${name}" not found once in js/style-lab.js`);
    src = src.slice(0, at) + make(anchor) + src.slice(at + anchor.length);
  }
  return src;
}
module.exports = { patchStyleLab };
