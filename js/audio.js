/* Все звуки синтезируются. Стук двигателя и хрип динамика — часть осмотра, а не украшение. */
const Snd = {
  ctx: null, out: null, eng: null,
  init() { if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; this.ctx = new A(); this.out = this.ctx.createGain(); this.out.connect(this.ctx.destination); this.vol(); },
  vol() { if (this.out) { const s = Core.S?.set; this.out.gain.value = s?.mute ? 0 : (s?.vol ?? .6); } },
  tone(f, t = 0, d = .12, type = 'sine', g = .2, to) { if (!this.ctx) return; const c = this.ctx, o = c.createOscillator(), a = c.createGain(), s = c.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d); a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(g, s + .008); a.gain.exponentialRampToValueAtTime(.0008, s + d); o.connect(a); a.connect(this.out); o.start(s); o.stop(s + d + .02); },
  noise(t = 0, d = .1, g = .15, f = 1200, q = 1, type = 'bandpass') { if (!this.ctx) return; const c = this.ctx, n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * d, c.sampleRate), D = b.getChannelData(0); for (let i = 0; i < D.length; i++) D[i] = Math.random() * 2 - 1; n.buffer = b; const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const a = c.createGain(), s = c.currentTime + t; a.gain.setValueAtTime(g, s); a.gain.exponentialRampToValueAtTime(.001, s + d); n.connect(F); F.connect(a); a.connect(this.out); n.start(s); },
  click() { this.tone(620, 0, .05, 'triangle', .1, 420); }, open() { this.tone(300, 0, .14, 'sine', .1, 620); }, close() { this.tone(520, 0, .12, 'sine', .08, 260); },
  msg() { this.tone(880, 0, .1, 'sine', .22); this.tone(1318, .09, .2, 'sine', .2); }, sent() { this.tone(520, 0, .09, 'sine', .1, 900); }, note() { this.tone(660, 0, .1, 'triangle', .16); this.tone(990, .1, .16, 'triangle', .13); },
  cash() { [1046, 1318, 1568, 2093].forEach((f, i) => this.tone(f, i * .06, .22, 'triangle', .16)); this.noise(.02, .12, .1, 6000); }, pay() { this.noise(0, .07, .16, 3200); this.noise(.08, .09, .12, 2400); this.tone(330, .1, .16, 'triangle', .1, 220); },
  bad() { this.tone(220, 0, .22, 'sawtooth', .09, 140); }, level() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, i * .09, .4, 'triangle', .16)); }, gavel() { this.noise(0, .08, .5, 500); this.tone(160, 0, .1, 'square', .16, 80); },
  shutter() { this.noise(0, .04, .3, 4000); this.noise(.08, .05, .25, 2500); }, door() { this.noise(0, .09, .35, 260); this.tone(90, 0, .12, 'sine', .3, 50); }, step() { this.noise(0, .05, .05, 700); }, horn() { this.tone(392, 0, .3, 'square', .06); this.tone(494, 0, .3, 'square', .06); }, thud(g = .3) { this.noise(0, .14, g, 180); },
  /* мелодия для проверки динамика; broken добавляет хрип */
  melody(broken) { [523, 659, 784, 1046, 784, 880, 1046, 1318].forEach((f, i) => { this.tone(f, i * .19, .3, 'triangle', .22); if (broken) { this.tone(f * .5, i * .19, .22, 'sawtooth', .1); this.noise(i * .19 + R.f(0, .08), .13, .3, 2800, .6); } }); },
  motor(broken) { this.tone(110, 0, 1.6, 'triangle', .2, 128); if (broken) for (let i = 0; i < 11; i++) this.noise(i * .15, .06, .3, R.f(500, 1500), 4); },
  /* двигатель: rpm 0..1, knock — стук, weak — стартёр еле крутит */
  engineOn(o = {}) {
    if (!this.ctx) return; this.engineOff(); const c = this.ctx, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0;
    const a = c.createOscillator(), b = c.createOscillator(), e = c.createGain(); a.type = 'sawtooth'; b.type = 'square'; e.gain.value = o.electric ? .1 : .5; a.connect(f); b.connect(e); e.connect(f); f.connect(g); g.connect(this.out);
    const lag = o.crank ? (o.weak ? 2.2 : .7) : 0; if (o.crank) for (let i = 0; i < (o.weak ? 7 : 4); i++) this.noise(i * (o.weak ? .3 : .16), .1, .2, 300);
    g.gain.setValueAtTime(0, c.currentTime + lag); g.gain.linearRampToValueAtTime(o.g || .1, c.currentTime + lag + .25); a.start(); b.start();
    const E = this.eng = { a, b, g, f, o, rpm: 0 }; this.rev(.12);
    if (o.knock) E.t = setInterval(() => { if (this.eng === E) this.noise(0, .045, .16 + Math.random() * .16, 900 + Math.random() * 500, 5); }, 135);
  },
  rev(r) { const E = this.eng; if (!E) return; const t = this.ctx.currentTime, k = E.o.electric ? 4 : 1; E.a.frequency.setTargetAtTime((42 + r * 130) * k, t, .08); E.b.frequency.setTargetAtTime((21 + r * 65) * k, t, .08); E.f.frequency.setTargetAtTime(320 + r * 1300, t, .1); },
  engineOff() { const E = this.eng; if (!E) return; this.eng = null; clearInterval(E.t); const t = this.ctx.currentTime; E.g.gain.cancelScheduledValues(t); E.g.gain.setTargetAtTime(0, t, .08); E.a.stop(t + .5); E.b.stop(t + .5); },
};
