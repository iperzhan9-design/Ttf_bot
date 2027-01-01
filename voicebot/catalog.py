"""Список голосов."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Voice:
    key: str
    name: str
    gender: str        # f / m
    engine: str        # edge (сервер Microsoft) / piper (считаем сами)
    model: str
    speaker: int = 0
    multilingual: bool = False
    slow: bool = False

    @property
    def label(self):
        mark = " 🐢" if self.slow else ""
        return f"{'👩' if self.gender == 'f' else '👨'} {self.name}{mark}"


def _e(key, name, gender, model):
    return Voice(key, name, gender, "edge", model, multilingual="Multilingual" in model)


AVA = _e("ava", "Ava", "f", "en-US-AvaMultilingualNeural")
EMMA = _e("emma", "Emma", "f", "en-US-EmmaMultilingualNeural")
VIV = _e("viv", "Vivienne", "f", "fr-FR-VivienneMultilingualNeural")
ANDREW = _e("andrew", "Andrew", "m", "en-US-AndrewMultilingualNeural")
BRIAN = _e("brian", "Brian", "m", "en-US-BrianMultilingualNeural")
FLORIAN = _e("florian", "Florian", "m", "de-DE-FlorianMultilingualNeural")

VOICES = {
    "kk": [
        _e("aigul", "Айгүл", "f", "kk-KZ-AigulNeural"),
        _e("daulet", "Дәулет", "m", "kk-KZ-DauletNeural"),
        Voice("raya", "Рая", "f", "piper", "raya"),
        Voice("iseke", "Исеке", "m", "piper", "iseke"),
        # имена ниже условные: в исходной модели дикторы только пронумерованы
        Voice("zhanar", "Жанар", "f", "piper", "issai", 4, slow=True),
        Voice("arman", "Арман", "m", "piper", "issai", 0, slow=True),
        Voice("madina", "Мәдина", "f", "piper", "issai", 5, slow=True),
        Voice("aruzhan", "Аружан", "f", "piper", "issai", 2, slow=True),
        AVA, ANDREW, EMMA, BRIAN,
    ],
    "ru": [
        _e("svetlana", "Светлана", "f", "ru-RU-SvetlanaNeural"),
        _e("dmitry", "Дмитрий", "m", "ru-RU-DmitryNeural"),
        AVA, ANDREW, EMMA, BRIAN, VIV, FLORIAN,
    ],
    "en": [
        _e("jenny", "Jenny (US)", "f", "en-US-JennyNeural"),
        _e("guy", "Guy (US)", "m", "en-US-GuyNeural"),
        _e("aria", "Aria (US)", "f", "en-US-AriaNeural"),
        _e("chris", "Christopher (US)", "m", "en-US-ChristopherNeural"),
        _e("michelle", "Michelle (US)", "f", "en-US-MichelleNeural"),
        _e("eric", "Eric (US)", "m", "en-US-EricNeural"),
        AVA, ANDREW, EMMA, BRIAN,
        _e("sonia", "Sonia (UK)", "f", "en-GB-SoniaNeural"),
        _e("ryan", "Ryan (UK)", "m", "en-GB-RyanNeural"),
        _e("libby", "Libby (UK)", "f", "en-GB-LibbyNeural"),
        _e("thomas", "Thomas (UK)", "m", "en-GB-ThomasNeural"),
        _e("natasha", "Natasha (AU)", "f", "en-AU-NatashaNeural"),
    ],
}
BY_KEY = {voice.key: voice for items in VOICES.values() for voice in items}
DEFAULT = "aigul"
SAMPLE = {
    "kk": "Сәлем! Менің дауысым осындай. Ұнаса, мені таңда.",
    "ru": "Привет! Вот так звучит мой голос. Если нравится, выбирай меня.",
    "en": "Hi! This is how my voice sounds. If you like it, choose me.",
}


def speaks(voice, lang):
    return voice.multilingual or voice in VOICES.get(lang, ())


def home_language(voice):
    return next(lang for lang, items in VOICES.items() if voice in items)
