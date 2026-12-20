"""Render the original launch design and six variations of the end-title theme.

Requires Python 3, NumPy, SciPy and ffmpeg. No samples, network or MIDI files.
"""
from pathlib import Path
import json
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
    if kind in ("religion", "domination"):
        if kind == "religion":
            pilgrimage(tonic, theme)
        else:
            procession(tonic, theme)
        hall()
        if kind == "domination":
            # Make space for the effects stem. Never print the blast into the music.
            t=np.arange(len(track))/SR
            track[:] *= (1-.975*smooth(t,8.16,8.56)*(1-smooth(t,8.92,10.76)))[:,None]
        return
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
    # A breath before each change of picture, returning on the downbeat.
    for at in (3.50,6.98):
        track[:] *= (1-.19*smooth(t,at-.32,at-.065)*(1-smooth(t,at-.065,at+.035)))[:,None]
    hall()


def hall():
    # Synthetic concert hall with decorrelated late reflections.
    dry=track.copy()
    x=np.arange(SR*3)/SR
    for ch in range(2):
        ir=noise(len(x),100,4500)*np.exp(-x*2.8)*smooth(x,.026,.064)
        ir/=np.linalg.norm(ir)
        track[:,ch]+=.35*signal.fftconvolve(dry[:,ch]+.28*dry[:,1-ch],ir)[:len(track)]
    track[:]=np.tanh(track*.45)


def pluck(at, key, level, pan, length=.92):
    t=np.arange(int(SR*length))/SR
    f=440*2**((key-69)/12)
    pitch=f*TAU*(t+.00092*(1-np.exp(-t*23)))
    overtones=sum(np.sin(pitch*(k+.00023*k*k))*(.75**k)*np.exp(-t*(1.5+k*.91)) for k in range(1,9))
    mix(at,overtones*level*smooth(t,0,.0018)*(1-smooth(t,length-.12,length)),pan)


def pilgrimage(root, theme):
    # One melodic line passes from plucked strings to choir and finally to high strings.
    for i,(at,chord) in enumerate([
            (.05,[0,7,12,19]),(2.5,[-3,4,9,16]),(5,[-7,0,5,9]),
            (7.5,[-5,2,7,12]),(10,[0,7,11,16]),(12.45,[0,7,12,16])]):
        for j,n in enumerate(chord):
            family="choir" if i==3 or i>=4 and j in (1,2) else "strings"
            note(at,2.14,root+n,.28 if i<3 else .38,[-.3,.3,-.5,.5][j],family)
        note(at,2.21,root+chord[0],.24,0,"bass")
        if i<3:
            for j in range(6):
                n=chord[[0,1,2,3,2,1][j]]
                pluck(at+j*.413,root+n+12,.47,-.3+.11*j)
    times=[.09,.86,1.69,2.50,3.73,5,5.63,6.26,7.5,8.74,10,11.1,12.45]
    for i,k in enumerate(theme):
        at=times[i]
        family="choir" if i>=8 else "strings" if i>=3 else "horn"
        note(at,times[i+1]-at-.11,root+k,.51,.04,family)
        if i in (3,5,8,10,11):
            note(at,times[i+1]-at-.09,root+k+12,.2,-.32,"strings")
    for at,k,d in [(11.1,16,1.28),(12.45,19,1.08),(13.6,24,.75)]:
        note(at,d,root+k,.44,.18,"strings")
        note(at,d,root+k-12,.33,-.39,"choir")
    for j in (0,7,12,16):
        note(13.6,.77,root+j,.29,.04,"choir")


