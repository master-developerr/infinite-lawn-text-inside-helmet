// Media Hues - visor daydream. The name floats in his helmet, in front of the clouds he is watching; one scroll flies you through the letters into white.
import * as THREE from 'three';
import { SUN, Wind, canvasTex, shared } from './common.js';
import { Clouds } from './clouds.js';
import { Lawn } from './lawn.js';
import { Pool } from './pool.js';
import { Post } from './post.js';
import { Suit } from './suit.js';
import FILES from './files.js';

const FLIGHT = 5.4, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, $ = (s) => document.querySelector(s), stage = $('#stage'), white = $('#white'), cue = $('#cue');
const renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: false, alpha: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.setClearColor(0x000000, 1);
const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '', forced = new URLSearchParams(location.search).get('quality');       // ?quality=high or low overrides detection
const low = forced ? forced === 'low' : /Intel(?!.*Arc)|UHD|Iris|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Basic Render/i.test(gpu) || matchMedia('(pointer: coarse)').matches;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.02, 12), post = new Post(renderer, low), suit = new Suit(), lawn = new Lawn(low), pool = new Pool(low), clouds = new Clouds(low), wind = new Wind();

// ------------------------------------------------------------------ sun shadow of everything on the lawn
const sunCam = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.5, 6.5), casters = new THREE.Scene(), hollow = new THREE.Scene(), shade = new THREE.WebGLRenderTarget(low ? 1536 : 3072, low ? 1536 : 3072, { depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) }); shared.tShadow.value = shade.depthTexture; shared.uShadowPx.value = 1 / shade.width;
sunCam.position.copy(SUN).multiplyScalar(3.5); sunCam.lookAt(0, 0, 0); sunCam.updateMatrixWorld(); shared.uShadow.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse);
function castShadow() { shared.tShadow.value = null; renderer.setRenderTarget(shade); renderer.clear(); renderer.render(casters, sunCam); shared.tShadow.value = shade.depthTexture; }

// a wide lens held above his helmet: big window, small boots, like a record sleeve. [height, how far down the lawn, where it looks, angle]
const RAD = Math.PI / 180, LENS = { wide: [1.12, -0.34, -0.030, 66], tall: [1.45, -0.20, 0.03, 56] }, view = { wide: null, lens: LENS.wide, fov: 57 }, best = () => low ? Math.min(devicePixelRatio, 1.25) : Math.min(Math.max(devicePixelRatio, 1.5), 3, 3840 / Math.max(innerWidth, innerHeight)); let scale = low ? 0.87 : 1;
function resize() {
  const w = innerWidth, h = innerHeight, r = best() * scale, a = w / h; camera.aspect = a; renderer.setPixelRatio(r); renderer.setSize(w, h, false); const W = Math.floor(w * r), H = Math.floor(h * r); post.setSize(W, H); suit.uniforms.uRes.value.set(W, H); pool.uRes.value.set(W, H); clouds.setSize(a, Math.min(low ? 230 : 620, H * (low ? 0.36 : 0.6)));
  const wide = a > 1.12, L = view.lens = LENS[wide ? 'wide' : 'tall'], key = `${wide} ${Math.ceil(a * 12)}`; view.fov = wide ? L[3] : Math.max(L[3], 2 * Math.atan(0.375 / (L[0] - 0.10) / a) / RAD);
  if (view.key !== key) { view.key = key; view.wide = wide; pool.place(wide); suit.phase = 0; suit.update(0); apply(0); let X = 0, Z = 0; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const d = new THREE.Vector3(x, y, 0.5).unproject(camera).sub(camera.position), k = camera.position.y / Math.max(0.05, -d.y); X = Math.max(X, Math.abs(camera.position.x + d.x * k)); Z = Math.max(Z, Math.abs(camera.position.z + d.z * k)); } lawn.place(renderer, wide, Math.min(2 * X + 0.2, 6), Math.min(2 * Z + 0.2, 6), hollow, (x, z) => { const q = new THREE.Vector3(x, 0, z).project(camera); return Math.max(Math.abs(q.x), Math.abs(q.y)) < 1.32; }); }
}

