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

const SCN = window.STORY.scenes || [];
const ORDER = ['open', 'island', ...SCN.map(s => s.id), 'motif', 'harmony', 'weave', 'end'];
const LABEL = {open: 'Pembuka', island: (window.STORY.island && window.STORY.island.label) || 'Tidore', motif: 'Motif', harmony: location.pathname.includes('toadore') ? 'Di Pola' : 'Di Kain', weave: 'Menenun', end: 'Penutup'};
SCN.forEach(s => LABEL[s.id] = s.label);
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
function plateStage(file, frames = 1) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0907);
  const cam = new THREE.PerspectiveCamera(40, 1, .05, 100);
  const tex = load(file.includes('/') ? file : `../jodati/plates/${file}`); tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  // frames > 1: lembar sprite 4 kolom hasil render Blender; dua frame bertetangga dicampur halus
  const mat = frames > 1 ? new THREE.ShaderMaterial({
    uniforms: {map: {value: tex}, uF: {value: 0}, uN: {value: frames}, uC: {value: frames > 16 ? 8 : 4}, uR: {value: Math.ceil(frames / (frames > 16 ? 8 : 4))}, alphaMap: {value: null}, uA: {value: 0}},
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map, alphaMap; uniform float uF, uN, uC, uR, uA; varying vec2 vUv;
      vec2 cell(float i){ return vec2((mod(i, uC) + vUv.x) / uC, 1. - (floor(i / uC) + 1. - vUv.y) / uR); }
      void main(){ float f = clamp(uF, 0., uN - 1.), i = floor(f), k = f - i;
        vec3 c = mix(texture2D(map, cell(i)).rgb, texture2D(map, cell(min(i + 1., uN - 1.))).rgb, k);
        float a = uA > .5 ? texture2D(alphaMap, vUv).g : 1.; gl_FragColor = vec4(c, a); }`
  }) : new THREE.MeshBasicMaterial({map: tex});
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), mat));
  const toLocal = a => a ? V3((a[0] - .5) * PW, (.5 - a[1]) * PH, 0) : V3(0, 0, 0);
  const st = {scene, cam, toLocal, mat, push: 0, panX: 0, panY: 0, fx: 0, fy: 0};
  st.frame = () => {
    const asp = ASP, th = Math.tan(THREE.MathUtils.degToRad(20));
    const d = Math.min(PH / (2 * th), PW / (2 * th * Math.min(asp, WIDE))) * .97 * (1 - st.push);
    const alpha = asp > WIDE ? FEATHER : null;
    if (mat.uniforms) { mat.uniforms.alphaMap.value = alpha; mat.uniforms.uA.value = alpha ? 1 : 0; mat.transparent = !!alpha; }
    else if (mat.alphaMap !== alpha) { mat.alphaMap = alpha; mat.transparent = !!alpha; mat.needsUpdate = true; }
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
  'barakati': {"mode": "quad", "bg": "#90404c", "ink": ["#aa8887"], "accent": "#f0b8b0", "dust": 15775920, "stripes": [], "repeat": [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]], "out": 2.0},
  'tobaru': {"mode": "rows", "bg": "#c1c9d7", "ink": ["#515aaa"], "accent": "#9aa6ff", "dust": 10135295, "stripes": [], "repeat": [[1, 0], [-1, 0], [0, 1], [0, -1]], "out": 1.9, "light": true},
  'marasante': {"mode": "rise", "bg": "#2e3654", "ink": ["#7c8088"], "accent": "#c8d0e8", "dust": 13160680, "stripes": [], "repeat": [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]], "out": 2.1},
  'borero': {"mode": "east", "light": true, "bg": "#e8e1d3", "ink": ["#2f3442", "#a24a3a"], "accent": "#c99a6a", "dust": 8022618, "stripes": [[0.08, 0.02, "#2f3442"], [0.13, 0.006, "#2f3442"], [0.85, 0.006, "#2f3442"], [0.9, 0.02, "#2f3442"]], "repeat": [[0, 1.5], [0, -1.5]], "out": 1.6},
  'burung-bidadari': {"mode": "bloom", "light": true, "bg": "#dde2d6", "ink": ["#2e4a3a", "#6b3f86", "#8f9a8a"], "accent": "#b6d6a8", "dust": 7049050, "stripes": [[0.07, 0.03, "#2e4a3a"], [0.88, 0.03, "#2e4a3a"], [0.14, 0.006, "#6b3f86"]], "repeat": [[1.1, 0.9], [-1.1, 0.9], [1.1, -0.9], [-1.1, -0.9]], "out": 2.1},
  'marimoi': {"mode": "frame", "bg": "#674c44", "ink": ["#5e675f", "#c18160"], "accent": "#e8a070", "dust": 15245424, "stripes": [], "repeat": [[0, 1], [0, -1]], "out": 1.6},
  'pala': {"mode": "grow", "bg": "#8b8c92", "ink": ["#d1cec5"], "accent": "#e8e4da", "dust": 15262938, "stripes": [], "repeat": [[0, 1], [0, -1]], "out": 1.5, "light": true},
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

/* ---------- Adegan cerita: tiap motif menceritakan isi kisahnya sendiri ---------- */
// panggung dengan langit bergradasi
function stage(top, bot, fov = 40) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, .05, 300);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({depthWrite: false, depthTest: false,
    uniforms: {a: {value: new THREE.Color(top)}, b: {value: new THREE.Color(bot)}, f: {value: 0}},
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.9999,1.);}',
    fragmentShader: 'uniform vec3 a,b;uniform float f;varying vec2 v;void main(){vec3 c=mix(b,a,smoothstep(0.,1.,v.y));gl_FragColor=vec4(c+f,1.);}'}));
  sky.frustumCulled = false; sky.renderOrder = -9; scene.add(sky);
  return {scene, cam, sky};
}
// kamera: muat area W x H, pusatnya di (cx, cy); konten diangkat sedikit agar tak tertutup teks
function fitCam(cam, W, H, cx = 0, cy = 0, z0 = 0) {
  cam.aspect = ASP; cam.updateProjectionMatrix();
  const th = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), d = Math.max(H / (2 * th), W / (2 * th * ASP));
  const low = d * th * .3; cam.position.set(cx, cy - low, z0 + d); cam.lookAt(cx, cy - low, z0); return d;
}
// tulisan sebagai bidang 3D
function textMesh(lines, h = .5, color = '#f1cf6b', font = '800 #px Montserrat, system-ui, sans-serif') {
  const c = document.createElement('canvas'), x = c.getContext('2d'), px = 140;
  c.width = 2048; c.height = Math.ceil(px * 1.25 * lines.length + 40);
  const tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearFilter;
  const draw = () => {
    x.clearRect(0, 0, c.width, c.height); x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((l, i) => { const [t, sc = 1, f] = Array.isArray(l) ? l : [l]; x.font = (f || font).replace('#', Math.round(px * sc));
      const mw = x.measureText(t).width; if (mw > 1960) x.font = (f || font).replace('#', Math.round(px * sc * 1960 / mw));
      x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 24; x.fillText(t, c.width / 2, 20 + px * 1.25 * (i + .5)); });
    tex.needsUpdate = true;
  };
  draw(); if (document.fonts) document.fonts.ready.then(draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * c.width / c.height * lines.length, h * lines.length),
    new THREE.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false}));
  return m;
}
const fade = (m, o) => { m.visible = o > .001; m.material.opacity = o; };

// garis tebal yang tergambar sendiri (ruas = instance)
function drawLines(paths, width, color) {
  const segs = [];
  paths.forEach(pts => { for (let i = 0; i < pts.length - 1; i++) segs.push([pts[i], pts[i + 1]]); });
  let tot = 0; const lens = segs.map(([a, b]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); tot += l; return l; });
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(.5, 0, 0);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({color, transparent: true}), segs.length);
  const tip = glowSprite(.7, color, 1); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = V3(1, 1, 1), P = V3(0, 0, 0);
  const grp = new THREE.Group(); grp.add(mesh, tip); mesh.frustumCulled = false;
  grp.userData.set = k => {
    let acc = 0, at = null; const goal = k * tot;
    segs.forEach(([a, b], i) => {
      const f = cl((goal - acc) / lens[i]); acc += lens[i];
      P.set(a[0], a[1], 0); E.set(0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])); Q.setFromEuler(E);
      S.set(Math.max(1e-4, lens[i] * f + (f > 0 ? width * .5 : 0)), f > 0 ? width : 1e-4, 1); M.compose(P, Q, S); mesh.setMatrixAt(i, M);
      if (f > 0 && f < 1) at = [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
    });
    mesh.instanceMatrix.needsUpdate = true;
    tip.visible = !!at; if (at) tip.position.set(at[0], at[1], .01);
  };
  return grp;
}
const circle = (r, n = 40, cx = 0, cy = 0, a0 = 0, a1 = Math.PI * 2) => Array.from({length: n + 1}, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const tf = (pts, {s = 1, sx = s, sy = s, x = 0, y = 0, r = 0} = {}) => pts.map(([a, b]) => { const c = Math.cos(r), n = Math.sin(r);
  return [x + (a * c - b * n) * sx, y + (a * n + b * c) * sy]; });

// bentuk-bentuk simbol
const SHAPES = {
  crown: [[[-.8, 0], [.8, 0], [.8, .25], [.95, .8], [.45, .42], [0, 1], [-.45, .42], [-.95, .8], [-.8, .25], [-.8, 0]], [[-.8, .14], [.8, .14]]],
  crownDots: [circle(.07, 10, -.95, .92), circle(.07, 10, 0, 1.14), circle(.07, 10, .95, .92)],
  compass: [0, 1, 2, 3].flatMap(i => [tf([[0, .22], [.13, .13], [0, 1.1], [-.13, .13], [0, .22]], {r: i * Math.PI / 2})]).concat([circle(.32, 32)]),
  sword: [[[-.05, -1.1], [-.05, .7], [0, .95], [.05, .7], [.05, -1.1]], [[-.25, -1.1], [.25, -1.1]], [[0, -1.1], [0, -1.45]], circle(.08, 12, 0, -1.53)],
  flower8: [circle(1, 8, 0, 0, Math.PI / 8, Math.PI / 8 + Math.PI * 2)].concat([0, 1, 2, 3].map(i => tf(circle(.32, 24, 0, .38), {r: i * Math.PI / 2}))).concat([circle(.12, 16)]),
  sakura: [0, 1, 2, 3, 4].map(i => tf([[0, 0], [-.28, .45], [-.12, .85], [0, .74], [.12, .85], [.28, .45], [0, 0]], {r: i * Math.PI * 2 / 5})).concat([circle(.1, 14)]),
  clove: [[[0, -1], [0, .2]], [[-.18, .2], [.18, .2], [.12, .5], [-.12, .5], [-.18, .2]], circle(.14, 16, 0, .66)],
  nutmeg: [circle(.7, 36), [[0, .7], [0, 1], [.35, 1.25]], [[-.4, -.4], [0, .3], [.4, -.4]], [[0, .3], [0, -.6]]],
  arrive: [[[-2.4, -.9], [-1.9, -.75], [-1.4, -.9], [-.9, -.75], [-.4, -.9]], [[.4, -.9], [.9, -.75], [1.4, -.9], [1.9, -.75], [2.4, -.9]],
    [[-1.6, -.62], [-.2, .9], [.2, 1.05], [.5, .85], [1.9, -.62]], circle(.32, 28, 1.5, 1.2),
    [[-2.3, -1.3], [-1.6, -1.3], [-1.4, -1.1], [-2.5, -1.1], [-2.3, -1.3]], [[-1.95, -1.1], [-1.95, -.5], [-1.6, -1.05]]],
  glyphs: [
    [[-2.6, .6], [-2.1, .6], [-2.35, .6], [-2.35, -.6]], [[-2.65, -.1], [-2.05, -.1]],
    [[-1.4, -.6], [-1.4, .6], [-.9, .3], [-1.4, 0], [-.85, -.35], [-1.4, -.6]],
    [[-.1, .6], [.4, -.6]], [[.4, .6], [-.1, -.6]], [[-.15, 0], [.45, 0]],
    circle(.5, 28, 1.6, 0), [[1.1, 0], [2.1, 0]],
    [[2.7, .6], [2.7, -.2], [3.1, -.6]], [[2.5, .2], [2.9, .2]]],
};

const KIT = {};

/* laut: pelayaran, badai, kapal Eropa, kapal tenggelam */
const BOAT = {
  kora: () => { const s = new THREE.Shape(); s.moveTo(-1.2, .35); s.quadraticCurveTo(-1, 0, -.6, -.08); s.lineTo(.6, -.08); s.quadraticCurveTo(1, 0, 1.2, .35);
    s.quadraticCurveTo(.8, .08, 0, .08); s.quadraticCurveTo(-.8, .08, -1.2, .35);
    const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.ShapeGeometry(s), SIL));
    const sail = new THREE.Shape(); sail.moveTo(-.05, .1); sail.lineTo(-.05, 1.05); sail.lineTo(.55, .2); sail.lineTo(-.05, .1);
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(sail), SIL));
    for (let i = 0; i < 7; i++) { const o = new THREE.Mesh(new THREE.PlaneGeometry(.03, .5), SIL); o.position.set(-.75 + i * .25, -.05, 0); o.rotation.z = .6; g.add(o); }
    return g; },
  eu: () => { const g = new THREE.Group(), s = new THREE.Shape();
    s.moveTo(-1.1, .3); s.lineTo(-.9, -.2); s.lineTo(.8, -.2); s.lineTo(1.2, .35); s.lineTo(.6, .2); s.lineTo(-.6, .2); s.lineTo(-1.1, .3);
    g.add(new THREE.Mesh(new THREE.ShapeGeometry(s), SIL));
    [-.5, .1, .65].forEach((x, i) => { const h = [1.2, 1.5, 1.1][i];
      const mast = new THREE.Mesh(new THREE.PlaneGeometry(.04, h), SIL); mast.position.set(x, .2 + h / 2, 0); g.add(mast);
      [.35, .75].forEach(f => { const sl = new THREE.Mesh(new THREE.PlaneGeometry(.5 - f * .15, h * .3), SIL); sl.position.set(x, .2 + h * f, 0); g.add(sl); }); });
    return g; },
};
const wave = (x, z, t) => Math.sin(x * .35 + t * 1.1) * .6 + Math.sin(z * .5 - t * .9 + x * .2) * .4 + Math.sin((x + z) * .9 + t * 1.7) * .15;
function volcano(w, h, col) {
  const s = new THREE.Shape(); s.moveTo(-w, 0);
  for (let i = 0; i <= 40; i++) { const u = i / 40 * 2 - 1, y = h * Math.pow(1 - Math.abs(u), 1.6) * (1 + .06 * Math.sin(i * 1.7)); s.lineTo(u * w, y); }
  s.lineTo(w, 0); return new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({color: col, fog: true}));
}
KIT.sea = o => {
  const top = o.sky?.[0] || '#1c2440', bot = o.sky?.[1] || '#e0925a';
  const {scene, cam, sky} = stage(top, bot, 50); scene.fog = new THREE.Fog(bot, 10, 70);
  const amp = o.storm ? .5 : .14, sea = new THREE.Color(o.water || '#14202e');
  const sun = glowSprite(o.storm ? 6 : 14, o.storm ? 0x8899aa : 0xffc070, o.storm ? .25 : .9); sun.position.set(0, 3, -60); scene.add(sun);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(160, 120, 200, 140).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({side: THREE.DoubleSide,
    uniforms: {uT: {value: 0}, uA: {value: amp}, uC: {value: sea}, uF: {value: new THREE.Color(bot)}, uS: {value: new THREE.Color(o.storm ? '#8899aa' : '#ffcf8a')}},
    vertexShader: `uniform float uT,uA; varying float vH; varying vec3 vW;
      float w(vec2 p){return sin(p.x*.35+uT*1.1)*.6+sin(p.y*.5-uT*.9+p.x*.2)*.4+sin((p.x+p.y)*.9+uT*1.7)*.15;}
      void main(){vec3 p=position; p.y=w(p.xz)*uA; vH=p.y/uA; vec4 wp=modelMatrix*vec4(p,1.); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `uniform vec3 uC,uF,uS; varying float vH; varying vec3 vW;
      void main(){float d=length(vW.xz-cameraPosition.xz); vec3 c=uC*(.8+vH*.25);
        float sh=pow(max(0.,1.-abs(vW.x)/(3.+d*.12)),3.)*smoothstep(4.,60.,d)*(.5+.5*sin(vW.z*3.+vH*4.));
        c+=uS*sh*.8; c=mix(c,uF,smoothstep(12.,70.,d)*.85); if(!gl_FrontFacing) c=uC*.6+vec3(0.,.05,.08);
        gl_FragColor=vec4(c,1.);}`}));
  scene.add(water);
  const isl = o.island ? volcano(9, 4.2, new THREE.Color(top).lerp(new THREE.Color(bot), .5).multiplyScalar(.5)) : null;
  if (isl) { isl.position.set(o.island === 'right' ? 10 : 0, -.05, -50); scene.add(isl); }
  const boats = (o.boats || [{}]).map((b, i) => { const g = BOAT[b.kind || 'kora'](); g.scale.setScalar(b.s || 1); scene.add(g);
    g.userData = {x0: b.x0 ?? -3, x1: b.x1 ?? 3, z: b.z ?? -2 - i * 2.5, ph: i * 1.7, z1: b.z1}; return g; });
  const rain = o.storm ? particles(900, [30, 14, 20, 0, 4, -6], 0xaabbcc, 1.2, {rise: -6, twinkle: 0}) : null;
  if (rain) { rain.material.uniforms.uOp.value = .5; scene.add(rain); }
  const deep = o.sunken ? (() => {
    const g = new THREE.Group(); g.visible = false;
    for (let i = 0; i < 3; i++) { const w = BOAT.eu(); w.scale.setScalar(1.4 - i * .3); w.rotation.z = [.5, -.35, .2][i]; w.position.set([-2.2, 2, .2][i], -9.6 + i * .2, -3 - i * 3); g.add(w); }
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(60, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x0a1a22})); bed.position.y = -10; g.add(bed);
    const bub = particles(200, [10, 10, 6, 0, -6, -3], 0xbfe8ff, 2, {rise: .8, twinkle: .3}); g.add(bub); g.userData.bub = bub;
    for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(.8, 14), new THREE.MeshBasicMaterial({color: 0x9fd7ff, transparent: true, opacity: .06, blending: THREE.AdditiveBlending, depthWrite: false}));
      r.position.set(-4 + i * 2, -4, -4); r.rotation.z = .25; g.add(r); }
    scene.add(g); return g; })() : null;
  const label = o.text ? textMesh(o.text, .55) : null; if (label) { label.position.set(0, 3.2, -8); scene.add(label); }
  return {scene, cam, update(p, t) {
    cam.aspect = ASP; cam.fov = ASP < .8 ? 62 : 48; cam.updateProjectionMatrix();
    water.material.uniforms.uT.value = t;
    boats.forEach(b => { const u = b.userData, x = lerp(u.x0, u.x1, ease(p)), z = u.z1 !== undefined ? lerp(u.z, u.z1, ease(p)) : u.z;
      b.position.set(x, wave(x, z, t + u.ph * 0) * amp - .05, z); b.rotation.z = Math.cos(x * .35 + t * 1.1) * amp * .5; });
    let cy = 1.5, look = -12;
    if (o.arrive) { if (isl) { isl.position.z = lerp(-60, -26, ease(p)); isl.scale.setScalar(lerp(.6, 1.15, ease(p))); } sun.material.opacity = .5 + seg(p, .5, .9) * .6; }
    if (deep) { const k = ease(seg(p, .42, .8)); cy = lerp(1.5, -7, k); look = lerp(-12, -6, k); deep.visible = k > 0;
      scene.fog.color.set(bot).lerp(new THREE.Color('#0b2a3a'), k); scene.fog.near = lerp(10, 2, k); scene.fog.far = lerp(70, 22, k);
      deep.userData.bub.material.uniforms.uTime.value = t; sky.visible = k < .5; scene.background = k >= .5 ? new THREE.Color('#0b2a3a') : null; }
    if (rain) { rain.material.uniforms.uTime.value = t; sky.material.uniforms.f.value = Math.max(0, Math.sin(t * 2.3) * Math.sin(t * 7.1) - .82) * 2.5; }
    if (label) fade(label, seg(p, .55, .75));
    cam.position.set(Math.sin(t * .2) * .3, cy + (o.storm ? Math.sin(t * 1.3) * .15 : 0), 6.5); cam.lookAt(0, cy - .9 - (deep && cy < 0 ? 1.5 : 0), look);
  }};
};

