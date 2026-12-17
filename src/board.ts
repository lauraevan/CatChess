// The chessboard: rendering, animation, drag-and-drop, click-to-move, promotion picker and right-click arrows.
import { boardPieceUrl, get as getSettings, pieceUrl as setUrl, type Blindfold } from './settings';

export type Color = 'w' | 'b';
export type PieceCode = `${Color}${'P' | 'N' | 'B' | 'R' | 'Q' | 'K'}`;
export type Square = string; // "e4"

export interface BoardCallbacks {
  /** Legal destination squares for the piece on `from`, or [] if it cannot move. */
  destinations(from: Square): Square[];
  /** Whether moving from→to is a pawn promotion. */
  isPromotion(from: Square, to: Square): boolean;
  /** The user made a move. */
  onMove(from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n'): void;
}

const FILES = 'abcdefgh';
export const pieceUrl = (p: PieceCode) => setUrl(p);

function parseFen(fen: string): Map<Square, PieceCode> {
  const map = new Map<Square, PieceCode>();
  const rows = fen.split(' ')[0].split('/');
  rows.forEach((row, r) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += parseInt(ch, 10);
      else {
        const color: Color = ch === ch.toUpperCase() ? 'w' : 'b';
        map.set(`${FILES[f]}${8 - r}`, `${color}${ch.toUpperCase()}` as PieceCode);
        f++;
      }
    }
  });
  return map;
}

interface PieceEl {
  el: HTMLDivElement;
  code: PieceCode;
  sq: Square;
}

export class Board {
  readonly el: HTMLDivElement;
  private squaresEl: HTMLDivElement;
  private piecesEl: HTMLDivElement;
  private svg: SVGSVGElement;
  private pieces: PieceEl[] = [];
  private orientation: Color = 'w';
  private interactive: Color | null = null;
  private selected: Square | null = null;
  private dests: Square[] = [];
  private lastMove: [Square, Square] | null = null;
  private checkSq: Square | null = null;
  private position = new Map<Square, PieceCode>();
  private drag: { piece: PieceEl; from: Square; startX: number; startY: number; active: boolean; wasSelected: boolean } | null = null;
  private hoverSq: Square | null = null;
  private arrows: [Square, Square][] = [];
  private marks = new Set<Square>();
  /** Game review: the engine's better move, and a rating badge on the square a move landed on. */
  private hint: [Square, Square] | null = null;
  private badge: { sq: Square; cls: string; symbol: string } | null = null;
  private badgeEl = document.createElement('div');
  private rightStart: Square | null = null;
  private promo: HTMLDivElement | null = null;
  private moveListener = (e: PointerEvent) => this.onMoveEvt(e);
  private upListener = (e: PointerEvent) => this.onUp(e);