// ------------------------------------------------------------------ timeline: 0 = the daydream, 1 = white
const seg = (p, a, b) => THREE.MathUtils.clamp((p - a) / (b - a), 0, 1), io = (t) => t * t * t * (t * (6 * t - 15) + 10), soft = (t) => t * t * (3 - 2 * t), look = { x: 0, y: 0 }, lean = { x: 0, y: 0 }, aim = new THREE.Vector3(), eye = new THREE.Vector3(), end = new THREE.Vector3(), upv = new THREE.Vector3(); let level = null, ahead = 0;
function apply(p) {
  const go_ = calm ? 0 : 1, e = go_ * soft(seg(p, 0.02, 0.56)), k = 1 - soft(seg(p, 0.05, 0.40)), [D, ez, az] = view.lens;
  aim.set(look.x * 0.016 * k, 0.06, az).lerp(suit.visorAt, soft(seg(p, 0.02, 0.40)) * go_); eye.set(look.x * 0.20 * k, D, ez - look.y * 0.14 * k);
  // straight down the axis of the glass, every second twice as near, then on through it: past the face of the letters and down their rainbow
  end.copy(suit.visorAt).addScaledVector(suit.visorUp, 1); const dist = Math.exp(THREE.MathUtils.lerp(Math.log(eye.distanceTo(aim)), Math.log(0.105), e)) - go_ * 0.44 * seg(p, 0.46, 0.82) ** 1.6; upv.copy(eye).sub(aim).normalize().lerp(end.sub(suit.visorAt), soft(seg(p, 0.08, 0.46)) * go_).normalize(); camera.position.copy(aim).addScaledVector(upv, dist);
  const roll = -0.24 * Math.sin(Math.PI * soft(seg(p, 0.05, 0.56))) * go_; camera.up.set(Math.sin(roll), 0, -Math.cos(roll)); camera.lookAt(end.copy(camera.position).sub(upv)); if (window.intro?.eye) { const v = window.intro.eye; camera.position.set(v[0], v[1], v[2]); camera.up.set(0, 0.3, -1); camera.lookAt(v[3] ?? 0, v[4] ?? 0, v[5] ?? 0); } camera.fov = THREE.MathUtils.lerp(view.fov, Math.max(30, view.wide ? 0 : 34), soft(seg(p, 0.05, 0.50)) * go_); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  // where the glass is, and the line of sight through every point of the screen, for the letters behind it
  const fin = post.final.uniforms, tan = Math.tan(camera.fov * RAD / 2), M = camera.matrixWorld.elements, vz = shared.uVisZ.value.copy(suit.visorUp), vx = shared.uVisX.value.set(1, 0, 0); vx.addScaledVector(vz, -vx.dot(vz)).normalize(); shared.uVisY.value.crossVectors(vz, vx); shared.uVisor.value.copy(suit.visorAt); shared.uPx.value = 2 * tan / renderer.domElement.height; fin.uEye.value.copy(camera.position); fin.uRX.value.set(M[0], M[1], M[2]).multiplyScalar(tan * camera.aspect); fin.uRY.value.set(M[4], M[5], M[6]).multiplyScalar(tan); fin.uRZ.value.set(-M[8], -M[9], -M[10]);
  suit.uniforms.uDive.value = go_ * soft(seg(p, 0.34, 0.51)); ahead = go_ * 3.4 * seg(p, 0.40, 0.95) ** 1.9;
  const f = post.focus; f.uFocus.value = Math.max(dist, 0.06); f.uLens.value = 0.05 + 0.22 * soft(seg(p, 0.08, 0.35)) * (1 - seg(p, 0.42, 0.5)); const w = calm ? io(p) : seg(p, 0.78, 0.98) ** 1.7; fin.uSkyMix.value = go_ * soft(seg(p, 0.505, 0.54)); fin.uWhite.value = w; white.style.opacity = io(seg(p, 0.90, 1)); document.body.style.setProperty('--cue', 1 - seg(p, 0, 0.06)); cue.inert = p > 0.02;
}
function advance(dt) { shared.uTime.value += dt; const l = 1 - Math.exp(-dt * 2.2), t = shared.uTime.value; if (!calm) { look.x += (lean.x * 0.85 + 0.34 * Math.sin(t * 0.23) - look.x) * l; look.y += (lean.y * 0.85 + 0.30 * Math.sin(t * 0.17) - look.y) * l; suit.update(dt); } pool.update(t); }
let tick = 0; function draw() {
  tick++; if (post.final.uniforms.uSkyMix.value >= 1) { clouds.render(renderer, ahead); post.only(); return; }           // inside the clouds: nothing else is left to draw
  wind.render(renderer); const turn_ = low && tick > 8 ? tick % 3 : -1; if (turn_ < 0 || ahead > 0 || turn_ === 0) clouds.render(renderer, ahead); if (turn_ < 0 || turn_ === 1) castShadow(); if (turn_ < 0 || turn_ === 2) pool.reflect(renderer, camera); post.render(scene, camera, camera.position);
}

