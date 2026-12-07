# SEO/GEO Блог TMV Labs: процесс публикации и выката

Документ описывает конвейер статического блога RU + EN для `https://tmvlabs.ru/` и `https://labs.tmvshot.app/`.

## Архитектура сборки

1. Исходники статей лежат в `content/blog/ru/*.md` и `content/blog/en/*.md` (формат и правила описаны в `content/blog/SCHEMA.md`).
2. `npm run build` внутри `site-react/` выполняет 3 шага подряд:
   - `node scripts/build-blog.mjs --index-only`: читает все Markdown-файлы, валидирует схему и reciprocal `altSlug`, записывает `site-react/src/data/blogIndex.json` для секции `#blog` на главной странице.
   - `vite build`: собирает React-приложение (`site-react/dist/index.html` и `site-react/dist/en/index.html` + `assets/`).
   - `node scripts/build-blog.mjs --emit-dist`: генерирует:
     - в `site-react/dist/` (для `tmvlabs.ru`): `blog.css`, `blog/`, `en/blog/`, `robots.txt`, `sitemap.xml` (только каноничные RU URL), `rss.xml`, `llms.txt`;
     - в `site-react/dist-en/` (полный автономный бандл для `labs.tmvshot.app`, не коммитится в git, пересобирается при каждом билде): `index.html` с `data-base-prefix="."`, `assets/` (без RU-only видео), иконки/манифест, `blog.css`, `blog/`, `robots.txt`, `sitemap.xml` (каноничные EN URL), `rss.xml`, `llms.txt`.
3. `npm run verify:seo` запускает `site-react/scripts/verify-seo.mjs` и проверяет:
   - 0 символов длинного тире `U+2014` в `content/blog/`, `site-react/src/`, `site-react/dist/`, `site-react/dist-en/`;
   - валидность JSON-LD (`Organization`, `WebSite`, `CollectionPage`, `Article`, `BreadcrumbList`, `FAQPage`);
   - корректность `canonical` (на `tmvlabs.ru/en/...` каноника строго на `https://labs.tmvshot.app/...`) и взаимного `hreflang`;
   - отсутствие битых внутренних ссылок, наличие `robots.txt`, `sitemap.xml`, `rss.xml`, `llms.txt`, RU и EN видео/постеров.

## Как добавить новую статью

1. Подобрать тему и кластер по скиллу `seo-strategy` (без каннибализации существующих статей и главной).
2. Создать `content/blog/ru/<slug-ru>.md` и парную `content/blog/en/<slug-en>.md` с взаимными `altSlug`.
3. Проверить требования:
   - нет длинных тире (`U+2014`) и выдуманных цифр;
   - есть `tldr` (Answer-First), сравнительная таблица, 3-6 вопросов в `faq:`;
   - есть минимум 1 контекстная ссылка на другую статью (`../<other-slug>/`) и 1 ссылка на главную (`../../#demo-audit` или `../../#work`);
   - в старые статьи по теме добавлена входящая ссылка на новую (защита от страниц-сирот).
4. Собрать и проверить локально:

```bash
cd /Users/tmv1301/Documents/Claude/Projects/tmvlabs/site-react
npm run build
npm run verify:seo
```

5. Открыть `dist/` и `dist-en/` через локальный HTTP-сервер и проверить глазами на desktop и mobile.

## Выкат на прод (только после явного подтверждения владельца)

- **`tmvlabs.ru` (GitHub Pages):** деплой содержимого `site-react/dist/` в ветку `main` (не забывать сохранять `CNAME` и `.nojekyll` в корне `main`).
- **`labs.tmvshot.app` (VPS `de`):** синхронизация `site-react/dist-en/` в `de:/var/www/labs-tmvshot/` (с предварительным бэкапом текущей папки в `/tmp/`).
- После выката проверить HTTP 200 по `/`, `/blog/`, `/blog/<slug>/`, `/sitemap.xml`, `/robots.txt`, `/rss.xml`, `/llms.txt` на обоих доменах и переобход в Яндекс.Вебмастере и Google Search Console.