  constructor(parent: HTMLElement, private cb: BoardCallbacks) {
    this.el = document.createElement('div');
    this.el.className = 'board';
    this.squaresEl = document.createElement('div');
    this.squaresEl.className = 'squares';
    this.piecesEl = document.createElement('div');
    this.piecesEl.className = 'pieces';
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'arrows');
    this.svg.setAttribute('viewBox', '0 0 8 8');
    this.badgeEl.className = 'move-badge';
    this.badgeEl.hidden = true;
    this.el.append(this.squaresEl, this.piecesEl, this.svg, this.badgeEl);
    parent.append(this.el);
    for (let i = 0; i < 64; i++) this.squaresEl.append(document.createElement('div'));
    this.el.addEventListener('pointerdown', (e) => this.onDown(e));
    window.addEventListener('pointermove', this.moveListener);
    window.addEventListener('pointerup', this.upListener);
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.renderSquares();
  }

  destroy() {
    window.removeEventListener('pointermove', this.moveListener);
    window.removeEventListener('pointerup', this.upListener);
  }

  /** Redraws every piece with the current piece set. */
  refreshPieceImages() {
    for (const p of this.pieces) {
      p.el.style.backgroundImage = `url(${this.url(p.code)})`;
      if (p.el.classList.contains('tinted')) p.el.style.setProperty('--pimg', `url("${new URL(this.url(p.code), location.href).href}")`);
    }
  }

  /** Blindfold for this board ('off' shows real pieces). Games turn it on from the settings while they are being played. */
  blind: Blindfold = 'off';
  private url(code: PieceCode) {
    return boardPieceUrl(code, this.blind);
  }

  /** Sandbox colours: a tint per square, painted over the piece standing there. */
  setTints(tints: Record<string, string> | null) {
    for (const p of this.pieces) {
      const t = tints?.[p.sq];
      p.el.classList.toggle('tinted', !!t);
      p.el.classList.toggle('tint-dark', !!t && p.code[0] === 'b');
      if (t) {
        p.el.style.setProperty('--tint', t);
        p.el.style.setProperty('--pimg', `url("${new URL(this.url(p.code), location.href).href}")`);
      }
    }
  }

  setOrientation(c: Color) {
    this.orientation = c;
    this.el.classList.toggle('flipped', c === 'b');
    this.pieces.forEach((p) => this.place(p.el, p.sq));
    this.renderSquares();
    this.renderArrows();
    this.renderBadge();
  }

  getOrientation() {
    return this.orientation;
  }

  setInteractive(c: Color | null) {
    this.interactive = c;
    if (!c) this.deselect();
  }

  /** Shows a position. Pieces that moved slide to their new squares. */
  setPosition(fen: string, opts: { lastMove?: [Square, Square] | null; check?: Square | null; animate?: boolean } = {}) {
    const next = parseFen(fen);
    this.lastMove = opts.lastMove ?? null;
    this.checkSq = opts.check ?? null;
    this.position = next;
    this.closePromo();
    const animate = opts.animate !== false;

    const remaining = new Map<Square, PieceCode>(next);
    const keep: PieceEl[] = [];
    let leftover: PieceEl[] = [];
    // Pieces that did not move stay put.
    for (const p of this.pieces) {
      if (remaining.get(p.sq) === p.code) {
        remaining.delete(p.sq);
        keep.push(p);
      } else leftover.push(p);
    }
    // Moved pieces: match by type, preferring the last move's origin square, then the nearest.
    for (const [sq, code] of [...remaining]) {
      const cands = leftover.filter((p) => p.code === code);
      if (!cands.length) continue;
      const lm = this.lastMove;
      cands.sort((a, b) => {
        if (lm && a.sq === lm[0]) return -1;
        if (lm && b.sq === lm[0]) return 1;
        return dist(a.sq, sq) - dist(b.sq, sq);
      });
      const p = cands[0];
      leftover = leftover.filter((x) => x !== p);
      remaining.delete(sq);
      p.sq = sq;
      p.el.classList.toggle('anim', animate);
      this.place(p.el, sq);
      keep.push(p);
    }
    // Captured or vanished pieces fade out.
    for (const p of leftover) {
      if (animate) {
        p.el.classList.add('fade');
        setTimeout(() => p.el.remove(), 200);
      } else p.el.remove();
    }
    // New pieces (promotions, fresh positions).
    for (const [sq, code] of remaining) keep.push(this.makePiece(code, sq));
    this.pieces = keep;
    if (this.selected && !this.pieceAt(this.selected)) this.deselect();
    this.renderSquares();
  }

  /**
   * A cat's paw reaches in from the cat's side of the board, pushes the piece on `from` to `to`
   * (calling `move` as it pushes, so the position updates in step), then pulls back.
   * Resolves once the piece has arrived; the paw leaves on its own.
   */
  async paw(from: Square, to: Square, fur: string, fromTop: boolean, move: () => void): Promise<void> {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return move();
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const el = document.createElement('div');
    el.className = `paw ${fromTop ? '' : 'below'}`;
    el.style.setProperty('--fur', fur);
    el.innerHTML = `<div class="paw-in"><div class="arm"></div><svg viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="50" cy="92" rx="30" ry="6" fill="rgba(0,0,0,.25)"/>
      <ellipse cx="50" cy="48" rx="31" ry="27" fill="var(--fur)"/>
      <g fill="var(--fur)"><circle cx="25" cy="70" r="12"/><circle cx="41" cy="79" r="12"/><circle cx="59" cy="79" r="12"/><circle cx="75" cy="70" r="12"/></g>
      <g fill="#f4a3b5"><ellipse cx="25" cy="72" rx="6" ry="5"/><ellipse cx="41" cy="81" rx="6" ry="5"/><ellipse cx="59" cy="81" rx="6" ry="5"/><ellipse cx="75" cy="72" rx="6" ry="5"/>
      <path d="M50 40c9 0 16 7 16 14 0 6-5 8-9 7-3-1-5-2-7-2s-4 1-7 2c-4 1-9-1-9-7 0-7 7-14 16-14z"/></g>
      <path d="M24 34c6-6 14-9 26-9s20 3 26 9" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="3" stroke-linecap="round"/>
    </svg></div>`;
    // The paw sits just behind the piece, on the cat's side, so the piece stays visible.
    const behind = fromTop ? -0.42 : 0.42;
    const at = (sq: Square) => {
      const [x, y] = this.coords(sq);
      return `translate(${x * 100}%, ${(y + behind) * 100}%)`;
    };
    const off = (sq: Square) => `translate(${this.coords(sq)[0] * 100}%, ${(fromTop ? -2.4 : 9.4) * 100}%)`;
    el.style.transform = off(from);
    this.el.append(el);
    el.getBoundingClientRect(); // start from off the board
    el.style.transition = 'transform .38s cubic-bezier(.25, .8, .35, 1)';
    el.style.transform = at(from);
    await wait(400);
    if (!el.isConnected) return move();
    el.style.transition = 'transform .24s cubic-bezier(.3, .7, .4, 1)';
    el.style.transform = at(to);
    move();
    await wait(300);
    el.style.transition = 'transform .42s ease-in';
    el.style.transform = off(to);
    setTimeout(() => el.remove(), 460);
  }

  /** Shows (or, with nulls, hides) the review's best-move arrow and rating badge. */
  setReviewMarks(hint: [Square, Square] | null, badge: { sq: Square; cls: string; symbol: string } | null) {
    this.hint = hint;
    this.badge = badge;
    this.renderArrows();
    this.renderBadge();
  }

  private renderBadge() {
    const b = this.badge;
    this.badgeEl.hidden = !b;
    if (!b) return;
    const [x, y] = this.coords(b.sq);
    this.badgeEl.className = `move-badge ${b.cls}`;
    this.badgeEl.textContent = b.symbol;
    this.badgeEl.style.left = `${(x + 1) * 12.5}%`;
    this.badgeEl.style.top = `${y * 12.5}%`;
  }

  /** Teaching arrows and marked squares, drawn like the player's own right-click annotations. */
  setAnnotations(arrows: [Square, Square][], marks: Square[] = []) {
    this.arrows = arrows.map(([a, b]) => [a, b]);
    this.marks = new Set(marks);
    this.renderArrows();
    this.renderSquares();
  }

  clearAnnotations() {
    this.arrows = [];
    this.marks.clear();
    this.renderArrows();
    this.renderSquares();
  }

  private makePiece(code: PieceCode, sq: Square): PieceEl {
    const el = document.createElement('div');
    el.className = 'piece';
    el.style.backgroundImage = `url(${this.url(code)})`;
    this.place(el, sq);
    this.piecesEl.append(el);
    return { el, code, sq };
  }

  private coords(sq: Square): [number, number] {
    const f = FILES.indexOf(sq[0]);
    const r = parseInt(sq[1], 10) - 1;
    return this.orientation === 'w' ? [f, 7 - r] : [7 - f, r];
  }

  private place(el: HTMLElement, sq: Square) {
    const [x, y] = this.coords(sq);
    el.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
  }

  private squareAt(clientX: number, clientY: number): Square | null {
    const r = this.el.getBoundingClientRect();
    const x = Math.floor(((clientX - r.left) / r.width) * 8);
    const y = Math.floor(((clientY - r.top) / r.height) * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    const f = this.orientation === 'w' ? x : 7 - x;
    const rank = this.orientation === 'w' ? 8 - y : y + 1;
    return `${FILES[f]}${rank}`;
  }

  private pieceAt(sq: Square) {
    return this.pieces.find((p) => p.sq === sq) ?? null;
  }

  private renderSquares() {
    const cells = this.squaresEl.children;
    for (let i = 0; i < 64; i++) {
      const x = i % 8;
      const y = Math.floor(i / 8);
      const f = this.orientation === 'w' ? x : 7 - x;
      const rank = this.orientation === 'w' ? 8 - y : y + 1;
      const sq = `${FILES[f]}${rank}`;
      const el = cells[i] as HTMLDivElement;
      const cls = ['sq', (f + rank) % 2 === 0 ? 'light' : 'dark'];
      if (this.lastMove && (this.lastMove[0] === sq || this.lastMove[1] === sq)) cls.push('last');
      if (this.selected === sq) cls.push('selected');
      if (this.checkSq === sq) cls.push('check');
      if (this.marks.has(sq)) cls.push('marked');
      if (this.dests.includes(sq)) cls.push(this.position.has(sq) ? 'dest-capture' : 'dest');
      if (this.drag?.active && this.hoverSq === sq) cls.push('hover');
      el.className = cls.join(' ');
      let coord = '';
      if (x === 0) coord += `<span class="rank">${rank}</span>`;
      if (y === 7) coord += `<span class="file">${FILES[f]}</span>`;
      if (el.innerHTML !== coord) el.innerHTML = coord;
    }
  }

  private select(sq: Square) {
    this.selected = sq;
    this.dests = this.cb.destinations(sq);
    this.renderSquares();
  }

  private deselect() {
    this.selected = null;
    this.dests = [];
    this.renderSquares();
  }

  private canPick(sq: Square) {
    const p = this.pieceAt(sq);
    return !!p && !!this.interactive && p.code[0] === this.interactive;
  }

  private tryMove(from: Square, to: Square): boolean {
    if (!this.cb.destinations(from).includes(to)) return false;
    if (this.cb.isPromotion(from, to)) {
      if (getSettings().autoQueen) {
        this.deselect();
        this.cb.onMove(from, to, 'q');
        return true;
      }
      this.openPromo(from, to);
      return true;
    }
    this.deselect();
    this.cb.onMove(from, to);
    return true;
  }

  private onDown(e: PointerEvent) {
    const sq = this.squareAt(e.clientX, e.clientY);
    if (!sq) return;
    if (e.button === 2) {
      this.rightStart = sq;
      return;
    }
    if (e.button !== 0) return;
    if (this.arrows.length || this.marks.size) this.clearAnnotations();
    if (this.promo) return;
    if (this.selected && this.selected !== sq && this.dests.includes(sq)) {
      this.tryMove(this.selected, sq);
      return;
    }
    if (this.canPick(sq)) {
      e.preventDefault();
      const wasSelected = this.selected === sq;
      this.select(sq);
      const piece = this.pieceAt(sq)!;
      this.drag = { piece, from: sq, startX: e.clientX, startY: e.clientY, active: false, wasSelected };
    } else this.deselect();
  }

  private onMoveEvt(e: PointerEvent) {
    const d = this.drag;
    if (!d) return;
    if (!d.active && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 4) return;
    d.active = true;
    const r = this.el.getBoundingClientRect();
    const size = r.width / 8;
    d.piece.el.classList.remove('anim');
    d.piece.el.classList.add('dragging');
    d.piece.el.style.transform = `translate(${e.clientX - r.left - size / 2}px, ${e.clientY - r.top - size / 2}px)`;
    const sq = this.squareAt(e.clientX, e.clientY);
    if (sq !== this.hoverSq) {
      this.hoverSq = sq;
      this.renderSquares();
    }
  }

  private onUp(e: PointerEvent) {
    if (e.button === 2 && this.rightStart) {
      const sq = this.squareAt(e.clientX, e.clientY);
      if (sq === this.rightStart) {
        if (this.marks.has(sq)) this.marks.delete(sq);
        else this.marks.add(sq);
      } else if (sq) {
        const i = this.arrows.findIndex((a) => a[0] === this.rightStart && a[1] === sq);
        if (i >= 0) this.arrows.splice(i, 1);
        else this.arrows.push([this.rightStart, sq]);
      }
      this.rightStart = null;
      this.renderArrows();
      this.renderSquares();
      return;
    }
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    this.hoverSq = null;
    d.piece.el.classList.remove('dragging');
    const sq = this.squareAt(e.clientX, e.clientY);
    if (d.active) {
      if (sq && sq !== d.from && this.tryMove(d.from, sq)) {
        // Dropped pieces land instantly instead of sliding.
        d.piece.el.classList.remove('anim');
        return;
      }
      this.place(d.piece.el, d.from);
      this.renderSquares();
    } else if (d.wasSelected && sq === d.from) {
      this.deselect();
    }
  }

  private openPromo(from: Square, to: Square) {
    this.closePromo();
    const color = this.pieceAt(from)!.code[0] as Color;
    const [x, y] = this.coords(to);
    const box = document.createElement('div');
    box.className = 'promo';
    const down = y === 0;
    box.style.left = `${x * 12.5}%`;
    box.style.top = down ? '0' : 'auto';
    box.style.bottom = down ? 'auto' : '0';
    (['q', 'n', 'r', 'b'] as const).forEach((p) => {
      const b = document.createElement('button');
      b.style.backgroundImage = `url(${pieceUrl(`${color}${p.toUpperCase()}` as PieceCode)})`;
      b.title = { q: 'Queen', n: 'Knight', r: 'Rook', b: 'Bishop' }[p];
      b.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation();
        this.closePromo();
        this.deselect();
        this.cb.onMove(from, to, p);
      });
      box.append(b);
    });
    const cancel = document.createElement('button');
    cancel.className = 'cancel';
    cancel.textContent = '×';
    cancel.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      this.closePromo();
      const p = this.pieceAt(from);
      if (p) this.place(p.el, from);
      this.deselect();
    });
    if (down) box.append(cancel);
    else box.prepend(cancel);
    this.promo = box;
    this.el.append(box);
  }

  private closePromo() {
    this.promo?.remove();
    this.promo = null;
  }

  private renderArrows() {
    const ns = 'http://www.w3.org/2000/svg';
    this.svg.innerHTML =
      `<defs><marker id="ah" markerWidth="4" markerHeight="4" refX="2.2" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 z" fill="rgba(255,170,0,.85)"/></marker>` +
      `<marker id="ahint" markerWidth="4" markerHeight="4" refX="2.2" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 z" fill="rgba(40,180,90,.9)"/></marker></defs>`;
    const drawn: [Square, Square, boolean][] = this.arrows.map(([a, b]) => [a, b, false]);
    if (this.hint) drawn.push([this.hint[0], this.hint[1], true]);
    for (const [a, b, isHint] of drawn) {
      const [x1, y1] = this.coords(a);
      const [x2, y2] = this.coords(b);
      const cx1 = x1 + 0.5,
        cy1 = y1 + 0.5,
        cx2 = x2 + 0.5,
        cy2 = y2 + 0.5;
      const len = Math.hypot(cx2 - cx1, cy2 - cy1);
      const ex = cx2 - ((cx2 - cx1) / len) * 0.3;
      const ey = cy2 - ((cy2 - cy1) / len) * 0.3;
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', String(cx1));
      line.setAttribute('y1', String(cy1));
      line.setAttribute('x2', String(ex));
      line.setAttribute('y2', String(ey));
      line.setAttribute('stroke', isHint ? 'rgba(40,180,90,.9)' : 'rgba(255,170,0,.85)');
      line.setAttribute('stroke-width', '0.17');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('marker-end', isHint ? 'url(#ahint)' : 'url(#ah)');
      this.svg.append(line);
    }
  }
}

function dist(a: Square, b: Square) {
  return Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) + Math.abs(+a[1] - +b[1]);
}