def procession(root, theme):
    # A tightening pulse accelerates from foot soldiers into modern warfare.
    cuts=[.045,2.62,4.62,6.10,7.17,7.99,8.64]
    for i,(a,b) in enumerate(zip(cuts,cuts[1:])):
        span=b-a
        base=[0,-3,-7,-5,-3,-5][i]
        note(a,span*.78,root+base,.42,0,"bass")
        for j,k in enumerate((base,base+7,base+12)):
            note(a,span*.81,root+k,.26,.35-j*.35,"strings")
        for j in range(2):
            k=theme[2*i+j]
            note(a+j*span/2,span*.39,root+k,.55,-.18,"horn" if i<3 else "trumpet")
            note(a+j*span/2,span*.39,root+k+12,.22,.37,"strings")
        beats=4 if i<4 else 2
        for j in range(beats):
            impact(a+.01+span*j/beats,.68 if j==0 else .27,63 if j%2==0 else 85)
            note(a+j*span/beats,.1,root+base+7,.32,-.42,"strings")
    for j,k in enumerate([-5,2,9,12]):
        note(8.68,2.32,root+k,.21,.22*j-.33,"strings")
    # Low march, brass answer and the full ceremonial cadence.
    for i,(a,b,base) in enumerate([(11.25,13.55,0),(13.55,15.55,-5),(15.55,17.52,0)]):
        span=b-a
        note(a,span-.12,root+base,.54,.03,"bass")
        chord=[base,base+4,base+7,base+12]
        for j,k in enumerate(chord):
            note(a,span-.19,root+k+12,.29,.34-j*.27,"strings")
            note(a,span-.18,root+k,.26,-.48+j*.28,"horn")
        for j in range(4):
            start=a+span*j*.25
            impact(start,.73 if j%2==0 else .39,61 if j%2==0 else 110)
            if i<2 or j<2:
                k=[[0,7,9,12],[11,7,14,19],[19,24]][i][j]
                duration=span*.66 if i==2 and j==1 else span*.197
                note(start,duration,root+k,.63,.1,"trumpet")
                note(start,duration,root+k-12,.36,-.29,"horn")
    for j in range(11):
        impact(14.99+j*.047,.09+j*.02,105)
    t=np.arange(len(track))/SR
    for ch in range(2):
        track[:,ch]+=.16*noise(len(t),3200,14500)*smooth(t,15.53,15.565)*np.exp(-np.maximum(0,t-15.56)*1.98)


def band(at, length, gain, lo, hi, pan=0, attack=.012, fade=.17, pulse=0):
    t=np.arange(int(length*SR))/SR
    env=smooth(t,0,min(attack,length*.45))*(1-smooth(t,length-min(fade,length*.7),length))
    if pulse:
        env*=.64+.36*np.sin(t*TAU*pulse)
    mix(at,gain*env*noise(len(t),lo,hi),pan)


def ring(at,freq,level,pan,length=.68,ratios=(1,2.09,3.26,5.02)):
    t=np.arange(int(length*SR))/SR
    waves=sum(np.sin(TAU*t*freq*r)*np.exp(-t*(2.8+r*.68)/length)/r for r in ratios)
    mix(at,level*waves*smooth(t,0,.003)*(1-smooth(t,length*.8,length)),pan)


def slide(at,length,start,end,level,pan=0):
    t=np.arange(int(length*SR))/SR
    pitch=start*t+.5*(end-start)*t*t/length
    mix(at,np.sin(pitch*TAU)*np.sin(t*np.pi/length)**1.2*level,pan)


def swoosh(end,level=.1,span=.32):
    # Air passes from left to right just before the edit.
    for side in (-1,1):
        band(end-span+.034*side,span+.09,level,280,3700,.66*side,span*.94,.105)
    slide(end-span,span+.12,250,63,level*1.18)


def water(at,length,level):
    for ch in (-.72,.72):
        band(at,length,.29*level,160,750,ch,.23,.26,1.25)
        band(at,length,.15*level,1750,5500,ch,.22,.3,2.3)
    for _ in range(int(length*24)):
        f=rng.uniform(430,1460)
        slide(at+rng.uniform(0,length-.11),rng.uniform(.038,.11),f,1.69*f,
              level*rng.uniform(.04,.24),rng.uniform(-.8,.8))


def crowd(at,length,level):
    # Distant, wordless group murmur. Do not encode language or identifiable voices.
    for side in [-.65,.65]:
        for freq in [530,1050,2070]:
            band(at,length,level*(550/freq)**.7,freq*.82,freq*1.21,side,.22,.28,rng.uniform(1.4,2.6))