/* bola dunia: pelayaran mengelilingi bumi */
const ll = (lat, lon, r) => { const a = THREE.MathUtils.degToRad(lat), b = THREE.MathUtils.degToRad(lon);
  return V3(r * Math.cos(a) * Math.sin(b), r * Math.sin(a), r * Math.cos(a) * Math.cos(b)); };
KIT.globe = o => {
  const {scene, cam} = stage('#0a0d18', '#1a1424');
  const R = 1.6, grp = new THREE.Group(); scene.add(grp);
  grp.add(new THREE.Mesh(new THREE.SphereGeometry(R * .985, 64, 48), new THREE.MeshBasicMaterial({color: 0x0d1626})));
  const pts = [];
  for (let la = -60; la <= 60; la += 20) for (let lo = 0; lo < 360; lo += 4) pts.push(ll(la, lo, R), ll(la, lo + 4, R));
  for (let lo = 0; lo < 360; lo += 20) for (let la = -88; la < 88; la += 4) pts.push(ll(la, lo, R), ll(la + 4, lo, R));
  grp.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color: 0x8a6a2a, transparent: true, opacity: .55})));
  // rute: Sevilla -> Atlantik -> Selat Magellan -> Pasifik -> Tidore -> Samudra Hindia -> Tanjung Harapan -> Sevilla
  const way = [[37, -6], [10, -25], [-20, -38], [-52, -70], [-30, -100], [0, -160], [13, 145], [.7, 127.4], [-8, 110], [-25, 70], [-35, 20], [-10, 5], [20, -18], [37, -6]];
  const curve = new THREE.CatmullRomCurve3(way.map(([a, b]) => ll(a, b, R * 1.02)), true);
  const cp = curve.getSpacedPoints(400), route = new THREE.Line(new THREE.BufferGeometry().setFromPoints(cp), new THREE.LineBasicMaterial({color: 0xf1cf6b}));
  grp.add(route);
  const ship = glowSprite(.5, 0xffe2a0, 1); grp.add(ship);
  const tid = glowSprite(.9, 0xff8a50, 0); tid.position.copy(ll(.7, 127.4, R * 1.03)); grp.add(tid);
  const lab = textMesh(o.text || ['1519 – 1522'], .32); lab.position.set(0, -2.25, 0); scene.add(lab);
  const stars = particles(300, [30, 20, 10, 0, 0, -10], 0xffffff, 1.2, {rise: 0, twinkle: 1}); scene.add(stars);
  grp.rotation.x = .25;
  return {scene, cam, update(p, t) {
    fitCam(cam, 4.2, 5.2, 0, 0);
    const k = seg(p, .05, .85), n = Math.floor(k * 400);
    route.geometry.setDrawRange(0, Math.max(2, n)); ship.position.copy(cp[Math.min(399, n)]);
    // ikuti kapal: putar bola sehingga kapal menghadap kamera
    const sp = ship.position, lon = Math.atan2(sp.x, sp.z);
    grp.rotation.y = lerp(grp.rotation.y, -lon, .08);
    const near = Math.abs(k - (7 / 13)) < .07;
    tid.material.opacity = k > 7 / 13 - .02 ? (.6 + Math.sin(t * 4) * .3) * (near ? 1.6 : 1) : 0;
    fade(lab, seg(p, .1, .25)); stars.material.uniforms.uTime.value = t;
  }};
};

