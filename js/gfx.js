/* Графика: небо, отражения, фасады, растительность, склейка моделей и экономия кадра. */
const NOISE = 'float h2(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}\n';
const Gfx = {
  u: { t: { value: 0 }, night: { value: 0 }, tint: { value: new THREE.Color() }, amt: { value: 0 }, wet: { value: 0 }, snow: { value: 0 }, cloud: { value: 0 } },
  patch(m, v, f, head = '') { // вставки в стандартные шейдеры three.js: [метка, код]
    m.onBeforeCompile = q => { Object.assign(q.uniforms, { uT: this.u.t, uN: this.u.night, uG: this.u.tint, uA: this.u.amt, uW: this.u.wet, uS: this.u.snow }); for (const [k, s, a] of [['vertexShader', v, 1], ['fragmentShader', f, 0]]) { q[k] = q[k].replace('#include <common>', '#include <common>\nuniform float uT;uniform float uN;uniform vec3 uG;uniform float uA;uniform float uW;uniform float uS;\n' + (typeof head === 'string' ? head : head[a ? 0 : 1])); for (const [at, code] of s) q[k] = q[k].replace(`#include <${at}>`, `#include <${at}>\n${code}`); } };
    m.customProgramCacheKey = () => head + JSON.stringify([v, f]); return m;
  },

  /* ---------- небо и отражения ---------- */
  sky() {
    const C = () => ({ value: new THREE.Color() }), m = new THREE.ShaderMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, uniforms: { a: C(), b: C(), sc: C(), sd: { value: new THREE.Vector3(0, 1, 0) }, uT: this.u.t, uN: this.u.night, uC: this.u.cloud },
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: 'uniform vec3 a;uniform vec3 b;uniform vec3 sc;uniform vec3 sd;uniform float uT;uniform float uN;uniform float uC;varying vec3 d;\n' + NOISE + `void main(){vec3 v=normalize(d);float h=v.y;vec3 c=mix(b,a,smoothstep(-.02,.6,h));float s=max(dot(v,normalize(sd)),0.);
        float lo=1.-smoothstep(.15,.5,normalize(sd).y);c+=sc*(pow(s,5.)*.2+pow(s,48.)*.45)*(1.-uN)*(1.-uC*.7);c=mix(c,sc*vec3(1.25,.72,.62),lo*(1.-uN)*(1.-uC*.7)*pow(s,2.)*smoothstep(.34,.0,abs(h))*.62);c=mix(c,mix(vec3(1.,.96,.86),sc*1.2,lo)*6.,smoothstep(.9986,.9993,s)*(1.-uN)*(1.-uC));float mo=max(dot(v,normalize(vec3(-.5,.42,-.7))),0.);c+=vec3(.8,.88,1.)*(smoothstep(.9991,.9994,mo)*1.6+pow(mo,220.)*.25)*uN*(1.-uC);c=mix(c,vec3(dot(c,vec3(.33)))*mix(vec3(.92,.97,1.03),vec3(.8,.9,1.1),uN),uC*.62);
        if(h>.015){vec2 q=v.xz/(h+.16)*1.35+uT*.006;float n=ns(q)*.5+ns(q*2.1+7.)*.27+ns(q*4.3+3.)*.15+ns(q*9.)*.08;float k=smoothstep(.54-uC*.34,.8-uC*.3,n)*smoothstep(.015,.2,h);float l=ns(q*2.1+7.+normalize(sd.xz+.001)*.35);vec3 w=mix(mix(b,a,.25)*.95,mix(vec3(1.)*.92+sc*.14,sc*vec3(1.15,.86,.84),lo*.75),.45+.55*smoothstep(.75,.2,l))*(1.-uC*.24);c=mix(c,mix(w,a*1.7+.02,uN),k*.82);
          if(uN>.01){vec2 g=v.xz/(h+.4)*90.;float r=h2(floor(g));c+=vec3(.9,.95,1.)*step(.991,r)*smoothstep(.34,.0,length(fract(g)-.5))*uN*(1.-k)*(1.-uC)*(.6+.4*sin(uT*2.+r*400.));}}
        else c=mix(c,vec3(.33,.32,.3)*(1.-uN*.85),smoothstep(-.02,-.25,h));
        gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
    const o = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), m); o.renderOrder = 5; o.frustumCulled = false; return o;
  },
  env(W) { // карта отражений снимается с неба, когда заметно сменился свет
    if (W.low) return; this.es = this.es || (() => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), W.sky.material)); const r = seeded(9), m = this.sil = new THREE.MeshBasicMaterial({ color: '#7d858c' }); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28 + r() * .1, h = 2 + r() * 9, b = new THREE.Mesh(new THREE.BoxGeometry(4 + r() * 4, h, 3), m); b.position.set(Math.sin(a) * 30, h / 2 - 1, Math.cos(a) * 30); b.lookAt(0, h / 2 - 1, 0); s.add(b); } const f = new THREE.Mesh(new THREE.CircleGeometry(48, 24).rotateX(-Math.PI / 2), this.flo = new THREE.MeshBasicMaterial({ color: '#777' })); f.position.y = -1; s.add(f); return s; })(); this.sil.color.copy(W.sc.fog.color).multiplyScalar(.42); this.flo.color.copy(W.sc.fog.color).multiplyScalar(.3); this.pm = this.pm || new THREE.PMREMGenerator(W.rn);
    const o = this.rt; this.rt = this.pm.fromScene(this.es, 0, .1, 100); W.sc.environment = this.rt.texture; o?.dispose();
  },

  /* ---------- фасады: цвет, блеск стекла, рельеф, свет в окнах ---------- */
  facade(kind) {
    const N = 512, U = N / 4, cv = bg => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = bg; g.fillRect(0, 0, N, N); return [c, g]; }, [cc, g] = cv('#fff'), [cl, l] = cv('#000'), [cr, m] = cv('#00e800'), [cb, b] = cv('#a0a0a0'), r = seeded(kind.length * 77 + 5);
    const R = (q, col, x, y, w, h) => { q.fillStyle = col; q.fillRect(x, y, w, h); };
    if (kind !== 'glass') for (let i = 0; i < 2600; i++) R(g, r() < .5 ? '#0000000a' : '#ffffff22', r() * N, r() * N, 2 + r() * 5, 1 + r() * 2);
    if (kind === 'brick') for (let y = 0; y < N; y += 8) { R(g, '#0000000f', 0, y, N, 1); R(b, '#8c8c8c', 0, y, N, 1); for (let x = (y / 8 % 2) * 9; x < N; x += 18) { R(g, '#0000000d', x, y, 1, 8); R(b, '#8c8c8c', x, y, 1, 8); if (r() < .18) R(g, r() < .5 ? '#00000012' : '#ffffff30', x, y, 18, 8); } }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const X = i * U, Y = j * U, on = r() < .42, q = r(), z = r(), warm = ['#ffcf7a', '#ffe2ad', '#f6b45e'][q * 3 | 0];
      if (kind === 'glass') {
        R(g, '#cfd6d6', X, Y, U, U); const s = g.createLinearGradient(X, Y, X, Y + U); s.addColorStop(0, ['#7fa9bb', '#8bb3c2', '#6f9aae'][q * 3 | 0]); s.addColorStop(1, ['#4d7a90', '#588498', '#436d83'][z * 3 | 0]); g.fillStyle = s; g.fillRect(X + 3, Y + 5, U - 6, U - 28); R(g, '#8b9a9e', X + 3, Y + U - 20, U - 6, 16); R(g, '#e8eceb', X + U / 2 - 1.5, Y + 5, 3, U - 28);
        if (z > .72) R(g, '#ffffff40', X + 3, Y + 5, U - 6, 26 + z * 20); R(m, '#0018b0', X + 3, Y + 5, U - 6, U - 28); R(b, '#808080', X + 3, Y + 5, U - 6, U - 28); if (on) R(l, warm, X + 3, Y + 5, U - 6, U - 28); continue;
      }
      const p = kind === 'panel', w = p ? 70 : 54, h = p ? 68 : 78, a = X + (U - w) / 2, t = Y + (p ? 26 : 22);
      if (p) { R(g, '#00000024', X, Y + U - 3, U, 3); R(g, '#00000018', X + U - 3, Y, 3, U); R(b, '#606060', X, Y + U - 3, U, 3); R(b, '#606060', X + U - 3, Y, 3, U); }
      R(g, '#00000026', a - 5, t + h + 8, w + 14, 7); R(g, '#f7f4ee', a - 6, t - 6, w + 12, h + 12); R(b, '#d8d8d8', a - 6, t - 6, w + 12, h + 12); R(g, '#e4ddd0', a - 9, t + h + 3, w + 18, 6); R(b, '#fff', a - 9, t + h + 3, w + 18, 6);
      const s = g.createLinearGradient(a, t, a, t + h); s.addColorStop(0, '#1e333f'); s.addColorStop(1, ['#4c6f80', '#557988', '#3d5e6f'][q * 3 | 0]); g.fillStyle = s; g.fillRect(a, t, w, h); R(m, '#002298', a, t, w, h); R(b, '#303030', a, t, w, h);
      if (z > .55) { const c = ['#efe3cf', '#d9c3b4', '#cfdbe0'][q * 3 | 0]; R(g, c + 'dd', a, t, w * .27, h); R(g, c + 'dd', a + w * .73, t, w * .27, h); } else if (z < .16) { R(g, '#ddd8cbdd', a, t, w, h * .45); }
      if (on) { const v = l.createLinearGradient(a, t, a, t + h); v.addColorStop(0, warm); v.addColorStop(1, '#a8763a'); l.fillStyle = v; l.fillRect(a, t, w, h); }
      R(g, '#00000055', a, t, w, 5); R(g, '#00000030', a, t, 4, h); for (const [x, y, e, f] of [[a + w / 2 - 2, t, 4, h], [a, t + h * .3, w / 2, 3]]) { R(g, '#f7f4ee', x, y, e, f); R(l, '#000', x, y, e, f); R(m, '#00c000', x, y, e, f); R(b, '#d0d0d0', x, y, e, f); }
      if (p && q < .3) { R(g, '#c9c0b0', a - 12, t + h * .56, w + 24, h * .5); R(g, '#00000030', a - 12, t + h * 1.06, w + 24, 7); for (let k = 0; k < 9; k++) R(g, '#00000018', a - 8 + k * 11, t + h * .6, 2, h * .44); R(b, '#fff', a - 12, t + h * .56, w + 24, h * .5); R(l, '#000', a - 12, t + h * .56, w + 24, h * .5); R(m, '#00d000', a - 12, t + h * .56, w + 24, h * .5); }
      else if (p && q > .88) { R(g, '#eef0ee', a + w + 9, t + 30, 20, 16); R(g, '#7b8486', a + w + 12, t + 33, 12, 10); R(b, '#fff', a + w + 9, t + 30, 20, 16); }
    }
    const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; World.rn.initTexture(t); return t; }, rm = T(cr); // сразу в видеопамять: на слабом устройстве WebKit под нагрузкой теряет рисунок
    return this.ao(new THREE.MeshStandardMaterial({ map: T(cc, 1), emissiveMap: T(cl, 1), emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, bumpMap: T(cb), bumpScale: kind === 'glass' ? .6 : 1.6 }));
  },
  ao(m) { return this.patch(m, [['begin_vertex', 'vY=position.y;vU=normal.y;']], [['color_fragment', 'diffuseColor.rgb*=mix(.62,1.,smoothstep(-.4,4.5,vY))*(1.-uW*.14);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.94,.98),uS*step(.6,vU)*.9);']], 'varying float vY;varying float vU;\n'); }, // мягкая тень у земли

  /* ---------- земля и вода ---------- */
  ground() {
    return this.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0 }), [['begin_vertex', 'vW=position.xz;']], [['color_fragment', `float gr=step(diffuseColor.b*1.35,diffuseColor.g),fd=1./(1.+fwidth(vW.x)*14.+fwidth(vW.y)*14.),dk=1.-step(.2,diffuseColor.g);
      diffuseColor.rgb=mix(diffuseColor.rgb,uG,gr*uA);diffuseColor.rgb*=1.+(ns(vW*.16+200.)-.5)*mix(.14,.3,gr)+(ns(vW*1.3+400.)-.5)*mix(.06,.16,gr)+(ns(vW*mix(vec2(9.),vec2(16.,7.),gr)+900.)-.5)*mix(.18,.4,gr)*fd;
      float cr=abs(ns(vW*.33+50.)-.5)+abs(ns(vW*2.7+80.)-.5)*.14;diffuseColor.rgb*=1.-dk*.28*(1.-smoothstep(.006,.022,cr))*fd;vec2 sl=abs(fract(vW*.5)-.5);diffuseColor.rgb*=1.-(1.-gr)*(1.-dk)*.13*(1.-smoothstep(.0,.018+fwidth(vW.x)+fwidth(vW.y),min(sl.x,sl.y)))*fd*step(.35,diffuseColor.g);float pu=smoothstep(.5,.62,ns(vW*.21+33.)*.7+ns(vW*.9+12.)*.3)*(1.-gr);diffuseColor.rgb*=1.-uW*(.26+pu*.3);float sn=uS*mix(.93,mix(.34,.8,smoothstep(.35,.7,ns(vW*.4+5.))),max(dk,step(diffuseColor.g,.24)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.92,.97),clamp(sn,0.,1.));`], ['roughnessmap_fragment', 'roughnessFactor=mix(.96,mix(.42,.05,pu),uW*(1.-gr*.8));'], ['normal_fragment_maps', 'float rp=uW*pu*fd;normal=normalize(normal+(viewMatrix*vec4(vec3(ns(vW*7.+uT*3.)-.5,0.,ns(vW*7.-uT*2.6)-.5)*.1*rp,0.)).xyz);']], 'varying vec2 vW;\n' + NOISE);
  },
  water() { return this.patch(new THREE.MeshStandardMaterial({ color: 0x2f7f98, roughness: .12, metalness: .35 }), [['begin_vertex', 'vW=position.xy;']], [['normal_fragment_maps', 'vec2 q=vW*.55;float e=.12,f0=ns(q+uT*.5)+ns(q*2.3-uT*.7)*.5,fx=ns(q+vec2(e,0.)+uT*.5)+ns((q+vec2(e,0.))*2.3-uT*.7)*.5,fy=ns(q+vec2(0.,e)+uT*.5)+ns((q+vec2(0.,e))*2.3-uT*.7)*.5;float ff=1./(1.+length(fwidth(vW))*1.6);normal=normalize(normal+(viewMatrix*vec4((f0-fx)*1.1*ff,0.,(fy-f0)*1.1*ff,0.)).xyz);']], 'varying vec2 vW;\n' + NOISE); },

  /* ---------- растительность ---------- */
  crown() { // пять помятых шаров; нормали от центра дают мягкую крону, цвет темнее внизу
    const P = [], Nn = [], C = [], r = seeded(91), v = new THREE.Vector3();
    for (const [x, y, z, s] of [[0, 0, 0, 1.5], [.95, .35, .3, 1.05], [-.85, .25, -.45, 1.1], [.1, 1.15, -.2, 1.15], [-.25, .2, .95, 1]]) { const g = new THREE.IcosahedronGeometry(1, 1), a = g.attributes.position, seen = {}; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const k = v.toArray().map(q => q.toFixed(2)).join(), j = seen[k] = seen[k] || .84 + r() * .3; const X = x + v.x * s * j, Y = y + v.y * s * j * .92, Z = z + v.z * s * j; P.push(X, Y, Z); v.set(X * .7 + v.x * .5, Y * .7 + .35 + v.y * .5, Z * .7 + v.z * .5).normalize(); Nn.push(v.x, v.y, v.z); const c = .42 + .62 * clamp((Y + 1.4) / 3.6, 0, 1) + (j - 1) * .5; C.push(c, c, c); } }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', Nn], ['color', C]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g;
  },
  pine() { // ель: ярусы помятых конусов на стволе
    const P = [], Nn = [], C = [], r = seeded(33), push = (g, col) => { const q = g.toNonIndexed(), a = q.attributes.position, n = q.attributes.normal; for (let i = 0; i < a.count; i++) { P.push(a.getX(i), a.getY(i), a.getZ(i)); Nn.push(n.getX(i), n.getY(i) * .7 + .25, n.getZ(i)); const c = new THREE.Color(col).multiplyScalar(.75 + a.getY(i) * .07); C.push(c.r, c.g, c.b); } }; push(new THREE.CylinderGeometry(.14, .2, 1.2, 7).translate(0, .6, 0), '#7a5a3e');
    [[1.5, 1.9, 1], [1.22, 1.8, 2], [.92, 1.6, 3], [.6, 1.4, 3.9]].forEach(([R, h, y]) => { const g = new THREE.ConeGeometry(R, h, 14, 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const e = a.getY(i) < -h * .4 ? 1 + Math.sin(i * 2.6) * .1 : 1; a.setX(i, a.getX(i) * e); a.setZ(i, a.getZ(i) * e); if (e !== 1) a.setY(i, a.getY(i) + Math.sin(i * 2.6) * .1); } g.computeVertexNormals(); push(g.translate(0, y + h / 2, 0), '#3f7350'); });
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', Nn], ['color', C]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g;
  },
  leaf() { return this.patch(new THREE.MeshLambertMaterial({ color: 0x5d8f45, vertexColors: true }), [['begin_vertex', '#ifdef USE_INSTANCING\nfloat w=instanceMatrix[3].x*.31+instanceMatrix[3].z*.23;transformed.xz+=vec2(sin(uT*1.3+w+position.y),cos(uT*1.1+w+position.x))*.07*(position.y+1.2);\n#endif']], []); },
  grass(spots) {
    const P = [], C = [], r = seeded(17); for (let i = 0; i < 6; i++) { const a = r() * 6.3, d = r() * .36, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .1 + r() * .17, k = r() * 3.1, w = .021, lx = (r() - .5) * .16, lz = (r() - .5) * .16; P.push(x - Math.cos(k) * w, 0, z - Math.sin(k) * w, x + Math.cos(k) * w, 0, z + Math.sin(k) * w, x + lx, h, z + lz); C.push(.8, .8, .8, .8, .8, .8, 1.18, 1.18, 1.02); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const m = this.patch(new THREE.MeshLambertMaterial({ color: 0x86a657, vertexColors: true, side: THREE.DoubleSide }), [['begin_vertex', 'float w=instanceMatrix[3].x*.5+instanceMatrix[3].z*.4;transformed.xz+=vec2(sin(uT*1.9+w),cos(uT*1.5+w))*position.y*.28;transformed*=1.-smoothstep(38.,62.,distance(instanceMatrix[3].xz,cameraPosition.xz));'], ['beginnormal_vertex', 'objectNormal=vec3(0.,1.,0.);']], [['color_fragment', 'diffuseColor.rgb=mix(diffuseColor.rgb,uG,uA);'], ['normal_fragment_begin', 'normal=normalize(vNormal);']]);
    // клумбы травы разбиты по кварталам, чтобы невидимые кварталы не рисовались
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), out = [];
    for (const s of spots) { const o = new THREE.InstancedMesh(g, m, s.length); s.forEach(([x, z], i) => { const k = .75 + r() * .8; o.setMatrixAt(i, M.compose(new THREE.Vector3(x, .17, z), Q.setFromAxisAngle(Y, r() * 6.3), new THREE.Vector3(k, k, k))); }); o.receiveShadow = true; o.computeBoundingSphere(); o.at = o.boundingSphere.center; out.push(o); } this.gm = m; return out;
  },

  /* ---------- склейка моделей: одна сетка вместо десятка ---------- */
  get one() { // цвет, шероховатость, металл и свечение лежат в вершинах
    return this._one = this._one || this.patch(new THREE.MeshStandardMaterial({ vertexColors: true }), [['begin_vertex', 'vM=aM;']], [['roughnessmap_fragment', 'roughnessFactor=vM.x;'], ['metalnessmap_fragment', 'metalnessFactor=vM.y;'], ['emissivemap_fragment', 'totalEmissiveRadiance=vColor*vM.z*(1.+uN*2.2);']], ['attribute vec3 aM;varying vec3 vM;\n', 'varying vec3 vM;\n']);
  },
  fuse(list, inv = new THREE.Matrix4()) {
    const P = [], N = [], C = [], A = [], v = new THREE.Vector3(), m = new THREE.Matrix4(), nm = new THREE.Matrix3();
    for (const o of list) { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, n = g.attributes.normal, q = o.material, c = q.color; m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); A.push(q.roughness, q.metalness, q.emissive.r > .1 ? q.emissiveIntensity : 0); } }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', N], ['color', C], ['aM', A]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); return g;
  },
  bake(g, keep) { // всё, кроме подвижных узлов keep, сливается в корень
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), L = g.children.filter(o => o.isMesh && !keep.includes(o)), m = new THREE.Mesh(this.fuse(L, inv), this.one); g.remove(...L); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  },

  /* ---------- пятна тени и ночной свет ---------- */
  glowTex(st) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 1, 32, 32, 32); for (const [o, k] of st) q.addColorStop(o, k); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; },
  lights(W) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W.lamps.flatMap(([x, y, z]) => [x, y - .05, z]), 3));
    this.halo = new THREE.PointsMaterial({ map: this.glowTex([[0, '#fff2d0ff'], [.12, '#ffdf9ccc'], [.4, '#ffbf6633'], [1, '#ffb05000']]), size: 4.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false }); W.sc.add(new THREE.Points(g, this.halo));
    this.head = new THREE.MeshBasicMaterial({ map: this.glowTex([[0, '#fff0c8ff'], [.35, '#ffe6b077'], [1, '#ffe0a000']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); this.hg = new THREE.PlaneGeometry(6, 13).rotateX(-Math.PI / 2);
    const bg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.blob = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ map: this.glowTex([[0, '#000000b8'], [.45, '#00000080'], [1, '#00000000']]), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 160); this.blob.frustumCulled = false; this.blob.renderOrder = 1; W.sc.add(this.blob); this.M = new THREE.Matrix4(); this.E = new THREE.Euler(); this.Q = new THREE.Quaternion(); this.V1 = new THREE.Vector3(); this.V2 = new THREE.Vector3();
  },
  beamOn(o) { if (!this.hg) return; const p = new THREE.Mesh(this.hg, this.head); p.position.set(0, .12, (o.len || 4) / 2 + 5.6); p.visible = false; (o.body || o).add(p); o.lamp = p; if (o.body) { const q = new THREE.Mesh(this.tg = this.tg || new THREE.PlaneGeometry(2.6, 1).rotateY(Math.PI), this.stop = this.stop || new THREE.MeshBasicMaterial({ map: this.glowTex([[0, '#ff5a40ff'], [.3, '#ff2a1288'], [1, '#ff000000']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .9 })); q.position.set(0, .78, -o.len / 2 - .16); q.visible = false; o.body.add(q); o.stop = q; } },
  blobs(W) { let n = 0; const put = (o, w, l) => { if (!o || !o.visible || n >= 160) return; this.E.set(0, o.rotation.y, 0); this.blob.setMatrixAt(n++, this.M.compose(this.V1.set(o.position.x, Math.max(o.position.y, .02) + .035, o.position.z), this.Q.setFromEuler(this.E), this.V2.set(w, 1, l))); };
    for (const o of W.lot) put(o, 2.7, 5.6); for (const T of W.traffic) put(T.o, 2.7, 5.6); for (const p of W.peds) put(p.o, 1.1, 1.1); for (const o of W.stallMen) put(o, 1.1, 1.1); if (!W.car) put(W.man, 1.1, 1.1); if (W.ride) put(W.ride, W.ride.moto ? 1 : 2.7, W.ride.moto ? 2.4 : 5.6); for (const k in W.actors) { const A = W.actors[k]; put(A.man, 1.1, 1.1); if (A.V) put(A.V.o, A.V.o.moto ? 1 : 2.7, A.V.o.moto ? 2.4 : 5.6); if (A.mine) put(A.mine, 2.7, 5.6); }
    this.blob.count = n; this.blob.instanceMatrix.needsUpdate = true; },

  /* ---------- экономия кадра ---------- */
  cull(W) { // дальние люди и машины переходят на лёгкие модели, совсем дальние не рисуются
    const x = W.cm.position.x, z = W.cm.position.z, D = o => Math.hypot(o.position.x - x, o.position.z - z), lc = W.low ? 14 : 34, lm = W.low ? 7 : 19; for (const o of W.lot) o.visible = D(o) < 190; for (const T of W.traffic) { const d = D(T.o); T.o.visible = d < 230; Cars.lod(T.o, d > lc + (T.o.isFar ? -2 : 0)); if (T.o.lamp) T.o.lamp.visible = this.head.opacity > .02 && d < 110; }
    const man = (o, m) => { const d = D(o); if (m) o.visible = d < 120; Man.lod(o, d > lm + (o.far ? -1 : 0)); }; for (const p of W.peds) man(p.o, 1); for (const o of W.stallMen) man(o, 1); for (const k in W.actors) man(W.actors[k].man); for (const o of W.grassy) { const a = o.at.x - x, b = o.at.z - z; o.visible = !W.low && a * a + b * b < 9800; } },
  fps: 0, ms: 0, bad: 0, _n: 0, _s: 0, _c: 0, ok: 0, cap: 1,
  meter(W, t, cost) { // качество подстраивается под устройство: не хватает кадров, чуть ниже разрешение
    this._n++; this._c += cost; if (!this._s) this._s = t; const d = t - this._s; if (d < 1000) return; this.fps = Math.round(this._n * 1000 / d); this.ms = this._c / this._n; this._n = this._c = 0; this._s = t; if (W.fixed || d > 1600 && this.fps > 8) return;
    if (this.fps < 50) { this.ok = 0; if (Fx.on && ++this.bad > 1) { Fx.on = false; return; } if (Fx.on) return; if (W.scale > .55) { W.scale = Math.max(.55, W.scale * .85); this.cap = W.scale; W.size(); } } else if ((this.bad = 0, ++this.ok > 12) && W.scale < Math.min(1, this.cap * 1.1)) { this.ok = 0; W.scale = Math.min(1, W.scale * 1.08); W.size(); }
  },
};
