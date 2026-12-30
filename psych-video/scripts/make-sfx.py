#!/usr/bin/env python3
"""Synthesizes every sound effect from scratch (no third-party audio)."""
import pathlib, wave
import numpy as np

SR = 48000
OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "sfx"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(7)
t_ = lambda d: np.arange(int(d * SR)) / SR
noise = lambda n: rng.uniform(-1, 1, n)

def lowpass(x, cut):
    cut = np.broadcast_to(cut, x.shape)
    a = 1 - np.exp(-2 * np.pi * cut / SR)
    y, s = np.empty_like(x), 0.0
    for i in range(len(x)):
        s += a[i] * (x[i] - s)
        y[i] = s
    return y

def save(name, x, peak):
    x = x / np.max(np.abs(x)) * peak
    fade = min(len(x), 400)
    x[-fade:] *= np.linspace(1, 0, fade)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())

def sweep(f0, f1, t, k):
    f = f1 + (f0 - f1) * np.exp(-t * k)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)

t = t_(0.6); env = np.sin(np.pi * t / 0.6) ** 2.2
x = noise(len(t)); band = lowpass(x, 300 + 5000 * env) - lowpass(x, 150 + 900 * env)
save("whoosh", band * env, 0.6)

t = t_(1.8)
x = sweep(150, 38, t, 9) * np.exp(-t * 2.6) + 0.5 * lowpass(noise(len(t)), 900) * np.exp(-t * 14)
save("impact", np.tanh(x * 2), 0.9)

t = t_(0.45); x = np.zeros_like(t); pos = 0
while pos < len(t):
    n = int(rng.integers(600, 2600)); seg = t[pos:pos + n]
    kind = rng.integers(3)
    if kind == 0: x[pos:pos + n] = np.sign(np.sin(2 * np.pi * rng.uniform(90, 1900) * seg))
    elif kind == 1: x[pos:pos + n] = np.round(noise(len(seg)) * 3) / 3
    pos += n
save("glitch", x, 0.35)

t = t_(1.0); x = np.zeros_like(t)
for at, g in ((0.0, 1.0), (0.27, 0.7)):
    u = np.clip(t - at, 0, None)
    x += g * (t >= at) * sweep(90, 45, u, 20) * np.exp(-u * 16)
save("heartbeat", x, 0.85)

t = t_(0.08)
save("click", np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 110) + 0.6 * noise(len(t)) * np.exp(-t * 400), 0.45)

t = t_(1.5); p = t / 1.5
x = noise(len(t)); x = (x - lowpass(x, 200 + 3000 * p**2)) * 0.5 + np.sin(2 * np.pi * np.cumsum(120 + 700 * p**2) / SR)
save("riser", x * p**2.5, 0.45)

t = t_(2.4); x = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, d in ((523, 1.4), (659, 1.6), (784, 1.8), (1047, 2.2), (1568, 3)))
save("shimmer", x * np.clip(t / 0.12, 0, 1), 0.4)

t = t_(2.6)
x = sweep(110, 32, t, 4) * np.exp(-t * 1.4) + 0.35 * sum(np.sin(2 * np.pi * f * t) for f in (65.4, 98, 130.8, 196)) * np.exp(-t * 1.1) + 0.4 * lowpass(noise(len(t)), 1500) * np.exp(-t * 7)
save("finale", np.tanh(x * 1.4), 0.92)
