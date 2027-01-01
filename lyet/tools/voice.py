"""Hazır ses parçalarını ünite dosyalarına toplar: public/audio/NN-karma.bin ve src/audio.json. Kullanım: voice.py <units.json> <out klasörü>"""
import json,sys,os,subprocess,hashlib,glob
from concurrent.futures import ThreadPoolExecutor
U=json.load(open(sys.argv[1]));O=sys.argv[2];H=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src=open(H+'/tools/tts.py').read();i=src.index('MALE=');exec(src[i:src.index('\n',i)])
def mp3(k):
    p=f'{O}/{k}'
    if not os.path.exists(p+'.mp3'): subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar','22050','-ac','1','-i',p+'.raw','-c:a','libmp3lame','-b:a','32k','-write_xing','0','-id3v2_version','0','-map_metadata','-1',p+'.mp3'],check=True)
    return open(p+'.mp3','rb').read()
key=lambda v,t:hashlib.sha1(f'{v}|{t}'.encode()).hexdigest()[:14]
ix={};miss=0;tot=0
for f in glob.glob(H+'/public/audio/*'): os.remove(f)
for u in U:
    ks=[]
    for l in u['lessons']: ks+=[key('w',w['it']) for w in l['words']]+[key('s',x['it']) for x in l['lines']]
    ks+=[key('m' if t['who'] in MALE else 's',t['it']) for t in u['talk']['turns']]
    have=[os.path.exists(f'{O}/{k}.json') for k in ks];miss+=have.count(False)
    with ThreadPoolExecutor(4) as e: bs=list(e.map(lambda a:mp3(a[0]) if a[1] else b'',zip(ks,have)))
    b=b''.join(bs);tot+=len(b);f=f"{u['n']:02d}-{hashlib.sha1(b).hexdigest()[:8]}.bin";open(f'{H}/public/audio/{f}','wb').write(b);ix[u['n']]={'f':f,'n':[len(x) for x in bs]}
json.dump(ix,open(H+'/src/audio.json','w'),separators=(',',':'));print(len(ix),'ünite',round(tot/1e6,1),'MB, eksik',miss)
