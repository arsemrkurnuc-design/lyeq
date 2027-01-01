# Tüm cümleleri seslendirir, her birini geri yazdırıp kontrol eder; anlaşılmayanı yeniden dener. Kullanım: tts.py <parça> <parça sayısı> [m]
import json,re,sys,os,hashlib,subprocess,difflib
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig
from faster_whisper import WhisperModel
T='/tmp/claude-0/s/184926294176/scratchpad/';O=T+'tts/out/';os.makedirs(O,exist_ok=True)
k,n=int(sys.argv[1]),int(sys.argv[2]);mode=sys.argv[3] if len(sys.argv)>3 else 'f'
U=json.load(open(T+'units.json'))
FIX="figùrati lasciàtemi pènsaci avvìsami chiàmami làsciami sbrìgati méttiti andiàmoci dìmmela scùsami òccupo càpita evìta órdini lìmiti òspiti sìntomi capìtoli sècoli mùscoli àlberi diffìcili débiti rèdditi gióvani simpàtici uòmini accòrgersi méttersi pèrdersi spégnersi rivòlgersi offèndersi iscrìversi immèrgersi connèttersi prèndersi rèndersi prènderti rivòlgermi connèttermi rispóndermi conóscermi nàpoli ìnstagram accòmodi diméntichi mòdulo sottotìtoli abitùdini".split()
plain=lambda s:s.translate(str.maketrans('àèéìòóù','aeeioou'))
M={plain(w):w for w in FIX};M.update({'nazlı':'nasli','aydın':'aidin','izmir':'ismir','social':'sòscial'})
def say(s):
    s=re.sub(r'\s*\.\.\.\s*(?=\w)',', ',s) if not re.search(r'[A-Z]',s[:1]) else s
    s=s.replace('"masa"','[[mˈasa]]').replace(' - ',' ').replace('"','').replace('«','').replace('»','')
    def f(m):
        w=m.group(0);r=M.get(w.lower());return w if not r else r[0].upper()+r[1:] if w[0].isupper() else r
    s=re.sub(r"[A-Za-zÀ-ÿışğİĞŞ]+",f,s)
    return s if re.search(r'[.!?…]$',s) else s+'.'
MALE=set("Agente Ali Alp Arda Baran Barista Berk Burak Cameriere Can Commesso Conduttore Davide Deniz Direttore Edo Efe Ege Emre Fabio Giorgio Kaan Kaya Kemal Kerem Koray Lorenzo Luca Matteo Mert Narratore Nasreddin Nico Nicola Nonno Okan Onur Ozan Paolo Pietro Prof Ragazzo Responsabile Rıza Sami Serkan Signore Simo Tarık Tolga Tommaso Tuna Umut Vicino Yusuf Guida".split())
jobs={}
for u in U:
    for l in u['lessons']:
        z={'A1':1.25,'A2':1.17,'B1':1.1,'B2':1.03}[u['level']]
        for w in l['words']: jobs.setdefault(('w',w['it']),min(1.2,z+.05))
        for x in l['lines']: jobs.setdefault(('s',x['it']),z)
    for t in u['talk']['turns']: jobs[('m' if t['who'] in MALE else 's',t['it'])]=z
key=lambda j:hashlib.sha1('|'.join(j).encode()).hexdigest()[:14]
if __name__=='__main__':
    L=[j for j in sorted(jobs) if (j[0]=='m')==(mode=='m')][k::n]
    Q,PI=(float(sys.argv[4]),float(sys.argv[5])) if mode=='m' else (1,1)
    v=PiperVoice.load(T+'tts/it_IT-paola-medium.onnx');sr=v.config.sample_rate;w=WhisperModel(T+'tts/w',device='cpu',compute_type='int8',cpu_threads=1)
    ph=lambda s:re.sub(r"[^\w]|[ˈˌːʲʷ]",'',''.join(sum(v.phonemize(s),[]))).replace('ɪ','i').replace('ʊ','u').replace('ɛ','e').replace('ɔ','o').replace('ɾ','r')
    def trim(a):
        e=np.sqrt(np.convolve(a**2,np.ones(220)/220,'same'));i=np.where(e>.012)[0]
        return a if not len(i) else a[max(0,i[0]-int(.03*sr)):i[-1]+int(.09*sr)]
    def level(a):
        e=a[abs(a)>.02];g=.11/max(1e-4,np.sqrt((e**2).mean())) if len(e) else 1;a=a*min(g,6);a=np.tanh(a/.95)*.95
        f=int(.012*sr);a[:f]*=np.linspace(0,1,f);a[-f:]*=np.linspace(1,0,f);return a
    for c,j in enumerate(L):
        p=O+key(j)
        if os.path.exists(p+'.json'): continue
        t=say(j[1]);best=(-1,)
        for r,(ns,nw) in enumerate([(.5,.333),(.35,.2),(.6,.5),(.2,.1),(.667,.8)]):
            a=np.concatenate([x.audio_float_array for x in v.synthesize(t,SynthesisConfig(noise_scale=ns,noise_w_scale=nw,length_scale=Q*jobs[j]))])
            if mode=='m':
                o=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-af',f'asetrate={int(sr*Q)},aresample={sr},rubberband=pitch={PI}:formant=preserved:pitchq=quality','-f','f32le','-'],input=a.astype('float32').tobytes(),capture_output=True).stdout;a=np.frombuffer(o,'float32').copy()
            a=level(trim(a));x=np.interp(np.arange(0,len(a),sr/16000),np.arange(len(a)),a).astype('float32');x=np.concatenate([np.zeros(4000,'float32'),x,np.zeros(8000,'float32')])
            h=' '.join(z.text for z in w.transcribe(x,language='it',beam_size=3,condition_on_previous_text=False)[0]);s=difflib.SequenceMatcher(None,ph(t.replace('[[mˈasa]]','masa')),ph(h)).ratio()
            if s>best[0]: best=(s,a,h,r)
            if s>=.94: break
        (best[1]*32767).astype('int16').tofile(p+'.raw');json.dump({'j':j,'s':round(best[0],3),'h':best[2],'r':best[3],'d':round(len(best[1])/sr,2)},open(p+'.json','w'),ensure_ascii=False)
