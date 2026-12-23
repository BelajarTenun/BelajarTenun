{
const S = window.STORY, logos = '<div class="logos"><img src="../jodati/img/logo-putadino.png" alt="Puta Dino Kayangan"><span class="x">×</span><img src="../jodati/img/logo-belajartenun.svg" alt="BelajarTenun"></div>';
document.body.insertAdjacentHTML('afterbegin', '<div class="loading" id="loading"><div>Membuka gulungan kain…<i id="lbar"></i></div></div><canvas id="gl"></canvas><div class="bar" id="bar"></div><div class="chap" id="chap"></div>' +
  `<div class="brand" id="brand">${logos}<h1>${S.title}</h1><p>${S.sub}</p></div><div class="hint" id="hint">↓ geser pelan-pelan ↓</div>` +
  Object.entries(S.caps).map(([k, [h, t]]) => `<div class="cap" data-for="${k}"><b>${h}</b>${t}</div>`).join('') +
  `<div class="end" id="endlogos">${logos}</div><div id="track"></div>`);
}

{
const $ = id => document.getElementById(id);
const cl = v => Math.max(0, Math.min(1, v));
const seg = (p, a, b) => cl((p - a) / (b - a));
const ease = t => t < .5 ? 4*t*t*t : 1 - (-2*t + 2)**3 / 2;
const eout = t => 1 - (1 - t) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
let W0 = innerWidth, H0 = innerHeight, ASP = W0 / H0;

const ORDER = ['open', 'island', 'motif', 'harmony', 'weave', 'end'];
const LABEL = {open: 'Pembuka', island: 'Tidore', motif: 'Motif', harmony: location.pathname.includes('toadore') ? 'Di Pola' : 'Di Kain', weave: 'Menenun', end: 'Penutup'};
const N = ORDER.length, PER = 2.6, T = .2;
$('track').style.height = (N * PER * 100) + 'vh';

/* caption: pecah per kata */
const caps = {};
document.querySelectorAll('.cap').forEach(c => {
  const walk = n => [...n.childNodes].forEach(k => {
    if (k.nodeType === 3 && k.textContent.trim()) {
      const f = document.createDocumentFragment();
      k.textContent.split(/(\s+)/).forEach(w => { if (!w.trim()) { f.append(w); return; }
        const s = document.createElement('span'); s.className = 'w'; s.textContent = w; f.append(s); });
      k.replaceWith(f);
    } else if (k.nodeType === 1 && k.tagName !== 'B') walk(k);
  });
  walk(c); c.querySelectorAll('.w').forEach((w, i) => w.style.transitionDelay = (i * 20) + 'ms');
  caps[c.dataset.for] = c;
});

/* ---------- renderer & pemuatan ---------- */
const renderer = new THREE.WebGLRenderer({canvas: $('gl'), antialias: true, powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.autoClear = false;
const loader = new THREE.TextureLoader();
let pending = 0, done = 0;
const tickLoad = () => { done++; $('lbar').style.setProperty('--p', (done / pending * 100) + '%');
  if (done >= pending) setTimeout(() => { const l = $('loading'); if (l) { l.style.opacity = 0; setTimeout(() => l.remove(), 900); } }, 250); };
const load = url => { pending++; return loader.load(url, tickLoad, undefined, tickLoad); };
const anchorsP = name => fetch(`../jodati/plates/anchors-${name}.json`).then(r => r.json()).catch(() => ({}));

/* tekstur cahaya lembut */
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(.25, 'rgba(241,190,90,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
const GLOW = glowTex();
const glowSprite = (size, color = 0xffffff, op = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: GLOW, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false}));
  s.scale.set(size, size, 1); return s;
};

/* partikel: debu, kunang-kunang, kilau laut */
function particles(n, box, color, size, opts = {}) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i*3] = (Math.random() - .5) * box[0] + (box[3] || 0);
    pos[i*3+1] = (Math.random() - .5) * box[1] + (box[4] || 0);
    pos[i*3+2] = (Math.random() - .5) * box[2] + (box[5] || 0);
    seed[i] = Math.random();
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {uTime: {value: 0}, uColor: {value: new THREE.Color(color)}, uSize: {value: size * renderer.getPixelRatio()},
      uOp: {value: 1}, uRise: {value: opts.rise || .05}, uTw: {value: opts.twinkle ?? 1}, uH: {value: box[1]}, uCy: {value: box[4] || 0}},
    vertexShader: `attribute float seed; uniform float uTime,uSize,uRise,uH,uCy; varying float vS;
      void main(){ vec3 p=position; vS=seed;
        p.y = uCy - uH*.5 + mod(p.y - uCy + uH*.5 + uTime*uRise*(.5+seed), uH);
        p.x += sin(uTime*.6 + seed*40.)*.15; p.z += cos(uTime*.5 + seed*30.)*.1;
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=uSize*(.4+seed)*(10./-mv.z); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOp,uTime,uTw; varying float vS;
      void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,d);
        float tw = mix(1., .5+.5*sin(uTime*(2.+vS*4.)+vS*20.), uTw);
        gl_FragColor=vec4(uColor, a*uOp*tw); }`
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
}

