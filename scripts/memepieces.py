"""Builds the Meme piece set: the Staunty pieces (and the cat kings) recoloured with gradients.
White is a sunny yellow-to-orange, Black a hot magenta-to-violet: both stand out on pink and navy squares."""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'pieces'
SWAP = {
    'w': {'#f0f0f0': 'url(#mg)', '#3c3c3c': '#5c3a00'},
    'b': {'#5f5955': 'url(#mg)', '#1e1e1e': '#2a0216'},
}
GRAD = {
    'w': [('0', '#fff7a8'), ('.45', '#ffd93d'), ('1', '#ff9a1f')],
    'b': [('0', '#ff5fb8'), ('.5', '#d01c7c'), ('1', '#7a1bd1')],
}
for side in 'wb':
    for p in 'KQRBNP':
        src = ROOT / ('cat' if p == 'K' else 'staunty') / f'{side}{p}.svg'
        svg = src.read_text()
        for a, b in SWAP[side].items():
            svg = svg.replace(a, b)
        stops = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in GRAD[side])
        defs = f'<defs><linearGradient id="mg" x1="0" y1="0" x2="0" y2="1">{stops}</linearGradient></defs>'
        svg = re.sub(r'(<svg[^>]*>)', lambda m: m.group(1) + defs, svg, count=1)
        (ROOT / 'meme' / f'{side}{p}.svg').write_text(svg)
print('ok')
