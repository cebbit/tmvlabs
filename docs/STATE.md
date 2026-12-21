# STATE: tmvlabs.ru
Обновлено: 21.12.2026

## Сейчас
- Проект: продуктовый сайт TMV Labs (`https://tmvlabs.ru/` RU, `https://tmvlabs.ru/en/` EN, международный EN-домен `https://labs.tmvshot.app/`).
- Рабочая ветка: `polish/site-v` (чистый перенос одобренного Swiss Topo сайта без мёртвых компонентов и без `framer-motion`/`three`).
- Прод: GitHub Pages (`tmvlabs.ru`, коммит `1de6516`, откат `git revert 1de6516` или возврат к `5030e30`) и отдельный EN-прод `https://labs.tmvshot.app/` на `de:/var/www/labs-tmvshot/` (Caddy `file_server` без `try_files`, авто-HTTPS, постоянные бэкапы `/root/backups/labs-tmvshot-20261207-batch1/`, `/root/backups/labs-tmvshot-20261207-pre-blog/` и `/root/backups/labs-tmvshot-caddy-20261207.bak`).
- Приёмник заявок: `tmvlabs-leads.service` на `de` (`User=pulse`, `127.0.0.1:8795`, `POST https://labs.tmvshot.app/api/lead`, `GET /api/lead/health`, CORS для `tmvlabs.ru`, `www.tmvlabs.ru`, `labs.tmvshot.app`, лог `/srv/tmvlabs-leads/leads.jsonl`, доставка в Пульс через `/opt/pulse-bot/.env`).
- Демо-бот: `@tmvlabs_demo_bot` («TmvLabs bot», id `9009407347`) работает на `de` как `tmvlabs-demo-bot.service` (`User=pulse`, `/opt/tmvlabs-demo-bot/`, `MemoryMax=320M`, RU+EN квиз за 30 секунд, доставка лидов в Пульс с fallback на `OWNER_CHAT_ID`).
- Контакты везде единые: Telegram `@cebbit` (включая `site-react/` и `demo/index.html`).
- Контент-конвейер X + LinkedIn: `/Users/tmv1301/Documents/TMV Labs Content` (отдельная рабочая папка без git; код, сайт и рендер видео остаются здесь в `tmvlabs`).

## Стек и дизайн (Swiss Topo Editorial)
- Сборка: `site-react/` на Vite 6 + React 19 + Tailwind CSS v4 + Lenis + Lucide.
- Шрифты: `Source Serif 4` (заголовки) + `Inter` (основной текст) + `JetBrains Mono` (индексы и подписи).
- Палитра: светлый фон `#f2f5f3`, тёмный текст `#101917`, акцент `#c83e2b`.
- Первый экран (`PondexHeroStage` + `EngineeringFieldCanvas`): топографическое инженерное поле и плавный автоперелив 4 сцен-стендов каждые 5.5 с (`СТЕНД` в RU / `STAGE` в EN).
- Контент и разделы: 8 живых кейсов (3 RU+EN озвученных видео-демо с меткой `▷ ДЕМО` / `▷ DEMO` + 5 скриншотов и модалки кейсов), индекс систем и ботов, блок цен, «Демо-аудит за 30 секунд» (`DemoAudit.jsx`), блок доверия ПроГаджет, превью и статический SEO/GEO-блог (`/blog/` и `/en/blog/`), финал со связью в `@cebbit`.
- Двуязычность: `/` (RU) и `/en/` (EN) разведены по разным URL без кнопки `RU/EN` в шапке.

