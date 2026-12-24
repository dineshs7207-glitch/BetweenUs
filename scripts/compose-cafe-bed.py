#!/usr/bin/env python3
"""
Original "light jazz café" background loop for the Betwēn Us site.

Composed and synthesised entirely by this script (no samples, no third-party recordings),
so the result belongs to the project and is rights-clear. Re-run to regenerate:

    python3 scripts/compose-cafe-bed.py /tmp/bed.wav
    (then encode: see `npm run sound:encode` in package.json)

Brief (owner's pick, Dec 2026): warm Rhodes-style electric piano chords, gentle walking
bass, very soft brushes, calm café groove; no ride/ice/grind/pour effects, no vocals,
no busy solo. Reference feel: ~120 BPM, F major, dark/warm tone.

Form: 48 bars at 116 BPM (≈99 s), A B A' C A'' B', each 8 bars, ending on a turnaround
that resolves into bar 1. The file is written periodic: [last PAD s] + loop + [first PAD s],
so the player loops between PAD and PAD+LOOP and any encoder delay can't open a gap.
"""
import re, sys, wave
import numpy as np

SR = 48000
BPM = 116
BEAT = 60 / BPM
BAR = 4 * BEAT
SWING = 0.62  # off-beat eighth position within the beat (0.5 straight, 0.667 triplet)
PAD = 0.5
rng = np.random.default_rng(20261224)

# ---------- harmony (MIDI notes). Rootless voicings around middle C ----------
def m(n):
    names = {"C": 0, "Db": 1, "D": 2, "Eb": 3, "E": 4, "F": 5, "Gb": 6, "G": 7, "Ab": 8, "A": 9, "Bb": 10, "B": 11}
    return names[n]

# (bass root pitch class, voicing notes)
CH = {
    "Fmaj9": (m("F"), [57, 60, 64, 67]),      # A C E G
    "Fmaj7": (m("F"), [57, 60, 64, 65]),
    "Dm9": (m("D"), [53, 57, 60, 64]),        # F A C E
    "Gm9": (m("G"), [58, 62, 65, 69]),        # Bb D F A
    "Gm7": (m("G"), [58, 62, 65, 67]),
    "C13": (m("C"), [58, 62, 64, 69]),        # Bb D E A
    "C9sus": (m("C"), [58, 62, 65, 67]),
    "C7": (m("C"), [58, 60, 64, 67]),
    "Am7": (m("A"), [55, 60, 64, 67]),        # G C E G
    "D7b9": (m("D"), [54, 57, 60, 63]),       # F# A C Eb
    "D7": (m("D"), [54, 57, 60, 64]),
    "Bbmaj7": (m("Bb"), [57, 62, 65, 69]),    # A D F A
    "Eb9": (m("Eb"), [55, 58, 61, 65]),       # G Bb Db F
    "Abdim7": (m("Ab"), [56, 59, 62, 65]),
    "G13": (m("G"), [53, 59, 64, 69]),        # F B E A
    "Bb13": (m("Bb"), [56, 62, 67, 69]),      # Ab D G A
}
A = ["Fmaj9", "Dm9", "Gm9", "C13", "Am7", "D7b9", "Gm9", "C9sus"]
B = ["Bbmaj7", "Eb9", "Am7", "Abdim7", "Gm9", "C13", "Fmaj9", "C9sus"]
C = ["Dm9", "G13", "Gm9", "C13", "Fmaj7", "Bb13", ("Am7", "D7"), ("Gm7", "C7")]
FORM = A + B + A + C + A + B
NB = len(FORM)
LOOP = NB * BAR

def bar_chords(b):
    c = FORM[b]
    return [(0, c[0]), (2, c[1])] if isinstance(c, tuple) else [(0, c)]

def hz(n):
    return 440.0 * 2 ** ((n - 69) / 12)

total = int((LOOP + 2 * PAD + 4.0) * SR)
L = np.zeros(total)
R = np.zeros(total)
OFF = int(PAD * SR)  # bar 1 starts here; filled from the wrap at the end

def add(sig, t, pan=0.0, gain=1.0):
    i = OFF + int(round(t * SR))
    if i < 0:
        sig = sig[-i:]
        i = 0
    j = min(total, i + len(sig))
    s = sig[: j - i] * gain
    L[i:j] += s * np.cos((pan + 1) * np.pi / 4)
    R[i:j] += s * np.sin((pan + 1) * np.pi / 4)

