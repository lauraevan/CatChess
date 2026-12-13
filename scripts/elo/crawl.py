"""Collects real chess.com rapid games between players near each target rating.

Walks from player to player through public game archives (api.chess.com, no key needed):
first down the rating ladder to each target, then sideways among players near it.
Writes data/human-<rating>.pgn. Usage: [TARGETS=200,300,...] python3 scripts/elo/crawl.py [games per rating]
"""
import json, os, random, sys, time, urllib.request, urllib.error

TARGETS = [int(t) for t in os.environ['TARGETS'].split(',')] if os.environ.get('TARGETS') else [300, 550, 800, 1039, 1320]
BAND = 60          # both players within ±BAND of the target
WANT = int(sys.argv[1]) if len(sys.argv) > 1 else 120
UA = {'User-Agent': 'cat-chess-calibration/1.0'}
OUT = os.path.join(os.path.dirname(__file__), 'data')
os.makedirs(OUT, exist_ok=True)

def get(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (404, 410): return None
            time.sleep(2 ** i)
        except Exception:
            time.sleep(2 ** i)
    return None

def recent_games(user, months=2):
    arch = get(f'https://api.chess.com/pub/player/{user}/games/archives')
    if not arch or not arch.get('archives'): return []
    games = []
    for url in arch['archives'][-months:]:
        d = get(url)
        if d: games += d.get('games', [])
    return [g for g in games if g.get('rules') == 'chess' and g.get('time_class') == 'rapid' and g.get('rated') and 'pgn' in g]

def ratings(g):
    return g['white'].get('rating', 0), g['black'].get('rating', 0)

def plies(pgn):
    moves = pgn.split('\n\n', 1)[-1]
    return sum(1 for t in moves.split() if t and not t[0].isdigit() and not t.startswith('{') and t not in ('1-0', '0-1', '1/2-1/2', '*'))

random.seed(1)
user = sys.argv[2] if len(sys.argv) > 2 else 'erik'
for target in sorted(TARGETS, reverse=True):
    # 1. Walk down (or up) until we stand on a player near the target.
    for hop in range(60):
        gs = recent_games(user)
        opps = []
        for g in gs:
            me = 'white' if g['white']['username'].lower() == user.lower() else 'black'
            them = 'black' if me == 'white' else 'white'
            opps.append((g[them].get('rating', 0), g[them]['username']))
        if not opps: break
        mine = sorted(r for r, _ in opps)[len(opps) // 2]  # opponents' median ≈ this player's level
        if abs(mine - target) <= BAND: break
        below = [o for o in opps if (o[0] < mine) == (target < mine)]
        nxt = min(below, key=lambda o: abs(o[0] - target)) if below else random.choice(opps)
        user = nxt[1]
    print(f'{target}: reached {user} (~{mine}) after {hop} hops', flush=True)
    # 2. Wander among players near the target, keeping games where both sides are in the band.
    seen_games, seen_users, queue, kept = set(), set(), [user], []
    while queue and len(kept) < WANT and len(seen_users) < 400:
        u = queue.pop(random.randrange(len(queue)))
        if u.lower() in seen_users: continue
        seen_users.add(u.lower())
        per_user = 0
        for g in recent_games(u, months=1):
            w, b = ratings(g)
            for side in ('white', 'black'):
                r = g[side].get('rating', 0)
                if abs(r - target) <= BAND * 2 and g[side]['username'].lower() not in seen_users:
                    queue.append(g[side]['username'])
            if g['url'] in seen_games or abs(w - target) > BAND or abs(b - target) > BAND: continue
            if plies(g['pgn']) < 20 or per_user >= 4: continue  # skip very short games; spread over many players
            seen_games.add(g['url']); kept.append(g['pgn']); per_user += 1
        print(f'  {target}: {len(kept)} games from {len(seen_users)} players', flush=True)
    with open(os.path.join(OUT, f'human-{target}.pgn'), 'w') as f:
        f.write('\n\n'.join(kept) + '\n')
    user = u
print('done')
