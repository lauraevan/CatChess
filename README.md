# Cat Chess

Play chess against my cats. Climb the ladder, one cat at a time, until the final boss.

| # | Opponent | Elo | Personality |
|---|----------|-----|-------------|
| 1 | **Nora** | 300 | Chaotic and excited. Has never once thought before moving. |
| 2 | **Lance** | 550 | Calm, smug, and confidently wrong. Every blunder was intentional. |
| 3 | **Sonny** | 800 | Half asleep, until you hang a piece. |
| 4 | **Eric** | 1039 | Wide-eyed and intense. Takes this way too seriously. |
| 👑 | **The Hydra** | 1320 | Nora, Lance and Eric as one ancient, very wise, three-headed creature. |

Beat a cat to unlock the next one. Beating Eric wakes the Hydra.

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

Real players don't see every move. On each turn a cat only *notices* some of its legal moves, and
then picks the best-looking of those, with a little randomness. Captures, checks and moves of a piece
that is under attack are noticed more often, just as they are by people. Weaker cats notice fewer
moves, so they hang pieces and miss threats the way beginners do, and they don't always punish
your mistakes. The settings for each cat are in `src/cats.ts` (`style`).

### Are the ratings real?

The cats are measured against real people. `scripts/elo/crawl.py` downloads about 120 chess.com
rapid games between players near each cat's rating (both within ±60). `scripts/elo/analyze.ts`
then scores every move with Stockfish at depth 10, measuring how much winning chance each move
throws away (the same win-percentage scale lichess uses for accuracy). Only positions that are
still contested count, because people resign lost games and cats never do. Each cat plays 60 games
against itself (`scripts/elo/selfplay.ts`), and its settings are tuned until its moves lose about
as much as the humans' do:

| Cat | Rating | Humans: avg loss per move | Cat: avg loss per move | Humans punish a blunder | Cat punishes a blunder |
|-----|-------:|-----------:|---------:|-----:|-----:|
| Nora  | 300  | 9.1 | 9.4* | 50% | 44% |
| Lance | 550  | 6.9 | 7.0 | 56% | 57% |
| Sonny | 800  | 5.9 | 5.8 | 54% | 57% |
| Eric  | 1039 | 4.6 | 4.8 | 61% | 63% |
| Hydra | 1320 | 4.4 | 4.3 | 58% | 70% |

\* Nora's value is pooled over three nearby settings (180 games). Each figure has a standard error
of about ±0.1–0.3. Near 300, a difference of 1 point in average loss is roughly 100 rating points;
near 1300 the human curve flattens, so the Hydra's number pins its strength down less tightly.
"Punish" counts how often a player answers an opponent's blunder (a move that gives away 20% or more)
with a good move.

The cats also play each other (`npm run calibrate -- 40`, 40 games per pairing). Every cat beats the
one below it:

| Pairing | Rating gap | Measured gap |
|---------|-----------:|-------------:|
| Nora → Lance | 250 | 285 |
| Lance → Sonny | 250 | 179 |
| Sonny → Eric | 239 | 228 |
| Eric → Hydra | 281 | 147 |

To rerun the measurements: `python3 scripts/elo/crawl.py`, then `npx tsx scripts/elo/analyze.ts
<pgn> 10 <workers>` on the human games, and `npx tsx scripts/elo/selfplay.ts <cat> 60 <out.pgn>`
followed by the same analysis for a cat. To try a style without editing the cats, pass it by name:
`STYLES='{"test":{"kind":"attention","depth":6,"notice":0.3,"noticeSalient":0.65,"temperature":60}}' npx tsx scripts/elo/selfplay.ts test 60 out.pgn`

Stockfish's own `UCI_Elo` limiter was tried and turned out far too weak at these levels (Eric beat
its "1320" 15 games out of 16).

## Project layout

- `src/cats.ts`: each cat's rating, playing style and dialogue
- `src/engine/brain.ts`: turns engine analysis into a human-like move
- `src/engine/uci.ts`: a small UCI driver for Stockfish
- `src/board.ts`: the board (drag and drop, click to move, promotion, arrows)
- `src/game.ts`: the game screen, chatter and results
- `src/main.ts`: home, pre-game and the Hydra's entrance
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