# ---------- instruments ----------
def rhodes(note, dur, vel=0.5):
    f = hz(note)
    n = int((dur + 1.2) * SR)
    t = np.arange(n) / SR
    idx = (0.9 + 1.4 * vel) * np.exp(-t / 0.45)               # FM brightness decays fast: warm, not barky
    mod = idx * np.sin(2 * np.pi * f * t)
    tone = np.sin(2 * np.pi * f * t + mod)
    tone += 0.02 * vel * np.sin(2 * np.pi * f * 7.02 * t) * np.exp(-t / 0.04)  # faint tine
    env = np.exp(-t / (1.6 if note < 62 else 1.1)) * np.minimum(1, t / 0.006)
    rel = np.clip(1 - (t - dur) / 0.25, 0, 1)                   # damper
    return tone * env * rel * vel

def bass(note, dur, vel=0.6):
    f = hz(note)
    n = int((dur + 0.4) * SR)
    t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * f * t) + 0.38 * np.sin(4 * np.pi * f * t) * np.exp(-t / 0.25) + 0.12 * np.sin(6 * np.pi * f * t) * np.exp(-t / 0.12)
    env = np.exp(-t / 0.9) * np.minimum(1, t / 0.012)
    rel = np.clip(1 - (t - dur) / 0.08, 0, 1)
    return tone * env * rel * vel

def shaped_noise(n, lo, hi):
    spec = np.fft.rfft(rng.standard_normal(n))
    fr = np.fft.rfftfreq(n, 1 / SR)
    shape = 1 / (1 + (lo / np.maximum(fr, 1)) ** 4) / (1 + (fr / hi) ** 4)
    out = np.fft.irfft(spec * shape, n)
    return out / (np.abs(out).max() + 1e-9)

def brush_tap(vel=0.25):
    n = int(0.22 * SR)
    t = np.arange(n) / SR
    return shaped_noise(n, 900, 4200) * np.exp(-t / 0.05) * np.minimum(1, t / 0.003) * vel

def brush_swish(length, vel=0.06):
    n = int(length * SR)
    t = np.arange(n) / SR
    env = np.sin(np.pi * t / length) ** 1.5
    return shaped_noise(n, 1800, 7000) * env * vel

def hat_chick(vel=0.08):
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    return shaped_noise(n, 5000, 11000) * np.exp(-t / 0.012) * vel

def kick(vel=0.12):
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    f = 52 + 30 * np.exp(-t / 0.03)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.12) * vel

# ---------- parts ----------
COMP = [  # (beat position, length in beats, velocity), swung
    [(0, 1.4, 0.42), (1 + SWING, 1.6, 0.34)],
    [(0, 2.6, 0.4), (2 + SWING, 1.2, 0.3)],
    [(SWING, 1.2, 0.36), (2, 1.8, 0.36)],
    [(0, 3.6, 0.38)],
]

def human():
    return rng.normal(0, 0.006)

