// A small UCI driver over any line-based transport (a Web Worker in the browser, the npm module in Node).
import { parseInfo, type Analyser, type Candidate } from './brain';

export interface Transport {
  send(cmd: string): void;
  onLine(cb: (line: string) => void): void;
}

export class UciEngine implements Analyser {
  private listeners: ((line: string) => void)[] = [];
  private queue: Promise<unknown> = Promise.resolve();
  private ready: Promise<void>;
  private limited: boolean | null = null;
  private elo: number | null = null;
  private multipv = 1;
  /** Set once the engine has crashed: every waiting and later job then fails at once. */
  private dead: Error | null = null;
  private waiting = new Set<(e: Error) => void>();

  constructor(private t: Transport) {
    t.onLine((line) => this.listeners.slice().forEach((l) => l(line)));
    this.ready = this.run(async () => {
      await this.until('uci', (l) => l === 'uciok');
      this.t.send('setoption name Hash value 64');
      await this.isReady();
    });
  }

  private until(cmd: string, done: (line: string) => boolean, each?: (line: string) => void): Promise<string> {
    return new Promise((resolve, reject) => {
      if (this.dead) return reject(this.dead);
      const fail = (e: Error) => {
        this.listeners = this.listeners.filter((x) => x !== l);
        reject(e);
      };
      this.waiting.add(fail);
      const l = (line: string) => {
        each?.(line);
        if (done(line)) {
          this.listeners = this.listeners.filter((x) => x !== l);
          this.waiting.delete(fail);
          resolve(line);
        }
      };
      this.listeners.push(l);
      this.t.send(cmd);
    });
  }

  /** The engine stopped working (it crashed): fail every job so nothing waits forever. */
  kill(reason = 'engine stopped') {
    this.dead = new Error(reason);
    this.waiting.forEach((f) => f(this.dead!));
    this.waiting.clear();
  }

  private isReady() {
    return this.until('isready', (l) => l === 'readyok');
  }

  /** Engine commands must not interleave, so every job runs one after another. */
  private run<T>(job: () => Promise<T>): Promise<T> {
    const p = this.queue.then(job, job);
    this.queue = p.catch(() => undefined);
    return p;
  }

  private setOption(name: string, value: string | number | boolean) {
    this.t.send(`setoption name ${name} value ${value}`);
  }

  private async configure(limited: boolean, elo: number | null, multipv: number) {
    if (this.limited !== limited) {
      this.setOption('UCI_LimitStrength', limited);
      this.limited = limited;
    }
    if (elo !== null && this.elo !== elo) {
      this.setOption('UCI_Elo', elo);
      this.elo = elo;
    }
    if (this.multipv !== multipv) {
      this.setOption('MultiPV', multipv);
      this.multipv = multipv;
    }
    await this.isReady();
  }

  async newGame() {
    await this.ready;
    return this.run(async () => {
      this.t.send('ucinewgame');
      await this.isReady();
    });
  }

  async analyse(fen: string, multipv: number, depth: number): Promise<Candidate[]> {
    await this.ready;
    return this.run(async () => {
      await this.configure(false, null, multipv);
      this.t.send(`position fen ${fen}`);
      const lines = new Map<number, { depth: number; cand: Candidate }>();
      await this.until(`go depth ${depth}`, (l) => l.startsWith('bestmove'), (l) => {
        const info = parseInfo(l);
        if (!info) return;
        const prev = lines.get(info.multipv);
        if (!prev || info.depth >= prev.depth) lines.set(info.multipv, info);
      });
      return [...lines.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v.cand);
    });
  }

  async limitedMove(fen: string, elo: number, movetimeMs: number): Promise<string> {
    await this.ready;
    return this.run(async () => {
      if (elo >= 3200) await this.configure(false, null, 1);
      else await this.configure(true, Math.max(1320, Math.min(3190, Math.round(elo))), 1);
      this.t.send(`position fen ${fen}`);
      const line = await this.until(`go movetime ${movetimeMs}`, (l) => l.startsWith('bestmove'));
      return line.split(' ')[1];
    });
  }

  /** Plain best-move evaluation from the side to move's view (used for the end-of-game hint and chatter). */
  async evaluate(fen: string, depth: number): Promise<number | null> {
    const c = await this.analyse(fen, 1, depth);
    return c.length ? c[0].score : null;
  }
}
