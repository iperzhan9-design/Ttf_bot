import asyncio
import hashlib
import html
import json
import logging
import os
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import tornado.web
from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update
from telegram.error import BadRequest, Forbidden, RetryAfter
from telegram.ext import Application, CallbackQueryHandler, CommandHandler, MessageHandler, filters

import db
import sources
from texts import DESCRIPTION, GREETING, TEXTS, TOPICS

# WARNING: на уровне INFO в логи попадают адреса запросов с токеном
logging.basicConfig(level=logging.WARNING)

CHANNEL = os.environ.get("CHANNEL", "qazaqyoutube0").strip().lstrip("@")
LOCAL_TIME = timezone(timedelta(hours=5))  # Казахстан
DAY_HOURS = range(9, 21)  # новости приходят с 9:00 до 21:00, по одной в час
check_lock = asyncio.Lock()
last_check = 0.0


# Бесплатный Render усыпляет сервис без входящих запросов, поэтому бот сам
# открывает свой адрес. Работает до этой даты (UTC), потом бот снова засыпает.
AWAKE_UNTIL = datetime(2027, 1, 9, tzinfo=timezone.utc)


def ping(url):
    try:
        urllib.request.urlopen(url, timeout=60).close()
    except urllib.error.HTTPError:
        pass  # любой ответ означает, что запрос дошёл
    except Exception as error:
        logging.warning("Самопроверка не прошла: %s", type(error).__name__)


async def keep_awake(url):
    while datetime.now(timezone.utc) < AWAKE_UNTIL:
        await asyncio.sleep(660)
        await asyncio.to_thread(ping, url)


def button(label, data):
    return InlineKeyboardButton(label, callback_data=data)


async def get_user(chat_id):
    rows = await db.query("SELECT * FROM users WHERE chat_id=%s", (chat_id,))
    if rows:
        return rows[0]
    return (await db.query(
        "INSERT INTO users(chat_id) VALUES(%s) ON CONFLICT (chat_id) "
        "DO UPDATE SET chat_id=EXCLUDED.chat_id RETURNING *", (chat_id,)))[0]


async def subscribed(bot, user_id):
    if not CHANNEL:
        return True
    try:
        member = await bot.get_chat_member(f"@{CHANNEL}", user_id)
    except Exception:
        logging.exception("Не удалось проверить подписку на @%s", CHANNEL)
        return True
    if member.status == "restricted":
        return member.is_member
    return member.status in ("member", "administrator", "creator")


def subscribe_keyboard(t):
    return InlineKeyboardMarkup([
        [InlineKeyboardButton(t["channel"], url=f"https://t.me/{CHANNEL}")],
        [button(t["check"], "check")]])


def topics_keyboard(t, chosen):
    rows = [[button(("✅ " if topic in chosen else "▫️ ") + t[topic], f"topic:{topic}")]
            for topic in TOPICS]
    rows.append([button(t["done"], "done")])
    return InlineKeyboardMarkup(rows)


async def translated(item, lang, cache):
    """(заголовок, описание) на нужном языке или None, если переводчик отказал."""
    key = (item["id"], lang)
    if key in cache:  # неудачу тоже помним до конца проверки
        return cache[key]
    rows = await db.query("SELECT title, summary FROM translations WHERE news_id=%s AND lang=%s", key)
    if rows:
        result = (rows[0]["title"], rows[0]["summary"])
    else:
        result = None
        title = await sources.translate(item["title"], lang)
        if title is not None:
            summary = await sources.translate(item["summary"], lang)
            if summary is not None:
                result = (title, summary)
                await db.query("INSERT INTO translations VALUES (%s, %s, %s, %s) "
                               "ON CONFLICT DO NOTHING", key + result)
    cache[key] = result
    return result


async def send_news(bot, user, item, cache):
    lang = user["lang"]
    # в поиске человек ждёт ответ сразу, поэтому без перевода показываем оригинал
    title, summary = (await translated(item, lang, cache)
                      or (item["title"], item["summary"]))
    t = TEXTS[lang]
    text = f"<b>{html.escape(title[:200])}</b>\n\n{html.escape(summary[:600])}"
    share = "https://t.me/share/url?" + urlencode({"url": item["url"], "text": title[:200]})
    keyboard = InlineKeyboardMarkup([[InlineKeyboardButton(t["more"], url=item["url"]),
                                      InlineKeyboardButton(t["share"], url=share)]])
    if item["image"]:
        try:
            await bot.send_photo(user["chat_id"], item["image"], caption=text,
                                 parse_mode="HTML", reply_markup=keyboard)
            return
        except BadRequest:
            pass  # картинка не подошла, отправим текстом
    await bot.send_message(user["chat_id"], text, parse_mode="HTML", reply_markup=keyboard)


