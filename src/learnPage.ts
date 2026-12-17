// The Learn page: the coach's course of teaching sessions, and the screen that runs one session.
import { Chess, type Move, type Square } from 'chess.js';
import { Board } from './board';
import { catById } from './cats';
import { coachSettings, LINES } from './coach';
import { confetti } from './confetti';
import { getEngine } from './engine/browser';
import { ICONS } from './icons';
import * as progress from './progress';
import { award } from './achievements';
import { doneCount, finishSession, nextSession, sessionById, sessionStars, SESSIONS, totalCount, unitOf, UNITS, type Session, type Step } from './school';
import { explainMistake, explainMove, joinReasons } from './teach';
import { play as sound } from './sound';

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const MATE = 90000;

function coach() {
  const s = coachSettings();
  const cat = catById(s.who);
  return { name: `Coach ${s.nickname.trim() || cat.name}`, avatar: cat.avatar, id: cat.id, lines: LINES[s.personality] };
}

const starText = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

// ---------- the coach's plan, from your games ----------

interface Advice {
  id: string;
  why: string;
}

function coachPlan(): Advice[] {
  const games = progress.gameHistory().slice(0, 20);
  const out: Advice[] = [];
  const add = (id: string, why: string) => {
    if (!out.some((a) => a.id === id) && sessionById(id)) out.push({ id, why });
  };
  if (!games.length) {
    add('values', 'You are just starting out. Learn what every piece is worth first.');
    add('safety', 'Then the habit that wins the most games: keeping your pieces safe.');
    return out;
  }
  const reviewed = games.filter((g) => g.counts);
  const blunders = reviewed.length ? reviewed.reduce((n, g) => n + (g.counts!.mine.blunder ?? 0) + (g.counts!.mine.mistake ?? 0) * 0.5, 0) / reviewed.length : 0;
  const matedLosses = games.filter((g) => g.result === 'l' && /mate/i.test(g.why)).length;
  const acc = reviewed.length ? reviewed.reduce((n, g) => n + g.accuracy![g.color], 0) / reviewed.length : null;
  add('mygames', `Your coach turns the real mistakes from your last ${games.length === 1 ? 'game' : 'games'} into puzzles.`);
  if (blunders >= 1.5) add('safety', `You average about ${blunders.toFixed(1)} blunders a game. Most of them are hanging pieces.`);
  if (blunders >= 1) add('cct', 'A thinking routine before every move will cut those blunders down.');
  if (matedLosses >= 2) add('backrank', `You were checkmated in ${matedLosses} of your recent losses. Learn the patterns so you see them coming.`);
  if (acc !== null && acc < 70) add('forks', `Your accuracy is around ${Math.round(acc)}%. Tactics like forks are the fastest way to win more.`);
  const next = nextSession();
  if (next) add(next.id, 'The next session in your course.');
  return out.slice(0, 3);
}

// ---------- the course page ----------

