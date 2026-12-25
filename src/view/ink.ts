import {
  Color, DoubleSide, FrontSide, GLSL3, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, Vector4, type IUniform,
} from 'three'

/** How many lamps (small coloured lights) the picture has. The nearest to the player are used. */
export const LAMPS = 6

/** Shared by every ink material, so one write changes the whole picture. Each floor's are in themes.ts. */
export const inkUniforms = {
  uMoonDir: { value: new Vector3(0, 1, 0) },
  uMoon: { value: new Color() },
  uShade: { value: new Color() },
  uFog: { value: new Color() },
  uPit: { value: new Color() },
  /** 1 under the open night, 0 under a roof. */
  uSky: { value: 1 },
  uMotes: { value: new Color() },
  /** x, y: where distance fog starts and ends. z: the height where the pit's glow starts. w: its depth. */
  uFogRange: { value: new Vector4() },
  /** xyz: place, w: reach. */
  uLampAt: { value: Array.from({ length: LAMPS }, () => new Vector4(0, -999, 0, 1)) },
  uLampColor: { value: Array.from({ length: LAMPS }, () => new Color(0, 0, 0)) },
  /** Where the player's chest is: what must never be hidden. */
  uSubject: { value: new Vector3(0, -999, 0) },
  uTime: { value: 0 },
  /** How strong flashes of light are: 1, or less for someone who asked. */
  uFlashing: { value: 1 },
}