/* siluet manusia: kepala, badan, lengan & kaki yang bisa digerakkan (tinggi 1.7) */
const SIL = new THREE.MeshBasicMaterial({color: 0x0a0806});
function person() {
  const g = new THREE.Group(), m = SIL;
  const head = new THREE.Mesh(new THREE.CircleGeometry(.11, 24), m); head.position.y = 1.58; g.add(head);
  const sh = new THREE.Shape();
  sh.moveTo(-.17, 1.42); sh.quadraticCurveTo(0, 1.5, .17, 1.42); sh.lineTo(.2, .95); sh.lineTo(.24, .35); sh.lineTo(-.24, .35); sh.lineTo(-.2, .95); sh.closePath();
  g.add(new THREE.Mesh(new THREE.ShapeGeometry(sh), m));
  const limb = (w, h) => { const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, -h / 2, 0); return new THREE.Mesh(geo, m); };
  const armL = limb(.08, .62), armR = limb(.08, .62); armL.position.set(-.19, 1.4, .001); armR.position.set(.19, 1.4, .001); g.add(armL, armR);
  const legL = limb(.1, .42), legR = limb(.1, .42); legL.position.set(-.08, .42, -.001); legR.position.set(.08, .42, -.001); g.add(legL, legR);
  g.userData = {armL, armR, legL, legR, head};
  return g;
}
function walk(p, t) { const s = Math.sin(t), u = p.userData; u.legL.rotation.z = s * .35; u.legR.rotation.z = -s * .35; u.armL.rotation.z = -s * .25; u.armR.rotation.z = s * .25; }

/* ---------- panggung latar render Blender ---------- */
const PH = 10, PW = 10 * 864 / 1536;
// layar lebar: jangan paksa latar portrait menutup seluruh lebar (kepotong); tepinya dipudarkan
const WIDE = .75;
const FEATHER = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 4; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#000'); g.addColorStop(.14, '#fff'); g.addColorStop(.86, '#fff'); g.addColorStop(1, '#000');
  x.fillStyle = g; x.fillRect(0, 0, 256, 4); return new THREE.CanvasTexture(c);
})();
function plateStage(file) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0907);
  const cam = new THREE.PerspectiveCamera(40, 1, .05, 100);
  const tex = load(`../jodati/plates/${file}`); tex.minFilter = THREE.LinearFilter;
  const mat = new THREE.MeshBasicMaterial({map: tex});
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), mat));
  const toLocal = a => a ? V3((a[0] - .5) * PW, (.5 - a[1]) * PH, 0) : V3(0, 0, 0);
  const st = {scene, cam, toLocal, push: 0, panX: 0, panY: 0, fx: 0, fy: 0};
  st.frame = () => {
    const asp = ASP, th = Math.tan(THREE.MathUtils.degToRad(20));
    const d = Math.min(PH / (2 * th), PW / (2 * th * Math.min(asp, WIDE))) * .97 * (1 - st.push);
    const alpha = asp > WIDE ? FEATHER : null;
    if (mat.alphaMap !== alpha) { mat.alphaMap = alpha; mat.transparent = !!alpha; mat.needsUpdate = true; }
    const visH = 2 * d * th, visW = visH * asp;
    const mx = Math.max(0, (PW - visW) / 2), my = Math.max(0, (PH - visH) / 2);
    cam.aspect = asp; cam.updateProjectionMatrix();
    cam.position.set(THREE.MathUtils.clamp(st.fx + st.panX, -mx, mx), THREE.MathUtils.clamp(st.fy + st.panY, -my, my), d);
    cam.lookAt(cam.position.x, cam.position.y, 0);
  };
  return st;
}
const scaleBetween = (st, foot, head) => st.toLocal(foot).distanceTo(st.toLocal(head)) / 1.7;
/* ---------- Bab-bab ---------- */
const CH = {};

// Pembuka & penutup: ruang gelap berpartikel emas
function darkStage(endMode) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0907);
  const cam = new THREE.PerspectiveCamera(45, 1, .1, 50); cam.position.z = 7;
  const halo = glowSprite(9, 0xb07a1a, .35); halo.position.set(0, endMode ? .8 : -.3, -3); scene.add(halo);
  const dust = particles(260, [10, 12, 6], 0xf1cf6b, 2.2, {rise: .12}); scene.add(dust);
  return {scene, cam, update(p, t) {
    dust.material.uniforms.uTime.value = t; cam.aspect = ASP; cam.updateProjectionMatrix();
    if (endMode) halo.material.opacity = .25 + seg(p, 0, .5) * .5;
  }};
}
CH.open = darkStage(false);
CH.end = darkStage(true);

// Tidore: laut senja, Kie Matubu, burung, kilau air
CH.island = (() => {
  const st = plateStage('island.jpg');
  const birds = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const wing = s => new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), V3(s * .09, .025, 0), V3(s * .18, -.01, 0)]),
      new THREE.LineBasicMaterial({color: 0x120c08}));
    const L = wing(-1), R = wing(1); g.add(L, R);
    g.userData = {L, R, o: Math.random() * 2.4, y: 2.2 + Math.random() * 1.6, sp: .6 + Math.random() * .4};
    st.scene.add(g); birds.push(g);
  }
  const sparkle = particles(260, [PW * 1.2, .5, .1, 0, -.35, .02], 0xffd9a0, 1.4, {rise: 0, twinkle: 1}); st.scene.add(sparkle);
  const haze = particles(60, [PW, 4, 1, 0, 0, .3], 0xffc890, 5, {rise: .02, twinkle: .3}); haze.material.uniforms.uOp.value = .2; st.scene.add(haze);
  anchorsP('island').then(a => { if (a.horizon) sparkle.position.set(st.toLocal(a.sun || a.horizon).x * .3, st.toLocal(a.horizon).y + .55, 0); });
  st.update = (p, t) => {
    st.push = .02 + ease(p) * .22; st.panY = lerp(-1.2, .6, ease(p)); st.frame();
    birds.forEach((b, i) => { const u = b.userData, x = -PW * .7 + ((t * .25 * u.sp + u.o) % 2.4) * PW * .6;
      b.position.set(x, u.y - p * .5, .2); const f = Math.sin(t * 9 * u.sp + i) * .6; u.L.rotation.z = f; u.R.rotation.z = -f; });
    sparkle.material.uniforms.uTime.value = t; haze.material.uniforms.uTime.value = t;
  };
  return st;
})();