// one gesture plays the whole flight; the opposite gesture plays it back
let progress = 0, goal = 0, wish = 0, ready = false, done = false; const go = (g) => { if (!ready) { wish = g; return; } if (goal === g) return;     // a scroll during loading is kept and played as soon as the scene is there
  goal = g; document.documentElement.dataset.intro = g ? 'opening' : 'closing'; };
addEventListener('wheel', (e) => { e.preventDefault(); if (Math.abs(e.deltaY) > 3) go(e.deltaY > 0 ? 1 : 0); }, { passive: false });
let touch = null; addEventListener('touchstart', (e) => { touch = e.touches[0].clientY; }, { passive: true }); addEventListener('touchmove', (e) => { e.preventDefault(); const d = touch - e.touches[0].clientY; if (Math.abs(d) > 24) go(d > 0 ? 1 : 0); }, { passive: false });
addEventListener('keydown', (e) => { if (['ArrowDown', 'PageDown', 'End'].includes(e.key) || (e.key === ' ' && e.target !== cue)) go(1); if (['ArrowUp', 'PageUp', 'Home', 'Escape'].includes(e.key)) go(0); }); cue.addEventListener('click', () => go(1));
if (!calm) { // parallax: pointer, or a tilted phone, on top of a slow drift
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { lean.x = e.clientX / innerWidth * 2 - 1; lean.y = 1 - e.clientY / innerHeight * 2; } }, { passive: true }); document.documentElement.addEventListener('pointerleave', () => { lean.x = lean.y = 0; });
  addEventListener('deviceorientation', (e) => { if (e.gamma === null || matchMedia('(pointer: fine)').matches) return; level ??= [e.gamma, e.beta]; level[0] += (e.gamma - level[0]) * 0.01; level[1] += (e.beta - level[1]) * 0.01; lean.x = THREE.MathUtils.clamp((e.gamma - level[0]) / 22, -1, 1); lean.y = THREE.MathUtils.clamp((e.beta - level[1]) / 22, -1, 1); });
}

let last = 0, slow = 16, warm = 0, ceiling = 1;
function frame(now) {
  const raw = now - last, dt = Math.min(raw / 1000, 0.05); last = now; if (progress !== goal) progress = THREE.MathUtils.clamp(progress + Math.sign(goal - progress) * dt / (calm ? 1.2 : FLIGHT), 0, 1); else if (!progress && document.documentElement.dataset.intro === 'closing') document.documentElement.dataset.intro = 'ready';
  if (progress === 1) { if (!done) { done = true; apply(1); document.documentElement.dataset.intro = 'complete'; dispatchEvent(new CustomEvent('mediahues:intro-complete')); } return; }     // fully white: rest the GPU, hand over to the site
  done = false; advance(dt); apply(progress); draw();
  if (raw < 300 && progress === 0 && ++warm > 30) { slow = slow * 0.95 + raw * 0.05; if (slow > 25 && scale > 0.5) { scale *= 0.87; ceiling = scale; slow = 16; warm = 0; resize(); } else if (warm > 240 && slow < 18.5 && scale < ceiling - 0.01) { scale = Math.min(ceiling, scale * 1.1); warm = 0; resize(); } }       // too heavy: settle one step lower
}