/* peta Nusantara dari titik-titik */
const ISL = {
  sumatra: [[95.3, 5.6], [98, 4], [100.5, 2], [104, -1], [106, -3], [106, -5.9], [104.5, -5.9], [101, -3], [98.5, -.5], [96, 2.5]],
  jawa: [[105.2, -6.8], [106, -6], [108.5, -6.3], [111, -6.5], [114.5, -7.7], [114.4, -8.7], [111, -8.2], [108, -7.8], [106, -7.4]],
  kalimantan: [[109, 1.5], [110, -1.5], [111.5, -3], [114.5, -3.8], [116.5, -2.5], [117.7, .5], [119, 1], [117.5, 4.5], [116, 7], [113, 4], [110.5, 2]],
  sulawesi: [[119.5, -5.5], [119.4, -3], [118.8, -2.5], [119.8, 0], [120.5, 1], [123, 1], [125, 1.5], [124.5, .5], [121.5, .5], [121, -1], [123.4, -1], [122.5, -2], [121.3, -2], [121, -3], [122.5, -4.5], [121.5, -4.8], [120.5, -3], [120.4, -5.6]],
  papua: [[131, -1], [132.5, -.4], [135, -3.2], [138, -1.6], [141, -2.6], [141, -9.1], [139, -8.1], [137.7, -5.2], [134.5, -3.9], [133.6, -4], [132, -2.7], [131.2, -1.6]],
  halmahera: [[127.5, 1.9], [128, 2.4], [127.9, 1], [128.8, 1.3], [128.2, .5], [128.9, .3], [127.9, 0], [128.3, -.8], [127.4, -.4], [127.6, .9]],
  seram: [[128, -2.8], [130.9, -3.1], [130.6, -3.9], [128.3, -3.5]],
};
const ELL = {bali: [115.1, -8.4, .5, .3], lombok: [116.3, -8.6, .4, .3], sumbawa: [117.8, -8.6, 1, .35], flores: [121, -8.6, 1.6, .35], timor: [125, -9.5, 1.5, .45],
  sumba: [120, -9.7, .7, .3], buru: [126.6, -3.4, .6, .4], bacan: [127.6, -.6, .4, .35], tidore: [127.4, .68, .22, .22], morotai: [128.4, 2.3, .35, .3],
  rajaampat: [130.6, -.6, .9, .45], kei: [132.7, -5.7, .4, .6], bangka: [106, -2.2, .7, .4]};
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
  const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const where = (x, y) => { for (const k in ISL) if (inPoly(x, y, ISL[k])) return k;
  for (const k in ELL) { const [cx, cy, rx, ry] = ELL[k]; if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) return k; } return null; };
KIT.map = o => {
  const {scene, cam} = stage('#0b1220', '#132232');
  const dots = [], st = .42;
  for (let lo = 94; lo <= 141.5; lo += st) for (let la = -11; la <= 7; la += st) { const w = where(lo, la); if (w) dots.push([lo, la, w]); }
  const X = lo => (lo - 118) * .16, Y = la => (la + 2) * .16;
  const inst = new THREE.InstancedMesh(new THREE.CircleGeometry(st * .16 * .42, 10), new THREE.MeshBasicMaterial(), dots.length);
  scene.add(inst);
  const base = new THREE.Color('#e9dcc0'), hi = new THREE.Color(o.color || '#ff9a50'), dim = new THREE.Color('#3a4656');
  const hl = new Set(o.highlight || []), M = new THREE.Matrix4();
  const tid = glowSprite(1.4, 0xff9a50, 0); tid.position.set(X(127.4), Y(.68), .1); scene.add(tid);
  const arcs = (o.arcs || []).map(([lo, la]) => {
    const a = V3(X(127.4), Y(.68), 0), b = V3(X(lo), Y(la), 0), m = a.clone().lerp(b, .5); m.z = .1; m.y += a.distanceTo(b) * .35;
    const pts = new THREE.QuadraticBezierCurve3(a, m, b).getPoints(60);
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color: 0xffc070})); scene.add(l);
    const head = glowSprite(.35, 0xffd9a0, 1); scene.add(head); return {l, pts, head};
  });
  const labels = (o.labels || []).map(([txt, lo, la]) => { const m = textMesh([[txt, .8, '600 #px Montserrat, sans-serif']], .2, '#f3ead8'); m.position.set(X(lo), Y(la), .2); scene.add(m); return m; });
  const big = o.text ? textMesh(o.text, .42) : null; if (big) { big.position.set(0, 2.2, 0); scene.add(big); }
  return {scene, cam, update(p, t) {
    const z = o.zoom ? lerp(0, 1, ease(seg(p, .45, .9))) : 0;
    fitCam(cam, lerp(8.2, o.zoom?.[2] || 3, z), 4.6, lerp(0, X(o.zoom?.[0] || 118), z), lerp(.1, Y(o.zoom?.[1] || -2), z));
    const rev = seg(p, .02, o.sweep === false ? .1 : .4), lit = seg(p, .4, .6);
    dots.forEach(([lo, la, w], i) => {
      const k = smooth(cl((rev * 1.15 - (lo - 94) / 48) * 6));
      M.makeScale(k, k, 1); M.setPosition(X(lo), Y(la), 0); inst.setMatrixAt(i, M);
      const c = hl.size ? (hl.has(w) ? base.clone().lerp(hi, lit) : base.clone().lerp(dim, lit * .7)) : base;
      inst.setColorAt(i, w === 'tidore' ? hi : c.clone().multiplyScalar(.85 + .15 * Math.sin(t * 2 + lo)));
    });
    inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true;
    tid.material.opacity = seg(p, .3, .45) * (.7 + Math.sin(t * 4) * .3);
    arcs.forEach((a, i) => { const k = seg(p, .5 + i * .05, .8 + i * .05), n = Math.floor(k * 60);
      a.l.geometry.setDrawRange(0, n); a.head.visible = k > 0 && k < 1; a.head.position.copy(a.pts[Math.min(60, n)]); });
    labels.forEach(l => fade(l, seg(p, .5, .65))); if (big) fade(big, seg(p, .2, .4));
  }};
};

