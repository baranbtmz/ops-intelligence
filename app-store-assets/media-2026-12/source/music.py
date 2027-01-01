"""An original soft bed for the promo: slow chords, a few plucked notes, a wide tail. No samples, no licence needed."""
import numpy as np,soundfile as sf,sys
sr=48000;D=140;n=sr*D;t=np.arange(n)/sr;rng=np.random.default_rng(7);L=np.zeros(n);R=np.zeros(n)
f=lambda m:440*2**((m-69)/12)
ch=[[38,57,62,66,69,73],[35,54,62,66,69,74],[43,55,59,62,66,69],[45,57,62,64,69,71]];bar=6.0
def add(sig,st,pan,g):
    i=int(st*sr);m=min(len(sig),n-i)
    if m<=0:return
    L[i:i+m]+=sig[:m]*g*np.cos(pan*np.pi/2);R[i:i+m]+=sig[:m]*g*np.sin(pan*np.pi/2)
for b in range(int(D/bar)+1):
    c=ch[b%4];st=b*bar;d=bar+3.5;x=np.arange(int(d*sr))/sr;env=np.minimum(1,x/2.2)*np.clip((d-x)/3.4,0,1)**1.3
    for j,m in enumerate(c):
        s=sum(np.sin(2*np.pi*f(m)*(1+k*.0009)*x+rng.random()*6)*(1 if k==0 else .55) for k in(-1,0,1));s+=.22*np.sin(4*np.pi*f(m)*x)
        add(s*env*(1+.06*np.sin(2*np.pi*.17*x+j)),st,.2+.12*j,.030 if j else .05)
    if 1<=b<22:
        for k,(o,pos) in enumerate(zip(rng.permutation(c[2:]),[0,1.5,3,4.5])):
            if rng.random()<.85:
                x=np.arange(int(2.8*sr))/sr;m=o+12;p=np.exp(-x*2.3)*(np.sin(2*np.pi*f(m)*x)+.35*np.exp(-x*5)*np.sin(4*np.pi*f(m)*x)+.12*np.exp(-x*9)*np.sin(6*np.pi*f(m)*x));p[:240]*=np.linspace(0,1,240);add(p,st+pos,.3+.4*rng.random(),.055)
k=int(2.6*sr);e=np.exp(-np.arange(k)/sr*2.2)
def rev(x,seed):
    h=np.random.default_rng(seed).normal(size=k)*e;h=np.convolve(h,np.ones(14)/14,'same');h/=np.sqrt((h**2).sum());N=n+k;return np.fft.irfft(np.fft.rfft(x,N)*np.fft.rfft(h,N),N)[:n]
L,R=L+.45*rev(L,1),R+.45*rev(R,2);a=np.stack([L,R],1);a*=(np.minimum(1,t/2.5)*np.clip((D-t)/4.5,0,1))[:,None];a/=abs(a).max()*1.15
sf.write(sys.argv[1],a,sr)
