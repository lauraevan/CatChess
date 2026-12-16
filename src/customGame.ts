// A Sandbox game with custom pieces (extra hits, 2x2 and 3x3 giants, extra moves). It has its own board,
// because giants cover four squares, and the cats play it with the custom-rules brain.
import { catById, eloLabel, roboCat, roboElo, toLine, type Cat, type CatId, type ChatEvent } from './cats';
import { ICONS } from './icons';
import { play as sound } from './sound';
import { confetti } from './confetti';
import { get as getSettings, onChange as onSettingsChange, playerName } from './settings';
import { openSettings } from './settingsPanel';
import { pieceHtml, type Mods } from './sandbox';
import { apply, inCheck, legalMoves, moveText, status, type Applied, type CMove, type CPiece, type CState, type Side } from './engine/customRules';

export interface CustomHandlers {
  /** Back to the editor with this position. */
  editBoard(state: CState, player: Side, catId: CatId): void;
  again(): void;
}

const FILES = 'abcdefgh';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rand = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const LINES = [
  'these pieces are WRONG. i love them.',
  'a giant? that is cheating. i am also going to cheat.',
  'custom rules. custom cat. let us go.',
  'i have never seen a piece like that and i do not trust it.',
];

let aiWorker: Worker | null = null;
let aiId = 0;
function askAI(state: CState, elo: number): Promise<CMove | null> {
  if (!aiWorker) aiWorker = new Worker(new URL('./engine/customAI.worker.ts', import.meta.url), { type: 'module' });
  const id = ++aiId;
  return new Promise((resolve, reject) => {
    const on = (e: MessageEvent<{ id: number; move?: CMove | null; error?: string }>) => {
      if (e.data.id !== id) return;
      aiWorker!.removeEventListener('message', on);
      if (e.data.error) reject(new Error(e.data.error));
      else resolve(e.data.move ?? null);
    };
    aiWorker!.addEventListener('message', on);
    aiWorker!.postMessage({ id, state, elo });
  });
}

export const modsOf = (p: CPiece): Mods => ({
  hp: p.maxHp > 1 ? p.maxHp : undefined,
  size: p.size > 1 ? (p.size as 2 | 3) : undefined,
  tint: p.tint,
  extra: p.extra.length ? [...p.extra] : undefined,
});

export class CustomGame {
  readonly el: HTMLDivElement;
  private cat: Cat;
  private state: CState;
  private history: { state: CState; text: string; mover: Side; last: { from: CPiece; m: CMove } }[] = [];
  private orientation: Side;
  private selected: number | null = null;
  private dests: CMove[] = [];
  private over = false;
  private token = 0;
  private lastMove: { from: CPiece; m: CMove } | null = null;
  private drag: { id: number; ghost: HTMLElement; offF: number; offR: number; moved: boolean } | null = null;
  private resignArmed = false;
  private $ = <T extends HTMLElement = HTMLElement>(q: string) => this.el.querySelector(q) as T;

  constructor(
    start: CState,
    private player: Side,
    catId: CatId,
    private handlers: CustomHandlers,
  ) {
    this.cat = catId === 'robo' ? roboCat(roboElo()) : catById(catId);
    this.state = start;
    this.orientation = player;
    this.el = document.createElement('div');
    this.el.className = `screen game sandbox-game custom-game ${this.cat.id}`;
    this.el.innerHTML = this.template();
    this.bind();
    this.unsubscribe = onSettingsChange(() => this.render());
    this.render();
    sound('start');
    this.say(rand(LINES));
    this.nextTurn();
  }

  private unsubscribe: () => void = () => {};
  /** Blindfold only while playing; a finished game shows the real pieces. */
  private get blind() {
    return this.over ? 'off' : getSettings().blindfold;
  }

  destroy() {
    this.unsubscribe();
    this.token++;
    this.drag?.ghost.remove();
  }

