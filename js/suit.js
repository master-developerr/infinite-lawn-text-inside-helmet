// The daydreamer: simulated cloth played back from textures, sculpted gear on its bones, the glass he looks through and the tinted shade above it.
import * as THREE from 'three';
import { TITLE } from './title.js';
import { COMMON, LIGHT, PAL, hx, shared } from './common.js';
const CAST = 'void main() { gl_FragColor = vec4(1.0); }', f4 = (v) => v.toFixed(4);
export const HEAD = new THREE.Vector3(0.006, 0.172, -0.385), CAN = { c: [0, 0, -0.070], r: [0.1685, 0.157, 0.1245], lo: 0.37, hi: 1.80 };
const ARM = [0.112, -0.142, 0.262, -0.208], LEG = [0.058, 0.105, 0.120, 0.305], along = ([a, b, c, d]) => { const l = Math.hypot(c - a, d - b); return `dot(vec2(ax, b.z) - vec2(${f4(a)}, ${f4(b)}), vec2(${f4((c - a) / l)}, ${f4((d - b) / l)}))`; };

export class Suit {
  constructor() { this.group = new THREE.Group(); this.casters = new THREE.Group(); this.phase = 0; this.visorAt = new THREE.Vector3(); this.visorUp = new THREE.Vector3(); }
  build(data, low) {
    const { head } = data; this.head = head; this.frames = data.bones; this.low = low; const [tw, th] = head.texture, tex = (d, f, t, i) => Object.assign(new THREE.DataTexture(d, tw, th, f, t), { internalFormat: i, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, unpackAlignment: 4, needsUpdate: true });
    this.uniforms = { ...shared, tPos: { value: tex(data.pos, THREE.RGBAIntegerFormat, THREE.ShortType, 'RGBA16I') }, tNor: { value: tex(data.nor, THREE.RGBAFormat, THREE.UnsignedByteType, 'RGBA8') }, uFrame: { value: 0 }, uBones: { value: Array.from({ length: head.boneCount * 3 }, () => new THREE.Vector4()) }, uDive: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } };
    this.setCloth(data); this.setGear(data.gear); this.setGlass(); this.update(0);
  }
  add(g, vs, fs, cast = g, opt = {}) { const mk = (f, g, o) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.uniforms, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: f, ...o })); m.frustumCulled = false; return m; }, m = mk(fs, g, opt); this.group.add(m); if (cast) this.casters.add(mk(CAST, cast, {})); return m; }
  setCloth({ bind, index, head }) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(bind, 3)); g.setIndex(new THREE.BufferAttribute(index, 1));
    this.add(g, `${COMMON} uniform highp isampler2D tPos; uniform sampler2D tNor; uniform float uFrame; varying vec3 vB, vN, vP; varying float vAO;
      const int W = ${head.texture[0]}, NP = ${head.points}, FR = ${head.frames}; ivec2 at(int f) { int i = f * NP + gl_VertexID; return ivec2(i % W, i / W); }
      vec3 oct(vec2 e) { e = e * 2.0 - 1.0; vec3 v = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (v.z < 0.0) v.xy = (1.0 - abs(v.yx)) * vec2(v.x >= 0.0 ? 1.0 : -1.0, v.y >= 0.0 ? 1.0 : -1.0); return normalize(v); }
      void main() { int a = int(uFrame) % FR, b = (a + 1) % FR; float k = fract(uFrame); vec3 p = mix(vec3(texelFetch(tPos, at(a), 0).xyz), vec3(texelFetch(tPos, at(b), 0).xyz), k) / 32767.0 * ${f4(head.range)} + vec3(${head.centre.map(f4).join(', ')}); vec4 na = texelFetch(tNor, at(a), 0), nb = texelFetch(tNor, at(b), 0);
        vB = position; vAO = mix(na.z, nb.z, k); vN = normalize(mix(oct(na.xy), oct(nb.xy), k)); vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    `${COMMON}${LIGHT} varying vec3 vB, vN, vP; varying float vAO; float trim, seam, h;
      float line(float d, float w) { return smoothstep(w, w * 0.25, abs(d)); }
      // a sewn-on band: soft edges, a groove on both sides, stitches just inside
      float band(float d, float half_, float run, float px) { float e = abs(d) - half_; seam += line(e, 0.0013); float st = step(0.35, fract(run / 0.0042)) * line(e + 0.0028, 0.0007) * smoothstep(0.0022, 0.0008, px); h += st * 0.0004; seam += st * 0.25; float m = smoothstep(px, -px, e); h += 0.0011 * smoothstep(0.0, -0.003, e); return m; }
      void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 b = vB; float ax = abs(b.x), px = length(fwidth(b)) * 0.7; bool front = b.y > 0.070; h = 0.0; seam = 0.0; vec3 dye = vec3(0.0); float m;
        float a = ${along(ARM)}, l = ${along(LEG)}; bool arm = a > 0.012 && b.z < -0.06 && ax > 0.125, leg = b.z > 0.135;
        vec3 n0 = tri(b * 3.1, N), n1 = tri(b * 11.0 + 0.3, N), n2 = tri(b * 37.0 + 0.7, N); float weave = tri(b * 130.0, N).x - 0.5; h += (n0.x - 0.5) * 0.0030 + (n1.x - 0.5) * 0.0012 + (n2.y - 0.5) * 0.00028 + weave * 0.00009 * smoothstep(0.003, 0.0008, px); float k = 0.0;
        #define DYE(mask, colour) { m = mask; dye = mix(dye, colour, m); k = max(k, m); }
        if (arm) { for (int i = 0; i < 3; i++) DYE(band(a - 0.092 - float(i) * 0.0165, 0.0083, b.y + b.z, px), hues(float(i))) DYE(band(a - 0.262, 0.012, b.y + b.z, px), hues(1.0)) seam += line(b.z + 0.208 + (ax - 0.262) * 0.44, 0.0012) * step(b.y, 0.09); }
        else if (leg) { for (int i = 0; i < 3; i++) DYE(band(l - 0.140 - float(i) * 0.0175, 0.0088, ax, px), hues(float(i))) DYE(band(l - 0.262, 0.0075, ax, px), hues(3.0)) float q = smoothstep(0.186, 0.190, l) * smoothstep(0.254, 0.250, l) * step(0.075, b.y); float rib = abs(sin((l - 0.188) * 3.14159 / 0.0165)); h += q * 0.0042 * pow(rib, 0.5); seam += q * smoothstep(0.22, 0.0, rib) * 0.6; seam += line(b.y - 0.082, 0.0012); }
        else if (front) { float z = b.z; if (z < 0.100) { for (int i = 0; i < 3; i++) DYE(band(b.x - (float(i) - 1.0) * 0.0150, 0.0075, z, px), hues(float(i))) } if (z < 0.0) DYE(band(ax - 0.066 - 0.10 * max(0.0, -z - 0.09), 0.0095, z, px), hues(2.0)) vec2 q = vec2(ax - 0.142, z - 0.018); if (z > 0.0 && q.x < 0.004) DYE(band(length(q) - 0.066, 0.0062, atan(q.y, q.x) * 0.066, px), hues(3.0)) if (z > 0.02 && z < 0.1) seam += line(length(q) - 0.052, 0.0009) * step(q.x, 0.004); seam += line(z - 0.100 , 0.0011) * step(ax, 0.0225); if (z < 0.0) seam += line(z + 0.128, 0.0011) * step(0.078, ax); }
        else seam += line(b.y - 0.070, 0.0012);
        seam = min(seam, 1.0); float hs = h; N = bumpN(N, vP, h);
        vec3 alb = mix(${hx('d9d2c4')}, ${hx('f3ecdf')}, smoothstep(0.3, 0.7, n0.y)); alb = mix(alb, ${hx('b9a98f')}, smoothstep(0.40, 0.18, n0.z + (n1.x - 0.5) * 0.5) * 0.20); alb = mix(alb, dye * (0.80 + 0.35 * n1.z), k * 0.97); alb *= (0.95 + 0.10 * n2.z) * (1.0 - 0.42 * seam);
        float green = smoothstep(0.06, 0.012, vP.y); alb = mix(alb, ${hx('5d7a45')}, green * 0.30 * n1.y); float ao = pow(vAO, 1.25) * mix(0.45, 1.0, smoothstep(0.0, 0.085, vP.y + 0.05 * max(N.y, 0.0)));
        vec3 c = shade(alb, N, V, mix(0.78, 0.60, k), 0.0, ao, shadow(vP, normalize(vN), SHN), alb * mix(vec3(1.0, 0.72, 0.52) * 0.26, vec3(0.22), k), 0.9) + poolLight(vP, N) * alb; c += alb * vec3(0.05, 0.085, 0.03) * sat(-N.y + 0.25) * ao; if (!gl_FrontFacing) c *= 0.25; gl_FragColor = vec4(safe(c), 1.0); }`.replaceAll('SHN', this.low ? '6' : '14'));
  }
  gearShape({ pos, nor, skin, shade, index }) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aS', new THREE.BufferAttribute(skin, 4)); g.setAttribute('aA', new THREE.BufferAttribute(shade, 4, true)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g; }
  refine(gear) { this.gear.geometry = this.gearShape(gear); }          // full detail follows; the shadow keeps the light shape
  get boneGLSL() { return `uniform vec4 uBones[${this.head.boneCount * 3}]; mat4x3 bone(int i) { vec4 a = uBones[i * 3], b = uBones[i * 3 + 1], c = uBones[i * 3 + 2]; return mat4x3(a.x, b.x, c.x, a.y, b.y, c.y, a.z, b.z, c.z, a.w, b.w, c.w); }`; }
  setGear(gear) {
    const g = this.gearShape(gear);
    this.gear = this.add(g, `${COMMON}${this.boneGLSL} attribute vec4 aN, aS, aA; varying vec3 vB, vN, vP, vF; varying float vAO; flat varying float vM;
      void main() { mat4x3 m = bone(int(aS.x + 0.5)) * (1.0 - aS.w / 255.0) + bone(int(aS.y + 0.5)) * (aS.w / 255.0); vB = position; vF = normalize(aN.xyz); vN = mat3(m) * vF; vAO = aA.x; vM = aS.z; vP = m * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
    `${COMMON}${LIGHT} varying vec3 vB, vN, vP, vF; varying float vAO; flat varying float vM;
      void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN), F = normalize(vF); int m = int(vM + 0.5); vec3 n0 = tri(vB * 4.1, F), n1 = tri(vB * 15.0 + 0.2, F), n2 = tri(vB * 60.0 + 0.6, F), alb = vec3(0.5), trans = vec3(0.0), q = vB - vec3(${f4(HEAD.x)}, ${f4(HEAD.y)}, ${f4(HEAD.z)}); float ro = 0.6, me = 0.0, h = 0.0, sheen = 0.6, px = length(fwidth(vB)) * 0.7;
        float scr = smoothstep(0.66, 0.74, n2.x * 0.5 + n1.y * 0.5) * 0.55, grime = smoothstep(0.60, 0.36, n0.x * 0.6 + n1.x * 0.4) * (1.0 - 0.6 * vAO);
        if (m == 1) { // cream enamel; five racing stripes over the crown
          alb = mix(${hx('ece2cd')}, ${hx('ddd2ba')}, n0.y); float s = q.x / 0.0165 + 2.5; if (q.z < -0.055 && s > 0.0 && s < 5.0) { float i = floor(s), e = min(fract(s), 1.0 - fract(s)) * 0.0165; vec3 dye = i < 0.5 ? hues(0.0) : i < 1.5 ? hues(1.0) : i < 2.5 ? hues(2.0) : i < 3.5 ? hues(3.0) : ${hx(PAL.teal)}; alb = mix(alb, dye, smoothstep(0.0, px + 0.0003, e) * smoothstep(-0.055, -0.0555 - px, q.z)); } alb = mix(alb, ${hx('8d7a63')}, scr * 0.45); alb *= 1.0 - 0.45 * grime; ro = 0.26 + 0.20 * n1.z + 0.2 * scr; h = (n0.x - 0.5) * 0.0006; }
        else if (m == 2) { alb = ${hx('241c20')} * (0.75 + 0.6 * n1.x); ro = 0.42 + 0.25 * n1.y; }
        else if (m == 3) { alb = mix(${hx('d3a24c')}, ${hx('a87a35')}, n1.x); alb *= 1.0 - 0.5 * grime; ro = 0.24 + 0.22 * n1.z; me = 0.85; }
        else if (m == 4) { alb = ${hx(PAL.orange)} * (0.86 + 0.25 * n0.y); alb = mix(alb, ${hx('e9d9bd')}, scr * 0.2); alb *= 1.0 - 0.4 * grime; ro = 0.24 + 0.18 * n1.z; }
        else if (m == 5) { alb = mix(${hx('e6dcc8')}, ${hx('f4ecdc')}, n0.y) * (0.94 + 0.1 * n2.z); ro = 0.55; h = (n1.x - 0.5) * 0.0009 + (n2.x - 0.5) * 0.0002; trans = alb * vec3(0.16, 0.11, 0.08); }
        else if (m == 6) { alb = mix(${hx('f2e7d0')}, ${hx('d8c8a8')}, n1.y); alb = mix(alb, ${hx('6d7a48')}, smoothstep(0.5, 0.75, n1.x) * 0.25); ro = 0.6; h = (n2.x - 0.5) * 0.0003; }
        else if (m == 7) { alb = ${hx(PAL.orange)} * (0.85 + 0.28 * n1.z); ro = 0.40 + 0.15 * n1.y; h = (n1.x - 0.5) * 0.0006 + (n2.x - 0.5) * 0.00015; trans = alb * 0.10; }
        else if (m == 8) { alb = ${hx('efe5d3')} * (0.9 + 0.15 * n1.x); ro = 0.8; h = (n1.x - 0.5) * 0.0014; trans = alb * 0.12; }
        else if (m == 9) { alb = ${hx(PAL.gold)} * (0.84 + 0.28 * n1.z); ro = 0.44; h = (n1.x - 0.5) * 0.0005 + (n2.y - 0.5) * 0.0002; float e = abs(abs(vB.z - 0.006) - 0.0135); alb *= 1.0 - 0.35 * smoothstep(0.0008, 0.0, e) * step(0.4, fract(vB.x / 0.0042)); trans = alb * 0.10; }
        else if (m == 10) { alb = ${hx('cfc7ba')}; ro = 0.22; me = 0.9; }
        else if (m == 11) { alb = ${hx(PAL.red)} * (0.85 + 0.25 * n0.y); alb = mix(alb, ${hx('ecdcc0')}, scr * 0.15); alb *= 1.0 - 0.4 * grime; ro = 0.22 + 0.2 * n1.z; }
        else if (m == 12) { alb = ${hx('1d1418')}; ro = 0.7; }
        else { alb = ${hx(PAL.rose)} * (0.85 + 0.3 * n1.z); ro = 0.42; trans = alb * 0.10; }
        N = bumpN(N, vP, h); float ao = vAO * mix(0.45, 1.0, smoothstep(0.0, 0.07, vP.y + 0.04 * max(N.y, 0.0))), sh = shadow(vP, normalize(vN), SHN); vec3 c = shade(alb, N, V, ro, me, ao, sh, trans, sheen) + poolLight(vP, N) * alb; gl_FragColor = vec4(safe(c), 1.0); }`.replaceAll('SHN', this.low ? '6' : '14'));
  }
  setGlass() {
    // the window: a bulging pane with rounded corners, a true mirror for the sky
    const W = 0.131, H = 0.080, R = 0.043, NX = 56, NY = 36, P = [], I = [], U = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { let u = i / NX * 2 - 1, v = j / NY * 2 - 1; const m = Math.max(Math.abs(u), Math.abs(v)); if (m > 0) { const a = Math.atan2(v * H, u * W), c = Math.cos(a), s = Math.sin(a); let lo = 0, hi = 0.2; for (let k = 0; k < 20; k++) { const t = (lo + hi) / 2, x = Math.abs(t * c) - W + R, z = Math.abs(t * s) - H + R; Math.hypot(Math.max(x, 0), Math.max(z, 0)) + Math.min(Math.max(x, z), 0) - R < 0 ? lo = t : hi = t; } u = lo * c * m; v = lo * s * m; } P.push(u, m, v); U.push(u / W, v / H); if (i < NX && j < NY) { const o = j * (NX + 1) + i; I.push(o, o + NX + 1, o + 1, o + 1, o + NX + 1, o + NX + 2); } }
    for (let k = 0; k < P.length; k += 3) { const x = P[k], z = P[k + 2], m = P[k + 1], face = 0.134 - 1.05 * x * x - (z < 0 ? 0.28 : 0.75) * z * z; P[k + 1] = 0.106 + 0.030 * (1 - m ** 2.4) ** 0.8 * 1.0 + (face - 0.134) * 0.35; P[k] += HEAD.x; P[k + 1] += HEAD.y; P[k + 2] += HEAD.z + 0.025; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); this.glass = this.add(g, `${COMMON}${this.boneGLSL} varying vec3 vN, vP; varying vec2 vUv; void main() { mat4x3 m = bone(2); vUv = uv; vN = mat3(m) * normal; vP = m * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
      `${COMMON}${LIGHT}${TITLE} uniform float uDive, uPx; uniform vec2 uRes; varying vec3 vN, vP; varying vec2 vUv; void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (N.y < 0.0) N = -N; vec3 R = reflect(-V, N); float e = max(abs(vUv.x), abs(vUv.y)); vec2 bent = 0.5 + vec2(vUv.x, -vUv.y) * min(vec2(1.0), vec2(1.45 * uRes.y / uRes.x, uRes.x / uRes.y / 1.45)) * (0.36 + 0.08 * dot(vUv, vUv)) - vec2(V.x, -V.z) * 0.22, flat_ = gl_FragCoord.xy / uRes; vec2 uv = mix(bent, flat_, uDive);
        vec3 c = textureLod(tSky, clamp(uv, 0.004, 0.996), 0.0).rgb; float k = 1.0 - uDive; vec4 word = title(cameraPosition, -V, uPx); c = c * (1.0 - word.a) + word.rgb; float r = length(max(abs(vUv) - 0.55, 0.0) / 0.45); c *= mix(1.0, mix(1.04, 0.14, smoothstep(0.35, 1.10, r)), k); c *= mix(vec3(1.0), vec3(0.97, 0.98, 0.95), k);
        float nv = max(dot(N, V), 0.0), fr = pow(1.0 - nv, 4.0); c += skySoft(R) * fr * 0.5 * k; float sp = max(dot(R, uSun), 0.0); c += uSunCol * (pow(sp, 900.0) * 9.0 + pow(sp, 60.0) * 0.10) * k; vec3 warm = mix(${hx(PAL.orange)}, ${hx(PAL.rose)}, sat(vUv.y * 0.5 + 0.5)); c += warm * 0.55 * smoothstep(0.80, 1.05, r) * smoothstep(1.25, 1.0, r) * k; gl_FragColor = vec4(safe(c), 1.0); }`, null);
    // the lifted shade: a shell of an ellipsoid, clear with a warm tint
    const N = 40, M = 14, Q = [], J = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const th = CAN.lo + 0.03 + (CAN.hi - CAN.lo - 0.05) * j / M, f = 0.05 + (Math.PI - 0.10) * i / N; Q.push(CAN.c[0] + CAN.r[0] * Math.cos(f) + HEAD.x, CAN.c[1] + CAN.r[1] * Math.sin(f) * Math.cos(th) + HEAD.y, CAN.c[2] - CAN.r[2] * Math.sin(f) * Math.sin(th) + HEAD.z); if (i < N && j < M) { const o = j * (N + 1) + i; J.push(o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2); } }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); s.setIndex(J); s.computeVertexNormals(); this.shield = this.add(s, `${COMMON}${this.boneGLSL} varying vec3 vN, vP; void main() { mat4x3 m = bone(2); vN = mat3(m) * normal; vP = m * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
      `${COMMON}${LIGHT} varying vec3 vN, vP; void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.0) N = -N; float nv = max(dot(N, V), 0.0), fr = 0.05 + 0.95 * pow(1.0 - nv, 4.0); vec3 R = reflect(-V, N), c = skySharp(R) * fr * 1.1; float sp = max(dot(R, uSun), 0.0); c += uSunCol * (pow(sp, 700.0) * 5.0 + pow(sp, 30.0) * 0.12) * dapple(vP); vec3 n = tri(vP * 9.0, N); c += vec3(0.9, 0.55, 0.3) * 0.025 * n.x; gl_FragColor = vec4(safe(c), sat(0.10 + fr * 0.8 + 0.06 * n.y)); }`, null, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); this.shield.renderOrder = 5;
  }
  bone(i, p, out) { const b = this.uniforms.uBones.value; return out.set(...[0, 1, 2].map((r) => { const v = b[i * 3 + r]; return v.x * p[0] + v.y * p[1] + v.z * p[2] + v.w; })); }
  update(dt) {
    this.phase = (this.phase + dt / this.head.period) % 1; const F = this.head.boneFrames, f = this.phase * F, a = Math.floor(f) % F, b = (a + 1) % F, k = f % 1, B = this.uniforms.uBones.value, n = B.length * 4, A = this.frames; for (let i = 0; i < B.length; i++) { const q = i * 4, g = (c) => A[a * n + q + c] * (1 - k) + A[b * n + q + c] * k; B[i].set(g(0), g(1), g(2), g(3)); } this.uniforms.uFrame.value = this.phase * this.head.frames;
    this.bone(2, [HEAD.x, HEAD.y + 0.134, HEAD.z + 0.025], this.visorAt); this.bone(2, [HEAD.x, HEAD.y + 1.134, HEAD.z + 0.025], this.visorUp).sub(this.visorAt).normalize();
  }
}
