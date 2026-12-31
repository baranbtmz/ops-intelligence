import json,sys,os,numpy as np,soundfile as sf
R=sys.argv[1];box=lambda x,w:(lambda c:(c[w:]-c[:-w])[:len(x)]/w)(np.cumsum(np.concatenate([np.zeros(w//2+1),x,np.zeros(w)])))
here=os.path.dirname(os.path.abspath(__file__));T={x['id']:x['text'] for x in json.load(open(here+'/plines.json'))}
AT=dict(p01=1.3,p02=9.6,p03=21.2,p04=28.3,p05=33.7,p06=43.6,p07=53.2,p07b=66.5,p07c=73.6,p08=80.4,p09=95.2,p10=103,p11=110,p12=116.8,p13=121.8,p14=128.9,p15=130.9,p16=132.6,p17=135.6)
mu,sr=sf.read(R+'/music.wav');n=len(mu);v=np.zeros(n);caps=[]
for k,s in AT.items():
    a,r=sf.read(f'{R}/voice/{k}.wav');m=int(len(a)*sr/r);a=np.interp(np.arange(m)*r/sr,np.arange(len(a)),a);i=int(s*sr);v[i:i+m]+=a;d=m/sr
    tx=T[k];parts=[tx]
    if len(tx)>78:
        import re
        c=[m.end() for m in re.finditer(r'[.,?] ',tx)] or [m.end() for m in re.finditer(' ',tx)];p=min(c,key=lambda q:abs(q-len(tx)/2));parts=[tx[:p].strip(),tx[p:].strip()]
    q=s
    for p in parts: e=q+d*len(p)/sum(map(len,parts));caps.append((q,e+(.3 if p is parts[-1] else -.04),p));q=e
json.dump(caps,open(R+'/caps.json','w'))
g=box((abs(v)>.004).astype(float),sr//2);g=1-.55*np.clip(g*1.6,0,1);g=box(g,sr//3)
sf.write(R+'/mix.wav',mu*.30*g[:,None]+v[:,None]*.95,sr)