def pilgrimage_fx():
    water(.02,2.48,.26)
    ring(.29,415.3,.21,-.45,1.7)
    ring(1.22,622.25,.16,.34,1.1)
    for at in (2.5,5,7.5,10):
        swoosh(at,.038,.42)
    # A bronze temple bell with a slow beating pair.
    for freq,pan in [(207.65,-.33),(208.4,.37)]:
        ring(2.5,freq,.39,pan,2.54,(1,1.52,2.034,2.71,3.91))
    ring(3.62,510,.09,.42,.18)
    ring(4.14,510,.095,.42,.19)
    water(5,2.43,.19)
    for at,f in [(5.19,1480),(5.43,1640),(6.76,1360)]:
        slide(at,.135,f,f*1.37,.066,-.42)
    # Resonant stone, glass and a very quiet interior behind the choir.
    ring(7.5,311.13,.42,-.34,2.5,(1,1.5,2.003,2.4,3.009))
    for j,f in enumerate((622.25,932.33,1244.51)):
        ring(7.92+j*.262,f,.12,.38-j*.26,1.39)
    band(9.82,4.78,.009,280,1110,-.5,.57,.8)
    for at,f,pan in [(11.1,1046.5,-.65),(12.45,1244.51,.55),(13.6,1661.22,0)]:
        slide(at-.16,.16,f*.68,f,.064,pan)
        ring(at,f,.38,pan,1.42,(1,2.003,3.008))
        ring(at+.084,f*1.5,.15,-pan,.92,(1,2.004))
        band(at,.29,.018,4100,10300,pan,.01,.22)

def steps(at,count,interval,level,armor=False):
    for j in range(count):
        onset=at+j*interval
        pan=(-1)**j*.46
        band(onset,.14,.29*level,53,230,pan,.005,.117)
        band(onset+.013,.15,.13*level,410,2600,-pan,.003,.127)
        slide(onset,.126,147,55,.41*level,pan)
        if armor:
            ring(onset+.043,837+24*(j%3),.21*level,pan,.21)


def tracks(at,length,level):
    # Out-of-phase tread links over a common low engine.
    t=np.arange(int(length*SR))/SR
    engine=np.sin(TAU*(54*t+3.4*t*t))+.48*np.sin(TAU*(108*t+6.8*t*t))
    mix(at,level*.24*engine*smooth(t,0,.1)*(1-smooth(t,length-.25,length)))
    band(at,length,.18*level,64,250,0,.12,.3,17)
    for j in range(int(length*13)):
        pos=j*.073
        pan=.75-1.42*pos/length
        band(at+pos,.07,.135*level,510,1260,pan,.003,.05)
        ring(at+pos,257+j%3*33,.34*level,pan,.11)
        ring(at+pos+.025,830+j%2*53,.078*level,-pan,.09)


def battle_fx():
    for at in (2.62,4.62,6.1,7.17,7.99,11.25,13.55,15.55):
        swoosh(at,.054,.25)
    # Shields in step.
    steps(.065,6,.428,1.03,True)
    for at,pan in [(.29,-.75),(.84,.53),(1.69,.28),(2.11,-.27)]:
        ring(at,490,.27,pan,.46)
        ring(at,1064,.17,pan,.32)
    # Burning timber over a churning river.
    water(2.62,1.86,.3)
    band(2.62,1.92,.128,100,580,-.31,.11,.35,4)
    for _ in range(74):
        band(rng.uniform(2.62,4.39),rng.uniform(.016,.079),rng.uniform(.023,.15),
             800,6100,rng.uniform(-.9,.9),.001,.039)
    # Bowstrings and arrows crossing the stereo field.
    for j in range(6):
        at=4.62+j*.167
        pan=(-1)**j*.72
        ring(at,151+13*j,.39,pan,.23,(1,3.02,4.85))
        slide(at+.026,.16,2120,820,.072,pan)
        band(at+.09,.23,.115,1420,4120,-pan,.077,.143)
        band(at+.35,.085,.29,180,940,-pan,.002,.068)
    # Cavalry, artillery and an early tracked vehicle.
    impact(6.10,1.02,54)
    band(6.1,.47,.29,120,2050,-.33,.002,.4)
    for j,offset in enumerate([.08,.2,.27,.48,.61,.69,.87,.98]):
        ring(6.1+offset,141+j%3*12,.36,-.63+j*.16,.16)
        band(6.1+offset,.085,.17,250,820,.38,.002,.065)
    tracks(7.17,.79,.87)
    for j in range(6):
        band(7.32+j*.076,.058,.15,740,3200,.32,.003,.045)
    water(7.99,.46,.55)
    band(7.99,.45,.2,100,1200,-.42,.041,.2)
    # Hard silence ahead of the flash. A delayed low wave follows the transient.
    t=np.arange(len(track))/SR
    track[:]*=(1-smooth(t,8.26,8.46))[:,None]
    impact(8.64,1.53,38)
    impact(8.752,.89,46)
    for pan in [-.67,.67]:
        band(8.64,.48,.33,190,4680,pan,.004,.42)
        band(8.67,1.35,.25,71,623,pan,.076,1.21)
        band(8.74,2.28,.21,31,122,pan,.2,1.62)
        band(9.14,1.41,.035,1100,4120,pan,.22,.93)
    slide(8.71,1.5,59,33,.33)
    tracks(11.25,2.27,1.1)
    steps(13.55,5,.395,1.14)
    crowd(13.55,1.99,.026)
    steps(15.55,6,.326,.84,True)
    crowd(15.55,2.12,.05)
    for j in range(10):
        ring(15.55+j*.185,628,.088,.56,.175)


