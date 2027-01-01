"""Telegram-бот озвучки: голоса, настройки, очередь, субтитры."""
import asyncio
import hmac
import io
import json
import logging
import os
import time
import urllib.error
import urllib.request
from collections import OrderedDict
from dataclasses import dataclass
from datetime import datetime, timezone
from itertools import count
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit

from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update
from telegram.error import BadRequest, TelegramError
from telegram.ext import (Application, ApplicationHandlerStop, CallbackQueryHandler,
                          CommandHandler, ContextTypes, MessageHandler, TypeHandler, filters)

from . import catalog, engines, text as prep
from .strings import TEXTS

log = logging.getLogger("bot")
SAMPLES = Path(__file__).resolve().parent.parent / "samples"
CHANNEL = os.environ.get("CHANNEL", "").strip().removeprefix("https://t.me/").lstrip("@")
OWNER_KEY = os.environ.get("OWNER_KEY", "").strip()
URL = os.environ.get("RENDER_EXTERNAL_URL", "")
# Бесплатный Render усыпляет бота через 15 минут без запросов. До этой даты
# бот будит себя сам; постоянно нельзя, часы общие на все бесплатные сервисы.
AWAKE_UNTIL = datetime(2027, 1, 9, tzinfo=timezone.utc)
RATES, PITCHES = (-40, 60), (-6, 6)
MAX_TEXT = 5000
KEEP_TEXTS = 30
ids = count(int(time.time()) % 10 ** 6)


# --- Память -----------------------------------------------------------------
# Базы данных нет, а диск на бесплатном сервере стирается. Поэтому владелец и
# его настройки хранятся в хвосте адреса вебхука: Telegram помнит его всегда.

def webhook_url(token, state):
    return f"{URL}/{token}?{urlencode({k: v for k, v in state.items() if v != ''})}"


def read_state(token):
    """Читает сохранённое у Telegram до запуска бота."""
    if not URL:
        return {}
    for attempt in range(5):
        try:
            with urllib.request.urlopen(f"https://api.telegram.org/bot{token}/getWebhookInfo",
                                        timeout=30) as reply:
                address = json.load(reply)["result"].get("url", "")
            return {k: v[0] for k, v in parse_qs(urlsplit(address).query).items()}
        except Exception as error:
            log.warning("Память не прочитана (%s), попытка %s", type(error).__name__, attempt + 1)
            time.sleep(3)
    # без этого владелец стёрся бы: лучше упасть, сервер запустит бота снова
    raise SystemExit("Telegram не отвечает")


async def persist(app):
    """Сохраняет настройки владельца, собирая частые нажатия в одно сохранение."""
    await asyncio.sleep(2)
    state = app.bot_data["state"]
    data = app.user_data.get(int(state["owner"]), {}) if state.get("owner") else {}
    for key in ("ui", "voice", "rate", "pitch"):
        if key in data:
            state[key] = data[key]
    if URL:
        try:
            await app.bot.set_webhook(webhook_url(app.bot.token, state),
                                      allowed_updates=["message", "callback_query"])
        except TelegramError as error:
            log.warning("Настройки не сохранены: %s", type(error).__name__)


def remember(context, **values):
    context.user_data.update(values)
    if is_owner(context, context._user_id):
        save(context.application)


def save(app):
    task = app.bot_data.get("saving")
    if task and not task.done():
        task.cancel()
    app.bot_data["saving"] = asyncio.create_task(persist(app))


def is_owner(context, user_id):
    return str(user_id) == str(context.bot_data["state"].get("owner", ""))


def settings(context):
    data = context.user_data
    if "ready" not in data:
        data["ready"] = True
        if is_owner(context, context._user_id):
            state = context.bot_data["state"]
            if state.get("ui") in TEXTS:
                data.setdefault("ui", state["ui"])
            if state.get("voice") in catalog.BY_KEY:
                data.setdefault("voice", state["voice"])
            for key, (low, high) in (("rate", RATES), ("pitch", PITCHES)):
                try:
                    data.setdefault(key, min(max(int(state.get(key, 0)), low), high))
                except ValueError:
                    pass
    return (catalog.BY_KEY[data.get("voice", catalog.DEFAULT)],
            data.get("rate", 0), data.get("pitch", 0))