/* pohon rempah yang tumbuh dari tahun ke tahun */
KIT.tree = o => {
  const {scene, cam} = stage('#2a2240', '#e8a868'); scene.fog = new THREE.Fog('#c98a60', 12, 40);
  scene.add(new THREE.HemisphereLight(0xffe0b0, 0x302018, 1)); const dl = new THREE.DirectionalLight(0xffd0a0, .8); dl.position.set(3, 5, 4); scene.add(dl);
  const ground = volcano(14, 1.2, '#2a1c14'); ground.position.set(0, -2.6, -1); scene.add(ground);
  const bark = new THREE.MeshStandardMaterial({color: 0x4a3020, roughness: .9});
  const parts = [], tips = []; let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const grow = (pos, dir, len, rad, depth, t0) => {
    const g = new THREE.CylinderGeometry(rad * .7, rad, len, 7); g.translate(0, len / 2, 0);
    const m = new THREE.Mesh(g, bark); m.position.copy(pos); m.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); scene.add(m); parts.push({m, t0, t1: t0 + .16});
    const end = pos.clone().add(dir.clone().multiplyScalar(len));
    if (depth >= 4) { tips.push({p: end, t: t0 + .16}); return; }
    const n = depth === 0 ? 3 : 2;
    for (let i = 0; i < n; i++) { const d = dir.clone().add(V3((rnd() - .5) * 1.4, .35 + rnd() * .3, (rnd() - .5) * .8)).normalize();
      grow(end, d, len * .74, rad * .66, depth + 1, t0 + .14); }
  };
  grow(V3(0, -2.6, 0), V3(0, 1, 0), 1.5, .16, 0, 0);
  const leafG = new THREE.CircleGeometry(.16, 6);
  const leaves = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({color: 0x3f6a32, side: THREE.DoubleSide}), tips.length * 9);
  const fruits = new THREE.InstancedMesh(o.fruit === 'pala' ? new THREE.SphereGeometry(.13, 14, 10) : o.fruit === 'cengkeh' ? new THREE.CylinderGeometry(.025, .015, .16, 6) : new THREE.CircleGeometry(.1, 5),
    new THREE.MeshStandardMaterial({side: THREE.DoubleSide, roughness: .6}), tips.length * (o.fruit === 'cengkeh' ? 6 : 2));
  scene.add(leaves, fruits);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = V3(1, 1, 1), P = V3();
  const lf = [], fr = [];
  tips.forEach((tp, i) => { for (let k = 0; k < 9; k++) lf.push({p: tp.p.clone().add(V3((rnd() - .5) * .7, (rnd() - .3) * .5, (rnd() - .5) * .7)), r: rnd() * 6, t: tp.t + rnd() * .1});
    const nf = o.fruit === 'cengkeh' ? 6 : 2;
    for (let k = 0; k < nf; k++) fr.push({p: tp.p.clone().add(V3((rnd() - .5) * .35, -.1 - rnd() * .2, .2 + rnd() * .2)), r: rnd() * 6, t: .75 + rnd() * .12}); });
  const C0 = new THREE.Color(o.fruit === 'pala' ? '#a8b860' : o.fruit === 'cengkeh' ? '#8aa848' : '#ffffff'), C1 = new THREE.Color(o.fruit === 'pala' ? '#ecd27a' : o.fruit === 'cengkeh' ? '#d0503a' : '#f4c8d0');
  // akar bercahaya
  const roots = o.roots ? drawLines([0, 1, 2, 3, 4].map(i => { const a = -Math.PI / 2 + (i - 2) * .45; let x = 0, y = -2.6; const pts = [[x, y]];
    for (let k = 0; k < 6; k++) { x += Math.cos(a + Math.sin(k * 1.3 + i) * .3) * .3; y += Math.sin(a) * .25 - .05; pts.push([x, y]); } return pts; }), .05, 0xffc070) : null;
  if (roots) { roots.position.z = .3; scene.add(roots); }
  const sun = glowSprite(3, 0xffd9a0, .9); scene.add(sun);
  // buah pala terbelah: daging buah, fuli merah, biji
  const split = o.fruit === 'pala' ? (() => {
    const g = new THREE.Group(), r = .5;
    const half = s => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24, 0, Math.PI), new THREE.MeshStandardMaterial({color: 0xe6cf78, side: THREE.DoubleSide, roughness: .5}));
      m.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; return m; };
    const L = half(-1), Rh = half(1);
    const seedM = new THREE.Mesh(new THREE.SphereGeometry(r * .55, 28, 20), new THREE.MeshStandardMaterial({color: 0x6a3a20, roughness: .4, emissive: 0x2a1006}));
    const mace = new THREE.Mesh(new THREE.SphereGeometry(r * .58, 18, 14), new THREE.MeshBasicMaterial({color: 0xe0302a, wireframe: true}));
    g.add(L, Rh, seedM, mace); g.userData = {L, Rh, mace}; g.position.set(1.2, -.3, 2.2); scene.add(g); return g; })() : null;
  const lab = o.text ? textMesh(o.text, .32) : null; if (lab) { lab.position.set(0, 2.9, 0); scene.add(lab); }
  return {scene, cam, update(p, t) {
    const g = seg(p, .02, .7);
    parts.forEach(({m, t0, t1}) => { const k = smooth(seg(g, t0, t1)); m.visible = k > 0; m.scale.set(Math.max(.01, k), Math.max(.01, k), Math.max(.01, k)); });
    lf.forEach((l, i) => { const k = eout(seg(g, l.t, l.t + .2)); P.copy(l.p); P.x += Math.sin(t + i) * .02; E.set(l.r, l.r * 2, l.r); Q.setFromEuler(E); S.setScalar(Math.max(1e-4, k)); M.compose(P, Q, S); leaves.setMatrixAt(i, M); });
    fr.forEach((f, i) => { const k = eout(seg(p, f.t - .1, f.t + .05)); E.set(f.r, 0, f.r * .3); Q.setFromEuler(E); S.setScalar(Math.max(1e-4, k)); M.compose(f.p, Q, S); fruits.setMatrixAt(i, M);
      fruits.setColorAt(i, C0.clone().lerp(C1, seg(p, .7, .9))); });
    leaves.instanceMatrix.needsUpdate = fruits.instanceMatrix.needsUpdate = true; if (fruits.instanceColor) fruits.instanceColor.needsUpdate = true;
    // matahari terbit-tenggelam: tahun demi tahun
    const yr = seg(p, 0, .7) * (o.years || 4), a = (yr % 1) * Math.PI;
    sun.position.set(-Math.cos(a) * 6, -1 + Math.sin(a) * 4.5, -12); sun.material.opacity = p < .7 ? Math.sin(a) * .9 : .9;
    if (p >= .7) sun.position.set(2.5, 2.5, -12);
    if (roots) { roots.userData.set(seg(p, .45, .85)); }
    let fx = 0, fy = .2, w = 6;
    if (split) { const k = ease(seg(p, .72, .95)); split.visible = k > 0; split.scale.setScalar(Math.max(.01, seg(p, .7, .76)));
      split.userData.L.position.x = -k * .7; split.userData.Rh.position.x = k * .7; split.userData.L.rotation.y = Math.PI / 2 + k * .9; split.userData.Rh.rotation.y = -Math.PI / 2 - k * .9;
      split.rotation.y = Math.sin(t * .5) * .15; split.userData.mace.rotation.y = t * .4; fx = lerp(0, 1.2, k); fy = lerp(.2, -.3, k); w = lerp(6, 2.4, k); }
    if (lab) fade(lab, seg(p, .1, .25) * (split ? 1 - seg(p, .7, .75) : 1));
    fitCam(cam, w, w * 1.15, fx, fy, split ? lerp(0, 2.2, seg(p, .72, .95)) : 0); cam.position.x += Math.sin(t * .3) * .1;
  }};
};

/* rantai yang saling mengunci */
KIT.chain = o => {
  const {scene, cam} = stage('#121820', '#2a3440');
  scene.add(new THREE.AmbientLight(0xffffff, .35));
  const l1 = new THREE.PointLight(0xffd9a0, 2.2, 30); l1.position.set(3, 3, 5); scene.add(l1);
  const l2 = new THREE.PointLight(0x8ab0ff, 1.2, 30); l2.position.set(-4, -2, 4); scene.add(l2);
  const n = o.n || 7, links = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(.42, .1, 16, 48), new THREE.MeshStandardMaterial({color: i % 2 ? (o.c2 || 0xd4a24c) : (o.c1 || 0xefe6d4), metalness: .7, roughness: .3}));
    m.scale.set(1.35, 1, 1);
    m.userData = {x: (i - (n - 1) / 2) * .82, rx: i % 2 ? Math.PI / 2 : 0, from: V3((Math.random() - .5) * 10, (Math.random() - .5) * 8, -4 - Math.random() * 4), spin: Math.random() * 6};
    scene.add(m); links.push(m);
  }
  const sparks = particles(120, [9, 5, 3], 0xffd9a0, 2, {rise: .1}); scene.add(sparks);
  return {scene, cam, update(p, t) {
    fitCam(cam, n * .82 + .8, 3.2, 0, 0);
    const pull = seg(p, .65, .95);
    links.forEach((m, i) => { const u = m.userData, k = ease(seg(p, .05 + i * .04, .4 + i * .04));
      const sag = Math.sin(i / (n - 1) * Math.PI) * lerp(.6, .05, pull);
      m.position.set(lerp(u.from.x, u.x * (1 + pull * .04), k), lerp(u.from.y, -sag + Math.sin(t + i) * .03 * (1 - pull), k), lerp(u.from.z, 0, k));
      m.rotation.set(lerp(u.spin, u.rx, k), lerp(u.spin, 0, k), lerp(u.spin, Math.atan2(sag - (Math.sin((i + 1) / (n - 1) * Math.PI) * lerp(.6, .05, pull)), .82) * -1, k)); });
    sparks.material.uniforms.uTime.value = t; sparks.material.uniforms.uOp.value = pull;
  }};
};

