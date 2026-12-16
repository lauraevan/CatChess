import { Chess } from 'chess.js';
import { catById, eloLabel, LADDER, ROBO_MAX, roboElo, setRoboElo, type CatId } from './cats';
import * as progress from './progress';
import { pieceUrl } from './settings';
import { ICONS } from './icons';
import { play as sound } from './sound';

type Color = 'w' | 'b';
type Tool = 'hand' | 'erase' | string; // or a piece code such as 'wQ'

export interface SandboxSetup {
  /** Piece placement plus side to move, as a FEN. */
  fen: string;
  player: Color;
  catId: CatId;
}

const KEY = 'catchess.sandbox.v1';
const SHORT: Partial<Record<CatId, string>> = { toy: 'Cat Toy', sleepy: 'Sleepy', babyeric: 'Baby Eric', sonnyjr: 'Sonny Jr.', robo: 'Robo' };
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const FILES = 'abcdefgh';

/** Fun starting points, written as if you are White (flipped when you play Black). */
const PRESETS: { id: string; name: string; desc: string; place: string; turn: Color }[] = [
  { id: 'start', name: 'Normal game', desc: 'The usual setup', place: START, turn: 'w' },
  { id: 'queens', name: 'Queen army', desc: 'Seven queens vs a whole army', place: 'rnbqkbnr/pppppppp/8/8/8/8/8/QQQQKQQQ', turn: 'w' },
  { id: 'revenge', name: "Cats' revenge", desc: 'Now the cat has the queens', place: 'qqqqkqqq/8/8/8/8/8/PPPPPPPP/RNBQKBNR', turn: 'w' },
  { id: 'knights', name: 'Knight party', desc: 'Seven knights and three pawns', place: 'rnbqkbnr/pppppppp/8/8/8/8/3PPP2/NNNNKNNN', turn: 'w' },
  { id: 'nobacks', name: 'No back row', desc: 'The cat lost its back pieces', place: '4k3/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', turn: 'w' },
  { id: 'pawns', name: 'Pawn war', desc: 'Kings and pawns only', place: '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3', turn: 'w' },
  { id: 'mate', name: 'Finish it', desc: 'Mate in 1. Can you see it?', place: 'k7/8/1K6/8/8/8/7Q/8', turn: 'w' },
  { id: 'kings', name: 'Just kings', desc: 'Build your own from here', place: '4k3/8/8/8/8/8/8/4K3', turn: 'w' },
];

export function loadSetup(): SandboxSetup {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '') as SandboxSetup;
    if (s.fen && (s.player === 'w' || s.player === 'b') && s.catId) return s;
  } catch {
    /* fall through */
  }
  return { fen: `${START} w`, player: 'w', catId: 'nora' };
}

export function saveSetup(s: SandboxSetup) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** Cats you can play in the sandbox: every one you have unlocked, plus Robo Cat. */
function sandboxCats(): CatId[] {
  return [...LADDER.filter((id) => progress.isUnlocked(id)), 'robo'];
}

/** Placement → square map. */
function parsePlace(place: string): Record<string, string> {
  const out: Record<string, string> = {};
  const rows = place.split('/');
  if (rows.length !== 8) throw new Error('bad');
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else {
        if (!/[pnbrqkPNBRQK]/.test(ch) || f > 7) throw new Error('bad');
        out[FILES[f] + (8 - r)] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase();
        f++;
      }
    }
    if (f !== 8) throw new Error('bad');
  });
  return out;
}

function toPlace(sq: Record<string, string>): string {
  const rows: string[] = [];
  for (let r = 8; r >= 1; r--) {
    let row = '';
    let empty = 0;
    for (const f of FILES) {
      const p = sq[f + r];
      if (!p) empty++;
      else {
        if (empty) row += empty;
        empty = 0;
        row += p[0] === 'w' ? p[1] : p[1].toLowerCase();
      }
    }
    rows.push(row + (empty || ''));
  }
  return rows.join('/');
}

/** Swaps the colours and turns the board around: a White-side preset for someone playing Black. */
function mirror(place: string): string {
  return place
    .split('/')
    .reverse()
    .map((row) => [...row].map((ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase())).join(''))
    .join('/');
}

