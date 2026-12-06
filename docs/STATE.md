# STATE: tmvlabs.ru
Обновлено: 06.12.2026

## Сейчас
- Проект: продуктовый сайт TMV Labs (`https://tmvlabs.ru/` RU и `https://tmvlabs.ru/en/` EN).
- Рабочая ветка: `polish/site-v` (чистый перенос одобренного Swiss Topo сайта без мёртвых компонентов и без `framer-motion`/`three`).
- Прод: GitHub Pages из ветки `main` (`CNAME: tmvlabs.ru`, `.nojekyll`, статика из `site-react/dist/` в корне репозитория). Прошлый прод-коммит до выката: `2a764c2`.
- Контакты везде единые: Telegram `@cebbit` (включая `site-react/` и `demo/index.html`).

## Стек и дизайн (Swiss Topo Editorial)
- Сборка: `site-react/` на Vite 6 + React 19 + Tailwind CSS v4 + Lenis + Lucide.
- Шрифты: `Source Serif 4` (заголовки) + `Inter` (основной текст) + `JetBrains Mono` (индексы и подписи).
- Палитра: светлый фон `#f2f5f3`, тёмный текст `#101917`, акцент `#c83e2b`.
- Первый экран (`PondexHeroStage` + `EngineeringFieldCanvas`): топографическое инженерное поле и плавный автоперелив 4 сцен-стендов каждые 5.5 с (`СТЕНД` в RU / `STAGE` в EN).
- Контент и разделы: 7 живых кейсов (RU и EN скриншоты + модалки кейсов), индекс систем и ботов, блок цен (выровненная сетка), «Демо-аудит за 30 секунд» (`DemoAudit.jsx`), блок доверия ПроГаджет, финал со связью в `@cebbit`.
- Двуязычность: `/` (RU) и `/en/` (EN) разведены по разным URL без кнопки `RU/EN` в шапке.

## Сделано 06.12.2026
- Выполнен чистый перенос `site-react/` из одобренного прототипа `proto/pondex-editorial` (`ae054c8`) в `polish/site-v` без merge прототипной ветки.
- Удалены 6 неиспользуемых старых компонентов (`BotsSection.jsx`, `CasesPricingRest.jsx`, `HeroSection.jsx`, `LusionHero3D.jsx`, `MagicEffects.jsx`, `ShowcaseAndMap.jsx`).
- Удалены неиспользуемые зависимости `framer-motion` и `three` из `site-react/package.json`.
- Обновлены контакты в `demo/index.html` с `@tmv1301` на `@cebbit`.
- Проверена чистая сборка `npm run build`, отсутствие длинных тире, лишних символов и старых контактов в активном коде.

## Что осталось (следующие шаги)
1. Добавить живые видео-вставки в карточки кейсов позже отдельным шагом без переделки сайта (`proservice.mp4` и `aksinya.mp4` уже лежат в `assets/videos/`).
2. При желании подключить реальную отправку формы заявки в Пульс на сервере `de` (требует подтверждения владельца).
3. Подключить Telegram-бота `demo-bot/` на `de` (нужен `TMVLABS_DEMO_BOT_TOKEN` в env).

## Зафиксированные решения владельца
- Дизайн: Swiss Topo Editorial (`Source Serif 4` + `Inter` + `JetBrains Mono`), без длинных тире, без ИИ-символов и без выдуманных цифр/отзывов.
- Основной контакт для заявок: `@cebbit`.
- Две равноправные языковые версии на проде: `/` (RU) и `/en/` (EN).
