"""Makes the short music bed for each film. Original, built from plain sine and plucked tones. Usage: python3 tools/film/music.py <1|2> <seconds> <out.wav>"""
import sys, wave
import numpy as np
n, secs, out = int(sys.argv[1]), float(sys.argv[2]), sys.argv[3]
R = 44100; N = int(secs * R); L = np.zeros(N + R * 4); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(t, d, m, v, kind):
    k = int(d * R); x = np.arange(k) / R; f = hz(m)
    if kind == 'pad': y = sum(np.sin(2 * np.pi * f * h * x + h) / h ** 2 for h in (1, 2, 3)) * np.minimum(1, x / 0.9) * np.minimum(1, (d - x) / 1.1)
    elif kind == 'bass': y = np.sin(2 * np.pi * f * x) * np.exp(-x * 1.2) * np.minimum(1, x / 0.02)
    else: y = sum(np.sin(2 * np.pi * f * h * x) * np.exp(-x * (2.2 + h * 1.6)) / h for h in (1, 2, 3, 4)) * np.minimum(1, x / 0.004)
    i = int(t * R); e = min(len(L), i + k); L[i:e] += v * y[: e - i]
sad = [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]]; glad = [[60, 64, 67], [55, 59, 67], [57, 60, 64], [53, 60, 65]]
bar = 3.4 if n == 1 else 2.6; t = 0; b = 0
while t < secs:
    warm = n == 2 or t > secs * 0.72  # the first film turns hopeful when Dayo makes the offer
    ch = (glad if warm else sad)[b % 4]
    for m in ch: add(t, bar + 1, m, 0.055, 'pad')
    add(t, 2.4, ch[0] - 12, 0.2, 'bass'); steps = 8 if warm else 4; up = ch + [ch[0] + 12, ch[1] + 12]
    for s in range(steps): add(t + s * bar / steps, 1.6, up[[0, 2, 1, 3, 2, 4, 3, 1][s % 8]] + 12, 0.075 if warm else 0.06, 'pluck')
    t += bar; b += 1
d = int(0.31 * R); L[d:] += 0.28 * L[:-d]; L = L[:N]; L[-int(1.5 * R):] *= np.linspace(1, 0, int(1.5 * R)); L *= 0.62 / np.abs(L).max()
w = wave.open(out, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((L * 32767).astype('<i2').tobytes()); w.close()
