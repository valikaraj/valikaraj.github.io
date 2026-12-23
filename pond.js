{
/* Koi pond header + mini koi stage + zen ambient sound. three.js r128 (global THREE). */
const T = window.THREE;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const glOK = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { return false; } })();
const $id = id => document.getElementById(id);

/* =====================  sound: generated zen ambient  ===================== */
const Sound = window.PondSound = (() => {
  let ctx = null, master = null, verb = null, fxg = null, on = false, timer = 0, lastDrop = 0, idleT = 0;
  let track = null, trackSrc = null, trackFailed = false;
  function loadTrack() {
    fetch('pond-music.mp3').then(r => { if (!r.ok) throw new Error('no track'); return r.arrayBuffer(); })
      .then(b => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej)))
      .then(buf => { track = buf; if (on) playTrack(); })
      .catch(() => { trackFailed = true; if (on) melody(); });
  }
  function playTrack() {
    if (trackSrc) return;
    trackSrc = ctx.createBufferSource(); trackSrc.buffer = track; trackSrc.loop = true;
    const g = ctx.createGain(); g.gain.value = 0.95; trackSrc.connect(g); g.connect(master); trackSrc.start();
  }
  const SCALE = [293.66, 329.63, 349.23, 440.0, 466.16, 587.33, 659.25, 698.46, 880.0];   // D hirajoshi
  function impulse(sec) {
    const n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    return b;
  }
  function noiseBuf(sec, brown) {
    const n = ctx.sampleRate * sec, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  function out(node, dry, wet) { const a = ctx.createGain(); a.gain.value = dry; node.connect(a); a.connect(master); const w = ctx.createGain(); w.gain.value = wet; node.connect(w); w.connect(verb); }
  function pluck(f, when, vel) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.003;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, when); lp.frequency.exponentialRampToValueAtTime(700, when + 1.6);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vel, when + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, when + 2.8);
    const g2 = ctx.createGain(); g2.gain.value = 0.25; o2.connect(g2); g2.connect(g); o.connect(g); g.connect(lp); out(lp, 0.55, 0.7);
    o.start(when); o2.start(when); o.stop(when + 3); o2.stop(when + 3);
  }
  let idx = 3;
  function melody() {
    if (!on) return;
    const now = ctx.currentTime + 0.05;
    idx = Math.max(0, Math.min(SCALE.length - 1, idx + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)]));
    pluck(SCALE[idx], now, 0.16 + Math.random() * 0.08);
    if (Math.random() < 0.35) pluck(SCALE[Math.max(0, idx - 2)], now + 0.32, 0.1);
    if (Math.random() < 0.15) pluck(SCALE[idx] / 2, now, 0.08);
    timer = setTimeout(melody, 1300 + Math.random() * 2200);
  }
  function start() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    fxg = ctx.createGain(); fxg.gain.value = 0.9; fxg.connect(ctx.destination);
    verb = ctx.createConvolver(); verb.buffer = impulse(3.2); const vg = ctx.createGain(); vg.gain.value = 0.55; verb.connect(vg); vg.connect(master);
    // water
    const src = ctx.createBufferSource(); src.buffer = noiseBuf(4, true); src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
    const wl = ctx.createOscillator(), wg = ctx.createGain(); wl.frequency.value = 0.08; wg.gain.value = 180; wl.connect(wg); wg.connect(lp.frequency);
    const g = ctx.createGain(); g.gain.value = 0.05; src.connect(lp); lp.connect(g); out(g, 0.8, 0.25); src.start(); wl.start();
  }
  function set(v) {
    if (v && !ctx) start();
    if (!ctx) return;
    on = v; clearTimeout(timer);
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t);
    if (v) { ctx.resume(); master.gain.linearRampToValueAtTime(0.85, t + 2.5); if (track) playTrack(); else if (trackFailed) melody(); }
    else { master.gain.linearRampToValueAtTime(0, t + 0.8); clearTimeout(idleT); idleT = setTimeout(() => { if (!on) ctx.suspend(); }, 900); }
  }
  function fxOut(node, wet) { node.connect(fxg); if (on) { const w = ctx.createGain(); w.gain.value = wet; node.connect(w); w.connect(verb); } }
  function wake() { if (!ctx) start(); ctx.resume(); clearTimeout(idleT); if (!on) idleT = setTimeout(() => { if (!on) ctx.suspend(); }, 1500); }
  function splash(big, always) {
    if (!on && !always) return;
    try { wake(); } catch (e) { return; }
    const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.4, false);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(big ? 1600 : 2200, t); bp.frequency.exponentialRampToValueAtTime(500, t + 0.3); bp.Q.value = 0.9;
    const g = ctx.createGain(); g.gain.setValueAtTime(big ? 0.35 : 0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    s.connect(bp); bp.connect(g); fxOut(g, 0.4); s.start(t); s.stop(t + 0.4);
    drop(big ? 520 : 760, big ? 0.22 : 0.14, true);
  }
  function drop(f, v, always) {
    if (!on && !always) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.12);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); fxOut(g, 0.6); o.start(t); o.stop(t + 0.25);
  }
  function plink() { const n = performance.now(); if (!on || n - lastDrop < 420) return; lastDrop = n; drop(900 + Math.random() * 500, 0.05); }
  function pop() {   // sticky note pinned: soft paper tap + tiny pin click
    try { wake(); } catch (e) { return; }
    const t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.12, false);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 1.2;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    s.connect(bp); bp.connect(g); fxOut(g, 0.2); s.start(t); s.stop(t + 0.12);
    drop(1300, 0.08, true);
  }
  return { set, splash, plink, pop, get on() { return on; } };
})();
// background music removed at the user's request; Sound only plays short click effects.

