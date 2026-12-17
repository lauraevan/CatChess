import { Chess } from 'chess.js';
import { catById, eloLabel, EVENT_CATS, LADDER, ROBO_MAX, roboElo, setRoboElo, type CatId } from './cats';
import * as progress from './progress';
import { boardPieceUrl, pieceUrl, type Blindfold } from './settings';
import { ICONS } from './icons';
import { play as sound } from './sound';
import { EXTRA_KINDS, inCheck, status, type CPiece, type CState, type ExtraKind, type Kind } from './engine/customRules';

type Color = 'w' | 'b';
type Tool = 'hand' | 'erase' | 'custom' | string; // or a piece code such as 'wQ'

/** What makes a piece special. Kept by the square of its bottom-left corner. */
export interface Mods {
  hp?: number;
  size?: 2 | 3;
  tint?: string;
  extra?: ExtraKind[];
}

export interface SandboxSetup {
  /** Piece placement plus side to move, as a FEN (giants appear once, on their bottom-left square). */
  fen: string;
  player: Color;
  catId: CatId;
  mods?: Record<string, Mods>;
}

const KEY = 'catchess.sandbox.v1';
const SHORT: Partial<Record<CatId, string>> = { mittens: 'Mittens', polite: 'Beluga', bigeyes: 'Mei Mei', oiia: 'Oiao', nyan: 'Nyan', toy: 'Cat Toy', sleepy: 'Sleepy', babyeric: 'Baby Eric', sonnyjr: 'Sonny Jr.', robo: 'Robo' };
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
const FILES = 'abcdefgh';
const KIND_NAME: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };
const TINTS = ['#ff4d6d', '#ff9f1c', '#ffd23f', '#3ddc97', '#4cc9f0', '#4361ee', '#b388ff', '#ff7ad9', '#8d6e63'];

/** Fun starting points, written as if you are White (flipped when you play Black). */
const PRESETS: { id: string; name: string; desc: string; place: string; turn: Color; mods?: Record<string, Mods> }[] = [
  { id: 'start', name: 'Normal game', desc: 'The usual setup', place: START, turn: 'w' },
  { id: 'queens', name: 'Queen army', desc: 'Your whole back row is queens', place: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/QQQQKQQQ', turn: 'w' },
  { id: 'revenge', name: "Cats' revenge", desc: 'Now the cat has the queens', place: 'qqqqkqqq/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', turn: 'w' },
  { id: 'giant', name: 'Giant knight', desc: 'Your 2x2 knight hits 4 squares', place: 'rnbqkbnr/pppppppp/8/8/8/8/P2PPPPP/RN1QKBNR', turn: 'w', mods: { b1: { size: 2, tint: '#4cc9f0' } } },
  { id: 'titan', name: 'Titan rook', desc: 'Your 3x3 rook takes 10 hits', place: 'rnbqkbnr/pppppppp/8/8/8/8/3PPPPP/R2QKBNR', turn: 'w', mods: { a1: { size: 3, hp: 10, tint: '#ff9f1c' } } },
  { id: 'tank', name: 'Tank queens', desc: 'Queens that take 3 hits', place: START, turn: 'w', mods: { d1: { hp: 3, tint: '#3ddc97' }, d8: { hp: 3, tint: '#ff4d6d' } } },
  { id: 'boss', name: 'Boss rook', desc: 'The cat has a huge 4-hit rook', place: 'rnbqkb2/ppppppr1/8/8/8/8/PPPPPPPP/RNBQKBNR', turn: 'w', mods: { g7: { size: 2, hp: 4, tint: '#b388ff' } } },
  { id: 'super', name: 'Super pawns', desc: 'Your pawns also move like kings', place: START, turn: 'w', mods: Object.fromEntries([...FILES].map((f) => [`${f}2`, { extra: ['k'] as ExtraKind[], tint: '#ffd23f' }])) },
  { id: 'knights', name: 'Knight party', desc: 'Eight knights vs a normal army', place: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/NNNNKNNN', turn: 'w' },
  { id: 'double', name: 'Double army', desc: 'Two full armies each. Chaos.', place: 'rnbqkbnr/pppppppp/rnbqqbnr/pppppppp/PPPPPPPP/RNBQQBNR/PPPPPPPP/RNBQKBNR', turn: 'w' },
  { id: 'pawns', name: 'Pawn war', desc: 'Kings and pawns only', place: '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3', turn: 'w' },
  { id: 'mate', name: 'Finish it', desc: 'Mate in 1. Can you see it?', place: 'k7/8/1K6/8/8/8/7Q/8', turn: 'w' },
  { id: 'kings', name: 'Just kings', desc: 'Build your own from here', place: '4k3/8/8/8/8/8/8/4K3', turn: 'w' },
];

export function loadSetup(): SandboxSetup {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '') as SandboxSetup;
    if (s.fen && (s.player === 'w' || s.player === 'b') && s.catId) {
      for (const m of Object.values(s.mods ?? {})) {
        if (m.hp !== undefined) m.hp = clampHp(m.hp);
        if (m.size !== 2 && m.size !== 3) delete m.size;
      }
      return s;
    }
  } catch {
    /* fall through */
  }
  return { fen: `${START} w`, player: 'w', catId: 'nora' };
}

