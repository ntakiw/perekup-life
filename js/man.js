/* Люди: модель из лофтов на скелете, внешность, позы и их плавное смешивание. */
const Man = {
  SKIN: ['#f0c7a4', '#e2ad82', '#c98b62', '#8f5b3d', '#f7d9c0', '#6e452d'], HAIR: ['#2b1d15', '#5a3a22', '#a8743a', '#d9b36c', '#8a8a8a', '#7a2f1f', '#1b1b1d', '#3d5f8f'],
  EYE: ['#4b3423', '#3f7a58', '#3a74a8', '#6b6f75'], COL: ['#d8402b', '#3f7fb8', '#2f6b52', '#e0a72c', '#4a4d52', '#8a5a7a', '#cfd3d6', '#1f3a4a', '#efece4', '#262a30', '#c96b8e', '#5c7a3f'],
  PANTS: ['#2f4766', '#2a2d33', '#6b5a45', '#7e858c', '#4a5a3c', '#d2c6ad'],
  // варианты для гардероба: [название, индекс]
  OPT: {
    skin: ['Кожа', 6], hair: ['Причёска', ['Короткая', 'Набок', 'Кок', 'Кудри', 'Длинные', 'Каре', 'Хвост', 'Ёжик', 'Без волос']], hc: ['Цвет волос', 8], beard: ['Борода', ['Нет', 'Щетина', 'Усы', 'Борода']], eye: ['Глаза', 4],
    top: ['Верх', ['Футболка', 'Худи', 'Куртка', 'Рубашка', 'Костюм', 'Пуховик', 'Свитер']], tc: ['Цвет верха', 12], pants: ['Низ', ['Джинсы', 'Карго', 'Спортивные', 'Брюки']], pc: ['Цвет низа', 6], shoes: ['Обувь', ['Кроссовки', 'Ботинки', 'Туфли']], sc: ['Цвет обуви', 12], hat: ['Голова', ['Ничего', 'Кепка', 'Шапка']], glass: ['Очки', ['Нет', 'Обычные', 'Тёмные']],
  },
  HERO: { g: 'm', skin: 0, hair: 1, hc: 1, beard: 0, eye: 0, top: 2, tc: 0, pants: 0, pc: 0, shoes: 0, sc: 8, hat: 0, glass: 0 },
  /* внешность NPC выводится из числа look, те же цвета, что у портрета в телефоне */
  look(n) {
    const k = n.look, f = n.g === 'f', r = seeded(k * 31 + 7); r(); r();
    return { g: n.g, skin: k % 4, hc: (k >> 2) % 6, tc: [0, 1, 2, 3, 4, 5, 6, 7][(k >> 4) % 8], hair: f ? [4, 5, 6, 4, 6][r() * 5 | 0] : [0, 1, 2, 3, 7, 0, 8][r() * 7 | 0], beard: f ? 0 : [0, 0, 1, 2, 3][r() * 5 | 0], eye: r() * 4 | 0, top: [0, 1, 2, 3, 5, 6, 2, 3, 4][r() * 9 | 0], pants: r() * 4 | 0, pc: r() * 6 | 0, shoes: r() * 3 | 0, sc: [8, 9, 0, 1, 9][r() * 5 | 0], hat: r() < .14 ? 1 : r() < .1 ? 2 : 0, glass: r() < .2 ? 1 : 0, size: (f ? .94 : .99) + r() * .07 };
  },

  /* ---------- кости: имя, родитель, точка ---------- */
  BONES: [['hips', -1, 0, .86, 0], ['chest', 0, 0, 1, 0], ['head', 1, 0, 1.41, 0], ['uL', 1, .245, 1.31, 0], ['fL', 3, .255, 1.045, 0], ['hL', 4, .26, .8, 0], ['uR', 1, -.245, 1.31, 0], ['fR', 6, -.255, 1.045, 0], ['hR', 7, -.26, .8, 0], ['tL', 0, .1, .84, 0], ['sL', 9, .105, .46, 0], ['bL', 10, .105, .09, 0], ['tR', 0, -.1, .84, 0], ['sR', 12, -.105, .46, 0], ['bR', 13, -.105, .09, 0], ['lid', 2, 0, 1.654, .114]],

  /* кольца снизу вверх [y, rx, rz, cx, cz], pw — «квадратность» сечения */
  loft(rings, seg, pw = 2.3, fn) {
    const P = [], I = [], n = rings.length; for (const [y, rx, rz, cx = 0, cz = 0] of rings) for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), v = [cx + rx * Math.sign(c) * Math.abs(c) ** (2 / pw), y, cz + rz * Math.sign(s) * Math.abs(s) ** (2 / pw)]; fn && fn(v, a); P.push(...v); }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg; I.push(a, c, b, b, c, d); }
    for (const [j, f] of [[0, 1], [n - 1, 0]]) { const r = rings[j]; if (r[1] < .004) continue; const m = P.length / 3; P.push(r[3] || 0, r[0], r[4] || 0); for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; f ? I.push(m, a, b) : I.push(m, b, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  },
  ball: (x, y, z, a, b, c, s = 12) => new THREE.SphereGeometry(1, s, Math.max(5, s * .7 | 0)).scale(a, b, c).translate(x, y, z),
  pill(ax, ay, az, bx, by, bz, r, s = 6) { const A = new THREE.Vector3(ax, ay, az), B = new THREE.Vector3(bx, by, bz), g = new THREE.CapsuleGeometry(r, A.distanceTo(B), 3, s), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); return g.applyQuaternion(q).translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); },
  slab: (x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) => { const g = Man.loft([[-h / 2, w * .44, d * .4], [-h * .42, w / 2, d / 2], [h * .42, w / 2, d / 2], [h / 2, w * .44, d * .4]], 12, 6); g.rotateX(rx).rotateY(ry).rotateZ(rz); return g.translate(x, y, z); },

  /* ---------- геометрия человека ---------- */
  build(L, lo) {
    const S = lo ? 8 : 18, f = L.g === 'f', out = { p: [], n: [], c: [], a: [], i: [], si: [], sw: [] }, col = new THREE.Color(), B = {}; this.BONES.forEach((b, i) => { B[b[0]] = i; });
    const put = (g, c, bone, rough = .85, metal = 0, glow = 0) => { if (bone === 'head' || bone === 'lid') g.translate(0, -1.41, 0).scale(1.14, 1.12, 1.14).translate(0, 1.41, 0); // bone: имя или функция y -> [кость, кость, доля второй]
      const p = g.attributes.position, n = g.attributes.normal, o = out.p.length / 3; col.set(c); for (let i = 0; i < p.count; i++) { out.p.push(p.getX(i), p.getY(i), p.getZ(i)); out.n.push(n.getX(i), n.getY(i), n.getZ(i)); out.c.push(col.r, col.g, col.b); out.a.push(rough, metal, glow); const w = typeof bone === 'function' ? bone(p.getY(i)) : [bone, bone, 0]; out.si.push(B[w[0]], B[w[1]], 0, 0); out.sw.push(1 - w[2], w[2], 0, 0); }
      for (let i = 0; i < g.index.count; i++) out.i.push(g.index.getX(i) + o); g.dispose();
    };
    const mix = (a, b, y0, h) => y => [a, b, clamp((y0 + h - y) / (2 * h), 0, 1)], { loft, ball, pill, slab } = this;
    const sk = this.SKIN[L.skin], sk2 = shade(sk, -.12), hc = this.HAIR[L.hc], tc = this.COL[L.tc], td = shade(tc, -.22), pc = this.PANTS[L.pc], pd = shade(pc, -.2), sc = this.COL[L.sc], top = L.top, puff = top === 5 ? 1.13 : top === 1 || top === 6 ? 1.05 : 1, w = f ? .93 : 1;

    /* ноги, обувь */
    const lw = (L.pants === 1 || L.pants === 2 ? 1.1 : 1) * (f ? .95 : 1);
    for (const [s, T, K, F] of [[1, 'tL', 'sL', 'bL'], [-1, 'tR', 'sR', 'bR']]) {
      const x = .105 * s, cuff = L.pants === 2; put(loft([[.075, cuff ? .058 : .074, cuff ? .062 : .08, x], [.11, cuff ? .064 : .077, cuff ? .068 : .083, x], [.15, .076 * lw, .082 * lw, x], [.3, .08 * lw, .088 * lw, x, -.008], [.43, .083 * lw, .088 * lw, x], [.47, .085 * lw, .09 * lw, x, .006], [.52, .087 * lw, .09 * lw, x], [.68, .099 * lw, .105 * lw, x], [.8, .108 * lw, .118 * lw, x], [.88, .1, .11, x * .9]], S, 2.4), pc, y => y > .7 ? mix('hips', T, .82, .05)(y) : mix(T, K, .465, .055)(y));
      if (!lo) { if (cuff) { put(loft([[.07, .066, .07, x], [.075, .07, .074, x], [.11, .07, .074, x], [.116, .066, .07, x]], 14), pd, K); put(slab(x + s * .088, .45, 0, .012, .62, .03), '#f3f1ea', y => mix(T, K, .465, .055)(y)); } else if (L.pants === 0) put(loft([[.068, .078, .084, x], [.07, .083, .089, x], [.1, .083, .089, x], [.104, .078, .084, x]], 14), shade(pc, .16), K); else if (L.pants === 1) { put(slab(x + s * .094, .6, 0, .04, .15, .13), pd, T); put(slab(x + s * .1, .67, 0, .045, .035, .14), shade(pc, -.3), T); } }
      // ботинок вдоль оси z
      const sole = L.shoes === 0 ? '#f2f0ea' : '#1c1d20', bh = L.shoes === 1 ? .175 : .115, sg = loft([[-.105, .046, .03, 0, .03], [-.095, .06, .042, 0, .034], [-.03, .062, .052, 0, .046], [.05, .064, .042, 0, .038], [.12, .066, .032, 0, .032], [.165, .055, .025, 0, .028], [.185, .03, .014, 0, .024]], S, 2.6); sg.rotateX(Math.PI / 2).scale(1, -1, 1); // профиль лежит вдоль z
      sg.index.array.reverse?.(); sg.computeVertexNormals(); sg.translate(x, .036, 0); put(sg, L.shoes === 2 ? shade(sc, -.05) : sc, F, L.shoes === 2 ? .3 : .7);
      put(loft([[.05, .058, .06, x, -.045], [bh, .061, .066, x, -.036], [bh + .012, .05, .056, x, -.036]], S, 2.4), sc, F, .7); const so = loft([[.002, .062, .15, x, .038], [.01, .069, .158, x, .038], [.036, .069, .156, x, .036], [.042, .062, .148, x, .034]], S, 2.7); put(so, sole, F, .8);
      if (!lo) { for (let i = 0; i < 3; i++) put(pill(x - .026, .115 - i * .009, .03 + i * .03, x + .026, .115 - i * .009, .03 + i * .03, .005, 5), L.shoes === 0 ? '#ffffff' : '#50545a', F); if (L.shoes === 0) put(slab(x + s * .062, .085, .02, .01, .03, .09, 0, 0, s * .15), shade(sc, sc === '#efece4' ? -.35 : .35), F); }
    }
    /* таз и ремень */
    put(loft([[.76, .12 * w, .095], [.8, .15 * w, .104], [.88, .176 * w, .122], [.97, .17 * w, .118], [.99, .15, .1]], S, 2.6), pc, 'hips');
    if (!lo && top === 3) { put(loft([[.945, .172 * w, .121], [.948, .18 * w, .128], [.982, .18 * w, .128], [.985, .172 * w, .121]], S, 2.6), '#2b1d15', 'hips', .5); put(slab(0, .965, .13, .045, .036, .014), '#c9b06a', 'hips', .3, .8); }

    /* торс */
    const k = puff, hem = top === 3 ? .968 : top === 0 ? .9 : top === 4 || top === 5 ? .84 : .915, chest = (y) => y < 1.1 ? mix('chest', 'hips', .98, .09)(y) : ['chest', 'chest', 0], bust = f ? .018 : 0;
    const TR = [[hem, .165 * w * k, .116 * k], [hem + .012, (top === 3 ? .174 : .184) * w * k, (top === 3 ? .124 : .132) * k], [1.02, (f ? .163 : .18) * k, .124 * k], [1.08, (f ? .162 : .186) * k, .125 * k], [1.18, .198 * w * k, .132 * k + bust, 0, bust * .6], [1.27, .212 * w * k, .131 * k + bust * .5, 0, bust * .3], [1.335, .205 * w * k, .12 * k], [1.375, .15 * w, .1], [1.4, .085, .08], [1.41, .07, .068]];
    put(loft(TR, S + 4, 2.6), tc, chest, top === 4 ? .75 : top === 5 ? .5 : .9);
    put(loft([[1.36, .062, .062], [1.4, .056, .058], [1.45, .058, .06]], S, 2), sk, 'head'); // шея
    if (!lo) {
      const ringAt = y => { let i = 0; while (i < TR.length - 2 && TR[i + 1][0] < y) i++; const a = TR[i], b = TR[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, (a[4] || 0) + ((b[4] || 0) - (a[4] || 0)) * t]; };
      // накладка повторяет поверхность груди; x0,x1 — функции или числа по высоте
      const patch = (x0, x1, y0, y1, c, off = .004, rough = .88, metal = 0, ny = 10) => { const nx = 6, P = [], I = [], F = (v, y) => typeof v === 'function' ? v((y - y0) / (y1 - y0)) : v, W = nx + 3; for (let j = 0; j <= ny + 2; j++) { const v = clamp((j - 1) / ny, 0, 1), y = y0 + (y1 - y0) * v, [rx, rz, cz] = ringAt(y), a = F(x0, y), b = F(x1, y); for (let i = 0; i <= nx + 2; i++) { const x = a + (b - a) * clamp((i - 1) / nx, 0, 1), rim = i === 0 || j === 0 || i === nx + 2 || j === ny + 2; P.push(x, y, cz + rz * Math.max(0, 1 - Math.abs(x / rx) ** 2.6) ** (1 / 2.6) + (rim ? -.006 : off)); } }
        for (let j = 0; j < ny + 2; j++) for (let i = 0; i < W - 1; i++) { const q = j * W + i; I.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); put(g, c, chest, rough, metal); }, zAt = (x, y) => { const [rx, rz, cz] = ringAt(y); return cz + rz * Math.max(0, 1 - Math.abs(x / rx) ** 2.6) ** (1 / 2.6); }, dot = (x, y, r, c, off = .004, m = 0) => put(ball(x, y, zAt(x, y) + off, r, r, r * .6, 8), c, chest, .4, m), rib = (y0, y1, c) => put(loft([[y0 - .004, ringAt(y0)[0] * .96, ringAt(y0)[1] * .95, 0, ringAt(y0)[2]], [y0, ringAt(y0)[0] + .005, ringAt(y0)[1] + .005, 0, ringAt(y0)[2]], [y1, ringAt(y1)[0] + .005, ringAt(y1)[1] + .005, 0, ringAt(y1)[2]], [y1 + .004, ringAt(y1)[0] * .96, ringAt(y1)[1] * .95, 0, ringAt(y1)[2]]], S + 4, 2.6), c, chest, .92);
      if (top === 0) { put(loft([[1.372, .1, .096], [1.38, .108, .102], [1.395, .096, .092], [1.4, .075, .074]], S), td, 'chest'); patch(-.075, .075, 1.13, 1.25, shade(tc, .3), .007); patch(-.05, .05, 1.172, 1.208, '#ffd23f', .011); rib(.902, .92, td); }
      if (top === 1) { put(loft([[1.33, .13, .1, 0, -.05], [1.36, .15, .125, 0, -.055], [1.41, .142, .13, 0, -.06], [1.445, .11, .11, 0, -.06], [1.435, .08, .08, 0, -.03]], S), td, 'chest'); rib(.917, .95, td); patch(t => -.125 + t * .045, t => .125 - t * .045, .965, 1.075, shade(tc, -.1), .009); for (const s of [-1, 1]) { put(pill(s * .036, 1.375, .092, s * .042, 1.25, zAt(.04, 1.25) + .007, .0055, 5), '#f3f1ea', 'chest'); dot(s * .042, 1.24, .0085, '#d9dde0', .008, .6); } }
      if (top === 2) { patch(-.056, .056, .95, 1.352, '#e4e7ea', .0085); for (const s of [-1, 1]) { patch(s * .064 - .009, s * .064 + .009, .925, 1.375, td, .011, .7); patch(s * .053 - .003, s * .053 + .003, .93, 1.36, '#c9ced2', .013, .3, .85); patch(s * .115 - .026, s * .115 + .026, .995, 1.01, shade(tc, -.35), .006, .6); } rib(.917, .945, td); patch(.08, .135, 1.2, 1.215, '#c9ced2', .007, .3, .7); }
      if (top === 4) { patch(t => -.012 - t * .062, t => .012 + t * .062, 1.03, 1.36, '#f6f4ee', .007, .85); for (const s of [-1, 1]) { patch(t => s * (.014 + t * .062) - .001 - (s < 0 ? .018 + .02 * Math.sin(t * 2.6) : 0), t => s * (.014 + t * .062) + .001 + (s > 0 ? .018 + .02 * Math.sin(t * 2.6) : 0), 1.03, 1.375, shade(tc, tc === '#262a30' ? .14 : -.2), .009, .6); patch(s * .11 - .032, s * .11 + .032, .955, .985, shade(tc, -.2), .007, .7); } patch(t => -.013 - Math.sin(t * 3.1) * .007, t => .013 + Math.sin(t * 3.1) * .007, 1.05, 1.345, '#a3271a', .012, .5); put(slab(0, 1.362, .104, .036, .034, .026), '#8a1f14', 'chest', .5); patch(.088, .13, 1.245, 1.262, '#f6f4ee', .007); dot(0, 1.0, .008, '#111317', .004); dot(0, .945, .008, '#111317', .004); }
      if (top === 5) { for (let i = 0; i < 6; i++) { const y = .885 + i * .085, r = ringAt(y); put(loft([[y - .042, r[0] * .97, r[1] * .97], [y - .022, r[0] + .012, r[1] + .014], [y + .022, r[0] + .012, r[1] + .014], [y + .042, r[0] * .97, r[1] * .97]], S + 4, 2.6), i % 2 ? tc : shade(tc, .06), chest, .5); } put(loft([[1.35, .11, .105], [1.37, .125, .12], [1.45, .118, .112], [1.458, .095, .09]], S), td, 'chest', .5); patch(-.008, .008, .86, 1.36, '#d8dbde', .02, .3, .8); }
      if (top === 2 || top === 4) put(loft([[1.36, .098, .096, 0, -.008], [1.37, .112, .108, 0, -.012], [1.425, .102, .096, 0, -.02], [1.43, .08, .075, 0, -.012]], S), top === 4 ? '#f6f4ee' : td, 'chest', .8);
      if (top === 3) { patch(-.016, .016, .98, 1.385, shade(tc, -.08), .005); for (let i = 0; i < 6; i++) dot(0, 1.01 + i * .068, .008, '#f7f4ec', .009); put(loft([[1.37, .095, .092], [1.375, .106, .102], [1.42, .096, .092], [1.425, .075, .072]], S), shade(tc, .14), 'chest'); for (const s of [-1, 1]) patch(t => s * .03 - .022 + (s > 0 ? -.012 : 0) * t, t => s * .03 + .022 + (s < 0 ? .012 : 0) * t, 1.335, 1.39, shade(tc, .14), .01); patch(.06, .125, 1.18, 1.265, shade(tc, -.06), .006); }
      if (top === 6) { put(loft([[1.365, .102, .098], [1.375, .112, .106], [1.415, .1, .095], [1.42, .075, .072]], S), td, 'chest'); rib(1.15, 1.178, '#f3f1ea'); rib(1.105, 1.13, td); rib(.917, .95, td); }
    }
    /* руки */
    for (const [s, U, F, H] of [[1, 'uL', 'fL', 'hL'], [-1, 'uR', 'fR', 'hR']]) {
      const x = .245 * s * (f ? .94 : 1), short = top === 0, q = (top === 5 ? 1.22 : top === 1 || top === 6 ? 1.1 : 1) * (f ? .88 : 1), el = mix(U, F, 1.045, .05), ring = [[.815, .042, .044, x * 1.055], [.9, .049, .051, x * 1.05], [1.0, .054, .056, x * 1.045], [1.045, .057, .058, x * 1.04], [1.1, .06, .061, x * 1.03], [1.2, .068, .07, x * 1.01], [1.265, .073, .078, x * .985], [1.31, .069, .074, x * .95], [1.345, .054, .06, x * .885], [1.366, .03, .036, x * .82]].map(r => [r[0], r[1] * q, r[2] * q, r[3]]);
      if (short) { put(loft([[.815, .034, .037, x * 1.055], [.93, .042, .044, x * 1.05], [1.045, .046, .047, x * 1.04], [1.2, .054, .055, x * 1.01]], S, 2), sk, el, .7); put(loft([[1.1, .066, .069, x * 1.03], [1.108, .073, .076, x * 1.03], ...ring.slice(5)], S, 2.2), tc, U, .9); } else { put(loft(ring, S, 2.2), tc, el, top === 5 ? .5 : .88); if (!lo) put(loft([[.8, .04 * q, .042 * q, x * 1.055], [.806, .049 * q, .051 * q, x * 1.055], [.84, .05 * q, .052 * q, x * 1.055], [.845, .044 * q, .046 * q, x * 1.055]], 12), top === 4 ? '#f3f1ea' : td, F); if (top === 5 && !lo) for (const y of [.92, 1.12, 1.21]) put(loft([[y - .03, .05 * q, .052 * q, x * 1.04], [y - .012, .066 * q, .069 * q, x * 1.04], [y + .012, .066 * q, .069 * q, x * 1.04], [y + .03, .05 * q, .052 * q, x * 1.04]], 12), tc, U, .45); }
      const hx = x * 1.055; put(loft([[.7, .02, .036, hx], [.715, .03, .044, hx], [.77, .032, .046, hx], [.81, .027, .033, hx], [.83, .02, .024, hx]], lo ? 6 : 12, 2.6), sk, H, .7);
      if (!lo) { for (let i = 0; i < 4; i++) { const z = -.03 + i * .02, l = [.055, .066, .07, .06][i]; put(pill(hx, .71, z, hx - s * .012, .71 - l * .55, z, .0115, 6), sk, H, .7); put(pill(hx - s * .012, .71 - l * .55, z, hx - s * .03, .71 - l, z, .0105, 6), sk, H, .7); } put(pill(hx - s * .008, .775, .042, hx - s * .022, .725, .068, .0125, 6), sk, H, .7); if (s > 0) { put(loft([[.822, .036, .038, hx], [.824, .043, .045, hx], [.848, .043, .045, hx], [.85, .036, .038, hx]], 12), '#23262b', F, .5); put(ball(hx + .04, .836, 0, .012, .018, .018, 10), '#cdd2d6', F, .2, .9); } }
    }

    /* голова */
    const HR = this.HR;
    put(loft(HR, S + 6, 2.35), sk, 'head', .62);
    const hx = { m: 1.6 }; for (const s of [-1, 1]) { put(ball(s * .157, 1.585, -.005, .02, .038, .028, lo ? 6 : 12), sk, 'head', .62); if (!lo) put(ball(s * .167, 1.585, .002, .01, .022, .015, 8), sk2, 'head'); }
    const ex = .061, ey = 1.605, ez = .143;
    if (lo) { for (const s of [-1, 1]) put(ball(s * ex, ey, ez + .012, .017, .026, .01, 6), '#201713', 'head', .3); put(ball(0, 1.555, .165, .02, .02, .02, 6), sk, 'head'); }
    else {
      for (const s of [-1, 1]) {
        put(ball(s * ex, ey, ez, .036, .044, .023, 16), '#ffffff', 'head', .25); put(ball(s * (ex - .004), ey - .001, ez + .0135, .0215, .0275, .012, 14), this.EYE[L.eye], 'head', .2); put(ball(s * (ex - .004), ey - .001, ez + .0185, .0125, .017, .009, 12), '#120d0b', 'head', .1); put(ball(s * (ex - .004) + .007, ey + .01, ez + .0275, .0048, .0055, .002, 8), '#ffffff', 'head', .3, 0, .5);
        const lid = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI * .5).scale(.0385, .024, .0265).translate(s * ex, ey + .022, ez + .001); put(lid, sk2, 'lid', .62); if (f) put(pill(s * (ex - .026), ey + .033, ez + .021, s * (ex + .04), ey + .027, ez + .006, .0055, 5), '#1b1312', 'lid');
        const by = 1.668, th = f ? .0062 : .0098, bc = L.hair === 8 && L.hc === 6 ? '#8a7a66' : shade(hc, -.15); put(pill(s * .03, by + .004, .159, s * .062, by + .01, .156, th, 6), bc, 'head'); put(pill(s * .062, by + .01, .156, s * .095, by - .007, .137, th * .85, 6), bc, 'head');
      }
      put(ball(0, 1.572, .162, .0165, .03, .018, 12), sk, 'head', .6); put(ball(0, 1.555, .173, .0235, .019, .02, 12), new THREE.Color(sk).lerp(new THREE.Color('#e0614c'), .08), 'head', .6);
      const mouth = new THREE.TorusGeometry(.042, .0062, 6, 14, 1.75).rotateZ(-Math.PI / 2 - .875).rotateX(-.12).translate(0, 1.522, .149); put(mouth, f ? '#b8443f' : '#8e3a30', 'head', .5); if (f) put(ball(0, 1.478, .147, .018, .006, .008, 8), '#c4534c', 'head', .4);
      if (L.beard) { const beardShell = (_, thick, c) => { const R = []; for (let i = 0; i <= 16; i++) { const y = 1.4 + i * .0125, [a, b] = this.head(y); R.push([y - (thick > .008 ? .006 * (1 - i / 16) : 0), a + thick, b + thick]); } const g = loft(R, S + 22, 2.35, v => { const fr = clamp(v[2] / .15, -1, 1), lim = 1.495 + .1 * (1 - Math.max(0, fr)), mouth = Math.abs(v[0]) < .05 && v[1] > 1.492; if (v[2] < -.02 || v[1] > lim || mouth) { v[0] *= .9; v[2] *= .9; } }); put(g, c, 'head', .95); }; if (L.beard === 1) beardShell(1.56, .0025, new THREE.Color(sk).lerp(new THREE.Color(hc), .42)); if (L.beard === 3) beardShell(1.56, .013, hc); if (L.beard !== 1) for (const s of [-1, 1]) { put(pill(s * .008, 1.531, .172, s * .044, 1.522, .155, .0115, 7), hc, 'head', .95); } }
      if (L.glass) { const gc = '#1d1f23'; for (const s of [-1, 1]) { put(new THREE.TorusGeometry(.043, .0055, 6, 20).scale(1.05, .95, 1).translate(s * ex, ey, .178), gc, 'head', .3); put(pill(s * .104, ey + .008, .172, s * .16, ey + .012, .03, .005, 5), gc, 'head', .3); if (L.glass === 2) put(ball(s * ex, ey, .174, .043, .039, .006, 14), '#15181c', 'head', .05, .4); } put(pill(-.02, ey + .006, .182, .02, ey + .006, .182, .005, 5), gc, 'head', .3); }
    }
    this.hair(L, put, S, lo, hc);
    const g = new THREE.BufferGeometry(); for (const [n, a, z] of [['position', out.p, 3], ['normal', out.n, 3], ['color', out.c, 3], ['aM', out.a, 3], ['skinWeight', out.sw, 4]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, z)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(out.si, 4)); g.setIndex(out.i); return g;
  },
  HR: [[1.402, .045, .05], [1.408, .08, .085], [1.432, .113, .122], [1.475, .138, .146], [1.53, .15, .158], [1.6, .156, .163], [1.66, .154, .162], [1.712, .141, .15], [1.752, .11, .118], [1.774, .062, .068], [1.782, .002, .002]],
  head(y) { const H = this.HR; let i = 0; while (i < H.length - 2 && H[i + 1][0] < y) i++; const a = H[i], b = H[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), s = y > 1.71 ? Math.sqrt(t * (2 - t)) * .35 + t * .65 : t; return y > 1.71 ? [a[1] + (b[1] - a[1]) * (t * t * .5 + t * .5), a[2] + (b[2] - a[2]) * (t * t * .5 + t * .5)] : [a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s]; },
  hair(L, put, S, lo, hc) {
    const { loft, ball, pill } = this, D = Math.PI / 180, st = L.hair, hat = L.hat, seg = lo ? 10 : 34, nn = lo ? 5 : 11, lerp = (T, x) => { let i = 0; while (i < T.length - 2 && T[i + 1][0] < x) i++; const [a, b] = [T[i], T[i + 1]], t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1), s = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * s; };
    // шапка волос: край по таблице [азимут от лица, угол от макушки], толщина и пряди функцией
    const cap = (edge, thick, c, rough = .8) => { const P = [], I = []; for (let j = 0; j <= nn; j++) for (let i = 0; i < seg; i++) { const az = i / seg * 360, a = az > 180 ? 360 - az : az, side = az > 180 ? -1 : 1, t = j / nn, ph = lerp(edge, a) * D * t, k = 1 + (j === nn ? -.03 : .012 + thick(a, t, side, az)) , s = Math.sin(ph); const y = 1.602 + Math.cos(ph) * .18, [rx, rz] = this.head(y), sx = Math.sin(az * D), cz = Math.cos(az * D), q = 2 / 2.35, e = (k - 1) * .165, ps = Math.max(.12, s); P.push(rx * Math.sign(sx) * Math.abs(sx) ** q + sx * e * ps, y + Math.cos(ph) * e, rz * Math.sign(cz) * Math.abs(cz) ** q + cz * e * ps); }
      for (let j = 0; j < nn; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; I.push(a, a + seg, b, b, a + seg, b + seg); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); put(g, c, 'head', rough); };
    const M = [[0, 58], [42, 64], [66, 92], [92, 97], [118, 108], [180, 136]], rid = (az, k, m) => Math.sin(az * D * k) * m;
    if (hat) { const c = this.COL[(L.tc + 5) % 12], c2 = shade(c, -.2);
      if (st < 7) cap([[0, 40], [60, 88], [92, 99], [120, 110], [180, 138]], (a, t) => .05 * (t < .4 ? 0 : 1), hc);
      if (hat === 1) { cap([[0, 74], [90, 78], [180, 88]], (a, t, s, az) => .115 + (Math.abs(az % 60 - 30) > 27.5 ? -.006 : 0), c, .85); const b = loft([[0, .1, .02], [.006, .118, .036], [.014, .118, .036], [.02, .1, .02]], S + 4, 2.4, v => { if (v[2] > 0) { const k = 1 - (v[0] / .125) ** 2; v[2] = .02 + Math.max(0, k) * .125; v[1] -= (v[0] / .12) ** 2 * .022 + v[2] * .1; } }); b.translate(0, 1.655, .135); put(b, c2, 'head', .85); if (!lo) put(ball(0, 1.805, 0, .012, .008, .012, 8), c2, 'head'); }
      else { cap([[0, 66], [90, 82], [180, 98]], (a, t, s, az) => .13 + (lo ? 0 : rid(az, 20, .008)), c, .95); put(loft([[1.635, .172, .18, 0, -.004], [1.64, .186, .194, 0, -.004], [1.69, .184, .192, 0, -.004], [1.695, .168, .176, 0, -.004]], lo ? 10 : 30, 2.1, (v, a) => { const r = 1 + Math.sin(a * 20) * .008; v[0] *= r; v[2] *= r; }), c2, 'head', .95); put(ball(0, 1.83, 0, .038, .036, .038, lo ? 6 : 10), '#f3f1ea', 'head'); } return; }
    if (st === 8) return; if (st === 7) return cap(M, () => .018, new THREE.Color(this.SKIN[L.skin]).lerp(new THREE.Color(hc), .75), .95);
    if (st === 0) cap(M, (a, t, s, az) => .07 + .05 * Math.max(0, 1 - a / 80) * (1 - t) + rid(az, 13, .012) * t + (t > .75 && a > 60 ? -.03 : 0), hc);
    if (st === 1) { cap([[0, 62], [42, 66], [66, 92], [92, 97], [118, 108], [180, 136]], (a, t, s, az) => .085 + .075 * Math.max(0, 1 - a / 110) * (s > 0 ? 1 : .35) * Math.sin(t * 3) + rid(az + t * 60, 15, .013) * t, hc); if (!lo) for (let i = 0; i < 5; i++) put(pill(-.075 + i * .012, 1.762 - i * .006, .085 + i * .01, .03 + i * .026, 1.757 - i * .015, .118 - i * .004, .026 - i * .002, 8), i % 2 ? hc : shade(hc, .08), 'head', .8); }
    if (st === 2) cap(M, (a, t, s, az) => .045 + .2 * Math.max(0, 1 - a / 95) ** 1.2 * Math.sin(Math.min(1, t * 1.25) * Math.PI) ** .8 + .05 * (1 - t) + rid(az + t * 30, 17, .014) * Math.sin(t * 3), hc);
    if (st === 3) { const r = seeded(77); cap(M, () => .07, hc, .95); for (let i = 0; i < (lo ? 16 : 46); i++) { const a = i * 2.4, y = 1 - i / 46 * 1.05, q = Math.sqrt(Math.max(0, 1 - y * y)); if (Math.cos(a) > .3 && y < .42) continue; const z = .034 + r() * .012; put(ball(Math.sin(a) * q * .163, 1.61 + y * .185, Math.cos(a) * q * .168 - .01, z, z, z, lo ? 5 : 8), r() < .4 ? shade(hc, .08) : hc, 'head', .95); } }
    if (st >= 4 && st <= 6) { cap(st === 5 ? [[0, 66], [38, 70], [60, 118], [100, 128], [180, 134]] : [[0, 56], [40, 66], [64, 100], [92, 100], [118, 108], [180, 136]], (a, t, s, az) => (st === 5 ? .1 + .07 * t * (a > 50 ? 1 : 0) : st === 4 ? .09 : .055) + rid(az, st === 6 ? 24 : 17, .009) * t, hc, .7);
      if (st === 4) { put(loft([[1.2, .06, .02, 0, -.135], [1.215, .115, .04, 0, -.135], [1.32, .135, .055, 0, -.128], [1.45, .148, .07, 0, -.1], [1.58, .15, .08, 0, -.07], [1.62, .1, .05, 0, -.06]], S + 10, 2.4, (v, a) => { v[2] += lo ? 0 : Math.sin(a * 11) * .004; }), hc, 'head', .7); for (const s of [-1, 1]) put(loft([[1.27, .008, .01, s * .15, .035], [1.3, .022, .028, s * .152, .04], [1.42, .028, .045, s * .157, .035], [1.56, .024, .05, s * .152, .03], [1.66, .012, .03, s * .13, .03]], 10), shade(hc, .05), 'head', .7); }
      if (st === 6) { put(ball(0, 1.69, -.175, .032, .034, .026, 10), '#c8402f', 'head'); put(loft([[1.33, .01, .01, 0, -.24], [1.36, .034, .032, 0, -.245], [1.48, .05, .044, 0, -.24], [1.6, .05, .042, 0, -.225], [1.68, .034, .03, 0, -.2], [1.71, .02, .02, 0, -.185]], 12, 2, (v, a) => { v[2] += lo ? 0 : Math.sin(a * 7) * .004; }), hc, 'head', .7); } }
  },

  /* ---------- сборка ---------- */
  make(L) {
    const g = new THREE.Group(), bones = this.BONES.map(([n, p, x, y, z]) => { const b = new THREE.Bone(); b.name = n; return b; }); this.BONES.forEach(([, p, x, y, z], i) => { if (p < 0) { bones[i].position.set(x, y, z); return; } const q = this.BONES[p]; bones[i].position.set(x - q[2], y - q[3], z - q[4]); bones[p].add(bones[i]); });
    const body = new THREE.Group(); body.add(bones[0]); body.scale.setScalar(L.size || 1); g.add(body); body.updateMatrixWorld(true); const sk = new THREE.Skeleton(bones), sp = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.5);
    g.lod = [0, 1].map(lo => { const m = new THREE.SkinnedMesh(this.build(L, lo), Gfx.one); m.bind(sk, body.matrixWorld.clone()); m.castShadow = true; m.receiveShadow = !lo; m.boundingSphere = sp; m.visible = !lo; body.add(m); return m; });
    g.B = {}; bones.forEach(b => { g.B[b.name] = b; }); g.sk = sk; g.look = L; g.ph = Math.random() * 6; g.seed = Math.random() * 9; g.W = { idle: 1 }; g.V = this.POSE.idle(g.seed, {}).slice(); g.state = 'idle'; g.arm = null; g.own = 1; return g;
  },
  dress(g, L) { const sz = L.size || 1; g.lod.forEach((m, i) => { m.geometry.dispose(); m.geometry = this.build(L, i); }); g.look = L; g.lod[0].parent.scale.setScalar(sz); },
  lod(g, far) { if (g.far === far) return; g.far = far; g.lod[0].visible = !far; g.lod[1].visible = far; },
  prop(g, kind) { // предмет в правой руке
    if (g.pk === kind) return; g.pk = kind; if (g.hold) { g.hold.removeFromParent(); g.hold.traverse(o => o.geometry?.dispose()); g.hold = null; } if (!kind) return; const h = g.hold = new THREE.Group(), add = (w, hh, d, c, x, y, z, e = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), World.mat(c, e ? { emissive: c, emissiveIntensity: e, roughness: .3 } : { roughness: .4 })); m.position.set(x, y, z); h.add(m); };
    if (kind === 'phone') { add(.012, .15, .075, '#17191d', 0, 0, 0); add(.003, .138, .066, '#8fd0ea', .0075, 0, 0, .9); h.position.set(.03, -.1, .035); h.rotation.set(.25, 0, 0); } if (kind === 'cash') { for (let i = 0; i < 3; i++) add(.004, .07, .15, ['#7fae7a', '#8fbd86', '#6f9f6c'][i], .006 * i, -.01 * i, .012 * i); h.position.set(.02, -.11, .05); } if (kind === 'keys') { add(.012, .06, .03, '#1d1f23', 0, -.02, .02); add(.006, .05, .012, '#cfd4d8', 0, -.06, .02); h.position.set(.02, -.1, .03); } g.B.hR.add(h);
  },

  /* ---------- позы ----------
     0 высота таза, 1-3 таз xyz, 4-6 грудь xyz, 7-8 голова x y, 9-12 левая рука x y z локоть, 13-16 правая, 17-20 левая нога x z колено стопа, 21-24 правая, 25 таз вперёд */
  POSE: {
    idle(t) { const b = Math.sin(t * 1.7), s = Math.sin(t * .45); return [-.012 + b * .003, 0, s * .05, s * .02, .02 + b * .012, -s * .04, -s * .02, -b * .01, Math.sin(t * .31) * .25 * Math.max(0, Math.sin(t * .17)), .04 + b * .015, .1, .09, -.22, .04 - b * .015, -.1, -.09, -.22, -.03, .04, .06, -.03, -.03, -.04, .06, -.03, 0]; },
    walk(p) { const leg = q => { const sw = Math.max(0, Math.cos(q + .45)); return [-.46 * Math.sin(q) - .06, .1 + .85 * sw ** 1.4 * (Math.cos(q + .45) > 0 ? 1 : 0), Math.sin(q) > .3 ? -.22 * Math.sin(q) : Math.sin(q) < -.4 ? .35 * -Math.sin(q) - .1 * sw : -.05]; }, a = leg(p), b = leg(p + Math.PI), s = Math.sin(p); return [-.02 + .018 * Math.cos(2 * p), .03, -.09 * s, .035 * Math.cos(p), .04, .15 * s, -.03 * Math.cos(p), -.03, -.06 * s, .42 * s, .05, .07, -.3 - .12 * Math.max(0, -s), -.42 * s, -.05, -.07, -.3 - .12 * Math.max(0, s), a[0], .01, a[1], a[2], b[0], -.01, b[1], b[2], 0]; },
    run(p) { const leg = q => { const c = Math.cos(q + .5), sw = Math.max(0, c); return [-.85 * Math.sin(q) - .22, .28 + 1.55 * sw ** 1.2, Math.sin(q) < -.3 ? .55 : -.05]; }, a = leg(p), b = leg(p + Math.PI), s = Math.sin(p); return [-.045 + .045 * Math.cos(2 * p + .6), .14, -.16 * s, .04 * Math.cos(p), .1, .3 * s, 0, -.16, -.14 * s, .85 * s + .05, .1, .12, -1.45, -.85 * s + .05, -.1, -.12, -1.45, a[0], 0, a[1], a[2], b[0], 0, b[1], b[2], 0]; },
    turn(t) { const s = Math.sin(t * 9), a = Math.max(0, s), b = Math.max(0, -s); return [-.015, .02, 0, .03 * s, .02, 0, 0, 0, .15, .1 * s, .08, .1, -.3, -.1 * s, -.08, -.1, -.3, -.3 * a, .03, .55 * a, 0, -.3 * b, -.03, .55 * b, 0, 0]; },
    sit() { return [-.5, -.12, 0, 0, .06, 0, 0, 0, 0, -.55, 0, .1, -.55, -.55, 0, -.1, -.55, -1.42, .12, 1.5, 0, -1.42, -.12, 1.5, 0, 0]; },
    drive(t, o) { const s = o.steer || 0, g = Math.sin(t * 6) * .004; return [-.56 + g, -.26, 0, 0, .02, -s * .06, s * .05, .2, s * .35, -.88 - s * .3, -.18, -.02, -.72 + s * .28, -.88 + s * .3, .18, .02, -.72 - s * .28, -1.2, .12, .82, .15, -1.24 - (o.gas || 0) * .05, -.14, .9 - (o.gas || 0) * .16, .15, 0]; },
    moto(t, o) { const s = o.steer || 0; return [-.2, .34, 0, 0, .16, 0, 0, -.42, s * .3, -1.56 - s * .12, 0, .12, -.2, -1.56 + s * .12, 0, -.12, -.2, -1.15, .3, 1.4, 0, -1.15, -.3, 1.4, 0, 0]; },
    kick(t, o) { return [-.03, .02, 0, 0, .05, 0, 0, 0, (o.steer || 0) * .3, -.8, 0, .05, -.55, -.8, 0, -.05, -.55, -.12, 0, .2, 0, .14, 0, .12, 0, 0]; },
    crouch(t) { const b = Math.sin(t * 1.7) * .01; return [-.42, .35, 0, 0, .3 + b, .1, 0, .1, Math.sin(t * .9) * .3, -.75, 0, .05, -.7, -.95 + b * 3, 0, .05, -.5, -1.75, .15, 1.95, .35, -.95, -.12, 2.05, .6, -.06]; },
    bend(t) { const b = Math.sin(t * 2.1) * .02; return [-.06, .42, 0, 0, .4, .1 + b, 0, .22, Math.sin(t * .8) * .35, -1.15 + b, 0, .12, -.5, -1.25 - b, 0, -.12, -.6, -.36, .06, .3, 0, -.52, -.06, .26, 0, -.1]; },
    peek(t) { return [-.05, .3, .12, 0, .32, .1, 0, .15, Math.sin(t * .9) * .4, .1, 0, .1, -.4, -1.5, 0, -.35, -.35, -.25, .06, .3, 0, -.45, -.06, .35, 0, -.06]; },
  },
  /* жесты поверх позы: значения и маска задействованных каналов */
  ARM: {
    phone(t) { const n = Math.sin(t * 5) * .03; return { 4: .06, 7: .32, 8: -.1, 13: -.78, 14: .12, 15: .3, 16: -1.5 + n, 9: -.62, 10: -.2, 11: -.22, 12: -1.35 - n }; },
    give(t, k) { const s = Math.sin(Math.min(1, k) * Math.PI); return { 4: .05 + .1 * s, 5: .22 * s, 13: -.25 - 1.12 * s, 15: .08 * s, 16: -.7 + .42 * s, 7: .12 * s }; },
    reach(t, k) { const s = Math.sin(Math.min(1, k) * Math.PI); return { 4: .08 * s, 5: .25 * s, 13: -1.2 * s, 15: -.1 * s, 16: -.5 + .25 * s, 7: .14 * s }; },
    reachL(t, k) { const s = Math.sin(Math.min(1, k) * Math.PI); return { 4: .08 * s, 5: -.25 * s, 9: -1.1 * s, 11: .35 * s, 12: -.4, 8: .25 * s }; },
    talk(t) { return { 13: -.35 + Math.sin(t * 2.1) * .12, 14: .1, 15: -.05, 16: -1.15 + Math.sin(t * 3.3) * .22, 9: -.18 + Math.sin(t * 1.7) * .08, 12: -.75 + Math.sin(t * 2.3) * .15, 7: Math.sin(t * 2.9) * .05, 5: Math.sin(t * 1.1) * .06 }; },
    wave(t) { return { 13: -2.75, 15: -.25, 16: -.35 + Math.sin(t * 9) * .3, 8: 0 }; },
    think(t) { return { 7: .1, 13: -.85, 14: .35, 15: .5, 16: -2.05, 9: -.5, 10: -.5, 11: -.35, 12: -1.35 }; },
  },
  /* кадр анимации: веса поз тянутся к цели, итог — взвешенная сумма, поэтому переходы без рывков */
  step(g, dt, v = 0, turn = 0, o = {}) {
    if (g.skip > 0) { g.skip--; g.acc = (g.acc || 0) + dt; return; } if (g.acc) { dt += g.acc; g.acc = 0; } if (g.far) g.skip = 2;
    g.seed += dt; const t = g.seed, st = g.state, W = g.W, P = this.POSE, run = clamp((v - 3.4) / 1.8, 0, 1), mv = clamp(v / .7, 0, 1), T = { [st]: 1 };
    if (st === 'idle' && v > .05) { T.idle = 1 - mv; T.walk = mv * (1 - run); T.run = mv * run; } else if (st === 'idle' && Math.abs(turn) > .9) { T.turn = .8; T.idle = .2; }
    if (v > .05) g.ph += v * dt * Math.PI * 2 / (1.15 + v * .36);
    const k = 1 - Math.exp(-dt * (st === 'idle' ? 11 : 7)); for (const n in T) W[n] ??= 0; let sum = 0; for (const n in W) { W[n] += ((T[n] || 0) - W[n]) * k; if (W[n] < .004 && !T[n]) delete W[n]; else sum += W[n]; }
    const V = g.V; V.fill(0); for (const n in W) { const q = P[n](n === 'walk' || n === 'run' ? g.ph : t, o), w = W[n] / sum; for (let i = 0; i < 26; i++) V[i] += q[i] * w; }
    if (v > .3) { g.lean = (g.lean || 0) + (clamp(turn * .06, -.16, .16) * mv - (g.lean || 0)) * Math.min(1, dt * 8); V[3] += g.lean; }
    // жест: {n: имя, t: прошло, d: длительность или 0, w: вес}
    const a = g.arm; if (a) { a.t += dt; const off = a.end || a.d && a.t > a.d - .22; a.w += ((off ? 0 : 1) - a.w) * (1 - Math.exp(-dt * 10)); const q = this.ARM[a.n](t, a.d ? a.t / a.d : 1); for (const i in q) V[i] += (q[i] - V[i]) * a.w; if (off && a.w < .03) g.arm = null; }
    if (g.gaze) { V[8] += clamp(g.gaze[0], -1.1, 1.1) * .7; V[7] += g.gaze[1]; } this.pose(g, V, t);
  },
  gesture(g, n, d = 0) { if (g.arm?.n === n && !g.arm.end) { if (d) g.arm.t = 0; return; } g.arm = { n, t: 0, d, w: g.arm ? g.arm.w * .5 : 0 }; }, rest(g) { if (g.arm) g.arm.end = 1; },
  pose(g, V, t) {
    const B = g.B; B.hips.position.y = .86 + V[0]; B.hips.position.z = V[25]; B.hips.rotation.set(V[1], V[2], V[3]); B.chest.rotation.set(V[4], V[5], V[6]); B.head.rotation.set(V[7], V[8], 0); B.uL.rotation.set(V[9], V[10], V[11]); B.fL.rotation.x = V[12]; B.uR.rotation.set(V[13], V[14], V[15]); B.fR.rotation.x = V[16];
    B.tL.rotation.set(V[17], 0, V[18]); B.sL.rotation.x = V[19]; B.bL.rotation.x = V[20]; B.tR.rotation.set(V[21], 0, V[22]); B.sR.rotation.x = V[23]; B.bR.rotation.x = V[24];
    const q = (t + g.look.skin) % 3.7; B.lid.scale.y = q < .16 ? 1 + 2.4 * Math.sin(q / .16 * Math.PI) : 1; // моргание
  },
};