/* =====================  shared 3D pieces  ===================== */
const NR = 24;
const PAL = {
  light: { a: [0.45, 0.74, 0.70], b: [0.64, 0.86, 0.81], w: [0.74, 0.94, 0.91], s: [1.0, 0.97, 0.93] },
  dark:  { a: [0.06, 0.18, 0.21], b: [0.12, 0.28, 0.31], w: [0.15, 0.34, 0.40], s: [0.40, 0.52, 0.66] }
};
const isDark = () => { const a = document.documentElement.dataset.theme; return a ? a === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const worlds = [];
function onTheme() { for (const w of worlds) { w.theme(); w.kick(); } }
new MutationObserver(onTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', onTheme);

const RIP = `
uniform vec4 uR[${NR}]; uniform float uT;
float ripH(vec2 p, out vec2 g){
  g = vec2(0.0); float h = 0.0;
  for (int i = 0; i < ${NR}; i++) {
    vec4 r = uR[i]; float age = uT - r.z;
    if (age < 0.0 || age > 3.6) continue;
    vec2 d = p - r.xy; float dist = length(d) + 1e-4;
    float x = dist - age * 1.7;
    float env = exp(-x * x * 2.6) * exp(-age * 1.05) * r.w / (1.0 + dist * 0.5);
    h += sin(x * 9.0) * env;
    g += cos(x * 9.0) * 9.0 * env * (d / dist);
  }
  h += 0.04 * sin(p.x * 1.3 + uT * 0.9) + 0.03 * sin(p.y * 1.7 - uT * 0.7);
  g += vec2(0.052 * cos(p.x * 1.3 + uT * 0.9), 0.051 * cos(p.y * 1.7 - uT * 0.7));
  return h;
}`;
const VW = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FLOOR_FS = `
varying vec3 vW; uniform vec3 uA, uB; ${RIP}
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float caus(vec2 p, float t){
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4); return pow(abs(c), 8.0);
}
void main(){
  vec2 p = vW.xz;
  float n = noise(p * 2.4) * 0.6 + noise(p * 6.0) * 0.4;
  vec3 col = mix(uA, uB, n);
  vec2 g; ripH(p, g);
  float c = caus(p * 1.15 - 250.0, uT * 0.45 + 23.0);
  col += vec3(1.0, 1.0, 0.95) * clamp(c, 0.0, 1.0) * 0.32;
  col += 0.06 * length(g);
  float v = smoothstep(15.0, 4.0, length(p * vec2(0.65, 1.0)));
  col *= mix(0.72, 1.0, v);
  gl_FragColor = vec4(col, 1.0);
}`;
const WATER_FS = `
varying vec3 vW; uniform vec3 uW, uS, uCam; ${RIP}
void main(){
  vec2 g; float h = ripH(vW.xz, g);
  vec3 N = normalize(vec3(-g.x * 0.06, 1.0, -g.y * 0.06));
  vec3 V = normalize(uCam - vW);
  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 L = normalize(vec3(-0.35, 1.0, -0.25));
  float sp = pow(max(dot(reflect(-L, N), V), 0.0), 600.0) * smoothstep(0.02, 0.25, length(g));
  float ringv = clamp(abs(h) * 0.9, 0.0, 0.6);
  vec3 col = mix(uW, uS, 0.25 + fr * 0.6) + sp * 0.6 + ringv * 0.35;
  gl_FragColor = vec4(col, clamp(0.26 + fr * 0.4 + ringv * 0.45 + sp * 0.4, 0.0, 0.9));
}`;

function makeWorld(host, camPos, look, fov) {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(fov, 1, 0.1, 100);
  cam.position.set(...camPos); cam.lookAt(...look);
  const U = {
    uT: { value: 0 }, uR: { value: Array.from({ length: NR }, () => new T.Vector4(0, 0, -99, 0)) },
    uA: { value: new T.Vector3() }, uB: { value: new T.Vector3() }, uW: { value: new T.Vector3() }, uS: { value: new T.Vector3() },
    uCam: { value: cam.position }
  };
  const floor = new T.Mesh(new T.PlaneGeometry(60, 40), new T.ShaderMaterial({ uniforms: U, vertexShader: VW, fragmentShader: FLOOR_FS }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.25; scene.add(floor);
  const water = new T.Mesh(new T.PlaneGeometry(60, 40), new T.ShaderMaterial({ uniforms: U, vertexShader: VW, fragmentShader: WATER_FS, transparent: true, depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.renderOrder = 2; scene.add(water);
  let ri = 0;
  const drops = [], crowns = [];
  const dropGeo = new T.SphereGeometry(0.075, 10, 8), dropMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
  const crownGeo = new T.RingGeometry(0.18, 0.32, 48); crownGeo.rotateX(-Math.PI / 2);
  function fx(dt) {
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.vy -= 9 * dt; d.m.position.x += d.vx * dt; d.m.position.y += d.vy * dt; d.m.position.z += d.vz * dt;
      if (d.m.position.y < 0) { scene.remove(d.m); drops.splice(i, 1); if (Math.random() < 0.3) w.ripple(d.m.position.x, d.m.position.z, 0.25); }
    }
    for (let i = crowns.length - 1; i >= 0; i--) {
      const c = crowns[i]; c.t += dt; const u = c.t / 0.7;
      c.m.scale.setScalar(1 + u * c.s); c.m.material.opacity = 0.85 * (1 - u);
      if (u >= 1) { scene.remove(c.m); c.m.material.dispose(); crowns.splice(i, 1); }
    }
  }
  const w = {
    renderer, scene, cam, U, pads: [], raf: 0, vis: true, prev: 0, step: null,
    burst(x, z, n, power) {
      for (let i = 0; i < n; i++) {
        const m = new T.Mesh(dropGeo, dropMat), a = Math.random() * 6.283, s = (0.5 + Math.random() * 1.3) * power;
        m.position.set(x, 0.05, z); m.scale.setScalar(0.7 + Math.random() * 1.0); scene.add(m);
        drops.push({ m, vx: Math.cos(a) * s * 0.7, vy: (1.5 + Math.random() * 2) * power, vz: Math.sin(a) * s * 0.7 });
      }
      for (let k = 0; k < 2; k++) {
        const m = new T.Mesh(crownGeo, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
        m.position.set(x, 0.04, z); scene.add(m); crowns.push({ m, t: -k * 0.15, s: (5 + k * 4) * power });
      }
      w.kick();
    },
    theme() { const p = PAL[isDark() ? 'dark' : 'light']; U.uA.value.set(...p.a); U.uB.value.set(...p.b); U.uW.value.set(...p.w); U.uS.value.set(...p.s); },
    ripple(x, z, amp) { U.uR.value[ri].set(x, z, U.uT.value, amp); ri = (ri + 1) % NR; w.kick(); },
    kick() { if (!w.raf) w.raf = requestAnimationFrame(w.frame); },
    frame(now) {
      w.raf = 0;
      const dt = Math.min(0.05, w.prev ? (now - w.prev) / 1000 : 0.016); w.prev = now;
      const d = reduceMotion ? 0 : dt; U.uT.value += d; fx(d); if (w.step) w.step(d);
      renderer.render(scene, cam);
      if (!reduceMotion && w.vis && !document.hidden) w.raf = requestAnimationFrame(w.frame); else w.prev = 0;
    },
    size(wd, ht) { renderer.setSize(wd, ht); cam.aspect = wd / ht; cam.updateProjectionMatrix(); w.kick(); }
  };
  w.theme(); worlds.push(w);
  new IntersectionObserver(es => { w.vis = es[0].isIntersecting; if (w.vis) w.kick(); }).observe(host);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) w.kick(); });
  return w;
}

const KOI = [
  { base: '#fff8f0', spots: ['#f0552f', '#ff7a3d'], fin: 0xfff3ea },
  { base: '#ffcf6b', spots: ['#ffb43c'], fin: 0xffe2a0 },
  { base: '#fff8f0', spots: ['#f0552f', '#26201f'], fin: 0xfff3ea },
  { base: '#ff8a4c', spots: ['#ff6a2e', '#ffd2a8'], fin: 0xffc29c },
  { base: '#26201f', spots: ['#f0552f', '#fff8f0'], fin: 0x6b5f5c },
  { base: '#fff8f0', spots: ['#ff9a5c'], fin: 0xfff3ea },
  { base: '#f2f0ee', spots: ['#9aa6b8', '#f0552f'], fin: 0xe6e9ef }
];
let G = null;   // shared geometry, built once
function geos() {
  if (G) return G;
  const body = new T.SphereGeometry(1, 28, 18);
  body.rotateX(Math.PI / 2); body.scale(0.28, 0.2, 0.95);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    if (z < 0) { const k = 1 + (z / 0.95) * 0.62; p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); }
    else p.setX(i, p.getX(i) * (1 - z * 0.12));
  }
  body.computeVertexNormals();
  const fs = new T.Shape(); fs.moveTo(0, 0); fs.quadraticCurveTo(-0.22, -0.3, -0.36, -0.68); fs.quadraticCurveTo(-0.05, -0.5, 0, -0.42); fs.quadraticCurveTo(0.05, -0.5, 0.36, -0.68); fs.quadraticCurveTo(0.22, -0.3, 0, 0);
  const tail = new T.ShapeGeometry(fs, 10); tail.rotateX(Math.PI / 2);
  const ps = new T.Shape(); ps.absellipse(0, 0, 0.2, 0.09, 0, Math.PI * 2);
  const pec = new T.ShapeGeometry(ps, 12); pec.rotateX(Math.PI / 2);
  const shadow = new T.PlaneGeometry(0.75, 2.1); shadow.rotateX(-Math.PI / 2);
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const pc = document.createElement('canvas'); pc.width = pc.height = 128; const px = pc.getContext('2d');
  px.fillStyle = '#8fcf8c'; px.fillRect(0, 0, 128, 128); px.strokeStyle = '#78b877'; px.lineWidth = 2;
  for (let a = 0; a < 16; a++) { px.beginPath(); px.moveTo(64, 64); px.lineTo(64 + Math.cos(a / 16 * 6.283) * 64, 64 + Math.sin(a / 16 * 6.283) * 64); px.stroke(); }
  return (G = { body, tail, pec, shadow, shadowTex: new T.CanvasTexture(c), padTex: new T.CanvasTexture(pc) });
}
function koiTex(k, seed) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = k.base; x.fillRect(0, 0, 256, 128);
  let s = seed * 9301 + 49297; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 9; i++) {
    x.fillStyle = k.spots[i % k.spots.length];
    x.beginPath(); x.ellipse(rnd() * 256, 14 + rnd() * 100, 18 + rnd() * 34, 10 + rnd() * 22, rnd() * 3, 0, Math.PI * 2); x.fill();
  }
  const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; return t;
}
function makeKoi(scene, k, seed, size) {
  const g0 = geos();
  const mat = new T.ShaderMaterial({
    uniforms: { map: { value: koiTex(k, seed) }, uPh: { value: 0 }, uSw: { value: 1 } },
    vertexShader: `uniform float uPh, uSw; varying vec2 vUv; varying vec3 vN;
      void main(){ vUv = uv; vec3 p = position; float b = clamp((0.25 - p.z) / 1.2, 0.0, 1.0);
        p.x += sin(p.z * 3.2 - uPh) * 0.13 * b * uSw; vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vN;
      void main(){ vec3 c = texture2D(map, vUv).rgb; float l = 0.55 + 0.5 * max(dot(vN, normalize(vec3(0.2, 0.4, 1.0))), 0.0);
        gl_FragColor = vec4(c * l + pow(1.0 - abs(vN.z), 3.0) * 0.12, 1.0); }`
  });
  const g = new T.Group(); g.rotation.order = 'YXZ';
  g.add(new T.Mesh(g0.body, mat));
  const finMat = new T.MeshBasicMaterial({ color: k.fin, transparent: true, opacity: 0.78, side: T.DoubleSide, depthWrite: false });
  const tail = new T.Mesh(g0.tail, finMat); tail.position.z = -0.86; g.add(tail);
  const pl = new T.Mesh(g0.pec, finMat), pr = new T.Mesh(g0.pec, finMat);
  pl.position.set(0.24, -0.04, 0.32); pr.position.set(-0.24, -0.04, 0.32); g.add(pl, pr);
  g.scale.setScalar(size);
  const sh = new T.Mesh(g0.shadow, new T.MeshBasicMaterial({ map: g0.shadowTex, transparent: true, depthWrite: false }));
  sh.scale.setScalar(size); sh.position.y = -1.22; scene.add(sh); scene.add(g);
  return { g, mat, tail, pl, pr, sh, ph: Math.random() * 6 };
}
function animKoi(f, v, dt) {          // swim cycle: tail, fins, body wave
  f.ph += dt * (4 + v * 6);
  const sw = 0.7 + v * 0.4, tz = -0.86, b = Math.min(1, Math.max(0, (0.25 - tz) / 1.2));
  f.mat.uniforms.uPh.value = f.ph; f.mat.uniforms.uSw.value = sw;
  f.tail.position.x = Math.sin(tz * 3.2 - f.ph) * 0.13 * b * sw;
  f.tail.rotation.y = Math.cos(tz * 3.2 - f.ph) * 0.55 * sw;
  f.pl.rotation.y = 0.5 + Math.sin(f.ph * 0.5) * 0.3; f.pr.rotation.y = -0.5 - Math.sin(f.ph * 0.5) * 0.3;
}
function addPad(w, x, z, r, lotus) {
  const g0 = geos();
  const geo = new T.CircleGeometry(r, 40, 0.35, Math.PI * 2 - 0.5); geo.rotateX(-Math.PI / 2);
  const g = new T.Group(); g.add(new T.Mesh(geo, new T.MeshBasicMaterial({ map: g0.padTex })));
  g.position.set(x, 0.03, z); g.rotation.y = Math.random() * 6;
  const sh = new T.Mesh(new T.CircleGeometry(r * 1.05, 32), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.set(x + 0.3, -1.22, z + 0.4); w.scene.add(sh);
  if (lotus) {
    const petal = new T.SphereGeometry(0.22, 12, 8); petal.scale(0.55, 0.35, 1.2); petal.translate(0, 0.08, 0.22);
    const pm = new T.MeshBasicMaterial({ color: 0xf7b9cb }), pm2 = new T.MeshBasicMaterial({ color: 0xfbd5e0 });
    for (let i = 0; i < 8; i++) { const p = new T.Mesh(petal, i % 2 ? pm : pm2); p.rotation.set(-0.5, i / 8 * 6.283, 0); p.position.set(r * 0.25, 0.05, 0); g.add(p); }
    const ctr = new T.Mesh(new T.SphereGeometry(0.11, 12, 8), new T.MeshBasicMaterial({ color: 0xf6d27e })); ctr.position.set(r * 0.25, 0.14, 0); g.add(ctr);
  }
  w.scene.add(g); w.pads.push({ g, ph: Math.random() * 6 });
}
const bobPads = (w, dt) => { const t = w.U.uT.value; for (const p of w.pads) { p.g.position.y = 0.03 + Math.sin(t * 0.9 + p.ph) * 0.02; p.g.rotation.y += dt * 0.02 * Math.sin(p.ph); } };
const lerpA = (a, b, k) => { const d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * Math.min(1, k); };

/* =====================  header pond  ===================== */
function startPond() {
  const hero = document.querySelector('.hero'), host = $id('pond'), ring = $id('ring');
  const w = makeWorld(host, [0, 11, 5.2], [0, 0, 0.4], 42);
  const { scene, cam, U } = w;
  const fish = [];
  const n = innerWidth < 700 ? 5 : 7;
  for (let i = 0; i < n; i++) {
    const f = makeKoi(scene, KOI[i % KOI.length], i + 3, 0.8 + Math.random() * 0.45);
    Object.assign(f, { x: (Math.random() - 0.5) * 10, z: (Math.random() - 0.5) * 6, y: -0.55 - Math.random() * 0.3, h: Math.random() * 6.28, turn: 0, v: 0.7, base: 0.55 + Math.random() * 0.35 });
    fish.push(f);
  }
  const foods = [], foodGeo = new T.SphereGeometry(0.07, 10, 8), foodMat = new T.MeshBasicMaterial({ color: 0xc98a52 });
  function dropFood(x, z) {
    for (let i = 0; i < 3; i++) { const m = new T.Mesh(foodGeo, foodMat); m.position.set(x + (Math.random() - 0.5) * 0.5, 0.02, z + (Math.random() - 0.5) * 0.5); scene.add(m); foods.push({ m, t: U.uT.value }); }
    while (foods.length > 12) scene.remove(foods.shift().m);
  }
  let BX = 8; const BZ0 = -3.6, BZ1 = 4.4;
  new ResizeObserver(() => {
    w.size(hero.clientWidth, hero.clientHeight);
    BX = Math.max(3, 4.3 * cam.aspect - 0.6);
    if (!w.pads.length) { addPad(w, BX - 1.6, -1.8, 0.95, true); addPad(w, BX - 3.4, 3.2, 0.75, false); addPad(w, -BX + 1.8, 3.4, 0.85, true); addPad(w, 1.2, 3.9, 0.6, false); addPad(w, BX - 0.6, 1.2, 0.55, false); }
  }).observe(hero);

  const ray = new T.Raycaster(), ndc = new T.Vector2(), hit = new T.Vector3(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  let last = null, lastT = 0, cursor = null, cursorV = 0;
  const cv = w.renderer.domElement;
  function toWater(e) {
    const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, z: hit.z } : null;
  }
  cv.addEventListener('pointermove', e => {
    if (ring) { ring.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; ring.style.opacity = 1; }
    const p = toWater(e); if (!p) return;
    const now = performance.now();
    if (cursor) cursorV = Math.hypot(p.x - cursor.x, p.z - cursor.z) / Math.max(1, now - lastT) * 1000;
    cursor = p;
    if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 0.38 || now - lastT > 260) { w.ripple(p.x, p.z, 0.55); Sound.plink(); last = p; }
    lastT = now;
  });
  cv.addEventListener('pointerleave', () => { cursor = null; if (ring) ring.style.opacity = 0; });
  cv.addEventListener('pointerdown', e => {
    const p = toWater(e); if (!p) return;
    let best = null, bd = 1e9;
    for (const f of fish) if (!f.leap) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < bd) { bd = d; best = f; } }
    w.ripple(p.x, p.z, 0.7);
    if (!best || reduceMotion) return;
    const dir = Math.atan2(p.x - best.x, p.z - best.z), d = Math.max(2.4, Math.min(4.6, bd + 0.8));
    best.h = dir;
    best.leap = { t: 0, x0: best.x, z0: best.z, dx: Math.sin(dir), dz: Math.cos(dir), d, out: false, inn: false };
    w.kick();
  });

  w.step = dt => {
    const t = U.uT.value;
    for (const f of fish) {
      if (f.leap) {
        const L = f.leap; L.t += dt / 1.6; const u = Math.min(1, L.t), dist = L.d * u;
        const y = -0.6 + 3.8 * Math.sin(Math.PI * u) - 0.2 * u, dy = 3.8 * Math.PI * Math.cos(Math.PI * u) - 0.2;
        f.x = L.x0 + L.dx * dist; f.z = L.z0 + L.dz * dist;
        f.g.position.set(f.x, y, f.z); f.g.rotation.set(-Math.atan2(dy, L.d) * 0.8, f.h, Math.sin(Math.PI * u) * 0.9);
        f.sh.position.set(f.x + 0.28 + y * 0.25, -1.22, f.z + 0.4 + y * 0.3); f.sh.rotation.y = f.h;
        animKoi(f, 2.2, dt);
        if (!L.out && y > 0) { L.out = true; w.ripple(f.x, f.z, 1.6); w.burst(f.x, f.z, 22, 0.9); Sound.splash(true, true); }
        if (L.out && !L.inn && y < 0 && u > 0.5) { L.inn = true; w.ripple(f.x, f.z, 2.1); w.burst(f.x, f.z, 32, 1.15); Sound.splash(true, true); }
        if (u >= 1) { f.leap = null; f.v = 1.3; f.turn = 0; }
        continue;
      }
      f.turn += (Math.random() - 0.5) * dt * 3; f.turn *= 0.985; f.turn = Math.max(-1.1, Math.min(1.1, f.turn));
      f.h += f.turn * dt;
      let want = f.base;
      if (Math.abs(f.x) > BX - 1 || f.z < BZ0 + 0.6 || f.z > BZ1 - 0.6) f.h = lerpA(f.h, Math.atan2(-f.x, 0.4 - f.z), dt * 1.8);
      let best = null, bd = 7;
      for (const fd of foods) { const d = Math.hypot(fd.m.position.x - f.x, fd.m.position.z - f.z); if (d < bd) { bd = d; best = fd; } }
      if (best) { f.h = lerpA(f.h, Math.atan2(best.m.position.x - f.x, best.m.position.z - f.z), dt * 2.6); want = 1.5;
        if (bd < 0.35) { scene.remove(best.m); foods.splice(foods.indexOf(best), 1); w.ripple(f.x, f.z, 0.7); Sound.plink(); } }
      if (cursor && cursorV > 3) { const d = Math.hypot(cursor.x - f.x, cursor.z - f.z);
        if (d < 1.6) { f.h = lerpA(f.h, Math.atan2(f.x - cursor.x, f.z - cursor.z), dt * 3); want = 1.8; } }
      for (const o of fish) if (o !== f) { const d = Math.hypot(o.x - f.x, o.z - f.z); if (d < 1.1) f.h = lerpA(f.h, Math.atan2(f.x - o.x, f.z - o.z), dt * 0.8); }
      f.v += (want - f.v) * Math.min(1, dt * 1.5);
      f.x += Math.sin(f.h) * f.v * dt; f.z += Math.cos(f.h) * f.v * dt;
      animKoi(f, f.v, dt);
      f.g.position.set(f.x, f.y + Math.sin(t * 0.8 + f.ph * 0.05) * 0.04, f.z);
      f.g.rotation.set(0, f.h, -f.turn * 0.15);
      f.sh.position.set(f.x + 0.28, -1.22, f.z + 0.4); f.sh.rotation.y = f.h;
    }
    bobPads(w, dt);
    for (let i = foods.length - 1; i >= 0; i--) if (t - foods[i].t > 14) { scene.remove(foods[i].m); foods.splice(i, 1); }
    if (!cursor && Math.random() < dt * 0.35) w.ripple((Math.random() - 0.5) * BX * 1.6, BZ0 + Math.random() * (BZ1 - BZ0), 0.45);
  };
  if (!reduceMotion) for (let i = 0; i < 3; i++) setTimeout(() => w.ripple((Math.random() - 0.2) * BX, Math.random() * 3 - 1, 0.9), 400 + i * 700);
  hero.classList.add('gl');
}

