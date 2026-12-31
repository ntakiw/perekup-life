/* Игровые данные: каталог, поломки, характеры, места, бизнес. Без логики и DOM. */
const YEAR = 2026;

const CATS = {
  phone:   { name: 'Телефоны',            dep: .93 },
  laptop:  { name: 'Ноутбуки и ПК',       dep: .92 },
  console: { name: 'Приставки',           dep: .95 },
  audio:   { name: 'Аудио и аксессуары',  dep: .92 },
  tv:      { name: 'ТВ и бытовая техника', dep: .92 },
  car:     { name: 'Автомобили',          dep: .94 },
  moto:    { name: 'Мото и скутеры',      dep: .94 },
  watch:   { name: 'Часы и люкс',         dep: 1 },
  rare:    { name: 'Коллекционное',       dep: 1 },
};
const VEH = { car: 1, moto: 1 };

/* тип|бренд|модель|цена хорошего экземпляра последнего года|годы|популярность|мощность(авто) */
const RAW = {
phone: `phone|Apple|iPhone 8|85|2017-2018|3
phone|Apple|iPhone X|125|2017-2018|4
phone|Apple|iPhone XR|145|2018-2020|5
phone|Apple|iPhone SE 2020|115|2020-2021|3
phone|Apple|iPhone 11|205|2019-2021|7
phone|Apple|iPhone 12|265|2020-2022|7
phone|Apple|iPhone 12 Pro|335|2020-2021|4
phone|Apple|iPhone 13|355|2021-2023|8
phone|Apple|iPhone 13 Pro|455|2021-2022|5
phone|Apple|iPhone 14|450|2022-2024|6
phone|Apple|iPhone 14 Pro|610|2022-2023|4
phone|Apple|iPhone 15|580|2023-2025|5
phone|Apple|iPhone 15 Pro|750|2023-2024|4
phone|Apple|iPhone 16|760|2024-2026|4
phone|Apple|iPhone 16 Pro Max|1080|2024-2026|3
phone|Apple|iPhone 17 Pro|1260|2025-2026|2
phone|Samsung|Galaxy S10|110|2019-2020|4
phone|Samsung|Galaxy S20 FE|135|2020-2021|5
phone|Samsung|Galaxy S21|185|2021-2022|5
phone|Samsung|Galaxy S22|255|2022-2023|5
phone|Samsung|Galaxy S23|375|2023-2024|5
phone|Samsung|Galaxy S24 Ultra|760|2024-2025|3
phone|Samsung|Galaxy S25 Ultra|990|2025-2026|2
phone|Samsung|Galaxy A15|85|2023-2025|5
phone|Samsung|Galaxy A54|165|2023-2025|6
phone|Samsung|Galaxy Z Flip5|370|2023-2024|2
phone|Samsung|Galaxy Z Fold5|710|2023-2024|1
phone|Xiaomi|Redmi Note 10|72|2021-2022|6
phone|Xiaomi|Redmi Note 12|105|2023-2024|6
phone|Xiaomi|Redmi Note 13 Pro|185|2024-2025|5
phone|Xiaomi|Mi 11|155|2021-2022|3
phone|Xiaomi|13T|285|2023-2024|3
phone|Xiaomi|14|470|2024-2025|2
phone|Poco|X5 Pro|140|2023-2024|4
phone|Poco|F5|225|2023-2024|3
phone|Google|Pixel 6a|145|2022-2023|3
phone|Google|Pixel 7|215|2022-2023|3
phone|Google|Pixel 8 Pro|455|2023-2024|2
phone|OnePlus|9|180|2021-2022|2
phone|OnePlus|12|510|2024-2025|2
phone|Huawei|P30|105|2019-2020|3
phone|Huawei|P60 Pro|410|2023-2024|1
phone|Nothing|Phone (2)|315|2023-2024|2
phone|Motorola|Edge 40|195|2023-2024|2
phone|Sony|Xperia 1 V|510|2023-2024|1`,
laptop: `laptop|Apple|MacBook Air M1|520|2020-2022|6
laptop|Apple|MacBook Air M2|720|2022-2024|4
laptop|Apple|MacBook Pro 14 M3|1450|2023-2024|2
laptop|Apple|MacBook Pro 13 2017|270|2017-2018|4
laptop|Lenovo|ThinkPad T480|210|2018-2019|5
laptop|Lenovo|ThinkPad X1 Carbon|640|2021-2023|3
laptop|Lenovo|IdeaPad 3|240|2021-2023|5
laptop|Lenovo|Legion 5|720|2021-2024|4
laptop|ASUS|VivoBook 15|290|2021-2024|5
laptop|ASUS|TUF Gaming F15|640|2021-2024|4
laptop|ASUS|ROG Zephyrus G14|1080|2022-2025|2
laptop|Acer|Aspire 5|260|2020-2023|5
laptop|Acer|Nitro 5|590|2021-2024|4
laptop|HP|Pavilion 15|310|2020-2023|4
laptop|HP|EliteBook 840|280|2019-2021|3
laptop|Dell|XPS 13|690|2021-2023|2
laptop|Dell|Latitude 5400|190|2019-2020|3
laptop|MSI|Katana GF66|670|2022-2024|3
laptop|Razer|Blade 15|1390|2022-2024|1
pc|Сборка|Офисный ПК i3|120|2016-2020|4
pc|Сборка|Игровой ПК RTX 3060|690|2021-2024|4
pc|Сборка|Игровой ПК RTX 4080|1780|2023-2025|1
pc|Apple|iMac 24 M1|880|2021-2023|1
pc|Apple|Mac mini M2|470|2023-2024|2`,
console: `console|Sony|PlayStation 3|65|2009-2014|3
console|Sony|PlayStation 4 Slim|145|2016-2020|6
console|Sony|PlayStation 4 Pro|185|2016-2020|4
console|Sony|PlayStation 5|385|2020-2024|7
console|Sony|PlayStation 5 Pro|690|2024-2026|2
console|Microsoft|Xbox 360|50|2008-2013|3
console|Microsoft|Xbox One S|110|2016-2020|4
console|Microsoft|Xbox Series S|195|2020-2024|5
console|Microsoft|Xbox Series X|350|2020-2024|4
handheld|Nintendo|Switch Lite|115|2019-2023|4
handheld|Nintendo|Switch|170|2017-2023|6
handheld|Nintendo|Switch OLED|235|2021-2025|4
handheld|Nintendo|Switch 2|430|2025-2026|2
handheld|Valve|Steam Deck|330|2022-2025|3
handheld|Sony|PS Vita|105|2012-2018|1`,
audio: `buds|Apple|AirPods 2|55|2019-2022|6
buds|Apple|AirPods 3|95|2021-2024|4
buds|Apple|AirPods Pro 2|150|2022-2025|6
head|Apple|AirPods Max|330|2020-2024|2
buds|Samsung|Galaxy Buds2 Pro|85|2022-2024|3
head|Sony|WH-1000XM4|150|2020-2022|4
head|Sony|WH-1000XM5|215|2022-2025|3
head|Bose|QuietComfort 45|165|2021-2023|2
head|Marshall|Major IV|75|2020-2024|3
speaker|JBL|Flip 6|75|2021-2024|5
speaker|JBL|Charge 5|105|2021-2024|4
speaker|JBL|Boombox 3|290|2022-2025|2
speaker|Marshall|Stanmore III|240|2022-2025|2
speaker|Яндекс|Станция 2|125|2022-2025|3
pad|Sony|DualSense|42|2020-2025|5
pad|Microsoft|Xbox Elite 2|95|2019-2024|2
wrist|Apple|Watch SE|130|2020-2024|5
wrist|Apple|Watch Ultra 2|520|2023-2025|2
wrist|Garmin|Fenix 7|360|2022-2024|2`,
tv: `tv|Samsung|Crystal UHD 43"|190|2020-2024|5
tv|Samsung|QLED 55"|420|2021-2025|4
tv|LG|OLED C2 55"|780|2022-2024|3
tv|LG|NanoCell 50"|310|2020-2023|4
tv|Sony|Bravia 65"|890|2021-2025|2
tv|Xiaomi|Mi TV 43"|150|2020-2024|5
tv|TCL|Mini-LED 75"|980|2023-2025|1
wash|Bosch|Serie 4|270|2017-2024|4
wash|LG|Direct Drive|250|2016-2024|4
wash|Miele|W1|620|2018-2024|1
fridge|Samsung|Side-by-Side|560|2018-2024|2
fridge|Bosch|KGN39|390|2017-2024|3
vac|Dyson|V11|210|2019-2023|4
vac|Dyson|V15 Detect|370|2021-2025|3
vac|Xiaomi|Robot Vacuum S10|140|2021-2024|4
coffee|DeLonghi|Magnifica S|230|2017-2024|3
coffee|Jura|E8|690|2018-2024|1
micro|Panasonic|Inverter|75|2015-2023|3`,
car: `sedan|Lada|2107|1050|2004-2012|6|72
hatch|Daewoo|Matiz|1250|2004-2013|7|52
hatch|Opel|Corsa C|1500|2001-2006|7|75
hatch|Fiat|Punto|1300|2002-2010|6|65
hatch|Peugeot|206|1400|2000-2009|6|75
hatch|Ford|Focus II|3100|2005-2011|7|115
hatch|Volkswagen|Golf V|4300|2004-2008|7|105
sedan|Renault|Logan|3200|2006-2014|6|82
sedan|Lada|Granta|5200|2014-2023|5|90
wagon|Skoda|Octavia A5|5800|2006-2013|6|122
sedan|Audi|A4 B7|5600|2004-2008|5|163
sedan|BMW|320i E46|5400|1999-2005|5|170
sedan|BMW|530d E60|8900|2004-2010|5|231
sedan|BMW|320i F30|15800|2012-2018|5|184
sedan|Mercedes-Benz|C200 W204|11200|2008-2014|5|184
sedan|Mercedes-Benz|E220 W212|17400|2010-2016|4|170
sedan|Toyota|Corolla E150|7600|2007-2013|6|124
sedan|Toyota|Camry XV70|24500|2018-2024|4|200
hatch|Honda|Civic VIII|6600|2006-2011|5|140
sedan|Mazda|6 GH|7300|2008-2012|5|147
sedan|Hyundai|Solaris|9200|2011-2020|6|123
suv|Kia|Sportage|18800|2014-2022|5|150
suv|Nissan|Qashqai|12400|2010-2018|5|141
wagon|Volkswagen|Passat B8|17900|2015-2021|4|190
suv|Volkswagen|Tiguan|23800|2016-2023|4|180
suv|Toyota|RAV4|27500|2018-2024|4|199
suv|Volvo|XC60|31000|2017-2023|3|249
sedan|Tesla|Model 3|29500|2019-2024|3|325
suv|Audi|Q7|44000|2016-2023|2|340
suv|BMW|X5 G05|63000|2019-2024|2|340
suv|Porsche|Cayenne|74000|2018-2024|2|353
suv|Land Rover|Range Rover|89000|2018-2024|1|400
suv|Mercedes-Benz|G-Class|138000|2018-2025|1|422
coupe|Chevrolet|Camaro|29000|2016-2022|2|455
coupe|Porsche|911 Carrera|124000|2019-2025|1|385
coupe|Lamborghini|Huracán|205000|2015-2023|1|610
coupe|Ferrari|488 GTB|222000|2016-2019|1|670
sedan|Rolls-Royce|Ghost|248000|2018-2024|1|571`,
moto: `scooter|Honda|Dio AF35|430|1994-2002|6|7
scooter|Yamaha|Jog|540|2002-2012|5|7
scooter|Piaggio|Vespa Primavera|3100|2014-2024|3|11
kick|Xiaomi|Electric Scooter 4|260|2022-2025|6|1
kick|Ninebot|Max G30|390|2020-2024|4|1
bike|Yamaha|YBR 125|1250|2007-2016|5|10
bike|Honda|CB400 SF|3300|1999-2008|4|53
bike|Kawasaki|Ninja 400|4900|2018-2023|3|49
bike|Yamaha|MT-07|6700|2016-2024|3|74
bike|Honda|CBR600RR|7400|2007-2016|3|120
bike|Suzuki|GSX-R750|8100|2008-2018|2|150
bike|Harley-Davidson|Sportster 883|7600|2008-2020|2|53
bike|BMW|R 1250 GS|17200|2019-2023|2|136
bike|Harley-Davidson|Fat Boy|17800|2016-2024|1|94
bike|Ducati|Panigale V4|24500|2018-2024|1|215`,
watch: `watch|Casio|G-Shock GA-2100|80|2019-2025|5
watch|Seiko|5 Sports|190|2019-2025|4
watch|Tissot|PRX|390|2021-2025|4
watch|TAG Heuer|Carrera|2300|2012-2023|2
watch|Omega|Seamaster 300M|4200|2014-2024|2
watch|Omega|Speedmaster|5300|2012-2024|2
watch|Rolex|Datejust 41|8900|2016-2024|2
watch|Rolex|Submariner|12400|2012-2024|2
watch|Patek Philippe|Nautilus|74000|2012-2021|1
bag|Louis Vuitton|Speedy 30|890|2015-2024|3
bag|Gucci|Marmont|1150|2017-2024|2
bag|Hermès|Birkin 30|13800|2012-2023|1
shoes|Nike|Air Jordan 1|210|2018-2025|4
shoes|Adidas|Yeezy 350|175|2017-2022|3`,
rare: `phone|Nokia|3310 (2000)|70|2000-2002|4
phone|Apple|iPhone 2G|640|2007-2008|2
handheld|Nintendo|Game Boy|95|1989-1995|4
console|Sega|Mega Drive|85|1990-1996|4
handheld|Nintendo|Tetris Grand Edition|1650|1990-1991|1
card|Pokémon|Charizard 1st Edition|3900|1999-1999|1
card|Pokémon|Набор Base Set|280|1999-2000|3
vinyl|Кино|«Группа крови», 1-й пресс|230|1988-1988|3
vinyl|The Beatles|Butcher Cover|2100|1966-1966|1
camera|Leica|M3|1450|1954-1966|2
camera|Зенит|Е «Олимпиада-80»|65|1979-1980|4
coin|Монетный двор|Золотой червонец 1923|760|1923-1923|2
watch|Raketa|«Коперник»|340|1978-1986|3
coupe|Nissan|Skyline GT-R R34|98000|1999-2002|1|280
coupe|Toyota|Supra Mk4|71000|1993-1998|1|330
coupe|Ford|Mustang 1967|64000|1967-1967|1|271
sedan|ГАЗ|21 «Волга»|16500|1962-1970|1|75`,
};
const MODELS = [];
for (const cat in RAW) for (const line of RAW[cat].split('\n')) {
  const [type, brand, model, base, years, pop, power] = line.split('|');
  const [y0, y1] = years.split('-').map(Number);
  MODELS.push({ id: cat + ':' + brand + ' ' + model, cat, type, brand, model, name: brand === 'Сборка' ? model : brand + ' ' + model, base: +base, y0, y1, pop: +pop, power: +power || 0 });
}
const MODEL = Object.fromEntries(MODELS.map(m => [m.id, m]));
const isVeh = m => !!VEH[m.cat] || ['coupe', 'sedan'].includes(m.type);
const isCar = m => ['sedan', 'hatch', 'wagon', 'suv', 'coupe'].includes(m.type);

