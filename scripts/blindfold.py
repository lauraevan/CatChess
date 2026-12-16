# Makes the blindfolded cat pictures for the Visualization category: python3 scripts/blindfold.py public/cats public/cats
# Draws a cloth blindfold over each cat photo's eyes. Eye points are fractions of the image size.
import math, sys
from PIL import Image, ImageDraw, ImageFilter
SRC = sys.argv[1]; OUT = sys.argv[2]
CATS = {
  'nora': [((0.335, 0.61), (0.725, 0.605))],
  'lance': [((0.35, 0.52), (0.665, 0.49))],
  'eric': [((0.30, 0.47), (0.70, 0.485))],
  'sonny': [((0.325, 0.525), (0.67, 0.55))],
  'babyeric': [((0.215, 0.52), (0.595, 0.485))],
  'sonnyjr-avatar': [((0.385, 0.575), (0.615, 0.575), .6)],
  'hydra-avatar': [((0.415, 0.26), (0.595, 0.26), .55), ((0.13, 0.525), (0.29, 0.52), .45), ((0.77, 0.50), (0.91, 0.50), .4)],
}
RED, DARK, LIGHT = (196, 38, 62), (120, 16, 34), (236, 98, 112)
S = 3  # supersample

def band(img, p1, p2, extk=0.85):
    W, H = img.size
    w, h = W * S, H * S
    x1, y1 = p1[0] * w, p1[1] * h
    x2, y2 = p2[0] * w, p2[1] * h
    d = math.hypot(x2 - x1, y2 - y1)
    ux, uy = (x2 - x1) / d, (y2 - y1) / d
    nx, ny = -uy, ux
    if ny < 0: nx, ny = -nx, -ny  # normal points down
    t = 0.64 * d
    ext = extk * d
    pts = []
    N = 40
    def centre(k):  # k from 0..1 along the band, gently bowed down in the middle
        s = -ext + k * (d + 2 * ext)
        bow = 0.10 * d * (1 - ((s - d / 2) / (d / 2 + ext)) ** 2)
        return x1 + ux * s + nx * bow, y1 + uy * s + ny * bow
    top = [centre(i / N) for i in range(N + 1)]
    edge = lambda c, off: (c[0] + nx * off, c[1] + ny * off)
    upper = [edge(c, -t / 2) for c in top]
    lower = [edge(c, t / 2) for c in top]
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    shadow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).polygon([edge(p, t * .12) for p in upper] + [edge(p, t * .14) for p in lower[::-1]], fill=(0, 0, 0, 120))
    shadow = shadow.filter(ImageFilter.GaussianBlur(t * .12))
    dr = ImageDraw.Draw(layer)
    dr.polygon(upper + lower[::-1], fill=RED + (255,))
    # folds and shading
    for off, col, wd in [(-t * .30, LIGHT + (150,), .07), (-t * .05, DARK + (70,), .05), (t * .22, DARK + (110,), .06), (t * .42, DARK + (150,), .08)]:
        dr.line([edge(c, off) for c in top], fill=col, width=max(2, int(t * wd)), joint='curve')
    # stitched hems
    for off in (-t * .41, t * .39):
        line = [edge(c, off) for c in top]
        for i in range(0, len(line) - 1, 2):
            dr.line([line[i], line[i + 1]], fill=(255, 220, 225, 170), width=max(2, int(t * .03)))
    # knot and tails on the right
    kx, ky = edge(centre(0.86), 0)
    kx = min(kx, w * .96); 
    r = t * .42
    tails = [
        [(kx, ky), (kx + r * 1.6, ky + r * 2.2), (kx + r * 0.8, ky + r * 2.9), (kx - r * .2, ky + r * .6)],
        [(kx, ky), (kx + r * 2.4, ky + r * 1.0), (kx + r * 2.3, ky + r * 1.9), (kx + r * .2, ky + r * .7)],
    ]
    for tl in tails:
        ImageDraw.Draw(shadow).polygon(tl, fill=(0, 0, 0, 80))
        dr.polygon(tl, fill=RED + (255,), outline=DARK + (255,))
        dr.line([tl[0], tl[2]], fill=DARK + (120,), width=max(2, int(t * .05)))
    dr.ellipse([kx - r * .8, ky - r * .7, kx + r * .8, ky + r * .7], fill=RED + (255,), outline=DARK + (255,), width=max(2, int(t * .05)))
    dr.arc([kx - r * .5, ky - r * .45, kx + r * .5, ky + r * .45], 200, 330, fill=LIGHT + (200,), width=max(2, int(t * .05)))
    # outline the band
    dr.line(upper, fill=DARK + (255,), width=max(2, int(t * .04)), joint='curve')
    dr.line(lower, fill=DARK + (255,), width=max(2, int(t * .04)), joint='curve')
    out = Image.alpha_composite(img.convert('RGBA').resize((w, h), Image.LANCZOS), shadow)
    out = Image.alpha_composite(out, layer)
    return out.resize((W, H), Image.LANCZOS)

for name, bands in CATS.items():
    im = Image.open(f'{SRC}/{name}.jpg').convert('RGBA')
    for b in bands:
        im = band(im, *b)
    im.convert('RGB').save(f'{OUT}/{name.replace("-avatar", "")}-blind.jpg', quality=88)
print('ok')
