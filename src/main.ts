import './style.css';
import { CATS, catById, HEAD_PHOTOS, LADDER, toLine, type CatId } from './cats';
import { GameScreen } from './game';
import * as progress from './progress';
import { play as sound } from './sound';
import { applyBoardTheme, pieceUrl } from './settings';
import { openSettings } from './settingsPanel';
import { getEngine, loadMaia } from './engine/browser';
import { ICONS } from './icons';
import { CLASS_INFO, CLASS_ORDER } from './review';

// The page: a sidebar (a tab bar on phones) and the current screen beside it.
document.getElementById('app')!.outerHTML = `
  <div class="shell">
    <nav class="sidebar">
      <a class="brand" href="#">${ICONS.logo}<span>Cat Chess</span></a>
      <a class="nav-item" data-route="" href="#">${ICONS.play}<span>Play</span></a>
      <a class="nav-item" data-route="history" href="#history">${ICONS.history}<span>History</span></a>
      <a class="nav-item" data-route="stats" href="#stats">${ICONS.stats}<span>Stats</span></a>
      <button class="nav-item settings-btn">${ICONS.settings}<span>Settings</span></button>
      <div class="nav-foot"></div>
    </nav>
    <main id="app"></main>
  </div>`;
const app = document.getElementById('app')!;
document.querySelector('.settings-btn')!.addEventListener('click', () => openSettings());
window.addEventListener('catchess:progress', () => updateNav());