/* ---------- gaya per halaman: warna & lajur diambil dari kain aslinya ---------- */
// stripes: [posisi 0..1 dari atas, tinggi, warna]; repeat: salinan motif (satuan lebar/tinggi motif)
const THEMES = {
  'gamode-mabunga': {mode: 'grow', bg: '#3d5a86', ink: ['#e3a368', '#b8584a', '#b4cbdc'], accent: '#f0b77c', dust: 0xe3a368,
    stripes: [], lattice: '#b9adcf', repeat: [[.77, 1], [-.77, 1], [.77, -1], [-.77, -1], [1.54, 0], [-1.54, 0], [0, 2], [0, -2]], out: 2.3},
  'jou-kota': {mode: 'quad', bg: '#3b3842', split: '#85818c', ink: ['#f4efe4'], accent: '#e6dccb', dust: 0xd8d0e0,
    stripes: [[.04, .09, '#575c78'], [.34, .05, '#6a6d86'], [.80, .08, '#575c78']], repeat: [], out: 1},
  'sakura': {mode: 'bloom', light: true, bg: '#e4dedb', ink: ['#2b3152'], accent: '#e9cdb4', dust: 0x9a7460,
    stripes: [[.10, .025, '#c9a890'], [.22, .006, '#c9a890'], [.33, .012, '#c9a890'], [.72, .012, '#c9a890'], [.82, .07, '#a9c1d6'], [.93, .04, '#a9c1d6']],
    repeat: [[0, 1.7], [0, -1.7], [1.25, .85], [-1.25, .85], [1.25, -.85], [-1.25, -.85]], out: 2.2},
  'toadore': {mode: 'rows', light: true, bg: '#d9d4d3', ink: ['#4d4145', '#a9585a'], accent: '#e8b9b4', dust: 0x8a5f62,
    stripes: [], repeat: [[.97, 0], [-.97, 0], [0, .97], [0, -.97], [.97, .97], [-.97, .97], [.97, -.97], [-.97, -.97]], out: 2.1},
  'pedang-tidore': {mode: 'slash', light: true, bg: '#d8d3c9', ink: ['#c22f45'], accent: '#ff9aa6', dust: 0xc22f45,
    stripes: [[0, 1, 'seam']], repeat: [[.22, 1.9], [-.22, -1.9], [.22, -3.8], [-.22, 3.8]], out: 2.1},
  'peta-indonesia': {mode: 'east', bg: '#c9a489', ink: ['#2f3442'], light: true, accent: '#f0d2b4', dust: 0xfff4e6,
    stripes: [[.08, .06, '#8b8d92'], [.20, .012, '#f1ece4'], [.34, .34, '#8b8d92'], [.74, .012, '#f1ece4'], [.82, .06, '#8b8d92'], [.93, .012, '#f1ece4']], repeat: [], out: 1},
  'mahkota': {mode: 'rise', light: true, bg: '#d9bd97', ink: ['#3f342c'], accent: '#ffe1a6', dust: 0xfff0c4,
    stripes: [[.12, .03, '#c99a55'], [.24, .012, '#f0e2c8'], [.30, .03, '#c99a55'], [.72, .03, '#c99a55'], [.80, .012, '#f0e2c8']],
    repeat: [[1.35, 0]], pair: true, out: 1.9},
  'bunga-nenek-jaenab': {mode: 'frame', light: true, bg: '#d9d8da', ink: ['#383640'], accent: '#d9d3e6', dust: 0x6d6a78,
    stripes: [[.02, .09, '#6e6b73'], [.15, .02, '#6e6b73'], [.76, .006, '#8b8890'], [.90, .05, '#bfb3a8']],
    repeat: [[1.18, 0], [-1.18, 0], [0, -1.3], [1.18, -1.3], [-1.18, -1.3]], out: 2.5},
  'barakati': {"mode": "quad", "bg": "#5b4637", "ink": ["#ead8a4", "#c2402e"], "accent": "#f0c868", "dust": 15779944, "stripes": [[0.06, 0.05, "#3c2e24"], [0.16, 0.012, "#d8b56a"], [0.78, 0.012, "#d8b56a"], [0.86, 0.07, "#3c2e24"]], "repeat": [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]], "out": 2.0},
  'tobaru': {"mode": "rows", "bg": "#3b4a5a", "ink": ["#efe6d4", "#d4a24c"], "accent": "#e9c27a", "dust": 15319674, "stripes": [[0.1, 0.03, "#25303c"], [0.2, 0.01, "#efe6d4"], [0.8, 0.01, "#efe6d4"], [0.88, 0.04, "#25303c"]], "repeat": [[0, 1.6], [0, -1.6], [0.5, 3.2], [-0.5, -3.2]], "out": 2.0},
  'marasante': {"mode": "rise", "bg": "#24344a", "ink": ["#dfe6ee", "#d9583b"], "accent": "#ff9a6a", "dust": 16751210, "stripes": [[0.05, 0.06, "#17222f"], [0.9, 0.06, "#17222f"], [0.17, 0.01, "#d9583b"], [0.8, 0.01, "#d9583b"]], "repeat": [[1.15, 0], [-1.15, 0], [0.57, 1.2], [-0.57, 1.2], [0.57, -1.2], [-0.57, -1.2]], "out": 2.1},
  'borero': {"mode": "east", "light": true, "bg": "#e8e1d3", "ink": ["#2f3442", "#a24a3a"], "accent": "#c99a6a", "dust": 8022618, "stripes": [[0.08, 0.02, "#2f3442"], [0.13, 0.006, "#2f3442"], [0.85, 0.006, "#2f3442"], [0.9, 0.02, "#2f3442"]], "repeat": [[0, 1.5], [0, -1.5]], "out": 1.6},
  'burung-bidadari': {"mode": "bloom", "light": true, "bg": "#dde2d6", "ink": ["#2e4a3a", "#6b3f86", "#8f9a8a"], "accent": "#b6d6a8", "dust": 7049050, "stripes": [[0.07, 0.03, "#2e4a3a"], [0.88, 0.03, "#2e4a3a"], [0.14, 0.006, "#6b3f86"]], "repeat": [[1.1, 0.9], [-1.1, 0.9], [1.1, -0.9], [-1.1, -0.9]], "out": 2.1},
  'marimoi': {"mode": "frame", "light": true, "bg": "#e3d6c2", "ink": ["#4a3a2e", "#b8584a"], "accent": "#e7b08a", "dust": 9071182, "stripes": [[0.06, 0.04, "#8a6a4e"], [0.12, 0.008, "#b8584a"], [0.84, 0.008, "#b8584a"], [0.9, 0.04, "#8a6a4e"]], "repeat": [[1.1, 0], [-1.1, 0], [0.55, 1.3], [-0.55, 1.3], [0.55, -1.3], [-0.55, -1.3]], "out": 2.2},
  'pala': {"mode": "grow", "bg": "#4d5b3c", "ink": ["#e6d6a8", "#c23a2e", "#8a5a32"], "accent": "#f0c890", "dust": 15779984, "stripes": [[0.05, 0.05, "#323c27"], [0.9, 0.05, "#323c27"], [0.15, 0.01, "#c23a2e"], [0.82, 0.01, "#c23a2e"]], "repeat": [[1.15, 0], [-1.15, 0], [0.57, 1.1], [-0.57, 1.1], [0.57, -1.1], [-0.57, -1.1]], "out": 2.2},
};
const SLUG = location.pathname.replace(/index\.html$/, '').split('/').filter(Boolean).pop();
const TH = THEMES[SLUG] || THEMES['gamode-mabunga'];
document.documentElement.style.setProperty('--gold2', TH.accent);
document.documentElement.style.setProperty('--gold', TH.accent);
if (TH.light) document.body.classList.add('light');

