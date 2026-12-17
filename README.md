# Cat Chess

Play chess against my cats. Climb the ladder, one cat at a time, until the final boss.

| # | Opponent | Elo | Personality |
|---|----------|-----|-------------|
| 0 | **Cat Toy** | 100 | A chewed felt kiwi. Not a cat. Just wants to survive the game. |
| 0 | **Sleepy Nora** | 150 | Nora after a nap: same horsey love, eyes mostly closed. A second warm-up (Maia 633 with 25% slips, between Cat Toy's and Nora's settings). |
| 1 | **Nora** | 300 | Chaotic and excited. Has never once thought before moving. |
| 🍼 | **Baby Eric** | 450 | Eric as a kitten. Big eyes, small paws, already loves sitting on things. (Maia 892 + 5% slips, between Nora's and Lance's settings.) |
| 2 | **Lance** | 550 | Calm, smug, and confidently wrong. Every blunder was intentional. |
| 🍼 | **Sonny Jr.** | 800 | Sonny's kid: never stops running. Uses Sonny's old 800 setting (Maia 1270, measured). |
| 3 | **Eric** | 1039 | Twenty pounds of cat. Sits on the position until it gives up. |
| 4 | **Sonny** | 1400 | Half asleep, until you hang a piece. Now the strongest house cat (Maia 1897, estimated along the curve). |
| 👑 | **The Hydra** | 1600 | Nora, Lance and Eric as one ancient, very wise, three-headed creature. |
| 🤖 | **Robo Cat** | any | Practice opponent with a strength slider (0 to MAX). Below 1500 it plays human-style moves using the ladder's calibrated settings; from 1500 it is Stockfish limited by `UCI_Elo`, thinking 1.2–3.2 s a move so it plays up to its number; MAX is full-strength Stockfish at 4 s a move. No stars or streaks. |

Every cat is open from the start. Beating the four Hydra guards (Nora, Lance, Eric and Sonny) wakes the Hydra; the warm-ups and kittens are extra.

### 😹 Meme Cat Event (16 Dec 2026 to 1 Feb 2027)

A limited-time event with its own section at the top of the Play page and its own space board (frosted poptart squares, starry night squares, neon frame). Beat each meme cat to unlock the next:

