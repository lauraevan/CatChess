# Makes the Visualization pictures of each cat, in four steps like a person getting ready to play blind:
#   -wink  (one eye shut)   -peek (a paw over one eye)   -half (blindfold half on)   -blind (blindfold on)
# Run: python3 scripts/visfaces.py public/cats public/cats
import math, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageStat

SRC, OUT = sys.argv[1], sys.argv[2]
# Eyes (left, right) as fractions of the picture, and how far the blindfold reaches past them.
CATS = {
    'nora': [((0.335, 0.61), (0.725, 0.605), .85)],
    'lance': [((0.35, 0.52), (0.665, 0.49), .85)],
    'eric': [((0.30, 0.47), (0.70, 0.485), .85)],
    'sonny': [((0.325, 0.525), (0.67, 0.55), .85)],
    'babyeric': [((0.215, 0.52), (0.595, 0.485), .85)],
    'sonnyjr-avatar': [((0.385, 0.575), (0.615, 0.575), .6)],
    'hydra-avatar': [((0.415, 0.26), (0.595, 0.26), .55), ((0.13, 0.525), (0.29, 0.52), .45), ((0.77, 0.50), (0.91, 0.50), .4)],
}
RED, DARK, LIGHT = (196, 38, 62), (120, 16, 34), (236, 98, 112)
S = 3  # drawn 3x larger, then shrunk, for smooth edges


class Face:
    """One head: eye points in supersampled pixels, and handy directions."""

    def __init__(self, w, h, p1, p2, extk):
        self.e1 = (p1[0] * w, p1[1] * h)
        self.e2 = (p2[0] * w, p2[1] * h)
        self.d = math.hypot(self.e2[0] - self.e1[0], self.e2[1] - self.e1[1])
        self.u = ((self.e2[0] - self.e1[0]) / self.d, (self.e2[1] - self.e1[1]) / self.d)
        n = (-self.u[1], self.u[0])
        self.n = n if n[1] >= 0 else (-n[0], -n[1])  # points down the face
        self.ext = extk * self.d
        self.angle = math.degrees(math.atan2(self.u[1], self.u[0]))

    def at(self, s, off=0.0, base=None):
        bx, by = base or self.e1
        return (bx + self.u[0] * s + self.n[0] * off, by + self.u[1] * s + self.n[1] * off)


def fur_colour(img, f):
    """The fur colour on the forehead, between and above the eyes."""
    cx, cy = f.at(f.d / 2, -f.d * .45)
    r = f.d * .18
    box = img.crop((int(cx - r), int(cy - r), int(cx + r), int(cy + r)))
    return tuple(int(v) for v in ImageStat.Stat(box.convert('RGB')).median)


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


# ---------- the blindfold ----------
def band_shape(f, a0, a1, tilt=0.0, t_k=.64, bow_k=.10):
    """Upper and lower edges of a cloth band running from s=a0 to s=a1 along the eye line, optionally tilted."""
    t = t_k * f.d
    pts = []
    N = 40
    for i in range(N + 1):
        s = a0 + (a1 - a0) * i / N
        mid = (a0 + a1) / 2
        half = max(1e-6, (a1 - a0) / 2)
        bow = bow_k * f.d * (1 - ((s - mid) / half) ** 2)
        pts.append(f.at(s, bow + tilt * (s - f.d / 2)))
    upper = [(x - f.n[0] * t / 2, y - f.n[1] * t / 2) for x, y in pts]
    lower = [(x + f.n[0] * t / 2, y + f.n[1] * t / 2) for x, y in pts]
    return pts, upper, lower, t