  private template() {
    const c = this.cat;
    return `
      <header class="topbar">
        <button class="ghost back" title="Back to the editor">‹ Sandbox</button>
        <div class="title">Cat Chess</div>
        <div class="spacer"></div>
        <button class="ghost gear" title="Settings">⚙︎</button>
      </header>
      <div class="layout">
        <div class="board-col">
          <div class="pbar opp">
            <img class="pav" src="${c.avatar}" alt="${c.name}">
            <div class="pinfo"><div class="pname">${c.name} <span class="elo">(${eloLabel(c.elo)})</span> <span class="dots" hidden><i></i><i></i><i></i></span></div><div class="caps"></div></div>
          </div>
          <div class="board-wrap"><div class="board cg-board"><div class="squares"></div><div class="cg-layer"></div></div></div>
          <div class="pbar me">
            <div class="pav you">${ICONS.you}</div>
            <div class="pinfo"><div class="pname">${esc(playerName())}</div><div class="caps"></div></div>
          </div>
        </div>
        <aside class="side">
          <div class="catcard">
            <img class="bigav" src="${c.avatar}" alt="${c.name}">
            <div class="bubble"><span class="text"></span></div>
          </div>
          <div class="moves-panel">
            <div class="opening">🎨 Custom pieces</div>
            <div class="moves"></div>
          </div>
          <div class="cg-help">Pieces with dots under them take that many hits. Hit a tough piece and your piece bounces back. Giants hit every piece they land on.</div>
          <div class="actions">
            <button class="ghost flip">${ICONS.flip}Flip</button>
            <button class="ghost edit-board">${ICONS.edit}Edit board</button>
            <button class="ghost undo" title="Take back your last move">↶ Undo</button>
            <button class="danger resign">${ICONS.flag}Resign</button>
          </div>
        </aside>
      </div>
      <div class="modal-root"></div>`;
  }