def words(context):
    settings(context)
    return TEXTS[context.user_data.get("ui", "ru")]


# --- Кто может пользоваться ---------------------------------------------------

async def subscribed(context, user_id):
    if not CHANNEL:
        return True
    try:
        member = await context.bot.get_chat_member(f"@{CHANNEL}", user_id)
    except TelegramError:
        log.warning("Не удалось проверить подписку на @%s", CHANNEL)
        return True
    if member.status == "restricted":
        return member.is_member
    return member.status in ("member", "administrator", "creator")


async def gate(update: Update, context: ContextTypes.DEFAULT_TYPE):
    """Первым видит каждое сообщение и пропускает дальше только своих."""
    user, query = update.effective_user, update.callback_query
    if not user or not update.effective_chat or update.effective_chat.type != "private":
        raise ApplicationHandlerStop
    state, t = context.bot_data["state"], words(context)
    message = update.message
    if message and message.text and OWNER_KEY and not state.get("owner"):
        parts = message.text.split()
        if len(parts) == 2 and parts[0] == "/start" and hmac.compare_digest(
                parts[1].encode(), OWNER_KEY.encode()):
            state["owner"] = str(user.id)
            save(context.application)
            log.warning("Владелец подтверждён")
            await message.reply_text(t["claimed"])
            return
    if is_owner(context, user.id):
        return
    if state.get("owner") and state.get("open") != "1":
        if query:
            await query.answer(t["private"], show_alert=True)
        elif message:
            await message.reply_text(t["private"])
        raise ApplicationHandlerStop
    if await subscribed(context, user.id):
        return
    keyboard = InlineKeyboardMarkup([
        [InlineKeyboardButton(t["channel"], url=f"https://t.me/{CHANNEL}")], [button(t["check"], "home")]])
    if query:
        await query.answer(t["not_yet"], show_alert=True)
    elif message:
        await message.reply_text(t["subscribe"], reply_markup=keyboard)
    raise ApplicationHandlerStop


# --- Клавиатуры -------------------------------------------------------------

def button(label, data):
    return InlineKeyboardButton(label, callback_data=data)


def language_keyboard(t, job="0"):
    return InlineKeyboardMarkup([[button(t[lang], f"list:{lang}:{job}")] for lang in catalog.VOICES])


def voices_keyboard(t, lang, job):
    """job = 0: выбор голоса в настройках; иначе голос для уже присланного текста."""
    kind = "voice" if job == "0" else "use"
    buttons = [button(v.label, f"{kind}:{v.key}:{lang}:{job}") for v in catalog.VOICES[lang]]
    rows = [buttons[i:i + 2] for i in range(0, len(buttons), 2)]
    return InlineKeyboardMarkup(rows + [[button(t["back"], f"langs:{job}")]])


def card(context, lang):
    t = words(context)
    voice, rate, pitch = settings(context)
    message = t["card"].format(name=voice.label, rate=signed(t, rate, "%"), pitch=signed(t, pitch, ""))
    return message, InlineKeyboardMarkup([
        [button(t["slower"], f"rate:-10:{lang}"), button(t["faster"], f"rate:10:{lang}")],
        [button(t["lower"], f"pitch:-1:{lang}"), button(t["higher"], f"pitch:1:{lang}")],
        [button(t["listen"], f"listen:{lang}")],
        [button(t["back"], f"list:{lang}:0"), button(t["next"], "next")]])


def signed(t, value, unit):
    return f"{value:+d}{unit}" if value else t["normal"]