/* api yang menyala di atas gelombang */
KIT.fire = o => {
  const {scene, cam} = stage('#0c0608', '#2a0e08');
  const layers = [[0xd02a10, 3.2, 700, 7], [0xff7a20, 2.4, 500, 6], [0xffd060, 1.4, 300, 5]].map(([c, w, n, s]) => {
    const pp = particles(n, [w, 5, 1, 0, .2, 0], c, s, {rise: 1.4, twinkle: .6}); scene.add(pp); return pp; });
  const halo = glowSprite(7, 0xff6a20, .5); halo.position.set(0, .2, -1); scene.add(halo);
  const embers = particles(160, [6, 8, 2, 0, 1, .5], 0xffb060, 1.6, {rise: .7}); scene.add(embers);
  const waves = [0, 1, 2].map(i => { const s = new THREE.Shape(); s.moveTo(-8, -4);
    for (let k = 0; k <= 80; k++) { const x = -8 + k * .2; s.lineTo(x, Math.sin(x * 1.4 + i) * .25 + Math.max(0, Math.sin(x * .7 + i * 2)) * .4); }
    s.lineTo(8, -4); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({color: new THREE.Color(['#1e3a5a', '#16304a', '#0e2236'][i])}));
    m.position.set(0, -2.4 + i * -.35, .5 + i * .3); scene.add(m); return m; });
  return {scene, cam, update(p, t) {
    fitCam(cam, 4.4, 6, 0, -.2);
    const k = seg(p, .02, .45);
    layers.forEach((l, i) => { l.material.uniforms.uTime.value = t; l.material.uniforms.uOp.value = k * (.55 + i * .15); l.scale.set(1, lerp(.2, 1, k), 1); l.position.y = lerp(-2.5, 0, k) - 1.2; });
    embers.material.uniforms.uTime.value = t; embers.material.uniforms.uOp.value = k;
    halo.material.opacity = k * (.45 + Math.sin(t * 9) * .05 + Math.sin(t * 13) * .04);
    waves.forEach((w, i) => { w.position.x = Math.sin(t * (.6 + i * .2) + i) * .6; w.position.y = -2.4 - i * .35 + Math.sin(t * 1.2 + i) * .1 + (1 - ease(seg(p, 0, .3))) * -2; });
  }};
};

/* orang-orang: berjalan, bergandengan, atau saling menuturkan pesan */
KIT.crowd = o => {
  const {scene, cam} = stage(o.sky?.[0] || '#3a3050', o.sky?.[1] || '#f0a868');
  const sun = glowSprite(6, 0xffd090, .9); sun.position.set(0, -.6, -6); scene.add(sun);
  const groundCol = '#1a120c';
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 6), new THREE.MeshBasicMaterial({color: groundCol})); ground.position.set(0, -4, 0); scene.add(ground);
  const bg = (o.hills || []).map(([x, w, h, txt]) => { const v = volcano(w, h, '#4a3448'); v.position.set(x, -1, -3); scene.add(v);
    const l = txt ? textMesh([[txt, .8, '600 #px Montserrat, sans-serif']], .26, '#f3ead8') : null; if (l) { l.position.set(x, -1 + h + .3, -2.9); scene.add(l); } return l; });
  const n = o.n || 5, ppl = [];
  for (let i = 0; i < n; i++) { const g = person(); g.scale.setScalar(.9 + (i % 3) * .06); scene.add(g); ppl.push(g); }
  const orb = glowSprite(.7, 0xffe0a0, 0); scene.add(orb);
  const trail = particles(80, [.4, .4, .2], 0xffe0a0, 2, {rise: .2}); scene.add(trail);
  const hands = drawLines([[[-(n - 1) / 2 * .9, .55], [(n - 1) / 2 * .9, .55]]], .05, 0xffd070); hands.position.set(0, -1, .1); scene.add(hands);
  const lab = o.text ? textMesh(o.text, .4) : null; if (lab) { lab.position.set(0, 2.4, 0); scene.add(lab); }
  return {scene, cam, update(p, t) {
    let cx = 0, W = n * .9 + 1.5;
    if (o.mode === 'walk') {
      const span = o.span || 10; cx = lerp(-span / 2, span / 2, ease(p)); W = 5;
      ppl.forEach((g, i) => { g.position.set(cx - 1.2 + i * .6 - (i % 2) * .1, -1, i % 2 * .1); walk(g, t * 5 + i); g.scale.x = Math.abs(g.scale.x); });
      sun.position.set(cx + 2, -.4, -6);
    } else if (o.mode === 'join') {
      ppl.forEach((g, i) => { const tx = (i - (n - 1) / 2) * .9, from = (i < n / 2 ? -1 : 1) * 7 + tx, k = ease(seg(p, .02 + Math.abs(i - (n - 1) / 2) * .03, .45));
        g.position.set(lerp(from, tx, k), -1, 0); if (k < 1) walk(g, t * 5 + i); else { const u = g.userData, r = smooth(seg(p, .45, .6));
          u.legL.rotation.z = u.legR.rotation.z = 0; u.armL.rotation.z = lerp(0, -1.25, r); u.armR.rotation.z = lerp(0, 1.25, r); } });
      hands.userData.set(seg(p, .55, .75)); sun.position.y = lerp(-1.6, 1.2, ease(seg(p, .4, 1))); sun.scale.setScalar(lerp(5, 9, seg(p, .4, 1)));
    } else { // tutur: pesan berpindah dari mulut ke mulut lalu putus
      ppl.forEach((g, i) => { g.position.set((i - (n - 1) / 2) * 1.05, -1, 0); const u = g.userData; u.legL.rotation.z = u.legR.rotation.z = 0; u.armL.rotation.z = Math.sin(t + i) * .05; });
      const q = seg(p, .05, .7) * (n - 1), i = Math.min(n - 2, Math.floor(q)), f = q - i, br = o.breakAt ?? 2;
      const a = ppl[i].position, b = ppl[i + 1].position;
      orb.position.set(lerp(a.x, b.x, f), -1 + 1.6 + Math.sin(f * Math.PI) * .5, .2);
      const lost = i >= br ? seg(q, br, br + .7) : 0;
      orb.material.opacity = q > 0 ? 1 - lost : 0; orb.scale.setScalar(.7 * (1 - lost * .7));
      trail.position.copy(orb.position); trail.material.uniforms.uOp.value = (1 - lost) * .6;
    }
    trail.material.uniforms.uTime.value = t;
    if (lab) fade(lab, seg(p, o.mode === 'join' ? .7 : .15, o.mode === 'join' ? .85 : .3));
    bg.forEach(l => l && fade(l, seg(p, .1, .25)));
    fitCam(cam, W, 4.6, cx, .2);
  }};
};

