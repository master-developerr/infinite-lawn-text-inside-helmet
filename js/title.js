// MEDIA HUES, a stack of fat bell-bottom letters hanging in the sky behind the glass: a bright face, then a waving rainbow of itself trailing off into the clouds.
// It is worked out along each line of sight, so it has true depth, and the camera can fly straight through it.
import { hx, PAL } from './common.js';
export const LAYERS = 15, FRONT = 0.016, STEP = 0.0125;                        // metres behind the glass
export const TITLE = /* glsl */`
uniform sampler2D tTitle; uniform vec3 uVisor, uVisX, uVisY, uVisZ; uniform float uTitle, uFine;
float shape(vec2 m) { vec2 q = m / vec2(0.131, 0.080) * 0.5 + 0.5; if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0) return 0.010; return (textureLod(tTitle, q, 0.0).r * 2.0 - 1.0) * 0.010; }
float smoothShape(vec2 m) { const vec2 T = vec2(0.262, 0.160) / vec2(1048.0, 640.0); return 0.25 * (shape(m + T * vec2(1.1, 0.4)) + shape(m + T * vec2(-0.4, 1.1)) + shape(m + T * vec2(-1.1, -0.4)) + shape(m + T * vec2(0.4, -1.1))); }       // close up: no steps in the outline
// rgb = colour, a = how much of the sky it hides. ro, rd in the world; px = size of a picture point per metre of distance
vec4 title(vec3 ro, vec3 rd, float px) {
  vec3 o = vec3(dot(ro - uVisor, uVisX), dot(ro - uVisor, uVisY), dot(ro - uVisor, uVisZ)), d = vec3(dot(rd, uVisX), dot(rd, uVisY), dot(rd, uVisZ)); if (d.z > -0.05 || uTitle <= 0.0) return vec4(0.0); vec2 s = d.xy / -d.z; vec3 sum = vec3(0.0); float left = 1.0, over = 0.010, t = uTime;
  for (int i = 0; i < ${LAYERS}; i++) { float k = float(i), depth = o.z + ${FRONT.toFixed(4)} + k * ${STEP.toFixed(4)}; if (depth < 0.003) continue; vec2 m = o.xy + s * depth; float r = k / ${(LAYERS - 1).toFixed(1)};
    m -= vec2(0.020 * sin(t * 0.62 - r * 3.4) * r, (0.013 * sin(t * 0.47 - r * 2.6 + 1.0) - 0.030) * r); m.y -= 0.0016 * sin(m.x * 34.0 - t * 1.7 + r * 2.0); m /= 1.0 + 0.010 * sin(t * 0.9 - r * 4.0);
    float w = max(depth * px, 0.00012), e = w < 0.00030 ? smoothShape(m) : shape(m), a = smoothstep(w, -w, e), near = smoothstep(0.003, 0.030, depth); vec3 c;
    if (i == 0) { // the face: warm cream, an ink edge, a tomato line and a gold line running inside; a shine sweeps over it now and then
      float in_ = -e, line = smoothstep(w, -w, abs(in_ - 0.0046) - 0.00075), gold = smoothstep(w, -w, abs(in_ - 0.0070) - 0.00060), thin = smoothstep(0.0010, 0.0004, w), sweep = exp(-pow((m.x + m.y * 0.5) * 14.0 - (fract(t * 0.11) * 14.0 - 5.0), 2.0)); c = mix(vec3(1.02, 0.86, 0.62), vec3(1.10, 1.02, 0.86), smoothstep(-0.07, 0.05, m.y)); c = mix(c, hues(2.0) * 1.15, line * thin); c = mix(c, hues(0.0) * 1.2, gold * thin); c = mix(c, ${hx(PAL.ink)} * 0.8, smoothstep(w, -w, in_ - 0.0011) * smoothstep(0.0016, 0.0006, w)); c += sweep * vec3(0.55, 0.42, 0.24);
    } else { float b = (k - 1.0) / ${((LAYERS - 1) / 5).toFixed(3)}, n = floor(b); c = n > 3.5 ? ${hx(PAL.teal)} * 1.15 : hues(n) * 1.12; c *= 0.86 + 0.22 * fract(b); c *= mix(0.42, 1.0, smoothstep(-0.0005, 0.0042, over)); c += c * 0.5 * smoothstep(0.0012 + w, 0.0, abs(e)) * uFine; float far = smoothstep(0.80, 1.0, r); c = mix(c, vec3(0.62, 0.78, 0.95), far * 0.45); a *= 1.0 - far * 0.75; }
    a *= near * uTitle; sum += left * a * c; left *= 1.0 - a; over = min(over, e); if (left < 0.01) break; }
  float glow = exp(-max(over, 0.0) * 420.0) * 0.16 * left * uTitle * smoothstep(-0.01, 0.03, o.z + ${FRONT.toFixed(4)}); return vec4(sum + vec3(1.0, 0.62, 0.30) * glow, 1.0 - left); }`;
