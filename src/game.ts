// The game screen: board, player bars, the cat's speech bubble, move list and game-over flow.
import { Chess, type Move } from 'chess.js';
import { Board, pieceUrl, type Color, type PieceCode, type Square } from './board';
import { chosenTc, fmtClock, tcById, tcName, type TimeControl } from './clock';
import { catById, eloLabel, EVENT_CATS, isEventCat, HEAD_PHOTOS, LADDER, roboCat, roboElo, toLine, visCat, type VisLevel, type Cat, type CatId, type ChatEvent, type Line } from './cats';
import { chooseMove, MATE_SCORE, type Decision } from './engine/brain';
import { getEngine, loadMaia } from './engine/browser';
import { play as sound } from './sound';
import * as progress from './progress';
import { get as getSettings, onChange as onSettingsChange, playerName, setForced } from './settings';
import { openSettings } from './settingsPanel';
import { confetti } from './confetti';
import { ICONS } from './icons';
import { CLASS_INFO, CLASS_ORDER, countClasses, reviewGame, type Review } from './review';
import { openingName } from './openings';
import * as achievements from './achievements';
import { CHAT_RATES, HINT_COUNT, SPOT_FREE_RATE, coachSettings, LINES as COACH_LINES, saveCoach, type CoachSettings } from './coach';
import { explainMistake, explainMove, joinReasons, MOTIF_NUDGE, NAME as PNAME, openingTip, type Reason } from './teach';
import { bookMove, gambitById, gambitReached, type Gambit } from './gambits';

export interface GameHandlers {
  home(): void;
  playCat(id: CatId): void;
  history(): void;
  /** A new game against the same cat at once, in the player's usual colour. */
  rematch(id: CatId, vis?: VisLevel | null): void;
  /** Sandbox: open the board editor on this position, keeping the cat and colour. */
  editBoard?(fen: string, catId: CatId, color: Color, tints?: Record<string, string>): void;
  /** Sandbox: play the same starting position again. */
  sandboxAgain?(fen: string, catId: CatId, color: Color, tints?: Record<string, string>): void;
}

/** A sandbox game starts from a position the player set up: no stars, no history. */
export interface SandboxOpts {
  fen: string;
  /** Piece colours from the editor, by square at the start. */
  tints?: Record<string, string>;
}

