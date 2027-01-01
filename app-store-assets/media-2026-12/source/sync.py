import sys,re,subprocess,numpy as np,glob
from faster_whisper import WhisperModel
v,srt,w=sys.argv[1:4]
a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',v,'-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
m=WhisperModel(w,device='cpu',compute_type='int8',cpu_threads=2);W=[(re.sub(r'\W','',x.word).lower(),x.start) for s in m.transcribe(a,word_timestamps=True,language='en',beam_size=1,condition_on_previous_text=False)[0] for x in s.words]
t=lambda s:sum(float(x)*k for x,k in zip(s.replace(',','.').split(':'),(3600,60,1)))
D=[];miss=[]
for b in open(srt).read().strip().split('\n\n'):
    l=b.split('\n');st=t(l[1].split(' --> ')[0]);ws=[re.sub(r'\W','',x).lower() for x in ' '.join(l[2:]).split()]
    c=[W[i][1]-st for i in range(len(W)-1) if W[i][0]==ws[0] and (len(ws)<2 or W[i+1][0]==ws[1]) and abs(W[i][1]-st)<3]
    (D.append((min(c,key=abs),round(st,1),' '.join(ws[:4]))) if c else miss.append((round(st,1),' '.join(ws[:5]))))
d=np.array([x[0] for x in D]);print(v.split('/')[-1],'captions',len(D)+len(miss),'matched',len(D),'median',round(float(np.median(d)),2),'max abs',round(float(abs(d).max()),2));print('worst',sorted(D,key=lambda x:-abs(x[0]))[:5]);print('unmatched',miss)
