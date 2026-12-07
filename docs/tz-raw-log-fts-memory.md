# ТЗ: переиспользуемый B2B-шаблон памяти агентов (сырой append-only лог + FTS)

Дата: 07.12.2026
Репозиторий: `tmvlabs` (ветка `feat/raw-log-fts-memory`, изолированный git worktree)
Статус: в работе

## 1. Цель и бизнес-контекст

Зафиксировать в TMV Labs единый, простой и проверяемый стандарт памяти для клиентских AI-агентов (боты продаж, сервисные ассистенты, CRM-помощники) без Mem0, векторных БД и фоновых LLM-пересказов при записи.

Почему выбран подход «сырой append-only лог + FTS»:
- **0 вызовов LLM на запись:** каждое сообщение и событие пишется синхронно и детерминированно в БД без задержек, токенов и риска исказить факты при суммаризации.
- **Точный поиск по фактам бизнеса:** модели техники, объёмы памяти, артикулы, номера заказов и русский текст (например, `15 pro 256`, `A2848`, `замена дисплея`) находятся точно, а не «по смысловой близости» эмбеддингов.
- **Прозрачный аудит:** история событий неизменяема, воспроизводима и полностью принадлежит клиенту в его SQLite или PostgreSQL.
- **Минимум инфраструктуры:** работает из коробки на SQLite FTS5 для малых и средних сборок и переносится на PostgreSQL (`tsvector + pg_trgm`) по единому интерфейсу без смены логики агента.

## 2. Состав поставки

1. **Переиспользуемый шаблон `templates/raw-log-memory/`** (Python 3.9+, стандартная библиотека для ядра и SQLite, без обязательных сторонних runtime-зависимостей):
   - `raw_log_memory/models.py`: неизменяемые модели данных `MemoryEvent`, `SearchHit`, `ContextWindow`, `EntityCard` и исключения (`AppendOnlyViolationError`, `EventNotFoundError`, `InvalidEntityError`).
   - `raw_log_memory/base.py`: общий интерфейс хранилища `MemoryStore` и единый read-only фасад `AgentMemoryToolkit` с тремя read-only инструментами для LLM-агента (`search_log`, `get_recent`, `get_context`), доступом к лёгкой карточке сущности (`get_entity_card`), JSON-схемами инструментов (`get_tool_definitions`) и безопасным диспетчером вызовов (`call_tool`).
   - `raw_log_memory/sqlite_store.py`: боевая реализация на SQLite FTS5 (`unicode61 remove_diacritics 2`, нормализация `ё -> е`, экранирование спецсимволов FTS5) + подстрочный и опечаточный fallback (нормализованный поиск подстрок, компактное сравнение без разделителей, триграммная и edit-distance проверка для русского текста, артикулов и моделей вроде `15 pro 256`).
   - `raw_log_memory/postgres_store.py` + `raw_log_memory/schema_postgres.sql`: эталонный адаптер для PostgreSQL (`tsvector` по конфигурациям `russian` и `simple` + `pg_trgm` `GIN gin_trgm_ops`, `word_similarity` / `ILIKE` fallback, триггер запрета `UPDATE`/`DELETE`, работа поверх любого DB-API 2.0 соединения `psycopg`/`psycopg2`).
   - `raw_log_memory/__init__.py`: чистый публичный API.
   - `tests/`: полный набор pytest-тестов для SQLite-реализации, read-only тулкита, лёгкой карточки сущности и SQL-контракта Postgres-адаптера.
   - `README.md`: краткий стандарт архитектуры памяти TMV Labs для клиентских сборок (когда SQLite, когда Postgres, схема данных, правила изоляции, примеры использования, запуск тестов).
2. **Изолированное opt-in логирование в `demo-bot/`**:
   - `demo-bot/event_log.py` и точечная интеграция в `demo-bot/bot.py`: включается только при заданной переменной окружения `TMVLABS_DEMO_EVENT_LOG_DB` (по умолчанию выключено, чтобы не менять текущее поведение прода с `ProtectSystem=strict`).
   - Логирует события воронки (`/start`, переключение языка, выбор ниши/боли/объёма, результат доставки лида) в append-only SQLite без секретов, токенов и LLM-вызовов; при сбое записи бот продолжает отвечать без ошибок.
   - Покрыто тестами в `demo-bot/test_demo_audit.py`.
