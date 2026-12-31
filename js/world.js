/* 3D-город: кварталы, трафик, пешеходы, вождение, встречи. */
const PX = 72, HALF = 28; // шаг квартала и половина его стороны
const cellX = c => (c - 3) * PX, cellZ = r => (r - 2.5) * PX, roadX = i => (i - 3.5) * PX, roadZ = j => (j - 3) * PX;
for (const p of POIS) { p.x = cellX(p.c); p.z = cellZ(p.r) + 5; }
for (const p of PLACES) { p.x = cellX(p.c) + (p.id === 'mk1' ? 21 : 13); p.z = cellZ(p.r) + 17; }

class Batch { // много коробок в одной сетке
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  quad(a, b, c, d, n, uw, uh, col) {
    for (const [v, u] of [[a, [0, 0]], [b, [uw, 0]], [c, [uw, uh]], [a, [0, 0]], [c, [uw, uh]], [d, [0, uh]]]) { this.p.push(...v); this.n.push(...n); this.u.push(...u); this.c.push(col.r, col.g, col.b); }
  }
  box(x, y, z, w, h, d, col, t = 0) { // t — метров на повтор текстуры; у текстурных крышу рисует другой батч
    const c = new THREE.Color(col), a = x - w / 2, b = x + w / 2, e = y + h, f = z - d / 2, g = z + d / 2, U = s => t ? Math.max(1, Math.round(s / t)) / 4 : 1;
    this.quad([a, y, g], [b, y, g], [b, e, g], [a, e, g], [0, 0, 1], U(w), U(h), c); this.quad([b, y, f], [a, y, f], [a, e, f], [b, e, f], [0, 0, -1], U(w), U(h), c);
    this.quad([b, y, g], [b, y, f], [b, e, f], [b, e, g], [1, 0, 0], U(d), U(h), c); this.quad([a, y, f], [a, y, g], [a, e, g], [a, e, f], [-1, 0, 0], U(d), U(h), c);
    if (!t) this.quad([a, e, g], [b, e, g], [b, e, f], [a, e, f], [0, 1, 0], 1, 1, c); if (y > .6) this.quad([a, y, f], [b, y, f], [b, y, g], [a, y, g], [0, -1, 0], 1, 1, c);
  }
  roof(x, y, z, w, h, d, col) {
    const c = new THREE.Color(col), a = x - w / 2, b = x + w / 2, f = z - d / 2, g = z + d / 2, n = h / Math.hypot(h, d / 2), k = d / 2 / Math.hypot(h, d / 2);
    this.quad([a, y, g], [b, y, g], [b, y + h, z], [a, y + h, z], [0, k, n], 1, 1, c); this.quad([b, y, f], [a, y, f], [a, y + h, z], [b, y + h, z], [0, k, -n], 1, 1, c);
    for (const [X, s] of [[a + .3, -1], [b - .3, 1]]) for (const o of s < 0 ? [[X, y, f], [X, y, g], [X, y + h, z]] : [[X, y, g], [X, y, f], [X, y + h, z]]) { this.p.push(...o); this.n.push(s, 0, 0); this.u.push(0, 0); this.c.push(c.r * .8, c.g * .8, c.b * .8); }
  }
  cyl(x, y, z, r, h, col, r2 = r, n = 8) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A = [Math.sin(a), Math.cos(a)], D = [Math.sin(b), Math.cos(b)], v = (q, k, t) => { this.p.push(x + q[0] * k, y + t, z + q[1] * k); this.n.push(q[0], 0, q[1]); this.u.push(0, 0); this.c.push(c.r, c.g, c.b); }; v(A, r, 0); v(D, r, 0); v(D, r2, h); v(A, r, 0); v(D, r2, h); v(A, r2, h); for (const q of [[0, 0], [A[0] * r2, A[1] * r2], [D[0] * r2, D[1] * r2]]) { this.p.push(x + q[0], y + h, z + q[1]); this.n.push(0, 1, 0); this.u.push(0, 0); this.c.push(c.r, c.g, c.b); } } }
  mesh(mat) { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
}
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