/* burung bidadari di hutan Halmahera */
KIT.bird = o => {
  const {scene, cam} = stage('#0e2a22', '#6a9a6a'); scene.fog = new THREE.Fog('#3a6a4a', 4, 18);
  for (let L = 0; L < 3; L++) { const s = new THREE.Shape(); s.moveTo(-12, -6);
    for (let k = 0; k <= 60; k++) { const x = -12 + k * .4; s.lineTo(x, -1.5 + L * .8 + Math.abs(Math.sin(x * (1.3 - L * .3) + L * 3)) * (1.4 - L * .3) + Math.sin(x * .3 + L) * .5); }
    s.lineTo(12, -6); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({color: ['#0a1a14', '#16302a', '#284a3c'][L], fog: true})); m.position.z = -L * 4 - 1; scene.add(m); }
  const branch = new THREE.Mesh(new THREE.PlaneGeometry(6, .12), new THREE.MeshBasicMaterial({color: 0x1a120c})); branch.position.set(.5, -.62, 0); branch.rotation.z = -.08; scene.add(branch);
  const B = new THREE.Group(); scene.add(B);
  const brown = new THREE.MeshBasicMaterial({color: 0x6a5032});
  const body = new THREE.Mesh(new THREE.CircleGeometry(.36, 32), brown); body.scale.set(.75, 1, 1); B.add(body);
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(.18, .6), brown); tail.position.set(0, -.5, -.01); B.add(tail);
  const head = new THREE.Mesh(new THREE.CircleGeometry(.17, 24), brown); head.position.set(0, .42, .01); B.add(head);
  const crown = new THREE.Mesh(new THREE.CircleGeometry(.13, 24, 0, Math.PI), new THREE.ShaderMaterial({uniforms: {t: {value: 0}},
    vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float t;varying vec2 v;void main(){float k=.5+.5*sin(v.x*30.+t*3.);gl_FragColor=vec4(mix(vec3(.2,.85,.45),vec3(.55,.3,.9),k),1.);}'}));
  crown.position.set(0, .45, .02); B.add(crown);
  const beak = new THREE.Mesh(new THREE.CircleGeometry(.05, 3), new THREE.MeshBasicMaterial({color: 0xd8c890})); beak.position.set(.17, .4, .02); B.add(beak);
  const shield = new THREE.Mesh(new THREE.CircleGeometry(.2, 3), new THREE.MeshBasicMaterial({color: 0x2ac080})); shield.position.set(0, .2, .02); shield.rotation.z = -Math.PI / 2; shield.scale.set(1, .6, 1); B.add(shield);
  const plumes = [];
  [-1, 1].forEach(s => [0, 1].forEach(k => { const pl = new THREE.Mesh(new THREE.PlaneGeometry(.05, .7).translate(0, .35, 0), new THREE.MeshBasicMaterial({color: 0xfbfaf5}));
    pl.position.set(s * .26, .12 - k * .1, -.015); pl.userData = {s, k}; B.add(pl); plumes.push(pl); }));
  const wings = [-1, 1].map(s => { const w = new THREE.Mesh(new THREE.CircleGeometry(.4, 20), brown); w.scale.set(.5, 1, 1); w.geometry.translate(0, -.1, 0); w.position.set(s * .18, .1, -.02); B.add(w); return w; });
  const lab = textMesh(o.text || ['Semioptera wallacii', ['1858', .7]], .32, '#f3ead8'); lab.position.set(0, 1.55, .3); scene.add(lab);
  const dust = particles(160, [8, 6, 4], 0xe8ffd0, 1.6, {rise: .05}); scene.add(dust);
  const rays = [0, 1, 2].map(i => { const r = new THREE.Mesh(new THREE.PlaneGeometry(.6, 12), new THREE.MeshBasicMaterial({color: 0xfff8d0, transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false}));
    r.position.set(-2 + i * 1.6, 2, -2); r.rotation.z = -.4; scene.add(r); return r; });
  return {scene, cam, update(p, t) {
    const k = ease(seg(p, .02, .35));
    B.position.set(lerp(-4, .5, k), lerp(2.5, 0, k) + (k < 1 ? Math.sin(k * Math.PI) * .6 : 0), 0); B.rotation.z = (1 - k) * -.3;
    const disp = smooth(seg(p, .38, .6)) * (.85 + .15 * Math.sin(t * 6));
    plumes.forEach(pl => { const {s, k: q} = pl.userData; pl.rotation.z = -s * lerp(.15, .45 + q * .4, disp); pl.scale.y = lerp(.7, 1.15, disp); });
    wings.forEach((w, i) => { const s = i ? 1 : -1, flap = k < 1 ? Math.sin(t * 22) * .9 : 0; w.rotation.z = s * (flap + disp * .9); w.position.x = s * lerp(.18, .3, disp); });
    crown.material.uniforms.t.value = t; fade(lab, seg(p, .55, .72)); dust.material.uniforms.uTime.value = t;
    rays.forEach((r, i) => r.material.opacity = .05 + Math.sin(t * .7 + i) * .02);
    const z = lerp(1, .6, ease(seg(p, .35, .6)));
    fitCam(cam, 4.4 * z, 5.2 * z, lerp(0, .5, seg(p, .3, .5)), .5);
  }};
};

/* potret di arsip museum */
KIT.portrait = o => {
  const {scene, cam} = stage('#120e0c', '#1e1612');
  const frame = drawLines([[[-1.25, -1.6], [1.25, -1.6], [1.25, 1.6], [-1.25, 1.6], [-1.25, -1.6]], [[-1.1, -1.45], [1.1, -1.45], [1.1, 1.45], [-1.1, 1.45], [-1.1, -1.45]]]
    .concat([[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx, sy]) => tf(circle(.18, 16, 0, 0, 0, Math.PI * 1.5), {x: sx * 1.25, y: sy * 1.6, r: Math.atan2(sy, sx)}))), .045, 0xe2b04a);
  scene.add(frame);
  const canvasBg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.9), new THREE.MeshBasicMaterial({color: 0x3a2a1e})); canvasBg.position.z = -.02; scene.add(canvasBg);
  const fig = person(); fig.scale.setScalar(1.25); fig.position.set(0, -1.45, 0); scene.add(fig);
  const robe = new THREE.Mesh(new THREE.CircleGeometry(.55, 3), SIL); robe.position.set(0, -.75, -.01); robe.rotation.z = Math.PI / 2; robe.scale.set(1.5, 1, 1); scene.add(robe);
  const hat = new THREE.Mesh(new THREE.CircleGeometry(.2, 20), SIL); hat.scale.set(1.3, .8, 1); hat.position.set(0, .63, .01); scene.add(hat);
  const flowers = [];
  for (let i = 0; i < 16; i++) { const f = drawLines(SHAPES.flower8, .06, 0xf1cf6b); f.scale.setScalar(.07); f.position.set((Math.random() - .5) * .9, -1.3 + Math.random() * 1.5, .03); f.userData.set(1); f.visible = false; scene.add(f); flowers.push(f); }
  const spot = glowSprite(6, 0xffe0a0, .25); spot.position.set(0, .8, -.1); scene.add(spot);
  const dust = particles(140, [4, 5, 2], 0xffe8b0, 1.5, {rise: .04}); scene.add(dust);
  const lab = textMesh(o.text || ['Sultan Saifuddin · Jou Kota', ['Abad ke-17', .7, '400 #px Fraunces, serif']], .26, '#f3ead8'); lab.position.set(0, -2.1, 0); scene.add(lab);
  return {scene, cam, update(p, t) {
    frame.userData.set(seg(p, .02, .4));
    const k = seg(p, .25, .55); canvasBg.material.transparent = true;
    canvasBg.material.opacity = k; fig.visible = robe.visible = hat.visible = k > .3;
    flowers.forEach((f, i) => { f.visible = p > .5 + i * .015; f.rotation.z = t * .3 + i; });
    spot.material.opacity = .15 + k * .25; dust.material.uniforms.uTime.value = t; fade(lab, seg(p, .6, .75));
    const z = lerp(1.15, 1, ease(p)); fitCam(cam, 3.4 * z, 5 * z, 0, 0);
  }};
};

/* simbol bergaris emas yang tergambar sendiri */
KIT.symbol = o => {
  const {scene, cam} = stage(o.sky?.[0] || '#14100c', o.sky?.[1] || '#241a12');
  const col = new THREE.Color(o.color || TH.accent).getHex();
  const items = (o.items || []).map(it => { const g = drawLines(SHAPES[it.shape] || it.paths, it.w || .07, it.color || col);
    g.position.set(it.x || 0, it.y || 0, 0); g.scale.set((it.s || 1) * (it.fx || 1), (it.s || 1) * (it.fy || 1), 1); g.rotation.z = it.r || 0; g.userData.at = it.at || [0, .5]; scene.add(g); return g; });
  const halo = glowSprite(6, col, 0); halo.position.z = -1; scene.add(halo);
  const rays = drawLines(Array.from({length: 24}, (_, i) => { const a = i / 24 * Math.PI * 2; return [[Math.cos(a) * 1.9, Math.sin(a) * 1.9], [Math.cos(a) * 2.6, Math.sin(a) * 2.6]]; }), .025, col);
  rays.visible = !!o.rays; scene.add(rays);
  const rain = o.rain ? particles(220, [5, 6, 2, 0, 0, 0], col, 2.2, {rise: -.35, twinkle: .8}) : null; if (rain) scene.add(rain);
  const dust = particles(120, [8, 8, 3], col, 1.4, {rise: .06}); dust.material.uniforms.uOp.value = .5; scene.add(dust);
  const lab = o.text ? textMesh(o.text, o.textH || .42) : null; if (lab) { lab.position.set(0, o.textY ?? -2.3, 0); scene.add(lab); }
  return {scene, cam, update(p, t) {
    items.forEach(g => g.userData.set(ease(seg(p, g.userData.at[0], g.userData.at[1]))));
    const glow = seg(p, .45, .65); halo.material.opacity = glow * (.35 + Math.sin(t * 2) * .05);
    if (o.rays) { rays.userData.set(glow); rays.rotation.z = t * .05; }
    if (rain) { rain.material.uniforms.uTime.value = t; rain.material.uniforms.uOp.value = seg(p, .5, .7); }
    dust.material.uniforms.uTime.value = t;
    if (lab) fade(lab, seg(p, o.textAt || .5, (o.textAt || .5) + .15));
    fitCam(cam, o.W || 5.4, o.H || 6, 0, o.cy || -.3); cam.position.x += Math.sin(t * .3) * .05;
  }};
};

/* kelopak sakura di atas laut senja */
KIT.petals = o => {
  const {scene, cam} = stage('#2a2440', '#e8a8a0');
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(40, 4), new THREE.MeshBasicMaterial({color: 0x2a2a48})); sea.position.set(0, -3.5, -2); scene.add(sea);
  const sun = glowSprite(5, 0xffe0d0, .8); sun.position.set(0, -1.3, -3); scene.add(sun);
  const n = 260, inst = new THREE.InstancedMesh(new THREE.CircleGeometry(.08, 8).scale(1, .6, 1), new THREE.MeshBasicMaterial({color: 0xffd8e0, side: THREE.DoubleSide, transparent: true, opacity: .92}), n);
  inst.frustumCulled = false; scene.add(inst);
  const P = Array.from({length: n}, () => ({x: (Math.random() - .5) * 8, y: Math.random() * 10, z: (Math.random() - .5) * 3, r: Math.random() * 6, s: .5 + Math.random()}));
  const flower = drawLines(SHAPES[o.shape || 'sakura'], .07, 0xffe0ea); flower.scale.setScalar(1.3); flower.position.y = .7; scene.add(flower);
  const lab = o.text ? textMesh(o.text, .4, '#fff0f4') : null; if (lab) { lab.position.set(0, -1.4, .2); scene.add(lab); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = V3(1, 1, 1), V = V3();
  return {scene, cam, update(p, t) {
    P.forEach((q, i) => { const y = 5 - ((q.y + t * .5 * q.s) % 10), x = q.x + Math.sin(t * .8 + q.r) * .6;
      E.set(t * q.s + q.r, t * .7 + q.r, q.r); Q.setFromEuler(E); V.set(x, y, q.z); S.setScalar(seg(p, 0, .2)); M.compose(V, Q, S); inst.setMatrixAt(i, M); });
    inst.instanceMatrix.needsUpdate = true;
    flower.userData.set(ease(seg(p, .2, .6))); flower.rotation.z = t * .1;
    if (lab) fade(lab, seg(p, .55, .7));
    fitCam(cam, 4.4, 6, 0, 0);
  }};
};

/* bab pembuka per motif: ilustrasi garis yang digambar dari isi PDF tiap kain */
const R_ = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const WAV = (x0, x1, y, a, n, ph = 0) => Array.from({length: 61}, (_, i) => { const x = lerp(x0, x1, i / 60); return [x, y + Math.sin(i / 60 * n * Math.PI * 2 + ph) * a]; });
const ELP = (rx, ry, cx, cy, n = 36) => circle(1, n).map(([x, y]) => [cx + x * rx, cy + y * ry]);
const ship = (x, y, s) => [tf([[-1, .3], [-.8, -.2], [.8, -.2], [1.1, .35], [-1, .3]], {s, x, y})]
  .concat([-.45, .1, .6].flatMap((m, i) => { const h = [1.1, 1.4, 1][i]; return [tf([[m, .25], [m, .25 + h]], {s, x, y}), tf(R_(m - .22, .45, m + .22, .45 + h * .35), {s, x, y}), tf(R_(m - .17, .55 + h * .4, m + .17, .55 + h * .65), {s, x, y})]; }));