async def deliver(bot, user, item, cache):
    try:
        try:
            await send_news(bot, user, item, cache)
        except RetryAfter as error:
            wait = error.retry_after
            await asyncio.sleep(getattr(wait, "total_seconds", lambda: wait)() + 1)
            await send_news(bot, user, item, cache)
    except Forbidden:  # человек заблокировал бота
        await db.query("UPDATE users SET active=FALSE WHERE chat_id=%s", (user["chat_id"],))
    except Exception:
        logging.exception("Не удалось отправить новость %s", item["id"])
    await asyncio.sleep(0.05)


def daytime():
    return datetime.now(LOCAL_TIME).hour in DAY_HOURS


async def send_next(bot, chat_id, cache):
    """Одна самая свежая ещё не отправленная новость, не чаще раза в час."""
    users = await db.query(
        "SELECT * FROM users WHERE chat_id=%s AND active AND "
        "(last_sent IS NULL OR date_trunc('hour', last_sent) < date_trunc('hour', now()))", (chat_id,))
    if not users:
        return
    items = await db.query(
        "SELECT * FROM news WHERE topic = ANY(%s) AND published > now() - interval '24 hours' "
        "AND id NOT IN (SELECT news_id FROM sent WHERE chat_id=%s) "
        "ORDER BY published DESC LIMIT 1", (users[0]["topics"], chat_id))
    if not items:
        return
    # без перевода не отправляем: попробуем снова при следующей проверке
    if await translated(items[0], users[0]["lang"], cache) is None:
        return
    await db.query("INSERT INTO sent VALUES (%s, %s) ON CONFLICT DO NOTHING", (chat_id, items[0]["id"]))
    await db.query("UPDATE users SET last_sent=now() WHERE chat_id=%s", (chat_id,))
    await deliver(bot, users[0], items[0], cache)


async def check_news(bot):
    async with check_lock:
        for item in await sources.fetch_all():
            await db.query(
                "INSERT INTO news(url,topic,title,summary,image,published) "
                "VALUES(%(url)s,%(topic)s,%(title)s,%(summary)s,%(image)s,%(published)s) "
                "ON CONFLICT (url) DO NOTHING", item)
        if not daytime():
            return
        cache = {}
        for user in await db.query("SELECT chat_id FROM users WHERE active"):
            await send_next(bot, user["chat_id"], cache)


async def welcome(bot, user):
    """Первая новость сразу после выбора тем."""
    async with check_lock:
        await send_next(bot, user["chat_id"], {})


async def start(update, context):
    await get_user(update.effective_chat.id)
    await update.message.reply_text(GREETING.format(name=update.effective_user.first_name), reply_markup=InlineKeyboardMarkup(
        [[button("🇰🇿 Қазақша", "lang:kk"), button("🇷🇺 Русский", "lang:ru")]]))


async def choose(update, context):
    q = update.callback_query
    user = await get_user(q.message.chat.id)
    kind, _, value = q.data.partition(":")
    if kind == "lang" and value in TEXTS:
        user["lang"] = value
        await db.query("UPDATE users SET lang=%s WHERE chat_id=%s", (value, user["chat_id"]))
    t = TEXTS[user["lang"]]

    if not await subscribed(context.bot, q.from_user.id):
        if kind == "check":
            await q.answer(t["not_yet"], show_alert=True)
        else:
            await q.answer()
            await q.edit_message_text(t["subscribe"], reply_markup=subscribe_keyboard(t))
        return

    chosen = list(user["topics"])
    if kind == "done" and not chosen:
        await q.answer(t["choose_one"], show_alert=True)
        return
    await q.answer()
    if kind in ("lang", "check"):
        await q.edit_message_text(t["topics"], reply_markup=topics_keyboard(t, chosen))
    elif kind == "topic" and value in TOPICS:
        chosen = [x for x in TOPICS if (x in chosen) != (x == value)]
        await db.query("UPDATE users SET topics=%s WHERE chat_id=%s", (chosen, user["chat_id"]))
        await q.edit_message_text(t["topics"], reply_markup=topics_keyboard(t, chosen))
    elif kind == "done":
        first = not user["active"]
        await db.query("UPDATE users SET active=TRUE WHERE chat_id=%s", (user["chat_id"],))
        await q.edit_message_text(t["ready"])
        if first:
            context.application.create_task(welcome(context.bot, user))


async def gate(update, context):
    user = await get_user(update.effective_chat.id)
    if await subscribed(context.bot, update.effective_user.id):
        return user
    t = TEXTS[user["lang"]]
    await update.message.reply_text(t["subscribe"], reply_markup=subscribe_keyboard(t))
    return None


async def topics(update, context):
    user = await gate(update, context)
    if user:
        t = TEXTS[user["lang"]]
        await update.message.reply_text(t["topics"], reply_markup=topics_keyboard(t, user["topics"]))