const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const countPieces = (c: Chess) => {
  const n: Record<string, number> = {};
  for (const row of c.board()) for (const p of row) if (p) n[p.color + p.type] = (n[p.color + p.type] ?? 0) + 1;
  return n;
};
const SANDBOX_LINES = [
  'who put these pieces here. was it you. it was you.',
  'interesting board. i will be pretending this is normal.',
  'a custom position. i have a custom plan: win.',
  'i see what you did there. i am still going to play.',
];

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
  /** Game Review mode: the side panel shows the coach walking through the game. */
  private reviewMode = false;
  /** A takeback was used this game: it then gives no stars. */
  private tookBack = false;
  private finalResult: 'w' | 'l' | 'd' | null = null;
  /** Trying again to find a better move at one point of the game. */
  private retry: { ply: number; chess: Chess; tries: number } | null = null;
  private historyId: string | null = null; // this game's entry on the History page
  private keyHandler = (e: KeyboardEvent) => this.onKey(e);
  private unsubscribe: () => void = () => {};

  /** Where the game began: the normal start, or a sandbox position. */
  private startFen = new Chess().fen();
  // ---------- clock (optional) ----------
  private tc: TimeControl | null = null;
  private left = { w: 0, b: 0 }; // ms left, as of `since`
  private since = 0; // when the side to move started thinking
  private clockTimer = 0;
  private startCount: Record<string, number> = {};

  private $ = <T extends HTMLElement = HTMLElement>(sel: string) => this.el.querySelector(sel) as T;

  constructor(
    catId: CatId,
    color: Color,
    private handlers: GameHandlers,
    resumeMoves: string[] = [],
    /** A finished game to look back at, from the History page. */
    private replay: progress.GameRecord | null = null,
    private sandbox: SandboxOpts | null = null,
    /** Visualization: the cat's step (winking .. blindfolded), which hides the pieces in its own way while the game is played. */
    private vis: VisLevel | null = null,
  ) {
    if (sandbox) {
      this.chess = new Chess(sandbox.fen);
      this.startFen = sandbox.fen;
    }
    this.startCount = countPieces(new Chess(this.startFen));
    this.cat = catId === 'robo' ? roboCat(replay?.elo ?? roboElo()) : vis ? visCat(catId, vis) : catById(catId);
    this.player = color;
    this.el = document.createElement('div');
    this.el.className = `screen game ${this.cat.id} ${vis ? `vis-game vis-${vis}` : ''} ${this.cat.id === 'hydra' ? 'theme-hydra' : ''} ${isEventCat(this.cat.id) ? 'theme-meme' : ''} ${sandbox ? 'sandbox-game' : ''}`;
    this.el.innerHTML = this.template();
    // Meme Cat games use the meme pieces (set again after the old screen has been cleared away).
    const memeLook = () => setForced(isEventCat(this.cat.id) ? { pieces: 'meme' } : null);
    memeLook();
    queueMicrotask(() => this.el.isConnected && memeLook());
    this.board = new Board(this.$('.board-wrap'), {
      destinations: (from) => this.destinations(from),
      isPromotion: (from, to) => (this.retry?.chess ?? this.chess).moves({ square: from as never, verbose: true }).some((m) => m.to === to && !!m.promotion),
      onMove: (from, to, promo) => this.playerMove(from, to, promo),
    });
    this.board.setOrientation(color);
    if (resumeMoves.length && !replay && !sandbox) this.tookBack = !!progress.loadGame()?.tb;
    for (const uci of resumeMoves) {
      try {
        this.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      } catch {
        break;
      }
    }
    if (!replay && !sandbox) {
      const saved = resumeMoves.length ? progress.loadGame()?.clock : undefined;
      this.tc = saved ? tcById(saved.tc) : resumeMoves.length ? null : chosenTc();
      if (this.tc) {
        this.left = saved ? { w: saved.w, b: saved.b } : { w: this.tc.base * 1000, b: this.tc.base * 1000 };
        this.since = performance.now();
        this.el.classList.add('timed');
        this.$('.topbar .title').innerHTML = `Cat Chess <span class="tc-tag">${tcName(this.tc)}</span>`;
      }
    }
    this.bind();
    document.addEventListener('keydown', this.keyHandler);
    this.unsubscribe = onSettingsChange(() => {
      this.syncBlind();
      this.renderBars();
    });
    this.setupCoach(!!replay);
    if (replay) {
      this.over = true;
      this.historyId = replay.id;
      this.refresh(false);
      this.$('.actions').innerHTML = `<button class="ghost back-history">‹ History</button><button class="primary rematch2">Play ${this.cat.name}</button>`;
      this.$('.back-history').addEventListener('click', () => this.handlers.history());
      this.$('.rematch2').addEventListener('click', () => this.handlers.rematch(this.cat.id, this.vis));
      const res = replay.result === 'w' ? 'You won' : replay.result === 'l' ? `${this.cat.name} won` : 'Draw';
      this.say({ text: `${res} ${replay.why}. Reviewing the moves…` }, 'start');
      void this.runReview().then(() => {
        this.say({ text: `${res} ${replay.why}.` }, 'start');
        this.enterReview();
      });
      return;
    }
    this.syncBlind();
    this.refresh(false);
    void getEngine().newGame();
    if (resumeMoves.length) this.say({ text: '...where were we?' }, 'start');
    else if (sandbox) {
      sound('start');
      this.say({ text: rand(SANDBOX_LINES) }, 'start');
    }
    else {
      sound('start');
      this.chat('start', true);
    }
    this.nextTurn();
  }

  /** Blindfold only while the game is being played: finished games and reviews show the real pieces. */
  private peeking = false;
  private peeks = 0;
  private faded = false;
  private fadeTimer = 0;
  /** Winking: show the pieces now, and fade them out a few seconds later. */
  private flashPieces() {
    if (this.vis !== 'wink' || this.over) return;
    this.faded = false;
    this.syncBlind();
    clearTimeout(this.fadeTimer);
    this.fadeTimer = window.setTimeout(() => {
      this.faded = true;
      this.syncBlind();
    }, 3000);
  }
  private syncBlind() {
    const live = !this.over && !!this.vis && !this.peeking;
    const them = this.player === 'w' ? 'b' : 'w';
    this.board.blind = !live ? 'off' : this.vis === 'peek' ? 'paws' : this.vis === 'half' ? `ghost-${them}` : this.vis === 'blind' ? 'hidden' : 'off';
    // Winking: the pieces show after each move, then fade away.
    this.board.el.classList.toggle('vis-gone', live && this.vis === 'wink' && this.faded);
    this.board.refreshPieceImages();
  }

  destroy() {
    setForced(null);
    clearTimeout(this.fadeTimer);
    clearInterval(this.clockTimer);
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
        <button class="ghost back" title="Back">${this.sandbox ? '‹ Sandbox' : '‹ Cats'}</button>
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
            <div class="clock" hidden></div>
          </div>
          <div class="board-wrap"><div class="evalbar" hidden><i></i><span></span></div></div>
          <div class="pbar me">
            <div class="pav you">${ICONS.you}</div>
            <div class="pinfo">
              <div class="pname">${escapeText(playerName())}</div>
              <div class="caps"></div>
            </div>
            <div class="clock" hidden></div>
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
            <button class="ghost cb-hint" title="Ask the coach for a hint (H)">${ICONS.bulb}<span class="cb-label">Hint</span><small class="cb-left"></small></button>
          </div>
          <div class="review-panel" hidden></div>
          <div class="moves-panel">
            <div class="opening" hidden></div>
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
            ${this.vis ? `<button class="ghost peek" title="Hold to see the pieces for a moment">👁 Peek</button>` : ''}
            ${this.sandbox ? `<button class="ghost edit-board" title="Change the pieces on the board">${ICONS.edit}Edit board</button>` : ''}
            <button class="ghost undo" title="Take back your last move. Using it means no stars for this game.">↶ Undo</button>
            <button class="danger resign">${ICONS.flag}Resign</button>
          </div>
        </aside>
      </div>
      <div class="modal-root"></div>`;
  }

  private bind() {
    this.$('.back').addEventListener('click', () => (this.sandbox ? this.openEditor() : this.handlers.home()));
    this.el.querySelector('.edit-board')?.addEventListener('click', () => this.openEditor());
    // Visualization: hold Peek to see the real pieces.
    const peek = this.el.querySelector<HTMLButtonElement>('.peek');
    if (peek) {
      const on = (v: boolean) => {
        if (this.peeking === v) return;
        this.peeking = v;
        if (v) this.peeks++;
        peek.classList.toggle('on', v);
        peek.textContent = `👁 Peek${this.peeks ? ` (${this.peeks})` : ''}`;
        this.syncBlind();
      };
      peek.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        on(true);
      });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'blur'] as const) peek.addEventListener(ev, () => on(false));
      peek.addEventListener('keydown', (e) => (e.key === ' ' || e.key === 'Enter') && on(true));
      peek.addEventListener('keyup', () => on(false));
    }
    this.$('.gear').addEventListener('click', () => openSettings());
    this.$('.flip').addEventListener('click', () => {
      this.board.setOrientation(this.board.getOrientation() === 'w' ? 'b' : 'w');
      this.$('.evalbar').classList.toggle('flipped', this.board.getOrientation() === 'b');
      this.renderBars();
    });
    this.$('.resign').addEventListener('click', () => this.onResign());
    this.$('.undo').addEventListener('click', () => this.takeback());
    this.markUndo();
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
    if (this.retry) return this.retry.chess.moves({ square: from as never, verbose: true }).map((m) => m.to);
    if (this.over || this.viewPly !== null || this.chess.turn() !== this.player) return [];
    return this.chess.moves({ square: from as never, verbose: true }).map((m) => m.to);
  }

  private nextTurn() {
    if (this.checkGameOver()) return;
    this.startClock();
    if (this.chess.turn() === this.player) {
      this.board.setInteractive(this.player);
      this.armIdle();
    } else {
      this.board.setInteractive(null);
      void this.catMove();
    }
  }

  private playerMove(from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n') {
    if (this.retry) return void this.retryMove(from, to, promotion);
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
    if (this.tc) {
      // On the clock the cat plays faster: in step with the time control, and faster still when low.
      const me: Color = this.player === 'w' ? 'b' : 'w';
      delay *= Math.min(1, this.tc.base / 600);
      delay = Math.min(delay, Math.max(120, (this.timeLeft(me) + this.tc.inc * 1000 * 8) / 40));
    }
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
      if (fur?.length && getSettings().paws && getSettings().anim !== 'off') {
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
    this.chargeClock(mv.color);
    if (this.hintState) {
      this.hintState = null;
      this.markHints();
    }
    this.viewPly = null;
    this.refresh(true);
    if (this.chess.isCheckmate()) {
      /* the end sound plays in the game-over flow */
    } else if (this.chess.inCheck()) sound('check');
    else if (mv.promotion) sound('promote');
    else if (mv.isKingsideCastle() || mv.isQueensideCastle()) sound('castle');
    else if (mv.captured) sound('capture');
    else sound('move');
    if (!this.over) this.saveProgress();
    void byPlayer;
  }

  /** Sandbox: back to the board editor with the position as it stands now. */
  private openEditor() {
    this.token++;
    this.handlers.editBoard?.(this.chess.fen(), this.cat.id, this.player, this.sandbox?.tints ? this.tintsAt(this.chess.history().length) : undefined);
  }

  private saveProgress() {
    if (this.sandbox) return;
    progress.saveGame({ catId: this.cat.id, color: this.player, moves: this.chess.history({ verbose: true }).map((m) => m.lan), elo: this.roboEloField(), tb: this.tookBack || undefined, vis: this.vis ?? undefined, clock: this.tc ? { tc: this.tc.id, w: this.timeLeft('w'), b: this.timeLeft('b') } : undefined });
  }

  // ---------- clock ----------

  /** Both sides' first moves are free; the clocks start with White's second move. */
  private clockRunning() {
    return !!this.tc && !this.over && this.chess.history().length >= 2;
  }

  /** Time left for a side right now (the side to move is losing time). */
  private timeLeft(c: Color) {
    const run = this.clockRunning() && this.chess.turn() === c;
    return this.left[c] - (run ? performance.now() - this.since : 0);
  }

  /** After a move: the mover pays for the time used and gets the increment. */
  private chargeClock(mover: Color) {
    if (!this.tc) return;
    const now = performance.now();
    if (!this.over && this.chess.history().length >= 3) this.left[mover] = Math.max(0, this.left[mover] - (now - this.since)) + this.tc.inc * 1000;
    this.since = now;
    this.renderClocks();
  }

  private startClock() {
    if (!this.tc || this.clockTimer) return this.renderClocks();
    this.$('.pbar.opp .clock').hidden = false;
    this.$('.pbar.me .clock').hidden = false;
    this.clockTimer = window.setInterval(() => this.tickClock(), 100);
    this.renderClocks();
  }

  private tickClock() {
    if (!this.tc || this.over) {
      clearInterval(this.clockTimer);
      return this.renderClocks();
    }
    const side = this.chess.turn();
    if (this.clockRunning() && this.timeLeft(side) <= 0) return this.flag(side);
    this.renderClocks();
  }

  private renderClocks() {
    if (!this.tc) return;
    const cat: Color = this.player === 'w' ? 'b' : 'w';
    const low = this.tc.base <= 120 ? 10000 : 20000;
    for (const [sel, c] of [['.pbar.me .clock', this.player], ['.pbar.opp .clock', cat]] as const) {
      const el = this.$(sel);
      const ms = this.timeLeft(c);
      el.textContent = fmtClock(ms);
      el.classList.toggle('on', this.clockRunning() && this.chess.turn() === c);
      el.classList.toggle('low', ms < low && !this.over);
    }
  }

  /** Can this side still checkmate at all? (only a lone king, or king and one minor piece, cannot) */
  private canMate(c: Color) {
    const mine = this.chess.board().flat().filter((p) => p && p.color === c && p.type !== 'k');
    if (mine.some((p) => p!.type === 'p' || p!.type === 'q' || p!.type === 'r')) return true;
    return mine.length >= 2;
  }

  /** Out of time: a loss, unless the other side has nothing left to mate with. */
  private flag(side: Color) {
    this.left[side] = 0;
    clearInterval(this.clockTimer);
    this.renderClocks();
    const other: Color = side === 'w' ? 'b' : 'w';
    if (!this.canMate(other)) return this.finish('d', 'by timeout vs insufficient material', 'draw');
    const playerLost = side === this.player;
    this.finish(playerLost ? 'l' : 'w', 'on time', playerLost ? 'win' : 'lose');
  }

  /** Takes back the player's last move (and the cat's reply). The game then gives no stars. */
  private takeback() {
    if (this.over || this.replay) return;
    if (!this.chess.history({ verbose: true }).some((m) => m.color === this.player)) return;
    this.token++;
    this.setThinking(false);
    while (this.chess.history().length) {
      const m = this.chess.undo();
      if (!m || m.color === this.player) break;
    }
    const first = !this.tookBack;
    this.tookBack = true;
    this.lastEval = null;
    this.viewPly = null;
    this.board.clearAnnotations();
    this.board.setReviewMarks(null, null);
    this.refresh(true);
    this.saveProgress();
    this.markUndo();
    sound('move');
    this.say({ text: first ? 'Fine. Take it back. (No stars for this game now.)' : pick(['Again?', 'Ok, ok. Try again.', '*sigh* fine.']) }, 'idle');
    this.nextTurn();
  }

  private markUndo() {
    const b = this.el.querySelector<HTMLButtonElement>('.undo');
    if (!b) return;
    b.classList.toggle('used', this.tookBack);
    b.title = this.tookBack ? 'Take back your last move (already used: no stars this game)' : 'Take back your last move. Using it means no stars for this game.';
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
    const c = new Chess(this.startFen);
    for (let i = 0; i < this.viewPly; i++) c.move(hist[i].san);
    return c;
  }

  /** Where each coloured piece is after `ply` moves: colours travel with their pieces. */
  private tintsAt(ply: number): Record<string, string> {
    const t: Record<string, string> = { ...(this.sandbox?.tints ?? {}) };
    for (const m of this.chess.history({ verbose: true }).slice(0, ply)) {
      const mine = t[m.from];
      delete t[m.from];
      delete t[m.to];
      if (m.isEnPassant()) delete t[m.to[0] + m.from[1]];
      const rank = m.from[1];
      const rook = m.isKingsideCastle() ? ['h' + rank, 'f' + rank] : m.isQueensideCastle() ? ['a' + rank, 'd' + rank] : null;
      if (rook && t[rook[0]]) {
        t[rook[1]] = t[rook[0]];
        delete t[rook[0]];
      }
      if (mine) t[m.to] = mine;
    }
    return t;
  }

  private refresh(animate: boolean) {
    this.flashPieces();
    const c = this.shownChess();
    const hist = c.history({ verbose: true });
    const last = hist[hist.length - 1];
    let check: Square | null = null;
    if (c.inCheck()) {
      const turn = c.turn();
      for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === turn) check = p.square;
    }
    this.board.setPosition(c.fen(), { lastMove: last ? [last.from, last.to] : null, check, animate });
    if (this.sandbox?.tints) this.board.setTints(this.tintsAt(hist.length));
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
    const label = this.$('.cb-label');
    const stage = this.hintState?.stage ?? 0;
    label.textContent = stage === 1 ? 'Show move' : stage === 2 ? 'Why?' : 'Hint';
    if (this.coach.hints === 'off') {
      hint.disabled = true;
      hint.title = 'Hints are turned off on the Coach page';
      left.textContent = '';
    } else {
      left.textContent = stage ? '' : this.hintsLeft === Infinity ? ' ∞' : ` ${this.hintsLeft}`;
      hint.disabled = this.hintsLeft <= 0 && !stage;
      hint.title = stage === 1 ? 'Show the move (H)' : stage === 2 ? 'Explain why (H)' : 'Ask the coach for a hint (H)';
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
  private announced = new Set<string>();
  private sanHistory() {
    return this.chess.history();
  }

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
    let extra = '';
    let level: 'blunder' | 'mistake' | 'inaccuracy' | 'good' | null = null;
    if (d.bestScore !== null && before !== null) {
      // Both numbers are from the cat's side; the player's winning chance fell by this much.
      const loss = winPct(-before) - winPct(-d.bestScore);
      const reply = d.bestUci ? sanOf(fenAfterPlayer, d.bestUci) : null;
      const explain = this.coach.explain && !!reply;
      fill = (t: string) => t.replace('{san}', mine.san).replace('{cat}', name).replace('{reply}', reply ?? 'something nasty');
      if (loss >= 20) {
        list = explain ? L.blunder : L.blunderPlain;
        level = 'blunder';
      } else if (loss >= 10) {
        list = explain ? L.mistake : L.mistakePlain;
        level = 'mistake';
      } else if (loss >= 5) {
        list = rate.inaccuracy ? L.inaccuracy : null;
        level = 'inaccuracy';
      } else if (Math.random() < rate.good) {
        list = L.good;
        level = 'good';
      }
      // Teaching: say why.
      if (this.coach.explain && (level === 'blunder' || level === 'mistake')) {
        const why = explainMistake(mine.before, mine.lan, d.bestUci ?? null);
        if (why) extra = ` (${why}.)`;
        // The move that was better, and why it was better.
        if (this.lastBest && this.lastBest.ply === hist.length - 2 && this.lastBest.uci !== mine.lan) {
          const better = sanOf(mine.before, this.lastBest.uci);
          if (better) extra += ` Better was ${better}: ${joinReasons(explainMove(mine.before, this.lastBest.uci), 1)}.`;
        } else void this.addBetterMove(mine.before, mine.lan, hist.length);
      } else if (level === 'good' && this.coach.explain) {
        const r = explainMove(mine.before, mine.lan).find((x) => x.motif !== 'quiet' && x.motif !== 'trade');
        if (r) extra = ` (${r.text.replace(/^it /, 'It ')}.)`;
      }
    }
    // A gambit has just appeared on the board: name it and give the idea.
    const san = this.sanHistory();
    if (!this.sandbox && (!level || level === 'good' || level === 'inaccuracy')) {
      for (const n of [san.length - 1, san.length]) {
        const g = gambitReached(san.slice(0, n));
        if (g && !this.announced.has(g.id)) {
          this.announced.add(g.id);
          const who = g.side === this.player ? 'You are playing' : `${name} is playing`;
          return this.coachSay(`📖 ${who} the ${g.name}! ${g.idea}`);
        }
      }
      // Following the book line of the studied gambit.
      const studied = gambitById(this.coach.study);
      if (studied && studied.side === this.player && san.length - 1 <= studied.moves.length && san.slice(0, san.length - 1).every((x, i) => studied.moves[i] === x)) {
        const note = studied.notes[san.length - 2];
        return this.coachSay(`📖 Book move! ${note ?? `That is the ${studied.name} line.`}`);
      }
    }
    // Opening principles, when nothing bigger happened.
    if (this.coach.tips && (!level || level === 'good' || level === 'inaccuracy')) {
      const tip = openingTip(mine.before, mine.lan, hist.length - 2);
      if (tip && !this.announced.has(tip)) {
        this.announced.add(tip);
        return this.coachSay(tip);
      }
    }
    if (this.coach.spotFree && d.loss !== null && d.loss > 250 && Math.random() < SPOT_FREE_RATE) {
      list = L.catBlunder;
      fill = (t: string) => t.replace('{cat}', name);
      extra = '';
    }
    if (list) this.coachSays(list, (t) => fill(t) + extra);
  }

  /** After a mistake: look up what was better and add it to the coach's comment. */
  private async addBetterMove(fen: string, played: string, plies: number) {
    const token = this.token;
    try {
      const [best] = await getEngine().analyse(fen, 1, 12);
      if (!best || best.uci === played || token !== this.token || this.chess.history().length !== plies || this.over) return;
      const better = sanOf(fen, best.uci);
      if (!better) return;
      const el = this.$('.cb-text');
      el.textContent += ` Better was ${better}: ${joinReasons(explainMove(fen, best.uci), 1)}.`;
    } catch {
      /* the engine was busy; skip */
    }
  }

  /** The engine's best move for the player, from the last hint or background look. */
  private lastBest: { ply: number; uci: string } | null = null;

  private hintState: { ply: number; stage: number; uci: string; san: string; reasons: Reason[]; book: { gambit: Gambit; note: string | null } | null } | null = null;

  /**
   * The Hint button, as many times as you like: first the piece (and what kind of idea to look for),
   * then the move with an arrow, then why it is good. In a gambit's line, the book move and its idea.
   */
  private async coachHint() {
    if (this.over) return this.coachSays(this.lines.over);
    if (this.coach.hints === 'off') return this.coachSays(this.lines.noHints);
    if (this.chess.turn() !== this.player) return this.coachSay(`Wait for ${this.cat.name} to move first.`);
    const ply = this.chess.history().length;
    const h = this.hintState;
    if (h && h.ply === ply) {
      h.stage = h.stage >= 3 ? 1 : h.stage + 1;
      this.showHint();
      return;
    }
    if (this.hintsLeft <= 0) return this.coachSays(this.lines.outOfHints);
    const btn = this.$<HTMLButtonElement>('.cb-hint');
    btn.disabled = true;
    this.coachSays(this.lines.thinking);
    const token = this.token;
    const fen = this.chess.fen();
    try {
      let uci: string | null = null;
      let book: { gambit: Gambit; note: string | null } | null = null;
      // Opening book first: the gambit you are studying, or any gambit line the game is following.
      if (!this.sandbox) {
        const b = bookMove(this.sanHistory(), this.player, this.coach.study);
        if (b) {
          const t = new Chess(fen);
          try {
            const mv = t.move(b.san);
            uci = mv.lan;
            book = { gambit: b.gambit, note: b.note };
          } catch {
            /* not legal here */
          }
        }
      }
      if (!uci) {
        // A proper look: deep enough to see real tactics.
        const [best] = await getEngine().analyse(fen, 1, 14);
        if (!best) return;
        uci = best.uci;
      }
      if (token !== this.token || this.chess.history().length !== ply) return;
      const reasons = explainMove(fen, uci);
      this.lastBest = { ply, uci };
      this.hintsLeft--;
      this.hintState = { ply, stage: 1, uci, san: sanOf(fen, uci) ?? uci, reasons, book };
      this.viewPly = null;
      this.refresh(false);
      this.showHint();
      if (this.hintsLeft === 0) setTimeout(() => this.$('.cb-text').isConnected && !this.hintState && this.coachSays(this.lines.outOfHints), 2600);
    } finally {
      this.markHints();
    }
  }

  private showHint() {
    const h = this.hintState;
    if (!h) return;
    const from = h.uci.slice(0, 2) as Square;
    const to = h.uci.slice(2, 4) as Square;
    const piece = PNAME[(this.chess.get(from as never)?.type ?? 'p') as keyof typeof PNAME];
    if (h.stage === 1) {
      this.board.setReviewMarks(null, { sq: from, cls: 'hintsq', symbol: '?' });
      const nudge = h.book ? `📖 ${h.book.gambit.name}: there is a book move.` : MOTIF_NUDGE[h.reasons[0].motif] ?? '';
      this.coachSays(this.lines.hint, (t) => `${nudge ? nudge + ' ' : ''}${t.replace('{piece}', piece).replace('{sq}', from)}`);
    } else if (h.stage === 2) {
      this.board.setReviewMarks([from, to], { sq: from, cls: 'hintsq', symbol: '?' });
      this.coachSays(this.lines.hintMove, (t) => t.replace('{move}', h.san) + (h.book?.note ? ` ${h.book.note}` : ''));
    } else {
      this.board.setReviewMarks([from, to], { sq: from, cls: 'hintsq', symbol: '?' });
      const why = joinReasons(h.reasons);
      const cap = (t: string) => (/(^|[.?!:]\s*)\{why\}/.test(t) ? why[0].toUpperCase() + why.slice(1) : why);
      this.coachSays(this.lines.why, (t) => t.replace('{why}', cap(t)) + (h.book ? ` ${h.book.gambit.name} idea: ${h.book.gambit.idea}` : ''));
    }
    this.markHints();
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
    if (this.reviewMode) {
      this.$('.coach').hidden = true;
      this.renderReviewPanel(ply);
      if (this.retry) return;
    }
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
    if (this.reviewMode) return;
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
        const missing = Math.max(0, (this.startCount[them + t] ?? 0) - (counts[them + t] ?? 0));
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
    // A sandbox game can start with Black to move: its first row then has an empty White cell.
    const [, firstTurn, , , , firstNum] = this.startFen.split(' ');
    const off = firstTurn === 'b' ? 1 : 0;
    const num0 = Number(firstNum) || 1;
    for (let i = -off; i < hist.length; i += 2) {
      html += `<div class="row"><span class="num">${(i + off) / 2 + num0}.</span>`;
      for (const j of [i, i + 1]) {
        if (j < 0) html += '<span class="san skip">…</span>';
        else if (j < hist.length) {
          const rm = this.review?.moves[j];
          const icon = rm ? `<span class="cls-icon ${rm.cls}" title="${CLASS_INFO[rm.cls].label}">${CLASS_INFO[rm.cls].symbol}</span>` : '';
          html += `<span class="san ${cur === j + 1 ? 'cur' : ''}" data-ply="${j + 1}">${icon}${hist[j]}</span>`;
        }
        else html += '<span></span>';
      }
      html += '</div>';
    }
    const name = this.sandbox ? 'Sandbox position' : openingName(hist.slice(0, cur));
    const op = this.$('.opening');
    op.hidden = !name;
    op.textContent = name ?? '';
    const box = this.$('.moves');
    box.innerHTML = html || '<div class="empty">Moves will appear here.</div>';
    const curEl = box.querySelector('.cur');
    if (this.viewPly === null) box.scrollTop = box.scrollHeight;
    else curEl?.scrollIntoView({ block: 'nearest' });
  }

  // ---------- history navigation ----------

  private goto(ply: number) {
    this.retry = null;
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
    const mode = getSettings().chatter;
    if (mode === 'off' || (mode === 'quiet' && !important)) return false;
    const [gap, chance] = mode === 'lots' ? [1, 0.85] : [3, 0.55];
    if (!important && (this.movesSinceChat < gap || Math.random() > chance)) return false;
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
    if (!this.resignArmed && getSettings().confirmResign) {
      this.resignArmed = true;
      this.$('.resign').textContent = 'Really resign?';
      setTimeout(() => {
        const btn = this.el.querySelector('.resign');
        if (this.resignArmed && btn && !this.over) {
          this.resignArmed = false;
          btn.innerHTML = `${ICONS.flag}Resign`;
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
    if (this.tc && this.clockRunning()) this.left[this.chess.turn()] = Math.max(0, this.timeLeft(this.chess.turn()));
    this.over = true;
    clearInterval(this.clockTimer);
    this.renderClocks();
    this.finalResult = result;
    this.syncBlind();
    this.token++;
    this.setThinking(false);
    clearTimeout(this.idleTimer);
    this.board.setInteractive(null);
    if (this.sandbox) {
      this.finishSandbox(result, why, ev);
      return;
    }
    progress.clearSavedGame();
    const plies = this.chess.history().length;
    const playerMoves = this.player === 'w' ? Math.ceil(plies / 2) : Math.floor(plies / 2);
    const outcome = progress.recordResult(this.cat.id, result, this.player, playerMoves, this.tookBack || !!this.vis);
    const vh = this.chess.history({ verbose: true });
    const lastMv = vh[vh.length - 1];
    achievements.onGameEnd({
      catId: this.cat.id,
      result,
      color: this.player,
      playerMoves,
      roboElo: this.roboEloField(),
      matePiece: result === 'w' && this.chess.isCheckmate() ? lastMv?.piece : undefined,
      promoted: vh.some((m) => m.color === this.player && !!m.promotion),
      tookBack: this.tookBack,
      streak: outcome.streak,
    });
    this.historyId = progress.addGame({
      catId: this.cat.id,
      color: this.player,
      result,
      why,
      moves: this.chess.history({ verbose: true }).map((m) => m.lan),
      elo: this.roboEloField(),
      vis: this.vis ?? undefined,
      tc: this.tc?.id,
    });
    if (result === 'w') confetti(this.cat.id === 'hydra' ? 220 : 120);
    sound(result === 'w' ? 'win' : result === 'l' ? 'lose' : 'move');
    const lines = this.cat.lines[ev].map(toLine);
    const showAll = this.cat.id === 'hydra' && ev === 'lose';
    if (showAll) void this.sayAll(lines, ev);
    else this.say(rand(lines), ev);
    this.$('.resign').hidden = true;
    this.$('.undo').hidden = true;
    setTimeout(() => this.showResult(result, why, outcome), 900);
    void this.runReview();
  }

  /** The end of a sandbox game: no stars, streak, history or awards. */
  private finishSandbox(result: 'w' | 'l' | 'd', why: string, ev: ChatEvent) {
    if (result === 'w') confetti(80);
    sound(result === 'w' ? 'win' : result === 'l' ? 'lose' : 'move');
    this.say(rand(this.cat.lines[ev].map(toLine)), ev);
    this.$('.resign').hidden = true;
    this.$('.undo').hidden = true;
    setTimeout(() => this.showSandboxResult(result, why), 900);
    void this.runReview();
  }

  private showSandboxResult(result: 'w' | 'l' | 'd', why: string) {
    const c = this.cat;
    const head = result === 'w' ? 'You won!' : result === 'l' ? `${c.name} won` : 'Draw';
    const root = this.$('.modal-root');
    root.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal result ${result}">
          <div class="result-top">
            <button class="x" title="Close">×</button>
            <div class="result-head">${result === 'w' ? ICONS.trophy : ''}${head}</div>
            <div class="result-why">${why}${this.tc ? ` · ${tcName(this.tc)}` : ''}</div>
          </div>
          <div class="result-body">
            <div class="versus">
              <div class="vs-p ${result === 'w' ? 'win' : ''}"><div class="vs-av you">${ICONS.you}</div><span>${escapeText(playerName())}</span>${this.tc ? `<b class="vs-clock">⏱ ${fmtClock(this.timeLeft(this.player))}</b>` : ''}</div>
              <span class="vs">vs</span>
              <div class="vs-p ${result === 'l' ? 'win' : ''}"><img class="vs-av" src="${c.avatar}" alt=""><span>${c.name} <small>${eloLabel(c.elo)}</small></span>${this.tc ? `<b class="vs-clock">⏱ ${fmtClock(this.timeLeft(this.player === 'w' ? 'b' : 'w'))}</b>` : ''}</div>
            </div>
            <div class="robo-note">Sandbox game: just for fun, no stars</div>
            <div class="review-box"></div>
            <div class="result-actions">
              <button class="primary big review" ${this.review ? '' : 'disabled'}>${ICONS.star}Game Review</button>
              <div class="ra-row">
                <button class="ghost edit">${ICONS.edit}Edit board</button>
                <button class="ghost again">Play again</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    const close = () => (root.innerHTML = '');
    root.querySelector('.x')!.addEventListener('click', close);
    root.querySelector('.review')!.addEventListener('click', () => {
      close();
      this.enterReview();
    });
    this.renderReviewBox();
    const again = () => this.handlers.sandboxAgain?.(this.startFen, c.id, this.player, this.sandbox?.tints);
    root.querySelector('.again')!.addEventListener('click', again);
    root.querySelector('.edit')!.addEventListener('click', () => this.openEditor());
    const acts = this.$('.actions');
    acts.innerHTML = `<button class="ghost review2" ${this.review ? '' : 'disabled'}>${ICONS.star}Review</button><button class="primary again2">Play again</button><button class="ghost edit2">${ICONS.edit}Edit board</button>`;
    acts.querySelector('.review2')!.addEventListener('click', () => this.enterReview());
    acts.querySelector('.again2')!.addEventListener('click', again);
    acts.querySelector('.edit2')!.addEventListener('click', () => this.openEditor());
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
    if (!this.replay && !this.sandbox) {
      achievements.onReview(this.finalResult === 'w', r.accuracy[this.player], r.moves.some((m) => m.color === this.player && m.cls === 'brilliant'));
    }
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
    this.el.querySelectorAll<HTMLButtonElement>('.review, .review2').forEach((b) => (b.disabled = false));
  }

  // ---------- Game Review ----------

  /** Opens the review: a coach walking through the game, a graph, key moments and retries. */
  private enterReview() {
    if (!this.review) return;
    this.reviewMode = true;
    this.el.classList.add('reviewing');
    this.$('.catcard').hidden = true;
    this.$('.coachbar').hidden = true;
    const panel = this.$('.review-panel');
    panel.hidden = false;
    const r = this.review;
    const me = this.player;
    const them = me === 'w' ? 'b' : 'w';
    const coach = catById(this.coach.who);
    const rating = gameRating(r, me);
    const mine = countClasses(r, me);
    const theirs = countClasses(r, them);
    const rows = CLASS_ORDER.filter((c) => mine[c] || theirs[c])
      .map((c) => `<div class="rv-row"><span class="rv-n">${mine[c] || ''}</span><span class="rv-cls"><span class="cls-icon ${c}">${CLASS_INFO[c].symbol}</span>${CLASS_INFO[c].label}</span><span class="rv-n">${theirs[c] || ''}</span></div>`)
      .join('');
    panel.innerHTML = `
      <div class="rp-head">${ICONS.star}<b>Game Review</b><button class="ghost rp-pgn" title="Copy the game as PGN">Copy PGN</button><button class="rp-close" title="Close the review">×</button></div>
      ${(() => { const o = this.sandbox ? null : openingName(this.chess.history()); return o ? `<div class="rp-open">${o}</div>` : ''; })()}
      <div class="rp-coach ${this.coach.who}">
        <img src="${coach.avatar}" alt="">
        <div class="rp-say"><div class="rp-cls"></div><div class="rp-text"></div></div>
      </div>
      <div class="rp-retry" hidden></div>
      <div class="rp-graph" title="Click to jump to a move"></div>
      <div class="rp-keys">
        <button class="ghost rp-prev" title="Previous key moment">‹ Key moment</button>
        <button class="primary rp-try" hidden>Retry</button>
        <button class="ghost rp-next" title="Next key moment">Key moment ›</button>
      </div>
      <details class="rp-sum">
        <summary>
          <span><b>${r.accuracy[me].toFixed(1)}</b><small>Your accuracy</small></span>
          <span><b>${r.accuracy[them].toFixed(1)}</b><small>${this.cat.name}</small></span>
          ${rating ? `<span title="A rough guess from your accuracy in this one game"><b>~${rating}</b><small>Game rating</small></span>` : ''}
        </summary>
        <div class="rv-table"><div class="rv-row rv-head"><span>You</span><span></span><span>${this.cat.name}</span></div>${rows}</div>
      </details>`;
    this.drawGraph();
    panel.querySelector('.rp-close')!.addEventListener('click', () => this.exitReview());
    panel.querySelector('.rp-pgn')!.addEventListener('click', (e) => void this.copyPgn(e.currentTarget as HTMLButtonElement));
    panel.querySelector('.rp-prev')!.addEventListener('click', () => this.jumpKey(-1));
    panel.querySelector('.rp-next')!.addEventListener('click', () => this.jumpKey(1));
    panel.querySelector('.rp-try')!.addEventListener('click', () => this.startRetry());
    panel.querySelector('.rp-graph')!.addEventListener('click', (e) => {
      const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const n = this.chess.history().length;
      this.goto(Math.round(((e as MouseEvent).clientX - box.left) / box.width * n));
    });
    this.goto(0);
  }

  /** The game as PGN, for other chess sites and apps. */
  private pgn() {
    const res = this.chess.isCheckmate() ? (this.chess.turn() === 'w' ? '0-1' : '1-0') : this.chess.isDraw() ? '1/2-1/2' : this.replay ? (this.replay.result === 'd' ? '1/2-1/2' : (this.replay.result === 'w') === (this.player === 'w') ? '1-0' : '0-1') : '*';
    const cat = `${this.cat.name} (Cat Chess bot)`;
    const date = new Date(this.replay?.date ?? Date.now());
    const d = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
    const g = new Chess(this.startFen);
    for (const m of this.chess.history()) g.move(m);
    g.setHeader('Event', 'Cat Chess');
    g.setHeader('Date', d);
    g.setHeader('White', this.player === 'w' ? 'You' : cat);
    g.setHeader('Black', this.player === 'b' ? 'You' : cat);
    g.setHeader('Result', res);
    const op = this.sandbox ? null : openingName(this.chess.history());
    if (op) g.setHeader('Opening', op);
    return g.pgn() + (g.pgn().trim().endsWith(res) ? '' : ` ${res}`);
  }

  private async copyPgn(btn: HTMLButtonElement) {
    const text = this.pgn();
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = 'Copied!';
    } catch {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/x-chess-pgn' }));
      a.download = `cat-chess-${this.cat.id}.pgn`;
      a.click();
      btn.textContent = 'Downloaded';
    }
    setTimeout(() => (btn.textContent = 'Copy PGN'), 1800);
  }

  private exitReview() {
    this.reviewMode = false;
    this.retry = null;
    this.el.classList.remove('reviewing');
    this.$('.review-panel').hidden = true;
    this.$('.catcard').hidden = false;
    this.$('.coachbar').hidden = !!this.replay;
    this.goto(this.chess.history().length);
  }

  /** Moves worth stopping at: your slips and the cat's, and your best finds. */
  private keyPlies(): number[] {
    const r = this.review;
    if (!r) return [];
    return r.moves
      .filter((m) => (m.color === this.player ? ['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder'] : ['mistake', 'blunder', 'brilliant']).includes(m.cls))
      .map((m) => m.ply);
  }

  private jumpKey(dir: 1 | -1) {
    const cur = this.viewPly ?? this.chess.history().length;
    const keys = this.keyPlies();
    const to = dir > 0 ? keys.find((k) => k > cur) : [...keys].reverse().find((k) => k < cur);
    if (to !== undefined) this.goto(to);
  }

  /** The evaluation over the whole game, as a white/black area, with dots on key moments. */
  private drawGraph() {
    const r = this.review!;
    const n = r.evals.length - 1;
    if (n < 1) return;
    const W = 300, H = 64;
    const y = (cp: number) => {
      const mate = Math.abs(cp) > MATE_SCORE / 2;
      const w = mate ? (cp > 0 ? 100 : 0) : winPct(cp);
      return H - (w / 100) * H;
    };
    const x = (i: number) => (i / n) * W;
    const pts = r.evals.map((e, i) => `${x(i).toFixed(1)},${y(e).toFixed(1)}`).join(' ');
    const dots = r.moves
      .filter((m) => ['brilliant', 'great', 'mistake', 'miss', 'blunder'].includes(m.cls))
      .map((m) => `<circle class="gd ${m.cls}" cx="${x(m.ply).toFixed(1)}" cy="${y(r.evals[m.ply]).toFixed(1)}" r="3.4"/>`)
      .join('');
    this.$('.rp-graph').innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <rect width="${W}" height="${H}" fill="#2a2724"/>
      <polygon points="0,${H} ${pts} ${W},${H}" fill="#e9e6df"/>
      <line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" class="mid"/>
      <line class="cur" x1="0" x2="0" y1="0" y2="${H}"/>${dots}</svg>`;
  }

  /** What the coach says about the move on the board, and the graph marker. */
  private renderReviewPanel(ply: number) {
    const r = this.review;
    if (!r) return;
    const n = this.chess.history().length;
    const line = this.el.querySelector<SVGLineElement>('.rp-graph .cur');
    if (line) {
      const xx = ((ply / Math.max(1, n)) * 300).toFixed(1);
      line.setAttribute('x1', xx);
      line.setAttribute('x2', xx);
    }
    const cls = this.$('.rp-cls');
    const text = this.$('.rp-text');
    const tryBtn = this.$<HTMLButtonElement>('.rp-try');
    this.$('.rp-retry').hidden = !this.retry;
    if (this.retry) return;
    const rm = ply > 0 ? r.moves[ply - 1] : null;
    const me = this.player;
    if (!rm) {
      cls.innerHTML = '';
      const acc = r.accuracy[me];
      const keys = this.keyPlies().filter((k) => r.moves[k - 1].color === me && ['mistake', 'miss', 'blunder'].includes(r.moves[k - 1].cls)).length;
      text.textContent =
        `You played with ${acc.toFixed(0)}% accuracy (${acc >= 90 ? 'excellent' : acc >= 75 ? 'good' : acc >= 55 ? 'some rough patches' : 'a tough one'})` +
        (keys ? ` and had ${keys} big slip${keys > 1 ? 's' : ''} we can look at.` : ' and had no big slips.') +
        ' Press Key moment to jump to the important parts, or use the arrows to go move by move.';
      tryBtn.hidden = true;
      return;
    }
    const info = CLASS_INFO[rm.cls];
    const mine = rm.color === me;
    const who = mine ? 'Your' : `${this.cat.name}’s`;
    const verdict = { brilliant: 'brilliant', great: 'a great move', best: 'best', excellent: 'excellent', good: 'good', inaccuracy: 'an inaccuracy', mistake: 'a mistake', miss: 'a miss', blunder: 'a blunder' }[rm.cls];
    cls.innerHTML = `<span class="cls-icon ${rm.cls}">${info.symbol}</span><b>${rm.san}</b> is ${verdict}`;
    const before = r.evals[ply - 1];
    const after = r.evals[ply];
    const fmt = (cp: number) => (Math.abs(cp) > MATE_SCORE / 2 ? (cp > 0 ? 'White mates' : 'Black mates') : `${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(1)}`);
    const next = r.moves[ply];
    const reply = next ? (next.bestSan ?? next.san) : null;
    const said: Record<string, string> = {
      brilliant: `${who} ${rm.san} is a sacrifice that works! Giving up material for a winning position.`,
      great: `${rm.san} was the only good move here. Well found.`,
      best: `${rm.san} is exactly what the engine would play.`,
      excellent: `${rm.san} is nearly perfect.`,
      good: `${rm.san} is fine.${rm.bestSan ? ` ${rm.bestSan} was a little better.` : ''}`,
      inaccuracy: `${rm.san} is a bit loose.${rm.bestSan ? ` ${rm.bestSan} was better.` : ''}`,
      mistake: `${rm.san} gives away part of the advantage.${rm.bestSan ? ` ${rm.bestSan} was the move.` : ''}${reply && mine ? ` Now ${this.cat.name} can play ${reply}.` : ''}`,
      miss: `${rm.san} misses the chance the last move gave.${rm.bestSan ? ` ${rm.bestSan} would have punished it.` : ''}`,
      blunder: `${rm.san} is a big slip.${rm.bestSan ? ` ${rm.bestSan} was needed.` : ''}${reply ? ` ${mine ? this.cat.name : 'You'} can answer with ${reply}.` : ''}`,
    };
    const last = ply === n && this.chess.isCheckmate() ? ' Checkmate!' : '';
    text.textContent = `${said[rm.cls]}${last} (${fmt(before)} → ${fmt(after)})`;
    tryBtn.hidden = !(mine && rm.bestSan && ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(rm.cls));
  }

  /** Go back to before a slip and let the player look for a better move. */
  private startRetry() {
    const ply = this.viewPly ?? this.chess.history().length;
    const rm = this.review?.moves[ply - 1];
    if (!rm || rm.color !== this.player) return;
    this.goto(ply - 1);
    const c = this.shownChess();
    this.retry = { ply, chess: c, tries: 0 };
    this.board.setReviewMarks(null, null);
    this.board.setInteractive(this.player);
    this.$('.rp-cls').innerHTML = `<span class="cls-icon ${rm.cls}">${CLASS_INFO[rm.cls].symbol}</span>Your turn again`;
    this.$('.rp-text').textContent = `You played ${rm.san} here. Look for checks, captures and threats, then make a better move on the board.`;
    const box = this.$('.rp-retry');
    box.hidden = false;
    box.className = 'rp-retry';
    box.innerHTML = `<b>Retry:</b> find a better move than ${rm.san}. <button class="ghost rp-show">Show me</button> <button class="ghost rp-skip">Back</button>`;
    box.querySelector('.rp-show')!.addEventListener('click', () => this.goto(ply));
    box.querySelector('.rp-skip')!.addEventListener('click', () => this.goto(ply));
    this.$('.rp-try').hidden = true;
  }

  private async retryMove(from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n') {
    const rt = this.retry;
    if (!rt) return;
    const rm = this.review!.moves[rt.ply - 1];
    const fen = rt.chess.fen();
    const trial = new Chess(fen);
    let mv: Move;
    try {
      mv = trial.move({ from, to, promotion: promotion ?? 'q' });
    } catch {
      sound('illegal');
      return;
    }
    this.board.setPosition(trial.fen(), { lastMove: [mv.from, mv.to] });
    this.board.setInteractive(null);
    sound(mv.captured ? 'capture' : 'move');
    const box = this.$('.rp-retry');
    let good = mv.san === rm.bestSan || trial.isCheckmate();
    if (!good) {
      box.innerHTML = '<b>Checking…</b>';
      const [cand] = await getEngine().analyse(trial.fen(), 1, 10);
      if (this.retry !== rt) return;
      const bestForMe = this.review!.evals[rt.ply - 1] * (this.player === 'w' ? 1 : -1);
      const mine = cand ? -cand.score : 0;
      good = winPct(bestForMe) - winPct(mine) < 5;
    }
    rt.tries++;
    if (good) {
      sound('win');
      box.className = 'rp-retry good';
      box.innerHTML = `<b>${mv.san} — well found!</b> ${mv.san === rm.bestSan ? 'That is the best move.' : `That works too. The engine liked ${rm.bestSan}.`} <button class="ghost rp-skip">Continue</button>`;
      box.querySelector('.rp-skip')!.addEventListener('click', () => this.goto(rt.ply));
      return;
    }
    sound('illegal');
    box.className = 'rp-retry bad';
    box.innerHTML = `<b>${mv.san} is not it.</b> ${rt.tries >= 2 ? 'Want the answer?' : 'Try again.'} <button class="ghost rp-show">Show me</button>`;
    box.querySelector('.rp-show')!.addEventListener('click', () => this.goto(rt.ply));
    setTimeout(() => {
      if (this.retry !== rt) return;
      this.board.setPosition(fen);
      this.board.setInteractive(this.player);
    }, 700);
  }

  private showResult(result: 'w' | 'l' | 'd', why: string, outcome: progress.Outcome) {
    const c = this.cat;
    const head = result === 'w' ? 'You won!' : result === 'l' ? `${c.name} won` : 'Draw';
    const next = outcome.unlocked ? catById(outcome.unlocked) : null;
    // After a win, point at a cat still worth playing: one not yet beaten, else one with stars left.
    const suggest = next
      ? null
      : result === 'w'
        ? isEventCat(c.id)
          ? null
          : (LADDER.map(catById).find((x) => x.id !== c.id && progress.isUnlocked(x.id) && !progress.isBeaten(x.id)) ??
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
            <div class="result-why">${why}${this.tc ? ` · ${tcName(this.tc)}` : ''}</div>
          </div>
          <div class="result-body">
            <div class="versus">
              <div class="vs-p ${result === 'w' ? 'win' : ''}"><div class="vs-av you">${ICONS.you}</div><span>${escapeText(playerName())}</span>${this.tc ? `<b class="vs-clock">⏱ ${fmtClock(this.timeLeft(this.player))}</b>` : ''}</div>
              <span class="vs">vs</span>
              <div class="vs-p ${result === 'l' ? 'win' : ''}"><img class="vs-av" src="${c.avatar}" alt=""><span>${c.name} <small>${eloLabel(c.elo)}</small></span>${this.tc ? `<b class="vs-clock">⏱ ${fmtClock(this.timeLeft(this.player === 'w' ? 'b' : 'w'))}</b>` : ''}</div>
            </div>
            ${c.id === 'robo' ? `<div class="robo-note">Robo Cat set to ${eloLabel(c.elo)}</div>` : this.vis ? `<div class="robo-note">Visualization game: just for practice (no stars)</div>` : `<div class="stars">${starRow}</div>`}
            ${this.tookBack && c.id !== 'robo' && !this.vis ? `<div class="tb-note">↶ Takeback used: no stars from this game</div>` : ''}
            ${outcome.newStars.length ? `<div class="star-note">+${outcome.newStars.length} star${outcome.newStars.length > 1 ? 's' : ''} · ${isEventCat(c.id) ? `${progress.eventStars()} of ${EVENT_CATS.length * 3} event stars` : `${progress.totalStars()} of ${LADDER.length * 3}`}</div>` : ''}
            ${streakText}
            ${outcome.coins ? `<div class="coin-note">🪙 +${outcome.coins} meme coins · ${progress.memeCoins()} total</div>` : ''}
            ${(outcome.coinUnlocks ?? []).map((u) => `<div class="unlock meme"><span class="ul-ic">${u === 'board' ? '🌌' : '♞'}</span><div><div class="ul-title">Unlocked for good!</div><div class="ul-name">The Meme ${u === 'board' ? 'board' : 'pieces'} · pick in Settings</div></div></div>`).join('')}
            ${
              next && isEventCat(next.id)
                ? `<div class="unlock meme"><img src="${next.avatar}" alt=""><div><div class="ul-title">Meme cat unlocked!</div><div class="ul-name">${next.name} (${next.elo})</div></div></div>`
                : next
                ? `<div class="unlock"><img src="${next.avatar}" alt=""><div><div class="ul-title">All four cats beaten. Something stirs…</div><div class="ul-name">??? (????)</div></div></div>`
                : ''
            }
            <div class="review-box"></div>
            <div class="result-actions">
              ${next ? `<button class="primary big next">${isEventCat(next.id) ? `Play ${next.name}` : 'Face what stirs'}</button>` : ''}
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
      this.enterReview();
    });
    this.renderReviewBox();
    root.querySelector('.rematch')!.addEventListener('click', () => this.handlers.rematch(c.id, this.vis));
    root.querySelector('.all-cats')!.addEventListener('click', () => this.handlers.home());
    const target = next ?? suggest;
    root.querySelector('.next')?.addEventListener('click', () => this.handlers.playCat(target!.id));
    // After closing, the side panel offers the same choices.
    const acts = this.$('.actions');
    acts.innerHTML = `<button class="ghost review2" ${this.review ? '' : 'disabled'}>${ICONS.star}Review</button><button class="primary rematch2">Rematch</button><button class="ghost home2">New Cat</button>`;
    acts.querySelector('.review2')!.addEventListener('click', () => this.enterReview());
    acts.querySelector('.rematch2')!.addEventListener('click', () => this.handlers.rematch(c.id, this.vis));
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

/** A rough playing strength from one game's accuracy (needs at least 10 of your moves). */
function gameRating(r: Review, me: 'w' | 'b'): number | null {
  if (r.moves.filter((m) => m.color === me).length < 10) return null;
  const pts: [number, number][] = [[30, 100], [40, 150], [50, 300], [60, 500], [70, 800], [75, 1000], [80, 1300], [85, 1600], [90, 2000], [95, 2500], [100, 2900]];
  const a = r.accuracy[me];
  if (a <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (a <= pts[i][0]) {
      const [a0, e0] = pts[i - 1];
      const [a1, e1] = pts[i];
      return Math.round((e0 + ((a - a0) / (a1 - a0)) * (e1 - e0)) / 50) * 50;
    }
  }
  return 2900;
}