/** Castling rights the position allows: king and rook still on their home squares. */
function castling(sq: Record<string, string>): string {
  let c = '';
  if (sq.e1 === 'wK' && sq.h1 === 'wR') c += 'K';
  if (sq.e1 === 'wK' && sq.a1 === 'wR') c += 'Q';
  if (sq.e8 === 'bK' && sq.h8 === 'bR') c += 'k';
  if (sq.e8 === 'bK' && sq.a8 === 'bR') c += 'q';
  return c || '-';
}

/** The full FEN for a position, or why it cannot be played. */
export function checkPosition(sq: Record<string, string>, turn: Color): { fen: string; error: string | null } {
  const fen = `${toPlace(sq)} ${turn} ${castling(sq)} - 0 1`;
  const n = (code: string) => Object.values(sq).filter((p) => p === code).length;
  if (n('wK') !== 1 || n('bK') !== 1) {
    const which = n('wK') !== 1 ? 'White' : 'Black';
    return { fen, error: `${which} needs exactly one king (a cat king).` };
  }
  if (Object.entries(sq).some(([s, p]) => p[1] === 'P' && (s[1] === '1' || s[1] === '8'))) {
    return { fen, error: 'Pawns cannot stand on the first or last row.' };
  }
  // The cats' brains (Stockfish) only accept pieces a pawn could have become: every extra
  // queen, rook, bishop or knight needs a missing pawn of that colour.
  for (const side of ['w', 'b'] as const) {
    const pawns = n(side + 'P');
    const name = side === 'w' ? 'White' : 'Black';
    if (pawns > 8) return { fen, error: `${name} has more than 8 pawns.` };
    const extra = Math.max(0, n(side + 'Q') - 1) + Math.max(0, n(side + 'R') - 2) + Math.max(0, n(side + 'B') - 2) + Math.max(0, n(side + 'N') - 2);
    if (extra > 8 - pawns) {
      const over = extra - (8 - pawns);
      return {
        fen,
        error: `${name} has ${over} too many extra pieces. Each extra queen, rook, bishop or knight needs a missing pawn (like a pawn that got promoted). Remove ${over} pawn${over > 1 ? 's' : ''} or ${over} extra piece${over > 1 ? 's' : ''}.`,
      };
    }
  }
  let c: Chess;
  try {
    c = new Chess(fen);
  } catch (e) {
    return { fen, error: 'That position does not work.' };
  }
  // The side that just "moved" must not be in check: its king could be taken.
  try {
    const other = new Chess(`${toPlace(sq)} ${turn === 'w' ? 'b' : 'w'} - - 0 1`);
    if (other.inCheck()) return { fen, error: `${turn === 'w' ? 'Black' : 'White'} is in check but it is ${turn === 'w' ? "White's" : "Black's"} turn. Switch who moves first.` };
  } catch {
    /* ignore */
  }
  if (c.isCheckmate()) return { fen, error: 'That is already checkmate. Nothing left to play!' };
  if (c.isStalemate()) return { fen, error: 'That is stalemate: the side to move has no moves.' };
  if (c.isInsufficientMaterial()) return { fen, error: 'Not enough pieces for anyone to win. Add some!' };
  return { fen, error: null };
}

