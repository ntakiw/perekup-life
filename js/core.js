/* Ядро: состояние, экономика, время, сделки, бизнес, сохранение. Без DOM, чтобы проверялось в node. */
const R = {
  f: (a, b) => a + Math.random() * (b - a),
  i: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  p: a => a[Math.floor(Math.random() * a.length)],
  c: p => Math.random() < p,
  w: a => { let s = a.reduce((x, y) => x + y[1], 0) * Math.random(); for (const [v, w] of a) if ((s -= w) <= 0) return v; return a[a.length - 1][0]; },
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const nice = n => n < 100 ? Math.max(1, Math.round(n)) : n < 1000 ? Math.round(n / 5) * 5 : n < 10000 ? Math.round(n / 50) * 50 : Math.round(n / 250) * 250;
const eur = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('ru-RU').replace(/\s/g, '\u202f') + ' €';
const hhmm = t => String(Math.floor(t % 1440 / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0');

const Core = {
  S: null, subs: {}, busy: null,
  on(e, f) { (this.subs[e] = this.subs[e] || []).push(f); },
  emit(e, ...a) { (this.subs[e] || []).forEach(f => f(...a)); },
  note(app, title, text, extra) { this.emit('note', { app, title, text, ...extra }); },
  id: () => 'x' + Math.random().toString(36).slice(2, 9),

  fresh(name) {
    const S = this.S = {
      v: 1, name: name || 'Перекуп', t: 9 * 60, cash: 500, bank: 0, loan: 0, debt: 0, xp: 0, lvl: 1, rep: 20,
      inv: [], tools: {}, listings: [], ads: [], chats: [], npcs: {}, meets: [], q: [], parts: [], log: [], days: {}, blocked: 0,
      idx: {}, hist: {}, sat: {}, ev: null, news: [], home: 0, props: {}, staff: [], cands: [], brand: 0, budget: 0, markup: 1.05, own: 0,
      rivals: RIVALS.map(r => ({ id: r.id, worth: r.worth })), auc: [], mall: [], dealer: [], ach: {}, ride: null, way: null, tut: 0,
      st: { sold: 0, bought: 0, meets: 0, found: 0, fakes: 0, cars: 0, carsSold: 0, fixed: 0, bestCut: 0, bestProfit: 0, auc: 0, profit: 0 },
      set: { vol: .6, mute: false, ai: true, wall: 0, quiet: false },
    };
    for (const c in CATS) { S.idx[c] = 1; S.hist[c] = [1]; }
    this.newDay(true);
    for (let i = 0; i < 16; i++) this.addListing(i < 4 ? { max: 420, cat: R.p(['phone', 'phone', 'audio', 'console']) } : {});
    this.addListing({ max: 300, hot: 1, cat: 'phone' });
    S.news.unshift({ t: S.t, text: 'У вас 500 € и телефон. Найдите в Market первую выгодную вещь.' });
    return S;
  },

  /* ---------- время ---------- */
  day: t => Math.floor(t / 1440) + 1,
  season() { return SEASONS[Math.floor((this.day(this.S.t) - 1) / 7) % 4]; },
  seasonNo() { return Math.floor((this.day(this.S.t) - 1) / 7) % 4; },
  look() { return this.S.look = this.S.look || { ...Man.HERO }; }, // внешность героя
  /* погода: своя для каждого четырёхчасового отрезка, зависит от сезона и не меняется после загрузки */
  weather(t) { const k = Math.floor(t / 240); if (k <= 2) return 'clear'; const h = Math.abs(Math.sin(k * 127.1 + 3.7) * 43758.5453) % 1, W = [[.5, .75, .93, 1], [.68, .87, .97, 1], [.32, .6, .87, 1], [.4, .62, .62, .7]][Math.floor((this.day(t) - 1) / 7) % 4]; return h < W[0] ? 'clear' : h < W[1] ? 'cloud' : h < W[2] ? 'rain' : h < W[3] ? 'fog' : 'snow'; },
  /* топливо и заряд, 0–100 % */
  fuel(it) { return it.fuel ??= R.i(28, 72); },
  fuelCost(it, n) { const m = MODEL[it.m]; return Math.max(1, Math.round(n * (m.type === 'kick' ? .04 : m.brand === 'Tesla' ? .22 : isCar(m) ? .62 : .16))); },
  refuel(it, n, where = 'АЗС', mul = 1) { n = Math.min(n, 100 - this.fuel(it)); if (n < 1) return 'Бак уже полный'; if (!this.pay(this.fuelCost(it, n) * mul, 'travel', where)) return 'Не хватает денег'; it.fuel += n; return ''; },
  wash(it) { if (it.washed && this.S.t - it.washed < 1440) return 'Машина ещё чистая'; if (!this.pay(8, 'repair', 'Мойка')) return 'Не хватает денег'; it.washed = this.S.t; if (it.cond < 90) it.cond++; return ''; },
  later(min, type, data) { this.S.q.push({ t: this.S.t + min, type, data }); this.S.q.sort((a, b) => a.t - b.t); },
  tick(min) {
    const S = this.S, end = S.t + min;
    while (S.t < end) {
      const step = Math.min(end - S.t, 60 - S.t % 60);
      S.t += step;
      while (S.q.length && S.q[0].t <= S.t) { const e = S.q.shift(); this.fire[e.type]?.call(this, e.data); }
      this.runMeets();
      if (S.t % 60 < 1e-6 || 60 - S.t % 60 < 1e-6) { S.t = Math.round(S.t); if (S.t % 1440 === 0) this.newDay(); this.hour(); }
    }
  },
  fire: {
    msg(d) { const c = this.chat(d.c); if (c && c.status !== 'closed') this.npcSay(c, d.lines, d.kind); },
    buyer(d) { this.addBuyer(d.ad); },
    deliver(d) { this.S.inv.push(d.item); this.note('market', 'Посылка доставлена', itemName(d.item)); },
    part(d) { const p = this.S.parts.find(p => p.id === d.id); if (p) { p.ready = true; this.note('garage', 'Запчасть пришла', FAULTS[p.f].n + ' · ' + p.name); } },
    claim(d) { Talk.claim(d); },
    claimEnd(d) { const c = this.chat(d.c); if (c?.claim && !c.claim.done) this.settle(c, false); },
    flake(d) { const m = this.S.meets.find(m => m.id === d.id); if (m?.status === 'set') { m.status = 'off'; const c = this.chat(m.chat); this.npcSay(c, Talk.say(c, 'flake')); c.status = 'closed'; this.note('msg', 'Встреча сорвалась', this.npc(c).name + ' не приедет'); } },
    back(d) { const c = this.chat(d.c); if (c?.status === 'left' && this.alive(c)) { c.status = 'open'; c.mood = 60; Talk.comeback(c); } },
  },
  newDay(first) {
    const S = this.S, d = this.day(S.t);
    S.days[d] = { in: 0, out: 0, profit: 0, sales: 0 };
    delete S.days[d - 60];
    if (!first) this.payday(d - 1);
    // рынок
    if (S.ev && S.ev.end <= d) S.ev = null;
    if (!S.ev && R.c(.35)) { const e = R.p(EVENTS); S.ev = { ...e, end: d + R.i(2, 4) }; this.news(e.t); }
    if ((d - 1) % 7 === 0) this.news(this.season().note);
    if (d % 28 === 26) { S.ev = { cat: 'all', mul: .85, t: 'Чёрная пятница: всё дешевле на три дня', end: d + 2 }; this.news(S.ev.t); }
    for (const c in CATS) { S.hist[c].push(+S.idx[c].toFixed(3)); if (S.hist[c].length > 30) S.hist[c].shift(); }
    // конкуренты
    for (const r of S.rivals) r.worth *= 1 + R.f(-.012, .034);
    if (!first && R.c(.18)) { const r = R.p(RIVALS); S.idx[r.cat] *= .93; this.news(`«${r.n}» демпингует: ${CATS[r.cat].name.toLowerCase()} подешевели`); }
    // витрины и рынок
    S.mall = Array.from({ length: 10 }, () => { const it = this.makeItem({ cat: R.w([['phone', 4], ['laptop', 2], ['console', 3], ['audio', 3], ['tv', 2], ['watch', 1]]), fresh: 1 }); return { item: it, price: nice(this.value(it) * (R.c(.18) ? R.f(.8, .9) : R.f(1.02, 1.12))) }; });
    S.dealer = Array.from({ length: 6 }, () => { const it = this.makeItem({ cat: R.c(.8) ? 'car' : 'moto', clean: 1 }); return { item: it, price: nice(this.value(it) * R.f(1.04, 1.16)) }; });
    S.listings = S.listings.filter(l => !l.stall || S.chats.some(c => c.listing === l.id && c.status === 'deal'));
    for (let i = 0; i < 7; i++) this.addListing({ stall: 1, cat: R.w([['phone', 6], ['laptop', 2], ['console', 3], ['audio', 3], ['watch', 1], ['rare', 1]]) });
    S.auc = Array.from({ length: 4 }, () => this.makeLot());
    S.cands = Array.from({ length: 4 }, () => { const k = R.p(['seller', 'seller', 'mech', 'scout', 'boss']), sk = R.i(1, 5); return { id: this.id(), role: k, skill: sk, name: this.nameNew().name, pay: Math.round(ROLES[k].pay * (.6 + sk * .22)) }; });
    // постоянные клиенты
    if (!first) for (const n of Object.values(S.npcs)) if (n.deals > 0 && n.rel >= 0 && R.c(n.p === 'regular' ? .22 : .07)) this.regularBack(n);
    // чистка
    S.chats = S.chats.filter((c, i) => i < 45 || c.status === 'open' || c.status === 'deal' || c.claim && !c.claim.done);
    S.meets = S.meets.filter(m => m.status === 'set' || m.status === 'here' || m.t > S.t - 2880);
    const used = new Set(S.chats.map(c => c.npc).concat(S.listings.map(l => l.npc)));
    for (const k in S.npcs) if (!used.has(k) && !S.npcs[k].deals) delete S.npcs[k];
    S.rep = clamp(S.rep + HOMES[S.home].rep, 0, 100);
    this.emit('day');
  },
  hour() {
    const S = this.S, h = Math.floor(S.t % 1440 / 60);
    for (const c in CATS) {
      let tgt = this.season().mul[c] || 1;
      if (S.ev && (S.ev.cat === c || S.ev.cat === 'all')) tgt *= S.ev.mul;
      S.idx[c] = clamp(S.idx[c] + (tgt - S.idx[c]) * .05 + R.f(-.008, .008), .5, 1.6);
    }
    for (const k in S.sat) if ((S.sat[k] *= .985) < .01) delete S.sat[k];
    // чужие объявления
    S.listings = S.listings.filter(l => l.stall || l.end > S.t || this.held(l));
    if (h >= 8 && h <= 23) {
      const n = S.listings.filter(l => !l.stall).length;
      if (n < 26 && R.c(n < 14 ? .95 : .55)) this.addListing({});
      if (R.c(.045)) { const l = this.addListing({ hot: 1 }); this.note('market', 'Срочная продажа', `${itemName(l.item)} за ${eur(l.ask)}`, { listing: l.id }); }
      if (R.c(.05)) {
        const l = R.p(S.listings.filter(l => !l.stall && !this.held(l))), r = R.p(RIVALS);
        if (l) { this.dropListing(l, `Уже продано. Забрал «${r.n}».`); }
      }
      for (const ad of S.ads) if (R.c(this.buyerRate(ad))) this.later(R.i(1, 55), 'buyer', { ad: ad.id });
    }
    if (h >= 9 && h < 21) this.shops();
    // неотвеченные чаты
    for (const c of S.chats) if (c.status === 'open' && !c.live && this.busy !== c.id) {
      const wait = S.t - c.last;
      if (c.from === 'npc' && c.side === 'buyer') {
        if (wait > 720) { c.status = 'closed'; if (R.c(.5)) this.npcSay(c, Talk.say(c, 'gaveUp')); }
        else if (wait > 240 && !c.nag) { c.nag = 1; this.npcSay(c, Talk.say(c, 'nag')); }
      } else if (wait > 2880) c.status = 'closed';
    }
    this.achieve();
    this.emit('hour', h);
  },
  news(text) { this.S.news.unshift({ t: this.S.t, text }); this.S.news.length = Math.min(this.S.news.length, 30); this.note('news', 'Новости рынка', text); },

  /* ---------- деньги ---------- */
  funds() { return this.S.cash + this.S.bank; },
  pay(sum, type, name) { // сначала наличные, затем счёт
    const S = this.S; sum = Math.round(sum);
    if (this.funds() < sum) return false;
    const c = Math.min(S.cash, sum); S.cash -= c; S.bank -= sum - c;
    this.tx(type, -sum, name); return true;
  },
  gain(sum, type, name, toBank) { sum = Math.round(sum); this.S[toBank ? 'bank' : 'cash'] += sum; this.tx(type, sum, name); },
  tx(type, sum, name, extra) {
    const S = this.S, d = S.days[this.day(S.t)];
    S.log.unshift({ t: S.t, type, sum, name, ...extra }); if (S.log.length > 250) S.log.length = 250;
    if (sum > 0) d.in += sum; else d.out -= sum;
    this.emit('money', sum);
  },
  maxLoan() { return nice(300 + 350 * this.S.lvl ** 1.5 + Math.max(0, this.worth()) * .3); },
  worth() {
    const S = this.S;
    return Math.round(S.cash + S.bank - S.loan + S.inv.reduce((a, i) => a + this.value(i, 1) * .85, 0)
      + Object.keys(S.props).reduce((a, p) => a + (PROPS[p].rent ? 0 : PROPS[p].price * .8), 0) + HOMES[S.home].price * .9);
  },
  xp(n) {
    const S = this.S; S.xp += Math.round(n);
    while (S.xp >= this.need(S.lvl + 1)) { S.lvl++; this.emit('level', S.lvl); }
  },
  need: l => 40 * (l - 1) ** 2,
  rank() { return RANKS.filter(r => r[0] <= this.S.lvl).pop()[1]; },
  rep(n) { this.S.rep = clamp(this.S.rep + n, 0, 100); },
  achieve() { for (const [id, n, , f] of ACH) if (!this.S.ach[id] && f(this.S)) { this.S.ach[id] = this.S.t; this.xp(25); this.emit('ach', n); } },

  /* ---------- товар ---------- */
  makeItem(o = {}) {
    const w = this.S ? Math.max(500, this.worth()) : 500;
    let pool = MODELS.filter(m => (!o.cat || m.cat === o.cat) && (!o.max || m.base <= o.max * 1.4));
    if (!pool.length) pool = MODELS.filter(m => m.cat === 'phone');
    const m = MODEL[o.m] || R.w(pool.map(m => [m, m.pop * (m.base < w * 2.5 ? 1 : m.base < w * 12 ? .22 : .03)]));
    const y = o.fresh ? m.y1 : R.i(m.y0, m.y1), veh = isVeh(m), age = Math.max(0, YEAR - y);
    const it = { id: this.id(), m: m.id, y, cond: o.fresh ? 100 : clamp(Math.round(100 - Math.random() ** 1.6 * 60 - R.f(0, 8)), 25, 99), faults: [], hist: [], color: R.i(0, 7), kit: {}, story: '', paid: 0, spent: 0, photos: [], loc: 'store' };
    const p = o.fresh ? 1 : .55;
    it.kit = veh ? { docs: R.c(.85), key: R.c(.6) } : { box: R.c(p), charge: R.c(p + .2), docs: R.c(p - .15) };
    if (o.fresh) { it.sealed = 1; it.story = 'новый, запечатан'; return it; }
    it.story = R.p(STORIES[veh ? 'veh' : m.cat === 'watch' || m.cat === 'rare' ? 'lux' : 'tech']);
    const set = faultSet(m), chance = o.clean ? 0 : veh ? clamp(.35 + age * .03, .4, .92) : .5;
    if (set.length) for (let n = 0, ch = chance; n < 4 && R.c(ch); n++, ch *= .55) {
      const f = R.p(set); if (!it.faults.some(x => x.f === f)) it.faults.push({ f, sev: +R.f(.5, 1.2).toFixed(2), known: false });
    }
    if (veh && m.type !== 'kick') {
      it.km = Math.max(900, Math.round(Math.min(age, 14) * R.f(8000, 19000) * (isCar(m) ? 1 : .3) / 100 + age * 20) * 100);
      if (!o.clean && age > 3 && R.c(.17)) { it.hist.push({ h: 'roll', known: false }); it.real = it.km; it.km = Math.round(it.km * R.f(.4, .65) / 100) * 100; }
      if (!o.clean && R.c(.13)) it.hist.push({ h: 'crash', known: false });
    } else if (['phone', 'audio', 'watch'].includes(m.cat) || m.type === 'card' || m.type === 'coin') {
      if (R.c(m.cat === 'watch' ? .16 : m.cat === 'phone' ? .05 : .09)) it.hist.push({ h: 'fake', known: false });
    }
    if (faultSet(m).includes('batt')) it.bat = it.faults.some(f => f.f === 'batt') ? R.i(61, 78) : R.i(81, 100);
    return it;
  },
  mint(it) { // цена идеального экземпляра этого года на сегодняшнем рынке
    const S = this.S, m = MODEL[it.m];
    return m.base * CATS[m.cat].dep ** (m.y1 - it.y) * S.idx[m.cat] * (1 - (S.sat[m.id] || 0));
  },
  fixCost(it, f) { // запчасть: зависит от марки, модели и тяжести поломки
    const m = MODEL[it.m], x = it.faults.find(x => x.f === f);
    const brand = { BMW: 1.25, 'Mercedes-Benz': 1.3, Audi: 1.2, Porsche: 1.35, Ferrari: 1.5, Lamborghini: 1.5, 'Rolls-Royce': 1.5, Lada: .7, Daewoo: .75, Apple: 1.15 }[m.brand] || 1;
    return Math.max(isCar(m) ? 35 : 6, nice(m.base * CATS[m.cat].dep ** (m.y1 - it.y) * FAULTS[f].cost * (x?.sev || 1) * brand * .8));
  },
  /* known=1: только то, что известно игроку */
  value(it, known) {
    const m = MODEL[it.m], see = x => !known || x.known;
    let v = this.mint(it) * (.4 + .6 * (it.cond / 100) ** 1.1), full = v;
    if (isVeh(m)) {
      v *= .93 + (it.kit.docs ? .05 : 0) + (it.kit.key ? .02 : 0);
      if (it.km) v *= clamp(1.06 - .1 * it.km / (isCar(m) ? 1 : .3) / Math.max(12000, Math.min(YEAR - it.y, 14) * 14000), .85, 1.05);
    } else v *= .88 + (it.kit.box ? .05 : 0) + (it.kit.charge ? .04 : 0) + (it.kit.docs ? .03 : 0);
    if (it.bat) v *= it.bat >= 80 ? .97 + (it.bat - 80) * .0015 : 1;
    if (it.alt) v *= 1 - .02 * it.alt;
    for (const h of it.hist) if (see(h)) v *= HIST[h.h].k;
    for (const f of it.faults) if (see(f)) v -= this.fixCost(it, f.f) * 1.45;
    return Math.max(full * .05, v);
  },
  invCap() { const S = this.S; return HOMES[S.home].items + Object.keys(S.props).reduce((a, p) => a + (PROPS[p].items || 0), 0); },
  carCap() { const S = this.S; return HOMES[S.home].cars + Object.keys(S.props).reduce((a, p) => a + (PROPS[p].cars || 0), 0); },
  stored(veh) { return this.S.inv.filter(i => i.loc === 'store' && isVeh(MODEL[i.m]) === !!veh); },
  hasRoom(it) { const v = isVeh(MODEL[it.m]); return this.stored(v).length < (v ? this.carCap() : this.invCap()); },
  item(id) { return this.S.inv.find(i => i.id === id); },
  removeItem(it) {
    const S = this.S; S.inv = S.inv.filter(i => i !== it); S.ads = S.ads.filter(a => a.item !== it.id); S.parts = S.parts.filter(p => p.item !== it.id);
    if (S.ride === it.id) { S.ride = null; this.emit('ride'); }
  },

  /* ---------- NPC и объявления ---------- */
  nameNew() { const g = R.c(.6) ? 'm' : 'f'; return { g, name: R.p(NAMES[g]) + ' ' + R.p(NAMES.last) + '.' }; },
  makeNpc(list) { const S = this.S, n = { id: this.id(), ...this.nameNew(), p: R.w(list), rel: 0, deals: 0, look: R.i(0, 9999), met: S.t }; S.npcs[n.id] = n; return n; },
  npc(c) { return this.S.npcs[c.npc]; },
  chat(id) { return this.S.chats.find(c => c.id === id); },
  listing(id) { return this.S.listings.find(l => l.id === id); },
  held(l) { return this.S.chats.some(c => c.listing === l.id && (c.status === 'deal' || this.busy === c.id || this.S.meets.some(m => m.chat === c.id && (m.status === 'set' || m.status === 'here')))); },
  alive(c) { return c.side === 'seller' ? !!this.listing(c.listing) : !!this.item(c.item); },
  addListing(o) {
    const S = this.S, it = this.makeItem(o), n = this.makeNpc(SELLER_P), P = PERSONAS[n.p], m = MODEL[it.m];
    const honest = R.c(P.hon);
    if (honest) it.faults.concat(it.hist).forEach(x => { if (x.h !== 'fake' && R.c(.55)) { x.known = true; x.priced = 1; } }); // priced: уже учтено в цене
    const seen = this.value(it, 1), ask = nice(Math.max(5, seen * (o.hot ? R.f(.5, .68) : R.f(.84, 1.2)) * (o.stall ? 1.03 : 1)));
    const want = R.f(.1, 1), min = nice(ask * (1 - .05 - .22 * want - (P.haggle > .15 ? .03 : 0)));
    const l = { id: this.id(), item: it, npc: n.id, ask, min, want, hot: o.hot ? 1 : 0, stall: o.stall ? 1 : 0, born: S.t, end: S.t + (o.hot ? R.i(200, 500) : R.i(900, 4300)), place: R.p(PLACES.filter(p => p.for === 'any' || p.for === (isVeh(m) ? 'veh' : 'tech'))).id };
    l.text = Talk.adText(l, n); S.listings.unshift(l); return l;
  },
  dropListing(l, why) {
    const S = this.S; S.listings = S.listings.filter(x => x !== l);
    for (const c of S.chats) if (c.listing === l.id && c.status !== 'closed') { if (why) this.npcSay(c, [why]); c.status = 'closed'; }
  },
  openChat(l) { // написать продавцу
    const S = this.S; let c = S.chats.find(c => c.listing === l.id);
    if (!c) { c = this.newChat({ side: 'seller', npc: l.npc, listing: l.id, itemRef: { ...l.item }, price: l.ask, limit: l.min, live: l.stall }); }
    return c;
  },
  newChat(o) {
    const n = this.S.npcs[o.npc], P = PERSONAS[n.p];
    const c = { id: this.id(), msgs: [], status: 'open', mood: 70 + (this.S.tools.suit ? 12 : 0), rounds: 0, unread: 0, last: this.S.t, from: 'me', myPrice: null, asks: [], pat: P.pat + (this.S.tools.suit ? 2 : 0), marks: {}, tests: {}, ...o };
    this.S.chats.unshift(c); return c;
  },
  chatItem(c) { return c.side === 'seller' ? this.listing(c.listing)?.item || c.itemRef : this.item(c.item) || c.itemRef; },
  npcSay(c, lines, kind) {
    for (const x of [].concat(lines)) if (x) c.msgs.push({ me: 0, t: this.S.t, x, k: kind });
    if (c.msgs.length > 60) c.msgs.splice(0, c.msgs.length - 60);
    c.last = this.S.t; c.from = 'npc'; c.unread += [].concat(lines).length;
    this.emit('msg', c);
  },
  mySay(c, x, k) { c.msgs.push({ me: 1, t: this.S.t, x, k }); c.last = this.S.t; c.from = 'me'; c.nag = 0; this.emit('msg', c); },

  adSlots() { return 3 + this.S.lvl; },
  makeAd(it, price, honest) {
    const S = this.S; if (S.ads.length >= this.adSlots() || S.ads.some(a => a.item === it.id)) return false;
    const ad = { id: this.id(), item: it.id, price, honest, born: S.t, seen: 0, hits: 0 };
    S.ads.push(ad); if (R.c(.8)) this.later(R.i(4, 25), 'buyer', { ad: ad.id }); return ad;
  },
  openVal(it, honest) { // сколько вещь стоит в глазах покупателя
    if (honest) return this.value(it, 1);
    const k = { ...it, faults: [], hist: [] }; return this.value(k);
  },
  photoQ(it) { return it.photos.length ? Math.min(1, it.photos.reduce((a, b) => a + b, 0) / 2.2) : 0; },
  buyerRate(ad) { // спрос: цена, фото, репутация, бренд, индекс рынка
    const it = this.item(ad.item); if (!it) return 0;
    const S = this.S, ratio = ad.price / this.openVal(it, ad.honest);
    return clamp((1.75 - ratio * 1.25) * (.5 + .7 * this.photoQ(it)) * (.75 + S.rep / 160) * (1 + S.brand * .05) * S.idx[MODEL[it.m].cat] * (it.adBoost ? 1.5 : 1), .01, .85);
  },
  buyerFor(it, ad, n) {
    const P = PERSONAS[n.p], S = this.S, v = this.openVal(it, ad ? ad.honest : true);
    return nice(v * R.f(.9, 1.13) * P.max * (1 + (S.rep - 20) / 900 + S.brand * .01 + (n.deals ? .03 : 0)));
  },
  addBuyer(adId) {
    const S = this.S, ad = S.ads.find(a => a.id === adId); if (!ad) return;
    const it = this.item(ad.item); if (!it) return; ad.seen++;
    const olds = Object.values(S.npcs).filter(n => n.deals && n.rel >= 0 && !S.chats.some(c => c.npc === n.id && c.status === 'open'));
    const n = olds.length && R.c(.2) ? R.p(olds) : this.makeNpc(BUYER_P);
    const max = this.buyerFor(it, ad, n);
    if (max < ad.price * .62) return; // слишком дорого для него, молча листает дальше
    ad.hits++;
    const c = this.newChat({ side: 'buyer', npc: n.id, item: it.id, itemRef: { ...it }, ad: ad.id, price: ad.price, limit: max, person: isVeh(MODEL[it.m]) || R.c(.18), honest: ad.honest });
    Talk.open(c); this.note('msg', n.deals ? 'Знакомый клиент' : 'Новый покупатель', n.name + ': ' + c.msgs[0].x, { chat: c.id });
  },
  regularBack(n) {
    const S = this.S, it = R.p(S.inv.filter(i => i.loc === 'store' && !S.ads.some(a => a.item === i.id))); if (!it) return;
    if (S.chats.some(c => c.npc === n.id && c.status === 'open')) return;
    const max = this.buyerFor(it, null, n);
    const c = this.newChat({ side: 'buyer', npc: n.id, item: it.id, itemRef: { ...it }, price: nice(this.value(it, 1) * 1.1), limit: max, person: isVeh(MODEL[it.m]), honest: true, again: 1 });
    this.later(R.i(500, 900), 'msg', { c: c.id, lines: Talk.say(c, 'regular'), kind: null });
  },

  /* ---------- сделки ---------- */
  buy(c, how) {
    const S = this.S, l = this.listing(c.listing); if (!l) return 'Объявление уже снято';
    const p = c.agreed || c.price, it = l.item;
    if (!this.hasRoom(it)) return isVeh(MODEL[it.m]) ? 'Негде поставить: нужен гараж, склад или жильё побольше' : 'Хранилище заполнено';
    if (!this.pay(p, 'buy', itemName(it))) return 'Не хватает денег: нужно ' + eur(p);
    const n = this.npc(c);
    it.paid = p; it.got = S.t; it.from = n.name; S.st.bought++;
    if (isCar(MODEL[it.m])) S.st.cars++;
    S.st.bestCut = Math.max(S.st.bestCut, 1 - p / l.ask);
    n.rel++; n.deals++; c.status = 'closed'; c.done = p; c.item = it.id; this.xp(8);
    c.msgs.push({ me: 0, t: S.t, x: 'Сделка завершена: ' + eur(p), k: 'sys' });
    S.listings = S.listings.filter(x => x !== l); this.endMeet(c);
    if (how === 'post') this.later(R.i(90, 200), 'deliver', { item: it });
    else { S.inv.push(it); if (isVeh(MODEL[it.m]) && !S.ride) { S.ride = it.id; } }
    this.achieve(); this.emit('deal', { buy: 1, item: it, price: p, post: how === 'post' }); return '';
  },
  sellTo(c) { // покупатель из чата
    const it = this.item(c.item); if (!it) { c.status = 'closed'; return 'Товара уже нет'; }
    const n = this.npc(c), p = c.agreed || c.price;
    c.status = 'closed'; c.done = p; n.deals++; n.rel += c.lied ? 0 : 1;
    c.msgs.push({ me: 0, t: this.S.t, x: 'Оплата получена: ' + eur(p), k: 'sys' });
    this.endMeet(c);
    // последствия: что покупатель обнаружит потом
    const open = new Set(c.told || []), bad = it.faults.filter(f => !(c.honest && f.known) && !open.has(f.f)), fake = it.hist.find(h => !(c.honest && h.known));
    const risk = bad.reduce((a, f) => a + f.sev * (f.known ? .4 : .16), 0) + (fake ? (fake.known ? .5 : .25) : 0);
    if (R.c(Math.min(.85, risk))) {
      const amt = nice(clamp(bad.reduce((a, f) => a + this.fixCost(it, f.f), 0) + (fake ? p * .5 : 0), 5, p * .8));
      this.later(R.i(600, 2600), 'claim', { c: c.id, amt, what: fake ? HIST[fake.h].n.toLowerCase() : FAULTS[bad[0].f].n.toLowerCase(), knew: bad.some(f => f.known) || !!fake?.known });
    }
    this.sold(it, p, c.lied || bad.some(f => f.known) ? 0 : .8, n.name); return '';
  },
  sold(it, p, rep, who) {
    const S = this.S, m = MODEL[it.m], profit = Math.round(p - it.paid - it.spent);
    this.removeItem(it); this.gain(p, 'sell', itemName(it));
    S.log[0].profit = profit; S.log[0].who = who;
    const d = S.days[this.day(S.t)]; d.profit += profit; d.sales++;
    S.st.sold++; S.st.profit += profit; if (isVeh(m)) S.st.carsSold++;
    S.st.bestProfit = Math.max(S.st.bestProfit, profit);
    S.sat[m.id] = Math.min(.4, (S.sat[m.id] || 0) + .05); S.idx[m.cat] *= .997;
    this.xp(10 + Math.max(0, profit) ** .62); if (rep) this.rep(rep);
    for (const c of S.chats) if (c.item === it.id && c.side === 'buyer' && c.status !== 'closed') { c.status = 'closed'; c.msgs.push({ me: 0, t: S.t, x: 'Товар продан другому покупателю', k: 'sys' }); this.endMeet(c); }
    this.achieve(); this.emit('deal', { item: it, price: p, profit });
  },
  quick(it, k) { return nice(Math.max(1, this.value(it) * k)); }, // скупщик видит всё: цена по реальному состоянию
  settle(c, pay) { // претензия после продажи
    const n = this.npc(c), k = c.claim; if (!k || k.done) return '';
    if (pay) { if (!this.pay(k.amt, 'refund', 'Возврат: ' + n.name)) return 'Не хватает денег'; this.S.days[this.day(this.S.t)].profit -= k.amt; this.S.st.profit -= k.amt; this.rep(2); n.rel++; this.npcSay(c, Talk.say(c, 'refunded')); }
    else { this.rep(k.knew ? -7 : -4); n.rel = -5; this.npcSay(c, Talk.say(c, 'angry')); this.note('msg', 'Репутация упала', n.name + ' пишет плохой отзыв'); }
    k.done = 1; c.status = 'closed'; return '';
  },

  /* ---------- встречи ---------- */
  setMeet(c, t, place) {
    const S = this.S; this.endMeet(c, 1);
    const pl = place || (c.side === 'seller' ? this.listing(c.listing)?.place : R.p(PLACES.filter(p => p.for === 'any')).id) || 'pk1';
    const m = { id: this.id(), chat: c.id, t: Math.round(t), place: pl, status: 'set' }; S.meets.push(m);
    if (R.c(PERSONAS[this.npc(c).p].ghost * .5)) this.later(Math.max(5, t - S.t - 25), 'flake', { id: m.id });
    this.emit('meet', m); return m;
  },
  meetOf(c) { return this.S.meets.find(m => m.chat === c.id && (m.status === 'set' || m.status === 'here')); },
  endMeet(c, quiet) { const m = this.meetOf(c); if (m) { m.status = 'done'; if (!quiet) { this.S.st.meets++; this.emit('meet', m); } } },
  runMeets() {
    const S = this.S;
    for (const m of S.meets) {
      const c = this.chat(m.chat); if (!c) { m.status = 'off'; continue; }
      if (m.status === 'set' && S.t >= m.t - 6) { m.status = 'here'; const n = this.npc(c); this.npcSay(c, Talk.say(c, 'here')); this.note('msg', n.name + ' на месте', PLACES.find(p => p.id === m.place).n, { chat: c.id }); this.emit('meet', m); }
      else if (m.status === 'here' && S.t > m.t + 100 && this.busy !== c.id) {
        m.status = 'off'; c.status = 'closed'; this.rep(-2); this.npc(c).rel--; this.npcSay(c, Talk.say(c, 'noShow')); this.note('msg', 'Вы пропустили встречу', 'Репутация снизилась'); this.emit('meet', m);
      }
    }
  },
  /* Проверка: возвращает системы, которые реально «видны» в этом тесте */
  runTest(c, it, test) {
    if (c.tests[test]) return c.tests[test];
    const hit = {};
    for (const f of it.faults) { const p = FAULTS[f.f].tests[test]; if (test === 'sto' || p && R.c(p)) hit[f.f] = 1; }
    for (const h of it.hist) if (HIST[h.h].test === test || test === 'sto') { if (test === 'sto' || h.h !== 'crash' || this.S.tools.gauge || R.c(.5)) hit[h.h] = 1; }
    return c.tests[test] = hit;
  },
  /* Игрок ставит диагноз. Верный — дефект становится аргументом, неверный злит продавца. */
  mark(c, it, key, sure) {
    const x = it.faults.find(f => f.f === key) || it.hist.find(h => h.h === key);
    if (x) {
      if (c.marks[key]) return true; c.marks[key] = 1;
      if (!x.known) { x.known = true; this.S.st.found++; if (key === 'fake') this.S.st.fakes++; this.xp(4); }
      const cut = x.priced ? 0 : x.f ? this.fixCost(it, x.f) * .75 : c.limit * (1 - HIST[key].k) * .75;
      c.limit = nice(Math.max(c.limit * .3, c.limit - cut)); c.arg = (c.arg || 0) + 1; this.achieve(); return true;
    }
    if (!sure) { c.mood -= 14; c.marks[key] = -1; } return false;
  },

  /* ---------- ремонт ---------- */
  order(it, f, kind) { // kind: orig | alt | fast
    const cost = Math.round(this.fixCost(it, f) * { orig: 1, alt: .62, fast: 1.3 }[kind]);
    if (this.S.parts.some(p => p.item === it.id && p.f === f)) return 'Уже заказано';
    if (!this.pay(cost, 'repair', 'Запчасть: ' + FAULTS[f].n.toLowerCase() + ', ' + itemName(it))) return 'Не хватает денег';
    it.spent += cost; const p = { id: this.id(), item: it.id, name: itemName(it), f, alt: kind === 'alt' }; this.S.parts.push(p);
    this.later(kind === 'fast' ? 20 : R.i(150, 360), 'part', { id: p.id }); return '';
  },
  labour(it, f, own) { return nice(this.fixCost(it, f) * (own ? .12 : .35) + (isVeh(MODEL[it.m]) ? 10 : 3)); },
  install(p, own) {
    const it = this.item(p.item), cost = this.labour(it, p.f, own);
    if (!this.pay(cost, 'repair', 'Работа: ' + itemName(it))) return 'Не хватает денег';
    it.spent += cost; it.faults = it.faults.filter(x => x.f !== p.f); if (p.alt) it.alt = (it.alt || 0) + 1; if (p.f === 'batt') it.bat = 100;
    this.S.parts = this.S.parts.filter(x => x !== p); this.S.st.fixed++; this.xp(6); this.achieve(); return '';
  },
  diagCost: it => isVeh(MODEL[it.m]) ? 45 : 12,
  diag(it) { if (!this.pay(this.diagCost(it), 'repair', 'Диагностика: ' + itemName(it))) return 'Не хватает денег'; it.spent += this.diagCost(it); it.checked = 1; it.faults.concat(it.hist).forEach(x => { if (!x.known) { x.known = true; this.S.st.found++; if (x.h === 'fake') this.S.st.fakes++; } }); this.achieve(); return ''; },
  cleanCost: it => nice(8 + MODEL[it.m].base * .02),
  clean(it) { if (!this.pay(this.cleanCost(it), 'repair', 'Чистка: ' + itemName(it))) return 'Не хватает денег'; it.spent += this.cleanCost(it); it.cleaned = 1; it.cond = Math.max(it.cond, Math.min(94, it.cond + R.i(6, 13))); return ''; },

  /* ---------- бизнес ---------- */
  buyProp(id) {
    const P = PROPS[id], S = this.S; if (S.lvl < P.lvl) return 'Нужен ' + P.lvl + ' уровень';
    if (!this.pay(P.price, 'invest', P.n)) return 'Не хватает денег: нужно ' + eur(P.price);
    S.props[id] = { up: 0 }; this.xp(30); this.achieve(); this.emit('prop', id); return '';
  },
  shopSlots(id) { return PROPS[id].slots + this.S.props[id].up * 4; },
  upCost(id) { return nice(PROPS[id].price * (.3 + this.S.props[id].up * .22)); },
  upProp(id) { const p = this.S.props[id]; if (p.up >= 5) return 'Максимум'; if (!this.pay(this.upCost(id), 'invest', 'Улучшение: ' + PROPS[id].n)) return 'Не хватает денег'; p.up++; this.xp(20); return ''; },
  brandCost() { return nice(2200 * 1.75 ** this.S.brand); },
  upBrand() { if (!this.S.props.office) return 'Сначала нужен офис'; if (this.S.brand >= 10) return 'Максимум'; if (!this.pay(this.brandCost(), 'invest', 'Развитие бренда')) return 'Не хватает денег'; this.S.brand++; this.xp(40); this.achieve(); return ''; },
  buyHome(i) { const cost = HOMES[i].price - HOMES[this.S.home].price * .9; if (!this.pay(cost, 'invest', HOMES[i].n)) return 'Не хватает денег: нужно ' + eur(cost); this.S.home = i; this.xp(60); return ''; },
  hire(id, prop) {
    const S = this.S, c = S.cands.find(c => c.id === id); if (!c) return 'Кандидат ушёл';
    if (ROLES[c.role].office && !S.props.office) return 'Нужен офис'; if (c.role === 'seller' && !prop) return 'Нужен магазин или автосалон';
    if (c.role === 'mech' && !S.props.garage && !S.props.ware) return 'Нужен гараж или склад';
    S.cands = S.cands.filter(x => x !== c); S.staff.push({ ...c, at: prop || null }); this.xp(10); return '';
  },
  fire_(id) { this.S.staff = this.S.staff.filter(x => x.id !== id); },
  shopIds() { return ['shop1', 'shop2', 'shop3', 'salon'].filter(p => this.S.props[p]); },
  shops() {
    const S = this.S, boss = S.staff.filter(x => x.role === 'boss').reduce((a, x) => a + x.skill * .05, 0);
    for (const id of this.shopIds()) {
      const team = S.staff.filter(x => x.role === 'seller' && x.at === id), P = PROPS[id]; if (!team.length) continue;
      const skill = team.reduce((a, x) => a + .5 + x.skill * .17, 0), flow = P.traffic * (1 + S.props[id].up * .15) * (1 + S.brand * .06) * (1 + boss) * (.7 + S.rep / 150);
      for (const it of S.inv.filter(i => i.loc === id)) {
        const p = .035 * skill * flow * clamp(2.6 - S.markup * 1.6, .05, 1.6);
        if (R.c(p)) this.sold(it, nice(this.value(it, 1) * S.markup * (1 + S.brand * .008)), .15, P.n);
      }
    }
  },
  payday(d) { // расходы и доходы за прошедший день
    const S = this.S, day = S.days[d + 1]; let due = 0;
    const bill = (sum, type, name) => { due += sum; const k = Math.min(sum, this.funds()); if (k > 0) this.pay(k, type, name); day.profit -= k; if (k < sum) S.debt += sum - k; };
    if (S.debt > 0) { const k = Math.min(S.debt, this.funds()); if (k > 0) this.pay(k, 'rent', 'Погашение долга'); S.debt -= k; }
    for (const p in S.props) bill(PROPS[p].daily, 'rent', (PROPS[p].rent ? 'Аренда: ' : 'Содержание: ') + PROPS[p].n);
    for (const w of S.staff) bill(w.pay, 'salary', 'Зарплата: ' + w.name);
    if (S.loan > 0) bill(Math.ceil(S.loan * .01), 'interest', 'Проценты по кредиту');
    if (S.bank > 100) this.gain(Math.min(2000, S.bank * .0015), 'interest', 'Проценты на остаток', 1);
    if (S.brand >= 3 && this.shopIds().length) { const inc = Math.round(S.brand ** 2 * 9 * this.shopIds().length * R.f(.7, 1.3)); this.gain(inc, 'brand', 'Аксессуары под своим брендом'); day.profit += inc; }
    if (S.debt > 0) {
      S.late = (S.late || 0) + 1; this.rep(-2); this.note('bank', 'Просрочка', 'Не хватило на счета: ' + eur(S.debt));
      if (S.late >= 3) { S.staff = []; if (S.props.garage) delete S.props.garage; S.debt = 0; S.late = 0; this.note('bank', 'Последствия долга', 'Сотрудники ушли, аренда гаража расторгнута'); }
    } else S.late = 0;
    // мастера
    let k = S.staff.filter(x => x.role === 'mech').reduce((a, x) => a + x.skill, 0);
    for (const it of S.inv) for (const f of [...it.faults]) if (k > 0 && !S.parts.some(p => p.item === it.id && p.f === f.f)) { const cost = this.fixCost(it, f.f); if (this.pay(cost, 'repair', 'Мастер: ' + itemName(it))) { it.spent += cost; it.faults = it.faults.filter(x => x !== f); if (f.f === 'batt') it.bat = 100; k--; S.st.fixed++; } }
    // закупщики
    let left = S.budget;
    for (const w of S.staff.filter(x => x.role === 'scout')) for (let i = 0; i < w.skill; i++) {
      if (left < 30) break;
      const it = this.makeItem({ max: Math.min(left, 3000), cat: R.p(['phone', 'phone', 'laptop', 'console', 'audio', 'tv', 'watch']) }); it.hist = []; it.faults.forEach(f => { f.known = true; });
      const p = nice(this.value(it) * R.f(.74, .92 - w.skill * .012)); if (p > left || !this.hasRoom(it)) continue;
      if (this.pay(p, 'buy', itemName(it))) { it.paid = p; it.got = S.t; it.from = w.name; S.inv.push(it); left -= p; const s = this.shopIds().find(id => id !== 'salon' && S.inv.filter(i => i.loc === id).length < this.shopSlots(id)); if (s) it.loc = s; }
    }
    this.note('bank', 'Итоги дня ' + d, `Расходы ${eur(due)}, продаж ${S.days[d]?.sales || 0}`);
  },

  /* ---------- аукцион ---------- */
  makeLot() {
    const it = this.makeItem({ cat: R.w([['rare', 5], ['watch', 3], ['car', 1.5], ['phone', 1], ['console', 1]]) }), v = this.value(it, 1);
    return { id: this.id(), item: it, cur: nice(v * R.f(.3, .5)), lead: null, bids: Array.from({ length: R.i(2, 4) }, () => ({ n: this.nameNew().name, max: v * R.f(.55, 1.12) })), done: 0 };
  },
  step: cur => nice(Math.max(5, cur * .06)),
  npcBid(lot) { const next = lot.cur + this.step(lot.cur), b = R.p(lot.bids.filter(b => b.n !== lot.lead && b.max >= next)); if (!b || !R.c(.8)) return false; lot.cur = next; lot.lead = b.n; return true; },
  myBid(lot, k = 1) { let next = lot.cur; for (let i = 0; i < k; i++) next += this.step(next); if (lot.lead === 'me') return 'Ваша ставка уже лидирует'; if (this.funds() < next) return 'Не хватает денег'; if (!this.hasRoom(lot.item)) return 'Негде хранить'; lot.cur = next; lot.lead = 'me'; return ''; },
  endLot(lot) {
    lot.done = 1; if (lot.lead !== 'me') return false;
    if (!this.hasRoom(lot.item) || !this.pay(lot.cur, 'buy', 'Аукцион: ' + itemName(lot.item))) { lot.lead = null; return false; }
    const it = lot.item; it.paid = lot.cur; it.got = this.S.t; it.from = 'Аукционный дом'; this.S.inv.push(it); this.S.st.auc++; this.S.st.bought++; this.xp(20); this.achieve(); return true;
  },
  buyShelf(list, e) { // магазин ТЦ и автоцентр
    const it = e.item; if (!this.hasRoom(it)) return isVeh(MODEL[it.m]) ? 'Негде поставить машину' : 'Хранилище заполнено';
    if (!this.pay(e.price, 'buy', itemName(it))) return 'Не хватает денег';
    it.paid = e.price; it.got = this.S.t; it.from = 'Магазин'; this.S.inv.push(it); list.splice(list.indexOf(e), 1); this.S.st.bought++; if (isCar(MODEL[it.m])) this.S.st.cars++;
    if (isVeh(MODEL[it.m]) && !this.S.ride) { this.S.ride = it.id; this.emit('ride'); } this.achieve(); return '';
  },

  /* ---------- сохранение ---------- */
  KEY: 'perekup-life-v1', cloud: null, cloudBusy: false,
  local() { try { return JSON.parse(localStorage.getItem(this.KEY)); } catch { return null; } },
  save() {
    if (!this.S) return; this.S.saved = Date.now();
    try { localStorage.setItem(this.KEY, JSON.stringify(this.S)); } catch { /* приватный режим: остаётся облако */ }
  },
  async saveCloud() { // одна запись за раз
    if (!this.cloud || !this.S || this.cloudBusy) return; this.cloudBusy = true;
    try { await this.cloud.set({ json: JSON.stringify(this.S), saved: this.S.saved || Date.now() }); } catch (e) { console.warn('cloud save', e?.code); }
    this.cloudBusy = false;
  },
};
const itemName = it => MODEL[it.m].name + (isVeh(MODEL[it.m]) || MODEL[it.m].cat === 'rare' && isVeh(MODEL[it.m]) ? ', ' + it.y : '');
