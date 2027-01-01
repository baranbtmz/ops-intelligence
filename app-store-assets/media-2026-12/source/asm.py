"""Joins the sections: python asm.py ROOT OUTDIR  -> ops-reviewer-screencast.mp4, -captioned.mp4, .en.srt, chapters.txt"""
import sys,os,json,subprocess,numpy as np,soundfile as sf
R,O=sys.argv[1:3];secs=open(os.path.dirname(os.path.abspath(__file__))+'/secs').read().split();o=R+'/out/';os.makedirs(O,exist_ok=True)
f=lambda t:'%02d:%02d:%02d,%03d'%(t//3600,t//60%60,t%60,round(t*1000)%1000)
def two(t):
    if len(t)<=42:return t
    w=t.split();i=min(range(1,len(w)),key=lambda i:abs(len(' '.join(w[:i]))-len(' '.join(w[i:]))));return ' '.join(w[:i])+'\n'+' '.join(w[i:])
t=0;caps=[];au=[];ch=[]
for s in secs:
    j=json.load(open(o+s+'.srt.json'));caps+=[(a+t,b+t,c) for a,b,c in j['caps']];ch.append(f'{int(t//60):02d}:{int(t%60):02d} {s}')
    a,_=sf.read(o+s+'.wav',dtype='float32');n=int(round(j['dur']*24000));au.append(np.pad(a,(0,max(0,n-len(a))))[:n]);t+=j['dur']
sf.write(O+'/a.wav',np.concatenate(au),24000);open(O+'/ops-reviewer-screencast.en.srt','w').write('\n'.join(f'{i+1}\n{f(a)} --> {f(b)}\n{two(c)}\n' for i,(a,b,c) in enumerate(caps)))
ps=[]
for v,n in(('','ops-reviewer-screencast.mp4'),('-cc','ops-reviewer-screencast-captioned.mp4')):
    l=O+f'/l{v}.txt';open(l,'w').write(''.join(f"file '{o}{s}{v}.mp4'\n" for s in secs))
    ps.append(subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',l,'-i',O+'/a.wav','-map','0:v','-map','1:a','-c:v','copy','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar','48000','-ac','2','-c:a','aac','-b:a','192k','-movflags','+faststart',O+'/'+n]))
print([p.wait() for p in ps],round(t,1),'s');print('\n'.join(ch))