/* Поломки. cost — доля цены модели; tests — где проявляется и с какой вероятностью. */
const FAULTS = {
  // электроника
  screen:  { n: 'Дефект экрана', cost: .2,  tests: { screen: 1 } },
  camera:  { n: 'Неисправна камера', cost: .11, tests: { camera: 1 } },
  speaker: { n: 'Хрипит динамик', cost: .07, tests: { sound: 1 } },
  buttons: { n: 'Не работает кнопка', cost: .06, tests: { buttons: 1 } },
  charge:  { n: 'Барахлит зарядка', cost: .07, tests: { charge: 1 } },
  batt:    { n: 'Изношен аккумулятор', cost: .1, tests: { battery: 1 } },
  board:   { n: 'Проблема с платой', cost: .28, tests: { stress: .8 } },
  water:   { n: 'Следы влаги внутри', cost: .18, tests: { stress: .35, body: .4 } },
  drive:   { n: 'Не читает диски и карты', cost: .15, tests: { stress: .9 } },
  motor:   { n: 'Изношен мотор', cost: .2, tests: { sound: .9, stress: .7 } },
  mech:    { n: 'Сбивается механизм', cost: .14, tests: { stress: .9 } },
  // транспорт
  engine:  { n: 'Двигатель', cost: .2,  tests: { listen: .85, engine: .5, drive: .7, scan: .95 } },
  gearbox: { n: 'Коробка передач', cost: .16, tests: { drive: .9, scan: .6 } },
  susp:    { n: 'Подвеска', cost: .08, tests: { drive: .95, body: .15 } },
  brakes:  { n: 'Тормоза', cost: .055, tests: { drive: 1, scan: .3 } },
  electro: { n: 'Электроника', cost: .07, tests: { salon: .8, scan: 1 } },
  body:    { n: 'Кузов после ремонта', cost: .1, tests: { body: .9 } },
  tires:   { n: 'Изношенные шины', cost: .04, tests: { body: 1, drive: .4 } },
  accum:   { n: 'Слабый аккумулятор', cost: .02, tests: { listen: .9, engine: .5, scan: .8 } },
};
const FAULT_SET = {
  phone: ['screen', 'camera', 'speaker', 'buttons', 'charge', 'batt', 'batt', 'board', 'water'],
  laptop: ['screen', 'camera', 'speaker', 'buttons', 'charge', 'batt', 'batt', 'board', 'water'],
  pc: ['buttons', 'board', 'water', 'drive'], console: ['buttons', 'board', 'drive', 'drive', 'charge'],
  handheld: ['screen', 'buttons', 'speaker', 'charge', 'batt', 'drive'],
  buds: ['speaker', 'charge', 'batt', 'buttons'], head: ['speaker', 'charge', 'batt', 'buttons'], speaker: ['speaker', 'charge', 'batt', 'buttons'],
  pad: ['buttons', 'charge', 'batt'], wrist: ['screen', 'buttons', 'charge', 'batt'],
  tv: ['screen', 'speaker', 'buttons', 'board'],
  wash: ['motor', 'buttons', 'water', 'board'], fridge: ['motor', 'board'], vac: ['motor', 'batt', 'buttons'], coffee: ['motor', 'water', 'buttons'], micro: ['board', 'buttons'],
  watch: ['mech', 'water', 'buttons'], bag: [], shoes: [], card: [], vinyl: [], coin: [], camera: ['mech', 'buttons'],
  car: ['engine', 'engine', 'gearbox', 'susp', 'susp', 'brakes', 'electro', 'body', 'body', 'tires', 'accum'],
  moto: ['engine', 'gearbox', 'susp', 'brakes', 'electro', 'body', 'tires', 'accum'],
  kick: ['brakes', 'electro', 'tires', 'accum'],
};
const faultSet = m => m.type === 'kick' ? FAULT_SET.kick : isCar(m) ? FAULT_SET.car : isVeh(m) ? FAULT_SET.moto : FAULT_SET[m.type] || [];
/* Какие проверки доступны */
const TESTS = {
  body: 'Осмотреть корпус', screen: 'Экран', camera: 'Камера', sound: 'Звук', buttons: 'Кнопки', charge: 'Зарядка',
  battery: 'Аккумулятор', stress: 'Нагрузка', serial: 'Подлинность',
  engine: 'Под капотом', listen: 'Послушать мотор', salon: 'Салон и пробег', scan: 'Сканер OBD', drive: 'Тест-драйв', sto: 'Диагностика на СТО',
};
function testsFor(m) {
  if (isVeh(m)) return m.type === 'kick' ? ['body', 'salon', 'drive', 'sto'] : ['body', 'engine', 'listen', 'salon', 'scan', 'drive', 'sto'];
  const set = new Set(); faultSet(m).forEach(f => Object.keys(FAULTS[f].tests).forEach(t => set.add(t)));
  return ['body', 'screen', 'camera', 'sound', 'buttons', 'charge', 'battery', 'stress'].filter(t => t === 'body' || set.has(t)).concat('serial');
}
/* Дефекты «истории»: скрытые факты, снижающие цену */
const HIST = {
  fake: { n: 'Подделка', k: .12, test: 'serial' },
  roll: { n: 'Скручен пробег', k: .82, test: 'salon' },
  crash: { n: 'Серьёзное ДТП в прошлом', k: .84, test: 'body' },
};
const STORIES = {
  veh: ['один владелец, ездили в основном по трассе', 'второй владелец, обслуживалась у официалов', 'три хозяина по документам', 'машина от пожилого водителя, гаражное хранение', 'использовалась в такси около года', 'пригнана из Германии, на учёте два года'],
  tech: ['пользовались аккуратно, в чехле', 'покупали в подарок, почти не трогали', 'служебная вещь с прошлой работы', 'лежала в шкафу последние полгода', 'второй владелец, чек не сохранился', 'пользовался ребёнок, есть следы жизни', 'куплена в официальном магазине, чек есть'],
  lux: ['подарок от бывших отношений', 'из домашней коллекции', 'досталось по наследству', 'куплено в бутике, носили по праздникам', 'приобретено на аукционе несколько лет назад'],
};

