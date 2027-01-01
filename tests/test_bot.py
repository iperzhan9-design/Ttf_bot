"""Проверка без Telegram и интернета: python tests/test_bot.py (нужен KZ_MODELS или пакет kzvoices)."""
import asyncio
import itertools
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["OWNER_KEY"] = "secret"
os.environ["CHANNEL"] = ""
from telegram import Update
from telegram.request import BaseRequest

from voicebot import app as bot, catalog, engines, text

calls, numbers = [], itertools.count(100)


class FakeTelegram(BaseRequest):
    read_timeout = 5

    async def initialize(self):
        pass

    async def shutdown(self):
        pass

    async def do_request(self, url, method, request_data=None, **_):
        name = url.rsplit("/", 1)[1]
        data = request_data.parameters if request_data else {}
        files = [f for f in (request_data.multipart_data or {}).values()] if request_data and request_data.contains_files else []
        calls.append((name, data, files))
        me = {"id": 1, "is_bot": True, "first_name": "b", "username": "b"}
        message = {"message_id": next(numbers), "date": 1, "chat": {"id": 7, "type": "private"}, "text": "x"}
        if name == "sendAudio":
            message["audio"] = {"file_id": "F", "file_unique_id": "U", "duration": 1}
        return 200, json.dumps({"ok": True, "result": me if name == "getMe" else
                                message if name.startswith(("send", "editMessage")) and "Action" not in name else True}).encode()


def sent(name):
    return [c for c in calls if c[0] == name]