/** Hits to take: any whole number from 1 up to MAX_HP. */
export const MAX_HP = 999;
export const clampHp = (n: number) => Math.max(1, Math.min(MAX_HP, Math.round(Number(n)) || 1));

export function saveSetup(s: SandboxSetup) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** Cats you can play in the sandbox: every one you have unlocked, all the meme cats, plus Robo Cat. */
function sandboxCats(): CatId[] {
  return [...LADDER.filter((id) => progress.isUnlocked(id)), ...EVENT_CATS, 'robo'];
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

function mirrorMods(mods: Record<string, Mods>): Record<string, Mods> {
  const out: Record<string, Mods> = {};
  for (const [sq, m] of Object.entries(mods)) {
    const r = Number(sq[1]) - 1;
    out[sq[0] + (8 - r - (m.size ?? 1) + 1)] = { ...m };
  }
  return out;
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

const fr = (sq: string) => [FILES.indexOf(sq[0]), Number(sq[1]) - 1] as const;
const name = (f: number, r: number) => FILES[f] + (r + 1);

/** The squares a piece covers: one, or four for a giant. */
function footprint(sq: string, size: number): string[] {
  const [f, r] = fr(sq);
  const out: string[] = [];
  for (let df = 0; df < size; df++) for (let dr = 0; dr < size; dr++) out.push(name(f + df, r + dr));
  return out;
}

/** Whether a piece's mods change the rules (a colour alone does not). */
export function modChangesRules(m: Mods | undefined): boolean {
  return !!m && ((m.hp ?? 1) > 1 || (m.size ?? 1) > 1 || !!m.extra?.length);
}

export function hasRuleMods(mods: Record<string, Mods> | undefined): boolean {
  return !!mods && Object.values(mods).some(modChangesRules);
}

/** The editor's position as a custom-rules game state. */
export function toCustomState(squares: Record<string, string>, mods: Record<string, Mods>, turn: Color): CState {
  let id = 0;
  const pieces: CPiece[] = Object.entries(squares).map(([sq, code]) => {
    const m = mods[sq] ?? {};
    const [f, r] = fr(sq);
    const hp = code[1] === 'K' ? 1 : (m.hp ?? 1);
    return {
      id: ++id,
      color: code[0] as Color,
      kind: code[1].toLowerCase() as Kind,
      f,
      r,
      size: code[1] === 'K' ? 1 : (m.size ?? 1),
      hp,
      maxHp: hp,
      tint: m.tint,
      extra: code[1] === 'K' ? [] : [...(m.extra ?? [])],
    };
  });
  return { pieces, turn, ply: 0 };
}

/** The full FEN for a position, or why it cannot be played. */
export function checkPosition(sq: Record<string, string>, turn: Color, mods: Record<string, Mods> = {}): { fen: string; error: string | null } {
  const fen = `${toPlace(sq)} ${turn} ${castling(sq)} - 0 1`;
  const n = (code: string) => Object.values(sq).filter((p) => p === code).length;
  if (n('wK') !== 1 || n('bK') !== 1) {
    const which = n('wK') !== 1 ? 'White' : 'Black';
    return { fen, error: `${which} needs exactly one king (a cat king).` };
  }
  const lastRow = (s: string, code: string) => footprint(s, mods[s]?.size ?? 1).some((x) => x[1] === (code[0] === 'w' ? '8' : '1')) || s[1] === (code[0] === 'w' ? '1' : '8');
  if (Object.entries(sq).some(([s, p]) => p[1] === 'P' && lastRow(s, p))) {
    return { fen, error: 'Pawns cannot stand on the first or last row.' };
  }
  const other = turn === 'w' ? 'Black' : 'White';
  const switchMsg = `${other} is in check but it is ${turn === 'w' ? "White's" : "Black's"} turn. Switch who moves first.`;
  if (hasRuleMods(mods)) {
    // Custom pieces: the custom rules decide.
    const s = toCustomState(sq, mods, turn);
    if (inCheck(s, turn === 'w' ? 'b' : 'w')) return { fen, error: switchMsg };
    const st = status(s);
    if (st.over) return { fen, error: st.why === 'by checkmate' ? 'That is already checkmate. Nothing left to play!' : st.why === 'by stalemate' ? 'That is stalemate: the side to move has no moves.' : 'Add some pieces: only kings left.' };
    return { fen, error: null };
  }
  let c: Chess;
  try {
    c = new Chess(fen);
  } catch {
    return { fen, error: 'That position does not work.' };
  }
  // The side that just "moved" must not be in check: its king could be taken.
  try {
    const o = new Chess(`${toPlace(sq)} ${turn === 'w' ? 'b' : 'w'} - - 0 1`);
    if (o.inCheck()) return { fen, error: switchMsg };
  } catch {
    /* ignore */
  }
  if (c.isCheckmate()) return { fen, error: 'That is already checkmate. Nothing left to play!' };
  if (c.isStalemate()) return { fen, error: 'That is stalemate: the side to move has no moves.' };
  if (c.isInsufficientMaterial()) return { fen, error: 'Not enough pieces for anyone to win. Add some!' };
  return { fen, error: null };
}

/** A piece image with its colour, hit pips and size, for the editor and the custom game. */
export function pieceHtml(code: string, m: Mods | undefined, hpNow?: number, blind: Blindfold = 'off'): string {
  // Blindfold shows a paw print (or nothing) and hides the extra-move badges, which would give the piece away.
  const url = boardPieceUrl(code, blind);
  const tint = m?.tint ? ` style="--tint:${m.tint};--pimg:url(&quot;${new URL(url, location.href).href}&quot;)"` : '';
  const max = m?.hp ?? 1;
  const hp = hpNow ?? max;
  // Up to 5 hits show as dots; more show as a heart with a number.
  const pips =
    max <= 1 || blind === 'hidden'
      ? ''
      : max <= 5
        ? `<span class="hp">${Array.from({ length: max }, (_, i) => `<i class="${i < hp ? 'on' : ''}"></i>`).join('')}</span>`
        : `<span class="hp num" title="${hp} of ${max} hits left">♥ ${hp < max ? `${hp}/${max}` : max}</span>`;
  const extra =
    m?.extra?.length && blind === 'off' ? `<span class="xm">${m.extra.map((k) => `<img src="${pieceUrl((code[0] === 'w' ? 'w' : 'b') + k.toUpperCase())}" alt="">`).join('')}</span>` : '';
  return `<span class="pc-wrap${m?.tint ? ` tinted${code[0] === 'b' ? ' tint-dark' : ''}` : ''}"${tint}><img src="${url}" alt="" draggable="false"></span>${pips}${extra}`;
}

export function renderSandbox(h: { play(s: SandboxSetup): void }): { el: HTMLElement; cleanup: () => void } {
  const saved = loadSetup();
  let squares: Record<string, string>;
  let mods: Record<string, Mods> = {};
  let turn: Color;
  try {
    const [place, t] = saved.fen.split(' ');
    squares = parsePlace(place);
    turn = t === 'b' ? 'b' : 'w';
    for (const [sq, m] of Object.entries(saved.mods ?? {})) if (squares[sq]) mods[sq] = m;
  } catch {
    squares = parsePlace(START);
    turn = 'w';
  }
  let player: Color = saved.player;
  let catId: CatId = sandboxCats().includes(saved.catId) ? saved.catId : 'nora';
  let tool: Tool = 'hand';
  let orientation: Color = player;
  let custSel: string | null = null;
  const undoStack: string[] = [];

  const el = document.createElement('div');
  el.className = 'screen sandbox-page';
  const pal = (c: Color) =>
    ['K', 'Q', 'R', 'B', 'N', 'P'].map((t) => `<button class="sb-tool pc" data-tool="${c + t}" title="${c === 'w' ? 'White' : 'Black'} ${KIND_NAME[t]}"><img src="${pieceUrl(c + t)}" alt=""></button>`).join('');

  el.innerHTML = `
    <div class="sb-wrap">
      <header class="sb-head">
        <h1 class="page-title">${ICONS.sandbox}Sandbox</h1>
        <p>Put any pieces anywhere, make them giant, tougher or colourful, give the cats extra queens or take theirs away, then play it out. Just for fun: no stars.</p>
      </header>
      <div class="sb-main">
        <div class="sb-boardcol">
          <div class="sb-bar top"></div>
          <div class="sb-boardbox"><div class="sb-board"></div><div class="sb-pieces"></div></div>
          <div class="sb-bar bottom"></div>
          <div class="sb-tip"></div>
        </div>
        <aside class="sb-panel">
          <section class="card2 sb-tools">
            <div class="sb-palette">
              <div class="sb-row">${pal('w')}</div>
              <div class="sb-row">${pal('b')}</div>
              <div class="sb-row util">
                <button class="sb-tool" data-tool="hand" title="Move pieces">✋<span>Move</span></button>
                <button class="sb-tool" data-tool="custom" title="Customize a piece">🎨<span>Customize</span></button>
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

          <section class="card2 sb-cust" hidden></section>

          <section class="card2 sb-opts">
            <div class="sb-opt"><label>You play</label><div class="seg sb-color"><button data-v="w">White</button><button data-v="b">Black</button></div></div>
            <div class="sb-opt"><label>Who moves first</label><div class="seg sb-turn"><button data-v="w">White</button><button data-v="b">Black</button></div></div>
            <div class="sb-opt col"><label>Opponent</label><div class="sb-cats"></div><div class="sb-robo" hidden><input type="range" min="100" max="${ROBO_MAX}" step="50"><span></span></div></div>
          </section>

          <section class="card2 sb-presets-card">
            <header><h2>${ICONS.star}Fun setups</h2></header>
            <div class="sb-presets">${PRESETS.map((p) => `<button class="sb-preset" data-id="${p.id}"><b>${p.name}</b><small>${p.desc}</small></button>`).join('')}</div>
          </section>

          <details class="sb-fen-box"><summary>Position code (FEN)</summary><input class="sb-fen" spellcheck="false"><small>Paste a FEN from another chess site to load it. Custom pieces are not part of the code.</small></details>

          <div class="sb-rules" hidden></div>
          <div class="sb-error" hidden></div>
          <button class="primary big sb-play">${ICONS.play}<span>Play</span></button>
        </aside>
      </div>
    </div>`;

  const $ = <T extends HTMLElement = HTMLElement>(q: string) => el.querySelector<T>(q)!;
  const boardEl = $('.sb-board');
  const piecesEl = $('.sb-pieces');

  const snapshot = () => JSON.stringify({ place: toPlace(squares), turn, mods });
  const remember = () => {
    undoStack.push(snapshot());
    if (undoStack.length > 200) undoStack.shift();
  };

  /** Which piece (by its corner square) covers each square. */
  const coverMap = () => {
    const out: Record<string, string> = {};
    for (const sq of Object.keys(squares)) for (const s of footprint(sq, mods[sq]?.size ?? 1)) out[s] = sq;
    return out;
  };
  const removeAt = (sq: string) => {
    const a = coverMap()[sq];
    if (!a) return false;
    delete squares[a];
    delete mods[a];
    if (custSel === a) custSel = null;
    return true;
  };
  /** Puts a piece (with its mods) at `anchor`, clearing anything under it. */
  const putPiece = (anchor: string, code: string, m?: Mods) => {
    const size = code[1] === 'K' ? 1 : (m?.size ?? 1);
    const [f0, r0] = fr(anchor);
    let a = name(Math.min(f0, 8 - size), Math.min(r0, 8 - size));
    // A big piece should not squash a king: slide it to another spot that still covers the square, if there is one.
    if (size > 1) {
      const cover = coverMap();
      const hitsKing = (x: string) => footprint(x, size).some((s) => cover[s] && squares[cover[s]][1] === 'K');
      if (hitsKing(a)) {
        const others: string[] = [];
        for (let f = Math.max(0, f0 - size + 1); f <= Math.min(f0, 8 - size); f++)
          for (let r = Math.max(0, r0 - size + 1); r <= Math.min(r0, 8 - size); r++) others.push(name(f, r));
        const free = others.filter((x) => !hitsKing(x));
        const under = (x: string) => new Set(footprint(x, size).map((s) => cover[s]).filter(Boolean)).size;
        if (free.length) a = free.sort((x, y) => under(x) - under(y))[0];
      }
    }
    for (const s of footprint(a, size)) removeAt(s);
    squares[a] = code;
    if (m && Object.keys(m).length) mods[a] = m;
    else delete mods[a];
    return a;
  };

  function drawBoard() {
    const ranks = orientation === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
    const files = orientation === 'w' ? [...FILES] : [...FILES].reverse();
    const cover = coverMap();
    let html = '';
    ranks.forEach((r, ri) =>
      files.forEach((f, fi) => {
        const s = f + r;
        const light = (FILES.indexOf(f) + r) % 2 === 1;
        const on = sel && cover[s] === sel ? 'sel' : custSel && cover[s] === custSel ? 'csel' : '';
        const coords = `${fi === 0 ? `<i class="rk">${r}</i>` : ''}${ri === 7 ? `<i class="fl">${f}</i>` : ''}`;
        html += `<div class="sb-sq ${light ? 'light' : 'dark'} ${on}" data-sq="${s}">${coords}</div>`;
      }),
    );
    boardEl.innerHTML = html;
    // Pieces sit on a layer above, so giants can span four squares.
    piecesEl.innerHTML = Object.entries(squares)
      .map(([sq, code]) => {
        const m = mods[sq];
        const size = m?.size ?? 1;
        const [f, r] = fr(sq);
        const x = orientation === 'w' ? f : 8 - f - size;
        const y = orientation === 'w' ? 8 - r - size : r;
        return `<div class="sb-pc ${size > 1 ? 'giant' : ''} ${size === 3 ? 'huge' : ''} ${drag?.from === sq && drag.moved ? 'lifted' : ''}" style="left:${x * 12.5}%;top:${y * 12.5}%;width:${size * 12.5}%;height:${size * 12.5}%">${pieceHtml(code, m)}</div>`;
      })
      .join('');
  }

  function drawCustom() {
    const box = $('.sb-cust');
    box.hidden = tool !== 'custom';
    if (box.hidden) return;
    if (!custSel || !squares[custSel]) {
      box.innerHTML = `<header><h2>🎨 Customize</h2></header><p class="sb-cnote">Tap a piece on the board to change it: more hits, giant size, a new colour or extra moves.</p>`;
      return;
    }
    const code = squares[custSel];
    const m = mods[custSel] ?? {};
    const king = code[1] === 'K';
    const hp = m.hp ?? 1;
    const seg = (key: string, opts: [string, string][], cur: string, disabled = false) =>
      `<div class="seg sb-cseg" data-k="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${v === cur ? 'sel' : ''}" ${disabled ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
    box.innerHTML = `
      <header><h2>🎨 Customize</h2><button class="ghost sb-cdone">Done</button></header>
      <div class="sb-cpiece"><div class="sb-cpv ${(m.size ?? 1) > 1 ? 'giant' : ''}">${pieceHtml(code, m)}</div>
        <div><b>${code[0] === 'w' ? 'White' : 'Black'} ${KIND_NAME[code[1]]}</b><small>on ${custSel}${m.size ? ` (${m.size}x${m.size}, ${footprint(custSel, m.size).join(' ')})` : ''}</small></div></div>
      ${king ? '<p class="sb-cnote">Kings stay normal (1 hit, 1x1, no extra moves) so checkmate still works. You can still colour them.</p>' : ''}
      <div class="sb-crow"><label>Hits to take</label><div class="sb-hp">${seg('hp', [['1', '1'], ['2', '2'], ['3', '3'], ['5', '5'], ['10', '10']], String(hp), king)}
        <label class="sb-hpn" title="Any number of hits, 1 to ${MAX_HP}"><span>Any</span><input type="number" min="1" max="${MAX_HP}" step="1" inputmode="numeric" value="${hp}" ${king ? 'disabled' : ''}></label></div></div>
      <div class="sb-crow"><label>Size</label>${seg('size', [['1', '1x1'], ['2', '2x2'], ['3', '3x3']], String(m.size ?? 1), king)}</div>
      <div class="sb-crow"><label>Colour</label><div class="sb-tints">
        <button class="sb-tint none ${m.tint ? '' : 'sel'}" data-tint="" title="No colour">∅</button>
        ${TINTS.map((t) => `<button class="sb-tint ${m.tint === t ? 'sel' : ''}" data-tint="${t}" style="background:${t}" title="${t}"></button>`).join('')}
        <label class="sb-tint pick" title="Any colour"><input type="color" value="${m.tint && !TINTS.includes(m.tint) ? m.tint : '#ff8800'}">+</label>
      </div></div>
      <div class="sb-crow"><label>Extra moves</label><div class="sb-extras">${EXTRA_KINDS.map(
        (k) => `<button class="sb-extra ${m.extra?.includes(k) ? 'sel' : ''}" data-x="${k}" ${king || k === code[1].toLowerCase() ? 'disabled' : ''} title="Also moves like a ${KIND_NAME[k.toUpperCase()]}"><img src="${pieceUrl(code[0] + k.toUpperCase())}" alt="">${KIND_NAME[k.toUpperCase()]}</button>`,
      ).join('')}</div></div>
      <div class="sb-cbtns"><button class="ghost sb-call">Copy to all ${code[0] === 'w' ? 'white' : 'black'} ${KIND_NAME[code[1]]}s</button><button class="ghost sb-creset">Make it normal</button></div>`;
  }

  function update() {
    drawBoard();
    drawCustom();
    const { fen, error } = checkPosition(squares, turn, mods);
    const err = $('.sb-error');
    err.hidden = !error;
    err.textContent = error ?? '';
    $<HTMLButtonElement>('.sb-play').disabled = !!error;
    const rules = $('.sb-rules');
    rules.hidden = !hasRuleMods(mods);
    rules.innerHTML = '<b>Custom pieces in play.</b> The cat uses a simpler brain made for custom rules (its rating will not really apply). No castling or en passant.';
    const fenInput = $<HTMLInputElement>('.sb-fen');
    if (document.activeElement !== fenInput) fenInput.value = fen;
    el.querySelectorAll<HTMLElement>('.sb-tool').forEach((b) => b.classList.toggle('on', b.dataset.tool === tool));
    el.querySelectorAll<HTMLElement>('.sb-color button').forEach((b) => b.classList.toggle('sel', b.dataset.v === player));
    el.querySelectorAll<HTMLElement>('.sb-turn button').forEach((b) => b.classList.toggle('sel', b.dataset.v === turn));
    $<HTMLButtonElement>('.undo-edit').disabled = !undoStack.length;
    $('.sb-tip').textContent =
      tool === 'custom'
        ? 'Tap any piece to customize it.'
        : 'Pick a piece below and tap squares to place it. Tap it again to remove it. With the hand, drag pieces around or drag them off the board. Right-click removes.';
    // Rough strength of each side, shown above and below the board.
    const VAL: Record<string, number> = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
    const mat = (c: Color) =>
      Object.entries(squares).reduce((s, [sq, p]) => {
        if (p[0] !== c) return s;
        const m = mods[sq];
        return s + VAL[p[1]] * Math.min(m?.hp ?? 1, 30) * (m?.size ?? 1) + (m?.extra?.reduce((t, k) => t + VAL[k.toUpperCase()] / 3, 0) ?? 0);
      }, 0);
    const cat = catById(catId);
    const them: Color = player === 'w' ? 'b' : 'w';
    const catBar = `<img src="${cat.avatar}" alt=""><b>${cat.name}</b><small>${catId === 'robo' ? eloLabel(roboElo()) : cat.elo} · ${them === 'w' ? 'White' : 'Black'}</small><span class="mat">${Math.round(mat(them))} pts</span>`;
    const youBar = `<span class="you">${ICONS.you}</span><b>You</b><small>${player === 'w' ? 'White' : 'Black'}</small><span class="mat">${Math.round(mat(player))} pts</span>`;
    const youBottom = orientation === player;
    $('.sb-bar.top').innerHTML = youBottom ? catBar : youBar;
    $('.sb-bar.bottom').innerHTML = youBottom ? youBar : catBar;
    saveSetup({ fen: `${toPlace(squares)} ${turn}`, player, catId, mods });
  }

  function drawCats() {
    const unlocked = sandboxCats();
    const all: CatId[] = [...LADDER, ...EVENT_CATS, 'robo'];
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
  let drag: { from: string; code: string; ghost: HTMLElement; moved: boolean; offF: number; offR: number } | null = null;

  const squareAt = (x: number, y: number): string | null => {
    const t = document.elementsFromPoint(x, y).find((e) => e.classList.contains('sb-sq')) as HTMLElement | undefined;
    return t && boardEl.contains(t) ? t.dataset.sq! : null;
  };

  const paint = (s: string) => {
    if (!painting || painting.done.has(s)) return;
    painting.done.add(s);
    if (painting.mode === 'erase') removeAt(s);
    else putPiece(s, painting.code!);
    update();
  };

  boardEl.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const s = squareAt(e.clientX, e.clientY);
    if (s && coverMap()[s]) {
      remember();
      removeAt(s);
      sound('capture');
      update();
    }
  });

  const moveTo = (from: string, to: string) => {
    remember();
    const code = squares[from];
    const m = mods[from];
    delete squares[from];
    delete mods[from];
    putPiece(to, code, m);
  };

  boardEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const s = squareAt(e.clientX, e.clientY);
    if (!s) return;
    e.preventDefault();
    const cover = coverMap();
    if (tool === 'custom') {
      custSel = cover[s] ?? null;
      if (custSel) sound('move');
      update();
      return;
    }
    if (tool === 'hand') {
      if (sel && cover[s] !== sel) {
        // Second tap: move the selected piece here.
        moveTo(sel, s);
        sel = null;
        sound('move');
        update();
        return;
      }
      const anchor = cover[s];
      if (!anchor) {
        sel = null;
        update();
        return;
      }
      const size = mods[anchor]?.size ?? 1;
      const ghost = document.createElement('div');
      ghost.className = 'sb-ghost';
      ghost.innerHTML = pieceHtml(squares[anchor], mods[anchor]);
      const cell = boardEl.getBoundingClientRect().width / 8;
      ghost.style.width = ghost.style.height = `${cell * size}px`;
      ghost.style.left = `${e.clientX - (cell * size) / 2}px`;
      ghost.style.top = `${e.clientY - (cell * size) / 2}px`;
      const [af, ar] = fr(anchor);
      const [sf, sr] = fr(s);
      drag = { from: anchor, code: squares[anchor], ghost, moved: false, offF: sf - af, offR: sr - ar };
      boardEl.setPointerCapture(e.pointerId);
      return;
    }
    remember();
    if (tool === 'erase') painting = { mode: 'erase', done: new Set() };
    else if (cover[s] === s && squares[s] === tool) {
      // Tapping the same piece again takes it off.
      removeAt(s);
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
        drawBoard();
      }
      const w = parseFloat(drag.ghost.style.width);
      drag.ghost.style.left = `${e.clientX - w / 2}px`;
      drag.ghost.style.top = `${e.clientY - w / 2}px`;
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
    if (to) {
      // Keep the grabbed square under the pointer for giants.
      const [tf, tr] = fr(to);
      const size = mods[d.from]?.size ?? 1;
      const nf = Math.max(0, Math.min(8 - size, tf - d.offF));
      const nr = Math.max(0, Math.min(8 - size, tr - d.offR));
      moveTo(d.from, name(nf, nr));
      sound('move');
    } else {
      remember();
      delete squares[d.from];
      delete mods[d.from];
      sound('capture'); // dragged off the board: gone
    }
    sel = null;
    update();
  };
  boardEl.addEventListener('pointerup', endPointer);
  boardEl.addEventListener('pointercancel', (e) => endPointer(e));

  // ---------- the customize panel ----------
  const editMods = (fn: (m: Mods) => void) => {
    if (!custSel || !squares[custSel]) return;
    remember();
    const m: Mods = { ...(mods[custSel] ?? {}) };
    fn(m);
    if (m.hp === 1) delete m.hp;
    if (!m.tint) delete m.tint;
    if (!m.extra?.length) delete m.extra;
    if (m.size !== 2 && m.size !== 3) delete m.size;
    const code = squares[custSel];
    delete squares[custSel];
    delete mods[custSel];
    custSel = putPiece(custSel, code, m);
    update();
  };
  $('.sb-cust').addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const sb = t.closest<HTMLButtonElement>('.sb-cseg button');
    const tint = t.closest<HTMLElement>('[data-tint]');
    const x = t.closest<HTMLButtonElement>('.sb-extra');
    if (sb && !sb.disabled) {
      const k = sb.closest<HTMLElement>('.sb-cseg')!.dataset.k;
      const v = Number(sb.dataset.v);
      editMods((m) => {
        if (k === 'hp') m.hp = clampHp(v);
        else m.size = v === 2 || v === 3 ? v : undefined;
      });
      sound(k === 'size' ? 'capture' : 'move');
    } else if (tint) editMods((m) => (m.tint = tint.dataset.tint || undefined));
    else if (x && !x.disabled) {
      const k = x.dataset.x as ExtraKind;
      editMods((m) => (m.extra = m.extra?.includes(k) ? m.extra.filter((y) => y !== k) : [...(m.extra ?? []), k]));
    } else if (t.closest('.sb-creset')) editMods((m) => Object.keys(m).forEach((key) => delete m[key as keyof Mods]));
    else if (t.closest('.sb-cdone')) {
      custSel = null;
      tool = 'hand';
      update();
    } else if (t.closest('.sb-call') && custSel) {
      remember();
      const code = squares[custSel];
      const src = { ...(mods[custSel] ?? {}) };
      for (const [sq, c] of Object.entries({ ...squares })) {
        if (c !== code || sq === custSel || !squares[sq]) continue;
        delete squares[sq];
        delete mods[sq];
        putPiece(sq, c, { ...src, extra: src.extra ? [...src.extra] : undefined });
      }
      update();
    }
  });
  $('.sb-cust').addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.type === 'color') editMods((m) => (m.tint = t.value));
  });
  // Any number of hits: applied when the box is left or Enter is pressed (redrawing on each key would lose focus).
  $('.sb-cust').addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (!t.closest('.sb-hpn') || t.value === '') return;
    editMods((m) => (m.hp = clampHp(Number(t.value))));
    sound('move');
  });
  $('.sb-cust').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.target as HTMLElement).closest('.sb-hpn')) (e.target as HTMLInputElement).blur();
  });

  // ---------- controls ----------
  el.querySelectorAll<HTMLElement>('.sb-tool').forEach((b) =>
    b.addEventListener('click', () => {
      tool = b.dataset.tool!;
      sel = null;
      if (tool !== 'custom') custSel = null;
      update();
    }),
  );
  $('.undo-edit').addEventListener('click', () => {
    const prev = undoStack.pop();
    if (!prev) return;
    const s = JSON.parse(prev) as { place: string; turn: Color; mods: Record<string, Mods> };
    squares = parsePlace(s.place);
    turn = s.turn;
    mods = s.mods;
    if (custSel && !squares[custSel]) custSel = null;
    update();
  });
  $('.sb-start').addEventListener('click', () => {
    remember();
    squares = parsePlace(START);
    mods = {};
    custSel = null;
    turn = 'w';
    update();
  });
  $('.sb-clear').addEventListener('click', () => {
    remember();
    squares = {};
    mods = {};
    custSel = null;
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
      const pm = JSON.parse(JSON.stringify(p.mods ?? {})) as Record<string, Mods>;
      mods = player === 'w' ? pm : mirrorMods(pm);
      turn = player === 'w' ? p.turn : p.turn === 'w' ? 'b' : 'w';
      sel = null;
      custSel = null;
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
      mods = {};
      turn = t === 'b' ? 'b' : 'w';
      update();
    } catch {
      const err = $('.sb-error');
      err.hidden = false;
      err.textContent = "That position code doesn't look right.";
    }
  });
  $('.sb-play').addEventListener('click', () => {
    const { fen, error } = checkPosition(squares, turn, mods);
    if (error) return;
    h.play({ fen, player, catId, mods: JSON.parse(JSON.stringify(mods)) });
  });

  drawCats();
  update();
  return { el, cleanup: () => document.querySelectorAll('.sb-ghost').forEach((g) => g.remove()) };
}

/** A saved setup as a custom-rules game state. */
export function setupState(s: SandboxSetup): CState {
  const [place, t] = s.fen.split(' ');
  return toCustomState(parsePlace(place), s.mods ?? {}, t === 'b' ? 'b' : 'w');
}

/** A custom game's position back into an editor setup (pieces keep their hits left, size, colour and moves). */
export function stateToSetup(st: CState, player: Color, catId: CatId): SandboxSetup {
  const squares: Record<string, string> = {};
  const mods: Record<string, Mods> = {};
  for (const p of st.pieces) {
    const sq = name(p.f, p.r);
    squares[sq] = p.color + p.kind.toUpperCase();
    const m: Mods = {};
    if (p.hp > 1) m.hp = p.hp;
    if (p.size > 1) m.size = p.size as 2 | 3;
    if (p.tint) m.tint = p.tint;
    if (p.extra.length) m.extra = [...p.extra];
    if (Object.keys(m).length) mods[sq] = m;
  }
  return { fen: `${toPlace(squares)} ${st.turn}`, player, catId, mods };
}

/** Colours by square, for a normal game. */
export function tintsOf(mods: Record<string, Mods> | undefined): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  for (const [sq, m] of Object.entries(mods ?? {})) if (m.tint) out[sq] = m.tint;
  return Object.keys(out).length ? out : undefined;
}