  private bind() {
    this.$('.back').addEventListener('click', () => this.editBoard());
    this.$('.edit-board').addEventListener('click', () => this.editBoard());
    this.$('.gear').addEventListener('click', () => openSettings());
    this.$('.flip').addEventListener('click', () => {
      this.orientation = this.orientation === 'w' ? 'b' : 'w';
      this.render();
    });
    this.$('.undo').addEventListener('click', () => this.takeback());
    this.$('.resign').addEventListener('click', () => this.onResign());
    const board = this.$('.cg-board');
    board.addEventListener('pointerdown', (e) => this.onDown(e));
    board.addEventListener('pointermove', (e) => this.onMoveEvt(e));
    board.addEventListener('pointerup', (e) => this.onUp(e));
    board.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private editBoard() {
    this.token++;
    this.handlers.editBoard(this.state, this.player, this.cat.id);
  }

  // ---------- drawing ----------

  /** Board-space position (0-7 from the top-left as drawn) of a square. */
  private xy(f: number, r: number, size = 1): [number, number] {
    return this.orientation === 'w' ? [f, 8 - r - size] : [8 - f - size, r];
  }

  private render() {
    const s = this.state;
    const sel = this.selected !== null ? s.pieces.find((p) => p.id === this.selected) : null;
    const cover = (p: { f: number; r: number; size: number }) => {
      const out: string[] = [];
      for (let df = 0; df < p.size; df++) for (let dr = 0; dr < p.size; dr++) out.push(FILES[p.f + df] + (p.r + dr + 1));
      return out;
    };
    const last = new Set<string>();
    if (this.lastMove) {
      cover(this.lastMove.from).forEach((x) => last.add(x));
      cover({ f: this.lastMove.m.f, r: this.lastMove.m.r, size: this.lastMove.from.size }).forEach((x) => last.add(x));
    }
    const selSq = new Set(sel ? cover(sel) : []);
    const king = s.pieces.find((p) => p.kind === 'k' && p.color === s.turn);
    const checkSq = !this.over && king && inCheck(s, s.turn) ? FILES[king.f] + (king.r + 1) : null;
    const giant = (sel?.size ?? 1) > 1;
    const destSq = new Map<string, boolean>();
    if (!giant) for (const m of this.dests) destSq.set(FILES[m.f] + (m.r + 1), m.hits.length > 0);
    let html = '';
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const f = this.orientation === 'w' ? x : 7 - x;
        const r = this.orientation === 'w' ? 7 - y : y;
        const sq = FILES[f] + (r + 1);
        const cls = ['sq', (f + r) % 2 === 1 ? 'light' : 'dark'];
        if (last.has(sq)) cls.push('last');
        if (selSq.has(sq)) cls.push('selected');
        if (sq === checkSq) cls.push('check');
        if (destSq.has(sq)) cls.push(destSq.get(sq) ? 'dest-capture' : 'dest');
        const coord = `${x === 0 ? `<span class="rank">${r + 1}</span>` : ''}${y === 7 ? `<span class="file">${FILES[f]}</span>` : ''}`;
        html += `<div class="${cls.join(' ')}" data-sq="${sq}">${coord}</div>`;
      }
    this.$('.squares').innerHTML = html;

    // Pieces: keep each piece's element so moves slide.
    const layer = this.$('.cg-layer');
    const seen = new Set<string>();
    for (const p of s.pieces) {
      const key = String(p.id);
      seen.add(key);
      let pe = layer.querySelector<HTMLElement>(`[data-id="${key}"]`);
      const code = p.color + p.kind.toUpperCase();
      const content = pieceHtml(code, modsOf(p), p.hp, this.blind);
      if (!pe) {
        pe = document.createElement('div');
        pe.dataset.id = key;
        layer.append(pe);
      }
      if (pe.dataset.html !== content) {
        pe.innerHTML = content;
        pe.dataset.html = content;
      }
      pe.className = `cg-pc ${p.size > 1 ? 'giant' : ''} ${p.size === 3 ? 'huge' : ''} ${this.drag?.id === p.id && this.drag.moved ? 'lifted' : ''}`;
      const [x, y] = this.xy(p.f, p.r, p.size);
      pe.style.width = pe.style.height = `${p.size * 12.5}%`;
      pe.style.transform = `translate(${(x * 100) / p.size}%, ${(y * 100) / p.size}%)`;
    }
    layer.querySelectorAll<HTMLElement>('.cg-pc').forEach((pe) => {
      if (!seen.has(pe.dataset.id!)) {
        pe.classList.add('gone');
        setTimeout(() => pe.remove(), 250);
      }
    });
    // A giant's possible landings, as boxes.
    layer.querySelectorAll('.cg-dest').forEach((d) => d.remove());
    if (giant)
      for (const m of this.dests) {
        const d = document.createElement('div');
        d.className = `cg-dest ${m.hits.length ? 'cap' : ''}`;
        const n = sel!.size;
        const [x, y] = this.xy(m.f, m.r, n);
        d.style.cssText = `left:${x * 12.5}%;top:${y * 12.5}%;width:${n * 12.5}%;height:${n * 12.5}%`;
        layer.append(d);
      }
    this.renderBars();
    this.renderMoves();
    this.$('.board-col').classList.toggle('swapped', this.orientation !== this.player);
  }

  private renderBars() {
    const lost = (side: Side) => {
      // Rough "material": pieces' worth now vs at the start.
      const now = this.state.pieces.filter((p) => p.color === side).length;
      const start = (this.history[0]?.state ?? this.state).pieces.filter((p) => p.color === side).length;
      return Math.max(0, start - now);
    };
    const them: Side = this.player === 'w' ? 'b' : 'w';
    this.$('.pbar.me .caps').textContent = lost(them) ? `took ${lost(them)}` : '';
    this.$('.pbar.opp .caps').textContent = lost(this.player) ? `took ${lost(this.player)}` : '';
  }

