# STATE: tmvlabs.ru
Обновлено: 07.12.2026

## Сейчас
- Проект: продуктовый сайт TMV Labs (`https://tmvlabs.ru/` RU, `https://tmvlabs.ru/en/` EN, международный EN-домен `https://labs.tmvshot.app/`).
- Рабочая ветка: `polish/site-v` (чистый перенос одобренного Swiss Topo сайта без мёртвых компонентов и без `framer-motion`/`three`).
- Прод: GitHub Pages (`tmvlabs.ru`, коммит `ceb5dde`, откат `git revert ceb5dde` или `170c2fb`) и отдельный EN-прод `https://labs.tmvshot.app/` на `de:/var/www/labs-tmvshot/` (Caddy, авто-HTTPS, бэкап `/tmp/tmvlabs-backup-20261207/`).
- Приёмник заявок: `tmvlabs-leads.service` на `de` (`User=pulse`, `127.0.0.1:8795`, `POST https://labs.tmvshot.app/api/lead`, `GET /api/lead/health`, CORS для `tmvlabs.ru`, `www.tmvlabs.ru`, `labs.tmvshot.app`, лог `/srv/tmvlabs-leads/leads.jsonl`, доставка в Пульс через `/opt/pulse-bot/.env`).
- Контакты везде единые: Telegram `@cebbit` (включая `site-react/` и `demo/index.html`).

## Стек и дизайн (Swiss Topo Editorial)
- Сборка: `site-react/` на Vite 6 + React 19 + Tailwind CSS v4 + Lenis + Lucide.
- Шрифты: `Source Serif 4` (заголовки) + `Inter` (основной текст) + `JetBrains Mono` (индексы и подписи).
- Палитра: светлый фон `#f2f5f3`, тёмный текст `#101917`, акцент `#c83e2b`.
- Первый экран (`PondexHeroStage` + `EngineeringFieldCanvas`): топографическое инженерное поле и плавный автоперелив 4 сцен-стендов каждые 5.5 с (`СТЕНД` в RU / `STAGE` в EN).
- Контент и разделы: 7 живых кейсов (RU и EN скриншоты + модалки кейсов), индекс систем и ботов, блок цен (выровненная сетка), «Демо-аудит за 30 секунд» (`DemoAudit.jsx`), блок доверия ПроГаджет, финал со связью в `@cebbit`.
- Двуязычность: `/` (RU) и `/en/` (EN) разведены по разным URL без кнопки `RU/EN` в шапке.

## Сделано 07.12.2026
- Подключена реальная отправка формы «Быстрый старт» / «Fast start» на RU и EN версиях (`https://tmvlabs.ru/`, `https://tmvlabs.ru/en/`, `https://labs.tmvshot.app/`) с доставкой в Telegram-бот Пульс.
- На `de` развёрнут `lead-receiver/server.py` как systemd-сервис `tmvlabs-leads.service` (`127.0.0.1:8795`) и настроен Caddy-маршрут `/api/lead*` в `/etc/caddy/conf.d/labs-tmvshot.caddy` (бэкап в `/tmp/tmvlabs-backup-20261207/`). Проверены healthcheck, CORS preflight (`204` для `tmvlabs.ru`, `403` для посторонних), 15/15 unit-тестов.
- Фронт пересобран и выкачен на `labs.tmvshot.app` (`de:/var/www/labs-tmvshot/`) и `tmvlabs.ru` (`main` `ceb5dde`). Живьём в Chrome отправлены тестовые заявки `[TEST EN]` с `labs.tmvshot.app` и `[ТЕСТ RU]` с `tmvlabs.ru`, обе записаны в `/srv/tmvlabs-leads/leads.jsonl` с `delivered: true` и подтверждены в UI.

## Сделано 06.12.2026
- Внедрён, проверен глазами в Chrome (`consoleErrors=0`, HTTP 200 по всем иконкам) и выкачен финальный логотип `TMV` + веб-иконки на все три живых площадки: `https://tmvlabs.ru/`, `https://tmvlabs.ru/en/` (`main` `170c2fb`) и `https://labs.tmvshot.app/` (`de:/var/www/labs-tmvshot/`). Обновлены и проверены глазами баннеры X (`assets/social/x-banner-1500x500.png`) и LinkedIn (`assets/social/linkedin-banner-1584x396.png`) с новым логотипом `TMV` и URL `labs.tmvshot.app`.
- Выполнен чистый перенос `site-react/` из одобренного прототипа `proto/pondex-editorial` (`ae054c8`) в `polish/site-v` без merge прототипной ветки.
- Удалены 6 неиспользуемых старых компонентов (`BotsSection.jsx`, `CasesPricingRest.jsx`, `HeroSection.jsx`, `LusionHero3D.jsx`, `MagicEffects.jsx`, `ShowcaseAndMap.jsx`).
- Удалены неиспользуемые зависимости `framer-motion` и `three` из `site-react/package.json`.
- Обновлены контакты в `demo/index.html` с `@tmv1301` на `@cebbit`.
- Проверена чистая сборка `npm run build`, отсутствие длинных тире, лишних символов и старых контактов в активном коде.
- Три одобренных EN-демо (TMV Hub, Valyx, AI Sales Agent) добавлены в `site-react/`: silent preview на карточках, метка `▷ DEMO`, озвученный плеер 16:9 в модалке, выровненная высота карточек (`355px`).
- Выкачен и проверен в живом Chrome международный домен `https://labs.tmvshot.app/` (DNS Beget `A 82.39.215.37`, Caddy авто-HTTPS, английский `index.html` и OG-теги, 0 ошибок консоли, видео-модалки работают).
- Восстановлены `tmvshot.app` и `www.tmvshot.app` (DNS Beget переведён со старого IP `141.105.71.143` на `82.39.215.37`, на `de` поднят `/etc/caddy/conf.d/tmvshot-root.caddy` с авто-HTTPS и временным 302-редиректом на `https://labs.tmvshot.app/`, очищены `._*` в `/var/www/labs-tmvshot`; `api.tmvshot.app` и `tmvlabs.ru` не тронуты).
- Переключены все ссылки в X (`@cebbit`: Website + обновлённый закреплённый пост) и LinkedIn (`maxim-tishchenko-ai`: About + Featured) с `tmvlabs.ru/en/` на `https://labs.tmvshot.app/` (0 упоминаний `tmvlabs.ru`).

## Что осталось (следующие шаги)
1. Двуязычный Telegram-бот `demo-bot/` реализован локально: RU/EN аудит, отправка лида через Пульс с запасным каналом, systemd unit и кнопка на сайте. Проверены 150 комбинаций, паритет EN с `computeEnAudit` (75/75), тесты Python и сборка Vite.
2. Подключить бота на `de` после настройки `TMVLABS_DEMO_BOT_TOKEN` в env и проверить живую отправку. Локальные правки в этом шаге не выкачены.

## Зафиксированные решения владельца
- Дизайн: Swiss Topo Editorial (`Source Serif 4` + `Inter` + `JetBrains Mono`), без длинных тире, без ИИ-символов и без выдуманных цифр/отзывов.
- Основной контакт для заявок: `@cebbit`.
- Две равноправные языковые версии на проде: `/` (RU) и `/en/` (EN).
