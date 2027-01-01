"""Подготовка текста: очистка, паузы, язык, субтитры, имя файла."""
import re
import unicodedata

MAX_PAUSE = 10.0
CHARS_PER_SECOND = 15.0  # обычная скорость чтения
PAUSE = re.compile("\x01([\\d.]+)\x01")

_NUM = r"(\d+(?:[.,]\d+)?)"
_PAUSE_TAG = re.compile(
    r"[\[(]\s*(?:пауза|кідіріс|үзіліс|pause)\s*:?\s*" + _NUM + r"?[^\])\d]{0,12}[\])]", re.I)
_BREAK_TAG = re.compile(r"<break\s+time\s*=\s*[\"']?" + _NUM + r"\s*(ms|s)?[\"']?\s*/?>", re.I)


def _mark(seconds):
    return f" \x01{min(max(seconds, 0.1), MAX_PAUSE):.2f}\x01 "


def clean(text):
    """Убирает разметку ChatGPT, ссылки и смайлики, метки пауз переводит в служебные."""
    text = unicodedata.normalize("NFC", text).replace("\x01", "")
    text = _BREAK_TAG.sub(
        lambda m: _mark(float(m[1].replace(",", ".")) / (1000 if (m[2] or "").lower() == "ms" else 1)),
        text)
    text = _PAUSE_TAG.sub(lambda m: _mark(float((m[1] or "1").replace(",", "."))), text)
    text = re.sub(r"```\w*\n?|`", "", text)
    text = re.sub(r"!?\[([^\]]*)\]\((?:https?://|www\.)[^)\s]*\)", r"\1", text)
    text = re.sub(r"(?:https?://|www\.)\S+", "", text)
    text = re.sub(r"</?[a-zA-Z][^<>]{0,80}>", "", text)
    text = re.sub(r"\[[A-Za-z][A-Za-z ,'\-]{0,40}\]|\[\d+\]", "", text)  # [excited], [1]
    text = re.sub(r"(?m)^\s*#{1,6}\s*", "", text)
    text = re.sub(r"(?m)^\s*(?:[-*_]\s*){3,}$", "", text)
    text = re.sub(r"(?m)^\s*(?:[-*•▪●>]+)\s+", "", text)
    text = re.sub(r"\*+|__+|~~+", "", text)
    text = re.sub(r"(?<!\w)#(?=\w)", "", text)
    text = "".join(" " if _is_symbol(c) else c for c in text)
    text = re.sub(r"[ \t\u00a0]+", " ", text)
    text = re.sub(r" +([,.!?;:…])", r"\1", text)
    text = re.sub(r" *\n *", "\n", text)
    return re.sub(r"\n{2,}", "\n\n", text).strip()


def _is_symbol(char):
    if char in "\u200d\ufe0f\u20e3\u200b\ufeff":
        return True
    return unicodedata.category(char) in ("So", "Sk", "Cs", "Co", "Cn")


def segments(text):
    """Список из строк (что сказать) и чисел (сколько секунд молчать)."""
    text = re.sub(r"(?:\.{3,}|…)+", lambda m: "." + _mark(0.6), text)
    text = re.sub(r"\s*;+", lambda m: "," + _mark(0.7), text)
    text = re.sub(r"\n+", lambda m: _mark(0.5), text)
    out = []
    for index, part in enumerate(PAUSE.split(text)):
        if index % 2:
            if out and isinstance(out[-1], float):
                out[-1] = max(out[-1], float(part))
            else:
                out.append(float(part))
        elif any(c.isalnum() for c in part):
            out.append(part.strip().lstrip(".,!?;: "))
    return out


def sentences(text, limit=150):
    """Режет текст на короткие куски: меньше памяти и виден прогресс."""
    out = []
    for sentence in re.split(r"(?<=[.!?])\s+", text):
        while len(sentence) > limit:
            cut = max(sentence.rfind(mark, 40, limit) for mark in (", ", ": ", " — ", " – "))
            if cut < 0:
                cut = sentence.rfind(" ", 40, limit)
            if cut < 0:
                cut = limit - 1
            out.append(sentence[:cut + 1].strip())
            sentence = sentence[cut + 1:].strip()
        if sentence:
            out.append(sentence)
    return [s for s in out if any(c.isalnum() for c in s)]


def language(text):
    """kk, ru или en; None, если букв нет."""
    low = text.lower()
    cyrillic = len(re.findall(r"[а-яёәғқңөұүһі]", low))
    latin = len(re.findall(r"[a-z]", low))
    if not cyrillic and not latin:
        return None
    if latin > cyrillic:
        return "en"
    special = len(re.findall(r"[әғқңөұүһі]", low))
    return "kk" if special >= max(1, cyrillic * 0.02) else "ru"


def duration(text, rate=0):
    """Примерная длина аудио в секундах."""
    parts = segments(text)
    spoken = sum(len(p) for p in parts if isinstance(p, str))
    return spoken / CHARS_PER_SECOND / (1 + rate / 100) + sum(p for p in parts if isinstance(p, float))


def first_part(text, limit=140):
    """Начало текста для пробной озвучки."""
    plain = " ".join(p for p in segments(text) if isinstance(p, str))
    return sentences(plain, limit)[0]


def filename(text):
    words = re.sub(r"[^\w\s-]", "", PAUSE.sub(" ", text)).split()
    name = ""
    for word in words:
        if len(name) + len(word) > 40:
            break
        name = f"{name} {word}".strip()
    return name or "ozvuchka"


def srt(items, width=42):
    """items: (текст, начало, конец) в секундах."""
    cues = []
    for text, start, end in items:
        lines, line = [], ""
        for word in text.split():
            if line and len(line) + 1 + len(word) > width:
                lines.append(line)
                line = word
            else:
                line = f"{line} {word}".strip()
        if line:
            lines.append(line)
        total = sum(map(len, lines)) or 1
        at = start
        for line in lines:
            stop = at + (end - start) * len(line) / total
            cues.append((at, stop, line))
            at = stop
    return "\n".join(f"{i}\n{_stamp(a)} --> {_stamp(b)}\n{line}\n"
                     for i, (a, b, line) in enumerate(cues, 1))


def _stamp(seconds):
    ms = round(seconds * 1000)
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"
