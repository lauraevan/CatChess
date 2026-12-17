// Checks every teaching-session position with Stockfish: legal FENs, playable lines,
// solution moves that really are best (or within the step's tolerance), and winnable practice games.
// Run: npx tsx scripts/school-check.ts
import { createRequire } from 'node:module';
import { Chess } from 'chess.js';
import { UciEngine } from '../src/engine/uci';
import { UNITS } from '../src/school';

const require = createRequire(import.meta.url);
const subs: ((l: string) => void)[] = [];
const sf = require('stockfish')('lite-single', (l: string) => subs.forEach((s) => s(l)));
const eng = new UciEngine({ send: (c) => sf.processCommand(c), onLine: (cb) => subs.push(cb) });
const D = 16;
let bad = 0;
const fail = (m: string) => (bad++, console.log('  ✗ ' + m));
const mv = (c: Chess, u: string) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

for (const u of UNITS)
  for (const s of u.sessions) {
    console.log(`${s.id}`);
    for (const [i, st] of s.steps.entries()) {
      const tag = `step ${i + 1} (${st.t})`;
      if ('fen' in st && st.fen) {
        try {
          new Chess(st.fen);
        } catch (e) {
          fail(`${tag}: bad FEN ${(e as Error).message}`);
          continue;
        }
      }
      if (st.t === 'talk' && st.arrows) for (const [a, b] of st.arrows) if (!/^[a-h][1-8]$/.test(a) || !/^[a-h][1-8]$/.test(b)) fail(`${tag}: arrow ${a}${b}`);
      if (st.t === 'quiz' && (st.answer < 0 || st.answer >= st.options.length)) fail(`${tag}: answer out of range`);
      if (st.t === 'puzzle') {
        const c = new Chess(st.fen);
        const me = c.turn();
        const tol = st.ok ?? 0;
        const notes: string[] = [];
        let offline = false;
        for (let [k, m] of st.line.entries()) {
          if (c.isGameOver()) {
            fail(`${tag}: game over before move ${k + 1}`);
            break;
          }
          if (c.turn() === me) {
            const cands = await eng.analyse(c.fen(), 3, D);
            if (offline) m = cands[0].uci;
            const best = cands[0];
            const line = cands.find((x) => x.uci === m);
            let score: number | null = line?.score ?? null;
            if (score === null) {
              const t = new Chess(c.fen());
              mv(t, m);
              if (t.isCheckmate()) score = 99999;
              else {
                const r = await eng.analyse(t.fen(), 1, D);
                score = r.length ? -r[0].score : 0;
              }
            }
            const gap = best.score - score;
            const alt = cands.filter((x) => x.uci !== m && x.score >= best.score - tol && !(best.score > 90000 && x.score < score)).map((x) => x.uci);
            notes.push(`${m} ${score} (best ${best.uci} ${best.score}${alt.length ? `, also ok ${alt.join(' ')}` : ''})`);
            if (gap > Math.max(tol, 30) && score < 90000) fail(`${tag}: ${m} is ${gap} worse than ${best.uci}`);
            try { mv(c, m); } catch { fail(`${tag}: illegal ${m}`); break; }
          } else {
            const r = m === '*' ? (await eng.analyse(c.fen(), 1, D))[0].uci : m;
            if (m === '*') notes.push(`* = ${r}`);
            if (m === '*') {
              const t = new Chess(c.fen());
              mv(t, r);
              const next = st.line[k + 1];
              try { if (next) mv(t, next); } catch { offline = true; notes.push(`reply ${r} leaves the line`); }
            }
            if (m !== '*') {
              const b = (await eng.analyse(c.fen(), 1, D))[0];
              if (b.uci !== m) notes.push(`reply ${m} but engine prefers ${b.uci}`);
            }
            try { mv(c, r); } catch { fail(`${tag}: illegal reply ${r}`); break; }
          }
        }
        const end = c.isCheckmate() ? 'MATE' : String((await eng.analyse(c.fen(), 1, D))[0]?.score);
        console.log(`  ${tag}: ${notes.join(' | ')} → end ${end} (${c.turn()} to move)`);
      }
      if (st.t === 'play') {
        const r = await eng.analyse(st.fen, 1, 20);
        console.log(`  ${tag}: start eval ${r[0].score}`);
        if (r[0].score < 500) fail(`${tag}: not clearly winning`);
      }
      if (st.t === 'quiz' && st.fen) {
        const c = new Chess(st.fen);
        console.log(`  ${tag}: stalemate=${c.isStalemate()} eval ${c.isGameOver() ? '-' : (await eng.analyse(st.fen, 1, 18))[0]?.score}`);
      }
    }
  }
console.log(bad ? `${bad} problems` : 'all good');
process.exit(bad ? 1 : 0);
