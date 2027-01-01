"""Turns the owner's real screen recording of the Shopify admin into frames for sections a and h: the tool's Turkish cursor labels are filled from a frame without them, the store address is blurred."""
import cv2,numpy as np,json,os,sys,shutil
S=sys.argv[1];RAW=S+'/raw';OUT=S+'/rev3'
D={k:json.load(open(f'{RAW}/{k}.json')) for k in('fi','fp')}
REF={'fi':[(0,17.4,17.7),(25.6,27.6,25.5)],'fp':[(45,46.55,44.9),(54.3,56,54.25),(64.1,65.9,64.1),(84.4,86.1,84.4)]}
def load(k,t):
    i=min(int(round(t*30)),len(D[k])-1);return cv2.imread(f'{RAW}/{k}/{i+1:05d}.jpg'),i
def frame(k,t):
    f,i=load(k,t)
    for a,b,r in REF[k]:
        if a<=t<=b:
            box=D[k][i][0] or next((D[k][j][0] for j in range(i,max(0,i-20),-1) if D[k][j][0]),[])
            g,_=load(k,r)
            for x,y,w,h in box:f[max(0,y-3):y+h+12,max(0,x-3):x+w+14]=g[max(0,y-3):y+h+12,max(0,x-3):x+w+14]
    if (k=='fi' and t>33.4) or (k=='fp' and (6.4<t<37 or t>89.3)):
        r=f[80:118,382:710];f[80:118,382:710]=cv2.GaussianBlur(cv2.resize(cv2.resize(r,(22,3),interpolation=cv2.INTER_AREA),(r.shape[1],r.shape[0]),interpolation=cv2.INTER_LINEAR),(0,0),4)
    return f
from PIL import Image,ImageDraw,ImageFont
def tag(f,s):
    im=Image.fromarray(f[...,::-1]);d=ImageDraw.Draw(im);F=ImageFont.truetype(os.environ['CFONT'],34);w=d.textlength(s,font=F);W=im.width;d.rounded_rectangle([W-w-96,150,W-40,214],16,fill=(23,20,14));d.text((W-68-w,182),s,font=F,fill=(255,253,248),anchor='lm');return np.array(im)[...,::-1]
def clip(sec,ev,k,a,b,n,note=None,sp=1):
    d=f'{OUT}/{sec}';t=a
    while t<b:
        f=cv2.resize(frame(k,t),(2880,1620),interpolation=cv2.INTER_LANCZOS4);f=cv2.addWeighted(f,1.25,cv2.GaussianBlur(f,(0,0),1.6),-.25,0)
        if note:f=tag(f,note)
        fn=f'r{n[0]:04d}.jpg';n[0]+=1;cv2.imwrite(d+'/'+fn,f,[1,90]);ev.append({'t':'img','f':fn,'d':1000/30});t+=sp/30
if __name__=='__main__':
    for s in 'ah':os.makedirs(f'{OUT}/{s}',exist_ok=True)
    n=[0]
    if 'a' in sys.argv[2]:
        for x in('a1','a2'):shutil.copy(f'{S}/rev/a/{x}.jpg',f'{OUT}/a/')
        Z=lambda x,y,z,d=900:{'t':'zoom','x':x,'y':y,'z':z,'d':d}
        a2=[];clip('a',a2,'fi',4.6,8.6,n);a2.append(Z(790,420,1.3));
        a3=[];clip('a',a3,'fi',15.9,20.2,n);clip('a',a3,'fi',20.3,23.6,n)
        a5=[];clip('a',a5,'fi',25.4,28.2,n);a5.append(Z(720,405,1,400));clip('a',a5,'fi',28.9,30.6,n)
        a6=[];clip('a',a6,'fp',7.2,10.6,n,'Opened again, in English')
        json.dump([{'id':'a1','ev':[{'t':'img','f':'a1.jpg','d':0}]},{'id':'a4','ev':[]},{'id':'a2','ev':a2},{'id':'a3','ev':a3},{'id':'a5','ev':a5},{'id':'a6','ev':a6}],open(OUT+'/a/seg.json','w'))
    if 'h' in sys.argv[2]:
        old=json.load(open(S+'/rev2/h/seg.json'))[:4]
        for b in old:
            for e in b['ev']:
                if e['t']=='img':shutil.copy(f"{S}/rev2/h/{e['f']}",OUT+'/h/')
        H=lambda d:{'t':'hold','d':d}
        # the sample app's own cursor ends here; edit.py hides it with curs-off
        h5=[{'t':'off'}];clip('h',h5,'fp',42.5,46.55,n);clip('h',h5,'fp',49.8,54.2,n)
        h6=[];clip('h',h6,'fp',61.2,66.4,n);clip('h',h6,'fp',66.4,68.4,n)
        h7=[];clip('h',h7,'fp',83.2,86.2,n);clip('h',h7,'fp',89.5,90.6,n);clip('h',h7,'fp',93.0,98.5,n)
        json.dump(old+[{'id':'h5','ev':h5},{'id':'h6','ev':h6},{'id':'h7','ev':h7}],open(OUT+'/h/seg.json','w'))
    print(sys.argv[2],'frames',n[0])
