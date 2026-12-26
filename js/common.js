// Light, wind and the lie of the lawn, shared by every shader. Metres; x = right on screen, y = up out of the lawn, z = down the screen.
import * as THREE from 'three';
export const hx = (s) => { const c = new THREE.Color('#' + s); return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`; };      // sRGB hex -> linear GLSL
export const PAL = { cream: 'f4e6c8', gold: 'f3b033', orange: 'ee7a28', red: 'd9452f', rose: 'b0345c', teal: '2f8c8a', ink: '2a1a22' };
export const SUN = new THREE.Vector3(0.50, 0.68, -0.54).normalize(), REACH = 1.5;                                                    // everything happens within 1.5 m of his belt
export const shared = {
  uTime: { value: 0 }, uSun: { value: SUN }, uSunCol: { value: new THREE.Color(2.02, 1.60, 1.14) }, tNoise: { value: null }, tPuff: { value: null }, tSky: { value: null }, tMask: { value: null }, tPath: { value: null }, tSway: { value: null },
  tShadow: { value: null }, uShadow: { value: new THREE.Matrix4() }, uShadowPx: { value: 1 / 2048 }, uPool: { value: new THREE.Vector4(-1.17, 0.62, 0.30, 0.055) },      // x, z, radius, water level
  uFlow: { value: 1 }, uClip: { value: -9 },
  tTitle: { value: null }, uVisor: { value: new THREE.Vector3() }, uVisX: { value: new THREE.Vector3(1, 0, 0) }, uVisY: { value: new THREE.Vector3(0, 0, -1) }, uVisZ: { value: new THREE.Vector3(0, 1, 0) }, uTitle: { value: 1 }, uFine: { value: 1 }, uPx: { value: 0.0007 },
};
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
uniform float uTime, uShadowPx, uFlow, uClip; uniform vec3 uSun, uSunCol; uniform vec4 uPool; uniform sampler2D tNoise, tShadow, tSky, tMask, tPath, tSway; uniform mat4 uShadow;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 safe(vec3 c) { float s = c.x + c.y + c.z; return s >= 0.0 && s < 1000.0 ? min(c, vec3(9.0)) : vec3(0.05); }
float sat(float x) { return clamp(x, 0.0, 1.0); }
vec2 lay(vec2 p) { return p / ${(2 * REACH).toFixed(3)} + 0.5; }
// under = height of the lowest thing above this spot, shut = how much of the sky it hides, xy = which way is out
struct Mask { float under, shut; vec2 away; }; Mask mask(vec2 p) { vec4 m = textureLod(tMask, lay(p), 0.0); return Mask(m.x * 0.25, m.y, m.zw * 2.0 - 1.0); }
vec3 tri(vec3 p, vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; return texture(tNoise, p.zy).xyz * w.x + texture(tNoise, p.xz).xyz * w.y + texture(tNoise, p.xy).xyz * w.z; }
vec3 hues(float i) { return i < 0.5 ? ${hx(PAL.gold)} : i < 1.5 ? ${hx(PAL.orange)} : i < 2.5 ? ${hx(PAL.red)} : i < 3.5 ? ${hx(PAL.rose)} : ${hx(PAL.cream)}; }`;

export const LIGHT = /* glsl */`
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// sun shadow whose edge widens with distance from what casts it
float shadowAt(vec3 P, int n, float turn) { vec4 q = uShadow * vec4(P, 1.0); vec3 s = q.xyz * 0.5 + 0.5; if (abs(q.x) > 0.99 || abs(q.y) > 0.99 || s.z > 1.0) return 1.0; float block = 0.0, cnt = 0.0; s.z -= 0.0006;
  for (int i = 0; i < 6; i++) { float r = sqrt((float(i) + 0.5) / 6.0) * 0.020, t = float(i) * 2.39996 + turn, z = textureLod(tShadow, s.xy + r * vec2(cos(t), sin(t)), 0.0).r; if (z < s.z) { block += z; cnt += 1.0; } } if (cnt < 0.5) return 1.0;
  float w = clamp((s.z - block / cnt) * 0.10, 1.3 * uShadowPx, 0.022), lit = 0.0; for (int i = 0; i < n; i++) { float r = sqrt((float(i) + 0.5) / float(n)) * w, t = float(i) * 2.39996 + turn; lit += step(s.z, textureLod(tShadow, s.xy + r * vec2(cos(t), sin(t)), 0.0).r); } return lit / float(n); }
// leaves and small clouds somewhere above: the sun wanders over the lawn
float dapple(vec3 P) { vec2 q = P.xz - uSun.xz / uSun.y * P.y; float a = textureLod(tNoise, q * 0.13 + uTime * vec2(0.006, 0.0024), 3.0).r * 0.62 + textureLod(tNoise, q * 0.31 - uTime * vec2(0.004, 0.007), 3.0).g * 0.38; return mix(0.36, 1.06, smoothstep(0.40, 0.56, a)); }
float shadow(vec3 P, vec3 N, int n) { return shadowAt(P + N * 0.006, n, 6.2831853 * ign(gl_FragCoord.xy)) * dapple(P); }
vec3 ambient(vec3 n) { vec3 c = mix(vec3(0.30, 0.32, 0.35), vec3(0.36, 0.44, 0.56), sat(n.y)); c = mix(c, vec3(0.13, 0.17, 0.10), sat(-n.y * 1.2)); return c * (0.94 + 0.12 * n.x - 0.16 * n.z); }
// what glossy things mirror: the sky with its clouds, a warm hedge all round, the lawn below
vec3 skySoft(vec3 d) { vec3 c = mix(vec3(0.62, 0.66, 0.66), vec3(0.20, 0.42, 0.74), smoothstep(0.05, 0.9, d.y)); c = mix(c, vec3(0.16, 0.17, 0.10), smoothstep(0.22, 0.02, d.y)); c = mix(c, vec3(0.05, 0.10, 0.05), smoothstep(0.02, -0.12, d.y)); float s = max(dot(d, uSun), 0.0); return c + uSunCol * (0.14 * pow(s, 7.0)); }
vec3 skySharp(vec3 d) { vec3 c = skySoft(d); if (d.y > 0.0) c = mix(c, textureLod(tSky, vec2(0.5) + vec2(d.x, -d.z) * 0.42, 0.0).rgb, smoothstep(0.25, 0.6, d.y) * 0.9); return c; }
// GGX sun + sky mirror + Fresnel rim. trans = light passing through cloth, petals, blades
vec3 shade(vec3 alb, vec3 N, vec3 V, float rough, float metal, float ao, float sh, vec3 trans, float sheen) { float nl = dot(N, uSun), nv = max(dot(N, V), 0.04); vec3 H = normalize(uSun + V); float nh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0), a = rough * rough, a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0, D = a2 / (3.14159 * d * d), k = a * 0.5, l = max(nl, 0.0), G = 0.25 / ((l * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  vec3 F0 = mix(vec3(0.04), alb, metal), F = F0 + (1.0 - F0) * pow(1.0 - vh, 5.0), diff = alb * (1.0 - metal); float fr = pow(1.0 - nv, 5.0); vec3 Fa = F0 + (max(vec3(1.0 - rough), F0) - F0) * fr, R = reflect(-V, N), env = mix(skySharp(R), ambient(R), smoothstep(0.15, 0.6, rough)) * sat(ao * 1.25);
  vec3 c = uSunCol * sh * (diff * l * 0.80 + min(D * G, 6.0) * F * l * smoothstep(0.12, 0.5, ao)) + diff * ambient(N) * ao * 0.92 + env * Fa * mix(1.0, 0.55, rough);
  float wrap = sat((nl + 0.45) / 1.45) - l; c += uSunCol * trans * (wrap * 1.5 * mix(0.3, 1.0, sh) + 0.5 * pow(max(dot(-V, uSun), 0.0), 3.0)) * sat(ao * 1.2);
  float rim = pow(1.0 - nv, 3.0) * sat(dot(N, uSun) * 0.8 + 0.40); return c + (uSunCol * 0.30 * mix(0.3, 1.0, sh) + skySoft(R) * 0.25) * rim * sheen * ao; }
vec3 bumpN(vec3 N, vec3 P, float h) { vec3 sx = dFdx(P), sy = dFdy(P), r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N - g + N * 1e-9); }
// the moving net of bright lines that water throws
float caustic(vec2 p) { vec2 w = p * 1.5; float t = uTime * 0.045, a = textureLod(tNoise, w + vec2(t, t * 0.6), 1.0).r, b = textureLod(tNoise, w * 1.31 - vec2(t * 0.8, t) + 0.4, 1.0).g, c = textureLod(tNoise, w * 0.77 + vec2(-t * 0.7, t * 0.9) + 0.7, 1.0).b; return pow(1.0 - min(1.0, abs(a - b) * 4.2), 6.0) + 0.6 * pow(1.0 - min(1.0, abs(b - c) * 4.2), 6.0); }
vec3 poolLight(vec3 P, vec3 N) { vec2 q = P.xz - uPool.xy; float d = length(q) / uPool.z; if (d > 2.4 || uPool.z < 0.01) return vec3(0.0); return uSunCol * vec3(0.75, 1.0, 0.95) * smoothstep(2.4, 0.8, d) * caustic(P.xz * 1.2 + P.y) * 0.16 * sat(0.6 - 0.5 * N.y + 0.3); }`;

export const LIGHT_V = LIGHT.split('\n').filter((l) => !/^(float shadow\(|vec3 bumpN|float ign)/.test(l)).join('\n');                                            // the same without per-pixel tricks, for corners

// A breeze from the left, about a metre a second down here. Gusts travel with it, wider than deep: the waves you see crossing a lawn. Every patch of grass is a damped
// spring that the air drags over; it lags, overshoots and swings back. sway.xy = lean, zw = speed.
export const WIND = /* glsl */`const vec2 DOWN = vec2(0.93, -0.367);
vec3 breeze(vec2 w) { vec2 q = vec2(dot(w, DOWN), dot(w, vec2(-DOWN.y, DOWN.x))); float t = uTime, big = (textureLod(tNoise, vec2(q.x - 0.85 * t, q.y * 0.42 + 0.04 * t) / 5.2, 1.0).r - 0.5) / 0.19, mid = (textureLod(tNoise, vec2(q.x - 0.62 * t, q.y * 0.6 - 0.07 * t) / 2.3 + 0.37, 1.0).r - 0.5) / 0.19, veer = (textureLod(tNoise, vec2(q.x - 0.5 * t, q.y) / 3.7 + 0.71, 1.0).r - 0.5) / 0.19, speed = max(0.15, 2.0 + 1.0 * big + 0.55 * mid), a = 0.35 * veer; return vec3(mat2(cos(a), sin(a), -sin(a), cos(a)) * DOWN * speed, speed); }`;
export const QUAD = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export class Pass { // draws one full-screen triangle pair
  constructor() { this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); }
  run(r, m, t) { this.quad.material = m; r.setRenderTarget(t); r.render(this.scene, this.cam); }
}
export class Wind {
  constructor() {
    const rt = () => new THREE.WebGLRenderTarget(128, 128, { type: THREE.HalfFloatType, depthBuffer: false }); this.now = rt(); this.old = rt(); this.t = null; this.p = new Pass(); const { tSway, ...rest } = shared; this.u = { ...rest, tSway: { value: null }, uDt: { value: 0 } };
    this.m = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: QUAD, fragmentShader: `${COMMON}${WIND} uniform float uDt; varying vec2 vUv; void main() { vec2 w = (vUv - 0.5) * ${(2 * REACH).toFixed(3)}; vec4 s = texelFetch(tSway, ivec2(gl_FragCoord.xy), 0); vec3 air = breeze(w); float h = uDt * 0.5; for (int i = 0; i < 2; i++) { vec2 feel = air.xy - s.zw * 0.25, pull = feel * length(feel) * 0.085 - s.xy; s.zw += h * (46.0 * pull - 4.2 * s.zw); s.xy += h * s.zw; } gl_FragColor = clamp(s, -4.0, 4.0); }` });
  }
  blow(r, dt) { [this.now, this.old] = [this.old, this.now]; this.u.tSway.value = this.old.texture; this.u.uDt.value = dt; this.p.run(r, this.m, this.now); shared.tSway.value = this.now.texture; }
  render(r) { const t = shared.uTime, end = t.value; if (this.t === null || Math.abs(end - this.t) > 1) { for (let i = 60; i >= 0; i--) { t.value = end - i / 30; this.blow(r, 1 / 30); } } else if (end > this.t) this.blow(r, Math.min(end - this.t, 0.05)); this.t = end; }      // two seconds of wind before the first look
}
export const canvasTex = (t, wrap = THREE.RepeatWrapping) => Object.assign(t, { wrapS: wrap, wrapT: wrap, colorSpace: THREE.NoColorSpace });
