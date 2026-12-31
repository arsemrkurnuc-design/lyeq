"""Yemek adlarının ve örnek fotoğrafların görsel modeldeki karşılıkları → src/names.bin + src/names.json
Kullanım: python tools/labels.py <model klasörü> <TurkishFoods-25 train.parquet> [önbellek.npz]
Model: onnx-community/siglip2-base-patch16-224-ONNX (Apache-2.0): tokenizer.json→tok.json, text_model_fp16→t16.onnx, vision_model_q4→vq4.onnx
Örnekler: TurkishFoods-25 (Apache-2.0), sınıf başına ortalama. Fotoğrafların kendisi uygulamaya girmez."""
import sys, os, io, json, numpy as np, onnxruntime as ort
from tokenizers import Tokenizer
H = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); M = sys.argv[1]
so = ort.SessionOptions(); so.intra_op_num_threads = os.cpu_count()
cache = {}
if len(sys.argv) > 3 and os.path.exists(sys.argv[3]):
    z = np.load(sys.argv[3], allow_pickle=False); cache = dict(zip(z['k'].tolist(), z['v']))
labels = json.load(open(H + '/data/labels.json')); food = {f['id']: f for f in json.load(open(H + '/src/foods.json'))}
NOT = ['a person', 'a face', 'a hand', 'a cat', 'a dog', 'a car', 'a street', 'a building', 'a room with furniture', 'a computer screen', 'a phone', 'a page of text', 'a landscape', 'the sky', 'a plant', 'shoes', 'clothes', 'an empty table', 'an empty plate', 'a wall', 'a floor', 'a blurry dark picture', 'gym equipment', 'a toy', 'a book', 'a bag']
def prompts(i, n): f = food[i]; return [(f'a photo of {n}, a type of food.', 1), (f'a close-up photo of {n} on a plate.', 1), (f"{f['tr'].split(' / ')[0]} yemeği fotoğrafı", .5), (f"una foto di {f['it'].split(' / ')[0]}, un piatto", .5)]
P = [prompts(i, n) for i, n in labels] + [[(f'a photo of {n}.', 1)] for n in NOT]
need = sorted({t for p in P for t, _ in p} - set(cache)); print(len(need), 'metin hesaplanacak', flush=True)
if need:
    tk = Tokenizer.from_file(M + '/tok.json'); T = ort.InferenceSession(M + '/t16.onnx', so); ids = []
    for s in need:
        x = [i for i in tk.encode(s.lower()).ids if i != 2]; x = (x if x[-1] == 1 else x + [1])[:64]; ids.append(x + [0] * (64 - len(x)))
    for a in range(0, len(ids), 32):
        for t, v in zip(need[a:a + 32], T.run(['pooler_output'], {'input_ids': np.array(ids[a:a + 32], np.int64)})[0]): cache[t] = v / np.linalg.norm(v)
if len(sys.argv) > 3: np.savez(sys.argv[3], k=np.array(list(cache)), v=np.stack(list(cache.values())))
nz = lambda v: v / np.linalg.norm(v)
W = np.stack([nz(sum(w * cache[t] for t, w in p)) for p in P])
# örnek fotoğraf ortalamaları
SRC = {'asure': 'asure', 'baklava': 'baklava', 'biber_dolmasi': 'stuffed-peppers', 'borek': 'borek-with-cheese', 'cig_kofte': 'cig-kofte', 'enginar': 'artichokes-in-olive-oil', 'et_sote': 'beef-saute', 'gozleme': 'gozleme', 'hamsi': 'fried-anchovies', 'hunkar_begendi': 'hunkar-begendi', 'icli_kofte': 'icli-kofte', 'ispanak': 'spinach-stew', 'izmir_kofte': 'izmir-kofte', 'karniyarik': 'karniyarik', 'kebap': 'adana-kebab', 'kisir': 'kisir', 'kuru_fasulye': 'bean-stew', 'lahmacun': 'lahmacun', 'lokum': 'turkish-delight', 'manti': 'manti', 'mucver': 'mucver', 'pirinc_pilavi': 'turkish-rice-pilaf', 'simit': 'simit', 'taze_fasulye': 'green-beans-in-olive-oil', 'yaprak_sarma': 'stuffed-vine-leaves'}
if sys.argv[2].endswith('.npz'): z = np.load(sys.argv[2]); X, y, names = z['X'], z['xl'], z['tn']
else:
    import pyarrow.parquet as pq; from PIL import Image
    t = pq.read_table(sys.argv[2]); names = json.loads(t.schema.metadata[b'huggingface'])['info']['features']['label']['names']; y = np.array(t['label'].to_pylist())
    sel = np.random.default_rng(1).permutation(len(y))[:900]; y = y[sel]; im = t['image'].combine_chunks(); V = ort.InferenceSession(M + '/vq4.onnx', so); X = []
    for i in sel: X.append(nz(V.run(['pooler_output'], {'pixel_values': (np.asarray(Image.open(io.BytesIO(im[int(i)]['bytes'].as_py())).convert('RGB').resize((224, 224), Image.BILINEAR), np.float32) / 127.5 - 1).transpose(2, 0, 1)[None]})[0][0]))
    X = np.stack(X)
Q = [(SRC[str(n)], nz(X[y == k].mean(0))) for k, n in enumerate(names)]
R = np.concatenate([W, np.stack([q for _, q in Q])]).astype(np.float32); s = np.abs(R).max(1) / 127
np.round(R / s[:, None]).astype(np.int8).tofile(H + '/src/names.bin')
json.dump({'food': [i for i, _ in labels], 'not': len(NOT), 'like': [i for i, _ in Q], 'dim': R.shape[1], 's': [float('%.6g' % v) for v in s]}, open(H + '/src/names.json', 'w'), separators=(',', ':'))
print(R.shape, os.path.getsize(H + '/src/names.bin'))