## Сделано 22.12.2026
- Вышел 07 Door Showroom System (6/12, 45 с, 1080×1350). [X](https://x.com/cebbit/status/2135095600630620422), [ответ](https://x.com/cebbit/status/2135096110792487217), [LinkedIn](https://www.linkedin.com/feed/update/urn:li:activity:7540861983009468416/).

## Сделано 21.12.2026
- Пересобран и проверен `demo-videos/out/07-dvernik.mp4` (MD5 `d4e79ea2b49ec86eff29b1ab882f4cd7`). Телефоны скрыты на всех экранах. Источники для рендера по приоритету: `--assets-dir`, `DVERNIK_ASSETS_DIR`, `demo-videos/dvernik/assets`.

## Сделано 18.12.2026
- 06 One computer. Three countries. (5/12). Оба плеера проверены, 48 с. [X](https://x.com/cebbit/status/2133932759043440991), [ответ](https://x.com/cebbit/status/2133932858435588543), [LinkedIn](https://www.linkedin.com/feed/update/urn:li:activity:7539698646305472512/).

## Сделано 15.12.2026
- Вышел 05 Router Panel (4/12, вне плана). Проверены оба плеера, 24,9 с, readyState 4.
- [X](https://x.com/cebbit/status/2132942996178178269), [ответ](https://x.com/cebbit/status/2132943170623463704), [LinkedIn](https://www.linkedin.com/feed/update/urn:li:activity:7538707524078903298/).

## Сделано 12.12.2026
- Вышел 03 Valyx (3/12). Проверены оба плеера, 24,4 с, readyState 4.
- [X](https://x.com/cebbit/status/2131640034566500615), [ответ](https://x.com/cebbit/status/2131640287546249653), [LinkedIn](https://www.linkedin.com/feed/update/urn:li:activity:7537406374348001280/).

## Сделано 08.12.2026
- Опубликован и проверен живьём второй ролик серии (TMV Hub, `demo-videos/out/01-tmv-hub.mp4`, 22 сек, аутро `labs.tmvshot.app` + `@cebbit`) на обеих англоязычных площадках:
  - X (`@cebbit`): основной пост `https://x.com/cebbit/status/2130322361719112109` и реплай со ссылками на `@tmvlabs_demo_bot?start=en` и `https://labs.tmvshot.app/` (`https://x.com/cebbit/status/2130322698329035231`); проверено, что абзацы не склеены, видео проигрывается, лишних `t.co`-ссылок нет (предыдущие склеенные черновики удалены).
  - LinkedIn (`maxim-tishchenko-ai`): пост с видео `https://www.linkedin.com/feed/update/urn:li:activity:7536088034941886467/` (абзацы, видео 0:22, ссылки на бота и `labs.tmvshot.app`, хэштеги `#CustomCRM #SaaS #Founders`).
- Создана постоянная папка контент-конвейера `~/Documents/TMV Labs Content` (`AGENTS.md`, `STATE.md`, `QUEUE.md`, `PUBLISHED.md`, `01-plan/`, `02-ready/`, `03-published/`, `04-assets/`), зафиксированы оба вышедших выпуска (`01 AI Sales Agent` и `02 TMV Hub`).
- В `~/Documents/TMV Labs Content/02-ready/` заготовлены 2 черновика (`status: draft`, ничего не публиковалось): `03-valyx` (`02-valyx.mp4` + `post.md` + `manifest.json`) и `04-positioning` (`labs-hero.png` + `post.md` в настоящем времени + `manifest.json`).

## Сделано 07.12.2026
- Опубликован первый ролик серии (01 AI Sales Agent, `demo-videos/out/03-ai-bot.mp4`, 20.9 сек) в X (`https://x.com/cebbit/status/2129840713202372834`, реплай `https://x.com/cebbit/status/2129840715807277383`) и LinkedIn (`https://www.linkedin.com/feed/update/urn:li:activity:7535606640260280320/`).
- Подключена реальная отправка формы «Быстрый старт» / «Fast start» на RU и EN версиях (`https://tmvlabs.ru/`, `https://tmvlabs.ru/en/`, `https://labs.tmvshot.app/`) с доставкой в Telegram-бот Пульс.
- На `de` развёрнут `lead-receiver/server.py` как systemd-сервис `tmvlabs-leads.service` (`127.0.0.1:8795`) и настроен Caddy-маршрут `/api/lead*` в `/etc/caddy/conf.d/labs-tmvshot.caddy` (бэкап в `/tmp/tmvlabs-backup-20261207/`). Проверены healthcheck, CORS preflight (`204` для `tmvlabs.ru`, `403` для посторонних), 15/15 unit-тестов.
- Фронт пересобран и выкачен на `labs.tmvshot.app` (`de:/var/www/labs-tmvshot/`) и `tmvlabs.ru` (`main` `ceb5dde`). Живьём в Chrome отправлены тестовые заявки `[TEST EN]` с `labs.tmvshot.app` и `[ТЕСТ RU]` с `tmvlabs.ru`, обе записаны в `/srv/tmvlabs-leads/leads.jsonl` с `delivered: true` и подтверждены в UI.

- Запущен двуязычный Telegram демо-бот `@tmvlabs_demo_bot` (`de:tmvlabs-demo-bot.service`, `aiogram 3.31.0`, RU+EN 150 комбинаций, доставка лидов в Пульс, команды `/start`, `/ru`, `/en` и RU/EN описания в Bot API).
- В блок `DemoAudit` на `tmvlabs.ru`, `tmvlabs.ru/en/` (`main` `178dfea`) и `labs.tmvshot.app` (`de:/var/www/labs-tmvshot/`) добавлена кнопка «Открыть в Telegram-боте» / «Try in Telegram bot» (`?start=ru` и `?start=en`), проверено в живом Chrome (`consoleErrors=0`).
- В `demo-videos/` заменён домен в аутро с `tmvlabs.ru/en` на `labs.tmvshot.app` (во всех 3 HTML-шаблонах), перерендерены `en-tmv-hub.mp4` и `en-valyx.mp4`, проверены финальные кадры глазами и выкачены на `labs.tmvshot.app` (бэкап `de:/tmp/tmvlabs-videos-backup-20261207/`). Опубликованный в X/LinkedIn `en-ai-bot.mp4` не тронут.
- Собраны и подключены 3 RU видео-демо с озвучкой и титрами (`ru-tmv-hub.mp4`, `ru-valyx.mp4`, `ru-ai-bot.mp4`, 1920x1080) для карточек `#work` и модалок; убраны устаревшие немые `aksinya.mp4`/`proservice.mp4` из RU-кейсов (симметрия с EN: ровно 3 видео-демо + 5 чистых скринов).
- Собран статический SEO/GEO-блог RU+EN (`content/blog/`, `site-react/scripts/build-blog.mjs`, `docs/SEO-BLOG-WORKFLOW.md`): по 2 статьи RU и EN, превью-блок на главной, `robots.txt`, `sitemap.xml`, `rss.xml`, `llms.txt`, JSON-LD, hreflang и раздельные бандлы `dist/` и `dist-en/`.
- Добавлен автоаудит `npm run verify:seo` (`site-react/scripts/verify-seo.mjs`, PASS 0 errors + мутационный тест 7/7) и пройден полный Playwright + визуальный QC desktop/mobile (устранён белый кадр `Aksinya Pro` и 0px padding `.article-shell` на статьях, все 16 карточек и статьи проверены глазами). Готово в `polish/site-v`, прод не тронут до «выкатывай».
- Пересобраны RU видео-демо и постер демо-бота (`site-react/public/assets/videos/ru-progadget-bot.mp4` 1920x1080 11.27с + `site-react/public/assets/shots/progadget-bot.jpg` 1600x1000) в стиле Swiss Topo Editorial без английских блоков и обрезки, обновлён кейс №7 (`progadget-site.jpg`, экран ProService без кирпичного здания), пройдена приёмка в Chrome desktop `1440x900` и mobile `390x844` (0 ошибок консоли, `overflowX=false`, Hero Slide 2 без наезда на чат), запушено в `polish/site-v` (`e45ec60`).
- Задача на SEO/GEO-продвижение и написание статей через Яндекс.Вордстат для обоих сайтов (`tmvlabs.ru` и `labs.tmvshot.app`) передана в проект `proservice-articles`.
- В отдельной feature-ветке `feat/raw-log-fts-memory` (изолированный worktree, без правок сайта и прода) создан переиспользуемый B2B-шаблон памяти агентов `templates/raw-log-memory/` (сырой append-only лог, 0 LLM-вызовов на запись, SQLite FTS5 + подстрочный/опечаточный fallback, эталонный Postgres-адаптер `tsvector + pg_trgm`, 3 read-only инструмента `search_log`/`get_recent`/`get_context` + лёгкая карточка сущности), ТЗ `docs/tz-raw-log-fts-memory.md`, изолированное opt-in логирование в `demo-bot/` и черновик кейса `content/cases/raw-log-fts-agent-memory-draft.md` с плейсхолдерами под будущие реальные замеры прода. Пройден blind-review через Kimi CLI (`PASS`), тесты pytest зелёные (14/14 + 22/22).
- Слита ветка `feat/raw-log-fts-memory` в `polish/site-v` (fast-forward), в `site-react/scripts/build-blog.mjs` устранён перенос `ru-progadget-bot.mp4` и всех `ru-*.mp4` в `dist-en/`, пройдена полная релизная сборка и проверки (51/51 pytest, `verify:seo` 0 errors, локальный HTTP smoke 14/14 `dist/` + 8/8 `dist-en/`). Прод (`main` `178dfea`, `labs.tmvshot.app`, `de:tmvlabs-demo-bot.service`) не тронут и ждёт явного «выкатывай».
- Экспортирована Партия 1 SEO/GEO-блога из `proservice-articles` (`content/blog/{ru,en}/`): 3 новые пары статей RU+EN (`chat-bot-dlya-biznesa-telegram-max` / `ai-chatbot-for-business-telegram-messengers`, `yunit-ekonomika-wildberries-chistaya-pribyl` / `marketplace-unit-economics-net-profit-analytics`, `avtoobnovlenie-cen-iz-prajsa-postavshchika` / `supplier-price-sheet-sync-automation`) + входящая перелинковка в 2 существующие пары (итого 5 пар RU+EN, 0 сирот, 0 `U+2014`). Пересобраны `dist/` и `dist-en/`, `npm run verify:seo` PASS (21 HTML, 54 JSON-LD, 28 взаимных hreflang, 0 ошибок), пройден визуальный QC в Chrome (1440px + 390px, 0 ошибок консоли, 16/16 локальных URL HTTP 200). Прод не тронут до команды «выкатывай».
- Выполнен полный живой выкат по команде владельца: `tmvlabs.ru` (`main` `5030e30`), `labs.tmvshot.app` (`de:/var/www/labs-tmvshot/`, 0 `._*`, только EN-видео) и `@tmvlabs_demo_bot` (`de:/opt/tmvlabs-demo-bot/`, `tmvlabs-demo-bot.service` active, лог выключен по умолчанию).
- Пост-релизный аудит поймал и закрыл критичный баг Caddy на `labs.tmvshot.app`: `try_files {path} /index.html` подменял `/blog/` и все 5 EN-статей на главную SPA (3933 Б, `canonical="/"`). Директива `try_files` удалена в `de:/etc/caddy/conf.d/labs-tmvshot.caddy` и `lead-receiver/labs-tmvshot.caddy` (постоянные бэкапы: `/root/backups/labs-tmvshot-caddy-20261207.bak` и `/root/backups/labs-tmvshot-20261207-pre-blog/`). Повторная живая проверка: 30/30 URL HTTP 200 с верными canonical/hreflang, 308-редиректы `/blog` -> `/blog/`, честный 404 на `/assets/` и `/assets/videos/ru-progadget-bot.mp4`, `geo_monitor.py audit --shop tmvlabs --live` 100/100 RU и 100/100 EN, Chrome визуальный QC живых `/blog/` и новых RU+EN статей (0 ошибок консоли, 0 404), `caddy`/`tmvlabs-leads`/`tmvlabs-demo-bot` `active`.
- Экспортирована и выкачена Партия 2 SEO/GEO-блога (итого 8 пар RU+EN, 0 сирот, 0 `U+2014`): `tmvlabs.ru` (`main` `1de6516`, 0 отличий от `site-react/dist/`, откат `git revert 1de6516` или возврат к `5030e30`) и `labs.tmvshot.app` (`de:/var/www/labs-tmvshot/`, атомарная выкладка, бэкап `/root/backups/labs-tmvshot-20261207-batch1`, 0 `._*`, 0 `ru-*.mp4`). Живая проверка: 38/38 URL HTTP 200 (было 6/6 HTTP 404 на новых статьях), 6/6 canonical на новых статьях верные, 308/301 `/blog` -> `/blog/`, 404 на `ru-progadget-bot.mp4`, `geo_monitor.py audit --shop tmvlabs --live` 100/100 RU и 100/100 EN, Chrome QC живых `/blog/` и новых RU+EN статей (8 карточек, 0 ошибок консоли, 0 404, 0 кириллицы на EN), `caddy`/`tmvlabs-leads`/`tmvlabs-demo-bot` `active`. Зафиксировано правило владельца (07.12.2026): далее выпускать по 1-2 хорошие статьи в неделю.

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
1. Согласовать следующий пост 04-positioning со скриншотом. Готовых видео в очереди больше нет.
2. Подтвердить выбор экрана для кейса №7 (сейчас `3-proservice-services.png`), при смене пересобрать и выкатить.
3. Вести расширение SEO/GEO-блога через Яндекс.Вордстат в проекте `proservice-articles` (`docs/SEO-BLOG-WORKFLOW.md`) в ритме 1-2 хорошие статьи (пары RU+EN) в неделю (правило владельца от 07.12.2026).
4. Продолжать докручивать тексты/конверсию бота и форм по первым реальным заявкам.

## Зафиксированные решения владельца
- 07.12.2026 (ритм блога): после выката Партии 2 (8 пар RU+EN) выпускать далее по 1-2 хорошие статьи в неделю.
- 07.12.2026 (Decision Gate): отказ от холодного Apify-аутрича по чужим нишам Авито (кухни/бани/телефоны) и от создания отдельного сайта под WB-товары до получения себестоимости от Влада и проверки спроса; фокус на входящую модель через сайт tmvlabs.ru / labs.tmvshot.app, @tmvlabs_demo_bot и личный бренд (владелец сначала доработает сайт сам, затем наполняем статьями, видео и фичами). Справочно: настроенный Apify-парсер Авито лежит в avito/progadget/tools/competitors/apify_watch.py (dami_studio~avito-listings-scraper, остаток ~$4.99/$5.00, не запускался).
- Дизайн: Swiss Topo Editorial (`Source Serif 4` + `Inter` + `JetBrains Mono`), без длинных тире, без ИИ-символов и без выдуманных цифр/отзывов.
- Основной контакт для заявок: `@cebbit`.
- Две равноправные языковые версии на проде: `/` (RU) и `/en/` (EN).