function clothBg() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = TH.bg; x.fillRect(0, 0, 512, 1024);
  if (TH.split) { x.fillStyle = TH.split; x.fillRect(256, 0, 256, 1024); }
  TH.stripes.forEach(([y, h, col]) => {
    if (col === 'seam') { x.fillStyle = 'rgba(90,80,70,.14)'; [128, 300, 452].forEach(s => x.fillRect(s, 0, 3, 1024)); return; }
    x.globalAlpha = .75; x.fillStyle = col; x.fillRect(0, y * 1024, 512, h * 1024); x.globalAlpha = 1;
  });
  for (let y = 0; y < 1024; y += 3) { x.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .07})`; x.fillRect(0, y, 512, 1); }
  for (let i = 0; i < 512; i += 3) { x.fillStyle = `rgba(0,0,0,${Math.random() * .045})`; x.fillRect(i, 0, 1, 1024); }
  const g = x.createRadialGradient(256, 430, 150, 256, 512, 720); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.34)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 1024);
  return new THREE.CanvasTexture(c);
}
const BG = clothBg();
[CH.open, CH.end].forEach(c => {
  c.scene.background = new THREE.Color(TH.bg).multiplyScalar(.22);
  c.scene.children.forEach(o => { if (o.isSprite) o.material.color.set(TH.accent); else if (o.isPoints) o.material.uniforms.uColor.value.set(TH.accent); });
});

// satu petak = segumpal benang sulam
const STITCH = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const y = 3 + i * 15, g = x.createLinearGradient(0, y, 0, y + 13);
    g.addColorStop(0, '#d2d2d2'); g.addColorStop(.4, '#fff'); g.addColorStop(1, '#8f8f8f');
    x.fillStyle = g; x.beginPath();
    x.moveTo(8, y); x.lineTo(56, y); x.quadraticCurveTo(64, y + 6.5, 56, y + 13); x.lineTo(8, y + 13); x.quadraticCurveTo(0, y + 6.5, 8, y); x.fill();
  }
  return new THREE.CanvasTexture(c);
})();
const stitches = (n, size) => new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size),
  new THREE.MeshBasicMaterial({map: STITCH, transparent: true, depthWrite: false, side: THREE.DoubleSide}), n);
const tint = i => new THREE.Color(TH.ink[i] || TH.ink[0]);
const eback = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const smooth = t => t * t * (3 - 2 * t);

/* Motif: tiap motif tumbuh dengan caranya sendiri, lalu tersebar seperti di kain */
CH.motif = (() => {
  const scene = new THREE.Scene(); scene.background = BG;
  const cam = new THREE.PerspectiveCamera(42, 1, .1, 200);
  const G = STORY.motif, step = 4.4 / Math.max(G.w, G.h), GW = G.w * step, GH = G.h * step;
  const cx = (G.w - 1) / 2, cy = (G.h - 1) / 2, far = Math.max(cx, cy) || 1;
  const base = G.cells.map(([x, y, c]) => {
    const tx = (x - cx) * step, ty = (cy - y) * step, u = x / Math.max(1, G.w - 1), v = y / Math.max(1, G.h - 1);
    const r = Math.hypot(x - cx, y - cy) / (far * 1.42);
    let d = 0, sx = tx, sy = ty, rot = 0, sz = 0;
    switch (TH.mode) {
      case 'grow': d = (1 - v) * .75 + Math.abs(u - .5) * .4; sx = 0; sy = -GH / 2; rot = (u - .5) * 3; break;
      case 'rows': d = 1 - v + u * .03; sx = tx + ((G.h - 1 - y) % 2 ? 1 : -1) * GW * 1.3; break;
      case 'slash': d = u; sx = tx - 2.6; sy = ty + .25; sz = 1.2; break;
      case 'bloom': d = r; sx = 0; sy = 0; rot = 4; break;
      case 'quad': { const a = u - .5, b = v - .5, hor = Math.abs(a) > Math.abs(b);
        d = (hor ? (a < 0 ? 0 : .5) : (b < 0 ? .25 : .75)) + r * .2;
        sx = tx + (hor ? Math.sign(a) * GW : 0); sy = ty - (hor ? 0 : Math.sign(b) * GH); break; }
      case 'frame': { const edge = Math.abs(x - cx) + Math.abs(y - cy) > far * .95;
        d = edge ? (Math.atan2(x - cx, cy - y) / (Math.PI * 2) + .5) * .55 : .6 + r * .5;
        sz = edge ? 0 : 2.5; sx = tx * (edge ? 1.25 : 1); sy = ty * (edge ? 1.25 : 1); break; }
      case 'rise': d = (1 - v) * .8 + Math.abs(u - .5) * .3; sy = ty - 1.8; break;
      case 'east': d = u; sy = ty + Math.sin(x * .9 + y) * .5; sz = 1.5; break;
    }
    return {tx, ty, d, sx, sy, rot, sz, c};
  });
  const dmax = Math.max(...base.map(o => o.d)) || 1;
  base.forEach(o => o.d /= dmax);
  // kisi belah ketupat di sekitar bunga cengkeh, seperti pada gambar polanya
  const extra = [];
  if (TH.lattice) {
    const hx = GW * .77, hy = GH, n = 36;
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) for (let k = -n; k <= n; k++) {
      const x = k * step * 1.05, y = s * x * (hy / hx) + (2 * i + 1) * hy;
      if (Math.abs(x) < hx * 2.3 && Math.abs(y) < hy * 3.2) extra.push({x, y});
    }
  }
  const offs = TH.repeat.map(([a, b]) => [a * GW, b * GH]);
  const n = base.length, inst = stitches(n * (1 + offs.length) + extra.length, step * .98);
  inst.frustumCulled = false; scene.add(inst);
  for (let k = 0; k <= offs.length; k++) base.forEach((o, i) => inst.setColorAt(k * n + i, tint(o.c)));
  extra.forEach((_, i) => inst.setColorAt(n * (1 + offs.length) + i, new THREE.Color(TH.lattice)));
  const spark = glowSprite(1.6, TH.light ? 0xffffff : 0xffe0a0, 0); scene.add(spark);
  const dust = particles(TH.mode === 'east' ? 260 : 90, [9, 10, 3], TH.dust, TH.mode === 'bloom' || TH.mode === 'grow' ? 4 : 2,
    {rise: TH.mode === 'bloom' || TH.mode === 'grow' ? -.22 : .08, twinkle: .5});
  if (TH.light) dust.material.blending = THREE.NormalBlending;
  dust.material.uniforms.uOp.value = .55; scene.add(dust);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = V3(1, 1, 1), P = V3(0, 0, 0);
  const put = (i, x, y, z, rot, s) => { P.set(x, y, z); E.set(0, 0, rot); Q.setFromEuler(E); S.setScalar(Math.max(.0001, s)); M.compose(P, Q, S); inst.setMatrixAt(i, M); };
  return {scene, cam, update(p, t) {
    cam.aspect = ASP; cam.updateProjectionMatrix();
    const a = seg(p, .02, .56), rep = seg(p, .6, .94);
    base.forEach((o, i) => {
      const k = smooth(cl((a - o.d * .62) / .38)), breathe = Math.sin(t * 1.4 - o.d * 7) * .03;
      put(i, lerp(o.sx, o.tx, k), lerp(o.sy, o.ty, k) + Math.sin(k * Math.PI) * (TH.mode === 'east' ? .5 : 0), Math.sin(k * Math.PI) * o.sz, (1 - k) * o.rot, k > 0 ? eback(k) * (1 + breathe * k) : 0);
    });
    offs.forEach(([ox, oy], j) => {
      const start = (j / Math.max(1, offs.length)) * .4;
      base.forEach((o, i) => {
        const k = smooth(cl((rep - start - o.d * .2) / .4));
        put((j + 1) * n + i, lerp(o.tx, o.tx + ox, k), lerp(o.ty, o.ty + oy, k), -.01 * (j + 1), 0, k);
      });
    });
    extra.forEach((o, i) => put(n * (1 + offs.length) + i, o.x, o.y, -.2, 0, smooth(cl(rep * 1.8 - Math.hypot(o.x, o.y) * .09))));
    inst.instanceMatrix.needsUpdate = true;
    // satu kilau menyapu motif begitu selesai terbentuk
    const sh = seg(p, TH.mode === 'slash' ? .3 : .5, TH.mode === 'slash' ? .62 : .72);
    spark.material.opacity = Math.sin(sh * Math.PI) * .75; spark.position.set(lerp(-GW * .65, GW * .65, sh), TH.mode === 'slash' ? 0 : lerp(GH * .3, -GH * .3, sh), .4);
    const th = Math.tan(THREE.MathUtils.degToRad(21));
    const fit = Math.max(GH / (2 * th * .46), GW / (2 * th * ASP * .84), 4.6);
    const zoom = fit * lerp(.9, 1, ease(a)) * lerp(1, TH.out, ease(rep));
    const y = -zoom * th * .24;
    cam.position.set(Math.sin(t * .25) * .12 + (TH.pair ? lerp(0, GW * .68, ease(rep)) : 0), y, zoom);
    cam.lookAt(cam.position.x, y, 0);
    dust.material.uniforms.uTime.value = t;
  }};
})();

/* Di Kain: dari dekat sekali pada motifnya, mundur sampai seluruh kain terlihat */
CH.harmony = (() => {
  const scene = new THREE.Scene(); scene.background = BG;
  const cam = new THREE.PerspectiveCamera(40, 1, .05, 100);
  const H = 10, photo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({visible: false}));
  let W = 6;
  pending++;
  const tex = new THREE.TextureLoader().load('detail.jpg', tx => {
    tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false; tx.anisotropy = 8;
    W = H * tx.image.width / tx.image.height; photo.scale.set(W, H, 1);
    photo.material.map = tx; photo.material.visible = true; photo.material.needsUpdate = true; tickLoad();
  }, undefined, tickLoad);
  scene.add(photo);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.96, 1, 96), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, depthWrite: false}));
  scene.add(ring);
  return {scene, cam, update(p, t) {
    cam.aspect = ASP; cam.updateProjectionMatrix();
    const [u, v] = STORY.focus, fx = (u - .5) * W, fy = (.5 - v) * H, th = Math.tan(THREE.MathUtils.degToRad(20));
    const full = Math.max(H / (2 * th * .66), W / (2 * th * ASP * .9)), near = full * .15;
    const k = smooth(seg(p, .22, .86));
    const d = near * Math.pow(full / near, k) * (1 - seg(p, 0, .22) * .08 * (1 - k));
    const low = -d * th * .2;
    cam.position.set(lerp(fx, 0, k) + Math.sin(t * .3) * d * .006, lerp(fy, 0, k) + low, d);
    cam.lookAt(cam.position.x, cam.position.y, 0);
    const o = seg(p, .06, .16) * (1 - seg(p, .34, .46));
    ring.visible = o > 0; ring.material.opacity = o * .9; ring.position.set(fx, fy, .01);
    ring.scale.setScalar(near * th * Math.min(ASP, 1) * .72 * (1 + Math.sin(t * 2) * .025));
  }};
})();

/* Menenun: motifnya sendiri muncul satu baris pakan demi satu baris */
CH.weave = (() => {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(TH.light ? '#2a231d' : '#100d0b');
  const cam = new THREE.PerspectiveCamera(40, 1, .1, 100);
  const G = STORY.motif, cols = G.w + 6, rows = G.h + 6, step = 4.6 / Math.max(cols, rows), W = cols * step, H = rows * step;
  const lungsin = new THREE.Color(TH.bg), alt = new THREE.Color(TH.split || TH.bg);
  const warp = new THREE.InstancedMesh(new THREE.PlaneGeometry(step * .34, H * 1.9), new THREE.MeshBasicMaterial(), cols);
  const M = new THREE.Matrix4();
  for (let i = 0; i < cols; i++) { M.makeTranslation((i - (cols - 1) / 2) * step, 0, -.05); warp.setMatrixAt(i, M);
    warp.setColorAt(i, (i < cols / 2 ? lungsin : alt).clone().multiplyScalar(i % 2 ? .78 : .62)); }
  scene.add(warp);
  const at = new Map(G.cells.map(([x, y, c]) => [`${x + 3},${y + 3}`, c]));
  const cloth = stitches(cols * rows, step * 1.02); cloth.frustumCulled = false; scene.add(cloth);
  for (let r = 0; r < rows; r++) for (let x = 0; x < cols; x++) {
    const y = rows - 1 - r, i = r * cols + x, c = at.get(`${x},${y}`);
    M.makeTranslation((x - (cols - 1) / 2) * step, (r - (rows - 1) / 2) * step, 0); cloth.setMatrixAt(i, M);
    cloth.setColorAt(i, c === undefined ? (x < cols / 2 ? lungsin : alt).clone().multiplyScalar(r % 2 ? 1 : .93) : tint(c));
  }
  const teropong = new THREE.Group();
  const badan = new THREE.Shape(); const L = .5, T = .075;
  badan.moveTo(-L, 0); badan.quadraticCurveTo(0, T * 2, L, 0); badan.quadraticCurveTo(0, -T * 2, -L, 0);
  teropong.add(new THREE.Mesh(new THREE.ShapeGeometry(badan), new THREE.MeshBasicMaterial({color: 0x8a5a2b})), glowSprite(.8, 0xffd9a0, .4));
  scene.add(teropong);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(1, step * .2), new THREE.MeshBasicMaterial({color: tint(0)})); scene.add(line);
  const beam = particles(70, [6, 7, 1, 0, 0, .5], 0xfff0c8, 2, {rise: .05, twinkle: .4}); beam.material.uniforms.uOp.value = .5; scene.add(beam);
  return {scene, cam, update(p, t) {
    cam.aspect = ASP; cam.updateProjectionMatrix();
    const q = seg(p, .06, .88) * rows, full = Math.min(rows, Math.floor(q)), frac = q - full;
    const dir = full % 2 ? -1 : 1, x = dir * lerp(-W / 2, W / 2, smooth(frac)), y = (full - (rows - 1) / 2) * step;
    const extra = full < rows ? Math.round(smooth(frac) * cols) : 0;
    // instance diisi baris demi baris; baris berjalan diisi searah teropong
    for (let k = 0; k < cols && full < rows; k++) {
      const col = dir > 0 ? k : cols - 1 - k;
      M.makeTranslation((col - (cols - 1) / 2) * step, y, 0);
      const c = at.get(`${col},${rows - 1 - full}`);
      cloth.setMatrixAt(full * cols + k, M);
      cloth.setColorAt(full * cols + k, c === undefined ? (col < cols / 2 ? lungsin : alt).clone().multiplyScalar(full % 2 ? 1 : .93) : tint(c));
    }
    cloth.count = full * cols + extra; cloth.instanceMatrix.needsUpdate = true; if (cloth.instanceColor) cloth.instanceColor.needsUpdate = true;
    teropong.visible = line.visible = full < rows && q > 0;
    teropong.position.set(x + dir * .3, y, .2);
    const x0 = -dir * W / 2; line.position.set((x0 + x) / 2, y, .1); line.scale.x = Math.max(.001, Math.abs(x - x0));
    const th = Math.tan(THREE.MathUtils.degToRad(20));
    const fit = Math.max(H / (2 * th * .54), W / (2 * th * ASP * .92));
    const d = fit * lerp(.62, 1, smooth(seg(p, .25, .95))), low = -d * th * .2;
    const follow = lerp(-H * .28, 0, smooth(seg(p, .25, .95)));
    cam.position.set(0, follow + low, d); cam.lookAt(0, follow + low, 0);
    beam.material.uniforms.uTime.value = t;
  }};
})();

/* ---------- Kain 3D: tirai antarbab ---------- */
const cloth = (() => {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, 1, .1, 50); cam.position.set(0, 0, 7);
  const W = 2.4, H = 4.2;
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = '#14110d'; x.fillRect(0, 0, 512, 1024);
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8;
  const im = new Image(); pending++;
  im.onload = () => {
    const k = Math.max(472 / im.width, 1024 / im.height), sw = 472 / k, sh = 1024 / k;
    x.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 20, 0, 472, 1024);
    x.fillStyle = '#d9a520'; x.fillRect(0, 0, 20, 1024); x.fillRect(492, 0, 20, 1024);
    x.fillStyle = '#14110d'; for (let y = 0; y < 1024; y += 16) { x.fillRect(6, y, 8, 8); x.fillRect(498, y, 8, 8); }
    x.fillStyle = '#d9a520'; for (let i = 0; i < 512; i += 8) x.fillRect(i, 996, 3, 28);
    tex.needsUpdate = true; tickLoad();
  };
  im.onerror = tickLoad;
  im.src = 'kain.jpg';
  const uni = {uTex: {value: tex}, uRoll: {value: 0}, uTime: {value: 0}, uWind: {value: .3}, uR: {value: .14}};
  const mat = new THREE.ShaderMaterial({uniforms: uni, side: THREE.DoubleSide,
    vertexShader: `uniform float uRoll,uTime,uWind,uR; varying vec2 vUv; varying float vShade;
      void main(){ vUv=uv; vec3 p=position; float H=${H.toFixed(2)};
        float d=(H*.5)-p.y, L=uRoll*H, ex=max(d-L,0.), a=ex/uR, r=uR*(1.+a*.02);
        if(ex>0.){ p.y=H*.5-L-r*sin(a); p.z=r-r*cos(a); } else { p.y=H*.5-d; p.z=0.; }
        float sway=min(d,L)/H;
        float ph1=p.y*2.2-uTime*2.4+p.x*1.3, ph2=p.y*4.1-uTime*3.1-p.x*2.;
        p.z += (sin(ph1)*.16+sin(ph2)*.05)*uWind*sway; p.x += sin(p.y*1.4-uTime*1.7)*.08*uWind*sway;
        float slope = (cos(ph1)*.35 + cos(ph2)*.2)*uWind*sway;
        vShade = .85 - slope*1.3 - (ex>0. ? .25*(1.-cos(a)) : 0.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D uTex; varying vec2 vUv; varying float vShade;
      void main(){ vec3 c=texture2D(uTex,vUv).rgb; float s=clamp(vShade,.3,1.3); if(!gl_FrontFacing) s*=.55;
        float spec=pow(clamp(vShade-.95,0.,1.)*3.,2.)*.35; gl_FragColor=vec4(c*s + c*vec3(1.,.8,.4)*spec,1.); }`});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H, 60, 160), mat);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, W + .4, 24), new THREE.MeshStandardMaterial({color: 0x6b4426, roughness: .5}));
  rod.rotation.z = Math.PI / 2; rod.position.y = H / 2 + .02;
  scene.add(new THREE.AmbientLight(0xffffff, .5)); const dl = new THREE.DirectionalLight(0xffd9a0, 1); dl.position.set(2, 3, 4); scene.add(dl);
  const grp = new THREE.Group(); grp.add(mesh, rod); scene.add(grp);
  return {scene, cam, grp, uni, rod};
})();
const P = {center: [0, -.95, 0, 0, 0, 0, .62], hero: [0, .35, 0, -.06, 0, 0, .55], cover: [0, 0, 4.6, .15, .1, -.35, 1],
  inR: [4, -6.5, -1, .7, -.4, .7, 1], outL: [-4, 6.5, -1, -.6, .4, .6, 1]};
const rest = s => s === 'open' ? P.center : s === 'end' ? P.hero : null;
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

/* ---------- loop ---------- */
function size() { const c = $('gl'); W0 = c.clientWidth || innerWidth; H0 = c.clientHeight || innerHeight; ASP = W0 / H0; renderer.setSize(W0, H0, false); }
size(); addEventListener('resize', size); new ResizeObserver(size).observe($('gl'));
let time = 0, last = performance.now(), active = -1, gs = null;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; if (!reduce) time += dt;
  const max = document.documentElement.scrollHeight - innerHeight;
  const goal = cl(scrollY / Math.max(1, max)) * (N - .001);
  gs = gs === null || reduce ? goal : gs + (goal - gs) * (1 - Math.exp(-dt * 9));
  const g = gs;
  $('bar').style.width = (g / (N - .001) * 100) + '%';
  const i = Math.floor(g), local = g - i, key = ORDER[i];
  if (i !== active) { active = i; $('chap').textContent = LABEL[key]; }
  const nb = Math.round(g), inT = nb > 0 && nb < N && Math.abs(g - nb) < T;
  const u = inT ? (g - (nb - T)) / (2 * T) : 0;
  const p = seg(local, i ? T * .6 : 0, 1 - T * .9);

  renderer.clear();
  const ch = CH[key]; ch.update(p, time);
  renderer.render(ch.scene, ch.cam);

  for (const k in caps) {
    const c = caps[k];
    if (k !== key) { c.style.opacity = 0; c.classList.remove('read'); continue; }
    const o = seg(p, .06, .18) * (1 - seg(local, 1 - T * 1.1, 1 - T * .7));
    c.style.opacity = o; c.style.transform = `translate(-50%,${(1 - ease(o)) * 40}px)`; c.classList.toggle('read', o > .5);
  }
  const tOpen = i === 0 ? seg(local, .4, .68) : 1;
  $('brand').style.opacity = 1 - tOpen; $('brand').style.transform = `translateY(${-tOpen * 50}px)`;
  $('hint').style.opacity = i === 0 ? .85 * (1 - seg(local, .04, .15)) : 0;
  $('chap').style.opacity = i > 0 && i < N - 1 && !inT && seg(p, .06, .18) > .5 ? 1 : 0;
  $('endlogos').style.opacity = key === 'end' ? seg(p, .35, .7) : 0;

  let pose = null;
  if (inT) {
    const a = rest(ORDER[nb - 1]) || P.inR, b = rest(ORDER[nb]) || P.outL;
    pose = u < .5 ? mix(a, P.cover, ease(u * 2)) : mix(P.cover, b, ease((u - .5) * 2));
    cloth.uni.uWind.value = 1.4; cloth.uni.uRoll.value = 1;
  } else if (rest(key)) {
    pose = rest(key);
    cloth.uni.uRoll.value = key === 'open' ? lerp(.02, 1, ease(seg(local, .02, .55))) : 1;
    cloth.uni.uWind.value = key === 'open' ? lerp(.05, .5, seg(local, .3, .7)) : .45;
  }
  if (pose) {
    const asp = ASP, fit = Math.min(1, asp / .55);
    const s = pose[6] * (inT ? Math.max(1, asp * 1.25) : fit);
    cloth.cam.aspect = asp; cloth.cam.updateProjectionMatrix();
    cloth.grp.position.set(pose[0], pose[1], pose[2]);
    cloth.grp.rotation.set(pose[3], pose[4] + (inT ? 0 : Math.sin(time * .5) * .08), pose[5]);
    cloth.grp.scale.set(s, inT ? Math.max(1, s * .9) : s, 1);
    cloth.rod.visible = !inT; cloth.uni.uTime.value = time;
    renderer.clearDepth(); renderer.render(cloth.scene, cloth.cam);
  }
  requestAnimationFrame(frame);
}
if (!reduce && window.Lenis) {
  const lenis = new Lenis({lerp: .08, smoothWheel: true, syncTouch: true, syncTouchLerp: .075});
  const loop = t => { lenis.raf(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
requestAnimationFrame(frame);
}