def draw_band(layer, shadow, f, a0, a1, tilt=0.0, knot=True):
    centre, upper, lower, t = band_shape(f, a0, a1, tilt)
    dr = ImageDraw.Draw(layer)
    sd = ImageDraw.Draw(shadow)
    sd.polygon([(x + f.n[0] * t * .12, y + f.n[1] * t * .12) for x, y in upper] + [(x + f.n[0] * t * .14, y + f.n[1] * t * .14) for x, y in lower[::-1]], fill=(0, 0, 0, 120))
    dr.polygon(upper + lower[::-1], fill=RED + (255,))
    off = lambda pts, o: [(x + f.n[0] * o, y + f.n[1] * o) for x, y in pts]
    for o, col, wd in [(-t * .30, LIGHT + (150,), .07), (-t * .05, DARK + (70,), .05), (t * .22, DARK + (110,), .06), (t * .42, DARK + (150,), .08)]:
        dr.line(off(centre, o), fill=col, width=max(2, int(t * wd)), joint='curve')
    for o in (-t * .41, t * .39):
        line = off(centre, o)
        for i in range(0, len(line) - 1, 2):
            dr.line([line[i], line[i + 1]], fill=(255, 220, 225, 170), width=max(2, int(t * .03)))
    dr.line(upper, fill=DARK + (255,), width=max(2, int(t * .04)), joint='curve')
    dr.line(lower, fill=DARK + (255,), width=max(2, int(t * .04)), joint='curve')
    if knot:
        kx, ky = centre[int(len(centre) * .86)]
        r = t * .42
        tails = [
            [(kx, ky), (kx + r * 1.6, ky + r * 2.2), (kx + r * 0.8, ky + r * 2.9), (kx - r * .2, ky + r * .6)],
            [(kx, ky), (kx + r * 2.4, ky + r * 1.0), (kx + r * 2.3, ky + r * 1.9), (kx + r * .2, ky + r * .7)],
        ]
        for tl in tails:
            sd.polygon(tl, fill=(0, 0, 0, 80))
            dr.polygon(tl, fill=RED + (255,), outline=DARK + (255,))
            dr.line([tl[0], tl[2]], fill=DARK + (120,), width=max(2, int(t * .05)))
        dr.ellipse([kx - r * .8, ky - r * .7, kx + r * .8, ky + r * .7], fill=RED + (255,), outline=DARK + (255,), width=max(2, int(t * .05)))
        dr.arc([kx - r * .5, ky - r * .45, kx + r * .5, ky + r * .45], 200, 330, fill=LIGHT + (200,), width=max(2, int(t * .05)))
    return centre, t


# ---------- a paw ----------
def draw_paw(layer, shadow, f, cx, cy, size, fur, angle_deg, arm_to):
    """A cat's paw seen from the back (fur side), toes up, with its arm running down to arm_to."""
    dr = ImageDraw.Draw(layer)
    sd = ImageDraw.Draw(shadow)
    edge = shade(fur, .55)
    # arm
    ax, ay = arm_to
    vx, vy = cx - ax, cy - ay
    L = math.hypot(vx, vy)
    px, py = -vy / L, vx / L
    wa = size * .44
    arm = [(ax + px * wa * 1.35, ay + py * wa * 1.35), (cx + px * wa, cy + py * wa), (cx - px * wa, cy - py * wa), (ax - px * wa * 1.35, ay - py * wa * 1.35)]
    sd.polygon([(x + size * .08, y + size * .1) for x, y in arm], fill=(0, 0, 0, 90))
    dr.polygon(arm, fill=fur + (255,))
    dr.line([arm[0], arm[1]], fill=edge + (255,), width=max(2, int(size * .05)))
    dr.line([arm[2], arm[3]], fill=edge + (255,), width=max(2, int(size * .05)))
    # palm and toes, along the paw's own direction (towards the head)
    ux, uy = vx / L, vy / L
    def P(a, b):  # a: along the paw (towards toes), b: across it
        return (cx + ux * a + px * b, cy + uy * a + py * b)
    palm_r = size * .5
    sd.ellipse([cx - palm_r + size * .08, cy - palm_r + size * .1, cx + palm_r + size * .08, cy + palm_r + size * .1], fill=(0, 0, 0, 90))
    toes = [(-.62, .30), (-.22, .55), (.22, .55), (.62, .30)]
    for b, a in toes:
        tx, ty = P(size * (.25 + a * .55), size * b * .75)
        tr = size * .26
        sd.ellipse([tx - tr + size * .08, ty - tr + size * .1, tx + tr + size * .08, ty + tr + size * .1], fill=(0, 0, 0, 90))
    dr.ellipse([cx - palm_r, cy - palm_r, cx + palm_r, cy + palm_r], fill=fur + (255,), outline=edge + (255,), width=max(2, int(size * .05)))
    for b, a in toes:
        tx, ty = P(size * (.25 + a * .55), size * b * .75)
        tr = size * .26
        dr.ellipse([tx - tr, ty - tr, tx + tr, ty + tr], fill=fur + (255,), outline=edge + (255,), width=max(2, int(size * .05)))
    # cover the inner outlines where toes meet the palm, then draw the creases
    dr.ellipse([cx - palm_r * .8, cy - palm_r * .8, cx + palm_r * .8, cy + palm_r * .8], fill=fur + (255,))
    for b in (-.42, 0, .42):
        a1, a2 = P(size * .05, size * b * .75), P(size * .45, size * b * .75)
        dr.line([a1, a2], fill=edge + (200,), width=max(2, int(size * .045)))
    # a soft shine
    hx, hy = P(size * .1, -size * .22)
    dr.ellipse([hx - size * .14, hy - size * .1, hx + size * .14, hy + size * .1], fill=(255, 255, 255, 60))