// ------------------------------------------------------------------ loading: small files, unpacked beside the page
const at = (p) => new URL(p, import.meta.url).href, wait = (ms) => new Promise((r) => setTimeout(r, ms)), again = async (f) => { for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (i === 3) throw e; await wait(600 * 2 ** i); } } };     // a dropped connection is tried again
const staff = [0, 1].map(() => new Worker(at('./unpack.js'))), jobs = new Map(); let turn = 0; for (const w of staff) w.onmessage = ({ data: { id, out, error } }) => { const [yes, no] = jobs.get(id); jobs.delete(id); error ? no(new Error(error)) : yes(out); };
const unpack = (kind, buf) => new Promise((yes, no) => { const id = kind + turn; jobs.set(id, [yes, no]); staff[turn++ % 2].postMessage({ id, kind, buf }, buf ? [buf] : []); });
const got = {}, total = FILES.walker[1], count = $('#count'), tell = () => { count.textContent = `Loading ${Math.min(99, Math.floor(100 * (got.walker ?? 0) / total))}%`; };
const model = (kind) => again(async () => { const r = await fetch(at('../models/' + FILES[kind][0])); if (!r.ok) throw new Error(`${kind} ${r.status}`); const parts = [], rd = r.body.getReader(); got[kind] = 0; for (let c; !(c = await rd.read()).done;) { parts.push(c.value); got[kind] += c.value.length; if (!ready) tell(); } return unpack(kind, await new Blob(parts).arrayBuffer()); });
const puff = unpack('puff'), [walker, words, noise] = await Promise.all([model('walker'), again(() => new THREE.TextureLoader().loadAsync(at('../textures/' + FILES.title[0]))), again(() => new THREE.TextureLoader().loadAsync(at('../textures/noise.webp')))]); { const { data } = await puff; shared.tPuff.value = Object.assign(new THREE.Data3DTexture(data, 64, 64, 64), { format: THREE.RGFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true }); }
shared.tNoise.value = Object.assign(canvasTex(noise), { anisotropy: low ? 1 : 4 }); suit.build(walker, low); shared.tTitle.value = Object.assign(words, { colorSpace: THREE.NoColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter }); lawn.build(renderer); clouds.setSize(1.6, 120); clouds.render(renderer, 0); wind.render(renderer);
[suit.glass, suit.gear, suit.group, pool.group, lawn.group, lawn.group.children[0]].forEach((o, i) => o.traverse((c) => { if (i > 1 && (c === suit.glass || c === suit.gear)) return; c.renderOrder = i; }));      // nearest first: whatever he hides is never painted
scene.add(lawn.group, suit.group, pool.group); hollow.add(suit.casters, pool.under); resize(); addEventListener('resize', resize); const fill = () => { casters.add(suit.casters, pool.casters, lawn.casters); }; fill(); const place = lawn.place.bind(lawn); lawn.place = (...a) => { hollow.add(suit.casters); place(...a); fill(); };
apply(0); advance(1 / 60); await renderer.compileAsync(scene, camera); draw();
ready = true; document.documentElement.dataset.intro = 'ready'; count.textContent = 'Scroll'; renderer.setAnimationLoop(frame); { const off = () => { $('#first')?.remove(); }; stage.addEventListener('transitionend', off, { once: true }); setTimeout(off, 6000); }     // the still goes only when the live picture fully covers it
 if (wish) go(1);
if (!low) model('gear').then((g) => suit.refine(g)).catch(() => {});     // strong graphics: finer gear follows while he already dreams
window.intro = { step(dt) { advance(dt); apply(progress); draw(); }, go, gpu, low, info: () => ({ fps: Math.round(1000 / slow), scale, ratio: renderer.getPixelRatio(), progress, tris: renderer.info.render.triangles }), hold(p, t = null) { renderer.setAnimationLoop(null); progress = goal = p; if (t !== null) { shared.uTime.value = t; suit.phase = (t / suit.head.period) % 1; look.x = look.y = 0; suit.update(0); pool.update(t); } apply(p); post.fresh = clouds.fresh = true; tick = 0; for (let i = 0; i < 14; i++) { clouds.fresh = i === 0; draw(); } }, run() { last = performance.now(); renderer.setAnimationLoop(frame); }, scene, camera, renderer, post, suit, lawn, pool, clouds, wind, shared, lean, look, view, LENS };
