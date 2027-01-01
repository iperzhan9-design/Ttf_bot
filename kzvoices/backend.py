"""Сборщик пакета kzvoices: скачивает казахские голоса Piper (ISSAI, CC-BY-4.0).

Свой сборщик без зависимостей нужен потому, что команда сборки на Render
читает requirements.txt через переменную PIP_REQUIREMENT, а обычный
setuptools в таком режиме запускал бы сам себя по кругу.
"""
import hashlib
import io
import tarfile
import time
import urllib.request
import zipfile
from pathlib import Path

BASE = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/"
MODELS = {  # имя: (архив, sha256)
    "issai": ("vits-piper-kk_KZ-issai-high",
              "6c59955f7f5e3fc50b130ced59a430eb4ef62d69155af4ce836db0dde4a42682"),
    "iseke": ("vits-piper-kk_KZ-iseke-x_low",
              "1a995dd9a0e0760942af5c7a3d84a688344ddb17dc51e95942848f855c9347eb"),
    "raya": ("vits-piper-kk_KZ-raya-x_low",
             "fce067c8c078d96586fba3a429b1acbf7911a1248b04eebfebab2cf110966ce0"),
}


def fetch(url, digest):
    for attempt in range(4):
        try:
            data = urllib.request.urlopen(url, timeout=300).read()
            if hashlib.sha256(data).hexdigest() == digest:
                return data
            error = "не та контрольная сумма"
        except OSError as problem:
            error = problem
        time.sleep(5 * (attempt + 1))
    raise SystemExit(f"Не скачался {url}: {error}")


def build_wheel(wheel_directory, config_settings=None, metadata_directory=None):
    info = "kzvoices-1.0.dist-info"
    name = "kzvoices-1.0-py3-none-any.whl"
    record = []
    with zipfile.ZipFile(Path(wheel_directory) / name, "w", zipfile.ZIP_STORED) as wheel:
        def add(path, data):
            wheel.writestr(path, data)
            record.append(f"{path},,")

        add("kzvoices/__init__.py", "")
        for model, (archive, digest) in MODELS.items():
            data = fetch(f"{BASE}{archive}.tar.bz2", digest)
            with tarfile.open(fileobj=io.BytesIO(data), mode="r:bz2") as tar:
                for member in tar:
                    if member.isfile() and member.name.endswith((".onnx", ".onnx.json")):
                        suffix = ".onnx.json" if member.name.endswith(".json") else ".onnx"
                        add(f"kzvoices/{model}{suffix}", tar.extractfile(member).read())
        add(f"{info}/METADATA", "Metadata-Version: 2.1\nName: kzvoices\nVersion: 1.0\n")
        add(f"{info}/WHEEL", "Wheel-Version: 1.0\nGenerator: kzvoices\nRoot-Is-Purelib: true\nTag: py3-none-any\n")
        wheel.writestr(f"{info}/RECORD", "\n".join(record + [f"{info}/RECORD,,"]) + "\n")
    return name