/** Highlights the sidebar item for the current page and shows the player's stars and streak under it. */
function updateNav() {
  const h = location.hash.slice(1);
  const section = h === 'history' || h.startsWith('replay-') ? 'history' : h === 'stats' ? 'stats' : '';
  document.querySelectorAll<HTMLElement>('.nav-item[data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === section));
  const s = progress.streak();
  document.querySelector('.nav-foot')!.innerHTML =
    `<div class="nf">${ICONS.star}<b>${progress.totalStars()}</b><small>/ ${LADDER.length * 3}</small></div>` +
    `<div class="nf fire">${ICONS.fire}<b>${s.streak}</b><small>streak</small></div>`;
}
applyBoardTheme();
let current: GameScreen | null = null;

// ---------- routing: #  →  home, #nora  →  pre-game, #play  →  the current game ----------

function navigate(hash: string) {
  if (location.hash.slice(1) === hash) route();
  else location.hash = hash;
}

function route() {
  updateNav();
  const h = location.hash.slice(1);
  if (h === 'history') return renderHistory();
  if (h === 'stats') return renderStats();
  if (h.startsWith('replay-')) {
    const g = progress.gameById(h.slice(7));
    if (g) return openReplay(g);
    return navigate('history');
  }
  if (h === 'play') {
    if (current) return;
    const g = progress.loadGame();
    if (g) return startGame(g.catId, g.color, g.moves);
    return navigate('');
  }
  if (CATS.some((c) => c.id === h) && progress.isUnlocked(h as CatId)) return renderPregame(h as CatId);
  renderHome();
}
window.addEventListener('hashchange', route);

const home = () => navigate('');
const playCat = (id: CatId) => navigate(id);
const history = () => navigate('history');

function show(el: HTMLElement) {
  current?.destroy();
  current = null;
  app.replaceChildren(el);
  window.scrollTo(0, 0);
}

// ---------- home ----------

function renderHome() {
  const el = document.createElement('div');
  el.className = 'screen home';
  const saved = progress.loadGame();
  const savedCat = saved ? catById(saved.catId) : null;
  el.innerHTML = `
    <header class="hero">
      <div class="logo"><img src="${pieceUrl('wN')}" alt=""><span>Cat Chess</span></div>
      <p class="sub">Four cats. One final boss. Beat all four to wake it.</p>
      <div class="badges">
        <span class="badge stars-badge">★ ${progress.totalStars()} / ${LADDER.length * 3}</span>
        ${progress.streak().streak >= 2 ? `<span class="badge fire">🔥 ${progress.streak().streak} win streak</span>` : ''}
        ${progress.streak().best >= 2 ? `<span class="badge">Best streak ${progress.streak().best}</span>` : ''}
      </div>
      <button class="ghost gear" title="Settings">⚙︎ Settings</button>
    </header>
    ${
      savedCat
        ? `<div class="resume"><img src="${savedCat.avatar}" alt=""><div>You have a game in progress against <b>${savedCat.name}</b>.</div><button class="primary resume-btn">Resume</button><button class="ghost discard">Discard</button></div>`
        : ''
    }
    <div class="ladder"></div>
    <footer class="foot">
      <button class="link reset">Reset progress</button>
      <span>Cats' moves: Maia-3 by CSSLab, U. of Toronto (AGPLv3) · Engine: Stockfish (GPLv3) · Pieces: sadsnake1 (CC BY-NC-SA 4.0), Armando Hernandez Marroquin and Colin M.L. Burnett (GPLv2+)</span>
    </footer>`;
  const ladder = el.querySelector('.ladder')!;
  LADDER.forEach((id, i) => {
    const c = catById(id);
    const unlocked = progress.isUnlocked(id);
    const beaten = progress.isBeaten(id);
    const rec = progress.record(id);
    const hidden = id === 'hydra' && !unlocked;
    const have = progress.stars(id);
    const starRow = unlocked
      ? `<span class="mini-stars">${progress.STARS.map((st) => `<b class="${have.includes(st.id) ? 'on' : ''}" title="${st.label}">★</b>`).join('')}</span>`
      : '';
    const card = document.createElement('button');
    card.className = `card ${id} ${unlocked ? '' : 'locked'} ${beaten ? 'beaten' : ''}`;
    card.disabled = !unlocked;
    card.innerHTML = `
      <div class="rung">${id === 'hydra' ? '👑' : i + 1}</div>
      <div class="av-wrap"><img class="av" src="${c.avatar}" alt="">${beaten ? '<span class="crown" title="Beaten">✓</span>' : ''}${unlocked ? '' : '<span class="lock">🔒</span>'}</div>
      <div class="info">
        <div class="name">${hidden ? '???' : c.name} <span class="elo">${hidden ? '????' : c.elo}</span>${id === 'hydra' && !hidden ? '<span class="boss">FINAL BOSS</span>' : ''}${starRow}</div>
        <div class="tag">${hidden ? 'Something waits at the top of the ladder.' : c.tagline}</div>
        <div class="meta">${
          unlocked
            ? rec.w + rec.l + rec.d
              ? `${rec.w}W · ${rec.l}L · ${rec.d}D`
              : 'Not played yet'
            : `Beat all four cats to unlock · ${progress.guardsBeaten()} of ${progress.GUARDS.length} beaten`
        }</div>
        ${hidden ? `<div class="lockbar"><i style="width:${(100 * progress.guardsBeaten()) / progress.GUARDS.length}%"></i></div>` : ''}
      </div>
      <div class="go">${unlocked ? 'Play ›' : ''}</div>`;
    card.addEventListener('click', () => playCat(id));
    ladder.append(card);
  });
  el.querySelector('.gear')!.addEventListener('click', () => openSettings());
  // An in-page confirm: browser dialogs are blocked where the game is embedded.
  let armed = false;
  el.querySelector('.reset')!.addEventListener('click', (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    if (!armed) {
      armed = true;
      b.textContent = 'Really reset? The cats will forget you. Click again.';
      setTimeout(() => {
        armed = false;
        if (b.isConnected) b.textContent = 'Reset progress';
      }, 4000);
      return;
    }
    progress.resetProgress();
    renderHome();
  });
  el.querySelector('.resume-btn')?.addEventListener('click', () => {
    const g = progress.loadGame()!;
    startGame(g.catId, g.color, g.moves);
  });
  el.querySelector('.discard')?.addEventListener('click', () => {
    progress.clearSavedGame();
    renderHome();
  });
  show(el);
}

// ---------- pre-game ----------

function renderPregame(id: CatId) {
  if (id === 'hydra' && !progress.hydraSeen()) return hydraReveal();
  const c = catById(id);
  const el = document.createElement('div');
  el.className = `screen pregame ${id} ${id === 'hydra' ? 'theme-hydra' : ''}`;
  const intro = c.lines.intro.map(toLine);
  el.innerHTML = `
    <header class="topbar"><button class="ghost back">‹ Cats</button><div class="title">Cat Chess</div><div class="spacer"></div></header>
    <div class="pg">
      <div class="pg-photo"><img src="${c.photo}" alt="${c.name}"></div>
      <div class="pg-info">
        <div class="pg-name">${c.name} <span class="elo">${c.elo}</span></div>
        <div class="bubble show big"><img class="head" hidden alt=""><span class="text"></span></div>
        <p class="bio">${c.bio}</p>
        <div class="goals">${progress.STARS.map((st) => `<span class="${progress.stars(id).includes(st.id) ? 'on' : ''}">★ ${st.label}</span>`).join('')}</div>
        <div class="pick-label">Play as</div>
        <div class="colors">
          <button data-c="w" title="White"><span class="king"><img src="${pieceUrl('wK')}" alt=""></span>White</button>
          <button data-c="r" class="sel" title="Random"><span class="king half"><img src="${pieceUrl('wK')}" alt=""><img src="${pieceUrl('bK')}" alt=""></span>Random</button>
          <button data-c="b" title="Black"><span class="king"><img src="${pieceUrl('bK')}" alt=""></span>Black</button>
        </div>
        <button class="primary play">Play</button>
      </div>
    </div>`;
  let color = localStorage.getItem('catchess.color') ?? 'r';
  const btns = el.querySelectorAll<HTMLButtonElement>('.colors button');
  const mark = () => btns.forEach((b) => b.classList.toggle('sel', b.dataset.c === color));
  mark();
  btns.forEach((b) =>
    b.addEventListener('click', () => {
      color = b.dataset.c!;
      localStorage.setItem('catchess.color', color);
      mark();
    }),
  );
  el.querySelector('.back')!.addEventListener('click', home);
  el.querySelector('.play')!.addEventListener('click', () => {
    const real = color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : (color as 'w' | 'b');
    startGame(id, real);
  });
  show(el);
  // Speak the intro line(s).
  const bubbleText = el.querySelector('.bubble .text')!;
  const head = el.querySelector<HTMLImageElement>('.bubble .head')!;
  let i = 0;
  const speak = () => {
    if (!el.isConnected) return;
    const l = intro[i % intro.length];
    bubbleText.textContent = l.text;
    if (l.head && l.head !== 'all') {
      head.src = HEAD_PHOTOS[l.head];
      head.hidden = false;
    } else head.hidden = true;
    i++;
    if (i < intro.length) setTimeout(speak, 2600);
  };
  speak();
  void getEngine(); // warm up the engines while the player picks a colour
  loadMaia().catch(() => {});
}

function startGame(id: CatId, color: 'w' | 'b', moves: string[] = []) {
  const g = new GameScreen(id, color, { home, playCat, history }, moves);
  show(g.el);
  current = g;
  if (location.hash !== '#play') location.hash = 'play';
}

function openReplay(rec: progress.GameRecord) {
  const g = new GameScreen(rec.catId, rec.color, { home, playCat, history }, rec.moves, rec);
  show(g.el);
  current = g;
}

// ---------- history ----------

const RESULT_TEXT = { w: 'Won', l: 'Lost', d: 'Draw' } as const;

function renderHistory() {
  const el = document.createElement('div');
  el.className = 'screen page';
  const games = progress.gameHistory();
  const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const rows = games
    .map((g) => {
      const c = catById(g.catId);
      const acc = g.accuracy ? g.accuracy[g.color].toFixed(1) : '–';
      const n = Math.ceil(g.moves.length / 2);
      const badges = g.counts
        ? (['brilliant', 'great', 'mistake', 'blunder'] as const)
            .filter((k) => g.counts!.mine[k])
            .map((k) => `<span class="hb"><span class="cls-icon ${k}">${CLASS_INFO[k].symbol}</span>${g.counts!.mine[k]}</span>`)
            .join('')
        : '';
      return `<a class="hrow ${g.result}" href="#replay-${g.id}">
        <img class="hav" src="${c.avatar}" alt="">
        <div class="hmain"><div class="htop"><b>${c.name}</b> <span class="elo">${c.elo}</span></div>
          <div class="hsub">${fmt.format(g.date)} · ${g.color === 'w' ? 'White' : 'Black'} · ${n} moves · ${g.why}</div></div>
        <div class="hbadges">${badges}</div>
        <div class="hacc"><b>${acc}</b><small>accuracy</small></div>
        <div class="hres ${g.result}">${RESULT_TEXT[g.result]}</div>
      </a>`;
    })
    .join('');
  el.innerHTML = `
    <h1 class="page-title">${ICONS.history}Game history</h1>
    <p class="page-sub">Every finished game. Open one to see each move rated, from brilliant to blunder.</p>
    <div class="hlist">${rows || `<div class="empty-card">${ICONS.paw}<div>No games yet. <a href="#">Pick a cat</a> and play one.</div></div>`}</div>`;
  show(el);
}

// ---------- stats ----------

function renderStats() {
  const el = document.createElement('div');
  el.className = 'screen page';
  const games = progress.gameHistory();
  const reviewed = games.filter((g) => g.accuracy);
  const avgAcc = reviewed.length ? reviewed.reduce((s, g) => s + g.accuracy![g.color], 0) / reviewed.length : null;
  const best = reviewed.length ? Math.max(...reviewed.map((g) => g.accuracy![g.color])) : null;
  const totals: Record<string, number> = {};
  for (const g of reviewed) for (const k of CLASS_ORDER) totals[k] = (totals[k] ?? 0) + (g.counts?.mine[k] ?? 0);
  const wins = LADDER.reduce((s, id) => s + progress.record(id).w, 0);
  const played = LADDER.reduce((s, id) => s + progress.record(id).w + progress.record(id).l + progress.record(id).d, 0);
  const st = progress.streak();
  const tile = (icon: string, value: string, label: string, cls = '') =>
    `<div class="tile ${cls}">${icon}<div><b>${value}</b><small>${label}</small></div></div>`;
  const perCat = LADDER.map((id) => {
    const c = catById(id);
    const r = progress.record(id);
    const n = r.w + r.l + r.d;
    const locked = !progress.isUnlocked(id);
    const stars = progress.STARS.map((s) => `<b class="${progress.stars(id).includes(s.id) ? 'on' : ''}" title="${s.label}">★</b>`).join('');
    return `<div class="crow ${locked ? 'locked' : ''}">
      <img class="hav" src="${c.avatar}" alt="">
      <div class="hmain"><div class="htop"><b>${locked ? '???' : c.name}</b> <span class="elo">${locked ? '????' : c.elo}</span></div>
        <div class="wl"><i class="w" style="flex:${r.w}"></i><i class="d" style="flex:${r.d}"></i><i class="l" style="flex:${r.l}"></i>${n ? '' : '<i class="none"></i>'}</div></div>
      <div class="crec">${r.w}W ${r.l}L ${r.d}D</div>
      <span class="mini-stars">${stars}</span>
    </div>`;
  }).join('');
  const kinds = CLASS_ORDER.map(
    (k) => `<div class="kind"><span class="cls-icon ${k}">${CLASS_INFO[k].symbol}</span><b>${totals[k] ?? 0}</b><small>${CLASS_INFO[k].label}</small></div>`,
  ).join('');
  el.innerHTML = `
    <h1 class="page-title">${ICONS.stats}Stats</h1>
    <div class="tiles">
      ${tile(ICONS.trophy, `${wins}`, `wins of ${played} games`, 'gold')}
      ${tile(ICONS.star, `${progress.totalStars()} / ${LADDER.length * 3}`, 'stars', 'gold')}
      ${tile(ICONS.fire, `${st.streak}`, `win streak · best ${st.best}`, 'fire')}
      ${tile(ICONS.target, avgAcc === null ? '–' : avgAcc.toFixed(1), `average accuracy${best === null ? '' : ` · best ${best.toFixed(1)}`}`, 'green')}
    </div>
    <h2 class="sec">Against each cat</h2>
    <div class="clist">${perCat}</div>
    <h2 class="sec">Your moves <small>over ${reviewed.length} reviewed game${reviewed.length === 1 ? '' : 's'}</small></h2>
    <div class="kinds">${kinds}</div>`;
  show(el);
}

// ---------- the Hydra's entrance ----------

function hydraReveal() {
  const c = catById('hydra');
  const el = document.createElement('div');
  el.className = 'screen reveal';
  const lines = [
    { head: 'nora', text: 'You beat the little ones.' },
    { head: 'lance', text: 'You beat us, one at a time.' },
    { head: 'eric', text: 'But we were never only one at a time.' },
    { head: 'all', text: 'We are the Hydra. And we have already seen how this ends.' },
  ] as const;
  el.innerHTML = `
    <div class="reveal-art"><img src="${c.photo}" alt="The Hydra"></div>
    <div class="reveal-text">
      <div class="reveal-line"><img class="head" hidden alt=""><span></span></div>
      <div class="reveal-title" hidden>THE HYDRA <span>${c.elo}</span></div>
      <div class="reveal-actions" hidden>
        <button class="primary face">Face the Hydra</button>
        <button class="ghost flee">Not yet</button>
      </div>
    </div>
    <button class="ghost skip">Skip ›</button>`;
  show(el);
  sound('hydra');
  const line = el.querySelector('.reveal-line')!;
  const text = line.querySelector('span')!;
  const head = line.querySelector<HTMLImageElement>('.head')!;
  let stop = false;
  const finish = () => {
    stop = true;
    progress.markHydraSeen();
    el.classList.add('done');
    el.querySelector<HTMLElement>('.reveal-title')!.hidden = false;
    el.querySelector<HTMLElement>('.reveal-actions')!.hidden = false;
    el.querySelector<HTMLElement>('.skip')!.hidden = true;
  };
  (async () => {
    await new Promise((r) => setTimeout(r, 1800));
    for (const l of lines) {
      if (stop || !el.isConnected) return;
      if (l.head !== 'all') {
        head.src = HEAD_PHOTOS[l.head];
        head.hidden = false;
      } else head.hidden = true;
      text.textContent = l.text;
      line.classList.remove('in');
      void (line as HTMLElement).offsetWidth;
      line.classList.add('in');
      await new Promise((r) => setTimeout(r, 3000));
    }
    if (!stop) finish();
  })();
  el.querySelector('.skip')!.addEventListener('click', finish);
  el.querySelector('.face')!.addEventListener('click', () => renderPregame('hydra'));
  el.querySelector('.flee')!.addEventListener('click', home);
}

// ---------- boot ----------

route();
