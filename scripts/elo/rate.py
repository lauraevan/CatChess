"""Turns move-quality measurements into a rating, using real chess.com games as the ruler.

  python3 scripts/elo/rate.py <human.jsonl> [cat.json ...]

human.jsonl holds analyze.ts summaries of data/human-<rating>.pgn (one line per rating bucket).
A smooth falling curve is fitted through them: mean loss = c + a * exp(-rating / s), weighted
by each bucket's standard error. A cat's rating is where its own mean loss meets the curve. The
range given is a 68% interval (about ±1 standard error), from the cat's sampling error and the
curve's, by simulation.
"""
import json, math, random, re, sys

def load(path):
    with open(path) as f:
        return [json.loads(l) for l in f if l.strip()]

def bucket(d):
    return int(re.search(r'human-(\d+)', d['file']).group(1))

def fit(points):
    """Weighted least squares for y = c + a exp(-r / s), s by grid search. points: (r, y, sigma)."""
    best = None
    for s in range(150, 3001, 10):
        # linear least squares in (c, a) for this s
        Sw = Sx = Sxx = Sy = Sxy = 0.0
        for r, y, sg in points:
            w, x = 1 / sg ** 2, math.exp(-r / s)
            Sw += w; Sx += w * x; Sxx += w * x * x; Sy += w * y; Sxy += w * x * y
        det = Sw * Sxx - Sx * Sx
        a = (Sw * Sxy - Sx * Sy) / det
        c = (Sy - a * Sx) / Sw
        err = sum(((c + a * math.exp(-r / s)) - y) ** 2 / sg ** 2 for r, y, sg in points)
        if best is None or err < best[0]:
            best = (err, c, a, s)
    return best[1:]

def curve(coef, r):
    c, a, s = coef
    return c + a * math.exp(-r / s)

def invert(coef, loss, lo=0, hi=2200):
    # mean loss falls as rating rises; bisection on the fitted curve
    if loss >= curve(coef, lo): return lo
    if loss <= curve(coef, hi): return hi
    for _ in range(60):
        mid = (lo + hi) / 2
        if curve(coef, mid) > loss: lo = mid
        else: hi = mid
    return (lo + hi) / 2

def fit_humans(humans, jitter=False):
    pts = []
    for d in humans:
        y = d['meanLoss'] + (random.gauss(0, d['meanLossSE']) if jitter else 0)
        pts.append((bucket(d), y, d['meanLossSE']))
    return fit(pts)

def main():
    humans = sorted(load(sys.argv[1]), key=bucket)
    coef = fit_humans(humans)
    print('Human curve (chess.com rapid):')
    for d in humans:
        r = bucket(d)
        print(f'  {r:5}: mean loss {d["meanLoss"]:5.2f} ±{d["meanLossSE"]:.2f}  curve {curve(coef, r):5.2f}'
              f'  blunders {d["blunderPct"]:4}%  mistakes {d["mistakePct"]:4}%  ({d["games"]} games)')
    random.seed(7)
    for path in sys.argv[2:]:
        for d in load(path):
            est = invert(coef, d['meanLoss'])
            sims = sorted(
                invert(fit_humans(humans, True), d['meanLoss'] + random.gauss(0, d['meanLossSE']))
                for _ in range(300)
            )
            lo, hi = sims[int(0.16 * len(sims))], sims[int(0.84 * len(sims))]
            print(f'{d["file"]}: mean loss {d["meanLoss"]:.2f} ±{d["meanLossSE"]:.2f} -> rating {est:.0f}'
                  f'  (68%: {lo:.0f}-{hi:.0f})  blunders {d["blunderPct"]}%  mistakes {d["mistakePct"]}%')

main()