def vignette_fx(kind):
    if kind=="science":
        # Orbital telemetry, a windy shoreline, landing hydraulics, then habitation.
        slide(.03,1.78,139,73,.21,-.21)
        for at,f,pan in [(.33,880,-.55),(.57,1318,-.23),(1.05,1175,.55)]:
            ring(at,f,.23,pan,.47,(1,2.004))
        water(1.66,2.1,.31)
        for side in (-.65,.65):
            band(1.57,5.62,.086,89,570,side,.34,.8,1.1)
        slide(3.44,1.47,188,54,.2,-.49)
        band(3.46,1.47,.14,54,235,-.45,.05,.77,9.4)
        band(4.31,.88,.087,580,4100,-.39,.047,.74)
        steps(5.07,3,.4,.53)
        swoosh(6.98,.064,.63)
        water(6.98,2.68,.16)
        crowd(7.03,2.52,.032)
        for at,f,pan in [(6.98,880,-.55),(7.23,1318,-.23),(7.53,1175,.55),(8.04,1760,.33)]:
            ring(at,f,.22,pan,1.42,(1,2.004))
    elif kind=="culture":
        # Bronze, a page settling on wood and the room tone of the galleries.
        ring(.08,174.61,.44,-.37,2.11,(1,1.48,2.003,2.62,4.04))
        for at,pan in [(1.51,-.54),(1.76,.39),(2.89,-.19)]:
            band(at,.39,.075,860,4500,pan,.14,.18)
            band(at+.23,.13,.13,128,813,pan,.003,.11)
        for j,f in enumerate((261.63,392,523.25)):
            ring(3.5+j*.21,f,.2,.54-j*.53,2.1,(1,2.007,3.014))
        crowd(5.24,4.36,.04)
        steps(5.35,3,.48,.33)
        for j,f in enumerate((698.45,880,1046.5)):
            ring(6.98+j*.44,f,.22,.52-j*.45,1.68,(1,2.1,3.17))
    elif kind=="diplomacy":
        # The archival pages, three pen strokes, flags, then the assembly.
        steps(.12,3,.47,.46)
        band(1.51,.54,.13,470,2870,-.39,.17,.31)
        for j,at in enumerate([1.86,2.18,2.64,2.93,3.13]):
            band(at,.076,.16,240,1880,-.31+j*.13,.003,.065)
            ring(at,317+j%2*42,.2,-.31+j*.13,.13)
        for j,at in enumerate([3.51,3.97,4.39]):
            band(at,.33,.105,1450,4960,.12+j*.17,.015,.12,13)
        for pan in (-.62,.62):
            band(5.06,1.98,.09,138,797,pan,.24,.26,2.45)
            band(5.24,1.73,.064,514,2600,pan,.17,.36,5.11)
        crowd(6.84,2.87,.05)
        for _ in range(172):
            band(rng.uniform(6.99,9.48),.068,rng.uniform(.04,.11),770,3200,rng.uniform(-.83,.83),.003,.059)
        for j,at in enumerate([7.01,7.83,8.95]):
            for d in (0,.078):
                band(at+d,.061,.32,720,5300,(-1)**j*.51,.002,.048)
                ring(at+d,537 if d else 341,.4,.16,.115)
    else:
        # Timber frame beside a river, quill and sails, then a passing train.
        for at in (3.50,6.98):
            swoosh(at,.096,.37)
        water(.04,3.4,.26)
        for j,at in enumerate([.24,.67,1.46,1.82,2.14,2.9]):
            ring(at,139+j%3*22,.67,.43,.24,(1,2.25,3.5))
            band(at,.08,.19,480,2400,-.13,.003,.056)
        for j in range(9):
            band(3.5+.143*j,.12,.12,1180,4140,-.32,.018,.068)
        band(4.71,2.14,.115,230,980,.53,.25,.5,5)
        ring(4.91,392,.34,.33,1.62)
        ring(5.92,523.25,.22,-.4,.98)
        tracks(6.98,2.32,.86)
        for f in (392,493.88):
            slide(7.06,1.19,f*1.033,f*.943,.18,.31)
        crowd(7.52,1.77,.023)


