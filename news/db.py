import os

import psycopg
from psycopg.rows import dict_row

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    chat_id BIGINT PRIMARY KEY,
    lang TEXT NOT NULL DEFAULT 'ru',
    topics TEXT[] NOT NULL DEFAULT '{ai,youtube,montage,blog}',
    active BOOLEAN NOT NULL DEFAULT FALSE,
    created TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS news (
    id BIGSERIAL PRIMARY KEY,
    url TEXT UNIQUE NOT NULL,
    topic TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    image TEXT,
    published TIMESTAMPTZ NOT NULL
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_sent TIMESTAMPTZ;
-- готовые переводы, чтобы не спрашивать переводчик повторно
CREATE TABLE IF NOT EXISTS translations (
    news_id BIGINT, lang TEXT, title TEXT NOT NULL, summary TEXT NOT NULL,
    PRIMARY KEY (news_id, lang)
);
-- что кому уже отправлено; при первом создании считаем старые новости отправленными
DO $$ BEGIN
    IF to_regclass('sent') IS NULL THEN
        CREATE TABLE sent (chat_id BIGINT, news_id BIGINT, PRIMARY KEY (chat_id, news_id));
        INSERT INTO sent SELECT u.chat_id, n.id FROM users u, news n WHERE u.active;
    END IF;
END $$;
"""


async def query(sql, args=()):
    # новое соединение на каждый запрос: Neon закрывает простаивающие
    async with await psycopg.AsyncConnection.connect(
            os.environ["DATABASE_URL"].strip(), row_factory=dict_row) as conn:
        cur = await conn.execute(sql, args or None)
        return await cur.fetchall() if cur.description else []
