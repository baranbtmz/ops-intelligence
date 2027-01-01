import sys,json,glob,os
import soundfile as sf,numpy as np
from faster_whisper import WhisperModel
m=WhisperModel(os.path.dirname(os.path.abspath(__file__))+'/w',device='cpu',compute_type='int8',cpu_threads=2)
d=sys.argv[1];o={}
for f in sorted(glob.glob(d+'/*.wav'))[int(sys.argv[2])::2]:
    a,_=sf.read(f,dtype='float32');n=int(len(a)*16000/24000);a=np.interp(np.arange(n)*1.5,np.arange(len(a)),a).astype('float32')
    s,_=m.transcribe(a,word_timestamps=True,language='en',beam_size=1,condition_on_previous_text=False)
    w=[(x.word.strip(),round(x.start,2),round(x.end,2)) for q in s for x in q.words];o[os.path.basename(f)[:-4]]=w
    print(os.path.basename(f)[:-4],' '.join(x[0] for x in w))
json.dump(o,open(d+'/words'+sys.argv[2]+'.json','w'))
