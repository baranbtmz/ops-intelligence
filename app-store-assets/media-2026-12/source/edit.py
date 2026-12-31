"""Builds one section: python edit.py ROOT section  -> ROOT/out/section.mp4, section-cc.mp4, section.wav, section.srt.json"""
import sys,json,os,subprocess,cv2,numpy as np,soundfile as sf
from PIL import Image,ImageDraw,ImageFont
R,s=sys.argv[1:3];W,H,F=1920,1080,30;SC=2;OUT=R+'/out';os.makedirs(OUT,exist_ok=True)
beats=json.load(open(f'{R}/{s}/seg.json'));T={x['id']:x['text'] for x in json.load(open(os.path.dirname(os.path.abspath(__file__))+'/lines.json'))};WD=json.load(open(R+'/voice/words.json'))
FONT=os.environ['CFONT'];LEAD=.35;TAIL=float(os.environ.get('TAIL','1.25'))
ease=lambda t:t*t*(3-2*t)
# --- time every event
keys=[];caps=[];aud=[];t0=0.;img=None
imgs=[(0.,None)];curs=[];off=1e9;clicks=[];zooms=[]
def chunks(txt,n=84):
    import re
    out=[];cur=''
    for w in txt.split():
        if cur and (len(cur)+1+len(w)>n or (cur[-1] in '.?!' ) or (cur[-1] in ',:' and len(cur)>52)): out.append(cur);cur=w
        else: cur=(cur+' '+w).strip()
    out=out+[cur] if cur else out;r=[]
    for c in out:
        if r and len(c)<28 and r[-1][-1] not in '.?!' and len(r[-1])+len(c)<112: r[-1]+=' '+c
        else: r.append(c)
    return r
for b in beats:
    v,sr=sf.read(f"{R}/voice/{b['id']}.wav");dur=len(v)/sr;ev=b['ev']
    act=sum(e.get('d',0) for e in ev)/1000+sum(.15 for e in ev if e['t']=='click')
    need=LEAD+dur+TAIL;slack=max(0,need-act-.3);stops=[i for i,e in enumerate(ev) if e['t']=='cur' and e['d']>=400]
    pad=min(1.6,slack/(len(stops)+1)) if stops else 0
    t=t0+.3
    for i,e in enumerate(ev):
        if i in stops: t+=pad
        if e['t']=='img': imgs.append((t if len(imgs)>1 else 0.,f"{R}/{s}/{e['f']}"));t+=e.get('d',0)/1000
        elif e['t']=='hold': t+=e['d']/1000
        elif e['t']=='cur': curs.append((t,t+e['d']/1000,e['x'],e['y']));t+=e['d']/1000
        elif e['t']=='click': clicks.append(t);t+=.15
        elif e['t']=='off': off=t
        elif e['t']=='zoom': zooms.append((t,t+e['d']/1000,e['x'],e['y'],e['z']))
    aud.append((t0+LEAD,v))
    ws=WD.get(b['id']) or [];cs=chunks(T[b['id']]);tot=sum(len(c) for c in cs);pos=0;starts=[]
    for c in cs:
        fr=pos/tot;g=fr*dur
        if ws and pos: g=min((x[1] for x in ws),key=lambda q:abs(q-g)) if min(abs(x[1]-g) for x in ws)<.6 else g
        if pos:
            pw=c.split()[0].strip('.,?!').lower();m=[x[1] for x in ws if x[0].strip('.,?!').lower()==pw and abs(x[1]-fr*dur)<1.6]
            if m:g=min(m,key=lambda q:abs(q-fr*dur))
        starts.append(g);pos+=len(c)
    for i,c in enumerate(cs): caps.append((t0+LEAD+starts[i],t0+LEAD+(starts[i+1]-.04 if i+1<len(cs) else dur+.25),c))
    t0=max(t,t0+need)
N=int(round(t0*F));
a=np.zeros(int(N/F*24000)+10,np.float32)
for st,v in aud: i=int(st*24000);a[i:i+len(v)]+=v[:len(a)-i]
sf.write(f'{OUT}/{s}.wav',a[:int(N/F*24000)],24000);json.dump({'dur':N/F,'caps':caps,'beats':[b['id'] for b in beats]},open(f'{OUT}/{s}.srt.json','w'))
# --- drawing
def cur_png(k=1.0):
    q=4;im=Image.new('RGBA',(60*q,60*q));d=ImageDraw.Draw(im);p=[(8,4),(8,40),(17,32),(23,46),(30,43),(24,29),(36,28)];d.polygon([(x*q,y*q) for x,y in p],fill=(23,20,14,255));d.line([(x*q,y*q) for x,y in p+[p[0]]],fill=(255,255,255,255),width=2*q+2,joint='curve');return np.array(im.resize((60,60),Image.LANCZOS))