# ---------- a wink ----------
def close_eye(base, f, eye):
    """Paints fur over an open eye and draws a shut eye on it."""
    ex, ey = eye
    r = f.d * .34
    # A drawn eyelid in the fur colour round the eye, with a little of the real fur texture on it.
    ring = base.crop((int(ex - r * 1.5), int(ey - r * 1.5), int(ex + r * 1.5), int(ey + r * 1.5))).convert('RGB')
    rm = Image.new('L', ring.size, 0)
    ImageDraw.Draw(rm).ellipse([0, 0, ring.size[0], ring.size[1]], fill=255)
    ImageDraw.Draw(rm).ellipse([r * .45, r * .45, ring.size[0] - r * .45, ring.size[1] - r * .45], fill=0)
    col = tuple(int(v) for v in ImageStat.Stat(ring, rm).median)
    size = (int(r * 2.2), int(r * 1.9))
    lid = Image.new('RGB', size, col)
    tex = base.crop((int(ex - r * 1.1), int(ey - r * 3.2), int(ex - r * 1.1) + size[0], int(ey - r * 3.2) + size[1])).convert('RGB')
    lid = Image.blend(lid, tex, .6)
    shine = Image.linear_gradient('L').resize(size).point(lambda v: int(70 - v * .5))  # lighter at the top
    lid = Image.composite(Image.new('RGB', size, (255, 255, 255)), lid, shine.point(lambda v: max(0, v) // 3))
    mask = Image.new('L', size, 0)
    ImageDraw.Draw(mask).ellipse([0, 0, size[0] - 1, size[1] - 1], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(r * .16))
    base.paste(lid, (int(ex - size[0] / 2), int(ey - size[1] / 2)), mask)
    dr = ImageDraw.Draw(base)
    lw = max(4, int(f.d * .06))
    ink = (25, 20, 16, 255)
    box = [ex - r * .85, ey - r * .35, ex + r * .85, ey + r * .55]
    dr.arc(box, 195, 345, fill=ink, width=lw)
    for ang in (205, 225):
        t = math.radians(ang)
        x0, y0 = (box[0] + box[2]) / 2 + (box[2] - box[0]) / 2 * math.cos(t), (box[1] + box[3]) / 2 + (box[3] - box[1]) / 2 * math.sin(t)
        dr.line([(x0, y0), (x0 - r * .25, y0 - r * .2)], fill=ink, width=max(3, lw * 2 // 3))


def stage(name, faces, kind):
    im0 = Image.open(f'{SRC}/{name}.jpg').convert('RGBA')
    W, H = im0.size
    w, h = W * S, H * S
    base = im0.resize((w, h), Image.LANCZOS)
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    shadow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for p1, p2, extk in faces:
        f = Face(w, h, p1, p2, extk)
        fur = fur_colour(base, f)
        if kind == 'wink':
            close_eye(base, f, f.e2)
        elif kind == 'peek':
            # a paw over the left eye, the right eye peeks out
            cx, cy = f.at(-f.d * .02, -f.d * .05)
            draw_paw(layer, shadow, f, cx, cy, f.d * .72, fur, 0, f.at(-f.d * .35, f.d * 2.2))
        elif kind == 'half':
            # blindfold over the left eye, lifted off the right one by a paw
            centre, t = draw_band(layer, shadow, f, -f.ext, f.d + f.ext * .6, tilt=-.3, knot=False)
            hx, hy = f.at(f.d * 1.12, -f.d * .62)
            draw_paw(layer, shadow, f, hx, hy, f.d * .42, fur, 0, f.at(f.d * 1.6, f.d * 1.6))
        elif kind == 'blind':
            draw_band(layer, shadow, f, -f.ext, f.d + f.ext)
    shadow = shadow.filter(ImageFilter.GaussianBlur(w * .006))
    out = Image.alpha_composite(base, shadow)
    out = Image.alpha_composite(out, layer)
    out = out.resize((W, H), Image.LANCZOS).convert('RGB')
    if kind != 'blind':
        out = out.resize((min(W, 360), min(H, 360)), Image.LANCZOS)
    out.save(f'{OUT}/{name.replace("-avatar", "")}-{kind}.jpg', quality=86)


for name, faces in CATS.items():
    for kind in ('wink', 'peek', 'half', 'blind'):
        stage(name, faces, kind)
print('ok')
