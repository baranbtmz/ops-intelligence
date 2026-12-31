import cv2,json,sys,subprocess,numpy as np,os,re
R=sys.argv[1];sys.argv=['x',R,'none'];here=os.path.dirname(os.path.abspath(__file__))
src=open(here+'/edit.py').read();exec(src[src.index('from PIL'):src.index('beats=')].split('R,s=')[0]);W,H=1920,1080;FONT=os.environ['CFONT']
exec('def paste'+src.split('def paste')[1].split('CAP=[')[0])
caps=json.load(open(R+'/caps.json'));C=[(a,b,cap_png(t,1700 if 9<=a<19.5 else 1150)) for a,b,t in caps]
def pos(a,c):
    if 52<=a<66 or 121<=a<128:return 60,56
    return (W-c.shape[1])/2,H-(20 if 9<=a<19.5 else 54)-c.shape[0]
def srt(caps,p):
    f=lambda t:'%02d:%02d:%02d,%03d'%(t//3600,t//60%60,t%60,round(t*1000)%1000)
    def two(t):
        if len(t)<=42:return t
        w=t.split();i=min(range(1,len(w)),key=lambda i:abs(len(' '.join(w[:i]))-len(' '.join(w[i:]))));return ' '.join(w[:i])+'\n'+' '.join(w[i:])
    open(p,'w').write('\n'.join(f'{i+1}\n{f(a)} --> {f(b)}\n{two(t)}\n' for i,(a,b,t) in enumerate(caps)))
if __name__=='__main__':
    srt(caps,R+'/promo.srt');E=['-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-vf','scale=out_color_matrix=bt709','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','aac','-b:a','256k','-ar','48000','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-movflags','+faststart','-t','140']
    p=[subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','bgr24','-s','1920x1080','-r','30','-i','-','-i',R+'/mix.wav',*E,f'{R}/{n}.mp4'],stdin=subprocess.PIPE) for n in('promo-v2','promo-cc-v2')]
    for n in range(4200):
        f=cv2.imread(f'{R}/f2/{n:05d}.jpg');p[0].stdin.write(f.tobytes());t=n/30
        for a,b,c in C:
            if a<=t<b:paste(f,c,*pos(a,c))
        p[1].stdin.write(f.tobytes())
    for q in p:q.stdin.close();print(q.wait())