  private renderMoves() {
    const h = this.history;
    const startBlack = (this.history[0]?.mover ?? this.state.turn) === 'b';
    const items = (startBlack ? ['…'] : []).concat(h.map((x) => x.text));
    let html = '';
    for (let i = 0; i < items.length; i += 2) {
      html += `<div class="row"><span class="num">${i / 2 + 1}.</span><span class="san ${items[i] === '…' ? 'skip' : ''}">${esc(items[i])}</span><span class="san">${items[i + 1] ? esc(items[i + 1]) : ''}</span></div>`;
    }
    const box = this.$('.moves');
    box.innerHTML = html || '<div class="empty">Moves will appear here.</div>';
    box.scrollTop = box.scrollHeight;
  }

  private say(text: string) {
    const b = this.$('.bubble');
    this.$('.bubble .text').textContent = text;
    b.classList.remove('pop');
    void b.offsetWidth;
    b.classList.add('pop', 'show');
  }

  private chat(ev: ChatEvent, chance = 0.5) {
    const mode = getSettings().chatter;
    if (mode === 'off' || (mode === 'quiet' && chance < 1)) return;
    if (Math.random() > (mode === 'lots' ? Math.min(1, chance * 1.6) : chance)) return;
    const lines = this.cat.lines[ev];
    if (lines?.length) this.say(toLine(rand(lines)).text);
  }

  // ---------- input ----------

  private squareAt(x: number, y: number): [number, number] | null {
    const rect = this.$('.cg-board').getBoundingClientRect();
    const cx = Math.floor(((x - rect.left) / rect.width) * 8);
    const cy = Math.floor(((y - rect.top) / rect.height) * 8);
    if (cx < 0 || cy < 0 || cx > 7 || cy > 7) return null;
    return this.orientation === 'w' ? [cx, 7 - cy] : [7 - cx, cy];
  }

  private pieceAt(f: number, r: number): CPiece | undefined {
    return this.state.pieces.find((p) => f >= p.f && f < p.f + p.size && r >= p.r && r < p.r + p.size);
  }

  private myTurn() {
    return !this.over && this.state.turn === this.player;
  }

  private select(p: CPiece | null) {
    this.selected = p?.id ?? null;
    this.dests = p ? legalMoves(this.state).filter((m) => m.id === p.id) : [];
    this.render();
  }

  /** The move that lands the selected piece with its grabbed square on (f, r). */
  private destFor(f: number, r: number, offF = 0, offR = 0): CMove | undefined {
    const af = f - offF;
    const ar = r - offR;
    return (
      this.dests.find((m) => m.f === af && m.r === ar) ??
      this.dests.find((m) => {
        const size = this.state.pieces.find((p) => p.id === m.id)!.size;
        return f >= m.f && f < m.f + size && r >= m.r && r < m.r + size;
      })
    );
  }

  private onDown(e: PointerEvent) {
    if (e.button !== 0 || !this.myTurn()) return;
    const at = this.squareAt(e.clientX, e.clientY);
    if (!at) return;
    const [f, r] = at;
    const p = this.pieceAt(f, r);
    if (this.selected !== null && (!p || p.color !== this.player)) {
      const m = this.destFor(f, r);
      if (m) void this.playerMove(m);
      else this.select(null);
      return;
    }
    if (!p || p.color !== this.player) return;
    if (this.selected !== p.id) this.select(p);
    const ghost = document.createElement('div');
    ghost.className = `cg-ghost ${p.size > 1 ? 'giant' : ''} ${p.size === 3 ? 'huge' : ''}`;
    ghost.innerHTML = pieceHtml(p.color + p.kind.toUpperCase(), modsOf(p), p.hp, this.blind);
    const cell = this.$('.cg-board').getBoundingClientRect().width / 8;
    ghost.style.width = ghost.style.height = `${cell * p.size}px`;
    this.drag = { id: p.id, ghost, offF: f - p.f, offR: r - p.r, moved: false };
    this.$('.cg-board').setPointerCapture(e.pointerId);
    this.placeGhost(e);
  }