/* =====================  AI animation stage: a koi that leaps  ===================== */
function startStage() {
  const host = $id('stage3d'); if (!host) return;
  const w = makeWorld(host, [0, 4.6, 6.6], [0, 0.2, 0], 40);
  const { scene, U } = w;
  addPad(w, -2.6, -0.6, 0.85, true); addPad(w, 2.9, 0.9, 0.7, true); addPad(w, 1.6, -2.4, 0.55, false);
  const R = 1.9;
  const fish = [0, 1, 2].map(i => { const f = makeKoi(scene, KOI[[1, 0, 4][i]], i + 11, i === 0 ? 1.25 : 0.95); f.a = i * 2.1; f.r = R - i * 0.35; f.y = -0.55 - i * 0.12; f.sp = 0.42 + i * 0.07; return f; });
  const hero = fish[0];
  let leap = null;
  const bub = $id('sbub'), btx = $id('sbtxt');
  const lines = ['Hi there!', 'Rendered in real time!', 'Every story needs a hero!', 'Made with code and AI.'];
  let li = 0, bt = 0;
  function say() { if (!bub) return; btx.textContent = lines[li++ % lines.length]; bub.classList.add('on'); clearTimeout(bt); bt = setTimeout(() => bub.classList.remove('on'), 2600); }
  $id('action')?.addEventListener('click', () => {
    say();
    if (leap || reduceMotion) return;
    const x0 = hero.g.position.x, z0 = hero.g.position.z, h = hero.h;
    leap = { t: 0, x0, z0, dx: Math.sin(h), dz: Math.cos(h), out: false, inn: false };
  });
  new ResizeObserver(() => w.size(host.clientWidth, host.clientHeight)).observe(host);
  w.step = dt => {
    for (const f of fish) {
      if (f === hero && leap) {
        leap.t += dt / 1.5; const u = Math.min(1, leap.t), dist = 3.2 * u;
        const y = -0.6 + 2.9 * Math.sin(Math.PI * u) - 0.25 * u;
        const dy = 2.9 * Math.PI * Math.cos(Math.PI * u) - 0.25, ds = 3.2;
        const x = leap.x0 + leap.dx * dist, z = leap.z0 + leap.dz * dist;
        f.g.position.set(x, y, z); f.g.rotation.set(-Math.atan2(dy, ds), f.h, 0);
        f.sh.position.set(x + 0.28, -1.22, z + 0.4);
        f.sh.material.opacity = y > 0 ? 0.35 : 1;
        animKoi(f, 2.2, dt);
        if (!leap.out && y > 0) { leap.out = true; w.ripple(x, z, 1.6); w.burst(x, z, 18, 0.9); Sound.splash(true, true); }
        if (leap.out && !leap.inn && y < 0 && u > 0.5) { leap.inn = true; w.ripple(x, z, 2); w.burst(x, z, 24, 1.1); Sound.splash(true, true); }
        if (u >= 1) { leap = null; f.a = Math.atan2(z, x); f.r = Math.min(2.4, Math.hypot(x, z)); f.sh.material.opacity = 1; }
        continue;
      }
      f.a += dt * f.sp; f.r += (R - f.r) * dt * 0.2;
      const x = Math.cos(f.a) * f.r, z = Math.sin(f.a) * f.r;
      f.h = Math.atan2(-Math.sin(f.a), Math.cos(f.a));            // tangent of the circle
      animKoi(f, 0.8, dt);
      f.g.position.set(x, f.y + Math.sin(U.uT.value + f.a) * 0.04, z);
      f.g.rotation.set(0, f.h, 0.12);
      f.sh.position.set(x + 0.28, -1.22, z + 0.4); f.sh.rotation.y = f.h;
    }
    bobPads(w, dt);
    if (Math.random() < dt * 0.3) w.ripple((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, 0.4);
  };
  host.addEventListener('pointerdown', () => $id('action')?.click());
  host.parentElement.classList.add('gl');
}

if (!T || !glOK) {
  if ($id('pond')) document.querySelector('.hero')?.classList.add('nogl');
  $id('action')?.addEventListener('click', () => { const b = $id('sbub'); if (b) { $id('sbtxt').textContent = 'Hi there!'; b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 2400); } });
} else {
  if ($id('pond')) { try { startPond(); } catch (e) { console.error(e); document.querySelector('.hero')?.classList.add('nogl'); } }
  try { startStage(); } catch (e) { console.error(e); }
}
}
