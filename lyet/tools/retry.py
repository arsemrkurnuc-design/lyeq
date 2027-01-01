# Zayıf kliplere ikinci tur: kelimeyi cümle sonunda söyletip kesmek de denenir; puan "La parola è ..." bağlamında da ölçülür
import sys,json,glob,os,re,difflib
part=int(sys.argv[1]);sys.argv=['x','0','1']
S='/tmp/claude-0/s/184926294176/scratchpad/';src=open(S+'tools/tts.py').read().replace("    for c,j in enumerate(L):","    L=[]\n    for c,j in enumerate(L):");exec(src)
N=S+'tts/new/';os.makedirs(N,exist_ok=True)
def synth(t,ns,nw,z): return np.concatenate([x.audio_float_array for x in v.synthesize(t,SynthesisConfig(noise_scale=ns,noise_w_scale=nw,length_scale=z))])
def cut(a):
    e=np.sqrt(np.convolve(a**2,np.ones(441)/441,'same'))<.01;best=(0,0);i=0
    while i<len(e):
        if e[i]:
            b=i
            while i<len(e) and e[i]: i+=1
            if b>.3*sr and i<len(e)-.15*sr and i-b>=best[0]: best=(i-b,i)
        else: i+=1
    return a[max(0,best[1]-int(.03*sr)):] if best[0]>.07*sr else None
def hear(a):
    x=np.interp(np.arange(0,len(a),sr/16000),np.arange(len(a)),a).astype('float32');x=np.concatenate([np.zeros(4000,'float32'),x,np.zeros(8000,'float32')])
    return ' '.join(z.text for z in w.transcribe(x,language='it',beam_size=3,condition_on_previous_text=False)[0])
sim=lambda a,b:difflib.SequenceMatcher(None,ph(a),ph(b)).ratio()
CAR=level(trim(synth('La parola giusta è.',.4,.25,1.15)))
def score(a,t,word):
    if not word: h=hear(a);return sim(t,h),h
    g=hear(np.concatenate([CAR,np.zeros(int(.3*sr)),a]));h='';s=0;m=re.sub(r'^.*?giust\w*[\s,.:;…]*(è|e\'|e)?[\s,.:;…"«]*','',g,flags=re.I);return max(s,sim(t,m)),f'{h} | {m}'
W=[f for q,f in sorted((json.load(open(f))['s'],f) for f in glob.glob(O+'*.json')) if q<.86][part::4]
for f in W:
    d=json.load(open(f));j=tuple(d['j']);p=N+os.path.basename(f)[:-5]
    if os.path.exists(p+'.json') or j[0]=='m': continue
    word=j[0]=='w';t=say(j[1]);z=jobs[j];old=np.fromfile(f[:-4]+'raw','int16')/32767.;s,h=score(old,t,word);best=(s,old,h,'eski')
    if s<.94:
        for ns,nw,how in [(.4,.25,'c'),(.5,.3,'i'),(.6,.4,'c'),(.3,.15,'c'),(.25,.1,'i'),(.667,.6,'c'),(.5,.5,'i'),(.45,.35,'c')]:
            if how=='c': a=cut(synth('Ripeti con me: '+(t[0].lower()+t[1:] if word else t) if word else 'Allora. '+t,ns,nw,z))
            else: a=synth(t,ns,nw,z*(1.1 if word else 1.06))
            if a is None or len(a)<.12*sr: continue
            a=level(trim(a));s,h=score(a,t,word)
            if s>best[0]+.02: best=(s,a,h,how)
            if s>=.94: break
    (best[1]*32767).astype('int16').tofile(p+'.raw');json.dump({'j':j,'s':round(best[0],3),'h':best[2],'r':best[3],'d':round(len(best[1])/sr,2),'o':d['s']},open(p+'.json','w'),ensure_ascii=False)
