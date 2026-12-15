// Builds src/puzzles.json: mate-in-one positions taken from real games (the position one move
// before the game ended in checkmate). Each keeps only positions with a single mating move.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { Chess } from 'chess.js';
const dir = 'scripts/elo/data/';
const out = [], seen = new Set();
for (const f of readdirSync(dir).filter((n) => /^human-\d+\.pgn$/.test(n))) {
  for (const pgn of readFileSync(dir + f, 'utf8').split(/\n\n(?=\[Event)/)) {
    const g = new Chess();
    try { g.loadPgn(pgn); } catch { continue; }
    if (!g.isCheckmate()) continue;
    const hist = g.history();
    if (hist.length < 16) continue;
    const p = new Chess();
    for (const m of hist.slice(0, -1)) p.move(m);
    const fen = p.fen();
    const key = fen.split(' ').slice(0, 2).join(' ');
    if (seen.has(key)) continue;
    const mates = p.moves({ verbose: true }).filter((m) => { const t = new Chess(fen); t.move(m.san); return t.isCheckmate(); });
    if (mates.length !== 1) continue;
    // Skip positions where the mating move is the only check, or a queen next to an exposed king is too obvious? keep all.
    seen.add(key);
    out.push({ fen, san: mates[0].san, rating: +f.match(/\d+/)[0] });
  }
}
// Shuffle with a fixed seed so the daily order is stable.
let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
const pick = out.slice(0, 365);
writeFileSync('src/puzzles.json', JSON.stringify(pick.map((p) => [p.fen, p.san])));
console.log(out.length, 'found;', pick.length, 'kept', pick.slice(0, 3));
