import { GLSL3, ShaderMaterial, DoubleSide } from 'three'
import { inkUniforms, LAMPS } from './ink.ts'

/** Black water: it has no colour of its own, only the lamps lying on it as broken bands. Where it stands upright, it falls. */
export const waterMaterial = (): ShaderMaterial => new ShaderMaterial({
  glslVersion: GLSL3, side: DoubleSide, uniforms: { ...inkUniforms },
  vertexShader: /* glsl */ `
    varying vec3 vWorld, vNormalW;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    precision highp float;
    layout(location = 0) out vec4 outColor;
    layout(location = 1) out vec4 gInfo;
    uniform vec3 uMoon, uShade, uFog, uMoonDir;
    uniform vec4 uFogRange;
    uniform vec4 uLampAt[${LAMPS}];
    uniform vec3 uLampColor[${LAMPS}];
    uniform float uTime;
    varying vec3 vWorld, vNormalW;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec3 toEye = cameraPosition - vWorld;
      float far = length(toEye);
      vec3 eye = toEye / far, c;
      if (abs(vNormalW.y) > 0.75) {
        vec2 p = vWorld.xz;
        float a = noise(p * 1.3 + vec2(uTime * 0.35, uTime * 0.2)), b = noise(p * 1.7 - vec2(uTime * 0.25, -uTime * 0.3) + 9.0);
        // Calmer far away, where a pixel holds many waves.
        float rough = 0.16 / (1.0 + far * 0.06);
        vec3 n = normalize(vec3((a - 0.5) * rough, 1.0, (b - 0.5) * rough));
        vec3 ray = reflect(-eye, n);
        float edge = pow(1.0 - max(0.0, dot(n, eye)), 3.0);
        c = uShade * 0.16 + uMoon * 0.035 * edge;
        // Thin lines where two swells meet.
        c += uMoon * 0.07 * step(0.485, 0.5 - abs(a - b)) * (1.0 - smoothstep(10.0, 30.0, far));
        for (int i = 0; i < ${LAMPS}; i++) {
          vec3 v = uLampAt[i].xyz - vWorld;
          float along = max(0.0, dot(v, ray)), off = length(v - ray * along), d = length(v);
          float seen = 1.0 - smoothstep(18.0, 40.0, far + d);
          c += uLampColor[i] * seen * (step(off, 0.28) * 0.75 + step(off, 0.75) * 0.16 + step(off, 1.7) * 0.05);
          float k = max(0.0, 1.0 - d / uLampAt[i].w);
          c += uLampColor[i] * (smoothstep(0.1, 0.13, k * k) * 0.035 + smoothstep(0.42, 0.46, k * k) * 0.06);
        }
        gInfo = vec4((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * 0.5 + 0.5, 0.5);
      } else {
        float along = vWorld.x + vWorld.z * 0.8;
        float run = noise(vec2(along * 5.0, vWorld.y * 0.7 + uTime * 4.2)) * 0.6 + noise(vec2(along * 13.0, vWorld.y * 1.4 + uTime * 6.0)) * 0.4;
        c = mix(uShade * 0.5, uMoon * 0.32, step(0.52, run));
        c += uMoon * 0.3 * step(0.7, run);
        gInfo = vec4((viewMatrix * vec4(vNormalW, 0.0)).xyz * 0.5 + 0.5, 0.5);
      }
      c = mix(c, uFog, smoothstep(uFogRange.x, uFogRange.y, far));
      outColor = vec4(sqrt(max(c, 0.0)), 1.0);
    }`,
})
