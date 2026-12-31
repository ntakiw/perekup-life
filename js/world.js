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
    if (!t) this.quad([a, e, g], [b, e, g], [b, e, f], [a, e, f], [0, 1, 0], 1, 1, c);
  }
  roof(x, y, z, w, h, d, col) {
    const c = new THREE.Color(col), a = x - w / 2, b = x + w / 2, f = z - d / 2, g = z + d / 2, n = h / Math.hypot(h, d / 2), k = d / 2 / Math.hypot(h, d / 2);
    this.quad([a, y, g], [b, y, g], [b, y + h, z], [a, y + h, z], [0, k, n], 1, 1, c); this.quad([b, y, f], [a, y, f], [a, y + h, z], [b, y + h, z], [0, k, -n], 1, 1, c);
    for (const [X, s] of [[a + .3, -1], [b - .3, 1]]) for (const o of [[X, y, f], [X, y, g], [X, y + h, z]].sort(() => s)) { this.p.push(...o); this.n.push(s, 0, 0); this.u.push(0, 0); this.c.push(c.r * .8, c.g * .8, c.b * .8); }
  }
  mesh(mat) { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
}
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

const World = {
  cols: [], traffic: [], peds: [], actors: {}, keys: {}, joy: { x: 0, y: 0 }, cam: { yaw: 0, pitch: .2, dist: 8.500, free: 0 }, P: { x: 0, z: 0, r: 0, v: 0 }, car: null, ride: null, mode: 'menu', t: 0, shake: 0, stalls: [],

  init(cv) {
    const mob = matchMedia('(pointer:coarse)').matches;
    this.rn = new THREE.WebGLRenderer({ canvas: cv, antialias: !mob, powerPreference: 'high-performance' });
    this.rn.shadowMap.enabled = true; this.rn.shadowMap.type = THREE.PCFSoftShadowMap; this.rn.outputColorSpace = THREE.SRGBColorSpace; this.rn.toneMapping = THREE.ACESFilmicToneMapping; this.rn.toneMappingExposure = .94; this.rn.shadowMap.autoUpdate = false; this.scale = 1;
    this.sc = new THREE.Scene(); this.sc.fog = new THREE.Fog(0xbfdcec, 90, 420); this.cm = new THREE.PerspectiveCamera(58, 1, .1, 900);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7f70, 1.5); this.sun = new THREE.DirectionalLight(0xffffff, 2.4);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(mob ? 1024 : 2048, mob ? 1024 : 2048); const s = this.sun.shadow.camera; s.left = s.bottom = -55; s.right = s.top = 55; s.far = 220; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .05;
    this.sc.add(this.hemi, this.sun, this.sun.target);
    this.sky = Gfx.sky(); this.sc.add(this.sky);
    this.build(); Gfx.lights(this); this.life(); this.input(cv);
    addEventListener('resize', () => this.size()); new ResizeObserver(() => this.size()).observe(cv.parentElement); this.size();
  },
  size() { const p = this.rn.domElement.parentElement, w = p.clientWidth, h = p.clientHeight; if (!w || !h) return; this.rn.setPixelRatio(Math.max(.8, Math.min(devicePixelRatio, this.low ? 1 : 1.75) * this.scale)); this.rn.setSize(w, h, false); this.cm.aspect = w / h; this.cm.fov = w < h ? 68 : 56; this.cm.updateProjectionMatrix(); },
  quality(low) { this.low = low; this.sun.castShadow = !low; if (low) this.sc.environment = null; else this.envT = null; this.lt = 0; this.size(); },

  /* ---------- город ---------- */
  build() {
    const F = this.F = { panel: Gfx.facade('panel'), glass: Gfx.facade('glass'), brick: Gfx.facade('brick') }, B = { panel: new Batch(), glass: new Batch(), brick: new Batch(), solid: new Batch(), flat: new Batch() }, S = B.solid, G = B.flat;
    const rnd = seeded(4242), rr = (a, b) => a + rnd() * (b - a), pick = a => a[rnd() * a.length | 0], trees = [];
    const wall = (x, z, w, d, h = 9) => this.cols.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2, h]);
    const bld = (kind, x, z, w, d, h, col, roof) => { B[kind].box(x, .15, z, w, h, d, col, kind === 'glass' ? 3.4 : 3.1); S.box(x, h + .15, z, w + .5, .5, d + .5, roof || shade('#b9b2a6', -.15)); S.box(x + w * .2, h + .6, z, 2.4, 1.4, 2.4, '#98958e'); wall(x, z, w, d, h); };
    const tree = (x, z, s = 1) => { trees.push([x, z, s * rr(.85, 1.25)]); this.cols.push([x - .3, x + .3, z - .3, z + .3, 1]); };
    const bushes = [], bush = (x, z) => bushes.push([x, z, rr(.8, 1.3)]), porch = (x, z) => { S.box(x, .15, z + .1, 2, 2.5, .2, '#6b4a36'); S.box(x, 2.7, z + .7, 3, .18, 1.6, '#8c8a84'); S.box(x, .15, z + .9, 3, .14, 1.8, '#a9a49a'); }, bench = (x, z) => { S.box(x, .5, z, 2, .08, .5, '#b0683f'); S.box(x, .75, z - .25, 2, .4, .06, '#b0683f'); for (const e of [-.8, .8]) S.box(x + e, .15, z, .1, .36, .4, '#4c5157'); };
    const lamp = (x, z) => { S.box(x, 0, z, .16, 5.4, .16, '#4c5157'); S.box(x, 5.4, z, .3, .12, 1.3, '#4c5157'); this.lamps.push([x, 5.3, z]); this.cols.push([x - .15, x + .15, z - .15, z + .15, .9]); }; this.lamps = [];
    const lines = (x, z, n, dir = 1) => { for (let i = 0; i <= n; i++) G.box(x + i * 3.2, .16, z, .13, .012, 5.2, '#f4f1e6'); };
    // земля, дороги, вода
    G.box(0, -.2, -8, 620, .2, 560, '#5c6064'); G.box(0, -.18, -330, 700, .25, 220, '#87a765'); G.box(-385, -.18, 0, 240, .25, 640, '#87a765'); G.box(385, -.18, 0, 240, .25, 640, '#87a765');
    G.box(0, 0, roadZ(6) + 20, 560, .16, 18, '#d9cbb2'); for (let x = -250; x <= 250; x += 4) S.box(x, .16, roadZ(6) + 28.6, .12, 1, .12, '#e9e4d8'); S.box(0, 1.1, roadZ(6) + 28.6, 504, .1, .16, '#e9e4d8'); this.cols.push([-300, 300, roadZ(6) + 28.3, roadZ(6) + 60, 1]);
    for (let i = 0; i < 8; i++) for (let z = roadZ(0); z < roadZ(6); z += 7) if (Math.abs((z - roadZ(0)) % PX - PX / 2) < 24) G.box(roadX(i), .005, z, .16, .02, 3.2, '#f4f1e6');
    for (let j = 0; j < 7; j++) for (let x = roadX(0); x < roadX(7); x += 7) if (Math.abs((x - roadX(0)) % PX - PX / 2) < 24) G.box(x, .005, roadZ(j), 3.2, .02, .16, '#f4f1e6');
    for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) for (let k = -3; k <= 3; k++) { G.box(roadX(i) + k * 1.9, .005, roadZ(j) + 10.5, .9, .02, 3, '#f4f1e6'); G.box(roadX(i) + 10.5, .005, roadZ(j) + k * 1.9, 3, .02, .9, '#f4f1e6'); }
    const tufts = (x, z, t, meet) => { const L = []; for (let i = 0; i < 3600; i++) { const a = rr(-25, 25), b = rr(-25, 25); if (meet && b > 4 || t === 'P' && (Math.abs(a) < 2.3 || Math.abs(b) < 2.3 || Math.abs(a) < 3.4 && Math.abs(b) < 3.4)) continue; L.push([x + a, z + b]); } this.green.push(L); };
    const poiAt = {}; POIS.forEach(p => { poiAt[p.c + ',' + p.r] = p; }); const meetAt = new Set(PLACES.map(p => p.c + ',' + p.r));
    CITY.forEach((row, r) => [...row].forEach((t, c) => {
      const x = cellX(c), z = cellZ(r), poi = poiAt[c + ',' + r], meet = meetAt.has(c + ',' + r), green = 'SHPY'.includes(t);
      G.box(x, 0, z, 58, .15, 58, '#c9c2b4'); G.box(x, .02, z, 51, .15, 51, t === 'P' ? '#7fa65a' : green ? '#8fae66' : t === 'L' ? '#ddd0b8' : t === 'G' || t === 'W' ? '#8c8a84' : '#b5b0a6');
      for (const [a, b] of [[-26.5, -26.5], [26.5, -26.5], [-26.5, 26.5], [26.5, 26.5], [0, 27.5]]) lamp(x + a, z + b);
      if (green) tufts(x, z, t, poi || meet);
      if (poi || meet) G.box(x, .04, z + 15, 49, .15, 21, '#777a7d');
      if (poi) return this.poiBlock(poi, x, z, t, { bld, S, G, wall, tree, lines, rr, pick });
      if (t === 'P') { for (let i = 0; i < 26; i++) { const a = rr(-23, 23), b = rr(-23, 23); if (Math.abs(a) > 3.5 && Math.abs(b) > 3.5) tree(x + a, z + b, 1.15); } G.box(x, .06, z, 50, .15, 4, '#d9cbb2'); G.box(x, .06, z, 4, .15, 50, '#d9cbb2'); S.box(x, .15, z, 6, .6, 6, '#c9c2b4'); S.box(x, .7, z, 5, .1, 5, '#5fa9c4'); wall(x, z, 6, 6, 1); for (const e of [-8, 8]) { bench(x + e, z - 2.6); bench(x + 2.8, z + e); } for (let i = 0; i < 16; i++) bush(x + (i % 2 ? 3 : -3), z - 24 + i * 3 + (Math.abs(i - 8) < 2 ? 9 : 0)); return; }
      if (t === 'S') { const spots = meet ? [[-15, -14], [13, -14]] : [[-15, -15], [13, -15], [-15, 14], [13, 14]]; for (const [a, b] of spots) this.house(x + a, z + b, B, wall, pick(['#f1e4cf', '#e3b99a', '#cfd9dc', '#ead7a4', '#d79f83']), pick(['#a8452f', '#7a4a3a', '#59666e'])); for (let i = 0; i < 7; i++) tree(x + rr(-25, 25), z + pick(meet ? [-25, -2, 1] : [-25, 0, 1, 25]), .85); if (meet) lines(x + 3, z + 17, 5); return; }
      if (t === 'H' || t === 'Y') { const col = pick(['#efe2cd', '#e4c9ae', '#d5dce0', '#f0d9a6']); for (const a of [-14, 0, 14]) porch(x + a, z - 12); for (let i = 0; i < 9; i++) bush(x - 20 + i * 5 + (i % 3 === 1 ? 1.4 : 0), z - 11); bld('panel', x, z - 18, 46, 12, pick([15.5, 18.6, 27.900]), col); if (!meet) { bld('panel', x - 17, z + 10, 12, 30, pick([15.5, 15.5, 21.7]), pick(['#efe2cd', '#d5dce0', '#e7b99b'])); for (let i = 0; i < 6; i++) tree(x + rr(-6, 24), z + rr(-6, 24)); } else { lines(x + 3, z + 17, 5); for (let i = 0; i < 6; i++) tree(x + rr(-24, 24), z + rr(-8, 1)); }
        S.box(x - 18, .15, z + (meet ? 0 : 27 - 40), 3.4, .5, .3, '#b0683f'); return; }
      if (t === 'K') { bld('brick', x, z - 20, 40, 9, 6.2, '#e9d9c1'); for (const q of [-4, 17]) lines(x - 21, z + q, 13); for (let i = 0; i < 9; i++) this.parked.push([x - 19.4 + i * 3.2, z - 4, 0]); S.box(x - 24.5, .15, z + 24, .3, 4, .3, '#3f7fb8'); S.box(x - 24.5, 3.4, z + 24, 1.8, 1.8, .2, '#2f6fae'); return; }
      if (t === 'G') { for (const q of [-22, -6]) for (let i = 0; i < 9; i++) { S.box(x - 21 + i * 5.2, .15, z + q, 5, 3.1, 7, pick(['#a9a39a', '#b8b0a2', '#9aa0a3'])); S.box(x - 21 + i * 5.2, .15, z + q + 3.55, 3.9, 2.5, .12, pick(['#7a4a3a', '#4f6b5c', '#5b6a78', '#8b5a3a'])); } wall(x - .2, z - 22, 47, 7, 3); wall(x - .2, z - 6, 47, 7, 3); return; }
      if (t === 'W') { for (const a of [-13, 13]) { S.box(x + a, .15, z - 10, 23, 8, 30, pick(['#c4c8ca', '#9fb4c0', '#c9b79d'])); S.roof(x + a, 8.15, z - 10, 24, 2.4, 31, '#7d868b'); wall(x + a, z - 10, 23, 30, 8); S.box(x + a, .15, z + 5.1, 8, 5, .2, '#6a7378'); } for (let i = 0; i < 5; i++) { S.box(x - 18 + i * 9, .15, z + 20, 7.5, 2.6, 2.6, pick(['#c0492f', '#3f7fb8', '#d9a53a', '#5c7f63'])); wall(x - 18 + i * 9, z + 20, 7.5, 2.6, 2); } return; }
      if (t === 'L') { const h = pick([24, 31, 17]); bld('glass', x - 13, z - 12, 20, 20, h, '#dff0f3', '#e9e4d8'); if (!meet) bld('brick', x + 14, z - 14, 18, 16, 12.4, '#f3e8d6'); else lines(x + 3, z + 17, 5); for (let i = 0; i < 6; i++) tree(x - 22 + i * 9, z + 25, .9); return; }
      // центр, деловой квартал, рынок, авто
      const tall = t === 'O' ? [34, 44, 51] : t === 'C' ? [18.6, 21.7, 27.900] : [6.2, 9.3];
      bld(t === 'O' ? 'glass' : pick(['brick', 'glass', 'brick']), x - 14, z - 14, 20, 20, pick(tall), pick(['#f3e8d6', '#e7c3a3', '#d8e6ea', '#f0dcae'])); bld('brick', x + 13, z - 15, 22, 18, pick(tall) * .8, pick(['#efe0c8', '#dca98b', '#cfd9dc']));
      bld(t === 'O' ? 'glass' : 'brick', x - 12, z + 15, 24, 16, pick(tall) * .7, pick(['#f3e8d6', '#dba489', '#d9e3e6'])); S.box(x + 14, .15, z + 14, 9, .6, 9, '#b0683f'); for (let i = 0; i < 4; i++) tree(x + 9 + (i % 2) * 10, z + 9 + (i >> 1) * 10, .9);
    }));
    for (const k in B) { const m = B[k].mesh(F[k] || (k === 'flat' ? Gfx.ground() : Gfx.ao(new THREE.MeshLambertMaterial({ vertexColors: true })))); if (k === 'flat') m.castShadow = false; this.sc.add(m); }
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(900, 260), Gfx.water()); this.water.rotation.x = -Math.PI / 2; this.water.position.set(0, -.12, roadZ(6) + 159); this.sc.add(this.water); // море начинается за набережной
    // деревья и фонари
    const n = trees.length, tk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .22, 2, 5), new THREE.MeshLambertMaterial({ color: 0x7a5a3e }), n); this.leaf = Gfx.leaf();
    const cr = new THREE.InstancedMesh(Gfx.crown(), this.leaf, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
    trees.forEach(([x, z, s], i) => { tk.setMatrixAt(i, M.compose(new THREE.Vector3(x, 1.1, z), Q, new THREE.Vector3(s, 1.1, s))); Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 2.4); cr.setMatrixAt(i, M.compose(new THREE.Vector3(x, 2.9 * s, z), Q, new THREE.Vector3(s, s, s))); Q.identity(); }); tk.castShadow = cr.castShadow = cr.receiveShadow = true; this.sc.add(tk, cr);
    const bm = new THREE.InstancedMesh(Gfx.crown().scale(.42, .42, .42), this.leaf, bushes.length); bushes.forEach(([x, z, k], i) => bm.setMatrixAt(i, M.compose(new THREE.Vector3(x, .5, z), Q, new THREE.Vector3(k * 1.3, k * .8, k)))); bm.castShadow = bm.receiveShadow = true; this.sc.add(bm);
    this.bulb = new THREE.MeshBasicMaterial({ color: 0xfff1cc }); const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(.24, .08, 1), this.bulb, this.lamps.length); this.lamps.forEach(([x, y, z], i) => lm.setMatrixAt(i, M.makeTranslation(x, y, z))); this.sc.add(lm);
    const glow = document.createElement('canvas'); glow.width = glow.height = 64; const gg = glow.getContext('2d'), gr = gg.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, '#ffd99088'); gr.addColorStop(1, '#ffd99000'); gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64);
    this.pool = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glow), transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }); const pg = new THREE.PlaneGeometry(13, 13); pg.rotateX(-Math.PI / 2); const pools = this.lamps.concat(POIS.flatMap(p => [[p.x - 5, 0, p.z], [p.x + 5, 0, p.z]]), this.stalls.map(q => [q.x, 0, q.z + 2])), pm = new THREE.InstancedMesh(pg, this.pool, pools.length); pools.forEach(([x, , z], i) => pm.setMatrixAt(i, M.makeTranslation(x, .24, z))); this.sc.add(pm);
    this.grassy = Gfx.grass(this.green); this.grassy.forEach(o => this.sc.add(o)); this.green = null;
    // припаркованные машины
    this.parked.forEach(([x, z, r], i) => { if (i % 4 === 3) return; const o = this.makeCar(['hatch', 'sedan', 'suv', 'wagon'][i % 4], PAINT[(i * 5) % 8], 0, null, 1); this.lot.push(o); o.position.set(x + 1.6, .2, z); o.rotation.y = r + (i % 2 ? Math.PI : 0); this.sc.add(o); this.cols.push([x + .6, x + 2.6, z - 2.2, z + 2.2, 1.4]); });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xff5a36, transparent: true, opacity: .32, side: THREE.DoubleSide, depthWrite: false })); this.beam.visible = false; this.sc.add(this.beam);
  },
  parked: [], lot: [], grassy: [], green: [],
  house(x, z, B, wall, col, roof) { B.brick.box(x, .15, z, 11, 5.2, 9, col, 3); B.solid.roof(x, 5.3, z, 12.4, 3, 10.6, roof); wall(x, z, 11, 9, 6); B.solid.box(x + 2.6, .15, z + 4.6, 1.3, 2.3, .15, '#6b4330'); B.solid.box(x + 2.6, .15, z + 5.3, 2.6, .25, 1.6, '#b9b2a6'); B.solid.box(x - 3.4, 6.4, z - 1.5, .9, 2.6, .9, '#a65f45'); },
  poiBlock(p, x, z, t, { bld, S, G, wall, tree, lines, rr, pick }) {
    const big = { mall: ['glass', 46, 24, 14, '#f7ead2'], bank: ['brick', 36, 22, 18.6, '#efe3cc'], office: ['glass', 34, 22, 48, '#d5ebf0'], auction: ['brick', 34, 22, 12.4, '#d99b7c'], home: ['panel', 46, 14, 27.900, '#f0dcae'], market: ['brick', 44, 14, 6.2, '#f0cf8a'], pawn: ['brick', 24, 16, 6.2, '#f0b95a'], fix: ['brick', 24, 16, 6.2, '#a9cbd6'], sto: ['brick', 38, 18, 6.2, '#cfd6d8'], dealer: ['glass', 44, 20, 8, '#e6f2f4'], salon: ['glass', 44, 20, 8, '#f4ead8'], garage: ['brick', 44, 12, 3.4, '#b8b0a2'], ware: ['brick', 44, 22, 9.3, '#c4c8ca'], shop1: ['brick', 30, 18, 12.4, '#ecc3a0'], shop2: ['brick', 30, 18, 9.3, '#dfe6c9'], shop3: ['glass', 32, 18, 12.400, '#f3e8d6'] }[p.id];
    const [k, w, d, h, col] = big, zc = z - 25 + d / 2, zf = zc + d / 2; bld(k, x, zc, w, d, h, col);
    // вход, козырёк, вывеска
    S.box(x, .15, zf + .1, 4.4, 3, .25, '#2b3f4a'); S.box(x, 3.2, zf + 1.2, 8, .3, 2.6, '#d8402b'); p.z = zf + 3.2; p.x = x;
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#d8402b'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#fff8e8'; g.font = '700 62px "Dela Gothic One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.sign, 256, 52, 480);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); m.position.set(x, Math.min(h - 1.2, 5.2), zf + .35); if (h < 4) m.position.y = 4.8; this.sc.add(m);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.5, 32), this.ringMat = this.ringMat || new THREE.MeshBasicMaterial({ color: 0xff5a36, transparent: true, opacity: .85, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, .26, p.z); this.sc.add(ring);
    for (const s of [-1, 1]) tree(x + s * 23, zf + 5, .9); lines(x - 21, z + 18, 4); lines(x + (p.id === 'market' ? 14 : 5), z + 18, 4);
    if (['sto', 'dealer', 'salon'].includes(p.id)) for (let i = 0; i < 4; i++) this.parked.push([x - 21 + i * 3.2, z + 18, 0], [x + 5 + i * 3.2, z + 18, 0]);
    if (p.id === 'dealer') { p.x += 0; } if (p.id === 'sto') for (const a of [-12, 12]) S.box(x + a, .15, zf + .1, 7, 4.4, .2, '#5b6a78');
    if (p.id === 'market') for (let i = 0; i < 7; i++) { const a = x - 21 + i * 6 + (i > 3 ? 0 : 0), b = z - 1 + (i % 2) * 4.5; if (Math.abs(a - x) < 4) continue; S.box(a, .15, b, 3.2, .95, 1.3, '#b0683f'); for (const e of [-1.5, 1.5]) S.box(a + e, .15, b - .6, .1, 2.6, .1, '#5a5d63'); S.roof(a, 2.7, b - .1, 3.7, .7, 2.8, ['#d8402b', '#3f7fb8', '#e0a72c', '#2f6b52'][i % 4]); wall(a, b, 3.2, 1.3, 1); for (let q = 0; q < 9; q++) { const X = a - 1.3 + (q % 5) * .65 + (q > 4 ? .3 : 0), Z = b + (q > 4 ? .28 : -.18), k = (q + i) % 4; k === 0 ? (S.box(X, 1.1, Z, .42, .03, .3, '#30343a'), S.box(X, 1.12, Z - .16, .42, .28, .03, '#2f8aa3')) : k === 1 ? S.box(X, 1.1, Z, .3, .22, .24, ['#f3f1ea', '#e0a72c', '#d8402b'][q % 3]) : (S.box(X - .1, 1.1, Z, .13, .03, .26, '#1c1f24'), S.box(X + .1, 1.1, Z, .13, .03, .26, ['#3f7fb8', '#f3f1ea', '#2f6b52'][q % 3])); } this.stalls.push({ x: a, z: b - 1.3 }); }
  },

  /* ---------- машины, мотоциклы, люди ---------- */
  mats: {}, mat(c, o = {}) { const k = c + JSON.stringify(o); return this.mats[k] = this.mats[k] || new THREE.MeshStandardMaterial({ color: c, roughness: .42, metalness: .15, ...o }); },
  geo: {}, bx(w, h, d) { const k = [w, h, d].join(); return this.geo[k] = this.geo[k] || new THREE.BoxGeometry(w, h, d); },
  add(g, geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; },
  dims: { sedan: [4.5, 1.8, 1.42, .3, -1.35, 1], hatch: [3.9, 1.72, 1.48, .45, -1.7, 1], wagon: [4.6, 1.8, 1.48, .5, -2.05, 1], suv: [4.6, 1.95, 1.78, .55, -2, 1.18], coupe: [4.4, 1.9, 1.22, .15, -1.55, .92] }, // длина, ширина, высота, лобовое, заднее стекло, масштаб колёс
  makeCar(type, color, full, item, solid) {
    const g = new THREE.Group(), [L, W, H, zw, zr, ws] = this.dims[type], paint = this.mat(color, { roughness: .24, metalness: .3 }), glass = this.mat('#16242d', { roughness: .05, metalness: .75 }), dark = this.mat('#1b1d20', { roughness: .8 }), up = H > 1.6 ? .22 : 0, belt = .94 + up, R0 = .34 * ws, wb = L * .31, w0 = up * .6;
    const key = type + (full ? 1 : 0);
    if (!this.geo['b' + type]) {
      const s = new THREE.Shape(), y0 = .27 + w0, a = R0 + .08; s.moveTo(-L / 2 + .05, y0); s.lineTo(-wb - a, y0); s.absarc(-wb, R0 + .02, a, Math.PI, 0, true); s.lineTo(wb - a, y0); s.absarc(wb, R0 + .02, a, Math.PI, 0, true); s.lineTo(L / 2 - .05, y0); s.quadraticCurveTo(L / 2 + .02, .55 + w0, L / 2 - .08, .74 + w0); s.lineTo(zw + .55, belt - .06); s.lineTo(zw + .4, belt); s.lineTo(zr, belt + .02); s.lineTo(-L / 2 + .06, belt - (type === 'sedan' ? .04 : 0)); s.quadraticCurveTo(-L / 2 - .02, .6, -L / 2 + .05, y0);
      const e = new THREE.ExtrudeGeometry(s, { depth: W - .16, bevelEnabled: true, bevelSize: .06, bevelThickness: .08, bevelSegments: 2, curveSegments: 8 }); e.rotateY(-Math.PI / 2); e.translate((W - .16) / 2, 0, 0); this.geo['b' + type] = e;
      const c = new THREE.Shape(), rt = type === 'sedan' ? .5 : type === 'coupe' ? .85 : .3; c.moveTo(zr + .02, belt - .02); c.lineTo(zr + rt, H); c.lineTo(zw - .5, H); c.lineTo(zw + .48, belt - .02);
      const q = new THREE.ExtrudeGeometry(c, { depth: W - .42, bevelEnabled: true, bevelSize: .05, bevelThickness: .08, bevelSegments: 2 }); q.rotateY(-Math.PI / 2); q.translate((W - .42) / 2, 0, 0); this.geo['c' + type] = q; this.geo['r' + type] = [zr + rt, zw - .5];
      this.geo['w' + type] = new THREE.CylinderGeometry(R0, R0, .22, 18).rotateZ(Math.PI / 2); this.geo['i' + type] = new THREE.CylinderGeometry(R0 * .64, R0 * .64, .225, 20).rotateZ(Math.PI / 2);
    }
    const body = this.add(g, this.geo['b' + type], paint, 0, 0, 0); this.add(g, this.geo['c' + type], glass, 0, 0, 0);
    const [r0, r1] = this.geo['r' + type]; this.add(g, this.bx(W - .4, .06, r1 - r0 + .12), paint, 0, H + .05, (r0 + r1) / 2);
    g.wheels = []; for (const sx of [-1, 1]) for (const sz of [1, -1]) { const p = new THREE.Group(); p.position.set(sx * (W / 2 - .12), R0, sz * wb); const k = new THREE.Group(); p.add(k); this.add(k, this.geo['w' + type], dark, 0, 0, 0); this.add(k, this.geo['i' + type], this.mat('#2a2d31', { roughness: .5 }), 0, 0, 0); for (let q = 0; q < 5; q++) this.add(k, this.bx(.245, R0 * .6, .055), this.mat('#d3d7db', { metalness: .85, roughness: .25 }), 0, Math.cos(q * 1.2566) * R0 * .32, Math.sin(q * 1.2566) * R0 * .32).rotation.x = q * 1.2566; this.add(k, this.bx(.25, .1, .1), this.mat('#d3d7db', { metalness: .85, roughness: .25 }), 0, 0, 0); g.add(p); g.wheels.push([p, k, sz > 0]); }
    const lf = this.mat('#fff6d8', { emissive: '#fff0c0', emissiveIntensity: .6 }), lr = this.mat('#c62a1c', { emissive: '#ff2a12', emissiveIntensity: .35 });
    for (const s of [-1, 1]) { this.add(g, this.bx(.36, .13, .1), lf, s * (W / 2 - .28), .67 + w0, L / 2 - .005); this.add(g, this.bx(.34, .13, .1), lr, s * (W / 2 - .28), .76 + w0, -L / 2 - .012); }
    this.add(g, this.bx(W * .46, .13, .08), dark, 0, .66 + w0, L / 2 - .005); for (const s of [-1, 1]) this.add(g, this.bx(W - .1, .15, .16), dark, 0, .4 + w0, s * (L / 2 + .0)); this.add(g, this.bx(.5, .12, .04), this.mat('#f3f1ea'), 0, .42 + w0, L / 2 + .085); this.add(g, this.bx(.5, .12, .04), this.mat('#f3f1ea'), 0, .58 + w0, -L / 2 - .05);
    if (!full) { g.len = L; const W2 = g.wheels.map(w => w[0]); if (solid) { g.updateMatrixWorld(true); const all = []; g.traverse(o => { if (o.isMesh) all.push(o); }); const m = new THREE.Mesh(Gfx.fuse(all), Gfx.one); g.clear(); m.castShadow = m.receiveShadow = true; g.add(m); return g; } Gfx.bake(g, W2); for (const [, k] of g.wheels) { const c = this.geo['fw' + type] = this.geo['fw' + type] || (k.updateMatrixWorld(true), Gfx.fuse(k.children.slice(), k.matrixWorld.clone().invert())), m = new THREE.Mesh(c, Gfx.one); k.clear(); m.castShadow = true; k.add(m); } Gfx.beamOn(g); return g; }
    // подвижные части и начинка
    const hinge = (x, y, z) => { const h = new THREE.Group(); h.position.set(x, y, z); g.add(h); return h; }, z1 = zw + .5, z2 = L / 2 - .12, hl = z2 - z1, drop = belt - .78 - w0;
    const tilt = Math.atan2(drop, hl); g.hood = hinge(0, belt + .015, z1); const hp = this.add(g.hood, this.bx(W - .2, .045, hl), paint, 0, -drop / 2 + .02, hl / 2); hp.rotation.x = tilt;
    g.bay = new THREE.Group(); g.add(g.bay); g.bay.visible = false; const bay = this.add(g.bay, this.bx(W - .36, .02, hl - .12), dark, 0, belt - drop / 2 + .02, z1 + hl / 2); bay.rotation.x = tilt;
    this.add(g.bay, this.bx(.62, .16, .5), this.mat('#6c7177', { metalness: .5 }), .05, belt - drop / 2 + .06, z1 + hl * .5); this.add(g.bay, this.bx(.4, .05, .3), this.mat('#b23a28'), .05, belt - drop / 2 + .16, z1 + hl * .5); this.add(g.bay, this.bx(.3, .15, .2), this.mat('#23405a'), -W * .32, belt - drop / 2 + .05, z1 + hl * .45); this.add(g.bay, this.bx(.2, .13, .3), this.mat('#d9dcd6'), W * .34, belt - drop / 2 + .05, z1 + hl * .4);
    if (item?.faults.some(f => f.f === 'engine')) for (let i = 0; i < 3; i++) this.add(g.bay, this.bx(.2 - i * .04, .012, .16), this.mat('#0b0705', { roughness: .1 }), -.2 + i * .24, belt - drop / 2 + .15 - i * .02, z1 + hl * (.62 + i * .06)); // масло
    const boot = type === 'sedan' || type === 'coupe';
    if (boot) { const bl = zr - (-L / 2) - .1; g.trunk = hinge(0, belt + .03, zr - .02); this.add(g.trunk, this.bx(W - .24, .045, bl), paint, 0, 0, -bl / 2); g.trunkA = 1.1; } else { g.trunk = hinge(0, H + .03, zr + .3); const th = H - .62 - w0, a = this.add(g.trunk, this.bx(W - .3, th * .52, .05), paint, 0, -th * .74, -.34 - (type === 'hatch' ? 0 : .02)), b = this.add(g.trunk, this.bx(W - .36, th * .46, .05), glass, 0, -th * .24, -.2); b.rotation.x = .5; g.trunkA = 1.35; }
    g.cargo = this.add(g, this.bx(W - .4, .04, .7), dark, 0, belt + .035, -L / 2 + (boot ? .45 : .4)); g.cargo.visible = false;
    g.doors = []; const dl = 1.05, dz = zw + .28;
    for (const s of [-1, 1]) { const dr = hinge(s * (W / 2 + .005), 0, dz), bad = s > 0 && item?.faults.some(f => f.f === 'body'); this.add(dr, this.bx(.05, belt - .4 - w0, dl), bad ? this.mat(shade(color, color === '#23262b' ? .16 : -.2), { roughness: .75 }) : paint, 0, (belt + .4 + w0) / 2, -dl / 2); this.add(dr, this.bx(.06, .03, .16), this.mat('#c3c7cc'), s * .02, belt - .14, -dl + .16); this.add(dr, this.bx(.1, .12, .06), paint, s * .1, belt + .06, -.08); g.doors.push([dr, s]);
      const hole = this.add(g, this.bx(.03, belt - .46 - w0, dl - .06), dark, s * (W / 2 - .02), (belt + .42 + w0) / 2, dz - dl / 2); hole.visible = false; const seat = this.add(g, this.bx(.05, .3, .46), this.mat('#8a6a4c'), s * (W / 2 - .015), .55 + w0, dz - dl * .62); seat.visible = false; dr.hole = [hole, seat]; }
    if (item) { // износ
      const rust = this.mat('#8b4a22', { roughness: 1 }), r = seeded(parseInt(item.id.slice(1, 6), 36) || 9);
      if (item.cond < 72) for (let i = 0; i < Math.min(9, (72 - item.cond) / 4); i++) this.add(g, this.bx(.03, .05 + r() * .12, .12 + r() * .3), rust, (r() < .5 ? -1 : 1) * (W / 2 + .025), .36 + w0 + r() * .22, (r() - .5) * L * .72);
      if (item.hist.some(h => h.h === 'crash')) { g.hood.rotation.z = .03; g.hood.position.x = .035; } if (item.faults.some(f => f.f === 'tires')) g.wheels.forEach(w => w[1].children[0].scale.set(1, .95, .95)); if (item.faults.some(f => f.f === 'susp')) { body.parent.children.forEach(o => { if (!g.wheels.some(w => w[0] === o)) o.position.y -= .05; }); }
    }
    Gfx.beamOn(g); g.traverse(o => { if (o.isMesh && o !== g.lamp) o.receiveShadow = true; }); g.open = { hood: 0, trunk: 0, doors: 0 }; g.at = { hood: 0, trunk: 0, doors: 0 }; g.len = L; return g;
  },
  makeMoto(type, color, item) {
    const g = new THREE.Group(), dark = this.mat('#1b1d20', { roughness: .8 }), paint = this.mat(color), steel = this.mat('#9ca1a8', { metalness: .6 }), kick = type === 'kick', R0 = kick ? .13 : type === 'scooter' ? .25 : .32, wb = kick ? .5 : .68;
    g.wheels = []; for (const s of [1, -1]) { const p = new THREE.Group(), k = new THREE.Group(); p.position.set(0, R0, s * wb); p.add(k); this.add(k, new THREE.TorusGeometry(R0 - .06, .065, 8, 20).rotateY(Math.PI / 2), dark, 0, 0, 0); this.add(k, new THREE.CylinderGeometry(R0 * .5, R0 * .5, .06, 8).rotateZ(Math.PI / 2), steel, 0, 0, 0); g.add(p); g.wheels.push([p, k, s > 0]); }
    const bar = (a, b, r, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = this.add(g, new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), m, ...A.clone().add(B).multiplyScalar(.5).toArray()); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return o; };
    if (kick) { this.add(g, this.bx(.17, .06, .95), paint, 0, .16, 0); bar([0, .16, .48], [0, 1.1, .36], .025, dark); bar([-.24, 1.1, .36], [.24, 1.1, .36], .022, dark); }
    else { bar([0, R0, wb], [0, .98, .36], .04, steel); bar([-.34, 1.02, .32], [.34, 1.02, .32], .022, dark); this.add(g, this.bx(.14, .14, .1), this.mat('#fff6d8', { emissive: '#fff0c0', emissiveIntensity: .6 }), 0, .88, .5); this.add(g, this.bx(.13, .07, .06), this.mat('#c62a1c'), 0, .72, -.82);
      if (type === 'scooter') { this.add(g, this.bx(.36, .55, .1), paint, 0, .6, .4).rotation.x = -.2; this.add(g, this.bx(.3, .08, .5), paint, 0, .3, .1); this.add(g, this.bx(.34, .4, .72), paint, 0, .52, -.42); this.add(g, this.bx(.28, .1, .66), dark, 0, .77, -.4); }
      else { this.add(g, this.bx(.3, .26, .5), paint, 0, .86, .1); this.add(g, this.bx(.26, .1, .7), dark, 0, .82, -.42); this.add(g, this.bx(.3, .34, .42), steel, 0, .46, .02); this.add(g, this.bx(.2, .16, .3), paint, 0, .86, -.76); bar([.17, .34, .1], [.17, .42, -.8], .05, steel); } }
    g.moto = 1; g.len = 1.8; g.open = {}; g.at = {}; return g;
  },
  makeVeh(it) { const m = MODEL[it.m], c = PAINT[it.color]; return isCar(m) ? this.makeCar(m.type, c, 1, it) : this.makeMoto(m.type, c, it); },
  makeMan(n) {
    const g = new THREE.Group(), k = n.look, M = (c) => this.mat(c, { roughness: .9, metalness: 0 }), sk = M(SKIN[k % 4]), cl = M(CLOTH[(k >> 4) % 8]), hr = M(HAIR[(k >> 2) % 6]), pn = M(['#2c3440', '#4a4038', '#5b6470', '#26282c'][(k >> 7) % 4]);
    const G = this.geo, V = (x, y) => new THREE.Vector2(x, y); if (!G.torso) {
      G.torso = new THREE.LatheGeometry([V(0, -.36), V(.19, -.36), V(.2, -.3), V(.185, -.1), V(.215, .12), V(.21, .2), V(.15, .27), V(.07, .3), V(0, .3)], 14).scale(1.08, 1, .68);
      G.head = new THREE.SphereGeometry(.125, 16, 12).scale(.92, 1.16, 1); G.neck = new THREE.CylinderGeometry(.055, .065, .12, 10); G.nose = new THREE.SphereGeometry(.024, 8, 6); G.hand = new THREE.SphereGeometry(.05, 8, 6).scale(.8, 1.2, 1).translate(0, -.62, .01); G.shoe = this.bx(.12, .09, .26).clone().translate(0, -.83, .05);
      G.limb = new THREE.CapsuleGeometry(.055, .5, 4, 10).translate(0, -.27, 0); G.leg = new THREE.CylinderGeometry(.095, .068, .82, 12).translate(0, -.4, 0); G.hair = new THREE.SphereGeometry(.138, 16, 10, 0, 7, 0, 1.7).scale(.95, 1.14, 1.04);
    }
    this.add(g, G.torso, cl, 0, 1.17, 0); this.add(g, G.neck, sk, 0, 1.5, 0); this.add(g, G.head, sk, 0, 1.65, 0); this.add(g, G.nose, sk, 0, 1.64, .125); const h = this.add(g, G.hair, hr, 0, 1.665, -.012); h.rotation.x = -.42; if (n.g === 'f') this.add(g, this.bx(.22, .28, .08), hr, 0, 1.53, -.1); else if (k % 5 === 0) this.add(g, this.bx(.3, .36, .13), pn, 0, 1.2, -.19);
    const sh = M('#24262a'); g.L = [[-.25, 1.38, G.limb, cl, -1, G.hand, sk, -.09], [.25, 1.38, G.limb, cl, 1, G.hand, sk, .09], [-.1, .86, G.leg, pn, 1, G.shoe, sh, 0], [.1, .86, G.leg, pn, -1, G.shoe, sh, 0]].map(([x, y, q, m, s, e, em, z]) => { const o = this.add(g, q, m, x, y, 0); this.add(o, e, em, 0, 0, 0); o.rotation.z = z; o.s = s; return o; }); g.ph = Math.random() * 6;
    g.L = g.L.map(o => { o.updateMatrixWorld(true); const q = [], z = o.rotation.z; o.traverse(c => c.isMesh && q.push(c)); const m = new THREE.Mesh(Gfx.fuse(q, o.matrixWorld.clone().invert()), Gfx.one); m.position.copy(o.position); m.rotation.z = z; m.castShadow = true; m.s = o.s; g.remove(o); g.add(m); return m; }); Gfx.bake(g, g.L); return g;
  },
  stride(g, v, dt) { g.ph += v * dt * 2.7; const a = Math.min(.75, v * .22) * Math.sin(g.ph); g.L.forEach((o, i) => { o.rotation.x = a * o.s * (i < 2 ? .8 : 1); }); },

  life() {
    for (let i = 0; i < 13; i++) { const o = this.makeCar(['sedan', 'hatch', 'suv', 'wagon', 'coupe'][i % 5], PAINT[(i * 3 + 1) % 8], 0); const a = R.i(0, 6), b = R.i(0, 5), d = R.p([[1, 0], [-1, 0]]); this.sc.add(o); const T = { o, i: a, j: b, d, x: 0, z: 0, r: 0, v: 0, max: R.f(7.5, 11), stuck: 0 }; T.x = roadX(a) + d[0] * R.f(6, 40); T.z = roadZ(b) + d[0] * 3.4; T.r = Math.atan2(d[0], d[1]); this.nextNode(T); this.traffic.push(T); }
    for (let i = 0; i < 24; i++) { const o = this.makeMan({ look: R.i(0, 9999), g: R.c(.5) ? 'm' : 'f' }); this.sc.add(o); this.peds.push({ o, c: R.i(0, 6), r: R.i(0, 5), s: Math.random() * 4, d: R.c(.5) ? 1 : -1, v: R.f(1, 1.7), wait: 0 }); }
    this.man = this.makeMan({ look: 1 + 16 * 0, g: 'm' }); this.sc.add(this.man);
    this.stallMen = this.stalls.map((s, i) => { const o = this.makeMan({ look: 731 * (i + 3), g: i % 3 ? 'm' : 'f' }); o.position.set(s.x, .2, s.z); this.sc.add(o); return o; });
  },
  nextNode(T) { // правостороннее движение: полоса справа по ходу
    const ni = T.i + T.d[0], nj = T.j + T.d[1], opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(q => !(q[0] === -T.d[0] && q[1] === -T.d[1]) && ni + q[0] >= 0 && ni + q[0] <= 7 && nj + q[1] >= 0 && nj + q[1] <= 6);
    T.i = clamp(ni, 0, 7); T.j = clamp(nj, 0, 6); T.nd = R.p(opts.length ? opts : [[-T.d[0], -T.d[1]]]);
    T.tx = roadX(T.i) - T.d[1] * 3.4 - T.nd[1] * 0 - T.d[0] * 5; T.tz = roadZ(T.j) + T.d[0] * 3.4 - T.d[1] * 5; T.leg = 0;
  },
  drive(T, dt) {
    const ang = Math.atan2(T.tx - T.x, T.tz - T.z); let da = ang - T.r; da = Math.atan2(Math.sin(da), Math.cos(da)); T.r += clamp(da, -2.4 * dt, 2.4 * dt) * (T.v > .3 ? 1 : 0);
    const fx = Math.sin(T.r), fz = Math.cos(T.r); let lim = T.max * (Math.abs(da) > .4 ? .55 : 1);
    const see = (x, z, r) => { const dx = x - T.x, dz = z - T.z, a = dx * fx + dz * fz, s = Math.abs(dx * fz - dz * fx); if (a > 0 && a < 9 && s < r) lim = Math.min(lim, Math.max(0, (a - 5) * 2)); };
    if (T.stuck < 5) { see(this.P.x, this.P.z, this.car ? 1.9 : 1.6); for (const o of this.traffic) if (o !== T) see(o.x, o.z, 1.8); for (const k in this.actors) { const v = this.actors[k].V; if (v?.path?.length) see(v.x, v.z, 1.8); } }
    T.stuck = lim < .5 ? T.stuck + dt : T.stuck > 5 && T.stuck < 7 ? T.stuck + dt : 0; T.v += clamp(lim - T.v, -14 * dt, 5 * dt); T.x += fx * T.v * dt; T.z += fz * T.v * dt;
    if (Math.hypot(T.tx - T.x, T.tz - T.z) < 2.6) { if (T.leg === 0) { T.leg = 1; const o = T.d; T.d = T.nd; T.tx = roadX(T.i) - T.d[1] * 3.4 + T.d[0] * 6; T.tz = roadZ(T.j) + T.d[0] * 3.4 + T.d[1] * 6; } else this.nextNode(T); }
    if (Math.hypot(T.tx - T.x, T.tz - T.z) > 130) { T.x = T.tx; T.z = T.tz; }
    T.o.position.set(T.x, 0, T.z); T.o.rotation.y = T.r; this.roll(T.o, T.v, dt);
  },
  roll(o, v, dt, st) { for (const [p, k, f] of o.wheels) { k.rotation.x += v * dt / .34; if (st !== undefined && f) p.rotation.y = st; } },
  walkPed(p, dt) {
    if (p.wait > 0) { p.wait -= dt; this.stride(p.o, 0, dt); return; } if (R.c(dt * .012)) p.wait = R.f(2, 7);
    p.s = (p.s + p.d * p.v * dt / 53 + 4) % 4; const e = Math.floor(p.s), f = (p.s - e) * 53 - 26.5, X = cellX(p.c), Z = cellZ(p.r), k = 27.3 - .8; const [x, z, r] = [[f, -k, Math.PI / 2], [k, f, 0], [-f, k, -Math.PI / 2], [-k, -f, Math.PI]][e];
    const near = Math.hypot(X + x - this.P.x, Z + z - this.P.z) < 1.2 && !this.car; if (near) return this.stride(p.o, 0, dt);
    p.o.position.set(X + x, .18, Z + z); p.o.rotation.y = r + (p.d < 0 ? Math.PI : 0); this.stride(p.o, p.v, dt);
  },

  /* ---------- встречи ---------- */
  sync() {
    const S = Core.S, live = new Set();
    for (const m of S.meets) if (m.status === 'here') { live.add(m.id); if (!this.actors[m.id]) this.arrive(m); }
    for (const k in this.actors) if (!live.has(k) && !this.actors[k].bye) this.goAway(this.actors[k]);
    const st = S.listings.filter(l => l.stall); this.stallMen.forEach((o, i) => { o.visible = !!st[i]; });
  },
  arrive(m) {
    const c = Core.chat(m.chat), n = Core.npc(c), it = Core.chatItem(c), pl = PLACES.find(p => p.id === m.place), zr = roadZ(pl.r + 1), A = this.actors[m.id] = { m, c, n, pl, man: this.makeMan(n), bye: 0 }, veh = isVeh(MODEL[it.m]);
    A.man.visible = false; this.sc.add(A.man);
    const drives = veh && c.side === 'seller' || n.look % 3 > 0, o = c.side === 'seller' && veh ? this.makeVeh(it) : drives ? this.makeCar(['sedan', 'hatch', 'suv'][n.look % 3], PAINT[n.look % 8], 0) : null;
    if (o) { this.sc.add(o); A.V = { o, x: pl.x - 78, z: zr + 3.4, r: Math.PI / 2, v: 9, path: [[pl.x - 7, zr + 3.4], [pl.x - .5, zr - 3], [pl.x, pl.z + 5], [pl.x, pl.z]] }; A.V.item = c.side === 'seller' && veh; } else { A.man.visible = true; A.man.position.set(pl.x - 34, .2, pl.z + 9.5); A.go = [pl.x - 2.6, pl.z]; }
    if (Core.S.t > m.t + 2) { A.go = null; A.man.visible = true; A.man.position.set(pl.x - 2.6, .22, pl.z + .5); if (A.V) { A.V.path = []; A.V.x = pl.x; A.V.z = pl.z; A.V.r = Math.PI; A.V.v = 0; this.place(A.V); } }
    if (c.side === 'buyer' && veh && S_ride() !== c.item) { A.mine = this.makeVeh(it); A.mine.position.set(pl.x + 3.2, .22, pl.z); A.mine.rotation.y = Math.PI; this.sc.add(A.mine); }
  },
  place(V) { V.o.position.set(V.x, V.path.length > 2 ? 0 : .2, V.z); V.o.rotation.y = V.r; },
  goAway(A) {
    A.bye = 1; A.go = null; if (A.mine) { this.sc.remove(A.mine); A.mine = null; }
    const sold = A.V?.item && A.c.done; if (sold) { this.sc.remove(A.V.o); const id = A.c.item; if (Core.S.ride === id) { this.setRide(A.V.x, A.V.z, A.V.r); } A.V = null; }
    if (A.V) { A.man.visible = false; const zr = roadZ(A.pl.r + 1); A.V.path = [[A.pl.x, A.pl.z + 7], [A.pl.x + 3, zr - 1], [A.pl.x + 90, zr + 3.4]]; A.V.back = 1; A.V.r = 0; } else { A.man.visible = true; A.go = [A.pl.x + 34, A.pl.z + 10]; }
  },
  actor(A, dt) {
    const V = A.V;
    if (V?.path.length) {
      const [tx, tz] = V.path[0], d = Math.hypot(tx - V.x, tz - V.z), last = V.path.length === 1; let da = Math.atan2(tx - V.x, tz - V.z) - V.r; da = Math.atan2(Math.sin(da), Math.cos(da));
      V.r += clamp(da, -3 * dt, 3 * dt); const lim = last && !A.bye ? Math.min(4, d * 1.6 + .4) : V.path.length > 3 || A.bye && last ? 10 : 4.5; V.v += clamp(lim - V.v, -12 * dt, 6 * dt); V.x += Math.sin(V.r) * V.v * dt; V.z += Math.cos(V.r) * V.v * dt; this.roll(V.o, V.v, dt); this.place(V);
      if (d < (last && !A.bye ? .5 : 2.4)) { V.path.shift(); if (!V.path.length && !A.bye) { V.x = tx; V.z = tz; V.r = Math.PI; V.v = 0; this.place(V); Snd.door(); A.man.visible = true; A.man.position.set(V.x - 1.6, .22, V.z); A.go = [A.pl.x - 2.8, A.pl.z + .8]; } }
    }
    if (A.go) { const p = A.man.position, dx = A.go[0] - p.x, dz = A.go[1] - p.z, d = Math.hypot(dx, dz); if (d < .2) A.go = null; else { p.x += dx / d * 1.7 * dt; p.z += dz / d * 1.7 * dt; A.man.rotation.y = Math.atan2(dx, dz); this.stride(A.man, 1.7, dt); } }
    else if (A.man.visible) { let a = Math.atan2(this.P.x - A.man.position.x, this.P.z - A.man.position.z) - A.man.rotation.y; A.man.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 4); this.stride(A.man, 0, dt); A.man.L[1].rotation.x = -.1 + Math.sin(this.t * 2 + A.n.look) * .08; }
    if (A.bye && (V ? !V.path.length : !A.go)) { this.sc.remove(A.man); if (V) this.sc.remove(V.o); delete this.actors[A.m.id]; }
  },
  ready(A) { return !A.bye && !A.go && !(A.V?.path.length); },

  /* ---------- игрок ---------- */
  start() { // после новой игры или загрузки
    for (const k in this.actors) { const A = this.actors[k]; this.sc.remove(A.man); if (A.V) this.sc.remove(A.V.o); if (A.mine) this.sc.remove(A.mine); delete this.actors[k]; }
    if (this.test) this.endTest(); this.car = null; this.mode = 'play'; const S = Core.S, h = POIS[0]; this.P = { x: S.px ?? h.x + 2, z: S.pz ?? h.z + 9, r: S.pr ?? .75, v: 0 }; this.man.visible = true; this.cam.yaw = this.P.r; this.setRide(); this.near = null;
  },
  setRide(x, z, r) {
    const S = Core.S; if (this.ride) { this.sc.remove(this.ride); this.ride = null; } const it = S.ride && Core.item(S.ride); if (!it) { S.ride = null; if (this.car && !this.test) this.leave(1); return; }
    this.ride = this.makeVeh(it); this.ride.item = it; const h = POIS[0]; if (x === undefined && S.rx !== undefined && S.rid === it.id) { x = S.rx; z = S.rz; r = S.rr; } S.rid = it.id; this.ride.position.set(x ?? h.x - 7, .1, z ?? h.z + 11); this.ride.rotation.y = r ?? Math.PI; this.sc.add(this.ride); this.saveRide();
  },
  callRide() { const a = this.P.r + 1.57, x = this.P.x + Math.sin(a) * 2.6, z = this.P.z + Math.cos(a) * 2.6; this.setRide(x, z, this.P.r); },
  saveRide() { const S = Core.S, p = this.ride?.position; if (p) { S.rx = p.x; S.rz = p.z; S.rr = this.ride.rotation.y; } },
  enter(o, it, test) {
    this.car = o; this.test = test || null; const m = MODEL[it.m], h = {}; it.faults.forEach(f => { h[f.f] = f.sev; });
    const kick = m.type === 'kick', el = kick || m.brand === 'Tesla'; this.cs = { it, h, acc: kick ? 3 : clamp(3.2 + m.power / 38, 3.4, 15), max: kick ? 7.5 : clamp(15 + m.power * .075, 13, 46), moto: o.moto, t: 0, dist: 0, hard: 0, bad: 0, cut: 0 };
    this.P = { x: o.position.x, z: o.position.z, r: o.rotation.y, v: 0 }; this.man.visible = !!o.moto; for (const k in o.open || {}) o.open[k] = 0; this.cam.free = 0; Snd.door(); Snd.engineOn({ crank: !el, electric: el, weak: !!h.accum, knock: !!h.engine, g: .075 });
  },
  leave(quiet) {
    if (!this.car) return; const o = this.car; this.car = null; Snd.engineOff(); if (!quiet) Snd.door(); this.man.visible = true; this.P.v = 0; if (o === this.ride) this.saveRide();
    for (const s of [1.57, -1.57, Math.PI, 0]) { const x = o.position.x + Math.sin(this.P.r + s) * 1.9, z = o.position.z + Math.cos(this.P.r + s) * 1.9; if (!this.hit(x, z, .35)) { this.P.x = x; this.P.z = z; break; } }
  },
  toggleCar() { if (this.test) return; if (this.car) return this.leave(); if (this.ride && this.ride.position.distanceTo(this.man.position) < 5) this.enter(this.ride, this.ride.item); },
  go(x, z) { if (this.car) this.leave(1); this.P.x = x; this.P.z = z; this.P.r = Math.PI; this.cam.yaw = Math.PI; },
  nc() { const P = this.P; if (!this._nc || Math.abs(P.x - this._nx) > 5 || Math.abs(P.z - this._nz) > 5) { this._nx = P.x; this._nz = P.z; this._nc = this.cols.filter(c => c[1] > P.x - 30 && c[0] < P.x + 30 && c[3] > P.z - 30 && c[2] < P.z + 30); } return this._nc; },
  hit(x, z, r, h = .5) { for (const c of this.nc()) if (c[4] > h && x > c[0] - r && x < c[1] + r && z > c[2] - r && z < c[3] + r) return c; for (const k in this.actors) { const V = this.actors[k].V; if (V && V.o !== this.car && !V.path.length && Math.abs(x - V.x) < 1 + r && Math.abs(z - V.z) < V.o.len / 2 + r) return 1; } return null; },
  slide(P, nx, nz, r) { if (!this.hit(nx, P.z, r)) P.x = nx; if (!this.hit(P.x, nz, r)) P.z = nz; P.x = clamp(P.x, -285, 285); P.z = clamp(P.z, -250, 246); },
  axis() { const k = this.keys; return { x: clamp((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.joy.x, -1, 1), y: clamp((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + this.joy.y, -1, 1) }; },
  walk(dt, a) {
    const P = this.P, len = Math.hypot(a.x, a.y), run = this.keys.ShiftLeft || this.keys.ShiftRight || Math.hypot(this.joy.x, this.joy.y) > .92; let v = 0;
    if (len > .1) { const t = this.cam.yaw + Math.atan2(-a.x, a.y); let d = t - P.r; P.r += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 12); v = Math.min(1, len) * (run ? 9 : 4.6); this.slide(P, P.x + Math.sin(t) * v * dt, P.z + Math.cos(t) * v * dt, .35); this.st = (this.st || 0) + v * dt; if (this.st > (run ? 2.4 : 1.5)) { this.st = 0; Snd.step(); } }
    P.v = v; this.man.position.set(P.x, .19, P.z); this.man.rotation.set(0, P.r, 0); this.stride(this.man, v, dt);
  },
  ridePhys(dt, a) {
    const P = this.P, C = this.cs, h = C.h, o = this.car; C.t += dt; let acc = C.acc, max = C.max;
    if (h.engine) { acc *= 1 - .45 * h.engine; max *= .75; if (C.cut > 0) { C.cut -= dt; acc = 0; } else if (a.y > .3 && R.c(dt * .5)) C.cut = R.f(.25, .7); }
    if (h.gearbox && a.y > .2 && P.v > 4 && R.c(dt * .55)) { P.v *= .72; this.shake = .5; Snd.thud(.4); }
    const br = this.keys.Space || a.y < -.1;
    if (br && P.v > .4) { P.v = Math.max(0, P.v - (h.brakes ? 15 * (1 - .65 * h.brakes) : 17) * dt * (this.keys.Space ? 1.15 : 1)); if (P.v > 6) C.hard += dt; if (h.brakes && R.c(dt * 5)) Snd.tone(2300, 0, .16, 'sine', .035, 2100); }
    else if (a.y > .05) P.v += acc * a.y * dt * Math.max(0, 1 - Math.max(0, P.v) / max) * 1.25; else if (a.y < -.1) P.v = Math.max(-5, P.v - 5 * dt); else P.v *= 1 - .5 * dt;
    const grip = h.tires ? .68 : 1, st = a.x + (h.susp ? Math.sin(C.t * 1.3) * .13 * h.susp : 0) * Math.min(1, P.v / 8); C.st = (C.st || 0) + (st - (C.st || 0)) * Math.min(1, dt * 7);
    P.r -= C.st * grip * clamp(P.v / 6, -1, 1) * (2.1 - Math.min(1.35, Math.abs(P.v) / 24)) * dt;
    const fx = Math.sin(P.r), fz = Math.cos(P.r), nx = P.x + fx * P.v * dt, nz = P.z + fz * P.v * dt, e = o.len / 2 - .5; let c = 0; for (const s of [1, 0, -1]) if (this.hit(nx + fx * e * s, nz + fz * e * s, C.moto ? .4 : .85, .5)) c = 1;
    for (const T of this.traffic) if (Math.hypot(T.x - nx, T.z - nz) < 2.5) { c = 1; T.v = 0; if (Math.abs(P.v) > 5) Snd.horn(); }
    if (c) { if (Math.abs(P.v) > 4) { Snd.thud(.6); this.shake = .7; if (!this.test && Math.abs(P.v) > 11) { C.it.cond = Math.max(20, C.it.cond - 1); UI.toast('Удар. Состояние машины −1%', 'bad'); } } P.v *= -.25; } else { P.x = clamp(nx, -285, 285); P.z = clamp(nz, -250, 246); C.dist += Math.abs(P.v) * dt; if (C.it.km && !this.test) C.it.km += Math.abs(P.v) * dt / 1000; }
    const bump = h.susp ? Math.abs(Math.sin(C.t * 9)) * .07 * h.susp * Math.min(1, P.v / 7) : 0; if (bump > .05 && R.c(dt * 4)) Snd.thud(.12);
    o.position.set(P.x, .06 + bump, P.z); o.rotation.set(h.susp ? Math.sin(C.t * 7) * .02 * Math.min(1, P.v / 6) : 0, P.r, C.moto ? C.st * clamp(P.v / 14, 0, .5) : C.st * clamp(P.v / 200, 0, .05)); this.roll(o, P.v, dt, -C.st * .45);
    if (C.moto) { this.man.position.copy(o.position); this.man.position.y += o.position.y + (MODEL[C.it.m].type === 'kick' ? .1 : -.02); this.man.rotation.copy(o.rotation); this.man.L.forEach((l, i) => { l.rotation.x = i < 2 ? -1 : MODEL[C.it.m].type === 'kick' ? 0 : -1.15; }); }
    const g = Math.abs(P.v) / max; Snd.rev(C.cut > 0 ? .02 : .1 + (g * 3.2 % 1) * .55 + g * .3 + (a.y > 0 ? .1 : 0));
  },
  /* Тест-драйв: чужая машина, продавец рядом */
  testDrive(A, item, done) { this.stopView(); this.testBack = { x: A.V.x, z: A.V.z, r: A.V.r, done, A }; A.man.visible = false; this.enter(A.V.o, item, 1); },
  endTest() { const b = this.testBack, c = { ...this.cs }; Snd.engineOff(); this.car = null; this.test = null; this.man.visible = true; b.A.V.o.position.set(b.x, .2, b.z); b.A.V.o.rotation.set(0, b.r, 0); b.A.man.visible = true; this.P = { x: b.x - 3.4, z: b.z + 2.6, r: 2, v: 0 }; b.done(c); },
  view(o) { this.look = o; this.cam.vy = .6; this.cam.vp = .28; this.cam.vd = 6.2; }, stopView() { this.look = null; },

  input(cv) {
    addEventListener('keydown', e => { if (e.target.closest?.('input,textarea,select')) return; this.keys[e.code] = 1; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && this.mode === 'play' && !UI.modal) e.preventDefault(); }); addEventListener('keyup', e => { this.keys[e.code] = 0; }); addEventListener('blur', () => { this.keys = {}; this.joy = { x: 0, y: 0 }; });
    let id = null, X = 0, Y = 0; cv.addEventListener('pointerdown', e => { id = e.pointerId; X = e.clientX; Y = e.clientY; cv.setPointerCapture(id); document.activeElement?.blur?.(); });
    cv.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = (e.clientX - X) * .006, dy = (e.clientY - Y) * .004; X = e.clientX; Y = e.clientY; if (this.look) { this.cam.vy -= dx; this.cam.vp = clamp(this.cam.vp + dy, .05, 1.2); } else { this.cam.yaw -= dx; this.cam.pitch = clamp(this.cam.pitch + dy, .04, 1.15); this.cam.free = 1.6; } });
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { id = null; }); cv.addEventListener('wheel', e => { e.preventDefault(); const k = e.deltaY > 0 ? 1.1 : .9; if (this.look) this.cam.vd = clamp(this.cam.vd * k, 3, 12); else this.cam.dist = clamp(this.cam.dist * k, 3.5, 22); }, { passive: false });
  },
  camera(dt) {
    const c = this.cam, P = this.P, cm = this.cm; let tx, ty, tz, yaw, pit, dist;
    if (this.mode === 'menu') { const a = this.t * .035 + .6; cm.position.set(Math.sin(a) * 120 + 20, 46 + Math.sin(this.t * .1) * 6, Math.cos(a) * 120 + 10); cm.lookAt(0, 6, 0); this.sun.target.position.set(0, 0, 0); return; }
    if (this.look) { const p = this.look.position; tx = p.x; ty = .9; tz = p.z; yaw = c.vy; pit = c.vp; dist = c.vd; if (innerWidth > 820) { tx += Math.cos(yaw) * -1.3; tz += Math.sin(yaw) * 1.3; } else ty -= 1; }
    else { if (this.car && c.free <= 0) { let d = P.r - c.yaw; c.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 2.6); } c.free -= dt; tx = P.x; tz = P.z; ty = this.car ? 1.5 : 1.55; yaw = c.yaw; pit = c.pitch; dist = c.dist * (this.car ? 1 + Math.abs(P.v) * .012 : .72); }
    const dx = -Math.sin(yaw) * Math.cos(pit), dy = Math.sin(pit), dz = -Math.cos(yaw) * Math.cos(pit); let d = dist; for (let k = .8; k < dist; k += .5) { const h = ty + dy * k; let b = 0; for (const q of this.nc()) if (q[4] > 2.2 && h < q[4] && tx + dx * k > q[0] - .3 && tx + dx * k < q[1] + .3 && tz + dz * k > q[2] - .3 && tz + dz * k < q[3] + .3) { b = 1; break; } if (b) { d = Math.max(.9, k - .5); break; } }
    this.cd = this.cd === undefined || d < this.cd ? d : this.cd + (d - this.cd) * Math.min(1, dt * 4); this.shake = Math.max(0, this.shake - dt * 1.8); const s = this.shake * .12;
    if (!this.car && !this.look) this.man.visible = this.cd > 1.5;
    cm.position.set(tx + dx * this.cd + R.f(-s, s), Math.max(.4, ty + dy * this.cd + R.f(-s, s)), tz + dz * this.cd); cm.lookAt(tx, ty, tz); this.sun.target.position.set(tx, 0, tz);
  },
  KEY: [[0, '#0b1836', '#24365a', .12, '#a9bce6', .95], [5, '#1d2c4c', '#7d6474', .2, '#e8b9a0', .65], [6.7, '#4f93cc', '#f8c493', 1.5, '#ffcf9d', 1.1], [8.5, '#1f7fd6', '#b4dcf5', 2.6, '#fff0d8', 1.45], [16, '#1f7fd6', '#bfe0f0', 2.6, '#fff0d6', 1.45], [19, '#3f64a8', '#f9a06a', 1.7, '#ff9e5e', 1.05], [21, '#16244a', '#6b4b66', .25, '#c9a6b8', .95], [24, '#0b1836', '#24365a', .12, '#a9bce6', .95]],
  light(h) {
    const K = this.KEY; let i = 0; while (K[i + 1][0] <= h && i < K.length - 2) i++; const a = K[i], b = K[i + 1], t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1), C = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), t), top = C(a[1], b[1]), bot = C(a[2], b[2]), U = this.sky.material.uniforms, G = Gfx;
    const an = clamp((h - 6) / 14, .08, .92) * Math.PI; this.sd = [Math.cos(an) * 70, Math.sin(an) * 75 + 18, 42]; const n = h < 6 || h > 20 ? 1 : h > 18.5 ? (h - 18.5) / 1.5 : h < 7 ? 7 - h : 0;
    U.a.value.copy(top); U.b.value.copy(bot); U.sc.value.copy(C(a[4], b[4])); U.sd.value.set(...this.sd); this.sc.fog.color.copy(bot); this.sun.intensity = (a[3] + (b[3] - a[3]) * t) * 1.75; this.sun.color.copy(C(a[4], b[4])); this.hemi.intensity = (a[5] + (b[5] - a[5]) * t) * (.78 + n * .75); this.hemi.color.copy(bot).lerp(new THREE.Color('#fff'), .45);
    G.u.night.value = n; for (const k in this.F) this.F[k].emissiveIntensity = n * 1.15; this.bulb.color.set(n > .3 ? '#fff1cc' : '#c9c6bd'); this.pool.opacity = n * .95; G.halo.opacity = n * .8; G.head.opacity = n * .5; this.water.material.color.copy(top).lerp(new THREE.Color('#2b8296'), .55);
    for (const k in this.F) this.F[k].envMapIntensity = .62; G.one.envMapIntensity = .55; for (const k in this.mats) this.mats[k].envMapIntensity = .55; if (!this.low && (this.envT == null || Math.abs(this.envT - h) > .6)) { this.envT = h; G.env(this); }
  },
  dress(s) { this.leaf.color.set(['#7fb24d', '#4f9140', '#d08a30', '#dfe9ec'][s]); Gfx.u.tint.value.set(['#8fae66', '#7f9f4a', '#a88a3e', '#e6edf0'][s]); Gfx.u.amt.value = [0, .25, .45, .85][s]; },

  update(dt) {
    this.t += dt; const S = Core.S, h = this.mode === 'menu' && !S ? 17.5 : S ? S.t % 1440 / 60 : 17.5;
    if (!this.lt || this.t - this.lt > .4) { this.lt = this.t; this.light(this.mode === 'menu' ? 17.3 : h); const s = S ? Core.seasonNo() : 0; if (s !== this.sn) { this.sn = s; this.dress(s); } if (S && this.mode === 'play') this.sync(); }
    for (const T of this.traffic) this.drive(T, dt); for (const p of this.peds) this.walkPed(p, dt);
    if (this.mode === 'play') {
      const a = UI.modal || this.look ? { x: 0, y: 0 } : this.axis(); for (const k in this.actors) this.actor(this.actors[k], dt);
      if (this.car) this.ridePhys(dt, a); else this.walk(dt, a);
      for (const o of [this.ride, ...Object.values(this.actors).map(A => A.V?.o)]) if (o?.hood) { const k = Math.min(1, dt * 5), w = o.at, t = o.open; for (const q in w) w[q] += (t[q] - w[q]) * k; o.hood.rotation.x = -w.hood * 1.05; o.bay.visible = w.hood > .3; o.trunk.rotation.x = w.trunk * o.trunkA; o.cargo.visible = w.trunk > .04; for (const [d, s] of o.doors) { d.rotation.y = -s * w.doors * 1.05; d.hole.forEach(x => { x.visible = w.doors > .04; }); } }
      const way = S.way; this.beam.visible = !!way; if (way) { this.beam.position.set(way.x, 20, way.z); this.beam.material.opacity = .22 + Math.sin(this.t * 3) * .08; if (Math.hypot(way.x - this.P.x, way.z - this.P.z) < 5) { S.way = null; Snd.note(); } }
      if (this.ringMat) this.ringMat.opacity = .55 + Math.sin(this.t * 3) * .3; S.px = this.P.x; S.pz = this.P.z; S.pr = this.P.r; this.near = this.look ? null : this.find();
    }
    this.camera(dt); { const q = this.sun.target.position; q.x = Math.round(q.x / 4) * 4; q.z = Math.round(q.z / 4) * 4; } this.sun.position.set(...this.sd).add(this.sun.target.position); this.sky.position.copy(this.cm.position); Gfx.u.t.value = this.t % 3600; Gfx.cull(this); Gfx.blobs(this); for (const o of [this.ride, this.car]) if (o?.lamp) o.lamp.visible = Gfx.head.opacity > .02 && o === this.car;
    if (this.sun.castShadow && (this.t - (this.sht || 0) > 1 / 61 || this.t < this.sht)) { this.sht = this.t; this.rn.shadowMap.needsUpdate = true; } // тени не чаще 60 раз в секунду
    this.rn.render(this.sc, this.cm);
  },
  find() {
    const P = this.P, S = Core.S, d = (x, z) => Math.hypot(x - P.x, z - P.z); if (this.test) return null;
    for (const k in this.actors) { const A = this.actors[k]; if (this.ready(A) && d(A.man.position.x, A.man.position.z) < (this.car ? 8 : 5)) return { t: 'meet', A, label: 'Поговорить: ' + A.n.name }; }
    if (this.car) return Math.abs(this.P.v) < 1.500 ? { t: 'exit', label: 'Выйти' } : null;
    const st = S.listings.filter(l => l.stall); for (let i = 0; i < this.stalls.length; i++) if (st[i] && d(this.stalls[i].x, this.stalls[i].z + 2.2) < 2.3) return { t: 'stall', l: st[i], label: 'Прилавок: ' + itemName(st[i].item) };
    for (const p of POIS) if (d(p.x, p.z) < 3) return { t: 'poi', p, label: p.n };
    if (this.ride && d(this.ride.position.x, this.ride.position.z) < 4) return { t: 'ride', label: 'Сесть: ' + itemName(this.ride.item) }; return null;
  },
};
const S_ride = () => Core.S.ride;
