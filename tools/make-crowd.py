"""Original non-musical stadium sound effects; deterministic, no recordings required.
Run from repo root with numpy and scipy. Generates seamless loop + goal crowd wave."""
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR=24000
rng=np.random.default_rng(20261227)
OUT=Path('assets/sounds'); OUT.mkdir(parents=True,exist_ok=True)

def colored(n, low, high):
    z=signal.sosfilt(signal.butter(2,[low,high],fs=SR,btype='bandpass',output='sos'),rng.normal(size=n))
    return z/(np.std(z)+1e-9)

def voice(dur, shout=False):
    n=int(dur*SR); t=np.arange(n)/SR
    # Vary individual pitch, breath, vowel placement and timing: no synchronized chant.
    f=rng.uniform(95,220)*(rng.uniform(1.08,1.5) if shout else 1)
    contour=np.interp(t,np.linspace(0,dur,5),rng.uniform(.85,1.15,5))
    phase=np.cumsum(2*np.pi*f*contour*(1+.025*np.sin(2*np.pi*rng.uniform(3,7)*t))/SR)
    src=sum(np.sin(k*phase+rng.uniform(0,2*np.pi))/k**.88 for k in range(1,21))
    src+=rng.normal(size=n)*(.20 if shout else .34)
    u=rng.random()
    formants=(rng.uniform(460,720),rng.uniform(900,1450),rng.uniform(2400,3000)) if u<.5 else (rng.uniform(650,950),rng.uniform(1500,2150),rng.uniform(2500,3200))
    y=np.zeros(n)
    for fc,bw,gain in zip(formants,[140,220,350],[1.,.64,.21]):
        b,a=signal.iirpeak(fc,fc/bw,fs=SR); y+=gain*signal.lfilter(b,a,src)
    # Irregular syllabic envelope with short breath attacks and decays.
    nodes=rng.uniform(.25,1, max(3,int(dur*10)+1)); env=np.interp(t,np.linspace(0,dur,len(nodes)),nodes)
    edge=np.minimum(1,t/rng.uniform(.04,.10))*np.minimum(1,(dur-t)/rng.uniform(.09,.20))
    return y*env*edge

def add(dst,x,offset,pan,amp,wrap=False):
    v=np.array([np.sqrt((1-pan)/2),np.sqrt((1+pan)/2)])*amp
    if wrap:
        np.add.at(dst,(np.arange(len(x))+offset)%len(dst),x[:,None]*v)
    else:
        n=min(len(x),len(dst)-offset)
        if n>0:dst[offset:offset+n]+=x[:n,None]*v

def crowd(seconds,shout=False):
    n=int(seconds*SR); dst=np.zeros((n,2)); t=np.arange(n)/SR
    # Continuous distant mass of spectators beneath individual voices.
    for i in range(5):
        z=colored(n,120+i*95,1250+i*320)
        pan=rng.uniform(-.95,.95)
        if not shout:
            # Periodic modulation + crossfade of filter startup/end below.
            env=.8+.12*np.sin(2*np.pi*(i+1)*t/seconds+rng.uniform(0,6.28))
        else: env=np.ones(n)
        add(dst,z*env,0,pan,.075 if shout else .065)
    rate=145 if shout else 72
    for _ in range(int(seconds*rate)):
        off=int(rng.integers(0,n))
        if shout: off=int((rng.random()**1.7)*n)
        d=rng.uniform(.28,1.35) if shout else rng.uniform(.14,.72)
        add(dst,voice(d,shout),off,rng.uniform(-1,1),rng.uniform(.045,.22) if shout else rng.uniform(.035,.14),not shout)
    # Random applause distributed through the stands (no beat).
    for _ in range(int(seconds*(110 if shout else 9))):
        off=int(rng.integers(0,n)); ln=int(rng.uniform(.028,.07)*SR); tx=np.arange(ln)/SR
        clap=colored(ln,650,5900)*np.exp(-tx/rng.uniform(.005,.012))*np.minimum(1,tx/.001)
        add(dst,clap,off,rng.uniform(-1,1),rng.uniform(.035,.18) if shout else rng.uniform(.01,.04),not shout)
    # Outdoor stadium early reflections and fading diffuse stands, not a concert hall.
    rev=dst.copy()
    for delay,gain in [(0.038,.20),(.071,.15),(.123,.14),(.192,.09),(.29,.055),(.43,.035)]:
        k=int(delay*SR)
        if shout:rev[k:]+=dst[:-k,::-1]*gain
        else:rev+=np.roll(dst[:,::-1],k,axis=0)*gain
    rev=signal.sosfilt(signal.butter(2,[110,5400],btype='bandpass',fs=SR,output='sos'),rev,axis=0)
    if shout:
        # Fast collective burst then gradually returns to ordinary match ambience.
        envelope=np.interp(t,[0,.025,.16,.62,1.2,2.1,3.3,4.4,seconds],[0,.09,.83,1,.94,.73,.44,.19,0])
        rev*=envelope[:,None]
        target=.20
    else:
        # Blend a short tail into the head, making the PCM loop continuous.
        k=int(.25*SR); angle=np.linspace(0,np.pi/2,k)[:,None]
        rev[:k]=rev[:k]*np.sin(angle)+rev[-k:]*np.cos(angle)
        rev=rev[:-k]
        target=.083
    rev*=target/(np.sqrt(np.mean(rev**2))+1e-9)
    rev=.92*np.tanh(rev/.92)
    return np.int16(np.clip(rev,-1,1)*32767)

wavfile.write(OUT/'stadium.wav',SR,crowd(24))
