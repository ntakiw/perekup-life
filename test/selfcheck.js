/* node test/selfcheck.js — проверка экономики и диалогов без браузера */
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = ['data', 'core', 'talk'].map(f => fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')).join('\n');
new Function('assert', 'localStorage', src + `
(async () => {
  Talk.fast = true; const S = () => Core.S;
  // разбор речи
  const U = (t, ref, m) => Talk.understand(t, ref, m || '');
  for (const [t, ref, want, m] of [['Давай за 300 €', 320, 300], ['отдашь за 280?', 320, 280], ['Давай 6 800 €', 8000, 6800], ['6.8к и забираю', 8000, 6800], ['семь тысяч двести', 8000, null], ['за 6 тысяч', 8000, 6000], ['за 6 отдашь?', 8000, 6000], ['триста пятьдесят', 400, 350],
    ['iPhone 13 ещё продаётся?', 355, null, 'Apple iPhone 13'], ['встретимся в 18:00', 300, null], ['завтра в 15', 300, null], ['аккумулятор 85%?', 100, null], ['120 евро за iPhone 12', 265, 120, 'Apple iPhone 12'], ['пробег 150000 км?', 90000, null]])
    if (want !== null || !/семь/.test(t)) assert.strictEqual(U(t, ref, m).price, want, t);
  assert.strictEqual(U('семь тысяч двести', 8000).price >= 7000, true);
  assert(U('Есть какие-то проблемы?', 100).faults && U('Какая последняя цена?', 100).last && U('можно встретиться?', 100).meet && U('Хорошо, договорились!', 100).deal && !U('не договорились', 100).deal);
  for (const t of ['Есть проблемы?', 'Плохо работает', 'где находится?', 'неплохое состояние']) assert(!U(t, 100).rude, t); assert(U('ты дурак?', 100).rude);
  assert.deepStrictEqual(Talk.time(' завтра в 15 '), { d: 1, h: 15, m: 0 }); assert.strictEqual(Talk.time(' через 2 часа ').rel, 120);

  // инвариант торга: сделка никогда не выходит за предел NPC
  let deals = 0, sumCut = 0;
  for (let i = 0; i < 600; i++) {
    Core.fresh('Тест'); const l = Core.addListing({}), c = Core.openChat(l), lim = c.limit;
    for (let k = 0; k < 14 && c.status === 'open'; k++) await Talk.send(c, 'за ' + Math.round(l.ask * (.6 + k * .03)) + ' € отдашь?');
    if (c.status === 'deal') { assert(c.agreed >= lim && c.agreed <= l.ask, 'предел продавца ' + c.agreed + ' ' + lim); deals++; sumCut += 1 - c.agreed / l.ask; }
  }
  assert(deals > 200); console.log('продавцы: сделок', deals, 'из 600, средняя скидка', (sumCut / deals * 100).toFixed(1) + '%');
  deals = 0;
  for (let i = 0; i < 600; i++) {
    Core.fresh('Тест'); const it = Core.makeItem({ cat: 'phone' }); S().inv.push(it); it.paid = 50;
    const ad = Core.makeAd(it, nice(Core.value(it, 1) * 1.05), false); S().q = []; for (let k = 0; k < 8 && !S().chats.length; k++) Core.addBuyer(ad.id);
    const c = S().chats[0]; if (!c) continue; const max0 = c.limit, before = S().cash;
    const L2 = ['Да, продаётся', 'Состояние хорошее', 'Да, всё есть', 'Работает', 'Да'];
    for (let k = 0; k < 16 && c.status === 'open'; k++) await Talk.send(c, c.offer ? 'Давай за ' + Math.max(c.offer, Math.round(ad.price * (1 - k * .01))) + ' €' : L2[k % 5]);
    if (c.person && c.status === 'deal') { assert(c.prop); await Talk.send(c, 'да, подходит'); assert(Core.meetOf(c) || c.gone || c.status === 'left', 'встреча назначена'); }
    if (c.done) { assert(c.done <= max0 * 1.03 + 5, c.done + '>' + max0); assert.strictEqual(S().cash, before + c.done); assert(!S().inv.includes(it)); deals++; }
  }
  assert(deals > 200); console.log('покупатели: закрыто', deals);

  // проверка ответов модели
  Core.fresh('Т'); const l = Core.addListing({}), c = Core.openChat(l);
  assert.strictEqual(Talk.check(c, { say: ['ок'], act: 'accept', price: c.limit - 5 }), null); assert.strictEqual(Talk.check(c, { say: 'x' }), null);
  assert.strictEqual(Talk.check(c, { say: ['Ладно, ' + c.limit + ' €'], act: 'accept', price: c.limit }).act, 'accept');

  // покупка: деньги, инвентарь, снятие объявления; нехватка денег ничего не меняет
  S().cash = 1e6; c.agreed = c.limit; assert.strictEqual(Core.buy(c), ''); assert.strictEqual(S().cash, 1e6 - c.done); assert(S().inv.length === 1 && !Core.listing(l.id));
  const l2 = Core.addListing({}), c2 = Core.openChat(l2); S().cash = 0; S().bank = 0; assert(Core.buy(c2)); assert(Core.listing(l2.id) && S().inv.length === 1);

  // «отдай за 1 евро» это цена, а после договорённости вопросы не меняют сделку
  assert.strictEqual(Talk.understand('Отдай за 1 евро', 50, '').price, 1);
  { Core.fresh('Вопрос'); const c = Core.openChat(S().listings.find(l => !isVeh(MODEL[l.item.m]))); c.status = 'deal'; c.agreed = c.price; for (const q of ['А дефекты есть?', 'Коробка есть? А скидка?', 'Какой пробег?']) { const r = Talk.local(c, q); assert(r.lines.length && r.act === 'none', q); assert.strictEqual(c.agreed, c.price); } }

  // год жизни компании без ошибок и NaN
  Core.fresh('Год'); S().cash = 4e5; S().lvl = 20; Object.keys(PROPS).forEach(p => assert.strictEqual(Core.buyProp(p), '')); S().budget = 900;
  for (const [r, at] of [['seller', 'shop1'], ['seller', 'salon'], ['mech'], ['scout'], ['boss']]) S().staff.push({ id: Core.id(), role: r, skill: 4, name: r, pay: 60, at });
  const w0 = Core.worth();
  for (let d = 0; d < 120; d++) { Core.tick(1440); if (d % 5 === 0) { const it = Core.makeItem({ cat: 'car', max: 6000 }); it.paid = 1500; it.loc = 'salon'; S().inv.push(it); } }
  assert(Number.isFinite(Core.worth()) && Number.isFinite(S().cash) && S().cash >= 0 && S().bank >= 0);
  console.log('120 дней: капитал', w0, '→', Core.worth(), 'продано', S().st.sold, 'сохранение КБ', Math.round(JSON.stringify(S()).length / 1024));

  // экономика новичка: перекуп без ошибок должен выходить в плюс, но не мгновенно
  const res = [];
  for (let g = 0; g < 40; g++) {
    Core.fresh('Бот');
    for (let d = 0; d < 14; d++) for (let h = 0; h < 24; h++) {
      if (h >= 9 && h < 22) {
        const L3 = S().listings.filter(l => !isVeh(MODEL[l.item.m]) && l.ask < Core.funds() && Core.hasRoom(l.item)).map(l => [l, Core.value({ ...l.item }, 1) / l.ask]).sort((a, b) => b[1] - a[1])[0];
        if (L3 && L3[1] > .95) { const c = Core.openChat(L3[0]); for (let k = 0; k < 6 && c.status === 'open'; k++) await Talk.send(c, 'за ' + Math.round(L3[0].ask * (.75 + k * .04))); if (c.status === 'deal' && c.agreed < Core.value(L3[0].item, 1) * .93) Core.buy(c); else c.status = 'closed'; }
        for (const it of S().inv) Core.makeAd(it, nice(Core.value(it, 1) * 1.08), true);
        for (const c of S().chats.filter(c => c.side === 'buyer' && c.status === 'open')) for (let k = 0; k < 6 && c.status === 'open'; k++) await Talk.send(c, c.offer ? (c.offer > c.itemRef.paid * 1.05 ? 'договорились' : 'за ' + c.price) : 'да, продаётся');
        for (const c of S().chats) if (c.side === 'buyer' && c.status === 'deal' && c.agreed) Core.sellTo(c);
      }
      Core.tick(60);
    }
    res.push(Core.worth());
  }
  res.sort((a, b) => a - b); console.log('бот, 14 дней с 500 €: медиана', res[20], 'мин', res[0], 'макс', res[39]);
  assert(res[20] > 700 && res[20] < 30000);
  console.log('OK'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
`)(assert, { getItem: () => null, setItem() {} });
