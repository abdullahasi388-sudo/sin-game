# موسيقى ومؤثرات مولدة بالكود (بدون حقوق لأحد). music: {bpm, root, scale, style, seed, breaks:[[من,إلى]]} و cues: [[ثانية, اسم, شدة]]
import json, sys, wave
import numpy as np
j = json.load(open(sys.argv[1])); R = 44100; N = int(j['dur'] * R); m = j['music'] or {}; rng = np.random.default_rng(m.get('seed', 1))
L = np.zeros(N + R * 3); W = np.zeros(N + R * 3)
def put(buf, t, s, g=1.0):
    i = int(t * R)
    if 0 <= i < N: buf[i:i + len(s)] += s[:len(buf) - i] * g
def T(d): return np.arange(int(d * R)) / R
def env(t, a, d): return np.minimum(t / a, 1) * np.exp(-t / d)
def lp(x, k):  # تنعيم سريع
    c = np.ones(k) / k; return np.convolve(x, c, 'same')
hz = lambda n: 440 * 2 ** ((n - 69) / 12)
def kick(): t = T(.32); return np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-t * 26)))) * np.exp(-t * 11)
def clap(): t = T(.2); x = rng.normal(size=len(t)); return (x - lp(x, 24)) * np.exp(-t * 24) * .5
def hat(d=.05): t = T(d); x = rng.normal(size=len(t)); return (x - lp(x, 5)) * np.exp(-t * 70) * .35
def dum(): t = T(.3); return np.sin(2 * np.pi * (78 * t + 3 * (1 - np.exp(-t * 30)))) * np.exp(-t * 13)
def tek(): t = T(.12); x = rng.normal(size=len(t)); return (np.sin(2 * np.pi * 620 * t) * .5 + (x - lp(x, 8)) * .5) * np.exp(-t * 42)
def pluck(n, d=.5): t = T(d); f = hz(n); return sum(np.sin(2 * np.pi * f * k * t) / k ** 1.4 * np.exp(-t * (5 + 3 * k)) for k in range(1, 7)) * np.minimum(t / .004, 1)
def bass(n, d=.3): t = T(d); f = hz(n); return np.tanh(1.8 * (np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t))) * env(t, .008, d * .55)
def pad(n, d): t = T(d); return sum(np.sin(2 * np.pi * hz(n) * k * t) for k in (.997, 1, 1.003)) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** .6 / 3
SC = {'hijaz': [0, 1, 4, 5, 7, 8, 10], 'minor': [0, 2, 3, 5, 7, 8, 10], 'major': [0, 2, 4, 5, 7, 9, 11], 'nahawand': [0, 2, 3, 5, 7, 8, 11], 'penta': [0, 3, 5, 7, 10]}
sc = SC[m.get('scale', 'hijaz')]; root = m.get('root', 45); note = lambda d: root + 12 * (d // len(sc)) + sc[d % len(sc)]
beat = 60 / m.get('bpm', 110); st = beat / 4; bars = int(j['dur'] / (beat * 4)) + 1 if m else 0; style = m.get('style', 'pop')
prog = m.get('prog', [0, 0, 3, 4]); motif = [int(rng.integers(0, len(sc))) if rng.random() < m.get('dense', .5) else None for _ in range(16)]; motif[0] = 0
quiet = lambda t: any(a <= t < b for a, b in m.get('breaks', []))
K = {'pop': [0, 4, 8, 12], 'trap': [0, 6, 10], 'maqsum': [], 'soft': [0, 8]}[style]; C = {'pop': [4, 12], 'trap': [8], 'maqsum': [], 'soft': [8]}[style]
for b in range(bars):
    for s in range(16):
        t = (b * 16 + s) * st
        if t >= j['dur'] - 1.2: break
        q = quiet(t); deg = prog[b % len(prog)]
        if not q:
            if s in K: put(L, t, kick(), .9)
            if s in C: put(W, t, clap(), .5)
            if style == 'maqsum':
                if s in (0, 8): put(L, t, dum(), .95)
                if s in (2, 6, 12): put(W, t, tek(), .6)
                if s in (3, 7, 10, 14, 15): put(W, t, tek(), .22)
            if style == 'trap' or s % 2 == 0: put(W, t, hat(), .28 if s % 4 else .4)
            if s in (0, 3, 6, 10) if style != 'soft' else s in (0, 8): put(L, t, bass(note(deg) - 12), .5)
        if motif[s] is not None and (not q or s % 4 == 0): put(W, t, pluck(note(motif[s] + deg) + 12), .2 if not q else .1)
    if not quiet(b * 4 * beat) and b * 4 * beat < j['dur'] - 3:
        for d in (0, 2, 4): put(W, b * 4 * beat, pad(note(prog[b % len(prog)] + d) + 12, 4 * beat), .05)
def cue(n):
    if n == 'tick': t = T(.07); return np.sin(2 * np.pi * 1500 * t) * np.exp(-t * 70) * .6
    if n == 'tock': t = T(.09); return np.sin(2 * np.pi * 900 * t) * np.exp(-t * 55) * .7
    if n == 'ding': t = T(1.1); return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, d in ((1319, 4), (1976, 5), (2637, 7))) * .3
    if n == 'win': x = np.zeros(int(1.6 * R)); [x.__setitem__(slice(int(i * .09 * R), int(i * .09 * R) + len(p)), x[int(i * .09 * R):int(i * .09 * R) + len(p)] + p) for i, p in enumerate(pluck(n, .8) for n in (72, 76, 79, 84))]; return x * .6
    if n == 'boom': t = T(1.2); x = rng.normal(size=len(t)); return np.sin(2 * np.pi * (38 * t + 14 * (1 - np.exp(-t * 14)))) * np.exp(-t * 3.6) + lp(x, 40) * np.exp(-t * 7)
    if n == 'whoosh': t = T(.45); x = rng.normal(size=len(t)); return (lp(x, 5) - lp(x, 60)) * np.sin(np.pi * t / .45) ** 2 * 1.3
    if n == 'pop': t = T(.12); return np.sin(2 * np.pi * (300 * t + 2600 * t * t)) * np.exp(-t * 28) * .8
    if n == 'buzz': t = T(.5); return np.tanh(3 * np.sin(2 * np.pi * 116 * t)) * np.exp(-t * 4) * .5
    if n == 'rise': t = T(1.2); return np.sin(2 * np.pi * (220 * t + 260 * t * t)) * (t / 1.2) ** 2 * .3
    if n == 'type': t = T(.03); return rng.normal(size=len(t)) * np.exp(-t * 160) * .3
    raise SystemExit('مؤثر غير معروف: ' + n)
F = np.zeros(N + R * 3)
for t, n, *g in j['cues']: put(F, t, cue(n), g[0] if g else .7)
delay = int(beat * .75 * R); echo = np.zeros_like(W); echo[delay:] = W[:-delay] * .22
duck = 1 - .45 * np.clip(lp(np.abs(F), 4000) * 4, 0, 1); left = (L + W) * duck * .8 + F; right = (L + W * .85 + echo) * duck * .8 + F
x = np.stack([left, right], 1)[:N]; fade = int(1.0 * R); x[-fade:] *= np.linspace(1, 0, fade)[:, None]; x = np.tanh(x / np.abs(x).max() * 1.5) * .85
w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((x * 32767).astype('<i2').tobytes())