for b in range(NB):
    t0 = b * BAR
    chords = bar_chords(b)
    # Rhodes comping: pattern rotates with a little randomness, chord changes respected
    pat = COMP[(b + (b // 8)) % len(COMP)]
    for pos, ln, vel in pat:
        name = [c for p, c in chords if p <= pos][-1]
        notes = CH[name][1]
        inv = (b // 4) % 2  # alternate inversions every 4 bars to avoid sameness
        voiced = notes if not inv else notes[1:] + [notes[0] + 12]
        for k, nn in enumerate(voiced):
            add(rhodes(nn, ln * BEAT, vel * (0.92 + 0.08 * rng.random())), t0 + pos * BEAT + k * 0.008 + human(), pan=-0.25 + 0.17 * k, gain=0.16)

    # Walking bass: root, chord tone, chord tone, chromatic approach to the next root
    nxt = bar_chords((b + 1) % NB)[0][1]
    roots = [(p, CH[c][0]) for p, c in chords]
    for beat in range(4):
        rc = [r for p, r in roots if p <= beat][-1]
        root = 36 + ((rc - 36) % 12)  # C2..B2
        if root > 43:
            root -= 12
        if beat == 0 or (len(roots) > 1 and beat == 2):
            n_ = root
        elif beat == 3:
            nr = 36 + ((CH[nxt][0] - 36) % 12)
            if nr > 43:
                nr -= 12
            n_ = nr + (1 if rng.random() < 0.5 else -1)
        else:
            n_ = root + [7, 3 if re.search(r"m(?!aj)|dim", str(FORM[b])) else 4, 5, 10][(b + beat) % 4]
        add(bass(n_, BEAT * 0.92, 0.55 + (0.08 if beat in (0, 2) else 0)), t0 + beat * BEAT + human(), pan=0.0, gain=0.34)

    # Brushes: continuous soft swish, taps on 2 and 4, hat foot on 2 and 4, feathered kick
    for beat in range(4):
        add(brush_swish(BEAT * 0.98, 0.03 + 0.01 * (beat % 2)), t0 + beat * BEAT, pan=0.2, gain=1)
        if beat in (1, 3):
            add(brush_tap(0.12), t0 + beat * BEAT + human(), pan=0.15)
            add(hat_chick(0.03), t0 + beat * BEAT + human(), pan=0.35)
        if beat in (0, 2):
            add(kick(0.09), t0 + beat * BEAT)
        add(brush_tap(0.05), t0 + (beat + SWING) * BEAT + human(), pan=0.2)

    # A sparse high answer every 8 bars (bar 4 of each phrase), never a solo
    if b % 8 == 3:
        scale = [72, 74, 77, 79, 81]
        start = rng.integers(0, 3)
        for k in range(3):
            add(rhodes(scale[start + k], BEAT * 1.4, 0.24), t0 + (2 + k * SWING) * BEAT, pan=0.3, gain=0.12)

# ---------- room ----------
def reverb(x, seconds=1.9, seed=0):
    r = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = r.standard_normal(n) * np.exp(-t / (seconds / 6.9))
    ir[: int(0.012 * SR)] = 0
    spec = np.fft.rfft(ir)
    fr = np.fft.rfftfreq(n, 1 / SR)
    ir = np.fft.irfft(spec / (1 + (fr / 3000) ** 2), n)
    ir /= np.sqrt((ir ** 2).sum())
    N = 1 << int(np.ceil(np.log2(len(x) + n)))
    y = np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(ir, N), N)[: len(x)]
    return y

wetL, wetR = reverb(L, seed=1), reverb(R, seed=2)
L = L + 0.22 * wetL
R = R + 0.22 * wetR

# Warm tilt: gentle high roll-off over everything
def tilt(x):
    N = len(x)
    spec = np.fft.rfft(x)
    fr = np.fft.rfftfreq(N, 1 / SR)
    return np.fft.irfft(spec / np.sqrt(1 + (fr / 2600) ** 2) * (1 / (1 + (35 / np.maximum(fr, 1)) ** 4)), N)

L, R = tilt(L), tilt(R)

# ---------- make it periodic ----------
Ls = int(round(LOOP * SR))
loopL = L[OFF : OFF + Ls].copy()
loopR = R[OFF : OFF + Ls].copy()
tailL = L[OFF + Ls :]
tailR = R[OFF + Ls :]
loopL[: len(tailL)] += tailL[: Ls]
loopR[: len(tailR)] += tailR[: Ls]
# Anything before bar 1 (early humanised notes) wraps to the end
loopL[-OFF:] += L[:OFF]
loopR[-OFF:] += R[:OFF]

P = int(PAD * SR)
outL = np.concatenate([loopL[-P:], loopL, loopL[:P]])
outR = np.concatenate([loopR[-P:], loopR, loopR[:P]])

# ---------- level: about -18 dBFS RMS, soft ceiling ----------
st = np.stack([outL, outR], 1)
rms = np.sqrt((st ** 2).mean())
st *= 10 ** (-18 / 20) / rms
st = np.tanh(st * 1.1) / 1.1
peak = np.abs(st).max()
if peak > 0.89:
    st *= 0.89 / peak

out = sys.argv[1] if len(sys.argv) > 1 else "bed.wav"
with wave.open(out, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((st * 32767).astype("<i2").tobytes())
print(f"loop {LOOP:.3f}s ({NB} bars @ {BPM} bpm), pad {PAD}s, peak {np.abs(st).max():.3f}, rms {20*np.log10(np.sqrt((st**2).mean())):.1f} dBFS")