def atmosphere(kind):
    if kind=="domination":
        battle_fx()
    elif kind=="religion":
        pilgrimage_fx()
    else:
        vignette_fx(kind)
    # Keep the ambience below the score. Absorb impulsive peaks before encoding.
    t=np.arange(len(track))/SR
    track[:]=signal.sosfilt(signal.butter(2,10200,btype="lowpass",fs=SR,output="sos"),track,axis=0)
    wet=track.copy()
    for delay,gain in [(.038,.13),(.084,.11),(.136,.076)]:
        n=int(delay*SR)
        track[n:]+=gain*wet[:-n,::-1]
    track[:]=np.tanh(track*(1.53 if kind=="domination" else 1.11))
    if kind=="domination":
        track[:] *= (1-smooth(t,8.35,8.46)*(1-smooth(t,8.593,8.63)))[:,None]


def encode(name, seconds, effects):
    time=np.arange(len(track))/SR
    launch_cue=name=="satellite"
    end=time[-1] if launch_cue else seconds
    fade=.72 if launch_cue else .64
    track[:]*=(smooth(time,0,.045)*(1-smooth(time,end-fade,end)))[:,None]
    cutoff=27 if launch_cue else 29
    sound=signal.sosfilt(signal.butter(2,cutoff,btype="highpass",fs=SR,output="sos"),track,axis=0)
    wav=OUT/(name+".wav")
    wavfile.write(wav,SR,(sound/np.max(np.abs(sound))*.89).astype(np.float32))
    if launch_cue:
        mastering="loudnorm=I=-15:TP=-2.8:LRA=10"
    else:
        # Static gain preserves breath and silence, including the nuclear cut.
        target=(-23 if "domination" in name else -26) if effects else -15.5
        probe=subprocess.run(["ffmpeg","-hide_banner","-i",str(wav),"-af","loudnorm=print_format=json",
                              "-f","null","-"],capture_output=True,text=True,check=True)
        stats=json.loads(probe.stderr[probe.stderr.rfind("{"):probe.stderr.rfind("}")+1])
        gain=min(target-float(stats["input_i"]),(-6.2 if effects else -7)-float(stats["input_tp"]))
        mastering="volume=%.2fdB"%gain
    subprocess.run(["ffmpeg","-v","error","-y","-i",str(wav),"-af",mastering,
                    "-ar",str(SR),"-c:a","libvorbis","-q:a","6",str(ASSETS/(name+".ogg"))],check=True)
    subprocess.run(["ffmpeg","-v","error","-y","-i",str(ASSETS/(name+".ogg")),"-c:a","pcm_s16le",str(wav)],check=True)
    print("Rendered",name,flush=True)


names=["satellite"]+["victory-"+k for k in ("science","culture","domination","score","diplomacy","religion")]
for cue in sys.argv[1:] or names[1:]:
    name=cue.removesuffix("-fx")
    seconds={"satellite":11.6,"victory-domination":18,"victory-religion":15}.get(name,10)
    for effects in ([True] if cue!=name else [False] if name=="satellite" else [False,True]):
        rng=np.random.default_rng(1288+names.index(name)+100*effects)
        track=np.zeros((int(SR*seconds),2))
        if name=="satellite":
            launch()
        elif effects:
            atmosphere(name[8:])
        else:
            symphony(name[8:])
        encode(name+("-fx" if effects else ""),seconds,effects)