/* Характеры. haggle — жадность, give — шаг уступки, pat — терпение, hon — честность, ghost — вероятность пропасть */
const PERSONAS = {
  rich:    { n: 'Обеспеченный', hint: 'мало торгуется, ценит время', haggle: .05, give: .55, pat: 5, hon: .8, ghost: .04, lag: 1.2, max: 1.1, asks: 1, formal: 1, style: 'plain' },
  thrift:  { n: 'Экономный', hint: 'всегда просит скидку', haggle: .3, give: .22, pat: 9, hon: .7, ghost: .1, lag: 1, max: .95, asks: 2, formal: 0, style: 'emoji' },
  hasty:   { n: 'Торопливый', hint: 'хочет всё прямо сейчас', haggle: .1, give: .6, pat: 4, hon: .65, ghost: .12, lag: .45, max: 1.05, asks: 0, formal: 0, style: 'lower' },
  doubt:   { n: 'Сомневающийся', hint: 'задаёт много вопросов', haggle: .15, give: .3, pat: 12, hon: .85, ghost: .16, lag: 1.6, max: 1, asks: 5, formal: 1, style: 'dots' },
  wild:    { n: 'Непредсказуемый', hint: 'может внезапно передумать', haggle: .25, give: .5, pat: 4, hon: .4, ghost: .2, lag: .7, max: 1.02, asks: 1, formal: 0, style: 'caps' },
  regular: { n: 'Постоянный клиент', hint: 'возвращается, если не обманывать', haggle: .1, give: .5, pat: 9, hon: .9, ghost: .02, lag: .9, max: 1.07, asks: 1, formal: 0, style: 'plain' },
  tough:   { n: 'Упёртый торгаш', hint: 'знает цену и держит её', haggle: .2, give: .16, pat: 7, hon: .6, ghost: .05, lag: 1, max: 1, asks: 1, formal: 0, style: 'short' },
  sly:     { n: 'Мутный тип', hint: 'недоговаривает о проблемах', haggle: .22, give: .4, pat: 6, hon: .08, ghost: .1, lag: .8, max: .97, asks: 1, formal: 0, style: 'lower' },
};
const SELLER_P = [['rich', 2], ['thrift', 2], ['hasty', 3], ['doubt', 2], ['wild', 1], ['tough', 3], ['sly', 3], ['regular', 2]];
const BUYER_P = [['rich', 2], ['thrift', 4], ['hasty', 3], ['doubt', 3], ['wild', 2], ['regular', 3], ['tough', 2]];
const NAMES = {
  m: 'Артём,Максим,Дмитрий,Иван,Никита,Сергей,Алексей,Руслан,Егор,Кирилл,Павел,Роман,Тимур,Олег,Виктор,Богдан,Глеб,Антон,Марк,Георгий,Степан,Юрий,Лев,Денис,Вадим'.split(','),
  f: 'Анна,Мария,Ольга,Екатерина,Дарья,Алина,Юлия,Наталья,Полина,Вера,Ирина,Светлана,Кристина,Софья,Елена,Марина,Ксения,Лариса,Тамара,Яна'.split(','),
  last: 'А,Б,В,Г,Д,К,Л,М,Н,П,Р,С,Т,Ф,Ш'.split(','),
};