export function renderSandbox(h: { play(s: SandboxSetup): void }): { el: HTMLElement; cleanup: () => void } {
  const saved = loadSetup();
  let squares: Record<string, string>;
  let turn: Color;
  try {
    const [place, t] = saved.fen.split(' ');
    squares = parsePlace(place);
    turn = t === 'b' ? 'b' : 'w';
  } catch {
    squares = parsePlace(START);
    turn = 'w';
  }
  let player: Color = saved.player;
  let catId: CatId = sandboxCats().includes(saved.catId) ? saved.catId : 'nora';
  let tool: Tool = 'hand';
  let orientation: Color = player;
  const undoStack: string[] = [];

  const el = document.createElement('div');
  el.className = 'screen sandbox-page';
  const pal = (c: Color) =>
    ['K', 'Q', 'R', 'B', 'N', 'P'].map((t) => `<button class="sb-tool pc" data-tool="${c + t}" title="${c === 'w' ? 'White' : 'Black'} ${({ K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' } as Record<string, string>)[t]}"><img src="${pieceUrl(c + t)}" alt=""></button>`).join('');

  el.innerHTML = `
    <div class="sb-wrap">
      <header class="sb-head">
        <h1 class="page-title">${ICONS.sandbox}Sandbox</h1>
        <p>Put any pieces anywhere, give the cats extra queens or take theirs away, then play it out. Just for fun: no stars.</p>
      </header>
      <div class="sb-main">
        <div class="sb-boardcol">
          <div class="sb-bar top"></div>
          <div class="sb-board"></div>
          <div class="sb-bar bottom"></div>
          <div class="sb-tip">Pick a piece below and tap squares to place it. Tap it again to remove it. With the hand, drag pieces around or drag them off the board. Right-click removes.</div>
        </div>
        <aside class="sb-panel">
          <section class="card2 sb-tools">
            <div class="sb-palette">
              <div class="sb-row">${pal('w')}</div>
              <div class="sb-row">${pal('b')}</div>
              <div class="sb-row util">
                <button class="sb-tool" data-tool="hand" title="Move pieces">✋<span>Move</span></button>
                <button class="sb-tool" data-tool="erase" title="Remove pieces">🧽<span>Erase</span></button>
                <button class="sb-act undo-edit" title="Undo the last change">↶<span>Undo</span></button>
              </div>
            </div>
            <div class="sb-acts">
              <button class="ghost sb-start">Normal setup</button>
              <button class="ghost sb-clear">Clear board</button>
              <button class="ghost sb-flip">${ICONS.flip}Flip</button>
            </div>
          </section>

          <section class="card2 sb-opts">
            <div class="sb-opt"><label>You play</label><div class="seg sb-color"><button data-v="w">White</button><button data-v="b">Black</button></div></div>
            <div class="sb-opt"><label>Who moves first</label><div class="seg sb-turn"><button data-v="w">White</button><button data-v="b">Black</button></div></div>
            <div class="sb-opt col"><label>Opponent</label><div class="sb-cats"></div><div class="sb-robo" hidden><input type="range" min="100" max="${ROBO_MAX}" step="50"><span></span></div></div>
          </section>

          <section class="card2 sb-presets-card">
            <header><h2>${ICONS.star}Fun setups</h2></header>
            <div class="sb-presets">${PRESETS.map((p) => `<button class="sb-preset" data-id="${p.id}"><b>${p.name}</b><small>${p.desc}</small></button>`).join('')}</div>
          </section>

          <details class="sb-fen-box"><summary>Position code (FEN)</summary><input class="sb-fen" spellcheck="false"><small>Paste a FEN from another chess site to load it.</small></details>

          <div class="sb-error" hidden></div>
          <button class="primary big sb-play">${ICONS.play}<span>Play</span></button>
        </aside>
      </div>
    </div>`;

  const $ = <T extends HTMLElement = HTMLElement>(q: string) => el.querySelector<T>(q)!;
  const boardEl = $('.sb-board');

  const snapshot = () => `${toPlace(squares)} ${turn}`;
  const remember = () => {
    undoStack.push(snapshot());
    if (undoStack.length > 200) undoStack.shift();
  };

  function drawBoard() {
    const ranks = orientation === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
    const files = orientation === 'w' ? [...FILES] : [...FILES].reverse();
    let html = '';
    ranks.forEach((r, ri) =>
      files.forEach((f, fi) => {
        const s = f + r;
        const light = (FILES.indexOf(f) + r) % 2 === 1;
        const p = squares[s];
        const coords = `${fi === 0 ? `<i class="rk">${r}</i>` : ''}${ri === 7 ? `<i class="fl">${f}</i>` : ''}`;
        html += `<div class="sb-sq ${light ? 'light' : 'dark'} ${sel === s ? 'sel' : ''}" data-sq="${s}">${coords}${p ? `<img src="${pieceUrl(p)}" alt="" draggable="false">` : ''}</div>`;
      }),
    );
    boardEl.innerHTML = html;
  }

  function update() {
    drawBoard();
    const { fen, error } = checkPosition(squares, turn);
    const err = $('.sb-error');
    err.hidden = !error;
    err.textContent = error ?? '';
    $<HTMLButtonElement>('.sb-play').disabled = !!error;
    const fenInput = $<HTMLInputElement>('.sb-fen');
    if (document.activeElement !== fenInput) fenInput.value = fen;
    el.querySelectorAll<HTMLElement>('.sb-tool').forEach((b) => b.classList.toggle('on', b.dataset.tool === tool));
    el.querySelectorAll<HTMLElement>('.sb-color button').forEach((b) => b.classList.toggle('sel', b.dataset.v === player));
    el.querySelectorAll<HTMLElement>('.sb-turn button').forEach((b) => b.classList.toggle('sel', b.dataset.v === turn));
    $<HTMLButtonElement>('.undo-edit').disabled = !undoStack.length;
    // Material count for each side, shown above and below the board.
    const VAL: Record<string, number> = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
    const mat = (c: Color) => Object.values(squares).reduce((s, p) => s + (p[0] === c ? VAL[p[1]] : 0), 0);
    const cat = catById(catId === 'robo' ? 'robo' : catId);
    const them: Color = player === 'w' ? 'b' : 'w';
    const catBar = `<img src="${cat.avatar}" alt=""><b>${cat.name}</b><small>${catId === 'robo' ? eloLabel(roboElo()) : cat.elo} · ${them === 'w' ? 'White' : 'Black'}</small><span class="mat">${mat(them)} pts</span>`;
    const youBar = `<span class="you">${ICONS.you}</span><b>You</b><small>${player === 'w' ? 'White' : 'Black'}</small><span class="mat">${mat(player)} pts</span>`;
    const youBottom = orientation === player;
    $('.sb-bar.top').innerHTML = youBottom ? catBar : youBar;
    $('.sb-bar.bottom').innerHTML = youBottom ? youBar : catBar;
    saveSetup({ fen: snapshot(), player, catId });
  }

  function drawCats() {
    const unlocked = sandboxCats();
    const all: CatId[] = [...LADDER, 'robo'];
    $('.sb-cats').innerHTML = all
      .map((id) => {
        const c = catById(id);
        const ok = unlocked.includes(id);
        return `<button class="sb-cat ${id} ${id === catId ? 'sel' : ''}" data-id="${id}" ${ok ? '' : 'disabled'} title="${ok ? `${c.name} (${id === 'robo' ? 'any rating' : c.elo})` : 'Locked'}">
          <img src="${c.avatar}" alt="">${ok ? '' : `<i>${ICONS.lock}</i>`}<small>${ok ? (SHORT[id] ?? c.name.split(' ')[0]) : '???'}</small></button>`;
      })
      .join('');
    const robo = $('.sb-robo');
    robo.hidden = catId !== 'robo';
    const r = robo.querySelector<HTMLInputElement>('input')!;
    r.value = String(roboElo());
    robo.querySelector('span')!.textContent = eloLabel(roboElo());
  }

  // ---------- editing on the board ----------
  let sel: string | null = null;
  let painting: { mode: 'place' | 'erase'; code?: string; done: Set<string> } | null = null;
  let drag: { from: string; code: string; ghost: HTMLImageElement; moved: boolean } | null = null;

  const squareAt = (x: number, y: number): string | null => {
    const t = document.elementFromPoint(x, y)?.closest<HTMLElement>('.sb-sq');
    return t && boardEl.contains(t) ? t.dataset.sq! : null;
  };

  const paint = (s: string) => {
    if (!painting || painting.done.has(s)) return;
    painting.done.add(s);
    if (painting.mode === 'erase') delete squares[s];
    else squares[s] = painting.code!;
    update();
  };

  boardEl.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const s = squareAt(e.clientX, e.clientY);
    if (s && squares[s]) {
      remember();
      delete squares[s];
      sound('capture');
      update();
    }
  });

  boardEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const s = squareAt(e.clientX, e.clientY);
    if (!s) return;
    e.preventDefault();
    if (tool === 'hand') {
      if (sel && sel !== s) {
        // Second tap: move the selected piece here.
        remember();
        squares[s] = squares[sel];
        delete squares[sel];
        sel = null;
        sound('move');
        update();
        return;
      }
      const code = squares[s];
      if (!code) {
        sel = null;
        update();
        return;
      }
      const ghost = document.createElement('img');
      ghost.src = pieceUrl(code);
      ghost.className = 'sb-ghost';
      const size = boardEl.getBoundingClientRect().width / 8;
      ghost.style.width = ghost.style.height = `${size}px`;
      ghost.style.left = `${e.clientX - size / 2}px`;
      ghost.style.top = `${e.clientY - size / 2}px`;
      drag = { from: s, code, ghost, moved: false };
      boardEl.setPointerCapture(e.pointerId);
      return;
    }
    remember();
    if (tool === 'erase') painting = { mode: 'erase', done: new Set() };
    else if (squares[s] === tool) {
      // Tapping the same piece again takes it off.
      delete squares[s];
      sound('capture');
      update();
      painting = { mode: 'erase', done: new Set([s]) };
    } else {
      painting = { mode: 'place', code: tool, done: new Set() };
      sound('move');
    }
    boardEl.setPointerCapture(e.pointerId);
    paint(s);
  });

  boardEl.addEventListener('pointermove', (e) => {
    if (drag) {
      if (!drag.moved) {
        drag.moved = true;
        document.body.appendChild(drag.ghost);
        boardEl.querySelector(`[data-sq="${drag.from}"] img`)?.classList.add('lifted');
      }
      const size = parseFloat(drag.ghost.style.width);
      drag.ghost.style.left = `${e.clientX - size / 2}px`;
      drag.ghost.style.top = `${e.clientY - size / 2}px`;
      return;
    }
    if (painting) {
      const s = squareAt(e.clientX, e.clientY);
      if (s) paint(s);
    }
  });

  const endPointer = (e: PointerEvent) => {
    painting = null;
    if (!drag) return;
    const d = drag;
    drag = null;
    d.ghost.remove();
    if (!d.moved) {
      // A tap: select the piece, then tap where it goes.
      sel = sel === d.from ? null : d.from;
      update();
      return;
    }
    const to = squareAt(e.clientX, e.clientY);
    remember();
    delete squares[d.from];
    if (to) {
      squares[to] = d.code;
      sound('move');
    } else sound('capture'); // dragged off the board: gone
    sel = null;
    update();
  };
  boardEl.addEventListener('pointerup', endPointer);
  boardEl.addEventListener('pointercancel', (e) => endPointer(e));

  // ---------- controls ----------
  el.querySelectorAll<HTMLElement>('.sb-tool').forEach((b) =>
    b.addEventListener('click', () => {
      tool = b.dataset.tool!;
      sel = null;
      update();
    }),
  );
  $('.undo-edit').addEventListener('click', () => {
    const prev = undoStack.pop();
    if (!prev) return;
    const [place, t] = prev.split(' ');
    squares = parsePlace(place);
    turn = t as Color;
    update();
  });
  $('.sb-start').addEventListener('click', () => {
    remember();
    squares = parsePlace(START);
    turn = 'w';
    update();
  });
  $('.sb-clear').addEventListener('click', () => {
    remember();
    squares = {};
    update();
  });
  $('.sb-flip').addEventListener('click', () => {
    orientation = orientation === 'w' ? 'b' : 'w';
    update();
  });
  el.querySelectorAll<HTMLElement>('.sb-color button').forEach((b) =>
    b.addEventListener('click', () => {
      player = b.dataset.v as Color;
      orientation = player;
      update();
    }),
  );
  el.querySelectorAll<HTMLElement>('.sb-turn button').forEach((b) =>
    b.addEventListener('click', () => {
      remember();
      turn = b.dataset.v as Color;
      update();
    }),
  );
  $('.sb-cats').addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.sb-cat');
    if (!b || b.disabled) return;
    catId = b.dataset.id as CatId;
    drawCats();
    update();
  });
  const roboInput = $<HTMLInputElement>('.sb-robo input');
  roboInput.addEventListener('input', () => {
    setRoboElo(Number(roboInput.value));
    $('.sb-robo span').textContent = eloLabel(roboElo());
    update();
  });
  el.querySelectorAll<HTMLElement>('.sb-preset').forEach((b) =>
    b.addEventListener('click', () => {
      const p = PRESETS.find((x) => x.id === b.dataset.id)!;
      remember();
      // Presets are written for White; playing Black, your side gets the White-side treatment.
      squares = parsePlace(player === 'w' ? p.place : mirror(p.place));
      turn = player === 'w' ? p.turn : p.turn === 'w' ? 'b' : 'w';
      sel = null;
      sound('move');
      update();
    }),
  );
  const fenInput = $<HTMLInputElement>('.sb-fen');
  fenInput.addEventListener('change', () => {
    const [place, t] = fenInput.value.trim().split(/\s+/);
    try {
      const sq = parsePlace(place);
      remember();
      squares = sq;
      turn = t === 'b' ? 'b' : 'w';
      update();
    } catch {
      const err = $('.sb-error');
      err.hidden = false;
      err.textContent = "That position code doesn't look right.";
    }
  });
  $('.sb-play').addEventListener('click', () => {
    const { fen, error } = checkPosition(squares, turn);
    if (error) return;
    h.play({ fen, player, catId });
  });

  drawCats();
  update();
  return { el, cleanup: () => document.querySelectorAll('.sb-ghost').forEach((g) => g.remove()) };
}
