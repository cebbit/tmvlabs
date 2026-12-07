# Схема контента блога TMV Labs (`content/blog/`)

Единый стандарт для RU и EN экспертных SEO/GEO статей. Все статические HTML-страницы, `blogIndex.json`, `sitemap.xml`, `rss.xml`, `robots.txt` и `llms.txt` собираются из этой папки скриптом `site-react/scripts/build-blog.mjs`.

## Структура папок

```text
content/blog/
  SCHEMA.md
  ru/
    <slug>.md          -> https://tmvlabs.ru/blog/<slug>/
  en/
    <slug>.md          -> https://labs.tmvshot.app/blog/<slug>/
                       (зеркало: https://tmvlabs.ru/en/blog/<slug>/ с canonical на labs.tmvshot.app)
```

## Обязательные поля YAML frontmatter

```yaml
---
slug: ai-bot-dlya-avito-24-7
lang: ru
altSlug: ai-sales-agent-classifieds-24-7
title: "Заголовок H1 статьи"
metaTitle: "SEO Title до 65-70 символов | TMV Labs"
description: "Мета-описание до 155-165 символов по сути."
publishedAt: "2026-12-07"
updatedAt: "2026-12-07"
category: "ИИ-боты"
tags: ["Авито", "ИИ-бот", "Telegram"]
readingTime: 6
ogImage: "assets/shots/ai-sales-agent-ru.jpg"
tldr: "Короткий Answer-First ответ в 1-2 предложения (35-65 слов) для быстрого чтения и цитирования в AI-поиске."
keywords: ["главный запрос", "доп запрос 1", "доп запрос 2"]
author: "Максим Тищенко"
authorRole: "Основатель TMV Labs и сервиса ПроГаджет"
ctaTitle: "Заголовок финального CTA-блока"
ctaText: "Короткий текст с предложением разбора или демо-аудита."
faq:
  - q: "Самодостаточный вопрос 1?"
    a: "Чёткий ответ без воды в 1-3 предложения."
  - q: "Самодостаточный вопрос 2?"
    a: "Чёткий ответ без воды в 1-3 предложения."
---
```

### Пояснения по полям
- `slug`: латиница, цифры и дефис (`^[a-z0-9-]+$`). Должен совпадать с именем файла `<slug>.md`.
- `lang`: строго `ru` или `en` (должен совпадать с папкой `ru/` или `en/`).
- `altSlug`: slug парной статьи на втором языке (для reciprocal `hreflang`). Если парной статьи пока нет, указать `""`.
- `ogImage`: относительный путь от `site-react/public/` (например `assets/shots/tmvhub.jpg` или `assets/shots/en/tmvhub.jpg`).
- `publishedAt`, `updatedAt`: формат `YYYY-MM-DD`.
- `readingTime`: целое число минут.
- `faq`: 3-6 вопросов-ответов (каждый `q:` и `a:` в одну строку в двойных кавычках). Рендерер автоматически выводит блок FAQ в конце статьи и собирает JSON-LD `FAQPage`. В теле Markdown дублировать FAQ не нужно.

## Правила URL, Canonical и Hreflang

| Версия | URL страницы | `<link rel="canonical">` | В `sitemap.xml` |
| --- | --- | --- | --- |
| RU (`tmvlabs.ru`) | `https://tmvlabs.ru/blog/<slug>/` | `https://tmvlabs.ru/blog/<slug>/` | Да (в `dist/sitemap.xml`) |
| EN прод (`labs.tmvshot.app`) | `https://labs.tmvshot.app/blog/<slug>/` | `https://labs.tmvshot.app/blog/<slug>/` | Да (в `dist-en/sitemap.xml`) |
| EN зеркало (`tmvlabs.ru/en/`) | `https://tmvlabs.ru/en/blog/<slug>/` | `https://labs.tmvshot.app/blog/<slug>/` | Нет (каноника на другом домене) |

Для каждой пары статей проставляется взаимный (reciprocal) `hreflang`:
- `ru` -> `https://tmvlabs.ru/blog/<ru-slug>/`
- `en` -> `https://labs.tmvshot.app/blog/<en-slug>/`
- `x-default` -> `https://labs.tmvshot.app/blog/<en-slug>/`

## Редакционные и GEO-правила (проверяются автоматически)
1. **Ноль длинных тире (`U+2014`)**: использовать запятую, двоеточие, скобки или обычный дефис `-`.
2. **Ноль выдуманных цифр**: не придумывать проценты конверсии, сэкономленные часы и чужие кейсы. Опираться только на реальную практику ПроГаджет, TMV Hub, Valyx и открытые условия TMV Labs.
3. **Answer-First и структура**: сразу ответ по делу в `tldr` и первом абзаце, понятные H2/H3, минимум одна сравнительная таблица, чеклист действий.
4. **Перелинковка без страниц-сирот**:
   - минимум 1 контекстная ссылка на другую статью блога (`../<other-slug>/`);
   - минимум 1 ссылка на целевой раздел главной (`../../#demo-audit`, `../../#work` или `../../#contact`);
   - нижний блок похожих статей добавляется генератором автоматически.
5. **Относительные ссылки внутри Markdown**: писать `../<slug>/` для соседних статей и `../../#section` для якорей главной. Такие ссылки одинаково работают на `tmvlabs.ru`, `tmvlabs.ru/en/` и `labs.tmvshot.app`.