async def search(update, context):
    user = await gate(update, context)
    if not user:
        return
    t = TEXTS[user["lang"]]
    word = " ".join(context.args).strip()[:50]
    if not word:
        await update.message.reply_text(t["search_how"])
        return
    pattern = "%" + word.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
    items = await db.query(
        "SELECT * FROM news WHERE title ILIKE %s OR summary ILIKE %s "
        "ORDER BY published DESC LIMIT 5", (pattern, pattern))
    if not items:
        await update.message.reply_text(t["nothing"])
    cache = {}
    for item in items:
        await deliver(context.bot, user, item, cache)


async def is_admin(update, context):
    """Владелец бота — создатель канала."""
    try:
        member = await context.bot.get_chat_member(f"@{CHANNEL}", update.effective_user.id)
    except Exception:
        logging.exception("Не удалось проверить владельца канала")
        return False
    return member.status == "creator"


async def stats(update, context):
    if not await is_admin(update, context):
        await update.message.reply_text(
            f"Статистика открыта только аккаунту, которым создан канал @{CHANNEL}. "
            "Напишите боту с того аккаунта.")
        return
    row = (await db.query(
        "SELECT count(*) AS total, count(*) FILTER (WHERE active) AS active, "
        "count(*) FILTER (WHERE active AND lang='kk') AS kk FROM users"))[0]
    await update.message.reply_text(
        f"Всего: {row['total']}\nПолучают новости: {row['active']}\nИз них на казахском: {row['kk']}")


async def broadcast(update, context):
    if not await is_admin(update, context):
        return
    text = update.message.text.partition(" ")[2].strip()
    if not text:
        await update.message.reply_text("Напиши так: /broadcast текст сообщения")
        return
    sent = 0
    for user in await db.query("SELECT chat_id FROM users WHERE active"):
        try:
            await context.bot.send_message(user["chat_id"], text)
            sent += 1
        except Exception:
            logging.warning("Рассылка не дошла до одного из подписчиков")
        await asyncio.sleep(0.05)
    await update.message.reply_text(f"Отправлено: {sent}")


async def other(update, context):
    """Обычный текст и незнакомые команды: подсказываем, что умеет бот."""
    await update.message.reply_text(
        "Жаңалықтар өзі келеді. /start /topics /search\n"
        "Новости приходят сами. /start — начать, /topics — темы, /search слово — поиск")


async def on_error(update, context):
    if isinstance(context.error, Forbidden):  # человек заблокировал бота
        chat = getattr(update, "effective_chat", None)
        if chat:
            await db.query("UPDATE users SET active=FALSE WHERE chat_id=%s", (chat.id,))
        return
    logging.error("Ошибка при обработке сообщения", exc_info=context.error)


class Telegram(tornado.web.RequestHandler):
    def initialize(self, app, secret):
        self.app, self.secret = app, secret

    async def post(self):
        if self.request.headers.get("X-Telegram-Bot-Api-Secret-Token") != self.secret:
            raise tornado.web.HTTPError(403)
        await self.app.update_queue.put(Update.de_json(json.loads(self.request.body), self.app.bot))


class Check(tornado.web.RequestHandler):
    """Её раз в час открывает GitHub Actions."""
    def initialize(self, app):
        self.app = app

    def get(self):
        global last_check
        if time.monotonic() - last_check > 600 or not last_check:
            last_check = time.monotonic()
            self.app.create_task(check_news(self.app.bot))
        self.write("ok")


class Health(tornado.web.RequestHandler):
    def get(self):
        self.write("ok")


def build(token):
    app = Application.builder().token(token).updater(None).build()
    for name, handler in [("start", start), ("topics", topics), ("search", search),
                          ("stats", stats), ("broadcast", broadcast)]:
        app.add_handler(CommandHandler(name, handler))
    # «stats» без косой черты или скопированное моноширинным шрифтом — не команда для Telegram
    app.add_handler(MessageHandler(filters.Regex(r"(?i)^\s*/?stats\s*$") & ~filters.COMMAND, stats))
    app.add_handler(CallbackQueryHandler(choose))
    app.add_handler(MessageHandler(filters.ChatType.PRIVATE, other))
    app.add_error_handler(on_error)
    return app


async def main():
    token = os.environ["BOT_TOKEN"].strip()
    app = build(token)
    secret = hashlib.sha256(("webhook:" + token).encode()).hexdigest()
    await db.query(db.SCHEMA)
    async with app:
        await app.start()
        web = tornado.web.Application(
            [("/telegram", Telegram, {"app": app, "secret": secret}),
             ("/check", Check, {"app": app}), ("/", Health)],
            log_function=lambda handler: None)
        web.listen(int(os.environ.get("PORT", 10000)), "0.0.0.0")
        await app.bot.set_webhook(os.environ["RENDER_EXTERNAL_URL"] + "/telegram",
                                  secret_token=secret)
        try:
            await app.bot.set_my_description(DESCRIPTION)
        except Exception:
            logging.exception("Не удалось поставить описание бота")
        # /check заодно запускает проверку новостей
        await keep_awake(os.environ["RENDER_EXTERNAL_URL"] + "/check")
        await asyncio.Event().wait()


if __name__ == "__main__":
    asyncio.run(main())