export function renderLearn(go: (hash: string) => void): HTMLElement {
  const el = document.createElement('div');
  el.className = 'screen learn-page';
  const c = coach();
  const next = nextSession();
  const done = doneCount();
  const total = totalCount();
  const plan = coachPlan();
  const greeting = !done
    ? 'Welcome to class! I will teach you everything I know, one short session at a time. Ready?'
    : next
      ? `Good to see you again. You have finished ${done} of ${total} sessions. Let's keep going!`
      : 'You finished the whole course! Now play my "Learn from your games" session after every few games.';

  el.innerHTML = `
    <div class="lp-wrap">
      <h1 class="page-title">${ICONS.cap}Learn</h1>
      <p class="cp-sub">Teaching sessions with your coach: short lessons, puzzles you solve on the board, and practice against the engine.</p>
      <section class="hcard lp-hero">
        <img class="lp-av" src="${c.avatar}" alt="">
        <div class="lp-say">
          <div class="lp-name">${c.name}</div>
          <div class="lp-bubble">${greeting}</div>
          <div class="lp-prog"><div class="lp-bar"><i style="width:${(done / total) * 100}%"></i></div><span>${done} / ${total} sessions</span></div>
          ${next ? `<button class="primary lp-go" data-id="${next.id}">${done ? 'Continue' : 'Start'}: ${next.icon} ${next.title}</button>` : ''}
        </div>
      </section>
      <section class="hcard lp-plan">
        <h2>${ICONS.bulb}Your coach's plan for you</h2>
        <div class="lp-advice">${plan
          .map((a) => {
            const s = sessionById(a.id)!;
            return `<button class="lp-adv" data-id="${s.id}"><span class="ic">${s.icon}</span><span><b>${s.title}</b><small>${a.why}</small></span><i>›</i></button>`;
          })
          .join('')}</div>
      </section>
      ${UNITS.map(
        (u, i) => `
        <section class="lp-unit">
          <header><span class="num">${i + 1}</span><div><h2>${u.title}</h2><small>${u.level} · rated ${u.range}</small></div>
            <span class="lp-ucount">${u.sessions.filter((s) => sessionStars(s.id)).length} / ${u.sessions.length}</span></header>
          <div class="lp-sessions">${u.sessions
            .map((s) => {
              const st = sessionStars(s.id);
              return `<button class="lp-card ${st ? 'done' : ''} ${next?.id === s.id ? 'next' : ''}" data-id="${s.id}">
                <span class="ic">${s.icon}</span><b>${s.title}</b><small>${s.blurb}</small>
                <span class="lp-st">${st ? `<i class="stars">${starText(st)}</i>` : next?.id === s.id ? '<i class="up">Up next</i>' : s.id === 'mygames' ? '<i class="new">Personal</i>' : `<i>${s.steps.length} steps</i>`}</span>
              </button>`;
            })
            .join('')}</div>
        </section>`,
      ).join('')}
    </div>`;
  el.querySelectorAll<HTMLElement>('[data-id]').forEach((b) => b.addEventListener('click', () => go(`learn-${b.dataset.id}`)));
  return el;
}

// ---------- "Learn from your games": puzzles from your own mistakes ----------

async function puzzlesFromGames(onProgress: (f: number) => void): Promise<Step[]> {
  const eng = getEngine();
  const games = progress.gameHistory().filter((g) => g.moves.length >= 8).slice(0, 8);
  const found: { step: Step; loss: number }[] = [];
  for (const [gi, g] of games.entries()) {
    const c = new Chess();
    const moves = g.moves;
    for (let i = 0; i < moves.length; i++) {
      onProgress((gi + i / moves.length) / games.length);
      const fen = c.fen();
      const mine = c.turn() === g.color;
      let mv: Move;
      try {
        mv = c.move({ from: moves[i].slice(0, 2), to: moves[i].slice(2, 4), promotion: moves[i][4] });
      } catch {
        break;
      }
      if (!mine || i < 6 || c.isGameOver()) continue;
      const [best] = await eng.analyse(fen, 1, 10);
      if (!best || best.uci === moves[i] || best.score < -300 || best.score > 700) continue;
      const [reply] = await eng.analyse(c.fen(), 1, 10);
      if (!reply) continue;
      const loss = best.score - -reply.score;
      if (loss < 180) continue;
      const bestMv = new Chess(fen).move({ from: best.uci.slice(0, 2), to: best.uci.slice(2, 4), promotion: best.uci[4] });
      const why = explainMistake(fen, moves[i], reply.uci)?.replace(/^(\S+) (their|your) /, '$1: $2 ');
      const good = joinReasons(explainMove(fen, best.uci));
      const cat = catById(g.catId);
      found.push({
        loss,
        step: {
          t: 'puzzle',
          fen,
          say: `From your game against ${cat.name}. You played <b>${mv.san}</b>${why ? `, but ${why}` : ', and it cost you'}. Find a better move.`,
          line: [best.uci],
          ok: 60,
          hint: bestMv.captured ? 'There is something to capture.' : bestMv.san.includes('+') ? 'Look at your checks.' : 'Look for checks, captures and threats first. Then ask what your opponent wants.',
          done: `${bestMv.san} was the move: ${good.replace(/^it /, 'it ')}.`,
        },
      });
      if (found.length >= 12) break;
    }
    if (found.length >= 12) break;
  }
  onProgress(1);
  return found
    .sort((a, b) => b.loss - a.loss)
    .slice(0, 5)
    .map((f) => f.step);
}