CP=cur_png()
def paste(f,p,x,y):
    h,w=p.shape[:2];x=int(x);y=int(y);x0,y0=max(0,x),max(0,y);x1,y1=min(W,x+w),min(H,y+h)
    if x1<=x0 or y1<=y0:return
    q=p[y0-y:y1-y,x0-x:x1-x];al=q[...,3:]/255.;f[y0:y1,x0:x1]=(f[y0:y1,x0:x1]*(1-al)+q[...,2::-1]*al).astype(np.uint8)
def cap_png(t,mw=1150):
    f=ImageFont.truetype(FONT,36);ls=[];c=''
    if f.getlength(t)>mw:
        ws=t.split();best=min(range(1,len(ws)),key=lambda i:abs(f.getlength(' '.join(ws[:i]))-f.getlength(' '.join(ws[i:]))));ls=[' '.join(ws[:best]),' '.join(ws[best:])]
    else: ls=[t]
    w=int(max(f.getlength(l) for l in ls))+64;h=48*len(ls)+30;im=Image.new('RGBA',(w,h));d=ImageDraw.Draw(im);d.rounded_rectangle([0,0,w-1,h-1],18,fill=(23,20,14,226))
    for i,l in enumerate(ls): d.text((w/2,15+48*i+22),l,font=f,fill=(255,253,248,255),anchor='mm')
    return np.array(im)
CAP=[(x,y,cap_png(c)) for x,y,c in caps]
def ff(n): return subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(F),'-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','17','-threads','2','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709','-g','60',n],stdin=subprocess.PIPE)
A,B=ff(f'{OUT}/{s}.mp4'),ff(f'{OUT}/{s}-cc.mp4')
ii=0;src=None;key=None;base=None;prev=None
for n in range(N):
    t=n/F
    while ii+1<len(imgs) and imgs[ii+1][0]<=t+1e-6:ii+=1
    path=imgs[ii][1] or imgs[1][1]
    zx,zy,z=720.,405.,1.
    for a0,a1,x,y,zz in zooms:
        if t>=a1: zx,zy,z=x,y,zz
        elif t>=a0: k=ease((t-a0)/(a1-a0));zx+=(x-zx)*k;zy+=(y-zy)*k;z+=(zz-z)*k;break
        else:break
    vw,vh=1440/z,810/z;x0=min(max(zx-vw/2,0),1440-vw);y0=min(max(zy-vh/2,0),810-vh);k=(path,round(x0,2),round(y0,2),round(z,4))
    if k!=key:
        if prev!=path: src=cv2.imread(path);prev=path
        if z==1: base=cv2.resize(src,(W,H),interpolation=cv2.INTER_AREA)
        else:
            m=np.array([[W/(vw*SC),0,-x0*SC*W/(vw*SC)],[0,H/(vh*SC),-y0*SC*H/(vh*SC)]]);base=cv2.warpAffine(src,m,(W,H),flags=cv2.INTER_AREA if z<1.4 else cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
        key=k
    f=base.copy()
    if curs and t<off:
        px,py=curs[0][2:]
        for a0,a1,x,y in curs:
            if t>=a1:px,py=x,y
            elif t>=a0:q=ease((t-a0)/(a1-a0));px+=(x-px)*q;py+=(y-py)*q;break
            else:break
        cx,cy=(px-x0)*W/vw,(py-y0)*H/vh
        if t>=curs[0][0]-.01 and -40<cx<W+40 and -40<cy<H+40:
            o=f.copy();cv2.circle(o,(int(cx),int(cy)),30,(58,150,201),-1,cv2.LINE_AA)
            for c in clicks:
                q=(t-c)/.5
                if 0<=q<1:cv2.circle(o,(int(cx),int(cy)),int(30+34*q),(58,150,201),5,cv2.LINE_AA)
            y1,y2,x1,x2=max(0,int(cy)-80),int(cy)+80,max(0,int(cx)-80),int(cx)+80
            f[y1:y2,x1:x2]=cv2.addWeighted(o[y1:y2,x1:x2],.26,f[y1:y2,x1:x2],.74,0);paste(f,CP,cx-8,cy-4)
    fd=min(1,(n+1)/8,(N-n)/8)
    if fd<1:f=cv2.addWeighted(f,fd,np.full_like(f,(239,247,251)),1-fd,0)
    A.stdin.write(f.tobytes())
    for x,y,p in CAP:
        if x<=t<y:paste(f,p,(W-p.shape[1])/2,H-54-p.shape[0])
    B.stdin.write(f.tobytes())
for q in(A,B):q.stdin.close();assert q.wait()==0
print(s,round(N/F,1),'s')
