/* Запуск, игровой цикл, меню и связь ядра с интерфейсом. */
const Main = {
  on: false,
  async boot() {
    const auto = window.claude?.hot; this.icons(); await Promise.race([document.fonts?.load?.('40px "Dela Gothic One"', 'РЫНОК'), sleep(2500)]).catch(() => 0); const paint = () => Promise.race([new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60)))), sleep(1500)]); await paint(); // надпись о загрузке и меню показываются до тяжёлой работы
    try { World.init($('#cv')); } catch (e) { console.error(e); $('#load').textContent = 'Не получилось запустить 3D. Включите аппаратное ускорение (WebGL) в браузере и обновите страницу.'; return; }
    this.menu(); this.events(); await paint(); this.loop(); let play = false;
    auto?.snapshot?.(() => { if (this.on) { Core.save(); return { play: 1 }; } return {}; }); auto?.ready?.(d => { play = !!d?.play; if (play && Core.local()) this.play(Core.local()); });
    const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
    use('sample').then(s => { Talk.sample = s; Phone.app === 'settings' && Phone.draw(); });
    try { // облачное сохранение: личный документ игрока
      const [db, user] = await Promise.all([use('db'), use('user')]); const id = db && user ? await user.id() : null; if (!id) return;
      const doc = db.doc('data/users/' + id + '/save'), snap = await doc.get(), d = snap.exists ? snap.data() : null; if (snap.metadata?.fromCache && !snap.exists) return; Core.cloud = doc;
      if (d?.json && !this.on && d.saved > (Core.local()?.saved || 0)) { this.cloudSave = JSON.parse(d.json); this.menu(); }
    } catch (e) { console.warn('cloud', e?.code || e); }
  },
  icons() {
    $('#dock').innerHTML = [['quest', 'list', 'Задания', 'J'], ['inv', 'box', 'Инвентарь', 'I'], ['car', 'car', 'Транспорт', 'V'], ['biz', 'biz', 'Бизнес', 'B']].map(([k, i, n, q]) => `<button data-a="open:${k}" id="d_${k}" aria-label="${n}">${I[i]}<kbd>${q}</kbd></button>`).join('') + `<button data-a="ptoggle" id="phonebtn" aria-label="Телефон">${I.phone}<kbd>P</kbd><em id="badge" hidden></em></button>`;
    $('#cbtn').innerHTML = [['engine', 'power', 'Двигатель', 'Q'], ['lamps', 'lamp', 'Фары', 'L'], ['cam', 'eye', 'Вид из салона', 'C'], ['horn', 'horn', 'Сигнал', 'H']].map(([k, i, n, q]) => `<button data-a="drive:${k}" id="c_${k}" aria-label="${n}">${I[i]}<kbd>${q}</kbd></button>`).join('') + `<button id="c_hb" aria-label="Ручной тормоз">${I.brake}<kbd>␣</kbd></button>`; const hb = $('#c_hb'); hb.onpointerdown = () => { World.hb = 1; }; hb.onpointerup = hb.onpointerleave = hb.onpointercancel = () => { World.hb = 0; }; $('#panel .xb').innerHTML = $('.pclose').innerHTML = I.x; $('#phead>button').innerHTML = I.back; },
  saved() { const l = Core.local(), c = this.cloudSave; return c && (!l || c.saved > l.saved) ? c : l; },
  menu() {
    if (this.on) { Core.save(); Core.saveCloud(); } this.on = false; Phone.hide(); UI.close(); if (World.test) World.endTest(); World.calm(); Snd.rain(0); if (World.car) World.leave(1); Deal.close(1); World.mode = 'menu'; World.man && (World.man.visible = false); document.body.classList.add('inmenu'); const s = this.saved();
    $('#menu').innerHTML = `<div class="mt"><h1><span>Перекуп</span><b>LIFE</b></h1><p>500 € в кармане, телефон в руке и целый город продавцов, которые чего-то недоговаривают.</p>${s ? `<button class="b p xl" id="cont">Продолжить: ${esc(s.name)}, день ${Core.day(s.t)}</button>` : ''}<form id="newg"><label for="pname">Как вас зовут?</label><div><input id="pname" maxlength="16" autocomplete="off" value="${esc(s?.name || '')}" placeholder="Имя"><button class="b ${s ? '' : 'p'} xl">Новая игра</button></div><small id="warn" hidden>Старое сохранение будет стёрто. Нажмите ещё раз, чтобы начать заново.</small></form><details><summary>Управление</summary><dl class="keys">${[['WASD', 'идти и рулить'], ['Shift', 'бег'], ['Мышь', 'камера, колесо меняет расстояние'], ['E', 'взаимодействие'], ['F', 'сесть в машину и выйти'], ['Q', 'двигатель'], ['L', 'фары'], ['C', 'вид из салона'], ['H', 'сигнал'], ['Пробел', 'ручной тормоз'], ['P', 'телефон'], ['M', 'карта'], ['J', 'задания'], ['I', 'инвентарь'], ['V', 'меню машины']].map(([k, t]) => `<dt><kbd>${k}</kbd></dt><dd>${t}</dd>`).join('')}</dl><p>На телефоне слева джойстик, справа кнопки, камера пальцем, расстояние щипком.</p></details></div>`;
    $('#cont')?.addEventListener('click', () => this.play(s)); let sure = !s; $('#newg').onsubmit = e => { e.preventDefault(); if (!sure) { sure = true; $('#warn').hidden = false; return; } Core.fresh($('#pname').value.trim() || 'Перекуп'); this.play(Core.S, 1); };
  },
  play(S, fresh) {
    Snd.init(); Core.S = S; const d = Core.S.set; d.ai = d.ai !== false; Snd.vol(); World.quality(!!d.low); World.start(); document.body.classList.remove('inmenu'); $('#menu').innerHTML = ''; this.on = true; UI.hud(); Core.save();
    for (const c of S.chats) { c.wait = 0; delete c.here; c.pend = ''; const m = c.msgs[c.msgs.length - 1]; if (m?.me && c.status === 'open' && !c.live) { const t = m.x; Talk.apply(c, m.k === 'photo' ? Talk.onPhoto(c) : Talk.local(c, t)); } } // ответ, прерванный закрытием игры
    if (fresh) setTimeout(() => { if (this.on) UI.toast(matchMedia('(pointer:coarse)').matches ? 'Откройте телефон: в Market уже есть срочная продажа' : 'Нажмите P или кнопку телефона: в Market уже есть срочная продажа', '', () => Phone.show('market')); }, 900);
  },
  events() {
    Core.on('note', n => { if (!this.on) return; const vis = n.chat && (Phone.open && Phone.app === 'chat' && Phone.arg === n.chat || UI.modal === 'deal' && Deal.c?.id === n.chat); if (!vis && !Core.S.set.quiet) { n.app === 'msg' ? Snd.msg() : Snd.note(); UI.toast(`<i class="ap" style="background:${(Phone.APPS.find(a => a[0] === n.app) || [])[3] || '#c98a12'}">${I[(Phone.APPS.find(a => a[0] === n.app) || [])[2]] || I.check}</i><span><b>${esc(n.title)}</b>${esc(n.text)}</span><time>сейчас</time>`, 'n', () => { if (UI.modal === 'deal') return; if (n.chat) Phone.show('chat', n.chat); else if (n.listing) Phone.show('listing', n.listing); else if (n.app === 'news') Phone.show('news'); else if (n.app === 'bank') UI.open('fin'); }); } if (UI.ff && UI.ffStop && ['msg', 'market', 'garage'].includes(n.app)) UI.ff = 0; });
    Core.on('msg', c => { if (Phone.open && Phone.app === 'chat' && Phone.arg === c.id && !c.msgs[c.msgs.length - 1].me) Snd.tone(740, 0, .07, 'sine', .1); Phone.refresh(c); }); Core.on('typing', c => Phone.refresh(c)); Core.on('chat', c => Phone.refresh(c));
    Core.on('ai', () => { if (Phone.app === 'settings') Phone.draw(); }); Core.on('left', c => { if (Deal.c === c) setTimeout(() => Deal.c === c && Deal.close(), 1500); });
    Core.on('ride', () => { if (World.car && !World.test) World.leave(1); World.setRide(); });
    Core.on('deal', d => { if (d.buy) { Snd.pay(); this.pop('−' + eur(d.price), 'neg'); if (!d.post && isVeh(MODEL[d.item.m]) && Core.S.ride === d.item.id && !World.ride) { const A = Object.values(World.actors).find(a => a.c.item === d.item.id); if (!A) World.callRide(); } } else { Snd.cash(); this.pop('+' + eur(d.price), 'pos'); UI.toast(`<b>Сделка завершена</b>${esc(itemName(d.item))}: ${d.profit < 0 ? 'убыток' : 'прибыль'} ${eur(Math.abs(d.profit))}`, d.profit < 0 ? 'bad' : 'good'); } Core.save(); });
    Core.on('level', l => { Snd.level(); setTimeout(() => { if (!UI.modal && !World.test && !Phone.open) UI.open('level', l); else UI.toast(`<b>${l} уровень</b>${Core.rank()}`, 'good'); }, 700); }); Core.on('ach', n => { Snd.level(); UI.toast(`<b>Достижение</b>${esc(n)}`, 'good'); });
    Core.on('hour', () => { Core.save(); if (Phone.open && ['home', 'market', 'msg', 'news'].includes(Phone.app)) Phone.draw(); });
    addEventListener('keydown', e => { if (!this.on || e.repeat || e.ctrlKey || e.metaKey) return; if (e.key === 'Escape') { if (UI.modal) UI.close(); else if (Phone.open) Phone.hide(); else UI.open('map'); return; } if (e.target.closest?.('input,textarea')) return; const k = e.code; if (k === 'KeyE' || k === 'Enter' && !e.target.closest?.('button')) this.use(); if (UI.modal) return; if (k === 'KeyF') World.toggleCar(); if (k === 'KeyP' || k === 'Tab') { e.preventDefault(); Phone.toggle(); } if (k === 'KeyM') UI.open('map'); if (k === 'KeyI') UI.open('inv'); if (k === 'KeyB') UI.open('biz'); if (k === 'KeyJ') UI.open('quest'); if (k === 'KeyV') UI.open('car'); if (World.car) this.drive({ KeyQ: 'engine', KeyL: 'lamps', KeyC: 'cam', KeyH: 'horn' }[k]); });
    addEventListener('pointerdown', () => Snd.init()); for (const ev of ['pagehide', 'visibilitychange']) addEventListener(ev, () => { if (this.on) { Core.save(); if (document.hidden) Core.saveCloud(); } }); setInterval(() => { if (this.on) Core.saveCloud(); }, 45000);
    // сенсорное управление
    const j = $('#joy'), kn = $('#knob'); let id = null; const mv = e => { const r = j.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); World.joy = { x: x / l, y: -y / l }; kn.style.transform = `translate(${x / l * 36}px,${y / l * 36}px)`; };
    j.onpointerdown = e => { id = e.pointerId; j.setPointerCapture(id); mv(e); }; j.onpointermove = e => { if (e.pointerId === id) mv(e); }; j.onpointerup = j.onpointercancel = () => { id = null; World.joy = { x: 0, y: 0 }; kn.style.transform = ''; };
  },
  drive(k) { const C = World.cs, c = World.cam; if (!World.car || !k) return; if (k === 'engine') World.engine(); if (k === 'lamps') { C.lamps = !C.lamps; Snd.click(); } if (k === 'horn') Snd.horn(); if (k === 'cam') { if (!World.car.body) return UI.toast('На этом транспорте только внешняя камера'); c.cock = c.cock ? 0 : 1; c.yaw = World.P.r; c.free = 0; c.pitch = .2; } },
  pop(t, c) { const e = document.createElement('div'); e.className = 'pop ' + c; e.textContent = t; $('#hud').append(e); setTimeout(() => e.remove(), 1600); },
  use() {
    if (!this.on || UI.modal || Phone.open) return; const n = World.near; if (!n) return; Snd.init();
    if (World.busy()) return; if (n.t === 'poi') World.enterPoi(n.p, () => this.on && UI.open('poi', n.p.id)); if (n.t === 'gas') UI.open('poi', n.p.id); if (n.t === 'bench') World.sit(n.b); if (n.t === 'stand') { World.bench = null; World.man.state = 'idle'; } if (n.t === 'stall') { World.P.r = Math.PI; Man.gesture(World.man, 'talk', 2); Deal.start(Core.openChat(n.l)); } if (n.t === 'ride' || n.t === 'exit') World.toggleCar(); if (n.t === 'meet') { if (World.car) World.leave(); Deal.start(n.A.c, n.A); }
  },
  loop() {
    let p = performance.now(), h = 0; const f = t => { requestAnimationFrame(f); const dt = Math.min(.05, (t - p) / 1000); p = t; if (document.hidden) return;
      if (this.on) { if (UI.ff) { Core.tick(Math.min(UI.ff - Core.S.t, dt * 75)); if (Core.S.t >= UI.ff - .01) UI.ff = 0; } else if (!UI.modal) Core.tick(dt); document.body.classList.toggle('ff', !!UI.ff); if ((h += dt) > .1) { h = 0; UI.hud(); const f = $('#fps'); f.hidden = !Core.S.set.fps; if (!f.hidden) f.textContent = `${Gfx.fps} к/с, расчёт ${Gfx.ms.toFixed(1).replace('.', ',')} мс`; const c = $('#ptime'); if (Phone.open && c) c.textContent = hhmm(Core.S.t); } }
      const c0 = performance.now(); World.update(dt); if (this.on && World.car) UI.dial(); Gfx.meter(World, t, performance.now() - c0); }; requestAnimationFrame(f);
  },
};
Object.assign(UI.do, { use() { Main.use(); }, car() { if (UI.modal === 'car') UI.close(); World.toggleCar(); }, drive(k) { Main.drive(k); } });
Main.boot();