const plane = (x, y, s) => [tf([[-1, 0], [.9, .05], [1, .15], [-.9, .12], [-1, 0]], {s, x, y}), tf([[-.1, .08], [.25, .9], [.4, .9], [.25, .08]], {s, x, y}), tf([[-.1, .06], [.25, -.75], [.4, -.75], [.25, .06]], {s, x, y}), tf([[-.85, .1], [-1, .45], [-.9, .45], [-.7, .1]], {s, x, y})];
const house = (x, y, w, h) => [R_(x - w / 2, y, x + w / 2, y + h), [[x - w / 2 - .15, y + h], [x, y + h + w * .55], [x + w / 2 + .15, y + h]], R_(x - w * .12, y, x + w * .12, y + h * .6)];
const PROLOG = {
  barakati: () => [
    {p: [R_(-1.5, -1.2, 1.5, 1.9)]},
    {p: Array.from({length: 7}, (_, i) => [[-1.5 + i * .5, -1.2], [-1.5 + i * .5 + 1.55, 1.9].map((v, k) => k ? Math.min(v, 1.9) : Math.min(v, 1.5))]).concat(Array.from({length: 7}, (_, i) => [[1.5 - i * .5, -1.2], [1.5 - i * .5 - 1.55, 1.9].map((v, k) => k ? v : Math.max(v, -1.5))])), w: .03, at: [.25, .6]},
    {p: [ELP(1.6, .22, 0, -1.35), ELP(.22, .22, -1.6, -1.35), ELP(.22, .22, 1.6, -1.35)], at: [.1, .3]},
  ],
  borero: () => [
    {p: [R_(-1.5, -1, 1.5, 1.4)], at: [0, .25]},
    {p: [ELP(.18, 1.35, -1.65, .2), ELP(.18, 1.35, 1.65, .2)], at: [0, .2]},
    {p: SHAPES.glyphs.map(g => tf(g, {s: .38, y: .5, x: -.15})).concat(SHAPES.glyphs.map(g => tf(g, {s: .3, y: -.4, x: -.2}))), w: .05, at: [.25, .6]},
    {p: [0, 1, 2].map(i => circle(.4 + i * .3, 16, -2.2, 2.1, -1, -.3)), w: .04, at: [.55, .75]},
  ],
  'bunga-nenek-jaenab': () => [
    {p: [R_(-1.4, -2, 1.4, -.7), [[-1.4, -.7], [-1.7, .1], [1.1, .1], [1.4, -.7]], [[-1.4, -1.35], [1.4, -1.35]], R_(-.15, -1.5, .15, -1.2)], at: [0, .3]},
    {p: SHAPES.flower8.map(g => tf(g, {s: .8, y: 1.05})), at: [.3, .65]},
  ],
  'burung-bidadari': () => [
    {p: [-2, -1.1, .2, 1.4, 2.2].flatMap((x, i) => [[[x, -2.2], [x + .05, 2.2]], [[x, .2 + i * .2], [x + (i % 2 ? .7 : -.7), .9 + i * .1]], [[x, -.6], [x + (i % 2 ? -.5 : .5), -.1]]]), w: .05, at: [0, .35]},
    {p: [[[-.3, -1.4], [-.1, -.4], [.2, .5], [.6, 1.3], [.9, 1.8]]].concat(Array.from({length: 12}, (_, i) => { const k = i / 12, x = lerp(-.25, .85, k), y = lerp(-1.3, 1.7, k); return [[x, y], [x - .45 + k * .2, y + .2]]; }))
      .concat(Array.from({length: 12}, (_, i) => { const k = i / 12, x = lerp(-.25, .85, k), y = lerp(-1.3, 1.7, k); return [[x, y], [x + .35, y - .25 + k * .1]]; })), w: .04, at: [.35, .75], color: 0xbff0ff},
  ],
  'gamode-mabunga': () => [
    {p: SHAPES.clove.map(g => tf(g, {s: 1.5, x: -1.2, y: -.2})), at: [0, .35]},
    {p: [[[1.2, -2], [1.2, 1.4]], [[.8, -2], [1.6, -2]], [[.2, 1.2], [2.2, 1.4]], [[.3, 1.2], [.1, .4], [.5, .4], [.3, 1.2]], [[2.1, 1.4], [1.9, .6], [2.3, .6], [2.1, 1.4]]], at: [.35, .65]},
    {p: [circle(.1, 10, .2, .5), circle(.1, 10, .35, .5), circle(.12, 10, 2.1, .7)], at: [.65, .8]},
  ],
  'jou-kota': () => [
    {p: [R_(-1.8, -2, 1.8, -1.6), R_(-1.5, -1.6, 1.5, -.2), [[-1.9, -.2], [0, .6], [1.9, -.2]], [[-1.4, .4], [0, 1.1], [1.4, .4]], [[-.9, .95], [0, 1.6], [.9, .95]], [[0, 1.6], [0, 2.3]], R_(0, 2, .5, 2.3)], at: [0, .5]},
    {p: [-1, -.4, .4, 1].map(x => R_(x - .15, -1.6, x + .15, -.7)), w: .04, at: [.5, .75]},
  ],
  mahkota: () => [
    {p: [WAV(-2.6, 2.6, -1, .06, 6), WAV(-2.6, 2.6, -1.4, .05, 7, 1)], w: .04, at: [0, .2]},
    {p: [circle(.5, 30, 1.6, 1.4)], at: [.1, .3]},
    {p: ship(-1.1, -.9, .55).concat(ship(.4, -.95, .42)), at: [.25, .75]},
  ],
  marasante: () => [
    {p: [0, 1, 2, 3].map(i => WAV(-2.6, 2.6, -1.9 + i * .35, .12, 4 + i, i)), w: .05, at: [0, .3]},
    {p: [[[-2, -.3], [-1.6, -.7], [1.6, -.7], [2, -.3], [-2, -.3]], [[0, -.5], [0, 1.6]], [[0, 1.5], [1.1, -.35]]].concat(Array.from({length: 9}, (_, i) => [[-1.5 + i * .37, -.6], [-1.8 + i * .37, -1.3]])), at: [.3, .75], color: 0xff8a5a},
  ],
  marimoi: () => [
    {p: [[-.55, .55], [.55, .55], [-.55, -.55], [.55, -.55]].map(([x, y]) => circle(.8, 40, x, y)), at: [0, .6]},
    {p: [tf([[0, .35], [.1, .1], [.35, 0], [.1, -.1], [0, -.35], [-.1, -.1], [-.35, 0], [-.1, .1], [0, .35]], {})], at: [.6, .75]},
  ],
  pala: () => [
    {p: [0, 1, 2].map(i => WAV(-2.6, 2.6, -.3 - i * .6, .08, 3, i)), w: .04, at: [0, .25]},
    {p: [[[0, -.2], [0, -1.2], [-.6, -1.9]], [[0, -1], [.5, -1.6], [.9, -2]], [[0, -1.4], [-.2, -2.2]], [[-.3, -.8], [-1, -1.3]]], w: .04, at: [.25, .5]},
    {p: SHAPES.nutmeg.map(g => tf(g, {s: .8, y: .55})), at: [.5, .8], color: 0xa8e08a},
  ],
  'pedang-tidore': () => [
    {p: [[[0, 1.6], [0, -1.4]], [[-.6, 1], [.6, 1]], circle(.22, 20, 0, 1.85), [[-1.2, -.6], [-1.1, -1.1], [-.6, -1.5], [0, -1.6], [.6, -1.5], [1.1, -1.1], [1.2, -.6]], [[-1.35, -.4], [-1.2, -.6], [-1, -.45]], [[1.35, -.4], [1.2, -.6], [1, -.45]]], at: [0, .55]},
    {p: [WAV(-2.6, 2.6, -2, .1, 5), WAV(-2.6, 2.6, -2.3, .08, 6, 2)], w: .04, at: [.5, .75]},
  ],
  'peta-indonesia': () => [
    {p: [[[-1.6, -2.2], [-1.6, 2]], circle(.1, 10, -1.6, 2.08)], at: [0, .25], color: 0xe8e0d0},
    {p: Array.from({length: 7}, (_, i) => WAV(-1.6, 1.8, 1.8 - i * .14, .12, 1.3, -i * .1)), w: .07, at: [.25, .6], color: 0xe2453a},
    {p: Array.from({length: 7}, (_, i) => WAV(-1.6, 1.8, .82 - i * .14, .12, 1.3, -i * .1)), w: .07, at: [.4, .75], color: 0xf3ead8},
  ],
  sakura: () => [
    {p: plane(-1.2, 1.6, .55).concat(plane(.6, 1.9, .4), plane(1.7, 1.2, .3)), at: [0, .45], color: 0xc8d0dc},
    {p: [[-1.2, .9], [.6, 1.4], [1.7, .8]].map(([x, y]) => Array.from({length: 8}, (_, i) => [x - i * .05, y - i * .3])), w: .03, at: [.45, .65], color: 0xc8d0dc},
    {p: [WAV(-2.6, 2.6, -1.7, .06, 6)], w: .04, at: [.55, .75], color: 0xc8d0dc},
  ],
  toadore: () => [
    {p: Array.from({length: 11}, (_, i) => { const k = i / 10, x = lerp(-2.2, .9, k) + (i % 2 ? .12 : -.12), y = lerp(-2.1, -.4, k) + Math.sin(k * 3) * .4; return ELP(.07, .12, x, y, 12); }), at: [0, .55]},
    {p: house(1.6, -.6, 1, .8), at: [.55, .8]},
  ],
  tobaru: () => [
    {p: [R_(-1.6, -.4, 1.6, .7), [[-2, .7], [-1.2, 2], [1.2, 2], [2, .7]], [[-1.2, 2], [-1.5, 2.3]], [[1.2, 2], [1.5, 2.3]]].concat([-1.4, -.5, .5, 1.4].map(x => [[x, -.4], [x, -2]])), at: [0, .55]},
    {p: [[[-.3, -.4], [-.7, -2]], [[.1, -.4], [-.3, -2]]].concat(Array.from({length: 5}, (_, i) => { const k = (i + 1) / 6; return [[lerp(-.3, -.7, k), lerp(-.4, -2, k)], [lerp(.1, -.3, k), lerp(-.4, -2, k)]]; })), w: .04, at: [.55, .8]},
  ],
};
KIT.prolog = o => {
  const {scene, cam} = stage(o.sky?.[0] || '#14100c', o.sky?.[1] || '#2a1e14');
  const col = new THREE.Color(o.color || TH.accent).getHex();
  const L = (PROLOG[o.name] || (() => []))().map(l => { const g = drawLines(l.p, l.w || .06, l.color || col); g.userData.at = l.at || [0, .6]; scene.add(g); return g; });
  const halo = glowSprite(7, col, 0); halo.position.z = -1; scene.add(halo);
  const dust = particles(120, [8, 8, 3], col, 1.4, {rise: o.fall ? -.25 : .06}); dust.material.uniforms.uOp.value = .5; scene.add(dust);
  const lab = o.text ? textMesh(o.text, .36) : null; if (lab) { lab.position.set(0, -2.75, 0); scene.add(lab); }
  return {scene, cam, update(p, t) {
    L.forEach(g => g.userData.set(ease(seg(p, g.userData.at[0] * .8 + .02, g.userData.at[1] * .8 + .02))));
    halo.material.opacity = seg(p, .5, .7) * .3; dust.material.uniforms.uTime.value = t;
    if (lab) fade(lab, seg(p, .55, .7));
    fitCam(cam, 5.6, 6.4, 0, -.2); cam.position.x += Math.sin(t * .3) * .04;
  }};
};

