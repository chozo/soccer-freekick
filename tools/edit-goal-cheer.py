"""Create the goal-only audio cue from the CC0 field recording.
Source (D.jones, 19 Football Crowd - Reaction To Goal.flac):
https://freesound.org/people/D.jones/sounds/528799/
Public audio preview: https://cdn.freesound.org/previews/528/528799_11431915-hq.mp3
License: https://creativecommons.org/publicdomain/zero/1.0/
Usage: python tools/edit-goal-cheer.py /path/to/downloaded/preview.mp3
Requires ffmpeg, numpy, scipy. Only the initial goal reaction, not other parts
of the long recording, is included. No synthetic percussion or music.
"""
from pathlib import Path
import subprocess,sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

sr=24000
# The vocal swell starts around 4.1s and reaches its maximum around 4.4s.
# Decode only the relevant range; explicit pcm to avoid compressed-loop gaps.
data=subprocess.check_output(['ffmpeg','-v','error','-i',sys.argv[1],'-ss','4.1','-t','6.2','-ar',str(sr),'-ac','2','-f','f32le','-'])
x=np.frombuffer(data,dtype='<f4').reshape(-1,2).astype('float64')
assert len(x)>=int(6.19*sr), 'source excerpt incomplete'
# Keep mids where the shout lives; remove low thumps and crisp claps.
x=signal.sosfiltfilt(signal.butter(3,[190,3900],fs=sr,btype='bandpass',output='sos'),x,axis=0)
# Gently suppress isolated high crest peaks without losing the sustained voices.
x=.82*np.tanh(x/.82)
t=np.arange(len(x))/sr
env=np.minimum(1,t/.025)*np.minimum(1,(len(x)/sr-t)/1.6)
x*=env[:,None]
x*=.19/np.sqrt(np.mean(x*x))
x=.91*np.tanh(x/.91)
x[0]=0;x[-1]=0
wavfile.write(Path('assets/sounds/goal-cheer-v15.wav'),sr,np.int16(x*32767))