/* Город: 7×6 кварталов. H панельки, C центр, O офисы, S частный сектор, P парк, G гаражи, W склады, A авто, E рынок, T ТЦ, K парковка, Y двор, L набережная */
const CITY = ['SSPWWGG', 'SSHHKGA', 'HHYCCOA', 'HYCTKOA', 'PECCCLL', 'EEHPLLL'];
const DISTRICTS = { S: 'Пригород', H: 'Спальный район', Y: 'Спальный район', C: 'Центр', T: 'Центр', K: 'Центр', O: 'Деловой квартал', P: 'Парк', G: 'Гаражи', W: 'Промзона', A: 'Автомир', E: 'Рынок', L: 'Набережная' };
/* c,r — квартал; side — сторона квартала, куда смотрит вход */
const POIS = [
  { id: 'home',     n: 'Дом',                   sign: 'ДОМ 14',          c: 0, r: 2, d: 'Сон, хранение вещей, жильё' },
  { id: 'market',   n: 'Рынок электроники',     sign: 'РЫНОК',           c: 1, r: 4, d: 'Живые продавцы и скупщики' },
  { id: 'pawn',     n: 'Скупка «Быстрые деньги»', sign: 'СКУПКА 24',     c: 0, r: 5, d: 'Мгновенная продажа, но дёшево' },
  { id: 'fix',      n: 'Сервис «Паяльник»',     sign: 'РЕМОНТ',          c: 1, r: 5, d: 'Ремонт электроники' },
  { id: 'mall',     n: 'ТЦ «Галерея»',          sign: 'ГАЛЕРЕЯ',         c: 3, r: 3, d: 'Инструменты и новая техника' },
  { id: 'bank',     n: 'Банк «Капитал»',        sign: 'БАНК',            c: 3, r: 2, d: 'Счёт, вклады, кредиты' },
  { id: 'auction',  n: 'Аукционный дом',        sign: 'АУКЦИОН',         c: 5, r: 2, d: 'Торги редкими лотами' },
  { id: 'office',   n: 'Бизнес-центр',          sign: 'БИЗНЕС-ЦЕНТР',    c: 5, r: 3, d: 'Офис компании, найм, бренд' },
  { id: 'sto',      n: 'СТО «Гайка»',           sign: 'СТО',             c: 6, r: 2, d: 'Ремонт и диагностика авто' },
  { id: 'dealer',   n: 'Автоцентр «Мотор»',     sign: 'АВТОЦЕНТР',       c: 6, r: 3, d: 'Проверенные авто и трейд-ин' },
  { id: 'salon',    n: 'Площадка под автосалон', sign: 'АВТОСАЛОН',      c: 6, r: 1, d: 'Ваш будущий автосалон' },
  { id: 'garage',   n: 'Гаражный кооператив',   sign: 'ГАРАЖИ',          c: 5, r: 0, d: 'Аренда гаража' },
  { id: 'ware',     n: 'Складской комплекс',    sign: 'СКЛАД',           c: 3, r: 0, d: 'Большой склад' },
  { id: 'shop1',    n: 'Помещение на Центральной', sign: 'МАГАЗИН',      c: 2, r: 3, d: 'Первый магазин' },
  { id: 'shop2',    n: 'Помещение на Рыночной', sign: 'МАГАЗИН',         c: 3, r: 4, d: 'Второй магазин' },
  { id: 'shop3',    n: 'Бутик на Набережной',   sign: 'БУТИК',           c: 5, r: 4, d: 'Премиальный магазин' },
  { id: 'gas1',     n: 'АЗС «Искра», центр',    sign: 'АЗС ИСКРА',       c: 4, r: 4, d: 'Топливо, зарядка, мойка' },
  { id: 'gas2',     n: 'АЗС «Искра», север',    sign: 'АЗС ИСКРА',       c: 4, r: 0, d: 'Топливо, зарядка, мойка' },
];
const PLACES = [
  { id: 'pk1', n: 'Парковка у ТЦ «Галерея»', addr: 'ул. Центральная, 21', c: 4, r: 3, for: 'any' },
  { id: 'pk2', n: 'Северная парковка',       addr: 'Объездная, 5',       c: 4, r: 1, for: 'any' },
  { id: 'yd1', n: 'Двор на Садовой',         addr: 'ул. Садовая, 8',     c: 2, r: 2, for: 'any' },
  { id: 'yd2', n: 'Двор на Школьной',        addr: 'ул. Школьная, 17',   c: 1, r: 3, for: 'any' },
  { id: 'hs1', n: 'Частный дом',             addr: 'Берёзовая, 3',       c: 0, r: 0, for: 'veh' },
  { id: 'hs2', n: 'Частный дом',             addr: 'Берёзовая, 12',      c: 1, r: 1, for: 'veh' },
  { id: 'gr1', n: 'Гаражный кооператив',     addr: 'Гаражный пр., 40',   c: 6, r: 0, for: 'veh' },
  { id: 'mk1', n: 'Рынок, северные ворота',  addr: 'Рыночная, 1',        c: 1, r: 4, for: 'tech' },
  { id: 'em1', n: 'Набережная, смотровая',   addr: 'Набережная, 9',      c: 5, r: 5, for: 'any' },
];

