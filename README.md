# Telegram-бот озвучки

`Bot.ру` запускает бота, код лежит в `voicebot/`.

- `catalog.py`: список голосов
- `text.py`: очистка текста, паузы, субтитры
- `engines.py`, `worker.py`: озвучка (edge-tts и Piper)
- `app.py`: кнопки, очередь, доступ
- `kzvoices/`: при сборке скачивает казахские голоса
- `samples/`: готовые примеры голосов

Переменные на Render: `BOT_TOKEN`, `CHANNEL`, `OWNER_KEY` (ключ владельца), `PIP_REQUIREMENT=requirements.txt`.

Проверка: `python tests/test_bot.py`

Казахские голоса Piper обучены на записях ISSAI KazakhTTS2 (Назарбаев Университет, CC-BY-4.0).
