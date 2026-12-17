"""Builds the Meme piece set: each piece is a meme cat's face in a ring, with the
piece's shape (from the Staunty set) in a badge so it stays easy to read."""
import base64, io, pathlib
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'public'
FACE = {'K': 'nyan', 'Q': 'polite', 'R': 'bigeyes', 'B': 'polite', 'N': 'bigeyes', 'P': 'oiia'}

def face_uri(name: str) -> str:
    im = Image.open(ROOT / 'cats' / f'{name}.jpg').convert('RGB')
    s = min(im.size)
    im = im.crop(((im.width - s) // 2, (im.height - s) // 2, (im.width + s) // 2, (im.height + s) // 2))
    im = im.resize((128, 128), Image.NEAREST if name == 'nyan' else Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'JPEG', quality=82)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()

def svg_uri(path: pathlib.Path) -> str:
    return 'data:image/svg+xml;base64,' + base64.b64encode(path.read_bytes()).decode()

for side in 'wb':
    for p, name in FACE.items():
        r = 34 if p == 'P' else 42  # pawns are a bit smaller
        ring, edge, badge = ('#f7f3ea', '#3a332c', '#f7f3ea') if side == 'w' else ('#1d1a18', '#000', '#2b2623')
        glyph = svg_uri(ROOT / 'pieces' / 'staunty' / f'{side}{p}.svg')
        cy = 52 if p == 'P' else 48
        svg = f'''<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100">
<defs><clipPath id="c"><circle cx="48" cy="{cy}" r="{r - 5}"/></clipPath></defs>
<circle cx="49" cy="{cy + 2}" r="{r}" fill="rgba(0,0,0,.25)"/>
<circle cx="48" cy="{cy}" r="{r}" fill="{ring}" stroke="{edge}" stroke-width="2.5"/>
<image href="{face_uri(name)}" x="{48 - r + 5}" y="{cy - r + 5}" width="{2 * (r - 5)}" height="{2 * (r - 5)}" clip-path="url(#c)" preserveAspectRatio="xMidYMid slice"/>
{'<circle cx="48" cy="%d" r="%d" fill="rgba(10,10,30,.28)"/>' % (cy, r - 5) if side == 'b' else ''}
<circle cx="76" cy="76" r="21" fill="{badge}" stroke="{edge}" stroke-width="2.5"/>
<image href="{glyph}" x="58" y="58" width="36" height="36"/>
</svg>'''
        (ROOT / 'pieces' / 'meme' / f'{side}{p}.svg').write_text(svg)
print('ok')
