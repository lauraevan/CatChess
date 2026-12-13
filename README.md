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

Each cat asks Stockfish for its top few moves, then picks one the way a player of its rating might.
Weaker cats choose more loosely among those moves, grab material and give checks a bit too eagerly,
and sometimes ignore the engine entirely to play on instinct. The settings for each cat are in
`src/cats.ts` (`style`).

`npm run calibrate` plays the cats against each other in Node to check that each rung of the
ladder is about the right distance above the one below:

| Pairing | Target gap | Measured | Games |
|---------|-----------:|---------:|------:|
| Nora → Lance | 250 | 207 | 60 |
| Lance → Sonny | 250 | 241 | 40 |
| Sonny → Eric | 239 | 228 | 40 |
| Eric → Hydra | 281 | 328 | 80 |

The gaps between cats are measured. The absolute numbers are anchored on Nora, who plays like a
300: half her moves are on impulse, she grabs anything she can capture, and she often hangs pieces
and misses mates. Treat them as approximate. Stockfish's own `UCI_Elo` limiter was tried for the
Hydra and turned out far too weak at this level (Eric beat it 15 of 16 games).

To try a style without editing the cats, pass it by name:
`STYLES='{"test":{"kind":"human","depth":4,"multipv":12,"temperature":260,"randomRate":0.3,"captureLove":200,"checkLove":120}}' npm run calibrate -- 40 test-nora`

## Project layout

- `src/cats.ts`: each cat's rating, playing style and dialogue
- `src/engine/brain.ts`: turns engine analysis into a human-like move
- `src/engine/uci.ts`: a small UCI driver for Stockfish
- `src/board.ts`: the board (drag and drop, click to move, promotion, arrows)
- `src/game.ts`: the game screen, chatter and results
- `src/main.ts`: home, pre-game and the Hydra's entrance
- `art/`: scripts that build the Hydra picture from the cat photos

## Credits

- Chess engine: [Stockfish](https://stockfishchess.org/) via [stockfish.js](https://github.com/nmrugg/stockfish.js), GPLv3 (`public/engine/`)
- Pieces, via [lichess](https://github.com/lichess-org/lila):
  - Staunty, Maestro, Cardinal and Fresca by sadsnake1, [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) (non-commercial use only)
  - Merida by Armando Hernandez Marroquin, GPLv2+
  - Classic by Colin M.L. Burnett, GPLv2+
- Rules: [chess.js](https://github.com/jhlywa/chess.js), BSD-2
