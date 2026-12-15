// The game screen: board, player bars, the cat's speech bubble, move list and game-over flow.
import { Chess, type Move } from 'chess.js';
import { Board, pieceUrl, type Color, type PieceCode, type Square } from './board';
import { catById, eloLabel, HEAD_PHOTOS, LADDER, roboCat, roboElo, toLine, type Cat, type CatId, type ChatEvent, type Line } from './cats';
import { chooseMove, MATE_SCORE, type Decision } from './engine/brain';
import { getEngine, loadMaia } from './engine/browser';
import { play as sound } from './sound';
import * as progress from './progress';
import { onChange as onSettingsChange } from './settings';
import { openSettings } from './settingsPanel';
import { confetti } from './confetti';
import { ICONS } from './icons';
import { CLASS_INFO, CLASS_ORDER, countClasses, reviewGame, type Review } from './review';
import { CHAT_RATES, HINT_COUNT, SPOT_FREE_RATE, coachSettings, LINES as COACH_LINES, saveCoach, type CoachSettings } from './coach';

export interface GameHandlers {
  home(): void;
  playCat(id: CatId): void;
  history(): void;
  /** A new game against the same cat at once, in the player's usual colour. */
  rematch(id: CatId): void;
}

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const START_COUNT: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };

const rand = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class GameScreen {
  readonly el: HTMLDivElement;
  private chess = new Chess();
  private board!: Board;
  private cat: Cat;
  private player: Color;
  private token = 0; // bumps whenever the game is abandoned, so stale engine replies are dropped
  private viewPly: number | null = null; // null means "live"
  private over = false;
  private lastEval: number | null = null; // cat's view, after its own last move
  private saidWinning = 0;
  private saidLosing = 0;
  private pendingCatBlunder = false;
  private movesSinceChat = 0;
  private idleTimer = 0;
  private bubbleTimer = 0;
  private sequenceToken = 0;
  private resignArmed = false;
  private review: Review | null = null;
  private reviewProgress = 0; // 0-1 while the review runs
  private historyId: string | null = null; // this game's entry on the History page
  private keyHandler = (e: KeyboardEvent) => this.onKey(e);
  private unsubscribe: () => void = () => {};

  private $ = <T extends HTMLElement = HTMLElement>(sel: string) => this.el.querySelector(sel) as T;

  constructor(
    catId: CatId,
    color: Color,
    private handlers: GameHandlers,
    resumeMoves: string[] = [],
    /** A finished game to look back at, from the History page. */
    private replay: progress.GameRecord | null = null,
  ) {
    this.cat = catId === 'robo' ? roboCat(replay?.elo ?? roboElo()) : catById(catId);
    this.player = color;
    this.el = document.createElement('div');
    this.el.className = `screen game ${this.cat.id} ${this.cat.id === 'hydra' ? 'theme-hydra' : ''}`;
    this.el.innerHTML = this.template();
    this.board = new Board(this.$('.board-wrap'), {
      destinations: (from) => this.destinations(from),
      isPromotion: (from, to) => this.chess.moves({ square: from as never, verbose: true }).some((m) => m.to === to && !!m.promotion),
      onMove: (from, to, promo) => this.playerMove(from, to, promo),
    });
    this.board.setOrientation(color);
    for (const uci of resumeMoves) {
      try {
        this.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      } catch {
        break;
      }
    }
    this.bind();
    document.addEventListener('keydown', this.keyHandler);
    this.unsubscribe = onSettingsChange(() => {
      this.board.refreshPieceImages();
      this.renderBars();
    });
    this.setupCoach(!!replay);
    if (replay) {
      this.over = true;
      this.historyId = replay.id;
      this.refresh(false);
      this.$('.actions').innerHTML = `<button class="ghost back-history">‹ History</button><button class="primary rematch2">Play ${this.cat.name}</button>`;
      this.$('.back-history').addEventListener('click', () => this.handlers.history());
      this.$('.rematch2').addEventListener('click', () => this.handlers.rematch(this.cat.id));
      const res = replay.result === 'w' ? 'You won' : replay.result === 'l' ? `${this.cat.name} won` : 'Draw';
      this.say({ text: `${res} ${replay.why}. Reviewing the moves…` }, 'start');
      void this.runReview().then(() => this.say({ text: `${res} ${replay.why}. Click a move to see how it was rated.` }, 'start'));
      return;
    }
    this.refresh(false);
    void getEngine().newGame();
    if (resumeMoves.length) this.say({ text: '...where were we?' }, 'start');
    else {
      sound('start');
      this.chat('start', true);
    }
    this.nextTurn();
  }

  destroy() {
    this.token++;
    this.sequenceToken++;
    clearTimeout(this.idleTimer);
    clearTimeout(this.bubbleTimer);
    document.removeEventListener('keydown', this.keyHandler);
    this.unsubscribe();
    this.board.destroy();
  }

  private template() {
    const c = this.cat;
    return `
      <header class="topbar">
        <button class="ghost back" title="Back to the cats">‹ Cats</button>
        <div class="title">Cat Chess</div>
        <div class="spacer"></div>
        <button class="ghost gear" title="Settings">⚙︎</button>
      </header>
      <div class="layout">
        <div class="board-col">
          <div class="pbar opp">
            <img class="pav" src="${c.avatar}" alt="${c.name}">
            <div class="pinfo">
              <div class="pname">${c.name} <span class="elo">(${eloLabel(c.elo)})</span> <span class="dots" hidden><i></i><i></i><i></i></span></div>
              <div class="caps"></div>
            </div>
          </div>
          <div class="board-wrap"><div class="evalbar" hidden><i></i><span></span></div></div>
          <div class="pbar me">
            <div class="pav you">${ICONS.you}</div>
            <div class="pinfo">
              <div class="pname">You</div>
              <div class="caps"></div>
            </div>
          </div>
        </div>
        <aside class="side">
          <div class="catcard">
            <img class="bigav" src="${c.avatar}" alt="${c.name}">
            <div class="bubble"><img class="head" hidden alt=""><span class="text"></span></div>
          </div>
          <div class="coachbar">
            <img class="cb-av" src="${catById(this.coach.who).avatar}" alt="">
            <div class="cb-main">
              <div class="cb-name">Coach ${escapeText(this.coachName)} <button class="cb-toggle" title="Turn the coach's comments on or off"></button><a class="cb-edit" href="#coach" title="Customise the coach">Edit</a></div>
              <div class="cb-text"></div>
            </div>
            <button class="ghost cb-hint" title="Ask the coach for a hint (H)">${ICONS.bulb}Hint<small class="cb-left"></small></button>
          </div>
          <div class="moves-panel">
            <div class="coach" hidden></div>
            <div class="moves"></div>
            <div class="nav">
              <button data-nav="first" title="First move">«</button>
              <button data-nav="prev" title="Previous move (←)">‹</button>
              <button data-nav="next" title="Next move (→)">›</button>
              <button data-nav="last" title="Latest move">»</button>
            </div>
          </div>
          <div class="actions">
            <button class="ghost flip" title="Flip board">${ICONS.flip}Flip</button>
            <button class="danger resign">${ICONS.flag}Resign</button>
          </div>
        </aside>
      </div>
      <div class="modal-root"></div>`;
  }

  private bind() {
    this.$('.back').addEventListener('click', () => this.handlers.home());
    this.$('.gear').addEventListener('click', () => openSettings());
    this.$('.flip').addEventListener('click', () => {
      this.board.setOrientation(this.board.getOrientation() === 'w' ? 'b' : 'w');
      this.$('.evalbar').classList.toggle('flipped', this.board.getOrientation() === 'b');
      this.renderBars();
    });
    this.$('.resign').addEventListener('click', () => this.onResign());
    this.el.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((b) =>
      b.addEventListener('click', () => this.nav(b.dataset.nav as 'first' | 'prev' | 'next' | 'last')),
    );
    this.$('.moves').addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-ply]');
      if (t) this.goto(parseInt(t.dataset.ply!, 10));
    });
  }

  // ---------- turns ----------

  private destinations(from: Square): Square[] {
    if (this.over || this.viewPly !== null || this.chess.turn() !== this.player) return [];
    return this.chess.moves({ square: from as never, verbose: true }).map((m) => m.to);
  }

  private nextTurn() {
    if (this.checkGameOver()) return;
    if (this.chess.turn() === this.player) {
      this.board.setInteractive(this.player);
      this.armIdle();
    } else {
      this.board.setInteractive(null);
      void this.catMove();
    }
  }

  private playerMove(from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n') {
    if (this.chess.turn() !== this.player || this.over) return;
    let mv: Move;
    try {
      mv = this.chess.move({ from, to, promotion: promotion ?? 'q' });
    } catch {
      sound('illegal');
      return;
    }
    clearTimeout(this.idleTimer);
    this.resignArmed = false;
    this.$('.resign').innerHTML = `${ICONS.flag}Resign`;
    this.afterMove(mv, true);
    // Player-side chatter.
    if (mv.captured) {
      if (this.pendingCatBlunder) this.chat('catBlunder', true);
      else this.chat('playerCapture');
    } else if (mv.san.includes('+')) this.chat('playerCheck');
    this.pendingCatBlunder = false;
    this.nextTurn();
  }

  /** The cat's move; if Maia cannot load here, the cat falls back to its backup style. */
  private async pickMove(fen: string) {
    let style = this.cat.style;
    if (style.kind === 'maia') {
      try {
        await loadMaia();
      } catch (e) {
        console.warn('Maia did not load, using the backup style', e);
        style = this.cat.backup;
      }
    }
    return chooseMove(fen, style, getEngine());
  }

  private async catMove() {
    const token = this.token;
    const fen = this.chess.fen();
    this.setThinking(true);
    // Take a human amount of time: quicker in the opening and with only one legal move.
    const [min, max] = this.cat.think;
    let delay = min + Math.random() * (max - min);
    if (this.chess.history().length < 6) delay *= 0.7;
    if (this.chess.moves().length === 1) delay = Math.min(delay, 900);
    try {
      const [d] = await Promise.all([this.pickMove(fen), sleep(delay)]);
      if (token !== this.token || this.over) return;
      this.setThinking(false);
      const before = this.lastEval;
      let mv!: Move;
      const apply = () => {
        mv = this.chess.move({ from: d.uci.slice(0, 2), to: d.uci.slice(2, 4), promotion: d.uci[4] });
        this.afterMove(mv, false);
      };
      const fur = this.cat.fur;
      // The cat's paw pushes the piece (Cat Toy has no paws, so its pieces just slide).
      if (fur?.length) {
        const fromTop = this.board.getOrientation() === this.player;
        await this.board.paw(d.uci.slice(0, 2), d.uci.slice(2, 4), fur[Math.floor(Math.random() * fur.length)], fromTop, apply);
        if (token !== this.token) return;
      } else apply();
      this.coachReact(d, before, fen);

      // Chatter driven by the engine's view of the position.
      const best = d.bestScore;
      // Unknown when the cat played on instinct outside the engine's candidate list.
      const evalAfter = best !== null && d.loss !== null ? best - d.loss : null;
      let said = false;
      if (best !== null && before !== null && best - before > 250 && best > 150) said = this.chat('playerBlunder', true);
      if (d.loss !== null && d.loss > 250) this.pendingCatBlunder = true;
      if (!said && mv.captured) said = this.chat('catCapture');
      if (!said && mv.san.includes('+')) said = this.chat('catCheck');
      if (!said && evalAfter !== null) {
        const ply = this.chess.history().length;
        if (evalAfter > 450 && ply - this.saidWinning > 16) {
          this.saidWinning = ply;
          said = this.chat('catWinning', true);
        } else if (evalAfter < -450 && ply - this.saidLosing > 16) {
          this.saidLosing = ply;
          said = this.chat('catLosing', true);
        }
      }
      this.lastEval = evalAfter;
      this.nextTurn();
    } catch (err) {
      console.error(err);
      if (token !== this.token) return;
      this.setThinking(false);
      this.say({ text: '*the cat got distracted. tap to try again*' }, 'idle');
      this.$('.bubble').addEventListener('click', () => this.nextTurn(), { once: true });
    }
  }

  private afterMove(mv: Move, byPlayer: boolean) {
    this.viewPly = null;
    this.refresh(true);
    if (this.chess.isCheckmate()) {
      /* the end sound plays in the game-over flow */
    } else if (this.chess.inCheck()) sound('check');
    else if (mv.promotion) sound('promote');
    else if (mv.isKingsideCastle() || mv.isQueensideCastle()) sound('castle');
    else if (mv.captured) sound('capture');
    else sound('move');
    if (!this.over) progress.saveGame({ catId: this.cat.id, color: this.player, moves: this.chess.history({ verbose: true }).map((m) => m.lan), elo: this.roboEloField() });
    void byPlayer;
  }

  private setThinking(on: boolean) {
    this.$('.dots').hidden = !on;
    this.$('.catcard').classList.toggle('thinking', on);
  }

  private armIdle() {
    clearTimeout(this.idleTimer);
    const token = this.token;
    this.idleTimer = window.setTimeout(() => {
      if (token === this.token && !this.over && this.chess.turn() === this.player) this.chat('idle', true);
    }, 35000);
  }

  // ---------- rendering ----------

  private shownChess(): Chess {
    if (this.viewPly === null) return this.chess;
    const hist = this.chess.history({ verbose: true });
    const c = new Chess();
    for (let i = 0; i < this.viewPly; i++) c.move(hist[i].san);
    return c;
  }

  private refresh(animate: boolean) {
    const c = this.shownChess();
    const hist = c.history({ verbose: true });
    const last = hist[hist.length - 1];
    let check: Square | null = null;
    if (c.inCheck()) {
      const turn = c.turn();
      for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === turn) check = p.square;
    }
    this.board.setPosition(c.fen(), { lastMove: last ? [last.from, last.to] : null, check, animate });
    this.board.setInteractive(this.viewPly === null && !this.over && this.chess.turn() === this.player ? this.player : null);
    this.el.classList.toggle('viewing-history', this.viewPly !== null);
    this.renderReviewMarks(hist.length);
    this.renderMoves();
    this.renderBars();
  }

  private roboEloField() {
    return this.cat.id === 'robo' ? this.cat.elo : undefined;
  }

  // ---------- The coach (Sonny unless changed on the Coach page) ----------

  private coach: CoachSettings = coachSettings();
  private get coachName() {
    return this.coach.nickname.trim() || catById(this.coach.who).name;
  }
  private get lines() {
    return COACH_LINES[this.coach.personality];
  }
  private hintsLeft = HINT_COUNT[coachSettings().hints];
  private coachSays(list: string[], fill: (t: string) => string = (t) => t) {
    this.coachSay(fill(pick(list).replace(/\{name\}/g, this.coachName)));
  }

  private setupCoach(replay: boolean) {
    const bar = this.$('.coachbar');
    bar.classList.add(this.coach.who);
    if (replay) {
      bar.hidden = true;
      return;
    }
    const toggle = this.$<HTMLButtonElement>('.cb-toggle');
    const hint = this.$<HTMLButtonElement>('.cb-hint');
    if (this.cat.id === this.coach.who) {
      bar.classList.add('busy');
      toggle.hidden = true;
      hint.disabled = true;
      this.coachSays(this.lines.busy);
      return;
    }
    const mark = () => {
      toggle.textContent = this.coach.enabled ? 'On' : 'Off';
      toggle.classList.toggle('off', !this.coach.enabled);
      bar.classList.toggle('quiet', !this.coach.enabled);
    };
    mark();
    this.markHints();
    toggle.addEventListener('click', () => {
      this.coach.enabled = !this.coach.enabled;
      saveCoach({ ...coachSettings(), enabled: this.coach.enabled });
      mark();
      this.coachSays(this.coach.enabled ? this.lines.on : this.lines.off);
    });
    hint.addEventListener('click', () => void this.coachHint());
    this.coachSays(this.cat.id === 'hydra' ? this.lines.introHydra : this.lines.intro);
  }

  private markHints() {
    const hint = this.$<HTMLButtonElement>('.cb-hint');
    const left = this.$('.cb-left');
    if (this.coach.hints === 'off') {
      hint.disabled = true;
      hint.title = 'Hints are turned off on the Coach page';
      left.textContent = '';
    } else {
      left.textContent = ` ${this.hintsLeft}`;
      hint.disabled = this.hintsLeft <= 0;
    }
  }

  private coachSay(text: string) {
    const el = this.$('.cb-text');
    el.textContent = text;
    const bar = this.$('.coachbar');
    bar.classList.remove('pop');
    void bar.offsetWidth;
    bar.classList.add('pop');
  }

  /**
   * After the cat replies: how the player's last move looked, from the engine's view of the
   * position it left (the cat's analysis), or a nudge when the cat has just blundered.
   */
  private coachReact(d: Decision, before: number | null, fenAfterPlayer: string) {
    if (!this.coach.enabled || this.cat.id === this.coach.who || this.over) return;
    const hist = this.chess.history({ verbose: true });
    const mine = hist[hist.length - 2];
    if (!mine || mine.color !== this.player) return;
    const name = this.cat.name;
    const L = this.lines;
    const rate = CHAT_RATES[this.coach.chattiness];
    let list: string[] | null = null;
    let fill = (t: string) => t;
    if (d.bestScore !== null && before !== null) {
      // Both numbers are from the cat's side; the player's winning chance fell by this much.
      const loss = winPct(-before) - winPct(-d.bestScore);
      const reply = d.bestUci ? sanOf(fenAfterPlayer, d.bestUci) : null;
      const explain = this.coach.explain && !!reply;
      fill = (t: string) => t.replace('{san}', mine.san).replace('{cat}', name).replace('{reply}', reply ?? 'something nasty');
      if (loss >= 20) list = explain ? L.blunder : L.blunderPlain;
      else if (loss >= 10) list = explain ? L.mistake : L.mistakePlain;
      else if (loss >= 5) list = rate.inaccuracy ? L.inaccuracy : null;
      else if (Math.random() < rate.good) list = L.good;
    }
    if (this.coach.spotFree && d.loss !== null && d.loss > 250 && Math.random() < SPOT_FREE_RATE) {
      list = L.catBlunder;
      fill = (t: string) => t.replace('{cat}', name);
    }
    if (list) this.coachSays(list, fill);
  }

  private async coachHint() {
    if (this.over) return this.coachSays(this.lines.over);
    if (this.coach.hints === 'off') return this.coachSays(this.lines.noHints);
    if (this.hintsLeft <= 0) return this.coachSays(this.lines.outOfHints);
    if (this.chess.turn() !== this.player) return this.coachSay(`Wait for ${this.cat.name} to move first.`);
    const btn = this.$<HTMLButtonElement>('.cb-hint');
    btn.disabled = true;
    this.coachSays(this.lines.thinking);
    const token = this.token;
    const ply = this.chess.history().length;
    const fen = this.chess.fen();
    let used = false;
    try {
      // A quick, shallow look (so not always the best move), and only the piece to move is shown.
      const [best] = await getEngine().analyse(fen, 1, 7);
      if (token !== this.token || this.chess.history().length !== ply || !best) return;
      this.viewPly = null;
      this.refresh(false);
      const from = best.uci.slice(0, 2);
      this.board.setReviewMarks(null, { sq: from, cls: 'hintsq', symbol: '?' });
      used = true;
      this.hintsLeft--;
      const piece = PIECE_NAMES[this.chess.get(from as never)?.type ?? 'p'];
      this.coachSays(this.lines.hint, (t) => t.replace('{piece}', piece).replace('{sq}', from));
      if (this.hintsLeft === 0) setTimeout(() => this.$('.cb-text').isConnected && this.coachSays(this.lines.outOfHints), 2600);
    } finally {
      btn.disabled = false;
      if (used) this.markHints();
      else if (this.hintsLeft > 0) btn.disabled = false;
    }
  }

  /** After the game, beside the board: who is winning in the position shown, from the review. */
  private renderEvalBar(ply: number) {
    const bar = this.$('.evalbar');
    const e = this.review?.evals[ply];
    if (e === undefined) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    const mate = Math.abs(e) > MATE_SCORE / 2;
    // White's share of the bar: the same winning-chance curve the review uses, capped so neither side vanishes.
    const white = mate ? (e > 0 ? 100 : 0) : Math.max(4, Math.min(96, 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * e)) - 1)));
    const label = mate ? `M${Math.max(1, Math.round((MATE_SCORE - Math.abs(e)) / 100))}` : (Math.abs(e) / 100).toFixed(1);
    bar.classList.toggle('flipped', this.board.getOrientation() === 'b');
    bar.classList.toggle('black-ahead', e < 0);
    bar.querySelector<HTMLElement>('i')!.style.height = `${white}%`;
    bar.querySelector('span')!.textContent = label;
  }

  /** After the game: the shown move's rating on the board and in a line above the moves. */
  private renderReviewMarks(ply: number) {
    this.renderEvalBar(ply);
    const coach = this.$('.coach');
    const rm = this.review && ply > 0 ? this.review.moves[ply - 1] : null;
    if (!rm) {
      this.board.setReviewMarks(null, null);
      coach.hidden = true;
      return;
    }
    const info = CLASS_INFO[rm.cls];
    const quiet = rm.cls === 'brilliant' || rm.cls === 'great' || rm.cls === 'best' || rm.cls === 'excellent';
    const showBest = !quiet && rm.bestFrom && rm.bestTo;
    this.board.setReviewMarks(showBest ? [rm.bestFrom!, rm.bestTo!] : null, { sq: rm.to, cls: rm.cls, symbol: info.symbol });
    const who = rm.color === this.player ? '' : `${this.cat.name}: `;
    const what = {
      brilliant: 'brilliant',
      great: 'a great move, the only good one',
      best: 'the best move',
      excellent: 'excellent',
      good: 'good',
      inaccuracy: 'an inaccuracy',
      mistake: 'a mistake',
      miss: 'a miss: it let the chance slip',
      blunder: 'a blunder',
    }[rm.cls];
    coach.hidden = false;
    coach.className = `coach ${rm.cls}`;
    coach.innerHTML = `<span class="cls-icon ${rm.cls}">${info.symbol}</span><span>${who}<b>${rm.san}</b> is ${what}.${showBest ? ` Best was <b>${rm.bestSan}</b>.` : ''}</span>`;
  }

  private renderBars() {
    const c = this.shownChess();
    const counts: Record<string, number> = {};
    for (const row of c.board()) for (const p of row) if (p) counts[p.color + p.type] = (counts[p.color + p.type] ?? 0) + 1;
    const capturedBy = (color: Color) => {
      const them = color === 'w' ? 'b' : 'w';
      const list: string[] = [];
      for (const t of ['p', 'n', 'b', 'r', 'q']) {
        const missing = Math.max(0, START_COUNT[t] - (counts[them + t] ?? 0));
        for (let i = 0; i < missing; i++) list.push(them + t.toUpperCase());
      }
      return list;
    };
    const material = (color: Color) => Object.entries(counts).reduce((s, [k, n]) => s + (k[0] === color ? VALUES[k[1]] * n : 0), 0);
    const diff = material(this.player) - material(this.player === 'w' ? 'b' : 'w');
    const fill = (sel: string, color: Color, adv: number) => {
      const caps = capturedBy(color);
      this.$(sel).innerHTML =
        caps.map((p, i) => `<img src="${pieceUrl(p as PieceCode)}" class="${i > 0 && caps[i - 1] === p ? 'stack' : ''}" alt="">`).join('') +
        (adv > 0 ? `<span class="adv">+${adv}</span>` : '');
    };
    fill('.pbar.me .caps', this.player, diff);
    fill('.pbar.opp .caps', this.player === 'w' ? 'b' : 'w', -diff);
    // Keep the cat's bar on the side of the board the cat's pieces are on.
    const catOnTop = this.board.getOrientation() === this.player;
    this.$('.board-col').classList.toggle('swapped', !catOnTop);
  }

  private renderMoves() {
    const hist = this.chess.history();
    const cur = this.viewPly ?? hist.length;
    let html = '';
    for (let i = 0; i < hist.length; i += 2) {
      html += `<div class="row"><span class="num">${i / 2 + 1}.</span>`;
      for (const j of [i, i + 1]) {
        if (j < hist.length) {
          const rm = this.review?.moves[j];
          const icon = rm ? `<span class="cls-icon ${rm.cls}" title="${CLASS_INFO[rm.cls].label}">${CLASS_INFO[rm.cls].symbol}</span>` : '';
          html += `<span class="san ${cur === j + 1 ? 'cur' : ''}" data-ply="${j + 1}">${icon}${hist[j]}</span>`;
        }
        else html += '<span></span>';
      }
      html += '</div>';
    }
    const box = this.$('.moves');
    box.innerHTML = html || '<div class="empty">Moves will appear here.</div>';
    const curEl = box.querySelector('.cur');
    if (this.viewPly === null) box.scrollTop = box.scrollHeight;
    else curEl?.scrollIntoView({ block: 'nearest' });
  }

  // ---------- history navigation ----------

  private goto(ply: number) {
    const n = this.chess.history().length;
    ply = Math.max(0, Math.min(n, ply));
    this.viewPly = ply === n ? null : ply;
    this.board.clearAnnotations();
    this.refresh(true);
    if (this.viewPly === null && !this.over && this.chess.turn() === this.player) this.board.setInteractive(this.player);
    sound('move');
  }

  private nav(where: 'first' | 'prev' | 'next' | 'last') {
    const n = this.chess.history().length;
    const cur = this.viewPly ?? n;
    if (where === 'first') this.goto(0);
    if (where === 'prev') this.goto(cur - 1);
    if (where === 'next') this.goto(cur + 1);
    if (where === 'last') this.goto(n);
  }

  private onKey(e: KeyboardEvent) {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if (e.key === 'ArrowLeft') this.nav('prev');
    else if (e.key === 'ArrowRight') this.nav('next');
    else if (e.key === 'ArrowUp') this.nav('first');
    else if (e.key === 'ArrowDown') this.nav('last');
    else if (e.key === 'f') this.$<HTMLButtonElement>('.flip').click();
    else if (e.key === 'h' && !this.$<HTMLButtonElement>('.cb-hint').disabled && !this.$('.coachbar').hidden) void this.coachHint();
    else return;
    e.preventDefault();
  }

  // ---------- chatter ----------

  /** Maybe says something for an event. Important events always speak. Returns whether it spoke. */
  private chat(ev: ChatEvent, important = false): boolean {
    this.movesSinceChat++;
    if (!important && (this.movesSinceChat < 3 || Math.random() > 0.55)) return false;
    const lines = this.cat.lines[ev];
    if (!lines?.length) return false;
    this.say(toLine(rand(lines)), ev);
    return true;
  }

  private say(line: Line, _ev: ChatEvent) {
    this.movesSinceChat = 0;
    this.sequenceToken++;
    const bubble = this.$('.bubble');
    const head = this.$<HTMLImageElement>('.head');
    if (this.cat.id === 'hydra' && line.head && line.head !== 'all') {
      head.src = HEAD_PHOTOS[line.head];
      head.hidden = false;
      head.title = line.head[0].toUpperCase() + line.head.slice(1);
    } else head.hidden = true;
    this.$('.bubble .text').textContent = line.text;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop', 'show');
    clearTimeout(this.bubbleTimer);
  }

  /** Several lines in a row (the Hydra's heads talking over each other). */
  private async sayAll(lines: Line[], ev: ChatEvent) {
    const t = ++this.sequenceToken;
    for (let i = 0; i < lines.length; i++) {
      this.say(lines[i], ev);
      this.sequenceToken = t;
      if (i < lines.length - 1) await sleep(2600);
      if (t !== this.sequenceToken) return;
    }
  }

  // ---------- endings ----------

  private onResign() {
    if (this.over) return;
    if (!this.resignArmed) {
      this.resignArmed = true;
      this.$('.resign').textContent = 'Really resign?';
      setTimeout(() => {
        if (this.resignArmed) {
          this.resignArmed = false;
          this.$('.resign').innerHTML = `${ICONS.flag}Resign`;
        }
      }, 3000);
      return;
    }
    this.finish('l', 'by resignation', 'resign');
  }

  private checkGameOver(): boolean {
    const c = this.chess;
    if (!c.isGameOver()) return false;
    if (c.isCheckmate()) {
      const playerWon = c.turn() !== this.player;
      this.finish(playerWon ? 'w' : 'l', 'by checkmate', playerWon ? 'lose' : 'win');
    } else {
      const why = c.isStalemate()
        ? 'by stalemate'
        : c.isThreefoldRepetition()
          ? 'by repetition'
          : c.isInsufficientMaterial()
            ? 'by insufficient material'
            : 'by the 50-move rule';
      this.finish('d', why, 'draw');
    }
    return true;
  }

  private finish(result: 'w' | 'l' | 'd', why: string, ev: ChatEvent) {
    this.over = true;
    this.token++;
    this.setThinking(false);
    clearTimeout(this.idleTimer);
    this.board.setInteractive(null);
    progress.clearSavedGame();
    const plies = this.chess.history().length;
    const playerMoves = this.player === 'w' ? Math.ceil(plies / 2) : Math.floor(plies / 2);
    const outcome = progress.recordResult(this.cat.id, result, this.player, playerMoves);
    this.historyId = progress.addGame({
      catId: this.cat.id,
      color: this.player,
      result,
      why,
      moves: this.chess.history({ verbose: true }).map((m) => m.lan),
      elo: this.roboEloField(),
    });
    if (result === 'w') confetti(this.cat.id === 'hydra' ? 220 : 120);
    sound(result === 'w' ? 'win' : result === 'l' ? 'lose' : 'move');
    const lines = this.cat.lines[ev].map(toLine);
    const showAll = this.cat.id === 'hydra' && ev === 'lose';
    if (showAll) void this.sayAll(lines, ev);
    else this.say(rand(lines), ev);
    this.$('.resign').hidden = true;
    setTimeout(() => this.showResult(result, why, outcome), 900);
    void this.runReview();
  }

  /** Rates every move once the game is over (Stockfish, a second or so per ten moves). */
  private async runReview() {
    const token = this.token;
    const r = await reviewGame(this.chess.history({ verbose: true }), getEngine(), {
      depth: 11,
      cancelled: () => token !== this.token,
      onProgress: (done, total) => {
        this.reviewProgress = done / total;
        this.renderReviewBox();
      },
    });
    if (!r || token !== this.token) return;
    this.review = r;
    if (this.historyId) {
      const them = this.player === 'w' ? 'b' : 'w';
      progress.updateGame(this.historyId, {
        accuracy: r.accuracy,
        counts: { mine: countClasses(r, this.player), theirs: countClasses(r, them) },
      });
    }
    this.renderReviewBox();
    this.refresh(false);
  }

  /** The review summary in the result window: accuracy and how many moves of each kind. */
  private renderReviewBox() {
    const box = this.el.querySelector<HTMLElement>('.review-box');
    if (!box) return;
    const r = this.review;
    if (!r) {
      box.innerHTML = `<div class="rv-loading">Reviewing your moves… ${Math.round(this.reviewProgress * 100)}%<div class="rv-bar"><i style="width:${this.reviewProgress * 100}%"></i></div></div>`;
      return;
    }
    const me = this.player;
    const them = me === 'w' ? 'b' : 'w';
    const mine = countClasses(r, me);
    const theirs = countClasses(r, them);
    const rows = CLASS_ORDER.filter((c) => mine[c] || theirs[c])
      .map(
        (c) =>
          `<div class="rv-row"><span class="rv-n">${mine[c] || ''}</span><span class="rv-cls"><span class="cls-icon ${c}">${CLASS_INFO[c].symbol}</span>${CLASS_INFO[c].label}</span><span class="rv-n">${theirs[c] || ''}</span></div>`,
      )
      .join('');
    box.innerHTML = `
      <div class="rv-acc"><div><b>${r.accuracy[me].toFixed(1)}</b><small>Your accuracy</small></div><div><b>${r.accuracy[them].toFixed(1)}</b><small>${this.cat.name}</small></div></div>
      <div class="rv-table"><div class="rv-row rv-head"><span>You</span><span></span><span>${this.cat.name}</span></div>${rows}</div>`;
    const btn = this.el.querySelector<HTMLButtonElement>('.review');
    if (btn) btn.disabled = false;
  }

  private showResult(result: 'w' | 'l' | 'd', why: string, outcome: progress.Outcome) {
    const c = this.cat;
    const head = result === 'w' ? 'You won!' : result === 'l' ? `${c.name} won` : 'Draw';
    const next = outcome.unlocked ? catById(outcome.unlocked) : null;
    // After a win, point at a cat still worth playing: one not yet beaten, else one with stars left.
    const suggest = next
      ? null
      : result === 'w'
        ? (LADDER.map(catById).find((x) => x.id !== c.id && progress.isUnlocked(x.id) && !progress.isBeaten(x.id)) ??
          LADDER.map(catById).find((x) => x.id !== c.id && progress.isUnlocked(x.id) && progress.stars(x.id).length < 3) ??
          null)
        : null;
    const have = progress.stars(c.id);
    const starRow = progress.STARS.map(
      (st) =>
        `<div class="star ${have.includes(st.id) ? 'on' : ''} ${outcome.newStars.includes(st.id) ? 'new' : ''}" title="${st.label}"><span>★</span><small>${st.label}</small></div>`,
    ).join('');
    const streakText =
      result === 'w' && outcome.streak >= 2
        ? `<div class="streak">${ICONS.fire}${outcome.streak} wins in a row${outcome.streak === outcome.bestStreak && outcome.streak >= 3 ? ' · new best!' : ''}</div>`
        : result === 'l' && outcome.bestStreak >= 2
          ? `<div class="streak cold">Best streak: ${outcome.bestStreak}. Go again?</div>`
          : '';
    const root = this.$('.modal-root');
    const icon = result === 'w' ? ICONS.trophy : result === 'd' ? ICONS.paw : '';
    root.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal result ${result}">
          <div class="result-top">
            <button class="x" title="Close">×</button>
            <div class="result-head">${icon}${head}</div>
            <div class="result-why">${why}</div>
          </div>
          <div class="result-body">
            <div class="versus">
              <div class="vs-p ${result === 'w' ? 'win' : ''}"><div class="vs-av you">${ICONS.you}</div><span>You</span></div>
              <span class="vs">vs</span>
              <div class="vs-p ${result === 'l' ? 'win' : ''}"><img class="vs-av" src="${c.avatar}" alt=""><span>${c.name} <small>${eloLabel(c.elo)}</small></span></div>
            </div>
            ${c.id === 'robo' ? `<div class="robo-note">Robo Cat set to ${eloLabel(c.elo)}</div>` : `<div class="stars">${starRow}</div>`}
            ${outcome.newStars.length ? `<div class="star-note">+${outcome.newStars.length} star${outcome.newStars.length > 1 ? 's' : ''} · ${progress.totalStars()} of ${LADDER.length * 3}</div>` : ''}
            ${streakText}
            ${
              next
                ? `<div class="unlock"><img src="${next.avatar}" alt=""><div><div class="ul-title">All four cats beaten. Something stirs…</div><div class="ul-name">??? (????)</div></div></div>`
                : ''
            }
            <div class="review-box"></div>
            <div class="result-actions">
              ${next ? `<button class="primary big next">Face what stirs</button>` : ''}
              <button class="${next ? 'ghost' : 'primary big'} review" ${this.review ? '' : 'disabled'}>${ICONS.star}Game Review</button>
              ${suggest ? `<button class="ghost next">Next: ${suggest.name} (${suggest.elo})</button>` : ''}
              <div class="ra-row">
                <button class="ghost all-cats">New Cat</button>
                <button class="ghost rematch">Rematch</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    if (outcome.newStars.length) setTimeout(() => sound('promote'), 450);
    if (next) setTimeout(() => sound('unlock'), 600);
    const close = () => (root.innerHTML = '');
    root.querySelector('.x')!.addEventListener('click', close);
    root.querySelector('.review')!.addEventListener('click', () => {
      close();
      // Start at your first move, with its rating on the board.
      this.goto(this.player === 'w' ? 1 : Math.min(2, this.chess.history().length));
    });
    this.renderReviewBox();
    root.querySelector('.rematch')!.addEventListener('click', () => this.handlers.rematch(c.id));
    root.querySelector('.all-cats')!.addEventListener('click', () => this.handlers.home());
    const target = next ?? suggest;
    root.querySelector('.next')?.addEventListener('click', () => this.handlers.playCat(target!.id));
    // After closing, the side panel offers the same choices.
    const acts = this.$('.actions');
    acts.innerHTML = `<button class="primary rematch2">Rematch</button><button class="ghost home2">New Cat</button>`;
    acts.querySelector('.rematch2')!.addEventListener('click', () => this.handlers.rematch(c.id));
    acts.querySelector('.home2')!.addEventListener('click', () => this.handlers.home());
  }
}


const winPct = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
const pick = <T,>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];

function sanOf(fen: string, uci: string): string | null {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
  } catch {
    return null;
  }
}


function escapeText(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

const PIECE_NAMES: Record<string, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
