"""Render the original launch design and six variations of the end-title theme.

Requires Python 3, NumPy, SciPy and ffmpeg. No samples, network or MIDI files.
"""
from pathlib import Path
import subprocess
import sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output/playwright/anthem"
ASSETS = ROOT / "web/assets/film-score"
SR = 48000
TAU = np.pi * 2
OUT.mkdir(parents=True, exist_ok=True)
ASSETS.mkdir(parents=True, exist_ok=True)


def noise(n, low, high):
    raw = rng.normal(size=n)
    filt = signal.butter(2, [low, high], btype="band", fs=SR, output="sos")
    a = signal.sosfilt(filt, raw)
    return a / max(1e-8, np.std(a))


def smooth(t, start, end):
    u = np.clip((t-start) / (end-start), 0, 1)
    return u*u*(3-2*u)


def mix(at, sound, pan=0):
    off = int(at*SR)
    n = min(len(sound), len(track)-off)
    if n > 0:
        track[off:off+n] += sound[:n, None]*np.sqrt([1-pan, 1+pan])


def impact(at, strength, fundamental=46):
    t = np.arange(int(2.5*SR))/SR
    phase = TAU*(fundamental*t + 3.5*(1-np.exp(-t*26)))
    body = np.sin(phase)*np.exp(-3.7*t) + .45*np.sin(phase*1.51)*np.exp(-7*t)
    skin = noise(len(t), 65, 350)*np.exp(-9*t) + .44*noise(len(t), 700, 4300)*np.exp(-65*t)
    mix(at, strength*(body+skin)*smooth(t, 0, .003))


def launch():
    # Rail releases and distant ventilation precede the 2.74 s steam discharge.
    t = np.arange(len(track))/SR
    n = len(t)
    for at, pan in [(.28, -.55), (.56, .65), (1.48, -.72), (2.38, .32)]:
        x = np.arange(SR)/SR
        clang = sum(np.sin(TAU*f*x)*np.exp(-x*d) for f, d in [(177, 11), (397, 19), (840, 23)])
        mix(at, .087*(clang+noise(SR, 400, 3400)*np.exp(-50*x)), pan)
    # Independent channels above 110 Hz. Keep the low engine body coherent in mono.
    hot = np.interp(t, [0, 1.7, 2.65, 2.9, 3.4, 4.06, 4.2, 5.5, 7, 9, 10.7, 11.6],
                    [.016, .043, .07, .15, .41, .62, 1, .95, .69, .36, .16, 0])
    near = 1-.94*smooth(t, 5.75, 10.5)
    power = hot*(1+.12*noise(n, 4, 13)+.056*noise(n, 17, 39))
    rpm = 39 + 12*smooth(t, 2.74, 4.25) - 17*smooth(t, 5.25, 10.8) + 2.1*noise(n, 1.8, 7)
    phase = TAU*np.cumsum(rpm)/SR
    rumble = .39*noise(n, 29, 97) + .17*np.sin(phase)+.084*np.sin(phase*1.49)
    for ch in range(2):
        steam = smooth(t, 2.69+.05*ch, 2.83)*(1-smooth(t, 2.96, 4.02))
        track[:, ch] += (.009 + .09*steam)*noise(n, 1300, 8200)
        # Crackling turbulent plume, with a slow moving stereo image.
        spatter = np.zeros(n)
        ids = rng.integers(0, n, 1700)
        spatter[ids] = rng.uniform(.3, 1, len(ids))
        spatter = signal.lfilter([1], [1, -.995], spatter)
        jet = .25*noise(n, 104, 435) + .11*noise(n, 445, 1820)
        grit = (.04+.11*spatter)*noise(n, 1490, 8900)
        motion = 1+(-1)**ch*.27*np.sin(1.18*t)
        track[:, ch] += power*(rumble+motion*(jet*(.4+.6*near)+grit*near))
        flare = smooth(t, 3.98, 4.11)*(1-smooth(t, 4.16, 4.62))
        track[:, ch] += .15*flare*noise(n, 190, 5800)
    for at, level, freq in [(2.89, .46, 59), (3.36, .26, 48), (4.09, 1.46, 40), (4.29, .5, 38)]:
        impact(at, level, freq)
    # Reflections off the pad wall and the opposite side of the water.
    dry = track.copy()
    for delay, level in [(.057, .16), (.147, .15), (.309, .12), (.511, .086), (.82, .06)]:
        k = int(delay*SR)
        track[k:] += dry[:-k, ::-1]*level
    track[:] = np.tanh(track*1.06)


