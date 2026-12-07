# Raw-Log + FTS Memory (стандарт архитектуры TMV Labs)

Переиспользуемый B2B-шаблон памяти для AI-агентов (боты продаж, сервисные ассистенты, CRM-помощники) без Mem0, векторных БД и фоновых LLM-пересказов на запись.

## 1. Архитектурный стандарт для клиентских сборок TMV Labs

1. **Сырой append-only лог (`memory_events`)**:
   - Поля: `id`, `ts`, `entity_id`, `source`, `role`, `text`, `meta_json`.
   - **0 вызовов LLM на запись:** события пишутся детерминированно в момент прихода сообщения или действия системы.
   - **Неизменяемость на уровне БД:** в API нет методов `update`/`delete`, а SQL-триггеры блокируют `UPDATE` и `DELETE` даже при прямом доступе к таблице.
2. **Строгая изоляция по `entity_id`**:
   - Каждый запрос чтения (`search_log`, `get_recent`, `get_context`, `get_entity_card`) обязан фильтроваться по `entity_id`.
   - В агентском фасаде `AgentMemoryToolkit(..., bound_entity_id=...)` идентификатор сущности прибивается на уровне кода: модель физически не может запросить чужую переписку или соседние `id` другого клиента.
3. **Точный поиск по фактам бизнеса (FTS + fallback)**:
   - Для малого и среднего объёма (1 сервис / бот на одном VPS): `SQLiteMemoryStore` на FTS5 (`unicode61 remove_diacritics 2`, нормализация `ё -> е`, защита от спецсимволов FTS5) + подстрочный/опечаточный fallback для русского языка, артикулов и моделей (`15 pro 256`, `15 prp 256`, `15pro256`, `A-2848`).
   - Цифровые токены (`15`, `256`, `128`) не подменяются опечатками: запрос `15 pro 256` не вернёт `14 pro 128`.
   - Для многопоточного прода и высоких нагрузок: `PostgresMemoryStore` + `schema_postgres.sql` (`tsvector` по конфигурациям `russian` + `simple` и `pg_trgm` `GIN gin_trgm_ops`).
4. **3 read-only инструмента для LLM + лёгкая карточка сущности**:
   - `search_log(entity_id, query, limit, source, role)`: поиск по сырой истории.
   - `get_recent(entity_id, limit, before_id, source, role)`: последние события в хронологическом порядке.
   - `get_context(entity_id, event_id, window_before, window_after, include_card)`: окно вокруг найденного `event_id` строго внутри того же `entity_id` + карточка сущности.
   - `entity_cards`: отдельная компактная таблица (имя, статус, теги, проверенные факты), которую обновляет код приложения (`upsert_entity_card`), не трогая неизменяемый лог.
5. **Гигиена данных**:
   - В `text` и `meta_json` не пишутся секреты, токены API, пароли и содержимое `.env`.

## 2. Когда выбирать SQLite vs PostgreSQL

| Критерий | `SQLiteMemoryStore` | `PostgresMemoryStore` |
|---|---|---|
| Типовой кейс | Telegram/Avito-бот, 1 инстанс, до нескольких сотен тысяч событий | Несколько воркеров/сервисов, общая CRM-БД, миллионы событий |
| Поиск | FTS5 (`unicode61`) + подстрочный/опечаточный fallback | `tsvector` (`russian` + `simple`) + `pg_trgm` (`GIN`) |
| Внешние зависимости | Нет (только стандартная библиотека Python 3.9+) | `psycopg` (v3) или `psycopg2` + расширение `pg_trgm` |
| Интерфейс для агента | `AgentMemoryToolkit` (идентичный) | `AgentMemoryToolkit` (идентичный) |

## 3. Быстрый старт (SQLite)

```python
from raw_log_memory import AgentMemoryToolkit, SQLiteMemoryStore

store = SQLiteMemoryStore("data/agent_memory.sqlite3")

# 1. Запись событий (0 вызовов LLM)
ev = store.append_event(
    entity_id="avito:client_42",
    source="avito",
    role="user",
    text="Есть iPhone 15 Pro 256GB в наличии? И защитная плёнка нужна.",
    meta={"chat_id": "c-42"},
)

# 2. Лёгкая карточка сущности (отдельно от сырого лога)
store.upsert_entity_card(
    "avito:client_42",
    display_name="Алексей",
    summary="Интересуется iPhone 15 Pro 256GB",
    tags=["avito", "iphone-15-pro"],
    facts={"city": "Краснодар"},
)

# 3. Read-only инструменты для агента с жёсткой привязкой к клиенту
toolkit = AgentMemoryToolkit(store, bound_entity_id="avito:client_42")
schemas = toolkit.get_tool_definitions()  # ровно 3 read-only инструмента
hits = toolkit.call_tool("search_log", {"query": "15 prp 256"})
ctx = toolkit.call_tool("get_context", {"event_id": ev.id, "window_before": 2, "window_after": 2})
```

## 4. Использование с PostgreSQL

`PostgresMemoryStore` рассчитан на синхронные DB-API 2.0 драйверы (`psycopg` v3 или `psycopg2`), в которых `init_schema()` безопасно выполняет весь DDL из `schema_postgres.sql` за один вызов.

```python
import psycopg
from raw_log_memory import AgentMemoryToolkit, PostgresMemoryStore

conn = psycopg.connect("postgresql://user@localhost/client_db")
store = PostgresMemoryStore(conn)
store.init_schema()  # применяет schema_postgres.sql (pg_trgm, индексы, append-only триггер)

toolkit = AgentMemoryToolkit(store, bound_entity_id="crm:order_108")
```

## 5. Запуск тестов

```bash
cd templates/raw-log-memory
python3 -m pytest -v
```
