"""Turns move-quality measurements into a rating, using real chess.com games as the ruler.

  python3 scripts/elo/rate.py <human.jsonl> [cat.json ...]

human.jsonl holds analyze.ts summaries of data/human-<rating>.pgn (one line per rating bucket).
A smooth curve is fitted through them: log(mean loss per move) as a quadratic in rating, weighted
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
    """Weighted least squares for y = a + b x + c x^2. points: (x, y, sigma)."""
    S = [[0.0] * 3 for _ in range(3)]
    v = [0.0] * 3
    for x, y, s in points:
        w = 1 / s ** 2
        f = [1, x, x * x]
        for i in range(3):
            v[i] += w * f[i] * y
            for j in range(3):
                S[i][j] += w * f[i] * f[j]
    # solve 3x3 by Gaussian elimination
    A = [row[:] + [v[i]] for i, row in enumerate(S)]
    for i in range(3):
        p = max(range(i, 3), key=lambda r: abs(A[r][i]))
        A[i], A[p] = A[p], A[i]
        for r in range(3):
            if r != i:
                k = A[r][i] / A[i][i]
                A[r] = [a - k * b for a, b in zip(A[r], A[i])]
    return [A[i][3] / A[i][i] for i in range(3)]

def curve(coef, r):
    x = (r - 800) / 1000
    return math.exp(coef[0] + coef[1] * x + coef[2] * x * x)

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
        pts.append(((bucket(d) - 800) / 1000, math.log(y), d['meanLossSE'] / d['meanLoss']))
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
                for _ in range(2000)
            )
            lo, hi = sims[int(0.16 * len(sims))], sims[int(0.84 * len(sims))]
            print(f'{d["file"]}: mean loss {d["meanLoss"]:.2f} ±{d["meanLossSE"]:.2f} -> rating {est:.0f}'
                  f'  (68%: {lo:.0f}-{hi:.0f})  blunders {d["blunderPct"]}%  mistakes {d["mistakePct"]}%')

main()