def note(at, length, key, level, pan, family):
    # Section timbres bloom with the attack. Independent pitch wander,
    # bow pressure and offsets keep the desks out of phase.
    attack, tail, count, vibrato = {
        "horn": (.088, .18, 3, .0018), "strings": (.12, .25, 4, .0038),
        "bass": (.043, .14, 2, .0011), "choir": (.21, .32, 3, .0028),
        "trumpet": (.044, .13, 2, .0024)
    }[family]
    t = np.arange(int(SR*(length+tail)))/SR
    env = smooth(t, 0, min(attack, length*.52))*(1-smooth(t, length, length+tail))
    env *= .89+.11*np.cos(t*6.1)
    freq = 440*2**((key-69)/12)
    harmonics = np.arange(1, min(23, int(14500/freq)))
    hz = harmonics*freq
    if family == "choir":
        color = .26+2.5*np.exp(-((hz-710)/145)**2)+2*np.exp(-((hz-1190)/186)**2)
    elif family == "strings":
        color = .72+1.22*np.exp(-((hz-2150)/960)**2)
    elif family == "bass":
        color = 1/(1+(hz/440)**2)
    else:
        formant = 940 if family == "horn" else 1810
        color = (.65+2.7*np.exp(-((hz-formant)/(.63*formant))**2))/(1+(hz/(3*formant))**2)
    amplitudes = color/harmonics**.95
    amplitudes /= np.linalg.norm(amplitudes)
    table = np.arange(8192)*TAU/8192
    wave = sum(amp*np.sin(h*table+h*h*.106) for h, amp in zip(harmonics, amplitudes))
    for desk in range(count):
        speed = rng.uniform(4.5, 5.9)
        drift = vibrato*np.sin(t*TAU*speed+rng.uniform(-3, 3))*smooth(t, .045, .29)
        scoop = (.014 if family in ("horn", "trumpet") else .005)*np.exp(-t*28)
        phase = freq/SR*np.cumsum(1+drift-scoop+rng.normal(0, .0029))+rng.random()
        played = wave[(phase*8192).astype(int)%8192]
        if family in ("horn", "trumpet"):
            played = played*(.55+.45*smooth(t, .03, .24))+.35*np.sin(phase*TAU)
        mix(at+rng.uniform(0, .024), played*env*level/count**.5,
            np.clip(pan+(desk/(count-1)-.5)*.44, -.92, .92))


def bells(at, key, level, pan):
    t = np.arange(2*SR)/SR
    f = 440*2**((key-69)/12)
    ring = sum(np.sin(TAU*f*r*t)*np.exp(-t*(1.6+r*.59))/r for r in [1, 2.003, 2.72, 4.07, 6.81])
    mix(at, level*ring*smooth(t, 0, .002), pan)


