"""Builds the Meme piece set: the Staunty pieces (and the cat kings) recoloured.
White becomes Nyan yellow, Black becomes hot magenta: both stand out on pink and navy squares."""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'pieces'
SWAP = {
    'w': {'#f0f0f0': '#ffe14d', '#3c3c3c': '#5c3a00'},
    'b': {'#5f5955': '#d01c7c', '#1e1e1e': '#2a0216'},
}
for side in 'wb':
    for p in 'KQRBNP':
        src = ROOT / ('cat' if p == 'K' else 'staunty') / f'{side}{p}.svg'
        svg = src.read_text()
        for a, b in SWAP[side].items():
            svg = svg.replace(a, b)
        (ROOT / 'meme' / f'{side}{p}.svg').write_text(svg)
print('ok')