| Opponent | Elo | Personality |
|----------|-----|-------------|
| **Mittens** | "1" | A sweet little kitten with big sad eyes (drawing by the site's owner). Rated 1. Open from the start; +100 coins for a win. |
| **Beluga** | 500 | Smiles, apologises, takes your queen anyway. |
| **Mei Mei** | 850 | Has never blinked. "i saw that." |
| **Oiao** | 1150 | Stands still, then spins. Oiia. |
| **Nyan Cat** | 1500 | The event boss. Rainbow, fast, never stops. |

Each win against a meme cat pays **meme coins**: Beluga +5, Mei Mei +10, Oiao +15, Nyan Cat +25, Mittens +100 (no coins after a takeback). At 45 coins in total the **Meme board** is yours for good, and at 90 the **Meme pieces** (the usual pieces with yellow-orange and magenta-violet gradients; built by `scripts/memepieces.py`); pick them in Settings. Meme games always use both. All four meme cats can be played in the Sandbox. Event stars and two awards (Pardon Me, Meme Lord). When the event ends the section disappears; past results stay in History and Stats. Add `?eventNow=2027-02-02` to the address to preview the end.

### Time controls

Optional clocks, picked on the Play page: Bullet (1, 1|1, 2|1), Blitz (3, 3|2, 5), Rapid (10, 15|10) and Classical (30, 60). Both first moves are free, increments are added after each move, and running out of time loses (a draw if the other side has nothing left to mate with). The cats play faster on the clock.

### The coach

The coach teaches: it explains why a move is good or bad (forks, free pieces, mate threats, pins of material, development, castling), names the better move after a mistake, gives opening tips, and recognises gambits as they appear. Hints are unlimited by default and work in three presses: the piece, then the move with an arrow, then why. Nine personalities: Sleepy, Hype, Strict, Pirate, Professor, Grandma, Gamer, Robot and Chef.

The Coach page has a **Gambit Academy** (Queen's, Evans, Scotch, Danish, Smith-Morra, Vienna, King's, Fried Liver; for Black: Stafford, Traxler, Budapest, Benko, Albin, Marshall) with a move-by-move board, ideas, plans and traps. "Practise this gambit" makes in-game hints follow that gambit's book moves. **Lessons** cover centre, development, checks-captures-threats, forks, pins, skewers, discovered attacks, back-rank, smothered and scholar's mates, passed pawns and the ladder mate.

The home page has a daily mate-in-one puzzle (365 positions taken from real games by `scripts/puzzles.mjs`, each with exactly one mating move), progress, Coach Sonny's tip of the day and recent games.

### Learn: teaching sessions

The **Learn** page is the coach's full course: 14 sessions in five units (First steps, Tactics, Checkmate patterns, Endgames, Attack like a strong player). A session mixes explanations on a board with arrows, quick questions, puzzles you solve by moving the pieces (wrong moves get explained and taken back; hints come in three steps), and practice positions you play out against the engine (queen mate, ladder mate, rook mate, king and pawn). Each session earns up to three stars.

- **Your coach's plan** looks at your recent games (blunders per game, checkmates against you, accuracy) and recommends sessions.
- **Learn from your games** runs the engine over your recent games, finds the moves that cost you the most, and turns them into puzzles.
- Every position and solution is checked with Stockfish: `npx tsx scripts/school-check.ts`.

## Running it

```bash
npm install
npm run dev       # play at http://localhost:5173
npm run build     # static site in dist/
```

The built site is fully static and works from any folder or host. Pushing to `main` deploys it
to GitHub Pages through `.github/workflows/deploy.yml`, once Pages is set to
**Settings → Pages → Source: GitHub Actions**.

## How the cats play

The cats choose their moves with [Maia-3](https://github.com/CSSLab/maia3), a neural network trained
on millions of real games to predict the move a person of a given rating would play. Each turn a
cat asks Maia how likely people at its level are to play each legal move, and picks one with those
odds. So it plays the openings they play, misses what they miss and blunders as often as they do.
Maia runs in the browser (`src/engine/maia.ts`, `src/engine/browser.ts`). Stockfish runs alongside,
only so the cats can react when you or they blunder. If Maia cannot load, a cat falls back to an
older hand-made style (`backup` in `src/cats.ts`).

### Are the ratings real?

Maia's rating dial uses lichess's scale, which doesn't match chess.com's, so each cat's setting
was measured against real chess.com players:

1. `scripts/elo/crawl.py` collected about 250 chess.com rapid games at each of 12 ratings from 200 to
   1500 (both players within ±60 of the rating): about 3,000 games.
2. `scripts/elo/analyze.ts` scores every move with Stockfish (depth 10): how much winning chance it
   gave away, on the same scale lichess uses for accuracy. Only contested positions count (neither
   side more than 5 pawns up), because people resign lost games and cats never do.
3. `scripts/elo/rate.py` fits a curve of average loss per move against rating through the human
   games. It then reads off the rating for a cat from its own games (`scripts/elo/selfplay.ts`, a cat
   against itself).

| Cat | Rating | Maia setting | Measured | 68% range | Games |
|-----|-------:|-------------:|---------:|----------:|------:|
| Nora  | 300  | 730 + 12% slips | 114 | 66–150 | 60 |
| Lance | 550  | 1000 | 543  | 501–586   | 150 |
| Sonny | 800  | 1270 | 769  | 722–813   | 150 |
| Eric  | 1039 | 1595 | 1047 | 1000–1098 | 400 |
| Hydra (old) | 1320 | 1830 | 1328 | 1225–1423 | 150 |
| Hydra (buffed) | 1600 | 2065 | not yet measured: setting extended along the curve above | | |

The higher the rating, the wider the range, because the human curve flattens: a 1300 and a 1500
lose almost the same amount per move. The cats also match the humans on things they weren't tuned
for: how often they blunder, make mistakes and punish an opponent's blunder.

Nora is the exception, on purpose. At Maia 730 alone she measured 329, a real 300-rated person, and
that felt far stronger than chess.com's 300 bot, which is what players compare her with (chess.com's
bots play well below people of the same rating). So 12% of her moves are bot-style slips that drop
material (`slip` in `src/engine/brain.ts`), which puts her at about a real 100–150.

To rerun: `python3 scripts/elo/crawl.py 250`, `npx tsx scripts/elo/analyze.ts data/human-<r>.pgn 10 4`
for each human file (into one `.jsonl`), `npx tsx scripts/elo/selfplay.ts <cat> 150 out.pgn` and the
same analysis for a cat, then `python3 scripts/elo/rate.py human.jsonl cat.json`. To try a setting
without editing the cats: `STYLES='{"test":{"kind":"maia","elo":900,"temperature":1}}' npx tsx scripts/elo/selfplay.ts test 150 out.pgn`.

## Project layout

- `src/cats.ts`: each cat's rating, playing style and dialogue
- `src/engine/brain.ts`: picks the cat's move (Maia, or a backup style)
- `src/engine/maia.ts`: feeds positions to Maia-3 and reads its move probabilities
- `src/engine/uci.ts`: a small UCI driver for Stockfish
- `src/board.ts`: the board (drag and drop, click to move, promotion, arrows)
- `src/game.ts`: the game screen, chatter and results
- `src/main.ts`: routing, the Play page (cat picker), history, stats and the Hydra's entrance
- `src/home.ts`: the home page and daily puzzle
- `src/openings.ts`: opening names; `src/achievements.ts`: awards and toasts
- `src/coach.ts`, `src/coachPage.ts`: coach settings, personalities and the Coach page (with the Gambit Academy and Lessons)
- `src/teach.ts`: how the coach explains moves (captures, hanging pieces, forks, checks, mate threats, opening principles)
- `src/gambits.ts`, `src/lessons.ts`: the gambit library and lesson positions
- `src/school.ts`, `src/learnPage.ts`: the teaching-session course and the Learn page; `scripts/school-check.ts` checks it
- `src/clock.ts`: time controls and clock formatting
- `src/event.ts`: the Meme Cat Event's dates and countdown
- `src/settings.ts`, `src/settingsPage.ts`: every setting and the Settings page (the in-game gear opens a quick version in `src/settingsPanel.ts`)
- `src/sandbox.ts`: the Sandbox board editor (any pieces, any cat, no stars)
- `public/pieces/blind/`, `public/cats/*-{wink,peek,half,blind}.jpg`, `scripts/visfaces.py`: Visualization: each cat in four steps (winking: pieces fade after each move; peeking: paw prints; half-blind: the cat's pieces hidden; blindfold: no pieces), and the script that draws those pictures
- `src/engine/fallback.ts`, `src/engine/limits.ts`: Stockfish refuses positions with more than 32 pieces or more pieces than promotions could explain; those sandbox positions go to a small fallback search instead
- `src/engine/customRules.ts`, `src/engine/customAI.ts`, `src/customGame.ts`: custom pieces in the Sandbox (hits to take, any number of hits, 2x2 and 3x3 giants that hit every square they land on, extra moves) with their own rules, board and cat brain; colour alone keeps normal chess
- `scripts/elo/`: measures the cats against real chess.com games
- `art/`: scripts that build the Hydra picture from the cat photos

## Credits

- How the cats choose moves: [Maia-3](https://github.com/CSSLab/maia3) by the University of Toronto's
  Computational Social Science Lab (Monroe, Eilender, Chalmers, Tang, Anderson, *Chessformer*, ICLR 2026),
  AGPLv3 (`public/engine/COPYING-maia3.txt`); the 5M model as converted to ONNX by
  [bqrio/maia3-onnx](https://huggingface.co/bqrio/maia3-onnx), run with
  [onnxruntime-web](https://onnxruntime.ai/) (MIT)
- Chess engine (blunder detection and the backup style): [Stockfish](https://stockfishchess.org/) via [stockfish.js](https://github.com/nmrugg/stockfish.js), GPLv3 (`public/engine/`)
- Pieces, via [lichess](https://github.com/lichess-org/lila):
  - Staunty, Maestro, Cardinal and Fresca by sadsnake1, [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) (non-commercial use only)
  - Merida by Armando Hernandez Marroquin, GPLv2+
  - Classic by Colin M.L. Burnett, GPLv2+
- Rules: [chess.js](https://github.com/jhlywa/chess.js), BSD-2
