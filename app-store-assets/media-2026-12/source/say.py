"""lines.json [{id,text,speed?}] -> wav per line. python say.py lines.json outdir voice"""
import sys,json,os,re,numpy as np,onnxruntime as ort,soundfile as sf
from kokoro_onnx.tokenizer import Tokenizer
B=os.path.dirname(os.path.abspath(__file__))+'/k/'
vocab=json.load(open(B+'tokenizer.json'))['model']['vocab']
V=np.fromfile(B+f'voices/{sys.argv[3]}.bin',dtype=np.float32).reshape(-1,1,256)
s=ort.InferenceSession(B+'onnx/model.onnx',providers=['CPUExecutionProvider']); tk=Tokenizer()
def say(t,sp):
    ph=tk.phonemize(t,'en-us'); ids=[vocab[c] for c in ph if c in vocab][:508]
    a=s.run(None,{'input_ids':np.array([[0]+ids+[0]],dtype=np.int64),'style':V[len(ids)],'speed':np.array([sp],dtype=np.float32)})[0].reshape(-1)
    nz=np.where(abs(a)>.01)[0]; return a[max(0,nz[0]-1200):nz[-1]+2400],ph
os.makedirs(sys.argv[2],exist_ok=True)
for l in json.load(open(sys.argv[1])):
    a,ph=say(l.get('say',l['text']),l.get('speed',.95)); sf.write(f"{sys.argv[2]}/{l['id']}.wav",a,24000); print(l['id'],round(len(a)/24000,2),ph[:90],flush=True)