async def main():
    assert text.language("Сәлем, қалың қалай?") == "kk"
    assert text.language("Привет, как дела?") == "ru"
    assert text.language("Hello there") == "en"
    dirty = ("## Тақырып\n**Сәлем** 😀 достар [сілтеме](https://a.kz/x)! https://b.kz/1\n- бірінші\n"
             "[excited] екінші <break time=\"1.5s\" /> үшінші [пауза 2] төртінші... бесінші; алтыншы [1]")
    cleaned = text.clean(dirty)
    assert not any(x in cleaned for x in ("*", "#", "http", "😀", "excited", "<", "[")), cleaned
    parts = text.segments(cleaned)
    assert 1.5 in parts and 2.0 in parts and 0.6 in parts and 0.7 in parts, parts
    assert text.filename("Сәлем, достар! Бүгін / біз: бірге") == "Сәлем достар Бүгін біз бірге"
    assert "00:00:00,000 --> " in text.srt([("Сәлем достар " * 8, 0, 8)])
    assert text.clean("5 < 7 және 3*4, C# 100%") == "5 < 7 және 3*4, C# 100%".replace("*", ""), text.clean("5 < 7 және 3*4, C# 100%")

    async def fake_edge(part, voice, rate, pitch):
        await asyncio.sleep(0.05)
        return bytes(6000 * 2), [(part, 0.1, 1.2)]
    engines._edge_part = fake_edge

    fake = FakeTelegram()
    original = bot.Application.builder
    bot.Application.builder = lambda: original().request(fake).get_updates_request(FakeTelegram())
    app = bot.build("1:T", {})
    await app.initialize()
    await bot.begin(app)
    updates = itertools.count(1)

    async def say(message, user=7):
        entities = [{"type": "bot_command", "offset": 0, "length": len(message.split()[0])}] if message[0] == "/" else []
        await app.process_update(Update.de_json({"update_id": next(updates), "message": {
            "message_id": next(numbers), "date": 1, "text": message, "entities": entities,
            "chat": {"id": user, "type": "private"}, "from": {"id": user, "is_bot": False, "first_name": "u"}}}, app.bot))

    async def tap(data, user=7, has_text=True):
        body = {"message_id": 50, "date": 1, "chat": {"id": user, "type": "private"}}
        body.update({"text": "x"} if has_text else {"audio": {"file_id": "F", "file_unique_id": "U", "duration": 1}})
        await app.process_update(Update.de_json({"update_id": next(updates), "callback_query": {
            "id": "1", "chat_instance": "1", "data": data, "message": body,
            "from": {"id": user, "is_bot": False, "first_name": "u"}}}, app.bot))

    def keys(call):
        return [b["callback_data"] for row in json.loads(json.dumps(call[1]["reply_markup"]))["inline_keyboard"] for b in row]

    async def until(check, seconds=90):
        for _ in range(seconds * 20):
            if check():
                return
            await asyncio.sleep(0.05)
        raise AssertionError(calls[-5:])

    await say("/start wrong")
    assert not app.bot_data["state"].get("owner")
    await say("/start secret")
    assert app.bot_data["state"]["owner"] == "7"
    calls.clear()
    await say("Сәлем", user=8)
    assert "личный" in calls[0][1]["text"] and len(calls) == 1
    await tap("ui:ru")
    await tap("list:kk:0")
    buttons = keys(sent("editMessageText")[-1])
    assert len([k for k in buttons if k.startswith("voice:")]) == 12
    assert all(len(k.encode()) <= 64 for k in buttons)

    await tap("voice:raya:kk:0")
    assert sent("sendAudio")
    await tap("rate:10:kk"), await tap("pitch:-1:kk")
    assert app.user_data[7]["rate"] == 10 and app.user_data[7]["pitch"] == -1
    await tap("next")
    calls.clear()
    await say("Сәлем, достар! Бүгін біз психология туралы сөйлесеміз... Бұл маңызды; тыңдаңыз. [пауза 1] Соңы.")
    number = keys(sent("sendMessage")[-1])[0].split(":")[1]
    await tap(f"trial:{number}:raya")
    await until(lambda: sent("sendAudio"))
    assert not sent("sendDocument")
    await tap(f"all:{number}:raya", has_text=False)
    await until(lambda: sent("sendDocument"))
    name, data, files = sent("sendAudio")[-1]
    audio = files[0][1]
    assert len(audio) > 20000 and files[0][0].startswith("Сәлем достар"), files[0][0]
    print("raya:", data["duration"], "сек,", len(audio), "байт")
    print(sent("sendDocument")[-1][2][0][1].decode("utf-8-sig")[:200])

    calls.clear()  # другим голосом и проверка языка
    await tap(f"langs:{number}", has_text=False)
    await tap(f"list:ru:{number}")
    await tap(f"use:svetlana:ru:{number}")
    assert "⚠️" in sent("editMessageText")[-1][1]["text"]
    await tap(f"all:{number}:svetlana")
    await until(lambda: sent("sendDocument"))

    calls.clear()  # очередь и отмена
    await say("Адам бастаған ісін неге аяқтамайды? " * 60)
    assert keys(sent("sendMessage")[-1])[0].startswith("list:kk:")  # голос русский, предлагает казахские
    number = keys(sent("sendMessage")[-1])[0].split(":")[2]
    await tap(f"all:{number}:arman")
    await tap(f"all:{number}:aigul")
    first, second = list(bot.jobs)
    assert "В очереди" in sent("sendMessage")[-1][1]["text"]
    await until(lambda: bot.jobs[first].share > 0)
    await tap(f"stop:{first}", user=7)
    await until(lambda: sent("sendDocument"), 20)
    assert len(sent("sendAudio")) == 1 and engines.piper.process is None
    await until(lambda: not bot.jobs)

    await tap("all:999:aigul")
    assert sent("answerCallbackQuery")[-1][1]["show_alert"]
    await say("/public")
    calls.clear()
    await say("Сәлем", user=8)
    assert "личный" not in calls[0][1]["text"]
    await say("/private")
    url = bot.webhook_url("1:T", {"owner": "7", "voice": "raya", "rate": -10, "pitch": 2, "open": ""})
    assert url.endswith("/1:T?owner=7&voice=raya&rate=-10&pitch=2"), url
    await bot.finish(app)
    print("ВСЁ ХОРОШО")


asyncio.run(main())