3. **Черновик кейса `content/cases/raw-log-fts-agent-memory-draft.md`**:
   - Структурированная заготовка B2B-кейса TMV Labs с явными плейсхолдерами под будущие подтверждённые метрики из прода ПроГаджет и TMV Hub.
   - Размещается вне `content/blog/`, чтобы не ломать сборку и SEO-аудит опубликованного блога.

## 3. Контракт данных и интерфейсов

### 3.1. Сырой append-only лог (`memory_events`)
Поля:
- `id`: целочисленный монотонный первичный ключ (`INTEGER PRIMARY KEY AUTOINCREMENT` в SQLite, `BIGSERIAL PRIMARY KEY` в Postgres).
- `ts`: UTC-время в ISO-8601 (`TIMESTAMPTZ` в Postgres).
- `entity_id`: непустой идентификатор клиента/диалога/заказа, строгий ключ партиционирования.
- `source`: канал или подсистема (`avito`, `telegram`, `crm`, `demo-bot` и др.).
- `role`: роль события (`user`, `assistant`, `system`, `event`, `tool`).
- `text`: сырой текст события без переписывания моделью.
- `meta_json`: JSON-метаданные (словарь сериализуется в JSON; секреты и токены сюда не пишутся).

Инварианты:
- Запрещены любые `UPDATE` и `DELETE` на уровне API и на уровне БД (триггеры `BEFORE UPDATE` и `BEFORE DELETE` бросают ошибку).
- Запись `append_event` выполняется за 0 вызовов LLM.

### 3.2. Лёгкая карточка сущности (`entity_cards`)
Хранится отдельно от неизменяемого лога (таблица `entity_cards`: `entity_id`, `display_name`, `summary`, `tags_json`, `facts_json`, `updated_at`).
- Служит компактным срезом подтверждённых фактов по сущности (статус, имя, модель устройства, город, теги), обновляется явным кодом приложения (`upsert_entity_card`), никогда не изменяет `memory_events`.
- Доступна агенту только на чтение (отдельно через `get_entity_card` и опционально в ответе `get_context` / `get_recent`).

### 3.3. Единый интерфейс 3 read-only инструментов агента (`AgentMemoryToolkit`)
1. `search_log(entity_id, query, limit=10, source=None, role=None)`
   - Поиск строго внутри `entity_id`.
   - Сначала FTS (`fts5` в SQLite / `tsvector` в Postgres), при нехватке совпадений подмешивается подстрочный/опечаточный fallback без дубликатов.
   - Возвращает события с `match_mode` (`fts` или `fallback`), `score` и `snippet`.
2. `get_recent(entity_id, limit=20, before_id=None, source=None, role=None)`
   - Возвращает до `limit` последних событий сущности в хронологическом порядке (от старых к новым), строго в пределах `entity_id`.
3. `get_context(entity_id, event_id, window_before=3, window_after=3, include_card=True)`
   - Проверяет, что `event_id` принадлежит `entity_id` (иначе `EventNotFoundError` без раскрытия чужих данных).
   - Возвращает до `window_before` предыдущих и до `window_after` последующих событий строго того же `entity_id` (даже если в таблице перемешаны `id` разных клиентов), плюс лёгкую карточку сущности при `include_card=True`.

## 4. Критерии приёмки (DoD)

- Полный прогон pytest зелёный для `templates/raw-log-memory/tests` и `demo-bot/test_demo_audit.py` на Python 3.9+.
- Тесты подтверждают:
  - поиск по русскому тексту (`ё/е`, регистр, падежные окончания/подстроки);
  - поиск по моделям, артикулам и опечаткам (`15 pro 256`, `15 prp 256`, `15pro256`, `A-2848`, спецсимволы FTS5);
  - строгую изоляцию `entity_id` во всех read-only методах (включая `get_context` на перемешанных `id`);
  - неизменяемость `memory_events` (ошибка при попытке `UPDATE`/`DELETE` напрямую в SQLite);
  - 0 вызовов LLM на запись;
  - корректный SQL-контракт `PostgresMemoryStore` (параметризация, `entity_id`, `tsvector + pg_trgm`, append-only DDL).
- Во всех новых файлах отсутствуют длинные тире (`U+2014`), выдуманные прод-метрики и секреты.
- Проведено blind-review через Kimi CLI, найденные замечания устранены.
- Не затронуты `main`/`master`/`gitmain`, прод-сервисы, прод-БД и незакоммиченные правки в основном каталоге `tmvlabs`.