/* latar render Blender + gerak kamera + partikel */
const FX = {
  dust: [0xffd8a0, 140, 1.4, .05, .4], embers: [0xff7a30, 160, 1.6, .6, .9], petals: [0xffc8d8, 140, 2.6, -.35, .3],
  fireflies: [0xd8ff8a, 70, 1.8, .05, 1], bubbles: [0xd8f6ff, 120, 1.6, .45, .6], stars: [0xffffff, 160, 1, 0, 1],
  gold: [0xf1cf6b, 120, 1.6, .12, .8], mist: [0xe8f0f0, 40, 9, .02, .2], spray: [0xffffff, 120, 1.3, .3, .5], smoke: [0xb0b0b0, 40, 8, .2, .1]};
KIT.plate = o => {
  if (STORY.hd) return KIT.hd(o);
  const nf = o.frames || STORY.frames || 1, st = plateStage(`plates/${o.file}.jpg?v=${o.v || STORY.v || 1}`, nf), fx = [];
  (o.fx || []).forEach(k => { const [c, n, sz, rise, tw] = FX[k];
    const box = k === 'stars' ? [PW, PH * .45, .2, 0, PH * .25, .2] : k === 'mist' ? [PW * 1.3, PH * .4, .5, 0, -PH * .1, .3] : [PW, PH, 1, 0, 0, .5];
    const pt = particles(n, box, c, sz, {rise, twinkle: tw}); if (k === 'mist' || k === 'smoke') pt.material.uniforms.uOp.value = .25;
    st.scene.add(pt); fx.push(pt); });
  const anim = nf > 1, [x0, x1] = o.panX || [0, 0], [y0, y1] = o.panY || (anim ? [0, 0] : [-.3, .3]), push = o.push ?? (anim ? .03 : .12);
  st.update = (p, t) => { const k = ease(p); st.push = .02 + k * push;
    if (anim) { // frame mengejar posisi gulir dengan halus (tidak meloncat)
      const tgt = seg(p, .08, .92) * (nf - 1), now = performance.now(), dt = Math.min(.1, (now - (st.lt || now)) / 1000); st.lt = now;
      st.f = st.f === undefined ? tgt : st.f + (tgt - st.f) * (1 - Math.exp(-dt * 6));
      st.mat.uniforms.uF.value = st.f; } st.panX = lerp(x0, x1, k); st.panY = lerp(y0, y1, k); st.frame();
    fx.forEach(f => { f.material.uniforms.uTime.value = t; }); };
  return st;
};

/* Adegan HD: latar Blender 1080x1920 + peta kedalaman (paralaks 3D halus, 60 fps)
   + lapisan aksi transparan yang digerakkan langsung di sini, bukan frame demi frame */
KIT.hd = o => {
  const base = `plates/${o.file}`, v = `?v=${o.v || STORY.v || 1}`;
  const tex = load(base + '.jpg' + v), dep = load(base + '_d.png' + v);
  [tex, dep].forEach(t => { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; });
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0907);
  const cam = new THREE.PerspectiveCamera(40, 1, .05, 100);
  const uOff = {value: new THREE.Vector2()};
  const mat = new THREE.ShaderMaterial({
    uniforms: {map: {value: tex}, dep: {value: dep}, uOff, alphaMap: {value: null}, uA: {value: 0}},
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map, dep, alphaMap; uniform vec2 uOff; uniform float uA; varying vec2 vUv;
      float par(vec2 u){ return clamp(pow(texture2D(dep, u).r, 2.2) * 3. - 1., -1., 2.); }
      void main(){
        vec2 u = vUv; float d = par(u);
        u = vUv + uOff * d; d = par(u); u = vUv + uOff * d;   // dua langkah agar tepi objek tidak robek
        vec3 c = texture2D(map, clamp(u, .001, .999)).rgb;
        gl_FragColor = vec4(c, uA > .5 ? texture2D(alphaMap, vUv).g : 1.); }`
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), mat));
  const L = (u, w) => V3((u[0] - .5) * PW, (.5 - u[1]) * PH, w || 0);
  const lays = [];
  fetch(base + '.json' + v).then(r => r.json()).then(m => m.aksi.forEach((a, i) => {
    const t = load('plates/' + a.f + v); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    const w = (a.box[2] - a.box[0]) * PW, h = (a.box[3] - a.box[1]) * PH;
    const mm = new THREE.ShaderMaterial({transparent: true, depthTest: false,
      uniforms: {map: {value: t}, uO: {value: 0}, uW: {value: 1}, uD: {value: ['', 'tb', 'bt', 'lr', 'rl'].indexOf(a.d)}},
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform float uO, uW, uD; varying vec2 vUv;
        void main(){ vec4 c = texture2D(map, vUv);
          float q = uD < .5 ? 0. : uD < 1.5 ? 1. - vUv.y : uD < 2.5 ? vUv.y : uD < 3.5 ? vUv.x : 1. - vUv.x;
          float k = uD < .5 ? 1. : smoothstep(uW * 1.15, uW * 1.15 - .12, q);
          gl_FragColor = vec4(c.rgb, c.a * uO * k); }`});
    const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mm); me.renderOrder = 2 + i;
    const g = new THREE.Group(); g.add(me); scene.add(g);
    lays.push({a, g, mm, c: [(a.box[0] + a.box[2]) / 2, (a.box[1] + a.box[3]) / 2]});
  }));
  const fx = [];
  (o.fx || []).forEach(k => { const [c, n, sz, rise, tw] = FX[k];
    const box = k === 'stars' ? [PW, PH * .45, .2, 0, PH * .25, .2] : k === 'mist' ? [PW * 1.3, PH * .4, .5, 0, -PH * .1, .3] : [PW, PH, 1, 0, 0, .5];
    const pt = particles(n, box, c, sz, {rise, twinkle: tw}); if (k === 'mist' || k === 'smoke') pt.material.uniforms.uOp.value = .25;
    pt.renderOrder = 50; scene.add(pt); fx.push(pt); });
  const st = {scene, cam, f: null, lt: 0};
  st.update = (p, t) => {
    const now = performance.now(), dt = Math.min(.1, (now - (st.lt || now)) / 1000); st.lt = now;
    const tgt = seg(p, .1, .85); st.f = st.f === null ? tgt : st.f + (tgt - st.f) * (1 - Math.exp(-dt * 5));
    const k = st.f, e = ease(cl(p));
    // kamera 3D: bergerak pelan terus (napas) + mengikuti gulir
    uOff.value.set(Math.sin(t * .31) * .006 + (e - .5) * .03, Math.cos(t * .23) * .004 + (e - .5) * .012);
    const asp = ASP, th = Math.tan(THREE.MathUtils.degToRad(20));
    const d = Math.min(PH / (2 * th), PW / (2 * th * Math.min(asp, WIDE))) * .97 * (1 - (.015 + e * .03));
    const alpha = asp > WIDE ? FEATHER : null; mat.uniforms.alphaMap.value = alpha; mat.uniforms.uA.value = alpha ? 1 : 0; mat.transparent = !!alpha;
    cam.aspect = asp; cam.updateProjectionMatrix(); cam.position.set(0, 0, d); cam.lookAt(0, 0, 0);
    lays.forEach(l => {
      const tr = l.a.tr, x = k * (tr.length - 1), i = Math.min(tr.length - 2, Math.floor(x)), f = x - i, A = tr[i], B = tr[i + 1];
      const q = A.map((vv, j) => vv + (B[j] - vv) * f), z = clamp_(l.a.z * 3 - 1);
      const vis = A[4] && B[4] ? 1 : A[4] || B[4] ? (A[4] ? 1 - f : f) : 0;
      l.g.position.copy(L([l.c[0] + q[0] - uOff.value.x * z, l.c[1] + q[1] + uOff.value.y * z], .01));
      l.g.rotation.z = -q[2]; const sc = Math.max(.001, A[4] && B[4] ? q[3] : (A[4] ? A[3] : B[3])); l.g.scale.set(sc, sc, 1);
      l.mm.uniforms.uO.value = l.a.mode === 'wipe' ? 1 : vis; l.mm.uniforms.uW.value = l.a.mode === 'wipe' ? k : 1;
    });
    fx.forEach(f => { f.material.uniforms.uTime.value = t; });
  };
  return st;
};
const clamp_ = x => Math.max(-1, Math.min(2, x));

/* bangun adegan cerita dari STORY.scenes */
if (STORY.island && STORY.island.plate) CH.island = KIT.plate(Object.assign({file: 'island'}, STORY.island));
else if (STORY.island && STORY.island.name) CH.island = KIT.prolog(STORY.island);


(STORY.scenes || []).forEach(s => { CH[s.id] = KIT[s.kit](s.o || {}); });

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
;(function(){var a=document.createElement('a');a.href='../index.html';a.textContent='\u2190 Semua cerita';a.setAttribute('aria-label','Kembali ke daftar cerita tenun');
a.style.cssText='position:fixed;left:max(12px,env(safe-area-inset-left));top:calc(10px + env(safe-area-inset-top));z-index:50;padding:7px 13px;border-radius:999px;background:rgba(0,0,0,.55);color:#fff;font:600 12px Montserrat,system-ui,sans-serif;text-decoration:none;backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.18)';
document.body.appendChild(a);})();