const vertex = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
varying vec4 vPaint;
varying vec3 vNormalV;
varying vec3 vWorld;
void main() {
  vPaint = color;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  vNormalV = transformedNormal;
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
}`

/**
 * The look: one hard moon, black shade, lamps in two flat bands, and paint that says by its alpha how closed-in a spot
 * is (from the Blender bake). Alpha 1 is paint that glows by itself. The second output feeds the ink lines.
 */
const fragment = /* glsl */ `
precision highp float;
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 gInfo;
uniform vec3 uMoonDir, uMoon, uShade, uFog, uPit, uSubject;
uniform vec4 uFogRange;
uniform vec4 uLampAt[${LAMPS}];
uniform vec3 uLampColor[${LAMPS}];
uniform float uRim, uId, uGlow, uOmen, uFlashing;
uniform vec4 uFlash, uDye, uGhost;
uniform vec3 uTint;
const vec3 OMEN = vec3(1.0, 0.07, 0.03);
varying vec4 vPaint;
varying vec3 vNormalV;
varying vec3 vWorld;
void main() {
  vec3 nv = normalize(vNormalV) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 n = inverseTransformDirection(nv, viewMatrix);
  vec3 toEye = cameraPosition - vWorld;
  float far = length(toEye);
  if (uRim < 0.5) {
    // Stone between the eye and the player, or right before the eye, thins out in a fine weave. What they walk on does not.
    vec3 line = uSubject - cameraPosition;
    float k = clamp(-dot(toEye, line) / dot(line, line), 0.0, 1.0);
    float off = length(cameraPosition + line * k - vWorld);
    float gone = max(1.0 - smoothstep(2.2, 3.6, far), (1.0 - smoothstep(0.8, 1.5, off)) * step(k, 0.86) * step(n.y, 0.7));
    ivec2 p = ivec2(gl_FragCoord.xy) & 3;
    float weave = (float((p.x ^ p.y) * 4 + p.y * 2 + (p.x & 1)) + 0.5) / 20.0;
    if (gone > weave || (gone > 0.0 && !gl_FrontFacing)) discard;
  }
  if (uGhost.a >= 0.0) {
    // An echo: one colour, solid at its outline and in what glows, thin in between.
    float rim = 1.0 - abs(dot(n, toEye / far)), lit = step(0.97, vPaint.a);
    ivec2 q = ivec2(gl_FragCoord.xy) & 3;
    if ((float((q.x ^ q.y) * 4 + q.y * 2 + (q.x & 1)) + 0.5) / 20.0 > uGhost.a * max(lit, 0.36 + 0.8 * smoothstep(0.3, 0.75, rim))) discard;
    outColor = vec4(sqrt(mix(uGhost.rgb, OMEN, uOmen) * max(lit, 0.3 + 0.7 * smoothstep(0.4, 0.8, rim))), 1.0);
    gInfo = vec4(nv * 0.5 + 0.5, uId);
    return;
  }
  vec3 paint = vPaint.rgb;
  // A teammate's red cloth takes their own colour.
  if (uDye.a > 0.5 && paint.r > 2.2 * max(paint.g, paint.b)) paint = uDye.rgb * paint.r * 1.4;
  paint *= uTint;
  float open = min(1.0, vPaint.a / 0.9);
  vec3 c;
  if (vPaint.a > 0.97) {
    c = paint * uGlow;
  } else {
    float shadow = 1.0;
    #if NUM_DIR_LIGHT_SHADOWS > 0
      shadow = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity,
        directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
    #endif
    float facing = dot(n, uMoonDir);
    float lit = smoothstep(0.02, 0.09, facing) * smoothstep(0.35, 0.65, shadow);
    float close = smoothstep(0.25, 0.75, open);
    c = paint * (uShade * (0.35 + 0.9 * close) * (0.8 + 0.35 * n.y) + uMoon * lit * mix(0.25, 1.0, close));
    for (int i = 0; i < ${LAMPS}; i++) {
      vec3 v = uLampAt[i].xyz - vWorld;
      float d = length(v);
      float k = max(0.0, 1.0 - d / uLampAt[i].w);
      k *= k * (0.35 + 0.65 * max(0.0, dot(n, v / max(d, 0.001))));
      c += paint * uLampColor[i] * (smoothstep(0.03, 0.05, k) * 0.28 + smoothstep(0.16, 0.19, k) * 0.32 + smoothstep(0.42, 0.46, k) * 0.4) * mix(0.35, 1.0, close);
    }
    float edge = 1.0 - max(0.0, dot(n, toEye / far));
    c += uMoon * uRim * smoothstep(0.6, 0.66, edge) * smoothstep(-0.35, 0.1, facing) * (0.25 + paint);
  }
  // What cannot be guarded is red until it has landed: all that glows, and the outline of the rest.
  if (uOmen > 0.0) c = mix(c, OMEN, uOmen * max(step(0.97, vPaint.a), 0.15 + 0.75 * smoothstep(0.45, 0.7, 1.0 - max(0.0, dot(n, toEye / far)))));
  c = mix(c, uFlash.rgb, uFlash.a * uFlashing);
  float deep = clamp((uFogRange.z - vWorld.y) / uFogRange.w, 0.0, 1.0);
  c = mix(c, uPit * (0.25 + deep), deep * 0.85);
  c = mix(c, uFog, smoothstep(uFogRange.x, uFogRange.y, far));
  // Square root: the dark end keeps its steps in 8 bits. The final pass squares it again.
  outColor = vec4(sqrt(max(c, 0.0)), 1.0);
  gInfo = vec4(nv * 0.5 + 0.5, uId);
}`

export interface InkMaterial extends ShaderMaterial {
  uniforms: Record<string, IUniform>
}

let ids = 0

/** `rim`: how strongly the moon catches the outline (characters 1, stone 0). */
export function inkMaterial(options: { rim?: number; glow?: number; doubleSided?: boolean } = {}): InkMaterial {
  const uniforms: Record<string, IUniform> = UniformsUtils.merge([UniformsLib.lights, {
    uRim: { value: options.rim ?? 0 }, uGlow: { value: options.glow ?? 1.6 }, uId: { value: ((ids++ * 37) % 251 + 2) / 255 },
    uFlash: { value: new Vector4(1, 1, 1, 0) }, uDye: { value: new Vector4(0, 0, 0, 0) },
    // Multiplies the paint of a kind that wears another's body.
    uTint: { value: new Vector3(1, 1, 1) },
    uOmen: { value: 0 },
    // An echo's colour and how much of it is there; below 0 is a body of flesh and stone.
    uGhost: { value: new Vector4(0, 0, 0, -1) },
  }])
  return new ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, uniforms: Object.assign(uniforms, inkUniforms),
    lights: true, vertexColors: true, glslVersion: GLSL3, side: options.doubleSided ? DoubleSide : FrontSide,
  }) as InkMaterial
}
