import os
import io
import logging
import edge_tts
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import (Application, CommandHandler, MessageHandler,
                          CallbackQueryHandler, ContextTypes, filters)

# WARNING, а не INFO: на уровне INFO в логи попадают адреса запросов с токеном
logging.basicConfig(level=logging.WARNING,
                    format="%(asctime)s %(levelname)s %(name)s: %(message)s")

TOKEN = os.environ["BOT_TOKEN"].strip()

VOICES = {
    "ru_f": ("🇷🇺 Русский — женский", "ru-RU-SvetlanaNeural"),
    "ru_m": ("🇷🇺 Русский — мужской", "ru-RU-DmitryNeural"),
    "kk_f": ("🇰🇿 Қазақша — әйел", "kk-KZ-AigulNeural"),
    "kk_m": ("🇰🇿 Қазақша — ер", "kk-KZ-DauletNeural"),
    "en_f": ("🇺🇸 English — female", "en-US-JennyNeural"),
    "en_m": ("🇺🇸 English — male", "en-US-GuyNeural"),
}

def voice_keyboard():
    rows = [[InlineKeyboardButton(name, callback_data=key)]
            for key, (name, _) in VOICES.items()]
    return InlineKeyboardMarkup(rows)

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(
        "Привет! Выбери голос, потом отправь текст — я его озвучу.\n"
        "Сменить голос: /voice",
        reply_markup=voice_keyboard())

async def choose(update: Update, context: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    await q.answer()
    if q.data not in VOICES:
        return
    context.user_data["voice"] = q.data
    await q.edit_message_text(f"Голос: {VOICES[q.data][0]}\nТеперь отправь текст.")

async def speak(update: Update, context: ContextTypes.DEFAULT_TYPE):
    key = context.user_data.get("voice", "ru_f")
    text = update.message.text[:5000]
    await update.message.chat.send_action("record_voice")
    try:
        comm = edge_tts.Communicate(text, VOICES[key][1])
        buf = io.BytesIO()
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                buf.write(chunk["data"])
        buf.seek(0)
        if not buf.getbuffer().nbytes:
            raise RuntimeError("пустое аудио")
        await update.message.reply_audio(buf, filename="ozvuchka.mp3",
                                         title="Озвучка")
    except Exception:
        logging.exception("Ошибка озвучки")
        await update.message.reply_text("Не получилось озвучить, попробуй ещё раз.")

def main():
    app = Application.builder().token(TOKEN).build()
    app.add_handler(CommandHandler(["start", "voice"], start))
    app.add_handler(CallbackQueryHandler(choose))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, speak))

    url = os.environ.get("RENDER_EXTERNAL_URL")
    if url:
        port = int(os.environ.get("PORT", 10000))
        app.run_webhook(listen="0.0.0.0", port=port, url_path=TOKEN,
                        webhook_url=f"{url}/{TOKEN}")
    else:
        app.run_polling()

if __name__ == "__main__":
    main()