const World = {
  cols: [], traffic: [], peds: [], actors: {}, keys: {}, joy: { x: 0, y: 0 }, cam: { yaw: 0, pitch: .2, dist: 5.4, cd: 7.6, free: 0, cock: 0, vy: 0, vp: 0, vd: 6 }, wx: { cloud: 0, rain: 0, snow: 0, fog: 0, wet: 0, snowy: 0, k: 'clear' }, gold: 0, fov: 56, P: { x: 0, z: 0, r: 0, v: 0 }, car: null, ride: null, mode: 'menu', t: 0, shake: 0, stalls: [],

  init(cv) {
    const mob = this.mob = matchMedia('(pointer:coarse)').matches;
    this.rn = new THREE.WebGLRenderer({ canvas: cv, antialias: !mob, powerPreference: 'high-performance' });
    this.rn.shadowMap.enabled = true; this.rn.shadowMap.type = THREE.PCFSoftShadowMap; this.rn.outputColorSpace = THREE.SRGBColorSpace; this.rn.toneMapping = THREE.ACESFilmicToneMapping; this.rn.toneMappingExposure = .94; this.rn.shadowMap.autoUpdate = false; this.scale = 1;
    this.sc = new THREE.Scene(); this.sc.fog = new THREE.Fog(0xbfdcec, 90, 420); this.cm = new THREE.PerspectiveCamera(58, 1, .1, 900);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7f70, 1.5); this.sun = new THREE.DirectionalLight(0xffffff, 2.4);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(mob ? 1024 : 2048, mob ? 1024 : 2048); const s = this.sun.shadow.camera; s.left = s.bottom = -55; s.right = s.top = 55; s.far = 220; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .05;
    this.sc.add(this.hemi, this.sun, this.sun.target);
    this.sky = Gfx.sky(); this.sc.add(this.sky);
    this.build(); Gfx.lights(this); this.life(); Fx.init(this); this.input(cv); this.lamp = new THREE.SpotLight(0xfff0cc, 0, 46, .62, .6, 1.1); this.sc.add(this.lamp, this.lamp.target);
    addEventListener('resize', () => this.size()); new ResizeObserver(() => this.size()).observe(cv.parentElement); this.size();
  },
  size() { const p = this.rn.domElement.parentElement, w = p.clientWidth, h = p.clientHeight; if (!w || !h) return; this.rn.setPixelRatio(Math.max(.8, Math.min(devicePixelRatio, this.low ? 1 : 1.75) * this.scale)); this.rn.setSize(w, h, false); this.cm.aspect = w / h; this.cm.fov = this.fov = w < h ? 68 : 56; this.cm.updateProjectionMatrix(); },
  quality(low) { this.low = low; this.sun.castShadow = !low; if (low) this.sc.environment = null; else this.envT = null; this.lt = 0; this.size(); },

  /* ---------- город ---------- */
  build() {
    const F = this.F = { panel: Gfx.facade('panel'), glass: Gfx.facade('glass'), brick: Gfx.facade('brick'), win: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .07, metalness: .7, emissive: 0xffcf8a, emissiveIntensity: 0 }) }, B = { win: new Batch(), panel: new Batch(), glass: new Batch(), brick: new Batch(), solid: new Batch(), flat: new Batch() }, S = B.solid, G = B.flat;
    this.solidGlow = B.glow = new Batch(); F.glow = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffe2b0, emissiveIntensity: .3, roughness: .7 }); const rnd = seeded(4242), rr = (a, b) => a + rnd() * (b - a), pick = a => a[rnd() * a.length | 0], trees = [];
    const wall = (x, z, w, d, h = 9) => this.cols.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2, h]);
    const N = B.win, bld = (kind, x, z, w, d, h, col, roof) => {
      B[kind].box(x, .15, z, w, h, d, col, kind === 'glass' ? 3.4 : 3.1); wall(x, z, w, d, h); const t = h + .15, X = w / 2, Z = d / 2, cr = shade(roof || '#b9b2a6', -.06), fl = Math.max(1, Math.round(h / 3.1)), fh = h / fl;
      S.box(x, t, z, w, .1, d, '#8f8b83'); for (const e of [-1, 1]) { S.box(x, t - .25, z + e * Z, w + .5, .95, .4, cr); S.box(x + e * X, t - .25, z, .4, .95, d + .5, cr); }
      S.box(x + w * .2, t, z, 3.4, 2.4, 2.8, '#b3ada2'); S.box(x + w * .2, t + 2.4, z, 3.8, .18, 3.2, '#77736b'); S.box(x + w * .2, t, z + 1.42, 1, 2, .06, '#5a6068'); for (let i = 0; i < Math.min(5, w * d / 110); i++) { const a = x - w * .38 + i * 3.1, c = z + rr(-.25, .25) * d; S.box(a, t, c, 1.7, 1.1, 1.3, '#c9ccc9'); S.cyl(a, t + 1.1, c, .48, .14, '#5b6165', .48, 10); } if (h > 9) { const a = x - w * .3, c = z - d * .25; S.cyl(a, t, c, .05, 4.6, '#5b6165', .03, 5); for (const q of [2.6, 3.3, 4]) S.box(a, t + q, c, 1.5 - q * .2, .05, .05, '#5b6165'); }
      if (kind === 'panel') { const n = Math.round(w / 3.1), m = Math.round(d / 3.1), c2 = pick(['#c98a63', '#8fb0b8', '#d8b25c', '#a9b98f']); S.box(x, .15, z, w + .24, .9, d + .24, '#8d8678'); for (let f = 1; f < fl; f++) { for (let i = 1; i < n; i += 3) for (const e of [-1, 1]) this.balcony(S, N, x - X + (i + .5) * w / n, .15 + f * fh, z + e * (Z + .6), 2.7, 1.2, e, 0, c2, (i + f) % 4 === 0); if (d > w) for (let i = 1; i < m; i += 3) for (const e of [-1, 1]) this.balcony(S, N, x + e * (X + .6), .15 + f * fh, z - Z + (i + .5) * d / m, 1.2, 2.7, 0, e, c2, (i + f) % 4 === 0); } }
      if (kind === 'brick' && h > 4) { const n = Math.max(2, Math.round(w / 4.4)), bw = w / n, aw = pick([['#d8402b', '#f6efe0'], ['#2f6b52', '#f6efe0'], ['#3f7fb8', '#f6efe0'], ['#e0a72c', '#fff6e0']]); for (const y of [3.35, h - .7]) S.box(x, y, z, w + .36, .28, d + .36, '#efe6d6'); for (const e of [-1, 1]) for (const f of [-1, 1]) S.box(x + e * X, .15, z + f * Z, .7, h, .7, shade(col, .25)); for (const e of [-1, 1]) for (let i = 0; i < n; i++) { const a = x - X + (i + .5) * bw, c = z + e * (Z + .03); S.box(a, .2, c, bw - .55, 3, .14, '#3a3f45'); N.box(a, .75, c + e * .05, bw - .85, 2.2, .1, '#5d8596'); S.box(a, .75, c + e * .11, .08, 2.2, .04, '#3a3f45'); if (i % 2 === 0) for (let q = 0; q < 6; q++) { const k = (bw - .4) / 6, l = a - (bw - .4) / 2 + k * (q + .5), g = z + e * Z, u = z + e * (Z + 1.25), cc = new THREE.Color(aw[q % 2]); const A = [l - k / 2 * e, 2.75, u], D = [l + k / 2 * e, 2.75, u], E = [l + k / 2 * e, 3.3, g], F = [l - k / 2 * e, 3.3, g]; S.quad(A, D, E, F, [0, .92, e * .4], 1, 1, cc); S.quad(D, A, F, E, [0, -.92, -e * .4], 1, 1, cc); S.box(l, 2.55, u, k, .2, .04, aw[q % 2]); } } }
      if (kind === 'glass') { S.box(x, .15, z, w + .4, .7, d + .4, '#6d7276'); for (const y of [4.2, h * .5, h - 1.2]) S.box(x, y, z, w + .3, .32, d + .3, '#dfe5e6'); const n = Math.round(w / 6.8); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) S.box(x - X + i * w / n, .15, z + e * (Z + .1), .3, h, .34, '#e8ecec'); if (h > 20) { S.box(x, t, z, w * .7, 3, d * .7, '#b7c6cb'); S.box(x, t + 3, z, w * .74, .3, d * .74, '#e8ecec'); S.cyl(x - 1, t + 3.3, z, .09, 7, '#c9ccc9', .04, 6); } }
    };
    const pines = [], pine = (x, z, s = 1) => { pines.push([x, z, s * rr(.8, 1.3)]); this.cols.push([x - .3, x + .3, z - .3, z + .3, 1]); }, tree = (x, z, s = 1) => { trees.push([x, z, s * rr(.85, 1.25)]); this.cols.push([x - .3, x + .3, z - .3, z + .3, 1]); };
    const bushes = [], bush = (x, z) => bushes.push([x, z, rr(.8, 1.3)]), porch = (x, z) => { S.box(x, .15, z + .1, 2, 2.5, .2, '#6b4a36'); S.box(x, 2.7, z + .7, 3, .18, 1.6, '#8c8a84'); S.box(x, .15, z + .9, 3, .14, 1.8, '#a9a49a'); }, bench = (x, z) => { for (let i = 0; i < 3; i++) { S.box(x, .56, z - .16 + i * .17, 2, .05, .14, '#b0683f'); S.box(x, .7 + i * .16, z - .27 - i * .03, 2, .13, .05, '#b0683f'); } for (const e of [-.8, .8]) { S.box(x + e, .15, z - .02, .07, .42, .44, '#3c4147'); S.box(x + e, .56, z - .33, .06, .56, .06, '#3c4147'); S.box(x + e * 1.12, .78, z, .06, .05, .42, '#3c4147'); } this.benches.push([x, z + .12, 0]); };
    const lamp = (x, z) => { S.cyl(x, 0, z, .17, .8, '#3c4147', .13); S.cyl(x, .8, z, .085, 4.7, '#4c5157', .055); S.box(x, 5.42, z, .1, .09, 1.5, '#4c5157'); S.box(x, 5.38, z, .34, .13, 1.15, '#3c4147'); this.lamps.push([x, 5.33, z]); this.cols.push([x - .15, x + .15, z - .15, z + .15, .9]); }; this.lamps = [];
    const lines = (x, z, n, dir = 1) => { for (let i = 0; i <= n; i++) G.box(x + i * 3.2, .16, z, .13, .012, 5.2, '#f4f1e6'); };
    // земля, дороги, вода
    G.box(0, -.2, -8, 620, .2, 560, '#636361'); G.box(0, -.18, -330, 700, .25, 220, '#87a765'); G.box(-385, -.18, 0, 240, .25, 640, '#87a765'); G.box(385, -.18, 0, 240, .25, 640, '#87a765');
    G.box(0, 0, roadZ(6) + 20, 560, .16, 18, '#d9cbb2'); for (let x = -250; x <= 250; x += 4) S.box(x, .16, roadZ(6) + 28.6, .12, 1, .12, '#e9e4d8'); S.box(0, 1.1, roadZ(6) + 28.6, 504, .1, .16, '#e9e4d8'); this.cols.push([-300, 300, roadZ(6) + 28.3, roadZ(6) + 60, 1]);
    for (let i = 0; i < 8; i++) for (let z = roadZ(0); z < roadZ(6); z += 7) if (Math.abs((z - roadZ(0)) % PX - PX / 2) < 24) G.box(roadX(i), .005, z, .16, .02, 3.2, '#f4f1e6');
    for (let j = 0; j < 7; j++) for (let x = roadX(0); x < roadX(7); x += 7) if (Math.abs((x - roadX(0)) % PX - PX / 2) < 24) G.box(x, .005, roadZ(j), 3.2, .02, .16, '#f4f1e6');
    for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) for (let k = -3; k <= 3; k++) { G.box(roadX(i) + k * 1.9, .005, roadZ(j) + 10.5, .9, .02, 3, '#f4f1e6'); G.box(roadX(i) + 10.5, .005, roadZ(j) + k * 1.9, 3, .02, .9, '#f4f1e6'); }
    const tufts = (x, z, t, meet) => { const L = []; for (let i = 0; i < 3600; i++) { const a = rr(-25, 25), b = rr(-25, 25); if (meet && b > 4 || t === 'P' && (Math.abs(a) < 2.3 || Math.abs(b) < 2.3 || Math.abs(a) < 3.4 && Math.abs(b) < 3.4)) continue; L.push([x + a, z + b]); } this.green.push(L); };
    const poiAt = {}; POIS.forEach(p => { poiAt[p.c + ',' + p.r] = p; }); const meetAt = new Set(PLACES.map(p => p.c + ',' + p.r));
    CITY.forEach((row, r) => [...row].forEach((t, c) => {
      const x = cellX(c), z = cellZ(r), poi = poiAt[c + ',' + r], meet = meetAt.has(c + ',' + r), green = 'SHPY'.includes(t);
      G.box(x, 0, z, 58.3, .12, 58.3, '#dedad2'); G.box(x, 0, z, 57.7, .15, 57.7, '#c9c2b4'); G.box(x, .02, z, 51, .15, 51, t === 'P' ? '#7fa65a' : green ? '#8fae66' : t === 'L' ? '#ddd0b8' : t === 'G' || t === 'W' ? '#8c8a84' : '#b5b0a6');
      for (const [a, b] of [[-28.1, -28.1], [28.1, -28.1], [-28.1, 28.1], [28.1, 28.1], [0, 28.2]]) lamp(x + a, z + b);
      for (const [a, b] of [[-9, 28.2], [28.2, -6], [-28.2, 12]]) { S.cyl(x + a, .15, z + b, .24, .8, '#3f6b57', .28, 10); S.cyl(x + a, .95, z + b, .3, .08, '#2b4a3d', .26, 10); } if ((c + r) % 2) { S.cyl(x + 20, .15, z + 28.2, .13, .55, '#d8402b', .12, 8); S.cyl(x + 20, .7, z + 28.2, .15, .12, '#d8402b', .06, 8); S.box(x + 20, .42, z + 28.2, .42, .13, .13, '#e9e4d8'); }
      if ((c * 2 + r) % 5 === 1) { const X = x + 13, Z = z + 27.9; for (const e of [-1.9, 1.9]) S.cyl(X + e, .15, Z - .55, .05, 2.5, '#3c4147'); S.box(X, 2.65, Z - .1, 4.4, .12, 1.7, '#3c4147'); N.box(X, .6, Z - .6, 3.7, 1.9, .05, '#9fc2cc'); S.box(X - .3, .55, Z - .25, 2.4, .07, .42, '#b0683f'); S.box(X + 2.05, .35, Z, .12, 1.9, 1.1, '#f3f1ea'); S.box(X + 2.05, .5, Z, .14, 1.6, .9, pick(['#d8402b', '#3f7fb8', '#e0a72c'])); S.cyl(X - 2.9, .15, Z + .2, .045, 2.7, '#5b6165'); S.box(X - 2.9, 2.4, Z + .2, .5, .5, .06, '#3f7fb8'); wall(X, Z - .6, 4, .3, 2); }
      if ('CTOAL'.includes(t)) for (const a of [-20, -7, 7, 20]) { const Z = z - 27; S.box(x + a, .15, Z, 1.5, .5, 1.1, '#8c8a84'); trees.push([x + a, Z, .62]); }
      if (green) tufts(x, z, t, poi || meet);
      if (poi || meet) G.box(x, .04, z + 15, 49, .15, 21, '#777a7d');
      if (poi) return this.poiBlock(poi, x, z, t, { bld, S, G, N, wall, tree, lines, rr, pick, bushes });
      if (t === 'P') { for (let i = 0; i < 26; i++) { const a = rr(-23, 23), b = rr(-23, 23); if (Math.abs(a) > 3.5 && Math.abs(b) > 3.5) (i % 3 ? tree : pine)(x + a, z + b, 1.15); } G.box(x, .06, z, 50, .15, 4, '#d9cbb2'); G.box(x, .06, z, 4, .15, 50, '#d9cbb2'); S.cyl(x, .15, z, 3.2, .55, '#d8d1c3', 3.1, 28); N.cyl(x, .2, z, 2.8, .52, '#7cc7e0', 2.8, 28); S.cyl(x, .15, z, .35, 1.5, '#d8d1c3', .25, 14); S.cyl(x, 1.6, z, .3, .3, '#d8d1c3', 1.2, 18); N.cyl(x, 1.86, z, 1.1, .06, '#7cc7e0', 1.1, 18); wall(x, z, 6, 6, 1); for (const e of [-8, 8]) { bench(x + e, z - 2.6); bench(x + 2.8, z + e); } for (let i = 0; i < 16; i++) bush(x + (i % 2 ? 3 : -3), z - 24 + i * 3 + (Math.abs(i - 8) < 2 ? 9 : 0)); return; }
      if (t === 'S') { const spots = meet ? [[-15, -14], [13, -14]] : [[-15, -15], [13, -15], [-15, 14], [13, 14]]; for (const [a, b] of spots) this.house(x + a, z + b, B, wall, pick(['#f1e4cf', '#e3b99a', '#cfd9dc', '#ead7a4', '#d79f83']), pick(['#a8452f', '#7a4a3a', '#59666e'])); for (let i = 0; i < 7; i++) (i % 3 ? tree : pine)(x + rr(-25, 25), z + pick(meet ? [-25, -2, 1] : [-25, 0, 1, 25]), .85); if (meet) lines(x + 3, z + 17, 5); return; }
      if (t === 'H' || t === 'Y') { const col = pick(['#efe2cd', '#e4c9ae', '#d5dce0', '#f0d9a6']); for (const a of [-14, 0, 14]) porch(x + a, z - 12); for (let i = 0; i < 9; i++) bush(x - 20 + i * 5 + (i % 3 === 1 ? 1.4 : 0), z - 11); bld('panel', x, z - 18, 46, 12, pick([15.5, 18.6, 27.900]), col); if (!meet) { bld('panel', x - 17, z + 10, 12, 30, pick([15.5, 15.5, 21.7]), pick(['#efe2cd', '#d5dce0', '#e7b99b'])); for (let i = 0; i < 6; i++) tree(x + rr(-6, 24), z + rr(-6, 24)); } else { lines(x + 3, z + 17, 5); for (let i = 0; i < 6; i++) tree(x + rr(-24, 24), z + rr(-8, 1)); }
        S.box(x - 18, .15, z + (meet ? 0 : 27 - 40), 3.4, .5, .3, '#b0683f'); return; }
      if (t === 'K') { bld('brick', x, z - 20, 40, 9, 6.2, '#e9d9c1'); for (const q of [-4, 17]) lines(x - 21, z + q, 13); for (let i = 0; i < 9; i++) this.parked.push([x - 19.4 + i * 3.2, z - 4, 0]); S.cyl(x - 24.5, .15, z + 24, .08, 4, '#5b6165'); S.box(x - 24.5, 3.4, z + 24, 1.8, 1.8, .14, '#2f6fae'); S.box(x - 24.75, 3.65, z + 24.05, .22, 1.3, .14, '#fff'); S.box(x - 24.4, 4.6, z + 24.05, .6, .35, .14, '#fff'); S.box(x - 24.4, 4.2, z + 24.05, .6, .2, .14, '#fff'); S.box(x - 24.15, 4.3, z + 24.05, .2, .55, .14, '#fff'); return; }
      if (t === 'G') { for (const q of [-22, -6]) for (let i = 0; i < 9; i++) { S.box(x - 21 + i * 5.2, .15, z + q, 5, 3.1, 7, pick(['#a9a39a', '#b8b0a2', '#9aa0a3'])); { const X = x - 21 + i * 5.2, Z = z + q + 3.55, cc = pick(['#7a4a3a', '#4f6b5c', '#5b6a78', '#8b5a3a']); S.box(X, .15, Z, 3.9, 2.5, .12, cc); for (let e = 0; e < 4; e++) S.box(X, .35 + e * .58, Z + .06, 3.7, .06, .05, shade(cc, .2)); S.box(X, .95, Z + .1, .4, .07, .06, '#c9ccc9'); S.box(X, 3.2, z + q, 5.2, .16, 7.5, '#6f6a61'); } } wall(x - .2, z - 22, 47, 7, 3); wall(x - .2, z - 6, 47, 7, 3); return; }
      if (t === 'W') { for (const a of [-13, 13]) { S.box(x + a, .15, z - 10, 23, 8, 30, pick(['#c4c8ca', '#9fb4c0', '#c9b79d'])); S.roof(x + a, 8.15, z - 10, 24, 2.4, 31, '#7d868b'); wall(x + a, z - 10, 23, 30, 8); S.box(x + a, .15, z + 5.1, 8, 5, .2, '#6a7378'); for (let e = 0; e < 8; e++) S.box(x + a, .4 + e * .58, z + 5.22, 7.8, .07, .06, '#8b9499'); for (const e of [-9.5, -5.5, 5.5, 9.5]) N.box(x + a + e, 4.6, z + 5.08, 2.6, 1.6, .12, '#7fa3b1'); for (let e = 0; e < 9; e++) S.box(x + a - 11.4 + e * 2.85, .15, z + 5.06, .14, 7.8, .1, '#aab2b5'); } for (let i = 0; i < 5; i++) { S.box(x - 18 + i * 9, .15, z + 20, 7.5, 2.6, 2.6, pick(['#c0492f', '#3f7fb8', '#d9a53a', '#5c7f63'])); wall(x - 18 + i * 9, z + 20, 7.5, 2.6, 2); for (let e = 0; e < 11; e++) S.box(x - 21.4 + i * 9 + e * .68, .3, z + 21.33, .1, 2.3, .06, '#00000022'.slice(0, 7) && '#5a5f63'); } return; }
      if (t === 'L') { const h = pick([24, 31, 17]); bld('glass', x - 13, z - 12, 20, 20, h, '#dff0f3', '#e9e4d8'); if (!meet) bld('brick', x + 14, z - 14, 18, 16, 12.4, '#f3e8d6'); else lines(x + 3, z + 17, 5); for (let i = 0; i < 6; i++) tree(x - 22 + i * 9, z + 25, .9); return; }
      // центр, деловой квартал, рынок, авто
      const tall = t === 'O' ? [34, 44, 51] : t === 'C' ? [18.6, 21.7, 27.900] : [6.2, 9.3];
      bld(t === 'O' ? 'glass' : pick(['brick', 'glass', 'brick']), x - 14, z - 14, 20, 20, pick(tall), pick(['#f3e8d6', '#e7c3a3', '#d8e6ea', '#f0dcae'])); bld('brick', x + 13, z - 15, 22, 18, pick(tall) * .8, pick(['#efe0c8', '#dca98b', '#cfd9dc']));
      bld(t === 'O' ? 'glass' : 'brick', x - 12, z + 15, 24, 16, pick(tall) * .7, pick(['#f3e8d6', '#dba489', '#d9e3e6'])); S.box(x + 14, .15, z + 14, 9, .6, 9, '#b0683f'); for (let i = 0; i < 4; i++) tree(x + 9 + (i % 2) * 10, z + 9 + (i >> 1) * 10, .9);
    }));
    this.posts = []; for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = roadX(i) - dx * 9.9 - dz * 8, z = roadZ(j) - dz * 9.9 + dx * 8; S.cyl(x, 0, z, .11, 3.3, '#3c4147', .07); S.box(x, 3.1, z, .36, 1.12, .36, '#22262b'); for (let q = 0; q < 3; q++) { this.posts.push([x - dx * .2, 4.02 - q * .33, z - dz * .2, dz ? 1 : 0, q, Math.atan2(-dx, -dz)]); S.box(x - dx * .24, 4.14 - q * .33, z - dz * .24, dz ? .28 : .16, .04, dz ? .16 : .28, '#22262b'); } G.box(roadX(i) - dx * 13 - dz * 3.5, .005, roadZ(j) - dz * 13 + dx * 3.5, dx ? .45 : 6.4, .02, dx ? 6.4 : .45, '#f4f1e6'); }
    for (const [x, z, r] of [[roadX(3) + 22, roadZ(4) - 8.4, 0], [roadX(5) + 22, roadZ(4) + 8.2, 1], [roadX(2) + 24, roadZ(1) + 8.2, 2], [roadX(6) - 22, roadZ(2) + 8.2, 3]]) { for (const e of [-1.9, 1.9]) S.cyl(x + e, 0, z, .12, 4.4, '#4c5157', .1); S.box(x, 3.6, z, 6.5, 3.3, .3, '#3c4147'); this.boards.push([x, 5.25, z, r]); this.cols.push([x - 2.1, x + 2.1, z - .15, z + .15, 2]); }
    for (const k in B) { const m = B[k].mesh(F[k] || (k === 'flat' ? this.gm = Gfx.ground() : Gfx.ao(new THREE.MeshLambertMaterial({ vertexColors: true })))); if (k === 'flat') m.castShadow = false; this.sc.add(m); }
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(900, 260), Gfx.water()); this.water.rotation.x = -Math.PI / 2; this.water.position.set(0, -.12, roadZ(6) + 159); this.sc.add(this.water); // море начинается за набережной
    // деревья и фонари
    const n = trees.length, tk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .22, 2, 5), new THREE.MeshLambertMaterial({ color: 0x7a5a3e }), n); this.leaf = Gfx.leaf();
    const cr = new THREE.InstancedMesh(Gfx.crown(), this.leaf, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
    trees.forEach(([x, z, s], i) => { tk.setMatrixAt(i, M.compose(new THREE.Vector3(x, 1.1, z), Q, new THREE.Vector3(s, 1.1, s))); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 2.4); cr.setMatrixAt(i, M.compose(new THREE.Vector3(x, 2.9 * s, z), Q, new THREE.Vector3(s, s, s))); Q.identity(); }); tk.castShadow = cr.castShadow = cr.receiveShadow = true; this.sc.add(tk, cr);
    const bm = new THREE.InstancedMesh(Gfx.crown().scale(.42, .42, .42), this.leaf, bushes.length); bushes.forEach(([x, z, k], i) => bm.setMatrixAt(i, M.compose(new THREE.Vector3(x, .5, z), Q, new THREE.Vector3(k * 1.3, k * .8, k)))); bm.castShadow = bm.receiveShadow = true; this.sc.add(bm);
    const pn = new THREE.InstancedMesh(Gfx.pine(), this.pineM = Gfx.leaf(), pines.length); this.pineM.color.set('#ffffff'); pines.forEach(([x, z, k], i) => pn.setMatrixAt(i, M.compose(new THREE.Vector3(x, .15, z), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i), new THREE.Vector3(k, k * 1.1, k)))); Q.identity(); pn.castShadow = pn.receiveShadow = true; this.sc.add(pn); this.street();
    this.bulb = new THREE.MeshBasicMaterial({ color: 0xfff1cc }); const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(.24, .08, 1), this.bulb, this.lamps.length); this.lamps.forEach(([x, y, z], i) => lm.setMatrixAt(i, M.makeTranslation(x, y, z))); this.sc.add(lm);
    const glow = document.createElement('canvas'); glow.width = glow.height = 64; const gg = glow.getContext('2d'), gr = gg.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, '#ffd99088'); gr.addColorStop(1, '#ffd99000'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64);
    this.pool = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glow), transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }); const pg = new THREE.PlaneGeometry(13, 13); pg.rotateX(-Math.PI / 2); const pools = this.lamps.concat(POIS.flatMap(p => [[p.x - 5, 0, p.z], [p.x + 5, 0, p.z]]), this.stalls.map(q => [q.x, 0, q.z + 2])), pm = new THREE.InstancedMesh(pg, this.pool, pools.length); pools.forEach(([x, , z], i) => pm.setMatrixAt(i, M.makeTranslation(x, .24, z))); this.sc.add(pm);
    this.grassy = Gfx.grass(this.green); this.grassy.forEach(o => this.sc.add(o)); this.green = null;
    // припаркованные машины
    this.parked.forEach(([x, z, r], i) => { if (i % 4 === 3) return; const o = this.makeCar(['hatch', 'sedan', 'suv', 'wagon'][i % 4], PAINT[(i * 5) % 8], 0, null, 1); this.lot.push(o); o.position.set(x + 1.6, .2, z); o.rotation.y = r + (i % 2 ? Math.PI : 0); this.sc.add(o); this.cols.push([x + .6, x + 2.6, z - 2.2, z + 2.2, 1.4]); });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xff5a36, transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false })); this.beam.visible = false; this.sc.add(this.beam);
  },
  parked: [], lot: [], grassy: [], green: [], benches: [], boards: [], doors: [],
  balcony(S, N, x, y, z, w, d, ez, ex, col, glazed) { S.box(x, y - .08, z, w, .16, d, '#d9d3c6'); S.box(x + ex * (d ? w / 2 - .05 : 0), y + .08, z + ez * (d / 2 - .05), ez ? w : .1, .95, ez ? .1 : d, col); for (const e of [-1, 1]) S.box(x + (ez ? e * (w / 2 - .05) : 0), y + .08, z + (ex ? e * (d / 2 - .05) : 0), ez ? .1 : w, .95, ex ? .1 : d, shade(col, -.1)); if (glazed) { N.box(x + ex * (w / 2 - .07), y + 1.03, z + ez * (d / 2 - .07), ez ? w : .06, 1.45, ez ? .06 : d, '#86aab6'); S.box(x, y + 2.48, z, w, .1, d, '#f3f1ea'); for (const e of [-1, 0, 1]) S.box(x + (ez ? e * w / 2.05 : ex * w / 2), y + 1.03, z + (ex ? e * d / 2.05 : ez * d / 2), .07, 1.45, .07, '#f3f1ea'); } },
  /* светофоры, двери зданий и рекламные щиты */
  street() {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1); this.sig = []; for (const ax of [0, 1]) for (let q = 0; q < 3; q++) { const L = this.posts.filter(p => p[3] === ax && p[4] === q), m = new THREE.InstancedMesh(new THREE.CylinderGeometry(.115, .115, .06, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ toneMapped: false }), L.length); L.forEach((p, i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(p[0], p[1], p[2]), Q.setFromAxisAngle(Y, p[5]), one))); this.sc.add(m); this.sig.push([ax, 'ryg'[q], m.material, ['#ff3b22', '#ffc021', '#3dff7a'][q], ['#4a1510', '#4a3a10', '#123f22'][q]]); }
    const parts = [], add = (w, h, d, x, y, z, c, o) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat(c, o)); m.position.set(x, y, z); m.updateMatrixWorld(); parts.push(m); }; add(1.05, 2.5, .05, .55, 1.27, 0, '#7fb0c0', { roughness: .08, metalness: .7 }); for (const x of [.04, 1.06]) add(.09, 2.6, .09, x, 1.3, 0, '#e9e4d8'); for (const y of [.08, 1.1, 2.55]) add(1.1, y > 1 && y < 2 ? .06 : .13, .08, .55, y, 0, '#e9e4d8'); add(.04, .5, .1, .94, 1.15, .06, '#c9ccc9', { metalness: .9, roughness: .2 });
    this.leaf2 = new THREE.InstancedMesh(Gfx.fuse(parts), Gfx.one, this.doors.length * 2); this.leaf2.castShadow = true; this.leaf2.frustumCulled = false; this.sc.add(this.leaf2); this.doors.forEach((d, i) => { d.i = i; d.k = 0; d.to = 0; this.setDoor(d); });
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); [['#d8402b', '#fff6e0', 'АВТОЦЕНТР «МОТОР»', 'Честный пробег. Почти всегда'], ['#17516b', '#ffd23f', 'БАНК «КАПИТАЛ»', 'Кредит за пять минут'], ['#ffd23f', '#1c1f24', 'MARKET', 'Продай ненужное до ужина'], ['#2f6b52', '#fff6e0', 'АЗС «ИСКРА»', 'Кофе и полный бак']].forEach(([a, b, t, u], i) => { const y = i * 256; g.fillStyle = a; g.fillRect(0, y, 1024, 256); g.fillStyle = '#ffffff1c'; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(560 + k * 90, y); g.lineTo(600 + k * 90, y); g.lineTo(480 + k * 90, y + 256); g.lineTo(440 + k * 90, y + 256); g.fill(); } g.fillStyle = b; g.font = '700 92px "Dela Gothic One", "Arial Black", sans-serif'; g.fillText(t, 44, y + 128, 936); g.font = '700 46px Onest, Arial, sans-serif'; g.fillText(u, 48, y + 200, 920); }); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; this.adM = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: .1, roughness: .6 });
    for (const [x, y, z, r] of this.boards) for (const e of [1, -1]) { const p = new THREE.PlaneGeometry(6.2, 3), u = p.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, 1 - (r + 1 - u.getY(i)) / 4); const m = new THREE.Mesh(p, this.adM); m.position.set(x, y, z + e * .17); m.rotation.y = e > 0 ? 0 : Math.PI; this.sc.add(m); }
  },
  setDoor(d) { const M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0); for (const s of [0, 1]) { const Q = new THREE.Quaternion().setFromAxisAngle(Y, s ? Math.PI + d.k * 1.35 : -d.k * 1.35); this.leaf2.setMatrixAt(d.i * 2 + s, M.compose(new THREE.Vector3(d.x + (s ? 1.12 : -1.12), .17, d.z), Q, new THREE.Vector3(1, 1, 1))); } this.leaf2.instanceMatrix.needsUpdate = true; },
  /* войти в здание: подойти, взяться за ручку, распахнуть двери */
  enterPoi(p, f) { const d = p.door; if (!d || this.car || this.busy()) return f(); this.walkTo([[p.x, d.z + 1.55]], Math.PI, () => { Man.gesture(this.man, 'reach', .7); let on = 0; this.play(.62, k => { if (k > .3 && !on) { on = 1; d.to = 1; Snd.door(1); } }, () => { f(); setTimeout(() => { d.to = 0; }, 900); }); }, 3); },
  house(x, z, B, wall, col, roof) {
    const S = B.solid, N = B.win, tr = '#f3eee2'; B.brick.box(x, .15, z, 11, 5.2, 9, col, 3); S.box(x, .15, z, 11.2, .6, 9.2, '#8d8678'); S.roof(x, 5.3, z, 12.6, 3.1, 10.8, roof); S.box(x, 5.2, z, 12.4, .14, 10.6, tr); for (const e of [-1, 1]) { S.box(x, 5.18, z + e * 5.36, 12.6, .16, .16, '#8b9296'); S.cyl(x + 5.6, .15, z + e * 4.6, .06, 5.1, '#8b9296'); S.box(x + e * 5.5, .15, z + 4.5, .3, 5.1, .3, tr); S.box(x + e * 5.5, .15, z - 4.5, .3, 5.1, .3, tr); } wall(x, z, 11, 9, 6);
    S.box(x + 2.6, .15, z + 4.6, 1.9, 2.75, .12, tr); S.box(x + 2.6, .3, z + 4.68, 1.3, 2.3, .1, '#6b4330'); N.box(x + 2.6, 1.75, z + 4.74, .7, .6, .04, '#9fc2cc'); S.box(x + 2.6, .15, z + 5.5, 3, .28, 1.9, '#b9b2a6'); S.box(x + 2.6, .15, z + 6.7, 2.2, .14, .6, '#b9b2a6'); for (const e of [-1.35, 1.35]) S.cyl(x + 2.6 + e, .4, z + 6.25, .08, 2.6, tr); S.roof(x + 2.6, 3, z + 5.5, 3.6, .8, 2.4, roof);
    S.box(x - 3.4, 6.2, z - 1.5, .95, 2.9, .95, '#a65f45'); S.box(x - 3.4, 9, z - 1.5, 1.2, .18, 1.2, '#7d6a5e'); for (const e of [-3.2, 0]) { S.box(x + e - .2, 1.1, z + 4.75, 1.7, .32, .4, '#8b5a3a'); for (let i = 0; i < 4; i++) S.cyl(x + e - .8 + i * .4, 1.4, z + 4.76, .13, .22, ['#d8402b', '#f0c13c', '#e97fa3', '#f3eee2'][i], .17, 6); }
    for (const e of [-1, 1]) { for (let i = 0; i < 9; i++) S.box(x + e * 6.4, .15, z - 4 + i * 1.05, .06, .95, .34, tr); S.box(x + e * 6.4, .75, z + .2, .05, .08, 8.8, tr); }
  },
  poiBlock(p, x, z, t, { bld, S, G, N, wall, tree, lines, rr, pick, bushes }) {
    const big = { mall: ['glass', 46, 24, 14, '#f7ead2'], bank: ['brick', 36, 22, 18.6, '#efe3cc'], office: ['glass', 34, 22, 48, '#d5ebf0'], auction: ['brick', 34, 22, 12.4, '#d99b7c'], home: ['panel', 46, 14, 27.900, '#f0dcae'], market: ['brick', 44, 14, 6.2, '#f0cf8a'], pawn: ['brick', 24, 16, 6.2, '#f0b95a'], fix: ['brick', 24, 16, 6.2, '#a9cbd6'], sto: ['brick', 38, 18, 6.2, '#cfd6d8'], dealer: ['glass', 44, 20, 8, '#e6f2f4'], salon: ['glass', 44, 20, 8, '#f4ead8'], garage: ['brick', 44, 12, 3.4, '#b8b0a2'], ware: ['brick', 44, 22, 9.3, '#c4c8ca'], shop1: ['brick', 30, 18, 12.4, '#ecc3a0'], shop2: ['brick', 30, 18, 9.3, '#dfe6c9'], shop3: ['glass', 32, 18, 12.400, '#f3e8d6'], gas1: ['glass', 20, 9, 4.6, '#f3efe6'], gas2: ['glass', 20, 9, 4.6, '#f3efe6'] }[p.id], gas = p.id.startsWith('gas');
    const [k, w, d, h, col] = big, zc = z - 25 + d / 2, zf = zc + d / 2; bld(k, x, zc, w, d, h, col);
    // вход, козырёк, вывеска
    S.box(x, .15, zf + .1, 3.2, 3.1, .3, '#e9e4d8'); this.solidGlow.box(x, .2, zf + .24, 2.3, 2.65, .04, '#ffdf9e'); S.box(x, .15, zf + .9, 4.6, .06, 1.6, '#5b5f63'); S.box(x, 3.3, zf + 1.2, 8, .26, 2.6, '#d8402b'); S.box(x, 3.22, zf + 2.5, 8.1, .42, .1, '#f6efe0'); for (const e of [-3.7, 3.7]) { S.cyl(x + e, .15, zf + 2.2, .1, 3.15, '#e9e4d8', .1, 10); S.cyl(x + e * .8, .15, zf + 2.9, .42, .55, '#8c5a3c', .5, 10); bushes.push([x + e * .8, zf + 2.9, .5]); } p.door = { x, z: zf + .36 }; this.doors.push(p.door); p.z = zf + 3.2; p.x = x;
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#d8402b'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#fff8e8'; g.font = '700 62px "Dela Gothic One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.sign, 256, 52, 480);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); m.position.set(x, Math.min(h - 1.2, 5.2), zf + .35); if (h < 4) m.position.y = 4.8; this.sc.add(m);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.5, 32), this.ringMat = this.ringMat || new THREE.MeshBasicMaterial({ color: 0xff5a36, transparent: true, opacity: .85, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, .26, p.z); this.sc.add(ring);
    if (gas) { // навес, колонки, стела с ценами
      const Z = z + 7; p.pz = Z; S.box(x, 5.1, Z, 26, .9, 11.5, '#f6f3ea'); S.box(x, 5.35, Z, 26.2, .34, 11.7, '#d8402b'); this.solidGlow.box(x, 5.06, Z, 20, .05, 6, '#fff6dc'); for (const a of [-8, 8]) for (const b of [-3.6, 3.6]) { S.cyl(x + a, .15, Z + b, .26, 5, '#e9e4d8', .26, 12); wall(x + a, Z + b, .5, .5, 5); }
      for (const a of [-5, 5]) { S.box(x + a, .15, Z, 1.5, .2, 6.4, '#d9d3c6'); for (const b of [-1.7, 1.7]) { S.box(x + a, .35, Z + b, .75, 1.75, .95, '#f6f3ea'); S.box(x + a, 1.95, Z + b, .8, .35, 1, '#d8402b'); for (const e of [-1, 1]) { N.box(x + a + e * .38, 1.3, Z + b, .04, .42, .6, '#4a7484'); S.box(x + a + e * .4, .8, Z + b + .28, .08, .3, .1, '#1d1f23'); S.box(x + a + e * .4, .8, Z + b - .28, .08, .3, .1, '#2f6b52'); S.cyl(x + a + e * .46, .45, Z + b + .28, .025, .75, '#1d1f23', .025, 5); } wall(x + a, Z + b, .9, 1.1, 2); } }
      S.box(x + 21, .15, z + 22, 2.4, 5.2, .4, '#d8402b'); ['A-95', 'A-92', 'ДТ', 'EV'].forEach((q, i) => S.box(x + 21, 1 + i * .95, z + 22.05, 2, .7, .4, '#1d2126')); wall(x + 21, z + 22, 2.4, .5, 5); const m2 = m.clone(); m2.position.set(x, 5.55, Z + 5.9); m2.scale.set(.62, .5, 1); this.sc.add(m2); for (const s of [-1, 1]) tree(x + s * 23, zf + 3, .9); return;
    }
    for (const s of [-1, 1]) tree(x + s * 23, zf + 5, .9); lines(x - 21, z + 18, 4); lines(x + (p.id === 'market' ? 14 : 5), z + 18, 4);
    if (['sto', 'dealer', 'salon'].includes(p.id)) for (let i = 0; i < 4; i++) this.parked.push([x - 21 + i * 3.2, z + 18, 0], [x + 5 + i * 3.2, z + 18, 0]);
    if (p.id === 'dealer') { p.x += 0; } if (p.id === 'sto') for (const a of [-12, 12]) S.box(x + a, .15, zf + .1, 7, 4.4, .2, '#5b6a78');
    if (p.id === 'market') for (let i = 0; i < 7; i++) { const a = x - 21 + i * 6 + (i > 3 ? 0 : 0), b = z - 1 + (i % 2) * 4.5; if (Math.abs(a - x) < 4) continue; S.box(a, .15, b, 3.2, .95, 1.3, '#b0683f'); for (const e of [-1.5, 1.5]) S.box(a + e, .15, b - .6, .1, 2.6, .1, '#5a5d63'); S.roof(a, 2.7, b - .1, 3.7, .7, 2.8, ['#d8402b', '#3f7fb8', '#e0a72c', '#2f6b52'][i % 4]); wall(a, b, 3.2, 1.3, 1); for (let q = 0; q < 9; q++) { const X = a - 1.3 + (q % 5) * .65 + (q > 4 ? .3 : 0), Z = b + (q > 4 ? .28 : -.18), k = (q + i) % 4; k === 0 ? (S.box(X, 1.1, Z, .42, .03, .3, '#30343a'), S.box(X, 1.12, Z - .16, .42, .28, .03, '#2f8aa3')) : k === 1 ? S.box(X, 1.1, Z, .3, .22, .24, ['#f3f1ea', '#e0a72c', '#d8402b'][q % 3]) : (S.box(X - .1, 1.1, Z, .13, .03, .26, '#1c1f24'), S.box(X + .1, 1.1, Z, .13, .03, .26, ['#3f7fb8', '#f3f1ea', '#2f6b52'][q % 3])); } this.stalls.push({ x: a, z: b - 1.3 }); }
  },

  /* ---------- машины, мотоциклы, люди ---------- */
  mats: {}, mat(c, o = {}) { const k = c + JSON.stringify(o); return this.mats[k] = this.mats[k] || new THREE.MeshStandardMaterial({ color: c, roughness: .42, metalness: .15, ...o }); },
  geo: {}, bx(w, h, d) { const k = [w, h, d].join(); return this.geo[k] = this.geo[k] || new THREE.BoxGeometry(w, h, d); },
  add(g, geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; },
  makeCar: (type, color, full, item, solid) => Cars.make(type, color, full, item, solid),
  makeMoto(type, color, item) {
    const g = new THREE.Group(), dark = this.mat('#1b1d20', { roughness: .8 }), paint = this.mat(color), steel = this.mat('#9ca1a8', { metalness: .6 }), kick = type === 'kick', R0 = kick ? .13 : type === 'scooter' ? .25 : .32, wb = kick ? .5 : .68;
    g.wheels = []; for (const s of [1, -1]) { const p = new THREE.Group(), k = new THREE.Group(); p.position.set(0, R0, s * wb); p.add(k); this.add(k, new THREE.TorusGeometry(R0 - .06, .065, 8, 20).rotateY(Math.PI / 2), dark, 0, 0, 0); this.add(k, new THREE.CylinderGeometry(R0 * .5, R0 * .5, .06, 8).rotateZ(Math.PI / 2), steel, 0, 0, 0); g.add(p); g.wheels.push([p, k, s > 0]); }
    const bar = (a, b, r, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = this.add(g, new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), m, ...A.clone().add(B).multiplyScalar(.5).toArray()); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return o; };
    if (kick) { this.add(g, this.bx(.17, .06, .95), paint, 0, .16, 0); bar([0, .16, .48], [0, 1.1, .36], .025, dark); bar([-.24, 1.1, .36], [.24, 1.1, .36], .022, dark); }
    else { bar([0, R0, wb], [0, .98, .36], .04, steel); bar([-.34, 1.02, .32], [.34, 1.02, .32], .022, dark); this.add(g, this.bx(.14, .14, .1), this.mat('#fff6d8', { emissive: '#fff0c0', emissiveIntensity: .6 }), 0, .88, .5); this.add(g, this.bx(.13, .07, .06), this.mat('#c62a1c'), 0, .72, -.82);
      if (type === 'scooter') { this.add(g, this.bx(.36, .55, .1), paint, 0, .6, .4).rotation.x = -.2; this.add(g, this.bx(.3, .08, .5), paint, 0, .3, .1); this.add(g, this.bx(.34, .4, .72), paint, 0, .52, -.42); this.add(g, this.bx(.28, .1, .66), dark, 0, .77, -.4); }
      else { this.add(g, this.bx(.3, .26, .5), paint, 0, .86, .1); this.add(g, this.bx(.26, .1, .7), dark, 0, .82, -.42); this.add(g, this.bx(.3, .34, .42), steel, 0, .46, .02); this.add(g, this.bx(.2, .16, .3), paint, 0, .86, -.76); bar([.17, .34, .1], [.17, .42, -.8], .05, steel); } }
    g.moto = kick ? 2 : type === 'scooter' ? 3 : 1; g.len = kick ? 1.2 : 1.9; g.own = 1; g.open = {}; g.at = {}; return g;
  },
  makeVeh(it) { const m = MODEL[it.m], c = PAINT[it.color]; return isCar(m) ? this.makeCar(m.type, c, 1, it) : this.makeMoto(m.type, c, it); },
  makeMan: n => Man.make(Man.look(n)),
  drop(o) { if (!o) return; this.sc.remove(o); Cars.drop(o); }, // убрать из мира вместе с памятью видеокарты

  life() {
    for (let i = 0; i < 16; i++) { const o = this.makeCar(['sedan', 'hatch', 'suv', 'wagon', 'coupe'][i % 5], PAINT[(i * 3 + 1) % 8], 0); const a = R.i(0, 6), b = R.i(0, 5), d = R.p([[1, 0], [-1, 0]]); this.sc.add(o); const T = { o, i: a, j: b, d, x: 0, z: 0, r: 0, v: 0, max: R.f(8, 12), stuck: 0 }; T.x = roadX(a) + d[0] * R.f(6, 40); T.z = roadZ(b) + d[0] * 3.4; T.r = Math.atan2(d[0], d[1]); this.nextNode(T); this.traffic.push(T); }
    for (let i = 0; i < 30; i++) { const o = this.makeMan({ look: R.i(0, 9999), g: R.c(.5) ? 'm' : 'f' }); this.sc.add(o); this.peds.push({ o, c: R.i(0, 6), r: R.i(0, 5), s: Math.random() * 4, d: R.c(.5) ? 1 : -1, v: R.f(1.1, 1.8), wait: 0 }); }
    this.man = Man.make(Man.HERO); this.sc.add(this.man);
    this.stallMen = this.stalls.map((s, i) => { const o = this.makeMan({ look: 731 * (i + 3), g: i % 3 ? 'm' : 'f' }); o.position.set(s.x, .2, s.z); this.sc.add(o); return o; });
  },
  outfit() { Man.dress(this.man, Core.look()); },
  nextNode(T) { // правостороннее движение: полоса справа по ходу
    const ni = T.i + T.d[0], nj = T.j + T.d[1], opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(q => !(q[0] === -T.d[0] && q[1] === -T.d[1]) && ni + q[0] >= 0 && ni + q[0] <= 7 && nj + q[1] >= 0 && nj + q[1] <= 6);
    T.i = clamp(ni, 0, 7); T.j = clamp(nj, 0, 6); T.nd = R.p(opts.length ? opts : [[-T.d[0], -T.d[1]]]);
    T.tx = roadX(T.i) - T.d[1] * 3.4 - T.nd[1] * 0 - T.d[0] * 5; T.tz = roadZ(T.j) + T.d[0] * 3.4 - T.d[1] * 5; T.leg = 0;
  },
  /* светофоры: общий цикл, ось 0 — вдоль x, ось 1 — вдоль z */
  signal(ax) { const t = this.t % 24, a = ax ? (t + 12) % 24 : t; return a < 9 ? 'g' : a < 11 ? 'y' : 'r'; },
  drive(T, dt) {
    const ang = Math.atan2(T.tx - T.x, T.tz - T.z); let da = ang - T.r; da = Math.atan2(Math.sin(da), Math.cos(da)); T.r += clamp(da, -2.4 * dt, 2.4 * dt) * (T.v > .3 ? 1 : 0);
    const fx = Math.sin(T.r), fz = Math.cos(T.r), to = Math.hypot(T.tx - T.x, T.tz - T.z); let lim = T.max * (Math.abs(da) > .4 ? .55 : 1) * (T.leg ? .75 : 1) * (1 - .25 * this.wx.wet);
    const see = (x, z, r) => { const dx = x - T.x, dz = z - T.z, a = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); if (a > 0 && a < 11 && s < r) lim = Math.min(lim, Math.max(0, (a - 5.6) * 2)); };
    if (T.leg === 0 && to > 9.8 && to < 28) { const q = this.signal(T.d[1] ? 1 : 0); if (q === 'r' || q === 'y' && to > 13) lim = Math.min(lim, Math.max(0, (to - 10.3) * 1.1)); }
    const red = lim < .5; if (T.stuck < 5) { see(this.P.x, this.P.z, this.car ? 1.9 : 1.6); for (const o of this.traffic) if (o !== T) see(o.x, o.z, 1.8); for (const k in this.actors) { const v = this.actors[k].V; if (v?.path?.length) see(v.x, v.z, 1.8); } }
    T.stuck = lim < .5 && !red ? T.stuck + dt : T.stuck > 5 && T.stuck < 7 ? T.stuck + dt : 0; T.v += clamp(lim - T.v, -14 * dt, 5 * dt); T.x += fx * T.v * dt; T.z += fz * T.v * dt;
    if (to < 2.6) { if (T.leg === 0) { T.leg = 1; T.d = T.nd; T.tx = roadX(T.i) - T.d[1] * 3.4 + T.d[0] * 6; T.tz = roadZ(T.j) + T.d[0] * 3.4 + T.d[1] * 6; } else this.nextNode(T); }
    if (to > 130) { T.x = T.tx; T.z = T.tz; } if (Math.hypot(T.x - this.P.x, T.z - this.P.z) > 190) this.respawn(T);
    T.o.position.set(T.x, .01, T.z); T.o.rotation.y = T.r; if (T.o.visible && !T.o.isFar) this.roll(T.o, T.v, dt, clamp(da * .9, -.5, .5));
  },
  respawn(T) { // дальняя машина возвращается на улицу рядом с игроком, но не на глазах
    for (let n = 0; n < 8; n++) { const i = R.i(0, 7), j = R.i(0, 6), d = R.p([[1, 0], [-1, 0], [0, 1], [0, -1]]), x = roadX(i) - d[1] * 3.4 - d[0] * 30, z = roadZ(j) + d[0] * 3.4 - d[1] * 30, a = x - this.P.x, b = z - this.P.z, q = Math.hypot(a, b), f = (a * Math.sin(this.cam.yaw) + b * Math.cos(this.cam.yaw)) / q; if (q > 150 || q < (f > .2 ? 120 : 55) || i - d[0] < 0 || i - d[0] > 7 || j - d[1] < 0 || j - d[1] > 6 || this.traffic.some(o => o !== T && Math.hypot(o.x - x, o.z - z) < 12)) continue; T.i = i - d[0]; T.j = j - d[1]; T.d = d; this.nextNode(T); T.x = x; T.z = z; T.r = Math.atan2(d[0], d[1]); T.v = 6; T.stuck = 0; return; }
  },
  roll(o, v, dt, st) { for (const [p, k, f] of o.wheels) { k.rotation.x += v * dt / (o.d?.R || .32); if (st !== undefined && f) p.rotation.y = st; } },
  walkPed(p, dt) {
    const o = p.o; if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) { Man.rest(o); Man.prop(o); } return Man.step(o, dt, 0, 0); } if (R.c(dt * .02)) { p.wait = R.f(3, 9); if (R.c(.55)) { Man.gesture(o, 'phone'); Man.prop(o, 'phone'); } return; }
    p.s = (p.s + p.d * p.v * dt / 53 + 4) % 4; const e = Math.floor(p.s), f = (p.s - e) * 53 - 26.5, X = cellX(p.c), Z = cellZ(p.r), k = 27.3 - .8; const [x, z, r] = [[f, -k, Math.PI / 2], [k, f, 0], [-f, k, -Math.PI / 2], [-k, -f, Math.PI]][e];
    const d = Math.hypot(X + x - this.P.x, Z + z - this.P.z); if (d > 105) { const c = clamp(Math.round(this.P.x / PX + 3) + R.i(-1, 1), 0, 6), r2 = clamp(Math.round(this.P.z / PX + 2.5) + R.i(-1, 1), 0, 5); if (c !== p.c || r2 !== p.r) { const q = Math.random() * 4, A = cellX(c) - this.P.x, B = cellZ(r2) - this.P.z; if (Math.hypot(A, B) > 45 || (A * Math.sin(this.cam.yaw) + B * Math.cos(this.cam.yaw)) < 0) { p.c = c; p.r = r2; p.s = q; } } } if (d < (this.car ? 3.2 : 1.2)) { p.s = (p.s - p.d * p.v * dt / 53 + 4) % 4; return Man.step(o, dt, 0, 0); }
    let q = r + (p.d < 0 ? Math.PI : 0) - o.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); o.rotation.y += q * Math.min(1, dt * 6); o.position.set(X + x, .18, Z + z); if (o.visible) Man.step(o, dt, p.v, q * 3);
  },

  /* ---------- встречи ---------- */
  sync() {
    const S = Core.S, live = new Set();
    for (const m of S.meets) if (m.status === 'here') { live.add(m.id); if (!this.actors[m.id]) this.arrive(m); }
    for (const k in this.actors) if (!live.has(k) && !this.actors[k].bye && !(this.actors[k].hold > this.t)) this.goAway(this.actors[k]);
    const st = S.listings.filter(l => l.stall); this.stallMen.forEach((o, i) => { o.visible = !!st[i]; });
  },
  arrive(m) {
    const c = Core.chat(m.chat), n = Core.npc(c), it = Core.chatItem(c), pl = PLACES.find(p => p.id === m.place), zr = roadZ(pl.r + 1), A = this.actors[m.id] = { m, c, n, pl, man: this.makeMan(n), bye: 0 }, veh = isVeh(MODEL[it.m]);
    this.sc.add(A.man);
    const drives = veh && c.side === 'seller' || n.look % 3 > 0, o = c.side === 'seller' && veh ? this.makeVeh(it) : drives ? this.makeCar(['sedan', 'hatch', 'suv'][n.look % 3], PAINT[n.look % 8], 1) : null;
    if (o) { this.sc.add(o); A.V = { o, x: pl.x - 78, z: zr + 3.4, r: Math.PI / 2, v: 9, path: [[pl.x - 7, zr + 3.4], [pl.x - .5, zr - 3], [pl.x, pl.z + 5], [pl.x, pl.z]] }; A.V.item = c.side === 'seller' && veh; A.in = 1; this.place(A.V); } else { A.man.position.set(pl.x - 34, .2, pl.z + 9.5); A.go = [[pl.x - 2.6, pl.z]]; }
    if (Core.S.t > m.t + 2) { A.go = null; A.in = 0; A.man.position.set(pl.x - 2.6, .22, pl.z + .5); if (A.V) { A.V.path = []; A.V.x = pl.x; A.V.z = pl.z; A.V.r = Math.PI; A.V.v = 0; this.place(A.V); } }
    if (c.side === 'buyer' && veh && S_ride() !== c.item) { A.mine = this.makeVeh(it); A.mine.position.set(pl.x + 3.2, .22, pl.z); A.mine.rotation.y = Math.PI; this.sc.add(A.mine); }
  },
  gy: (x, z) => { const a = Math.abs(((x + PX * 3.5) % PX + PX) % PX - PX / 2), b = Math.abs(((z + PX * 3) % PX + PX) % PX - PX / 2); return Math.abs(x) < 252 && z > -216 && z < 216 && a < 29 && b < 29 ? .19 : z > 223 && Math.abs(x) < 280 ? .16 : .01; }, // высота покрытия: дорога или тротуар
  place(V) { V.y = V.y === undefined ? this.gy(V.x, V.z) : V.y + (this.gy(V.x, V.z) - V.y) * .15; V.o.position.set(V.x, V.y, V.z); V.o.rotation.y = V.r; },
  goAway(A) {
    A.bye = 1; A.go = null; Man.rest(A.man); Man.prop(A.man); this.drop(A.mine); A.mine = null;
    const sold = A.V?.item && A.c.done; if (sold) { this.drop(A.V.o); const id = A.c.item; if (Core.S.ride === id) this.setRide(A.V.x, A.V.z, A.V.r); A.V = null; }
    if (A.V) { A.V.back = 1; for (const k in A.V.o.open) A.V.o.open[k] = 0; A.go = this.around(A.V.o, A.man.position, ...this.spot(A.V.o)); A.next = () => this.hop(A, 1); } else A.go = [[A.pl.x + 34, A.pl.z + 10]];
  },
  /* посадка и высадка NPC: k — доля пути от двери к креслу */
  hop(A, inn) { A.hopT = 0; A.hop = inn ? 1 : -1; const o = A.V.o; if (o.open && !o.moto) o.open.L = 1; Snd.near(A.man.position, 'door'); },
  actor(A, dt) {
    const V = A.V, man = A.man; let v = 0, turn = 0;
    if (V) Cars.swing(V.o, dt);
    if (V?.path.length) {
      const [tx, tz] = V.path[0], d = Math.hypot(tx - V.x, tz - V.z), last = V.path.length === 1; let da = Math.atan2(tx - V.x, tz - V.z) - V.r; da = Math.atan2(Math.sin(da), Math.cos(da));
      V.r += clamp(da, -3 * dt, 3 * dt); const lim = last && !A.bye ? Math.min(4, d * 1.6 + .4) : V.path.length > 3 || A.bye && last ? 10 : 4.5; V.v += clamp(lim - V.v, -12 * dt, 6 * dt); V.x += Math.sin(V.r) * V.v * dt; V.z += Math.cos(V.r) * V.v * dt; this.roll(V.o, V.v, dt, clamp(da, -.5, .5)); this.place(V);
      if (d < (last && !A.bye ? .5 : 2.4)) { V.path.shift(); if (!V.path.length && !A.bye) { V.x = tx; V.z = tz; V.r = Math.PI; V.v = 0; this.place(V); this.hop(A, 0); } }
    }
    if (A.ride && V && !V.o.moto) { this.seat(man, V.o, 1, 0, -1); man.state = 'sit'; return Man.step(man, dt); }
    if (A.hop) { A.hopT += dt; const k = clamp((A.hopT - .35) / .6, 0, 1), e = k * k * (3 - 2 * k); A.in = A.hop > 0 ? e : 1 - e; this.seat(man, V.o, A.in, V.o.moto); man.state = A.in > .5 ? this.seatPose(V.o) : 'idle'; if (A.hopT > .8 && V.o.open) V.o.open.L = 0; if (A.hopT > 1.1) { const inn = A.hop > 0; A.hop = 0; if (inn) { const zr = roadZ(A.pl.r + 1); V.path = [[A.pl.x, A.pl.z + 7], [A.pl.x + 3, zr - 1], [A.pl.x + 90, zr + 3.4]]; V.r = 0; } else { man.state = 'idle'; man.scale.setScalar(1); A.go = this.around(V.o, man.position, A.pl.x - 2.8, A.pl.z + .8); } } }
    else if (A.in) { this.seat(man, V.o, 1, V.o.moto); man.state = this.seatPose(V.o); }
    else if (A.go) { const p = man.position, [gx, gz] = A.go[0], dx = gx - p.x, dz = gz - p.z, d = Math.hypot(dx, dz); if (d < .15) { A.go.shift(); if (!A.go.length) { A.go = null; A.next?.(); A.next = null; } } else { v = Math.min(1.9, d * 4 + .5); p.x += dx / d * Math.min(d, v * dt); p.z += dz / d * Math.min(d, v * dt); let q = Math.atan2(dx, dz) - man.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); man.rotation.set(0, man.rotation.y + q * Math.min(1, dt * 8), 0); turn = q * 3; } p.y = .2; }
    else { let a = Math.atan2(this.P.x - man.position.x, this.P.z - man.position.z) - man.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); man.rotation.set(0, man.rotation.y + a * Math.min(1, dt * 4), 0); turn = a * 4; const near = Math.hypot(this.P.x - man.position.x, this.P.z - man.position.z); if (near < 14 && !A.hi) { A.hi = 1; Man.gesture(man, 'wave', 1.6); } if (UI.modal === 'deal' && Deal.A === A && !man.arm && !(A.hold > this.t)) Man.gesture(man, 'talk', 3); }
    Man.step(man, dt, v, turn, {});
    if (A.bye && !A.hop && (V ? !V.path.length && A.in : !A.go)) { this.drop(man); if (V) this.drop(V.o); delete this.actors[A.m.id]; }
  },
  ready(A) { return !A.bye && !A.go && !A.hop && !A.in && !(A.V?.path.length); },

  /* ---------- вокруг машины ---------- */
  loc(o, x, z) { const c = Math.cos(o.rotation.y), s = Math.sin(o.rotation.y); return [o.position.x + x * c + z * s, o.position.z - x * s + z * c]; }, // из координат машины в мир
  spot(o) { return o.moto ? this.loc(o, .75, 0) : this.loc(o, o.d.w + .5, o.seatAt[2] - .1); }, // место у водительской двери
  around(o, p, X, Z) { // путь к точке в обход кузова
    const c = Math.cos(o.rotation.y), s = Math.sin(o.rotation.y), inv = (x, z) => { const a = x - o.position.x, b = z - o.position.z; return [a * c - b * s, a * s + b * c]; }, w = (o.d?.w || .35) + .42, l = o.len / 2 + .45, A = inv(p.x, p.z), B = inv(X, Z), C = [[w, l], [w, -l], [-w, -l], [-w, l]];
    const free = (a, b) => { for (let i = 1; i < 24; i++) { const x = a[0] + (b[0] - a[0]) * i / 24, z = a[1] + (b[1] - a[1]) * i / 24; if (Math.abs(x) < w - .06 && Math.abs(z) < l - .06) return false; } return true; }, L = q => q.reduce((a, b, i) => i ? a + Math.hypot(b[0] - q[i - 1][0], b[1] - q[i - 1][1]) : 0, 0); let best = null;
    const tr = q => { for (let i = 1; i < q.length; i++) if (!(i === q.length - 1 && q.length > 2) && !free(q[i - 1], q[i])) return; if (!best || L(q) < L(best)) best = q; }; tr([A, B]); C.forEach((a, i) => { tr([A, a, B]); for (const j of [1, 3]) tr([A, a, C[(i + j) % 4], B]); }); if (best && best.length > 2 && !free(best[best.length - 2], B)) { const near = C.map((a, i) => i).filter(i => free(C[i], B)); best = null; near.forEach(i => { tr([A, C[i], B]); for (const j of [1, 3]) { tr([A, C[(i + j) % 4], C[i], B]); tr([A, C[(i + 2) % 4], C[(i + 2 + j) % 4], C[i], B]); } }); }
    return (best || [A, B]).slice(1).map(q => this.loc(o, q[0], q[1]));
  },
  seatPose: o => o.moto ? o.moto === 2 ? 'kick' : 'moto' : 'drive',
  seat(man, o, k, moto, side = 1) { // k: 0 у двери, 1 в кресле
    const V = this._v = this._v || new THREE.Vector3(), Q = this._q = this._q || new THREE.Quaternion(); if (moto) V.set(0, moto === 2 ? .19 : .02 - (moto === 3 ? .06 : 0), moto === 2 ? -.12 : -.34); else V.set(...o.seatAt); V.x *= side; const b = o.body || o; o.updateMatrixWorld(); b.localToWorld(V); const [x, z] = this.spot(o); b.getWorldQuaternion(Q);
    if (k >= 1) { man.position.copy(V); man.quaternion.copy(Q); } else { const y = this.gy(x, z); man.position.set(x + (V.x - x) * k, y + (V.y - y) * k + (moto ? Math.sin(k * Math.PI) * .25 : 0), z + (V.z - z) * k); this._y = this._y || new THREE.Quaternion(); man.quaternion.slerp(Q, k); } man.scale.setScalar(1 - (moto ? 0 : .12) * k);
  },

  /* ---------- игрок ---------- */
  start() { // после новой игры или загрузки
    for (const k in this.actors) { const A = this.actors[k]; this.drop(A.man); if (A.V) this.drop(A.V.o); this.drop(A.mine); delete this.actors[k]; }
    this.calm(); this.test = this.testBack = null; this.car = null; Snd.engineOff(); this.mode = 'play'; const S = Core.S, h = POIS[0]; this.P = { x: S.px ?? h.x + 2, z: S.pz ?? h.z + 9, r: S.pr ?? .75, v: 0 }; this.man.visible = true; this.outfit(); this.cam.yaw = this.P.r; this.cam.cock = 0; this.setRide(); this.near = null; this.wxNow = 1;
  },
  calm() { this.seq = this.auto = this.bench = null; if (this.man) { this.man.state = 'idle'; this.man.scale.setScalar(1); this.man.arm = null; this.man.gaze = null; Man.prop(this.man); } }, // прервать все сценки
  busy() { return !!(this.seq || this.auto); },
  setRide(x, z, r) {
    const S = Core.S; if (this.ride) { this.drop(this.ride); this.ride = null; } const it = S.ride && Core.item(S.ride); if (!it) { S.ride = null; if (this.car && !this.test) this.leave(1); return; }
    this.ride = this.makeVeh(it); this.ride.item = it; const h = POIS[0]; if (x === undefined && S.rx !== undefined && S.rid === it.id) { x = S.rx; z = S.rz; r = S.rr; } S.rid = it.id; x ??= h.x - 7; z ??= h.z + 11; this.ride.position.set(x, this.gy(x, z), z); this.ride.rotation.y = r ?? Math.PI; this.sc.add(this.ride); this.saveRide();
  },
  callRide() { const a = this.P.r + 1.57, x = this.P.x + Math.sin(a) * 2.6, z = this.P.z + Math.cos(a) * 2.6; this.setRide(x, z, this.P.r); },
  saveRide() { const S = Core.S, p = this.ride?.position; if (p) { S.rx = p.x; S.rz = p.z; S.rr = this.ride.rotation.y; } },

  /* сценка: t идёт до d, f получает долю, end — в конце */
  play(d, f, end) { this.seq = { t: 0, d, f, end }; },
  walkTo(pts, r, end, sp = 3.2) { this.auto = { pts, r, end, sp, t: 0 }; },
  stepAuto(dt) {
    const a = this.auto, P = this.P; a.t += dt; if (a.pts.length) { const [x, z] = a.pts[0], dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz), v = a.sp; let q = Math.atan2(dx, dz) - P.r; q = Math.atan2(Math.sin(q), Math.cos(q)); P.r += q * Math.min(1, dt * 12); if (d < Math.max(.06, v * dt) || a.t > 6) { P.x = x; P.z = z; a.pts.shift(); } else { P.x += dx / d * v * dt; P.z += dz / d * v * dt; } return [v, q * 3]; }
    let q = a.r - P.r; q = Math.atan2(Math.sin(q), Math.cos(q)); P.r += q * Math.min(1, dt * 11); if (Math.abs(q) < .12 || a.t > 8) { this.auto = null; a.end?.(); } return [0, q * 4];
  },
  /* сесть: дойти до двери, открыть, опуститься в кресло, захлопнуть */
  board(o, it, test) {
    if (this.busy() || this.car) return; this.bench = null; this.stopView(); this.goal = o; const [x, z] = this.spot(o), face = o.rotation.y - Math.PI / 2, L = this.around(o, this.P, x, z); for (const k in o.open) o.open[k] = 0;
    this.walkTo(L, o.moto ? o.rotation.y : face, () => { if (o.moto) return this.play(.75, k => { this.seat(this.man, o, k, o.moto); this.man.state = this.seatPose(o); }, () => this.enter(o, it, test)); Man.gesture(this.man, 'reach', .7); let shut = 0; Snd.door(1);
      this.play(1.5, k => { o.open.L = k > .16 && k < .8 ? 1 : 0; const q = clamp((k - .34) / .42, 0, 1), e = q * q * (3 - 2 * q); if (q > 0) { this.seat(this.man, o, e); this.man.state = q > .25 ? 'drive' : 'idle'; } if (k > .8 && !shut) { shut = 1; Snd.door(); } }, () => this.enter(o, it, test)); }, 4.4);
  },
  enter(o, it, test) {
    this.seq = this.auto = this.bench = null; this.car = o; this.test = test || null; const m = MODEL[it.m], h = {}; it.faults.forEach(f => { h[f.f] = f.sev; });
    const kick = m.type === 'kick', el = kick || m.brand === 'Tesla'; this.cs = { it, h, el, acc: kick ? 3 : clamp(2.6 + m.power / 62, 2.8, 8.5), max: kick ? 7.5 : clamp(15 + m.power * .075, 13, 46), moto: o.moto, t: 0, dist: 0, hard: 0, bad: 0, cut: 0, on: 0, crank: 0, vs: 0, w: 0, roll: 0, pitch: 0, st: 0, gear: 1, lamps: null };
    this.P = { x: o.position.x, z: o.position.z, r: o.rotation.y, v: 0 }; for (const k in o.open || {}) o.open[k] = 0; this.cam.free = 0; this.man.state = this.seatPose(o); this.seat(this.man, o, 1, o.moto); Man.prop(this.man); this.man.arm = null;
  },
  engine(on = !this.cs?.on) { // запуск и остановка двигателя
    const C = this.cs; if (!this.car || !C) return; if (!on) { C.on = 0; C.crank = 0; Snd.engineOff(); return; } if (C.on || C.crank > 0) return; if (!this.test && Core.fuel(C.it) <= 0) { Snd.noise(0, .3, .12, 300); return UI.err(C.el ? 'Батарея пуста. Вызовите помощь в меню машины' : 'Бак пуст. Закажите канистру в меню машины'); }
    C.crank = C.el ? .25 : C.h.accum ? 2.2 : .75; Snd.engineOn({ crank: !C.el, electric: C.el, weak: !!C.h.accum, knock: !!C.h.engine, g: .075 }); if (this.car.steer) Man.gesture(this.man, 'reach', .5);
  },
  leave(quiet) {
    if (!this.car) return; const o = this.car; this.car = null; Snd.engineOff(); this.P.v = 0; this.cam.cock = 0; if (o === this.ride) this.saveRide(); if (o.body) { o.body.rotation.set(0, 0, 0); } o.rotation.set(0, o.rotation.y, 0); o.lampOn = 0;
    const s = this.spot(o); let at = !this.hit(s[0], s[1], .3) ? s : null; if (!at) for (const a of [-1.57, Math.PI, 0, 1.57]) { const x = o.position.x + Math.sin(this.P.r + a) * (Math.abs(a) === 1.57 ? 1.9 : o.len / 2 + .6), z = o.position.z + Math.cos(this.P.r + a) * (Math.abs(a) === 1.57 ? 1.9 : o.len / 2 + .6); if (!this.hit(x, z, .35)) { at = [x, z]; break; } } at = at || s;
    const done = () => { this.man.state = 'idle'; this.man.scale.setScalar(1); this.man.rotation.set(0, this.P.r, 0); }; this.P.x = at[0]; this.P.z = at[1]; if (quiet) return done(); this.P.r = o.rotation.y + (o.moto ? 0 : Math.PI / 2); let shut = 0; if (!o.moto) Snd.door(1);
    this.play(o.moto ? .7 : 1.25, k => { if (o.open && !o.moto) o.open.L = k < .72 ? 1 : 0; const q = clamp((k - .2) / .5, 0, 1), e = 1 - q * q * (3 - 2 * q); this.seat(this.man, o, e, o.moto); const m = this.man.position; m.x += (at[0] - this.spot(o)[0]) * (1 - e); m.z += (at[1] - this.spot(o)[1]) * (1 - e); this.man.state = q < .45 ? this.seatPose(o) : 'idle'; if (k > .74 && !shut) { shut = 1; if (!o.moto) { Snd.door(); Man.gesture(this.man, 'reachL', .5); } } }, done);
  },
  toggleCar() { if (this.test || this.busy()) return; if (this.car) return this.leave(); if (this.ride && this.ride.position.distanceTo(this.man.position) < 5) this.board(this.ride, this.ride.item); },
  go(x, z) { this.calm(); if (this.car) this.leave(1); this.P.x = x; this.P.z = z; this.P.r = Math.PI; this.cam.yaw = Math.PI; this.cp = null; },
  nc() { const P = this.P; if (!this._nc || Math.abs(P.x - this._nx) > 5 || Math.abs(P.z - this._nz) > 5) { this._nx = P.x; this._nz = P.z; this._nc = this.cols.filter(c => c[1] > P.x - 30 && c[0] < P.x + 30 && c[3] > P.z - 30 && c[2] < P.z + 30); } return this._nc; },
  hit(x, z, r, h = .5) { for (const c of this.nc()) if (c[4] > h && x > c[0] - r && x < c[1] + r && z > c[2] - r && z < c[3] + r) return c; for (const k in this.actors) { const V = this.actors[k].V; if (V && V.o !== this.car && !V.path.length && Math.abs(x - V.x) < 1 + r && Math.abs(z - V.z) < V.o.len / 2 + r) return 1; } if (!this.car && this.ride) { const o = this.ride, c = Math.cos(o.rotation.y), s = Math.sin(o.rotation.y), a = x - o.position.x, b = z - o.position.z; if (Math.abs(a * c - b * s) < (o.d?.w || .3) + r * .7 && Math.abs(a * s + b * c) < o.len / 2 + r * .7) return 1; } return null; },
  slide(P, nx, nz, r) { const inn = this.hit(P.x, P.z, r); if (inn || !this.hit(nx, P.z, r)) P.x = nx; if (inn || !this.hit(P.x, nz, r)) P.z = nz; P.x = clamp(P.x, -285, 285); P.z = clamp(P.z, -250, 246); },
  axis() { const k = this.keys; return { x: clamp((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.joy.x, -1, 1), y: clamp((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + this.joy.y, -1, 1) }; },
  walk(dt, a) {
    const P = this.P, M = this.man, len = Math.hypot(a.x, a.y), run = this.keys.ShiftLeft || this.keys.ShiftRight || Math.hypot(this.joy.x, this.joy.y) > .92; let turn = 0, want = 0;
    if (this.bench) { if (len > .1) { this.bench = null; M.state = 'idle'; } else { M.position.set(P.x, .2, P.z); M.rotation.set(0, P.r, 0); return Man.step(M, dt); } }
    if (len > .1) { const t = this.cam.yaw + Math.atan2(-a.x, a.y); let d = t - P.r; d = Math.atan2(Math.sin(d), Math.cos(d)); const q = d * (1 - Math.exp(-dt * 11)); P.r += q; turn = q / Math.max(dt, .001); want = Math.min(1, len) * (run ? 7.2 : 3.1) * (Math.abs(d) > 1.6 ? .35 : 1); }
    P.v += (want - P.v) * (1 - Math.exp(-dt * (want > P.v ? 8 : 12))); if (P.v > .05) { const x = P.x, z = P.z; this.slide(P, x + Math.sin(P.r) * P.v * dt, z + Math.cos(P.r) * P.v * dt, .35); const real = Math.hypot(P.x - x, P.z - z) / Math.max(dt, .001); if (real < P.v * .4) P.v = Math.max(real, .4); this.st = (this.st || 0) + P.v * dt; if (this.st > (P.v > 4.5 ? 1.75 : .95)) { this.st = 0; Snd.step(); } } else P.v = 0;
    M.position.set(P.x, P.y = (P.y ?? .19) + (this.gy(P.x, P.z) - (P.y ?? .19)) * Math.min(1, dt * 14), P.z); M.rotation.set(0, P.r, 0); const ph = Phone.open && !this.look; if (ph !== !!this.onPhone) { this.onPhone = ph; if (ph) { Man.gesture(M, 'phone'); Man.prop(M, 'phone'); } else { Man.rest(M); Man.prop(M); } }
    Man.step(M, dt, P.v, turn);
  },
  ridePhys(dt, a) {
    const P = this.P, C = this.cs, h = C.h, o = this.car, wx = this.wx; C.t += dt; let acc = C.acc, max = C.max, gas = a.y; const hb = !!this.keys.Space || this.hb, fx = Math.sin(P.r), fz = Math.cos(P.r);
    if (C.crank > 0) { C.crank -= dt; if (C.crank <= 0) { C.on = 1; if (C.lamps === null) C.lamps = Gfx.u.night.value > .35; } } if (!C.on && gas > .1 && C.crank <= 0 && !this.dead) { this.engine(true); this.dead = !C.crank; } if (gas < .1) this.dead = 0; if (!C.on && gas > 0) gas = 0;
    if (C.on && !this.test && C.it.fuel !== undefined) { C.it.fuel = Math.max(0, C.it.fuel - Math.abs(P.v) * dt * .0072 - Math.max(0, gas) * dt * .012 - dt * .001); if (C.it.fuel <= 0) { this.engine(false); UI.err(C.el ? 'Батарея села' : 'Бензин кончился'); } else if (C.it.fuel < 10 && !C.low) { C.low = 1; UI.toast(C.el ? 'Заряд на исходе. Зарядка есть на АЗС' : 'Мало топлива. АЗС отмечены на карте', 'bad'); } }
    if (h.engine) { acc *= 1 - .45 * h.engine; max *= .75; if (C.cut > 0) { C.cut -= dt; acc = 0; } else if (gas > .3 && R.c(dt * .5)) C.cut = R.f(.25, .7); }
    if (h.gearbox && gas > .2 && P.v > 4 && R.c(dt * .55)) { P.v *= .72; this.shake = .5; Snd.thud(.4); }
    const mu = (h.tires ? .66 : 1) * (1 - .24 * wx.wet - .3 * wx.snowy), v0 = P.v, br = hb || a.y < -.1;
    if (br && P.v > .4) { P.v = Math.max(0, P.v - (h.brakes ? 15 * (1 - .65 * h.brakes) : 15) * Math.min(1, mu * 1.1) * dt * (hb && a.y > -.1 ? .55 : 1)); if (P.v > 6) C.hard += dt; if (h.brakes && R.c(dt * 5)) Snd.tone(2300, 0, .16, 'sine', .035, 2100); }
    else if (gas > .05) P.v += acc * gas * dt * Math.max(0, 1 - Math.max(0, P.v) / max) * 1.25 * Math.min(1, .55 + mu * .5) * (P.v < 0 ? 3 : 1); else if (gas < -.1 && C.on) P.v = Math.max(-5.5, P.v - 5 * dt); else P.v -= Math.sign(P.v) * Math.min(Math.abs(P.v), (.35 + Math.abs(P.v) * .16) * dt * (C.on ? 1 : 1.6));
    // руль сужается со скоростью; занос возникает, когда центростремительное ускорение больше сцепления
    const wob = (h.susp ? Math.sin(C.t * 1.3) * .13 * h.susp : 0) * Math.min(1, P.v / 8), lim = C.moto ? .6 : .56 / (1 + Math.max(0, Math.abs(P.v) - 5) * .085); C.st += (a.x + wob - C.st) * (1 - Math.exp(-dt * (Math.abs(a.x) > .1 ? 5 : 8))); const dl = -C.st * lim, wbase = C.moto ? 1.4 : o.len * .61, grip = mu * 9.8 * (hb && Math.abs(P.v) > 3 ? .42 : 1.02);
    let want = P.v * Math.tan(dl) / wbase; const mw = grip * 1.12 / Math.max(3, Math.abs(P.v)) * (hb ? 2.1 : 1); want = clamp(want, -mw, mw); C.w += (want - C.w) * (1 - Math.exp(-dt * (hb ? 4 : 9))); P.r += C.w * dt;
    C.vs -= C.w * P.v * dt; const pull = grip * dt * 1.0; C.vs -= clamp(C.vs, -pull, pull); if (C.moto) C.vs *= .8; const slip = Math.abs(C.vs); if (slip > 1.2) { P.v -= Math.sign(P.v) * Math.min(Math.abs(P.v), slip * .5 * dt); if (this.t - (this.sk || 0) > .09) { this.sk = this.t; Snd.skid(Math.min(1, slip / 6) * (1 - wx.wet * .6)); } }
    const nx = P.x + (fx * P.v + fz * C.vs) * dt, nz = P.z + (fz * P.v - fx * C.vs) * dt, e = o.len / 2 - .5; let c = 0; for (const s of [1, 0, -1]) if (this.hit(nx + fx * e * s, nz + fz * e * s, C.moto ? .4 : .85, .5)) c = 1;
    for (const T of this.traffic) if (Math.hypot(T.x - nx, T.z - nz) < 2.5) { c = 1; T.v = 0; if (Math.abs(P.v) > 5) Snd.horn(); }
    if (c) { if (Math.abs(P.v) > 4) { Snd.thud(.6); this.shake = .7; if (!this.test && Math.abs(P.v) > 11) { C.it.cond = Math.max(20, C.it.cond - 1); UI.toast('Удар. Состояние машины −1%', 'bad'); } } P.v *= -.25; C.vs *= .2; } else { P.x = clamp(nx, -285, 285); P.z = clamp(nz, -250, 246); C.dist += Math.abs(P.v) * dt; if (C.it.km && !this.test) C.it.km += Math.abs(P.v) * dt / 1000; }
    // подвеска: высота, крен и клевок на пружинах
    const gy = this.gy(P.x, P.z), bump = h.susp ? Math.abs(Math.sin(C.t * 9)) * .07 * h.susp * Math.min(1, P.v / 7) : 0; if (bump > .05 && R.c(dt * 4)) Snd.thud(.12); if (C.gy !== undefined && Math.abs(gy - C.gy) > .1) { C.hop = (C.hop || 0) + (gy > C.gy ? .9 : -.6) * Math.min(1, Math.abs(P.v) / 9); if (Math.abs(P.v) > 5) Snd.thud(.16); } C.gy = gy; C.y = (C.y ?? gy) + (gy - (C.y ?? gy)) * Math.min(1, dt * 16);
    const soft = h.susp ? 1.7 : 1, sp = (k, vk, to) => { C[vk] = (C[vk] || 0) + ((to - C[k]) * 90 / soft - (C[vk] || 0) * 11 / soft) * dt; C[k] += C[vk] * dt; }; sp('roll', 'rv', clamp(C.w * P.v * .0072, -.09, .09) * soft); sp('pitch', 'pv', clamp((P.v - v0) / Math.max(dt, .001) * -.0042, -.045, .06) * soft); C.hy = C.hy || 0; C.hop = ((C.hop || 0) - C.hy * 90 * dt) * Math.exp(-dt * 8); C.hy += C.hop * dt;
    o.position.set(P.x, C.y, P.z); if (o.body) { o.rotation.set(0, P.r, 0); o.body.rotation.set(C.pitch, 0, C.roll); o.body.position.y = bump + C.hy - (o.sag || 0) + (C.on && !C.el ? Math.sin(C.t * 46) * (h.engine ? .004 : .0012) : 0); } else o.rotation.set(0, P.r, C.st * clamp(P.v / 14, 0, .5)); this.roll(o, P.v, dt, dl * 1.1); if (o.steer) o.steer.rotation.z = C.st * 1.7;
    this.seat(this.man, o, 1, o.moto); Man.step(this.man, dt, 0, 0, { steer: C.st, gas: Math.max(0, gas) });
    // коробка: обороты растут внутри передачи
    const g = Math.abs(P.v) / max * 5, gear = Math.min(5, 1 + Math.floor(g)); if (gear !== C.gear) { C.gear = gear; C.sh = .16; } C.sh = Math.max(0, (C.sh || 0) - dt); const rpm = C.on ? C.el ? .08 + g * .18 : C.cut > 0 ? .02 : .1 + (g >= 5 ? .85 : .16 + g % 1 * .62) * Math.min(1, Math.abs(P.v) / 3) + Math.max(0, gas) * .12 - C.sh : 0; C.rpm = (C.rpm || 0) + (rpm - (C.rpm || 0)) * Math.min(1, dt * 9); if (C.on) Snd.rev(C.rpm);
  },
  /* Тест-драйв: чужая машина, продавец на пассажирском сиденье */
  testDrive(A, item, done) { this.calm(); this.stopView(); this.testBack = { x: A.V.x, z: A.V.z, r: A.V.r, done, A }; this.test = 1; A.ride = 1; this.board(A.V.o, item, 1); },
  endTest() { const b = this.testBack, c = { dist: 0, hard: 0, ...this.cs }, o = b.A.V.o; this.calm(); Snd.engineOff(); this.car = null; this.test = null; this.cam.cock = 0; b.A.ride = 0; o.position.set(b.x, .2, b.z); o.rotation.set(0, b.r, 0); o.body?.rotation.set(0, 0, 0); o.lampOn = 0; if (o.open) o.open.L = o.open.R = 0; const m = b.A.man; m.scale.setScalar(1); m.state = 'idle'; m.rotation.set(0, 0, 0); m.position.set(b.x - 2.8, .2, b.z + .8); this.P = { x: b.x - 3.4, z: b.z + 2.6, r: 2, v: 0 }; b.done(c); },
  view(o) { this.look = o; this.cam.vy = .6; this.cam.vp = .28; this.cam.vd = o === this.man ? 3.4 : 6.2; if (o === this.man) { this.cam.vy = this.P.r + Math.PI - .25; this.cam.vp = .06; } }, stopView() { this.look = null; if (this.man && !this.car && this.man.state !== 'idle' && !this.seq) { this.man.state = 'idle'; this.man.scale.setScalar(1); if (this.inSeat) { const o = this.inSeat; this.inSeat = null; if (o.open) o.open.L = 0; [this.P.x, this.P.z] = this.spot(o); } } },
  /* осмотр: герой подходит к нужному месту машины и рассматривает его */
  inspect(o, kind) {
    if (!o || this.car || this.seq) return; const M = this.man; if (this.inSeat) { this.inSeat = null; if (o.open) o.open.L = 0; [this.P.x, this.P.z] = this.spot(o); } M.state = 'idle'; M.scale.setScalar(1); Man.rest(M); Man.prop(M); const w = o.d?.w || .3, l = o.len / 2, R0 = o.rotation.y;
    const at = { engine: [.3, l + .42, Math.PI, 'bend'], listen: [-.3, l + .5, Math.PI, 'peek'], body: [w + .55, -.9, -Math.PI / 2, 'crouch'], sto: [w + .55, 1.2, -Math.PI / 2, 'crouch'], trunk: [0, -l - .5, 0, 'bend'], salon: 1, scan: 1 }[kind] || [w + .9, .3, -Math.PI / 2, 'idle'];
    if (at === 1) { if (o.moto) return this.inspect(o, 'body'); return this.walkTo(this.around(o, this.P, ...this.spot(o)), R0 - Math.PI / 2, () => { if (o.open) o.open.L = 1; Snd.door(1); this.inSeat = o; this.play(.9, k => { const q = clamp((k - .3) / .7, 0, 1); this.seat(M, o, q * q * (3 - 2 * q)); M.state = q > .25 ? 'drive' : 'idle'; }, () => { if (kind === 'scan') { Man.gesture(M, 'phone'); Man.prop(M, 'phone'); } }); }, 4); }
    this.walkTo(this.around(o, this.P, ...this.loc(o, at[0], at[1])), R0 + at[2], () => { M.state = at[3]; }, 3.6);
  },
  /* рукопожатие сделки: деньги из рук в руки, обратно ключи */
  trade(A, pay, veh) {
    const M = this.man, N = A?.man; if (A) A.hold = this.t + 1.9; if (this.car) return; const side = A && Math.hypot(N.position.x - this.P.x, N.position.z - this.P.z), go = () => { Man.gesture(M, 'give', 1.5); Man.prop(M, pay ? 'cash' : veh ? 'keys' : null); if (N) { Man.gesture(N, 'give', 1.5); Man.prop(N, pay ? veh ? 'keys' : null : 'cash'); }
      this.play(1.55, (k, dt) => { if (k > .5 && this.seq && !this.seq.sw) { this.seq.sw = 1; Man.prop(M, pay ? veh ? 'keys' : null : 'cash'); if (N) Man.prop(N, pay ? 'cash' : veh ? 'keys' : null); } }, () => { Man.prop(M); if (N) Man.prop(N); if (A && veh) { A.hold = 0; this.sync(); } }); }; // после рукопожатия машина сразу ваша
    if (!A) { M.state = 'idle'; return go(); } if (N && (side > 1.25 || side < .7)) { const a = Math.atan2(this.P.x - N.position.x, this.P.z - N.position.z), x = N.position.x + Math.sin(a) * 1.0, z = N.position.z + Math.cos(a) * 1.0; A.hold += 1.5; const p = A.V ? this.around(A.V.o, this.P, x, z) : [[x, z]]; this.walkTo(p, a + Math.PI, go, 3.4); } else { this.P.r = Math.atan2(N.position.x - this.P.x, N.position.z - this.P.z); go(); }
  },
  sit(b) { this.bench = b; this.P.x = b[0] + Math.sin(b[2]) * .1; this.P.z = b[1] + Math.cos(b[2]) * .1; this.P.r = b[2]; this.P.v = 0; this.man.state = 'sit'; },

  input(cv) {
    addEventListener('keydown', e => { if (e.target.closest?.('input,textarea,select')) return; this.keys[e.code] = 1; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && this.mode === 'play' && !UI.modal) e.preventDefault(); }); addEventListener('keyup', e => { this.keys[e.code] = 0; }); addEventListener('blur', () => { this.keys = {}; this.joy = { x: 0, y: 0 }; });
    const T = new Map(); let pin = 0; const zoom = k => { const c = this.cam; if (this.look) c.vd = clamp(c.vd * k, this.look === this.man ? 1.5 : 3, 12); else if (this.car) c.cd = clamp(c.cd * k, 4.5, 20); else c.dist = clamp(c.dist * k, 2.4, 16); };
    cv.addEventListener('pointerdown', e => { T.set(e.pointerId, [e.clientX, e.clientY]); try { cv.setPointerCapture(e.pointerId); } catch { /* указатель уже отпущен */ } document.activeElement?.blur?.(); pin = 0; });
    cv.addEventListener('pointermove', e => { const q = T.get(e.pointerId); if (!q) return; const dx = (e.clientX - q[0]) * .006, dy = (e.clientY - q[1]) * .004; T.set(e.pointerId, [e.clientX, e.clientY]); if (T.size > 1) { const [a, b] = [...T.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pin) zoom(pin / d); pin = d; return; } if (this.look) { this.cam.vy -= dx; this.cam.vp = clamp(this.cam.vp + dy, -.02, 1.2); } else { this.cam.yaw -= dx; this.cam.pitch = clamp(this.cam.pitch + dy, -.12, 1.15); this.cam.free = 1.8; } });
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { T.delete(e.pointerId); pin = 0; }); cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : .9); }, { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault());
  },
  camera(dt) {
    const c = this.cam, P = this.P, cm = this.cm; let tx, ty, tz, yaw, pit, dist, fov = this.fov;
    if (this.mode === 'menu') { const a = this.t * .035 + .6; cm.position.set(Math.sin(a) * 120 + 20, 40 + Math.sin(this.t * .1) * 6, Math.cos(a) * 120 + 10); cm.lookAt(0, 8, 0); this.sun.target.position.set(0, 0, 0); return; }
    this.shake = Math.max(0, this.shake - dt * 1.8); const s = this.shake * .12;
    if (this.car && c.cock && this.car.body && !this.look) { // из салона
      const o = this.car, V = this._e = this._e || new THREE.Vector3(), W = this._f = this._f || new THREE.Vector3(); if (c.free <= 0) { let d = P.r - c.yaw; c.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 6); } c.free -= dt; o.updateMatrixWorld(true); const eye = o.d.H - .285, a = c.yaw - P.r, k = Math.sin(clamp(.05 - c.pitch * .9, -.7, .5)); this.inner(o); V.set(o.seatAt[0] * .97, eye, o.seatAt[2] - .1); W.set(V.x + Math.sin(a), V.y + k, V.z + Math.cos(a)); o.body.localToWorld(V); o.body.localToWorld(W); cm.position.copy(V).addScalar(R.f(-s, s) * .3); cm.up.set(0, 1, 0); cm.lookAt(W); this.man.visible = false; this.sun.target.position.set(P.x, 0, P.z); this.lens(fov + 8); this.cp = null; return;
    }
    if (this.inn) this.inner(null); if (this.look) { const p = this.look.position; tx = p.x; ty = this.look === this.man ? 1.12 : .9; tz = p.z; yaw = c.vy; pit = c.vp; dist = c.vd; const wide = this.look === this.man ? dist * .28 : 1.3; if (innerWidth > 820) { tx += Math.cos(yaw) * -wide; tz += Math.sin(yaw) * wide; } else ty -= this.look === this.man ? dist * .2 : 1; }
    else { if (this.car && c.free <= 0) { let d = P.r + (P.v < -1 ? Math.PI * 0 : 0) - c.yaw; c.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 3.2)); } c.free -= dt; tx = P.x; tz = P.z; yaw = c.yaw; pit = c.pitch; if (this.car) { const k = Math.abs(P.v); ty = 1.25 + (this.car.d?.H || 1.4) * .25; dist = c.cd * (1 + k * .008); fov += Math.min(12, k * .3); } else { ty = this.bench || this.man.state === 'sit' ? 1.2 : 1.5; dist = c.dist; fov += clamp(P.v - 3.4, 0, 4) * 1.1; } if (this.auto || this.seq) ty = 1.35; }
    // цель камеры догоняет героя мягко, а не приклеена к нему
    const cp = this.cp = this.cp || { x: tx, y: ty, z: tz }, f = 1 - Math.exp(-dt * (this.look ? 7 : this.car ? 22 : 13)); if (Math.hypot(tx - cp.x, tz - cp.z) > 25) { cp.x = tx; cp.z = tz; } cp.x += (tx - cp.x) * f; cp.y += (ty - cp.y) * f; cp.z += (tz - cp.z) * f; tx = cp.x; ty = cp.y; tz = cp.z;
    const dx = -Math.sin(yaw) * Math.cos(pit), dy = Math.sin(pit), dz = -Math.cos(yaw) * Math.cos(pit); let d = dist; for (let k = .8; k < dist; k += .4) { const h = ty + dy * k; let b = 0; for (const q of this.nc()) if (q[4] > 2.2 && h < q[4] && tx + dx * k > q[0] - .3 && tx + dx * k < q[1] + .3 && tz + dz * k > q[2] - .3 && tz + dz * k < q[3] + .3) { b = 1; break; } if (b) { d = Math.max(.9, k - .5); break; } }
    this.cd = this.cd === undefined || d < this.cd ? d : this.cd + (d - this.cd) * Math.min(1, dt * 5);
    this.man.visible = !!this.car || !!this.look || this.cd > 1.1;
    cm.position.set(tx + dx * this.cd + R.f(-s, s), Math.max(.4, ty + dy * this.cd + R.f(-s, s)), tz + dz * this.cd); cm.lookAt(tx, ty, tz); this.sun.target.position.set(tx, 0, tz); this.lens(fov);
  },
  inner(o) { if (this.inn === o) return; const one = Gfx.one, two = Gfx.two = Gfx.two || Object.assign(one.clone(), { side: THREE.DoubleSide, onBeforeCompile(s, r) { one.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(.045, .048, .054);'); }, customProgramCacheKey: () => 'inner' }); this.inn?.traverse(m => { if (m.material === two) m.material = one; if (m.material === Cars.glass) m.visible = true; }); o?.traverse(m => { if (m.material === one) m.material = two; if (m.material === Cars.glass) m.visible = false; }); this.inn = o; }, // из салона видны стойки и крыша
  lens(f) { const c = this.cm; if (Math.abs(c.fov - f) > .05) { c.fov += (f - c.fov) * .12; c.updateProjectionMatrix(); } },
  KEY: [[0, '#0e1c40', '#2c4068', .22, '#a9bce6', 1.15], [5, '#1d2c4c', '#7d6474', .24, '#e8b9a0', .8], [6.7, '#4f8fcc', '#ffc793', 1.6, '#ffc48c', 1.1], [8.5, '#1f7fd6', '#b4dcf5', 2.6, '#fff0d8', 1.4], [16, '#1f7fd6', '#bfe0f0', 2.6, '#fff0d6', 1.4], [17.7, '#2f74c4', '#ffdcae', 2.3, '#ffd09a', 1.25], [19, '#4562ac', '#ffa872', 1.9, '#ff9550', 1.05], [20.2, '#2b3777', '#e57b86', .7, '#ff8062', .95], [21.4, '#141f48', '#4b4872', .26, '#a9b4e6', 1.1], [24, '#0e1c40', '#2c4068', .22, '#a9bce6', 1.15]],
  light(h) {
    const K = this.KEY, w = this.wx; let i = 0; while (K[i + 1][0] <= h && i < K.length - 2) i++; const a = K[i], b = K[i + 1], t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1), C = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), t), top = C(a[1], b[1]), bot = C(a[2], b[2]), U = this.sky.material.uniforms, G = Gfx;
    const an = clamp((h - 6) / 14, .05, .95) * Math.PI; this.sd = new THREE.Vector3(Math.cos(an) * 74, Math.sin(an) * 86 + 6, 40).setLength(96).toArray(); const n = h < 6 || h > 20.4 ? 1 : h > 18.8 ? (h - 18.8) / 1.6 : h < 7 ? 7 - h : 0, dim = 1 - n * .82, gr = new THREE.Color('#a9b4bd').multiplyScalar(dim); this.gold = clamp(1 - Math.abs(h - 18.9) / 1.7, 0, 1) + clamp(1 - Math.abs(h - 6.8) / 1.2, 0, 1) * .8;
    bot.lerp(gr, w.cloud * .62); top.lerp(new THREE.Color('#7d8b98').multiplyScalar(dim), w.cloud * .6); const sc = C(a[4], b[4]); U.a.value.copy(top); U.b.value.copy(bot); U.sc.value.copy(sc); U.sd.value.set(...this.sd); this.sc.fog.color.copy(bot); this.sc.fog.near = 95 - w.fog * 82; this.sc.fog.far = 430 - w.fog * 270;
    this.sun.intensity = (a[3] + (b[3] - a[3]) * t) * 1.75 * (1 - w.cloud * .74); this.sun.color.copy(sc); this.hemi.intensity = (a[5] + (b[5] - a[5]) * t) * (1.22 + n * .75) * (1 + w.cloud * .3); this.hemi.color.copy(bot).lerp(new THREE.Color('#fff'), .62);
    const dk = Math.max(n, w.fog * .4, w.rain * .45); G.u.night.value = n; for (const k in this.F) { this.F[k].emissiveIntensity = n * 1.25 + (k === 'win' ? dk * .25 : 0); this.F[k].envMapIntensity = k === 'win' ? 1 : .66; } this.F.glow.emissiveIntensity = .35 + dk * 1.3; this.adM.emissiveIntensity = .08 + n * .75; this.bulb.color.set(dk > .25 ? '#fff1cc' : '#c9c6bd').multiplyScalar(dk > .25 ? 2.4 : 1); this.pool.opacity = dk * .95; G.halo.opacity = dk * .8; G.head.opacity = dk * .5; this.water.material.color.copy(top).lerp(new THREE.Color('#2b8296'), .55); G.one.envMapIntensity = .62; Cars.glass.envMapIntensity = 1.3; for (const k in this.mats) this.mats[k].envMapIntensity = .6; this.gm.envMapIntensity = .16 + w.wet * .8;
    const ek = h + w.cloud * 3; if (!this.low && (this.envT == null || Math.abs(this.envT - ek) > .5)) { this.envT = ek; G.env(this); }
  },
  dress(s) { this.leaf.color.set(['#7fb24d', '#4f9140', '#d08a30', '#dfe9ec'][s]); this.pineM.color.set(['#ffffff', '#ffffff', '#f4ead0', '#e8f4ff'][s]).multiplyScalar(s === 3 ? 2.2 : 1); Gfx.u.tint.value.set(['#8fae66', '#7f9f4a', '#a88a3e', '#e6edf0'][s]); Gfx.u.amt.value = [0, .25, .45, .85][s]; },

  update(dt) {
    this.t += dt; const S = Core.S, play = this.mode === 'play', h = play && S ? S.t % 1440 / 60 : 18.3; Fx.weather(this, dt);
    if (!this.lt || this.t - this.lt > .4) { this.lt = this.t; this.light(h); const s = S ? Core.seasonNo() : 0; if (s !== this.sn) { this.sn = s; this.dress(s); } for (const [ax, c, m, on, off] of this.sig) { const lit = this.signal(ax) === c; if (m.lit !== lit) { m.lit = lit; m.color.set(lit ? on : off); if (lit) m.color.multiplyScalar(1.7); } } if (S && play) this.sync(); }
    for (const T of this.traffic) this.drive(T, dt); for (const p of this.peds) this.walkPed(p, dt); for (const o of this.stallMen) if (o.visible) Man.step(o, dt); for (const d of this.doors) if (Math.abs(d.to - d.k) > .003) { d.k += (d.to - d.k) * Math.min(1, dt * 7); this.setDoor(d); }
    if (play) {
      for (const k in this.actors) this.actor(this.actors[k], dt); this.player(dt); if (this.ride) Cars.swing(this.ride, dt); for (const k in this.actors) if (this.actors[k].mine) Cars.swing(this.actors[k].mine, dt);
      const way = S.way; this.beam.visible = !!way; if (way) { this.beam.position.set(way.x, 20, way.z); this.beam.material.opacity = .22 + Math.sin(this.t * 3) * .08; if (Math.hypot(way.x - this.P.x, way.z - this.P.z) < 5) { S.way = null; Snd.note(); } }
      this.ringMat.opacity = .5 + Math.sin(this.t * 3) * .25; S.px = this.P.x; S.pz = this.P.z; S.pr = this.P.r; this.near = this.look || this.busy() ? null : this.find();
    }
    this.camera(dt); { const q = this.sun.target.position; q.x = Math.round(q.x / 4) * 4; q.z = Math.round(q.z / 4) * 4; } this.sun.position.set(...this.sd).add(this.sun.target.position); this.sky.position.copy(this.cm.position); Gfx.u.t.value = this.t % 3600; Gfx.cull(this); Gfx.blobs(this);
    const o = this.car, lit = !!(o && this.cs.lamps && (this.cs.on || !this.cs.el)); this.lamp.intensity = lit ? 26 : 0; if (o) { if (o.lamp) o.lamp.visible = lit && Gfx.head.opacity > .02; if (o.stop) o.stop.visible = this.P.v > .3 && (this.axis().y < -.1 || !!this.keys.Space || this.hb) || false; if (lit) { const [x, z] = this.loc(o, 0, o.len / 2 - .1), [a, b] = this.loc(o, 0, o.len / 2 + 14); this.lamp.position.set(x, 1, z); this.lamp.target.position.set(a, .1, b); } } if (this.lastCar && this.lastCar !== o) { if (this.lastCar.lamp) this.lastCar.lamp.visible = false; if (this.lastCar.stop) this.lastCar.stop.visible = false; } this.lastCar = o;
    if (this.sun.castShadow && (this.t - (this.sht || 0) > 1 / 61 || this.t < this.sht)) { this.sht = this.t; this.rn.shadowMap.needsUpdate = true; } // тени не чаще 60 раз в секунду
    Fx.render(this);
  },
  /* кадр героя: идёт сам, играет сценку, ведёт машину или управляется игроком */
  player(dt) {
    const M = this.man, P = this.P, a = UI.modal || this.look ? { x: 0, y: 0 } : this.axis();
    if (this.auto) { const [v, t] = this.stepAuto(dt); P.y = this.gy(P.x, P.z); M.position.set(P.x, P.y, P.z); M.rotation.set(0, P.r, 0); if (v) { this.st = (this.st || 0) + v * dt; if (this.st > 1) { this.st = 0; Snd.step(); } } return Man.step(M, dt, v, t); }
    if (this.seq) { const q = this.seq; q.t += dt; const k = Math.min(1, q.t / q.d); q.f?.(k, dt); if (k >= 1 && this.seq === q) { this.seq = null; q.end?.(); } return this.car ? 0 : Man.step(M, dt); }
    if (this.car) return this.ridePhys(dt, a); if (this.inSeat) { this.seat(M, this.inSeat, 1); return Man.step(M, dt); } this.walk(dt, a);
  },
  find() {
    const P = this.P, S = Core.S, d = (x, z) => Math.hypot(x - P.x, z - P.z); if (this.test) return null; if (this.bench) return { t: 'stand', label: 'Встать' };
    for (const k in this.actors) { const A = this.actors[k]; if (this.ready(A) && d(A.man.position.x, A.man.position.z) < (this.car ? 8 : 5)) return { t: 'meet', A, label: 'Поговорить: ' + A.n.name }; }
    if (this.car) { if (Math.abs(P.v) > 1.5) return null; for (const p of POIS) if (p.pz && Math.abs(P.x - p.x) < 13 && Math.abs(P.z - p.pz) < 7) return { t: 'gas', p, label: 'Заправиться' }; return { t: 'exit', label: 'Выйти' }; }
    const st = S.listings.filter(l => l.stall); for (let i = 0; i < this.stalls.length; i++) if (st[i] && d(this.stalls[i].x, this.stalls[i].z + 2.2) < 2.3) return { t: 'stall', l: st[i], label: 'Прилавок: ' + itemName(st[i].item) };
    for (const p of POIS) if (d(p.x, p.z) < 3) return { t: 'poi', p, label: p.n };
    if (this.ride && d(this.ride.position.x, this.ride.position.z) < 4) return { t: 'ride', label: 'Сесть: ' + itemName(this.ride.item) }; for (const b of this.benches) if (d(b[0], b[1]) < 1.3) return { t: 'bench', b, label: 'Посидеть' }; return null;
  },
};
const S_ride = () => Core.S.ride;
