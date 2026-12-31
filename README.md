# Перекуп LIFE

3D-игра о перекупщике: браузерная версия и приложение для iPhone.

- `index.html`, `css`, `js` — сама игра, откройте через любой локальный веб-сервер.
- `ios` — оболочка для iPhone. `bash ios/build.sh` на Mac с Xcode создаёт `build/Perekup.ipa` без подписи.
- `node test/selfcheck.js` — проверка экономики и разговоров.

IPA собирается на GitHub при каждой отправке: вкладка Actions, последний запуск, любой из файлов `Perekup-ipa-…`.
Поставить его на iPhone (iOS 16.4 и новее) можно через Sideloadly или AltStore со своим Apple ID.

Библиотека three.js (MIT), шрифты Dela Gothic One и Onest (OFL): лицензии в `ios/vendor`.