def length(t, seconds):
    seconds = max(1, round(seconds))
    return t["sec"].format(seconds) if seconds < 60 else t["min"].format(seconds // 60, seconds % 60)


async def edit(query, message, keyboard=None):
    try:
        await query.edit_message_text(message, reply_markup=keyboard)
    except BadRequest as error:
        if "not modified" not in str(error):
            raise


# --- Очередь озвучки ----------------------------------------------------------

@dataclass
class Job:
    id: str
    chat: int
    text: str
    source: str      # номер исходного текста, чтобы повторить другим голосом
    voice: catalog.Voice
    rate: int
    pitch: int
    t: dict
    kind: str = "full"   # full / trial / sample
    status: object = None
    share: float = 0
    task: object = None
    cancelled: bool = False


class Speed:
    """Учится на готовых озвучках, сколько ждать."""
    start = {"edge": 0.05, "raya": 0.8, "iseke": 0.8, "issai": 6.0}

    def __init__(self):
        self.factor = dict(self.start)

    @staticmethod
    def name(voice):
        return "edge" if voice.engine == "edge" else voice.model

    def wait(self, voice, seconds):
        return (6 if voice.engine == "edge" else 15) + seconds * self.factor[self.name(voice)]

    def learn(self, voice, seconds, spent):
        if seconds > 15:
            name = self.name(voice)
            fresh = max(spent - (4 if voice.engine == "edge" else 10), 1) / seconds
            self.factor[name] = (self.factor[name] + fresh) / 2


speed = Speed()
jobs = OrderedDict()


def keep_text(app, text):
    """Помнит последние тексты до перезапуска бота."""
    texts = app.bot_data["texts"]
    number = str(next(ids))
    texts[number] = text
    while len(texts) > KEEP_TEXTS:
        texts.popitem(last=False)
    return number


async def enqueue(app, job):
    queue = app.bot_data["queue"]
    jobs[job.id] = job
    ahead = len(jobs) - 1
    if job.kind != "sample":
        label = job.t["queued"].format(n=ahead) if ahead else job.t["working"].format(share=0)
        job.status = await app.bot.send_message(job.chat, label, reply_markup=cancel_keyboard(job))
    await queue.put(job)


def cancel_keyboard(job):
    return InlineKeyboardMarkup([[button(job.t["cancel"], f"stop:{job.id}")]])


async def set_status(job, message, keyboard=None):
    if job.status:
        try:
            await job.status.edit_text(message, reply_markup=keyboard)
        except TelegramError:
            pass


async def show_progress(job):
    shown, since = 0, time.monotonic()
    while True:
        await asyncio.sleep(5)
        share = int(job.share * 100)
        if share != shown:
            shown = share
            await set_status(job, job.t["working"].format(share=min(share, 99)), cancel_keyboard(job))
        if URL and time.monotonic() - since > 300:  # долгую озвучку не должен прервать сон сервера
            since = time.monotonic()
            await asyncio.to_thread(ping, URL)


async def run_queue(app):
    while True:
        job = await app.bot_data["queue"].get()
        if not job.cancelled:
            job.task = asyncio.create_task(process(app, job))
            await asyncio.wait([job.task])
            if not job.task.cancelled() and job.task.exception():
                log.error("Ошибка озвучки, голос %s", job.voice.key, exc_info=job.task.exception())
                await set_status(job, job.t["error"])
                if not job.status:
                    try:
                        await app.bot.send_message(job.chat, job.t["error"])
                    except TelegramError:
                        pass
        jobs.pop(job.id, None)


async def process(app, job):
    def progress(share):
        job.share = share

    watcher = asyncio.create_task(show_progress(job)) if job.status else None
    started = time.monotonic()
    try:
        await set_status(job, job.t["working"].format(share=0), cancel_keyboard(job))
        result = await engines.synthesize(job.text, job.voice, job.rate, job.pitch, progress)
    finally:
        if watcher:
            watcher.cancel()
    speed.learn(job.voice, result.seconds, time.monotonic() - started)
    if job.kind == "sample":
        title = name = job.voice.name
    else:
        title = name = prep.filename(job.text)
    keyboard = None
    if job.kind == "trial":
        keyboard = InlineKeyboardMarkup([
            [button(job.t["all"], f"all:{job.source}:{job.voice.key}")],
            [button(job.t["other"], f"langs:{job.source}")]])
    elif job.kind == "full":
        keyboard = InlineKeyboardMarkup([[button(job.t["again"], f"langs:{job.source}")]])
    await app.bot.send_audio(job.chat, io.BytesIO(result.audio), filename=f"{name}.mp3", title=title,
                             performer=job.voice.name, duration=round(result.seconds),
                             reply_markup=keyboard, write_timeout=180, read_timeout=90)
    if job.kind == "full":
        subtitles = prep.srt(result.items).encode("utf-8-sig")
        await app.bot.send_document(job.chat, io.BytesIO(subtitles), filename=f"{name}.srt",
                                    write_timeout=60)
    await set_status(job, job.t["done"].format(length=length(job.t, result.seconds)))


async def send_sample(app, context, chat, voice, lang, rate=0, pitch=0):
    """Пример голоса: готовый файл, запомненный Telegram, или новый."""
    t = words(context)
    ready = SAMPLES / f"{voice.key}.mp3"
    if not rate and not pitch and ready.exists():
        cache = app.bot_data["samples"]
        sent = await app.bot.send_audio(chat, cache.get(voice.key) or ready, title=voice.name,
                                        filename=f"{voice.key}.mp3", performer="🔊")
        cache[voice.key] = sent.audio.file_id
        return
    await app.bot.send_chat_action(chat, "record_voice")
    await enqueue(app, Job(str(next(ids)), chat, catalog.SAMPLE[lang], "0", voice, rate, pitch, t, "sample"))


# --- Сообщения и кнопки -------------------------------------------------------

async def start(update, context):
    await update.message.reply_text("Тілді таңда / Выбери язык / Choose language:", reply_markup=InlineKeyboardMarkup([
        [button("🇰🇿 Қазақша", "ui:kk")], [button("🇷🇺 Русский", "ui:ru")], [button("🇺🇸 English", "ui:en")]]))


async def voice_menu(update, context):
    t = words(context)
    await update.message.reply_text(t["lang"], reply_markup=language_keyboard(t))


async def settings_menu(update, context):
    message, keyboard = card(context, catalog.home_language(settings(context)[0]))
    await update.message.reply_text(message, reply_markup=keyboard)


async def access(update, context):
    if not is_owner(context, update.effective_user.id):
        return await other(update, context)
    public = update.message.text.startswith("/public")
    context.bot_data["state"]["open"] = "1" if public else ""
    save(context.application)
    await update.message.reply_text(words(context)["open" if public else "closed"])


async def other(update, context):
    await update.message.reply_text(words(context)["help"])


def confirm(context, number, text, voice):
    """Сообщение перед озвучкой: голос, длина, сколько ждать."""
    t = words(context)
    _, rate, pitch = settings(context)
    seconds = prep.duration(text, rate)
    message = t["confirm"].format(
        name=voice.label, rate=signed(t, rate, "%"), chars=len(text.replace("\x01", "")),
        length=length(t, seconds), wait=length(t, speed.wait(voice, seconds)))
    lang = prep.language(text)
    fits = lang is None or catalog.speaks(voice, lang)
    change = button(t["other"], f"langs:{number}")
    if not fits:
        message += "\n\n" + t["mismatch"].format(lang=t[lang])
        change = button(t["suit"], f"list:{lang}:{number}")
    rows = [[button(t["trial"], f"trial:{number}:{voice.key}")],
            [button(t["all"], f"all:{number}:{voice.key}")],
            [change, button(t["cancel"], "drop")]]
    if not fits:
        rows.insert(0, rows.pop())
    return message, InlineKeyboardMarkup(rows)


async def receive(update, context):
    text = prep.clean(update.message.text[:MAX_TEXT])
    if not any(c.isalnum() for c in prep.PAUSE.sub("", text)):
        return await update.message.reply_text(words(context)["empty"])
    number = keep_text(context.application, text)
    message, keyboard = confirm(context, number, text, settings(context)[0])
    await update.message.reply_text(message, reply_markup=keyboard)


async def press(update, context):
    query, app = update.callback_query, context.application
    kind, *args = query.data.split(":")
    chat = update.effective_chat.id
    t, texts = words(context), context.bot_data["texts"]
    alert = None

    if kind == "ui" and args[0] in TEXTS:
        remember(context, ui=args[0])
        t = words(context)
        await edit(query, f"{t['help']}\n\n{t['lang']}", language_keyboard(t))
    elif kind == "home":
        await edit(query, t["lang"], language_keyboard(t))
    elif kind in ("langs", "list") and args[-1] != "0" and args[-1] not in texts:
        alert = t["lost"]
    elif kind == "langs":
        # сообщение с аудио изменить нельзя, поэтому список голосов шлём новым
        if query.message.text:
            await edit(query, t["lang"], language_keyboard(t, args[0]))
        else:
            await app.bot.send_message(chat, t["lang"], reply_markup=language_keyboard(t, args[0]))
    elif kind == "list" and args[0] in catalog.VOICES:
        note = f"\n{t['turtle']}" if args[0] == "kk" else ""
        await edit(query, t["pick"] + note, voices_keyboard(t, args[0], args[1]))
    elif kind == "voice" and args[0] in catalog.BY_KEY:
        remember(context, voice=args[0])
        await query.answer()
        await edit(query, *card(context, args[1]))
        return await send_sample(app, context, chat, catalog.BY_KEY[args[0]], args[1])
    elif kind in ("rate", "pitch"):
        _, rate, pitch = settings(context)
        low, high = RATES if kind == "rate" else PITCHES
        value = min(max((rate if kind == "rate" else pitch) + int(args[0]), low), high)
        remember(context, **{kind: value})
        await edit(query, *card(context, args[1]))
    elif kind == "listen":
        voice, rate, pitch = settings(context)
        await query.answer()
        return await send_sample(app, context, chat, voice, args[0], rate, pitch)
    elif kind == "next":
        await edit(query, t["send"])
    elif kind == "drop":
        await edit(query, t["cancelled"])
    elif kind == "stop":
        job = jobs.get(args[0])
        if job and job.chat == chat:
            job.cancelled = True
            if job.task:
                job.task.cancel()
            await edit(query, t["cancelled"])
    elif kind in ("use", "trial", "all"):
        number = args[2] if kind == "use" else args[0]
        voice = catalog.BY_KEY.get(args[0] if kind == "use" else args[1])
        text = texts.get(number)
        if not text or not voice:
            alert = t["lost"]
        elif kind == "use":
            remember(context, voice=voice.key)
            await edit(query, *confirm(context, number, text, voice))
        else:
            _, rate, pitch = settings(context)
            await query.answer()
            if kind == "trial":
                text = prep.first_part(text)
            elif query.message.text:
                await query.edit_message_reply_markup(None)
            return await enqueue(app, Job(str(next(ids)), chat, text, number, voice, rate, pitch, t,
                                          "full" if kind == "all" else "trial"))
    await query.answer(alert, show_alert=bool(alert))


async def failed(update, context):
    log.error("Ошибка при обработке: %s", type(context.error).__name__, exc_info=context.error)


# --- Запуск -----------------------------------------------------------------

def ping(url):
    try:
        urllib.request.urlopen(url, timeout=60).close()
    except urllib.error.HTTPError:
        pass  # любой ответ означает, что запрос дошёл
    except Exception as error:
        log.warning("Самопроверка не прошла: %s", type(error).__name__)


async def keep_awake():
    while datetime.now(timezone.utc) < AWAKE_UNTIL:
        await asyncio.sleep(660)
        await asyncio.to_thread(ping, URL)


async def begin(app):
    app.bot_data["queue"] = asyncio.Queue()
    app.bot_data["tasks"] = [asyncio.create_task(run_queue(app))]
    if URL:
        app.bot_data["tasks"].append(asyncio.create_task(keep_awake()))


async def finish(app):
    for task in app.bot_data.get("tasks", []):
        task.cancel()
    await engines.piper.stop()


def build(token, state):
    app = (Application.builder().token(token).concurrent_updates(8)
           .post_init(begin).post_stop(finish).build())
    app.bot_data.update(state=state, texts=OrderedDict(), samples={})
    app.add_handler(TypeHandler(Update, gate), group=-1)
    app.add_handler(CommandHandler("start", start))
    app.add_handler(CommandHandler("voice", voice_menu))
    app.add_handler(CommandHandler(["settings", "speed"], settings_menu))
    app.add_handler(CommandHandler(["public", "private"], access))
    app.add_handler(CallbackQueryHandler(press))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, receive))
    app.add_handler(MessageHandler(filters.ALL, other))
    app.add_error_handler(failed)
    return app


def main():
    # WARNING, а не INFO: на уровне INFO в логи попадают адреса запросов с токеном
    logging.basicConfig(level=logging.WARNING)
    token = os.environ["BOT_TOKEN"]
    state = read_state(token)
    app = build(token, state)
    updates = ["message", "callback_query"]
    if URL:
        app.run_webhook(listen="0.0.0.0", port=int(os.environ.get("PORT", 10000)), url_path=token,
                        webhook_url=webhook_url(token, state), allowed_updates=updates)
    else:
        app.run_polling(allowed_updates=updates)
