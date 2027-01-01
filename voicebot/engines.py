"""Озвучка: голоса Microsoft через edge-tts и казахские голоса Piper."""
import asyncio
import json
import os
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path

from .text import segments

ROOT = Path(__file__).resolve().parent.parent
EDGE_BYTES_PER_SECOND = 48000 / 8  # edge-tts отдаёт mp3 48 кбит/с
EDGE_TAIL = 0.8                    # столько тишины Microsoft добавляет сам
PITCH_HZ = {"f": 12, "m": 7}       # герц на полутон


@dataclass
class Result:
    audio: bytes
    seconds: float
    items: list


def _silence(seconds):
    import lameenc
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(48)
    encoder.set_in_sample_rate(24000)
    encoder.set_channels(1)
    encoder.set_quality(7)
    return bytes(encoder.encode(bytes(int(seconds * 24000) * 2)) + encoder.flush())


async def _edge_part(text, voice, rate, pitch):
    import edge_tts
    for attempt in range(3):  # сервис иногда обрывает связь
        try:
            audio, items = bytearray(), []
            stream = edge_tts.Communicate(text, voice.model, rate=f"{rate:+d}%",
                                          pitch=f"{pitch * PITCH_HZ[voice.gender]:+d}Hz").stream()
            async for chunk in stream:
                if chunk["type"] == "audio":
                    audio += chunk["data"]
                elif chunk["type"] == "SentenceBoundary":
                    start = chunk["offset"] / 1e7
                    items.append((chunk["text"], start, start + chunk["duration"] / 1e7))
            if not audio:
                raise RuntimeError("пустой ответ")
            return bytes(audio), items or [(text, 0.0, len(audio) / EDGE_BYTES_PER_SECOND)]
        except Exception:
            if attempt == 2:
                raise
            await asyncio.sleep(1 + attempt)


async def edge(text, voice, rate, pitch, progress):
    parts = segments(text)
    spoken = [p for p in parts if isinstance(p, str)]
    limit, finished = asyncio.Semaphore(3), 0

    async def one(part):
        nonlocal finished
        async with limit:
            result = await _edge_part(part, voice, rate, pitch)
        finished += 1
        progress(finished / len(spoken))
        return result

    tasks = [asyncio.create_task(one(p)) for p in spoken]
    try:
        ready = iter(await asyncio.gather(*tasks))
    except BaseException:
        for task in tasks:
            task.cancel()
        raise
    audio, items = bytearray(), []
    for part in parts:
        if isinstance(part, str):
            data, found = next(ready)
            at = len(audio) / EDGE_BYTES_PER_SECOND
            items += [(t, a + at, b + at) for t, a, b in found]
            audio += data
        else:
            extra = part - (EDGE_TAIL if audio else 0)
            if extra > 0.05:
                audio += _silence(extra)
    return Result(bytes(audio), len(audio) / EDGE_BYTES_PER_SECOND, items)


def model_path(name):
    folder = os.environ.get("KZ_MODELS")
    if not folder:
        import kzvoices
        folder = kzvoices.__path__[0]
    return Path(folder) / f"{name}.onnx"


class Piper:
    """Держит один рабочий процесс с одной моделью: две в память не влезут."""

    def __init__(self, idle=600):
        self.process, self.model, self.idle, self.timer = None, None, idle, None
        self.lock = asyncio.Lock()

    async def stop(self):
        process, self.process, self.model = self.process, None, None
        if process and process.returncode is None:
            process.kill()
            await process.wait()

    async def _stop_later(self):
        await asyncio.sleep(self.idle)
        async with self.lock:
            await self.stop()

    async def _start(self, model):
        if self.process and self.process.returncode is None and self.model == model:
            return
        await self.stop()
        self.process = await asyncio.create_subprocess_exec(
            sys.executable, "-m", "voicebot.worker", str(model_path(model)),
            stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
            cwd=ROOT, limit=2 ** 22,
            # без этих двух настроек память растёт до 640 МБ, а на сервере 512
            env={**os.environ, "MALLOC_TRIM_THRESHOLD_": "100000",
                 "MALLOC_MMAP_THRESHOLD_": "100000"})
        self.model = model

    async def __call__(self, text, voice, rate, pitch, progress):
        if self.timer:
            self.timer.cancel()
        async with self.lock:
            handle, path = tempfile.mkstemp(suffix=".mp3")
            os.close(handle)
            try:
                await self._start(voice.model)
                task = {"speaker": voice.speaker, "rate": rate, "pitch": pitch,
                        "segments": segments(text), "out": path}
                self.process.stdin.write(json.dumps(task).encode() + b"\n")
                await self.process.stdin.drain()
                while True:
                    line = await self.process.stdout.readline()
                    if not line:
                        raise RuntimeError("процесс озвучки остановился")
                    answer = json.loads(line)
                    if "progress" in answer:
                        progress(answer["progress"])
                    elif "error" in answer:
                        raise RuntimeError(answer["error"])
                    else:
                        return Result(Path(path).read_bytes(), answer["seconds"],
                                      [tuple(i) for i in answer["items"]])
            except BaseException:  # в том числе отмена: освобождаем сервер сразу
                await asyncio.shield(self.stop())
                raise
            finally:
                Path(path).unlink(missing_ok=True)
                self.timer = asyncio.create_task(self._stop_later())


piper = Piper()


async def synthesize(text, voice, rate=0, pitch=0, progress=lambda share: None):
    engine = piper if voice.engine == "piper" else edge
    return await engine(text, voice, rate, pitch, progress)
