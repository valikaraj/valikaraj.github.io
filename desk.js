{
/* Header scene: a cozy 3D study. She types with headphones on; every click makes her get up and pin a sticky note
   (one of Valika's skills) on the corkboard behind the monitor. three.js r128. */
const T = window.THREE;
const hero = document.querySelector('.hero');
const host = document.getElementById('desk');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const glOK = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl') || c.getContext('experimental-webgl')); } catch (e) { return false; } })();
if (host) {
  if (!T || !glOK) hero.classList.add('nogl');
  else { try { start(); } catch (e) { console.error(e); hero.classList.add('nogl'); } }
}

function start() {
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(36, 1, 0.1, 60);
  const LOOK = new T.Vector3(0.15, 1.3, 0.6);
  const CAM_DIR = new T.Vector3(2.6, 0.8, 3.0).normalize();
  const CAM_DIST = 4.5;

  /* ---------- materials ---------- */
  const grad = new T.DataTexture(new Uint8Array([110, 110, 110, 185, 185, 185, 255, 255, 255]), 3, 1, T.RGBFormat);
  grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;
  const M = (c, o) => new T.MeshToonMaterial(Object.assign({ color: c, gradientMap: grad }, o || {}));
  const cnv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
  const add = (mesh, parent, shadow) => { if (shadow !== false) { mesh.castShadow = true; mesh.receiveShadow = true; } (parent || scene).add(mesh); return mesh; };
  const box = (w, h, d, mat, x, y, z, parent) => { const m = add(new T.Mesh(new T.BoxGeometry(w, h, d), mat), parent); m.position.set(x, y, z); return m; };
  const cyl = (r1, r2, h, mat, x, y, z, parent, seg) => { const m = add(new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg || 20), mat), parent); m.position.set(x, y, z); return m; };
  const sph = (r, mat, x, y, z, parent) => { const m = add(new T.Mesh(new T.SphereGeometry(r, 20, 14), mat), parent); m.position.set(x, y, z); return m; };

  /* ---------- lights ---------- */
  const hemi = new T.HemisphereLight(0xfff4ea, 0xd9c9e6, 0.6); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffffff, 0.55); sun.position.set(-3.5, 4.2, 3.2); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -1, near: 0.5, far: 12 });
  sun.shadow.bias = -0.0015; scene.add(sun);
  const lamp = new T.PointLight(0xffc38a, 0.4, 4.5, 1.6); lamp.position.set(0.72, 1.12, 0.32); scene.add(lamp);
  const glow = new T.PointLight(0x9fd3ff, 0.25, 2.2, 2); glow.position.set(0.1, 1.1, 0.6); scene.add(glow);

  /* ---------- room ---------- */
  const floorTex = cnv(512, 512, (x, w, h) => {
    for (let i = 0; i < 8; i++) { x.fillStyle = ['#e7c7a5', '#dfbd99', '#ebcdad', '#e2c19f'][i % 4]; x.fillRect(0, i * 64, w, 64);
      x.fillStyle = 'rgba(120,80,50,.18)'; x.fillRect(0, i * 64, w, 2); x.fillRect((i * 173) % w, i * 64, 2, 64); }
  });
  floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(3, 3);
  const floor = add(new T.Mesh(new T.PlaneGeometry(10, 10), M(0xffffff, { map: floorTex })), scene); floor.rotation.x = -Math.PI / 2; floor.position.z = 3;
  const wallMat = M(0xf7dccf);
  const back = add(new T.Mesh(new T.PlaneGeometry(10, 5), wallMat)); back.position.set(0, 2.5, 0);
  const left = add(new T.Mesh(new T.PlaneGeometry(10, 5), M(0xf2e2dc))); left.rotation.y = Math.PI / 2; left.position.set(-2.6, 2.5, 3);
  box(10, 0.1, 0.03, M(0xffffff), 0, 0.05, 0.015); box(0.03, 0.1, 10, M(0xffffff), -2.585, 0.05, 3);
  const rug = add(new T.Mesh(new T.CircleGeometry(1.05, 48), M(0xc9e9e2)), scene, false); rug.rotation.x = -Math.PI / 2; rug.position.set(0.1, 0.005, 1.45); rug.receiveShadow = true;

  // window on the left wall (sky changes with the theme)
  let skyDark = null;
  const skyCanvas = document.createElement('canvas'); skyCanvas.width = 256; skyCanvas.height = 320;
  const skyTex = new T.CanvasTexture(skyCanvas);
  function drawSky(dark) {
    if (skyDark === dark) return; skyDark = dark;
    const x = skyCanvas.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 320);
    if (dark) { g.addColorStop(0, '#1b2440'); g.addColorStop(1, '#4b4a7a'); } else { g.addColorStop(0, '#9fd3f0'); g.addColorStop(1, '#ffe1cf'); }
    x.fillStyle = g; x.fillRect(0, 0, 256, 320);
    if (dark) { x.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { x.globalAlpha = Math.random() * 0.8 + 0.2; x.fillRect(Math.random() * 256, Math.random() * 220, 2, 2); }
      x.globalAlpha = 1; x.fillStyle = '#fff6d8'; x.beginPath(); x.arc(180, 70, 22, 0, 7); x.fill(); }
    else { x.fillStyle = '#ffffff'; [[60, 90, 34], [96, 82, 26], [170, 150, 30], [200, 144, 22]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }); }
    x.fillStyle = dark ? '#2f3f55' : '#a9d7b4'; x.beginPath(); x.moveTo(0, 320); x.quadraticCurveTo(70, 230, 140, 270); x.quadraticCurveTo(200, 225, 256, 262); x.lineTo(256, 320); x.fill();
    skyTex.needsUpdate = true;
  }
  const win = new T.Group(); win.position.set(-2.58, 1.7, 1.1); win.rotation.y = Math.PI / 2; scene.add(win);
  add(new T.Mesh(new T.PlaneGeometry(1.0, 1.25), new T.MeshBasicMaterial({ map: skyTex })), win, false).position.z = 0.005;
  const frameM = M(0xffffff);
  box(1.12, 0.06, 0.06, frameM, 0, 0.65, 0.03, win); box(1.12, 0.06, 0.06, frameM, 0, -0.65, 0.03, win);
  box(0.06, 1.3, 0.06, frameM, -0.53, 0, 0.03, win); box(0.06, 1.3, 0.06, frameM, 0.53, 0, 0.03, win);
  box(0.04, 1.25, 0.04, frameM, 0, 0, 0.03, win); box(1.25, 0.06, 0.18, frameM, 0, -0.7, 0.08, win);
  const curtainM = M(0xf4b8c8);
  box(0.22, 1.5, 0.04, curtainM, -0.68, -0.05, 0.09, win); box(0.22, 1.5, 0.04, curtainM, 0.68, -0.05, 0.09, win);

  // framed koi print + shelf with books
  const koiTex = cnv(200, 260, (x, w, h) => {
    x.fillStyle = '#bfe9e2'; x.fillRect(0, 0, w, h);
    const fish = (cx, cy, a, c) => { x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = c; x.beginPath(); x.ellipse(0, 0, 18, 46, 0, 0, 7); x.fill();
      x.beginPath(); x.moveTo(0, 40); x.lineTo(-16, 70); x.lineTo(16, 70); x.fill(); x.fillStyle = '#ff7a3d'; x.beginPath(); x.ellipse(0, -14, 12, 14, 0, 0, 7); x.fill(); x.restore(); };
    fish(70, 110, 0.5, '#fff8f0'); fish(130, 160, -2.4, '#ffcf6b');
    x.fillStyle = '#8fcf8c'; x.beginPath(); x.arc(150, 60, 26, 0.4, 6.0); x.lineTo(150, 60); x.fill();
  });
  const pic = new T.Group(); pic.position.set(-1.45, 1.85, 0.02); scene.add(pic);
  box(0.5, 0.64, 0.03, M(0xffffff), 0, 0, 0, pic);
  add(new T.Mesh(new T.PlaneGeometry(0.42, 0.56), M(0xffffff, { map: koiTex })), pic, false).position.z = 0.017;
  const shelf = new T.Group(); shelf.position.set(1.55, 1.5, 0.14); scene.add(shelf);
  box(0.8, 0.04, 0.26, M(0xffffff), 0, 0, 0, shelf);
  [[0xf4a7b9, 0.24], [0x9fd8d0, 0.28], [0xf6d27e, 0.22], [0xb9a7d9, 0.26], [0x9cc3e8, 0.2]].forEach(([c, h], i) => box(0.06, h, 0.18, M(c), -0.3 + i * 0.075, 0.02 + h / 2, 0, shelf));
  const pot = cyl(0.07, 0.055, 0.12, M(0xf2b7a0), 0.22, 0.08, 0, shelf);
  for (let i = 0; i < 6; i++) { const l = sph(0.06, M(0x7cc47f), 0.22 + Math.cos(i) * 0.05, 0.2 + (i % 3) * 0.04, Math.sin(i) * 0.04, shelf); l.scale.set(0.6, 1.4, 0.6); l.rotation.z = Math.cos(i * 2) * 0.6; }

  /* ---------- desk ---------- */
  const deskTop = M(0xe3c09a), deskLeg = M(0xffffff);
  box(1.9, 0.05, 0.66, deskTop, 0.05, 0.74, 0.43);
  [[-0.85, 0.15], [0.95, 0.15], [-0.85, 0.72], [0.95, 0.72]].forEach(([x, z]) => box(0.05, 0.72, 0.05, deskLeg, x, 0.36, z));
  box(0.42, 0.55, 0.58, deskLeg, -0.6, 0.43, 0.42); box(0.36, 0.015, 0.01, M(0xd9c9b8), -0.6, 0.55, 0.715); box(0.36, 0.015, 0.01, M(0xd9c9b8), -0.6, 0.38, 0.715);

  // monitor with live code
  const CODE = [
    ['from agents import Agent, tool', 'k'], ['', ''], ['@tool', 'd'], ['def search_docs(query: str):', 'k'],
    ['    return vector_store.search(query, k=5)', 'k'], ['', ''], ['agent = Agent(', ''], ['    model="claude",', 's'],
    ['    tools=[search_docs, mcp_server],', ''], [')', ''], ['', ''], ['plan = agent.run("Summarize my notes")', 's'], ['print(plan.next_steps)', '']
  ];
  const codeCanvas = document.createElement('canvas'); codeCanvas.width = 512; codeCanvas.height = 300;
  const codeTex = new T.CanvasTexture(codeCanvas);
  let typed = 140, codeTimer = 0; const totalChars = CODE.reduce((a, l) => a + l[0].length + 1, 0);
  function drawCode() {
    const x = codeCanvas.getContext('2d'); x.fillStyle = '#1f2430'; x.fillRect(0, 0, 512, 300);
    x.fillStyle = '#2a3140'; x.fillRect(0, 0, 512, 26); ['#ff6b6b', '#ffd166', '#6bd68a'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(16 + i * 18, 13, 5, 0, 7); x.fill(); });
    x.fillStyle = '#9aa7bd'; x.font = '600 13px monospace'; x.fillText('agent.py', 80, 18);
    x.font = '15px monospace'; let left = typed, y = 50;
    for (const [line, kind] of CODE) {
      if (left <= 0) break;
      const s = line.slice(0, left); left -= line.length + 1;
      x.fillStyle = '#5c6780'; x.fillText(String((y - 50) / 19 + 1).padStart(2), 8, y);
      const kw = /^(\s*)(from|def|return|import|print)\b/.exec(s);
      x.fillStyle = kind === 'd' ? '#ffd166' : kind === 's' && s.includes('"') ? '#e8eef8' : '#e8eef8'; x.fillText(s, 34, y);
      if (kw) { x.fillStyle = '#ff8fb1'; x.fillText(kw[1] + kw[2], 34, y); }
      const q = s.indexOf('"'); if (q >= 0) { x.fillStyle = '#8fe0a8'; x.fillText(' '.repeat(q) + s.slice(q), 34, y); }
      y += 19;
    }
    if (Math.floor(performance.now() / 500) % 2) { x.fillStyle = '#e8eef8'; x.fillRect(34 + 0, y - 14, 0, 0); }
    codeTex.needsUpdate = true;
  }
  const mon = new T.Group(); mon.position.set(0.1, 0.765, 0.26); scene.add(mon);
  cyl(0.13, 0.15, 0.02, M(0xd7dbe0), 0, 0.01, 0, mon); box(0.05, 0.3, 0.03, M(0xd7dbe0), 0, 0.16, -0.03, mon);
  box(0.76, 0.46, 0.03, M(0x2b2f36), 0, 0.42, 0, mon);
  add(new T.Mesh(new T.PlaneGeometry(0.72, 0.42), new T.MeshBasicMaterial({ map: codeTex })), mon, false).position.set(0, 0.42, 0.016);

  // laptop with a training curve
  const lapCanvas = document.createElement('canvas'); lapCanvas.width = 320; lapCanvas.height = 200;
  const lapTex = new T.CanvasTexture(lapCanvas); let curve = 0;
  function drawLap() {
    const x = lapCanvas.getContext('2d'); x.fillStyle = '#fbfaf7'; x.fillRect(0, 0, 320, 200);
    x.fillStyle = '#f0e9df'; x.fillRect(0, 0, 320, 22); x.fillStyle = '#5b6472'; x.font = '600 12px sans-serif'; x.fillText('train.ipynb', 10, 15);
    x.strokeStyle = '#d6cfc4'; x.lineWidth = 1; x.beginPath(); x.moveTo(30, 40); x.lineTo(30, 175); x.lineTo(300, 175); x.stroke();
    x.strokeStyle = '#f08a8a'; x.lineWidth = 3; x.beginPath();
    const n = Math.floor(curve * 60);
    for (let i = 0; i <= n; i++) { const u = i / 60, px = 30 + u * 270, py = 60 + 105 * (1 - Math.exp(-u * 4)) + Math.sin(i * 1.7) * 3; i ? x.lineTo(px, 200 - py) : x.moveTo(px, 200 - py); }
    x.stroke();
    x.strokeStyle = '#7cc4bb'; x.beginPath();
    for (let i = 0; i <= n; i++) { const u = i / 60, px = 30 + u * 270, py = 50 + 80 * (1 - Math.exp(-u * 3.2)) + Math.cos(i * 1.3) * 3; i ? x.lineTo(px, 200 - py) : x.moveTo(px, 200 - py); }
    x.stroke(); lapTex.needsUpdate = true;
  }
  const lap = new T.Group(); lap.position.set(-0.5, 0.765, 0.52); lap.rotation.y = 0.35; scene.add(lap);
  box(0.42, 0.018, 0.28, M(0xd7dbe0), 0, 0.009, 0, lap);
  const lid = new T.Group(); lid.position.set(0, 0.018, -0.14); lid.rotation.x = -0.28; lap.add(lid);
  box(0.42, 0.28, 0.012, M(0xd7dbe0), 0, 0.14, 0, lid);
  add(new T.Mesh(new T.PlaneGeometry(0.39, 0.25), new T.MeshBasicMaterial({ map: lapTex })), lid, false).position.set(0, 0.14, 0.007);

  // keyboard, mouse, mug with steam, lamp, books, plant
  box(0.46, 0.02, 0.15, M(0xffffff), 0.12, 0.775, 0.6);
  for (let r = 0; r < 3; r++) box(0.42, 0.006, 0.03, M(0xe9e4f2), 0.12, 0.788, 0.555 + r * 0.04);
  const mouse = sph(0.035, M(0xffffff), 0.5, 0.775, 0.62); mouse.scale.set(1, 0.5, 1.4);
  cyl(0.045, 0.04, 0.1, M(0xf4a7b9), 0.66, 0.815, 0.44);
  const handle = add(new T.Mesh(new T.TorusGeometry(0.028, 0.008, 8, 16), M(0xf4a7b9))); handle.position.set(0.71, 0.82, 0.44); handle.rotation.y = Math.PI / 2;
  const steamTex = cnv(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const steam = [0, 1, 2].map(i => { const s = new T.Sprite(new T.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false })); s.scale.set(0.09, 0.09, 1); scene.add(s); return { s, o: i / 3 }; });
  const lampG = new T.Group(); lampG.position.set(0.82, 0.765, 0.2); scene.add(lampG);
  cyl(0.08, 0.09, 0.025, M(0x9fd8d0), 0, 0.012, 0, lampG);
  const arm1 = cyl(0.012, 0.012, 0.34, M(0x9fd8d0), 0, 0.18, 0, lampG); arm1.rotation.z = 0.25;
  const shade = add(new T.Mesh(new T.ConeGeometry(0.1, 0.13, 24, 1, true), M(0x9fd8d0, { side: T.DoubleSide })), lampG); shade.position.set(-0.08, 0.36, 0.04); shade.rotation.z = 0.7;
  const bulb = new T.Mesh(new T.SphereGeometry(0.035, 14, 10), new T.MeshBasicMaterial({ color: 0xfff1c9 })); bulb.position.set(-0.11, 0.32, 0.04); lampG.add(bulb);
  [[0xb9a7d9, 0.05], [0xf6d27e, 0.045], [0x9cc3e8, 0.04]].forEach(([c, h], i) => box(0.24, h, 0.17, M(c), -0.72, 0.79 + i * 0.047, 0.22).rotation.y = i * 0.12 - 0.1);
  cyl(0.06, 0.05, 0.1, M(0xf2b7a0), -0.88, 0.815, 0.62);
  for (let i = 0; i < 7; i++) { const l = sph(0.05, M(0x7cc47f), -0.88 + Math.cos(i * 1.3) * 0.04, 0.9 + (i % 3) * 0.035, 0.62 + Math.sin(i * 1.3) * 0.04); l.scale.set(0.55, 1.5, 0.55); l.rotation.set(Math.sin(i) * 0.5, 0, Math.cos(i * 2) * 0.7); }

  /* ---------- corkboard ---------- */
  const BX = 0.1, BY = 1.8, BW = 1.5, BH = 0.74;
  const corkTex = cnv(512, 256, (x, w, h) => {
    x.fillStyle = '#d3a374'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(120,75,35,.22)' : 'rgba(255,235,205,.25)'; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
  const cork = add(new T.Mesh(new T.PlaneGeometry(BW, BH), M(0xffffff, { map: corkTex })), scene, false);
  cork.position.set(BX, BY, 0.02); cork.receiveShadow = true;
  const fM = M(0xc89a6e);
  box(BW + 0.08, 0.04, 0.04, fM, BX, BY + BH / 2 + 0.02, 0.03); box(BW + 0.08, 0.04, 0.04, fM, BX, BY - BH / 2 - 0.02, 0.03);
  box(0.04, BH, 0.04, fM, BX - BW / 2 - 0.02, BY, 0.03); box(0.04, BH, 0.04, fM, BX + BW / 2 + 0.02, BY, 0.03);

  /* ---------- sticky notes ---------- */
  const SKILLS = ['Agentic AI', 'MCP servers', 'Python', 'RAG', 'LangGraph', 'AWS', 'scikit-learn', 'Azure ML', 'Claude Code', 'LLM evals', 'Docker', 'Terraform', 'pandas', 'Prompt design', 'Kubernetes', 'Tool calling', 'Big Data', 'ML pipelines'];
  const NOTE_COL = ['#fff2a8', '#ffd1dc', '#c9f0e4', '#cfe3ff', '#e5d9ff', '#ffe0c2'];
  let si = 0, ci = 0;
  const noteGeo = new T.PlaneGeometry(0.22, 0.22);
  const shGeo = new T.PlaneGeometry(0.22, 0.22);
  const shMat = new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16, depthWrite: false });
  function noteTex(text, col) {
    return cnv(160, 160, (x) => {
      x.fillStyle = col; x.fillRect(0, 0, 160, 160);
      x.fillStyle = 'rgba(0,0,0,.06)'; x.fillRect(0, 0, 160, 26);
      x.fillStyle = '#3b3340'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const words = text.split(' '); let size = 30; x.font = `600 ${size}px Fredoka, Nunito, sans-serif`;
      while (Math.max(...words.map(w => x.measureText(w).width)) > 136 && size > 18) { size -= 2; x.font = `600 ${size}px Fredoka, Nunito, sans-serif`; }
      const lines = words.length > 1 && x.measureText(text).width > 136 ? words : [text];
      lines.forEach((l, i) => x.fillText(l, 80, 88 + (i - (lines.length - 1) / 2) * size * 1.1));
    });
  }
  const notes = [];
  let zi = 0;
  function makeNote(text) {
    const g = new T.Group();
    const m = new T.Mesh(noteGeo, new T.MeshBasicMaterial({ map: noteTex(text, NOTE_COL[ci++ % NOTE_COL.length]), color: 0xf2f2f2 }));
    const s = new T.Mesh(shGeo, shMat); s.position.set(0.012, -0.014, -0.004);
    g.add(s, m); scene.add(g); return g;
  }
  function placeOnBoard(g, x, y, rot) { zi++; g.position.set(x, y, 0.028 + (zi % 40) * 0.0006); g.rotation.set(0, 0, rot); }
  const inBoard = (x, y) => x > BX - BW / 2 + 0.1 && x < BX + BW / 2 - 0.1 && y > BY - BH / 2 + 0.1 && y < BY + BH / 2 - 0.1;
  function freeSpot() {
    let best = null, bd = -1;
    for (let k = 0; k < 40; k++) {
      const x = BX - BW / 2 + 0.11 + Math.random() * (BW - 0.22), y = BY - BH / 2 + 0.11 + Math.random() * (BH - 0.22);
      let md = 9; for (const n of notes) md = Math.min(md, Math.hypot(n.g.position.x - x, n.g.position.y - y));
      if (md > bd) { bd = md; best = { x, y }; }
    }
    return best;
  }
  const falling = [];
  function pinNow(x, y) {
    const g = makeNote(SKILLS[si++ % SKILLS.length]); placeOnBoard(g, x, y, (Math.random() - 0.5) * 0.25); notes.push({ g });
    if (notes.length > 16) { const o = notes.shift(); falling.push({ g: o.g, vy: 0, t: 0, spin: (Math.random() - 0.5) * 4 }); }
  }
  [[-0.45, 2.0], [-0.12, 1.66], [0.3, 1.98], [0.62, 1.7], [0.05, 2.02]].forEach(([x, y]) => pinNow(x, y));

  /* ---------- chair ---------- */
  const chair = new T.Group(); chair.position.set(0.05, 0, 1.3); scene.add(chair);
  const chairM = M(0xb9a7d9), chairD = M(0x6f6787);
  box(0.5, 0.07, 0.48, chairM, 0, 0.48, 0, chair);
  box(0.46, 0.3, 0.07, chairM, 0, 0.74, 0.26, chair);
  box(0.06, 0.32, 0.04, chairD, 0, 0.6, 0.24, chair);
  cyl(0.03, 0.03, 0.36, chairD, 0, 0.27, 0, chair);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; const l = box(0.26, 0.03, 0.04, chairD, Math.cos(a) * 0.13, 0.07, Math.sin(a) * 0.13, chair); l.rotation.y = -a; sph(0.03, chairD, Math.cos(a) * 0.25, 0.03, Math.sin(a) * 0.25, chair); }

  /* ---------- her ---------- */
  const skin = M(0xd9a07a), hair = M(0x3a2a24), sweater = M(0xf3a6a0), pants = M(0x4f5d7a), shoe = M(0xffffff), hpM = M(0x9fd8d0), hpPad = M(0xf4b8c8);
  function limb(r1, r2, len, mat) {
    const g = new T.Group();
    cyl(r1, r2, len, mat, 0, -len / 2, 0, g, 14); sph(r1, mat, 0, 0, 0, g); sph(r2, mat, 0, -len, 0, g);
    return g;
  }
  const root = new T.Group(); scene.add(root);
  const pelvis = sph(0.17, pants, 0, 0.02, 0, root); pelvis.scale.set(1, 0.62, 0.8);
  const torso = new T.Group(); root.add(torso);
  cyl(0.15, 0.165, 0.38, sweater, 0, 0.2, 0, torso, 22);
  const shoulders = sph(0.16, sweater, 0, 0.38, 0, torso); shoulders.scale.set(1.28, 0.55, 0.82);
  cyl(0.045, 0.05, 0.1, skin, 0, 0.48, 0, torso);
  const head = new T.Group(); head.position.y = 0.52; torso.add(head);
  sph(0.13, skin, 0, 0.12, 0, head);
  const cap = add(new T.Mesh(new T.SphereGeometry(0.143, 24, 16, 0, Math.PI * 2, 0, 1.75), hair), head); cap.position.set(0, 0.125, 0.008); cap.rotation.x = 0.45;
  const backHair = sph(0.13, hair, 0, 0.09, 0.045, head); backHair.scale.set(1.02, 1.05, 0.9);
  sph(0.07, hair, 0, 0.26, 0.07, head);
  [-1, 1].forEach(s => { sph(0.012, M(0x3a2a24), s * 0.045, 0.125, -0.122, head); const b = sph(0.02, M(0xf4a7a7), s * 0.075, 0.095, -0.105, head); b.scale.set(1, 0.6, 0.4); });
  const band = add(new T.Mesh(new T.TorusGeometry(0.152, 0.018, 8, 28, Math.PI), hpM), head); band.position.set(0, 0.12, 0.0);
  [-1, 1].forEach(s => { const c = cyl(0.058, 0.058, 0.05, hpM, s * 0.152, 0.11, 0, head); c.rotation.z = Math.PI / 2; const p = cyl(0.05, 0.05, 0.025, hpPad, s * 0.128, 0.11, 0, head); p.rotation.z = Math.PI / 2; });
  function arm(side) {
    const sh = new T.Group(); sh.position.set(side * 0.2, 0.37, 0); torso.add(sh);
    sh.add(limb(0.05, 0.045, 0.26, sweater));
    const el = new T.Group(); el.position.y = -0.26; sh.add(el);
    el.add(limb(0.044, 0.038, 0.22, sweater));
    const hand = sph(0.042, skin, 0, -0.265, 0, el);
    return { sh, el, hand };
  }
  function leg(side) {
    const hip = new T.Group(); hip.position.set(side * 0.085, -0.01, 0); root.add(hip);
    hip.add(limb(0.075, 0.062, 0.4, pants));
    const kn = new T.Group(); kn.position.y = -0.4; hip.add(kn);
    kn.add(limb(0.058, 0.05, 0.38, pants));
    const s = sph(0.06, shoe, 0, -0.42, -0.045, kn); s.scale.set(1.05, 0.75, 1.7);
    return { hip, kn };
  }
  const R = arm(1), L = arm(-1), LR = leg(1), LL = leg(-1);

  /* ---------- poses ---------- */
  const SEAT_X = 0.05;
  const SIT = () => ({ root: [SEAT_X, 0.53, 1.3], torso: 0.35, head: -0.12, sr: [0.9, -0.1], sl: [0.9, 0.1], er: 0.4, el: 0.4, hr: 1.45, hl: 1.45, kr: -1.25, kl: -1.25, chair: 1.3 });
  const RISE = (z) => ({ root: [SEAT_X, 0.86, z || 1.05], torso: 0.12, head: 0, sr: [0.15, -0.05], sl: [0.15, 0.05], er: 0.25, el: 0.25, hr: 0, hl: 0, kr: 0, kl: 0, chair: 1.72 });
  const STEP = (x) => ({ root: [x, 0.86, 0.93], torso: 0.18, head: 0.2, sr: [0.2, -0.05], sl: [0.2, 0.05], er: 0.3, el: 0.3, hr: 0, hl: 0, kr: 0, kl: 0, chair: 1.72 });
  function REACH(x, t, push) {
    const lean = push ? 0.5 : 0.44;
    const sx = x + 0.2 * Math.cos(0), sy = 0.86 + 0.37 * Math.cos(lean), sz = 0.93 - 0.37 * Math.sin(lean);
    const phi = Math.atan2(sz - 0.03, -(t.y - sy));
    const rz = Math.max(-0.6, Math.min(0.6, Math.atan2(t.x - sx, 0.55)));
    return { root: [x, 0.86, 0.93], torso: lean, head: 0.5, sr: [phi - lean + (push ? 0.08 : 0), rz], sl: [0.55, 0.08], er: 0.08, el: 0.6, hr: 0, hl: 0, kr: 0, kl: 0, chair: 1.72 };
  }
  const cur = SIT();
  const lerp = (a, b, u) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * u) : a + (b - a) * u;
  const ease = u => u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;

  /* ---------- action timeline ---------- */
  let segs = [], seg = null, held = null, wobble = 0;
  const queue = [];
  const hw = new T.Vector3();
  function noteSegs(t) {
    const x = Math.max(-0.5, Math.min(0.62, t.x - 0.12));
    return [
      { to: () => STEP(x), d: 0.6, walk: true },
      { to: () => REACH(x, t), d: 0.5, start: () => { held = makeNote(SKILLS[si % SKILLS.length]); held.scale.setScalar(0.6); } },
      { to: () => REACH(x, t, true), d: 0.2, end: () => fly(held, t) },
      { to: () => STEP(x), d: 0.4, tail: true }
    ];
  }
  const TAIL = () => [{ to: () => STEP(SEAT_X), d: 0.6, walk: true }, { to: () => RISE(1.05), d: 0.3 }, { to: SIT, d: 0.75, end: () => {} }];
  const flying = [];
  function fly(g, t) {
    if (!g) return; held = null; si++;
    const from = g.position.clone();
    flying.push({ g, from, t, u: 0, rot: (Math.random() - 0.5) * 0.25 });
  }
  function request(t) {
    if (!segs.length && !seg) { segs = [{ to: () => RISE(1.05), d: 0.7 }, ...noteSegs(t), ...TAIL()]; }
    else if (queue.length < 4) queue.push(t);
  }
  function stepTimeline(dt) {
    if (!seg && segs.length) { const s = segs.shift(); seg = { ...s, from: JSON.parse(JSON.stringify(cur)), target: s.to(), u: 0 }; s.start && s.start(); }
    if (!seg) return false;
    seg.u = Math.min(1, seg.u + dt / seg.d);
    const e = ease(seg.u);
    for (const k in seg.target) cur[k] = lerp(seg.from[k], seg.target[k], e);
    if (seg.u >= 1) {
      seg.end && seg.end();
      if (seg.tail && queue.length) { const idx = 0; segs.splice(idx, 0, ...noteSegs(queue.shift())); }
      seg = null;
    }
    return true;
  }

  /* ---------- pose application ---------- */
  function apply(t, busy) {
    const p = cur;
    root.position.set(p.root[0], p.root[1], p.root[2]);
    torso.rotation.x = p.torso + Math.sin(t * 2) * 0.01;
    head.rotation.x = p.head; head.rotation.z = 0;
    R.sh.rotation.set(p.sr[0], 0, p.sr[1]); L.sh.rotation.set(p.sl[0], 0, p.sl[1]);
    R.el.rotation.x = p.er; L.el.rotation.x = p.el;
    LR.hip.rotation.x = p.hr; LL.hip.rotation.x = p.hl; LR.kn.rotation.x = p.kr; LL.kn.rotation.x = p.kl;
    chair.position.z = p.chair;
    if (!busy && !reduce) {           // typing + nodding to the music
      R.el.rotation.x += Math.sin(t * 13) * 0.06; L.el.rotation.x += Math.sin(t * 11 + 1.3) * 0.06;
      R.sh.rotation.x += Math.sin(t * 13) * 0.02; L.sh.rotation.x += Math.sin(t * 11 + 1.3) * 0.02;
      head.rotation.x += Math.sin(t * 8.4) * 0.05; head.rotation.z = Math.sin(t * 4.2) * 0.04;
      torso.rotation.z = Math.sin(t * 4.2) * 0.015;
    } else torso.rotation.z = 0;
    if (seg && seg.walk && !reduce) {  // little steps
      const ph = seg.u * Math.PI * 4;
      LR.hip.rotation.x += Math.sin(ph) * 0.35; LL.hip.rotation.x -= Math.sin(ph) * 0.35;
      LR.kn.rotation.x -= Math.max(0, Math.sin(ph)) * 0.5; LL.kn.rotation.x -= Math.max(0, -Math.sin(ph)) * 0.5;
      root.position.y += Math.abs(Math.sin(ph)) * 0.015;
    }
  }

  /* ---------- clicks ---------- */
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const h = ray.intersectObject(cork)[0];
    const t = h && inBoard(h.point.x, h.point.y) ? { x: h.point.x, y: h.point.y } : freeSpot();
    if (reduce) { pinNow(t.x, t.y); kick(); return; }
    request(t); kick();
  });

  /* ---------- theme ---------- */
  const isDark = () => { const a = document.documentElement.dataset.theme; return a ? a === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
  function theme() {
    const d = isDark();
    drawSky(d);
    hemi.intensity = d ? 0.3 : 0.5; hemi.color.set(d ? 0xb9c3ff : 0xfff4ea); hemi.groundColor.set(d ? 0x3b3555 : 0xd9c9e6);
    sun.intensity = d ? 0.15 : 0.5; sun.color.set(d ? 0x9fb3ff : 0xffffff);
    lamp.intensity = d ? 1.25 : 0.35; glow.intensity = d ? 0.55 : 0.22;
    scene.background = new T.Color(d ? 0x2a2438 : 0xf7dccf);
    kick();
  }
  new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', theme);

  /* ---------- layout ---------- */
  function size() {
    const w = hero.clientWidth, h = hero.clientHeight, a = w / h;
    renderer.setSize(w, h); cam.aspect = a;
    const far = a < 0.8 ? 1.75 : a < 1.15 ? 1.3 : 1;
    cam.position.copy(LOOK).addScaledVector(CAM_DIR, CAM_DIST * far); cam.lookAt(LOOK);
    if (a >= 1.15) cam.setViewOffset(w, h, -w * 0.2, -h * 0.02, w, h);
    else cam.setViewOffset(w, h, 0, -h * 0.2, w, h);
    cam.updateProjectionMatrix(); kick();
  }
  new ResizeObserver(size).observe(hero);

  /* ---------- loop ---------- */
  let raf = 0, prev = 0, time = 0, vis = true;
  function frame(now) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    const dt = Math.min(0.05, prev ? (now - prev) / 1000 : 0.016); prev = now;
    const d = reduce ? 0 : dt; time += d;
    const busy = stepTimeline(d);
    apply(time, busy || !!seg);
    if (held) { R.hand.getWorldPosition(hw); held.position.set(hw.x, hw.y + 0.02, hw.z - 0.05); held.rotation.set(0, 0, 0); }
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i]; f.u = Math.min(1, f.u + d / 0.2);
      const e = ease(f.u);
      f.g.position.set(f.from.x + (f.t.x - f.from.x) * e, f.from.y + (f.t.y - f.from.y) * e, f.from.z + (0.028 - f.from.z) * e);
      f.g.scale.setScalar(0.6 + 0.4 * e);
      if (f.u >= 1) {
        placeOnBoard(f.g, f.t.x, f.t.y, f.rot); notes.push({ g: f.g, pop: 0 }); flying.splice(i, 1); wobble = 1;
        window.PondSound && window.PondSound.pop && window.PondSound.pop();
        if (notes.length > 16) { const o = notes.shift(); falling.push({ g: o.g, vy: 0, t: 0, spin: (Math.random() - 0.5) * 4 }); }
      }
    }
    for (const n of notes) if (n.pop !== undefined && n.pop < 1) { n.pop = Math.min(1, n.pop + d / 0.35); n.g.scale.setScalar(1 + Math.sin(n.pop * Math.PI) * 0.18); }
    for (let i = falling.length - 1; i >= 0; i--) {
      const f = falling[i]; f.t += d; f.vy -= 3.5 * d; f.g.position.y += f.vy * d; f.g.position.z += d * 0.5; f.g.rotation.z += f.spin * d;
      if (f.g.position.y < 0.02) { scene.remove(f.g); falling.splice(i, 1); }
    }
    wobble = Math.max(0, wobble - d * 3);
    cork.position.z = 0.02 + Math.sin(wobble * 20) * 0.003 * wobble;
    // screens
    codeTimer += d;
    if (!seg && !segs.length && codeTimer > 0.09) { codeTimer = 0; typed = typed >= totalChars + 25 ? 0 : typed + 2; drawCode(); }
    if (Math.random() < d * 2) { curve = curve >= 1 ? 0 : curve + 0.02; drawLap(); }
    steam.forEach(s => { const u = (time * 0.35 + s.o) % 1; s.s.position.set(0.66 + Math.sin(u * 6 + s.o * 5) * 0.02, 0.88 + u * 0.28, 0.44); s.s.material.opacity = Math.sin(u * Math.PI) * 0.7; s.s.scale.setScalar(0.06 + u * 0.08); });
    renderer.render(scene, cam);
    if (!reduce && vis && !document.hidden) raf = requestAnimationFrame(frame); else prev = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) kick(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  drawCode(); drawLap(); theme(); size();
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
    // redraw the starting notes once Fredoka has loaded
    notes.forEach((n, i) => { const m = n.g.children[1]; m.material.map = noteTex(SKILLS[i % SKILLS.length], NOTE_COL[i % NOTE_COL.length]); m.material.needsUpdate = true; });
    kick();
  });
  hero.classList.add('gl');
}
}
