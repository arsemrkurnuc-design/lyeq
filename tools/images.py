"""Kaynak fotoğrafları siyah beyaza çevirir: hareket başına iki kareli bir webp + tek küçük resim atlası."""
import sys, os, json
from PIL import Image, ImageOps, ImageChops, ImageFilter
src = sys.argv[1]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rows = [l.rstrip('\n').split('|') for l in open(f'{root}/src/data/exercises.txt') if l.strip() and l[0] != '#']
T, COLS = 168, 12
MAIN1 = {'plank', 'farmers-walk', 'bike', 'elliptical', 'ab-wheel', 'russian-twist', 'pallof-press'}
# elle düzeltilen küçük resim merkezleri (x, y, ölçek)
FIX = json.load(open(f'{root}/tools/crops.json')) if os.path.exists(f'{root}/tools/crops.json') else {}
atlas = Image.new('L', (COLS * T, -(-len(rows) // COLS) * T))
meta = {}
def tone(im):
    im = ImageOps.autocontrast(im.convert('L'), cutoff=(0.5, 0.4))
    h = im.histogram(); n = sum(h); mean = sum(i * v for i, v in enumerate(h)) / n
    g = 1.0 if mean > 70 else max(0.72, mean / 70)      # yalnızca çok karanlıkları aç
    return im.point([int(255 * (i / 255) ** g) for i in range(256)])
for k, r in enumerate(rows):
    slug, d = r[0], r[1]
    fs = [tone(Image.open(f'{src}/{d}/{j}.jpg')) for j in (0, 1)]
    w, h = fs[0].size
    fs[1] = ImageOps.fit(fs[1], (w, h))
    portrait = h > w
    size = (600, 750) if portrait else (720, 480)
    fr = [ImageOps.fit(f, size, Image.LANCZOS, centering=(.5, .4)) for f in fs]
    if slug in MAIN1: fr.reverse(); fs.reverse()
    sheet = Image.new('L', (size[0], size[1] * 2)); sheet.paste(fr[0], (0, 0)); sheet.paste(fr[1], (0, size[1]))
    sheet.save(f'{root}/public/img/{slug}.webp', quality=60, method=6)
    meta[slug] = 1 if portrait else 0
    # küçük resim: iki kare arasındaki farkın (hareketin) merkezi
    a, b = [f.resize((90, int(90 * h / w))).filter(ImageFilter.GaussianBlur(2)) for f in fs]
    df = ImageChops.difference(a, b); px = df.load(); sx = sy = s = 0
    for y in range(df.height):
        for x in range(df.width):
            v = max(0, px[x, y] - 22); s += v; sx += v * x; sy += v * y
    cx, cy = (sx / s / df.width, sy / s / df.height) if s else (.5, .5)
    cx, cy, z = .5 + (cx - .5) * .8, .5 + (cy - .5) * .8, .86
    if slug in FIX: cx, cy, z = FIX[slug]
    side = min(w, h) * z
    x0 = min(max(cx * w - side / 2, 0), w - side); y0 = min(max(cy * h - side / 2, 0), h - side)
    t = fs[0].crop((int(x0), int(y0), int(x0 + side), int(y0 + side))).resize((T, T), Image.LANCZOS)
    atlas.paste(t, (k % COLS * T, k // COLS * T))
atlas.save(f'{root}/public/img/thumbs.webp', quality=66, method=6)
json.dump({'cols': COLS, 'rows': -(-len(rows) // COLS), 'portrait': [k for k, v in meta.items() if v]}, open(f'{root}/src/data/img.json', 'w'))
print(len(rows), 'portrait', sum(meta.values()))
