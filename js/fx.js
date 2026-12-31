/* Погода, осадки и обработка кадра: свечение, лучи солнца, тон и виньетка. */
const Fx = {
  NAME: { clear: 'Ясно', cloud: 'Облачно', rain: 'Дождь', fog: 'Туман', snow: 'Снег' },
  init(W) {
    this.on = !W.mob; const N = 1500, r = seeded(5), mk = (snow) => { // частицы живут в кубе вокруг камеры, движение считает видеокарта
      const P = [], E = []; for (let i = 0; i < N; i++) { const a = [r() * 44, r() * 26, r() * 44], s = r(); P.push(...a); E.push(0, s); if (!snow) { P.push(...a); E.push(1, s); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(E, 2));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uT: Gfx.u.t, k: { value: 0 }, c: { value: new THREE.Color() } }, vertexShader: `attribute vec2 e;uniform float uT;varying float a;void main(){vec3 p=position;${snow ? 'p.y-=uT*(1.5+e.y);p.x+=sin(uT*.7+e.y*40.)*.8;p.z+=cos(uT*.6+e.y*30.)*.8;' : 'p.y-=uT*(19.+e.y*5.);p.x-=uT*2.;'}vec3 o=cameraPosition-vec3(22.,9.,22.);p=o+mod(p-o,vec3(44.,26.,44.));${snow ? '' : 'p.y+=e.x*.62;p.x+=e.x*.06;'}vec4 v=viewMatrix*vec4(p,1.);a=smoothstep(26.,8.,-v.z)*smoothstep(.4,2.,-v.z);gl_Position=projectionMatrix*v;${snow ? 'gl_PointSize=(26.+e.y*26.)/max(1.,-v.z);' : ''}}`,
        fragmentShader: `uniform float k;uniform vec3 c;varying float a;void main(){float s=1.;${snow ? 's=smoothstep(.5,.15,length(gl_PointCoord-.5));' : ''}gl_FragColor=vec4(c,a*k*s*${snow ? '.95' : '.34'});\n#include <colorspace_fragment>\n}` });
      const o = snow ? new THREE.Points(g, m) : new THREE.LineSegments(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 6; W.sc.add(o); return o; };
    this.rain = mk(0); this.snow = mk(1);
  },
  weather(W, dt) { // плавно ведёт мир к погоде текущего часа
    const S = Core.S, k = S && W.mode === 'play' ? Core.weather(S.t) : 'clear', w = W.wx, cold = S && Core.seasonNo() === 3, T = { cloud: { clear: 0, cloud: .75, rain: 1, fog: .7, snow: .9 }[k], rain: k === 'rain' ? 1 : 0, snow: k === 'snow' ? 1 : 0, fog: k === 'fog' ? 1 : k === 'rain' ? .35 : k === 'snow' ? .45 : 0, wet: k === 'rain' ? 1 : k === 'fog' ? .3 : 0, snowy: cold ? k === 'snow' ? 1 : .7 : 0 };
    w.k = k; for (const q in T) w[q] = W.wxNow ? T[q] : w[q] + (T[q] - w[q]) * Math.min(1, dt * (q === 'wet' && T[q] < w[q] ? .05 : .28)); W.wxNow = 0; Gfx.u.wet.value = w.wet; Gfx.u.snow.value = w.snowy; Gfx.u.cloud.value = w.cloud;
    for (const [o, v] of [[this.rain, w.rain], [this.snow, w.snow]]) { o.visible = v > .03; o.material.uniforms.k.value = v; o.material.uniforms.c.value.copy(W.sc.fog.color).lerp(new THREE.Color('#fff'), .6); } if (W.mode === 'play') Snd.rain(w.rain);
  },

  /* ---------- обработка кадра ---------- */
  setup(W) {
    const rn = W.rn, ext = rn.extensions; if (!rn.capabilities.isWebGL2 || !(ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float'))) { this.on = false; return; }
    const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', M = (f, un, o = {}) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 u;' + f, uniforms: un, depthTest: false, depthWrite: false, ...o }), U = v => ({ value: v });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q);
    this.mB = M('uniform sampler2D t;uniform vec2 s;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)*2.-1.)*s;vec3 q=min(texture2D(t,u+o).rgb,vec3(8.));float l=max(q.r,max(q.g,q.b));c+=q*max(0.,l-th)/max(l,.001);}gl_FragColor=vec4(c*.25,1.);}', { t: U(null), s: U(new THREE.Vector2()), th: U(1) });
    this.mG = M('uniform sampler2D t;uniform vec2 s;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+s*1.385).rgb+texture2D(t,u-s*1.385).rgb)*.316;c+=(texture2D(t,u+s*3.23).rgb+texture2D(t,u-s*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { t: U(null), s: U(new THREE.Vector2()) });
    this.mR = M('uniform sampler2D t;uniform sampler2D d;uniform vec2 p;void main(){vec2 st=(p-u)/28.,q=u;float a=0.,w=1.;for(int i=0;i<28;i++){float sky=step(.99999,texture2D(d,clamp(q,0.,1.)).r);a+=sky*w*smoothstep(.55,0.,distance(q,p));w*=.955;q+=st;}gl_FragColor=vec4(vec3(a/15.),1.);}', { t: U(null), d: U(null), p: U(new THREE.Vector2()) });
    this.mC = M(`uniform sampler2D t;uniform sampler2D b1;uniform sampler2D b2;uniform sampler2D r;uniform vec3 sc;uniform float ra;uniform float bl;uniform float n;
      void main(){vec3 c=texture2D(t,u).rgb;c+=(texture2D(b1,u).rgb*.55+texture2D(b2,u).rgb*.75)*bl;c+=sc*texture2D(r,u).r*ra;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.08-n*.04);c=mix(c,c*vec3(.94,1.,1.07)+vec3(.003,.0035,.005),1.-smoothstep(0.,.3,l));vec2 v=u-.5;c*=1.-dot(v,v)*.42;gl_FragColor=vec4(max(c,0.),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`, { t: U(null), b1: U(null), b2: U(null), r: U(null), sc: U(new THREE.Color()), ra: U(0), bl: U(.5), n: U(0) }); this.ready = 1;
  },
  size(w, h) {
    if (!this.ready || this.w === w && this.h === h) return; this.w = w; this.h = h; this.rts?.forEach(r => r.dispose()); const mk = (k, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, w >> k), Math.max(2, h >> k), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.main = mk(0, { samples: 4, depthBuffer: true }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.rts = [this.main, this.a = mk(2), this.a2 = mk(2), this.b = mk(4), this.b2 = mk(4), this.g = mk(2), this.g2 = mk(2)];
  },
  pass(rn, m, to) { this.q.material = m; rn.setRenderTarget(to); rn.render(this.qs, this.cam); },
  render(W) {
    const rn = W.rn; if (!this.on || W.low) return rn.render(W.sc, W.cm); if (!this.ready) { this.setup(W); if (!this.on) return rn.render(W.sc, W.cm); }
    const s = rn.getDrawingBufferSize(this.v2 = this.v2 || new THREE.Vector2()); this.size(s.x, s.y); rn.setRenderTarget(this.main); rn.render(W.sc, W.cm); W.calls = rn.info.render.calls; W.tris = rn.info.render.triangles; const { a, a2, b, b2, g, g2 } = this, B = this.mB.uniforms, G = this.mG.uniforms, C = this.mC.uniforms, blur = (x, y, k) => { for (const [f, t, dx, dy] of [[x, y, k / x.width, 0], [y, x, 0, k / x.height]]) { G.t.value = f.texture; G.s.value.set(dx, dy); this.pass(rn, this.mG, t); } };
    B.t.value = this.main.texture; B.th.value = 1.02; B.s.value.set(1.2 / this.w, 1.2 / this.h); this.pass(rn, this.mB, a); blur(a, a2, 1); B.t.value = a.texture; B.th.value = 0; B.s.value.set(1.5 / a.width, 1.5 / a.height); this.pass(rn, this.mB, b); blur(b, b2, 1.2);
    const p = (this.v3 = this.v3 || new THREE.Vector3()).set(...W.sd).normalize().multiplyScalar(500).add(W.cm.position).project(W.cm), n = Gfx.u.night.value, vis = p.z < 1 ? clamp(1.5 - Math.max(Math.abs(p.x), Math.abs(p.y)), 0, 1) : 0, ra = vis * (1 - n) * (1 - W.wx.cloud * .85) * (.16 + W.gold * .42); if (ra > .01) { this.mR.uniforms.d.value = this.main.depthTexture; this.mR.uniforms.p.value.set(p.x * .5 + .5, p.y * .5 + .5); this.pass(rn, this.mR, g); blur(g, g2, 1.3); }
    C.t.value = this.main.texture; C.b1.value = a.texture; C.b2.value = b.texture; C.r.value = g.texture; C.sc.value.copy(W.sun.color); C.ra.value = ra > .01 ? ra : 0; C.bl.value = .34 + n * .42; C.n.value = n; this.pass(rn, this.mC, null);
  },
};
