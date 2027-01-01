"""Maps every word form used in the course to its dictionary form and meaning, so any word can be tapped.
Usage: python3 gloss.py units.json data_dir out.json   (needs: pip install simplemma)"""
import json, re, sys, simplemma
U = json.load(open(sys.argv[1])); D = sys.argv[2]
lem = lambda w: simplemma.lemmatize(w, lang='it', greedy=False).lower()
rows = lambda f: dict(l.rstrip('\n').split('\t') for l in open(f'{D}/{f}') if '\t' in l)
extra, over, both = rows('extra.tsv'), rows('lemma.tsv'), rows('both.tsv')
short = {'lo','la','li','le','gli','un','una','uno','il'}
ent = {}
def add(k, v): ent.setdefault(k, v)
for u in U:
    for l in u['lessons']:
        for w in l['words']:
            it, tr = w['it'].lower().rstrip('!?'), w['tr']
            ps, ts = it.split(', '), tr.split(', ')
            if len(ps) > 1 and len(ps) == len(ts):
                for a, b in zip(ps, ts): add(re.sub(r"^(il|lo|la|i|gli|le|l')\s*", '', a), b)
                continue
            if it not in short: it = re.sub(r"^(?:(?:il|lo|la|i|gli|le|un|una|uno)\s+|l')", '', it)
            if ' ' not in it: add(it, tr)
            elif re.fullmatch(r'\S+(are|ere|ire|arsi|ersi|irsi) (a|di|da)', it): add(it, tr); add(it.split()[0], tr)
for k, v in extra.items(): add(k, v)
ent.update(both)
names = {t['who'].lower() for u in U for t in u['talk']['turns']}
TOK = re.compile(r"[A-Za-zÀ-ÿ]+'?")
out, none = {}, set()
def find(t):
    if t in both: return t, both[t]
    if t in over:
        if not over[t]: return None
        k = over[t]
        if k in ent: return k, ent[k]
        print('no entry for', t, '->', k); return None
    for k in (t, lem(t), t.rstrip("'"), lem(t.rstrip("'"))):
        if k in ent: return k, ent[k]
        if re.search('[aei]re$', k) and k[:-1] + 'si' in ent: return k[:-1] + 'si', ent[k[:-1] + 'si']
    return None
for u in U:
    for s in [x['it'] for l in u['lessons'] for x in l['lines']] + [x['it'] for x in u['talk']['turns']]:
        for m in TOK.finditer(s):
            raw = m.group(0); t = raw.lower()
            cap = raw[0].isupper() and re.search(r"[a-zàèéìòù,] $|[a-z]'$", s[:m.start()])
            if t in out or t in none: continue
            r = find(t)
            if cap and not r: continue
            if r: out[t] = [r[1]] if r[0] == t else [r[1], r[0]]
            else: none.add(t)
json.dump(out, open(sys.argv[3], 'w'), ensure_ascii=False, separators=(',', ':'), sort_keys=True)
print(len(out), 'forms; without meaning:', ' '.join(sorted(none - names)))
