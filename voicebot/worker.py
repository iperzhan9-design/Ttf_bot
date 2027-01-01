"""Отдельный процесс для казахских голосов Piper.

Читает задания строками JSON, пишет mp3 в файл и сообщает о ходе работы.
Отдельный процесс нужен, чтобы отмена срабатывала сразу (его просто
останавливают), а память возвращалась системе.
"""
import json
import sys


def resample(audio, factor):
    """Меняет высоту голоса: проигрываем запись быстрее или медленнее."""
    import numpy as np
    if abs(factor - 1) < 1e-3:
        return audio
    points = np.arange(0, len(audio) - 1, factor)
    return np.interp(points, np.arange(len(audio)), audio).astype(np.int16)


def load(path):
    import onnxruntime as ort
    from piper_tts import PiperVoice
    original = ort.InferenceSession

    def session(model, sess_options=None, **kwargs):
        options = ort.SessionOptions()
        options.intra_op_num_threads = options.inter_op_num_threads = 1
        options.enable_cpu_mem_arena = False  # на бесплатном сервере всего 512 МБ
        options.enable_mem_pattern = False
        return original(model, sess_options=options, **kwargs)

    ort.InferenceSession = session
    try:
        return PiperVoice.load(path)
    finally:
        ort.InferenceSession = original


def render(voice, task, report):
    import lameenc
    import numpy as np
    from piper_tts import SynthesisConfig
    from voicebot.text import sentences

    factor = 2 ** (task["pitch"] / 12)
    config = SynthesisConfig(
        speaker_id=task["speaker"] if voice.config.num_speakers > 1 else None,
        length_scale=factor / (1 + task["rate"] / 100))
    sample_rate = voice.config.sample_rate
    encoder = lameenc.Encoder()
    encoder.set_bit_rate(96)
    encoder.set_in_sample_rate(sample_rate)
    encoder.set_channels(1)
    encoder.set_quality(5)

    plan = []
    for part in task["segments"]:
        if isinstance(part, str):
            for sentence in sentences(part, 110):
                plan += [sentence, 0.2]
            if plan:
                plan.pop()
        else:
            plan.append(float(part))
    total = sum(len(p) for p in plan if isinstance(p, str)) or 1

    items, done, position = [], 0, 0
    with open(task["out"], "wb") as out:
        for part in plan:
            if isinstance(part, float):
                pcm = np.zeros(int(part * sample_rate), np.int16)
            else:
                chunks = [c.audio_int16_array for c in voice.synthesize(part, config)]
                if not chunks:
                    continue
                pcm = resample(np.concatenate(chunks), factor)
                items.append((part, position / sample_rate, (position + len(pcm)) / sample_rate))
                done += len(part)
                report({"progress": done / total})
            position += len(pcm)
            out.write(encoder.encode(pcm.tobytes()))
        out.write(encoder.flush())
    return items, position / sample_rate


def main():
    out = sys.stdout
    sys.stdout = sys.stderr  # случайные сообщения библиотек не портят ответы

    def report(data):
        out.write(json.dumps(data, ensure_ascii=False) + "\n")
        out.flush()

    voice = load(sys.argv[1])
    for line in sys.stdin:
        try:
            items, seconds = render(voice, json.loads(line), report)
            report({"done": True, "items": items, "seconds": seconds})
        except Exception as error:
            report({"error": f"{type(error).__name__}: {error}"})


if __name__ == "__main__":
    main()