def symphony(kind):
    # Two four-beat phrases, a suspended dominant and a tonic with an added ninth.
    transpose, theme, feature = {
        "science": (2, [0, 7, 12, 14, 16, 14, 12, 19, 16, 14, 19, 24], "bells"),
        "culture": (5, [4, 7, 9, 12, 16, 17, 16, 12, 11, 9, 14, 16], "strings"),
        "domination": (-2, [0, 0, 7, 7, 9, 12, 9, 5, 7, 11, 14, 12], "trumpet"),
        "score": (0, [0, 4, 7, 12, 9, 12, 17, 16, 14, 11, 7, 12], "horn"),
        "diplomacy": (3, [7, 9, 7, 4, 5, 9, 12, 16, 14, 11, 14, 12], "duet"),
        "religion": (-4, [0, 7, 12, 16, 17, 16, 12, 9, 7, 11, 14, 12], "choir")
    }[kind]
    tonic = 48+transpose
    impact(.055, 1.85, 52)
    for i, (at, length, bass, chord) in enumerate([
        (.04, 1.72, 0, [0, 4, 7, 14]), (1.78, 1.7, -3, [-3, 0, 4, 7]),
        (3.5, 1.72, -7, [-7, 0, 5, 9]), (5.24, .82, -5, [-5, 0, 2, 7]),
        (6.08, .86, -5, [-5, -1, 2, 7]), (6.98, 1.75, 0, [0, 4, 7, 14])]):
        root = bass+12 if bass<-4 else bass
        note(at, length, tonic-12+root, .59, .02, "bass")
        note(at, length, tonic+bass, .33, .19, "horn")
        weight = 1.26 if i==5 else 1
        for j, k in enumerate(chord):
            pos = [-.3, .49, -.55, .31][j]
            note(at, length, tonic+k+12, .25*weight, pos, "strings")
            if j<3:
                note(at, length, tonic+k, .19*weight, -pos, "horn")
            if feature=="choir" or i>=4:
                note(at, length, tonic+k+12, (.38 if feature=="choir" else .17)*weight, -pos, "choir")
        for j in range(8 if i<3 else 4 if i<5 else 0):
            note(at+j*.215, .117, tonic+chord[[0,2,1,2][j%4]], .31 if j%2==0 else .22, -.43, "strings")
    times = [.12, .93, 1.36, 1.8, 2.66, 3.52, 3.96, 4.39, 5.25, 6.1, 6.53, 6.99, 8.91]
    for i, k in enumerate(theme):
        at=times[i]
        length=times[i+1]-at-.06
        strong=i in [0,3,5,8,11]
        family=feature if feature in ("trumpet","strings","choir") else "horn"
        note(at,length,tonic+k,.78 if strong else .62,.05,family)
        note(at,length,tonic+k+12,.34 if strong else .22,-.26,"strings")
        if feature in ("bells","duet") or i in (0,5,11):
            bells(at,tonic+k+12,.35 if feature=="bells" else .14,.44)
        if feature=="duet":
            note(at+.11, length, tonic+k-5, .36, -.54, "horn")
    for i in (0,2,3,4,6,7,8,10,11,12,13,14,15,16):
        level=1.12 if i%4==0 else .42
        impact(.065+i*.432,level*(1.32 if feature=="trumpet" else .85),60 if i%4==0 else 89)
    for n in range(13):
        impact(6.11+n*.065, .11+.028*n, 92+4*(n%2))
    t=np.arange(len(track))/SR
    for ch in range(2):
        hiss=noise(len(t),3500,15500)
        sweep=smooth(t,5.25,6.95)*(1-smooth(t,6.94,7.08))
        for onset in [.06,3.52,6.98]:
            sweep+=1.4*smooth(t,onset,onset+.013)*np.exp(-2.4*np.maximum(0,t-onset))
        track[:,ch]+=.13*hiss*sweep
    # Synthetic concert hall with decorrelated late reflections.
    dry=track.copy()
    x=np.arange(SR*3)/SR
    for ch in range(2):
        ir=noise(len(x),100,4500)*np.exp(-x*2.8)*smooth(x,.026,.064)
        ir/=np.linalg.norm(ir)
        track[:,ch]+=.35*signal.fftconvolve(dry[:,ch]+.28*dry[:,1-ch],ir)[:len(t)]
    track[:]=np.tanh(track*.45)


names=["satellite"]+["victory-"+k for k in ("science","culture","domination","score","diplomacy","religion")]
for name in sys.argv[1:] or names:
    rng=np.random.default_rng(1288+names.index(name))
    track=np.zeros((int(SR*(11.6 if name=="satellite" else 10)),2))
    launch() if name=="satellite" else symphony(name[8:])
    time=np.arange(len(track))/SR
    track*= (smooth(time,0,.045)*(1-smooth(time,time[-1]-.72,time[-1])))[:,None]
    track=signal.sosfilt(signal.butter(2,27,btype="highpass",fs=SR,output="sos"),track,axis=0)
    # Master once. Store only the compressed cue in the game.
    wav=OUT/(name+".wav")
    wavfile.write(wav,SR,(track/np.max(np.abs(track))*.89).astype(np.float32))
    subprocess.run(["ffmpeg","-v","error","-y","-i",str(wav),"-af","loudnorm=I=-15:TP=-2.8:LRA=10",
                    "-ar",str(SR),"-c:a","libvorbis","-q:a","6",str(ASSETS/(name+".ogg"))],check=True)
    subprocess.run(["ffmpeg","-v","error","-y","-i",str(ASSETS/(name+".ogg")),"-c:a","pcm_s16le",str(wav)],check=True)
    print("Rendered",name,flush=True)