  private placeGhost(e: PointerEvent) {
    const d = this.drag!;
    const w = parseFloat(d.ghost.style.width);
    d.ghost.style.left = `${e.clientX - w / 2}px`;
    d.ghost.style.top = `${e.clientY - w / 2}px`;
  }

  private onMoveEvt(e: PointerEvent) {
    if (!this.drag) return;
    if (!this.drag.moved) {
      this.drag.moved = true;
      document.body.append(this.drag.ghost);
      this.render();
    }
    this.placeGhost(e);
  }

  private onUp(e: PointerEvent) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    d.ghost.remove();
    if (!d.moved) return this.render();
    const at = this.squareAt(e.clientX, e.clientY);
    const m = at ? this.destFor(at[0], at[1], d.offF, d.offR) : undefined;
    if (m) void this.playerMove(m, false);
    else this.render();
  }

  // ---------- moves ----------

  private async playerMove(m: CMove, animate = true) {
    this.select(null);
    await this.doMove(m, animate);
    this.nextTurn();
  }

  private async doMove(m: CMove, animate = true) {
    const before = this.state;
    const from = before.pieces.find((p) => p.id === m.id)!;
    const a: Applied = apply(before, m);
    const mover = before.turn;
    if (!a.moved && animate !== false) await this.bounce(from, m);
    this.history.push({ state: before, text: moveText(before, m, a), mover, last: { from, m } });
    this.lastMove = { from, m };
    this.state = a.state;
    // Hurt pieces shake.
    this.render();
    for (const d of a.damaged) {
      const pe = this.el.querySelector<HTMLElement>(`.cg-pc[data-id="${d.id}"]`);
      pe?.classList.remove('hurt');
      void pe?.offsetWidth;
      pe?.classList.add('hurt');
    }
    const check = inCheck(this.state, this.state.turn);
    if (check) sound('check');
    else if (a.promoted) sound('promote');
    else if (a.killed.length || a.damaged.length) sound('capture');
    else sound('move');
    const byCat = mover !== this.player;
    if (a.killed.length) this.chat(byCat ? 'catCapture' : 'playerCapture', a.killed.length > 1 ? 1 : 0.45);
    else if (a.damaged.length && byCat) this.say(rand(['bonk.', 'it is still standing?!', 'tough piece. i will hit it again.']));
    else if (a.damaged.length) this.say(rand(['ow. it has more lives than me.', 'ha! it did not break.', 'you bounced. *purr*']));
    if (check) this.chat(byCat ? 'catCheck' : 'playerCheck', 0.6);
  }

  /** The attacker lunges at a tough piece and springs back. */
  private async bounce(p: CPiece, m: CMove) {
    const pe = this.el.querySelector<HTMLElement>(`.cg-pc[data-id="${p.id}"]`);
    if (!pe || getSettings().anim === 'off') return;
    const [x0, y0] = this.xy(p.f, p.r, p.size);
    const [x1, y1] = this.xy(m.f, m.r, p.size);
    const mid = [x0 + (x1 - x0) * 0.75, y0 + (y1 - y0) * 0.75];
    const at = (x: number, y: number) => `translate(${(x * 100) / p.size}%, ${(y * 100) / p.size}%)`;
    await pe.animate(
      [{ transform: at(x0, y0) }, { transform: at(mid[0], mid[1]), offset: 0.45 }, { transform: at(x0, y0) }],
      { duration: 420, easing: 'ease-in-out' },
    ).finished.catch(() => {});
  }

  private nextTurn() {
    const st = status(this.state);
    if (st.over) return this.finish(st.winner === null ? 'd' : st.winner === this.player ? 'w' : 'l', st.why);
    if (this.state.turn !== this.player) void this.catMove();
  }

  private async catMove() {
    const token = ++this.token;
    this.$('.dots').hidden = false;
    this.$('.catcard').classList.add('thinking');
    const [min, max] = this.cat.think;
    try {
      const [m] = await Promise.all([askAI(this.state, this.cat.id === 'robo' ? roboElo() : this.cat.elo), sleep(min + Math.random() * (max - min))]);
      if (token !== this.token || this.over) return;
      this.$('.dots').hidden = true;
      this.$('.catcard').classList.remove('thinking');
      if (!m) return;
      await this.doMove(m);
      if (token !== this.token) return;
      this.nextTurn();
    } catch (e) {
      console.error(e);
      if (token !== this.token) return;
      this.$('.dots').hidden = true;
      this.say('*the cat got distracted. press Undo or try again*');
    }
  }

  private takeback() {
    if (this.over || !this.history.length) return;
    this.token++;
    this.$('.dots').hidden = true;
    this.$('.catcard').classList.remove('thinking');
    // Undo back to the player's turn, removing the player's last move.
    let i = this.history.length - 1;
    while (i >= 0 && this.history[i].mover !== this.player) i--;
    if (i < 0) return;
    this.state = this.history[i].state;
    this.history = this.history.slice(0, i);
    this.lastMove = this.history[i - 1]?.last ?? null;
    this.select(null);
    sound('move');
    this.nextTurn();
  }

  private onResign() {
    if (this.over) return;
    if (!this.resignArmed && getSettings().confirmResign) {
      this.resignArmed = true;
      this.$('.resign').textContent = 'Really resign?';
      setTimeout(() => {
        if (this.resignArmed && !this.over) {
          this.resignArmed = false;
          this.$('.resign').innerHTML = `${ICONS.flag}Resign`;
        }
      }, 3000);
      return;
    }
    this.finish('l', 'by resignation');
  }

  private finish(result: 'w' | 'l' | 'd', why: string) {
    this.over = true;
    this.token++;
    this.select(null);
    this.$('.dots').hidden = true;
    this.$('.catcard').classList.remove('thinking');
    if (result === 'w') confetti(90);
    sound(result === 'w' ? 'win' : result === 'l' ? 'lose' : 'move');
    const ev: ChatEvent = result === 'w' ? 'lose' : result === 'l' ? 'win' : 'draw';
    const lines = this.cat.lines[ev];
    if (lines?.length) this.say(toLine(rand(lines)).text);
    const c = this.cat;
    const head = result === 'w' ? 'You won!' : result === 'l' ? `${c.name} won` : 'Draw';
    setTimeout(() => {
      const root = this.$('.modal-root');
      root.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal result ${result}">
            <div class="result-top"><button class="x" title="Close">×</button><div class="result-head">${result === 'w' ? ICONS.trophy : ''}${head}</div><div class="result-why">${why}</div></div>
            <div class="result-body">
              <div class="versus">
                <div class="vs-p ${result === 'w' ? 'win' : ''}"><div class="vs-av you">${ICONS.you}</div><span>${esc(playerName())}</span></div>
                <span class="vs">vs</span>
                <div class="vs-p ${result === 'l' ? 'win' : ''}"><img class="vs-av" src="${c.avatar}" alt=""><span>${c.name}</span></div>
              </div>
              <div class="robo-note">🎨 Custom pieces game: just for fun, no stars</div>
              <div class="result-actions">
                <button class="primary big again">Play again</button>
                <div class="ra-row"><button class="ghost edit">${ICONS.edit}Edit board</button><button class="ghost close2">Look at the board</button></div>
              </div>
            </div>
          </div>
        </div>`;
      const close = () => (root.innerHTML = '');
      root.querySelector('.x')!.addEventListener('click', close);
      root.querySelector('.close2')!.addEventListener('click', close);
      root.querySelector('.again')!.addEventListener('click', () => this.handlers.again());
      root.querySelector('.edit')!.addEventListener('click', () => this.editBoard());
    }, 900);
    const acts = this.$('.actions');
    acts.innerHTML = `<button class="primary again2">Play again</button><button class="ghost edit2">${ICONS.edit}Edit board</button>`;
    acts.querySelector('.again2')!.addEventListener('click', () => this.handlers.again());
    acts.querySelector('.edit2')!.addEventListener('click', () => this.editBoard());
  }
}