const TOOLS = [
  { id: 'scanner', n: 'Сканер OBD-II', price: 140, d: 'Читает ошибки автомобиля прямо на встрече' },
  { id: 'loupe', n: 'Лупа и база серийников', price: 60, d: 'Проверка подлинности сразу даёт точный ответ' },
  { id: 'softbox', n: 'Фотобокс со светом', price: 95, d: 'Снимки выходят резче, на объявления чаще откликаются' },
  { id: 'gauge', n: 'Толщиномер', price: 110, d: 'Показывает ремонт кузова и следы ДТП' },
  { id: 'suit', n: 'Приличный костюм', price: 260, d: 'Собеседники терпеливее и уступчивее' },
];
const PROPS = {
  garage: { n: 'Гараж', lvl: 2, price: 120, daily: 14, items: 12, cars: 3, rent: 1, d: 'Аренда: место под 3 машины и 12 вещей. Машины можно чинить самому, на четверть дешевле.' },
  shop1:  { n: 'Магазин на Центральной', lvl: 4, price: 7500, daily: 38, slots: 12, traffic: 1, d: 'Продавец сам продаёт выставленный товар.' },
  ware:   { n: 'Склад', lvl: 6, price: 22000, daily: 45, items: 120, cars: 10, d: 'Много места: 120 вещей и 10 машин.' },
  office: { n: 'Офис компании', lvl: 6, price: 18000, daily: 55, d: 'Открывает бренд, закупщиков и управляющих.' },
  shop2:  { n: 'Магазин на Рыночной', lvl: 8, price: 19000, daily: 60, slots: 20, traffic: 1.35, d: 'Больше витрина, больше поток.' },
  salon:  { n: 'Автосалон', lvl: 9, price: 52000, daily: 130, slots: 10, cars: 0, veh: 1, traffic: 1, d: 'Продаёт машины и мотоциклы без вашего участия.' },
  shop3:  { n: 'Бутик на Набережной', lvl: 11, price: 64000, daily: 140, slots: 24, traffic: 1.8, d: 'Состоятельные покупатели, высокая наценка.' },
};
const HOMES = [
  { n: 'Комната в панельке', price: 0, items: 8, cars: 1, rep: 0 },
  { n: 'Своя квартира', price: 48000, items: 20, cars: 2, rep: .3 },
  { n: 'Дом в пригороде', price: 190000, items: 40, cars: 4, rep: .6 },
  { n: 'Вилла у воды', price: 850000, items: 80, cars: 10, rep: 1.2 },
];
const ROLES = {
  seller: { n: 'Продавец', pay: 34, d: 'Продаёт товар в магазине или салоне' },
  mech:   { n: 'Мастер', pay: 42, d: 'Каждый день чинит вещи на хранении' },
  scout:  { n: 'Закупщик', pay: 48, d: 'Каждый день покупает товар в пределах бюджета', office: 1 },
  boss:   { n: 'Управляющий', pay: 80, d: 'Повышает поток во всех магазинах', office: 1 },
};
const RIVALS = [
  { id: 'r1', n: 'Скупка-Лэнд', cat: 'phone', worth: 6000 },
  { id: 'r2', n: 'Гоша Приставкин', cat: 'console', worth: 19000 },
  { id: 'r3', n: 'АвтоБарон', cat: 'car', worth: 140000 },
  { id: 'r4', n: 'Империя Люкс', cat: 'watch', worth: 900000 },
];
const SEASONS = [
  { n: 'Весна', mul: { moto: 1.14, car: 1.05 }, note: 'Весна: растёт спрос на мотоциклы и скутеры.' },
  { n: 'Лето',  mul: { moto: 1.2, audio: 1.1, laptop: .93 }, note: 'Лето: колонки, наушники и мото уходят быстрее.' },
  { n: 'Осень', mul: { laptop: 1.15, phone: 1.07, moto: .86 }, note: 'Осень: сезон учёбы, ноутбуки дорожают.' },
  { n: 'Зима',  mul: { console: 1.18, phone: 1.08, tv: 1.1, watch: 1.08, moto: .74 }, note: 'Зима: время подарков. Приставки, телефоны и часы в цене, мото дешевеет.' },
];
const EVENTS = [
  { cat: 'phone', mul: .86, t: 'Apple показала новую линейку: подержанные телефоны дешевеют' },
  { cat: 'phone', mul: 1.15, t: 'Перебои с поставками: спрос на подержанные телефоны вырос' },
  { cat: 'console', mul: 1.2, t: 'Вышла громкая игра года, приставки сметают с полок' },
  { cat: 'console', mul: .87, t: 'Крупная сеть распродаёт приставки со скидкой' },
  { cat: 'laptop', mul: 1.16, t: 'Компании переводят людей на удалёнку, нужны ноутбуки' },
  { cat: 'car', mul: 1.12, t: 'Дилеры подняли цены на новые авто, вторичка дорожает' },
  { cat: 'car', mul: .9, t: 'Ввели новый налог на старые машины, продавцы сбрасывают цены' },
  { cat: 'tv', mul: 1.15, t: 'Чемпионат мира на носу: покупают большие телевизоры' },
  { cat: 'watch', mul: 1.14, t: 'Инвесторы уходят в часы, люкс растёт' },
  { cat: 'watch', mul: .88, t: 'Рынок наводнили реплики, доверие к люксу упало' },
  { cat: 'moto', mul: 1.15, t: 'Город открыл новые мотодорожки, спрос на скутеры растёт' },
  { cat: 'rare', mul: 1.25, t: 'Ретро снова в моде: коллекционеры платят больше' },
  { cat: 'audio', mul: 1.13, t: 'Фестивальный сезон: колонки и наушники нарасхват' },
];
const RANKS = [[1, 'Новичок с рынка'], [3, 'Перекуп телефонов'], [5, 'Торгаш'], [7, 'Делец'], [9, 'Владелец точки'], [12, 'Предприниматель'], [15, 'Бизнесмен'], [18, 'Магнат'], [20, 'Король перекупов']];
const ACH = [
  ['first', 'Первая кровь', 'Продать первую вещь', s => s.st.sold >= 1],
  ['ten', 'Набил руку', '10 продаж', s => s.st.sold >= 10],
  ['fifty', 'Конвейер', '50 продаж', s => s.st.sold >= 50],
  ['two00', 'Оптовик', '200 продаж', s => s.st.sold >= 200],
  ['k1', 'Удвоился', 'Капитал 1 000 €', s => Core.worth() >= 1000],
  ['k10', 'Пятизначный', 'Капитал 10 000 €', s => Core.worth() >= 1e4],
  ['k100', 'Серьёзные деньги', 'Капитал 100 000 €', s => Core.worth() >= 1e5],
  ['m1', 'Миллионер', 'Капитал 1 000 000 €', s => Core.worth() >= 1e6],
  ['meet', 'Лично в руки', 'Провести первую встречу', s => s.st.meets >= 1],
  ['eye', 'Намётанный глаз', 'Найти 15 скрытых дефектов', s => s.st.found >= 15],
  ['fake', 'Не на того напал', 'Распознать подделку', s => s.st.fakes >= 1],
  ['car', 'Первая тачка', 'Купить автомобиль', s => s.st.cars >= 1],
  ['carflip', 'Автоперекуп', 'Продать 5 единиц транспорта', s => s.st.carsSold >= 5],
  ['fix', 'Золотые руки', 'Отремонтировать 10 неисправностей', s => s.st.fixed >= 10],
  ['haggle', 'Мастер торга', 'Сбить цену на треть от запрошенной', s => s.st.bestCut >= .33],
  ['big', 'Жирный куш', 'Заработать 1 000 € на одной сделке', s => s.st.bestProfit >= 1000],
  ['honest', 'Честное имя', 'Репутация 80', s => s.rep >= 80],
  ['auc', 'Продано!', 'Выиграть аукцион', s => s.st.auc >= 1],
  ['col', 'Коллекционер', 'Собрать 5 коллекционных вещей разных моделей', s => new Set(s.inv.filter(i => i.m.startsWith('rare')).map(i => i.m)).size >= 5],
  ['garage', 'Гаражный период', 'Арендовать гараж', s => !!s.props.garage],
  ['shop', 'Своя вывеска', 'Купить магазин', s => !!s.props.shop1],
  ['chain', 'Сеть', 'Владеть тремя магазинами', s => ['shop1', 'shop2', 'shop3'].every(p => s.props[p])],
  ['salon', 'Автомагнат', 'Открыть автосалон', s => !!s.props.salon],
  ['brand', 'Имя на вывеске', 'Развить бренд до 5 уровня', s => s.brand >= 5],
  ['regular', 'Свои люди', '5 постоянных клиентов', s => Object.values(s.npcs).filter(n => n.deals >= 2).length >= 5],
  ['top', 'Номер один', 'Обойти всех конкурентов', s => s.rivals.every(r => r.worth < Core.worth())],
];