// ---------- one session ----------

export function renderSession(id: string, go: (hash: string) => void): { el: HTMLElement; cleanup: () => void } {
  const base = sessionById(id)!;
  const session: Session = { ...base, steps: [...base.steps] };
  const c = coach();
  const el = document.createElement('div');
  el.className = 'screen session-page';
  el.innerHTML = `
    <div class="topbar"><button class="ghost back">‹ Learn</button><div class="title">${session.icon} ${session.title}</div><div></div></div>
    <div class="ss-layout">
      <div class="ss-board"><div class="board-wrap"></div></div>
      <aside class="ss-side">
        <div class="ss-coach">
          <img src="${c.avatar}" alt="">
          <div><div class="ss-name">${c.name}</div><div class="ss-unit">${unitOf(id).title} · ${session.title}</div></div>
        </div>
        <div class="ss-dots"></div>
        <div class="ss-bubble"></div>
        <div class="ss-extra"></div>
        <div class="ss-acts"></div>
      </aside>
    </div>`;
  const $ = <T extends HTMLElement = HTMLElement>(q: string) => el.querySelector<T>(q)!;
  $('.back').addEventListener('click', () => go('learn'));

  let alive = true;
  let chess = new Chess();
  let userMove: ((uci: string) => void) | null = null;
  const board = new Board($('.board-wrap'), {
    destinations: (from) => chess.moves({ square: from as Square, verbose: true }).map((m) => m.to),
    isPromotion: (from, to) => chess.moves({ square: from as Square, verbose: true }).some((m) => m.to === to && !!m.promotion),
    onMove: (from, to, promo) => {
      const m = chess.moves({ square: from as Square, verbose: true }).find((x) => x.to === to && (!x.promotion || x.promotion === (promo ?? 'q')));
      if (m && userMove) userMove(m.lan);
    },
  });
  board.setInteractive(null);

  let index = 0;
  let mistakes = 0;
  let hints = 0;

  const say = (html: string, mood: '' | 'good' | 'bad' = '') => {
    const b = $('.ss-bubble');
    b.innerHTML = html;
    b.className = `ss-bubble ${mood}`;
    void b.offsetWidth;
    b.classList.add('pop');
  };
  const acts = (btns: [string, string, () => void][]) => {
    const a = $('.ss-acts');
    a.innerHTML = '';
    for (const [cls, label, fn] of btns) {
      const b = document.createElement('button');
      b.className = cls;
      b.innerHTML = label;
      b.addEventListener('click', fn);
      a.append(b);
    }
  };
  const extra = (html: string) => ($('.ss-extra').innerHTML = html);
  const dots = () => {
    $('.ss-dots').innerHTML = session.steps.map((s, i) => `<i class="${i < index ? 'done' : i === index ? 'on' : ''} ${s.t}"></i>`).join('');
  };
  const kingInCheck = (ch: Chess) => {
    if (!ch.inCheck()) return null;
    for (const row of ch.board()) for (const p of row) if (p && p.type === 'k' && p.color === ch.turn()) return p.square;
    return null;
  };
  const show = (ch: Chess, last?: [string, string] | null) => {
    board.setPosition(ch.fen(), { lastMove: last ?? null, check: kingInCheck(ch), animate: true });
  };
  const apply = (ch: Chess, uci: string) => ch.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
  const sanOf = (fen: string, uci: string) => apply(new Chess(fen), uci).san;
  const nextBtn = (label = 'Next ›') => acts([['primary', label, () => goStep(index + 1)]]);
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  function goStep(i: number) {
    if (!alive) return;
    index = i;
    board.setInteractive(null);
    board.setReviewMarks(null, null);
    board.setAnnotations([]);
    userMove = null;
    extra('');
    dots();
    if (index >= session.steps.length) return finish();
    const st = session.steps[index];
    if ('fen' in st && st.fen) {
      chess = new Chess(st.fen);
      board.setOrientation(st.t === 'puzzle' || st.t === 'play' ? chess.turn() : chess.turn() === 'b' && st.t === 'quiz' ? 'b' : 'w');
      show(chess);
    }
    if (st.t === 'talk') talk(st);
    else if (st.t === 'quiz') quiz(st);
    else if (st.t === 'puzzle') void puzzle(st);
    else void practice(st);
  }

  function talk(st: Extract<Step, { t: 'talk' }>) {
    say(st.say);
    board.setAnnotations(st.arrows ?? [], st.marks ?? []);
    nextBtn(index === 0 ? "Let's go ›" : 'Got it ›');
  }

  function quiz(st: Extract<Step, { t: 'quiz' }>) {
    say(st.q);
    let wrong = 0;
    extra(`<div class="ss-quiz">${st.options.map((o, i) => `<button class="ghost" data-i="${i}">${o}</button>`).join('')}</div>`);
    acts([]);
    el.querySelectorAll<HTMLButtonElement>('.ss-quiz button').forEach((b) =>
      b.addEventListener('click', () => {
        const i = +b.dataset.i!;
        if (i === st.answer) {
          b.classList.add('right');
          el.querySelectorAll<HTMLButtonElement>('.ss-quiz button').forEach((x) => (x.disabled = true));
          sound('move');
          say(`<b>${wrong ? 'Right.' : 'Correct!'}</b> ${st.why}`, 'good');
          nextBtn();
        } else {
          wrong++;
          mistakes++;
          b.classList.add('wrong');
          b.disabled = true;
          say(`Not quite. ${st.q}`, 'bad');
        }
      }),
    );
  }

  async function puzzle(st: Extract<Step, { t: 'puzzle' }>) {
    const me = chess.turn();
    const tol = st.ok; // undefined: only the taught move (or a mate) counts
    const needed = st.line.filter((_, i) => i % 2 === 0).length;
    let made = 0;
    let onLine = true;
    let k = 0; // index into st.line
    let stage = 0;
    say(st.say);
    const best = async (fen: string) => (await getEngine().analyse(fen, 1, 14))[0];
    const solution = async () => (onLine ? st.line[k] : (await best(chess.fen()))?.uci);

    const ready = () => {
      stage = 0;
      board.setInteractive(me);
      acts([
        ['ghost', `${ICONS.bulb} Hint`, () => void hint()],
        ['ghost', 'Show me', () => void showMe()],
      ]);
    };
    async function hint() {
      const sol = await solution();
      if (!sol || !alive) return;
      hints++;
      stage++;
      if (stage === 1) say(`<b>Hint:</b> ${st.hint}`);
      else if (stage === 2) {
        board.setAnnotations([], [sol.slice(0, 2)]);
        say(`<b>Hint:</b> ${st.hint} Use the piece on <b>${sol.slice(0, 2)}</b>.`);
      } else {
        board.setAnnotations([[sol.slice(0, 2), sol.slice(2, 4)]], []);
        say(`<b>Hint:</b> Play <b>${sanOf(chess.fen(), sol)}</b>.`);
      }
    }
    async function showMe() {
      const sol = await solution();
      if (!sol || !alive) return;
      mistakes++;
      await played(sol, true);
    }
    async function played(uci: string, shown = false) {
      board.setInteractive(null);
      board.setAnnotations([]);
      const fen = chess.fen();
      const test = new Chess(fen);
      const mv = apply(test, uci);
      let ok = shown || (onLine && uci === st.line[k]) || test.isCheckmate();
      let reply: string | undefined;
      let closeEnough = false;
      if (!ok && !test.isGameOver()) {
        acts([]);
        say('<span class="ss-think">Let me look at that…</span>');
        const [b, r] = [await best(fen), (await getEngine().analyse(test.fen(), 1, 14))[0]];
        if (!alive) return;
        const s = r ? -r.score : 0;
        reply = r?.uci;
        ok = tol !== undefined && !!b && (b.score > MATE ? s >= b.score : s >= b.score - tol);
        closeEnough = !!b && b.score < MATE && s >= b.score - 60;
      }
      chess = test;
      show(chess, [mv.from, mv.to]);
      sound(mv.captured ? 'capture' : 'move');
      if (!ok) {
        mistakes++;
        const why = explainMistake(fen, uci, reply ?? null)?.replace(/^(\S+) (their|your) /, '$1: $2 ');
        const fine = closeEnough;
        say(
          fine
            ? `<b>${mv.san}</b> is not a bad move, but it is not the idea of this lesson. Look again.`
            : `${pick(c.lines.mistakePlain).replace(/\{san\}/g, mv.san).replace(/\{cat\}/g, 'your opponent')} ${why ? `After ${mv.san}, ${why}.` : ''} Try again.`,
          'bad',
        );
        await wait(1700);
        if (!alive) return;
        chess = new Chess(fen);
        show(chess);
        return ready();
      }
      if (!shown && uci !== st.line[k]) onLine = false;
      made++;
      k++;
      if (made >= needed || chess.isGameOver()) {
        say(`${shown ? '' : `${pick(c.lines.good).replace(/\{san\}/g, mv.san)} `}${st.done}`, 'good');
        if (!shown) sound('unlock');
        return nextBtn();
      }
      // The reply.
      say(shown ? `It's <b>${mv.san}</b>. Keep going.` : `<b>${mv.san}</b>, good. Keep going.`, 'good');
      await wait(650);
      if (!alive) return;
      const r = onLine && st.line[k] ? st.line[k] : (await best(chess.fen()))?.uci;
      if (!r || !alive) return;
      const rm = apply(chess, r);
      show(chess, [rm.from, rm.to]);
      sound(rm.captured ? 'capture' : 'move');
      k++;
      ready();
    }
    userMove = (u) => void played(u);
    ready();
  }

  async function practice(st: Extract<Step, { t: 'play' }>) {
    const me = chess.turn();
    let left = st.moves;
    const start = st.fen;
    const counter = () => extra(`<div class="ss-left"><b>${left}</b> ${left === 1 ? 'move' : 'moves'} left · goal: ${st.goal === 'mate' ? 'checkmate' : 'make a queen'}</div>`);
    const fail = (why: string) => {
      board.setInteractive(null);
      mistakes++;
      say(`${why} Let's try again from the start.`, 'bad');
      acts([['primary', 'Try again', () => reset()]]);
    };
    const reset = () => {
      chess = new Chess(start);
      left = st.moves;
      show(chess);
      counter();
      say(st.say);
      ready();
    };
    const ready = () => {
      board.setInteractive(me);
      acts([
        ['ghost', `${ICONS.bulb} Hint`, () => void hint()],
        ['ghost', 'Restart', () => reset()],
      ]);
    };
    async function hint() {
      if (chess.isGameOver()) return;
      hints++;
      const [b] = await getEngine().analyse(chess.fen(), 1, 16);
      if (!b || !alive) return;
      board.setAnnotations([[b.uci.slice(0, 2), b.uci.slice(2, 4)]]);
      const rs = explainMove(chess.fen(), b.uci).filter((r) => r.motif !== 'quiet');
      say(`Try <b>${sanOf(chess.fen(), b.uci)}</b>${rs.length ? `: ${joinReasons(rs)}` : ''}. ${st.hint}`);
    }
    userMove = async (uci) => {
      board.setInteractive(null);
      board.setAnnotations([]);
      const mv = apply(chess, uci);
      show(chess, [mv.from, mv.to]);
      sound(mv.captured ? 'capture' : 'move');
      left--;
      counter();
      if ((st.goal === 'mate' && chess.isCheckmate()) || (st.goal === 'queen' && mv.promotion === 'q')) {
        say(`${pick(c.lines.good).replace(/\{san\}/g, mv.san)} ${st.done}`, 'good');
        return nextBtn();
      }
      if (st.goal === 'queen' && mv.promotion) return fail('A queen is worth the most: promote to a queen.');
      if (chess.isStalemate()) return fail('<b>Stalemate!</b> The king had no legal move but was not in check, so it is a draw. Always leave it a square until the final check.');
      if (chess.isDraw()) return fail('That is a draw.');
      if (left <= 0) return fail('Out of moves.');
      await wait(380);
      if (!alive) return;
      const [r] = await getEngine().analyse(chess.fen(), 1, 12);
      if (!r || !alive) return;
      const rm = apply(chess, r.uci);
      show(chess, [rm.from, rm.to]);
      sound(rm.captured ? 'capture' : 'move');
      if (chess.isDraw() || chess.isGameOver()) return fail(rm.captured ? 'Your piece was taken, and now nobody can win.' : 'That is a draw.');
      if (st.goal === 'queen' && !chess.board().flat().some((p) => p && p.type === 'p' && p.color === me)) return fail('The pawn was lost.');
      if (rm.captured && st.goal === 'mate' && !chess.board().flat().some((p) => p && p.color === me && p.type !== 'k')) return fail('Your last piece was taken!');
      ready();
    };
    say(st.say);
    counter();
    ready();
  }

  function finish() {
    const stars = mistakes + hints / 2 <= 0 ? 3 : mistakes + hints / 2 <= 2 ? 2 : 1;
    const real = session.steps.some((s) => s.t !== 'talk');
    if (real) finishSession(id, stars);
    if (doneCount() >= 1) award(['student']);
    if (doneCount() >= totalCount()) award(['graduate']);
    const nx = nextSession();
    confetti(90);
    sound('win');
    extra(`<div class="ss-done"><div class="big">${starText(stars)}</div><div>${mistakes ? `${mistakes} ${mistakes === 1 ? 'slip' : 'slips'}` : 'No mistakes'}${hints ? `, ${hints} ${hints === 1 ? 'hint' : 'hints'}` : ''}</div></div>`);
    say(
      stars === 3
        ? `Perfect session! You really understand <b>${session.title.toLowerCase()}</b> now. Use it in your next game.`
        : `Session complete! ${stars === 2 ? 'Nice work.' : 'You got there.'} Come back and redo it later for three stars: repetition is how ideas stick.`,
      'good',
    );
    const nextId = nx && nx.id !== id ? nx.id : null;
    acts([
      ...(nextId ? ([['primary', `Next: ${nx!.icon} ${nx!.title}`, () => go(`learn-${nextId}`)]] as [string, string, () => void][]) : []),
      ['ghost', 'Play a cat', () => go('cats')],
      ['ghost', 'All sessions', () => go('learn')],
    ]);
  }

  if (id === 'mygames') {
    board.setPosition(new Chess().fen());
    say('Let me look through your recent games for the moments that cost you the most…');
    extra('<div class="rv-bar ss-scan"><i style="width:0%"></i></div>');
    void puzzlesFromGames((f) => {
      const bar = el.querySelector<HTMLElement>('.ss-scan i');
      if (bar) bar.style.width = `${Math.round(f * 100)}%`;
    }).then((steps) => {
      if (!alive) return;
      if (!steps.length) {
        const any = progress.gameHistory().length > 0;
        session.steps = [{ t: 'talk', say: any ? 'I could not find any big mistakes in your recent games. Impressive! Play a few more and come back.' : 'You have not played any games yet. Play a cat, then come back and I will turn your mistakes into puzzles.' }];
        goStep(0);
        acts([['primary', 'Play a cat', () => go('cats')], ['ghost', 'All sessions', () => go('learn')]]);
        return;
      }
      session.steps = [
        { t: 'talk', say: `I found <b>${steps.length}</b> ${steps.length === 1 ? 'moment' : 'moments'} in your games where a better move was there. Let's find them together. This is how strong players improve: by studying their own mistakes.` },
        ...steps,
      ];
      goStep(0);
    });
  } else goStep(0);

  return {
    el,
    cleanup: () => {
      alive = false;
      board.destroy();
    },
  };
}

export const SESSION_IDS = SESSIONS.map((s) => s.id);
